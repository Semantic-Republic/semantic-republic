// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {SNARK_SCALAR_FIELD} from "@zk-kit/lean-imt.sol/Constants.sol";
import {InternalLeanIMT, LeanIMTData} from "@zk-kit/lean-imt.sol/InternalLeanIMT.sol";
import {PoseidonT3} from "poseidon-solidity/PoseidonT3.sol";
import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreFull} from "./interfaces/ISemaphoreFull.sol";
import {IVotingEngine} from "./interfaces/IVotingEngine.sol";
import {IMaciVerifier} from "./interfaces/IMaciVerifier.sol";
import {DistrictGroups} from "./DistrictGroups.sol";
import {HeartbeatGate} from "./HeartbeatGate.sol";
import {SafetyPause} from "./SafetyPause.sol";
import {Roles} from "./Roles.sol";

/// @title TokenMaciVotingEngine
/// @notice Swappable, receipt-free Token-MACI voting engine (Charter F-R.16, CS.5; Decision 5).
/// @dev Enforces anti-coercion and anti-bribery properties on-chain:
///      1. Eligible citizens register a fresh BabyJubjub voting key via a Semaphore v4 proof over
///         DistrictGroups (Enrolled) or HeartbeatGate (Active), never exposing voter identity.
///      2. Both vote payloads and key-change payloads are submitted as identical 10-word ciphertexts
///         encrypted to the coordinator / threshold committee public key and chained into an
///         immutable on-chain message accumulator. Observers and coercers cannot tell a vote from
///         a key-change, nor link messages to signups.
///      3. After voting closes, encrypted messages are processed in verified zero-knowledge batches
///         and finalized with a verified tally proof bound to the exact on-chain message root,
///         coordinator public key hash, and signup count.
///      4. If the coordinator stalls past tallyDeadline, anyone may mark the poll TimedOut so
///         governance cannot silently hang or accept late proofs.
contract TokenMaciVotingEngine is IVotingEngine, Roles {
    using InternalLeanIMT for LeanIMTData;

    bytes32 public constant ENGINE_ID = keccak256("TOKEN_MACI");
    uint256 public constant MESSAGE_WORDS = 10;

    ISemaphoreFull public immutable semaphore;
    DistrictGroups public immutable groups;
    HeartbeatGate public immutable heartbeatGate;
    SafetyPause public immutable safetyPause;
    bytes32 public immutable domain;

    IMaciVerifier public verifier;

    struct PollConfig {
        bytes32 pollId;
        bytes32 districtId;
        bytes32 proposalHash;
        uint256 coordinatorPubKeyX;
        uint256 coordinatorPubKeyY;
        uint64 signupDeadline;
        uint64 votingDeadline;
        uint64 tallyDeadline;
        bool requireActiveHeartbeat;
        uint256 activeEpoch;
    }

    struct PollData {
        bytes32 districtId;
        bytes32 proposalHash;
        uint256 coordinatorPubKeyX;
        uint256 coordinatorPubKeyY;
        uint256 coordinatorPubKeyHash;
        uint64 signupDeadline;
        uint64 votingDeadline;
        uint64 tallyDeadline;
        bool requireActiveHeartbeat;
        uint256 activeEpoch;
        uint256 signupCount;
        uint256 signupAccumulator;
        uint256 messageCount;
        uint256 messageRoot;
        uint256 currentStateRoot;
        uint256 processedMessages;
        uint256 batchesProcessed;
        uint256 forVotes;
        uint256 againstVotes;
        uint256 abstainVotes;
        uint256 totalBallots;
        bytes32 tallyCommitment;
        bool processingStarted;
        bool finalized;
        bool timedOut;
        bool exists;
    }

    mapping(bytes32 => PollData) private _polls;
    mapping(bytes32 => LeanIMTData) private _stateTrees;
    mapping(bytes32 => LeanIMTData) private _messageTrees;
    mapping(bytes32 => mapping(uint256 => bool)) public signupNullifierUsed;

    event VerifierSet(address indexed verifier);
    event PollCreated(
        bytes32 indexed pollId,
        bytes32 indexed districtId,
        bytes32 proposalHash,
        uint256 coordinatorPubKeyX,
        uint256 coordinatorPubKeyY,
        uint256 coordinatorPubKeyHash,
        uint64 signupDeadline,
        uint64 votingDeadline,
        uint64 tallyDeadline,
        bool requireActiveHeartbeat,
        uint256 activeEpoch
    );
    event VoterSignedUp(
        bytes32 indexed pollId,
        uint256 indexed stateIndex,
        uint256 voterPubKeyX,
        uint256 voterPubKeyY,
        uint256 signupAccumulator
    );
    event MessagePublished(
        bytes32 indexed pollId,
        uint256 indexed messageIndex,
        uint256 encPubKeyX,
        uint256 encPubKeyY,
        uint256[10] encMessage,
        uint256 messageRoot
    );
    event MessageBatchProcessed(
        bytes32 indexed pollId,
        uint256 indexed batchIndex,
        uint256 batchStartIndex,
        uint256 batchEndIndex,
        uint256 prevStateRoot,
        uint256 newStateRoot
    );
    event TallyFinalized(
        bytes32 indexed pollId,
        uint256 forVotes,
        uint256 againstVotes,
        uint256 abstainVotes,
        uint256 totalBallots,
        bytes32 tallyCommitment,
        uint256 finalStateRoot
    );
    event PollTimedOut(bytes32 indexed pollId, uint256 processedMessages, uint256 totalMessages, uint256 timedOutAt);

    error ZeroDomain();
    error NoVerifier();
    error ZeroPollId();
    error ZeroProposalHash();
    error PollAlreadyExists();
    error UnknownPoll();
    error InvalidKey();
    error InvalidSchedule();
    error HeartbeatGateNotConfigured();
    error InactiveEpoch();
    error PollSignupPaused();
    error SignupClosed();
    error VotingClosed();
    error VotingStillOpen();
    error TallyWindowExpired();
    error TallyDeadlineNotReached();
    error PollAlreadyFinalized();
    error PollAlreadyTimedOut();
    error WrongScope();
    error WrongMessage();
    error NullifierUsed();
    error InvalidProof();
    error FieldElementOutOfRange();
    error InvalidBatchRange();
    error InvalidSignalBinding();
    error MessagesNotFullyProcessed();
    error InvalidTallyTotals();
    error ZeroTallyCommitment();

    constructor(
        address governance_,
        ISemaphoreFull semaphore_,
        DistrictGroups groups_,
        HeartbeatGate heartbeatGate_,
        SafetyPause safetyPause_,
        IMaciVerifier verifier_,
        bytes32 domain_
    ) Roles(governance_) {
        if (address(semaphore_) == address(0) || address(groups_) == address(0)) revert ZeroAddress();
        if (domain_ == bytes32(0)) revert ZeroDomain();

        semaphore = semaphore_;
        groups = groups_;
        heartbeatGate = heartbeatGate_;
        safetyPause = safetyPause_;
        verifier = verifier_;
        domain = domain_;

        if (address(verifier_) != address(0)) {
            emit VerifierSet(address(verifier_));
        }
    }

    // ---------------------------------------------------------------- governance

    function setVerifier(IMaciVerifier verifier_) external onlyGovernance {
        if (address(verifier_) == address(0)) revert ZeroAddress();
        verifier = verifier_;
        emit VerifierSet(address(verifier_));
    }

    function createPoll(PollConfig calldata cfg) external onlyGovernance {
        if (cfg.pollId == bytes32(0)) revert ZeroPollId();
        if (cfg.proposalHash == bytes32(0)) revert ZeroProposalHash();
        if (_polls[cfg.pollId].exists) revert PollAlreadyExists();
        if (!_isValidPubKey(cfg.coordinatorPubKeyX, cfg.coordinatorPubKeyY)) revert InvalidKey();
        if (
            cfg.signupDeadline <= block.timestamp || cfg.votingDeadline <= cfg.signupDeadline
                || cfg.tallyDeadline <= cfg.votingDeadline
        ) {
            revert InvalidSchedule();
        }

        // Ensures the district exists.
        groups.groupOf(cfg.districtId);

        if (cfg.requireActiveHeartbeat) {
            if (address(heartbeatGate) == address(0)) revert HeartbeatGateNotConfigured();
            if (!heartbeatGate.isEpochActive(cfg.activeEpoch)) revert InactiveEpoch();
            heartbeatGate.activeGroupOf(cfg.districtId, cfg.activeEpoch);
        }

        uint256 coordHash = coordinatorPubKeyHashOf(cfg.coordinatorPubKeyX, cfg.coordinatorPubKeyY);
        uint256 initSignupAcc = 0;
        uint256 initMsgRoot = 0;

        _polls[cfg.pollId] = PollData({
            districtId: cfg.districtId,
            proposalHash: cfg.proposalHash,
            coordinatorPubKeyX: cfg.coordinatorPubKeyX,
            coordinatorPubKeyY: cfg.coordinatorPubKeyY,
            coordinatorPubKeyHash: coordHash,
            signupDeadline: cfg.signupDeadline,
            votingDeadline: cfg.votingDeadline,
            tallyDeadline: cfg.tallyDeadline,
            requireActiveHeartbeat: cfg.requireActiveHeartbeat,
            activeEpoch: cfg.activeEpoch,
            signupCount: 0,
            signupAccumulator: initSignupAcc,
            messageCount: 0,
            messageRoot: initMsgRoot,
            currentStateRoot: initSignupAcc,
            processedMessages: 0,
            batchesProcessed: 0,
            forVotes: 0,
            againstVotes: 0,
            abstainVotes: 0,
            totalBallots: 0,
            tallyCommitment: bytes32(0),
            processingStarted: false,
            finalized: false,
            timedOut: false,
            exists: true
        });

        emit PollCreated(
            cfg.pollId,
            cfg.districtId,
            cfg.proposalHash,
            cfg.coordinatorPubKeyX,
            cfg.coordinatorPubKeyY,
            coordHash,
            cfg.signupDeadline,
            cfg.votingDeadline,
            cfg.tallyDeadline,
            cfg.requireActiveHeartbeat,
            cfg.activeEpoch
        );
    }

    // ---------------------------------------------------------------- domain helpers

    /// @inheritdoc IVotingEngine
    function engineId() external pure returns (bytes32) {
        return ENGINE_ID;
    }

    /// @inheritdoc IVotingEngine
    function isReceiptFree() external pure returns (bool) {
        return true;
    }

    function coordinatorPubKeyHashOf(uint256 pubKeyX, uint256 pubKeyY) public pure returns (uint256) {
        return PoseidonT3.hash([pubKeyX, pubKeyY]);
    }

    function stateLeafOf(
        uint256 stateIndex,
        uint256 pubKeyX,
        uint256 pubKeyY,
        uint256 voteOption,
        uint256 voteWeight,
        uint256 nonce
    ) public pure returns (uint256) {
        uint256 idNonce = PoseidonT3.hash([stateIndex, nonce]);
        uint256 keyHash = PoseidonT3.hash([pubKeyX, pubKeyY]);
        uint256 voteHash = PoseidonT3.hash([voteOption, voteWeight]);
        return PoseidonT3.hash([PoseidonT3.hash([idNonce, keyHash]), voteHash]);
    }

    function messageLeafOf(
        uint256 messageIndex,
        uint256 encPubKeyX,
        uint256 encPubKeyY,
        uint256[10] calldata encMessage
    ) public pure returns (uint256) {
        uint256 pkHash = PoseidonT3.hash([encPubKeyX, encPubKeyY]);
        uint256 header = PoseidonT3.hash([messageIndex, pkHash]);
        return PoseidonT3.hash([header, _hashMessageWords(encMessage)]);
    }

    function _hashMessageWords(uint256[10] calldata encMessage) private pure returns (uint256) {
        uint256 q03 = PoseidonT3.hash(
            [PoseidonT3.hash([encMessage[0], encMessage[1]]), PoseidonT3.hash([encMessage[2], encMessage[3]])]
        );
        uint256 q47 = PoseidonT3.hash(
            [PoseidonT3.hash([encMessage[4], encMessage[5]]), PoseidonT3.hash([encMessage[6], encMessage[7]])]
        );
        return PoseidonT3.hash([PoseidonT3.hash([q03, q47]), PoseidonT3.hash([encMessage[8], encMessage[9]])]);
    }

    function signupScopeOf(bytes32 pollId) public view returns (uint256) {
        return uint256(keccak256(abi.encode(domain, block.chainid, "MACI_SIGNUP", pollId))) >> 8;
    }

    function signupMessageOf(uint256 voterPubKeyX, uint256 voterPubKeyY) public pure returns (uint256) {
        return uint256(keccak256(abi.encode(voterPubKeyX, voterPubKeyY))) >> 8;
    }

    // ---------------------------------------------------------------- signup & encrypted messages

    /// @notice Register an anonymous voter's initial BabyJubjub voting key for a poll.
    /// @dev Guarded by SafetyPause SCOPE_POLL_SIGNUP when configured (§10.4). Relayer-safe because
    ///      the voter's public key is bound inside the Semaphore proof's message field.
    function signup(
        bytes32 pollId,
        uint256 voterPubKeyX,
        uint256 voterPubKeyY,
        ISemaphore.SemaphoreProof calldata proof
    ) external returns (uint256 stateIndex) {
        if (address(safetyPause) != address(0) && safetyPause.isPaused(safetyPause.SCOPE_POLL_SIGNUP())) {
            revert PollSignupPaused();
        }

        PollData storage p = _polls[pollId];
        if (!p.exists) revert UnknownPoll();
        if (block.timestamp > p.signupDeadline) revert SignupClosed();
        if (!_isValidPubKey(voterPubKeyX, voterPubKeyY)) revert InvalidKey();

        uint256 scope = signupScopeOf(pollId);
        if (proof.scope != scope) revert WrongScope();
        if (proof.message != signupMessageOf(voterPubKeyX, voterPubKeyY)) revert WrongMessage();
        if (signupNullifierUsed[pollId][proof.nullifier]) revert NullifierUsed();

        uint256 gid = p.requireActiveHeartbeat
            ? heartbeatGate.activeGroupOf(p.districtId, p.activeEpoch)
            : groups.groupOf(p.districtId);

        if (!semaphore.verifyProof(gid, proof)) revert InvalidProof();

        signupNullifierUsed[pollId][proof.nullifier] = true;
        stateIndex = p.signupCount + 1;
        p.signupCount = stateIndex;

        uint256 leaf = stateLeafOf(stateIndex, voterPubKeyX, voterPubKeyY, 0, 0, 0);
        uint256 nextAcc = _stateTrees[pollId]._insert(leaf);
        p.signupAccumulator = nextAcc;
        p.currentStateRoot = nextAcc;

        emit VoterSignedUp(pollId, stateIndex, voterPubKeyX, voterPubKeyY, nextAcc);
    }

    /// @notice Enqueue an ECDH-encrypted vote or key-change message onto the poll's append-only accumulator.
    /// @dev Vote messages and key-change messages share the exact same format and on-chain path, preserving
    ///      receipt-freeness against coercion and bribery.
    function publishMessage(bytes32 pollId, uint256[10] calldata encMessage, uint256 encPubKeyX, uint256 encPubKeyY)
        external
        returns (uint256 messageIndex)
    {
        PollData storage p = _polls[pollId];
        if (!p.exists) revert UnknownPoll();
        if (block.timestamp > p.votingDeadline) revert VotingClosed();
        if (!_isValidPubKey(encPubKeyX, encPubKeyY)) revert InvalidKey();

        for (uint256 i; i < MESSAGE_WORDS; i++) {
            if (encMessage[i] >= SNARK_SCALAR_FIELD) revert FieldElementOutOfRange();
        }

        messageIndex = p.messageCount;
        p.messageCount = messageIndex + 1;

        uint256 msgLeaf = messageLeafOf(messageIndex, encPubKeyX, encPubKeyY, encMessage);
        uint256 nextRoot = _messageTrees[pollId]._insert(msgLeaf);
        p.messageRoot = nextRoot;

        emit MessagePublished(pollId, messageIndex, encPubKeyX, encPubKeyY, encMessage, nextRoot);
    }

    // ---------------------------------------------------------------- ZK batch processing & tally

    /// @notice Verify and commit a contiguous batch of decrypted messages via IMaciVerifier.
    function processMessages(IMaciVerifier.ProcessMessagesSignals calldata s, bytes calldata proof) external {
        if (address(verifier) == address(0)) revert NoVerifier();
        PollData storage p = _polls[s.pollId];
        if (!p.exists) revert UnknownPoll();
        if (p.finalized) revert PollAlreadyFinalized();
        if (p.timedOut) revert PollAlreadyTimedOut();
        if (block.timestamp <= p.votingDeadline) revert VotingStillOpen();
        if (block.timestamp > p.tallyDeadline) revert TallyWindowExpired();

        if (
            s.batchStartIndex != p.processedMessages || s.batchEndIndex <= s.batchStartIndex
                || s.batchEndIndex > p.messageCount
        ) {
            revert InvalidBatchRange();
        }
        if (
            s.coordinatorPubKeyHash != p.coordinatorPubKeyHash || s.messageRoot != p.messageRoot
                || s.prevStateRoot != p.currentStateRoot || s.totalSignups != p.signupCount
                || s.newStateRoot >= SNARK_SCALAR_FIELD
        ) {
            revert InvalidSignalBinding();
        }

        if (!verifier.verifyProcessMessages(s, proof)) revert InvalidProof();

        p.processingStarted = true;
        p.currentStateRoot = s.newStateRoot;
        p.processedMessages = s.batchEndIndex;
        uint256 batchIdx = p.batchesProcessed;
        p.batchesProcessed = batchIdx + 1;

        emit MessageBatchProcessed(
            s.pollId, batchIdx, s.batchStartIndex, s.batchEndIndex, s.prevStateRoot, s.newStateRoot
        );
    }

    /// @notice Verify and publish the final poll tally once all encrypted messages are processed.
    function finalizeTally(IMaciVerifier.TallySignals calldata s, bytes calldata proof) external {
        if (address(verifier) == address(0)) revert NoVerifier();
        PollData storage p = _polls[s.pollId];
        if (!p.exists) revert UnknownPoll();
        if (p.finalized) revert PollAlreadyFinalized();
        if (p.timedOut) revert PollAlreadyTimedOut();
        if (block.timestamp <= p.votingDeadline) revert VotingStillOpen();
        if (block.timestamp > p.tallyDeadline) revert TallyWindowExpired();
        if (p.processedMessages != p.messageCount) revert MessagesNotFullyProcessed();

        if (
            s.coordinatorPubKeyHash != p.coordinatorPubKeyHash || s.messageRoot != p.messageRoot
                || s.finalStateRoot != p.currentStateRoot
        ) {
            revert InvalidSignalBinding();
        }
        if (s.tallyCommitment == bytes32(0)) revert ZeroTallyCommitment();
        if (s.forVotes + s.againstVotes + s.abstainVotes != s.totalBallots || s.totalBallots > p.signupCount) {
            revert InvalidTallyTotals();
        }

        if (!verifier.verifyTally(s, proof)) revert InvalidProof();

        p.forVotes = s.forVotes;
        p.againstVotes = s.againstVotes;
        p.abstainVotes = s.abstainVotes;
        p.totalBallots = s.totalBallots;
        p.tallyCommitment = s.tallyCommitment;
        p.finalized = true;

        emit TallyFinalized(
            s.pollId, s.forVotes, s.againstVotes, s.abstainVotes, s.totalBallots, s.tallyCommitment, s.finalStateRoot
        );
    }

    /// @notice Permissionless liveness safety valve: marks an unfinalized poll TimedOut after tallyDeadline.
    function markTimedOut(bytes32 pollId) external {
        PollData storage p = _polls[pollId];
        if (!p.exists) revert UnknownPoll();
        if (p.finalized) revert PollAlreadyFinalized();
        if (p.timedOut) revert PollAlreadyTimedOut();
        if (block.timestamp <= p.tallyDeadline) revert TallyDeadlineNotReached();

        p.timedOut = true;
        emit PollTimedOut(pollId, p.processedMessages, p.messageCount, block.timestamp);
    }

    // ---------------------------------------------------------------- views

    /// @inheritdoc IVotingEngine
    function getPollSummary(bytes32 pollId) external view returns (PollSummary memory) {
        PollData storage p = _polls[pollId];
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

        return PollSummary({
            pollId: pollId,
            districtId: p.districtId,
            proposalHash: p.proposalHash,
            signupDeadline: p.signupDeadline,
            votingDeadline: p.votingDeadline,
            tallyDeadline: p.tallyDeadline,
            state: pollStateOf(pollId)
        });
    }

    function pollStateOf(bytes32 pollId) public view returns (PollState) {
        PollData storage p = _polls[pollId];
        if (!p.exists) return PollState.None;
        if (p.finalized) return PollState.Finalized;
        if (p.timedOut) return PollState.TimedOut;
        if (block.timestamp <= p.signupDeadline) return PollState.Open;
        if (block.timestamp <= p.votingDeadline) return PollState.Voting;
        if (block.timestamp <= p.tallyDeadline) return PollState.Processing;
        return PollState.TimedOut;
    }

    function getPollData(bytes32 pollId) external view returns (PollData memory) {
        PollData memory p = _polls[pollId];
        if (!p.exists) revert UnknownPoll();
        return p;
    }

    /// @inheritdoc IVotingEngine
    function getTally(bytes32 pollId) external view returns (TallyResult memory) {
        PollData storage p = _polls[pollId];
        if (!p.exists) revert UnknownPoll();
        return TallyResult({
            forVotes: p.forVotes,
            againstVotes: p.againstVotes,
            abstainVotes: p.abstainVotes,
            totalBallots: p.totalBallots,
            tallyCommitment: p.tallyCommitment,
            finalized: p.finalized
        });
    }

    /// @inheritdoc IVotingEngine
    function isPollFinalized(bytes32 pollId) external view returns (bool) {
        return _polls[pollId].finalized;
    }

    // ---------------------------------------------------------------- internal

    function _isValidPubKey(uint256 x, uint256 y) private pure returns (bool) {
        if (x == 0 && y == 0) return false;
        return x < SNARK_SCALAR_FIELD && y < SNARK_SCALAR_FIELD;
    }
}
