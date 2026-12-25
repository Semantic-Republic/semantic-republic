// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Roles} from "./Roles.sol";

/// @title UniquenessSet
/// @notice Document Uniqueness Nullifiers (DUNs) of enrolled persons (F-R.7(b); spec §4.2; Invariant 2).
/// @dev A DUN is a threshold-PRF output, not a name. It is public at enrollment (spec §4.2). Only the
///      enrollment gate may consume one. Re-binding (F-R.10) will use a separate, Attester-authorized path (M4).
contract UniquenessSet is Roles {
    address public enrollmentGate;
    mapping(bytes32 => bool) public used;

    event GateSet(address gate);

    error NotEnrollmentGate();
    error DuplicateDun();
    error ZeroDun();

    constructor(address governance_) Roles(governance_) {}

    function setEnrollmentGate(address gate) external onlyGovernance {
        if (gate == address(0)) revert ZeroAddress();
        enrollmentGate = gate;
        emit GateSet(gate);
    }

    function consume(bytes32 dun) external {
        if (msg.sender != enrollmentGate) revert NotEnrollmentGate();
        if (dun == bytes32(0)) revert ZeroDun();
        if (used[dun]) revert DuplicateDun();
        used[dun] = true;
    }
}
