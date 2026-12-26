
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  EVENT_SPECS, RpcLog, ChainIngestor, RpcClient, chainLog, decodeLog, mapEvent, eventTopic, logKey,
  bridgeOptionsFromEnv,
} from "../src/chain.js";
import { entryHash, merkleRoot, verifyInclusion } from "../src/core.js";
import { deriveKeyHistory, checkEntryKeys } from "../src/keyhistory.js";
import { RecordLog } from "../src/log.js";

const w = (v: bigint | number | string) => {
  const n = typeof v === "string" ? BigInt(v) : BigInt(v);
  return n.toString(16).padStart(64, "0");
};
const addrWord = (a: string) => a.toLowerCase().slice(2).padStart(64, "0");
const ADDRS = Object.fromEntries([...new Set(EVENT_SPECS.map((s) => s.contract))]
  .map((c, i) => [c, "0x" + (i + 1).toString(16).padStart(40, "0")]));
const H = (n: number) => "0x" + n.toString(16).padStart(64, "0");

let counter = 0;
function mkLog(contract: string, event: string, topics: string[], data: string[], block = 1): RpcLog {
  const spec = EVENT_SPECS.find((s) => s.contract === contract && s.event === event)!;
  counter++;
  const n = [...new Set(EVENT_SPECS.map((s) => s.contract))].indexOf(contract) + 1;
  return {
    address: "0x" + n.toString(16).padStart(40, "0"),
    topics: [eventTopic(spec.signature), ...topics],
    data: "0x" + data.join(""),
    blockNumber: "0x" + block.toString(16),
    blockHash: H(block),
    transactionHash: H(1000 + counter),
    transactionIndex: "0x0",
    logIndex: "0x" + counter.toString(16),
  };
}

test("event topics match keccak-256 of the canonical signatures", () => {
  assert.equal(eventTopic("Enrolled(bytes32,uint256)"),
    "0x242d53c1" + eventTopic("Enrolled(bytes32,uint256)").slice(10));
  const keys = new Set(EVENT_SPECS.map((s) => s.contract + "." + s.event));
  assert.equal(keys.size, EVENT_SPECS.length);
  for (const s of EVENT_SPECS) {
    const types = s.signature.slice(s.signature.indexOf("(") + 1, -1).split(",").filter(Boolean);
    assert.deepEqual(types, s.params.map((p) => p.type), s.signature);
    assert.ok(s.signature.startsWith(s.event + "("), s.signature);
  }
});

test("decodes Enrolled and maps it to a canonical enrollment.queued entry", () => {
  const district = "0x" + "ab".repeat(32);
  const log = mkLog("EnrollmentGate", "Enrolled", [district], [w(3)]);
  const d = decodeLog("EnrollmentGate", log)!;
  assert.equal(d.values.districtId, district);
  assert.equal(d.values.queued, "3");
  const e = mapEvent(d, 31337, 1792065600);
  assert.equal(e.type, "enrollment.queued");
  assert.equal(e.time, "2026-10-15T12:00:00Z");
  assert.deepEqual(e.subject, { kind: "district", id: district });
  assert.equal(e.body.queued, "3");
  const chain = e.body.chain as Record<string, unknown>;
  assert.equal(chain.transactionHash, log.transactionHash);
  assert.equal(chain.contract, "EnrollmentGate");
  assert.equal(chain.chainId, 31337);
});

test("decodes indexed and non-indexed fields, including strings and bools", () => {
  const pauseId = w(1);
  const reason = "0x" + "cd".repeat(32);
  const uri = "local-demo://pause-reason";
  const uriHex = Buffer.from(uri).toString("hex").padEnd(64, "0");
  const log = mkLog("SafetyPause", "FullReasonPublished", ["0x" + pauseId], [reason.slice(2), w(96), w(1), w(uri.length), uriHex]);
  const d = decodeLog("SafetyPause", log)!;
  assert.equal(d.values.pauseId, "1");
  assert.equal(d.values.fullReasonHash, reason);
  assert.equal(d.values.uri, uri);
  assert.equal(d.values.withinDeadline, true);

  const cp = mkLog("CheckpointPublisher", "CheckpointPublished", ["0x" + w(2), "0x" + w(9), H(7)],
    ["aa".repeat(32), "bb".repeat(32), "cc".repeat(32), w(0)]);
  const c = decodeLog("CheckpointPublisher", cp)!;
  assert.equal(c.values.sequence, "2");
  assert.equal(c.values.treeSize, "9");
  assert.equal(c.values.checkpointHash, H(7));
  assert.equal(c.values.openRecordRoot, "0x" + "aa".repeat(32));
  assert.equal(c.values.pausedAtCheckpoint, false);
  assert.equal(mapEvent(c, 31337, 0).type, "checkpoint.anchored");
});

