// SPDX-License-Identifier: Apache-2.0
// Generates local dev/test-only Groth16 verifying keys and real proofs for the
// coercion-resistance Token-MACI scenario, exporting contracts/test/fixtures/maci_e2e_fixture.json
// so Foundry verifies real BN254 Groth16 proofs on-chain via Groth16MaciVerifier + TokenMaciVotingEngine.
// Production verifying keys MUST come from the public Powers of Tau ceremony.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { AbiCoder } from "ethers";
import * as snarkjs from "snarkjs";
import { buildCoercionResistanceScenario } from "./test/maci_helpers.mjs";

const BUILD = "build";
const PROC_R1CS = `${BUILD}/maci_process_messages.r1cs`;
const PROC_WASM = `${BUILD}/maci_process_messages_js/maci_process_messages.wasm`;
const TALLY_R1CS = `${BUILD}/maci_tally.r1cs`;
const TALLY_WASM = `${BUILD}/maci_tally_js/maci_tally.wasm`;

const coder = AbiCoder.defaultAbiCoder();

function ensureCompiled() {
  mkdirSync(BUILD, { recursive: true });
  if (!existsSync(PROC_WASM) || !existsSync(PROC_R1CS)) {
    execFileSync(
      "circom",
      ["--O2", "src/maci_process_messages.circom", "--r1cs", "--wasm", "-l", "node_modules", "-l", "node_modules/circomlib/circuits", "-o", BUILD],
      { stdio: "inherit" },
    );
  }
  if (!existsSync(TALLY_WASM) || !existsSync(TALLY_R1CS)) {
    execFileSync(
      "circom",
      ["--O2", "src/maci_tally.circom", "--r1cs", "--wasm", "-l", "node_modules", "-l", "node_modules/circomlib/circuits", "-o", BUILD],
      { stdio: "inherit" },
    );
  }
}

function ensureDevPtau(power) {
  const cached = `${process.env.HOME}/cache/ptau/pot${power}.ptau`;
  if (existsSync(cached)) return cached;
  const finalPath = `${BUILD}/dev_pot${power}_final.ptau`;
  if (existsSync(finalPath)) return finalPath;
  const p0 = `${BUILD}/dev_pot${power}_0.ptau`;
  const p1 = `${BUILD}/dev_pot${power}_1.ptau`;
  console.log(`[dev-only] Generating local BN254 pot${power}...`);
  execFileSync("npx", ["snarkjs", "powersoftau", "new", "bn128", String(power), p0], { stdio: "inherit" });
  execFileSync("npx", ["snarkjs", "powersoftau", "contribute", p0, p1, "--name=dev-test-only", `-e=sr-dev-pot${power}-entropy`], { stdio: "inherit" });
  execFileSync("npx", ["snarkjs", "powersoftau", "prepare", "phase2", p1, finalPath], { stdio: "inherit" });
  return finalPath;
}

function ensureDevZkey(r1cs, power, name) {
  const zkeyPath = `${BUILD}/${name}_dev.zkey`;
  const vkeyPath = `${BUILD}/${name}_vkey.json`;
  if (!existsSync(zkeyPath) || !existsSync(vkeyPath)) {
    const ptau = ensureDevPtau(power);
    const z0 = `${BUILD}/${name}_0.zkey`;
    console.log(`[dev-only] Running Groth16 setup for ${name}...`);
    execFileSync("npx", ["snarkjs", "groth16", "setup", r1cs, ptau, z0], { stdio: "inherit" });
    execFileSync(
      "npx",
      ["snarkjs", "zkey", "contribute", z0, zkeyPath, "--name=dev-test-only", `-e=sr-${name}-dev-entropy`],
      { stdio: "inherit" },
    );
    execFileSync("npx", ["snarkjs", "zkey", "export", "verificationkey", zkeyPath, vkeyPath], { stdio: "inherit" });
  }
  return { zkeyPath, vkeyPath };
}

// Convert snarkjs G2 point [[x_re, x_im], [y_re, y_im]] to EIP-197 [[x_im, x_re], [y_im, y_re]]
function toEip197G2(pt) {
  return [
    [BigInt(pt[0][1]), BigInt(pt[0][0])],
    [BigInt(pt[1][1]), BigInt(pt[1][0])],
  ];
}

