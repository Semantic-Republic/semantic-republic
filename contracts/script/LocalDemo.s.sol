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
import {EnrollmentGroth16Verifier} from "../src/verifiers/EnrollmentGroth16Verifier.sol";
import {Groth16EnrollmentVerifier} from "../src/verifiers/Groth16EnrollmentVerifier.sol";
import {HeartbeatGroth16Verifier} from "../src/verifiers/HeartbeatGroth16Verifier.sol";
import {Groth16HeartbeatVerifier} from "../src/verifiers/Groth16HeartbeatVerifier.sol";
import {ParkedGroth16Verifier} from "../src/verifiers/ParkedGroth16Verifier.sol";
import {Groth16ParkedVerifier} from "../src/verifiers/Groth16ParkedVerifier.sol";

/// @title LocalDemo
/// @notice LOCAL DEVELOPMENT ONLY. Deploys the Republic contracts and Apache-2.0 BN254 Groth16 verifiers
///         to a local Anvil chain and runs a sample lifecycle using the checked-in local development
///         Powers of Tau proof fixtures so the Open Record explorer can read real contract events.
/// @dev Two stages, because some steps wait for a time interval that only the chain clock can pass:
///      - `run()` deploys every contract and real BN254 Groth16 verifier, accredits attester networks,
///        verifies real Groth16 proofs for heartbeat, enrollment, and parking, flushes a district batch,
///        and registers a Public Office Account with Audit Log entries. It writes the deployed addresses
///        as JSON to LOCAL_DEMO_OUT. Start Anvil with `--timestamp 1792065600` (2026-10-15T12:00:00Z) so
///        block time matches the `202610` issuance month in `test/fixtures/enrollment.json`.
///      - `finish()` runs after the caller moves the chain clock past the parked-set batch interval. It
///        publishes the parked-set batch, triggers and lifts a Safety Pause, records an upgrade proposal,
///        and anchors a checkpoint.
///      Proof fixtures and verifying keys come from a local development Powers of Tau setup (not a
///      production ceremony). Every signing key used here is a public test key: the funded Anvil
///      development accounts or small public test numbers. Never use this script or its keys on a
///      public network.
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

    // Matches the district public signal in test/fixtures/enrollment.json and test/fixtures/heartbeat.json.
    bytes32 internal constant DISTRICT = keccak256("district-1");
    bytes32 internal constant NETWORK_A = keccak256("local-demo-attester-network-a");
    bytes32 internal constant NETWORK_B = keccak256("local-demo-attester-network-b");
    bytes32 internal constant POA_ID = keccak256("local-demo-poa");
    uint32 internal constant FIXTURE_EPOCH_MONTH = 202610;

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

    EnrollmentGroth16Verifier internal d_enrollmentRawVerifier;
    Groth16EnrollmentVerifier internal d_enrollmentVerifier;
    HeartbeatGroth16Verifier internal d_heartbeatRawVerifier;
    Groth16HeartbeatVerifier internal d_heartbeatVerifier;
    ParkedGroth16Verifier internal d_parkedRawVerifier;
    Groth16ParkedVerifier internal d_parkedVerifier;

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

    /// @notice Stage one: deploy and run heartbeat, enrollment, parking and POA steps with real Groth16 proofs.
    function run() external {
        _init();
        vm.startBroadcast();
        _deployContracts();
        _configure();
        _runHeartbeat();
        _runEnrollment();
        _runParkingAndPoa();
        vm.stopBroadcast();

        vm.startBroadcast(PRINCIPAL_PK);
        d_poa.recordPrincipalAction(POA_ID, POARegistry.AuditKind.Pledge, keccak256("local-demo-pledge"), 0);
        d_poa.recordPrincipalAction(POA_ID, POARegistry.AuditKind.Post, keccak256("local-demo-post"), 0);
        vm.stopBroadcast();

        _writeDeployments();
        console.log("local demo deployments written to", _out());
    }

    function _deployContracts() internal {
        d_semaphore = address(new Semaphore(ISemaphoreVerifier(address(new SemaphoreVerifier()))));
        ISemaphoreFull sem = ISemaphoreFull(d_semaphore);
        d_attesters = new AttesterRegistry(gov, panel, sem);
        d_uniqueness = new UniquenessSet(gov);
        d_groups = new DistrictGroups(gov, sem);
        // A zero batch interval lets the demo flush the enrollment queue in the same run.
        d_enrollment = new EnrollmentGate(gov, d_attesters, d_uniqueness, d_groups, 0, 30 days);
        require(
            d_enrollment.isAcceptableEpochMonth(FIXTURE_EPOCH_MONTH),
            "LocalDemo: start anvil with --timestamp 1792065600 (2026-10-15T12:00:00Z)"
        );
        d_revocations = new RevocationRegistry(gov, sem);
        d_heartbeat =
            new HeartbeatGate(gov, sem, d_groups, d_revocations, keccak256("sr.heartbeat"), 90 days, 30 days, 1 days);
        d_parked = new ParkedSet(gov, sem, 30 days, 20, 730 days);

        // Real Apache-2.0 BN254 Groth16 verifiers (dev-only Powers of Tau verifying keys).
        d_enrollmentRawVerifier = new EnrollmentGroth16Verifier();
        d_enrollmentVerifier = new Groth16EnrollmentVerifier(d_enrollmentRawVerifier);
        d_heartbeatRawVerifier = new HeartbeatGroth16Verifier();
        d_heartbeatVerifier = new Groth16HeartbeatVerifier(d_heartbeatRawVerifier);
        d_parkedRawVerifier = new ParkedGroth16Verifier();
        d_parkedVerifier = new Groth16ParkedVerifier(d_parkedRawVerifier);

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
    }

    function _configure() internal {
        string memory enrollJson = vm.readFile("test/fixtures/enrollment.json");
        string memory hbJson = vm.readFile("test/fixtures/heartbeat.json");

        d_attesters.accreditNetwork(NETWORK_A, keccak256("local-demo-network-a-metadata"));
        d_attesters.accreditNetwork(NETWORK_B, keccak256("local-demo-network-b-metadata"));
        string[] memory keyLeaves = vm.parseJsonStringArray(enrollJson, ".keyLeaves");
        d_attesters.addKey(NETWORK_A, vm.parseUint(keyLeaves[0]));
        d_attesters.addKey(NETWORK_A, vm.parseUint(keyLeaves[1]));
        d_attesters.addKey(NETWORK_B, vm.parseUint(keyLeaves[2]));
        require(
            d_attesters.attesterRoot() == vm.parseUint(vm.parseJsonString(enrollJson, ".attesterRoot")),
            "LocalDemo: attester root mismatch"
        );

        d_uniqueness.setEnrollmentGate(address(d_enrollment));
        d_groups.createDistrict(DISTRICT);
        d_enrollment.setVerifier(d_enrollmentVerifier);
        d_revocations.addOracle(vm.addr(ORACLE1_PK));
        d_revocations.addOracle(vm.addr(ORACLE2_PK));
        d_revocations.setOracleKeysRoot(vm.parseUint(vm.parseJsonString(hbJson, ".oracleKeysRoot")));
        d_heartbeat.setVerifier(d_heartbeatVerifier);
        d_parked.setVerifier(d_parkedVerifier);
        d_parked.setPoaRegistrar(address(d_poa));
    }

    function _runHeartbeat() internal {
        string memory hbJson = vm.readFile("test/fixtures/heartbeat.json");
        string[] memory hbCommitments = vm.parseJsonStringArray(hbJson, ".enrolledCommitments");
        uint256[] memory hbLeaves = new uint256[](hbCommitments.length);
        for (uint256 i; i < hbCommitments.length; i++) {
            hbLeaves[i] = vm.parseUint(hbCommitments[i]);
        }
        // Seed the district with heartbeat.json's fixture commitments so the live DistrictGroups root
        // matches enrolledRoot, then hand the enrollmentGate role to EnrollmentGate for enrollment.
        d_groups.setRoles(gov, gov);
        d_groups.insertBatch(DISTRICT, hbLeaves);
        d_groups.setRoles(address(d_enrollment), gov);
        require(
            d_groups.root(DISTRICT) == vm.parseUint(vm.parseJsonString(hbJson, ".enrolledRoot")),
            "LocalDemo: heartbeat enrolled root mismatch"
        );

        (IHeartbeatVerifier.HeartbeatSignals memory hbSignals, bytes memory hbProof) =
            _loadHeartbeat(hbJson, "citizenAEpoch0");
        d_heartbeat.refresh(hbSignals, hbProof);
    }

    function _runEnrollment() internal {
        string memory enrollJson = vm.readFile("test/fixtures/enrollment.json");
        (IEnrollmentVerifier.EnrollmentSignals memory enrA, bytes memory enrProofA) =
            _loadEnroll(enrollJson, "citizenA");
        (IEnrollmentVerifier.EnrollmentSignals memory enrB, bytes memory enrProofB) =
            _loadEnroll(enrollJson, "citizenB");
        d_enrollment.enroll(enrA, enrProofA);
        d_enrollment.enroll(enrB, enrProofB);
        d_enrollment.flushBatch(DISTRICT);
    }

    function _runParkingAndPoa() internal {
        string memory parkedJson = vm.readFile("test/fixtures/parked.json");
        (uint256 parkTagA, bytes memory parkProofA) = _loadParked(parkedJson, "citizenAPark");
        uint256 parkTagB = vm.parseUint(vm.parseJsonString(parkedJson, ".citizenBPark.parkTag"));
        d_parked.queuePark(parkTagA, parkProofA);
        _registerPoa(d_poa, parkTagB);
    }

    function _writeDeployments() internal {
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
        vm.serializeAddress(c, "CheckpointPublisher", address(d_checkpoints));
        vm.serializeAddress(c, "EnrollmentGroth16Verifier", address(d_enrollmentRawVerifier));
        vm.serializeAddress(c, "Groth16EnrollmentVerifier", address(d_enrollmentVerifier));
        vm.serializeAddress(c, "HeartbeatGroth16Verifier", address(d_heartbeatRawVerifier));
        vm.serializeAddress(c, "Groth16HeartbeatVerifier", address(d_heartbeatVerifier));
        vm.serializeAddress(c, "ParkedGroth16Verifier", address(d_parkedRawVerifier));
        string memory contractsJson = vm.serializeAddress(c, "Groth16ParkedVerifier", address(d_parkedVerifier));
        string memory json = string.concat(
            "{\"chainId\": ", vm.toString(block.chainid), ", \"fromBlock\": 0, \"contracts\": ", contractsJson, "}"
        );
        vm.writeJson(json, _out());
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

    function _decodeProof(string memory json, string memory prefix) internal pure returns (bytes memory) {
        uint256[2] memory a = [
            vm.parseUint(vm.parseJsonString(json, string.concat(prefix, ".a[0]"))),
            vm.parseUint(vm.parseJsonString(json, string.concat(prefix, ".a[1]")))
        ];
        uint256[2][2] memory b = [
            [
                vm.parseUint(vm.parseJsonString(json, string.concat(prefix, ".b[0][0]"))),
                vm.parseUint(vm.parseJsonString(json, string.concat(prefix, ".b[0][1]")))
            ],
            [
                vm.parseUint(vm.parseJsonString(json, string.concat(prefix, ".b[1][0]"))),
                vm.parseUint(vm.parseJsonString(json, string.concat(prefix, ".b[1][1]")))
            ]
        ];
        uint256[2] memory c = [
            vm.parseUint(vm.parseJsonString(json, string.concat(prefix, ".c[0]"))),
            vm.parseUint(vm.parseJsonString(json, string.concat(prefix, ".c[1]")))
        ];
        return abi.encode(a, b, c);
    }

    function _loadEnroll(string memory json, string memory name)
        internal
        pure
        returns (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory proof)
    {
        string memory p = string.concat(".", name);
        s = IEnrollmentVerifier.EnrollmentSignals({
            attesterRoot: vm.parseUint(vm.parseJsonString(json, ".attesterRoot")),
            districtId: DISTRICT,
            dun: bytes32(vm.parseUint(vm.parseJsonString(json, string.concat(p, ".dun")))),
            identityCommitment: vm.parseUint(vm.parseJsonString(json, string.concat(p, ".commitment"))),
            epochMonth: FIXTURE_EPOCH_MONTH
        });
        proof = _decodeProof(json, p);
    }

    function _loadHeartbeat(string memory json, string memory name)
        internal
        pure
        returns (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof)
    {
        string memory p = string.concat(".", name);
        s = IHeartbeatVerifier.HeartbeatSignals({
            districtId: DISTRICT,
            enrolledRoot: vm.parseUint(vm.parseJsonString(json, ".enrolledRoot")),
            revRoot: vm.parseUint(vm.parseJsonString(json, string.concat(p, ".revRoot"))),
            oracleKeysRoot: vm.parseUint(vm.parseJsonString(json, ".oracleKeysRoot")),
            epoch: vm.parseUint(vm.parseJsonString(json, string.concat(p, ".epoch"))),
            nullifier: vm.parseUint(vm.parseJsonString(json, string.concat(p, ".nullifier"))),
            newCommitment: vm.parseUint(vm.parseJsonString(json, string.concat(p, ".newCommitment")))
        });
        proof = _decodeProof(json, p);
    }

    function _loadParked(string memory json, string memory name)
        internal
        pure
        returns (uint256 parkTag, bytes memory proof)
    {
        string memory p = string.concat(".", name);
        parkTag = vm.parseUint(vm.parseJsonString(json, string.concat(p, ".parkTag")));
        proof = _decodeProof(json, p);
    }

    function _sign(uint256 pk, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }
}
