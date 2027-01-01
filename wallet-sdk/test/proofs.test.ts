import { after, test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CitizenCredential } from "../src/identity.js";
import { DEFAULT_ACTIONS_DOMAIN } from "../src/nullifiers.js";
import {
  encodeGroth16Proof,
  generateActionProof,
  loadEnrollmentFixture,
  loadHeartbeatFixture,
  snarkjsProofToPoints,
  verifyActionProofOffchain,
} from "../src/proofs.js";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..", "..", "..");
const fixturesDir = join(repoRoot, "contracts", "test", "fixtures");

test("snarkjsProofToPoints swaps G2 inner coordinates and encodes to 256-byte ABI payload", () => {
  const pts = snarkjsProofToPoints({
    pi_a: ["1", "2", "1"],
    pi_b: [
      ["10", "20"],
      ["30", "40"],
      ["1", "0"],
    ],
    pi_c: ["5", "6", "1"],
  });
  assert.deepEqual(pts.b, [
    ["20", "10"],
    ["40", "30"],
  ]);
  const encoded = encodeGroth16Proof(pts);
  // 8 uint256 slots = 256 bytes = 512 hex chars + "0x"
  assert.equal(encoded.length, 2 + 512);
});

test("dev enrollment and heartbeat fixtures load with matching citizen commitments", async () => {
  const enr = await loadEnrollmentFixture(join(fixturesDir, "enrollment.json"), "citizenA");
  const citizenA = CitizenCredential.fromTestSeed("test-citizen-a");
  assert.equal(enr.signals.identityCommitment, citizenA.commitment);
  assert.equal(enr.proof.length, 2 + 512);

  const hb = await loadHeartbeatFixture(join(fixturesDir, "heartbeat.json"), "citizenAEpoch0");
  assert.equal(hb.signals.epoch, 0n);
  assert.equal(hb.enrolledCommitments.length, 2);
  assert.equal(hb.proof.length, 2 + 512);
});

test("generateActionProof produces valid Semaphore v4 proofs with deterministic same-scope nullifiers", async () => {
  const c1 = CitizenCredential.fromTestSeed("unit-citizen-1");
  const c2 = CitizenCredential.fromTestSeed("unit-citizen-2");
  const members = [c1.commitment, c2.commitment];

  const first = await generateActionProof({
    identity: c1.semaphoreIdentity,
    groupCommitments: members,
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 31337n,
    actionType: "vote",
    contextId: "proposal-1",
    payload: "approve",
  });
  assert.equal(await verifyActionProofOffchain(first.proof), true);

  // Same citizen + same scope with a different payload MUST produce the identical nullifier (double-vote defense).
  const duplicate = await generateActionProof({
    identity: c1.semaphoreIdentity,
    groupCommitments: members,
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 31337n,
    actionType: "vote",
    contextId: "proposal-1",
    payload: "reject",
  });
  assert.equal(duplicate.proof.nullifier, first.proof.nullifier);
  assert.notEqual(duplicate.message, first.message);

  // Same citizen + different proposal produces an unlinkable nullifier.
  const otherProposal = await generateActionProof({
    identity: c1.semaphoreIdentity,
    groupCommitments: members,
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 31337n,
    actionType: "vote",
    contextId: "proposal-2",
    payload: "approve",
  });
  assert.equal(await verifyActionProofOffchain(otherProposal.proof), true);
  assert.notEqual(otherProposal.proof.nullifier, first.proof.nullifier);

  // Different citizen on the same proposal produces a distinct nullifier.
  const otherCitizen = await generateActionProof({
    identity: c2.semaphoreIdentity,
    groupCommitments: members,
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 31337n,
    actionType: "vote",
    contextId: "proposal-1",
    payload: "approve",
  });
  assert.equal(await verifyActionProofOffchain(otherCitizen.proof), true);
  assert.notEqual(otherCitizen.proof.nullifier, first.proof.nullifier);
});

after(async () => {
  await (globalThis as unknown as { curve_bn128?: { terminate?: () => Promise<void> } }).curve_bn128?.terminate?.();
});
