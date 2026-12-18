import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { RecordLog, mockLog } from "../src/log.js";
import {
  CivicEvent, entryHash, verifyEvent, verifyInclusion, verifySignatures, PRODUCING_BODY_POLICY,
} from "../src/core.js";
import { HybridVerifier, KeySet, makeSigner, publicKeys } from "../src/sig.js";
import { testSigningKeys } from "../src/testkeys.js";
import { signCheckpoint, verifyCheckpointSignatures } from "../src/checkpoint.js";
import { testCheckpointSigners, publicCheckpointSignerSet } from "../src/checkpointkeys.js";
import {
  CC0_LICENSE,
  queryEntriesRange,
  findEntryByHash,
  buildInclusionReceipt,
  buildCauseChain,
  buildExportIndex,
  buildDailyExportJsonl,
  buildDailyExportCheckpoint,
  verifyExportLines,
  EntriesPage,
  EntryRecord,
  InclusionReceiptResponse,
  CauseChainResponse,
  ExportIndexResponse,
  ExportCheckpoint,
} from "../src/query.js";

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, "..", "src", "verify-files.js");
const runCli = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

test("queryEntriesRange: defaults, inclusive ranges, and invalid inputs", async () => {
  const log = await mockLog();
  const n = log.events.length;

  const all = queryEntriesRange(log, null, null);
  assert.equal(all.ok, true);
  if (all.ok) {
    assert.equal(all.value.from, 0);
    assert.equal(all.value.to, n - 1);
    assert.equal(all.value.treeSize, n);
    assert.equal(all.value.entries.length, n);
    assert.equal(all.value.entries[0].entryHash, log.hashes[0]);
    assert.ok(all.value.entries[0].event.sig && all.value.entries[0].event.sig.length === 2);
  }

  const slice = queryEntriesRange(log, "2", "4");
  assert.equal(slice.ok, true);
  if (slice.ok) {
    assert.deepEqual(slice.value.entries.map((e) => e.event.seq), [2, 3, 4]);
  }

  const single = queryEntriesRange(log, "3", "3");
  assert.equal(single.ok, true);
  if (single.ok) assert.deepEqual(single.value.entries.map((e) => e.event.seq), [3]);

  const fromOnly = queryEntriesRange(log, "7", null);
  assert.equal(fromOnly.ok, true);
  if (fromOnly.ok) assert.equal(fromOnly.value.to, n - 1);

  const toOnly = queryEntriesRange(log, null, "1");
  assert.equal(toOnly.ok, true);
  if (toOnly.ok) assert.deepEqual(toOnly.value.entries.map((e) => e.event.seq), [0, 1]);

  for (const [f, t] of [
    ["5", "2"],
    ["-1", "2"],
    ["0", String(n)],
    [String(n), String(n)],
    ["abc", "2"],
    ["0", "1.5"],
    ["", "2"],
    ["0", ""],
  ] as [string | null, string | null][]) {
    const r = queryEntriesRange(log, f, t);
    assert.equal(r.ok, false, `expected failure for from=${f}, to=${t}`);
  }

  const empty = new RecordLog();
  const emptyAll = queryEntriesRange(empty, null, null);
  assert.equal(emptyAll.ok, true);
  if (emptyAll.ok) assert.deepEqual(emptyAll.value.entries, []);
  assert.equal(queryEntriesRange(empty, "0", "0").ok, false);
});

