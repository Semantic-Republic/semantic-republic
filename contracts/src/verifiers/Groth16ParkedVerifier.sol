// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {IParkedVerifier} from "../interfaces/IParkedVerifier.sol";
import {ParkedGroth16Verifier} from "./ParkedGroth16Verifier.sol";
import {Groth16BN254} from "./Groth16BN254.sol";

/// @title Groth16ParkedVerifier
/// @notice Adapter from ParkedSet signals to the Apache-2.0 Groth16 verifier of circuits/parked.
/// @dev Enforces action-type domain separation: actionType = 1 for self-park, 2 for un-park.
///      Transitional (BN254, not PQ-sound): pair with the STARK twin before public pilot (ADR-003).
contract Groth16ParkedVerifier is IParkedVerifier {
    uint256 internal constant ACTION_PARK = 1;
    uint256 internal constant ACTION_UNPARK = 2;

    ParkedGroth16Verifier public immutable groth16;

    constructor(ParkedGroth16Verifier groth16_) {
        groth16 = groth16_;
    }

    function verifyPark(uint256 parkTag, bytes calldata proof) external view returns (bool) {
        return _verify(parkTag, ACTION_PARK, proof);
    }

    function verifyUnpark(uint256 parkTag, bytes calldata proof) external view returns (bool) {
        return _verify(parkTag, ACTION_UNPARK, proof);
    }

    function _verify(uint256 parkTag, uint256 actionType, bytes calldata proof) private view returns (bool) {
        if (proof.length != 256) return false;
        if (parkTag == 0 || parkTag >= Groth16BN254.SNARK_SCALAR_FIELD) return false;
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c) =
            abi.decode(proof, (uint256[2], uint256[2][2], uint256[2]));
        uint256[2] memory pub = [parkTag, actionType];
        return groth16.verifyProof(a, b, c, pub);
    }
}
