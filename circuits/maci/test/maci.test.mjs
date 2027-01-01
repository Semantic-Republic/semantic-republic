// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import test, { after } from "node:test";
import * as snarkjs from "snarkjs";
import { buildCoercionResistanceScenario } from "./maci_helpers.mjs";

const BUILD = "build";
const PROC_R1CS = `${BUILD}/maci_process_messages.r1cs`;
const PROC_WASM = `${BUILD}/maci_process_messages_js/maci_process_messages.wasm`;
const TALLY_R1CS = `${BUILD}/maci_tally.r1cs`;
const TALLY_WASM = `${BUILD}/maci_tally_js/maci_tally.wasm`;

function ensureCompiled() {
  mkdirSync(BUILD, { recursive: true });
  if (!existsSync(PROC_WASM) || !existsSync(PROC_R1CS)) {
    execFileSync(
      "circom",
      [
        "--O2",
        "src/maci_process_messages.circom",
        "--r1cs",
        "--wasm",
        "-l",
        "node_modules",
        "-l",
        "node_modules/circomlib/circuits",
        "-o",
        BUILD,
      ],
      { stdio: "inherit" },
    );
  }
  if (!existsSync(TALLY_WASM) || !existsSync(TALLY_R1CS)) {
    execFileSync(
      "circom",
      [
        "--O2",
        "src/maci_tally.circom",
        "--r1cs",
        "--wasm",
        "-l",
        "node_modules",
        "-l",
        "node_modules/circomlib/circuits",
        "-o",
        BUILD,
      ],
      { stdio: "inherit" },
    );
  }
}

async function checkWitness(input, wasm, r1cs, wtnsPath) {
  await snarkjs.wtns.calculate(input, wasm, wtnsPath);
  await snarkjs.wtns.check(r1cs, wtnsPath);
}

test("maci_process_messages: valid coercion-resistance witness satisfies all constraints", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  await checkWitness(s.processInput, PROC_WASM, PROC_R1CS, `${BUILD}/test_proc_valid.wtns`);
});

test("maci_process_messages: rejects wrong coordinator private key", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  const bad = structuredClone(s.processInput);
  bad.coordinatorPrivKey = (BigInt(bad.coordinatorPrivKey) + 1n).toString();
  await assert.rejects(() => checkWitness(bad, PROC_WASM, PROC_R1CS, `${BUILD}/test_proc_bad_coord.wtns`));
});

test("maci_process_messages: rejects tampered messageRoot", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  const bad = structuredClone(s.processInput);
  bad.messageRoot = (BigInt(bad.messageRoot) + 1n).toString();
  await assert.rejects(() => checkWitness(bad, PROC_WASM, PROC_R1CS, `${BUILD}/test_proc_bad_msgroot.wtns`));
});

test("maci_process_messages: rejects tampered newStateRoot (prevents omitting genuine vote)", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  const bad = structuredClone(s.processInput);
  bad.newStateRoot = bad.prevStateRoot;
  await assert.rejects(() => checkWitness(bad, PROC_WASM, PROC_R1CS, `${BUILD}/test_proc_bad_newroot.wtns`));
});

test("maci_process_messages: rejects coordinator censoring a valid message by supplying wrong voter leaf", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  const bad = structuredClone(s.processInput);
  bad.leafPubKeyX[0] = "12345";
  await assert.rejects(() => checkWitness(bad, PROC_WASM, PROC_R1CS, `${BUILD}/test_proc_censor.wtns`));
});

test("maci_tally: valid coercion-resistance tally witness (2 For, 0 Against, 0 Abstain) satisfies all constraints", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  await checkWitness(s.tallyInput, TALLY_WASM, TALLY_R1CS, `${BUILD}/test_tally_valid.wtns`);
});

test("maci_tally: rejects forged vote totals", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  const bad = structuredClone(s.tallyInput);
  bad.forVotes = "1";
  bad.againstVotes = "1";
  await assert.rejects(() => checkWitness(bad, TALLY_WASM, TALLY_R1CS, `${BUILD}/test_tally_bad_counts.wtns`));
});

test("maci_tally: rejects tampered tallyCommitment", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  const bad = structuredClone(s.tallyInput);
  bad.tallyCommitment = (BigInt(bad.tallyCommitment) + 1n).toString();
  await assert.rejects(() => checkWitness(bad, TALLY_WASM, TALLY_R1CS, `${BUILD}/test_tally_bad_commit.wtns`));
});

test("maci_tally: rejects tampered finalStateRoot", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();
  const bad = structuredClone(s.tallyInput);
  bad.finalStateRoot = (BigInt(bad.finalStateRoot) + 1n).toString();
  await assert.rejects(() => checkWitness(bad, TALLY_WASM, TALLY_R1CS, `${BUILD}/test_tally_bad_root.wtns`));
});

