// Signing key history for the Open Record (spec §6). Keys are published and revoked by Civic Events
// (key.publish, key.revoke), so key history is itself in the Record. Key state is derived from the log by seq.
// Pure functions, no I/O; runs in Node and in the browser.
import { CivicEvent, Checkpoint, SignaturePolicy, PRODUCING_BODY_POLICY, requiredAlgorithms, verifySignatures,
  entryHash, merkleRoot, verifyChain, fromB64, SignatureVerifier } from "./core.js";
import { PublicKey, HybridVerifier, ML_DSA_65, ED25519, keyId } from "./sig.js";

export const KEY_PUBLISH = "key.publish";
export const KEY_REVOKE = "key.revoke";
/** Algorithms an entry signing key may use. */
export const ENTRY_KEY_ALGS: readonly string[] = [ML_DSA_65, ED25519];

export function isKeyEvent(e: CivicEvent): boolean {
  return e.type === KEY_PUBLISH || e.type === KEY_REVOKE;
}

/** One key in the history, with the seq of the event that published it and, if revoked, the seq that revoked it. */
export interface KeyRecord {
  alg: string;
  kid: string;
  key: string;
  publishedSeq: number;
  revokedSeq: number | null;
}

/** One accepted key.publish or key.revoke event. */
export interface KeyChange {
  seq: number;
  type: string;
  bootstrap: boolean;
  actor: string;
  keys: { alg: string; kid: string }[];
}

export interface KeyHistory {
  /** True when the log starts with an accepted bootstrap key.publish. */
  bootstrapped: boolean;
  /** actor.id of the bootstrap event: the only actor that may publish or revoke keys. */
  administrator: string | null;
  keys: KeyRecord[];
  changes: KeyChange[];
  /** Key events that were rejected, with the reason. A rejected key event changes nothing. */
  rejected: { seq: number; type: string; reason: string }[];
  /** Number of entries the history was derived from. */
  treeSize: number;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const onlyKeys = (o: Record<string, unknown>, allowed: string[]) => Object.keys(o).every((k) => allowed.includes(k));

interface ParsedKey { alg: string; kid: string; key?: string }

/** Parse and check the body of a key event. Returns the keys, or a reason the event is malformed. */
async function parseKeyBody(e: CivicEvent): Promise<{ keys: ParsedKey[] } | { reason: string }> {
  if (!isObj(e.body) || !onlyKeys(e.body, ["keys"])) return { reason: "body must be an object with only a keys field" };
  const list = e.body.keys;
  if (!Array.isArray(list) || list.length === 0) return { reason: "body.keys must be a non-empty array" };
  const publish = e.type === KEY_PUBLISH;
  const out: ParsedKey[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!isObj(item) || !onlyKeys(item, publish ? ["alg", "kid", "key"] : ["alg", "kid"])) {
      return { reason: "each key must name alg and kid" + (publish ? " and key" : "") + ", and nothing else" };
    }
    const { alg, kid, key } = item;
    if (typeof alg !== "string" || typeof kid !== "string") return { reason: "alg and kid must be strings" };
    if (!ENTRY_KEY_ALGS.includes(alg)) return { reason: `unsupported key algorithm ${alg}` };
    if (publish) {
      if (typeof key !== "string") return { reason: "key must be a base64 string" };
      let bytes: Uint8Array;
      try { bytes = fromB64(key); } catch { return { reason: "key is not valid base64" }; }
      if (bytes.length === 0) return { reason: "key is empty" };
      if ((await keyId(alg, bytes)) !== kid) return { reason: "kid does not match alg and key" };
    }
    const id = alg + "|" + kid;
    if (seen.has(id)) return { reason: "the same key is listed twice" };
    seen.add(id);
    out.push(publish ? { alg, kid, key: key as string } : { alg, kid });
  }
  return { keys: out };
}

const idOf = (k: { alg: string; kid: string }) => k.alg + "|" + k.kid;

/** Keys that may sign the entry at `seq`: published at an earlier seq and not revoked at or before `seq`. */
export function keysValidAt(history: KeyHistory, seq: number): PublicKey[] {
  return history.keys
    .filter((k) => k.publishedSeq < seq && (k.revokedSeq === null || k.revokedSeq > seq))
    .map((k) => ({ alg: k.alg, kid: k.kid, key: k.key }));
}

/**
 * Derive key history from the entries of a log, in seq order, starting at seq 0.
 *
 * Bootstrap: the entry at seq 0 must be a key.publish. It is accepted if it is well formed and its signatures
 * verify, under the policy at seq 0, against the keys it publishes itself. Its actor.id becomes the key
 * administrator. If seq 0 is not an accepted bootstrap, the log has no key history.
 *
 * Later key events are accepted only if they are well formed, their actor.id is the administrator, their
 * signatures verify under keys valid at their seq, a publish names only keys never published before, and a
 * revoke names only keys that are published and not yet revoked. A rejected key event changes nothing.
 */
