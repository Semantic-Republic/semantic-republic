// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @title Groth16BN254
/// @notice Clean-room BN254 Groth16 verifier library using EIP-196 (0x06, 0x07) and EIP-197 (0x08) precompiles.
/// @dev Enforces strict scalar-field bounds (< SNARK_SCALAR_FIELD) on all public inputs and base-field bounds
///      (< PRIME_Q) on all proof coordinates to prevent proof and input malleability.
library Groth16BN254 {
    /// @notice BN254 scalar field order (r).
    uint256 internal constant SNARK_SCALAR_FIELD =
        21888242871839275222246405745257275088548364400416034343698204186575808495617;

    /// @notice BN254 base field prime (q).
    uint256 internal constant PRIME_Q = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    struct G1Point {
        uint256 x;
        uint256 y;
    }

    /// @dev Coordinates in EIP-197 precompile order: x = [x_im, x_re], y = [y_im, y_re].
    struct G2Point {
        uint256[2] x;
        uint256[2] y;
    }

    struct VerifyingKey {
        G1Point alpha;
        G2Point beta;
        G2Point gamma;
        G2Point delta;
        G1Point[] ic;
    }

    /// @notice Verify a Groth16 proof (a, b, c) against verifying key vk and public inputs.
    /// @return valid True iff all bounds hold, precompile operations succeed, and the pairing check equals 1.
    function verify(
        VerifyingKey memory vk,
        uint256[2] memory a,
        uint256[2][2] memory b,
        uint256[2] memory c,
        uint256[] memory publicInputs
    ) internal view returns (bool valid) {
        if (publicInputs.length + 1 != vk.ic.length) return false;

        // Validate proof coordinates against the BN254 base field.
        if (
            a[0] >= PRIME_Q || a[1] >= PRIME_Q || c[0] >= PRIME_Q || c[1] >= PRIME_Q || b[0][0] >= PRIME_Q
                || b[0][1] >= PRIME_Q || b[1][0] >= PRIME_Q || b[1][1] >= PRIME_Q
        ) {
            return false;
        }

        // Compute vk_x = ic[0] + sum_{i=0}^{n-1} publicInputs[i] * ic[i + 1].
        G1Point memory vkX = vk.ic[0];
        for (uint256 i; i < publicInputs.length; i++) {
            uint256 inputVal = publicInputs[i];
            if (inputVal >= SNARK_SCALAR_FIELD) return false;

            (bool mulOk, G1Point memory scaled) = _ecMul(vk.ic[i + 1], inputVal);
            if (!mulOk) return false;

            (bool addOk, G1Point memory sum) = _ecAdd(vkX, scaled);
            if (!addOk) return false;
            vkX = sum;
        }

        // Negate A in G1: -(x, y) = (x, (PRIME_Q - y) % PRIME_Q), with -(0, 0) = (0, 0).
        G1Point memory negA;
        if (a[0] == 0 && a[1] == 0) {
            negA = G1Point(0, 0);
        } else {
            negA = G1Point(a[0], (PRIME_Q - (a[1] % PRIME_Q)) % PRIME_Q);
        }

        // Check e(-A, B) * e(alpha, beta) * e(vkX, gamma) * e(C, delta) == 1 via EIP-197 (0x08).
        uint256[24] memory pairingInput = [
            negA.x,
            negA.y,
            b[0][0],
            b[0][1],
            b[1][0],
            b[1][1],
            vk.alpha.x,
            vk.alpha.y,
            vk.beta.x[0],
            vk.beta.x[1],
            vk.beta.y[0],
            vk.beta.y[1],
            vkX.x,
            vkX.y,
            vk.gamma.x[0],
            vk.gamma.x[1],
            vk.gamma.y[0],
            vk.gamma.y[1],
            c[0],
            c[1],
            vk.delta.x[0],
            vk.delta.x[1],
            vk.delta.y[0],
            vk.delta.y[1]
        ];

        uint256[1] memory out;
        bool ok;
        assembly ("memory-safe") {
            ok := staticcall(gas(), 0x08, pairingInput, 768, out, 32)
        }
        return ok && out[0] == 1;
    }

    function _ecAdd(G1Point memory p1, G1Point memory p2) private view returns (bool ok, G1Point memory r) {
        uint256[4] memory input = [p1.x, p1.y, p2.x, p2.y];
        assembly ("memory-safe") {
            ok := staticcall(gas(), 0x06, input, 128, r, 64)
        }
    }

    function _ecMul(G1Point memory p, uint256 s) private view returns (bool ok, G1Point memory r) {
        uint256[3] memory input = [p.x, p.y, s];
        assembly ("memory-safe") {
            ok := staticcall(gas(), 0x07, input, 96, r, 64)
        }
    }
}
