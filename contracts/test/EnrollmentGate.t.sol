// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {AttesterRegistry} from "../src/AttesterRegistry.sol";
import {UniquenessSet} from "../src/UniquenessSet.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {EnrollmentGate} from "../src/EnrollmentGate.sol";
import {IEnrollmentVerifier} from "../src/interfaces/IEnrollmentVerifier.sol";
import {MockEnrollmentVerifier} from "./mocks/MockEnrollmentVerifier.sol";

contract EnrollmentGateTest is Base {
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
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig(dun, c);
        gate.enroll(s, _proof(s));
    }

    function test_EnrollQueuesNotInserts() public {
        _enroll("dun1", 1001);
        assertEq(gate.queued(D1), 1);
        assertEq(dg.size(D1), 0);
    }

    /// Invariant 2: one DUN, one enrollment.
    function test_DuplicateDunRejected() public {
        _enroll("dun1", 1001);
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig("dun1", 1002);
        bytes memory pr = _proof(s);
        vm.expectRevert(UniquenessSet.DuplicateDun.selector);
        gate.enroll(s, pr);
    }

    function test_InvalidProofRejected() public {
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig("dun1", 1001);
        vm.expectRevert(EnrollmentGate.InvalidProof.selector);
        gate.enroll(s, hex"00");
    }

    function test_UnknownAttesterRootRejected() public {
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig("dun1", 1001);
        s.attesterRoot = 12345;
        vm.expectRevert(EnrollmentGate.StaleAttesterRoot.selector);
        gate.enroll(s, _proof(s));
    }

    function test_RetiredRootAcceptedWithinWindowOnly() public {
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig("dun1", 1001);
        vm.prank(gov);
        reg.addKey(AAN, 222); // root changes
        gate.enroll(s, _proof(s)); // old root, within window
        IEnrollmentVerifier.EnrollmentSignals memory s2 = s;
        s2.dun = "dun2";
        vm.warp(block.timestamp + 31 days);
        vm.expectRevert(EnrollmentGate.StaleAttesterRoot.selector);
        gate.enroll(s2, _proof(s2));
    }

    function test_FlushInsertsShuffledBatch() public {
        for (uint256 i; i < 10; i++) {
            _enroll(bytes32(i + 1), 2000 + i);
        }
        vm.prevrandao(bytes32(uint256(42)));
        vm.prank(stranger); // permissionless
        gate.flushBatch(D1);
        assertEq(dg.size(D1), 10);
        assertEq(gate.queued(D1), 0);
        for (uint256 i; i < 10; i++) {
            assertTrue(semaphore.hasMember(dg.groupOf(D1), 2000 + i));
        }
    }

    function test_FlushRespectsInterval() public {
        _enroll("dun1", 1001);
        gate.flushBatch(D1);
        _enroll("dun2", 1002);
        vm.expectRevert(EnrollmentGate.BatchNotDue.selector);
        gate.flushBatch(D1);
        vm.warp(block.timestamp + WEEK);
        gate.flushBatch(D1);
        assertEq(dg.size(D1), 2);
    }

    function test_FlushEmptyReverts() public {
        vm.expectRevert(EnrollmentGate.EmptyQueue.selector);
        gate.flushBatch(D1);
    }

    function test_UnknownDistrictRejected() public {
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig("dun1", 1001);
        s.districtId = keccak256("nowhere");
        vm.expectRevert(DistrictGroups.UnknownDistrict.selector);
        gate.enroll(s, _proof(s));
    }

    function test_NoVerifierNoEnrollment() public {
        EnrollmentGate g2 = new EnrollmentGate(gov, reg, uniq, dg, WEEK, 30 days);
        IEnrollmentVerifier.EnrollmentSignals memory s = _sig("dun9", 1);
        vm.expectRevert(EnrollmentGate.NoVerifier.selector);
        g2.enroll(s, _proof(s));
    }

    function test_OnlyGateConsumesDun() public {
        vm.prank(stranger);
        vm.expectRevert(UniquenessSet.NotEnrollmentGate.selector);
        uniq.consume("dunX");
    }
}
