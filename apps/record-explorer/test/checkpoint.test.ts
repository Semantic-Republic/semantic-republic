import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Checkpoint, signingBytes } from "../src/core.js";
import { mockLog } from "../src/log.js";
import { makeSigner } from "../src/sig.js";
import {
  signCheckpoint, verifyCheckpointSignatures, checkpointSigningBytes, SignedCheckpoint, CheckpointSignerKeys,
  SLH_DSA_SHA2_128S, CHECKPOINT_LABEL,
} from "../src/checkpoint.js";
import { testCheckpointSigners, publicCheckpointSignerSet } from "../src/checkpointkeys.js";
import { checkContinuity, SAVED_CHECKPOINT_KEY, CheckpointStore } from "../src/continuity.js";

const here = dirname(fileURLToPath(import.meta.url));
const log = await mockLog();
const cp: Checkpoint = await log.checkpoint("2026-01-01T00:00:00.000Z");
const signers: CheckpointSignerKeys[] = await testCheckpointSigners();
const set = publicCheckpointSignerSet(signers);
const flip = (x: string) => (x[0] === "0" ? "1" : "0") + x.slice(1);

const all = await signCheckpoint(cp, signers);
const three = await signCheckpoint(cp, signers.slice(0, 3));
const two = await signCheckpoint(cp, signers.slice(0, 2));

test("checkpoint signer keys are deterministic, test-only, and distinct per signer", async () => {
  const again = publicCheckpointSignerSet(await testCheckpointSigners());
  assert.deepEqual(again, set);
  assert.equal(set.testOnly, true);
  assert.equal(set.threshold, 3);
  assert.equal(set.signers.length, 5);
  for (const s of set.signers) assert.deepEqual(s.keys.map((k) => k.alg), ["ml-dsa-65", "ed25519", SLH_DSA_SHA2_128S]);
  const kids = set.signers.flatMap((s) => s.keys.map((k) => k.kid));
  assert.equal(new Set(kids).size, kids.length);
  assert.ok(!JSON.stringify(set).includes("secretKey"));
});

test("signed checkpoint message is domain separated and covers treeSize, root and time", () => {
  const bytes = new TextDecoder().decode(checkpointSigningBytes(cp));
  assert.ok(bytes.startsWith(CHECKPOINT_LABEL + "\u0000"));
  assert.ok(bytes.endsWith(JSON.stringify({ root: cp.root, time: cp.time, treeSize: cp.treeSize })));
  const { sigs: _s, ...rest } = all;
  assert.deepEqual(rest, cp);
  assert.equal(all.sigs.length, 15);
});

test("a checkpoint signed by 3 distinct signers, each with all three algorithms, is accepted", async () => {
  const v = await verifyCheckpointSignatures(three, set);
  assert.equal(v.ok, true);
  assert.equal(v.verified, 3);
  assert.equal(v.signers, 5);
  assert.equal(v.threshold, 3);
  const full = await verifyCheckpointSignatures(all, set);
  assert.equal(full.ok, true);
  assert.equal(full.verified, 5);
});

test("a checkpoint signed by only 2 signers is rejected", async () => {
  const v = await verifyCheckpointSignatures(two, set);
  assert.equal(v.ok, false);
  assert.equal(v.verified, 2);
  assert.equal((await verifyCheckpointSignatures({ ...cp, sigs: [] }, set)).ok, false);
  assert.equal((await verifyCheckpointSignatures(cp, set)).ok, false);
});

test("a signer missing any one of its three signatures does not count", async () => {
  for (const alg of ["ml-dsa-65", "ed25519", SLH_DSA_SHA2_128S]) {
    const sigs = three.sigs.filter((s) => !(s.signer === "checkpoint-signer-1" && s.alg === alg));
    const v = await verifyCheckpointSignatures({ ...cp, sigs }, set);
    assert.equal(v.verified, 2, alg);
    assert.equal(v.ok, false, alg);
  }
});

test("a signer with any one of its three signatures invalid does not count", async () => {
  for (const alg of ["ml-dsa-65", "ed25519", SLH_DSA_SHA2_128S]) {
    const sigs = three.sigs.map((s) => (s.signer === "checkpoint-signer-1" && s.alg === alg
      ? { ...s, value: s.value.slice(0, 8) + (s.value[8] === "A" ? "B" : "A") + s.value.slice(9) } : s));
    const v = await verifyCheckpointSignatures({ ...cp, sigs }, set);
    assert.equal(v.verified, 2, alg);
    assert.equal(v.ok, false, alg);
  }
});

test("the same signer repeated 3 times counts once and the checkpoint is rejected", async () => {
  const one = all.sigs.filter((s) => s.signer === "checkpoint-signer-1");
  const v = await verifyCheckpointSignatures({ ...cp, sigs: [...one, ...one, ...one] }, set);
  assert.equal(v.verified, 1);
  assert.equal(v.ok, false);
  const mixed = await verifyCheckpointSignatures({ ...cp, sigs: [...one, ...one, ...two.sigs] }, set);
  assert.equal(mixed.verified, 2);
  assert.equal(mixed.ok, false);
});

