// Query, cause-chain, and CC0 daily export helpers for the Open Record API (docs/spec/open-record.md §7).
import {
  CivicEvent, Checkpoint, Receipt, Hex, ZERO,
  entryHash, verifyEvent, verifySignatures, PRODUCING_BODY_POLICY, search,
} from "./core.js";
import { RecordLog } from "./log.js";
import { HybridVerifier, KeySet } from "./sig.js";
import { KeyHistory, checkEntryKeys } from "./keyhistory.js";
import { SignedCheckpoint, verifyCheckpointSignatures } from "./checkpoint.js";

export const CC0_LICENSE = "CC0-1.0";
export const CC0_LICENSE_URL = "https://creativecommons.org/publicdomain/zero/1.0/";

export interface EntryRecord {
  entryHash: Hex;
  event: CivicEvent;
}

export interface EntriesPage {
  from: number;
  to: number;
  treeSize: number;
  entries: EntryRecord[];
}

export interface InclusionReceiptResponse extends Receipt {
  checkpoint: SignedCheckpoint;
}

export interface CauseChainItem {
  entryHash: Hex;
  event: CivicEvent;
  receipt: Receipt;
}

export interface CauseChainResponse {
  requestedHash: Hex;
  rootHash: Hex;
  checkpoint: SignedCheckpoint;
  chain: CauseChainItem[];
}

export interface ExportDaySummary {
  date: string;
  license: string;
  count: number;
  fromSeq: number;
  toSeq: number;
  treeSize: number;
  entriesUrl: string;
  checkpointUrl: string;
}

export interface ExportIndexResponse {
  license: string;
  licenseUrl: string;
  checkpoint: SignedCheckpoint;
  exports: ExportDaySummary[];
}

export interface ExportLine {
  license: string;
  entryHash: Hex;
  event: CivicEvent;
  receipt: Receipt;
}

export interface ExportCheckpoint extends SignedCheckpoint {
  license: string;
}

export interface ExportVerification {
  ok: boolean;
  count: number;
  checkpointVerified?: boolean;
  signaturesVerified?: boolean;
  errors: string[];
}

export type QueryResult<T, C extends string = string> =
  | { ok: true; value: T }
  | { ok: false; code: C; error: string };

const HASH_RE = /^[0-9a-f]{64}$/;
const UINT_RE = /^\d+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidEntryHash(h: string): boolean {
  return HASH_RE.test(h);
}

