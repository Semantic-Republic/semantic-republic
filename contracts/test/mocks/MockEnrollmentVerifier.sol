// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {IEnrollmentVerifier} from "../../src/interfaces/IEnrollmentVerifier.sol";

/// TEST ONLY. Accepts a proof equal to keccak256(abi.encode(signals)); stands in until ADR-002 delivers the
/// Enrollment Circuit. Never deployable outside tests.
contract MockEnrollmentVerifier is IEnrollmentVerifier {
    function verify(EnrollmentSignals calldata s, bytes calldata proof) external pure returns (bool) {
        return keccak256(proof) == keccak256(abi.encode(keccak256(abi.encode(s))));
    }
}
