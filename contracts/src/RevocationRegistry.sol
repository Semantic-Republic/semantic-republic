// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {SNARK_SCALAR_FIELD} from "@zk-kit/lean-imt.sol/Constants.sol";
import {ISemaphoreFull as ISemaphore} from "./interfaces/ISemaphoreFull.sol";
import {Roles} from "./Roles.sol";

/// @title RevocationRegistry
/// @notice Two-of-three Death Oracle match tracking, rebuttal window, sealing, and Review Jury
///         fraud revocation (Appendix F-R §F-R.13, §F-R.15; spec §4.7; Invariants 11, 16, 23).
/// @dev Revocation tags are Poseidon commitments computed in the wallet and never published unless
///      a match or jury decision occurs. Active suspensions, seals and fraud revocations are held
///      in a Semaphore-managed LeanIMT so heartbeat proofs can prove non-membership against a
///      recent root. No revocation moves or freezes any funds (Invariant 16).
contract RevocationRegistry is Roles {
    enum Status {
        None,
        SuspendedDeathMatch,
        Sealed,
        RevokedFraud
    }

    struct Record {
        Status status;
        uint64 suspendedAt;
        uint64 rebuttalDeadline;
        uint64 epoch;
        bytes32 reasonHash;
    }

    /// @dev Upper bound on ECDSA signature s to prevent malleability (secp256k1 half-order).
    uint256 private constant SECP256K1_HALF_N = 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    uint256 public constant DEFAULT_REBUTTAL_WINDOW = 30 days;

    ISemaphore public immutable semaphore;
    uint256 public immutable revGroupId;

    uint256 public rebuttalWindow;
    address public reviewJury;

    mapping(address => bool) public isOracle;
    uint256 public oracleCount;

    mapping(address => bool) public isRebuttalSigner;

    /// @notice Root of the active Death Oracle signing keys, verified by HeartbeatGate (spec §7.2).
    uint256 public oracleKeysRoot;
    mapping(uint256 => uint256) public oracleKeysRootRetiredAt;

    /// @notice Retired revocation-tree roots => timestamp retired.
    mapping(uint256 => uint256) public revRootRetiredAt;

    /// @notice Per-tag revocation record.
    mapping(uint256 => Record) public records;

    /// @notice Per-tag rebuttal nonce so an Attester rebuttal signature cannot be replayed.
    mapping(uint256 => uint256) public rebuttalNonce;

    /// @notice Count of currently sealed credentials in the memorial ledger (without identity).
    uint256 public sealedCount;

    event OracleAdded(address indexed oracle);
    event OracleRemoved(address indexed oracle);
    event OracleKeysRootUpdated(uint256 newRoot);
    event RebuttalSignerSet(address indexed signer, bool active);
    event ReviewJurySet(address indexed reviewJury);
    event RebuttalWindowSet(uint256 window);

    event DeathMatchSuspended(uint256 indexed revTag, uint64 epoch, uint64 rebuttalDeadline);
    event DeathMatchRebutted(uint256 indexed revTag, uint64 epoch);
    event CredentialSealed(uint256 indexed revTag, uint64 epoch);
    event FraudRevoked(uint256 indexed revTag, bytes32 reasonHash);
    event RevocationOverturned(uint256 indexed revTag, Status previousStatus, bytes32 reasonHash);

    error NotReviewJury();
    error InvalidRevTag();
    error OracleExists();
    error UnknownOracle();
    error InvalidSignature();
    error NotOracle();
    error DuplicateOracle();
    error NotRebuttalSigner();
    error BadTransition();
    error RebuttalWindowOpen();
    error RebuttalWindowClosed();
    error InvalidWindow();
    error ReasonRequired();
    error ZeroRoot();

    modifier onlyReviewJury() {
        if (msg.sender != reviewJury) revert NotReviewJury();
        _;
    }

    constructor(address governance_, ISemaphore semaphore_) Roles(governance_) {
        if (address(semaphore_) == address(0)) revert ZeroAddress();
        semaphore = semaphore_;
        revGroupId = semaphore_.createGroup(address(this));
        rebuttalWindow = DEFAULT_REBUTTAL_WINDOW;
    }

    // ---------------------------------------------------------------- governance

    function addOracle(address oracle) external onlyGovernance {
        if (oracle == address(0)) revert ZeroAddress();
        if (isOracle[oracle]) revert OracleExists();
        isOracle[oracle] = true;
        oracleCount++;
        emit OracleAdded(oracle);
    }

    function removeOracle(address oracle) external onlyGovernance {
        if (!isOracle[oracle]) revert UnknownOracle();
        isOracle[oracle] = false;
        oracleCount--;
        emit OracleRemoved(oracle);
    }

    function setOracleKeysRoot(uint256 newRoot) external onlyGovernance {
        if (newRoot == 0) revert ZeroRoot();
        uint256 old = oracleKeysRoot;
        if (old != 0 && old != newRoot) {
            oracleKeysRootRetiredAt[old] = block.timestamp;
        }
        oracleKeysRoot = newRoot;
        emit OracleKeysRootUpdated(newRoot);
    }

    function setRebuttalSigner(address signer, bool active) external onlyGovernance {
        if (signer == address(0)) revert ZeroAddress();
        isRebuttalSigner[signer] = active;
        emit RebuttalSignerSet(signer, active);
    }

    function setReviewJury(address jury) external onlyGovernance {
        if (jury == address(0)) revert ZeroAddress();
        reviewJury = jury;
        emit ReviewJurySet(jury);
    }

    function setRebuttalWindow(uint256 window) external onlyGovernance {
        if (window == 0) revert InvalidWindow();
        rebuttalWindow = window;
        emit RebuttalWindowSet(window);
    }

    // ---------------------------------------------------------------- lifecycle

    /// @notice Submit a 2-of-3 Death Oracle match. Enters SuspendedDeathMatch with a 30-day
    ///         rebuttal window and adds the tag to the revocation tree immediately.
    ///         A single oracle match has no on-chain effect (F-R.13(e)).
    function submitDeathMatch(uint256 revTag, uint64 epoch, bytes calldata sig1, bytes calldata sig2) external {
        _requireValidTag(revTag);
        if (records[revTag].status != Status.None) revert BadTransition();

        bytes32 digest = deathMatchDigest(revTag, epoch);
        address signer1 = _recover(digest, sig1);
        address signer2 = _recover(digest, sig2);
        if (!isOracle[signer1] || !isOracle[signer2]) revert NotOracle();
        if (signer1 == signer2) revert DuplicateOracle();

        uint64 deadline = uint64(block.timestamp + rebuttalWindow);
        records[revTag] = Record({
            status: Status.SuspendedDeathMatch,
            suspendedAt: uint64(block.timestamp),
            rebuttalDeadline: deadline,
            epoch: epoch,
            reasonHash: bytes32(0)
        });

        _insertTag(revTag);
        emit DeathMatchSuspended(revTag, epoch, deadline);
    }

    /// @notice Rebut a death match within the rebuttal window using an Attester Tier-4 signature.
    ///         Clears the tag, removes it from the revocation tree, and records the false match.
    function rebut(uint256 revTag, bytes calldata attesterSig, uint256[] calldata siblings) external {
        Record storage rec = records[revTag];
        if (rec.status != Status.SuspendedDeathMatch) revert BadTransition();
        if (block.timestamp > rec.rebuttalDeadline) revert RebuttalWindowClosed();

        uint256 nonce = rebuttalNonce[revTag];
        address signer = _recover(rebuttalDigest(revTag, nonce), attesterSig);
        if (!isRebuttalSigner[signer]) revert NotRebuttalSigner();

        rebuttalNonce[revTag] = nonce + 1;
        uint64 matchEpoch = rec.epoch;
        delete records[revTag];

        _removeTag(revTag, siblings);
        emit DeathMatchRebutted(revTag, matchEpoch);
    }

    /// @notice Permissionless. Seals a suspended death match after the rebuttal deadline passes.
    ///         The tag remains in the revocation tree and is counted in the memorial ledger.
    function seal(uint256 revTag) external {
        Record storage rec = records[revTag];
        if (rec.status != Status.SuspendedDeathMatch) revert BadTransition();
        if (block.timestamp <= rec.rebuttalDeadline) revert RebuttalWindowOpen();

        rec.status = Status.Sealed;
        sealedCount++;
        emit CredentialSealed(revTag, rec.epoch);
    }

    /// @notice Fraud revocation executed by the Review Jury result contract (F-R.15; spec §4.7).
    function revokeForFraud(uint256 revTag, bytes32 reasonHash) external onlyReviewJury {
        _requireValidTag(revTag);
        if (reasonHash == bytes32(0)) revert ReasonRequired();

        Status prev = records[revTag].status;
        if (prev == Status.Sealed || prev == Status.RevokedFraud) revert BadTransition();

        records[revTag] = Record({
            status: Status.RevokedFraud,
            suspendedAt: uint64(block.timestamp),
            rebuttalDeadline: 0,
            epoch: 0,
            reasonHash: reasonHash
        });

        if (prev == Status.None) {
            _insertTag(revTag);
        }
        emit FraudRevoked(revTag, reasonHash);
    }

    /// @notice Overturn a suspension, seal, or fraud revocation on Review Jury appeal (F-R.13(e), F-R.15(a)).
    function overturnByJury(uint256 revTag, bytes32 reasonHash, uint256[] calldata siblings) external onlyReviewJury {
        if (reasonHash == bytes32(0)) revert ReasonRequired();
        Status prev = records[revTag].status;
        if (prev == Status.None) revert BadTransition();

        if (prev == Status.Sealed) {
            sealedCount--;
        }
        delete records[revTag];

        _removeTag(revTag, siblings);
        emit RevocationOverturned(revTag, prev, reasonHash);
    }

    // ---------------------------------------------------------------- views

    function deathMatchDigest(uint256 revTag, uint64 epoch) public view returns (bytes32) {
        bytes32 structHash = keccak256(abi.encode("SR_DEATH_MATCH", block.chainid, address(this), revTag, epoch));
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", structHash));
    }

    function rebuttalDigest(uint256 revTag, uint256 nonce) public view returns (bytes32) {
        bytes32 structHash = keccak256(abi.encode("SR_DEATH_REBUT", block.chainid, address(this), revTag, nonce));
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", structHash));
    }

    function statusOf(uint256 revTag) external view returns (Status) {
        return records[revTag].status;
    }

    function isRevokedOrSuspended(uint256 revTag) external view returns (bool) {
        return records[revTag].status != Status.None;
    }

    function revRoot() external view returns (uint256) {
        return semaphore.getMerkleTreeRoot(revGroupId);
    }

    function isAcceptableRevRoot(uint256 r, uint256 window) external view returns (bool) {
        if (r == semaphore.getMerkleTreeRoot(revGroupId)) return true;
        if (r == 0) return false;
        uint256 at = revRootRetiredAt[r];
        return at != 0 && block.timestamp <= at + window;
    }

    function isAcceptableOracleKeysRoot(uint256 r, uint256 window) external view returns (bool) {
        if (r == 0) return false;
        if (r == oracleKeysRoot) return true;
        uint256 at = oracleKeysRootRetiredAt[r];
        return at != 0 && block.timestamp <= at + window;
    }

    // ---------------------------------------------------------------- internal

    function _insertTag(uint256 revTag) private {
        uint256 old = semaphore.getMerkleTreeRoot(revGroupId);
        semaphore.addMember(revGroupId, revTag);
        if (old != 0) revRootRetiredAt[old] = block.timestamp;
    }

    function _removeTag(uint256 revTag, uint256[] calldata siblings) private {
        uint256 old = semaphore.getMerkleTreeRoot(revGroupId);
        semaphore.removeMember(revGroupId, revTag, siblings);
        if (old != 0) revRootRetiredAt[old] = block.timestamp;
    }

    function _requireValidTag(uint256 revTag) private pure {
        if (revTag == 0 || revTag >= SNARK_SCALAR_FIELD) revert InvalidRevTag();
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
