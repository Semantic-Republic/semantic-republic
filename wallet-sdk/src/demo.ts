import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { JsonRpcProvider, Wallet } from "ethers";
import { CitizenCredential, WalletKeyStore } from "./identity.js";
import { loadEnrollmentFixture, loadHeartbeatFixture } from "./proofs.js";
import { RepublicWalletClient } from "./client.js";
import type { DeploymentManifest } from "./types.js";

// Public Anvil development account (local chain only; never use on any public network).
const ANVIL_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const ANVIL_SENDER = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

const here = dirname(fileURLToPath(import.meta.url));
// dist/src/demo.js -> wallet-sdk -> repo root
const repoRoot = join(here, "..", "..", "..");
const contractsDir = join(repoRoot, "contracts");
const explorerDir = join(repoRoot, "apps", "record-explorer");

function freePort(): Promise<number> {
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
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = (await res.json()) as { result?: unknown; error?: { message: string } };
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
}

async function waitFor(fn: () => Promise<boolean>, ms: number, what: string): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if (await fn()) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`timed out waiting for ${what}`);
}

function runCmd(cmd: string, args: string[], cwd: string, env: Record<string, string> = {}): string {
  const r = spawnSync(cmd, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
    timeout: 600_000,
  });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed:\n${r.stdout}\n${r.stderr}`);
  }
  return r.stdout;
}

function startExplorer(env: Record<string, string>): Promise<{ child: ChildProcess; baseUrl: string }> {
  const serverPath = join(explorerDir, "dist", "src", "server.js");
  if (!existsSync(serverPath)) {
    runCmd("npm", ["run", "build"], explorerDir);
  }
  const child = spawn(process.execPath, [serverPath], {
    env: { ...process.env, PORT: "0", ...env },
  });
  return new Promise((resolve, reject) => {
    let out = "";
    child.stdout!.on("data", (chunk: Buffer) => {
      out += String(chunk);
      const match = /http:\/\/localhost:(\d+)/.exec(out);
      if (match) resolve({ child, baseUrl: `http://localhost:${match[1]}` });
    });
    child.stderr!.on("data", (chunk: Buffer) => {
      out += String(chunk);
    });
    child.on("exit", (code) => reject(new Error(`record-explorer exited (${code}): ${out}`)));
  });
}

export interface DemoSummary {
  enrollTxHash: string;
  flushTxHash: string;
  districtRootAfterEnroll: bigint;
  heartbeatTxHash: string;
  heartbeatActiveRoot: bigint;
  vote1TxHash: string;
  vote1Nullifier: bigint;
  duplicateVoteRejected: boolean;
  vote2TxHash: string;
  vote2Nullifier: bigint;
  recordEntryCount: number;
  verifiedInclusionTypes: string[];
  privacyCheckPassed: boolean;
}

/**
 * Runs the full local enroll -> heartbeat -> vote -> Open Record verification demo
 * against a fresh local Anvil chain using real Apache-2.0 BN254 Groth16 verifiers
 * and live Semaphore v4 proofs.
 */