test("findEntryByHash and buildInclusionReceipt: valid, older treeSize, and errors", async () => {
  const log = await mockLog();
  const signers = await testCheckpointSigners();
  const signerSet = publicCheckpointSignerSet(signers);
  const signCp = (c: { treeSize: number; root: string; time: string }) => signCheckpoint(c, signers);
  const now = "2026-10-12T00:00:00.000Z";

  const h3 = log.hashes[3];
  const found = findEntryByHash(log, h3);
  assert.equal(found.ok, true);
  if (found.ok) {
    assert.equal(found.value.index, 3);
    assert.equal(found.value.record.entryHash, h3);
    assert.equal(found.value.record.event.seq, 3);
  }

  const missing = findEntryByHash(log, "a".repeat(64));
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "not_found");

  for (const bad of ["short", "A".repeat(64), "g".repeat(64), ""]) {
    const r = findEntryByHash(log, bad);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "invalid_hash");
  }

  const latestRec = await buildInclusionReceipt(log, h3, null, signCp, now);
  assert.equal(latestRec.ok, true);
  if (latestRec.ok) {
    assert.equal(latestRec.value.treeSize, log.events.length);
    assert.equal(await verifyEvent(log.events[3], latestRec.value, latestRec.value.checkpoint), true);
    assert.equal((await verifyCheckpointSignatures(latestRec.value.checkpoint, signerSet)).ok, true);
  }

  const olderRec = await buildInclusionReceipt(log, h3, "4", signCp, now);
  assert.equal(olderRec.ok, true);
  if (olderRec.ok) {
    assert.equal(olderRec.value.treeSize, 4);
    assert.equal(await verifyEvent(log.events[3], olderRec.value, olderRec.value.checkpoint), true);
    assert.equal((await verifyCheckpointSignatures(olderRec.value.checkpoint, signerSet)).ok, true);
  }

  // treeSize=3 does not include seq 3 (0-based index 3 needs treeSize >= 4)
  const tooSmall = await buildInclusionReceipt(log, h3, "3", signCp, now);
  assert.equal(tooSmall.ok, false);
  if (!tooSmall.ok) assert.equal(tooSmall.code, "invalid_tree_size");

  for (const badSize of ["0", "-1", "999", "abc", ""]) {
    const r = await buildInclusionReceipt(log, h3, badSize, signCp, now);
    assert.equal(r.ok, false, `expected failure for treeSize=${badSize}`);
  }
});

test("buildCauseChain: multi-hop, root, spontaneous, cycles, and missing references", async () => {
  const log = await mockLog();
  const signers = await testCheckpointSigners();
  const cp = await signCheckpoint(await log.checkpoint("2026-10-12T00:00:00.000Z"), signers);

  // seq 2 (record.suppression) -> seq 1 (idea.aggregate) -> seq 0 (idea.create, root)
  const r2 = await buildCauseChain(log, log.hashes[2], cp);
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.deepEqual(r2.value.chain.map((c) => c.event.seq), [2, 1, 0]);
    assert.equal(r2.value.requestedHash, log.hashes[2]);
    assert.equal(r2.value.rootHash, log.hashes[0]);
    for (const item of r2.value.chain) {
      assert.equal(await entryHash(item.event), item.entryHash);
      assert.equal(await verifyEvent(item.event, item.receipt, r2.value.checkpoint), true);
    }
  }

  // seq 4 (official.post, cause: null) -> stops at itself
  const r4 = await buildCauseChain(log, log.hashes[4], cp);
  assert.equal(r4.ok, true);
  if (r4.ok) assert.deepEqual(r4.value.chain.map((c) => c.event.seq), [4]);

  // seq 0 (idea.create, cause has no event) -> stops at itself
  const r0 = await buildCauseChain(log, log.hashes[0], cp);
  assert.equal(r0.ok, true);
  if (r0.ok) assert.deepEqual(r0.value.chain.map((c) => c.event.seq), [0]);

  // Missing referenced entry
  const missingLog = new RecordLog(makeSigner(await testSigningKeys()));
  await missingLog.append({
    type: "official.champion",
    time: "2026-10-01T14:00:00.000Z",
    actor: { kind: "office", id: "office:sd-house-12" },
    body: { text: "dangling ref" },
    cause: { rule: "OR.7.1", event: "f".repeat(64), charter: "Article OR" },
  });
  const missingCp = await signCheckpoint(await missingLog.checkpoint("2026-10-01T15:00:00.000Z"), signers);
  const missingRes = await buildCauseChain(missingLog, missingLog.hashes[0], missingCp);
  assert.equal(missingRes.ok, false);
  if (!missingRes.ok) assert.equal(missingRes.code, "missing_reference");

  // Cycle detection: 2-node cycle A -> B -> A
  const cycleLog = new RecordLog(makeSigner(await testSigningKeys()));
  await cycleLog.append({
    type: "idea.create",
    time: "2026-10-01T14:00:00.000Z",
    actor: { kind: "system", id: "republic" },
    body: { title: "A" },
    cause: { rule: "U.5", charter: "Article U" },
  });
  await cycleLog.append({
    type: "idea.aggregate",
    time: "2026-10-01T15:00:00.000Z",
    actor: { kind: "system", id: "republic" },
    body: { title: "B" },
    cause: { rule: "U.6", event: cycleLog.hashes[0], charter: "Article U" },
  });
  // Mutate entry 0's cause to point to entry 1 to simulate a corrupt cyclic log
  cycleLog.events[0] = {
    ...cycleLog.events[0],
    cause: { rule: "U.5", event: cycleLog.hashes[1], charter: "Article U" },
  };
  const cycleCp = await signCheckpoint(await cycleLog.checkpoint("2026-10-01T16:00:00.000Z"), signers);
  const cycleRes = await buildCauseChain(cycleLog, cycleLog.hashes[1], cycleCp);
  assert.equal(cycleRes.ok, false);
  if (!cycleRes.ok) assert.equal(cycleRes.code, "cycle");

  // Self-cycle A -> A
  cycleLog.events[0] = {
    ...cycleLog.events[0],
    cause: { rule: "U.5", event: cycleLog.hashes[0], charter: "Article U" },
  };
  const selfCycleRes = await buildCauseChain(cycleLog, cycleLog.hashes[0], cycleCp);
  assert.equal(selfCycleRes.ok, false);
  if (!selfCycleRes.ok) assert.equal(selfCycleRes.code, "cycle");
});

