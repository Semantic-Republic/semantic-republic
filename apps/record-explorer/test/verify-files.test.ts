import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mockLog } from "../src/log.js";
import { publicKeys, KeySet } from "../src/sig.js";
import { testSigningKeys } from "../src/testkeys.js";

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, "..", "src", "verify-files.js");
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

test("file verifier checks consistency proofs and inclusion receipts", async () => {
  const dir = mkdtempSync(join(tmpdir(), "record-verify-"));
  try {
    const log = await mockLog(), latest = await log.checkpoint(), old = await log.checkpointAt(4);
    const f = (name: string, v: unknown) => { const p = join(dir, name); writeFileSync(p, JSON.stringify(v)); return p; };
    const oldCp = f("old.json", old), newCp = f("new.json", latest);
    const proof = f("proof.json", await log.consistency(4));
    const e = log.events[3];
    const item = f("item.json", { event: e, receipt: await log.receipt(3) });
    const bare = f("receipt.json", await log.receipt(3));
    const keySet: KeySet = { testOnly: true, keys: publicKeys(await testSigningKeys()) };
    const keys = f("keys.json", keySet);

    let r = run("consistency", oldCp, newCp, proof);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /OK/);
    r = run("consistency", newCp, oldCp, proof);
    assert.equal(r.status, 1);
    r = run("consistency", f("bad.json", { ...old, root: latest.root }), newCp, f("p4.json", await log.consistency(4)));
    assert.equal(r.status, 1);

    r = run("inclusion", item, newCp);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    r = run("inclusion", bare, newCp);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    r = run("inclusion", item, newCp, "--keys", keys);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /required signatures verify/);
    const edited = structuredClone(e); (edited.body as { text: string }).text = "changed";
    r = run("inclusion", f("edited.json", { event: edited, receipt: await log.receipt(3) }), newCp, "--keys", keys);
    assert.equal(r.status, 1);
    const halfSigned = { ...e, sig: e.sig!.filter((s) => s.alg === "ed25519") };
    r = run("inclusion", f("half.json", { event: halfSigned, receipt: await log.receipt(3) }), newCp, "--keys", keys);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /FAIL: required signatures/);
    r = run("inclusion", item, oldCp);
    assert.equal(r.status, 1);
    assert.equal(run().status, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("explorer serves consistency proofs, keys, checkpoints and browser modules", async () => {
  const server = spawn(process.execPath, [join(here, "..", "src", "server.js")], { env: { ...process.env, PORT: "0" } });
  try {
    const base = await new Promise<string>((resolve, reject) => {
      server.stdout.on("data", (b: Buffer) => { const m = /http:\/\/localhost:(\d+)/.exec(String(b)); if (m) resolve(`http://localhost:${m[1]}`); });
      server.on("exit", (c) => reject(new Error("server exited " + c)));
    });
    const get = async (p: string) => fetch(base + p);
    const latest = await (await get("/checkpoints/latest")).json() as { treeSize: number; root: string };
    const old = await (await get("/checkpoints/3")).json() as { treeSize: number; root: string };
    const proof = await (await get(`/proofs/consistency?from=3&to=${latest.treeSize}`)).json();
    const { verifyConsistency } = await import("../src/core.js");
    assert.ok(await verifyConsistency(proof, old.root, latest.root));
    assert.equal((await get("/proofs/consistency?from=0&to=3")).status, 400);
    assert.equal((await get("/proofs/consistency?from=4&to=3")).status, 400);
    assert.equal((await get(`/proofs/consistency?from=1&to=${latest.treeSize + 1}`)).status, 400);
    assert.equal((await get("/proofs/consistency?from=x")).status, 400);
    const keys = await (await get("/keys")).json() as KeySet;
    assert.equal(keys.testOnly, true);
    assert.deepEqual(keys.keys.map((k) => k.alg), ["ml-dsa-65", "ed25519", "ml-dsa-65", "ed25519"]);
    for (const p of ["/", "/core.js", "/sig.js", "/continuity.js", "/vendor/@noble/post-quantum/ml-dsa.js", "/vendor/@noble/curves/ed25519.js", "/vendor/@noble/hashes/sha3.js"]) {
      assert.equal((await get(p)).status, 200, p);
    }
    for (const p of ["/server.js", "/testkeys.js", "/vendor/@noble/post-quantum/package.json", "/vendor/@noble/../../package.json"]) {
      assert.equal((await get(p)).status, 404, p);
    }
  } finally {
    server.kill();
  }
});