test("256-bit roots are kept as decimal strings", () => {
  const root = (1n << 255n) + 12345n;
  const log = mkLog("HeartbeatGate", "HeartbeatRecorded", ["0x" + "22".repeat(32), "0x" + w(4)], [w(root)]);
  const d = decodeLog("HeartbeatGate", log)!;
  assert.equal(d.values.epoch, "4");
  assert.equal(d.values.newRoot, root.toString(10));
});

test("commitments, revocation tags and key commitments never reach the Record", () => {
  const revTag = 987654321n;
  const cases: [string, string, string[], string[]][] = [
    ["RevocationRegistry", "DeathMatchSuspended", ["0x" + w(revTag)], [w(3), w(99)]],
    ["RevocationRegistry", "CredentialSealed", ["0x" + w(revTag)], [w(3)]],
    ["RevocationRegistry", "FraudRevoked", ["0x" + w(revTag)], ["dd".repeat(32)]],
    ["AttesterRegistry", "KeyAdded", ["0x" + "ee".repeat(32), "0x" + w(111)], [w(0)]],
    ["AttesterRegistry", "KeyStatusChanged", ["0x" + w(111)], [w(2), "dd".repeat(32)]],
  ];
  for (const [c, e, t, d] of cases) {
    const decoded = decodeLog(c, mkLog(c, e, t, d))!;
    const body = JSON.stringify(mapEvent(decoded, 31337, 0).body);
    assert.ok(!body.includes(revTag.toString()), e);
    assert.ok(!body.includes("revTag"), e);
    assert.ok(!body.includes("keyCommitment"), e);
    assert.ok(!body.includes('"111"'), e);
  }
  // ActionNullifiers.ActionRecorded is not ingested at all.
  const action = mkLog("ParkedSet", "ParkQueued", [], [w(1)]);
  action.topics[0] = eventTopic("ActionRecorded(bytes32,bytes32,uint256,uint256)");
  assert.equal(decodeLog("ActionNullifiers", action), null);
  // An event from a different contract with the same topic is not confused.
  const enrolled = mkLog("EnrollmentGate", "Enrolled", ["0x" + "ab".repeat(32)], [w(1)]);
  assert.equal(decodeLog("HeartbeatGate", enrolled), null);
});

test("POA audit entries map to official types and name the office", () => {
  const poa = "0x" + "7a".repeat(32);
  const actor = "0x" + addrWord("0x" + "c7".repeat(20));
  const mk = (kind: number) => mkLog("POARegistry", "AuditAppended", [poa, "0x" + w(2), actor],
    [w(kind), "aa".repeat(32), w(0), "bb".repeat(32)]);
  const pledge = mapEvent(decodeLog("POARegistry", mk(1))!, 31337, 0);
  assert.equal(pledge.type, "official.commit");
  assert.equal(pledge.body.kind, "pledge");
  assert.deepEqual(pledge.actor, { kind: "office", id: "poa:" + poa });
  assert.equal(mapEvent(decodeLog("POARegistry", mk(6))!, 31337, 0).type, "poa.audit");
  assert.equal(mapEvent(decodeLog("POARegistry", mk(8))!, 31337, 0).type, "official.reply");
});

/** In-memory JSON-RPC stand-in. */
function fakeRpc(state: { head: number; logs: RpcLog[]; timestamps: Record<number, number> }): RpcClient {
  const rpc = new RpcClient("http://fake");
  rpc.call = async <T>(method: string, params: unknown[] = []): Promise<T> => {
    if (method === "eth_blockNumber") return ("0x" + state.head.toString(16)) as T;
    if (method === "eth_chainId") return "0x7a69" as T;
    if (method === "eth_getBlockByNumber") {
      const n = Number(BigInt(params[0] as string));
      return { timestamp: "0x" + (state.timestamps[n] ?? 1792065600).toString(16) } as T;
    }
    if (method === "eth_getLogs") {
      const f = params[0] as { fromBlock: string; toBlock: string; address: string[] };
      const from = Number(BigInt(f.fromBlock)), to = Number(BigInt(f.toBlock));
      return state.logs.filter((l) => Number(BigInt(l.blockNumber)) >= from && Number(BigInt(l.blockNumber)) <= to) as T;
    }
    throw new Error("unexpected " + method);
  };
  return rpc;
}

