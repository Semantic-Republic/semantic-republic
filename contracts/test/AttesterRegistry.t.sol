// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {AttesterRegistry} from "../src/AttesterRegistry.sol";
import {Roles} from "../src/Roles.sol";

contract AttesterRegistryTest is Base {
    AttesterRegistry internal reg;
    bytes32 internal constant AAN_A = keccak256("network-a");
    bytes32 internal constant AAN_B = keccak256("network-b");
    bytes32 internal constant WHY = keccak256("reason");
    uint256 internal constant K1 = 111;
    uint256 internal constant K2 = 222;

    function setUp() public override {
        super.setUp();
        reg = new AttesterRegistry(gov, panel, semaphore);
        vm.startPrank(gov);
        reg.accreditNetwork(AAN_A, keccak256("meta-a"));
        reg.accreditNetwork(AAN_B, keccak256("meta-b"));
        vm.stopPrank();
    }

    function test_PluralNetworks() public view {
        assertEq(reg.activeNetworkCount(), 2);
    }

    function test_OnlyGovernanceAccredits() public {
        vm.prank(stranger);
        vm.expectRevert(Roles.NotGovernance.selector);
        reg.accreditNetwork(keccak256("x"), bytes32(0));
    }

    function test_AddKeyUpdatesRoot() public {
        uint256 r0 = reg.attesterRoot();
        vm.prank(gov);
        reg.addKey(AAN_A, K1);
        assertTrue(reg.isActiveKey(K1));
        assertTrue(reg.attesterRoot() != r0);
    }

    function test_DuplicateKeyRejected() public {
        vm.startPrank(gov);
        reg.addKey(AAN_A, K1);
        vm.expectRevert(AttesterRegistry.KeyExists.selector);
        reg.addKey(AAN_B, K1);
        vm.stopPrank();
    }

    function test_PanelSuspendsKeyImmediately() public {
        vm.prank(gov);
        reg.addKey(AAN_A, K1);
        uint256[] memory sib = new uint256[](0);
        vm.prank(panel);
        reg.suspendKey(K1, sib, WHY);
        assertFalse(reg.isActiveKey(K1));
        assertEq(reg.attesterRoot(), 0);
    }

    function test_SuspendWithSiblingRemovesFromTree() public {
        vm.startPrank(gov);
        reg.addKey(AAN_A, K1);
        reg.addKey(AAN_B, K2);
        vm.stopPrank();
        uint256[] memory sib = new uint256[](1);
        sib[0] = K2;
        vm.prank(panel);
        reg.suspendKey(K1, sib, WHY);
        assertFalse(reg.isActiveKey(K1));
        assertTrue(reg.isActiveKey(K2));
    }

    function test_PanelCannotRevoke() public {
        vm.prank(gov);
        reg.addKey(AAN_A, K1);
        vm.prank(panel);
        vm.expectRevert(Roles.NotGovernance.selector);
        reg.revokeKey(K1, new uint256[](0), WHY);
    }

    function test_ReasonRequired() public {
        vm.prank(gov);
        reg.addKey(AAN_A, K1);
        vm.prank(panel);
        vm.expectRevert(AttesterRegistry.ReasonRequired.selector);
        reg.suspendKey(K1, new uint256[](0), bytes32(0));
    }

    function test_RevokeAdvancesEpoch() public {
        vm.startPrank(gov);
        reg.addKey(AAN_A, K1);
        reg.revokeKey(K1, new uint256[](0), WHY);
        vm.stopPrank();
        assertEq(reg.currentEpoch(), 1);
        (, AttesterRegistry.Status s,) = reg.keys(K1);
        assertEq(uint8(s), uint8(AttesterRegistry.Status.Revoked));
    }

    function test_SuspendedNetworkDeactivatesKeysAndBlocksNewKeys() public {
        vm.prank(gov);
        reg.addKey(AAN_A, K1);
        uint256[] memory ks = new uint256[](1);
        ks[0] = K1;
        uint256[][] memory sib = new uint256[][](1);
        sib[0] = new uint256[](0);
        vm.prank(panel);
        reg.suspendNetwork(AAN_A, WHY, ks, sib);
        assertFalse(reg.isActiveKey(K1));
        assertEq(reg.activeNetworkCount(), 1);
        vm.prank(gov);
        vm.expectRevert(AttesterRegistry.NetworkNotActive.selector);
        reg.addKey(AAN_A, K2);
    }

    function test_ReinstateNetwork() public {
        vm.prank(panel);
        reg.suspendNetwork(AAN_A, WHY, new uint256[](0), new uint256[][](0));
        vm.prank(gov);
        reg.reinstateNetwork(AAN_A, WHY);
        assertEq(reg.activeNetworkCount(), 2);
    }

    function test_SuspendNetworkRequiresCompleteCascade() public {
        vm.startPrank(gov);
        reg.addKey(AAN_A, K1);
        reg.addKey(AAN_A, K2);
        vm.stopPrank();
        uint256[] memory ks = new uint256[](1);
        ks[0] = K1;
        uint256[][] memory sib = new uint256[][](1);
        sib[0] = new uint256[](1);
        sib[0][0] = K2;
        vm.prank(panel);
        vm.expectRevert(AttesterRegistry.IncompleteCascade.selector);
        reg.suspendNetwork(AAN_A, WHY, ks, sib);
    }

    function test_CascadeRejectsForeignKey() public {
        vm.startPrank(gov);
        reg.addKey(AAN_A, K1);
        reg.addKey(AAN_B, K2);
        vm.stopPrank();
        uint256[] memory ks = new uint256[](1);
        ks[0] = K2;
        uint256[][] memory sib = new uint256[][](1);
        sib[0] = new uint256[](1);
        sib[0][0] = K1;
        vm.prank(panel);
        vm.expectRevert(AttesterRegistry.KeyNotInNetwork.selector);
        reg.suspendNetwork(AAN_A, WHY, ks, sib);
    }
}
