// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @title CharterAnchor
/// @notice M0 placeholder: records the Charter Hash the deployment conforms to (FP.1.2).
/// @dev Immutable; no admin, no value path.
contract CharterAnchor {
    bytes32 public immutable charterHash;

    error ZeroHash();

    constructor(bytes32 charterHash_) {
        if (charterHash_ == bytes32(0)) revert ZeroHash();
        charterHash = charterHash_;
    }
}
