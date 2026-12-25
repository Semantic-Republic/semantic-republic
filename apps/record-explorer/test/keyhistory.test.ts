import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CivicEvent, entryHash } from "../src/core.js";
import { makeSigner, publicKeys, ML_DSA_65, ED25519 } from "../src/sig.js";
import { testSigningKeys } from "../src/testkeys.js";
import { RecordLog, mockLog, publishBody, revokeBody, REPLACEMENT_KEY_LABEL } from "../src/log.js";
import { deriveKeyHistory, checkEntryKeys, checkLogKeys, keysValidAt, logMatchesCheckpoint, readLogFile,
  KEY_PUBLISH, KEY_REVOKE, KeyHistory } from "../src/keyhistory.js";
import { verifyExportLines } from "../src/query.js";
import { signCheckpoint } from "../src/checkpoint.js";
import { testCheckpointSigners, publicCheckpointSignerSet } from "../src/checkpointkeys.js";

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, "..", "src", "verify-files.js");
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

const A = await testSigningKeys();
const B = await testSigningKeys(REPLACEMENT_KEY_LABEL);
const C = await testSigningKeys("third-test-only");
const admin = { kind: "system", id: "republic" };
const t = (n: number) => new Date(Date.UTC(2026, 9, 1, 14, n)).toISOString();
const post = (n: number) => ({ type: "official.post", time: t(n), actor: { kind: "office", id: "office:sd-house-12" },
  body: { text: `post ${n}` }, cause: null });

/** A log with the append check on, bootstrapped with key set A. */
async function bootstrapped(): Promise<RecordLog> {
  const log = new RecordLog(makeSigner(A), true);
  await log.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
  return log;
}
const accepted = async (log: RecordLog, seq: number) => (await checkEntryKeys(log.events[seq], await deriveKeyHistory(log.events))).ok;

/**
 * Build a log without the append check, so invalid entries can be placed in it, and re-chain and re-sign it.
 * `signWith(seq)` picks the keys that sign each seq.
 */
async function uncheckedLog(build: (log: RecordLog) => Promise<void>, signWith: (seq: number, e: CivicEvent) => typeof A,
  edit?: (events: CivicEvent[]) => void): Promise<CivicEvent[]> {
  const log = new RecordLog();
  await build(log);
  const events = structuredClone(log.events);
  if (edit) edit(events);
  let prev = "0".repeat(64);
  for (let i = 0; i < events.length; i++) {
    events[i].seq = i;
    events[i].prev = prev;
    delete events[i].sig;
    events[i].sig = await makeSigner(signWith(i, events[i]))(events[i]);
    prev = await entryHash(events[i]);
  }
  return events;
}

const rejects = async (log: RecordLog, e: Parameters<RecordLog["append"]>[0], why: string) => {
  const before = log.events.length;
  await assert.rejects(() => log.append(e), /append rejected/, why);
  assert.equal(log.events.length, before, "a rejected entry is not appended");
};

test("mock log key history: bootstrap, replacement publish, and revocation", async () => {
  const log = await mockLog();
  const h = await deriveKeyHistory(log.events);
  assert.equal(h.bootstrapped, true);
  assert.equal(h.administrator, "republic");
  assert.deepEqual(h.changes.map((c) => [c.seq, c.type, c.bootstrap]), [[0, KEY_PUBLISH, true], [13, KEY_PUBLISH, false], [15, KEY_REVOKE, false]]);
  assert.equal(h.keys.length, 4);
  for (const k of h.keys.filter((k) => A.some((a) => a.kid === k.kid))) {
    assert.equal(k.publishedSeq, 0);
    assert.equal(k.revokedSeq, 15);
  }
  for (const k of h.keys.filter((k) => B.some((b) => b.kid === k.kid))) {
    assert.equal(k.publishedSeq, 13);
    assert.equal(k.revokedSeq, null);
  }
  assert.deepEqual(h.rejected, []);
  const all = await checkLogKeys(log.events);
  assert.equal(all.ok, true, JSON.stringify(all.failures));
});

