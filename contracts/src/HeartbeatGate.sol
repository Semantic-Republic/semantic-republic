// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {SNARK_SCALAR_FIELD} from "@zk-kit/lean-imt.sol/Constants.sol";
import {ISemaphoreFull as ISemaphore} from "./interfaces/ISemaphoreFull.sol";
import {IHeartbeatVerifier} from "./interfaces/IHeartbeatVerifier.sol";
import {DistrictGroups} from "./DistrictGroups.sol";
import {RevocationRegistry} from "./RevocationRegistry.sol";
import {Roles} from "./Roles.sol";

/// @title HeartbeatGate
/// @notice Anonymous epochal liveness refresh (Appendix F-R §F-R.11; spec §4.5, §6).
/// @dev Active status is expressed solely by membership in time-bounded Semaphore groups
///      Active[district][epoch] (current epoch, or previous epoch during the 30-day grace
///      window). Paused status is absence; no per-Freeholder status field exists on-chain
///      (spec §1.4, §6.3). Missed heartbeats never touch funds (Invariant 16).
contract HeartbeatGate is Roles {
    uint256 public constant DEFAULT_EPOCH_LENGTH = 90 days;
    uint256 public constant DEFAULT_GRACE_PERIOD = 30 days;

    ISemaphore public immutable semaphore;
    DistrictGroups public immutable groups;
    RevocationRegistry public immutable revocations;
    bytes32 public immutable domain;

    uint256 public immutable genesisTimestamp;
    uint256 public immutable epochLength;
    uint256 public immutable gracePeriod;

    IHeartbeatVerifier public verifier;
    uint256 public rootWindow;

    /// @dev districtId => epoch => Semaphore group id + 1 (0 = not yet created).
    mapping(bytes32 => mapping(uint256 => uint256)) private _activeGroupPlusOne;

    /// @notice scope => nullifier => used. Scope binds domain, chain, "hb", district, and epoch.
    mapping(uint256 => mapping(uint256 => bool)) public nullifierUsed;

    event VerifierSet(address verifier);
    event RootWindowSet(uint256 rootWindow);
    event ActiveGroupCreated(bytes32 indexed districtId, uint256 indexed epoch, uint256 groupId);
    event HeartbeatRecorded(bytes32 indexed districtId, uint256 indexed epoch, uint256 newRoot);

    error NoVerifier();
    error InvalidSchedule();
    error ZeroDomain();
    error WrongEpoch();
    error ZeroNullifier();
    error InvalidCommitment();
    error NullifierUsed();
    error StaleEnrolledRoot();
    error StaleRevRoot();
    error StaleOracleKeysRoot();
    error InvalidProof();
    error CommitmentActive();
    error UnknownActiveGroup();

    constructor(
        address governance_,
        ISemaphore semaphore_,
        DistrictGroups groups_,
        RevocationRegistry revocations_,
        bytes32 domain_,
        uint256 epochLength_,
        uint256 gracePeriod_,
        uint256 rootWindow_
    ) Roles(governance_) {
        if (address(semaphore_) == address(0) || address(groups_) == address(0) || address(revocations_) == address(0))
        {
            revert ZeroAddress();
        }
        if (domain_ == bytes32(0)) revert ZeroDomain();
        if (epochLength_ == 0 || gracePeriod_ >= epochLength_) revert InvalidSchedule();

        semaphore = semaphore_;
        groups = groups_;
        revocations = revocations_;
        domain = domain_;
        genesisTimestamp = block.timestamp;
        epochLength = epochLength_;
        gracePeriod = gracePeriod_;
        rootWindow = rootWindow_;
    }

    // ---------------------------------------------------------------- governance

    function setVerifier(IHeartbeatVerifier v) external onlyGovernance {
        if (address(v) == address(0)) revert ZeroAddress();
        verifier = v;
        emit VerifierSet(address(v));
    }

    function setRootWindow(uint256 rootWindow_) external onlyGovernance {
        rootWindow = rootWindow_;
        emit RootWindowSet(rootWindow_);
    }

    // ---------------------------------------------------------------- epoch schedule

    function currentEpoch() public view returns (uint256) {
        return (block.timestamp - genesisTimestamp) / epochLength;
    }

    function inGracePeriod() public view returns (bool) {
        return ((block.timestamp - genesisTimestamp) % epochLength) < gracePeriod;
    }

    /// @notice True if epoch is the current epoch, or the immediately preceding epoch while
    ///         within the grace period (F-R.11(b); spec §6.1, §6.3).
    function isEpochActive(uint256 epoch) public view returns (bool) {
        uint256 cur = currentEpoch();
        if (epoch == cur) return true;
        return cur > 0 && epoch == cur - 1 && inGracePeriod();
    }

    /// @notice Scope for heartbeat nullifiers: "hb" || district || epoch (spec §6.2).
    function heartbeatScope(bytes32 districtId, uint256 epoch) public view returns (uint256) {
        return uint256(keccak256(abi.encode(domain, block.chainid, "hb", districtId, epoch))) >> 8;
    }

    // ---------------------------------------------------------------- refresh

    /// @notice Submit a Heartbeat proof for the current epoch. Inserts a fresh, unlinkable
    ///         commitment into Active[districtId][epoch]. Restoration from a pause is simply
    ///         the next valid refresh (subject to the circuit's 24-month re-bind predicate).
    function refresh(IHeartbeatVerifier.HeartbeatSignals calldata s, bytes calldata proof) external {
        if (address(verifier) == address(0)) revert NoVerifier();
        if (s.epoch != currentEpoch()) revert WrongEpoch();
        if (s.nullifier == 0) revert ZeroNullifier();
        if (s.newCommitment == 0 || s.newCommitment >= SNARK_SCALAR_FIELD) revert InvalidCommitment();

        uint256 scope = heartbeatScope(s.districtId, s.epoch);
        if (nullifierUsed[scope][s.nullifier]) revert NullifierUsed();

        // Verifies the district exists and binds the proof to the current Enrolled[d] root.
        uint256 currentEnrolledRoot = groups.root(s.districtId);
        if (s.enrolledRoot == 0 || s.enrolledRoot != currentEnrolledRoot) revert StaleEnrolledRoot();

        if (!revocations.isAcceptableRevRoot(s.revRoot, rootWindow)) revert StaleRevRoot();
        if (!revocations.isAcceptableOracleKeysRoot(s.oracleKeysRoot, rootWindow)) revert StaleOracleKeysRoot();
        if (!verifier.verify(s, proof)) revert InvalidProof();

        uint256 gid = _getOrCreateActiveGroup(s.districtId, s.epoch);
        if (semaphore.hasMember(gid, s.newCommitment)) revert CommitmentActive();

        nullifierUsed[scope][s.nullifier] = true;
        semaphore.addMember(gid, s.newCommitment);

        emit HeartbeatRecorded(s.districtId, s.epoch, semaphore.getMerkleTreeRoot(gid));
    }

    // ---------------------------------------------------------------- views

    function activeGroupOf(bytes32 districtId, uint256 epoch) public view returns (uint256) {
        uint256 g = _activeGroupPlusOne[districtId][epoch];
        if (g == 0) revert UnknownActiveGroup();
        return g - 1;
    }

    function activeRoot(bytes32 districtId, uint256 epoch) external view returns (uint256) {
        return semaphore.getMerkleTreeRoot(activeGroupOf(districtId, epoch));
    }

    function activeSize(bytes32 districtId, uint256 epoch) external view returns (uint256) {
        return semaphore.getMerkleTreeSize(activeGroupOf(districtId, epoch));
    }

    /// @notice True if merkleRoot is the current root of Active[districtId][e] for an active
    ///         epoch e (current epoch, or previous epoch during the grace period).
    function isActiveRoot(bytes32 districtId, uint256 merkleRoot) external view returns (bool) {
        if (merkleRoot == 0) return false;
        uint256 cur = currentEpoch();
        if (_matchesGroupRoot(districtId, cur, merkleRoot)) return true;
        if (cur > 0 && inGracePeriod() && _matchesGroupRoot(districtId, cur - 1, merkleRoot)) return true;
        return false;
    }

    // ---------------------------------------------------------------- internal

    function _getOrCreateActiveGroup(bytes32 districtId, uint256 epoch) private returns (uint256 gid) {
        uint256 g = _activeGroupPlusOne[districtId][epoch];
        if (g != 0) return g - 1;
        gid = semaphore.createGroup(address(this));
        _activeGroupPlusOne[districtId][epoch] = gid + 1;
        emit ActiveGroupCreated(districtId, epoch, gid);
    }

    function _matchesGroupRoot(bytes32 districtId, uint256 epoch, uint256 merkleRoot) private view returns (bool) {
        uint256 g = _activeGroupPlusOne[districtId][epoch];
        if (g == 0) return false;
        return semaphore.getMerkleTreeRoot(g - 1) == merkleRoot;
    }
}
