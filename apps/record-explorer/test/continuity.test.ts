import { test } from "node:test";
import assert from "node:assert/strict";
import { Checkpoint, ConsistencyProof } from "../src/core.js";
import { mockLog } from "../src/log.js";
import {
  checkContinuity, compareCheckpoints, forgetSaved, openStore, parseSaved, toSaved,
  CheckpointStore, MESSAGES, SAVED_CHECKPOINT_KEY, SavedCheckpoint,
} from "../src/continuity.js";

class MemoryStore implements CheckpointStore {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}
class ThrowingStore implements CheckpointStore {
  getItem(): string | null { throw new Error("blocked"); }
  setItem(): void { throw new Error("blocked"); }
  removeItem(): void { throw new Error("blocked"); }
}

const log = await mockLog();
const size = log.events.length;
const at = async (n: number): Promise<Checkpoint> => log.checkpointAt(n, "2026-01-01T00:00:00.000Z");
const latest = await at(size);
const flip = (x: string) => (x[0] === "0" ? "1" : "0") + x.slice(1);

function proofFetcher(calls: [number, number][] = [], alter?: (p: ConsistencyProof) => unknown) {
  const f = async (from: number, to: number) => {
    calls.push([from, to]);
    const p = await log.consistency(from, to);
    return alter ? alter(p) : p;
  };
  return { f, calls };
}
const savedJson = (cp: SavedCheckpoint) => JSON.stringify(toSaved(cp));

test("first visit: reports saved and stores only treeSize, root and time", async () => {
  const store = new MemoryStore();
  const { f, calls } = proofFetcher();
  const out = await checkContinuity({ ok: true, store }, { ...latest, extra: "ignored" }, f);
  assert.equal(out.state, "first-visit");
  assert.equal(out.message, "First visit on this browser. Checkpoint saved for comparison on your next visit.");
  assert.equal(calls.length, 0);
  assert.deepEqual(JSON.parse(store.getItem(SAVED_CHECKPOINT_KEY)!), toSaved(latest));
  assert.deepEqual(Object.keys(JSON.parse(store.getItem(SAVED_CHECKPOINT_KEY)!)).sort(), ["root", "time", "treeSize"]);
});

test("later visit, same checkpoint: unchanged, saved value kept", async () => {
  const store = new MemoryStore();
  store.setItem(SAVED_CHECKPOINT_KEY, savedJson(latest));
  const { f, calls } = proofFetcher();
  const out = await checkContinuity({ ok: true, store }, latest, f);
  assert.equal(out.state, "unchanged");
  assert.equal(out.message, "Unchanged since your last visit.");
  assert.equal(calls.length, 0);
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(latest));
});

test("later visit, larger log: valid consistency proof gives Consistent and updates the saved checkpoint", async () => {
  for (let from = 1; from < size; from++) {
    const store = new MemoryStore();
    const old = await at(from);
    store.setItem(SAVED_CHECKPOINT_KEY, savedJson(old));
    const { f, calls } = proofFetcher();
    const out = await checkContinuity({ ok: true, store }, latest, f);
    assert.equal(out.state, "consistent", `from ${from}`);
    assert.equal(out.message, `Consistent with the checkpoint from your last visit (${from} entries, now ${size}).`);
    assert.equal(out.warning, false);
    assert.deepEqual(calls, [[from, size]]);
    assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(latest));
  }
});

test("altered proof: warning, saved checkpoint unchanged", async () => {
  const store = new MemoryStore();
  const old = await at(3);
  store.setItem(SAVED_CHECKPOINT_KEY, savedJson(old));
  const { f } = proofFetcher([], (p) => ({ ...p, proof: p.proof.map((h, i) => (i === 0 ? flip(h) : h)) }));
  const out = await checkContinuity({ ok: true, store }, latest, f);
  assert.equal(out.state, "not-extended");
  assert.match(out.message, /^Warning: .*does not extend the checkpoint from your last visit/);
  assert.equal(out.warning, true);
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(old));
});

test("proof for other tree sizes: warning, saved checkpoint unchanged", async () => {
  const store = new MemoryStore();
  const old = await at(3);
  store.setItem(SAVED_CHECKPOINT_KEY, savedJson(old));
  const { f } = proofFetcher([], (p) => ({ ...p, from: p.from + 1 }));
  const out = await checkContinuity({ ok: true, store }, latest, f);
  assert.equal(out.state, "not-extended");
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(old));
});

test("altered latest root with a larger size: warning, saved checkpoint unchanged", async () => {
  const store = new MemoryStore();
  const old = await at(4);
  store.setItem(SAVED_CHECKPOINT_KEY, savedJson(old));
  const { f } = proofFetcher();
  const out = await checkContinuity({ ok: true, store }, { ...latest, root: flip(latest.root) }, f);
  assert.equal(out.state, "not-extended");
  assert.equal(out.warning, true);
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(old));
});

test("smaller latest tree size: warning, saved checkpoint unchanged", async () => {
  const store = new MemoryStore();
  store.setItem(SAVED_CHECKPOINT_KEY, savedJson(latest));
  const smaller = await at(size - 2);
  const { f, calls } = proofFetcher();
  const out = await checkContinuity({ ok: true, store }, smaller, f);
  assert.equal(out.state, "shrunk-or-differs");
  assert.match(out.message, /^Warning: .*smaller than, or differs from, the checkpoint from your last visit/);
  assert.equal(calls.length, 0);
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(latest));
});