test("maci_tally: local dev Groth16 setup, prove, verify, and reject tampered proof/signals", async () => {
  ensureCompiled();
  const s = buildCoercionResistanceScenario();

  // Local dev/test-only Powers of Tau (production keys come from the public Powers of Tau ceremony).
  const ptauPath = `${BUILD}/dev_pot15_final.ptau`;
  const zkeyPath = `${BUILD}/maci_tally_dev.zkey`;
  const vkeyPath = `${BUILD}/maci_tally_vkey.json`;

  if (!existsSync(zkeyPath) || !existsSync(vkeyPath)) {
    const cachedPot15 = `${process.env.HOME}/cache/ptau/pot15.ptau`;
    let ptauToUse = cachedPot15;
    if (!existsSync(cachedPot15)) {
      if (!existsSync(ptauPath)) {
        const p0 = `${BUILD}/dev_pot15_0.ptau`;
        const p1 = `${BUILD}/dev_pot15_1.ptau`;
        execFileSync("npx", ["snarkjs", "powersoftau", "new", "bn128", "15", p0], { stdio: "ignore" });
        execFileSync("npx", ["snarkjs", "powersoftau", "contribute", p0, p1, "--name=dev-test-only", "-e=sr-dev-pot15-entropy"], { stdio: "ignore" });
        execFileSync("npx", ["snarkjs", "powersoftau", "prepare", "phase2", p1, ptauPath], { stdio: "ignore" });
      }
      ptauToUse = ptauPath;
    }
    const z0 = `${BUILD}/maci_tally_0.zkey`;
    execFileSync("npx", ["snarkjs", "groth16", "setup", TALLY_R1CS, ptauToUse, z0], { stdio: "ignore" });
    execFileSync(
      "npx",
      ["snarkjs", "zkey", "contribute", z0, zkeyPath, "--name=dev-test-only", "-e=sr-maci-tally-dev-entropy"],
      { stdio: "ignore" },
    );
    execFileSync("npx", ["snarkjs", "zkey", "export", "verificationkey", zkeyPath, vkeyPath], { stdio: "ignore" });
  }

  const { proof, publicSignals } = await snarkjs.groth16.fullProve(s.tallyInput, TALLY_WASM, zkeyPath);
  const vk = JSON.parse(readFileSync(vkeyPath, "utf8"));

  assert.equal(publicSignals.length, 9);
  assert.equal(publicSignals[4], "2"); // forVotes
  assert.equal(publicSignals[5], "0"); // againstVotes (coerced vote overturned)
  assert.equal(publicSignals[6], "0"); // abstainVotes
  assert.equal(publicSignals[7], "2"); // totalBallots

  assert.equal(await snarkjs.groth16.verify(vk, publicSignals, proof), true);

  // Tampered public signal fails verification
  const tamperedSignals = [...publicSignals];
  tamperedSignals[4] = "1";
  assert.equal(await snarkjs.groth16.verify(vk, tamperedSignals, proof), false);

  // Tampered proof fails verification
  const tamperedProof = structuredClone(proof);
  tamperedProof.pi_a[0] = (BigInt(tamperedProof.pi_a[0]) + 1n).toString();
  assert.equal(await snarkjs.groth16.verify(vk, publicSignals, tamperedProof), false);
});

test("maci_process_messages: Groth16 prove, verify, and reject tampered proof/signals when dev zkey is present", async (t) => {
  ensureCompiled();
  const zkeyPath = `${BUILD}/maci_process_messages_dev.zkey`;
  const vkeyPath = `${BUILD}/maci_process_messages_vkey.json`;
  if (!existsSync(zkeyPath) || !existsSync(vkeyPath)) {
    t.skip("no local maci_process_messages_dev.zkey present (run node gen-fixture.mjs to generate)");
    return;
  }
  const s = buildCoercionResistanceScenario();
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(s.processInput, PROC_WASM, zkeyPath);
  const vk = JSON.parse(readFileSync(vkeyPath, "utf8"));

  assert.equal(publicSignals.length, 8);
  assert.equal(await snarkjs.groth16.verify(vk, publicSignals, proof), true);

  const tamperedSignals = [...publicSignals];
  tamperedSignals[4] = (BigInt(tamperedSignals[4]) + 1n).toString();
  assert.equal(await snarkjs.groth16.verify(vk, tamperedSignals, proof), false);

  const tamperedProof = structuredClone(proof);
  tamperedProof.pi_a[0] = (BigInt(tamperedProof.pi_a[0]) + 1n).toString();
  assert.equal(await snarkjs.groth16.verify(vk, publicSignals, tamperedProof), false);
});

after(async () => {
  if (globalThis.curve_bn128) {
    await globalThis.curve_bn128.terminate();
  }
});
