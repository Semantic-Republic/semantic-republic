// Exports a snarkjs vkey.json as a clean Apache-2.0 Solidity contract using Groth16BN254.
// Never uses the GPL-3.0 snarkjs Solidity template.
import { readFileSync, writeFileSync } from "node:fs";

export function exportApacheVerifier({ vkeyPath, outPath, contractName, circuitLabel }) {
  const vk = JSON.parse(readFileSync(vkeyPath, "utf8"));
  const nPublic = vk.nPublic;
  if (vk.IC.length !== nPublic + 1) {
    throw new Error(`IC length ${vk.IC.length} != nPublic + 1 (${nPublic + 1})`);
  }

  // snarkjs G2 points are [[x_re, x_im], [y_re, y_im], [1, 0]];
  // EIP-197 precompile expects [x_im, x_re], [y_im, y_re].
  const g2 = (pt) => `Groth16BN254.G2Point(
                [
                    ${pt[0][1]},
                    ${pt[0][0]}
                ],
                [
                    ${pt[1][1]},
                    ${pt[1][0]}
                ]
            )`;

  const icLines = vk.IC.map(
    (pt, idx) => `        ic[${idx}] = Groth16BN254.G1Point(
            ${pt[0]},
            ${pt[1]}
        );`
  ).join("\n");

  const src = `// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Groth16BN254} from "./Groth16BN254.sol";

/// @title ${contractName}
/// @notice Apache-2.0 Groth16 verifier for ${circuitLabel} (dev Powers of Tau setup, not a production ceremony).
contract ${contractName} {
    function verifyProof(
        uint256[2] calldata _pA,
        uint256[2][2] calldata _pB,
        uint256[2] calldata _pC,
        uint256[${nPublic}] calldata _pubSignals
    ) external view returns (bool) {
        Groth16BN254.G1Point[] memory ic = new Groth16BN254.G1Point[](${vk.IC.length});
${icLines}

        Groth16BN254.VerifyingKey memory vk = Groth16BN254.VerifyingKey({
            alpha: Groth16BN254.G1Point(
                ${vk.vk_alpha_1[0]},
                ${vk.vk_alpha_1[1]}
            ),
            beta: ${g2(vk.vk_beta_2)},
            gamma: ${g2(vk.vk_gamma_2)},
            delta: ${g2(vk.vk_delta_2)},
            ic: ic
        });

        uint256[] memory pub = new uint256[](${nPublic});
        for (uint256 i; i < ${nPublic}; i++) {
            pub[i] = _pubSignals[i];
        }

        return Groth16BN254.verify(vk, _pA, _pB, _pC, pub);
    }
}
`;

  writeFileSync(outPath, src, "utf8");
}