test("a key counts only after the seq that published it", async () => {
  const log = await bootstrapped();
  await log.append(post(1));
  await log.append({ type: KEY_PUBLISH, time: t(2), actor: admin, body: publishBody(B), cause: null });
  const h = await deriveKeyHistory(log.events);
  const bKids = B.map((k) => k.kid);
  assert.ok(!keysValidAt(h, 2).some((k) => bKids.includes(k.kid)), "not valid at the publishing seq");
  assert.ok(keysValidAt(h, 3).every((k) => true) && bKids.every((kid) => keysValidAt(h, 3).some((k) => k.kid === kid)), "valid from the next seq");

  // An entry signed with B before B is published is rejected by the append check.
  const early = new RecordLog(makeSigner(A), true);
  await early.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
  early.setSigner(makeSigner(B));
  await rejects(early, post(1), "signed before publish");

  // The same entry placed in an unchecked log fails verification.
  const events = await uncheckedLog(async (l) => {
    await l.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
    await l.append(post(1));
    await l.append({ type: KEY_PUBLISH, time: t(2), actor: admin, body: publishBody(B), cause: null });
  }, (seq) => (seq === 1 ? B : A));
  const hist = await deriveKeyHistory(events);
  assert.equal((await checkEntryKeys(events[1], hist)).ok, false);
  assert.equal((await checkEntryKeys(events[2], hist)).ok, true);
});

test("entries signed before a revocation stay valid; entries at or after it do not", async () => {
  const log = await bootstrapped();
  await log.append(post(1)); // seq 1, signed with A
  await log.append({ type: KEY_PUBLISH, time: t(2), actor: admin, body: publishBody(B), cause: null }); // seq 2
  log.setSigner(makeSigner(B));
  await log.append(post(3)); // seq 3
  await log.append({ type: KEY_REVOKE, time: t(4), actor: admin, body: revokeBody(A), cause: null }); // seq 4
  await log.append(post(5)); // seq 5, signed with B
  for (const s of [0, 1, 2, 3, 4, 5]) assert.equal(await accepted(log, s), true, `seq ${s}`);

  // Boundary: the revocation is at seq 4. A key revoked at seq 4 cannot sign seq 4 or later.
  const h = await deriveKeyHistory(log.events);
  const aKids = A.map((k) => k.kid);
  assert.ok(aKids.every((kid) => keysValidAt(h, 3).some((k) => k.kid === kid)), "valid at seq 3, before the revocation");
  assert.ok(!keysValidAt(h, 4).some((k) => aKids.includes(k.kid)), "not valid at the revoking seq");
  assert.ok(!keysValidAt(h, 5).some((k) => aKids.includes(k.kid)), "not valid after the revocation");

  // Appending an entry signed with the revoked key is rejected.
  log.setSigner(makeSigner(A));
  await rejects(log, post(6), "signed after revoke");

  // In an unchecked log: an entry signed with A at the revocation seq, and one after it, both fail.
  const events = await uncheckedLog(async (l) => {
    await l.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
    await l.append(post(1));
    await l.append({ type: KEY_PUBLISH, time: t(2), actor: admin, body: publishBody(B), cause: null });
    await l.append(post(3));
    await l.append({ type: KEY_REVOKE, time: t(4), actor: admin, body: revokeBody(A), cause: null });
    await l.append(post(5));
  }, (seq) => (seq === 2 || seq === 3 ? A : seq === 4 || seq === 5 ? A : A));
  const hist = await deriveKeyHistory(events);
  assert.equal(hist.changes.some((c) => c.seq === 4 && c.type === KEY_REVOKE), false, "a revocation signed by the revoked keys is rejected");

  const events2 = await uncheckedLog(async (l) => {
    await l.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
    await l.append(post(1));
    await l.append({ type: KEY_PUBLISH, time: t(2), actor: admin, body: publishBody(B), cause: null });
    await l.append(post(3));
    await l.append({ type: KEY_REVOKE, time: t(4), actor: admin, body: revokeBody(A), cause: null });
    await l.append(post(5));
    await l.append(post(6));
  }, (seq) => (seq === 5 || seq === 6 ? A : seq >= 3 ? B : A));
  const h2 = await deriveKeyHistory(events2);
  assert.equal(h2.changes.some((c) => c.seq === 4), true);
  assert.equal((await checkEntryKeys(events2[1], h2)).ok, true, "before revocation");
  assert.equal((await checkEntryKeys(events2[3], h2)).ok, true, "replacement key before revocation");
  assert.equal((await checkEntryKeys(events2[5], h2)).ok, false, "revoked key after revocation");
  assert.equal((await checkEntryKeys(events2[6], h2)).ok, false, "revoked key after revocation");
});

