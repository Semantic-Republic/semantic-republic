import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { canonical, entryHash, merkleRoot, inclusionPath, verifyInclusion, verifyChain, verifyEvent,
  suppress, auditSuppression, search, toHex, Cell } from "../src/core.js";
import { mockLog, RecordLog, GEO } from "../src/log.js";

const h = (s: string) => createHash("sha256").update(s).digest("hex");

test("canonical JSON sorts keys and drops undefined", () => {
  assert.equal(canonical({ b: 1, a: [true, null, "x"], c: undefined }), '{"a":[true,null,"x"],"b":1}');
});

test("empty tree root is SHA-256 of empty string (RFC 9162)", async () => {
  assert.equal(await merkleRoot([]), h(""));
});

test("two-leaf root matches RFC 9162 construction", async () => {
  const a = h("a"), b = h("b");
  const leaf = (x: string) => createHash("sha256").update(Buffer.concat([Buffer.from([0]), Buffer.from(x, "hex")])).digest();
  const root = createHash("sha256").update(Buffer.concat([Buffer.from([1]), leaf(a), leaf(b)])).digest("hex");
  assert.equal(await merkleRoot([a, b]), root);
});

test("inclusion proofs verify for every leaf of every tree size 1..64", async () => {
  const all = Array.from({ length: 64 }, (_, i) => h(String(i)));
  for (let n = 1; n <= 64; n++) {
    const hs = all.slice(0, n), root = await merkleRoot(hs);
    for (let m = 0; m < n; m++) {
      const r = { entryHash: hs[m], index: m, treeSize: n, path: await inclusionPath(hs, m) };
      assert.ok(await verifyInclusion(r, root), `n=${n} m=${m}`);
    }
  }
});

test("tampered receipts fail", async () => {
  const hs = Array.from({ length: 13 }, (_, i) => h(String(i))), root = await merkleRoot(hs);
  const r = { entryHash: hs[5], index: 5, treeSize: 13, path: await inclusionPath(hs, 5) };
  assert.equal(await verifyInclusion({ ...r, entryHash: hs[6] }, root), false);
  assert.equal(await verifyInclusion({ ...r, index: 4 }, root), false);
  assert.equal(await verifyInclusion({ ...r, path: r.path.slice(1) }, root), false);
  assert.equal(await verifyInclusion({ ...r, path: [h("x"), ...r.path.slice(1)] }, root), false);
  assert.equal(await verifyInclusion({ ...r, index: 13 }, root), false);
});

test("mock log: chain intact, every event verifies against checkpoint", async () => {
  const log = await mockLog(), cp = await log.checkpoint();
  assert.equal(await verifyChain(log.events), -1);
  for (const e of log.events) assert.ok(await verifyEvent(e, await log.receipt(e.seq), cp));
});

test("editing a past event breaks its receipt and the chain", async () => {
  const log = await mockLog(), cp = await log.checkpoint();
  const forged = structuredClone(log.events[2]);
  (forged.body as { text: string }).text = "I oppose this idea.";
  assert.equal(await verifyEvent(forged, await log.receipt(2), cp), false);
  const evs = structuredClone(log.events); evs[2] = forged;
  assert.equal(await verifyChain(evs), 3);
});

test("reordering events is detected by the chain", async () => {
  const log = await mockLog(), evs = structuredClone(log.events);
  [evs[3], evs[4]] = [evs[4], evs[3]];
  assert.notEqual(await verifyChain(evs), -1);
});

test("receipt against an old checkpoint still verifies after the log grows", async () => {
  const log = await mockLog(), cp = await log.checkpoint();
  await log.append({ type: "official.post", time: "2026-10-20T00:00:00Z", actor: { kind: "office", id: "o" }, body: {}, cause: null });
  assert.ok(await verifyEvent(log.events[1], await log.receipt(1, cp.treeSize), cp));
});

test("floor applies only to Freeholder counts, default 10, shown as 'fewer than 10'", () => {
  const { cells, holds } = suppress([
    { kind: "freeholder_count", geo: "SD-12", count: 9 },
    { kind: "freeholder_count", geo: "SD-13", count: 10 },
    { kind: "freeholder_count", geo: "Brown County", count: 19 }], GEO);
  assert.equal(cells[0].count, null);
  assert.equal(cells[0].display, "fewer than 10");
  assert.equal(cells[1].count, 10);
  assert.equal(holds.length, 1);
});

