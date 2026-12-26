// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Vm} from "forge-std/Vm.sol";
import {PoseidonT3} from "poseidon-solidity/PoseidonT3.sol";
import {SNARK_SCALAR_FIELD} from "@zk-kit/lean-imt.sol/Constants.sol";
import {Base} from "./Base.t.sol";
import {ParkedSet} from "../src/ParkedSet.sol";
import {IParkedVerifier} from "../src/interfaces/IParkedVerifier.sol";
import {MockParkedVerifier} from "./mocks/MockParkedVerifier.sol";
import {Roles} from "../src/Roles.sol";
import {ISemaphoreFull as ISemaphore} from "../src/interfaces/ISemaphoreFull.sol";

contract ParkedSetTest is Base {
    ParkedSet internal parked;
    MockParkedVerifier internal verifier;
    address internal registrar = makeAddr("poaRegistrar");

    bytes32 internal constant MEMBERS_ADDED_SIG = keccak256("MembersAdded(uint256,uint256,uint256[],uint256)");

    function setUp() public override {
        super.setUp();
        parked = new ParkedSet(gov, semaphore, 30 days, 20, 730 days);
        verifier = new MockParkedVerifier();

        vm.startPrank(gov);
        parked.setVerifier(verifier);
        parked.setPoaRegistrar(registrar);
        vm.stopPrank();
    }

    function _parkProof(uint256 tag) internal pure returns (bytes memory) {
        return abi.encode(keccak256(abi.encode("PARK", tag)));
    }

    function _unparkProof(uint256 tag) internal pure returns (bytes memory) {
        return abi.encode(keccak256(abi.encode("UNPARK", tag)));
    }

    function _dummies(uint256 start, uint256 count) internal pure returns (uint256[] memory arr) {
        arr = new uint256[](count);
        for (uint256 i; i < count; i++) {
            arr[i] = start + i;
        }
    }

    /// @dev Computes LeanIMT Merkle sibling path for leaf at `idx` in `leaves` (0 = removed slot).
    function _leanImtSiblings(uint256[] memory leaves, uint256 idx) internal pure returns (uint256[] memory) {
        uint256 n = leaves.length;
        uint256 depth;
        while ((1 << depth) < n) {
            depth++;
        }
        uint256[] memory level = new uint256[](n);
        for (uint256 i; i < n; i++) {
            level[i] = leaves[i];
        }
        uint256[] memory tmp = new uint256[](depth);
        uint256 sibCount;
        uint256 curIdx = idx;
        uint256 curLen = n;

        for (uint256 d; d < depth; d++) {
            uint256 sibIdx = curIdx ^ 1;
            if (sibIdx < curLen) {
                tmp[sibCount++] = level[sibIdx];
            }
            uint256 nextLen = (curLen + 1) >> 1;
            uint256[] memory nextLevel = new uint256[](nextLen);
            for (uint256 i; i < nextLen; i++) {
                uint256 left = level[i * 2];
                if (i * 2 + 1 < curLen) {
                    nextLevel[i] = PoseidonT3.hash([left, level[i * 2 + 1]]);
                } else {
                    nextLevel[i] = left;
                }
            }
            level = nextLevel;
            curLen = nextLen;
            curIdx >>= 1;
        }

        uint256[] memory siblings = new uint256[](sibCount);
        for (uint256 i; i < sibCount; i++) {
            siblings[i] = tmp[i];
        }
        return siblings;
    }

    function _extractInsertedLeaves(Vm.Log[] memory logs) internal pure returns (uint256[] memory) {
        for (uint256 i; i < logs.length; i++) {
            if (logs[i].topics.length > 0 && logs[i].topics[0] == MEMBERS_ADDED_SIG) {
                (, uint256[] memory leaves,) = abi.decode(logs[i].data, (uint256, uint256[], uint256));
                return leaves;
            }
        }
        revert("MembersAdded log not found");
    }

    function _findIndex(uint256[] memory leaves, uint256 target) internal pure returns (uint256) {
        for (uint256 i; i < leaves.length; i++) {
            if (leaves[i] == target) return i;
        }
        revert("leaf not found");
    }

    // ---------------------------------------------------------------- constructor & governance

    function test_ConstructorEnforcesPaddingFloorAndNonZeroParams() public {
        vm.expectRevert(ParkedSet.InvalidParams.selector);
        new ParkedSet(gov, semaphore, 30 days, 19, 730 days); // below MIN_PADDING_FLOOR (20)

        vm.expectRevert(ParkedSet.InvalidParams.selector);
        new ParkedSet(gov, semaphore, 0, 20, 730 days);

        vm.expectRevert(ParkedSet.InvalidParams.selector);
        new ParkedSet(gov, semaphore, 30 days, 20, 0);

        vm.expectRevert(Roles.ZeroAddress.selector);
        new ParkedSet(gov, ISemaphore(address(0)), 30 days, 20, 730 days);
    }

    function test_OnlyGovernanceUpdatesConfig() public {
        vm.startPrank(stranger);
        vm.expectRevert(Roles.NotGovernance.selector);
        parked.setVerifier(verifier);
        vm.expectRevert(Roles.NotGovernance.selector);
        parked.setPoaRegistrar(stranger);
        vm.expectRevert(Roles.NotGovernance.selector);
        parked.setParams(30 days, 25, 730 days);
        vm.stopPrank();

        vm.startPrank(gov);
        vm.expectRevert(ParkedSet.InvalidParams.selector);
        parked.setParams(30 days, 19, 730 days);

        parked.setParams(30 days, 25, 730 days);
        assertEq(parked.minPadding(), 25);
        vm.stopPrank();
    }

    // ---------------------------------------------------------------- queueing & batching

    function test_QueueParkAndFlushWithPadding() public {
        uint256 tag1 = 10001;
        uint256 tag2 = 10002;

        parked.queuePark(tag1, _parkProof(tag1));
        vm.prank(registrar);
        parked.queueParkByRegistrar(tag2);
        assertEq(parked.pendingParkCount(), 2);

        // Cannot flush before 30-day batch interval
        vm.expectRevert(ParkedSet.BatchNotDue.selector);
        parked.flushBatch(_dummies(50000, 20), new uint256[](0), new uint256[][](0), new uint256[][](0));

        vm.warp(block.timestamp + 30 days);

        // Cannot flush with fewer than 20 dummies (F-R.25.7(e))
        vm.expectRevert(ParkedSet.InsufficientPadding.selector);
        parked.flushBatch(_dummies(50000, 19), new uint256[](0), new uint256[][](0), new uint256[][](0));

        // Permissionless flush with 20 dummies succeeds
        vm.prank(stranger);
        parked.flushBatch(_dummies(50000, 20), new uint256[](0), new uint256[][](0), new uint256[][](0));

        assertEq(parked.pendingParkCount(), 0);
        assertTrue(parked.parkedRoot() != 0);
        assertTrue(semaphore.hasMember(parked.parkedGroupId(), tag1));
        assertTrue(semaphore.hasMember(parked.parkedGroupId(), tag2));
        // 22 total leaves => rounded band of 100 is 0
        assertEq(parked.sizeBand(), 0);
    }

    function test_SizeBandRoundsToHundreds() public {
        vm.warp(block.timestamp + 30 days);
        parked.flushBatch(_dummies(1000, 99), new uint256[](0), new uint256[][](0), new uint256[][](0));
        assertEq(parked.sizeBand(), 0);

        vm.warp(block.timestamp + 30 days);
        parked.flushBatch(_dummies(2000, 20), new uint256[](0), new uint256[][](0), new uint256[][](0));
        assertEq(parked.sizeBand(), 100);
    }

    function test_CoolingOffUnparkAndDummyExpiration() public {
        uint256 tag = 77777;
        parked.queuePark(tag, _parkProof(tag));

        vm.warp(block.timestamp + 30 days);
        vm.recordLogs();
        parked.flushBatch(_dummies(90000, 20), new uint256[](0), new uint256[][](0), new uint256[][](0));
        uint256[] memory leaves = _extractInsertedLeaves(vm.getRecordedLogs());
        uint256 r1 = parked.parkedRoot();

        // Unpark before 24-month (730 day) cooling-off reverts
        vm.warp(block.timestamp + 730 days - 1);
        vm.expectRevert(ParkedSet.CoolingOffActive.selector);
        parked.queueUnpark(tag, _unparkProof(tag));

        // Cannot remove a real parked tag via dummyRemovals
        uint256 tagIdx = _findIndex(leaves, tag);
        uint256[] memory tagSib = _leanImtSiblings(leaves, tagIdx);
        uint256[] memory badDummyRem = new uint256[](1);
        badDummyRem[0] = tag;
        uint256[][] memory badDummySibs = new uint256[][](1);
        badDummySibs[0] = tagSib;

        vm.expectRevert(ParkedSet.NotDummy.selector);
        parked.flushBatch(_dummies(95000, 20), badDummyRem, new uint256[][](0), badDummySibs);

        // After 730 days, queueUnpark succeeds
        vm.warp(block.timestamp + 1);
        parked.queueUnpark(tag, _unparkProof(tag));
        assertEq(parked.pendingUnparkCount(), 1);

        // Prepare removal sibling for real tag, then update local leaf array and compute sibling for a dummy
        uint256[][] memory unparkSibs = new uint256[][](1);
        unparkSibs[0] = _leanImtSiblings(leaves, tagIdx);
        leaves[tagIdx] = 0;

        uint256 dummyToExpire = 90000;
        uint256 dummyIdx = _findIndex(leaves, dummyToExpire);
        uint256[] memory dummyRem = new uint256[](1);
        dummyRem[0] = dummyToExpire;
        uint256[][] memory dummySibs = new uint256[][](1);
        dummySibs[0] = _leanImtSiblings(leaves, dummyIdx);

        parked.flushBatch(_dummies(96000, 20), dummyRem, unparkSibs, dummySibs);

        assertEq(parked.pendingUnparkCount(), 0);
        assertFalse(semaphore.hasMember(parked.parkedGroupId(), tag));
        assertFalse(semaphore.hasMember(parked.parkedGroupId(), dummyToExpire));
        assertTrue(parked.parkedRoot() != r1);
        assertTrue(parked.isAcceptableRoot(r1, 1 days));
    }

    function test_RejectsUnauthorizedRegistrarBadProofAndDuplicates() public {
        vm.prank(stranger);
        vm.expectRevert(ParkedSet.NotPoaRegistrar.selector);
        parked.queueParkByRegistrar(123);

        vm.expectRevert(ParkedSet.InvalidTag.selector);
        parked.queuePark(0, _parkProof(0));

        vm.expectRevert(ParkedSet.InvalidTag.selector);
        parked.queuePark(SNARK_SCALAR_FIELD, _parkProof(SNARK_SCALAR_FIELD));

        vm.expectRevert(ParkedSet.InvalidProof.selector);
        parked.queuePark(123, hex"bad0");

        parked.queuePark(123, _parkProof(123));
        vm.expectRevert(ParkedSet.AlreadyQueued.selector);
        parked.queuePark(123, _parkProof(123));

        // Cannot unpark a tag not yet flushed
        vm.expectRevert(ParkedSet.NotParked.selector);
        parked.queueUnpark(123, _unparkProof(123));
    }

    // ---------------------------------------------------------------- fuzz

    function testFuzz_QueueParkAndPublish(uint256 tag) public {
        tag = bound(tag, 1, SNARK_SCALAR_FIELD - 100);
        parked.queuePark(tag, _parkProof(tag));
        assertEq(parked.pendingParkCount(), 1);

        vm.warp(block.timestamp + 30 days);
        uint256 dummyStart = tag > 1000 ? 1 : tag + 10;
        parked.flushBatch(_dummies(dummyStart, 20), new uint256[](0), new uint256[][](0), new uint256[][](0));

        assertTrue(semaphore.hasMember(parked.parkedGroupId(), tag));
        assertTrue(parked.isAcceptableRoot(parked.parkedRoot(), 1 days));
    }
}