test("unauthorized publish and revoke are rejected", async () => {
  const log = await bootstrapped();
  await rejects(log, { type: KEY_PUBLISH, time: t(1), actor: { kind: "office", id: "office:sd-house-12" }, body: publishBody(B), cause: null }, "publish by another actor");
  await log.append({ type: KEY_PUBLISH, time: t(2), actor: admin, body: publishBody(B), cause: null });
  await rejects(log, { type: KEY_REVOKE, time: t(3), actor: { kind: "body", id: "assembly" }, body: revokeBody(A), cause: null }, "revoke by another actor");

  // Signed by keys that are not valid: a publish signed with an unpublished key set.
  const log2 = await bootstrapped();
  log2.setSigner(makeSigner(C));
  await rejects(log2, { type: KEY_PUBLISH, time: t(1), actor: admin, body: publishBody(B), cause: null }, "publish signed by unknown keys");

  const events = await uncheckedLog(async (l) => {
    await l.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
    await l.append({ type: KEY_PUBLISH, time: t(1), actor: { kind: "office", id: "office:x" }, body: publishBody(B), cause: null });
    await l.append(post(2));
  }, () => A);
  const h = await deriveKeyHistory(events);
  assert.deepEqual(h.rejected.map((r) => r.seq), [1]);
  assert.equal(h.keys.length, 2, "the unauthorized publish adds no keys");
  assert.equal((await checkEntryKeys(events[1], h)).ok, false);
  assert.equal((await checkEntryKeys(events[2], h)).ok, true);
});

test("duplicate publish, re-publish after revoke, and revoke of unknown or revoked keys are rejected", async () => {
  const log = await bootstrapped();
  await rejects(log, { type: KEY_PUBLISH, time: t(1), actor: admin, body: publishBody(A), cause: null }, "duplicate publish");
  await rejects(log, { type: KEY_REVOKE, time: t(1), actor: admin, body: revokeBody(C), cause: null }, "revoke unknown key");
  await log.append({ type: KEY_PUBLISH, time: t(2), actor: admin, body: publishBody(B), cause: null });
  log.setSigner(makeSigner(B));
  await log.append({ type: KEY_REVOKE, time: t(3), actor: admin, body: revokeBody(A), cause: null });
  await rejects(log, { type: KEY_PUBLISH, time: t(4), actor: admin, body: publishBody(A), cause: null }, "re-publish after revoke");
  await rejects(log, { type: KEY_REVOKE, time: t(4), actor: admin, body: revokeBody(A), cause: null }, "revoke twice");

  const events = await uncheckedLog(async (l) => {
    await l.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
    await l.append({ type: KEY_PUBLISH, time: t(1), actor: admin, body: publishBody(B), cause: null });
    await l.append({ type: KEY_REVOKE, time: t(2), actor: admin, body: revokeBody(A), cause: null });
    await l.append({ type: KEY_PUBLISH, time: t(3), actor: admin, body: publishBody(A), cause: null });
    await l.append(post(4));
  }, (seq) => (seq === 2 || seq === 3 ? B : A));
  const h = await deriveKeyHistory(events);
  assert.deepEqual(h.rejected.map((r) => [r.seq, r.reason]), [[3, "a revoked key cannot be published again"]]);
  assert.ok(A.every((a) => h.keys.find((k) => k.kid === a.kid)!.revokedSeq === 2), "the revoked keys stay revoked");
  assert.equal((await checkEntryKeys(events[4], h)).ok, false, "an entry signed with the re-published revoked key fails");
});

