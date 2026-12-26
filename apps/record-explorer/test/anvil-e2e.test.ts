
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync, ChildProcess } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import { CivicEvent } from "../src/core.js";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..", "..", "..", "..");
const contracts = join(repo, "contracts");

function has(cmd: string): boolean {
  return spawnSync(cmd, ["--version"], { encoding: "utf8" }).status === 0;
}
const anvilAvailable = has("anvil") && has("forge") && has("cast");

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => resolve(p));
    });
    s.on("error", reject);
  });
}

async function rpc(url: string, method: string, params: unknown[] = []): Promise<unknown> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const body = (await res.json()) as { result?: unknown; error?: { message: string } };
  if (body.error) throw new Error(method + ": " + body.error.message);
  return body.result;
}

function run(cmd: string, args: string[], cwd: string, env: Record<string, string> = {}): string {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", env: { ...process.env, ...env }, timeout: 600000 });
  if (r.status !== 0) throw new Error(cmd + " " + args.join(" ") + " failed:\n" + r.stdout + "\n" + r.stderr);
  return r.stdout;
}

async function waitFor(fn: () => Promise<boolean>, ms: number, what: string): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if (await fn()) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("timed out waiting for " + what);
}

function startServer(env: Record<string, string>): Promise<{ child: ChildProcess; base: string }> {
  const child = spawn(process.execPath, [join(here, "..", "src", "server.js")], { env: { ...process.env, PORT: "0", ...env } });
  return new Promise((resolve, reject) => {
    let out = "";
    child.stdout!.on("data", (b: Buffer) => {
      out += String(b);
      const m = /http:\/\/localhost:(\d+)/.exec(out);
      if (m) resolve({ child, base: "http://localhost:" + m[1] });
    });
    child.stderr!.on("data", (b: Buffer) => { out += String(b); });
    child.on("exit", (c) => reject(new Error("server exited " + c + ": " + out)));
  });
}

const getJson = async (url: string) => {
  const r = await fetch(url);
  return { status: r.status, body: await r.json() as any };
};

// Public Anvil development accounts and keys. Local chain only.
const ANVIL_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const ANVIL_SENDER = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

