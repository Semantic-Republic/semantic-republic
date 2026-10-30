// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

import {ISemaphoreFull as ISemaphore} from "./interfaces/ISemaphoreFull.sol";
import {Roles} from "./Roles.sol";

/// @title AttesterRegistry
/// @notice Accredited Attester Networks (AANs) and their Attester signing keys (Appendix F-R §F-R.4; spec §4.1).
/// @dev Attester keys are held as commitments in a Semaphore-managed Merkle tree so that enrollment proofs show
///      "signed by some active accredited Attester" without revealing which one. A key commitment commits to the
///      hybrid public keys (classical + post-quantum, spec §16.3(b)). No citizen data is ever stored here.
contract AttesterRegistry is Roles {
    enum Status {
        None,
        Active,
        Suspended,
        Revoked
    }

    struct Network {
        Status status;
        bytes32 metadataHash;
        uint64 keyCount;
        uint64 keysInTree;
    }

    struct AttesterKey {
        bytes32 aanId;
        Status status;
        uint64 epoch;
    }

    ISemaphore public immutable semaphore;
    uint256 public immutable keyGroupId;

    /// @notice Attester Integrity Panel multisig (F-R.17): may suspend immediately, never revoke.
    address public integrityPanel;

    mapping(bytes32 => Network) public networks;
    mapping(uint256 => AttesterKey) public keys;
    uint256 public activeNetworkCount;
    uint64 public currentEpoch;

    /// @notice Root history: when each former root stopped being current (0 = never / current).
    mapping(uint256 => uint256) public rootRetiredAt;
    /// @notice Suspension or revocation invalidates every retired root at once (no grace for a bad key).
    uint256 public rootsInvalidBefore;
    error IncompleteCascade();
    error KeyNotInNetwork();
    error LengthMismatch();

    event NetworkAccredited(bytes32 indexed aanId, bytes32 metadataHash);
    event NetworkStatusChanged(bytes32 indexed aanId, Status status, bytes32 reasonHash);
    event KeyAdded(bytes32 indexed aanId, uint256 indexed keyCommitment, uint64 epoch);
    event KeyStatusChanged(uint256 indexed keyCommitment, Status status, bytes32 reasonHash);
    event IntegrityPanelChanged(address panel);

    error NotIntegrityPanel();
    error UnknownNetwork();
    error NetworkNotActive();
    error NetworkExists();
    error KeyExists();
    error UnknownKey();
    error BadTransition();
    error ReasonRequired();

    modifier onlyPanel() {
        if (msg.sender != integrityPanel) revert NotIntegrityPanel();
        _;
    }

    constructor(address governance_, address integrityPanel_, ISemaphore semaphore_) Roles(governance_) {
        if (integrityPanel_ == address(0) || address(semaphore_) == address(0)) revert ZeroAddress();
        integrityPanel = integrityPanel_;
        semaphore = semaphore_;
        keyGroupId = semaphore_.createGroup(address(this));
    }

    // ---------------------------------------------------------------- governance

    function setIntegrityPanel(address panel) external onlyGovernance {
        if (panel == address(0)) revert ZeroAddress();
        integrityPanel = panel;
        emit IntegrityPanelChanged(panel);
    }

    function accreditNetwork(bytes32 aanId, bytes32 metadataHash) external onlyGovernance {
        if (networks[aanId].status != Status.None) revert NetworkExists();
        networks[aanId] = Network(Status.Active, metadataHash, 0, 0);
        activeNetworkCount++;
        emit NetworkAccredited(aanId, metadataHash);
    }

    /// @notice Reinstate a suspended network after review.
    function reinstateNetwork(bytes32 aanId, bytes32 reasonHash) external onlyGovernance {
        Network storage n = networks[aanId];
        if (n.status != Status.Suspended) revert BadTransition();
        _requireReason(reasonHash);
        n.status = Status.Active;
        activeNetworkCount++;
        emit NetworkStatusChanged(aanId, Status.Active, reasonHash);
    }

    function revokeNetwork(
        bytes32 aanId,
        bytes32 reasonHash,
        uint256[] calldata keyCommitments,
        uint256[][] calldata siblings
    ) external onlyGovernance {
        Network storage n = networks[aanId];
        if (n.status != Status.Active && n.status != Status.Suspended) revert BadTransition();
        _requireReason(reasonHash);
        if (n.status == Status.Active) activeNetworkCount--;
        n.status = Status.Revoked;
        _cascade(aanId, keyCommitments, siblings, Status.Revoked);
        emit NetworkStatusChanged(aanId, Status.Revoked, reasonHash);
    }

    function addKey(bytes32 aanId, uint256 keyCommitment) external onlyGovernance {
        Network storage n = networks[aanId];
        if (n.status == Status.None) revert UnknownNetwork();
        if (n.status != Status.Active) revert NetworkNotActive();
        if (keys[keyCommitment].status != Status.None) revert KeyExists();
        keys[keyCommitment] = AttesterKey(aanId, Status.Active, currentEpoch);
        n.keyCount++;
        n.keysInTree++;
        uint256 old = semaphore.getMerkleTreeRoot(keyGroupId);
        semaphore.addMember(keyGroupId, keyCommitment);
        _retire(old);
        emit KeyAdded(aanId, keyCommitment, currentEpoch);
    }

    /// @notice Revoke a key and remove it from the active-key tree. Revocation never revokes citizens
    ///         (F-R.17(d)); credentials from this key enter re-attestation by key epoch.
    function revokeKey(uint256 keyCommitment, uint256[] calldata siblings, bytes32 reasonHash) external onlyGovernance {
        AttesterKey storage k = keys[keyCommitment];
        if (k.status == Status.None) revert UnknownKey();
        if (k.status == Status.Revoked) revert BadTransition();
        _requireReason(reasonHash);
        if (k.status == Status.Active) _remove(keyCommitment, siblings);
        rootsInvalidBefore = block.timestamp;
        k.status = Status.Revoked;
        currentEpoch++;
        emit KeyStatusChanged(keyCommitment, Status.Revoked, reasonHash);
    }

    // ---------------------------------------------------------------- integrity panel

    function suspendNetwork(
        bytes32 aanId,
        bytes32 reasonHash,
        uint256[] calldata keyCommitments,
        uint256[][] calldata siblings
    ) external onlyPanel {
        Network storage n = networks[aanId];
        if (n.status != Status.Active) revert BadTransition();
        _requireReason(reasonHash);
        n.status = Status.Suspended;
        activeNetworkCount--;
        _cascade(aanId, keyCommitments, siblings, Status.Suspended);
        emit NetworkStatusChanged(aanId, Status.Suspended, reasonHash);
    }

    /// @notice Immediate suspension of one Attester key on credible evidence (F-R.4(d)).
    function suspendKey(uint256 keyCommitment, uint256[] calldata siblings, bytes32 reasonHash) external onlyPanel {
        AttesterKey storage k = keys[keyCommitment];
        if (k.status != Status.Active) revert BadTransition();
        _requireReason(reasonHash);
        _remove(keyCommitment, siblings);
        rootsInvalidBefore = block.timestamp;
        k.status = Status.Suspended;
        emit KeyStatusChanged(keyCommitment, Status.Suspended, reasonHash);
    }

    // ---------------------------------------------------------------- cascade

    /// @dev Removes every in-tree key of `aanId` in the same transaction, so the network's keys stop proving
    ///      at once while all other networks keep enrolling against the new root. Reverts unless the cascade
    ///      is complete: there is never a state where a suspended network's key is still provable.
    function _cascade(bytes32 aanId, uint256[] calldata ks, uint256[][] calldata sib, Status to) private {
        if (ks.length != sib.length) revert LengthMismatch();
        for (uint256 i; i < ks.length; i++) {
            AttesterKey storage k = keys[ks[i]];
            if (k.aanId != aanId) revert KeyNotInNetwork();
            if (k.status == Status.Active) _remove(ks[i], sib[i]);
            if (k.status != Status.Revoked) k.status = to;
            emit KeyStatusChanged(ks[i], to, bytes32("network-cascade"));
        }
        if (networks[aanId].keysInTree != 0) revert IncompleteCascade();
        // Old roots contained this network's keys: retire them all. Other networks' clients re-prove against
        // the current root (no new data needed; see ADR-007).
        rootsInvalidBefore = block.timestamp;
    }

    /// @notice Return a suspended key of an active network to the tree after review.
    function reactivateKey(uint256 keyCommitment, bytes32 reasonHash) external onlyGovernance {
        AttesterKey storage k = keys[keyCommitment];
        if (k.status != Status.Suspended) revert BadTransition();
        Network storage n = networks[k.aanId];
        if (n.status != Status.Active) revert NetworkNotActive();
        _requireReason(reasonHash);
        uint256 old = semaphore.getMerkleTreeRoot(keyGroupId);
        semaphore.addMember(keyGroupId, keyCommitment);
        _retire(old);
        n.keysInTree++;
        k.status = Status.Active;
        emit KeyStatusChanged(keyCommitment, Status.Active, reasonHash);
    }

    // ---------------------------------------------------------------- views

    /// @notice Root of the active Attester-key tree, used as a public input of the Enrollment proof.
    function attesterRoot() external view returns (uint256) {
        return semaphore.getMerkleTreeRoot(keyGroupId);
    }

    function isActiveKey(uint256 keyCommitment) public view returns (bool) {
        AttesterKey storage k = keys[keyCommitment];
        return k.status == Status.Active && networks[k.aanId].status == Status.Active;
    }

    /// @notice True if `r` is the current root, or a root retired within `window` and after the last
    ///         suspension/revocation. NB: network suspension does not remove its keys from the tree, so a
    ///         suspended network's keys stay provable until removed; the gate must not rely on roots alone (ADR-005).
    function isAcceptableRoot(uint256 r, uint256 window) external view returns (bool) {
        if (r == 0) return false;
        if (r == semaphore.getMerkleTreeRoot(keyGroupId)) return true;
        uint256 at = rootRetiredAt[r];
        return at != 0 && at > rootsInvalidBefore && block.timestamp <= at + window;
    }

    function _remove(uint256 keyCommitment, uint256[] calldata siblings) private {
        networks[keys[keyCommitment].aanId].keysInTree--;
        uint256 old = semaphore.getMerkleTreeRoot(keyGroupId);
        semaphore.removeMember(keyGroupId, keyCommitment, siblings);
        _retire(old);
    }

    function _retire(uint256 old) private {
        if (old != 0) rootRetiredAt[old] = block.timestamp;
    }

    function _requireReason(bytes32 reasonHash) private pure {
        if (reasonHash == bytes32(0)) revert ReasonRequired();
    }
}
