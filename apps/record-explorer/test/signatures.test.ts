import { test } from "node:test";
import assert from "node:assert/strict";
import { CivicEvent, entryHash, verifySignatures, verifyEvent, verifyChain, requiredAlgorithms, toB64, fromB64,
  PRODUCING_BODY_POLICY, SignaturePolicy } from "../src/core.js";
import { HybridVerifier, makeSigner, publicKeys, ML_DSA_65, ED25519, SigningKey } from "../src/sig.js";
import { testSigningKeys } from "../src/testkeys.js";
import { mockLog, RecordLog, REPLACEMENT_KEY_LABEL } from "../src/log.js";
import { deriveKeyHistory, checkEntryKeys } from "../src/keyhistory.js";

const keys = await testSigningKeys();
const verifier = new HybridVerifier(publicKeys(keys));
const only = (alg: string) => keys.filter((k) => k.alg === alg);

async function signedEvent(signWith: SigningKey[] = keys): Promise<CivicEvent> {
  const log = new RecordLog(makeSigner(signWith));
  return log.append({ type: "official.post", time: "2026-10-05T14:00:00Z", actor: { kind: "office", id: "office:sd-house-12" },
    body: { text: "Progress report." }, cause: null });
}

test("test keys are deterministic and of the expected sizes", async () => {
  const again = await testSigningKeys();
  assert.deepEqual(publicKeys(again), publicKeys(keys));
  assert.equal(only(ML_DSA_65)[0].publicKey.length, 1952);
  assert.equal(only(ED25519)[0].publicKey.length, 32);
});

test("an entry with both valid signatures is accepted", async () => {
  const e = await signedEvent();
  assert.deepEqual(e.sig!.map((s) => s.alg), [ML_DSA_65, ED25519]);
  assert.equal(fromB64(e.sig![0].value).length, 3309);
  assert.ok(await verifySignatures(e, verifier));
});

test("an entry signed with only ML-DSA-65 is rejected", async () => {
  assert.equal(await verifySignatures(await signedEvent(only(ML_DSA_65)), verifier), false);
});

test("an entry signed with only Ed25519 is rejected", async () => {
  assert.equal(await verifySignatures(await signedEvent(only(ED25519)), verifier), false);
});

test("an unsigned entry is rejected", async () => {
  const e = await signedEvent();
  delete e.sig;
  assert.equal(await verifySignatures(e, verifier), false);
});

test("an entry whose body changed after signing is rejected", async () => {
  const e = await signedEvent();
  (e.body as { text: string }).text = "A different report.";
  assert.equal(await verifySignatures(e, verifier), false);
  const moved = await signedEvent();
  moved.actor = { ...moved.actor, via: "staffer:sd-house-12/alex-m" };
  assert.equal(await verifySignatures(moved, verifier), false);
});

test("a corrupted signature under either algorithm is rejected", async () => {
  for (const i of [0, 1]) {
    const e = await signedEvent();
    const bytes = fromB64(e.sig![i].value);
    bytes[10] ^= 1;
    e.sig![i] = { ...e.sig![i], value: toB64(bytes) };
    assert.equal(await verifySignatures(e, verifier), false, e.sig![i].alg);
  }
});

test("a valid signature plus a forged duplicate under the same algorithm is rejected", async () => {
  const e = await signedEvent();
  const forged = { ...e.sig![1], value: toB64(new Uint8Array(64)) };
  e.sig = [...e.sig!, forged];
  assert.equal(await verifySignatures(e, verifier), false);
});

test("signatures from unknown keys are rejected", async () => {
  const e = await signedEvent();
  e.sig = e.sig!.map((s) => ({ ...s, kid: "0".repeat(32) }));
  assert.equal(await verifySignatures(e, verifier), false);
  assert.equal(await verifySignatures(await signedEvent(), new HybridVerifier([])), false);
});

test("algorithms beyond the policy are ignored, required ones are not", async () => {
  const e = await signedEvent();
  e.sig = [...e.sig!, { alg: "slh-dsa-sha2-128s", kid: "x", value: "AAAA" }];
  assert.ok(await verifySignatures(e, verifier));
});

test("the policy in force at the entry's seq decides what is required", async () => {
  const policy: SignaturePolicy = [{ fromSeq: 0, required: [ED25519] }, { fromSeq: 1, required: [ML_DSA_65, ED25519] }];
  assert.deepEqual(requiredAlgorithms(policy, 0), [ED25519]);
  assert.deepEqual(requiredAlgorithms(policy, 5), [ML_DSA_65, ED25519]);
  assert.equal(requiredAlgorithms([{ fromSeq: 3, required: [ED25519] }], 2), null);
  const edOnly = await signedEvent(only(ED25519)); // seq 0
  assert.ok(await verifySignatures(edOnly, verifier, policy));
  assert.equal(await verifySignatures({ ...edOnly, seq: 1 }, verifier, policy), false);
  assert.equal(await verifySignatures(await signedEvent(), verifier, []), false);
  assert.equal(await verifySignatures(await signedEvent(), verifier, [{ fromSeq: 0, required: [] }]), false);
  assert.deepEqual(requiredAlgorithms(PRODUCING_BODY_POLICY, 0), [ML_DSA_65, ED25519]);
});

test("the entry hash covers the signature set and the chain links signed entries", async () => {
  const e = await signedEvent();
  const other = { ...e, sig: [e.sig![1], e.sig![0]] };
  assert.notEqual(await entryHash(e), await entryHash(other));
  const log = await mockLog();
  assert.equal(await verifyChain(log.events), -1);
});

test("mock log: every event has valid hybrid signatures and verifies against the checkpoint", async () => {
  const log = await mockLog(), cp = await log.checkpoint();
  // The mock log rotates its keys, so each entry is checked against the keys valid at its seq.
  const allKeys = new HybridVerifier([...publicKeys(keys), ...publicKeys(await testSigningKeys(REPLACEMENT_KEY_LABEL))]);
  for (const e of log.events) {
    assert.ok(await verifySignatures(e, allKeys), `seq ${e.seq}`);
    assert.ok((await checkEntryKeys(e, await deriveKeyHistory(log.events))).ok, `seq ${e.seq}`);
    assert.ok(await verifyEvent(e, await log.receipt(e.seq), cp), `seq ${e.seq}`);
  }
});