test("same size, different root: warning, saved checkpoint unchanged", async () => {
  const store = new MemoryStore();
  store.setItem(SAVED_CHECKPOINT_KEY, savedJson(latest));
  const { f, calls } = proofFetcher();
  const out = await checkContinuity({ ok: true, store }, { ...latest, root: flip(latest.root) }, f);
  assert.equal(out.state, "shrunk-or-differs");
  assert.equal(out.warning, true);
  assert.equal(calls.length, 0);
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(latest));
});

test("a warning on one visit keeps the last checkpoint that checked out for the next visit", async () => {
  const store = new MemoryStore();
  const old = await at(2);
  store.setItem(SAVED_CHECKPOINT_KEY, savedJson(old));
  await checkContinuity({ ok: true, store }, { ...latest, root: flip(latest.root) }, proofFetcher().f);
  const out = await checkContinuity({ ok: true, store }, latest, proofFetcher().f);
  assert.equal(out.state, "consistent");
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(latest));
});

test("corrupted or invalid saved values are treated as a first visit and replaced", async () => {
  const bad = [
    "{not json", "", "null", "42", "[]", '"text"',
    JSON.stringify({ root: latest.root, time: latest.time }),
    JSON.stringify({ treeSize: "3", root: latest.root, time: latest.time }),
    JSON.stringify({ treeSize: 3.5, root: latest.root, time: latest.time }),
    JSON.stringify({ treeSize: 0, root: latest.root, time: latest.time }),
    JSON.stringify({ treeSize: 3, root: 12, time: latest.time }),
    JSON.stringify({ treeSize: 3, root: "xyz", time: latest.time }),
    JSON.stringify({ treeSize: 3, root: latest.root }),
    JSON.stringify({ treeSize: 3, root: latest.root, time: 5 }),
  ];
  for (const raw of bad) {
    assert.equal(parseSaved(raw), null, raw);
    const store = new MemoryStore();
    store.setItem(SAVED_CHECKPOINT_KEY, raw);
    const out = await checkContinuity({ ok: true, store }, latest, proofFetcher().f);
    assert.equal(out.state, "first-visit", raw);
    assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(latest), raw);
  }
  assert.equal(parseSaved(null), null);
});

test("consistency request fails or returns an error: reports unchecked, saved checkpoint unchanged", async () => {
  const old = await at(3);
  const failures: ((from: number, to: number) => Promise<unknown>)[] = [
    async () => { throw new Error("network"); },
    async () => ({ error: "need 1 <= from <= to <= latest tree size" }),
    async () => null,
    async () => "oops",
    async () => ({ from: 3, to: size }),
  ];
  for (const f of failures) {
    const store = new MemoryStore();
    store.setItem(SAVED_CHECKPOINT_KEY, savedJson(old));
    const out = await checkContinuity({ ok: true, store }, latest, f);
    assert.equal(out.state, "unchecked");
    assert.equal(out.message, MESSAGES.unchecked);
    assert.equal(out.warning, false);
    assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(old));
  }
});

test("storage unavailable: comparison unavailable, no continuity failure", async () => {
  const blocked = openStore(() => { throw new Error("SecurityError"); });
  assert.equal(blocked.ok, false);
  assert.equal(openStore(() => undefined).ok, false);
  const outs = [
    await checkContinuity(blocked, latest, proofFetcher().f),
    await checkContinuity({ ok: true, store: new ThrowingStore() }, latest, proofFetcher().f),
  ];
  // Writes that throw are also unavailable.
  const readOnly = new MemoryStore();
  readOnly.setItem = () => { throw new Error("quota"); };
  outs.push(await checkContinuity({ ok: true, store: readOnly }, latest, proofFetcher().f));
  for (const out of outs) {
    assert.equal(out.state, "unavailable");
    assert.equal(out.message, "Checkpoint comparison is unavailable in this browser.");
    assert.equal(out.warning, false);
  }
});

test("latest checkpoint missing or invalid: not loaded, saved checkpoint unchanged", async () => {
  for (const cp of [null, undefined, { error: "x" }, { treeSize: "9", root: latest.root, time: latest.time }]) {
    const store = new MemoryStore();
    const old = await at(3);
    store.setItem(SAVED_CHECKPOINT_KEY, savedJson(old));
    const out = await checkContinuity({ ok: true, store }, cp, proofFetcher().f);
    assert.equal(out.state, "not-loaded");
    assert.match(out.message, /could not be loaded/);
    assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), savedJson(old));
  }
});

test("Forget saved checkpoint removes the saved value", async () => {
  const store = new MemoryStore();
  store.setItem(SAVED_CHECKPOINT_KEY, savedJson(latest));
  assert.equal(forgetSaved({ ok: true, store }), true);
  assert.equal(store.getItem(SAVED_CHECKPOINT_KEY), null);
  const out = await checkContinuity({ ok: true, store }, latest, proofFetcher().f);
  assert.equal(out.state, "first-visit");
  assert.equal(forgetSaved({ ok: false }), false);
  assert.equal(forgetSaved({ ok: true, store: new ThrowingStore() }), false);
});

test("comparison fetches nothing except the consistency proof it needs", async () => {
  let calls = 0;
  const f = async (from: number, to: number) => { calls++; return log.consistency(from, to); };
  await compareCheckpoints(null, latest, f);
  await compareCheckpoints(toSaved(latest), latest, f);
  await compareCheckpoints(toSaved(await at(size - 1)), await at(size - 2), f);
  assert.equal(calls, 0);
  await compareCheckpoints(toSaved(await at(2)), latest, f);
  assert.equal(calls, 1);
});
