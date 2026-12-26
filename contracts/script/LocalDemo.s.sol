// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Script, console} from "forge-std/Script.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {SemaphoreVerifier} from "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";
import {ISemaphoreFull} from "../src/interfaces/ISemaphoreFull.sol";
import {AttesterRegistry} from "../src/AttesterRegistry.sol";
import {UniquenessSet} from "../src/UniquenessSet.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {EnrollmentGate} from "../src/EnrollmentGate.sol";
import {IEnrollmentVerifier} from "../src/interfaces/IEnrollmentVerifier.sol";
import {RevocationRegistry} from "../src/RevocationRegistry.sol";
import {HeartbeatGate} from "../src/HeartbeatGate.sol";
import {IHeartbeatVerifier} from "../src/interfaces/IHeartbeatVerifier.sol";
import {ParkedSet} from "../src/ParkedSet.sol";
import {POARegistry, IParkedSetRegistrar} from "../src/POARegistry.sol";
import {SafetyPause} from "../src/SafetyPause.sol";
import {CharterAnchor} from "../src/CharterAnchor.sol";
import {UpgradeGate, ISafetyPauseView} from "../src/UpgradeGate.sol";
import {CheckpointPublisher} from "../src/CheckpointPublisher.sol";
import {MockEnrollmentVerifier} from "../test/mocks/MockEnrollmentVerifier.sol";
import {MockHeartbeatVerifier} from "../test/mocks/MockHeartbeatVerifier.sol";
import {MockParkedVerifier} from "../test/mocks/MockParkedVerifier.sol";

