// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {Roles} from "../src/Roles.sol";

/// District ID aliasing: enrollment proofs carry only districtId >> 8, so createDistrict refuses a district
/// whose ID maps to the same field value as an existing district, and refuses field value zero.
contract DistrictFieldTest is Base {
    DistrictGroups internal dg;
    bytes32 internal constant D1 = keccak256("district-1");

    // Error selectors, written as constants so these tests also compile against the unfixed contract.
    bytes4 internal constant ERR_ZERO_FIELD = 0x9e04e748; // ZeroDistrictField()
    bytes4 internal constant ERR_FIELD_IN_USE = 0xf847e839; // DistrictFieldInUse()

    function setUp() public override {
        super.setUp();
        dg = new DistrictGroups(gov, semaphore);
    }

    function _create(bytes32 id) internal returns (bool ok, bytes memory ret) {
        vm.prank(gov);
        (ok, ret) = address(dg).call(abi.encodeCall(dg.createDistrict, (id)));
    }

    function _alias(bytes32 id, uint8 low) internal pure returns (bytes32) {
        return bytes32((uint256(id) & ~uint256(0xff)) | low);
    }

    function _assertRejected(bytes32 id, bytes4 err) internal {
        (bool ok, bytes memory ret) = _create(id);
        assertFalse(ok, "district creation should be rejected");
        assertEq(bytes4(ret), err, "unexpected revert reason");
        vm.expectRevert(DistrictGroups.UnknownDistrict.selector);
        dg.groupOf(id);
    }

    function test_SameDistrictStillReportsDistrictExists() public {
        (bool ok,) = _create(D1);
        assertTrue(ok);
        bytes memory ret;
        (ok, ret) = _create(D1);
        assertFalse(ok);
        assertEq(bytes4(ret), DistrictGroups.DistrictExists.selector);
    }

    function test_AliasDifferingOnlyInLowByteRejected() public {
        (bool ok,) = _create(D1);
        assertTrue(ok);
        bytes32 a = _alias(D1, uint8(D1[31]) ^ 0x01);
        assertTrue(a != D1);
        assertEq(uint256(a) >> 8, uint256(D1) >> 8);
        _assertRejected(a, ERR_FIELD_IN_USE);
    }

    function test_EveryLowByteAliasRejected() public {
        (bool ok,) = _create(D1);
        assertTrue(ok);
        for (uint256 low; low < 256; low++) {
            bytes32 a = _alias(D1, uint8(low));
            if (a == D1) continue;
            _assertRejected(a, ERR_FIELD_IN_USE);
        }
    }

    function test_AliasOfLaterDistrictRejected() public {
        (bool ok,) = _create(D1);
        assertTrue(ok);
        bytes32 d2 = keccak256("district-2");
        (ok,) = _create(d2);
        assertTrue(ok);
        _assertRejected(_alias(d2, uint8(d2[31]) ^ 0xff), ERR_FIELD_IN_USE);
    }

    /// IDs that differ at bit 8 or above map to different field values and are both accepted.
    function test_DistrictDifferingAboveLowByteAccepted() public {
        (bool ok,) = _create(D1);
        assertTrue(ok);
        bytes32 other = bytes32(uint256(D1) ^ (uint256(1) << 8));
        (ok,) = _create(other);
        assertTrue(ok, "distinct field value should be accepted");
        assertTrue(dg.groupOf(other) != dg.groupOf(D1));
    }

    function test_SequentialSmallIdsRejected() public {
        for (uint256 i = 1; i < 256; i++) {
            _assertRejected(bytes32(i), ERR_ZERO_FIELD);
        }
    }

    function test_ZeroDistrictIdRejected() public {
        _assertRejected(bytes32(0), ERR_ZERO_FIELD);
    }

    /// Boundary: 255 maps to field 0 and is refused; 256 maps to field 1 and is accepted.
    function test_FieldZeroBoundary() public {
        _assertRejected(bytes32(uint256(255)), ERR_ZERO_FIELD);
        (bool ok,) = _create(bytes32(uint256(256)));
        assertTrue(ok, "field value 1 should be accepted");
        _assertRejected(bytes32(uint256(256 + 255)), ERR_FIELD_IN_USE);
        (ok,) = _create(bytes32(uint256(512)));
        assertTrue(ok, "field value 2 should be accepted");
    }

    function test_OnlyGovernanceCreatesDistrict() public {
        vm.prank(stranger);
        (bool ok, bytes memory ret) = address(dg).call(abi.encodeCall(dg.createDistrict, (D1)));
        assertFalse(ok);
        assertEq(bytes4(ret), Roles.NotGovernance.selector);
    }

    function testFuzz_AliasRejectedAndDistinctFieldAccepted(bytes32 id, uint8 low, uint256 flipBit) public {
        vm.assume(uint256(id) >> 8 != 0);
        (bool ok,) = _create(id);
        assertTrue(ok);
        bytes32 a = _alias(id, low);
        if (a != id) _assertRejected(a, ERR_FIELD_IN_USE);
        flipBit = bound(flipBit, 8, 255);
        bytes32 other = bytes32(uint256(id) ^ (uint256(1) << flipBit));
        vm.assume(uint256(other) >> 8 != 0); // field value zero is refused on its own
        (ok,) = _create(other);
        assertTrue(ok, "distinct field value should be accepted");
    }
}