test("polling is idempotent and keeps chain order", async () => {
    const l1 = mkLog("EnrollmentGate", "Enrolled", ["0x" + "ab".repeat(32)], [w(1)], 3);
  const l2 = mkLog("EnrollmentGate", "Enrolled", ["0x" + "ab".repeat(32)], [w(2)], 3);
  l2.transactionIndex = "0x1";
  const l3 = mkLog("HeartbeatGate", "HeartbeatRecorded", ["0x" + "ab".repeat(32), "0x" + w(0)], [w(5)], 5);
  const unknown = mkLog("EnrollmentGate", "Enrolled", ["0x" + "ab".repeat(32)], [w(1)], 4);
  unknown.topics[0] = H(12345);
  // Deliver out of order; the ingestor sorts by block, transaction and log index.
  const state = { head: 5, logs: [l3, l2, unknown, l1], timestamps: {} as Record<number, number> };
  const log = await chainLog();
  const ing = new ChainIngestor(fakeRpc(state), { contracts: ADDRS }, log, 31337);
  assert.equal(await ing.poll(), 3);
  assert.equal(log.events.length, 4);
  assert.deepEqual(log.events.slice(1).map((e) => e.type), ["enrollment.queued", "enrollment.queued", "heartbeat.recorded"]);
  assert.deepEqual(log.events.slice(1, 3).map((e) => e.body.queued), ["1", "2"]);
  assert.equal(await ing.poll(), 0);
  assert.equal(await Promise.all([ing.poll(), ing.poll()]).then((r) => r[0] + r[1]), 0);
  assert.equal(log.events.length, 4);

  // A new log in the last scanned block is picked up; earlier ones are not duplicated.
  const l4 = mkLog("ParkedSet", "ParkQueued", [], [w(1)], 5);
  state.logs.push(l4);
  state.head = 6;
  assert.equal(await ing.poll(), 1);
  assert.equal(log.events.length, 5);
  assert.equal(log.events[4].type, "park.queued");
  assert.equal(ing.seen.size, 5);
  assert.equal(logKey(l4), l4.transactionHash + ":" + Number(BigInt(l4.logIndex)));
});

test("ingested entries are signed, chained, and provable against the checkpoint", async () => {
    const logs = [
    mkLog("AttesterRegistry", "NetworkAccredited", ["0x" + "b2".repeat(32)], ["f4".repeat(32)], 2),
    mkLog("EnrollmentGate", "BatchFlushed", ["0x" + "ab".repeat(32)], [w(3)], 3),
    mkLog("SafetyPause", "PauseTriggered", ["0x" + w(1)], [w(1), "e1".repeat(32), w(10), w(20)], 4),
    mkLog("SafetyPause", "PauseLifted", ["0x" + w(1), "0x" + addrWord("0x" + "f3".repeat(20))], ["e2".repeat(32)], 5),
  ];
  const log: RecordLog = await chainLog();
  const ing = new ChainIngestor(fakeRpc({ head: 5, logs, timestamps: {} }),
    { contracts: ADDRS }, log, 31337);
  assert.equal(await ing.poll(), 4);
  assert.equal(log.events[0].type, "key.publish");
  const history = await deriveKeyHistory(log.events);
  for (let i = 0; i < log.events.length; i++) {
    const e = log.events[i];
    assert.equal(e.seq, i);
    assert.equal(e.prev, i === 0 ? "0".repeat(64) : await entryHash(log.events[i - 1]));
    assert.equal(await entryHash(e), log.hashes[i]);
    assert.equal((await checkEntryKeys(e, history)).ok, true, "seq " + i);
    assert.deepEqual((e.sig ?? []).map((s) => s.alg).sort(), ["ed25519", "ml-dsa-65"]);
  }
  assert.deepEqual(log.events.slice(1).map((e) => e.type),
    ["attester.status", "enrollment.batch", "pause.invoke", "pause.lift"]);
  const root = await merkleRoot(log.hashes);
  for (let i = 0; i < log.events.length; i++) {
    const r = await log.receipt(i);
    assert.equal(await verifyInclusion(r, root), true);
  }
  // Tampering with a mapped field breaks the entry hash.
  const tampered = structuredClone(log.events[2]);
  tampered.body.count = "4";
  assert.notEqual(await entryHash(tampered), log.hashes[2]);
});

test("bridge options come from the environment; mock mode is the default", async () => {
  assert.equal(bridgeOptionsFromEnv({}), null);
  assert.throws(() => bridgeOptionsFromEnv({ RPC_URL: "http://127.0.0.1:8545" }), /DEPLOYMENTS_PATH/);
  assert.deepEqual(bridgeOptionsFromEnv({ RPC_URL: "http://x", DEPLOYMENTS_PATH: "d.json" }),
    { rpcUrl: "http://x", deploymentsPath: "d.json", pollMs: 2000 });
  const dir = await mkdtemp(join(tmpdir(), "sr-deploy-"));
  await writeFile(join(dir, "d.json"), "{}");
  await rm(dir, { recursive: true, force: true });
});
