// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";

/// TEST ONLY. Deterministic Semaphore verifier for unit and fuzz tests with dynamic scopes/messages.
/// Never deployable outside tests.
contract MockSemaphoreVerifier is ISemaphoreVerifier {
    function verifyProof(
        uint256[2] calldata _pA,
        uint256[2][2] calldata,
        uint256[2] calldata,
        uint256[4] calldata _pubSignals,
        uint256
    ) external pure returns (bool) {
        // _pubSignals = [merkleTreeRoot, nullifier, hash(message), hash(scope)]
        return _pA[0] == uint256(keccak256(abi.encode(_pubSignals[0], _pubSignals[1], _pubSignals[2], _pubSignals[3])));
    }
}