test("daily CC0 exports verify offline and detect tampering", async () => {
  const log = await mockLog();
  const signers = await testCheckpointSigners();
  const signCp = (c: { treeSize: number; root: string; time: string }) => signCheckpoint(c, signers);
  const now = "2026-10-12T00:00:00.000Z";
  const latestCp = await signCp(await log.checkpoint(now));
  const keySet: KeySet = {
    testOnly: true,
    keys: publicKeys(await testSigningKeys()),
    checkpointSigners: publicCheckpointSignerSet(signers),
  };

  const index = buildExportIndex(log, latestCp);
  assert.equal(index.license, CC0_LICENSE);
  assert.equal(index.exports.length, 8);
  assert.equal(index.exports.reduce((s, d) => s + d.count, 0), log.events.length);

  for (const day of index.exports) {
    assert.equal(day.license, CC0_LICENSE);
    const jsonlRes = await buildDailyExportJsonl(log, day.date);
    const cpRes = await buildDailyExportCheckpoint(log, day.date, signCp, now);
    assert.equal(jsonlRes.ok, true);
    assert.equal(cpRes.ok, true);
    if (jsonlRes.ok && cpRes.ok) {
      assert.equal(cpRes.value.license, CC0_LICENSE);
      const v = await verifyExportLines(jsonlRes.value, cpRes.value, { keys: keySet });
      assert.equal(v.ok, true, `day ${day.date} failed: ${v.errors.join("; ")}`);
      assert.equal(v.count, day.count);
      assert.equal(v.checkpointVerified, true);
      assert.equal(v.signaturesVerified, true);
    }
  }

  // Tamper with a multi-entry day (2026-10-03 has seq 1 and 2)
  const dayJsonl = await buildDailyExportJsonl(log, "2026-10-03");
  const dayCp = await buildDailyExportCheckpoint(log, "2026-10-03", signCp, now);
  assert.equal(dayJsonl.ok && dayCp.ok, true);
  if (dayJsonl.ok && dayCp.ok) {
    const tamperedJsonl = dayJsonl.value.replace("SD-12", "SD-99");
    const vBad = await verifyExportLines(tamperedJsonl, dayCp.value, { keys: keySet });
    assert.equal(vBad.ok, false);

    const badCp = { ...dayCp.value, root: "0".repeat(64) };
    const vBadCp = await verifyExportLines(dayJsonl.value, badCp, { keys: keySet });
    assert.equal(vBadCp.ok, false);
    assert.equal(vBadCp.checkpointVerified, false);
  }

  // CLI export verification
  const dir = mkdtempSync(join(tmpdir(), "record-export-verify-"));
  try {
    assert.equal(dayJsonl.ok && dayCp.ok, true);
    if (dayJsonl.ok && dayCp.ok) {
      const jf = join(dir, "2026-10-03.jsonl");
      const cf = join(dir, "2026-10-03.checkpoint.json");
      const kf = join(dir, "keys.json");
      writeFileSync(jf, dayJsonl.value);
      writeFileSync(cf, JSON.stringify(dayCp.value));
      writeFileSync(kf, JSON.stringify(keySet));

      let r = runCli("export", jf, cf);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /OK: 2 exported entries verify/);

      r = runCli("export", jf, cf, "--keys", kf);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /all required entry signatures verify/);
      assert.match(r.stdout, /Checkpoint signatures: 5 of 5 signers verified/);

      const badJf = join(dir, "bad.jsonl");
      writeFileSync(badJf, dayJsonl.value.replace("SD-12", "SD-99"));
      r = runCli("export", badJf, cf, "--keys", kf);
      assert.equal(r.status, 1);
      assert.match(r.stdout, /FAIL:/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("HTTP server serves /entries, /entries/{hash}, /proofs/inclusion/{hash}, /cause/{hash}, and /exports/", async () => {
  const server = spawn(process.execPath, [join(here, "..", "src", "server.js")], { env: { ...process.env, PORT: "0" } });
  try {
    const base = await new Promise<string>((resolve, reject) => {
      server.stdout.on("data", (b: Buffer) => {
        const m = /http:\/\/localhost:(\d+)/.exec(String(b));
        if (m) resolve(`http://localhost:${m[1]}`);
      });
      server.on("exit", (c) => reject(new Error("server exited " + c)));
    });
    const get = (p: string) => fetch(base + p);

    const keys = await (await get("/keys")).json() as KeySet;
    const verifier = new HybridVerifier(keys.keys);

    // 1. GET /entries?from=&to=
    const allRes = await get("/entries");
    assert.equal(allRes.status, 200);
    const all = await allRes.json() as EntriesPage;
    assert.equal(all.from, 0);
    assert.equal(all.to, all.treeSize - 1);
    assert.equal(all.entries.length, all.treeSize);
    for (const item of all.entries) {
      assert.equal(await entryHash(item.event), item.entryHash);
      assert.equal(await verifySignatures(item.event, verifier, PRODUCING_BODY_POLICY), true);
    }

    const rangeRes = await get("/entries?from=1&to=3");
    assert.equal(rangeRes.status, 200);
    const range = await rangeRes.json() as EntriesPage;
    assert.deepEqual(range.entries.map((e) => e.event.seq), [1, 2, 3]);

    for (const badPath of ["/entries?from=5&to=2", "/entries?from=-1", "/entries?to=999", "/entries?from=abc"]) {
      assert.equal((await get(badPath)).status, 400, badPath);
    }

    // 2. GET /entries/{hash}
    const target = all.entries[2];
    const oneRes = await get(`/entries/${target.entryHash}`);
    assert.equal(oneRes.status, 200);
    const one = await oneRes.json() as EntryRecord;
    assert.equal(one.entryHash, target.entryHash);
    assert.equal(one.event.seq, 2);
    assert.equal(await verifySignatures(one.event, verifier, PRODUCING_BODY_POLICY), true);

    assert.equal((await get(`/entries/${"b".repeat(64)}`)).status, 404);
    assert.equal((await get("/entries/not-a-hash")).status, 400);
    assert.equal((await get(`/entries/${target.entryHash}/extra`)).status, 400);

    // 3. GET /proofs/inclusion/{hash}?treeSize=
    const incLatestRes = await get(`/proofs/inclusion/${target.entryHash}`);
    assert.equal(incLatestRes.status, 200);
    const incLatest = await incLatestRes.json() as InclusionReceiptResponse;
    assert.equal(incLatest.treeSize, all.treeSize);
    assert.equal(await verifyEvent(target.event, incLatest, incLatest.checkpoint), true);
    assert.equal((await verifyCheckpointSignatures(incLatest.checkpoint, keys.checkpointSigners!)).ok, true);

    const incOlderRes = await get(`/proofs/inclusion/${target.entryHash}?treeSize=4`);
    assert.equal(incOlderRes.status, 200);
    const incOlder = await incOlderRes.json() as InclusionReceiptResponse;
    assert.equal(incOlder.treeSize, 4);
    assert.equal(await verifyInclusion(incOlder, incOlder.checkpoint.root), true);
    assert.equal((await verifyCheckpointSignatures(incOlder.checkpoint, keys.checkpointSigners!)).ok, true);

    // seq 2 is not in treeSize 2
    assert.equal((await get(`/proofs/inclusion/${target.entryHash}?treeSize=2`)).status, 400);
    assert.equal((await get(`/proofs/inclusion/${target.entryHash}?treeSize=0`)).status, 400);
    assert.equal((await get(`/proofs/inclusion/${target.entryHash}?treeSize=999`)).status, 400);
    assert.equal((await get(`/proofs/inclusion/${target.entryHash}?treeSize=abc`)).status, 400);
    assert.equal((await get(`/proofs/inclusion/${"c".repeat(64)}`)).status, 404);
    assert.equal((await get("/proofs/inclusion/bad")).status, 400);

    // 4. GET /cause/{hash}
    const causeRes = await get(`/cause/${target.entryHash}`);
    assert.equal(causeRes.status, 200);
    const cause = await causeRes.json() as CauseChainResponse;
    assert.deepEqual(cause.chain.map((c) => c.event.seq), [2, 1, 0]);
    assert.equal((await verifyCheckpointSignatures(cause.checkpoint, keys.checkpointSigners!)).ok, true);
    for (const item of cause.chain) {
      assert.equal(await verifyEvent(item.event, item.receipt, cause.checkpoint), true);
      assert.equal(await verifySignatures(item.event, verifier, PRODUCING_BODY_POLICY), true);
    }
    assert.equal((await get(`/cause/${"d".repeat(64)}`)).status, 404);
    assert.equal((await get("/cause/bad")).status, 400);

    // 5. GET /exports/, /exports/{date}.jsonl, /exports/{date}.checkpoint.json
    const expIndexRes = await get("/exports/");
    assert.equal(expIndexRes.status, 200);
    assert.equal(expIndexRes.headers.get("x-license"), CC0_LICENSE);
    const expIndex = await expIndexRes.json() as ExportIndexResponse;
    assert.equal(expIndex.license, CC0_LICENSE);
    assert.equal(expIndex.exports.length, 8);
    assert.equal((await get("/exports")).status, 200);

    const firstDay = expIndex.exports[1]; // 2026-10-03 (2 entries)
    const jsonlRes = await get(firstDay.entriesUrl);
    assert.equal(jsonlRes.status, 200);
    assert.match(jsonlRes.headers.get("content-type") ?? "", /application\/x-ndjson/);
    assert.equal(jsonlRes.headers.get("x-license"), CC0_LICENSE);
    const jsonlText = await jsonlRes.text();

    const cpRes = await get(firstDay.checkpointUrl);
    assert.equal(cpRes.status, 200);
    assert.equal(cpRes.headers.get("x-license"), CC0_LICENSE);
    const dayCp = await cpRes.json() as ExportCheckpoint;
    assert.equal(dayCp.license, CC0_LICENSE);
    assert.equal(dayCp.treeSize, firstDay.treeSize);

    const verified = await verifyExportLines(jsonlText, dayCp, { keys });
    assert.equal(verified.ok, true, verified.errors.join("; "));
    assert.equal(verified.count, firstDay.count);
    assert.equal(verified.checkpointVerified, true);
    assert.equal(verified.signaturesVerified, true);

    assert.equal((await get("/exports/2026-01-01.jsonl")).status, 404);
    assert.equal((await get("/exports/2026-01-01.checkpoint.json")).status, 404);
    assert.equal((await get("/exports/2026-02-30.jsonl")).status, 400);
    assert.equal((await get("/exports/not-a-date.checkpoint.json")).status, 400);
    assert.equal((await get("/exports/other.txt")).status, 404);
  } finally {
    server.kill();
  }
});
