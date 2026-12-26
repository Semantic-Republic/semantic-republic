// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {SNARK_SCALAR_FIELD} from "@zk-kit/lean-imt.sol/Constants.sol";
import {ISemaphoreFull as ISemaphore} from "./interfaces/ISemaphoreFull.sol";
import {IParkedVerifier} from "./interfaces/IParkedVerifier.sol";
import {Roles} from "./Roles.sol";

/// @title ParkedSet
/// @notice Batched, padded Parked Set for Freeholders who run for or hold real-world office
///         (Appendix F-R §F-R.25; spec §4.8; Invariant 22).
/// @dev Insertions and removals are published only in fixed batches (default 30 days), each
///      padded with at least 20 indistinguishable dummy commitments (F-R.25.7(e)). Set size is
///      reported only in rounded bands of 100. No event carries a park tag, and no record links
///      a park tag to any Public Office Account or Civis (F-R.25.3(b), F-R.25.5).
contract ParkedSet is Roles {
    uint256 public constant DEFAULT_BATCH_INTERVAL = 30 days;
    uint256 public constant DEFAULT_COOLING_OFF = 730 days; // 24 months (F-R.25.6(a))
    uint256 public constant MIN_PADDING_FLOOR = 20; // F-R.25.7(e)
    uint256 public constant SIZE_BAND = 100; // F-R.25.7(e)
    uint256 public constant MAX_BATCH = 256;

    ISemaphore public immutable semaphore;
    uint256 public immutable parkedGroupId;

    IParkedVerifier public verifier;
    /// @notice Optional POA verification gate authorized to enqueue park tags on POA onboarding (F-R.24.7(b)).
    address public poaRegistrar;

    uint256 public batchInterval;
    uint256 public minPadding;
    uint256 public coolingOffPeriod;
    uint256 public lastFlush;

    /// @notice Retired parked-set roots => timestamp retired.
    mapping(uint256 => uint256) public rootRetiredAt;

    // Private queues and tag metadata: never exposed by tag to preserve F-R.25.3(b) and F-R.25.7(e).
    uint256[] private _parkQueue;
    uint256 private _parkQueueHead;
    mapping(uint256 => bool) private _parkQueued;

    uint256[] private _unparkQueue;
    uint256 private _unparkQueueHead;
    mapping(uint256 => bool) private _unparkQueued;

    /// @dev Timestamp when a real park tag was published into the set (0 = not a real parked tag).
    mapping(uint256 => uint256) private _parkedAt;
    /// @dev True for indistinguishable dummy padding commitments inserted by flushBatch.
    mapping(uint256 => bool) private _isDummy;
    /// @dev Exact count of active leaves (real + dummy); exposed only in bands of SIZE_BAND.
    uint256 private _activeCount;

    event VerifierSet(address verifier);
    event PoaRegistrarSet(address registrar);
    event ParamsSet(uint256 batchInterval, uint256 minPadding, uint256 coolingOffPeriod);
    event ParkQueued(uint256 pendingCount);
    event UnparkQueued(uint256 pendingCount);
    event BatchPublished(uint256 newRoot, uint256 sizeBand);

    error NoVerifier();
    error NotPoaRegistrar();
    error InvalidTag();
    error InvalidProof();
    error AlreadyQueued();
    error AlreadyParked();
    error NotParked();
    error CoolingOffActive();
    error BatchNotDue();
    error InsufficientPadding();
    error BatchTooLarge();
    error LengthMismatch();
    error NotDummy();
    error InvalidParams();

    constructor(
        address governance_,
        ISemaphore semaphore_,
        uint256 batchInterval_,
        uint256 minPadding_,
        uint256 coolingOffPeriod_
    ) Roles(governance_) {
        if (address(semaphore_) == address(0)) revert ZeroAddress();
        if (batchInterval_ == 0 || coolingOffPeriod_ == 0 || minPadding_ < MIN_PADDING_FLOOR || minPadding_ > MAX_BATCH)
        {
            revert InvalidParams();
        }
        semaphore = semaphore_;
        parkedGroupId = semaphore_.createGroup(address(this));
        batchInterval = batchInterval_;
        minPadding = minPadding_;
        coolingOffPeriod = coolingOffPeriod_;
        lastFlush = block.timestamp;
    }

    // ---------------------------------------------------------------- governance

    function setVerifier(IParkedVerifier v) external onlyGovernance {
        if (address(v) == address(0)) revert ZeroAddress();
        verifier = v;
        emit VerifierSet(address(v));
    }

    function setPoaRegistrar(address registrar) external onlyGovernance {
        if (registrar == address(0)) revert ZeroAddress();
        poaRegistrar = registrar;
        emit PoaRegistrarSet(registrar);
    }

    function setParams(uint256 batchInterval_, uint256 minPadding_, uint256 coolingOffPeriod_) external onlyGovernance {
        if (batchInterval_ == 0 || coolingOffPeriod_ == 0 || minPadding_ < MIN_PADDING_FLOOR || minPadding_ > MAX_BATCH)
        {
            revert InvalidParams();
        }
        batchInterval = batchInterval_;
        minPadding = minPadding_;
        coolingOffPeriod = coolingOffPeriod_;
        emit ParamsSet(batchInterval_, minPadding_, coolingOffPeriod_);
    }

    // ---------------------------------------------------------------- queueing

    /// @notice Self-park a Freeholder's park tag via relayer with a zero-knowledge proof (F-R.25.3(a)).
    function queuePark(uint256 parkTag, bytes calldata proof) external {
        if (address(verifier) == address(0)) revert NoVerifier();
        _validateNewParkTag(parkTag);
        if (!verifier.verifyPark(parkTag, proof)) revert InvalidProof();
        _enqueuePark(parkTag);
    }

    /// @notice Enqueue a park tag during POA verification (F-R.24.7(b)), without storing any POA link.
    function queueParkByRegistrar(uint256 parkTag) external {
        if (msg.sender != poaRegistrar) revert NotPoaRegistrar();
        _validateNewParkTag(parkTag);
        _enqueuePark(parkTag);
    }

    /// @notice Queue un-parking after the 24-month cooling-off period (F-R.25.6(a)).
    function queueUnpark(uint256 parkTag, bytes calldata proof) external {
        if (address(verifier) == address(0)) revert NoVerifier();
        _requireValidTag(parkTag);
        uint256 parkedSince = _parkedAt[parkTag];
        if (parkedSince == 0) revert NotParked();
        if (_unparkQueued[parkTag]) revert AlreadyQueued();
        if (block.timestamp < parkedSince + coolingOffPeriod) revert CoolingOffActive();
        if (!verifier.verifyUnpark(parkTag, proof)) revert InvalidProof();

        _unparkQueued[parkTag] = true;
        _unparkQueue.push(parkTag);
        emit UnparkQueued(_unparkQueue.length - _unparkQueueHead);
    }

    // ---------------------------------------------------------------- batched publishing

    /// @notice Permissionless. Publishes queued removals, dummy expirations, queued park tags,
    ///         and at least minPadding dummy commitments once batchInterval has elapsed.
    /// @dev Removals execute before insertions so callers compute sibling paths against the
    ///      pre-batch tree state. Only commitments recorded as dummies may be removed via
    ///      dummyRemovals; real parked tags can only exit through queueUnpark.
    function flushBatch(
        uint256[] calldata dummyInsertions,
        uint256[] calldata dummyRemovals,
        uint256[][] calldata unparkSiblings,
        uint256[][] calldata dummyRemovalSiblings
    ) external {
        if (block.timestamp < lastFlush + batchInterval) revert BatchNotDue();
        if (dummyInsertions.length < minPadding) revert InsufficientPadding();
        if (dummyInsertions.length > MAX_BATCH || dummyRemovals.length > MAX_BATCH) revert BatchTooLarge();
        if (dummyRemovals.length != dummyRemovalSiblings.length) revert LengthMismatch();

        uint256 oldRoot = semaphore.getMerkleTreeRoot(parkedGroupId);

        // 1. Remove queued real unparks (up to MAX_BATCH).
        uint256 unparkCount = _unparkQueue.length - _unparkQueueHead;
        if (unparkCount > MAX_BATCH) unparkCount = MAX_BATCH;
        if (unparkSiblings.length != unparkCount) revert LengthMismatch();

        for (uint256 i; i < unparkCount; i++) {
            uint256 tag = _unparkQueue[_unparkQueueHead + i];
            delete _unparkQueue[_unparkQueueHead + i];
            _unparkQueued[tag] = false;
            delete _parkedAt[tag];
            semaphore.removeMember(parkedGroupId, tag, unparkSiblings[i]);
            _activeCount--;
        }
        _unparkQueueHead += unparkCount;

        // 2. Remove expiring dummy commitments (never allowed to remove a real parked tag).
        for (uint256 i; i < dummyRemovals.length; i++) {
            uint256 d = dummyRemovals[i];
            if (!_isDummy[d]) revert NotDummy();
            delete _isDummy[d];
            semaphore.removeMember(parkedGroupId, d, dummyRemovalSiblings[i]);
            _activeCount--;
        }

        // 3. Gather queued real parks (up to MAX_BATCH) + dummy insertions and shuffle together.
        uint256 parkCount = _parkQueue.length - _parkQueueHead;
        if (parkCount > MAX_BATCH) parkCount = MAX_BATCH;

        uint256 totalInsert = parkCount + dummyInsertions.length;
        uint256[] memory batch = new uint256[](totalInsert);

        for (uint256 i; i < parkCount; i++) {
            uint256 tag = _parkQueue[_parkQueueHead + i];
            delete _parkQueue[_parkQueueHead + i];
            _parkQueued[tag] = false;
            _parkedAt[tag] = block.timestamp;
            batch[i] = tag;
        }
        _parkQueueHead += parkCount;

        for (uint256 i; i < dummyInsertions.length; i++) {
            uint256 d = dummyInsertions[i];
            _requireValidTag(d);
            if (_parkQueued[d] || _parkedAt[d] != 0 || _isDummy[d] || semaphore.hasMember(parkedGroupId, d)) {
                revert AlreadyParked();
            }
            _isDummy[d] = true;
            batch[parkCount + i] = d;
        }

        // Fisher-Yates shuffle to break ordering between real tags and dummy padding.
        uint256 seed = uint256(keccak256(abi.encode(block.prevrandao, block.timestamp, block.number, totalInsert)));
        for (uint256 i = totalInsert; i > 1; i--) {
            seed = uint256(keccak256(abi.encode(seed)));
            uint256 j = seed % i;
            (batch[i - 1], batch[j]) = (batch[j], batch[i - 1]);
        }

        semaphore.addMembers(parkedGroupId, batch);
        _activeCount += totalInsert;

        if (oldRoot != 0) rootRetiredAt[oldRoot] = block.timestamp;
        lastFlush = block.timestamp;

        uint256 newRoot = semaphore.getMerkleTreeRoot(parkedGroupId);
        emit BatchPublished(newRoot, sizeBand());
    }

    // ---------------------------------------------------------------- views

    function parkedRoot() external view returns (uint256) {
        return semaphore.getMerkleTreeRoot(parkedGroupId);
    }

    function isAcceptableRoot(uint256 r, uint256 window) external view returns (bool) {
        if (r == semaphore.getMerkleTreeRoot(parkedGroupId)) return true;
        if (r == 0) return false;
        uint256 at = rootRetiredAt[r];
        return at != 0 && block.timestamp <= at + window;
    }

    /// @notice Set size reported only in rounded bands of 100 (F-R.25.7(e)).
    function sizeBand() public view returns (uint256) {
        return (_activeCount / SIZE_BAND) * SIZE_BAND;
    }

    function pendingParkCount() external view returns (uint256) {
        return _parkQueue.length - _parkQueueHead;
    }

    function pendingUnparkCount() external view returns (uint256) {
        return _unparkQueue.length - _unparkQueueHead;
    }

    // ---------------------------------------------------------------- internal

    function _validateNewParkTag(uint256 parkTag) private view {
        _requireValidTag(parkTag);
        if (_parkQueued[parkTag]) revert AlreadyQueued();
        if (_parkedAt[parkTag] != 0 || _isDummy[parkTag] || semaphore.hasMember(parkedGroupId, parkTag)) {
            revert AlreadyParked();
        }
    }

    function _enqueuePark(uint256 parkTag) private {
        _parkQueued[parkTag] = true;
        _parkQueue.push(parkTag);
        emit ParkQueued(_parkQueue.length - _parkQueueHead);
    }

    function _requireValidTag(uint256 tag) private pure {
        if (tag == 0 || tag >= SNARK_SCALAR_FIELD) revert InvalidTag();
    }
}
