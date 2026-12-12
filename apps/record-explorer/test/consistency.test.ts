import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { merkleRoot, consistencyProof, verifyConsistency, ConsistencyProof } from "../src/core.js";
import { mockLog } from "../src/log.js";

const h = (s: string) => createHash("sha256").update(s).digest("hex");
const all = Array.from({ length: 64 }, (_, i) => h(String(i)));
const flip = (x: string) => (x[0] === "0" ? "1" : "0") + x.slice(1);

test("consistency proofs verify for every pair of tree sizes 1..64", async () => {
  const roots = await Promise.all(Array.from({ length: 65 }, (_, n) => merkleRoot(all.slice(0, n))));
  for (let n = 1; n <= 64; n++) {
    for (let m = 1; m <= n; m++) {
      const p: ConsistencyProof = { from: m, to: n, proof: await consistencyProof(all, m, n) };
      assert.ok(await verifyConsistency(p, roots[m], roots[n]), `m=${m} n=${n}`);
    }
  }
});

test("consistency proofs fail when either root is altered", async () => {
  const roots = await Promise.all(Array.from({ length: 65 }, (_, n) => merkleRoot(all.slice(0, n))));
  for (let n = 1; n <= 64; n++) {
    for (let m = 1; m <= n; m++) {
      const p: ConsistencyProof = { from: m, to: n, proof: await consistencyProof(all, m, n) };
      assert.equal(await verifyConsistency(p, flip(roots[m]), roots[n]), false, `old root m=${m} n=${n}`);
      assert.equal(await verifyConsistency(p, roots[m], flip(roots[n])), false, `new root m=${m} n=${n}`);
    }
  }
});

test("a rewritten log fails consistency even when it is also extended", async () => {
  for (let n = 2; n <= 64; n++) {
    for (let m = 1; m < n; m++) {
      const oldRoot = await merkleRoot(all.slice(0, m));
      for (const j of new Set([0, m - 1])) {
        const rewritten = [...all.slice(0, n)];
        rewritten[j] = h("rewritten " + j);
        const newRoot = await merkleRoot(rewritten);
        // The rewritten log's own proof cannot link the old root to the new one ...
        const forged: ConsistencyProof = { from: m, to: n, proof: await consistencyProof(rewritten, m, n) };
        assert.equal(await verifyConsistency(forged, oldRoot, newRoot), false, `forged m=${m} n=${n} j=${j}`);
        // ... and neither can the honest log's proof.
        const honest: ConsistencyProof = { from: m, to: n, proof: await consistencyProof(all, m, n) };
        assert.equal(await verifyConsistency(honest, oldRoot, newRoot), false, `honest m=${m} n=${n} j=${j}`);
      }
    }
  }
});

test("malformed consistency proofs fail", async () => {
  const m = 6, n = 13;
  const oldRoot = await merkleRoot(all.slice(0, m)), newRoot = await merkleRoot(all.slice(0, n));
  const proof = await consistencyProof(all, m, n);
  assert.ok(await verifyConsistency({ from: m, to: n, proof }, oldRoot, newRoot));
  assert.equal(await verifyConsistency({ from: m, to: n, proof: proof.slice(1) }, oldRoot, newRoot), false);
  assert.equal(await verifyConsistency({ from: m, to: n, proof: [...proof, h("x")] }, oldRoot, newRoot), false);
  assert.equal(await verifyConsistency({ from: m, to: n, proof: [h("x"), ...proof.slice(1)] }, oldRoot, newRoot), false);
  assert.equal(await verifyConsistency({ from: m, to: n, proof: [] }, oldRoot, newRoot), false);
  assert.equal(await verifyConsistency({ from: m + 1, to: n, proof }, oldRoot, newRoot), false);
  assert.equal(await verifyConsistency({ from: m - 1, to: n, proof }, oldRoot, newRoot), false);
  assert.equal(await verifyConsistency({ from: 0, to: n, proof }, oldRoot, newRoot), false);
  assert.equal(await verifyConsistency({ from: n, to: m, proof }, newRoot, oldRoot), false);
  assert.equal(await verifyConsistency({ from: m, to: n, proof: ["zz"] }, oldRoot, newRoot), false);
  assert.equal(await verifyConsistency({ from: n, to: n, proof: [] }, newRoot, newRoot), true);
  assert.equal(await verifyConsistency({ from: n, to: n, proof: [h("x")] }, newRoot, newRoot), false);
});

test("invalid sizes are refused when building a proof", async () => {
  await assert.rejects(consistencyProof(all, 0, 5), /invalid tree sizes/);
  await assert.rejects(consistencyProof(all, 6, 5), /invalid tree sizes/);
  await assert.rejects(consistencyProof(all, 1, 65), /invalid tree sizes/);
});

test("mock log: every older checkpoint is consistent with the latest", async () => {
  const log = await mockLog(), latest = await log.checkpoint();
  for (let m = 1; m <= latest.treeSize; m++) {
    const old = await log.checkpointAt(m);
    assert.ok(await verifyConsistency(await log.consistency(m), old.root, latest.root), `m=${m}`);
  }
});
