// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @title IMaciVerifier
/// @notice Pluggable verifier interface for receipt-free Token-MACI batch message processing and tally proofs.
/// @dev Implementations may verify BN254 Groth16 proofs or post-quantum STARK proofs over the same public signals.
interface IMaciVerifier {
    struct ProcessMessagesSignals {
        bytes32 pollId;
        uint256 coordinatorPubKeyHash;
        uint256 messageRoot;
        uint256 prevStateRoot;
        uint256 newStateRoot;
        uint256 batchStartIndex;
        uint256 batchEndIndex;
        uint256 totalSignups;
    }

    struct TallySignals {
        bytes32 pollId;
        uint256 coordinatorPubKeyHash;
        uint256 messageRoot;
        uint256 finalStateRoot;
        uint256 forVotes;
        uint256 againstVotes;
        uint256 abstainVotes;
        uint256 totalBallots;
        bytes32 tallyCommitment;
    }

    /// @notice Verify a zero-knowledge proof that a contiguous batch of encrypted messages transitions
    ///         prevStateRoot to newStateRoot under coordinatorPubKeyHash and messageRoot.
    function verifyProcessMessages(ProcessMessagesSignals calldata s, bytes calldata proof) external view returns (bool);

    /// @notice Verify a zero-knowledge proof that the published tally counts and commitment follow
    ///         directly from finalStateRoot, messageRoot, and coordinatorPubKeyHash.
    function verifyTally(TallySignals calldata s, bytes calldata proof) external view returns (bool);
}