test("a signature from an unknown signer does not count", async () => {
  const stranger = all.sigs.filter((s) => s.signer === "checkpoint-signer-3").map((s) => ({ ...s, signer: "someone-else" }));
  const v = await verifyCheckpointSignatures({ ...cp, sigs: [...two.sigs, ...stranger] }, set);
  assert.equal(v.verified, 2);
  assert.equal(v.ok, false);
});

test("signatures whose alg or kid does not match the signer's key do not count", async () => {
  const other = all.sigs.find((s) => s.signer === "checkpoint-signer-4" && s.alg === "ed25519")!;
  const wrongKid = three.sigs.map((s) => (s.signer === "checkpoint-signer-1" && s.alg === "ed25519" ? { ...s, kid: other.kid } : s));
  assert.equal((await verifyCheckpointSignatures({ ...cp, sigs: wrongKid }, set)).ok, false);
  const wrongAlg = three.sigs.map((s) => (s.signer === "checkpoint-signer-1" && s.alg === "ed25519" ? { ...s, alg: "ml-dsa-65" } : s));
  assert.equal((await verifyCheckpointSignatures({ ...cp, sigs: wrongAlg }, set)).ok, false);
  // A signature copied from another signer does not verify under this signer's keys.
  const copied = three.sigs.map((s) => (s.signer === "checkpoint-signer-1" && s.alg === "ed25519" ? { ...s, value: other.value } : s));
  assert.equal((await verifyCheckpointSignatures({ ...cp, sigs: copied }, set)).ok, false);
});

test("changing treeSize, root or time after signing makes the checkpoint fail", async () => {
  for (const changed of [{ ...all, treeSize: all.treeSize + 1 }, { ...all, root: flip(all.root) }, { ...all, time: "2026-01-02T00:00:00.000Z" }]) {
    const v = await verifyCheckpointSignatures(changed, set);
    assert.equal(v.ok, false);
    assert.equal(v.verified, 0);
  }
});

test("an entry signature cannot be accepted as a checkpoint signature", async () => {
  const e = log.events[0];
  assert.ok(e.sig && e.sig.length === 2);
  // Entry signatures placed on the checkpoint, named as a checkpoint signer, do not verify.
  const asCheckpoint = e.sig!.map((s) => ({ signer: "checkpoint-signer-1", alg: s.alg, kid: s.kid, value: s.value }));
  const v = await verifyCheckpointSignatures({ ...cp, sigs: [...two.sigs, ...asCheckpoint] }, set);
  assert.equal(v.ok, false);
  // Even if a checkpoint signer's key signed the entry bytes, that signature is over different bytes.
  const entrySigner = makeSigner(signers[0].keys.filter((k) => k.alg !== SLH_DSA_SHA2_128S));
  const { sig: _sig, ...unsigned } = e;
  const forged = (await entrySigner(unsigned as typeof e)).map((s) => ({ signer: "checkpoint-signer-1", ...s }));
  assert.notDeepEqual(signingBytes(unsigned as typeof e), checkpointSigningBytes(cp));
  const w = await verifyCheckpointSignatures({ ...cp, sigs: [...two.sigs, ...forged] }, set);
  assert.equal(w.ok, false);
  // And a checkpoint signature does not verify as an entry signature.
  const { HybridVerifier } = await import("../src/sig.js");
  const { verifySignatures, PRODUCING_BODY_POLICY } = await import("../src/core.js");
  const cpSigs = all.sigs.filter((s) => s.signer === "checkpoint-signer-1").map(({ alg, kid, value }) => ({ alg, kid, value }));
  const entryKeys = signers[0].keys.map((k) => ({ alg: k.alg, kid: k.kid, key: Buffer.from(k.publicKey).toString("base64") }));
  assert.equal(await verifySignatures({ ...unsigned, sig: cpSigs } as typeof e, new HybridVerifier(entryKeys), PRODUCING_BODY_POLICY), false);
});

test("malformed checkpoints, signatures and signer sets are rejected without throwing", async () => {
  const bad: unknown[] = [null, undefined, 1, "x", [], {}, { ...cp, sigs: null }, { ...cp, sigs: "x" },
    { ...cp, sigs: [null, 1, "s", {}, { signer: 1 }] },
    { ...cp, sigs: three.sigs.map((s) => ({ ...s, value: "!!not base64!!" })) },
    { ...cp, sigs: three.sigs.map((s) => ({ ...s, value: 5 })) },
    { ...cp, treeSize: "12" }, { ...cp, root: 7 }];
  for (const b of bad) assert.equal((await verifyCheckpointSignatures(b, set)).ok, false, JSON.stringify(b));
  for (const s of [null, {}, { threshold: 0, signers: set.signers }, { threshold: 3 }, { threshold: "3", signers: set.signers },
    { threshold: 3, signers: "x" }]) {
    assert.equal((await verifyCheckpointSignatures(all, s)).ok, false);
  }
});

