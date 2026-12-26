// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {IEnrollmentVerifier} from "../interfaces/IEnrollmentVerifier.sol";
import {EnrollmentGroth16Verifier} from "./EnrollmentGroth16Verifier.sol";
import {Groth16BN254} from "./Groth16BN254.sol";

/// @title Groth16EnrollmentVerifier
/// @notice Adapter from EnrollmentGate signals to the Apache-2.0 Groth16 verifier of circuits/enrollment.
/// @dev Transitional (BN254, not PQ-sound): pair with the STARK twin before public pilot (ADR-003, ADR-005).
///      districtId is mapped into the field as uint256(districtId) >> 8; dun must already be a field element.
contract Groth16EnrollmentVerifier is IEnrollmentVerifier {
    EnrollmentGroth16Verifier public immutable groth16;

    constructor(EnrollmentGroth16Verifier groth16_) {
        groth16 = groth16_;
    }

    function verify(EnrollmentSignals calldata s, bytes calldata proof) external view returns (bool) {
        if (proof.length != 256) return false;
        if (
            uint256(s.dun) >= Groth16BN254.SNARK_SCALAR_FIELD || s.identityCommitment >= Groth16BN254.SNARK_SCALAR_FIELD
                || s.attesterRoot >= Groth16BN254.SNARK_SCALAR_FIELD
        ) return false;
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c) =
            abi.decode(proof, (uint256[2], uint256[2][2], uint256[2]));
        uint256[5] memory pub =
            [s.attesterRoot, uint256(s.districtId) >> 8, uint256(s.dun), s.identityCommitment, uint256(s.epochMonth)];
        return groth16.verifyProof(a, b, c, pub);
    }
}
