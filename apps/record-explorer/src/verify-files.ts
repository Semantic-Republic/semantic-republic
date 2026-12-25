// Verify Open Record proofs and exports from files, without the web page.
//
//   node dist/src/verify-files.js consistency <old-checkpoint.json> <new-checkpoint.json> <proof.json>
//   node dist/src/verify-files.js inclusion <receipt.json> <checkpoint.json> [--keys <keys.json>] [--log <entries.json>]
//   node dist/src/verify-files.js checkpoint <checkpoint.json> <keys.json>
//   node dist/src/verify-files.js export <day.jsonl> <day.checkpoint.json> [--keys <keys.json>] [--log <entries.json>]
//   node dist/src/verify-files.js log <entries.json> <checkpoint.json>
//
// Files are the JSON returned by the explorer API: /checkpoints/latest or /checkpoints/{size} for checkpoints,
// /proofs/consistency for a consistency proof, one /search result ({ event, receipt }) or a /proofs/inclusion
// receipt for an inclusion receipt, /exports/{date}.jsonl and /exports/{date}.checkpoint.json for a daily export,
// and /keys for a key set. With --keys, entry signatures (and checkpoint co-signatures for exports) are checked too.
// The checkpoint command checks a signed checkpoint against the checkpoint signer set in a /keys file, or
// against a signer set file.
//
// With --log, <entries.json> is a saved GET /entries response covering the log from seq 0. The verifier checks
// that these entries are the log committed to by the checkpoint (hash chain and Merkle root), derives the key
// history from them, and checks entry signatures against the keys valid at each entry's seq. It does not use
// the key list in a /keys file for entry signatures. With --keys only, entry signatures are checked against the
// fixed key list in that file, which does not show whether a key was published or revoked at that seq.
// Exit code 0 means every check passed, 1 means a check failed, 2 means bad usage or unreadable input.
import { readFile } from "node:fs/promises";
import { Checkpoint, ConsistencyProof, CivicEvent, Receipt, verifyConsistency, verifyInclusion, verifyEvent,
  verifySignatures, PRODUCING_BODY_POLICY } from "./core.js";
import { HybridVerifier, KeySet } from "./sig.js";
import { verifyCheckpointSignatures, describeCheckpointVerification, CheckpointSignerSet } from "./checkpoint.js";
import { verifyExportLines } from "./query.js";
import { deriveKeyHistory, checkEntryKeys, checkLogKeys, readLogFile, declaredHashes, logMatchesCheckpoint,
  KeyHistory } from "./keyhistory.js";

const usage = `usage:
  verify-files consistency <old-checkpoint.json> <new-checkpoint.json> <proof.json>
  verify-files inclusion <receipt.json> <checkpoint.json> [--keys <keys.json>] [--log <entries.json>]
  verify-files checkpoint <checkpoint.json> <keys.json>
  verify-files export <day.jsonl> <day.checkpoint.json> [--keys <keys.json>] [--log <entries.json>]
  verify-files log <entries.json> <checkpoint.json>`;

/** Read --keys and --log options that follow the two positional files. Returns null on bad usage. */
function parseOptions(rest: string[]): { keys?: string; log?: string } | null {
  const o: { keys?: string; log?: string } = {};
  for (let i = 2; i < rest.length; i += 2) {
    const flag = rest[i], file = rest[i + 1];
    if (file === undefined) return null;
    if (flag === "--keys" && o.keys === undefined) o.keys = file;
    else if (flag === "--log" && o.log === undefined) o.log = file;
    else return null;
  }
  return o;
}

/** Load a saved log, check it against the checkpoint, and derive its key history. */
async function historyFromLog(logFile: string, cp: Checkpoint): Promise<KeyHistory | null> {
  const raw = await load<unknown>(logFile);
  const events = readLogFile(raw);
  if (!events) { console.log("FAIL: " + logFile + " is not a saved log starting at seq 0"); return null; }
  const m = await logMatchesCheckpoint(events, cp, declaredHashes(raw));
  if (!m.ok) { console.log("FAIL: " + m.reason); return null; }
  console.log(`OK: log file matches the checkpoint at tree size ${cp.treeSize}`);
  const history = await deriveKeyHistory(events.slice(0, cp.treeSize));
  if (!history.bootstrapped) { console.log("FAIL: the log has no accepted key.publish bootstrap"); return null; }
  return history;
}

/** The checkpoint signer set inside a /keys file, or a signer set file itself. */
function signerSetOf(v: unknown): CheckpointSignerSet | null {
  if (typeof v !== "object" || v === null) return null;
  const o = v as { checkpointSigners?: unknown; signers?: unknown };
  const set = (o.checkpointSigners ?? (Array.isArray(o.signers) ? o : null)) as CheckpointSignerSet | null;
  return set && Array.isArray(set.signers) ? set : null;
}

async function checkCheckpoint(cp: unknown, keysFile: string): Promise<boolean> {
  const set = signerSetOf(await load<unknown>(keysFile));
  if (!set) { console.log("FAIL: no checkpoint signer set in " + keysFile); return false; }
  const v = await verifyCheckpointSignatures(cp, set);
  console.log((v.ok ? "OK: " : "FAIL: ") + describeCheckpointVerification(v, Boolean(set.testOnly)));
  return v.ok;
}

const load = async <T>(f: string): Promise<T> => JSON.parse(await readFile(f, "utf8")) as T;

