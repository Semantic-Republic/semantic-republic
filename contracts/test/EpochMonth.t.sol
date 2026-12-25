// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {AttesterRegistry} from "../src/AttesterRegistry.sol";
import {UniquenessSet} from "../src/UniquenessSet.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {EnrollmentGate} from "../src/EnrollmentGate.sol";
import {IEnrollmentVerifier} from "../src/interfaces/IEnrollmentVerifier.sol";
import {MockEnrollmentVerifier} from "./mocks/MockEnrollmentVerifier.sol";
import {EnrollmentGroth16Verifier} from "../src/verifiers/EnrollmentGroth16Verifier.sol";
import {Groth16EnrollmentVerifier} from "../src/verifiers/Groth16EnrollmentVerifier.sol";

/// Issuance-month freshness: EnrollmentGate.enroll accepts epochMonth (YYYYMM, UTC) only for the current
/// month or the previous month, and refuses malformed months.
contract EpochMonthTest is Base {
    AttesterRegistry internal reg;
    UniquenessSet internal uniq;
    DistrictGroups internal dg;
    EnrollmentGate internal gate;
    bytes32 internal constant AAN = keccak256("network-a");
    bytes32 internal constant D1 = keccak256("district-1");

    // Error selectors, written as constants so these tests also compile against the unfixed contract.
    bytes4 internal constant ERR_INVALID = 0x92efd64c; // InvalidEpochMonth()
    bytes4 internal constant ERR_WINDOW = 0xe5ddcafb; // EpochMonthOutOfWindow()

    // UTC month boundaries.
    uint256 internal constant OCT_2026 = 1790812800; // 2026-10-01 00:00:00
    uint256 internal constant NOV_2026 = 1793491200; // 2026-11-01 00:00:00
    uint256 internal constant DEC_2026 = 1796083200; // 2026-12-01 00:00:00
    uint256 internal constant JAN_2027 = 1798761600; // 2027-01-01 00:00:00
    uint256 internal constant FEB_2027 = 1801440000; // 2027-02-01 00:00:00
    uint256 internal constant MAR_2028 = 1835481600; // 2028-03-01 00:00:00, after a leap day

    uint256 internal dunCounter;

    function setUp() public override {
        super.setUp();
        reg = new AttesterRegistry(gov, panel, semaphore);
        uniq = new UniquenessSet(gov);
        dg = new DistrictGroups(gov, semaphore);
        gate = new EnrollmentGate(gov, reg, uniq, dg, 7 days, 30 days);
        vm.startPrank(gov);
        reg.accreditNetwork(AAN, bytes32(0));
        reg.addKey(AAN, 111);
        uniq.setEnrollmentGate(address(gate));
        dg.setRoles(address(gate), gov);
        dg.createDistrict(D1);
        gate.setVerifier(new MockEnrollmentVerifier());
        vm.stopPrank();
        vm.warp(1792065600); // 2026-10-15 12:00 UTC
    }

    function _tryEnroll(uint32 epochMonth) internal returns (bool ok, bytes memory ret, bytes32 dun) {
        dun = bytes32(++dunCounter);
        IEnrollmentVerifier.EnrollmentSignals memory s =
            IEnrollmentVerifier.EnrollmentSignals(reg.attesterRoot(), D1, dun, 100_000 + dunCounter, epochMonth);
        (ok, ret) = address(gate).call(abi.encodeCall(gate.enroll, (s, abi.encode(keccak256(abi.encode(s))))));
    }

    function _assertAccepted(uint32 epochMonth) internal {
        (bool ok,,) = _tryEnroll(epochMonth);
        assertTrue(ok, "epochMonth should be accepted");
    }

    function _assertRejected(uint32 epochMonth, bytes4 err) internal {
        (bool ok, bytes memory ret, bytes32 dun) = _tryEnroll(epochMonth);
        assertFalse(ok, "epochMonth should be rejected");
        assertEq(bytes4(ret), err, "unexpected revert reason");
        assertFalse(uniq.used(dun), "rejected enrollment must not consume the DUN");
    }

    // ------------------------------------------------------------ current and previous month

    function test_CurrentMonthAccepted() public {
        _assertAccepted(202610);
    }

    function test_PreviousMonthAccepted() public {
        _assertAccepted(202609);
    }

    function test_TwoMonthsOldRejected() public {
        _assertRejected(202608, ERR_WINDOW);
    }

    function test_NextMonthRejected() public {
        _assertRejected(202611, ERR_WINDOW);
    }

    function test_YearsOldRejected() public {
        vm.warp(block.timestamp + 5 * 365 days);
        _assertRejected(202610, ERR_WINDOW);
    }

    function test_FarFutureRejected() public {
        _assertRejected(203001, ERR_WINDOW);
    }

    // ------------------------------------------------------------ month boundaries

    function test_StartOfMonthBoundary() public {
        vm.warp(NOV_2026 - 1); // last second of October
        _assertAccepted(202610);
        _assertAccepted(202609);
        _assertRejected(202611, ERR_WINDOW);
        vm.warp(NOV_2026); // first second of November
        _assertAccepted(202611);
        _assertAccepted(202610);
        _assertRejected(202609, ERR_WINDOW);
    }

    function test_EndOfPreviousMonthStillAcceptedUntilMonthEnd() public {
        vm.warp(DEC_2026 - 1); // last second of November
        _assertAccepted(202610);
        vm.warp(DEC_2026); // first second of December
        _assertRejected(202610, ERR_WINDOW);
        _assertAccepted(202611);
    }

    // ------------------------------------------------------------ year rollover

    function test_YearRolloverPreviousMonthIsDecember() public {
        vm.warp(JAN_2027); // first second of January 2027
        _assertAccepted(202701);
        _assertAccepted(202612);
        _assertRejected(202611, ERR_WINDOW);
        _assertRejected(202613, ERR_INVALID);
        _assertRejected(202700, ERR_INVALID);
        _assertRejected(202702, ERR_WINDOW);
    }

    function test_YearRolloverLastSecondOfDecember() public {
        vm.warp(JAN_2027 - 1); // last second of December 2026
        _assertAccepted(202612);
        _assertAccepted(202611);
        _assertRejected(202701, ERR_WINDOW);
        _assertRejected(202610, ERR_WINDOW);
    }

    function test_JanuaryIsNotPreviousMonthOfFebruary() public {
        vm.warp(FEB_2027);
        _assertAccepted(202701);
        _assertRejected(202612, ERR_WINDOW);
    }

    function test_LeapDayMonth() public {
        vm.warp(MAR_2028 - 1 days); // 2028-02-29
        _assertAccepted(202802);
        _assertAccepted(202801);
        _assertRejected(202712, ERR_WINDOW);
    }

    // ------------------------------------------------------------ invalid months

    function test_MonthZeroRejected() public {
        _assertRejected(202600, ERR_INVALID);
    }

    function test_MonthThirteenRejected() public {
        _assertRejected(202613, ERR_INVALID);
    }

    function test_MonthAboveTwelveRejected() public {
        _assertRejected(202699, ERR_INVALID);
    }

    function test_ZeroEpochMonthRejected() public {
        _assertRejected(0, ERR_INVALID);
    }

    function test_SmallValuesRejected() public {
        _assertRejected(10, ERR_WINDOW); // month 10, year 0: valid format but outside the window
        _assertRejected(13, ERR_INVALID);
    }

    function test_MaxUint32Rejected() public {
        _assertRejected(type(uint32).max, ERR_INVALID); // 4294967295 ends in 95
    }

    // ------------------------------------------------------------ interaction with other checks

    /// An invalid proof is still reported as an invalid proof, whatever its month.
    function test_InvalidProofTakesPrecedence() public {
        IEnrollmentVerifier.EnrollmentSignals memory s =
            IEnrollmentVerifier.EnrollmentSignals(reg.attesterRoot(), D1, "dunP", 5555, 202001);
        (bool ok, bytes memory ret) = address(gate).call(abi.encodeCall(gate.enroll, (s, hex"00")));
        assertFalse(ok);
        assertEq(bytes4(ret), EnrollmentGate.InvalidProof.selector);
    }

    /// A stale Attester root is still reported as a stale root.
    function test_StaleRootTakesPrecedence() public {
        IEnrollmentVerifier.EnrollmentSignals memory s =
            IEnrollmentVerifier.EnrollmentSignals(12345, D1, "dunR", 5556, 202001);
        (bool ok, bytes memory ret) =
            address(gate).call(abi.encodeCall(gate.enroll, (s, abi.encode(keccak256(abi.encode(s))))));
        assertFalse(ok);
        assertEq(bytes4(ret), EnrollmentGate.StaleAttesterRoot.selector);
    }

    /// The current Attester root never expires by itself, so rootWindow alone does not limit credential age.
    function test_CurrentRootStillAcceptedYearsLaterButOldMonthRejected() public {
        vm.warp(block.timestamp + 3 * 365 days);
        assertTrue(gate.isAcceptableAttesterRoot(reg.attesterRoot()));
        _assertRejected(202610, ERR_WINDOW);
    }
}