test("facts about power are never suppressed", () => {
  const kinds = ["money", "vote", "official", "staffer", "rule", "record"] as const;
  const { cells, holds } = suppress(kinds.map((kind) => ({ kind, geo: "SD-12", count: 1 })), GEO);
  assert.deepEqual(cells.map((c) => c.count), kinds.map(() => 1));
  assert.equal(holds.length, 0);
  const forged: Cell[] = [{ kind: "money", geo: "SD-12", count: null, display: "fewer than 10", rolledInto: "Brown County" }];
  assert.ok(auditSuppression(forged, [{ cell: { kind: "money", geo: "SD-12" }, rule: "OR.9.3", floor: 10, rolledInto: "Brown County", time: "t" }]).length > 0);
});

test("held counts roll up into the next geographic level, cascading if needed", () => {
  const { cells, holds } = suppress([
    { kind: "freeholder_count", geo: "SD-12", key: "k", count: 3 },
    { kind: "freeholder_count", geo: "SD-13", key: "k", count: 4 }], GEO);
  const county = cells.find((c) => c.geo === "Brown County")!;
  assert.equal(county.count, null); // 3 + 4 = 7 < 10, so it is held and rolls up again
  assert.equal(county.display, "fewer than 10");
  const state = cells.find((c) => c.geo === "South Dakota")!;
  assert.equal(state.count, null); // still 7 at the top level: held, logged, not dropped
  assert.equal(state.rolledInto, "top level");
  assert.equal(holds.length, 4);
  const big = suppress([
    { kind: "freeholder_count", geo: "SD-12", key: "k", count: 3 },
    { kind: "freeholder_count", geo: "SD-13", key: "k", count: 40 }], GEO).cells;
  assert.equal(big.find((c) => c.geo === "Brown County")!.count, 43); // held count still counted above
  const existing = suppress([
    { kind: "freeholder_count", geo: "SD-12", key: "k", count: 3 },
    { kind: "freeholder_count", geo: "Brown County", key: "k", count: 50 }], GEO).cells;
  assert.equal(existing.find((c) => c.geo === "Brown County")!.count, 50); // published parent already includes it
  assert.deepEqual(auditSuppression(cells, holds), []);
});

test("floor can be changed by policy but must be valid", () => {
  const { cells } = suppress([{ kind: "freeholder_count", geo: "SD-12", count: 12 }], GEO, 15);
  assert.equal(cells[0].display, "fewer than 15");
  assert.throws(() => suppress([], GEO, 0));
});

test("every suppression is logged and rolled up", async () => {
  const log = await mockLog();
  const holds = log.events.filter((e) => e.type === "record.suppression");
  assert.ok(holds.length >= 2);
  for (const e of log.events) {
    const cells = (e.body as { cells?: Cell[] }).cells;
    if (!cells) continue;
    const mine = holds.filter((h) => h.cause?.event === log.hashes[e.seq]).map((h) => h.body as never);
    assert.deepEqual(auditSuppression(cells, mine), [], `seq ${e.seq}`);
    for (const c of cells) if (c.kind === "money") assert.notEqual(c.count, null);
  }
});

test("a quiet hold without a log entry is caught", () => {
  const { cells } = suppress([{ kind: "freeholder_count", geo: "SD-12", count: 2 }], GEO);
  assert.ok(auditSuppression(cells, []).some((x) => x.includes("without suppression entry")));
  assert.ok(auditSuppression([{ kind: "freeholder_count", geo: "SD-12", count: 2 }], []).some((x) => x.includes("sub-floor")));
});

test("search by text and type; staffer attribution preserved", async () => {
  const log = await mockLog();
  assert.equal(search(log.events, "broadband", "official.post").length, 1);
  assert.equal(search(log.events, "broadband", "official.post")[0].actor.via, "staffer:sd-house-12/alex-m");
  assert.equal(search(log.events, "nonexistentterm").length, 0);
  assert.ok(search(log.events, "").length === log.events.length);
});

test("rule-driven events carry a cause", async () => {
  const log = await mockLog();
  for (const e of log.events) if (!["official.post", "official.reply", "key.publish", "key.revoke"].includes(e.type)) assert.ok(e.cause, e.type);
});

test("entry hash is domain-separated", async () => {
  const log = new RecordLog();
  const e = await log.append({ type: "t", time: "x", actor: { kind: "k", id: "i" }, body: {}, cause: null });
  assert.notEqual(await entryHash(e), h(canonical(e)));
  assert.equal(toHex(new Uint8Array([0, 255])), "00ff");
});
