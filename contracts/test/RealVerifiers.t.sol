// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {SemaphoreVerifier} from "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";
import {ISemaphoreFull as ISemaphore} from "../src/interfaces/ISemaphoreFull.sol";
import {AttesterRegistry} from "../src/AttesterRegistry.sol";
import {UniquenessSet} from "../src/UniquenessSet.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {EnrollmentGate} from "../src/EnrollmentGate.sol";
import {RevocationRegistry} from "../src/RevocationRegistry.sol";
import {HeartbeatGate} from "../src/HeartbeatGate.sol";
import {ParkedSet} from "../src/ParkedSet.sol";
import {IEnrollmentVerifier} from "../src/interfaces/IEnrollmentVerifier.sol";
import {IHeartbeatVerifier} from "../src/interfaces/IHeartbeatVerifier.sol";
import {IParkedVerifier} from "../src/interfaces/IParkedVerifier.sol";
import {Groth16BN254} from "../src/verifiers/Groth16BN254.sol";
import {EnrollmentGroth16Verifier} from "../src/verifiers/EnrollmentGroth16Verifier.sol";
import {Groth16EnrollmentVerifier} from "../src/verifiers/Groth16EnrollmentVerifier.sol";
import {HeartbeatGroth16Verifier} from "../src/verifiers/HeartbeatGroth16Verifier.sol";
import {Groth16HeartbeatVerifier} from "../src/verifiers/Groth16HeartbeatVerifier.sol";
import {ParkedGroth16Verifier} from "../src/verifiers/ParkedGroth16Verifier.sol";
import {Groth16ParkedVerifier} from "../src/verifiers/Groth16ParkedVerifier.sol";