export async function runEnrollHeartbeatVoteDemo(opts: { verbose?: boolean } = {}): Promise<DemoSummary> {
  const log = opts.verbose ? (msg: string) => console.log(msg) : () => {};
  const port = await freePort();
  const rpcUrl = `http://127.0.0.1:${port}`;
  // Start at 2026-10-15T12:00:00Z so block time matches the 202610 issuance month in dev fixtures.
  const anvil = spawn("anvil", ["--port", String(port), "--timestamp", "1792065600", "--silent"], {
    stdio: "ignore",
  });
  const outDir = join(contractsDir, "local-demo");
  const manifestRel = `local-demo/wallet-deployments-${port}.json`;
  const manifestPath = join(contractsDir, manifestRel);
  const verifyDir = await mkdtemp(join(tmpdir(), "sr-wallet-verify-"));
  let explorer: ChildProcess | undefined;

  try {
    await waitFor(async () => (await rpc(rpcUrl, "eth_chainId")) === "0x7a69", 30_000, "anvil");
    if (!existsSync(join(contractsDir, "node_modules"))) {
      runCmd("npm", ["ci", "--silent"], contractsDir);
    }
    await mkdir(outDir, { recursive: true });
    await rm(manifestPath, { force: true });

    log("1. Deploying local Republic contracts with WalletDemo.s.sol (dev Powers of Tau verifiers)...");
    runCmd(
      "forge",
      [
        "script",
        "script/WalletDemo.s.sol",
        "--tc",
        "WalletDemo",
        "--rpc-url",
        rpcUrl,
        "--broadcast",
        "--private-key",
        ANVIL_KEY,
      ],
      contractsDir,
      { WALLET_DEMO_OUT: manifestRel, LOCAL_DEMO_GOVERNANCE: ANVIL_SENDER },
    );

    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as DeploymentManifest;
    const provider = new JsonRpcProvider(rpcUrl);
    const signer = new Wallet(ANVIL_KEY, provider);
    const wallet = new RepublicWalletClient(signer, manifest);
    const keyStore = new WalletKeyStore();

    // Load citizenA (matching circuits/enrollment/gen.mjs test seed "test-citizen-a").
    const citizenA = CitizenCredential.fromTestSeed("test-citizen-a", {
      label: "Local Demo Citizen A",
      districtId: "district-1",
    });
    await keyStore.save(citizenA);

    const enrollFixturePath = join(contractsDir, "test", "fixtures", "enrollment.json");
    const hbFixturePath = join(contractsDir, "test", "fixtures", "heartbeat.json");

    const enrollData = await loadEnrollmentFixture(enrollFixturePath, "citizenA", "district-1", 202610);
    if (enrollData.signals.identityCommitment !== citizenA.commitment) {
      throw new Error("citizenA commitment mismatch with enrollment fixture");
    }

    log("2. Submitting citizen enrollment (real BN254 Groth16 proof) into EnrollmentGate queue...");
    const enrollRes = await wallet.enroll(enrollData.signals, enrollData.proof);
    log(`   Enrolled (queued) tx=${enrollRes.txHash}`);

    log("3. Submitting epoch-0 heartbeat (real BN254 Groth16 proof against current enrolled root)...");
    const hbData = await loadHeartbeatFixture(hbFixturePath, "citizenAEpoch0", "district-1");
    const hbRes = await wallet.submitHeartbeat(hbData.signals, hbData.proof);
    log(`   Heartbeat tx=${hbRes.txHash}, active group root=${hbRes.activeGroupRoot}`);

    log("4. Flushing enrollment batch into DistrictGroups Semaphore Merkle tree...");
    const flushRes = await wallet.flushEnrollmentBatch("district-1");
    log(`   Batch flushed tx=${flushRes.txHash}, district root=${flushRes.newRoot}`);

    // Current enrolled commitments in district-1: [hb-citizen-a, hb-citizen-b, citizenA].
    const districtCommitments = [...hbData.enrolledCommitments, citizenA.commitment];

    log("5. Casting vote on proposal-1 with a live Semaphore v4 Groth16 proof...");
    const vote1 = await wallet.vote(citizenA, districtCommitments, {
      districtId: "district-1",
      actionType: "vote",
      contextId: "proposal-1",
      payload: JSON.stringify({ proposal: "proposal-1", choice: "approve" }),
    });
    log(`   Vote 1 tx=${vote1.txHash}, nullifier=${vote1.nullifier}`);

    log("6. Attempting duplicate vote on proposal-1 (must revert with NullifierUsed)...");
    let duplicateVoteRejected = false;
    try {
      await wallet.vote(citizenA, districtCommitments, {
        districtId: "district-1",
        actionType: "vote",
        contextId: "proposal-1",
        payload: JSON.stringify({ proposal: "proposal-1", choice: "reject" }),
      });
    } catch {
      duplicateVoteRejected = true;
    }
    if (!duplicateVoteRejected) {
      throw new Error("duplicate vote on proposal-1 unexpectedly succeeded");
    }
    log("   Duplicate vote rejected on-chain as required.");

    log("7. Casting vote on proposal-2 (different scope -> distinct unlinkable nullifier)...");
    const vote2 = await wallet.vote(citizenA, districtCommitments, {
      districtId: "district-1",
      actionType: "vote",
      contextId: "proposal-2",
      payload: JSON.stringify({ proposal: "proposal-2", choice: "approve" }),
    });
    if (vote2.nullifier === vote1.nullifier) {
      throw new Error("cross-proposal nullifiers must not collide");
    }
    log(`   Vote 2 tx=${vote2.txHash}, nullifier=${vote2.nullifier}`);

    log("8. Starting Open Record explorer & verifying inclusion receipts, checkpoints, and privacy...");
    const started = await startExplorer({
      RPC_URL: rpcUrl,
      DEPLOYMENTS_PATH: manifestPath,
      POLL_INTERVAL_MS: "250",
    });
    explorer = started.child;
    const base = started.baseUrl;

    await waitFor(async () => {
      const r = await fetch(`${base}/entries`);
      const body = (await r.json()) as { entries: { event: { type: string } }[] };
      const types = new Set(body.entries.map((e) => e.event.type));
      return (
        types.has("enrollment.queued") &&
        types.has("enrollment.batch") &&
        types.has("heartbeat.group") &&
        types.has("heartbeat.recorded")
      );
    }, 15_000, "Open Record explorer to ingest enrollment and heartbeat events");

    const entriesRes = await fetch(`${base}/entries`);
    const entriesText = await entriesRes.text();
    const entriesBody = JSON.parse(entriesText) as { entries: { event: { type: string } }[] };

    // Privacy invariant (Open Record spec §1 goal 6): no enrolled commitments or nullifiers in the Record.
    // (Note: a 1-leaf LeanIMT activeGroupRoot equals its sole leaf, so HeartbeatRecorded's newRoot is public
    // while nullifiers and enrolled commitments must never appear anywhere in the Open Record.)
    const forbiddenValues = [
      citizenA.commitment.toString(),
      hbData.signals.nullifier.toString(),
      vote1.nullifier.toString(),
      vote2.nullifier.toString(),
    ];
    const privacyCheckPassed = forbiddenValues.every((v) => !entriesText.includes(v));
    if (!privacyCheckPassed) {
      throw new Error("privacy violation: sensitive citizen commitment or nullifier found in Open Record");
    }

    // Run standalone offline verifier CLI from apps/record-explorer against saved files.
    const save = async (name: string, path: string) => {
      const r = await fetch(`${base}${path}`);
      if (!r.ok) throw new Error(`GET ${path} returned ${r.status}`);
      await writeFile(join(verifyDir, name), await r.text());
    };
    await save("entries.json", "/entries");
    await save("latest.json", "/checkpoints/latest");
    await save("keys.json", "/keys");

    const cliPath = join(explorerDir, "dist", "src", "verify-files.js");
    runCmd(process.execPath, [cliPath, "log", "entries.json", "latest.json"], verifyDir);
    runCmd(process.execPath, [cliPath, "checkpoint", "latest.json", "keys.json"], verifyDir);

    const verifiedInclusionTypes: string[] = [];
    for (const eventType of ["enrollment.queued", "enrollment.batch", "heartbeat.recorded"]) {
      const searchRes = await fetch(`${base}/search?type=${encodeURIComponent(eventType)}`);
      const items = (await searchRes.json()) as unknown[];
      if (items.length === 0) throw new Error(`expected Open Record entry of type ${eventType}`);
      const itemFile = `item-${eventType}.json`;
      await writeFile(join(verifyDir, itemFile), JSON.stringify(items[0]));
      runCmd(
        process.execPath,
        [cliPath, "inclusion", itemFile, "latest.json", "--log", "entries.json"],
        verifyDir,
      );
      runCmd(
        process.execPath,
        [cliPath, "inclusion", itemFile, "latest.json", "--keys", "keys.json"],
        verifyDir,
      );
      verifiedInclusionTypes.push(eventType);
    }

    log(
      `   Open Record verified (${entriesBody.entries.length} entries, inclusion proofs passed for ${verifiedInclusionTypes.join(", ")}, privacy check clean).`,
    );

    return {
      enrollTxHash: enrollRes.txHash,
      flushTxHash: flushRes.txHash,
      districtRootAfterEnroll: flushRes.newRoot,
      heartbeatTxHash: hbRes.txHash,
      heartbeatActiveRoot: hbRes.activeGroupRoot,
      vote1TxHash: vote1.txHash,
      vote1Nullifier: vote1.nullifier,
      duplicateVoteRejected,
      vote2TxHash: vote2.txHash,
      vote2Nullifier: vote2.nullifier,
      recordEntryCount: entriesBody.entries.length,
      verifiedInclusionTypes,
      privacyCheckPassed,
    };
  } finally {
    explorer?.kill();
    anvil.kill();
    await rm(manifestPath, { force: true });
    await rm(verifyDir, { recursive: true, force: true });
    await (globalThis as unknown as { curve_bn128?: { terminate?: () => Promise<void> } }).curve_bn128?.terminate?.();
  }
}

// Run when invoked directly via `node dist/src/demo.js`.
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  runEnrollHeartbeatVoteDemo({ verbose: true })
    .then((summary) => {
      console.log("\nDemo complete:");
      console.log(
        JSON.stringify(
          summary,
          (_k, v) => (typeof v === "bigint" ? v.toString() : v),
          2,
        ),
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Demo failed:", err);
      process.exit(1);
    });
}
