// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Roles} from "./Roles.sol";
import {IEnrollmentVerifier} from "./interfaces/IEnrollmentVerifier.sol";
import {AttesterRegistry} from "./AttesterRegistry.sol";
import {UniquenessSet} from "./UniquenessSet.sol";
import {DistrictGroups} from "./DistrictGroups.sol";

/// @title EnrollmentGate
/// @notice Verifies enrollment proofs, consumes the DUN, and queues identity commitments for batched,
///         order-shuffled insertion into district groups (F-R.6.4, F-R.8(b); spec §4.3).
/// @dev Submissions arrive via relayers so the fee payer is not the citizen. No event carries the commitment;
///      only batch sizes and roots are emitted. Attester roots are accepted within a recent-root window.
contract EnrollmentGate is Roles {
    AttesterRegistry public immutable attesters;
    UniquenessSet public immutable uniqueness;
    DistrictGroups public immutable groups;

    IEnrollmentVerifier public verifier;
    uint256 public batchInterval;
    uint256 public constant MAX_BATCH = 256;

    uint256 public rootWindow;

    mapping(bytes32 => uint256[]) private _queue;
    /// @dev Index of the oldest entry not yet flushed, per district. Entries before it are flushed.
    mapping(bytes32 => uint256) private _queueHead;
    /// @dev districtId => identity commitment => waiting in that district's queue.
    mapping(bytes32 => mapping(uint256 => bool)) private _queued;
    mapping(bytes32 => uint256) public lastFlush;

    event Enrolled(bytes32 indexed districtId, uint256 queued);
    event BatchFlushed(bytes32 indexed districtId, uint256 count);
    event VerifierSet(address verifier);
    event ParamsSet(uint256 batchInterval, uint256 rootWindow);

    error InvalidProof();
    error StaleAttesterRoot();
    error BatchNotDue();
    error EmptyQueue();
    error NoVerifier();
    error ZeroCommitment();
    error CommitmentQueued();
    error CommitmentEnrolled();

    constructor(
        address governance_,
        AttesterRegistry attesters_,
        UniquenessSet uniqueness_,
        DistrictGroups groups_,
        uint256 batchInterval_,
        uint256 rootWindow_
    ) Roles(governance_) {
        attesters = attesters_;
        uniqueness = uniqueness_;
        groups = groups_;
        batchInterval = batchInterval_;
        rootWindow = rootWindow_;
    }

    function setVerifier(IEnrollmentVerifier v) external onlyGovernance {
        if (address(v) == address(0)) revert ZeroAddress();
        verifier = v;
        emit VerifierSet(address(v));
    }

    function setParams(uint256 batchInterval_, uint256 rootWindow_) external onlyGovernance {
        batchInterval = batchInterval_;
        rootWindow = rootWindow_;
        emit ParamsSet(batchInterval_, rootWindow_);
    }

    function isAcceptableAttesterRoot(uint256 r) public view returns (bool) {
        return attesters.isAcceptableRoot(r, rootWindow);
    }

    function enroll(IEnrollmentVerifier.EnrollmentSignals calldata s, bytes calldata proof) external {
        if (address(verifier) == address(0)) revert NoVerifier();
        if (!isAcceptableAttesterRoot(s.attesterRoot)) revert StaleAttesterRoot();
        if (!verifier.verify(s, proof)) revert InvalidProof();
        uint256 gid = groups.groupOf(s.districtId); // reverts on unknown district
        // A zero, repeated or already inserted commitment would make flushBatch revert and block the
        // district's queue, so it is refused here, before the DUN is consumed.
        uint256 c = s.identityCommitment;
        // A DUN that is already used is reported as a duplicate DUN, even if its commitment is also repeated.
        if (uniqueness.used(s.dun)) revert UniquenessSet.DuplicateDun();
        if (c == 0) revert ZeroCommitment();
        if (_queued[s.districtId][c]) revert CommitmentQueued();
        if (groups.semaphore().hasMember(gid, c)) revert CommitmentEnrolled();
        uniqueness.consume(s.dun);
        _queued[s.districtId][c] = true;
        _queue[s.districtId].push(c);
        emit Enrolled(s.districtId, _queue[s.districtId].length - _queueHead[s.districtId]);
    }

    function queued(bytes32 districtId) external view returns (uint256) {
        return _queue[districtId].length - _queueHead[districtId];
    }

    /// @notice Permissionless. Inserts up to MAX_BATCH queued commitments, oldest first, in shuffled order
    ///         once the interval passed.
    function flushBatch(bytes32 districtId) external {
        if (block.timestamp < lastFlush[districtId] + batchInterval) revert BatchNotDue();
        uint256[] storage q = _queue[districtId];
        uint256 head = _queueHead[districtId];
        uint256 n = q.length - head;
        if (n == 0) revert EmptyQueue();
        if (n > MAX_BATCH) n = MAX_BATCH;
        uint256[] memory batch = new uint256[](n);
        for (uint256 i; i < n; i++) {
            uint256 c = q[head + i];
            batch[i] = c;
            delete q[head + i];
            _queued[districtId][c] = false;
        }
        head += n;
        _queueHead[districtId] = head;
        // Fisher-Yates with block randomness: breaks the arrival order (timing links), not a security boundary.
        uint256 seed = uint256(keccak256(abi.encode(block.prevrandao, districtId, block.timestamp)));
        for (uint256 i = n; i > 1; i--) {
            seed = uint256(keccak256(abi.encode(seed)));
            uint256 j = seed % i;
            (batch[i - 1], batch[j]) = (batch[j], batch[i - 1]);
        }
        lastFlush[districtId] = block.timestamp;
        groups.insertBatch(districtId, batch);
        emit BatchFlushed(districtId, n);
    }
}
