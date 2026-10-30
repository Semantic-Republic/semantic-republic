// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {CharterAnchor} from "../src/CharterAnchor.sol";

contract CharterAnchorTest is Test {
    function test_StoresHash() public {
        CharterAnchor a = new CharterAnchor(keccak256("charter"));
        assertEq(a.charterHash(), keccak256("charter"));
    }

    function test_RevertsOnZero() public {
        vm.expectRevert(CharterAnchor.ZeroHash.selector);
        new CharterAnchor(bytes32(0));
    }

    function testFuzz_AnyNonZeroHash(bytes32 h) public {
        vm.assume(h != bytes32(0));
        assertEq(new CharterAnchor(h).charterHash(), h);
    }
}
