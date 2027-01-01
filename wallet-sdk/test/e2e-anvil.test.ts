import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { runEnrollHeartbeatVoteDemo } from "../src/demo.js";

function hasCmd(cmd: string): boolean {
  return spawnSync(cmd, ["--version"], { encoding: "utf8" }).status === 0;
}

test(
  "Anvil end-to-end: wallet-sdk enroll -> heartbeat -> vote -> double-vote rejection -> Open Record verification",
  { timeout: 600_000 },
  async (t) => {
    if (!hasCmd("anvil") || !hasCmd("forge")) {
      if (process.env.CI) assert.fail("anvil and forge must be on PATH in CI");
      t.skip("anvil and forge are not on PATH");
      return;
    }

    const summary = await runEnrollHeartbeatVoteDemo({ verbose: false });
    assert.ok(summary.enrollTxHash.startsWith("0x"));
    assert.ok(summary.flushTxHash.startsWith("0x"));
    assert.notEqual(summary.districtRootAfterEnroll, 0n);
    assert.ok(summary.heartbeatTxHash.startsWith("0x"));
    assert.notEqual(summary.heartbeatActiveRoot, 0n);
    assert.ok(summary.vote1TxHash.startsWith("0x"));
    assert.notEqual(summary.vote1Nullifier, 0n);
    assert.equal(summary.duplicateVoteRejected, true);
    assert.ok(summary.vote2TxHash.startsWith("0x"));
    assert.notEqual(summary.vote2Nullifier, summary.vote1Nullifier);
    assert.ok(summary.recordEntryCount >= 4);
    assert.deepEqual(summary.verifiedInclusionTypes, [
      "enrollment.queued",
      "enrollment.batch",
      "heartbeat.recorded",
    ]);
    assert.equal(summary.privacyCheckPassed, true);
  },
);

after(async () => {
  await (globalThis as unknown as { curve_bn128?: { terminate?: () => Promise<void> } }).curve_bn128?.terminate?.();
});
