import test, { after } from "node:test";

after(async () => {
  if (globalThis.curve_bn128) await globalThis.curve_bn128.terminate();
});
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import * as snarkjs from "snarkjs";
import { LeanIMT } from "@zk-kit/lean-imt";
import { poseidon2, poseidon4 } from "poseidon-lite";
import { derivePublicKey, signMessage } from "@zk-kit/eddsa-poseidon";
import { Identity } from "@semaphore-protocol/identity";
import { keccak256, toUtf8Bytes, id } from "ethers";

const ENROLLED_MAX_DEPTH = 20;
const ORACLE_MAX_DEPTH = 10;
const R1CS = "build/heartbeat.r1cs";
const WASM = "build/heartbeat_js/heartbeat.wasm";
const ZKEY = "build/heartbeat.zkey";
const VKEY = "build/vkey.json";

const REV_DOMAIN = 126934225937782n;
const HB_NULLIFIER_DOMAIN = 495836817506n;
const ORACLE_NOMATCH_DOMAIN = 39284240101195654548494736573484691121000n;

function ensureCompiled() {
  if (!existsSync(R1CS) || !existsSync(WASM)) {
    mkdirSync("build", { recursive: true });
    execFileSync("circom", [
      "src/heartbeat.circom",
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

function buildValidInput({ revRoot = 0n, epoch = 0n } = {}) {
  const oracles = ["death-oracle-1", "death-oracle-2", "death-oracle-3"].map((s) => {
    const priv = Buffer.from(keccak256(toUtf8Bytes(s)).slice(2), "hex");
    const [Ax, Ay] = derivePublicKey(priv);
    return { priv, Ax: BigInt(Ax), Ay: BigInt(Ay), leaf: poseidon2([BigInt(Ax), BigInt(Ay)]) };
  });
  const oracleTree = new LeanIMT((a, b) => poseidon2([a, b]));
  oracles.forEach((o) => oracleTree.insert(o.leaf));

  const citizens = ["hb-unit-a", "hb-unit-b"].map((s) => new Identity(id(s)));
  const enrolledTree = new LeanIMT((a, b) => poseidon2([a, b]));
  citizens.forEach((c) => enrolledTree.insert(c.commitment));

  const ident = citizens[0];
  const newIdent = new Identity(id("hb-unit-a-active-" + epoch.toString()));
  const districtId = BigInt(id("district-1")) >> 8n;
  const revTag = poseidon2([ident.secretScalar, REV_DOMAIN]);
  const nullifier = poseidon4([HB_NULLIFIER_DOMAIN, ident.secretScalar, districtId, epoch]);
  const noMatchMsg = poseidon4([ORACLE_NOMATCH_DOMAIN, revTag, revRoot, epoch]);

  const sig1 = signMessage(oracles[0].priv, noMatchMsg);
  const sig2 = signMessage(oracles[1].priv, noMatchMsg);
  const emp = enrolledTree.generateProof(0);
  const omp1 = oracleTree.generateProof(0);
  const omp2 = oracleTree.generateProof(1);
  const pad = (arr, len) => [...arr, ...Array(len - arr.length).fill(0n)];

  return {
    districtId,
    enrolledRoot: enrolledTree.root,
    revRoot,
    oracleKeysRoot: oracleTree.root,
    epoch,
    nullifier,
    newCommitment: newIdent.commitment,

    identitySecret: ident.secretScalar,
    enrolledDepth: emp.siblings.length,
    enrolledIndex: emp.index,
    enrolledSiblings: pad(emp.siblings, ENROLLED_MAX_DEPTH),

    newIdentitySecret: newIdent.secretScalar,

    oracle1Ax: oracles[0].Ax,
    oracle1Ay: oracles[0].Ay,
    oracle1Depth: omp1.siblings.length,
    oracle1Index: omp1.index,
    oracle1Siblings: pad(omp1.siblings, ORACLE_MAX_DEPTH),
    oracle1R8x: BigInt(sig1.R8[0]),
    oracle1R8y: BigInt(sig1.R8[1]),
    oracle1S: BigInt(sig1.S),

    oracle2Ax: oracles[1].Ax,
    oracle2Ay: oracles[1].Ay,
    oracle2Depth: omp2.siblings.length,
    oracle2Index: omp2.index,
    oracle2Siblings: pad(omp2.siblings, ORACLE_MAX_DEPTH),
    oracle2R8x: BigInt(sig2.R8[0]),
    oracle2R8y: BigInt(sig2.R8[1]),
    oracle2S: BigInt(sig2.S),
  };
}

async function checkWitness(input, wtnsPath) {
  await snarkjs.wtns.calculate(input, WASM, wtnsPath);
  const ok = await snarkjs.wtns.check(R1CS, wtnsPath);
  rmSync(wtnsPath, { force: true });
  return ok;
}

test("heartbeat circuit: valid witness satisfies R1CS (empty & non-empty revRoot)", async () => {
  ensureCompiled();
  assert.equal(await checkWitness(buildValidInput({ revRoot: 0n, epoch: 0n }), "build/test_hb_0.wtns"), true);
  assert.equal(await checkWitness(buildValidInput({ revRoot: 123456789n, epoch: 1n }), "build/test_hb_1.wtns"), true);
});

test("heartbeat circuit: rejects wrong identity secret", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.identitySecret = new Identity(id("other-citizen")).secretScalar;
  await assert.rejects(() => checkWitness(input, "build/test_hb_bad_secret.wtns"));
});

test("heartbeat circuit: rejects wrong enrolled Merkle path", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.enrolledSiblings[0] = input.enrolledSiblings[0] + 1n;
  await assert.rejects(() => checkWitness(input, "build/test_hb_bad_merkle.wtns"));
});

test("heartbeat circuit: rejects duplicate oracle signing twice (enforces 2-of-N distinct)", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.oracle2Ax = input.oracle1Ax;
  input.oracle2Ay = input.oracle1Ay;
  input.oracle2Depth = input.oracle1Depth;
  input.oracle2Index = input.oracle1Index;
  input.oracle2Siblings = [...input.oracle1Siblings];
  input.oracle2R8x = input.oracle1R8x;
  input.oracle2R8y = input.oracle1R8y;
  input.oracle2S = input.oracle1S;
  await assert.rejects(() => checkWitness(input, "build/test_hb_dup_oracle.wtns"));
});

test("heartbeat circuit: rejects tampered revRoot", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.revRoot = 999n;
  await assert.rejects(() => checkWitness(input, "build/test_hb_bad_rev.wtns"));
});

test("heartbeat circuit: rejects reusing enrolled secret as active-epoch secret", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.newIdentitySecret = input.identitySecret;
  await assert.rejects(() => checkWitness(input, "build/test_hb_reused_secret.wtns"));
});

test("heartbeat circuit: rejects wrong nullifier", async () => {
  ensureCompiled();
  const input = buildValidInput();
  input.nullifier = input.nullifier + 1n;
  await assert.rejects(() => checkWitness(input, "build/test_hb_bad_null.wtns"));
});

test("heartbeat circuit: Groth16 prove and verify when zkey is present", async (t) => {
  if (!existsSync(ZKEY) || !existsSync(VKEY)) {
    t.skip("no local heartbeat.zkey present");
    return;
  }
  const input = buildValidInput();
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, WASM, ZKEY);
  const vk = JSON.parse(readFileSync(VKEY, "utf8"));
  assert.equal(await snarkjs.groth16.verify(vk, publicSignals, proof), true);

  const tampered = [...publicSignals];
  tampered[5] = (BigInt(tampered[5]) + 1n).toString();
  assert.equal(await snarkjs.groth16.verify(vk, tampered, proof), false);
});
