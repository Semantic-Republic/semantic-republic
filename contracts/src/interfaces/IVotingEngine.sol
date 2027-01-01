// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @title IVotingEngine
/// @notice Engine-agnostic interface for swappable civic voting engines (Decision 5; Charter F-R.16, CS.5).
/// @dev Allows governance and proposals to select between direct Semaphore voting, receipt-free Token-MACI,
///      or future post-quantum / lattice-homomorphic engines without changing citizen enrollment or heartbeat groups.
interface IVotingEngine {
    enum PollState {
        None,
        Open,
        Voting,
        Processing,
        Finalized,
        TimedOut
    }

    struct PollSummary {
        bytes32 pollId;
        bytes32 districtId;
        bytes32 proposalHash;
        uint64 signupDeadline;
        uint64 votingDeadline;
        uint64 tallyDeadline;
        PollState state;
    }

    struct TallyResult {
        uint256 forVotes;
        uint256 againstVotes;
        uint256 abstainVotes;
        uint256 totalBallots;
        bytes32 tallyCommitment;
        bool finalized;
    }

    /// @notice Stable identifier for this engine implementation (e.g., keccak256("TOKEN_MACI")).
    function engineId() external pure returns (bytes32);

    /// @notice True when the engine provides receipt-free coercion resistance (e.g., encrypted key-change MACI).
    function isReceiptFree() external pure returns (bool);

    /// @notice Returns high-level lifecycle metadata for a poll.
    function getPollSummary(bytes32 pollId) external view returns (PollSummary memory);

    /// @notice Returns the published tally for a poll.
    function getTally(bytes32 pollId) external view returns (TallyResult memory);

    /// @notice True iff the poll has finalized with a verified tally.
    function isPollFinalized(bytes32 pollId) external view returns (bool);
}
