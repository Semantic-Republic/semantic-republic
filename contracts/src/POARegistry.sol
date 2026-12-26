// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Roles} from "./Roles.sol";

/// @notice Minimal registrar hook on ParkedSet (F-R.24.7(b), F-R.25.3).
interface IParkedSetRegistrar {
    function queueParkByRegistrar(uint256 parkTag) external;
}

/// @title POARegistry
/// @notice Registry and append-only Audit Log for Public Office Accounts (Appendix F-R §F-R.24;
///         spec §4.9; Invariants 5, 12, 13, 21, 22).
/// @dev POAs are the only named accounts in the system. Every registration requires verification
///      statements signed by at least two distinct authorized verifiers. Staff delegates hold
///      scoped, expiring keys separate from any Freeholder credential and cannot sign pledges,
///      delegate changes, or capacity policy. Every action appends to an immutable, hash-chained
///      Audit Log; edits and deletions are new entries referencing an earlier sequence number.
///      Optional ParkedSet forwarding never stores or emits the park tag. No value path exists.
contract POARegistry is Roles {
    uint256 public constant MIN_VERIFIERS = 2;
    uint256 internal constant SECP256K1_HALF_N = 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    // Delegate scope bitmask constants (F-R.24.6).
    uint256 public constant SCOPE_POST = 1 << 0;
    uint256 public constant SCOPE_REPLY = 1 << 1;
    uint256 public constant SCOPE_EDIT = 1 << 2;
    uint256 public constant SCOPE_TOMBSTONE = 1 << 3;
    uint256 public constant ALL_DELEGATE_SCOPES = SCOPE_POST | SCOPE_REPLY | SCOPE_EDIT | SCOPE_TOMBSTONE;

    enum Status {
        None,
        Active,
        Suspended,
        Archived
    }

    enum AuditKind {
        Registered,
        Pledge,
        PledgeEdit,
        PledgeWithdraw,
        CapacityPolicy,
        DelegateAdded,
        DelegateRevoked,
        Post,
        Reply,
        Edit,
        Tombstone,
        KeyRotated,
        StatusChanged
    }

    struct RegistrationInput {
        bytes32 poaId;
        string name;
        string office;
        string jurisdiction;
        bytes32 filingRef;
        uint64 termStart;
        uint64 termEnd;
        address principalKey;
    }

    struct POARecord {
        bytes32 poaId;
        string name;
        string office;
        string jurisdiction;
        bytes32 filingRef;
        uint64 termStart;
        uint64 termEnd;
        address principalKey;
        Status status;
        uint64 registeredAt;
        uint256 verifierCount;
    }

    struct DelegateRecord {
        uint256 scopeMask;
        uint64 expiresAt;
        bool revoked;
        bytes32 roleHash;
    }

    struct AuditEntry {
        uint64 seq;
        AuditKind kind;
        address actor;
        bytes32 contentHash;
        uint64 refSeq;
        uint64 timestamp;
        bytes32 entryHash;
    }

    /// @notice Optional ParkedSet contract notified when a POA supplies a park tag on onboarding.
    IParkedSetRegistrar public parkedSet;

    /// @notice Authorized independent POA verifiers (Attesters / Office Oracles, F-R.24.3).
    mapping(address => bool) public isVerifier;
    uint256 public activeVerifierCount;

    /// @notice Public Office Account records keyed by poaId.
    mapping(bytes32 => POARecord) private _records;
    /// @notice Verifier addresses recorded for each POA.
    mapping(bytes32 => address[]) private _poaVerifiers;
    /// @notice Verification statement hashes recorded for each POA.
    mapping(bytes32 => bytes32[]) private _poaStatements;
    /// @notice Staff delegates per POA: poaId => delegateKey => DelegateRecord.
    mapping(bytes32 => mapping(address => DelegateRecord)) private _delegates;
    /// @notice Append-only Audit Log per POA (1-indexed via seq = index + 1).
    mapping(bytes32 => AuditEntry[]) private _auditLog;
    /// @notice Rolling hash of each POA's Audit Log.
    mapping(bytes32 => bytes32) public auditHead;

    /// @notice Global rolling hash across all POA Audit Log entries for checkpoint anchoring (§11.4).
    bytes32 public globalAuditHash;
    uint256 public totalAuditEntries;
    uint256 public totalAccounts;

    event VerifierAdded(address indexed verifier);
    event VerifierRemoved(address indexed verifier);
    event ParkedSetConfigured(address indexed parkedSet);
    event POARegistered(bytes32 indexed poaId, address indexed principalKey, bytes32 filingRef, uint256 verifierCount);
    event PrincipalKeyRotated(bytes32 indexed poaId, address indexed oldKey, address indexed newKey);
    event POAStatusChanged(bytes32 indexed poaId, Status oldStatus, Status newStatus, bytes32 reasonHash);
    event DelegateRegistered(
        bytes32 indexed poaId, address indexed delegateKey, uint256 scopeMask, uint64 expiresAt, bytes32 roleHash
    );
    event DelegateRevoked(bytes32 indexed poaId, address indexed delegateKey, bytes32 reasonHash);
    event AuditAppended(
        bytes32 indexed poaId,
        uint64 indexed seq,
        AuditKind kind,
        address indexed actor,
        bytes32 contentHash,
        uint64 refSeq,
        bytes32 entryHash
    );

    error AlreadyRegistered();
    error NotRegistered();
    error NotActive();
    error NotPrincipal();
    error NotActiveDelegate();
    error InvalidInput();
    error InvalidStatusTransition();
    error InsufficientVerifiers();
    error UnknownVerifier();
    error DuplicateVerifier();
    error InvalidSignature();
    error InvalidScope();
    error InvalidExpiry();
    error InvalidRefSeq();
    error DelegateCannotPerformAction();
    error ParkedSetNotConfigured();

    constructor(address governance_, address[] memory initialVerifiers, IParkedSetRegistrar parkedSet_)
        Roles(governance_)
    {
        if (initialVerifiers.length < MIN_VERIFIERS) revert InsufficientVerifiers();
        for (uint256 i; i < initialVerifiers.length; i++) {
            address v = initialVerifiers[i];
            if (v == address(0)) revert ZeroAddress();
            if (isVerifier[v]) revert DuplicateVerifier();
            isVerifier[v] = true;
            activeVerifierCount++;
            emit VerifierAdded(v);
        }
        if (address(parkedSet_) != address(0)) {
            parkedSet = parkedSet_;
            emit ParkedSetConfigured(address(parkedSet_));
        }
    }

    // ---------------------------------------------------------------- governance

    function addVerifier(address verifier) external onlyGovernance {
        if (verifier == address(0)) revert ZeroAddress();
        if (isVerifier[verifier]) revert DuplicateVerifier();
        isVerifier[verifier] = true;
        activeVerifierCount++;
        emit VerifierAdded(verifier);
    }

    function removeVerifier(address verifier) external onlyGovernance {
        if (!isVerifier[verifier]) revert UnknownVerifier();
        if (activeVerifierCount <= MIN_VERIFIERS) revert InsufficientVerifiers();
        isVerifier[verifier] = false;
        activeVerifierCount--;
        emit VerifierRemoved(verifier);
    }

    function setParkedSet(IParkedSetRegistrar parkedSet_) external onlyGovernance {
        if (address(parkedSet_) == address(0)) revert ZeroAddress();
        parkedSet = parkedSet_;
        emit ParkedSetConfigured(address(parkedSet_));
    }

    /// @notice Update POA lifecycle status (Active, Suspended, Archived). Archived is terminal;
    ///         records and Audit Logs survive archiving (F-R.24.8).
    function setStatus(bytes32 poaId, Status newStatus, bytes32 reasonHash) external onlyGovernance {
        POARecord storage rec = _records[poaId];
        if (rec.status == Status.None) revert NotRegistered();
        if (newStatus == Status.None || newStatus == rec.status || rec.status == Status.Archived) {
            revert InvalidStatusTransition();
        }
        if (reasonHash == bytes32(0)) revert InvalidInput();

        Status oldStatus = rec.status;
        rec.status = newStatus;
        emit POAStatusChanged(poaId, oldStatus, newStatus, reasonHash);
        _appendAudit(poaId, AuditKind.StatusChanged, msg.sender, reasonHash, 0);
    }

    // ---------------------------------------------------------------- registration

    /// @notice Digest that each independent verifier must sign for a POA registration.
    function registrationDigest(RegistrationInput calldata input, bytes32 statementHash) public view returns (bytes32) {
        bytes32 metaHash = keccak256(
            abi.encode(
                keccak256(bytes(input.name)),
                keccak256(bytes(input.office)),
                keccak256(bytes(input.jurisdiction)),
                input.filingRef,
                input.termStart,
                input.termEnd
            )
        );
        return keccak256(
            abi.encode(
                "SR_POA_REGISTER",
                block.chainid,
                address(this),
                input.poaId,
                metaHash,
                input.principalKey,
                statementHash
            )
        );
    }

    /// @notice Register a named Public Office Account with at least two independent verifier
    ///         statements (F-R.24.3, Invariant 5). If parkTag is non-zero, forwards it to
    ///         ParkedSet.queueParkByRegistrar without storing or emitting the tag anywhere here.
    function registerPOA(
        RegistrationInput calldata input,
        bytes32[] calldata statementHashes,
        bytes[] calldata signatures,
        uint256 parkTag
    ) external {
        if (input.poaId == bytes32(0) || input.filingRef == bytes32(0)) {
            revert InvalidInput();
        }
        if (input.principalKey == address(0)) revert ZeroAddress();
        if (bytes(input.name).length == 0 || bytes(input.office).length == 0 || bytes(input.jurisdiction).length == 0) {
            revert InvalidInput();
        }
        if (input.termEnd != 0 && input.termEnd < input.termStart) revert InvalidInput();
        if (_records[input.poaId].status != Status.None) revert AlreadyRegistered();

        uint256 n = statementHashes.length;
        if (n < MIN_VERIFIERS || n != signatures.length) revert InsufficientVerifiers();

        address[] memory seen = new address[](n);
        for (uint256 i; i < n; i++) {
            bytes32 stmt = statementHashes[i];
            if (stmt == bytes32(0)) revert InvalidInput();
            address signer = _recover(registrationDigest(input, stmt), signatures[i]);
            if (!isVerifier[signer]) revert UnknownVerifier();
            for (uint256 j; j < i; j++) {
                if (seen[j] == signer) revert DuplicateVerifier();
            }
            seen[i] = signer;
            _poaVerifiers[input.poaId].push(signer);
            _poaStatements[input.poaId].push(stmt);
        }

        _records[input.poaId] = POARecord({
            poaId: input.poaId,
            name: input.name,
            office: input.office,
            jurisdiction: input.jurisdiction,
            filingRef: input.filingRef,
            termStart: input.termStart,
            termEnd: input.termEnd,
            principalKey: input.principalKey,
            status: Status.Active,
            registeredAt: uint64(block.timestamp),
            verifierCount: n
        });
        totalAccounts++;

        emit POARegistered(input.poaId, input.principalKey, input.filingRef, n);
        _appendAudit(input.poaId, AuditKind.Registered, input.principalKey, input.filingRef, 0);

        // Optional registrar parking hook: forward only, never store or emit parkTag (F-R.25.3(b)).
        if (parkTag != 0) {
            if (address(parkedSet) == address(0)) revert ParkedSetNotConfigured();
            parkedSet.queueParkByRegistrar(parkTag);
        }
    }

    // ---------------------------------------------------------------- principal actions

    /// @notice Rotate the principal signing key. Only the current principal may rotate.
    function rotatePrincipalKey(bytes32 poaId, address newKey) external {
        POARecord storage rec = _requirePrincipal(poaId);
        if (newKey == address(0)) revert ZeroAddress();
        if (newKey == rec.principalKey) revert InvalidInput();

        address oldKey = rec.principalKey;
        rec.principalKey = newKey;
        emit PrincipalKeyRotated(poaId, oldKey, newKey);
        _appendAudit(poaId, AuditKind.KeyRotated, oldKey, bytes32(uint256(uint160(newKey))), 0);
    }

    /// @notice Register or update a staff delegate with an explicit scope bitmask and expiry (F-R.24.6).
    function registerDelegate(bytes32 poaId, address delegateKey, uint256 scopeMask, uint64 expiresAt, bytes32 roleHash)
        external
    {
        POARecord storage rec = _requirePrincipal(poaId);
        if (delegateKey == address(0)) revert ZeroAddress();
        if (delegateKey == rec.principalKey || roleHash == bytes32(0)) revert InvalidInput();
        if (scopeMask == 0 || (scopeMask & ~ALL_DELEGATE_SCOPES) != 0) revert InvalidScope();
        if (expiresAt <= block.timestamp) revert InvalidExpiry();

        _delegates[poaId][delegateKey] =
            DelegateRecord({scopeMask: scopeMask, expiresAt: expiresAt, revoked: false, roleHash: roleHash});

        emit DelegateRegistered(poaId, delegateKey, scopeMask, expiresAt, roleHash);
        bytes32 summary = keccak256(abi.encode(delegateKey, scopeMask, expiresAt, roleHash));
        _appendAudit(poaId, AuditKind.DelegateAdded, msg.sender, summary, 0);
    }

    /// @notice Revoke a staff delegate immediately (F-R.24.6).
    function revokeDelegate(bytes32 poaId, address delegateKey, bytes32 reasonHash) external {
        _requirePrincipal(poaId);
        DelegateRecord storage del = _delegates[poaId][delegateKey];
        if (del.scopeMask == 0 || del.revoked) revert NotActiveDelegate();
        if (reasonHash == bytes32(0)) revert InvalidInput();

        del.revoked = true;
        emit DelegateRevoked(poaId, delegateKey, reasonHash);
        _appendAudit(poaId, AuditKind.DelegateRevoked, msg.sender, keccak256(abi.encode(delegateKey, reasonHash)), 0);
    }

    /// @notice Record a principal-signed action in the append-only Audit Log (F-R.24.5, Invariant 21).
    ///         Pledges, pledge edits/withdrawals, and capacity policy require the principal key.
    function recordPrincipalAction(bytes32 poaId, AuditKind kind, bytes32 contentHash, uint64 refSeq)
        external
        returns (uint64 seq)
    {
        _requirePrincipal(poaId);
        if (
            kind != AuditKind.Pledge && kind != AuditKind.PledgeEdit && kind != AuditKind.PledgeWithdraw
                && kind != AuditKind.CapacityPolicy && kind != AuditKind.Post && kind != AuditKind.Reply
                && kind != AuditKind.Edit && kind != AuditKind.Tombstone
        ) {
            revert InvalidInput();
        }
        return _appendContentAction(poaId, kind, msg.sender, contentHash, refSeq);
    }

    // ---------------------------------------------------------------- delegate actions

    /// @notice Record a staff-delegate action in the append-only Audit Log (F-R.24.6, Invariant 21).
    ///         Delegates may only post, reply, edit, or tombstone according to their scope bitmask.
    ///         Pledges, delegate changes, and capacity policy are always rejected here.
    function recordDelegateAction(bytes32 poaId, AuditKind kind, bytes32 contentHash, uint64 refSeq)
        external
        returns (uint64 seq)
    {
        POARecord storage rec = _records[poaId];
        if (rec.status == Status.None) revert NotRegistered();
        if (rec.status != Status.Active) revert NotActive();

        uint256 requiredScope;
        if (kind == AuditKind.Post) requiredScope = SCOPE_POST;
        else if (kind == AuditKind.Reply) requiredScope = SCOPE_REPLY;
        else if (kind == AuditKind.Edit) requiredScope = SCOPE_EDIT;
        else if (kind == AuditKind.Tombstone) requiredScope = SCOPE_TOMBSTONE;
        else revert DelegateCannotPerformAction();

        if (!isActiveDelegate(poaId, msg.sender, requiredScope)) revert NotActiveDelegate();
        return _appendContentAction(poaId, kind, msg.sender, contentHash, refSeq);
    }

    // ---------------------------------------------------------------- views

    function getPOA(bytes32 poaId) external view returns (POARecord memory) {
        return _records[poaId];
    }

    function getVerifiers(bytes32 poaId) external view returns (address[] memory, bytes32[] memory) {
        return (_poaVerifiers[poaId], _poaStatements[poaId]);
    }

    function getDelegate(bytes32 poaId, address delegateKey) external view returns (DelegateRecord memory) {
        return _delegates[poaId][delegateKey];
    }

    function isActiveDelegate(bytes32 poaId, address delegateKey, uint256 requiredScope) public view returns (bool) {
        if (_records[poaId].status != Status.Active) return false;
        DelegateRecord storage del = _delegates[poaId][delegateKey];
        if (del.revoked || del.scopeMask == 0 || block.timestamp >= del.expiresAt) return false;
        return (del.scopeMask & requiredScope) == requiredScope;
    }

    function auditLength(bytes32 poaId) external view returns (uint256) {
        return _auditLog[poaId].length;
    }

    /// @notice Retrieve an Audit Log entry by 1-based sequence number.
    function getAuditEntry(bytes32 poaId, uint64 seq) external view returns (AuditEntry memory) {
        if (seq == 0 || seq > _auditLog[poaId].length) revert InvalidRefSeq();
        return _auditLog[poaId][seq - 1];
    }

    // ---------------------------------------------------------------- internal

    function _requirePrincipal(bytes32 poaId) private view returns (POARecord storage rec) {
        rec = _records[poaId];
        if (rec.status == Status.None) revert NotRegistered();
        if (rec.status != Status.Active) revert NotActive();
        if (msg.sender != rec.principalKey) revert NotPrincipal();
    }

    function _appendContentAction(bytes32 poaId, AuditKind kind, address actor, bytes32 contentHash, uint64 refSeq)
        private
        returns (uint64)
    {
        if (contentHash == bytes32(0)) revert InvalidInput();
        bool needsRef =
            (kind == AuditKind.PledgeEdit || kind == AuditKind.PledgeWithdraw || kind == AuditKind.Edit
                || kind == AuditKind.Tombstone);
        uint256 len = _auditLog[poaId].length;
        if (needsRef) {
            if (refSeq == 0 || refSeq > len) revert InvalidRefSeq();
        } else if (refSeq > len) {
            revert InvalidRefSeq();
        }
        return _appendAudit(poaId, kind, actor, contentHash, refSeq);
    }

    function _appendAudit(bytes32 poaId, AuditKind kind, address actor, bytes32 contentHash, uint64 refSeq)
        private
        returns (uint64 seq)
    {
        seq = uint64(_auditLog[poaId].length + 1);
        bytes32 prev = auditHead[poaId];
        bytes32 entryHash =
            keccak256(abi.encode(prev, poaId, seq, kind, actor, contentHash, refSeq, uint64(block.timestamp)));
        _auditLog[poaId].push(
            AuditEntry({
                seq: seq,
                kind: kind,
                actor: actor,
                contentHash: contentHash,
                refSeq: refSeq,
                timestamp: uint64(block.timestamp),
                entryHash: entryHash
            })
        );
        auditHead[poaId] = entryHash;
        globalAuditHash = keccak256(abi.encode(globalAuditHash, poaId, seq, entryHash));
        totalAuditEntries++;

        emit AuditAppended(poaId, seq, kind, actor, contentHash, refSeq, entryHash);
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