export async function deriveKeyHistory(events: CivicEvent[], policy: SignaturePolicy = PRODUCING_BODY_POLICY): Promise<KeyHistory> {
  const h: KeyHistory = { bootstrapped: false, administrator: null, keys: [], changes: [], rejected: [], treeSize: events.length };
  if (events.length === 0) return h;
  const g = events[0];
  if (g.type !== KEY_PUBLISH) {
    h.rejected.push({ seq: 0, type: g.type, reason: "the log does not start with a key.publish bootstrap" });
    return h;
  }
  const parsed = await parseKeyBody(g);
  if ("reason" in parsed) {
    h.rejected.push({ seq: 0, type: g.type, reason: parsed.reason });
    return h;
  }
  const own: PublicKey[] = parsed.keys.map((k) => ({ alg: k.alg, kid: k.kid, key: k.key! }));
  if (!(await verifySignatures(g, new HybridVerifier(own), policy))) {
    h.rejected.push({ seq: 0, type: g.type, reason: "bootstrap signatures do not verify against the keys it publishes" });
    return h;
  }
  h.bootstrapped = true;
  h.administrator = g.actor?.id ?? null;
  for (const k of own) h.keys.push({ ...k, publishedSeq: 0, revokedSeq: null });
  h.changes.push({ seq: 0, type: g.type, bootstrap: true, actor: g.actor?.id ?? "", keys: own.map(({ alg, kid }) => ({ alg, kid })) });

  for (let i = 1; i < events.length; i++) {
    const e = events[i];
    if (!isKeyEvent(e)) continue;
    const reject = (reason: string) => h.rejected.push({ seq: i, type: e.type, reason });
    const p = await parseKeyBody(e);
    if ("reason" in p) { reject(p.reason); continue; }
    if (!e.actor || e.actor.id !== h.administrator) { reject("only the key administrator may publish or revoke keys"); continue; }
    // A key revoked by this event is not valid at this seq, so it cannot sign its own revocation.
    const revokedHere = e.type === KEY_REVOKE ? new Set(p.keys.map(idOf)) : new Set<string>();
    const valid = keysValidAt(h, i).filter((k) => !revokedHere.has(idOf(k)));
    if (!(await verifySignatures(e, new HybridVerifier(valid), policy))) {
      reject("signatures do not verify under keys valid at this seq"); continue;
    }
    if (e.type === KEY_PUBLISH) {
      const dup = p.keys.find((k) => h.keys.some((r) => idOf(r) === idOf(k)));
      if (dup) {
        const rec = h.keys.find((r) => idOf(r) === idOf(dup))!;
        reject(rec.revokedSeq !== null ? "a revoked key cannot be published again" : "key already published");
        continue;
      }
      for (const k of p.keys) h.keys.push({ alg: k.alg, kid: k.kid, key: k.key!, publishedSeq: i, revokedSeq: null });
    } else {
      let bad: string | null = null;
      for (const k of p.keys) {
        const rec = h.keys.find((r) => idOf(r) === idOf(k));
        if (!rec) bad = "revoke names a key that was never published";
        else if (rec.revokedSeq !== null) bad = "key already revoked";
      }
      if (bad) { reject(bad); continue; }
      for (const k of p.keys) h.keys.find((r) => idOf(r) === idOf(k))!.revokedSeq = i;
    }
    h.changes.push({ seq: i, type: e.type, bootstrap: false, actor: e.actor.id, keys: p.keys.map(({ alg, kid }) => ({ alg, kid })) });
  }
  return h;
}

/**
 * A SignatureVerifier for one entry seq, backed by key history. A key counts only if it was published before
 * that seq and not revoked at or before it.
 */
export class KeyHistoryVerifier implements SignatureVerifier {
  private inner: HybridVerifier;
  constructor(history: KeyHistory, seq: number, bootstrap = false) {
    const keys = bootstrap
      ? history.keys.filter((k) => k.publishedSeq === 0).map((k) => ({ alg: k.alg, kid: k.kid, key: k.key }))
      : keysValidAt(history, seq);
    this.inner = new HybridVerifier(keys);
  }
  verify(alg: string, kid: string, message: Uint8Array, signature: Uint8Array): Promise<boolean> {
    return this.inner.verify(alg, kid, message, signature);
  }
}

export interface EntryKeyCheck { ok: boolean; reason?: string }

