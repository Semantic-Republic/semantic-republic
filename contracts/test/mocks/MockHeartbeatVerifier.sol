// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {IHeartbeatVerifier} from "../../src/interfaces/IHeartbeatVerifier.sol";

/// TEST ONLY. Accepts a proof equal to abi.encode(keccak256(abi.encode(signals))).
/// Never deployable outside tests.
contract MockHeartbeatVerifier is IHeartbeatVerifier {
    function verify(HeartbeatSignals calldata s, bytes calldata proof) external pure returns (bool) {
        return keccak256(proof) == keccak256(abi.encode(keccak256(abi.encode(s))));
    }
}
