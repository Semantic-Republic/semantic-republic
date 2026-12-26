// Builds real ParkedSet Circuit proofs and exports the Apache-2.0 Solidity verifier.
// Test-only secrets derived from public strings; dev Powers of Tau only (NOT a production ceremony).
// Outputs:
//   ../../contracts/src/verifiers/ParkedGroth16Verifier.sol
//   ../../contracts/test/fixtures/parked.json
import * as snarkjs from "snarkjs";
import { poseidon2 } from "poseidon-lite";
import { Identity } from "@semaphore-protocol/identity";
import { id } from "ethers";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { exportApacheVerifier } from "../export-apache-verifier.mjs";

const WASM = "build/parked_js/parked.wasm";
const ZKEY = "build/parked.zkey";
const VKEY = "build/vkey.json";
const PARK_DOMAIN = 32495161806254699n; // "sr-park"

// Export clean Apache-2.0 verifier from vkey.json.
exportApacheVerifier({
  vkeyPath: VKEY,
  outPath: "../../contracts/src/verifiers/ParkedGroth16Verifier.sol",
  contractName: "ParkedGroth16Verifier",
  circuitLabel: "circuits/parked",
});

const vk = JSON.parse(readFileSync(VKEY, "utf8"));

async function prove(seed, actionType) {
  const ident = new Identity(id(seed));
  const parkTag = poseidon2([ident.secretScalar, PARK_DOMAIN]);
  const input = {
    parkTag,
    actionType,
    identitySecret: ident.secretScalar,
  };
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, WASM, ZKEY);
  if (!(await snarkjs.groth16.verify(vk, publicSignals, proof))) {
    throw new Error("local parked verify failed");
  }
  return {
    parkTag: parkTag.toString(),
    actionType: actionType.toString(),
    a: proof.pi_a.slice(0, 2),
    b: [
      [proof.pi_b[0][1], proof.pi_b[0][0]],
      [proof.pi_b[1][1], proof.pi_b[1][0]],
    ],
    c: proof.pi_c.slice(0, 2),
    publicSignals,
  };
}

const out = {
  note: "Test fixtures only (dev Powers of Tau). Secrets derive from public test strings.",
  citizenAPark: await prove("parked-citizen-a", 1n),
  citizenAUnpark: await prove("parked-citizen-a", 2n),
  citizenBPark: await prove("parked-citizen-b", 1n),
  citizenBUnpark: await prove("parked-citizen-b", 2n),
};

mkdirSync("../../contracts/test/fixtures", { recursive: true });
writeFileSync("../../contracts/test/fixtures/parked.json", JSON.stringify(out, null, 2));
console.log("ok parked tagA", out.citizenAPark.parkTag, "tagB", out.citizenBPark.parkTag);
process.exit(0);