test("tampered and malformed key events are rejected", async () => {
  const log = await bootstrapped();
  await rejects(log, { type: KEY_PUBLISH, time: t(1), actor: admin, body: { keys: [] }, cause: null }, "empty keys");
  await rejects(log, { type: KEY_REVOKE, time: t(1), actor: admin, body: {}, cause: null }, "missing keys");
  const wrongKid = publicKeys(B).map((k) => ({ alg: k.alg, kid: k.kid, key: k.key }));
  wrongKid[0] = { ...wrongKid[0], kid: "0".repeat(32) };
  await rejects(log, { type: KEY_PUBLISH, time: t(1), actor: admin, body: { keys: wrongKid }, cause: null }, "kid does not match key");
  const swapped = publicKeys(B).map((k) => ({ alg: k.alg === ML_DSA_65 ? ED25519 : ML_DSA_65, kid: k.kid, key: k.key }));
  await rejects(log, { type: KEY_PUBLISH, time: t(1), actor: admin, body: { keys: swapped }, cause: null }, "wrong alg");
  await rejects(log, { type: KEY_PUBLISH, time: t(1), actor: admin, body: { keys: [{ alg: "rsa", kid: "x", key: "AA==" }] }, cause: null }, "unsupported alg");

  // Tampered bootstrap: change a published key after signing.
  const base = await uncheckedLog(async (l) => {
    await l.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
    await l.append(post(1));
  }, () => A);
  const tampered = structuredClone(base);
  const body = tampered[0].body as { keys: { key: string }[] };
  body.keys[1].key = publicKeys(B)[1].key;
  const hb = await deriveKeyHistory(tampered);
  assert.equal(hb.bootstrapped, false);
  assert.equal((await checkLogKeys(tampered)).ok, false);

  // Tampered later key event: change the replacement publish body after signing.
  const later = await uncheckedLog(async (l) => {
    await l.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(A), cause: null });
    await l.append({ type: KEY_PUBLISH, time: t(1), actor: admin, body: publishBody(B), cause: null });
    await l.append(post(2));
  }, (seq) => (seq === 2 ? B : A));
  assert.equal((await checkLogKeys(later)).ok, true);
  const tl = structuredClone(later);
  (tl[1].body as { keys: { key: string }[] }).keys[0].key = publicKeys(C)[0].key;
  const hl = await deriveKeyHistory(tl);
  assert.equal(hl.rejected.some((r) => r.seq === 1), true);
  assert.equal((await checkEntryKeys(tl[1], hl)).ok, false);

  // A log that does not start with a bootstrap has no key history.
  const none = await uncheckedLog(async (l) => { await l.append(post(0)); }, () => A);
  assert.equal((await checkLogKeys(none)).ok, false);
});

test("wrong alg or kid in an entry signature does not verify", async () => {
  const log = await bootstrapped();
  await log.append(post(1));
  const h = await deriveKeyHistory(log.events);
  const e = structuredClone(log.events[1]);
  assert.equal((await checkEntryKeys(e, h)).ok, true);
  const wrongKid = structuredClone(e);
  wrongKid.sig![0].kid = B[0].kid;
  assert.equal((await checkEntryKeys(wrongKid, h)).ok, false);
  const wrongAlg = structuredClone(e);
  wrongAlg.sig![0].alg = wrongAlg.sig![0].alg === ML_DSA_65 ? ED25519 : ML_DSA_65;
  assert.equal((await checkEntryKeys(wrongAlg, h)).ok, false);
});

test("exports spanning a revocation are checked against key history", async () => {
  const log = await mockLog();
  const signers = await testCheckpointSigners();
  const cp = await signCheckpoint(await log.checkpointAt(log.events.length, "2026-10-12T00:00:00.000Z"), signers);
  const history = await deriveKeyHistory(log.events);
  const lines = await Promise.all(log.events.map(async (e, i) => JSON.stringify({ license: "CC0-1.0", entryHash: log.hashes[i],
    event: e, receipt: await log.receipt(i, log.events.length) })));
  const ok = await verifyExportLines(lines.join("\n"), cp, { history });
  assert.equal(ok.ok, true, ok.errors.join("; "));

  // Day 2026-10-11 spans the replacement publish (13) and the revocation (15).
  const day = log.events.map((e, i) => i).filter((i) => log.events[i].time.startsWith("2026-10-11"));
  assert.deepEqual(day, [12, 13, 14, 15, 16]);

  // Replace seq 16 with an entry signed by the revoked first key set, re-chained. Build by editing a copy.
  const events = structuredClone(log.events);
  events[16] = { ...events[16], body: { text: "Signed with a revoked key." } };
  let prev = "0".repeat(64);
  const rebuilt: CivicEvent[] = [];
  for (let i = 0; i < events.length; i++) {
    const e = { ...events[i], seq: i, prev };
    delete (e as { sig?: unknown }).sig;
    e.sig = await makeSigner(i === 16 ? A : i >= 14 ? B : A)(e);
    rebuilt.push(e);
    prev = await entryHash(e);
  }
  const hashes = await Promise.all(rebuilt.map(entryHash));
  const forgedLog = new RecordLog();
  forgedLog.events = rebuilt;
  forgedLog.hashes = hashes;
  const fcp = await signCheckpoint(await forgedLog.checkpointAt(rebuilt.length, "2026-10-12T00:00:00.000Z"), signers);
  const flines = (await Promise.all(rebuilt.map(async (e, i) => JSON.stringify({ license: "CC0-1.0", entryHash: hashes[i],
    event: e, receipt: await forgedLog.receipt(i, rebuilt.length) })))).join("\n");
  const fh = await deriveKeyHistory(rebuilt);
  const bad = await verifyExportLines(flines, fcp, { history: fh });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((m) => m.includes("seq 16")), bad.errors.join("; "));
  // A fixed key list that includes the revoked keys does not catch this.
  const fixed = await verifyExportLines(flines, fcp, { keys: { testOnly: true, keys: [...publicKeys(A), ...publicKeys(B)],
    checkpointSigners: publicCheckpointSignerSet(signers) } });
  assert.equal(fixed.ok, true);
});

