// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreFull} from "./interfaces/ISemaphoreFull.sol";
import {DistrictGroups} from "./DistrictGroups.sol";

/// @title ActionNullifiers
/// @notice One action per citizen per scope (Invariant 1; spec §4.6). Scopes bind domain, chain, action
///         type and context, so nullifiers in different scopes are unlinkable (F-R.7(a)).
/// @dev Uses Semaphore's view `verifyProof` and keeps its own nullifier registry. It does not call
///      `validateProof`, which anyone may call directly and would let a front-runner consume the nullifier
///      inside Semaphore and grief this contract (see ADR-004).
contract ActionNullifiers {
    ISemaphoreFull public immutable semaphore;
    DistrictGroups public immutable groups;
    bytes32 public immutable domain;

    mapping(uint256 => mapping(uint256 => bool)) public nullifierUsed; // scope => nullifier => used

    event ActionRecorded(bytes32 indexed actionType, bytes32 indexed contextId, uint256 nullifier, uint256 message);

    error WrongScope();
    error WrongMessage();
    error NullifierUsed();
    error InvalidProof();

    constructor(ISemaphoreFull semaphore_, DistrictGroups groups_, bytes32 domain_) {
        semaphore = semaphore_;
        groups = groups_;
        domain = domain_;
    }

    function scopeOf(bytes32 actionType, bytes32 contextId) public view returns (uint256) {
        return uint256(keccak256(abi.encode(domain, block.chainid, actionType, contextId))) >> 8;
    }

    /// @param message Hash of the action payload, bound inside the proof (prevents payload substitution).
    function act(
        bytes32 districtId,
        bytes32 actionType,
        bytes32 contextId,
        uint256 message,
        ISemaphore.SemaphoreProof calldata proof
    ) external {
        uint256 scope = scopeOf(actionType, contextId);
        if (proof.scope != scope) revert WrongScope();
        if (proof.message != message) revert WrongMessage();
        if (nullifierUsed[scope][proof.nullifier]) revert NullifierUsed();
        if (!semaphore.verifyProof(groups.groupOf(districtId), proof)) revert InvalidProof();
        nullifierUsed[scope][proof.nullifier] = true;
        emit ActionRecorded(actionType, contextId, proof.nullifier, message);
    }
}
