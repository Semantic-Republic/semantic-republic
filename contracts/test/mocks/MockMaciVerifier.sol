// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {IMaciVerifier} from "../../src/interfaces/IMaciVerifier.sol";

/// TEST ONLY. Accepts a proof equal to abi.encode(keccak256(abi.encode(signals))).
/// Never deployable outside tests.
contract MockMaciVerifier is IMaciVerifier {
    function verifyProcessMessages(ProcessMessagesSignals calldata s, bytes calldata proof)
        external
        pure
        returns (bool)
    {
        return keccak256(proof) == keccak256(abi.encode(keccak256(abi.encode(s))));
    }

    function verifyTally(TallySignals calldata s, bytes calldata proof) external pure returns (bool) {
        return keccak256(proof) == keccak256(abi.encode(keccak256(abi.encode(s))));
    }
}