test("Anvil end-to-end: contract events become verified Open Record entries", { timeout: 900000 }, async (t) => {
  if (!anvilAvailable) {
    if (process.env.CI) assert.fail("anvil, forge and cast must be on PATH in CI");
    t.skip("anvil, forge and cast are not on PATH");
    return;
  }
  const port = await freePort();
  const url = "http://127.0.0.1:" + port;
  // Start at 2026-10-15T12:00:00Z so block time matches the 202610 issuance month in test/fixtures/enrollment.json.
  const anvil = spawn("anvil", ["--port", String(port), "--timestamp", "1792065600", "--silent"], { stdio: "ignore" });
  const outDir = join(contracts, "local-demo");
  const deployments = join(outDir, "deployments.json");
  let server: ChildProcess | undefined;
  try {
    await waitFor(async () => (await rpc(url, "eth_chainId")) === "0x7a69", 30000, "anvil");
    if (!existsSync(join(contracts, "node_modules"))) run("npm", ["ci", "--silent"], contracts);
    await mkdir(outDir, { recursive: true });
    await rm(deployments, { force: true });
    const env = { LOCAL_DEMO_OUT: "local-demo/deployments.json", LOCAL_DEMO_GOVERNANCE: ANVIL_SENDER };
    run("forge", ["script", "script/LocalDemo.s.sol", "--tc", "LocalDemo", "--rpc-url", url, "--broadcast",
      "--private-key", ANVIL_KEY], contracts, env);
    // Move the chain clock past the 30-day parked-set batch interval, then run the second stage.
    await rpc(url, "evm_increaseTime", [30 * 86400 + 1]);
    await rpc(url, "evm_mine", []);
    run("forge", ["script", "script/LocalDemo.s.sol", "--tc", "LocalDemo", "--sig", "finish()", "--rpc-url", url,
      "--broadcast", "--private-key", ANVIL_KEY], contracts, env);
    const dep = JSON.parse(await readFile(deployments, "utf8"));
    assert.equal(dep.chainId, 31337);
    const ZERO_ADDR = "0x0000000000000000000000000000000000000000";
    for (const v of [
      "EnrollmentGroth16Verifier",
      "Groth16EnrollmentVerifier",
      "HeartbeatGroth16Verifier",
      "Groth16HeartbeatVerifier",
      "ParkedGroth16Verifier",
      "Groth16ParkedVerifier",
    ]) {
      const addr = dep.contracts[v] as string | undefined;
      assert.ok(addr && addr !== ZERO_ADDR, "missing deployed verifier " + v);
      const code = (await rpc(url, "eth_getCode", [addr, "latest"])) as string;
      assert.ok(code && code !== "0x", "no bytecode at verifier " + v);
    }
    // Confirm the live gates point to the deployed Apache-2.0 Groth16 verifiers and reject bogus proofs.
    for (const [gate, verifier] of [
      ["EnrollmentGate", "Groth16EnrollmentVerifier"],
      ["HeartbeatGate", "Groth16HeartbeatVerifier"],
      ["ParkedSet", "Groth16ParkedVerifier"],
    ] as const) {
      const wired = run("cast", ["call", dep.contracts[gate], "verifier()(address)", "--rpc-url", url], contracts).trim();
      assert.equal(wired.toLowerCase(), (dep.contracts[verifier] as string).toLowerCase(), gate + " verifier mismatch");
    }
    const bogusEnroll = run(
      "cast",
      [
        "call",
        dep.contracts.Groth16EnrollmentVerifier,
        "verify((uint256,bytes32,bytes32,uint256,uint32),bytes)(bool)",
        "(1,0x0000000000000000000000000000000000000000000000000000000000000001,0x0000000000000000000000000000000000000000000000000000000000000001,1,202610)",
        "0x1234",
        "--rpc-url",
        url,
      ],
      contracts
    ).trim();
    assert.equal(bogusEnroll, "false", "Groth16EnrollmentVerifier must reject malformed proofs");
    const bogusHb = run(
      "cast",
      [
        "call",
        dep.contracts.Groth16HeartbeatVerifier,
        "verify((bytes32,uint256,uint256,uint256,uint256,uint256,uint256),bytes)(bool)",
        "(0x0000000000000000000000000000000000000000000000000000000000000001,1,0,1,0,1,1)",
        "0x1234",
        "--rpc-url",
        url,
      ],
      contracts
    ).trim();
    assert.equal(bogusHb, "false", "Groth16HeartbeatVerifier must reject malformed proofs");
    const bogusPark = run(
      "cast",
      ["call", dep.contracts.Groth16ParkedVerifier, "verifyPark(uint256,bytes)(bool)", "12345", "0x1234", "--rpc-url", url],
      contracts
    ).trim();
    assert.equal(bogusPark, "false", "Groth16ParkedVerifier must reject malformed proofs");

    const started = await startServer({ RPC_URL: url, DEPLOYMENTS_PATH: deployments, POLL_INTERVAL_MS: "500" });
    server = started.child;
    const base = started.base;

    const entries = (await getJson(base + "/entries")).body.entries.map((r: any) => r.event) as CivicEvent[];
    assert.equal(entries[0].type, "key.publish");
    const types = entries.map((e) => e.type);
    for (const want of ["attester.status", "district.created", "enrollment.queued", "enrollment.batch",
      "heartbeat.recorded", "park.queued", "park.batch", "poa.registered", "official.commit", "official.post",
      "pause.invoke", "pause.reason", "pause.lift", "upgrade.proposed", "checkpoint.anchored"]) {
      assert.ok(types.includes(want), "missing " + want + " in " + types.join(","));
    }
    assert.equal(types.filter((x) => x === "enrollment.queued").length, 2);
    const contractsSeen = new Set(entries.slice(1).map((e) => (e.body.chain as any).contract));
    for (const c of ["AttesterRegistry", "UniquenessSet", "DistrictGroups", "EnrollmentGate", "HeartbeatGate", "RevocationRegistry",
      "ParkedSet", "POARegistry", "SafetyPause", "UpgradeGate", "CheckpointPublisher"]) {
      assert.ok(contractsSeen.has(c), "no entries from " + c);
    }
    // Chain order is preserved and every entry names its transaction and log index.
    let last = -1;
    const keys = new Set<string>();
    for (const e of entries.slice(1)) {
      const c = e.body.chain as any;
      assert.ok(c.blockNumber >= last);
      last = c.blockNumber;
      const k = c.transactionHash + ":" + c.logIndex;
      assert.ok(!keys.has(k), "duplicate " + k);
      keys.add(k);
    }
    // Privacy: no field names commitments, nullifiers, park tags or revocation tags. (A root of a one-leaf
    // tree can equal the leaf value, so numeric values are not compared.)
    const text = JSON.stringify(entries);
    for (const secret of ["identityCommitment", "nullifier", "parkTag", "revTag", "keyCommitment"]) {
      assert.ok(!text.includes(secret), "Record leaks " + secret);
    }
    // Also confirm fixture secret values (enrollment commitments, heartbeat nullifier, park tags) are absent.
    const enrollFix = JSON.parse(await readFile(join(contracts, "test/fixtures/enrollment.json"), "utf8"));
    const hbFix = JSON.parse(await readFile(join(contracts, "test/fixtures/heartbeat.json"), "utf8"));
    const parkedFix = JSON.parse(await readFile(join(contracts, "test/fixtures/parked.json"), "utf8"));
    for (const val of [
      enrollFix.citizenA.commitment,
      enrollFix.citizenB.commitment,
      hbFix.citizenAEpoch0.nullifier,
      parkedFix.citizenAPark.parkTag,
      parkedFix.citizenBPark.parkTag,
    ]) {
      assert.ok(!text.includes(String(val)), "Record leaks secret fixture value");
    }
    // The anchored checkpoint event carries the demo root.
    const anchored = entries.find((e) => e.type === "checkpoint.anchored")!;
    assert.equal(anchored.body.sequence, "1");

    // Latest checkpoint covers the whole log.
    const latest = (await getJson(base + "/checkpoints/latest")).body;
    assert.equal(latest.treeSize, entries.length);
    assert.ok(Array.isArray(latest.sigs) && latest.sigs.length >= 3);

    // Inclusion receipt for a chain entry.
    const target = entries.find((e) => e.type === "heartbeat.recorded")!;
    const hb = entries.indexOf(target);
    const hashes: string[] = [];
    const receipt = (await getJson(base + "/proofs/inclusion/" + (await entryHashOf(target)))).body;
    assert.equal(receipt.index, hb);
    assert.equal(receipt.treeSize, entries.length);

    // Consistency from the bootstrap-only tree to the latest.
    const cons = (await getJson(base + "/proofs/consistency?from=1&to=" + entries.length)).body;
    assert.equal(cons.from, 1);
    assert.equal(cons.to, entries.length);

    // Repeated polling does not duplicate entries.
    await new Promise((r) => setTimeout(r, 1800));
    const again = (await getJson(base + "/entries")).body.entries.map((r: any) => r.event) as CivicEvent[];
    assert.equal(again.length, entries.length);

    // New on-chain activity is picked up by polling and the log only grows.
    await rpc(url, "evm_increaseTime", [1]);
    const pauseAddr = dep.contracts.SafetyPause as string;
    run("cast", ["send", pauseAddr, "recordReview(uint256,bytes32)", "1", "0x" + "ab".repeat(32), "--rpc-url", url,
      "--private-key", ANVIL_KEY], contracts);
    await waitFor(async () => ((await getJson(base + "/entries")).body.entries.map((r: any) => r.event) as CivicEvent[]).some((e) => e.type === "pause.review"),
      20000, "pause.review entry");
    const grown = (await getJson(base + "/entries")).body.entries.map((r: any) => r.event) as CivicEvent[];
    assert.equal(grown.length, entries.length + 1);
    const latest2 = (await getJson(base + "/checkpoints/latest")).body;
    assert.equal(latest2.treeSize, grown.length);

    // Offline verification with verify-files.
    const dir = await mkdtemp(join(tmpdir(), "sr-anvil-e2e-"));
    const cli = join(here, "..", "src", "verify-files.js");
    const save = async (name: string, u: string) => {
      const r = await fetch(base + u);
      await writeFile(join(dir, name), await r.text());
    };
    await save("entries.json", "/entries");
    await save("latest.json", "/checkpoints/latest");
    await save("old.json", "/checkpoints/" + entries.length);
    await save("proof.json", "/proofs/consistency?from=" + entries.length + "&to=" + grown.length);
    await save("keys.json", "/keys");
    const search = (await getJson(base + "/search?type=heartbeat.recorded")).body;
    assert.equal(search.length, 1);
    await writeFile(join(dir, "item.json"), JSON.stringify(search[0]));
    const cli_run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: "utf8" });
    for (const args of [
      ["log", "entries.json", "latest.json"],
      ["consistency", "old.json", "latest.json", "proof.json"],
      ["inclusion", "item.json", "latest.json", "--log", "entries.json"],
      ["inclusion", "item.json", "latest.json", "--keys", "keys.json"],
      ["checkpoint", "latest.json", "keys.json"],
    ]) {
      const r = cli_run(...args);
      assert.equal(r.status, 0, args.join(" ") + ": " + r.stdout + r.stderr);
    }
    // A tampered saved log fails.
    const tampered = (JSON.parse(await readFile(join(dir, "entries.json"), "utf8")) as { entries: { event: CivicEvent }[] }).entries.map((r) => r.event);
    (tampered.find((e) => e.type === "enrollment.batch")!.body as any).count = "99";
    await writeFile(join(dir, "bad.json"), JSON.stringify({ ...(JSON.parse(await readFile(join(dir, "entries.json"), "utf8"))), entries: tampered.map((event) => ({ event })) }));
    assert.notEqual(cli_run("log", "bad.json", "latest.json").status, 0);
    await rm(dir, { recursive: true, force: true });
    void hashes;
  } finally {
    server?.kill();
    anvil.kill();
    await rm(outDir, { recursive: true, force: true });
  }
});

async function entryHashOf(e: CivicEvent): Promise<string> {
  const { entryHash } = await import("../src/core.js");
  return entryHash(e);
}