async function main(argv: string[]): Promise<number> {
  const [kind, ...rest] = argv;
  if (kind === "consistency" && rest.length === 3) {
    const [oldCp, newCp, p] = await Promise.all([load<Checkpoint>(rest[0]), load<Checkpoint>(rest[1]), load<ConsistencyProof>(rest[2])]);
    if (p.from !== oldCp.treeSize || p.to !== newCp.treeSize) {
      console.log(`FAIL: proof covers sizes ${p.from}..${p.to}, checkpoints are ${oldCp.treeSize} and ${newCp.treeSize}`);
      return 1;
    }
    const ok = await verifyConsistency(p, oldCp.root, newCp.root);
    console.log(ok ? `OK: tree of size ${p.from} is a prefix of tree of size ${p.to}` : "FAIL: consistency proof does not verify");
    return ok ? 0 : 1;
  }
  const incOpt = kind === "inclusion" ? parseOptions(rest) : null;
  if (kind === "inclusion" && rest.length >= 2 && incOpt) {
    const input = await load<{ event?: CivicEvent; receipt?: Receipt } & Partial<Receipt>>(rest[0]);
    const cp = await load<Checkpoint>(rest[1]);
    const receipt = (input.receipt ?? input) as Receipt;
    const event = input.event;
    let ok = event ? await verifyEvent(event, receipt, cp) : receipt.treeSize === cp.treeSize && await verifyInclusion(receipt, cp.root);
    console.log(ok ? `OK: entry ${receipt.index} is included in the tree of size ${cp.treeSize}` : "FAIL: inclusion receipt does not verify");
    if (incOpt.log !== undefined) {
      if (!event) { console.log("FAIL: --log needs a file that includes the event"); return 1; }
      const history = await historyFromLog(incOpt.log, cp);
      if (!history) return 1;
      const c = await checkEntryKeys(event, history, PRODUCING_BODY_POLICY);
      console.log(c.ok ? "OK: entry is accepted under the key history derived from the log file"
        : "FAIL: entry is not accepted under the key history derived from the log file: " + c.reason);
      ok = ok && c.ok;
    } else if (incOpt.keys !== undefined) {
      if (!event) { console.log("FAIL: --keys needs a file that includes the event"); return 1; }
      const keys = await load<KeySet>(incOpt.keys);
      const sigOk = await verifySignatures(event, new HybridVerifier(keys.keys), PRODUCING_BODY_POLICY);
      console.log(sigOk ? "OK: all required signatures verify" + (keys.testOnly ? " (test-only keys)" : "") : "FAIL: required signatures do not verify");
      ok = ok && sigOk;
    }
    return ok ? 0 : 1;
  }
  if (kind === "checkpoint" && rest.length === 2) {
    return (await checkCheckpoint(await load<unknown>(rest[0]), rest[1])) ? 0 : 1;
  }
  const expOpt = kind === "export" ? parseOptions(rest) : null;
  if (kind === "log" && rest.length === 2) {
    const [raw, cp] = await Promise.all([load<unknown>(rest[0]), load<Checkpoint>(rest[1])]);
    const events = readLogFile(raw);
    if (!events) { console.log("FAIL: " + rest[0] + " is not a saved log starting at seq 0"); return 1; }
    const m = await logMatchesCheckpoint(events, cp, declaredHashes(raw));
    console.log(m.ok ? `OK: log file matches the checkpoint at tree size ${cp.treeSize}` : "FAIL: " + m.reason);
    if (!m.ok) return 1;
    const r = await checkLogKeys(events.slice(0, cp.treeSize));
    if (!r.history.bootstrapped) { console.log("FAIL: the log has no accepted key.publish bootstrap"); return 1; }
    for (const c of r.history.rejected) console.log(`NOTE: key event at seq ${c.seq} (${c.type}) rejected: ${c.reason}`);
    for (const f of r.failures) console.log(`FAIL: seq ${f.seq}: ${f.reason}`);
    if (r.ok) console.log(`OK: all ${cp.treeSize} entries are accepted under the key history derived from the log file`);
    return r.ok ? 0 : 1;
  }
  if (kind === "export" && rest.length >= 2 && expOpt) {
    const [jsonlText, cp] = await Promise.all([readFile(rest[0], "utf8"), load<Checkpoint>(rest[1])]);
    const keys = expOpt.keys !== undefined ? await load<KeySet>(expOpt.keys) : undefined;
    let history: KeyHistory | undefined;
    if (expOpt.log !== undefined) {
      const h = await historyFromLog(expOpt.log, cp);
      if (!h) return 1;
      history = h;
    }
    const result = await verifyExportLines(jsonlText, cp, (keys || history) ? { keys, history } : undefined);
    if (result.ok) {
      console.log(`OK: ${result.count} exported ${result.count === 1 ? "entry verifies" : "entries verify"} against checkpoint at tree size ${cp.treeSize}`);
      if (history) console.log("OK: all exported entries are accepted under the key history derived from the log file");
      if (keys) {
        if (!history) console.log("OK: all required entry signatures verify" + (keys.testOnly ? " (test-only keys)" : ""));
        if (keys.checkpointSigners) {
          const v = await verifyCheckpointSignatures(cp, keys.checkpointSigners);
          console.log("OK: " + describeCheckpointVerification(v, Boolean(keys.checkpointSigners.testOnly)));
        }
      }
      return 0;
    }
    for (const e of result.errors) console.log("FAIL: " + e);
    return 1;
  }
  console.error(usage);
  return 2;
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; },
  (err: unknown) => { console.error("error:", err instanceof Error ? err.message : err); process.exitCode = 2; });
