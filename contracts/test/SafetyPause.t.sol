// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {SafetyPause} from "../src/SafetyPause.sol";

contract SafetyPauseTest is Base {
    SafetyPause internal sp;

    uint256[9] internal gPks;
    address[9] internal gAddrs;
    bytes32[9] internal gJurs;

    bytes32 internal constant JUR_A = keccak256("jurisdiction-a");
    bytes32 internal constant JUR_B = keccak256("jurisdiction-b");
    bytes32 internal constant JUR_C = keccak256("jurisdiction-c");
    bytes32 internal constant REASON_1 = keccak256("sequencer-anomaly");
    bytes32 internal constant FULL_REASON_1 = keccak256("full-postmortem-1");
    bytes32 internal constant DECISION_1 = keccak256("freeholder-vote-ext-1");

    function setUp() public override {
        super.setUp();
        for (uint256 i; i < 9; i++) {
            gPks[i] = 0x2000 + i + 1;
            gAddrs[i] = vm.addr(gPks[i]);
            if (i < 3) gJurs[i] = JUR_A;
            else if (i < 6) gJurs[i] = JUR_B;
            else gJurs[i] = JUR_C;
        }
        sp = new SafetyPause(gov, gAddrs, gJurs);
    }

    function _signPause(uint256 pauseId, uint256 scopeMask, bytes32 reasonHash, uint64 deadline, uint256[] memory idxs)
        internal
        view
        returns (bytes[] memory sigs)
    {
        bytes32 digest = sp.pauseDigest(pauseId, scopeMask, reasonHash, deadline);
        sigs = new bytes[](idxs.length);
        for (uint256 i; i < idxs.length; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[idxs[i]], digest);
            sigs[i] = abi.encodePacked(r, s, v);
        }
    }

    function _quorum3Jur() internal pure returns (uint256[] memory idxs) {
        idxs = new uint256[](5);
        idxs[0] = 0; // JUR_A
        idxs[1] = 1; // JUR_A
        idxs[2] = 3; // JUR_B
        idxs[3] = 4; // JUR_B
        idxs[4] = 6; // JUR_C
    }

    function test_ConstructorRequiresThreeJurisdictions() public {
        bytes32[9] memory twoJurs;
        for (uint256 i; i < 9; i++) {
            twoJurs[i] = i < 5 ? JUR_A : JUR_B;
        }
        vm.expectRevert(SafetyPause.InsufficientJurisdictions.selector);
        new SafetyPause(gov, gAddrs, twoJurs);
    }

    function test_TriggerPauseRequiresFiveGuardiansAcrossThreeJurisdictions() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        uint256 scope = sp.SCOPE_ENROLLMENT() | sp.SCOPE_UPGRADE_EXECUTION();

        // Only 4 signatures -> reverts
        uint256[] memory four = new uint256[](4);
        four[0] = 0;
        four[1] = 3;
        four[2] = 6;
        four[3] = 7;
        bytes[] memory fourSigs = _signPause(1, scope, REASON_1, deadline, four);
        vm.expectRevert(SafetyPause.InsufficientSignatures.selector);
        sp.triggerPause(scope, REASON_1, deadline, fourSigs);

        // 5 signatures from only 2 jurisdictions (JUR_A + JUR_B) -> reverts
        uint256[] memory twoJurs = new uint256[](5);
        twoJurs[0] = 0;
        twoJurs[1] = 1;
        twoJurs[2] = 2;
        twoJurs[3] = 3;
        twoJurs[4] = 4;
        bytes[] memory twoJurSigs = _signPause(1, scope, REASON_1, deadline, twoJurs);
        vm.expectRevert(SafetyPause.InsufficientJurisdictions.selector);
        sp.triggerPause(scope, REASON_1, deadline, twoJurSigs);

        // 5 signatures across 3 jurisdictions -> succeeds
        uint256 pid =
            sp.triggerPause(scope, REASON_1, deadline, _signPause(1, scope, REASON_1, deadline, _quorum3Jur()));
        assertEq(pid, 1);
        assertTrue(sp.isAnyPaused());
        assertTrue(sp.isPaused(sp.SCOPE_ENROLLMENT()));
        assertTrue(sp.isPaused(sp.SCOPE_UPGRADE_EXECUTION()));
        assertFalse(sp.isPaused(sp.SCOPE_POLL_SIGNUP()));
    }

    function test_AutoExpiresAfter72HoursAndEnforcesCooldown() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        uint256 scope = sp.SCOPE_ENROLLMENT();
        sp.triggerPause(scope, REASON_1, deadline, _signPause(1, scope, REASON_1, deadline, _quorum3Jur()));

        // Active 1 second before expiry
        vm.warp(block.timestamp + 72 hours - 1);
        assertTrue(sp.isAnyPaused());

        // Auto-expired at exactly 72 hours
        vm.warp(block.timestamp + 1);
        assertFalse(sp.isAnyPaused());
        assertFalse(sp.isPaused(scope));

        // Cannot immediately chain another pause during 72h cooldown
        uint64 d2 = uint64(block.timestamp + 100 hours);
        bytes[] memory sigs2 = _signPause(2, scope, REASON_1, d2, _quorum3Jur());
        vm.warp(block.timestamp + 72 hours - 1);
        vm.expectRevert(SafetyPause.CooldownActive.selector);
        sp.triggerPause(scope, REASON_1, d2, sigs2);

        // Allowed once cooldown elapses
        vm.warp(block.timestamp + 1);
        uint256 pid2 = sp.triggerPause(scope, REASON_1, d2, sigs2);
        assertEq(pid2, 2);
        assertTrue(sp.isAnyPaused());
    }

    function test_ExtensionOnlyByGovernanceAndBounded() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        uint256 scope = sp.SCOPE_POLL_SIGNUP();
        uint256 pid =
            sp.triggerPause(scope, REASON_1, deadline, _signPause(1, scope, REASON_1, deadline, _quorum3Jur()));

        // Guardian cannot extend
        vm.prank(gAddrs[0]);
        vm.expectRevert();
        sp.extendPause(pid, 24 hours, DECISION_1);

        // Governance cannot exceed MAX_EXTENSION (72h)
        vm.prank(gov);
        vm.expectRevert(SafetyPause.InvalidDuration.selector);
        sp.extendPause(pid, 72 hours + 1, DECISION_1);

        // Governance extends by 48h
        vm.prank(gov);
        sp.extendPause(pid, 48 hours, DECISION_1);
        assertEq(sp.getPause(pid).extensions, 1);

        vm.warp(block.timestamp + 72 hours + 48 hours - 1);
        assertTrue(sp.isPaused(scope));
        vm.warp(block.timestamp + 1);
        assertFalse(sp.isPaused(scope));
    }

    function test_FullReasonPublicationAndEarlyLift() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        uint256 scope = sp.SCOPE_ENROLLMENT();
        uint256 pid =
            sp.triggerPause(scope, REASON_1, deadline, _signPause(1, scope, REASON_1, deadline, _quorum3Jur()));

        vm.warp(block.timestamp + 12 hours);
        vm.prank(gAddrs[0]);
        sp.publishFullReason(pid, FULL_REASON_1, "ipfs://reason-1");
        assertEq(sp.getPause(pid).fullReasonHash, FULL_REASON_1);

        vm.prank(gov);
        sp.liftPauseByGovernance(keccak256("resolved"));
        assertFalse(sp.isAnyPaused());
    }

    function test_RotateGuardianPreservesJurisdictionFloor() public {
        address replacement = makeAddr("replacementGuardian");
        vm.prank(gov);
        sp.rotateGuardian(6, replacement, JUR_C);
        assertEq(sp.guardianJurisdiction(replacement), JUR_C);
        assertEq(sp.guardianJurisdiction(gAddrs[6]), bytes32(0));

        // Rotating all JUR_C guardians to JUR_A fails on the last one
        vm.startPrank(gov);
        sp.rotateGuardian(6, makeAddr("g6b"), JUR_A);
        sp.rotateGuardian(7, makeAddr("g7b"), JUR_A);
        vm.expectRevert(SafetyPause.InsufficientJurisdictions.selector);
        sp.rotateGuardian(8, makeAddr("g8b"), JUR_A);
        vm.stopPrank();
    }

    function testFuzz_ForbiddenScopesNeverPause(uint256 badScope) public {
        vm.assume(badScope == 0 || (badScope & ~sp.ALLOWED_SCOPES_MASK()) != 0);
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes[] memory sigs = _signPause(1, badScope, REASON_1, deadline, _quorum3Jur());

        vm.expectRevert(SafetyPause.InvalidScope.selector);
        sp.triggerPause(badScope, REASON_1, deadline, sigs);
        assertFalse(sp.isPaused(badScope));
    }
}
