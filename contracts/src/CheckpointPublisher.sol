// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Roles} from "./Roles.sol";

/// @title CheckpointPublisher
/// @notice Append-only on-chain anchor for Open Record Merkle checkpoints, core state roots,
///         and daily System Attestations (spec §4.10, §11.3, §11.4; open-record.md §5).
/// @dev Stores hashes only; no payloads and no value path. Each checkpoint must be co-signed by
///      at least threshold (default 3-of-5) distinct active checkpoint signers. On-chain ECDSA
///      signatures authorize publication while pqBundleHash commits to the full off-chain hybrid
///      post-quantum signature bundle (ML-DSA-65 + Ed25519 + SLH-DSA). Sequence numbers strictly
///      increase and Open Record tree sizes are monotonically non-decreasing. Monitoring helpers
///      inform only and never trigger automatic state changes (§11.3, §11.4).
contract CheckpointPublisher is Roles {
    uint256 public constant DEFAULT_THRESHOLD = 3;
    uint256 public constant MIN_THRESHOLD = 3;
    uint256 public constant DAILY_CADENCE = 1 days;

    uint256 internal constant SECP256K1_HALF_N = 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    struct CheckpointInput {
        uint64 treeSize;
        bytes32 openRecordRoot;
        bytes32 schemaSetHash;
        bytes32 groupsRoot;
        bytes32 nullifiersRoot;
        bytes32 revocationRoot;
        bytes32 parkedRoot;
        bytes32 poaLogHash;
        bytes32 conformanceStatusHash;
        bytes32 pqBundleHash;
        bool pausedAtCheckpoint;
    }

    struct CheckpointRecord {
        uint64 sequence;
        uint64 treeSize;
        uint64 publishedAt;
        bool pausedAtCheckpoint;
        bytes32 openRecordRoot;
        bytes32 schemaSetHash;
        bytes32 groupsRoot;
        bytes32 nullifiersRoot;
        bytes32 revocationRoot;
        bytes32 parkedRoot;
        bytes32 poaLogHash;
        bytes32 conformanceStatusHash;
        bytes32 pqBundleHash;
        bytes32 checkpointHash;
    }

    mapping(address => bool) public isSigner;
    uint256 public activeSignerCount;
    uint256 public threshold;

    uint64 public latestSequence;
    mapping(uint64 => CheckpointRecord) private _checkpoints;
    /// @notice Latest sequence anchored for a given Open Record treeSize (0 if none).
    mapping(uint64 => uint64) public sequenceByTreeSize;

    event SignerAdded(address indexed signer);
    event SignerRemoved(address indexed signer);
    event ThresholdSet(uint256 threshold);
    event CheckpointPublished(
        uint64 indexed sequence,
        uint64 indexed treeSize,
        bytes32 indexed checkpointHash,
        bytes32 openRecordRoot,
        bytes32 schemaSetHash,
        bytes32 conformanceStatusHash,
        bool pausedAtCheckpoint
    );

    error DuplicateSigner();
    error UnknownSigner();
    error InvalidThreshold();
    error ZeroHash();
    error NonMonotonicTreeSize();
    error InsufficientSignatures();
    error InvalidSignature();
    error UnknownCheckpoint();

    constructor(address governance_, address[] memory initialSigners, uint256 threshold_) Roles(governance_) {
        if (threshold_ < MIN_THRESHOLD || initialSigners.length < threshold_) {
            revert InvalidThreshold();
        }
        for (uint256 i; i < initialSigners.length; i++) {
            address s = initialSigners[i];
            if (s == address(0)) revert ZeroAddress();
            if (isSigner[s]) revert DuplicateSigner();
            isSigner[s] = true;
            activeSignerCount++;
            emit SignerAdded(s);
        }
        threshold = threshold_;
        emit ThresholdSet(threshold_);
    }

    // ---------------------------------------------------------------- governance

    function addSigner(address signer) external onlyGovernance {
        if (signer == address(0)) revert ZeroAddress();
        if (isSigner[signer]) revert DuplicateSigner();
        isSigner[signer] = true;
        activeSignerCount++;
        emit SignerAdded(signer);
    }

    function removeSigner(address signer) external onlyGovernance {
        if (!isSigner[signer]) revert UnknownSigner();
        if (activeSignerCount - 1 < threshold) revert InvalidThreshold();
        isSigner[signer] = false;
        activeSignerCount--;
        emit SignerRemoved(signer);
    }

    function setThreshold(uint256 newThreshold) external onlyGovernance {
        if (newThreshold < MIN_THRESHOLD || newThreshold > activeSignerCount) {
            revert InvalidThreshold();
        }
        threshold = newThreshold;
        emit ThresholdSet(newThreshold);
    }

    // ---------------------------------------------------------------- publishing

    /// @notice Domain-separated digest co-signed by at least threshold distinct checkpoint signers.
    function checkpointDigest(uint64 nextSequence, CheckpointInput calldata input) public view returns (bytes32) {
        bytes32 stateRootsHash = keccak256(
            abi.encode(input.groupsRoot, input.nullifiersRoot, input.revocationRoot, input.parkedRoot, input.poaLogHash)
        );
        return keccak256(
            abi.encode(
                "semantic-republic/open-record/checkpoint",
                block.chainid,
                address(this),
                nextSequence,
                input.treeSize,
                input.openRecordRoot,
                input.schemaSetHash,
                stateRootsHash,
                input.conformanceStatusHash,
                input.pqBundleHash,
                input.pausedAtCheckpoint
            )
        );
    }

    /// @notice Permissionless publication of a co-signed state-root checkpoint and System Attestation.
    function publish(CheckpointInput calldata input, bytes[] calldata signatures)
        external
        returns (uint64 sequence, bytes32 cHash)
    {
        if (
            input.openRecordRoot == bytes32(0) || input.schemaSetHash == bytes32(0)
                || input.conformanceStatusHash == bytes32(0) || input.pqBundleHash == bytes32(0)
        ) {
            revert ZeroHash();
        }

        if (latestSequence > 0) {
            CheckpointRecord storage prev = _checkpoints[latestSequence];
            if (input.treeSize < prev.treeSize) revert NonMonotonicTreeSize();
        }

        sequence = latestSequence + 1;
        cHash = checkpointDigest(sequence, input);
        _verifyQuorum(cHash, signatures);

        latestSequence = sequence;
        _checkpoints[sequence] = CheckpointRecord({
            sequence: sequence,
            treeSize: input.treeSize,
            publishedAt: uint64(block.timestamp),
            pausedAtCheckpoint: input.pausedAtCheckpoint,
            openRecordRoot: input.openRecordRoot,
            schemaSetHash: input.schemaSetHash,
            groupsRoot: input.groupsRoot,
            nullifiersRoot: input.nullifiersRoot,
            revocationRoot: input.revocationRoot,
            parkedRoot: input.parkedRoot,
            poaLogHash: input.poaLogHash,
            conformanceStatusHash: input.conformanceStatusHash,
            pqBundleHash: input.pqBundleHash,
            checkpointHash: cHash
        });
        sequenceByTreeSize[input.treeSize] = sequence;

        emit CheckpointPublished(
            sequence,
            input.treeSize,
            cHash,
            input.openRecordRoot,
            input.schemaSetHash,
            input.conformanceStatusHash,
            input.pausedAtCheckpoint
        );
    }

    // ---------------------------------------------------------------- views

    function getCheckpoint(uint64 sequence) external view returns (CheckpointRecord memory) {
        if (sequence == 0 || sequence > latestSequence) revert UnknownCheckpoint();
        return _checkpoints[sequence];
    }

    function latestCheckpoint() external view returns (CheckpointRecord memory) {
        if (latestSequence == 0) revert UnknownCheckpoint();
        return _checkpoints[latestSequence];
    }

    /// @notice Informational freshness indicator for public health dashboards (§11.3).
    function isDailyFresh() external view returns (bool) {
        if (latestSequence == 0) return false;
        return block.timestamp <= uint256(_checkpoints[latestSequence].publishedAt) + DAILY_CADENCE;
    }

    // ---------------------------------------------------------------- internal

    function _verifyQuorum(bytes32 digest, bytes[] calldata sigs) private view {
        uint256 n = sigs.length;
        if (n < threshold) revert InsufficientSignatures();

        address[] memory seen = new address[](n);
        for (uint256 i; i < n; i++) {
            address signer = _recover(digest, sigs[i]);
            if (!isSigner[signer]) revert UnknownSigner();
            for (uint256 j; j < i; j++) {
                if (seen[j] == signer) revert DuplicateSigner();
            }
            seen[i] = signer;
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