/// The same check with a real Enrollment Circuit proof issued for 202610.
contract EpochMonthCircuitTest is Base {
    EnrollmentGate internal gate;
    DistrictGroups internal dg;
    UniquenessSet internal uniq;
    AttesterRegistry internal reg;
    string internal json;
    bytes32 internal constant AAN = keccak256("network-a");
    bytes32 internal constant AAN_B = keccak256("network-b");
    bytes32 internal constant D1 = keccak256("district-1");
    bytes4 internal constant ERR_WINDOW = 0xe5ddcafb; // EpochMonthOutOfWindow()

    function setUp() public override {
        super.setUp();
        json = vm.readFile("test/fixtures/enrollment.json");
        reg = new AttesterRegistry(gov, panel, semaphore);
        uniq = new UniquenessSet(gov);
        dg = new DistrictGroups(gov, semaphore);
        gate = new EnrollmentGate(gov, reg, uniq, dg, 7 days, 30 days);
        Groth16EnrollmentVerifier ver = new Groth16EnrollmentVerifier(new EnrollmentGroth16Verifier());
        string[] memory leaves = vm.parseJsonStringArray(json, ".keyLeaves");
        vm.startPrank(gov);
        reg.accreditNetwork(AAN, bytes32(0));
        reg.accreditNetwork(AAN_B, bytes32(0));
        for (uint256 i; i < leaves.length; i++) {
            reg.addKey(i < 2 ? AAN : AAN_B, vm.parseUint(leaves[i]));
        }
        uniq.setEnrollmentGate(address(gate));
        dg.setRoles(address(gate), gov);
        dg.createDistrict(D1);
        gate.setVerifier(ver);
        vm.stopPrank();
    }

    function _load(string memory who)
        internal
        view
        returns (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory proof)
    {
        string memory k = string.concat(".", who);
        string[] memory a = vm.parseJsonStringArray(json, string.concat(k, ".a"));
        string[] memory c = vm.parseJsonStringArray(json, string.concat(k, ".c"));
        string[] memory b0 = vm.parseJsonStringArray(json, string.concat(k, ".b[0]"));
        string[] memory b1 = vm.parseJsonStringArray(json, string.concat(k, ".b[1]"));
        proof = abi.encode(
            [vm.parseUint(a[0]), vm.parseUint(a[1])],
            [[vm.parseUint(b0[0]), vm.parseUint(b0[1])], [vm.parseUint(b1[0]), vm.parseUint(b1[1])]],
            [vm.parseUint(c[0]), vm.parseUint(c[1])]
        );
        s = IEnrollmentVerifier.EnrollmentSignals(
            vm.parseUint(vm.parseJsonString(json, ".attesterRoot")),
            D1,
            bytes32(vm.parseUint(vm.parseJsonString(json, string.concat(k, ".dun")))),
            vm.parseUint(vm.parseJsonString(json, string.concat(k, ".commitment"))),
            202610
        );
    }

    function test_RealProofAcceptedInIssuanceMonth() public {
        vm.warp(1792065600); // 2026-10-15
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        gate.enroll(s, p);
        assertEq(gate.queued(D1), 1);
    }

    function test_RealProofAcceptedInFollowingMonth() public {
        vm.warp(1793491200 + 3 days); // 2026-11-04
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        gate.enroll(s, p);
        assertEq(gate.queued(D1), 1);
    }

    function test_RealProofRejectedTwoMonthsLater() public {
        vm.warp(1796083200); // 2026-12-01
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        (bool ok, bytes memory ret) = address(gate).call(abi.encodeCall(gate.enroll, (s, p)));
        assertFalse(ok, "old credential should be rejected");
        assertEq(bytes4(ret), ERR_WINDOW);
        assertFalse(uniq.used(s.dun));
    }

    function test_RealProofRejectedFiveYearsLater() public {
        vm.warp(1792065600 + 5 * 365 days);
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        (bool ok, bytes memory ret) = address(gate).call(abi.encodeCall(gate.enroll, (s, p)));
        assertFalse(ok, "old credential should be rejected");
        assertEq(bytes4(ret), ERR_WINDOW);
        assertFalse(uniq.used(s.dun));
    }
}