/// @title RealVerifiersTest
/// @notice End-to-end Foundry integration tests wiring the Apache-2.0 BN254 Groth16 verifiers
///         into EnrollmentGate, HeartbeatGate, and ParkedSet with real Circom/snarkjs proofs.
contract RealVerifiersTest is Test {
    bytes32 internal constant D1 = keccak256("district-1");
    bytes32 internal constant D2 = keccak256("district-2");
    bytes32 internal constant DOMAIN = keccak256("sr-test-domain");
    bytes32 internal constant AAN = keccak256("network-a");
    bytes32 internal constant BAN = keccak256("network-b");
    uint32 internal constant EPOCH_MONTH = 202610;
    uint256 internal constant ORACLE1_PK = 0xA1001;
    uint256 internal constant ORACLE2_PK = 0xA1002;

    address internal gov = makeAddr("gov");
    address internal panel = makeAddr("panel");
    address internal jury = makeAddr("jury");

    ISemaphore internal semaphore;
    AttesterRegistry internal reg;
    UniquenessSet internal uniq;
    DistrictGroups internal dg;
    EnrollmentGate internal enrollGate;
    RevocationRegistry internal rev;
    HeartbeatGate internal hbGate;
    ParkedSet internal parked;

    Groth16EnrollmentVerifier internal enrollVer;
    Groth16HeartbeatVerifier internal hbVer;
    Groth16ParkedVerifier internal parkVer;

    string internal enrollJson;
    string internal hbJson;
    string internal parkedJson;

    function setUp() public {
        vm.warp(1_792_065_600); // 2026-10-15 12:00 UTC
        semaphore = ISemaphore(address(new Semaphore(ISemaphoreVerifier(address(new SemaphoreVerifier())))));

        reg = new AttesterRegistry(gov, panel, semaphore);
        uniq = new UniquenessSet(gov);
        dg = new DistrictGroups(gov, semaphore);
        enrollGate = new EnrollmentGate(gov, reg, uniq, dg, 7 days, 30 days);
        rev = new RevocationRegistry(gov, semaphore);
        hbGate = new HeartbeatGate(gov, semaphore, dg, rev, DOMAIN, 90 days, 30 days, 7 days);
        parked = new ParkedSet(gov, semaphore, 30 days, 20, 730 days);

        enrollVer = new Groth16EnrollmentVerifier(new EnrollmentGroth16Verifier());
        hbVer = new Groth16HeartbeatVerifier(new HeartbeatGroth16Verifier());
        parkVer = new Groth16ParkedVerifier(new ParkedGroth16Verifier());

        enrollJson = vm.readFile("test/fixtures/enrollment.json");
        hbJson = vm.readFile("test/fixtures/heartbeat.json");
        parkedJson = vm.readFile("test/fixtures/parked.json");

        vm.startPrank(gov);
        uniq.setEnrollmentGate(address(enrollGate));
        dg.setRoles(address(enrollGate), gov);
        dg.createDistrict(D1);
        dg.createDistrict(D2);
        enrollGate.setVerifier(enrollVer);

        reg.accreditNetwork(AAN, bytes32(0));
        reg.accreditNetwork(BAN, bytes32(0));
        string[] memory keyLeaves = vm.parseJsonStringArray(enrollJson, ".keyLeaves");
        reg.addKey(AAN, vm.parseUint(keyLeaves[0]));
        reg.addKey(AAN, vm.parseUint(keyLeaves[1]));
        reg.addKey(BAN, vm.parseUint(keyLeaves[2]));

        rev.setOracleKeysRoot(vm.parseUint(vm.parseJsonString(hbJson, ".oracleKeysRoot")));
        rev.setReviewJury(jury);
        rev.addOracle(vm.addr(ORACLE1_PK));
        rev.addOracle(vm.addr(ORACLE2_PK));

        hbGate.setVerifier(hbVer);
        parked.setVerifier(parkVer);
        vm.stopPrank();
    }

    // ---------------------------------------------------------------- helpers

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

    function _loadEnroll(string memory name)
        internal
        view
        returns (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory proof)
    {
        string memory p = string.concat(".", name);
        s = IEnrollmentVerifier.EnrollmentSignals({
            attesterRoot: vm.parseUint(vm.parseJsonString(enrollJson, ".attesterRoot")),
            districtId: D1,
            dun: bytes32(vm.parseUint(vm.parseJsonString(enrollJson, string.concat(p, ".dun")))),
            identityCommitment: vm.parseUint(vm.parseJsonString(enrollJson, string.concat(p, ".commitment"))),
            epochMonth: EPOCH_MONTH
        });
        proof = _decodeProof(enrollJson, p);
    }

    function _loadHeartbeat(string memory name)
        internal
        view
        returns (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof)
    {
        string memory p = string.concat(".", name);
        s = IHeartbeatVerifier.HeartbeatSignals({
            districtId: D1,
            enrolledRoot: vm.parseUint(vm.parseJsonString(hbJson, ".enrolledRoot")),
            revRoot: vm.parseUint(vm.parseJsonString(hbJson, string.concat(p, ".revRoot"))),
            oracleKeysRoot: vm.parseUint(vm.parseJsonString(hbJson, ".oracleKeysRoot")),
            epoch: vm.parseUint(vm.parseJsonString(hbJson, string.concat(p, ".epoch"))),
            nullifier: vm.parseUint(vm.parseJsonString(hbJson, string.concat(p, ".nullifier"))),
            newCommitment: vm.parseUint(vm.parseJsonString(hbJson, string.concat(p, ".newCommitment")))
        });
        proof = _decodeProof(hbJson, p);
    }

    function _loadParked(string memory name) internal view returns (uint256 parkTag, bytes memory proof) {
        string memory p = string.concat(".", name);
        parkTag = vm.parseUint(vm.parseJsonString(parkedJson, string.concat(p, ".parkTag")));
        proof = _decodeProof(parkedJson, p);
    }

    function _seedEnrolledForHeartbeat() internal {
        string[] memory comms = vm.parseJsonStringArray(hbJson, ".enrolledCommitments");
        uint256[] memory leaves = new uint256[](comms.length);
        for (uint256 i; i < comms.length; i++) {
            leaves[i] = vm.parseUint(comms[i]);
        }
        vm.prank(address(enrollGate));
        dg.insertBatch(D1, leaves);
        assertEq(dg.root(D1), vm.parseUint(vm.parseJsonString(hbJson, ".enrolledRoot")));
    }

    function _dummies(uint256 count, uint256 base) internal pure returns (uint256[] memory d) {
        d = new uint256[](count);
        for (uint256 i; i < count; i++) {
            d[i] = base + i + 1;
        }
    }

    // ---------------------------------------------------------------- Enrollment tests

    function test_Enrollment_RealProofEnrollsAndRejectsTamperedOrReplayed() public {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory proof) = _loadEnroll("citizenA");

        // Tampered proof byte rejected
        bytes memory tampered = bytes.concat(proof);
        tampered[0] ^= 0x01;
        vm.expectRevert(EnrollmentGate.InvalidProof.selector);
        enrollGate.enroll(s, tampered);

        // Malformed proof length rejected without decode revert
        assertFalse(enrollVer.verify(s, hex"1234"));
        vm.expectRevert(EnrollmentGate.InvalidProof.selector);
        enrollGate.enroll(s, hex"1234");

        // Out-of-field scalar rejected (save/restore since memory struct assignment aliases)
        uint256 savedRoot = s.attesterRoot;
        s.attesterRoot = Groth16BN254.SNARK_SCALAR_FIELD;
        assertFalse(enrollVer.verify(s, proof));
        s.attesterRoot = savedRoot;

        // Valid proof enrolls
        enrollGate.enroll(s, proof);
        assertEq(enrollGate.queued(D1), 1);

        // Replay of same DUN reverts
        vm.expectRevert(UniquenessSet.DuplicateDun.selector);
        enrollGate.enroll(s, proof);
    }

    // ---------------------------------------------------------------- Heartbeat tests

    function test_Heartbeat_RealProofRefreshesAndInsertsActiveCommitment() public {
        _seedEnrolledForHeartbeat();
        (IHeartbeatVerifier.HeartbeatSignals memory sa, bytes memory pa) = _loadHeartbeat("citizenAEpoch0");
        (IHeartbeatVerifier.HeartbeatSignals memory sb, bytes memory pb) = _loadHeartbeat("citizenBEpoch0");

        hbGate.refresh(sa, pa);
        hbGate.refresh(sb, pb);

        assertEq(hbGate.activeSize(D1, 0), 2);
        uint256 activeGid = hbGate.activeGroupOf(D1, 0);
        assertTrue(semaphore.hasMember(activeGid, sa.newCommitment));
        assertTrue(semaphore.hasMember(activeGid, sb.newCommitment));
        assertTrue(hbGate.isActiveRoot(D1, hbGate.activeRoot(D1, 0)));
    }

    function test_Heartbeat_ReplayNullifierReverts() public {
        _seedEnrolledForHeartbeat();
        (IHeartbeatVerifier.HeartbeatSignals memory sa, bytes memory pa) = _loadHeartbeat("citizenAEpoch0");

        hbGate.refresh(sa, pa);
        vm.expectRevert(HeartbeatGate.NullifierUsed.selector);
        hbGate.refresh(sa, pa);
    }

    function test_Heartbeat_NextEpochRestoresWithFreshUnlinkableCommitment() public {
        _seedEnrolledForHeartbeat();
        (IHeartbeatVerifier.HeartbeatSignals memory s0, bytes memory p0) = _loadHeartbeat("citizenAEpoch0");
        (IHeartbeatVerifier.HeartbeatSignals memory s1, bytes memory p1) = _loadHeartbeat("citizenAEpoch1");

        hbGate.refresh(s0, p0);
        vm.warp(block.timestamp + 90 days);
        assertEq(hbGate.currentEpoch(), 1);

        hbGate.refresh(s1, p1);
        assertEq(hbGate.activeSize(D1, 1), 1);
        assertTrue(s0.newCommitment != s1.newCommitment);
        assertTrue(s0.nullifier != s1.nullifier);
    }

    function test_Heartbeat_NonEmptyRevocationRootSucceeds() public {
        _seedEnrolledForHeartbeat();
        uint256 unrelatedRevTag = vm.parseUint(vm.parseJsonString(hbJson, ".unrelatedRevTag"));
        vm.prank(jury);
        rev.revokeForFraud(unrelatedRevTag, keccak256("unrelated-fraud"));
        assertEq(rev.revRoot(), vm.parseUint(vm.parseJsonString(hbJson, ".nonEmptyRevRoot")));

        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory p) = _loadHeartbeat("citizenAEpoch0WithRev");
        hbGate.refresh(s, p);
        assertEq(hbGate.activeSize(D1, 0), 1);
    }

    function test_Heartbeat_TamperedProofAndWrongPublicInputsRejected() public {
        _seedEnrolledForHeartbeat();
        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory p) = _loadHeartbeat("citizenAEpoch0");

        // Tampered proof byte
        bytes memory tampered = bytes.concat(p);
        tampered[15] ^= 0x80;
        assertFalse(hbVer.verify(s, tampered));
        vm.expectRevert(HeartbeatGate.InvalidProof.selector);
        hbGate.refresh(s, tampered);

        // Malformed proof length
        assertFalse(hbVer.verify(s, hex"deadbeef"));

        // Sanity check: unmodified signals verify
        assertTrue(hbVer.verify(s, p));

        // Wrong district (each mutation restored so each check tests a single tampered field)
        s.districtId = D2;
        assertFalse(hbVer.verify(s, p));
        s.districtId = D1;

        // Wrong revRoot
        uint256 origRev = s.revRoot;
        s.revRoot = 12345;
        assertFalse(hbVer.verify(s, p));
        s.revRoot = origRev;

        // Wrong oracleKeysRoot
        uint256 origOracle = s.oracleKeysRoot;
        s.oracleKeysRoot = 99999;
        assertFalse(hbVer.verify(s, p));
        s.oracleKeysRoot = origOracle;

        // Wrong epoch
        uint256 origEpoch = s.epoch;
        s.epoch = 1;
        assertFalse(hbVer.verify(s, p));
        s.epoch = origEpoch;

        // Wrong nullifier
        uint256 origNull = s.nullifier;
        s.nullifier = origNull + 1;
        assertFalse(hbVer.verify(s, p));
        s.nullifier = origNull;

        // Wrong newCommitment
        uint256 origComm = s.newCommitment;
        s.newCommitment = origComm + 1;
        assertFalse(hbVer.verify(s, p));
        s.newCommitment = origComm;

        // Out-of-field scalar (>= SNARK_SCALAR_FIELD)
        s.nullifier = Groth16BN254.SNARK_SCALAR_FIELD;
        assertFalse(hbVer.verify(s, p));
        s.nullifier = origNull;
        assertTrue(hbVer.verify(s, p));
    }

    // ---------------------------------------------------------------- ParkedSet tests

    function test_ParkedSet_RealParkAndUnparkLifecycle() public {
        (uint256 tagA, bytes memory parkProofA) = _loadParked("citizenAPark");
        (, bytes memory unparkProofA) = _loadParked("citizenAUnpark");
        (uint256 tagB, bytes memory parkProofB) = _loadParked("citizenBPark");

        // Self-park both citizens with real Groth16 proofs
        parked.queuePark(tagA, parkProofA);
        parked.queuePark(tagB, parkProofB);
        assertEq(parked.pendingParkCount(), 2);

        // Flush batch after 30 days with 20 dummy commitments
        vm.warp(block.timestamp + 30 days);
        uint256[] memory empty = new uint256[](0);
        uint256[][] memory emptySib = new uint256[][](0);
        parked.flushBatch(_dummies(20, 9000), empty, emptySib, emptySib);
        assertEq(parked.pendingParkCount(), 0);
        assertTrue(parked.parkedRoot() != 0);

        // Cooling-off enforced even with a valid real unpark proof
        vm.expectRevert(ParkedSet.CoolingOffActive.selector);
        parked.queueUnpark(tagA, unparkProofA);

        // After 24-month cooling-off, real unpark proof queues removal
        vm.warp(block.timestamp + 730 days);
        parked.queueUnpark(tagA, unparkProofA);
        assertEq(parked.pendingUnparkCount(), 1);
    }

    function test_ParkedSet_CrossActionReplayAndTamperedProofsRejected() public {
        (uint256 tagA, bytes memory parkProofA) = _loadParked("citizenAPark");
        (, bytes memory unparkProofA) = _loadParked("citizenAUnpark");
        (uint256 tagB,) = _loadParked("citizenBPark");

        // Cross-action domain separation: unpark proof cannot be used to park
        assertFalse(parkVer.verifyPark(tagA, unparkProofA));
        vm.expectRevert(ParkedSet.InvalidProof.selector);
        parked.queuePark(tagA, unparkProofA);

        // Cross-action domain separation: park proof cannot be used to unpark
        assertFalse(parkVer.verifyUnpark(tagA, parkProofA));

        // Wrong parkTag rejected
        assertFalse(parkVer.verifyPark(tagB, parkProofA));
        assertFalse(parkVer.verifyUnpark(tagB, unparkProofA));

        // Tampered proof byte rejected
        bytes memory tampered = bytes.concat(parkProofA);
        tampered[42] ^= 0xff;
        assertFalse(parkVer.verifyPark(tagA, tampered));

        // Malformed proof length rejected
        assertFalse(parkVer.verifyPark(tagA, hex"abcd"));
        assertFalse(parkVer.verifyUnpark(tagA, hex"abcd"));

        // Zero and out-of-field parkTag rejected
        assertFalse(parkVer.verifyPark(0, parkProofA));
        assertFalse(parkVer.verifyPark(Groth16BN254.SNARK_SCALAR_FIELD, parkProofA));
        assertFalse(parkVer.verifyUnpark(Groth16BN254.SNARK_SCALAR_FIELD, unparkProofA));
    }
}
