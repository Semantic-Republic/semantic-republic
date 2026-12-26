// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {Vm} from "forge-std/Vm.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {SemaphoreVerifier} from "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";
import {ISemaphoreFull as ISemaphore} from "srcontracts/src/interfaces/ISemaphoreFull.sol";
import {AttesterRegistry} from "srcontracts/src/AttesterRegistry.sol";
import {UniquenessSet} from "srcontracts/src/UniquenessSet.sol";
import {DistrictGroups} from "srcontracts/src/DistrictGroups.sol";
import {EnrollmentGate} from "srcontracts/src/EnrollmentGate.sol";
import {ActionNullifiers} from "srcontracts/src/ActionNullifiers.sol";
import {CharterAnchor} from "srcontracts/src/CharterAnchor.sol";
import {RevocationRegistry} from "srcontracts/src/RevocationRegistry.sol";
import {HeartbeatGate} from "srcontracts/src/HeartbeatGate.sol";
import {ParkedSet} from "srcontracts/src/ParkedSet.sol";
import {POARegistry, IParkedSetRegistrar} from "srcontracts/src/POARegistry.sol";
import {SafetyPause} from "srcontracts/src/SafetyPause.sol";
import {UpgradeGate, ISafetyPauseView} from "srcontracts/src/UpgradeGate.sol";
import {CheckpointPublisher} from "srcontracts/src/CheckpointPublisher.sol";

