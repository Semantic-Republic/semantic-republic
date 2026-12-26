// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {IHeartbeatVerifier} from "../interfaces/IHeartbeatVerifier.sol";
import {HeartbeatGroth16Verifier} from "./HeartbeatGroth16Verifier.sol";
import {Groth16BN254} from "./Groth16BN254.sol";

/// @title Groth16HeartbeatVerifier
/// @notice Adapter from HeartbeatGate signals to the Apache-2.0 Groth16 verifier of circuits/heartbeat.
/// @dev Transitional (BN254, not PQ-sound): pair with the STARK twin before public pilot (ADR-003).
///      districtId is mapped into the field as uint256(districtId) >> 8.
contract Groth16HeartbeatVerifier is IHeartbeatVerifier {
    HeartbeatGroth16Verifier public immutable groth16;

    constructor(HeartbeatGroth16Verifier groth16_) {
        groth16 = groth16_;
    }

    function verify(HeartbeatSignals calldata s, bytes calldata proof) external view returns (bool) {
        if (proof.length != 256) return false;
        if (
            s.enrolledRoot >= Groth16BN254.SNARK_SCALAR_FIELD || s.revRoot >= Groth16BN254.SNARK_SCALAR_FIELD
                || s.oracleKeysRoot >= Groth16BN254.SNARK_SCALAR_FIELD || s.epoch >= Groth16BN254.SNARK_SCALAR_FIELD
                || s.nullifier >= Groth16BN254.SNARK_SCALAR_FIELD || s.newCommitment >= Groth16BN254.SNARK_SCALAR_FIELD
        ) {
            return false;
        }
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c) =
            abi.decode(proof, (uint256[2], uint256[2][2], uint256[2]));
        uint256[7] memory pub = [
            uint256(s.districtId) >> 8,
            s.enrolledRoot,
            s.revRoot,
            s.oracleKeysRoot,
            s.epoch,
            s.nullifier,
            s.newCommitment
        ];
        return groth16.verifyProof(a, b, c, pub);
    }
}
