import test, { after } from "node:test";

after(async () => {
  if (globalThis.curve_bn128) await globalThis.curve_bn128.terminate();
});
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import * as snarkjs from "snarkjs";
import { LeanIMT } from "@zk-kit/lean-imt";
import { poseidon2, poseidon3, poseidon4 } from "poseidon-lite";
import { derivePublicKey, signMessage } from "@zk-kit/eddsa-poseidon";
import { Identity } from "@semaphore-protocol/identity";
import { keccak256, toUtf8Bytes, id } from "ethers";

const MAX_DEPTH = 10;
const R1CS = "build/enrollment.r1cs";
const WASM = "build/enrollment_js/enrollment.wasm";
const ZKEY = "build/enrollment.zkey";
const VKEY = "build/vkey.json";

function ensureCompiled() {
  if (!existsSync(R1CS) || !existsSync(WASM)) {
    mkdirSync("build", { recursive: true });
    execFileSync("circom", [
      "src/enrollment.circom",
      "--r1cs",
      "--wasm",
      "-l",
      "node_modules",
      "-l",
      "node_modules/circomlib/circuits",
      "-o",
      "build",
    ], { stdio: "inherit" });
  }
}

function buildValidInput() {
  const keys = ["attester-key-1", "attester-key-2"].map((s) => {
    const priv = Buffer.from(keccak256(toUtf8Bytes(s)).slice(2), "hex");
    const [Ax, Ay] = derivePublicKey(priv);
    const pqKeyHash = BigInt(id("pq-" + s)) >> 8n;
    return { priv, Ax: BigInt(Ax), Ay: BigInt(Ay), pqKeyHash, leaf: poseidon3([Ax, Ay, pqKeyHash]) };
  });
  const tree = new LeanIMT((a, b) => poseidon2([a, b]));
  keys.forEach((k) => tree.insert(k.leaf));

  const ident = new Identity(id("unit-test-citizen"));
  const districtId = BigInt(id("district-1")) >> 8n;
  const dun = 4242n;
  const epochMonth = 202610n;
  const m = poseidon4([dun, districtId, epochMonth, ident.commitment]);
  const sig = signMessage(keys[0].priv, m);
  const mp = tree.generateProof(0);
  const siblings = [...mp.siblings, ...Array(MAX_DEPTH - mp.siblings.length).fill(0n)];

  return {
    attesterRoot: tree.root,
    districtId,
    dun,
    identityCommitment: ident.commitment,
    epochMonth,
    attesterAx: keys[0].Ax,
    attesterAy: keys[0].Ay,
    pqKeyHash: keys[0].pqKeyHash,
    sigR8x: BigInt(sig.R8[0]),
    sigR8y: BigInt(sig.R8[1]),
    sigS: BigInt(sig.S),
    keyDepth: mp.siblings.length,
    keyIndex: mp.index,
    keySiblings: siblings,
    identitySecret: ident.secretScalar,
  };
}

async function checkWitness(input, wtnsPath) {
  await snarkjs.wtns.calculate(input, WASM, wtnsPath);
  const ok = await snarkjs.wtns.check(R1CS, wtnsPath);
  rmSync(wtnsPath, { force: true });
  return ok;
}

test("enrollment circuit: valid witness satisfies R1CS", async () => {
  ensureCompiled();
  const input = buildValidInput();
  const ok = await checkWitness(input, "build/test_valid.wtns");
  assert.equal(ok, true);
});

test("enrollment circuit: rejects wrong identity secret", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.identitySecret = new Identity(id("wrong-citizen")).secretScalar;
  await assert.rejects(() => checkWitness(input, "build/test_bad_secret.wtns"));
});

test("enrollment circuit: rejects wrong Merkle path", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.keySiblings[0] = input.keySiblings[0] + 1n;
  await assert.rejects(() => checkWitness(input, "build/test_bad_merkle.wtns"));
});

test("enrollment circuit: rejects zero DUN", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.dun = 0n;
  await assert.rejects(() => checkWitness(input, "build/test_zero_dun.wtns"));
});

test("enrollment circuit: rejects tampered districtId", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.districtId = BigInt(id("district-2")) >> 8n;
  await assert.rejects(() => checkWitness(input, "build/test_bad_district.wtns"));
});

test("enrollment circuit: Groth16 prove and verify when zkey is present", async (t) => {
  if (!existsSync(ZKEY) || !existsSync(VKEY)) {
    t.skip("no local enrollment.zkey present");
    return;
  }
  const input = buildValidInput();
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, WASM, ZKEY);
  const vk = JSON.parse(readFileSync(VKEY, "utf8"));
  assert.equal(await snarkjs.groth16.verify(vk, publicSignals, proof), true);

  const tampered = [...publicSignals];
  tampered[2] = (BigInt(tampered[2]) + 1n).toString();
  assert.equal(await snarkjs.groth16.verify(vk, tampered, proof), false);
});