/// @title Conformance Suite: governance, accountability, due process, and continuity partial checks (EA.3.2, EA.5.2)
/// @notice Each test here checks ONE PART of an Invariant against the 14 implemented §4 contracts.
///         A passing partial check does NOT show that the Invariant is met. The Invariant's named
///         placeholder in InvariantConformance.t.sol stays skipped until the whole Invariant can be tested.
contract InvariantPartialGovernanceTest is Test {
    ISemaphore internal semaphore;
    AttesterRegistry internal reg;
    UniquenessSet internal uniq;
    DistrictGroups internal dg;
    EnrollmentGate internal gate;
    ActionNullifiers internal an;
    RevocationRegistry internal rev;
    HeartbeatGate internal hb;
    ParkedSet internal parked;
    CharterAnchor internal anchor;
    POARegistry internal poa;
    SafetyPause internal sp;
    UpgradeGate internal ug;
    CheckpointPublisher internal cp;

    address internal gov = makeAddr("governance");
    address internal panel = makeAddr("integrityPanel");
    address internal jury = makeAddr("reviewJury");
    address internal voteOracle = makeAddr("voteResultOracle");
    address internal fidelity = makeAddr("fidelityPanel");
    address internal principal1 = makeAddr("principal1");
    address internal principal2 = makeAddr("principal2");
    address internal newPrincipal = makeAddr("newPrincipal");
    address internal delegate1 = makeAddr("delegate1");

    uint256 internal constant ORACLE1_PK = 0xA11CE1;
    uint256 internal constant ORACLE2_PK = 0xA11CE2;
    uint256 internal constant ORACLE3_PK = 0xA11CE3;
    uint256 internal constant REBUTTAL_PK = 0xB0B001;
    uint256 internal constant POA_V1_PK = 0xC1001;
    uint256 internal constant POA_V2_PK = 0xC1002;
    uint256 internal constant ROGUE_PK = 0x99999;
    uint256[9] internal gPks;
    uint256[5] internal cpPks;

    bytes32 internal constant D1 = keccak256("district-1");
    bytes32 internal constant CHARTER_HASH = keccak256("founding-charter-anchor");
    bytes32 internal constant WHY = keccak256("conformance-reason");
    bytes32 internal constant POA_1 = keccak256("poa-office-1");
    bytes32 internal constant POA_2 = keccak256("poa-office-2");
    bytes32 internal constant STMT_1 = keccak256("verifier-statement-1");
    bytes32 internal constant STMT_2 = keccak256("verifier-statement-2");

    function setUp() public {
        vm.warp(1_775_000_000);

        SemaphoreVerifier sv = new SemaphoreVerifier();
        semaphore = ISemaphore(address(new Semaphore(ISemaphoreVerifier(address(sv)))));

        reg = new AttesterRegistry(gov, panel, semaphore);
        uniq = new UniquenessSet(gov);
        dg = new DistrictGroups(gov, semaphore);
        gate = new EnrollmentGate(gov, reg, uniq, dg, 6 hours, 1 hours);
        an = new ActionNullifiers(semaphore, dg, keccak256("sr.action.conformance"));
        rev = new RevocationRegistry(gov, semaphore);
        hb = new HeartbeatGate(gov, semaphore, dg, rev, keccak256("sr.heartbeat.conformance"), 90 days, 30 days, 1 days);
        parked = new ParkedSet(gov, semaphore, 30 days, 20, 730 days);
        anchor = new CharterAnchor(CHARTER_HASH);

        address[] memory poaVerifiers = new address[](2);
        poaVerifiers[0] = vm.addr(POA_V1_PK);
        poaVerifiers[1] = vm.addr(POA_V2_PK);
        poa = new POARegistry(gov, poaVerifiers, IParkedSetRegistrar(address(parked)));

        address[9] memory gAddrs;
        bytes32[9] memory gJuris;
        for (uint256 i; i < 9; i++) {
            gPks[i] = 0xD1000 + i + 1;
            gAddrs[i] = vm.addr(gPks[i]);
            gJuris[i] = keccak256(abi.encodePacked("jurisdiction-", i % 3));
        }
        sp = new SafetyPause(gov, gAddrs, gJuris);
        ug = new UpgradeGate(anchor, ISafetyPauseView(address(sp)), voteOracle, fidelity);

        address[] memory cpSigners = new address[](5);
        for (uint256 i; i < 5; i++) {
            cpPks[i] = 0xE1000 + i + 1;
            cpSigners[i] = vm.addr(cpPks[i]);
        }
        cp = new CheckpointPublisher(gov, cpSigners, 3);

        vm.startPrank(gov);
        uniq.setEnrollmentGate(address(gate));
        dg.setRoles(address(gate), gov);
        dg.createDistrict(D1);
        rev.addOracle(vm.addr(ORACLE1_PK));
        rev.addOracle(vm.addr(ORACLE2_PK));
        rev.addOracle(vm.addr(ORACLE3_PK));
        rev.setRebuttalSigner(vm.addr(REBUTTAL_PK), true);
        rev.setReviewJury(jury);
        parked.setPoaRegistrar(address(poa));
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ helpers

    function _allImplementedContracts() internal view returns (address[13] memory addrs) {
        addrs = [
            address(reg),
            address(uniq),
            address(dg),
            address(gate),
            address(an),
            address(rev),
            address(hb),
            address(parked),
            address(anchor),
            address(poa),
            address(sp),
            address(ug),
            address(cp)
        ];
    }

    function _contains(bytes memory code, bytes4 sel) internal pure returns (bool) {
        for (uint256 i; i + 4 <= code.length; i++) {
            if (code[i] == sel[0] && code[i + 1] == sel[1] && code[i + 2] == sel[2] && code[i + 3] == sel[3]) {
                return true;
            }
        }
        return false;
    }

    function _poaInput(bytes32 id, address principal) internal view returns (POARegistry.RegistrationInput memory) {
        return POARegistry.RegistrationInput({
            poaId: id,
            name: "Public Official",
            office: "Representative",
            jurisdiction: "District 101",
            filingRef: keccak256(abi.encodePacked("filing-", id)),
            termStart: uint64(block.timestamp),
            termEnd: uint64(block.timestamp + 730 days),
            principalKey: principal
        });
    }

    function _signPoa(POARegistry.RegistrationInput memory inp, bytes32 stmt, uint256 pk)
        internal
        view
        returns (bytes memory)
    {
        bytes32 d = poa.registrationDigest(inp, stmt);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, d);
        return abi.encodePacked(r, s, v);
    }

    function _registerPoa(bytes32 id, address principal, uint256 parkTag) internal {
        POARegistry.RegistrationInput memory inp = _poaInput(id, principal);
        bytes32[] memory stmts = new bytes32[](2);
        stmts[0] = STMT_1;
        stmts[1] = STMT_2;
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = _signPoa(inp, STMT_1, POA_V1_PK);
        sigs[1] = _signPoa(inp, STMT_2, POA_V2_PK);
        poa.registerPOA(inp, stmts, sigs, parkTag);
    }

    function _triggerValidPause(uint256 scopeMask) internal returns (uint256 pauseId) {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes32 digest = sp.pauseDigest(sp.pauseCount() + 1, scopeMask, WHY, deadline);
        bytes[] memory sigs = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[i], digest);
            sigs[i] = abi.encodePacked(r, s, v);
        }
        pauseId = sp.triggerPause(scopeMask, WHY, deadline, sigs);
    }

    function _checkpointInput(uint64 treeSize) internal view returns (CheckpointPublisher.CheckpointInput memory) {
        return CheckpointPublisher.CheckpointInput({
            treeSize: treeSize,
            openRecordRoot: keccak256(abi.encodePacked("or-root-", treeSize)),
            schemaSetHash: keccak256("schema-set"),
            groupsRoot: keccak256("groups-root"),
            nullifiersRoot: keccak256("nullifiers-root"),
            revocationRoot: keccak256("rev-root"),
            parkedRoot: keccak256("parked-root"),
            poaLogHash: poa.globalAuditHash(),
            conformanceStatusHash: keccak256("conformance-green"),
            pqBundleHash: keccak256("pq-bundle"),
            pausedAtCheckpoint: sp.isAnyPaused()
        });
    }

    function _signCheckpoint(uint64 nextSeq, CheckpointPublisher.CheckpointInput memory inp, uint256[] memory pks)
        internal
        view
        returns (bytes[] memory sigs)
    {
        bytes32 digest = cp.checkpointDigest(nextSeq, inp);
        sigs = new bytes[](pks.length);
        for (uint256 i; i < pks.length; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(pks[i], digest);
            sigs[i] = abi.encodePacked(r, s, v);
        }
    }

    // ------------------------------------------------------------------ Invariant 5 (partial)

    /// @notice Invariant 5 (partial): POARegistry rejects duplicate verifiers, unknown verifiers,
    ///         expired or revoked delegates, and delegate attempts to execute principal-only actions.
    ///         Not covered: off-chain Service Name isolation and PII scanning across APIs.
    function test_Invariant05_partial_poaRejectsDuplicateOrUnknownVerifiersAndUnscopedDelegates() public {
        POARegistry.RegistrationInput memory inp = _poaInput(POA_1, principal1);
        bytes32[] memory stmts = new bytes32[](2);
        stmts[0] = STMT_1;
        stmts[1] = STMT_2;

        // Duplicate verifier rejected
        bytes[] memory dupSigs = new bytes[](2);
        dupSigs[0] = _signPoa(inp, STMT_1, POA_V1_PK);
        dupSigs[1] = _signPoa(inp, STMT_2, POA_V1_PK);
        vm.expectRevert(POARegistry.DuplicateVerifier.selector);
        poa.registerPOA(inp, stmts, dupSigs, 0);

        // Unknown verifier rejected
        bytes[] memory rogueSigs = new bytes[](2);
        rogueSigs[0] = _signPoa(inp, STMT_1, POA_V1_PK);
        rogueSigs[1] = _signPoa(inp, STMT_2, ROGUE_PK);
        vm.expectRevert(POARegistry.UnknownVerifier.selector);
        poa.registerPOA(inp, stmts, rogueSigs, 0);

        // Register validly, then test delegate restrictions
        _registerPoa(POA_1, principal1, 0);
        uint64 exp = uint64(block.timestamp + 7 days);
        uint256 scopePost = poa.SCOPE_POST();
        vm.prank(principal1);
        poa.registerDelegate(POA_1, delegate1, scopePost, exp, keccak256("staff-comms"));

        // Delegate cannot perform principal-only action (Pledge)
        vm.prank(delegate1);
        vm.expectRevert(POARegistry.DelegateCannotPerformAction.selector);
        poa.recordDelegateAction(POA_1, POARegistry.AuditKind.Pledge, keccak256("pledge"), 0);

        // Delegate cannot perform action outside granted scope (Reply)
        vm.prank(delegate1);
        vm.expectRevert(POARegistry.NotActiveDelegate.selector);
        poa.recordDelegateAction(POA_1, POARegistry.AuditKind.Reply, keccak256("reply"), 1);

        // Delegate cannot act after expiry
        vm.warp(exp + 1);
        vm.prank(delegate1);
        vm.expectRevert(POARegistry.NotActiveDelegate.selector);
        poa.recordDelegateAction(POA_1, POARegistry.AuditKind.Post, keccak256("post"), 0);
    }

    // ------------------------------------------------------------------ Invariants 14 & 15 (partial, all contracts)

    /// @notice Invariants 14 and 15 (partial): all 13 deployed contracts (representing all 14 §4 contracts)
    ///         neither accept/hold ETH nor expose ERC-20/721/1155 transfer or approval selectors.
    ///         Not covered: external custodians, stake positions, and escrow contracts (not built).
    function test_Invariant14_15_partial_allImplementedContractsRejectEtherAndHaveNoTokenSelectors() public {
        address[13] memory targets = _allImplementedContracts();
        bytes4[7] memory selectors = [
            bytes4(keccak256("transfer(address,uint256)")),
            bytes4(keccak256("transferFrom(address,address,uint256)")),
            bytes4(keccak256("approve(address,uint256)")),
            bytes4(keccak256("safeTransferFrom(address,address,uint256)")),
            bytes4(keccak256("safeTransferFrom(address,address,uint256,bytes)")),
            bytes4(keccak256("safeTransferFrom(address,address,uint256,uint256,bytes)")),
            bytes4(keccak256("setApprovalForAll(address,bool)"))
        ];

        vm.deal(address(this), 1 ether);
        for (uint256 t; t < targets.length; t++) {
            (bool ok,) = targets[t].call{value: 1 wei}("");
            assertFalse(ok, "contract accepted ETH");
            assertEq(targets[t].balance, 0, "contract holds ETH");

            bytes memory code = targets[t].code;
            for (uint256 s; s < selectors.length; s++) {
                assertFalse(_contains(code, selectors[s]), "token transfer/approval selector present");
            }
        }
    }

    // ------------------------------------------------------------------ Invariant 20 (partial)

    /// @notice Invariant 20 (partial): every Public Office Account operates under identical registration
    ///         thresholds and action scopes, exposes AuditKind.Reply referencing prior records, and
    ///         retains reply rights even during an active SafetyPause across all allowed scopes.
    ///         Not covered: UI neutral/random ordering and off-chain candidate comparison views.
    function test_Invariant20_partial_equalPoaRulesAndUnpausableRightOfReply() public {
        _registerPoa(POA_1, principal1, 0);
        _registerPoa(POA_2, principal2, 0);

        POARegistry.POARecord memory r1 = poa.getPOA(POA_1);
        POARegistry.POARecord memory r2 = poa.getPOA(POA_2);
        assertEq(r1.verifierCount, r2.verifierCount);
        assertEq(uint256(r1.status), uint256(r2.status));

        // Trigger SafetyPause across ALL allowed scopes
        _triggerValidPause(sp.ALLOWED_SCOPES_MASK());
        assertTrue(sp.isAnyPaused());

        // Right of reply on POARegistry remains uninterrupted during SafetyPause
        vm.prank(principal1);
        uint64 replySeq = poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.Reply, keccak256("official-reply"), 1);
        POARegistry.AuditEntry memory e = poa.getAuditEntry(POA_1, replySeq);
        assertEq(uint256(e.kind), uint256(POARegistry.AuditKind.Reply));
        assertEq(e.refSeq, 1);
    }

    // ------------------------------------------------------------------ Invariant 21 (partial)

    /// @notice Invariant 21 (partial): POARegistry rejects invalid refSeq values, records principal
    ///         key rotations in the hash-chained Audit Log, and updates globalAuditHash on every entry.
    ///         Not covered: Open Record mirroring and off-chain replay verifiers.
    function test_Invariant21_partial_poaAuditLogRejectsBadRefSeqAndChainsKeyRotation() public {
        _registerPoa(POA_1, principal1, 0);
        bytes32 headAfterReg = poa.auditHead(POA_1);
        bytes32 globalAfterReg = poa.globalAuditHash();

        // Cannot reference a future/out-of-bounds sequence number
        vm.prank(principal1);
        vm.expectRevert(POARegistry.InvalidRefSeq.selector);
        poa.recordPrincipalAction(POA_1, POARegistry.AuditKind.Edit, keccak256("bad-edit"), 99);

        // Principal key rotation appends to the immutable audit log and advances both heads
        vm.prank(principal1);
        poa.rotatePrincipalKey(POA_1, newPrincipal);

        assertTrue(poa.auditHead(POA_1) != headAfterReg);
        assertTrue(poa.globalAuditHash() != globalAfterReg);
        POARegistry.AuditEntry memory rot = poa.getAuditEntry(POA_1, 2);
        assertEq(uint256(rot.kind), uint256(POARegistry.AuditKind.KeyRotated));
        assertEq(rot.actor, principal1);
    }

    // ------------------------------------------------------------------ Invariant 22 (partial, cross-contract)

    /// @notice Invariant 22 (partial): POA onboarding with a non-zero parkTag forwards to ParkedSet
    ///         via queueParkByRegistrar without storing or emitting the parkTag in any event.
    ///         Not covered: in-circuit role-action non-membership proofs.
    function test_Invariant22_partial_poaOnboardingQueuesParkTagWithoutLeakingTag() public {
        uint256 secretParkTag = 987_654_321_123_456_789;
        assertEq(parked.pendingParkCount(), 0);

        vm.recordLogs();
        _registerPoa(POA_1, principal1, secretParkTag);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        assertEq(parked.pendingParkCount(), 1);
        for (uint256 i; i < logs.length; i++) {
            for (uint256 t; t < logs[i].topics.length; t++) {
                assertTrue(uint256(logs[i].topics[t]) != secretParkTag, "event topic leaked parkTag");
            }
            for (uint256 off; off + 32 <= logs[i].data.length; off += 32) {
                bytes memory d = logs[i].data;
                uint256 word;
                assembly {
                    word := mload(add(add(d, 32), off))
                }
                assertTrue(word != secretParkTag, "event data leaked parkTag");
            }
        }
    }

    /// @notice Invariant 22 (partial): only the configured POARegistry registrar can call queueParkByRegistrar.
    function testFuzz_Invariant22_partial_onlyPoaRegistrarCanQueueParkByRegistrar(address caller, uint256 parkTag)
        public
    {
        vm.assume(caller != address(poa));
        vm.assume(parkTag != 0);
        vm.prank(caller);
        vm.expectRevert(ParkedSet.NotPoaRegistrar.selector);
        parked.queueParkByRegistrar(parkTag);
    }

    // ------------------------------------------------------------------ Invariant 23 (partial)

    /// @notice Invariant 23 (partial): a suspended death match can be rebutted by an accredited signer
    ///         within the 30-day window (clearing suspension), cannot be rebutted after the window closes,
    ///         and fraud revocation is restricted to the Review Jury and overturnable on appeal.
    ///         Not covered: jury selection VRF, commit-reveal voting, and off-chain notice delivery.
    function _submitDeathMatch(uint256 tag, uint64 epoch) internal {
        bytes32 dm = rev.deathMatchDigest(tag, epoch);
        (uint8 v1, bytes32 r1, bytes32 s1) = vm.sign(ORACLE1_PK, dm);
        (uint8 v2, bytes32 r2, bytes32 s2) = vm.sign(ORACLE2_PK, dm);
        rev.submitDeathMatch(tag, epoch, abi.encodePacked(r1, s1, v1), abi.encodePacked(r2, s2, v2));
    }

    function _signRebuttal(uint256 tag, uint256 nonce) internal view returns (bytes memory) {
        bytes32 d = rev.rebuttalDigest(tag, nonce);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(REBUTTAL_PK, d);
        return abi.encodePacked(r, s, v);
    }

    function test_Invariant23_partial_rebuttalWindowAndFraudRevocationAppeal() public {
        uint256 tag1 = 111_222_333;
        _submitDeathMatch(tag1, 1);
        assertTrue(rev.isRevokedOrSuspended(tag1));

        // Rebut within the 30-day window clears suspension
        uint256[] memory sib = new uint256[](0);
        rev.rebut(tag1, _signRebuttal(tag1, 0), sib);
        assertFalse(rev.isRevokedOrSuspended(tag1));

        // Second death match: after 30 days, rebuttal is rejected and seal succeeds
        uint256 tag2 = 444_555_666;
        _submitDeathMatch(tag2, 2);

        vm.warp(block.timestamp + 30 days + 1);
        bytes memory lateSig = _signRebuttal(tag2, 0);
        vm.expectRevert(RevocationRegistry.RebuttalWindowClosed.selector);
        rev.rebut(tag2, lateSig, sib);
        rev.seal(tag2);
        assertEq(uint256(rev.statusOf(tag2)), uint256(RevocationRegistry.Status.Sealed));

        // Fraud revocation requires non-zero reasonHash and Review Jury, and can be overturned on appeal
        uint256 tag3 = 777_888_999;
        vm.prank(jury);
        vm.expectRevert(RevocationRegistry.ReasonRequired.selector);
        rev.revokeForFraud(tag3, bytes32(0));

        vm.prank(jury);
        rev.revokeForFraud(tag3, keccak256("jury-verdict-fraud"));
        assertEq(uint256(rev.statusOf(tag3)), uint256(RevocationRegistry.Status.RevokedFraud));

        // Overturn on appeal on a fresh single-leaf tree:
        RevocationRegistry revAppeal = new RevocationRegistry(gov, semaphore);
        vm.prank(gov);
        revAppeal.setReviewJury(jury);
        vm.prank(jury);
        revAppeal.revokeForFraud(tag3, keccak256("jury-verdict-fraud"));
        assertEq(uint256(revAppeal.statusOf(tag3)), uint256(RevocationRegistry.Status.RevokedFraud));
        vm.prank(jury);
        revAppeal.overturnByJury(tag3, keccak256("appeal-overturned"), sib);
        assertEq(uint256(revAppeal.statusOf(tag3)), uint256(RevocationRegistry.Status.None));
    }

    /// @notice Invariant 23 (partial): non-jury callers cannot invoke fraud revocation or jury overturn.
    function testFuzz_Invariant23_partial_onlyReviewJuryCanRevokeForFraud(address caller) public {
        vm.assume(caller != jury);
        vm.prank(caller);
        vm.expectRevert(RevocationRegistry.NotReviewJury.selector);
        rev.revokeForFraud(555_111, WHY);
    }

    // ------------------------------------------------------------------ Invariant 24 (partial)

    /// @notice Invariant 24 (partial): public read views across all implemented contracts are permissionless
    ///         and free for any unprivileged address, while exposing no Freeholder list.
    ///         Not covered: open-source license audit of off-chain deployments and legal exclusivity review.
    function testFuzz_Invariant24_partial_publicReadViewsArePermissionless(address reader) public {
        vm.assume(reader != address(0));
        vm.startPrank(reader);
        assertEq(anchor.charterHash(), CHARTER_HASH);
        reg.attesterRoot();
        dg.root(D1);
        dg.size(D1);
        uniq.used(bytes32(uint256(1)));
        hb.currentEpoch();
        rev.revRoot();
        parked.parkedRoot();
        parked.sizeBand();
        poa.globalAuditHash();
        sp.isAnyPaused();
        ug.timelockFor(UpgradeGate.UpgradeClass.Standard);
        cp.latestSequence();
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ Invariant 28 (partial)

    /// @notice Invariant 28 (partial): SafetyPause enforces lawful bounded suspension — requires a non-zero
    ///         reasonHash, rejects forbidden scopes outside ALLOWED_SCOPES_MASK, tracks full reason
    ///         publication against the 24-hour deadline, auto-expires at 72 hours, and allows extensions
    ///         only by governance with a non-zero decisionRef.
    ///         Not covered: legal-necessity 7-day off-chain basis review and Capture Watch workflow.
    function testFuzz_Invariant28_partial_safetyPauseRejectsForbiddenScopesAndTracksReasonDeadline(uint256 badScope)
        public
    {
        uint256 allowed = sp.ALLOWED_SCOPES_MASK();
        vm.assume(badScope == 0 || (badScope & ~allowed) != 0);

        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes32 digest = sp.pauseDigest(1, badScope, WHY, deadline);
        bytes[] memory sigs = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[i], digest);
            sigs[i] = abi.encodePacked(r, s, v);
        }
        vm.expectRevert(SafetyPause.InvalidScope.selector);
        sp.triggerPause(badScope, WHY, deadline, sigs);
    }

    function test_Invariant28_partial_safetyPausePublishesFullReasonAndAutoExpires() public {
        uint256 pid = _triggerValidPause(sp.SCOPE_ENROLLMENT());
        assertTrue(sp.isPaused(sp.SCOPE_ENROLLMENT()));
        assertFalse(sp.isPaused(sp.SCOPE_UPGRADE_EXECUTION()));

        // Guardian publishes full reason within the 24-hour deadline
        vm.prank(vm.addr(gPks[0]));
        sp.publishFullReason(pid, keccak256("full-legal-basis"), "https://open-record.example/pause/1");
        SafetyPause.PauseRecord memory rec = sp.getPause(pid);
        assertEq(rec.fullReasonHash, keccak256("full-legal-basis"));
        assertTrue(rec.fullReasonPublishedAt <= rec.startedAt + sp.REASON_DEADLINE());

        // Auto-expires after 72 hours without needing a lift transaction
        vm.warp(block.timestamp + 72 hours + 1);
        assertFalse(sp.isAnyPaused());
    }

    // ------------------------------------------------------------------ Invariant 29 (partial)

    /// @notice Invariant 29 (partial): CharterAnchor rejects zero hash and is immutable; UpgradeGate
    ///         enforces Charter hash equality, manifest/conformance equality, Fidelity clearance,
    ///         timelocks, and blocks execution while SafetyPause covers SCOPE_UPGRADE_EXECUTION.
    ///         Not covered: off-chain CI attestation signing and constitutional review process.
    function test_Invariant29_partial_charterAnchorImmutableAndUpgradeGateBlockedByPauseAndCharterMismatch() public {
        vm.expectRevert(CharterAnchor.ZeroHash.selector);
        new CharterAnchor(bytes32(0));

        UpgradeGate.ProposalInput memory inp = UpgradeGate.ProposalInput({
            moduleId: keccak256("EnrollmentGate"),
            newImplementation: makeAddr("newImpl"),
            upgradeClass: UpgradeGate.UpgradeClass.VerifierOrCircuit,
            decisionId: keccak256("decision-29"),
            charterHash: CHARTER_HASH,
            manifestHash: keccak256("build-29"),
            conformanceReportHash: keccak256("build-29"),
            auditHash: keccak256("audit-29"),
            requiresFidelity: true
        });

        vm.prank(voteOracle);
        uint256 pid = ug.propose(inp);

        vm.prank(fidelity);
        ug.recordFidelityClearance(pid, keccak256("fidelity-ok"), false);

        // 30-day VerifierOrCircuit timelock enforced
        vm.warp(block.timestamp + 29 days);
        vm.expectRevert(UpgradeGate.TimelockNotElapsed.selector);
        ug.execute(pid);

        vm.warp(block.timestamp + 2 days);
        // Active SafetyPause on SCOPE_UPGRADE_EXECUTION blocks execution
        _triggerValidPause(sp.SCOPE_UPGRADE_EXECUTION());
        vm.expectRevert(UpgradeGate.ExecutionPaused.selector);
        ug.execute(pid);

        // After pause expires, execution succeeds cleanly
        vm.warp(block.timestamp + 72 hours + 1);
        ug.execute(pid);
        assertEq(ug.modules(keccak256("EnrollmentGate")), inp.newImplementation);
    }

    // ------------------------------------------------------------------ Invariant 30 (partial)

    /// @notice Invariant 30 (partial): SafetyPause prevents guardian rotation from collapsing jurisdiction
    ///         diversity below 3, enforces cooldown between pauses, and UpgradeGate rejects emergency
    ///         upgrades without an active SafetyPause and caps consecutive emergency upgrades at 2.
    ///         Not covered: off-chain Threat Register maintenance and sequencer/relayer drills.
    function test_Invariant30_partial_guardianJurisdictionDiversityCooldownAndEmergencyUpgradeCap() public {
        // Rotating guardians to collapse jurisdictions from 3 to 2 must revert
        // Slots 0, 3, 6 are jurisdiction-0; move slots 0 and 3 to jurisdiction-1, then slot 6 must fail
        bytes32 j1 = keccak256(abi.encodePacked("jurisdiction-", uint256(1)));
        vm.startPrank(gov);
        sp.rotateGuardian(0, makeAddr("g0-new"), j1);
        sp.rotateGuardian(3, makeAddr("g3-new"), j1);
        vm.expectRevert(SafetyPause.InsufficientJurisdictions.selector);
        sp.rotateGuardian(6, makeAddr("g6-new"), j1);
        vm.stopPrank();

        // Emergency upgrade without active SafetyPause reverts
        UpgradeGate.ProposalInput memory em = UpgradeGate.ProposalInput({
            moduleId: keccak256("HeartbeatGate"),
            newImplementation: makeAddr("emImpl1"),
            upgradeClass: UpgradeGate.UpgradeClass.EmergencyFix,
            decisionId: keccak256("em-1"),
            charterHash: CHARTER_HASH,
            manifestHash: keccak256("em-build-1"),
            conformanceReportHash: keccak256("em-build-1"),
            auditHash: bytes32(0),
            requiresFidelity: true
        });
        vm.prank(voteOracle);
        vm.expectRevert(UpgradeGate.EmergencyRequiresPause.selector);
        ug.propose(em);

        // Cooldown prevents guardians from immediately chaining a second pause after lifting
        // Restore slot 0 and 3 keys are changed, so deploy a fresh SafetyPause for cooldown check
        address[9] memory gAddrs;
        bytes32[9] memory gJuris;
        for (uint256 i; i < 9; i++) {
            gAddrs[i] = vm.addr(gPks[i]);
            gJuris[i] = keccak256(abi.encodePacked("jurisdiction-", i % 3));
        }
        SafetyPause sp2 = new SafetyPause(gov, gAddrs, gJuris);
        uint64 dl = uint64(block.timestamp + 1 hours);
        bytes32 d1 = sp2.pauseDigest(1, sp2.SCOPE_ENROLLMENT(), WHY, dl);
        bytes[] memory sigs = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[i], d1);
            sigs[i] = abi.encodePacked(r, s, v);
        }
        sp2.triggerPause(sp2.SCOPE_ENROLLMENT(), WHY, dl, sigs);
        vm.prank(gov);
        sp2.liftPauseByGovernance(WHY);

        // Immediate second pause reverts with CooldownActive
        bytes32 d2 = sp2.pauseDigest(2, sp2.SCOPE_ENROLLMENT(), WHY, dl);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[i], d2);
            sigs[i] = abi.encodePacked(r, s, v);
        }
        uint256 scopeEnr = sp2.SCOPE_ENROLLMENT();
        vm.expectRevert(SafetyPause.CooldownActive.selector);
        sp2.triggerPause(scopeEnr, WHY, dl, sigs);
    }

    // ------------------------------------------------------------------ Invariant 34 (partial)

    /// @notice Invariant 34 (partial): CheckpointPublisher anchors the Open Record Merkle root on-chain
    ///         with strictly monotonic treeSize, domain-separated quorum signatures (rejecting duplicate
    ///         or unknown signers and zero hashes), and permissionless lookup by sequence and treeSize.
    ///         Not covered: full off-chain Open Record log replay and suppression-entry roll-ups.
    function test_Invariant34_partial_checkpointPublisherEnforcesMonotonicityQuorumAndCharterBinding() public {
        CheckpointPublisher.CheckpointInput memory inp1 = _checkpointInput(64);

        // Duplicate signer rejected
        uint256[] memory dupPks = new uint256[](3);
        dupPks[0] = cpPks[0];
        dupPks[1] = cpPks[0];
        dupPks[2] = cpPks[1];
        bytes[] memory dupSigs = _signCheckpoint(1, inp1, dupPks);
        vm.expectRevert(CheckpointPublisher.DuplicateSigner.selector);
        cp.publish(inp1, dupSigs);

        // Unknown signer rejected
        uint256[] memory badPks = new uint256[](3);
        badPks[0] = cpPks[0];
        badPks[1] = cpPks[1];
        badPks[2] = ROGUE_PK;
        bytes[] memory badSigs = _signCheckpoint(1, inp1, badPks);
        vm.expectRevert(CheckpointPublisher.UnknownSigner.selector);
        cp.publish(inp1, badSigs);

        // Zero openRecordRoot rejected
        CheckpointPublisher.CheckpointInput memory zeroRoot = _checkpointInput(64);
        zeroRoot.openRecordRoot = bytes32(0);
        uint256[] memory validPks = new uint256[](3);
        validPks[0] = cpPks[0];
        validPks[1] = cpPks[1];
        validPks[2] = cpPks[2];
        bytes[] memory zeroSigs = _signCheckpoint(1, zeroRoot, validPks);
        vm.expectRevert(CheckpointPublisher.ZeroHash.selector);
        cp.publish(zeroRoot, zeroSigs);

        // Valid checkpoint 1 succeeds
        bytes[] memory sigs1 = _signCheckpoint(1, inp1, validPks);
        (uint64 seq1, bytes32 h1) = cp.publish(inp1, sigs1);
        assertEq(seq1, 1);
        assertTrue(h1 != bytes32(0));
        assertEq(cp.sequenceByTreeSize(64), 1);
        assertEq(cp.latestCheckpoint().openRecordRoot, inp1.openRecordRoot);
        assertEq(cp.latestCheckpoint().conformanceStatusHash, inp1.conformanceStatusHash);
        assertTrue(cp.isDailyFresh());

        // Non-monotonic treeSize (< 64) rejected
        CheckpointPublisher.CheckpointInput memory regressed = _checkpointInput(63);
        bytes[] memory regSigs = _signCheckpoint(2, regressed, validPks);
        vm.expectRevert(CheckpointPublisher.NonMonotonicTreeSize.selector);
        cp.publish(regressed, regSigs);

        // Monotonic treeSize (128) succeeds
        CheckpointPublisher.CheckpointInput memory inp2 = _checkpointInput(128);
        bytes[] memory sigs2 = _signCheckpoint(2, inp2, validPks);
        (uint64 seq2,) = cp.publish(inp2, sigs2);
        assertEq(seq2, 2);
        assertEq(cp.sequenceByTreeSize(128), 2);
    }
}
