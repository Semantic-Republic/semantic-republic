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
import {RevocationRegistry} from "../src/RevocationRegistry.sol";
import {HeartbeatGate} from "../src/HeartbeatGate.sol";
import {ActionNullifiers} from "../src/ActionNullifiers.sol";
import {EnrollmentGroth16Verifier} from "../src/verifiers/EnrollmentGroth16Verifier.sol";
import {Groth16EnrollmentVerifier} from "../src/verifiers/Groth16EnrollmentVerifier.sol";
import {HeartbeatGroth16Verifier} from "../src/verifiers/HeartbeatGroth16Verifier.sol";
import {Groth16HeartbeatVerifier} from "../src/verifiers/Groth16HeartbeatVerifier.sol";

/// @title WalletDemo
/// @notice Deploys and configures the local Republic contracts for the wallet-sdk
///         enroll -> heartbeat -> vote end-to-end demonstration without pre-running
///         citizen transactions, so the Wallet SDK drives every citizen action itself.
/// @dev Proof fixtures and verifying keys come from a local development Powers of Tau setup
///      (not a production ceremony). Local Anvil chain only; never use on a public network.
contract WalletDemo is Script {
    uint256 internal constant ORACLE1_PK = 0xA001;
    uint256 internal constant ORACLE2_PK = 0xA002;

    bytes32 internal constant DISTRICT = keccak256("district-1");
    bytes32 internal constant NETWORK_A = keccak256("local-demo-attester-network-a");
    bytes32 internal constant NETWORK_B = keccak256("local-demo-attester-network-b");
    bytes32 internal constant ACTIONS_DOMAIN = keccak256("sr.actions");
    bytes32 internal constant HEARTBEAT_DOMAIN = keccak256("sr.heartbeat");
    uint32 internal constant FIXTURE_EPOCH_MONTH = 202610;

    address internal gov;
    address internal panel;
    address internal d_semaphore;
    AttesterRegistry internal d_attesters;
    UniquenessSet internal d_uniqueness;
    DistrictGroups internal d_groups;
    EnrollmentGate internal d_enrollment;
    RevocationRegistry internal d_revocations;
    HeartbeatGate internal d_heartbeat;
    ActionNullifiers internal d_actions;
    EnrollmentGroth16Verifier internal d_enrollmentRawVerifier;
    Groth16EnrollmentVerifier internal d_enrollmentVerifier;
    HeartbeatGroth16Verifier internal d_heartbeatRawVerifier;
    Groth16HeartbeatVerifier internal d_heartbeatVerifier;

    function _out() internal view returns (string memory) {
        return vm.envOr("WALLET_DEMO_OUT", string("local-demo/wallet-deployments.json"));
    }

    function run() external {
        gov = vm.envOr("LOCAL_DEMO_GOVERNANCE", DEFAULT_SENDER);
        panel = vm.addr(0xB001);

        vm.startBroadcast();
        _deploy();
        _configure();
        vm.stopBroadcast();

        _writeManifest();
        console.log("wallet demo deployments written to", _out());
    }

    function _deploy() internal {
        d_semaphore = address(new Semaphore(ISemaphoreVerifier(address(new SemaphoreVerifier()))));
        ISemaphoreFull sem = ISemaphoreFull(d_semaphore);

        d_attesters = new AttesterRegistry(gov, panel, sem);
        d_uniqueness = new UniquenessSet(gov);
        d_groups = new DistrictGroups(gov, sem);
        // Zero batch interval lets the demo flush the enrollment queue immediately.
        d_enrollment = new EnrollmentGate(gov, d_attesters, d_uniqueness, d_groups, 0, 30 days);
        require(
            d_enrollment.isAcceptableEpochMonth(FIXTURE_EPOCH_MONTH),
            "WalletDemo: start anvil with --timestamp 1792065600 (2026-10-15T12:00:00Z)"
        );

        d_revocations = new RevocationRegistry(gov, sem);
        d_heartbeat = new HeartbeatGate(gov, sem, d_groups, d_revocations, HEARTBEAT_DOMAIN, 90 days, 30 days, 1 days);
        d_actions = new ActionNullifiers(sem, d_groups, ACTIONS_DOMAIN);

        // Real Apache-2.0 BN254 Groth16 verifiers (dev Powers of Tau verifying keys).
        d_enrollmentRawVerifier = new EnrollmentGroth16Verifier();
        d_enrollmentVerifier = new Groth16EnrollmentVerifier(d_enrollmentRawVerifier);
        d_heartbeatRawVerifier = new HeartbeatGroth16Verifier();
        d_heartbeatVerifier = new Groth16HeartbeatVerifier(d_heartbeatRawVerifier);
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
            "WalletDemo: attester root mismatch"
        );

        d_uniqueness.setEnrollmentGate(address(d_enrollment));
        d_groups.createDistrict(DISTRICT);
        d_enrollment.setVerifier(d_enrollmentVerifier);

        d_revocations.addOracle(vm.addr(ORACLE1_PK));
        d_revocations.addOracle(vm.addr(ORACLE2_PK));
        d_revocations.setOracleKeysRoot(vm.parseUint(vm.parseJsonString(hbJson, ".oracleKeysRoot")));
        d_heartbeat.setVerifier(d_heartbeatVerifier);

        // Seed existing district members from heartbeat.json so heartbeat.json's enrolledRoot
        // is in the district's recent-root history when the Wallet SDK submits enrollment,
        // flushes the batch, submits a heartbeat, and casts a Semaphore v4 vote.
        string[] memory hbCommitments = vm.parseJsonStringArray(hbJson, ".enrolledCommitments");
        uint256[] memory hbLeaves = new uint256[](hbCommitments.length);
        for (uint256 i; i < hbCommitments.length; i++) {
            hbLeaves[i] = vm.parseUint(hbCommitments[i]);
        }
        d_groups.setRoles(gov, gov);
        d_groups.insertBatch(DISTRICT, hbLeaves);
        d_groups.setRoles(address(d_enrollment), gov);
        require(
            d_groups.root(DISTRICT) == vm.parseUint(vm.parseJsonString(hbJson, ".enrolledRoot")),
            "WalletDemo: heartbeat enrolled root mismatch"
        );
    }

    function _writeManifest() internal {
        string memory c = "contracts";
        vm.serializeAddress(c, "Semaphore", d_semaphore);
        vm.serializeAddress(c, "AttesterRegistry", address(d_attesters));
        vm.serializeAddress(c, "UniquenessSet", address(d_uniqueness));
        vm.serializeAddress(c, "DistrictGroups", address(d_groups));
        vm.serializeAddress(c, "EnrollmentGate", address(d_enrollment));
        vm.serializeAddress(c, "RevocationRegistry", address(d_revocations));
        vm.serializeAddress(c, "HeartbeatGate", address(d_heartbeat));
        vm.serializeAddress(c, "ActionNullifiers", address(d_actions));
        vm.serializeAddress(c, "EnrollmentGroth16Verifier", address(d_enrollmentRawVerifier));
        vm.serializeAddress(c, "Groth16EnrollmentVerifier", address(d_enrollmentVerifier));
        vm.serializeAddress(c, "HeartbeatGroth16Verifier", address(d_heartbeatRawVerifier));
        string memory contractsJson = vm.serializeAddress(c, "Groth16HeartbeatVerifier", address(d_heartbeatVerifier));

        string memory json = string.concat(
            "{\"chainId\": ",
            vm.toString(block.chainid),
            ", \"fromBlock\": 0, \"districtId\": \"",
            vm.toString(DISTRICT),
            "\", \"actionsDomain\": \"",
            vm.toString(ACTIONS_DOMAIN),
            "\", \"contracts\": ",
            contractsJson,
            "}"
        );
        vm.writeJson(json, _out());
    }
}
