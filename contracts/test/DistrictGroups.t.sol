// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {Roles} from "../src/Roles.sol";
import {ISemaphoreFull as ISemaphore} from "../src/interfaces/ISemaphoreFull.sol";
import {ISemaphore as ISem} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";

contract DistrictGroupsTest is Base {
    DistrictGroups internal dg;
    address internal gate = makeAddr("enrollmentGate");
    address internal revoker = makeAddr("revoker");
    bytes32 internal constant D1 = keccak256("district-1");

    function setUp() public override {
        super.setUp();
        dg = new DistrictGroups(gov, semaphore);
        vm.startPrank(gov);
        dg.setRoles(gate, revoker);
        dg.createDistrict(D1);
        vm.stopPrank();
    }

    function _batch(uint256 a, uint256 b) internal pure returns (uint256[] memory c) {
        c = new uint256[](2);
        c[0] = a;
        c[1] = b;
    }

    function test_GroupAdminIsContractNotPerson() public view {
        assertEq(semaphore.getGroupAdmin(dg.groupOf(D1)), address(dg));
    }

    function test_GateInsertsBatch() public {
        vm.prank(gate);
        dg.insertBatch(D1, _batch(11, 22));
        assertEq(dg.size(D1), 2);
        assertTrue(semaphore.hasMember(dg.groupOf(D1), 11));
    }

    function test_OnlyGateInserts() public {
        vm.prank(stranger);
        vm.expectRevert(DistrictGroups.NotEnrollmentGate.selector);
        dg.insertBatch(D1, _batch(11, 22));
    }

    function test_NobodyCanBypassViaSemaphore() public {
        uint256 gid = dg.groupOf(D1);
        vm.prank(gov);
        vm.expectRevert();
        semaphore.addMember(gid, 33);
    }

    function test_OnlyRevokerRemoves() public {
        vm.prank(gate);
        dg.insertBatch(D1, _batch(11, 22));
        uint256[] memory sib = new uint256[](1);
        sib[0] = 22;
        vm.prank(stranger);
        vm.expectRevert(DistrictGroups.NotRevoker.selector);
        dg.removeMember(D1, 11, sib);
        vm.prank(revoker);
        dg.removeMember(D1, 11, sib);
        assertFalse(semaphore.hasMember(dg.groupOf(D1), 11));
    }

    function test_DuplicateDistrictRejected() public {
        vm.prank(gov);
        vm.expectRevert(DistrictGroups.DistrictExists.selector);
        dg.createDistrict(D1);
    }

    function test_UnknownDistrictReverts() public {
        vm.expectRevert(DistrictGroups.UnknownDistrict.selector);
        dg.root(keccak256("nowhere"));
    }

    function test_InvalidProofRejected() public {
        vm.prank(gate);
        dg.insertBatch(D1, _batch(11, 22));
        uint256 gid = dg.groupOf(D1);
        uint256[8] memory pts;
        ISem.SemaphoreProof memory p = ISem.SemaphoreProof({
            merkleTreeDepth: semaphore.getMerkleTreeDepth(gid),
            merkleTreeRoot: dg.root(D1),
            nullifier: 1,
            message: 2,
            scope: 3,
            points: pts
        });
        assertFalse(semaphore.verifyProof(gid, p));
    }

    /// Invariant 15: no transfer surface exists on the membership contract.
    function test_NoTokenTransferSelectors() public view {
        bytes memory code = address(dg).code;
        bytes4[5] memory sels = [bytes4(0xa9059cbb), 0x23b872dd, 0x095ea7b3, 0x42842e0e, 0xa22cb465];
        for (uint256 i; i < sels.length; i++) {
            assertFalse(_contains(code, sels[i]), "transfer-like selector present");
        }
    }

    function _contains(bytes memory code, bytes4 sel) internal pure returns (bool) {
        for (uint256 i; i + 4 <= code.length; i++) {
            if (code[i] == sel[0] && code[i + 1] == sel[1] && code[i + 2] == sel[2] && code[i + 3] == sel[3]) {
                return true;
            }
        }
        return false;
    }
}
