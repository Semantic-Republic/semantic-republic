// Verify Open Record proofs and exports from files, without the web page.
//
//   node dist/src/verify-files.js consistency <old-checkpoint.json> <new-checkpoint.json> <proof.json>
//   node dist/src/verify-files.js inclusion <receipt.json> <checkpoint.json> [--keys <keys.json>]
//   node dist/src/verify-files.js checkpoint <checkpoint.json> <keys.json>
//   node dist/src/verify-files.js export <day.jsonl> <day.checkpoint.json> [--keys <keys.json>]
//
// Files are the JSON returned by the explorer API: /checkpoints/latest or /checkpoints/{size} for checkpoints,
// /proofs/consistency for a consistency proof, one /search result ({ event, receipt }) or a /proofs/inclusion
// receipt for an inclusion receipt, /exports/{date}.jsonl and /exports/{date}.checkpoint.json for a daily export,
// and /keys for a key set. With --keys, entry signatures (and checkpoint co-signatures for exports) are checked too.
// The checkpoint command checks a signed checkpoint against the checkpoint signer set in a /keys file, or
// against a signer set file.
// Exit code 0 means every check passed, 1 means a check failed, 2 means bad usage or unreadable input.
import { readFile } from "node:fs/promises";
import { Checkpoint, ConsistencyProof, CivicEvent, Receipt, verifyConsistency, verifyInclusion, verifyEvent,
  verifySignatures, PRODUCING_BODY_POLICY } from "./core.js";
import { HybridVerifier, KeySet } from "./sig.js";
import { verifyCheckpointSignatures, describeCheckpointVerification, CheckpointSignerSet } from "./checkpoint.js";
import { verifyExportLines } from "./query.js";

const usage = `usage:
  verify-files consistency <old-checkpoint.json> <new-checkpoint.json> <proof.json>
  verify-files inclusion <receipt.json> <checkpoint.json> [--keys <keys.json>]
  verify-files checkpoint <checkpoint.json> <keys.json>
  verify-files export <day.jsonl> <day.checkpoint.json> [--keys <keys.json>]`;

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
  if (kind === "inclusion" && (rest.length === 2 || (rest.length === 4 && rest[2] === "--keys"))) {
    const input = await load<{ event?: CivicEvent; receipt?: Receipt } & Partial<Receipt>>(rest[0]);
    const cp = await load<Checkpoint>(rest[1]);
    const receipt = (input.receipt ?? input) as Receipt;
    const event = input.event;
    let ok = event ? await verifyEvent(event, receipt, cp) : receipt.treeSize === cp.treeSize && await verifyInclusion(receipt, cp.root);
    console.log(ok ? `OK: entry ${receipt.index} is included in the tree of size ${cp.treeSize}` : "FAIL: inclusion receipt does not verify");
    if (rest.length === 4) {
      if (!event) { console.log("FAIL: --keys needs a file that includes the event"); return 1; }
      const keys = await load<KeySet>(rest[3]);
      const sigOk = await verifySignatures(event, new HybridVerifier(keys.keys), PRODUCING_BODY_POLICY);
      console.log(sigOk ? "OK: all required signatures verify" + (keys.testOnly ? " (test-only keys)" : "") : "FAIL: required signatures do not verify");
      ok = ok && sigOk;
    }
    return ok ? 0 : 1;
  }
  if (kind === "checkpoint" && rest.length === 2) {
    return (await checkCheckpoint(await load<unknown>(rest[0]), rest[1])) ? 0 : 1;
  }
  if (kind === "export" && (rest.length === 2 || (rest.length === 4 && rest[2] === "--keys"))) {
    const [jsonlText, cp] = await Promise.all([readFile(rest[0], "utf8"), load<Checkpoint>(rest[1])]);
    const keys = rest.length === 4 ? await load<KeySet>(rest[3]) : undefined;
    const result = await verifyExportLines(jsonlText, cp, keys ? { keys } : undefined);
    if (result.ok) {
      console.log(`OK: ${result.count} exported ${result.count === 1 ? "entry verifies" : "entries verify"} against checkpoint at tree size ${cp.treeSize}`);
      if (keys) {
        console.log("OK: all required entry signatures verify" + (keys.testOnly ? " (test-only keys)" : ""));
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
