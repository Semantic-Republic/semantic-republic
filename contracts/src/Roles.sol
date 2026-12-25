// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @title Roles
/// @notice Minimal role holder. `governance` is intended to be the Upgrade Gate executor (spec §10.2):
///         it acts only on citizen-ratified, timelocked decisions. There is no general admin.
abstract contract Roles {
    address public immutable governance;

    error NotGovernance();
    error ZeroAddress();

    modifier onlyGovernance() {
        if (msg.sender != governance) revert NotGovernance();
        _;
    }

    constructor(address governance_) {
        if (governance_ == address(0)) revert ZeroAddress();
        governance = governance_;
    }
}
