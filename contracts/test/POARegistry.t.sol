// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Vm} from "forge-std/Vm.sol";
import {Base} from "./Base.t.sol";
import {POARegistry, IParkedSetRegistrar} from "../src/POARegistry.sol";
import {ParkedSet} from "../src/ParkedSet.sol";

contract POARegistryTest is Base {
    POARegistry internal poa;
    ParkedSet internal parked;

    uint256 internal constant V1_PK = 0x1001;
    uint256 internal constant V2_PK = 0x1002;
    uint256 internal constant V3_PK = 0x1003;
    uint256 internal constant ROGUE_PK = 0x9999;

    address internal principal = makeAddr("principal");
    address internal newPrincipal = makeAddr("newPrincipal");
    address internal delegateA = makeAddr("delegateA");
    address internal delegateB = makeAddr("delegateB");

    bytes32 internal constant POA_1 = keccak256("poa-senator-1");
    bytes32 internal constant FILING_1 = keccak256("fec-filing-2026-001");
    bytes32 internal constant STMT_1 = keccak256("attester-tier4-statement");
    bytes32 internal constant STMT_2 = keccak256("office-oracle-statement");
    bytes32 internal constant ROLE_COMMS = keccak256("communications-director");
    bytes32 internal constant CONTENT_1 = keccak256("pledge-clean-water");
    bytes32 internal constant CONTENT_2 = keccak256("pledge-clean-water-v2");
    bytes32 internal constant CONTENT_3 = keccak256("public-reply-1");
    bytes32 internal constant REASON = keccak256("term-ended");

    function setUp() public override {
        super.setUp();
        parked = new ParkedSet(gov, semaphore, 30 days, 20, 730 days);

        address[] memory verifiers = new address[](3);
        verifiers[0] = vm.addr(V1_PK);
        verifiers[1] = vm.addr(V2_PK);
        verifiers[2] = vm.addr(V3_PK);

        poa = new POARegistry(gov, verifiers, IParkedSetRegistrar(address(parked)));

        vm.prank(gov);
        parked.setPoaRegistrar(address(poa));
    }

    function _defaultInput(bytes32 id) internal view returns (POARegistry.RegistrationInput memory) {
        return POARegistry.RegistrationInput({
            poaId: id,
            name: "Jane Public",
            office: "State Representative",
            jurisdiction: "District 4",
            filingRef: FILING_1,
            termStart: uint64(block.timestamp),
            termEnd: uint64(block.timestamp + 730 days),
            principalKey: principal
        });
    }

    function _signReg(POARegistry.RegistrationInput memory input, bytes32 stmt, uint256 pk)
        internal
        view
        returns (bytes memory)
    {
        bytes32 d = poa.registrationDigest(input, stmt);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, d);
        return abi.encodePacked(r, s, v);
    }

    function _registerDefault(bytes32 id, uint256 parkTag) internal {
        POARegistry.RegistrationInput memory input = _defaultInput(id);
        bytes32[] memory stmts = new bytes32[](2);
        stmts[0] = STMT_1;
        stmts[1] = STMT_2;
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = _signReg(input, STMT_1, V1_PK);
        sigs[1] = _signReg(input, STMT_2, V2_PK);
        poa.registerPOA(input, stmts, sigs, parkTag);
    }

    function test_ConstructorRejectsTooFewOrDuplicateVerifiers() public {
        address[] memory one = new address[](1);
        one[0] = vm.addr(V1_PK);
        vm.expectRevert(POARegistry.InsufficientVerifiers.selector);
        new POARegistry(gov, one, IParkedSetRegistrar(address(0)));

        address[] memory dup = new address[](2);
        dup[0] = vm.addr(V1_PK);
        dup[1] = vm.addr(V1_PK);
        vm.expectRevert(POARegistry.DuplicateVerifier.selector);
        new POARegistry(gov, dup, IParkedSetRegistrar(address(0)));
    }

    function test_RegisterPOAWithTwoVerifiersAndAuditEntry() public {
        _registerDefault(POA_1, 0);

        POARegistry.POARecord memory rec = poa.getPOA(POA_1);
        assertEq(rec.poaId, POA_1);
        assertEq(rec.principalKey, principal);
        assertEq(uint8(rec.status), uint8(POARegistry.Status.Active));
        assertEq(rec.verifierCount, 2);
        assertEq(poa.totalAccounts(), 1);
        assertEq(poa.auditLength(POA_1), 1);

        (address[] memory vs, bytes32[] memory ss) = poa.getVerifiers(POA_1);
        assertEq(vs.length, 2);
        assertEq(vs[0], vm.addr(V1_PK));
        assertEq(vs[1], vm.addr(V2_PK));
        assertEq(ss[0], STMT_1);
        assertEq(ss[1], STMT_2);
    }

    function test_RegisterPOARejectsSingleOrDuplicateOrUnknownOrMalleableVerifier() public {
        POARegistry.RegistrationInput memory input = _defaultInput(POA_1);

        // Single verifier rejected
        bytes32[] memory oneStmt = new bytes32[](1);
        oneStmt[0] = STMT_1;
        bytes[] memory oneSig = new bytes[](1);
        oneSig[0] = _signReg(input, STMT_1, V1_PK);
        vm.expectRevert(POARegistry.InsufficientVerifiers.selector);
        poa.registerPOA(input, oneStmt, oneSig, 0);

        // Duplicate verifier rejected
        bytes32[] memory stmts = new bytes32[](2);
        stmts[0] = STMT_1;
        stmts[1] = STMT_2;
        bytes[] memory dupSigs = new bytes[](2);
        dupSigs[0] = _signReg(input, STMT_1, V1_PK);
        dupSigs[1] = _signReg(input, STMT_2, V1_PK);
        vm.expectRevert(POARegistry.DuplicateVerifier.selector);
        poa.registerPOA(input, stmts, dupSigs, 0);

        // Unknown verifier rejected
        bytes[] memory rogueSigs = new bytes[](2);
        rogueSigs[0] = _signReg(input, STMT_1, V1_PK);
        rogueSigs[1] = _signReg(input, STMT_2, ROGUE_PK);
        vm.expectRevert(POARegistry.UnknownVerifier.selector);
        poa.registerPOA(input, stmts, rogueSigs, 0);

        // High-s malleable signature rejected
        bytes32 d = poa.registrationDigest(input, STMT_2);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(V2_PK, d);
        uint256 secpN = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141;
        bytes32 highS = bytes32(secpN - uint256(s));
        uint8 flippedV = v == 27 ? 28 : 27;
        bytes[] memory malSigs = new bytes[](2);
        malSigs[0] = _signReg(input, STMT_1, V1_PK);
        malSigs[1] = abi.encodePacked(r, highS, flippedV);
        vm.expectRevert(POARegistry.InvalidSignature.selector);
        poa.registerPOA(input, stmts, malSigs, 0);
    }

    function test_RegisterPOAForwardsParkTagWithoutEmittingOrStoringLink() public {
        uint256 parkTag = 42424242;
        vm.recordLogs();
        _registerDefault(POA_1, parkTag);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        assertEq(parked.pendingParkCount(), 1);
        for (uint256 i; i < logs.length; i++) {
            for (uint256 t; t < logs[i].topics.length; t++) {
                assertTrue(uint256(logs[i].topics[t]) != parkTag, "parkTag leaked in topic");
            }
            bytes memory d = logs[i].data;
            for (uint256 o; o + 32 <= d.length; o += 32) {
                uint256 w;
                assembly {
                    w := mload(add(add(d, 32), o))
                }
                assertTrue(w != parkTag, "parkTag leaked in log data");
            }
        }
    }

    function test_PrincipalPledgesAndDelegateScopeEnforcement() public {
        _registerDefault(POA_1, 0);

        // Principal records a pledge and edits it referencing seq 2
        vm.prank(principal);
        uint64 pledgeSeq = poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.Pledge, CONTENT_1, 0);
        assertEq(pledgeSeq, 2);

        vm.prank(principal);
        uint64 editSeq = poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.PledgeEdit, CONTENT_2, pledgeSeq);
        assertEq(editSeq, 3);

        // Register staff delegate with Reply + Post scopes only
        uint64 exp = uint64(block.timestamp + 30 days);
        uint256 scopes = poa.SCOPE_POST() | poa.SCOPE_REPLY();
        vm.prank(principal);
        poa.registerDelegate(POA_1, delegateA, scopes, exp, ROLE_COMMS);

        // Delegate can reply
        vm.prank(delegateA);
        uint64 replySeq = poa.recordDelegateAction(POA_1, POARegistry.AuditKind.Reply, CONTENT_3, 0);
        assertEq(replySeq, 5);

        // Delegate cannot edit (out of scope)
        vm.prank(delegateA);
        vm.expectRevert(POARegistry.NotActiveDelegate.selector);
        poa.recordDelegateAction(POA_1, POARegistry.AuditKind.Edit, CONTENT_2, replySeq);

        // Delegate can NEVER sign a pledge (F-R.24.5)
        vm.prank(delegateA);
        vm.expectRevert(POARegistry.DelegateCannotPerformAction.selector);
        poa.recordDelegateAction(POA_1, POARegistry.AuditKind.Pledge, CONTENT_1, 0);

        // Expired delegate rejected
        vm.warp(exp);
        vm.prank(delegateA);
        vm.expectRevert(POARegistry.NotActiveDelegate.selector);
        poa.recordDelegateAction(POA_1, POARegistry.AuditKind.Reply, CONTENT_3, 0);
    }

    function test_RevokeDelegateAndRotatePrincipalKey() public {
        _registerDefault(POA_1, 0);

        uint256 replyScope = poa.SCOPE_REPLY();
        vm.prank(principal);
        poa.registerDelegate(POA_1, delegateA, replyScope, uint64(block.timestamp + 10 days), ROLE_COMMS);

        vm.prank(principal);
        poa.revokeDelegate(POA_1, delegateA, REASON);
        assertFalse(poa.isActiveDelegate(POA_1, delegateA, poa.SCOPE_REPLY()));

        vm.prank(principal);
        poa.rotatePrincipalKey(POA_1, newPrincipal);

        // Old key fails, new key works
        vm.prank(principal);
        vm.expectRevert(POARegistry.NotPrincipal.selector);
        poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.Pledge, CONTENT_1, 0);

        vm.prank(newPrincipal);
        uint64 s = poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.Pledge, CONTENT_1, 0);
        assertEq(poa.getAuditEntry(POA_1, s).actor, newPrincipal);
    }

    function test_ArchiveIsTerminalAndAuditLogSurvives() public {
        _registerDefault(POA_1, 0);
        vm.prank(principal);
        uint64 pledgeSeq = poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.Pledge, CONTENT_1, 0);

        vm.prank(gov);
        poa.setStatus(POA_1, POARegistry.Status.Archived, REASON);

        // Cannot transition out of Archived
        vm.prank(gov);
        vm.expectRevert(POARegistry.InvalidStatusTransition.selector);
        poa.setStatus(POA_1, POARegistry.Status.Active, REASON);

        // Principal cannot act after archiving
        vm.prank(principal);
        vm.expectRevert(POARegistry.NotActive.selector);
        poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.Post, CONTENT_2, 0);

        // Audit Log survives archiving intact
        POARegistry.AuditEntry memory e = poa.getAuditEntry(POA_1, pledgeSeq);
        assertEq(e.contentHash, CONTENT_1);
        assertEq(poa.auditLength(POA_1), 3);
    }

    function test_VerifierManagementRespectsFloor() public {
        vm.prank(gov);
        poa.removeVerifier(vm.addr(V3_PK));
        assertEq(poa.activeVerifierCount(), 2);

        // Cannot drop below 2 verifiers
        vm.prank(gov);
        vm.expectRevert(POARegistry.InsufficientVerifiers.selector);
        poa.removeVerifier(vm.addr(V2_PK));
    }

    function testFuzz_AuditLogAppendOnlyChain(bytes32[5] memory hashes) public {
        _registerDefault(POA_1, 0);
        bytes32 prevGlobal = poa.globalAuditHash();
        for (uint256 i; i < hashes.length; i++) {
            bytes32 h = hashes[i] == bytes32(0) ? bytes32(uint256(1)) : hashes[i];
            vm.prank(principal);
            uint64 seq = poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.Post, h, 0);
            assertEq(seq, uint64(i + 2));
            POARegistry.AuditEntry memory entry = poa.getAuditEntry(POA_1, seq);
            assertEq(entry.contentHash, h);
            assertTrue(poa.globalAuditHash() != prevGlobal);
            prevGlobal = poa.globalAuditHash();
        }
        assertEq(poa.auditLength(POA_1), 6);
    }
}