test("threshold and signer list are configurable", async () => {
  assert.equal((await verifyCheckpointSignatures(two, { ...set, threshold: 2 })).ok, true);
  assert.equal((await verifyCheckpointSignatures(three, { ...set, threshold: 4 })).ok, false);
  const subset = { ...set, signers: set.signers.slice(0, 3) };
  const v = await verifyCheckpointSignatures(all, subset);
  assert.equal(v.verified, 3);
  assert.equal(v.signers, 3);
  assert.equal(v.ok, true);
});

class MemoryStore implements CheckpointStore {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

test("continuity saves a checkpoint only after its signatures verify", async () => {
  const savedOf = (c: Checkpoint) => JSON.stringify({ treeSize: c.treeSize, root: c.root, time: c.time });
  const noProof = async () => { throw new Error("no proof expected"); };
  // First visit with valid signatures saves.
  let store = new MemoryStore();
  let out = await checkContinuity({ ok: true, store }, all, noProof, (await verifyCheckpointSignatures(all, set)).ok);
  assert.equal(out.state, "first-visit");
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedOf(all));
  // First visit with failed signatures saves nothing.
  store = new MemoryStore();
  out = await checkContinuity({ ok: true, store }, all, noProof, false);
  assert.equal(out.state, "signatures-failed");
  assert.equal(out.warning, true);
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), null);
  // A later, larger checkpoint with failed signatures does not replace the saved one.
  const old = await log.checkpointAt(3, cp.time);
  store = new MemoryStore();
  store.setItem(SAVED_CHECKPOINT_KEY, savedOf(old));
  let fetched = 0;
  out = await checkContinuity({ ok: true, store }, all, async () => { fetched++; return null; }, false);
  assert.equal(out.state, "signatures-failed");
  assert.equal(fetched, 0);
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedOf(old));
  // The same later checkpoint with valid signatures is compared and saved.
  out = await checkContinuity({ ok: true, store }, all, async (from, to) => log.consistency(from, to), true);
  assert.equal(out.state, "consistent");
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedOf(all));
});

test("command-line verifier checks a signed checkpoint against a signer set file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "record-checkpoint-"));
  try {
    const cli = join(here, "..", "src", "verify-files.js");
    const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
    const f = (name: string, v: unknown) => { const p = join(dir, name); writeFileSync(p, JSON.stringify(v)); return p; };
    const keys = f("keys.json", { testOnly: true, keys: [], checkpointSigners: set });
    const setOnly = f("set.json", set);
    let r = run("checkpoint", f("three.json", three), keys);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /OK: Checkpoint signatures: 3 of 5 signers verified \(3 required, test-only keys\)/);
    r = run("checkpoint", f("all.json", all), setOnly);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    r = run("checkpoint", f("two.json", two), keys);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /FAIL: Checkpoint signatures: 2 of 5/);
    r = run("checkpoint", f("changed.json", { ...all, root: flip(all.root) }), keys);
    assert.equal(r.status, 1);
    r = run("checkpoint", f("all.json", all), f("nokeys.json", { testOnly: true, keys: [] }));
    assert.equal(r.status, 1);
    assert.equal(run("checkpoint", f("all.json", all)).status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("explorer serves co-signed checkpoints and the checkpoint signer set", async () => {
  const server = spawn(process.execPath, [join(here, "..", "src", "server.js")], { env: { ...process.env, PORT: "0" } });
  try {
    const base = await new Promise<string>((resolve, reject) => {
      server.stdout.on("data", (b: Buffer) => { const m = /http:\/\/localhost:(\d+)/.exec(String(b)); if (m) resolve(`http://localhost:${m[1]}`); });
      server.on("exit", (c) => reject(new Error("server exited " + c)));
    });
    const get = async (p: string) => fetch(base + p);
    const keys = await (await get("/keys")).json() as { testOnly: boolean; keys: { alg: string }[]; checkpointSigners: typeof set };
    assert.equal(keys.testOnly, true);
    assert.deepEqual(keys.keys.map((k) => k.alg), ["ml-dsa-65", "ed25519", "ml-dsa-65", "ed25519"]);
    assert.equal(keys.checkpointSigners.testOnly, true);
    assert.equal(keys.checkpointSigners.threshold, 3);
    assert.equal(keys.checkpointSigners.signers.length, 5);
    const latest = await (await get("/checkpoints/latest")).json() as SignedCheckpoint;
    assert.equal(latest.sigs.length, 15);
    assert.equal((await verifyCheckpointSignatures(latest, keys.checkpointSigners)).ok, true);
    const old = await (await get("/checkpoints/3")).json() as SignedCheckpoint;
    assert.equal(old.treeSize, 3);
    assert.equal((await verifyCheckpointSignatures(old, keys.checkpointSigners)).ok, true);
    for (const p of ["/checkpoint.js", "/vendor/@noble/post-quantum/slh-dsa.js"]) assert.equal((await get(p)).status, 200, p);
    for (const p of ["/checkpointkeys.js", "/testkeys.js"]) assert.equal((await get(p)).status, 404, p);
  } finally {
    server.kill();
  }
});