/**
 * Check one entry against key history derived from the log that contains it.
 * - Without a bootstrap, nothing can be established from key history.
 * - The bootstrap at seq 0 is checked against the keys it publishes.
 * - A key event is accepted only if the derivation accepted it.
 * - Any other entry is accepted only if every algorithm required by the policy at its seq verifies with a key
 *   published before its seq and not revoked at or before its seq.
 */
export async function checkEntryKeys(e: CivicEvent, history: KeyHistory,
  policy: SignaturePolicy = PRODUCING_BODY_POLICY): Promise<EntryKeyCheck> {
  if (!history.bootstrapped) return { ok: false, reason: "the log has no accepted key.publish bootstrap" };
  if (!Number.isSafeInteger(e.seq) || e.seq < 0 || e.seq >= history.treeSize) {
    return { ok: false, reason: "entry seq is outside the key history" };
  }
  if (e.seq === 0) return { ok: true };
  if (isKeyEvent(e)) {
    if (history.changes.some((c) => c.seq === e.seq)) return { ok: true };
    const r = history.rejected.find((x) => x.seq === e.seq);
    return { ok: false, reason: r ? r.reason : "key event was not accepted" };
  }
  if (!requiredAlgorithms(policy, e.seq)) return { ok: false, reason: "no algorithm policy covers this seq" };
  const ok = await verifySignatures(e, new KeyHistoryVerifier(history, e.seq), policy);
  return ok ? { ok: true } : { ok: false, reason: "required signatures do not verify with keys valid at this seq" };
}

/** Check every entry of a log against its own key history. */
export async function checkLogKeys(events: CivicEvent[], policy: SignaturePolicy = PRODUCING_BODY_POLICY):
  Promise<{ ok: boolean; history: KeyHistory; failures: { seq: number; reason: string }[] }> {
  const history = await deriveKeyHistory(events, policy);
  const failures: { seq: number; reason: string }[] = [];
  for (const e of events) {
    const c = await checkEntryKeys(e, history, policy);
    if (!c.ok) failures.push({ seq: e.seq, reason: c.reason ?? "failed" });
  }
  return { ok: failures.length === 0, history, failures };
}

export interface LogFile { events: CivicEvent[]; treeSize: number }

/**
 * Read a saved GET /entries response ({ from, entries: [{ entryHash, event }] }) or a plain array of entries.
 * The entries must start at seq 0 and be consecutive. Returns null if the file is not a log.
 */
export function readLogFile(v: unknown): CivicEvent[] | null {
  let list: unknown;
  if (Array.isArray(v)) list = v;
  else if (isObj(v) && Array.isArray(v.entries)) {
    if (v.from !== undefined && v.from !== 0) return null;
    list = v.entries;
  } else return null;
  const out: CivicEvent[] = [];
  for (const item of list as unknown[]) {
    const e = isObj(item) && isObj(item.event) ? item.event : item;
    if (!isObj(e) || typeof e.seq !== "number") return null;
    out.push(e as unknown as CivicEvent);
  }
  return out;
}

/**
 * Check that saved entries are the log committed to by a checkpoint: they start at seq 0, form an intact hash
 * chain, reach the checkpoint's tree size, and have the checkpoint's Merkle root. Entry hashes given in the
 * file must match the entries.
 */
export async function logMatchesCheckpoint(events: CivicEvent[], cp: Checkpoint, declaredHashes?: (string | undefined)[]):
  Promise<{ ok: boolean; reason?: string }> {
  if (events.length < cp.treeSize) return { ok: false, reason: `log file has ${events.length} entries, checkpoint tree size is ${cp.treeSize}` };
  const prefix = events.slice(0, cp.treeSize);
  if ((await verifyChain(prefix)) !== -1) return { ok: false, reason: "log file hash chain is broken" };
  const hashes: string[] = [];
  for (let i = 0; i < prefix.length; i++) {
    const h = await entryHash(prefix[i]);
    if (declaredHashes && declaredHashes[i] !== undefined && declaredHashes[i] !== h) {
      return { ok: false, reason: `log file entry hash at seq ${i} does not match its entry` };
    }
    hashes.push(h);
  }
  if ((await merkleRoot(hashes)) !== cp.root) return { ok: false, reason: "log file does not match the checkpoint root" };
  return { ok: true };
}

/** Declared entry hashes from a saved GET /entries response, if present. */
export function declaredHashes(v: unknown): (string | undefined)[] | undefined {
  const list = Array.isArray(v) ? v : isObj(v) && Array.isArray(v.entries) ? v.entries : null;
  if (!list) return undefined;
  return (list as unknown[]).map((x) => (isObj(x) && typeof x.entryHash === "string" ? x.entryHash : undefined));
}
