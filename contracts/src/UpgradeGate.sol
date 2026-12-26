// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {CharterAnchor} from "./CharterAnchor.sol";

/// @notice Minimal view interface for SafetyPause checks (§10.4, §10.5).
interface ISafetyPauseView {
    function isAnyPaused() external view returns (bool);
    function isPaused(uint256 scope) external view returns (bool);
}

/// @title UpgradeGate
/// @notice Timelocked module-pointer governance gate (EA.5; spec §4.10, §10.1–§10.5;
///         Invariants 28, 29, 30).
/// @dev Separates data from logic by updating module pointers rather than using mutable storage
///      proxies. Every proposal requires a Freeholder-ratified decision, Charter Hash match,
///      matching deployment manifest / conformance report / payload hashes, independent audit
///      hash (post-audit within 14 days for emergency fixes per EA.5.4(c)), Fidelity clearance
///      where required, and a class-specific timelock (14d standard, 30d verifier/circuit,
///      60d architecture, 72h emergency fix only while SafetyPause is active with interim Fidelity
///      clearance and capped at 2 consecutive emergency deployments). No general admin key and
///      no ETH value path exist.
contract UpgradeGate {
    uint256 public constant STANDARD_TIMELOCK = 14 days;
    uint256 public constant VERIFIER_TIMELOCK = 30 days;
    uint256 public constant ARCHITECTURE_TIMELOCK = 60 days;
    uint256 public constant EMERGENCY_TIMELOCK = 72 hours;
    uint256 public constant EXECUTION_WINDOW = 14 days;
    uint256 public constant POST_AUDIT_DEADLINE = 14 days;
    uint256 public constant MAX_CONSECUTIVE_EMERGENCY = 2;

    uint256 public constant SCOPE_UPGRADE_EXECUTION = 1 << 2;

    enum UpgradeClass {
        Standard,
        VerifierOrCircuit,
        Architecture,
        EmergencyFix
    }

    enum ProposalStatus {
        None,
        Pending,
        Executed,
        Cancelled
    }

    struct ProposalInput {
        bytes32 moduleId;
        address newImplementation;
        UpgradeClass upgradeClass;
        bytes32 decisionId;
        bytes32 manifestHash;
        bytes32 conformanceReportHash;
        bytes32 auditHash;
        bytes32 charterHash;
        bool requiresFidelity;
    }

    struct Proposal {
        bytes32 moduleId;
        address newImplementation;
        UpgradeClass upgradeClass;
        bytes32 decisionId;
        bytes32 payloadHash;
        bytes32 conformanceReportHash;
        bytes32 auditHash;
        bytes32 charterHash;
        bytes32 fidelityClearanceHash;
        uint64 proposedAt;
        uint64 executableAt;
        uint64 expiresAt;
        uint64 executedAt;
        bool requiresFidelity;
        bool interimClearance;
        ProposalStatus status;
    }

    CharterAnchor public immutable charterAnchor;
    ISafetyPauseView public immutable safetyPause;
    address public immutable voteResultOracle;
    address public immutable fidelityPanel;

    /// @notice Active logic-module pointers (§10.1): moduleId => implementation address.
    mapping(bytes32 => address) public modules;

    uint256 public proposalCount;
    mapping(uint256 => Proposal) private _proposals;

    /// @notice Count of consecutive emergency fixes without an intervening full Fidelity clearance (EA.5.4(c)).
    uint256 public consecutiveEmergencyCount;

    event ProposalCreated(
        uint256 indexed proposalId,
        bytes32 indexed moduleId,
        address indexed newImplementation,
        UpgradeClass upgradeClass,
        bytes32 decisionId,
        bytes32 payloadHash,
        uint64 executableAt,
        uint64 expiresAt
    );
    event FidelityCleared(uint256 indexed proposalId, bytes32 clearanceHash, bool interim);
    event PostAuditRecorded(uint256 indexed proposalId, bytes32 auditHash, bool withinDeadline);
    event ProposalCancelled(uint256 indexed proposalId, address indexed cancelledBy, bytes32 reasonHash);
    event ProposalExecuted(
        uint256 indexed proposalId,
        bytes32 indexed moduleId,
        address indexed oldImplementation,
        address newImplementation,
        bytes32 payloadHash
    );

    error ZeroAddress();
    error ZeroHash();
    error NotVoteResultOracle();
    error NotFidelityPanel();
    error NotAuthorized();
    error CharterHashMismatch();
    error ManifestConformanceMismatch();
    error EmergencyRequiresPause();
    error EmergencyCapReached();
    error UnknownProposal();
    error ProposalNotPending();
    error ProposalNotExecuted();
    error AlreadyCleared();
    error AuditAlreadyRecorded();
    error MissingFidelityClearance();
    error TimelockNotElapsed();
    error ProposalExpired();
    error ExecutionPaused();
    error InvalidInterimClearance();

    constructor(
        CharterAnchor charterAnchor_,
        ISafetyPauseView safetyPause_,
        address voteResultOracle_,
        address fidelityPanel_
    ) {
        if (
            address(charterAnchor_) == address(0) || address(safetyPause_) == address(0)
                || voteResultOracle_ == address(0) || fidelityPanel_ == address(0)
        ) {
            revert ZeroAddress();
        }
        charterAnchor = charterAnchor_;
        safetyPause = safetyPause_;
        voteResultOracle = voteResultOracle_;
        fidelityPanel = fidelityPanel_;
    }

    // ---------------------------------------------------------------- proposal lifecycle

    /// @notice Propose a module pointer upgrade backed by a Freeholder-ratified decision (§10.2).
    function propose(ProposalInput calldata input) external returns (uint256 proposalId) {
        if (msg.sender != voteResultOracle) revert NotVoteResultOracle();
        if (input.newImplementation == address(0)) revert ZeroAddress();
        if (
            input.moduleId == bytes32(0) || input.decisionId == bytes32(0) || input.manifestHash == bytes32(0)
                || input.conformanceReportHash == bytes32(0)
        ) {
            revert ZeroHash();
        }
        if (input.charterHash != charterAnchor.charterHash()) revert CharterHashMismatch();
        // Invariants 28 & 29: deployment manifest hash equals conformance report hash equals payload hash.
        if (input.manifestHash != input.conformanceReportHash) revert ManifestConformanceMismatch();

        bool isEmergency = input.upgradeClass == UpgradeClass.EmergencyFix;
        if (!isEmergency && input.auditHash == bytes32(0)) revert ZeroHash();
        if (isEmergency) {
            if (!safetyPause.isAnyPaused()) revert EmergencyRequiresPause();
            if (consecutiveEmergencyCount >= MAX_CONSECUTIVE_EMERGENCY) revert EmergencyCapReached();
        }

        uint256 delay = timelockFor(input.upgradeClass);
        uint64 nowTs = uint64(block.timestamp);
        uint64 execAt = uint64(block.timestamp + delay);
        uint64 expAt = uint64(uint256(execAt) + EXECUTION_WINDOW);

        proposalId = ++proposalCount;
        _proposals[proposalId] = Proposal({
            moduleId: input.moduleId,
            newImplementation: input.newImplementation,
            upgradeClass: input.upgradeClass,
            decisionId: input.decisionId,
            payloadHash: input.manifestHash,
            conformanceReportHash: input.conformanceReportHash,
            auditHash: input.auditHash,
            charterHash: input.charterHash,
            fidelityClearanceHash: bytes32(0),
            proposedAt: nowTs,
            executableAt: execAt,
            expiresAt: expAt,
            executedAt: 0,
            requiresFidelity: isEmergency || input.requiresFidelity,
            interimClearance: false,
            status: ProposalStatus.Pending
        });

        emit ProposalCreated(
            proposalId,
            input.moduleId,
            input.newImplementation,
            input.upgradeClass,
            input.decisionId,
            input.manifestHash,
            execAt,
            expAt
        );
    }

    /// @notice Record Fidelity Panel clearance (full clearance for any class, or interim clearance
    ///         for an EmergencyFix under §10.5). Full clearance resets the consecutive emergency counter.
    function recordFidelityClearance(uint256 proposalId, bytes32 clearanceHash, bool interim) external {
        if (msg.sender != fidelityPanel) revert NotFidelityPanel();
        if (clearanceHash == bytes32(0)) revert ZeroHash();
        Proposal storage p = _getProposal(proposalId);
        if (p.status != ProposalStatus.Pending) revert ProposalNotPending();
        if (p.fidelityClearanceHash != bytes32(0) && !p.interimClearance) revert AlreadyCleared();
        if (interim && p.upgradeClass != UpgradeClass.EmergencyFix) revert InvalidInterimClearance();

        p.fidelityClearanceHash = clearanceHash;
        p.interimClearance = interim;
        if (!interim) {
            consecutiveEmergencyCount = 0;
        }
        emit FidelityCleared(proposalId, clearanceHash, interim);
    }

    /// @notice Record the independent audit hash after an emergency fix (EA.5.4(c): within 14 days).
    function recordPostAudit(uint256 proposalId, bytes32 auditHash) external {
        if (msg.sender != fidelityPanel) revert NotFidelityPanel();
        if (auditHash == bytes32(0)) revert ZeroHash();
        Proposal storage p = _getProposal(proposalId);
        if (p.status != ProposalStatus.Executed) revert ProposalNotExecuted();
        if (p.auditHash != bytes32(0)) revert AuditAlreadyRecorded();

        p.auditHash = auditHash;
        bool withinDeadline = block.timestamp <= uint256(p.executedAt) + POST_AUDIT_DEADLINE;
        emit PostAuditRecorded(proposalId, auditHash, withinDeadline);
    }

    /// @notice Cancel or veto a pending proposal before execution.
    function cancel(uint256 proposalId, bytes32 reasonHash) external {
        if (msg.sender != fidelityPanel && msg.sender != voteResultOracle) revert NotAuthorized();
        if (reasonHash == bytes32(0)) revert ZeroHash();
        Proposal storage p = _getProposal(proposalId);
        if (p.status != ProposalStatus.Pending) revert ProposalNotPending();

        p.status = ProposalStatus.Cancelled;
        emit ProposalCancelled(proposalId, msg.sender, reasonHash);
    }

    /// @notice Permissionless execution once all §10.2 / §10.5 conditions hold.
    function execute(uint256 proposalId) external {
        Proposal storage p = _getProposal(proposalId);
        if (p.status != ProposalStatus.Pending) revert ProposalNotPending();
        if (block.timestamp < p.executableAt) revert TimelockNotElapsed();
        if (block.timestamp > p.expiresAt) revert ProposalExpired();
        if (p.requiresFidelity && p.fidelityClearanceHash == bytes32(0)) {
            revert MissingFidelityClearance();
        }

        if (p.upgradeClass == UpgradeClass.EmergencyFix) {
            if (!safetyPause.isAnyPaused()) revert EmergencyRequiresPause();
            if (consecutiveEmergencyCount >= MAX_CONSECUTIVE_EMERGENCY) revert EmergencyCapReached();
            if (p.interimClearance) {
                consecutiveEmergencyCount++;
            }
        } else {
            if (safetyPause.isPaused(SCOPE_UPGRADE_EXECUTION)) revert ExecutionPaused();
        }

        p.status = ProposalStatus.Executed;
        p.executedAt = uint64(block.timestamp);

        address oldImpl = modules[p.moduleId];
        modules[p.moduleId] = p.newImplementation;

        emit ProposalExecuted(proposalId, p.moduleId, oldImpl, p.newImplementation, p.payloadHash);
    }

    // ---------------------------------------------------------------- views

    function timelockFor(UpgradeClass upgradeClass) public pure returns (uint256) {
        if (upgradeClass == UpgradeClass.Standard) return STANDARD_TIMELOCK;
        if (upgradeClass == UpgradeClass.VerifierOrCircuit) return VERIFIER_TIMELOCK;
        if (upgradeClass == UpgradeClass.Architecture) return ARCHITECTURE_TIMELOCK;
        return EMERGENCY_TIMELOCK;
    }

    function getProposal(uint256 proposalId) external view returns (Proposal memory) {
        return _getProposal(proposalId);
    }

    function _getProposal(uint256 proposalId) private view returns (Proposal storage p) {
        if (proposalId == 0 || proposalId > proposalCount) revert UnknownProposal();
        p = _proposals[proposalId];
    }
}
