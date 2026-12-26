// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {SNARK_SCALAR_FIELD} from "@zk-kit/lean-imt.sol/Constants.sol";
import {Base} from "./Base.t.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {RevocationRegistry} from "../src/RevocationRegistry.sol";
import {HeartbeatGate} from "../src/HeartbeatGate.sol";
import {IHeartbeatVerifier} from "../src/interfaces/IHeartbeatVerifier.sol";
import {MockHeartbeatVerifier} from "./mocks/MockHeartbeatVerifier.sol";
import {Roles} from "../src/Roles.sol";

contract HeartbeatGateTest is Base {
    DistrictGroups internal dg;
    RevocationRegistry internal rev;
    HeartbeatGate internal hb;
    MockHeartbeatVerifier internal verifier;

    bytes32 internal constant DOMAIN = keccak256("sr.heartbeat");
    bytes32 internal constant DIST_A = keccak256("district-a");
    bytes32 internal constant DIST_B = keccak256("district-b");
    uint256 internal constant ORACLE_KEYS_ROOT = 424242;

    address internal fakeEnrollGate = makeAddr("enrollGate");
    address internal fakeRevoker = makeAddr("revoker");

    function setUp() public override {
        super.setUp();
        dg = new DistrictGroups(gov, semaphore);
        rev = new RevocationRegistry(gov, semaphore);
        hb = new HeartbeatGate(gov, semaphore, dg, rev, DOMAIN, 90 days, 30 days, 1 days);
        verifier = new MockHeartbeatVerifier();

        vm.startPrank(gov);
        dg.setRoles(fakeEnrollGate, fakeRevoker);
        dg.createDistrict(DIST_A);
        dg.createDistrict(DIST_B);
        rev.setOracleKeysRoot(ORACLE_KEYS_ROOT);
        hb.setVerifier(verifier);
        vm.stopPrank();

        uint256[] memory members = new uint256[](2);
        members[0] = 1111;
        members[1] = 2222;
        vm.prank(fakeEnrollGate);
        dg.insertBatch(DIST_A, members);
    }

    function _signals(bytes32 dist, uint256 epoch, uint256 nullifier, uint256 newCommitment)
        internal
        view
        returns (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof)
    {
        s = IHeartbeatVerifier.HeartbeatSignals({
            districtId: dist,
            enrolledRoot: dg.root(dist),
            revRoot: rev.revRoot(),
            oracleKeysRoot: rev.oracleKeysRoot(),
            epoch: epoch,
            nullifier: nullifier,
            newCommitment: newCommitment
        });
        proof = abi.encode(keccak256(abi.encode(s)));
    }

    // ---------------------------------------------------------------- constructor & governance

    function test_ConstructorRejectsBadArgs() public {
        vm.expectRevert(Roles.ZeroAddress.selector);
        new HeartbeatGate(gov, semaphore, DistrictGroups(address(0)), rev, DOMAIN, 90 days, 30 days, 1 days);

        vm.expectRevert(HeartbeatGate.ZeroDomain.selector);
        new HeartbeatGate(gov, semaphore, dg, rev, bytes32(0), 90 days, 30 days, 1 days);

        vm.expectRevert(HeartbeatGate.InvalidSchedule.selector);
        new HeartbeatGate(gov, semaphore, dg, rev, DOMAIN, 0, 0, 1 days);

        vm.expectRevert(HeartbeatGate.InvalidSchedule.selector);
        new HeartbeatGate(gov, semaphore, dg, rev, DOMAIN, 30 days, 30 days, 1 days);
    }

    function test_OnlyGovernanceSetsVerifierAndRootWindow() public {
        vm.startPrank(stranger);
        vm.expectRevert(Roles.NotGovernance.selector);
        hb.setVerifier(verifier);
        vm.expectRevert(Roles.NotGovernance.selector);
        hb.setRootWindow(2 days);
        vm.stopPrank();

        vm.prank(gov);
        vm.expectRevert(Roles.ZeroAddress.selector);
        hb.setVerifier(IHeartbeatVerifier(address(0)));

        vm.prank(gov);
        hb.setRootWindow(2 days);
        assertEq(hb.rootWindow(), 2 days);
    }

    // ---------------------------------------------------------------- epoch & grace period

    function test_EpochAndGraceWindowBoundaries() public {
        assertEq(hb.currentEpoch(), 0);
        assertTrue(hb.isEpochActive(0));
        assertFalse(hb.isEpochActive(1));

        // 1 second before epoch 1
        vm.warp(hb.genesisTimestamp() + 90 days - 1);
        assertEq(hb.currentEpoch(), 0);
        assertTrue(hb.isEpochActive(0));

        // Start of epoch 1: epoch 0 is still active during 30-day grace
        vm.warp(hb.genesisTimestamp() + 90 days);
        assertEq(hb.currentEpoch(), 1);
        assertTrue(hb.inGracePeriod());
        assertTrue(hb.isEpochActive(1));
        assertTrue(hb.isEpochActive(0));

        // Last second of grace period
        vm.warp(hb.genesisTimestamp() + 90 days + 30 days - 1);
        assertTrue(hb.inGracePeriod());
        assertTrue(hb.isEpochActive(0));

        // Exact end of grace period: epoch 0 is now paused (no longer active)
        vm.warp(hb.genesisTimestamp() + 90 days + 30 days);
        assertFalse(hb.inGracePeriod());
        assertFalse(hb.isEpochActive(0));
        assertTrue(hb.isEpochActive(1));
    }

    // ---------------------------------------------------------------- refresh lifecycle

    function test_RefreshInsertsCommitmentAndActivatesRoot() public {
        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof) = _signals(DIST_A, 0, 9001, 5555);
        hb.refresh(s, proof);

        uint256 r0 = hb.activeRoot(DIST_A, 0);
        assertTrue(r0 != 0);
        assertEq(hb.activeSize(DIST_A, 0), 1);
        assertTrue(hb.isActiveRoot(DIST_A, r0));
        assertTrue(semaphore.hasMember(hb.activeGroupOf(DIST_A, 0), 5555));

        // During epoch 1 grace period, epoch 0 root remains active
        vm.warp(hb.genesisTimestamp() + 90 days + 10 days);
        assertTrue(hb.isActiveRoot(DIST_A, r0));

        // After grace period expires, epoch 0 root is no longer active (Paused without status field)
        vm.warp(hb.genesisTimestamp() + 90 days + 30 days);
        assertFalse(hb.isActiveRoot(DIST_A, r0));

        // Restoration: refreshing in epoch 1 (or later epoch 2) restores active status
        vm.warp(hb.genesisTimestamp() + 180 days);
        (IHeartbeatVerifier.HeartbeatSignals memory s2, bytes memory proof2) = _signals(DIST_A, 2, 9002, 6666);
        hb.refresh(s2, proof2);
        assertTrue(hb.isActiveRoot(DIST_A, hb.activeRoot(DIST_A, 2)));
    }

    function test_DoubleRefreshSameEpochRejected() public {
        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof) = _signals(DIST_A, 0, 9001, 5555);
        hb.refresh(s, proof);

        (IHeartbeatVerifier.HeartbeatSignals memory s2, bytes memory proof2) = _signals(DIST_A, 0, 9001, 5556);
        vm.expectRevert(HeartbeatGate.NullifierUsed.selector);
        hb.refresh(s2, proof2);
    }

    function test_SameNullifierAllowedInNextEpoch() public {
        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof) = _signals(DIST_A, 0, 9001, 5555);
        hb.refresh(s, proof);

        vm.warp(hb.genesisTimestamp() + 90 days);
        (IHeartbeatVerifier.HeartbeatSignals memory s1, bytes memory proof1) = _signals(DIST_A, 1, 9001, 5556);
        hb.refresh(s1, proof1);
        assertEq(hb.activeSize(DIST_A, 1), 1);
    }

    function test_DuplicateCommitmentInSameActiveGroupRejected() public {
        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof) = _signals(DIST_A, 0, 9001, 5555);
        hb.refresh(s, proof);

        (IHeartbeatVerifier.HeartbeatSignals memory s2, bytes memory proof2) = _signals(DIST_A, 0, 9002, 5555);
        vm.expectRevert(HeartbeatGate.CommitmentActive.selector);
        hb.refresh(s2, proof2);
    }

    // ---------------------------------------------------------------- validation & reverts

    function test_RejectsNoVerifierWrongEpochAndInvalidInputs() public {
        HeartbeatGate fresh = new HeartbeatGate(gov, semaphore, dg, rev, DOMAIN, 90 days, 30 days, 1 days);
        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof) = _signals(DIST_A, 0, 9001, 5555);
        vm.expectRevert(HeartbeatGate.NoVerifier.selector);
        fresh.refresh(s, proof);

        // Wrong epoch
        (IHeartbeatVerifier.HeartbeatSignals memory sWrongEpoch, bytes memory pWrongEpoch) =
            _signals(DIST_A, 1, 9001, 5555);
        vm.expectRevert(HeartbeatGate.WrongEpoch.selector);
        hb.refresh(sWrongEpoch, pWrongEpoch);

        // Zero nullifier
        (IHeartbeatVerifier.HeartbeatSignals memory sZeroNf, bytes memory pZeroNf) = _signals(DIST_A, 0, 0, 5555);
        vm.expectRevert(HeartbeatGate.ZeroNullifier.selector);
        hb.refresh(sZeroNf, pZeroNf);

        // Zero and out-of-field commitments
        (IHeartbeatVerifier.HeartbeatSignals memory sZeroC, bytes memory pZeroC) = _signals(DIST_A, 0, 9001, 0);
        vm.expectRevert(HeartbeatGate.InvalidCommitment.selector);
        hb.refresh(sZeroC, pZeroC);

        (IHeartbeatVerifier.HeartbeatSignals memory sBigC, bytes memory pBigC) =
            _signals(DIST_A, 0, 9001, SNARK_SCALAR_FIELD);
        vm.expectRevert(HeartbeatGate.InvalidCommitment.selector);
        hb.refresh(sBigC, pBigC);
    }

    function test_RejectsStaleRootsAndBadProof() public {
        // Empty district (root == 0)
        (IHeartbeatVerifier.HeartbeatSignals memory sEmpty, bytes memory pEmpty) = _signals(DIST_B, 0, 9001, 5555);
        vm.expectRevert(HeartbeatGate.StaleEnrolledRoot.selector);
        hb.refresh(sEmpty, pEmpty);

        // Wrong enrolledRoot
        (IHeartbeatVerifier.HeartbeatSignals memory sBadEnr, bytes memory pBadEnr) = _signals(DIST_A, 0, 9001, 5555);
        sBadEnr.enrolledRoot = 12345;
        pBadEnr = abi.encode(keccak256(abi.encode(sBadEnr)));
        vm.expectRevert(HeartbeatGate.StaleEnrolledRoot.selector);
        hb.refresh(sBadEnr, pBadEnr);

        // Wrong revRoot
        (IHeartbeatVerifier.HeartbeatSignals memory sBadRev, bytes memory pBadRev) = _signals(DIST_A, 0, 9001, 5555);
        sBadRev.revRoot = 99999;
        pBadRev = abi.encode(keccak256(abi.encode(sBadRev)));
        vm.expectRevert(HeartbeatGate.StaleRevRoot.selector);
        hb.refresh(sBadRev, pBadRev);

        // Wrong oracleKeysRoot
        (IHeartbeatVerifier.HeartbeatSignals memory sBadOrk, bytes memory pBadOrk) = _signals(DIST_A, 0, 9001, 5555);
        sBadOrk.oracleKeysRoot = 88888;
        pBadOrk = abi.encode(keccak256(abi.encode(sBadOrk)));
        vm.expectRevert(HeartbeatGate.StaleOracleKeysRoot.selector);
        hb.refresh(sBadOrk, pBadOrk);

        // Invalid proof
        (IHeartbeatVerifier.HeartbeatSignals memory sGood,) = _signals(DIST_A, 0, 9001, 5555);
        vm.expectRevert(HeartbeatGate.InvalidProof.selector);
        hb.refresh(sGood, hex"deadbeef");
    }

    function test_UnknownActiveGroupReverts() public {
        vm.expectRevert(HeartbeatGate.UnknownActiveGroup.selector);
        hb.activeGroupOf(DIST_A, 0);
    }

    // ---------------------------------------------------------------- fuzz

    function testFuzz_RefreshAndScopeIsolation(uint256 nullifier, uint256 commitment, uint256 warpDays) public {
        nullifier = bound(nullifier, 1, type(uint256).max);
        commitment = bound(commitment, 1, SNARK_SCALAR_FIELD - 1);
        warpDays = bound(warpDays, 0, 3650);

        vm.warp(hb.genesisTimestamp() + warpDays * 1 days);
        uint256 ep = hb.currentEpoch();

        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory proof) = _signals(DIST_A, ep, nullifier, commitment);
        hb.refresh(s, proof);

        assertTrue(hb.isActiveRoot(DIST_A, hb.activeRoot(DIST_A, ep)));
        assertEq(hb.activeSize(DIST_A, ep), 1);

        // Replay in same epoch reverts
        vm.expectRevert(HeartbeatGate.NullifierUsed.selector);
        hb.refresh(s, proof);
    }
}
