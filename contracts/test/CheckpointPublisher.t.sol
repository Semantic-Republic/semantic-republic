// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {CheckpointPublisher} from "../src/CheckpointPublisher.sol";

contract CheckpointPublisherTest is Base {
    CheckpointPublisher internal cp;

    uint256[5] internal sPks;
    address[] internal sAddrs;
    uint256 internal constant ROGUE_PK = 0xDEAD;

    function setUp() public override {
        super.setUp();
        sAddrs = new address[](5);
        for (uint256 i; i < 5; i++) {
            sPks[i] = 0x4000 + i + 1;
            sAddrs[i] = vm.addr(sPks[i]);
        }
        cp = new CheckpointPublisher(gov, sAddrs, 3);
    }

    function _makeInput(uint64 treeSize, bool paused)
        internal
        pure
        returns (CheckpointPublisher.CheckpointInput memory)
    {
        return CheckpointPublisher.CheckpointInput({
            treeSize: treeSize,
            openRecordRoot: keccak256(abi.encode("or-root", treeSize)),
            schemaSetHash: keccak256("schema-set"),
            groupsRoot: keccak256(abi.encode("groups", treeSize)),
            nullifiersRoot: keccak256(abi.encode("nullifiers", treeSize)),
            revocationRoot: keccak256(abi.encode("rev", treeSize)),
            parkedRoot: keccak256(abi.encode("parked", treeSize)),
            poaLogHash: keccak256(abi.encode("poa", treeSize)),
            conformanceStatusHash: keccak256("conformance-green"),
            pqBundleHash: keccak256(abi.encode("pq-bundle", treeSize)),
            pausedAtCheckpoint: paused
        });
    }

    function _sign(uint64 seq, CheckpointPublisher.CheckpointInput memory input, uint256[] memory idxs)
        internal
        view
        returns (bytes[] memory sigs)
    {
        bytes32 d = cp.checkpointDigest(seq, input);
        sigs = new bytes[](idxs.length);
        for (uint256 i; i < idxs.length; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(sPks[idxs[i]], d);
            sigs[i] = abi.encodePacked(r, s, v);
        }
    }

    function _threeSigners() internal pure returns (uint256[] memory idxs) {
        idxs = new uint256[](3);
        idxs[0] = 0;
        idxs[1] = 1;
        idxs[2] = 2;
    }

    function test_ConstructorRejectsLowThreshold() public {
        vm.expectRevert(CheckpointPublisher.InvalidThreshold.selector);
        new CheckpointPublisher(gov, sAddrs, 2);
    }

    function test_PublishThreeOfFiveAndDailyFreshness() public {
        assertFalse(cp.isDailyFresh());

        CheckpointPublisher.CheckpointInput memory inp = _makeInput(100, false);
        (uint64 seq, bytes32 cHash) = cp.publish(inp, _sign(1, inp, _threeSigners()));
        assertEq(seq, 1);
        assertEq(cp.latestSequence(), 1);
        assertEq(cp.sequenceByTreeSize(100), 1);
        assertTrue(cp.isDailyFresh());

        CheckpointPublisher.CheckpointRecord memory rec = cp.latestCheckpoint();
        assertEq(rec.checkpointHash, cHash);
        assertEq(rec.openRecordRoot, inp.openRecordRoot);
        assertEq(rec.pqBundleHash, inp.pqBundleHash);
        assertFalse(rec.pausedAtCheckpoint);

        // Fresh at 24h, stale at 24h + 1s
        vm.warp(block.timestamp + 1 days);
        assertTrue(cp.isDailyFresh());
        vm.warp(block.timestamp + 1);
        assertFalse(cp.isDailyFresh());
    }

    function test_RejectsTooFewOrDuplicateOrUnknownSigners() public {
        CheckpointPublisher.CheckpointInput memory inp = _makeInput(10, false);

        // 2 signatures
        uint256[] memory two = new uint256[](2);
        two[0] = 0;
        two[1] = 1;
        bytes[] memory twoSigs = _sign(1, inp, two);
        vm.expectRevert(CheckpointPublisher.InsufficientSignatures.selector);
        cp.publish(inp, twoSigs);

        // Duplicate signer
        uint256[] memory dup = new uint256[](3);
        dup[0] = 0;
        dup[1] = 0;
        dup[2] = 1;
        bytes[] memory dupSigs = _sign(1, inp, dup);
        vm.expectRevert(CheckpointPublisher.DuplicateSigner.selector);
        cp.publish(inp, dupSigs);

        // Unknown signer
        bytes[] memory bad = _sign(1, inp, _threeSigners());
        bytes32 d = cp.checkpointDigest(1, inp);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(ROGUE_PK, d);
        bad[2] = abi.encodePacked(r, s, v);
        vm.expectRevert(CheckpointPublisher.UnknownSigner.selector);
        cp.publish(inp, bad);
    }

    function test_SurvivesSignerRemovalAndRespectsThresholdFloor() public {
        vm.prank(gov);
        cp.removeSigner(sAddrs[0]);
        assertEq(cp.activeSignerCount(), 4);

        // Remaining 3 of 4 signers publish cleanly
        uint256[] memory rem = new uint256[](3);
        rem[0] = 1;
        rem[1] = 2;
        rem[2] = 3;
        CheckpointPublisher.CheckpointInput memory inp = _makeInput(50, true);
        (uint64 seq,) = cp.publish(inp, _sign(1, inp, rem));
        assertEq(seq, 1);

        // Removing another signer leaves 3 (== threshold); removing one more reverts
        vm.startPrank(gov);
        cp.removeSigner(sAddrs[4]);
        vm.expectRevert(CheckpointPublisher.InvalidThreshold.selector);
        cp.removeSigner(sAddrs[3]);
        vm.stopPrank();
    }

    function testFuzz_MonotonicTreeSizeAndSequence(uint64 size1, uint64 delta) public {
        size1 = uint64(bound(size1, 1, type(uint64).max / 2));
        delta = uint64(bound(delta, 0, type(uint64).max / 4));

        CheckpointPublisher.CheckpointInput memory inp1 = _makeInput(size1, false);
        cp.publish(inp1, _sign(1, inp1, _threeSigners()));

        // Strictly smaller treeSize reverts
        CheckpointPublisher.CheckpointInput memory smaller = _makeInput(size1 - 1, false);
        bytes[] memory sigSmaller = _sign(2, smaller, _threeSigners());
        vm.expectRevert(CheckpointPublisher.NonMonotonicTreeSize.selector);
        cp.publish(smaller, sigSmaller);

        // Non-decreasing treeSize succeeds with sequence 2
        CheckpointPublisher.CheckpointInput memory inp2 = _makeInput(size1 + delta, false);
        (uint64 seq2,) = cp.publish(inp2, _sign(2, inp2, _threeSigners()));
        assertEq(seq2, 2);
        assertEq(cp.getCheckpoint(2).treeSize, size1 + delta);
    }
}
