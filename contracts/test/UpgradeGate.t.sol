// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Base} from "./Base.t.sol";
import {CharterAnchor} from "../src/CharterAnchor.sol";
import {SafetyPause} from "../src/SafetyPause.sol";
import {UpgradeGate, ISafetyPauseView} from "../src/UpgradeGate.sol";

contract UpgradeGateTest is Base {
    CharterAnchor internal anchor;
    SafetyPause internal sp;
    UpgradeGate internal ug;

    address internal voteOracle = makeAddr("voteResultOracle");
    address internal fidelity = makeAddr("fidelityPanel");
    address internal implV1 = makeAddr("implV1");
    address internal implV2 = makeAddr("implV2");
    address internal implV3 = makeAddr("implV3");

    uint256[9] internal gPks;
    address[9] internal gAddrs;
    bytes32[9] internal gJurs;

    bytes32 internal constant CHARTER_HASH = keccak256("founding-charter-hash");
    bytes32 internal constant MOD_ENROLL = keccak256("EnrollmentGate");
    bytes32 internal constant DECISION = keccak256("decision-1");
    bytes32 internal constant MANIFEST = keccak256("manifest-v1");
    bytes32 internal constant AUDIT = keccak256("audit-report-1");
    bytes32 internal constant CLEARANCE = keccak256("fidelity-clearance-1");

    function setUp() public override {
        super.setUp();
        anchor = new CharterAnchor(CHARTER_HASH);
        for (uint256 i; i < 9; i++) {
            gPks[i] = 0x3000 + i + 1;
            gAddrs[i] = vm.addr(gPks[i]);
            gJurs[i] = keccak256(abi.encode("jur", i % 3));
        }
        sp = new SafetyPause(gov, gAddrs, gJurs);
        ug = new UpgradeGate(anchor, ISafetyPauseView(address(sp)), voteOracle, fidelity);
    }

    function _triggerPause(uint256 scope) internal {
        uint256 nextId = sp.pauseCount() + 1;
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes32 reason = keccak256(abi.encode("reason", nextId));
        bytes32 digest = sp.pauseDigest(nextId, scope, reason, deadline);
        bytes[] memory sigs = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[i], digest);
            sigs[i] = abi.encodePacked(r, s, v);
        }
        sp.triggerPause(scope, reason, deadline, sigs);
    }

    function _input(UpgradeGate.UpgradeClass cls, address impl, bool reqFidelity)
        internal
        pure
        returns (UpgradeGate.ProposalInput memory)
    {
        return UpgradeGate.ProposalInput({
            moduleId: MOD_ENROLL,
            newImplementation: impl,
            upgradeClass: cls,
            decisionId: DECISION,
            manifestHash: MANIFEST,
            conformanceReportHash: MANIFEST,
            auditHash: cls == UpgradeGate.UpgradeClass.EmergencyFix ? bytes32(0) : AUDIT,
            charterHash: CHARTER_HASH,
            requiresFidelity: reqFidelity
        });
    }

    function test_StandardUpgradeRequires14DayTimelockAndFidelity() public {
        vm.prank(voteOracle);
        uint256 id = ug.propose(_input(UpgradeGate.UpgradeClass.Standard, implV1, true));

        // Too early
        vm.warp(block.timestamp + 14 days - 1);
        vm.expectRevert(UpgradeGate.TimelockNotElapsed.selector);
        ug.execute(id);

        // Elapsed, but missing Fidelity clearance
        vm.warp(block.timestamp + 1);
        vm.expectRevert(UpgradeGate.MissingFidelityClearance.selector);
        ug.execute(id);

        // Interim clearance rejected for non-emergency
        vm.prank(fidelity);
        vm.expectRevert(UpgradeGate.InvalidInterimClearance.selector);
        ug.recordFidelityClearance(id, CLEARANCE, true);

        // Full clearance recorded -> permissionless execute succeeds
        vm.prank(fidelity);
        ug.recordFidelityClearance(id, CLEARANCE, false);

        vm.prank(stranger);
        ug.execute(id);
        assertEq(ug.modules(MOD_ENROLL), implV1);
    }

    function test_VerifierAndArchitectureTimelocks() public {
        vm.startPrank(voteOracle);
        uint256 vId = ug.propose(_input(UpgradeGate.UpgradeClass.VerifierOrCircuit, implV1, false));
        uint256 aId = ug.propose(_input(UpgradeGate.UpgradeClass.Architecture, implV2, false));
        vm.stopPrank();

        vm.warp(block.timestamp + 30 days - 1);
        vm.expectRevert(UpgradeGate.TimelockNotElapsed.selector);
        ug.execute(vId);

        vm.warp(block.timestamp + 1);
        ug.execute(vId);
        assertEq(ug.modules(MOD_ENROLL), implV1);

        vm.warp(block.timestamp + 30 days - 1);
        vm.expectRevert(UpgradeGate.TimelockNotElapsed.selector);
        ug.execute(aId);

        vm.warp(block.timestamp + 1);
        ug.execute(aId);
        assertEq(ug.modules(MOD_ENROLL), implV2);
    }

    function test_CharterAndConformanceGuardsEnforced() public {
        UpgradeGate.ProposalInput memory badCharter = _input(UpgradeGate.UpgradeClass.Standard, implV1, false);
        badCharter.charterHash = keccak256("wrong-charter");
        vm.prank(voteOracle);
        vm.expectRevert(UpgradeGate.CharterHashMismatch.selector);
        ug.propose(badCharter);

        UpgradeGate.ProposalInput memory badConf = _input(UpgradeGate.UpgradeClass.Standard, implV1, false);
        badConf.conformanceReportHash = keccak256("different-report");
        vm.prank(voteOracle);
        vm.expectRevert(UpgradeGate.ManifestConformanceMismatch.selector);
        ug.propose(badConf);
    }

    function test_SafetyPauseBlocksStandardUpgradeExecution() public {
        vm.prank(voteOracle);
        uint256 id = ug.propose(_input(UpgradeGate.UpgradeClass.Standard, implV1, false));

        vm.warp(block.timestamp + 14 days);
        _triggerPause(sp.SCOPE_UPGRADE_EXECUTION());

        vm.expectRevert(UpgradeGate.ExecutionPaused.selector);
        ug.execute(id);

        // Once pause auto-expires after 72h (still inside 14d execution window), execution succeeds
        vm.warp(block.timestamp + 72 hours);
        ug.execute(id);
        assertEq(ug.modules(MOD_ENROLL), implV1);
    }

    function test_EmergencyFixCapAndPostAuditAndReset() public {
        // Emergency fix rejected without active SafetyPause
        vm.prank(voteOracle);
        vm.expectRevert(UpgradeGate.EmergencyRequiresPause.selector);
        ug.propose(_input(UpgradeGate.UpgradeClass.EmergencyFix, implV1, true));

        // 1st emergency fix (extend pause by 1h so pause is still active at 72h)
        _triggerPause(sp.SCOPE_ENROLLMENT());
        vm.prank(gov);
        sp.extendPause(1, 1 hours, DECISION);

        vm.prank(voteOracle);
        uint256 e1 = ug.propose(_input(UpgradeGate.UpgradeClass.EmergencyFix, implV1, true));
        vm.prank(fidelity);
        ug.recordFidelityClearance(e1, CLEARANCE, true);
        vm.warp(block.timestamp + 72 hours);
        ug.execute(e1);
        assertEq(ug.consecutiveEmergencyCount(), 1);

        // Post-audit recorded within 14 days
        vm.prank(fidelity);
        ug.recordPostAudit(e1, AUDIT);
        assertEq(ug.getProposal(e1).auditHash, AUDIT);

        // Wait for pause expiry + cooldown, then 2nd emergency fix
        vm.warp(block.timestamp + 1 hours + 72 hours);
        _triggerPause(sp.SCOPE_ENROLLMENT());
        vm.prank(gov);
        sp.extendPause(2, 1 hours, DECISION);

        vm.prank(voteOracle);
        uint256 e2 = ug.propose(_input(UpgradeGate.UpgradeClass.EmergencyFix, implV2, true));
        vm.prank(fidelity);
        ug.recordFidelityClearance(e2, CLEARANCE, true);
        vm.warp(block.timestamp + 72 hours);
        ug.execute(e2);
        assertEq(ug.consecutiveEmergencyCount(), 2);

        // 3rd consecutive emergency fix refused (EA.5.4(c))
        vm.prank(voteOracle);
        vm.expectRevert(UpgradeGate.EmergencyCapReached.selector);
        ug.propose(_input(UpgradeGate.UpgradeClass.EmergencyFix, implV3, true));

        // Full Fidelity clearance on a standard proposal resets the emergency counter
        vm.prank(voteOracle);
        uint256 stdId = ug.propose(_input(UpgradeGate.UpgradeClass.Standard, implV3, true));
        vm.prank(fidelity);
        ug.recordFidelityClearance(stdId, CLEARANCE, false);
        assertEq(ug.consecutiveEmergencyCount(), 0);
    }

    function test_CancelAndExpiry() public {
        vm.startPrank(voteOracle);
        uint256 p1 = ug.propose(_input(UpgradeGate.UpgradeClass.Standard, implV1, false));
        uint256 p2 = ug.propose(_input(UpgradeGate.UpgradeClass.Standard, implV2, false));
        vm.stopPrank();

        vm.prank(fidelity);
        ug.cancel(p1, keccak256("veto-reason"));
        vm.warp(block.timestamp + 14 days);
        vm.expectRevert(UpgradeGate.ProposalNotPending.selector);
        ug.execute(p1);

        // Past execution window (14d timelock + 14d window + 1s)
        vm.warp(block.timestamp + 14 days + 1);
        vm.expectRevert(UpgradeGate.ProposalExpired.selector);
        ug.execute(p2);
    }

    function testFuzz_TimelockStrictlyEnforced(uint256 dt) public {
        dt = bound(dt, 0, 14 days - 1);
        vm.prank(voteOracle);
        uint256 id = ug.propose(_input(UpgradeGate.UpgradeClass.Standard, implV1, false));

        vm.warp(block.timestamp + dt);
        vm.expectRevert(UpgradeGate.TimelockNotElapsed.selector);
        ug.execute(id);
    }
}
