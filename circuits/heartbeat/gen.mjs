// Builds real Heartbeat Circuit proofs and exports the Apache-2.0 Solidity verifier.
// Test-only secrets derived from public strings; dev Powers of Tau only (NOT a production ceremony).
// Outputs:
//   ../../contracts/src/verifiers/HeartbeatGroth16Verifier.sol
//   ../../contracts/test/fixtures/heartbeat.json
import * as snarkjs from "snarkjs";
import { LeanIMT } from "@zk-kit/lean-imt";
import { poseidon2, poseidon4 } from "poseidon-lite";
import { derivePublicKey, signMessage } from "@zk-kit/eddsa-poseidon";
import { Identity } from "@semaphore-protocol/identity";
import { keccak256, toUtf8Bytes, id } from "ethers";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { exportApacheVerifier } from "../export-apache-verifier.mjs";

const ENROLLED_MAX_DEPTH = 20;
const ORACLE_MAX_DEPTH = 10;
const WASM = "build/heartbeat_js/heartbeat.wasm";
const ZKEY = "build/heartbeat.zkey";
const VKEY = "build/vkey.json";

const REV_DOMAIN = 126934225937782n; // "sr-rev"
const HB_NULLIFIER_DOMAIN = 495836817506n; // "sr-hb"
const ORACLE_NOMATCH_DOMAIN = 39284240101195654548494736573484691121000n; // "sr-oracle-nomatch"

const districtField = (name) => BigInt(id(name)) >> 8n;

// Export clean Apache-2.0 verifier from vkey.json.
exportApacheVerifier({
  vkeyPath: VKEY,
  outPath: "../../contracts/src/verifiers/HeartbeatGroth16Verifier.sol",
  contractName: "HeartbeatGroth16Verifier",
  circuitLabel: "circuits/heartbeat",
});

// 3 Death Oracles (2-of-3 threshold).
const oracles = ["death-oracle-1", "death-oracle-2", "death-oracle-3"].map((s) => {
  const priv = Buffer.from(keccak256(toUtf8Bytes(s)).slice(2), "hex");
  const [Ax, Ay] = derivePublicKey(priv);
  return { priv, Ax: BigInt(Ax), Ay: BigInt(Ay), leaf: poseidon2([BigInt(Ax), BigInt(Ay)]) };
});

const oracleTree = new LeanIMT((a, b) => poseidon2([a, b]));
oracles.forEach((o) => oracleTree.insert(o.leaf));

// 2 enrolled citizens in district-1.
const citizens = ["hb-citizen-a", "hb-citizen-b"].map((s) => new Identity(id(s)));
const enrolledTree = new LeanIMT((a, b) => poseidon2([a, b]));
citizens.forEach((c) => enrolledTree.insert(c.commitment));

// A non-empty revocation tree containing an unrelated revoked tag (simulating an active revocation set).
const unrelatedRevTag = poseidon2([new Identity(id("revoked-other")).secretScalar, REV_DOMAIN]);
const revTree = new LeanIMT((a, b) => poseidon2([a, b]));
revTree.insert(unrelatedRevTag);

const vk = JSON.parse(readFileSync(VKEY, "utf8"));

async function prove({ citizenIdx, newSecretSeed, district, epoch, revRoot, oracleIdx1, oracleIdx2 }) {
  const ident = citizens[citizenIdx];
  const newIdent = new Identity(id(newSecretSeed));
  const dField = districtField(district);
  const revTag = poseidon2([ident.secretScalar, REV_DOMAIN]);
  const nullifier = poseidon4([HB_NULLIFIER_DOMAIN, ident.secretScalar, dField, epoch]);
  const noMatchMsg = poseidon4([ORACLE_NOMATCH_DOMAIN, revTag, revRoot, epoch]);

  const o1 = oracles[oracleIdx1];
  const o2 = oracles[oracleIdx2];
  const sig1 = signMessage(o1.priv, noMatchMsg);
  const sig2 = signMessage(o2.priv, noMatchMsg);

  const emp = enrolledTree.generateProof(citizenIdx);
  const omp1 = oracleTree.generateProof(oracleIdx1);
  const omp2 = oracleTree.generateProof(oracleIdx2);

  const pad = (arr, len) => [...arr, ...Array(len - arr.length).fill(0n)];

  const input = {
    districtId: dField,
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

    oracle1Ax: o1.Ax,
    oracle1Ay: o1.Ay,
    oracle1Depth: omp1.siblings.length,
    oracle1Index: omp1.index,
    oracle1Siblings: pad(omp1.siblings, ORACLE_MAX_DEPTH),
    oracle1R8x: BigInt(sig1.R8[0]),
    oracle1R8y: BigInt(sig1.R8[1]),
    oracle1S: BigInt(sig1.S),

    oracle2Ax: o2.Ax,
    oracle2Ay: o2.Ay,
    oracle2Depth: omp2.siblings.length,
    oracle2Index: omp2.index,
    oracle2Siblings: pad(omp2.siblings, ORACLE_MAX_DEPTH),
    oracle2R8x: BigInt(sig2.R8[0]),
    oracle2R8y: BigInt(sig2.R8[1]),
    oracle2S: BigInt(sig2.S),
  };

  const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, WASM, ZKEY);
  if (!(await snarkjs.groth16.verify(vk, publicSignals, proof))) {
    throw new Error("local heartbeat verify failed");
  }
  return {
    epoch: epoch.toString(),
    revRoot: revRoot.toString(),
    nullifier: nullifier.toString(),
    newCommitment: newIdent.commitment.toString(),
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
  enrolledCommitments: citizens.map((c) => c.commitment.toString()),
  enrolledRoot: enrolledTree.root.toString(),
  oracleLeaves: oracles.map((o) => o.leaf.toString()),
  oracleKeysRoot: oracleTree.root.toString(),
  unrelatedRevTag: unrelatedRevTag.toString(),
  nonEmptyRevRoot: revTree.root.toString(),
  citizenAEpoch0: await prove({
    citizenIdx: 0,
    newSecretSeed: "hb-citizen-a-active-e0",
    district: "district-1",
    epoch: 0n,
    revRoot: 0n,
    oracleIdx1: 0,
    oracleIdx2: 1,
  }),
  citizenBEpoch0: await prove({
    citizenIdx: 1,
    newSecretSeed: "hb-citizen-b-active-e0",
    district: "district-1",
    epoch: 0n,
    revRoot: 0n,
    oracleIdx1: 1,
    oracleIdx2: 2,
  }),
  citizenAEpoch1: await prove({
    citizenIdx: 0,
    newSecretSeed: "hb-citizen-a-active-e1",
    district: "district-1",
    epoch: 1n,
    revRoot: 0n,
    oracleIdx1: 0,
    oracleIdx2: 2,
  }),
  citizenAEpoch0WithRev: await prove({
    citizenIdx: 0,
    newSecretSeed: "hb-citizen-a-active-e0-rev",
    district: "district-1",
    epoch: 0n,
    revRoot: revTree.root,
    oracleIdx1: 0,
    oracleIdx2: 1,
  }),
};

mkdirSync("../../contracts/test/fixtures", { recursive: true });
writeFileSync("../../contracts/test/fixtures/heartbeat.json", JSON.stringify(out, null, 2));
console.log("ok heartbeat enrolledRoot", out.enrolledRoot, "oracleKeysRoot", out.oracleKeysRoot);
process.exit(0);