/// @title LocalDemo
/// @notice LOCAL DEVELOPMENT ONLY. Deploys the Republic contracts to a local Anvil chain and runs a sample
///         lifecycle so the Open Record explorer can read real contract events.
/// @dev Two stages, because some steps wait for a time interval that only the chain clock can pass:
///      - `run()` deploys every contract, accredits an attester network, enrolls and flushes a district
///        batch, records a heartbeat, queues parked tags, and registers a Public Office Account with
///        Audit Log entries. It writes the deployed addresses as JSON to LOCAL_DEMO_OUT.
///      - `finish()` runs after the caller moves the chain clock past the parked-set batch interval. It
///        publishes the parked-set batch, triggers and lifts a Safety Pause, records an upgrade proposal,
///        and anchors a checkpoint.
///      The proof verifiers deployed here are the test-only mocks from contracts/test/mocks. Every signing key used here is a public test key: the funded Anvil development accounts or small
///      public test numbers. Never use this script or its keys on a public network.
contract LocalDemo is Script {
    // Public test-only signing numbers.
    uint256 internal constant ORACLE1_PK = 0xA001;
    uint256 internal constant ORACLE2_PK = 0xA002;
    uint256 internal constant PRINCIPAL_PK = 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d;
    uint256 internal constant ORACLE_PK = 0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a;
    uint256 internal constant POA_VERIFIER1_PK = 0x1001;
    uint256 internal constant POA_VERIFIER2_PK = 0x1002;
    uint256 internal constant CHECKPOINT_SIGNER1_PK = 0xC001;
    uint256 internal constant CHECKPOINT_SIGNER2_PK = 0xC002;
    uint256 internal constant CHECKPOINT_SIGNER3_PK = 0xC003;

    bytes32 internal constant DISTRICT = keccak256("local-demo-district");
    bytes32 internal constant NETWORK = keccak256("local-demo-attester-network");
    bytes32 internal constant POA_ID = keccak256("local-demo-poa");
    uint256 internal constant WEEK = 7 days;

    address internal d_semaphore;
    AttesterRegistry internal d_attesters;
    UniquenessSet internal d_uniqueness;
    DistrictGroups internal d_groups;
    EnrollmentGate internal d_enrollment;
    RevocationRegistry internal d_revocations;
    HeartbeatGate internal d_heartbeat;
    ParkedSet internal d_parked;
    POARegistry internal d_poa;
    SafetyPause internal d_pause;
    CharterAnchor internal d_charter;
    UpgradeGate internal d_upgrades;
    CheckpointPublisher internal d_checkpoints;

    address internal gov;
    address internal panel;
    address internal principal;
    address internal oracle;
    address internal fidelity;

    function _init() internal {
        gov = vm.envOr("LOCAL_DEMO_GOVERNANCE", DEFAULT_SENDER);
        panel = vm.addr(0xB001);
        principal = vm.addr(PRINCIPAL_PK);
        oracle = vm.addr(ORACLE_PK);
        fidelity = vm.addr(0xB004);
    }

    function _out() internal view returns (string memory) {
        return vm.envOr("LOCAL_DEMO_OUT", string("local-demo/deployments.json"));
    }

    /// @notice Stage one: deploy and run enrollment, heartbeat, parking and POA steps.
    function run() external {
        _init();
        vm.startBroadcast();
        _deployAndRun();
        vm.stopBroadcast();
    }

    function _deployAndRun() internal {
        d_semaphore = address(new Semaphore(ISemaphoreVerifier(address(new SemaphoreVerifier()))));
        ISemaphoreFull sem = ISemaphoreFull(d_semaphore);
        d_attesters = new AttesterRegistry(gov, panel, sem);
        d_uniqueness = new UniquenessSet(gov);
        d_groups = new DistrictGroups(gov, sem);
        // A zero batch interval lets the demo flush the enrollment queue in the same run.
        d_enrollment = new EnrollmentGate(gov, d_attesters, d_uniqueness, d_groups, 0, 30 days);
        d_revocations = new RevocationRegistry(gov, sem);
        d_heartbeat =
            new HeartbeatGate(gov, sem, d_groups, d_revocations, keccak256("sr.heartbeat"), 90 days, 30 days, 1 days);
        d_parked = new ParkedSet(gov, sem, 30 days, 20, 730 days);

        address[] memory poaVerifiers = new address[](2);
        poaVerifiers[0] = vm.addr(POA_VERIFIER1_PK);
        poaVerifiers[1] = vm.addr(POA_VERIFIER2_PK);
        d_poa = new POARegistry(gov, poaVerifiers, IParkedSetRegistrar(address(d_parked)));

        address[9] memory guardians;
        bytes32[9] memory jurisdictions;
        for (uint256 i; i < 9; i++) {
            guardians[i] = vm.addr(0x2001 + i);
            jurisdictions[i] = keccak256(abi.encode("local-demo-jurisdiction", i % 3));
        }
        d_pause = new SafetyPause(gov, guardians, jurisdictions);
        d_charter = new CharterAnchor(keccak256("local-demo-d_charter"));
        d_upgrades = new UpgradeGate(d_charter, ISafetyPauseView(address(d_pause)), oracle, fidelity);

        address[] memory signers = new address[](3);
        signers[0] = vm.addr(CHECKPOINT_SIGNER1_PK);
        signers[1] = vm.addr(CHECKPOINT_SIGNER2_PK);
        signers[2] = vm.addr(CHECKPOINT_SIGNER3_PK);
        d_checkpoints = new CheckpointPublisher(gov, signers, 3);

        // Configuration.
        d_attesters.accreditNetwork(NETWORK, keccak256("local-demo-network-metadata"));
        d_attesters.addKey(NETWORK, 111);
        d_uniqueness.setEnrollmentGate(address(d_enrollment));
        d_groups.setRoles(address(d_enrollment), gov);
        d_groups.createDistrict(DISTRICT);
        d_enrollment.setVerifier(new MockEnrollmentVerifier());
        d_revocations.addOracle(vm.addr(ORACLE1_PK));
        d_revocations.addOracle(vm.addr(ORACLE2_PK));
        d_revocations.setOracleKeysRoot(777);
        d_heartbeat.setVerifier(new MockHeartbeatVerifier());
        d_parked.setVerifier(new MockParkedVerifier());
        d_parked.setPoaRegistrar(address(d_poa));

        // Enrollment and batch flush.
        uint32 month = _epochMonth(block.timestamp);
        for (uint256 i; i < 3; i++) {
            IEnrollmentVerifier.EnrollmentSignals memory s = IEnrollmentVerifier.EnrollmentSignals({
                attesterRoot: d_attesters.attesterRoot(),
                districtId: DISTRICT,
                dun: keccak256(abi.encode("local-demo-dun", i)),
                identityCommitment: 1001 + i,
                epochMonth: month
            });
            d_enrollment.enroll(s, abi.encode(keccak256(abi.encode(s))));
        }
        d_enrollment.flushBatch(DISTRICT);

        // Heartbeat. The submitter reads the live roots when the transaction executes, because the
        // enrollment batch is shuffled with block randomness and its root can differ from the simulation.
        new LocalHeartbeatSubmitter(d_heartbeat, d_groups, d_revocations).submit(DISTRICT, 9001, 5555);

        // Parking, and POA onboarding that forwards a second park tag through the registrar hook.
        uint256 tag = 424242;
        d_parked.queuePark(tag, abi.encode(keccak256(abi.encode("PARK", tag))));
        _registerPoa(d_poa, 515151);

        vm.stopBroadcast();
        vm.startBroadcast(PRINCIPAL_PK);
        d_poa.recordPrincipalAction(POA_ID, POARegistry.AuditKind.Pledge, keccak256("local-demo-pledge"), 0);
        d_poa.recordPrincipalAction(POA_ID, POARegistry.AuditKind.Post, keccak256("local-demo-post"), 0);
        vm.stopBroadcast();
        vm.startBroadcast();

        string memory c = "contracts";
        vm.serializeAddress(c, "Semaphore", d_semaphore);
        vm.serializeAddress(c, "AttesterRegistry", address(d_attesters));
        vm.serializeAddress(c, "UniquenessSet", address(d_uniqueness));
        vm.serializeAddress(c, "DistrictGroups", address(d_groups));
        vm.serializeAddress(c, "EnrollmentGate", address(d_enrollment));
        vm.serializeAddress(c, "RevocationRegistry", address(d_revocations));
        vm.serializeAddress(c, "HeartbeatGate", address(d_heartbeat));
        vm.serializeAddress(c, "ParkedSet", address(d_parked));
        vm.serializeAddress(c, "POARegistry", address(d_poa));
        vm.serializeAddress(c, "SafetyPause", address(d_pause));
        vm.serializeAddress(c, "CharterAnchor", address(d_charter));
        vm.serializeAddress(c, "UpgradeGate", address(d_upgrades));
        string memory contractsJson = vm.serializeAddress(c, "CheckpointPublisher", address(d_checkpoints));
        string memory json = string.concat(
            "{\"chainId\": ", vm.toString(block.chainid), ", \"fromBlock\": 0, \"contracts\": ", contractsJson, "}"
        );
        vm.writeJson(json, _out());
        console.log("local demo deployments written to", _out());
    }

    function _registerPoa(POARegistry poa, uint256 parkTag) internal {
        POARegistry.RegistrationInput memory input = POARegistry.RegistrationInput({
            poaId: POA_ID,
            name: "Local Demo Office",
            office: "State Representative",
            jurisdiction: "Local Demo District",
            filingRef: keccak256("local-demo-filing"),
            termStart: uint64(block.timestamp),
            termEnd: uint64(block.timestamp + 730 days),
            principalKey: principal
        });
        bytes32[] memory stmts = new bytes32[](2);
        stmts[0] = keccak256("local-demo-attester-statement");
        stmts[1] = keccak256("local-demo-oracle-statement");
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = _sign(POA_VERIFIER1_PK, poa.registrationDigest(input, stmts[0]));
        sigs[1] = _sign(POA_VERIFIER2_PK, poa.registrationDigest(input, stmts[1]));
        poa.registerPOA(input, stmts, sigs, parkTag);
    }

    function _load() internal {
        string memory raw = vm.readFile(_out());
        d_parked = ParkedSet(vm.parseJsonAddress(raw, ".contracts.ParkedSet"));
        d_groups = DistrictGroups(vm.parseJsonAddress(raw, ".contracts.DistrictGroups"));
        d_revocations = RevocationRegistry(vm.parseJsonAddress(raw, ".contracts.RevocationRegistry"));
        d_poa = POARegistry(vm.parseJsonAddress(raw, ".contracts.POARegistry"));
        d_pause = SafetyPause(vm.parseJsonAddress(raw, ".contracts.SafetyPause"));
        d_charter = CharterAnchor(vm.parseJsonAddress(raw, ".contracts.CharterAnchor"));
        d_upgrades = UpgradeGate(vm.parseJsonAddress(raw, ".contracts.UpgradeGate"));
        d_checkpoints = CheckpointPublisher(vm.parseJsonAddress(raw, ".contracts.CheckpointPublisher"));
    }

    /// @notice Stage two: parked-set batch, Safety Pause, upgrade proposal and anchored checkpoint.
    ///         Call after the chain clock has moved past the parked-set batch interval.
    function finish() external {
        _init();
        _load();

        vm.startBroadcast();
        uint256[] memory dummies = new uint256[](20);
        for (uint256 i; i < 20; i++) {
            dummies[i] = 700000 + i;
        }
        ParkedSet(d_parked).flushBatch(dummies, new uint256[](0), new uint256[][](0), new uint256[][](0));

        uint256 scope = SafetyPause(d_pause).SCOPE_ENROLLMENT();
        bytes32 reason = keccak256("local-demo-pause-reason");
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes32 digest =
            SafetyPause(d_pause).pauseDigest(SafetyPause(d_pause).pauseCount() + 1, scope, reason, deadline);
        // Guardians 0, 3 (jurisdiction 0), 1, 4 (jurisdiction 1) and 2 (jurisdiction 2).
        uint256[5] memory idx = [uint256(0), 3, 1, 4, 2];
        bytes[] memory sigs = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            sigs[i] = _sign(0x2001 + idx[i], digest);
        }
        uint256 pauseId = SafetyPause(d_pause).triggerPause(scope, reason, deadline, sigs);
        SafetyPause(d_pause)
            .publishFullReason(pauseId, keccak256("local-demo-full-reason"), "local-demo://pause-reason");
        SafetyPause(d_pause).liftPauseByGovernance(keccak256("local-demo-lift"));
        vm.stopBroadcast();

        bytes32 manifest = keccak256("local-demo-manifest");
        vm.startBroadcast(ORACLE_PK);
        UpgradeGate(d_upgrades)
            .propose(
                UpgradeGate.ProposalInput({
                    moduleId: keccak256("local-demo-module"),
                    newImplementation: vm.addr(0xB005),
                    upgradeClass: UpgradeGate.UpgradeClass.Standard,
                    decisionId: keccak256("local-demo-decision"),
                    manifestHash: manifest,
                    conformanceReportHash: manifest,
                    auditHash: keccak256("local-demo-audit"),
                    charterHash: CharterAnchor(d_charter).charterHash(),
                    requiresFidelity: false
                })
            );
        vm.stopBroadcast();

        vm.startBroadcast();
        CheckpointPublisher.CheckpointInput memory input = CheckpointPublisher.CheckpointInput({
            treeSize: 1,
            openRecordRoot: keccak256("local-demo-open-record-root"),
            schemaSetHash: keccak256("local-demo-schema-set"),
            groupsRoot: bytes32(DistrictGroups(d_groups).root(DISTRICT)),
            nullifiersRoot: bytes32(0),
            revocationRoot: bytes32(RevocationRegistry(d_revocations).revRoot()),
            parkedRoot: bytes32(ParkedSet(d_parked).parkedRoot()),
            poaLogHash: POARegistry(d_poa).globalAuditHash(),
            conformanceStatusHash: keccak256("local-demo-conformance"),
            pqBundleHash: keccak256("local-demo-pq-bundle"),
            pausedAtCheckpoint: false
        });
        bytes32 cd = CheckpointPublisher(d_checkpoints)
            .checkpointDigest(CheckpointPublisher(d_checkpoints).latestSequence() + 1, input);
        bytes[] memory cs = new bytes[](3);
        cs[0] = _sign(CHECKPOINT_SIGNER1_PK, cd);
        cs[1] = _sign(CHECKPOINT_SIGNER2_PK, cd);
        cs[2] = _sign(CHECKPOINT_SIGNER3_PK, cd);
        CheckpointPublisher(d_checkpoints).publish(input, cs);
        vm.stopBroadcast();
    }

    function _sign(uint256 pk, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    /// @dev UTC year and month of `timestamp` as YYYYMM (Howard Hinnant's civil-date algorithm).
    function _epochMonth(uint256 timestamp) internal pure returns (uint32) {
        uint256 z = timestamp / 1 days + 719468;
        uint256 era = z / 146097;
        uint256 doe = z - era * 146097;
        uint256 yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        uint256 doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        uint256 mp = (5 * doy + 2) / 153;
        uint256 month = mp < 10 ? mp + 3 : mp - 9;
        uint256 year = yoe + era * 400 + (month <= 2 ? 1 : 0);
        return uint32(year * 100 + month);
    }
}

/// @notice LOCAL DEVELOPMENT ONLY. Submits a mock heartbeat using the roots current at execution time.
contract LocalHeartbeatSubmitter {
    HeartbeatGate public immutable heartbeat;
    DistrictGroups public immutable groups;
    RevocationRegistry public immutable revocations;

    constructor(HeartbeatGate heartbeat_, DistrictGroups groups_, RevocationRegistry revocations_) {
        heartbeat = heartbeat_;
        groups = groups_;
        revocations = revocations_;
    }

    function submit(bytes32 districtId, uint256 nullifier, uint256 newCommitment) external {
        IHeartbeatVerifier.HeartbeatSignals memory h = IHeartbeatVerifier.HeartbeatSignals({
            districtId: districtId,
            enrolledRoot: groups.root(districtId),
            revRoot: revocations.revRoot(),
            oracleKeysRoot: revocations.oracleKeysRoot(),
            epoch: heartbeat.currentEpoch(),
            nullifier: nullifier,
            newCommitment: newCommitment
        });
        heartbeat.refresh(h, abi.encode(keccak256(abi.encode(h))));
    }
}