function formatVkForSolidity(vk) {
  return {
    alpha: [vk.vk_alpha_1[0], vk.vk_alpha_1[1]],
    beta: [
      [vk.vk_beta_2[0][1], vk.vk_beta_2[0][0]],
      [vk.vk_beta_2[1][1], vk.vk_beta_2[1][0]],
    ],
    gamma: [
      [vk.vk_gamma_2[0][1], vk.vk_gamma_2[0][0]],
      [vk.vk_gamma_2[1][1], vk.vk_gamma_2[1][0]],
    ],
    delta: [
      [vk.vk_delta_2[0][1], vk.vk_delta_2[0][0]],
      [vk.vk_delta_2[1][1], vk.vk_delta_2[1][0]],
    ],
    ic: vk.IC.map((pt) => [pt[0], pt[1]]),
  };
}

function encodeProofBytes(proof) {
  const a = [BigInt(proof.pi_a[0]), BigInt(proof.pi_a[1])];
  const b = toEip197G2(proof.pi_b);
  const c = [BigInt(proof.pi_c[0]), BigInt(proof.pi_c[1])];
  return coder.encode(["uint256[2]", "uint256[2][2]", "uint256[2]"], [a, b, c]);
}

async function main() {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();

  const procKeys = ensureDevZkey(PROC_R1CS, 17, "maci_process_messages");
  const tallyKeys = ensureDevZkey(TALLY_R1CS, 15, "maci_tally");

  console.log("Proving maci_process_messages...");
  const procRes = await snarkjs.groth16.fullProve(s.processInput, PROC_WASM, procKeys.zkeyPath);
  const procVk = JSON.parse(readFileSync(procKeys.vkeyPath, "utf8"));
  if (!(await snarkjs.groth16.verify(procVk, procRes.publicSignals, procRes.proof))) {
    throw new Error("maci_process_messages proof failed off-chain verification");
  }

  console.log("Proving maci_tally...");
  const tallyRes = await snarkjs.groth16.fullProve(s.tallyInput, TALLY_WASM, tallyKeys.zkeyPath);
  const tallyVk = JSON.parse(readFileSync(tallyKeys.vkeyPath, "utf8"));
  if (!(await snarkjs.groth16.verify(tallyVk, tallyRes.publicSignals, tallyRes.proof))) {
    throw new Error("maci_tally proof failed off-chain verification");
  }

  const fixture = {
    note: "Local development/test-only Groth16 keys and proofs for Token-MACI coercion-resistance E2E verification. Production keys come from the public Powers of Tau ceremony.",
    pollId: s.pollIdBytes32,
    coordinatorPubKeyX: s.coord.publicKey[0].toString(),
    coordinatorPubKeyY: s.coord.publicKey[1].toString(),
    coordinatorPubKeyHash: s.coordPubKeyHash.toString(),
    signups: s.signups.map((pk) => [pk[0].toString(), pk[1].toString()]),
    messages: s.msgs.map((m) => ({
      encPubKeyX: m.encPubKey[0].toString(),
      encPubKeyY: m.encPubKey[1].toString(),
      encMessage: m.encMessage.map((w) => w.toString()),
    })),
    prevStateRoot: s.prevStateRoot.toString(),
    messageRoot: s.messageRoot.toString(),
    finalStateRoot: s.finalStateRoot.toString(),
    forVotes: "2",
    againstVotes: "0",
    abstainVotes: "0",
    totalBallots: "2",
    tallyCommitment: s.tallyCommitmentBytes32,
    processProof: encodeProofBytes(procRes.proof),
    tallyProof: encodeProofBytes(tallyRes.proof),
    processVk: formatVkForSolidity(procVk),
    tallyVk: formatVkForSolidity(tallyVk),
  };

  const outPath = resolve("../../contracts/test/fixtures/maci_e2e_fixture.json");
  mkdirSync(resolve("../../contracts/test/fixtures"), { recursive: true });
  writeFileSync(outPath, JSON.stringify(fixture, null, 2) + "\n", "utf8");
  console.log(`Wrote ${outPath}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
