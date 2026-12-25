// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {AttesterRegistry} from "../src/AttesterRegistry.sol";
import {UniquenessSet} from "../src/UniquenessSet.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {EnrollmentGate} from "../src/EnrollmentGate.sol";
import {IEnrollmentVerifier} from "../src/interfaces/IEnrollmentVerifier.sol";
import {MockEnrollmentVerifier} from "./mocks/MockEnrollmentVerifier.sol";

/// Enrollment queue integrity: a commitment that would make flushBatch revert is refused by enroll before
/// the DUN is consumed, and flushBatch takes the oldest queued entries first.
contract EnrollmentQueueTest is Base {
    bytes32 internal constant D2 = keccak256("district-2");
    // Error selectors, written as constants so these tests also compile against the unfixed contract.
    bytes4 internal constant ERR_ZERO = 0x51bda03d; // ZeroCommitment()
    bytes4 internal constant ERR_QUEUED = 0x909d3e1d; // CommitmentQueued()
    bytes4 internal constant ERR_ENROLLED = 0xcf8ebad7; // CommitmentEnrolled()

    AttesterRegistry internal reg;
    UniquenessSet internal uniq;
    DistrictGroups internal dg;
    EnrollmentGate internal gate;
    bytes32 internal constant AAN = keccak256("network-a");
    bytes32 internal constant D1 = keccak256("district-1");
    uint256 internal constant WEEK = 7 days;

    function setUp() public override {
        super.setUp();
        reg = new AttesterRegistry(gov, panel, semaphore);
        uniq = new UniquenessSet(gov);
        dg = new DistrictGroups(gov, semaphore);
        gate = new EnrollmentGate(gov, reg, uniq, dg, WEEK, 30 days);
        vm.startPrank(gov);
        reg.accreditNetwork(AAN, bytes32(0));
        reg.addKey(AAN, 111);
        uniq.setEnrollmentGate(address(gate));
        dg.setRoles(address(gate), gov);
        dg.createDistrict(D1);
        dg.createDistrict(D2);
        gate.setVerifier(new MockEnrollmentVerifier());
        vm.stopPrank();
        vm.warp(1792065600); // 2026-10-15 12:00 UTC, the fixture issuance month
    }

    function _sig(bytes32 dun, uint256 c) internal view returns (IEnrollmentVerifier.EnrollmentSignals memory s) {
        s = IEnrollmentVerifier.EnrollmentSignals(reg.attesterRoot(), D1, dun, c, 202610);
    }

    function _proof(IEnrollmentVerifier.EnrollmentSignals memory s) internal pure returns (bytes memory) {
        return abi.encode(keccak256(abi.encode(s)));
    }

    function _enroll(bytes32 dun, uint256 c) internal {
        _enrollIn(D1, dun, c);
    }

    function _enrollIn(bytes32 districtId, bytes32 dun, uint256 c) internal {
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig(dun, c);
        s.districtId = districtId;
        gate.enroll(s, _proof(s));
    }

    function _expectRejected(bytes32 districtId, bytes32 dun, uint256 c, bytes4 err) internal {
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig(dun, c);
        s.districtId = districtId;
        bytes memory pr = _proof(s);
        (bool ok, bytes memory ret) = address(gate).call(abi.encodeCall(gate.enroll, (s, pr)));
        assertFalse(ok, "enrollment should be rejected");
        assertEq(bytes4(ret), err, "unexpected revert reason");
        assertFalse(uniq.used(dun), "rejected enrollment must not consume the DUN");
    }

    function _flush(bytes32 districtId) internal {
        vm.warp(block.timestamp + WEEK);
        gate.flushBatch(districtId);
    }

    // ------------------------------------------------------------ zero commitment

    function test_ZeroCommitmentRejectedBeforeDunConsumed() public {
        _expectRejected(D1, "dun1", 0, ERR_ZERO);
        assertEq(gate.queued(D1), 0);
        // The same DUN can still enroll with a valid commitment.
        _enroll("dun1", 1001);
        assertEq(gate.queued(D1), 1);
    }

    // ------------------------------------------------------------ duplicate in the queue

    function test_CommitmentAlreadyQueuedRejectedBeforeDunConsumed() public {
        _enroll("dun1", 1001);
        _expectRejected(D1, "dun2", 1001, ERR_QUEUED);
        assertEq(gate.queued(D1), 1);
    }

    /// The refused duplicate does not block the queue: the batch flushes normally.
    function test_QueueFlushesAfterDuplicateAttempt() public {
        _enroll("dun1", 1001);
        _expectRejected(D1, "dun2", 1001, ERR_QUEUED);
        _enroll("dun3", 1003);
        gate.flushBatch(D1);
        assertEq(dg.size(D1), 2);
        assertEq(gate.queued(D1), 0);
    }

    /// Resubmitting an enrollment whose DUN is already used is still reported as a duplicate DUN.
    function test_RepeatedDunStillReportsDuplicateDun() public {
        _enroll("dun1", 1001);
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig("dun1", 1001);
        (bool ok, bytes memory ret) = address(gate).call(abi.encodeCall(gate.enroll, (s, _proof(s))));
        assertFalse(ok);
        assertEq(bytes4(ret), UniquenessSet.DuplicateDun.selector);
        gate.flushBatch(D1);
        (ok, ret) = address(gate).call(abi.encodeCall(gate.enroll, (s, _proof(s))));
        assertFalse(ok);
        assertEq(bytes4(ret), UniquenessSet.DuplicateDun.selector);
        assertEq(gate.queued(D1), 0);
    }

    // ------------------------------------------------------------ duplicate of an inserted member

    function test_CommitmentAlreadyInsertedRejectedBeforeDunConsumed() public {
        _enroll("dun1", 1001);
        gate.flushBatch(D1);
        _expectRejected(D1, "dun2", 1001, ERR_ENROLLED);
        assertEq(gate.queued(D1), 0);
    }

    /// After a flush the commitment is no longer queued, so the inserted-member check is what refuses it.
    function test_CommitmentCanBeQueuedAgainOnlyAfterFlushClearsIt() public {
        _enroll("dun1", 1001);
        _enroll("dun2", 1002);
        gate.flushBatch(D1);
        // Both were inserted; re-queueing either is refused as already enrolled.
        _expectRejected(D1, "dun3", 1002, ERR_ENROLLED);
    }

    // ------------------------------------------------------------ removal

    /// A removed commitment is no longer a member, so it may be enrolled again in the same district.
    function test_RemovedCommitmentCanEnrollAgain() public {
        _enroll("dun1", 11);
        _enroll("dun2", 22);
        gate.flushBatch(D1);
        uint256[] memory sib = new uint256[](1);
        sib[0] = 22;
        vm.prank(gov); // revoker
        dg.removeMember(D1, 11, sib);
        assertFalse(semaphore.hasMember(dg.groupOf(D1), 11));
        _enroll("dun3", 11);
        _flush(D1);
        assertTrue(semaphore.hasMember(dg.groupOf(D1), 11));
    }

    // ------------------------------------------------------------ per district

    /// Groups are per district, so the same commitment in another district is not a duplicate.
    function test_SameCommitmentAllowedInAnotherDistrict() public {
        _enrollIn(D1, "dun1", 1001);
        _enrollIn(D2, "dun2", 1001);
        assertEq(gate.queued(D2), 1);
        gate.flushBatch(D1);
        gate.flushBatch(D2);
        assertTrue(semaphore.hasMember(dg.groupOf(D1), 1001));
        assertTrue(semaphore.hasMember(dg.groupOf(D2), 1001));
    }

    function test_DuplicateInOtherDistrictStillRejectedThere() public {
        _enrollIn(D2, "dun1", 1001);
        _expectRejected(D2, "dun2", 1001, ERR_QUEUED);
    }

    // ------------------------------------------------------------ replacement gate

    /// A replacement gate starts with empty state but reads membership from the district group,
    /// so it still refuses a commitment inserted through the previous gate.
    function test_ReplacementGateRejectsCommitmentInsertedByPreviousGate() public {
        _enroll("dun1", 1001);
        gate.flushBatch(D1);
        EnrollmentGate g2 = new EnrollmentGate(gov, reg, uniq, dg, WEEK, 30 days);
        vm.startPrank(gov);
        g2.setVerifier(new MockEnrollmentVerifier());
        uniq.setEnrollmentGate(address(g2));
        dg.setRoles(address(g2), gov);
        vm.stopPrank();
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig("dun2", 1001);
        bytes memory pr = _proof(s);
        (bool ok, bytes memory ret) = address(g2).call(abi.encodeCall(g2.enroll, (s, pr)));
        assertFalse(ok, "enrollment should be rejected");
        assertEq(bytes4(ret), ERR_ENROLLED, "unexpected revert reason");
        assertFalse(uniq.used("dun2"));
        // A fresh commitment still enrolls through the replacement gate.
        s = _sig("dun3", 1003);
        g2.enroll(s, _proof(s));
        assertEq(g2.queued(D1), 1);
    }

    // ------------------------------------------------------------ oldest first

    function test_FlushTakesOldestEntriesFirst() public {
        uint256 total = 300;
        for (uint256 i; i < total; i++) {
            _enroll(bytes32(i + 1), 10_000 + i);
        }
        assertEq(gate.queued(D1), total);
        gate.flushBatch(D1);
        assertEq(dg.size(D1), 256);
        assertEq(gate.queued(D1), total - 256);
        uint256 gid = dg.groupOf(D1);
        // The oldest 256 entries (indices 0..255) were inserted.
        assertTrue(semaphore.hasMember(gid, 10_000));
        assertTrue(semaphore.hasMember(gid, 10_000 + 255));
        // The newest entries wait for the next batch.
        assertFalse(semaphore.hasMember(gid, 10_000 + 256));
        assertFalse(semaphore.hasMember(gid, 10_000 + 299));

        _flush(D1);
        assertEq(dg.size(D1), total);
        assertEq(gate.queued(D1), 0);
        for (uint256 i; i < total; i++) {
            assertTrue(semaphore.hasMember(gid, 10_000 + i));
        }
    }

    /// Exactly MAX_BATCH entries: all are inserted and the queue is empty afterwards.
    function test_FlushExactlyMaxBatch() public {
        for (uint256 i; i < 256; i++) {
            _enroll(bytes32(i + 1), 10_000 + i);
        }
        gate.flushBatch(D1);
        assertEq(dg.size(D1), 256);
        assertEq(gate.queued(D1), 0);
        vm.warp(block.timestamp + WEEK);
        vm.expectRevert(EnrollmentGate.EmptyQueue.selector);
        gate.flushBatch(D1);
    }

    /// One more than MAX_BATCH: the single newest entry remains and is inserted by the next flush.
    function test_FlushMaxBatchPlusOne() public {
        for (uint256 i; i < 257; i++) {
            _enroll(bytes32(i + 1), 10_000 + i);
        }
        gate.flushBatch(D1);
        assertEq(gate.queued(D1), 1);
        assertFalse(semaphore.hasMember(dg.groupOf(D1), 10_000 + 256));
        _flush(D1);
        assertEq(gate.queued(D1), 0);
        assertTrue(semaphore.hasMember(dg.groupOf(D1), 10_000 + 256));
    }

    /// Entries that arrive after a partial flush line up behind the older ones still waiting.
    function test_NewEntriesQueueBehindOlderOnesAcrossPartialFlushes() public {
        for (uint256 i; i < 600; i++) {
            _enroll(bytes32(i + 1), 10_000 + i);
        }
        gate.flushBatch(D1); // inserts 0..255
        assertEq(gate.queued(D1), 344);
        for (uint256 i; i < 10; i++) {
            _enroll(bytes32(1000 + i), 20_000 + i);
        }
        assertEq(gate.queued(D1), 354);
        _flush(D1); // inserts 256..511
        uint256 gid = dg.groupOf(D1);
        assertEq(dg.size(D1), 512);
        assertEq(gate.queued(D1), 98);
        assertTrue(semaphore.hasMember(gid, 10_000 + 511));
        assertFalse(semaphore.hasMember(gid, 10_000 + 512));
        assertFalse(semaphore.hasMember(gid, 20_000));
        _flush(D1); // inserts 512..599 and the 10 newer ones
        assertEq(dg.size(D1), 610);
        assertEq(gate.queued(D1), 0);
        assertTrue(semaphore.hasMember(gid, 20_009));
        vm.warp(block.timestamp + WEEK);
        vm.expectRevert(EnrollmentGate.EmptyQueue.selector);
        gate.flushBatch(D1);
    }

    /// A commitment still waiting behind a partial flush counts as queued.
    function test_CommitmentWaitingBehindPartialFlushStillCountsAsQueued() public {
        for (uint256 i; i < 257; i++) {
            _enroll(bytes32(i + 1), 10_000 + i);
        }
        gate.flushBatch(D1);
        assertEq(gate.queued(D1), 1);
        _expectRejected(D1, "dunX", 10_000 + 256, ERR_QUEUED);
        // An already inserted one from the flushed part is refused as enrolled.
        _expectRejected(D1, "dunY", 10_000, ERR_ENROLLED);
    }

    /// The Enrolled event reports the number of entries waiting, also after a partial flush.
    function test_EnrolledEventReportsWaitingCountAfterPartialFlush() public {
        for (uint256 i; i < 257; i++) {
            _enroll(bytes32(i + 1), 10_000 + i);
        }
        gate.flushBatch(D1);
        vm.expectEmit(true, false, false, true, address(gate));
        emit EnrollmentGate.Enrolled(D1, 2);
        _enroll("dunZ", 30_000);
    }

    // ------------------------------------------------------------ draining flush cost

    /// Enqueues `batches` full batches, flushes all but the last one, and returns the gas used by the
    /// flush that empties the queue.
    function _drainingFlushGas(bytes32 districtId, uint256 batches) internal returns (uint256 used) {
        for (uint256 k; k < batches * 256; k++) {
            _enrollIn(districtId, keccak256(abi.encode(districtId, k)), 1_000_000 + k);
        }
        for (uint256 b; b + 1 < batches; b++) {
            gate.flushBatch(districtId);
        }
        uint256 g = gasleft();
        gate.flushBatch(districtId);
        used = g - gasleft();
        assertEq(gate.queued(districtId), 0);
    }

    /// The flush that empties a district's queue costs about the same whether few or many entries were
    /// flushed from that queue before it.
    function test_DrainingFlushCostDoesNotGrowWithPreviouslyFlushedEntries() public {
        vm.prank(gov);
        gate.setParams(0, 30 days);
        uint256 small = _drainingFlushGas(D1, 2); // 256 entries flushed before the draining flush
        uint256 large = _drainingFlushGas(D2, 16); // 3,840 entries flushed before the draining flush
        assertLe(large, small + 500_000, "draining flush cost grows with previously flushed entries");
    }
}
