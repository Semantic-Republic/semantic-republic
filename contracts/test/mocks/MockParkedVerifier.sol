// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {IParkedVerifier} from "../../src/interfaces/IParkedVerifier.sol";

/// TEST ONLY. Accepts proofs bound to parkTag and action tag. Never deployable outside tests.
contract MockParkedVerifier is IParkedVerifier {
    function verifyPark(uint256 parkTag, bytes calldata proof) external pure returns (bool) {
        return keccak256(proof) == keccak256(abi.encode(keccak256(abi.encode("PARK", parkTag))));
    }

    function verifyUnpark(uint256 parkTag, bytes calldata proof) external pure returns (bool) {
        return keccak256(proof) == keccak256(abi.encode(keccak256(abi.encode("UNPARK", parkTag))));
    }
}
