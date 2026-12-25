// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {AttesterRegistry} from "../src/AttesterRegistry.sol";
import {UniquenessSet} from "../src/UniquenessSet.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {EnrollmentGate} from "../src/EnrollmentGate.sol";
import {IEnrollmentVerifier} from "../src/interfaces/IEnrollmentVerifier.sol";
import {EnrollmentGroth16Verifier} from "../src/verifiers/EnrollmentGroth16Verifier.sol";
import {Groth16EnrollmentVerifier} from "../src/verifiers/Groth16EnrollmentVerifier.sol";

/// Real Enrollment Circuit proofs (circuits/enrollment, ADR-005) through the production verifier path.
contract EnrollmentCircuitTest is Base {
    AttesterRegistry internal reg;
    UniquenessSet internal uniq;
    DistrictGroups internal dg;
    EnrollmentGate internal gate;
    Groth16EnrollmentVerifier internal ver;
    string internal json;
    bytes32 internal constant AAN = keccak256("network-a"); // keys 0, 1
    bytes32 internal constant AAN_B = keccak256("network-b"); // key 2
    bytes32 internal constant D1 = keccak256("district-1");

    function setUp() public override {
        super.setUp();
        json = vm.readFile("test/fixtures/enrollment.json");
        reg = new AttesterRegistry(gov, panel, semaphore);
        uniq = new UniquenessSet(gov);
        dg = new DistrictGroups(gov, semaphore);
        gate = new EnrollmentGate(gov, reg, uniq, dg, 7 days, 30 days);
        ver = new Groth16EnrollmentVerifier(new EnrollmentGroth16Verifier());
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
        vm.warp(1792065600); // 2026-10-15 12:00 UTC, the fixture issuance month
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

    function test_OnChainAttesterRootMatchesCircuitTree() public view {
        assertEq(reg.attesterRoot(), vm.parseUint(vm.parseJsonString(json, ".attesterRoot")));
    }

    function test_RealProofVerifies() public view {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        assertTrue(ver.verify(s, p));
    }

    function test_EndToEndEnrollThenMember() public {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        gate.enroll(s, p);
        (s, p) = _load("citizenB");
        gate.enroll(s, p);
        gate.flushBatch(D1);
        assertEq(dg.size(D1), 2);
        assertTrue(semaphore.hasMember(dg.groupOf(D1), s.identityCommitment));
    }

    /// Invariant 2 with real proofs: a second person-credential carrying the same DUN is refused.
    function test_SameDunDifferentCitizenRejected() public {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        gate.enroll(s, p);
        (s, p) = _load("citizenBSameDun");
        vm.expectRevert(UniquenessSet.DuplicateDun.selector);
        gate.enroll(s, p);
    }

    function test_SwappedCommitmentRejected() public {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        (IEnrollmentVerifier.EnrollmentSignals memory sb,) = _load("citizenB");
        s.identityCommitment = sb.identityCommitment;
        assertFalse(ver.verify(s, p));
    }

    function test_WrongDistrictRejected() public view {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        s.districtId = keccak256("district-2");
        assertFalse(ver.verify(s, p));
    }

    function test_WrongEpochRejected() public view {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        s.epochMonth = 202611;
        assertFalse(ver.verify(s, p));
    }

    function test_WrongDunRejected() public view {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        s.dun = bytes32(uint256(9999));
        assertFalse(ver.verify(s, p));
    }

    function test_NonFieldDunRejected() public view {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        s.dun = bytes32(type(uint256).max);
        assertFalse(ver.verify(s, p));
    }

    /// Suspending any key invalidates all retired roots immediately: no grace period for a bad key.
    function test_SuspensionInvalidatesOldRootsImmediately() public {
        string[] memory leaves = vm.parseJsonStringArray(json, ".keyLeaves");
        uint256[] memory sib = new uint256[](2);
        // LeanIMT [l0,l1,l2]: siblings of l0 = l1, then l2
        sib[0] = vm.parseUint(leaves[1]);
        sib[1] = vm.parseUint(leaves[2]);
        vm.prank(panel);
        reg.suspendKey(vm.parseUint(leaves[0]), sib, keccak256("evidence"));
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        vm.warp(block.timestamp + 1);
        vm.expectRevert(EnrollmentGate.StaleAttesterRoot.selector);
        gate.enroll(s, p);
    }

    /// Adding a key keeps the old root valid for the window only.
    function test_AddKeyKeepsOldRootForWindow() public {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        vm.prank(gov);
        reg.addKey(AAN, 4242);
        gate.enroll(s, p);
        (s, p) = _load("citizenB");
        vm.warp(block.timestamp + 31 days);
        vm.expectRevert(EnrollmentGate.StaleAttesterRoot.selector);
        gate.enroll(s, p);
    }

    function _suspendA() internal {
        string[] memory leaves = vm.parseJsonStringArray(json, ".keyLeaves");
        uint256[] memory ks = new uint256[](2);
        uint256[][] memory sib = new uint256[][](2);
        for (uint256 i; i < 2; i++) {
            ks[i] = vm.parseUint(leaves[i]);
            string[] memory s = vm.parseJsonStringArray(json, string.concat(".cascadeSiblings[", vm.toString(i), "]"));
            sib[i] = new uint256[](s.length);
            for (uint256 j; j < s.length; j++) {
                sib[i][j] = vm.parseUint(s[j]);
            }
        }
        vm.prank(panel);
        reg.suspendNetwork(AAN, keccak256("evidence"), ks, sib);
    }

    /// Suspending network A kills A's proofs at once...
    function test_NetworkSuspensionKillsItsProofsImmediately() public {
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        _suspendA();
        assertEq(reg.attesterRoot(), vm.parseUint(vm.parseJsonString(json, ".rootAfterSuspendA")));
        assertFalse(reg.isActiveKey(vm.parseUint(vm.parseJsonStringArray(json, ".keyLeaves")[0])));
        vm.expectRevert(EnrollmentGate.StaleAttesterRoot.selector);
        gate.enroll(s, p);
    }

    /// ...while network B keeps enrolling in the same block (after re-proving against the current root).
    function test_OtherNetworkKeepsEnrolling() public {
        _suspendA();
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenBAfterSuspendA");
        s.attesterRoot = vm.parseUint(vm.parseJsonString(json, ".rootAfterSuspendA"));
        gate.enroll(s, p);
        assertEq(gate.queued(D1), 1);
    }

    /// A network-A proof cannot be re-made against the new root: A's leaves are gone from the tree.
    function test_SuspendedNetworkProofAgainstNewRootFails() public {
        _suspendA();
        (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory p) = _load("citizenA");
        s.attesterRoot = reg.attesterRoot();
        assertFalse(ver.verify(s, p));
    }

    function test_ReinstateAndReactivateRestoresNetwork() public {
        _suspendA();
        vm.startPrank(gov);
        reg.reinstateNetwork(AAN, keccak256("cleared"));
        uint256 k0 = vm.parseUint(vm.parseJsonStringArray(json, ".keyLeaves")[0]);
        reg.reactivateKey(k0, keccak256("cleared"));
        vm.stopPrank();
        assertTrue(reg.isActiveKey(k0));
    }

    function test_RevokedNetworkAlsoCascades() public {
        string[] memory leaves = vm.parseJsonStringArray(json, ".keyLeaves");
        uint256[] memory ks = new uint256[](2);
        uint256[][] memory sib = new uint256[][](2);
        for (uint256 i; i < 2; i++) {
            ks[i] = vm.parseUint(leaves[i]);
            string[] memory s = vm.parseJsonStringArray(json, string.concat(".cascadeSiblings[", vm.toString(i), "]"));
            sib[i] = new uint256[](s.length);
            for (uint256 j; j < s.length; j++) {
                sib[i][j] = vm.parseUint(s[j]);
            }
        }
        vm.prank(gov);
        reg.revokeNetwork(AAN, keccak256("fraud"), ks, sib);
        (IEnrollmentVerifier.EnrollmentSignals memory sa, bytes memory pa) = _load("citizenA");
        vm.expectRevert(EnrollmentGate.StaleAttesterRoot.selector);
        gate.enroll(sa, pa);
        (sa, pa) = _load("citizenBAfterSuspendA");
        sa.attesterRoot = reg.attesterRoot();
        gate.enroll(sa, pa);
    }
}
