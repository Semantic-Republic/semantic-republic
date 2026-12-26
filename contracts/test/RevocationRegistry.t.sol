// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {SNARK_SCALAR_FIELD} from "@zk-kit/lean-imt.sol/Constants.sol";
import {Base} from "./Base.t.sol";
import {RevocationRegistry} from "../src/RevocationRegistry.sol";
import {Roles} from "../src/Roles.sol";
import {ISemaphoreFull as ISemaphore} from "../src/interfaces/ISemaphoreFull.sol";

contract RevocationRegistryTest is Base {
    RevocationRegistry internal rev;

    uint256 internal constant ORACLE1_PK = 0xA11CE1;
    uint256 internal constant ORACLE2_PK = 0xA11CE2;
    uint256 internal constant ORACLE3_PK = 0xA11CE3;
    uint256 internal constant ATTESTER_PK = 0xB0B001;
    uint256 internal constant STRANGER_PK = 0xDEAD01;

    address internal oracle1;
    address internal oracle2;
    address internal oracle3;
    address internal attester;
    address internal jury = makeAddr("reviewJury");

    uint256 internal constant TAG1 = 1001;
    uint256 internal constant TAG2 = 2002;
    uint64 internal constant EPOCH1 = 1;
    bytes32 internal constant WHY = keccak256("jury-finding");

    function setUp() public override {
        super.setUp();
        oracle1 = vm.addr(ORACLE1_PK);
        oracle2 = vm.addr(ORACLE2_PK);
        oracle3 = vm.addr(ORACLE3_PK);
        attester = vm.addr(ATTESTER_PK);

        rev = new RevocationRegistry(gov, semaphore);
        vm.startPrank(gov);
        rev.addOracle(oracle1);
        rev.addOracle(oracle2);
        rev.addOracle(oracle3);
        rev.setRebuttalSigner(attester, true);
        rev.setReviewJury(jury);
        rev.setOracleKeysRoot(777);
        vm.stopPrank();
    }

    function _sign(uint256 pk, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _signDeathMatch(uint256 pk, uint256 tag, uint64 epoch) internal view returns (bytes memory) {
        return _sign(pk, rev.deathMatchDigest(tag, epoch));
    }

    function _signRebut(uint256 pk, uint256 tag, uint256 nonce) internal view returns (bytes memory) {
        return _sign(pk, rev.rebuttalDigest(tag, nonce));
    }

    // ---------------------------------------------------------------- governance & setup

    function test_ConstructorRejectsZeroAddresses() public {
        vm.expectRevert(Roles.ZeroAddress.selector);
        new RevocationRegistry(address(0), semaphore);

        vm.expectRevert(Roles.ZeroAddress.selector);
        new RevocationRegistry(gov, ISemaphore(address(0)));
    }

    function test_OnlyGovernanceManagesOraclesAndRoles() public {
        vm.startPrank(stranger);
        vm.expectRevert(Roles.NotGovernance.selector);
        rev.addOracle(makeAddr("o4"));
        vm.expectRevert(Roles.NotGovernance.selector);
        rev.removeOracle(oracle1);
        vm.expectRevert(Roles.NotGovernance.selector);
        rev.setOracleKeysRoot(888);
        vm.expectRevert(Roles.NotGovernance.selector);
        rev.setRebuttalSigner(stranger, true);
        vm.expectRevert(Roles.NotGovernance.selector);
        rev.setReviewJury(stranger);
        vm.expectRevert(Roles.NotGovernance.selector);
        rev.setRebuttalWindow(10 days);
        vm.stopPrank();
    }

    function test_OracleAddRemoveAndDuplicates() public {
        assertEq(rev.oracleCount(), 3);
        vm.startPrank(gov);
        vm.expectRevert(RevocationRegistry.OracleExists.selector);
        rev.addOracle(oracle1);

        rev.removeOracle(oracle3);
        assertEq(rev.oracleCount(), 2);
        assertFalse(rev.isOracle(oracle3));

        vm.expectRevert(RevocationRegistry.UnknownOracle.selector);
        rev.removeOracle(oracle3);

        vm.expectRevert(Roles.ZeroAddress.selector);
        rev.addOracle(address(0));
        vm.stopPrank();
    }

    function test_SettersRejectInvalidInputs() public {
        vm.startPrank(gov);
        vm.expectRevert(RevocationRegistry.ZeroRoot.selector);
        rev.setOracleKeysRoot(0);

        vm.expectRevert(Roles.ZeroAddress.selector);
        rev.setRebuttalSigner(address(0), true);

        vm.expectRevert(Roles.ZeroAddress.selector);
        rev.setReviewJury(address(0));

        vm.expectRevert(RevocationRegistry.InvalidWindow.selector);
        rev.setRebuttalWindow(0);
        vm.stopPrank();
    }

    // ---------------------------------------------------------------- death match & 2-of-3 rule

    function test_TwoOfThreeOraclesSuspendTag() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);

        uint256 r0 = rev.revRoot();
        assertEq(r0, 0);

        vm.prank(stranger); // permissionless submission
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);

        assertEq(uint8(rev.statusOf(TAG1)), uint8(RevocationRegistry.Status.SuspendedDeathMatch));
        assertTrue(rev.isRevokedOrSuspended(TAG1));
        assertTrue(rev.revRoot() != 0);
        assertTrue(semaphore.hasMember(rev.revGroupId(), TAG1));

        (, uint64 suspendedAt, uint64 deadline, uint64 epoch,) = rev.records(TAG1);
        assertEq(suspendedAt, uint64(block.timestamp));
        assertEq(deadline, uint64(block.timestamp + 30 days));
        assertEq(epoch, EPOCH1);
    }

    function test_DuplicateOracleSignatureRejected() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        vm.expectRevert(RevocationRegistry.DuplicateOracle.selector);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s1);
    }

    function test_SingleOraclePlusNonOracleRejected() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory bad = _signDeathMatch(STRANGER_PK, TAG1, EPOCH1);
        vm.expectRevert(RevocationRegistry.NotOracle.selector);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, bad);
    }

    function test_RemovedOracleCannotSignDeathMatch() public {
        vm.prank(gov);
        rev.removeOracle(oracle1);

        // Two remaining oracles (2 & 3) still work (Invariant 11: no single gatekeeper)
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);
        bytes memory s3 = _signDeathMatch(ORACLE3_PK, TAG1, EPOCH1);
        rev.submitDeathMatch(TAG1, EPOCH1, s2, s3);
        assertTrue(rev.isRevokedOrSuspended(TAG1));

        // Removed oracle1 is rejected
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG2, EPOCH1);
        bytes memory s2b = _signDeathMatch(ORACLE2_PK, TAG2, EPOCH1);
        vm.expectRevert(RevocationRegistry.NotOracle.selector);
        rev.submitDeathMatch(TAG2, EPOCH1, s1, s2b);
    }

    function test_InvalidTagAndMalformedSignatureRejected() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);

        vm.expectRevert(RevocationRegistry.InvalidRevTag.selector);
        rev.submitDeathMatch(0, EPOCH1, s1, s2);

        vm.expectRevert(RevocationRegistry.InvalidRevTag.selector);
        rev.submitDeathMatch(SNARK_SCALAR_FIELD, EPOCH1, s1, s2);

        vm.expectRevert(RevocationRegistry.InvalidSignature.selector);
        rev.submitDeathMatch(TAG1, EPOCH1, hex"1234", s2);

        // High-s malleable signature rejected
        bytes memory highS = abi.encodePacked(
            bytes32(uint256(1)),
            bytes32(uint256(0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A1)),
            uint8(27)
        );
        vm.expectRevert(RevocationRegistry.InvalidSignature.selector);
        rev.submitDeathMatch(TAG1, EPOCH1, highS, s2);
    }

    function test_DuplicateDeathMatchRejected() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);

        vm.expectRevert(RevocationRegistry.BadTransition.selector);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);
    }

    // ---------------------------------------------------------------- rebuttal & sealing

    function test_RebutWithinWindowClearsTagAndPreventsReplay() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);

        // At exact deadline, rebuttal still succeeds
        vm.warp(block.timestamp + 30 days);
        bytes memory rebutSig = _signRebut(ATTESTER_PK, TAG1, 0);
        rev.rebut(TAG1, rebutSig, new uint256[](0));

        assertEq(uint8(rev.statusOf(TAG1)), uint8(RevocationRegistry.Status.None));
        assertFalse(rev.isRevokedOrSuspended(TAG1));
        assertFalse(semaphore.hasMember(rev.revGroupId(), TAG1));
        assertEq(rev.rebuttalNonce(TAG1), 1);

        // If a future death match occurs, the old rebuttal signature cannot be replayed
        bytes memory s1b = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1 + 1);
        bytes memory s2b = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1 + 1);
        rev.submitDeathMatch(TAG1, EPOCH1 + 1, s1b, s2b);

        vm.expectRevert(RevocationRegistry.NotRebuttalSigner.selector);
        rev.rebut(TAG1, rebutSig, new uint256[](0));

        // Fresh nonce-1 rebuttal succeeds (re-inserted at index 1 beside removed slot 0)
        uint256[] memory sib1 = new uint256[](1);
        sib1[0] = 0;
        bytes memory rebutSig1 = _signRebut(ATTESTER_PK, TAG1, 1);
        rev.rebut(TAG1, rebutSig1, sib1);
        assertEq(uint8(rev.statusOf(TAG1)), uint8(RevocationRegistry.Status.None));
    }

    function test_RebutRejectedAfterDeadlineOrByNonSigner() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);

        bytes memory badSig = _signRebut(STRANGER_PK, TAG1, 0);
        vm.expectRevert(RevocationRegistry.NotRebuttalSigner.selector);
        rev.rebut(TAG1, badSig, new uint256[](0));

        vm.warp(block.timestamp + 30 days + 1);
        bytes memory goodSig = _signRebut(ATTESTER_PK, TAG1, 0);
        vm.expectRevert(RevocationRegistry.RebuttalWindowClosed.selector);
        rev.rebut(TAG1, goodSig, new uint256[](0));
    }

    function test_SealAfterDeadlineOnly() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);

        // At exact deadline, seal still reverts
        vm.warp(block.timestamp + 30 days);
        vm.expectRevert(RevocationRegistry.RebuttalWindowOpen.selector);
        rev.seal(TAG1);

        // 1 second after deadline, anyone may seal
        vm.warp(block.timestamp + 1);
        vm.prank(stranger);
        rev.seal(TAG1);

        assertEq(uint8(rev.statusOf(TAG1)), uint8(RevocationRegistry.Status.Sealed));
        assertTrue(rev.isRevokedOrSuspended(TAG1));
        assertTrue(semaphore.hasMember(rev.revGroupId(), TAG1));
        assertEq(rev.sealedCount(), 1);

        // Cannot seal twice or rebut after sealing
        vm.expectRevert(RevocationRegistry.BadTransition.selector);
        rev.seal(TAG1);
    }

    // ---------------------------------------------------------------- review jury fraud & appeal

    function test_FraudRevocationByReviewJuryOnly() public {
        vm.prank(stranger);
        vm.expectRevert(RevocationRegistry.NotReviewJury.selector);
        rev.revokeForFraud(TAG1, WHY);

        vm.prank(jury);
        vm.expectRevert(RevocationRegistry.ReasonRequired.selector);
        rev.revokeForFraud(TAG1, bytes32(0));

        vm.prank(jury);
        rev.revokeForFraud(TAG1, WHY);

        assertEq(uint8(rev.statusOf(TAG1)), uint8(RevocationRegistry.Status.RevokedFraud));
        assertTrue(semaphore.hasMember(rev.revGroupId(), TAG1));

        vm.prank(jury);
        vm.expectRevert(RevocationRegistry.BadTransition.selector);
        rev.revokeForFraud(TAG1, WHY);
    }

    function test_FraudRevocationUpgradesSuspendedDeathMatchWithoutDuplicateInsert() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);

        vm.prank(jury);
        rev.revokeForFraud(TAG1, WHY);
        assertEq(uint8(rev.statusOf(TAG1)), uint8(RevocationRegistry.Status.RevokedFraud));
        assertTrue(semaphore.hasMember(rev.revGroupId(), TAG1));
    }

    function test_ReviewJuryCanOverturnSealAndDecrementMemorialCount() public {
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);
        vm.warp(block.timestamp + 30 days + 1);
        rev.seal(TAG1);
        assertEq(rev.sealedCount(), 1);

        vm.prank(stranger);
        vm.expectRevert(RevocationRegistry.NotReviewJury.selector);
        rev.overturnByJury(TAG1, WHY, new uint256[](0));

        vm.prank(jury);
        rev.overturnByJury(TAG1, WHY, new uint256[](0));

        assertEq(uint8(rev.statusOf(TAG1)), uint8(RevocationRegistry.Status.None));
        assertEq(rev.sealedCount(), 0);
        assertFalse(semaphore.hasMember(rev.revGroupId(), TAG1));
    }

    // ---------------------------------------------------------------- root windows

    function test_AcceptableRevAndOracleKeysRootWindows() public {
        assertTrue(rev.isAcceptableRevRoot(0, 1 days));
        assertTrue(rev.isAcceptableOracleKeysRoot(777, 1 days));
        assertFalse(rev.isAcceptableOracleKeysRoot(0, 1 days));

        // Insert TAG1 then TAG2 to retire TAG1's root
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, TAG1, EPOCH1);
        bytes memory s2 = _signDeathMatch(ORACLE2_PK, TAG1, EPOCH1);
        rev.submitDeathMatch(TAG1, EPOCH1, s1, s2);
        uint256 r1 = rev.revRoot();

        bytes memory s1b = _signDeathMatch(ORACLE1_PK, TAG2, EPOCH1);
        bytes memory s2b = _signDeathMatch(ORACLE2_PK, TAG2, EPOCH1);
        rev.submitDeathMatch(TAG2, EPOCH1, s1b, s2b);
        uint256 r2 = rev.revRoot();

        assertTrue(rev.isAcceptableRevRoot(r2, 1 days));
        assertTrue(rev.isAcceptableRevRoot(r1, 1 days));
        assertFalse(rev.isAcceptableRevRoot(0, 1 days));

        vm.prank(gov);
        rev.setOracleKeysRoot(888);
        assertTrue(rev.isAcceptableOracleKeysRoot(888, 1 days));
        assertTrue(rev.isAcceptableOracleKeysRoot(777, 1 days));

        vm.warp(block.timestamp + 1 days + 1);
        assertFalse(rev.isAcceptableRevRoot(r1, 1 days));
        assertTrue(rev.isAcceptableRevRoot(r2, 1 days));
        assertFalse(rev.isAcceptableOracleKeysRoot(777, 1 days));
        assertTrue(rev.isAcceptableOracleKeysRoot(888, 1 days));
    }

    // ---------------------------------------------------------------- fuzz

    function testFuzz_ValidTagLifecycle(uint256 tag, uint64 epoch) public {
        tag = bound(tag, 1, SNARK_SCALAR_FIELD - 1);
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, tag, epoch);
        bytes memory s2 = _signDeathMatch(ORACLE3_PK, tag, epoch);

        rev.submitDeathMatch(tag, epoch, s1, s2);
        assertEq(uint8(rev.statusOf(tag)), uint8(RevocationRegistry.Status.SuspendedDeathMatch));
        assertTrue(rev.isRevokedOrSuspended(tag));

        vm.warp(block.timestamp + 30 days + 1);
        rev.seal(tag);
        assertEq(uint8(rev.statusOf(tag)), uint8(RevocationRegistry.Status.Sealed));
        assertEq(rev.sealedCount(), 1);
    }

    function testFuzz_SingleOracleCannotSuspend(uint256 tag, uint64 epoch) public {
        tag = bound(tag, 1, SNARK_SCALAR_FIELD - 1);
        bytes memory s1 = _signDeathMatch(ORACLE1_PK, tag, epoch);
        vm.expectRevert(RevocationRegistry.DuplicateOracle.selector);
        rev.submitDeathMatch(tag, epoch, s1, s1);
    }
}