export function isValidUtcDate(d: string): boolean {
  if (!DATE_RE.test(d)) return false;
  const parsed = new Date(d + "T00:00:00Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === d;
}

function parseNonNegInt(s: string): number {
  if (!UINT_RE.test(s)) return NaN;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : NaN;
}

/** Query entries by inclusive sequence bounds [from, to]. Missing bounds default to [0, treeSize - 1]. */
export function queryEntriesRange(
  log: RecordLog,
  fromParam: string | null,
  toParam: string | null,
): QueryResult<EntriesPage, "invalid_range"> {
  const n = log.events.length;
  if (n === 0) {
    if (fromParam === null && toParam === null) {
      return { ok: true, value: { from: 0, to: -1, treeSize: 0, entries: [] } };
    }
    return { ok: false, code: "invalid_range", error: "log is empty" };
  }
  const from = fromParam === null ? 0 : parseNonNegInt(fromParam);
  const to = toParam === null ? n - 1 : parseNonNegInt(toParam);
  if (!(Number.isSafeInteger(from) && Number.isSafeInteger(to) && from >= 0 && from <= to && to < n)) {
    return { ok: false, code: "invalid_range", error: "need 0 <= from <= to < treeSize" };
  }
  const entries: EntryRecord[] = [];
  for (let i = from; i <= to; i++) {
    entries.push({ entryHash: log.hashes[i], event: log.events[i] });
  }
  return { ok: true, value: { from, to, treeSize: n, entries } };
}

/** Look up a single entry by its 64-character lowercase hex entry hash. */
export function findEntryByHash(
  log: RecordLog,
  hash: string,
): QueryResult<{ index: number; record: EntryRecord }, "invalid_hash" | "not_found"> {
  if (!isValidEntryHash(hash)) {
    return { ok: false, code: "invalid_hash", error: "invalid entry hash; expected 64 lowercase hex characters" };
  }
  const index = log.hashes.indexOf(hash);
  if (index === -1) {
    return { ok: false, code: "not_found", error: "entry not found" };
  }
  return { ok: true, value: { index, record: { entryHash: hash, event: log.events[index] } } };
}

/** Build an Inclusion Receipt for an entry at the requested treeSize (default latest), with its co-signed checkpoint. */
export async function buildInclusionReceipt(
  log: RecordLog,
  hash: string,
  treeSizeParam: string | null,
  signCp: (c: Checkpoint) => Promise<SignedCheckpoint>,
  time: string,
): Promise<QueryResult<InclusionReceiptResponse, "invalid_hash" | "not_found" | "invalid_tree_size">> {
  const found = findEntryByHash(log, hash);
  if (!found.ok) return found;
  const n = log.events.length;
  const treeSize = treeSizeParam === null ? n : parseNonNegInt(treeSizeParam);
  if (!(Number.isSafeInteger(treeSize) && treeSize >= 1 && treeSize <= n)) {
    return { ok: false, code: "invalid_tree_size", error: "need 1 <= treeSize <= latest tree size" };
  }
  if (found.value.index >= treeSize) {
    return { ok: false, code: "invalid_tree_size", error: "treeSize does not include this entry" };
  }
  const [receipt, checkpoint] = await Promise.all([
    log.receipt(found.value.index, treeSize),
    log.checkpointAt(treeSize, time).then(signCp),
  ]);
  return { ok: true, value: { ...receipt, checkpoint } };
}

/**
 * Follow cause.event links from the requested entry back toward the first rule-driven root.
 * Stops at an entry whose cause is null or has no event reference.
 * Rejects cycles and missing or malformed referenced entries.
 */
export async function buildCauseChain(
  log: RecordLog,
  hash: string,
  checkpoint: SignedCheckpoint,
): Promise<QueryResult<CauseChainResponse, "invalid_hash" | "not_found" | "cycle" | "missing_reference">> {
  if (!isValidEntryHash(hash)) {
    return { ok: false, code: "invalid_hash", error: "invalid entry hash; expected 64 lowercase hex characters" };
  }
  const byHash = new Map<Hex, number>();
  for (let i = 0; i < log.hashes.length; i++) byHash.set(log.hashes[i], i);
  if (!byHash.has(hash)) {
    return { ok: false, code: "not_found", error: "entry not found" };
  }
  const visited = new Set<Hex>();
  const chain: CauseChainItem[] = [];
  let current: Hex = hash;
  while (true) {
    visited.add(current);
    const idx = byHash.get(current)!;
    const event = log.events[idx];
    const receipt = await log.receipt(idx, checkpoint.treeSize);
    chain.push({ entryHash: current, event, receipt });
    const next = event.cause?.event;
    if (next === undefined || next === null) break;
    if (!isValidEntryHash(next)) {
      return { ok: false, code: "missing_reference", error: `cause references invalid entry hash: ${next}` };
    }
    if (visited.has(next)) {
      return { ok: false, code: "cycle", error: `cause chain cycle detected at ${next}` };
    }
    if (!byHash.has(next)) {
      return { ok: false, code: "missing_reference", error: `cause references missing entry: ${next}` };
    }
    current = next;
  }
  return {
    ok: true,
    value: {
      requestedHash: hash,
      rootHash: chain[chain.length - 1].entryHash,
      checkpoint,
      chain,
    },
  };
}

function utcDateOf(isoTime: string): string {
  const d = new Date(isoTime);
  if (Number.isNaN(d.getTime())) throw new Error("invalid event timestamp: " + isoTime);
  return d.toISOString().slice(0, 10);
}

/** Group log entry indices by UTC day (YYYY-MM-DD), sorted chronologically. */
export function groupEntriesByUtcDay(log: RecordLog): Map<string, number[]> {
  const groups = new Map<string, number[]>();
  for (let i = 0; i < log.events.length; i++) {
    const day = utcDateOf(log.events[i].time);
    let arr = groups.get(day);
    if (!arr) { arr = []; groups.set(day, arr); }
    arr.push(i);
  }
  return new Map([...groups.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

/** Build the GET /exports/ index listing one CC0 export per UTC day present in the log. */
export function buildExportIndex(log: RecordLog, latestCp: SignedCheckpoint): ExportIndexResponse {
  const groups = groupEntriesByUtcDay(log);
  const exports: ExportDaySummary[] = [];
  for (const [date, indices] of groups) {
    const fromSeq = indices[0];
    const toSeq = indices[indices.length - 1];
    exports.push({
      date,
      license: CC0_LICENSE,
      count: indices.length,
      fromSeq,
      toSeq,
      treeSize: toSeq + 1,
      entriesUrl: `/exports/${date}.jsonl`,
      checkpointUrl: `/exports/${date}.checkpoint.json`,
    });
  }
  return { license: CC0_LICENSE, licenseUrl: CC0_LICENSE_URL, checkpoint: latestCp, exports };
}

/** Build the JSON Lines export for one UTC day, with entry hashes and inclusion receipts against that day's checkpoint. */
export async function buildDailyExportJsonl(
  log: RecordLog,
  date: string,
): Promise<QueryResult<string, "invalid_date" | "not_found">> {
  if (!isValidUtcDate(date)) {
    return { ok: false, code: "invalid_date", error: "invalid export date; expected YYYY-MM-DD" };
  }
  const indices = groupEntriesByUtcDay(log).get(date);
  if (!indices || indices.length === 0) {
    return { ok: false, code: "not_found", error: `no export for date ${date}` };
  }
  const treeSize = indices[indices.length - 1] + 1;
  const lines = await Promise.all(indices.map(async (idx): Promise<ExportLine> => ({
    license: CC0_LICENSE,
    entryHash: log.hashes[idx],
    event: log.events[idx],
    receipt: await log.receipt(idx, treeSize),
  })));
  return { ok: true, value: lines.map((l) => JSON.stringify(l)).join("\n") + "\n" };
}

/** Build the co-signed checkpoint for one UTC day's export. */
export async function buildDailyExportCheckpoint(
  log: RecordLog,
  date: string,
  signCp: (c: Checkpoint) => Promise<SignedCheckpoint>,
  time: string,
): Promise<QueryResult<ExportCheckpoint, "invalid_date" | "not_found">> {
  if (!isValidUtcDate(date)) {
    return { ok: false, code: "invalid_date", error: "invalid export date; expected YYYY-MM-DD" };
  }
  const indices = groupEntriesByUtcDay(log).get(date);
  if (!indices || indices.length === 0) {
    return { ok: false, code: "not_found", error: `no export for date ${date}` };
  }
  const treeSize = indices[indices.length - 1] + 1;
  const signedCp = await signCp(await log.checkpointAt(treeSize, time));
  return { ok: true, value: { ...signedCp, license: CC0_LICENSE } };
}

/** Verify a downloaded daily JSON Lines export against its checkpoint (and optionally keys + checkpoint signers). */
export async function verifyExportLines(
  jsonlText: string,
  cp: Checkpoint,
  options?: { keys?: KeySet; history?: KeyHistory },
): Promise<ExportVerification> {
  const errors: string[] = [];
  const rawLines = jsonlText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) {
    return { ok: false, count: 0, errors: ["export contains no entries"] };
  }
  // With key history derived from the log, entry signatures are checked against the keys valid at each seq.
  // Without it, a key set checks signatures against its fixed list of keys.
  const history = options?.history ?? null;
  const verifier = !history && options?.keys ? new HybridVerifier(options.keys.keys) : null;
  let signaturesVerified: boolean | undefined = verifier ? true : undefined;
  let checkpointVerified: boolean | undefined;

  if (history) signaturesVerified = true;
  if (options?.keys?.checkpointSigners) {
    const v = await verifyCheckpointSignatures(cp, options.keys.checkpointSigners);
    checkpointVerified = v.ok;
    if (!v.ok) {
      errors.push(`checkpoint signatures failed (${v.verified} of ${v.signers} signers verified, ${v.threshold} required)`);
    }
  }

  let prevSeq: number | null = null;
  let prevHash: Hex | null = null;

  for (let i = 0; i < rawLines.length; i++) {
    let parsed: Partial<ExportLine>;
    try {
      parsed = JSON.parse(rawLines[i]) as Partial<ExportLine>;
    } catch {
      errors.push(`line ${i + 1}: invalid JSON`);
      continue;
    }
    if (!parsed || typeof parsed !== "object" || !parsed.event || !parsed.receipt || typeof parsed.entryHash !== "string") {
      errors.push(`line ${i + 1}: missing event, receipt, or entryHash`);
      continue;
    }
    const { event, receipt, entryHash: declaredHash } = parsed;
    const computedHash = await entryHash(event);
    if (computedHash !== declaredHash) {
      errors.push(`line ${i + 1} (seq ${event.seq}): entryHash mismatch`);
    }
    if (!(await verifyEvent(event, receipt, cp))) {
      errors.push(`line ${i + 1} (seq ${event.seq}): inclusion receipt does not verify against checkpoint`);
    }
    if (event.seq === 0 && event.prev !== ZERO) {
      errors.push(`line ${i + 1} (seq 0): genesis prev is not all zeros`);
    }
    if (prevSeq !== null) {
      if (event.seq <= prevSeq) {
        errors.push(`line ${i + 1} (seq ${event.seq}): sequence numbers are not strictly increasing`);
      } else if (event.seq === prevSeq + 1 && event.prev !== prevHash) {
        errors.push(`line ${i + 1} (seq ${event.seq}): prev hash chain link broken`);
      }
    }
    if (history) {
      const c = await checkEntryKeys(event, history, PRODUCING_BODY_POLICY);
      if (!c.ok) {
        signaturesVerified = false;
        errors.push(`line ${i + 1} (seq ${event.seq}): ${c.reason}`);
      }
    } else if (verifier) {
      const sigOk = await verifySignatures(event, verifier, PRODUCING_BODY_POLICY);
      if (!sigOk) {
        signaturesVerified = false;
        errors.push(`line ${i + 1} (seq ${event.seq}): required entry signatures do not verify`);
      }
    }
    prevSeq = event.seq;
    prevHash = computedHash;
  }

  return { ok: errors.length === 0, count: rawLines.length, checkpointVerified, signaturesVerified, errors };
}

const TIMESTAMP_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;
const DAY_MS = 86_400_000;

/**
 * Parse a /search time bound. A UTC date (YYYY-MM-DD) starts that day for `from` and ends it for `to`; a timestamp must carry
 * a time zone (Z or an offset). Returns the inclusive bound in milliseconds, or null if invalid.
 */
function parseSearchTime(value: string, bound: "from" | "to"): number | null {
  if (isValidUtcDate(value)) {
    const start = Date.parse(value + "T00:00:00Z");
    return bound === "to" ? start + DAY_MS - 1 : start;
  }
  const m = TIMESTAMP_RE.exec(value);
  if (!m || !isValidUtcDate(m[1])) return null;
  if (Number(m[2]) > 23 || Number(m[3]) > 59 || Number(m[4]) > 59) return null;
  if (m[5] !== "Z" && (Number(m[5].slice(1, 3)) > 23 || Number(m[5].slice(4, 6)) > 59)) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

export interface SearchQuery {
  q: string | null;
  type: string | null;
  actor: string | null;
  from: string | null;
  to: string | null;
}

/**
 * Search events by full text (q) and the type, actor and time filters, combined with AND.
 * `actor` matches `actor.id` exactly. `from` and `to` bound the event `time`, inclusive.
 * An empty or missing parameter applies no filter. Invalid or reversed time bounds are rejected.
 */
export function querySearch(
  events: CivicEvent[],
  params: SearchQuery,
): QueryResult<CivicEvent[], "invalid_time" | "invalid_range"> {
  let fromMs = -Infinity;
  let toMs = Infinity;
  if (params.from) {
    const v = parseSearchTime(params.from, "from");
    if (v === null) {
      return { ok: false, code: "invalid_time", error: "invalid from; expected a UTC date (YYYY-MM-DD) or an ISO 8601 timestamp with a time zone" };
    }
    fromMs = v;
  }
  if (params.to) {
    const v = parseSearchTime(params.to, "to");
    if (v === null) {
      return { ok: false, code: "invalid_time", error: "invalid to; expected a UTC date (YYYY-MM-DD) or an ISO 8601 timestamp with a time zone" };
    }
    toMs = v;
  }
  if (fromMs > toMs) {
    return { ok: false, code: "invalid_range", error: "need from <= to" };
  }
  const actor = params.actor || undefined;
  const hits = search(events, params.q ?? "", params.type || undefined).filter((e) => {
    if (actor !== undefined && e.actor.id !== actor) return false;
    if (fromMs === -Infinity && toMs === Infinity) return true;
    const t = Date.parse(e.time);
    return t >= fromMs && t <= toMs;
  });
  return { ok: true, value: hits };
}