test("saved log files are matched to the checkpoint", async () => {
  const log = await mockLog();
  const cp = await log.checkpoint("2026-10-12T00:00:00.000Z");
  assert.equal((await logMatchesCheckpoint(log.events, cp)).ok, true);
  const page = { from: 0, to: log.events.length - 1, treeSize: log.events.length,
    entries: log.events.map((e, i) => ({ entryHash: log.hashes[i], event: e })) };
  assert.equal(readLogFile(page)!.length, log.events.length);
  assert.equal(readLogFile({ from: 3, entries: [] }), null);
  const changed = structuredClone(log.events);
  (changed[5].body as { text: string }).text = "changed";
  assert.equal((await logMatchesCheckpoint(changed, cp)).ok, false);
  assert.equal((await logMatchesCheckpoint(log.events.slice(0, 5), cp)).ok, false);
});

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  // PORT=0 lets the system pick a free port. The server prints its address once it is listening.
  const child = spawn(process.execPath, [join(here, "..", "src", "server.js")], { env: { ...process.env, PORT: "0" } });
  try {
    const base = await new Promise<string>((resolve, reject) => {
      let out = "";
      child.stdout.on("data", (d: Buffer) => {
        out += d.toString();
        const m = out.match(/http:\/\/localhost:\d+/);
        if (m) resolve(m[0]);
      });
      child.on("error", reject);
      child.on("exit", (code) => reject(new Error(`server exited with ${code}`)));
    });
    await fn(base);
  } finally {
    child.kill();
  }
}

test("server shows key history at /keys, and the file verifier applies it with --log", async () => {
  await withServer(async (base) => {
    const keys = await (await fetch(base + "/keys")).json() as { keys: unknown[]; keyHistory: KeyHistory; testOnly: boolean };
    assert.equal(keys.keyHistory.bootstrapped, true);
    assert.equal(keys.keyHistory.keys.length, 4);
    assert.equal(keys.keys.length, 4);
    assert.equal((await fetch(base + "/keyhistory.js")).status, 200);
    const page = await (await fetch(base + "/")).text();
    assert.match(page, /Signing key history/);

    const dir = mkdtempSync(join(tmpdir(), "record-keyhistory-"));
    try {
      const save = async (name: string, path: string) => {
        const p = join(dir, name);
        writeFileSync(p, await (await fetch(base + path)).text());
        return p;
      };
      const entries = await save("entries.json", "/entries");
      const latest = await save("latest.json", "/checkpoints/latest");
      const keysFile = await save("keys.json", "/keys");
      const day = await save("day.jsonl", "/exports/2026-10-11.jsonl");
      const dayCp = await save("day.checkpoint.json", "/exports/2026-10-11.checkpoint.json");
      const hits = await (await fetch(base + "/search?q=replacement")).json() as { event: CivicEvent }[];
      const item = join(dir, "item.json");
      const hit = hits[0];
      const receipt = await (await fetch(`${base}/proofs/inclusion/${await entryHash(hit.event)}`)).json() as { entryHash: string };
      writeFileSync(item, JSON.stringify({ event: hit.event, receipt }));

      let r = run("log", entries, latest);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      r = run("inclusion", item, latest, "--log", entries);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /key history derived from the log file/);
      r = run("export", day, dayCp, "--keys", keysFile, "--log", entries);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /key history derived from the log file/);
      assert.match(r.stdout, /Checkpoint signatures/);
      // Existing commands keep working.
      r = run("export", day, dayCp, "--keys", keysFile);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      r = run("inclusion", item, latest, "--keys", keysFile);
      assert.equal(r.status, 0, r.stdout + r.stderr);

      // A log file that does not match the checkpoint is rejected.
      const altered = JSON.parse(await (await fetch(base + "/entries")).text()) as { entries: { event: CivicEvent }[] };
      (altered.entries[5].event.body as { text: string }).text = "changed";
      const badLog = join(dir, "bad-entries.json");
      writeFileSync(badLog, JSON.stringify(altered));
      r = run("log", badLog, latest);
      assert.equal(r.status, 1);
      r = run("export", day, dayCp, "--log", badLog);
      assert.equal(r.status, 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
