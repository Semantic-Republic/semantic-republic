// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Roles} from "./Roles.sol";

/// @title SafetyPause
/// @notice Transparent, bounded Safety Pause controlled by a 5-of-9 cross-jurisdictional guardian
///         set (spec §4.10, §10.4; Invariants 28, 29, 30).
/// @dev May pause ONLY new enrollment, new poll sign-ups, and module execution in UpgradeGate.
///      Can never pause heartbeats already valid, exit and fork export, POA reply rights, or
///      anything involving funds. Every pause requires a reason hash, auto-expires after 72 hours,
///      can only be extended by Freeholder-ratified governance, and enforces a cooldown before
///      guardians may trigger another pause. No value path exists.
contract SafetyPause is Roles {
    uint256 public constant GUARDIAN_COUNT = 9;
    uint256 public constant GUARDIAN_THRESHOLD = 5;
    uint256 public constant MIN_JURISDICTIONS = 3;

    uint256 public constant PAUSE_DURATION = 72 hours;
    uint256 public constant REASON_DEADLINE = 24 hours;
    uint256 public constant MIN_COOLDOWN = 72 hours;
    uint256 public constant MAX_EXTENSION = 72 hours;

    // Exclusive allowed pause scopes (§10.4).
    uint256 public constant SCOPE_ENROLLMENT = 1 << 0;
    uint256 public constant SCOPE_POLL_SIGNUP = 1 << 1;
    uint256 public constant SCOPE_UPGRADE_EXECUTION = 1 << 2;
    uint256 public constant ALLOWED_SCOPES_MASK = SCOPE_ENROLLMENT | SCOPE_POLL_SIGNUP | SCOPE_UPGRADE_EXECUTION;

    uint256 internal constant SECP256K1_HALF_N = 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    struct PauseRecord {
        uint256 scopeMask;
        bytes32 reasonHash;
        bytes32 fullReasonHash;
        uint64 startedAt;
        uint64 expiresAt;
        uint64 fullReasonPublishedAt;
        uint64 liftedAt;
        uint32 extensions;
    }

    /// @notice Guardian address => jurisdiction identifier (bytes32(0) means not an active guardian).
    mapping(address => bytes32) public guardianJurisdiction;
    address[GUARDIAN_COUNT] private _guardians;

    /// @notice Cooldown after a pause ends before guardians may trigger a new pause.
    uint256 public guardianCooldown;

    /// @notice Incrementing pause identifier (1-indexed; 0 means no pause ever triggered).
    uint256 public pauseCount;
    mapping(uint256 => PauseRecord) private _pauses;

    /// @notice Optional Capture Watch review and Civic Court appeal references per pauseId (§10.4).
    mapping(uint256 => bytes32) public reviewRef;
    mapping(uint256 => bytes32) public appealRef;

    event GuardianRotated(
        uint256 indexed slot, address indexed oldGuardian, address indexed newGuardian, bytes32 jurisdiction
    );
    event CooldownSet(uint256 cooldown);
    event PauseTriggered(
        uint256 indexed pauseId, uint256 scopeMask, bytes32 reasonHash, uint64 startedAt, uint64 expiresAt
    );
    event FullReasonPublished(uint256 indexed pauseId, bytes32 fullReasonHash, string uri, bool withinDeadline);
    event PauseExtended(uint256 indexed pauseId, uint64 newExpiresAt, bytes32 decisionRef, uint32 extensionCount);
    event PauseLifted(uint256 indexed pauseId, address indexed liftedBy, bytes32 reasonHash);
    event ReviewRecorded(uint256 indexed pauseId, bytes32 reviewHash);
    event AppealRecorded(uint256 indexed pauseId, bytes32 appealHash);

    error InvalidGuardianSet();
    error DuplicateGuardian();
    error InvalidSlot();
    error InvalidScope();
    error ZeroHash();
    error PauseActive();
    error PauseNotActive();
    error CooldownActive();
    error ExpiredDeadline();
    error InsufficientSignatures();
    error InsufficientJurisdictions();
    error UnknownGuardian();
    error InvalidSignature();
    error InvalidDuration();
    error InvalidCooldown();
    error ReasonAlreadyPublished();
    error NotGuardianOrGovernance();
    error UnknownPause();

    constructor(
        address governance_,
        address[GUARDIAN_COUNT] memory initialGuardians,
        bytes32[GUARDIAN_COUNT] memory initialJurisdictions
    ) Roles(governance_) {
        for (uint256 i; i < GUARDIAN_COUNT; i++) {
            address g = initialGuardians[i];
            bytes32 j = initialJurisdictions[i];
            if (g == address(0) || j == bytes32(0)) revert InvalidGuardianSet();
            if (guardianJurisdiction[g] != bytes32(0)) revert DuplicateGuardian();
            guardianJurisdiction[g] = j;
            _guardians[i] = g;
        }
        if (_countDistinctJurisdictions() < MIN_JURISDICTIONS) revert InsufficientJurisdictions();
        guardianCooldown = MIN_COOLDOWN;
    }

    // ---------------------------------------------------------------- governance

    /// @notice Rotate one guardian slot while preserving 9 distinct guardians across >= 3 jurisdictions.
    function rotateGuardian(uint256 slot, address newGuardian, bytes32 newJurisdiction) external onlyGovernance {
        if (slot >= GUARDIAN_COUNT) revert InvalidSlot();
        if (newGuardian == address(0) || newJurisdiction == bytes32(0)) revert InvalidGuardianSet();

        address oldGuardian = _guardians[slot];
        if (newGuardian != oldGuardian && guardianJurisdiction[newGuardian] != bytes32(0)) {
            revert DuplicateGuardian();
        }

        delete guardianJurisdiction[oldGuardian];
        guardianJurisdiction[newGuardian] = newJurisdiction;
        _guardians[slot] = newGuardian;

        if (_countDistinctJurisdictions() < MIN_JURISDICTIONS) revert InsufficientJurisdictions();
        emit GuardianRotated(slot, oldGuardian, newGuardian, newJurisdiction);
    }

    function setCooldown(uint256 cooldown_) external onlyGovernance {
        if (cooldown_ < MIN_COOLDOWN) revert InvalidCooldown();
        guardianCooldown = cooldown_;
        emit CooldownSet(cooldown_);
    }

    /// @notice Extend an active pause ONLY by Freeholder-ratified governance (§10.4).
    function extendPause(uint256 pauseId, uint256 extraDuration, bytes32 decisionRef) external onlyGovernance {
        if (pauseId == 0 || pauseId != pauseCount) revert UnknownPause();
        if (decisionRef == bytes32(0)) revert ZeroHash();
        if (extraDuration == 0 || extraDuration > MAX_EXTENSION) revert InvalidDuration();

        PauseRecord storage p = _pauses[pauseId];
        if (!_isRecordActive(p)) revert PauseNotActive();

        p.expiresAt = uint64(uint256(p.expiresAt) + extraDuration);
        p.extensions += 1;
        emit PauseExtended(pauseId, p.expiresAt, decisionRef, p.extensions);
    }

    /// @notice Lift the active pause early by governance.
    function liftPauseByGovernance(bytes32 reasonHash) external onlyGovernance {
        if (reasonHash == bytes32(0)) revert ZeroHash();
        if (pauseCount == 0) revert PauseNotActive();
        PauseRecord storage p = _pauses[pauseCount];
        if (!_isRecordActive(p)) revert PauseNotActive();

        p.liftedAt = uint64(block.timestamp);
        emit PauseLifted(pauseCount, msg.sender, reasonHash);
    }

    function recordReview(uint256 pauseId, bytes32 reviewHash) external onlyGovernance {
        if (pauseId == 0 || pauseId > pauseCount) revert UnknownPause();
        if (reviewHash == bytes32(0)) revert ZeroHash();
        reviewRef[pauseId] = reviewHash;
        emit ReviewRecorded(pauseId, reviewHash);
    }

    function recordAppeal(uint256 pauseId, bytes32 appealHash) external onlyGovernance {
        if (pauseId == 0 || pauseId > pauseCount) revert UnknownPause();
        if (appealHash == bytes32(0)) revert ZeroHash();
        appealRef[pauseId] = appealHash;
        emit AppealRecorded(pauseId, appealHash);
    }

    // ---------------------------------------------------------------- guardian pause

    /// @notice Domain-separated digest signed by >= 5 guardians across >= 3 jurisdictions.
    function pauseDigest(uint256 nextPauseId, uint256 scopeMask, bytes32 reasonHash, uint64 sigDeadline)
        public
        view
        returns (bytes32)
    {
        return keccak256(
            abi.encode("SR_SAFETY_PAUSE", block.chainid, address(this), nextPauseId, scopeMask, reasonHash, sigDeadline)
        );
    }

    /// @notice Trigger a 72-hour scoped Safety Pause with 5-of-9 guardian signatures spanning
    ///         at least 3 distinct jurisdictions (§10.4).
    function triggerPause(uint256 scopeMask, bytes32 reasonHash, uint64 sigDeadline, bytes[] calldata signatures)
        external
        returns (uint256 pauseId)
    {
        if (scopeMask == 0 || (scopeMask & ~ALLOWED_SCOPES_MASK) != 0) revert InvalidScope();
        if (reasonHash == bytes32(0)) revert ZeroHash();
        if (block.timestamp > sigDeadline) revert ExpiredDeadline();

        if (pauseCount > 0) {
            PauseRecord storage prev = _pauses[pauseCount];
            if (_isRecordActive(prev)) revert PauseActive();
            uint256 endedAt = prev.liftedAt != 0 ? prev.liftedAt : prev.expiresAt;
            if (block.timestamp < endedAt + guardianCooldown) revert CooldownActive();
        }

        pauseId = pauseCount + 1;
        bytes32 digest = pauseDigest(pauseId, scopeMask, reasonHash, sigDeadline);
        _verifyGuardianQuorum(digest, signatures);

        uint64 start = uint64(block.timestamp);
        uint64 exp = uint64(block.timestamp + PAUSE_DURATION);

        pauseCount = pauseId;
        _pauses[pauseId] = PauseRecord({
            scopeMask: scopeMask,
            reasonHash: reasonHash,
            fullReasonHash: bytes32(0),
            startedAt: start,
            expiresAt: exp,
            fullReasonPublishedAt: 0,
            liftedAt: 0,
            extensions: 0
        });

        emit PauseTriggered(pauseId, scopeMask, reasonHash, start, exp);
    }

    /// @notice Publish the full pause reason reference (expected within 24 hours per §10.4).
    function publishFullReason(uint256 pauseId, bytes32 fullReasonHash, string calldata uri) external {
        if (msg.sender != governance && guardianJurisdiction[msg.sender] == bytes32(0)) {
            revert NotGuardianOrGovernance();
        }
        if (pauseId == 0 || pauseId > pauseCount) revert UnknownPause();
        if (fullReasonHash == bytes32(0)) revert ZeroHash();

        PauseRecord storage p = _pauses[pauseId];
        if (p.fullReasonHash != bytes32(0)) revert ReasonAlreadyPublished();

        p.fullReasonHash = fullReasonHash;
        p.fullReasonPublishedAt = uint64(block.timestamp);
        bool withinDeadline = block.timestamp <= uint256(p.startedAt) + REASON_DEADLINE;
        emit FullReasonPublished(pauseId, fullReasonHash, uri, withinDeadline);
    }

    // ---------------------------------------------------------------- views

    function isAnyPaused() public view returns (bool) {
        if (pauseCount == 0) return false;
        return _isRecordActive(_pauses[pauseCount]);
    }

    /// @notice Returns true only if the requested allowed scope is currently paused.
    ///         Any scope outside ALLOWED_SCOPES_MASK always returns false.
    function isPaused(uint256 scope) external view returns (bool) {
        if (scope == 0 || (scope & ~ALLOWED_SCOPES_MASK) != 0) return false;
        if (pauseCount == 0) return false;
        PauseRecord storage p = _pauses[pauseCount];
        if (!_isRecordActive(p)) return false;
        return (p.scopeMask & scope) == scope;
    }

    function getPause(uint256 pauseId) external view returns (PauseRecord memory) {
        if (pauseId == 0 || pauseId > pauseCount) revert UnknownPause();
        return _pauses[pauseId];
    }

    function guardians() external view returns (address[GUARDIAN_COUNT] memory) {
        return _guardians;
    }

    // ---------------------------------------------------------------- internal

    function _isRecordActive(PauseRecord storage p) private view returns (bool) {
        return p.liftedAt == 0 && block.timestamp < p.expiresAt;
    }

    function _verifyGuardianQuorum(bytes32 digest, bytes[] calldata sigs) private view {
        uint256 n = sigs.length;
        if (n < GUARDIAN_THRESHOLD || n > GUARDIAN_COUNT) revert InsufficientSignatures();

        address[] memory seenSigners = new address[](n);
        bytes32[] memory seenJurisdictions = new bytes32[](n);
        uint256 distinctJurisdictions;

        for (uint256 i; i < n; i++) {
            address signer = _recover(digest, sigs[i]);
            bytes32 jur = guardianJurisdiction[signer];
            if (jur == bytes32(0)) revert UnknownGuardian();
            for (uint256 j; j < i; j++) {
                if (seenSigners[j] == signer) revert DuplicateGuardian();
            }
            seenSigners[i] = signer;

            bool jurSeen = false;
            for (uint256 k; k < distinctJurisdictions; k++) {
                if (seenJurisdictions[k] == jur) {
                    jurSeen = true;
                    break;
                }
            }
            if (!jurSeen) {
                seenJurisdictions[distinctJurisdictions] = jur;
                distinctJurisdictions++;
            }
        }

        if (distinctJurisdictions < MIN_JURISDICTIONS) revert InsufficientJurisdictions();
    }

    function _countDistinctJurisdictions() private view returns (uint256 count) {
        bytes32[GUARDIAN_COUNT] memory seen;
        for (uint256 i; i < GUARDIAN_COUNT; i++) {
            bytes32 jur = guardianJurisdiction[_guardians[i]];
            bool found = false;
            for (uint256 j; j < count; j++) {
                if (seen[j] == jur) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                seen[count] = jur;
                count++;
            }
        }
    }

    function _recover(bytes32 digest, bytes calldata sig) private pure returns (address signer) {
        if (sig.length != 65) revert InvalidSignature();
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (v < 27) v += 27;
        if ((v != 27 && v != 28) || uint256(s) > SECP256K1_HALF_N) revert InvalidSignature();
        signer = ecrecover(digest, v, r, s);
        if (signer == address(0)) revert InvalidSignature();
    }
}
