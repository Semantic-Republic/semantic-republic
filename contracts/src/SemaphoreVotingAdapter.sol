// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreFull} from "./interfaces/ISemaphoreFull.sol";
import {IVotingEngine} from "./interfaces/IVotingEngine.sol";
import {DistrictGroups} from "./DistrictGroups.sol";
import {HeartbeatGate} from "./HeartbeatGate.sol";
import {Roles} from "./Roles.sol";

/// @title SemaphoreVotingAdapter
/// @notice Direct Semaphore v4 voting engine implementing IVotingEngine alongside Token-MACI.
/// @dev Provides anonymous, per-poll unlinkable voting using existing Enrolled or Active heartbeat groups.
///      Does not claim receipt-freeness (isReceiptFree() returns false); use TokenMaciVotingEngine for
///      coercion-resistant polls. Keeps its own nullifier map per ADR-004.
contract SemaphoreVotingAdapter is IVotingEngine, Roles {
    bytes32 public constant ENGINE_ID = keccak256("SEMAPHORE_V4");

    uint8 public constant VOTE_AGAINST = 0;
    uint8 public constant VOTE_FOR = 1;
    uint8 public constant VOTE_ABSTAIN = 2;

    ISemaphoreFull public immutable semaphore;
    DistrictGroups public immutable groups;
    HeartbeatGate public immutable heartbeatGate;
    bytes32 public immutable domain;

    struct Poll {
        bytes32 districtId;
        bytes32 proposalHash;
        uint64 createdAt;
        uint64 votingDeadline;
        bool requireActiveHeartbeat;
        uint256 activeEpoch;
        uint256 forVotes;
        uint256 againstVotes;
        uint256 abstainVotes;
        bool finalized;
        bool exists;
    }

    mapping(bytes32 => Poll) private _polls;
    mapping(bytes32 => mapping(uint256 => bool)) public nullifierUsed;

    event PollCreated(
        bytes32 indexed pollId,
        bytes32 indexed districtId,
        bytes32 proposalHash,
        uint64 votingDeadline,
        bool requireActiveHeartbeat,
        uint256 activeEpoch
    );
    event VoteCast(bytes32 indexed pollId, uint256 nullifier, uint8 choice);
    event TallyFinalized(
        bytes32 indexed pollId,
        uint256 forVotes,
        uint256 againstVotes,
        uint256 abstainVotes,
        uint256 totalBallots,
        bytes32 tallyCommitment
    );

    error ZeroDomain();
    error ZeroPollId();
    error ZeroProposalHash();
    error PollAlreadyExists();
    error UnknownPoll();
    error InvalidDeadline();
    error VotingClosed();
    error VotingStillOpen();
    error AlreadyFinalized();
    error InvalidChoice();
    error WrongScope();
    error WrongMessage();
    error NullifierUsed();
    error InvalidProof();
    error HeartbeatGateNotConfigured();
    error InactiveEpoch();

    constructor(
        address governance_,
        ISemaphoreFull semaphore_,
        DistrictGroups groups_,
        HeartbeatGate heartbeatGate_,
        bytes32 domain_
    ) Roles(governance_) {
        if (address(semaphore_) == address(0) || address(groups_) == address(0)) {
            revert ZeroAddress();
        }
        if (domain_ == bytes32(0)) revert ZeroDomain();
        semaphore = semaphore_;
        groups = groups_;
        heartbeatGate = heartbeatGate_;
        domain = domain_;
    }

    /// @inheritdoc IVotingEngine
    function engineId() external pure returns (bytes32) {
        return ENGINE_ID;
    }

    /// @inheritdoc IVotingEngine
    function isReceiptFree() external pure returns (bool) {
        return false;
    }

    function createPoll(
        bytes32 pollId,
        bytes32 districtId,
        bytes32 proposalHash,
        uint64 votingDeadline,
        bool requireActiveHeartbeat,
        uint256 activeEpoch
    ) external onlyGovernance {
        if (pollId == bytes32(0)) revert ZeroPollId();
        if (proposalHash == bytes32(0)) revert ZeroProposalHash();
        if (_polls[pollId].exists) revert PollAlreadyExists();
        if (votingDeadline <= block.timestamp) revert InvalidDeadline();

        // Ensures the district exists.
        groups.groupOf(districtId);

        if (requireActiveHeartbeat) {
            if (address(heartbeatGate) == address(0)) revert HeartbeatGateNotConfigured();
            if (!heartbeatGate.isEpochActive(activeEpoch)) revert InactiveEpoch();
            heartbeatGate.activeGroupOf(districtId, activeEpoch);
        }

        _polls[pollId] = Poll({
            districtId: districtId,
            proposalHash: proposalHash,
            createdAt: uint64(block.timestamp),
            votingDeadline: votingDeadline,
            requireActiveHeartbeat: requireActiveHeartbeat,
            activeEpoch: activeEpoch,
            forVotes: 0,
            againstVotes: 0,
            abstainVotes: 0,
            finalized: false,
            exists: true
        });

        emit PollCreated(pollId, districtId, proposalHash, votingDeadline, requireActiveHeartbeat, activeEpoch);
    }

    function voteScopeOf(bytes32 pollId) public view returns (uint256) {
        return uint256(keccak256(abi.encode(domain, block.chainid, "SEMAPHORE_VOTE", pollId))) >> 8;
    }

    function voteMessageOf(bytes32 pollId, uint8 choice) public view returns (uint256) {
        return uint256(keccak256(abi.encode(domain, pollId, choice))) >> 8;
    }

    function castVote(bytes32 pollId, uint8 choice, ISemaphore.SemaphoreProof calldata proof) external {
        Poll storage p = _polls[pollId];
        if (!p.exists) revert UnknownPoll();
        if (block.timestamp > p.votingDeadline) revert VotingClosed();
        if (choice > VOTE_ABSTAIN) revert InvalidChoice();

        uint256 scope = voteScopeOf(pollId);
        if (proof.scope != scope) revert WrongScope();
        if (proof.message != voteMessageOf(pollId, choice)) revert WrongMessage();
        if (nullifierUsed[pollId][proof.nullifier]) revert NullifierUsed();

        uint256 gid = p.requireActiveHeartbeat
            ? heartbeatGate.activeGroupOf(p.districtId, p.activeEpoch)
            : groups.groupOf(p.districtId);

        if (!semaphore.verifyProof(gid, proof)) revert InvalidProof();

        nullifierUsed[pollId][proof.nullifier] = true;
        if (choice == VOTE_FOR) {
            p.forVotes += 1;
        } else if (choice == VOTE_AGAINST) {
            p.againstVotes += 1;
        } else {
            p.abstainVotes += 1;
        }

        emit VoteCast(pollId, proof.nullifier, choice);
    }

    function finalizePoll(bytes32 pollId) external {
        Poll storage p = _polls[pollId];
        if (!p.exists) revert UnknownPoll();
        if (block.timestamp <= p.votingDeadline) revert VotingStillOpen();
        if (p.finalized) revert AlreadyFinalized();

        p.finalized = true;
        uint256 total = p.forVotes + p.againstVotes + p.abstainVotes;
        bytes32 commitment = _tallyCommitment(pollId, p.forVotes, p.againstVotes, p.abstainVotes, total);
        emit TallyFinalized(pollId, p.forVotes, p.againstVotes, p.abstainVotes, total, commitment);
    }

    /// @inheritdoc IVotingEngine
    function getPollSummary(bytes32 pollId) external view returns (PollSummary memory) {
        Poll storage p = _polls[pollId];
        if (!p.exists) {
            return PollSummary({
                pollId: pollId,
                districtId: bytes32(0),
                proposalHash: bytes32(0),
                signupDeadline: 0,
                votingDeadline: 0,
                tallyDeadline: 0,
                state: PollState.None
            });
        }

        PollState st;
        if (p.finalized) {
            st = PollState.Finalized;
        } else if (block.timestamp <= p.votingDeadline) {
            st = PollState.Voting;
        } else {
            st = PollState.Processing;
        }

        return PollSummary({
            pollId: pollId,
            districtId: p.districtId,
            proposalHash: p.proposalHash,
            signupDeadline: p.votingDeadline,
            votingDeadline: p.votingDeadline,
            tallyDeadline: p.votingDeadline,
            state: st
        });
    }

    /// @inheritdoc IVotingEngine
    function getTally(bytes32 pollId) external view returns (TallyResult memory) {
        Poll storage p = _polls[pollId];
        if (!p.exists) revert UnknownPoll();
        uint256 total = p.forVotes + p.againstVotes + p.abstainVotes;
        bytes32 commitment =
            p.finalized ? _tallyCommitment(pollId, p.forVotes, p.againstVotes, p.abstainVotes, total) : bytes32(0);
        return TallyResult({
            forVotes: p.forVotes,
            againstVotes: p.againstVotes,
            abstainVotes: p.abstainVotes,
            totalBallots: total,
            tallyCommitment: commitment,
            finalized: p.finalized
        });
    }

    /// @inheritdoc IVotingEngine
    function isPollFinalized(bytes32 pollId) external view returns (bool) {
        return _polls[pollId].finalized;
    }

    function _tallyCommitment(
        bytes32 pollId,
        uint256 forVotes,
        uint256 againstVotes,
        uint256 abstainVotes,
        uint256 totalBallots
    ) private pure returns (bytes32) {
        return keccak256(abi.encode("SR_SEMAPHORE_TALLY", pollId, forVotes, againstVotes, abstainVotes, totalBallots));
    }
}
