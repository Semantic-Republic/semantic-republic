// record-core: pure functions shared by server, browser and tests. Uses WebCrypto only.

export type Hex = string;

export interface CivicEvent {
  schema: string;
  type: string;
  seq: number;
  time: string;
  prev: Hex;
  actor: { kind: string; id: string; via?: string };
  subject?: { kind: string; id: string };
  body: Record<string, unknown>;
  cause: { rule: string; event?: Hex; charter: string } | null;
  /** Hybrid signature set over the canonical bytes of the entry with `sig` removed (spec §6). */
  sig?: Signature[];
}

/** One element of an entry's signature set. `value` is base64. */
export interface Signature { alg: string; kid: string; value: string }

export interface Checkpoint { treeSize: number; root: Hex; time: string }
export interface Receipt { entryHash: Hex; index: number; treeSize: number; path: Hex[] }

const enc = new TextEncoder();
export const ZERO: Hex = "0".repeat(64);

export function toHex(b: Uint8Array): Hex {
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
export function fromHex(h: Hex): Uint8Array {
  if (!/^([0-9a-f]{2})*$/.test(h)) throw new Error("bad hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(2 * i, 2 * i + 2), 16);
  return out;
}

/** Standard base64 encoding of bytes. */
export function toB64(b: Uint8Array): string {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
}
export function fromB64(s: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4 !== 0) throw new Error("bad base64");
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function sha256(...parts: Uint8Array[]): Promise<Uint8Array> {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const buf = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  return new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", buf));
}

/** RFC 8785-style canonical JSON (sufficient for strings, integers, booleans, null, arrays, objects). */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") {
    if (typeof v === "number" && !Number.isFinite(v)) throw new Error("non-finite number");
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  const o = v as Record<string, unknown>;
  return "{" + Object.keys(o).filter((k) => o[k] !== undefined).sort()
    .map((k) => JSON.stringify(k) + ":" + canonical(o[k])).join(",") + "}";
}

function withoutSig(e: CivicEvent): Omit<CivicEvent, "sig"> {
  const { sig: _sig, ...rest } = e;
  return rest;
}

/** The bytes every signature in `sig` covers: canonical JSON of the entry with `sig` removed. */
export function signingBytes(e: CivicEvent): Uint8Array {
  return enc.encode(canonical(withoutSig(e)));
}

/** Entry hash = SHA-256(0x02 || JCS(entry without sig) || JCS(sig)). An unsigned entry has no sig part. */
export async function entryHash(e: CivicEvent): Promise<Hex> {
  const sigPart = e.sig === undefined ? new Uint8Array(0) : enc.encode(canonical(e.sig));
  return toHex(await sha256(new Uint8Array([2]), signingBytes(e), sigPart));
}
const leafHash = async (eh: Hex) => sha256(new Uint8Array([0]), fromHex(eh));
const nodeHash = (l: Uint8Array, r: Uint8Array) => sha256(new Uint8Array([1]), l, r);

function splitPoint(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

/** RFC 9162 Merkle Tree Hash over entry hashes. */
export async function merkleRoot(hashes: Hex[]): Promise<Hex> {
  return toHex(await mth(await Promise.all(hashes.map(leafHash))));
}
async function mth(leaves: Uint8Array[]): Promise<Uint8Array> {
  if (leaves.length === 0) return sha256();
  if (leaves.length === 1) return leaves[0];
  const k = splitPoint(leaves.length);
  return nodeHash(await mth(leaves.slice(0, k)), await mth(leaves.slice(k)));
}

/** RFC 9162 inclusion path for leaf m in a tree of the given hashes. */
export async function inclusionPath(hashes: Hex[], m: number): Promise<Hex[]> {
  const leaves = await Promise.all(hashes.map(leafHash));
  const path = async (m: number, d: Uint8Array[]): Promise<Uint8Array[]> => {
    if (d.length <= 1) return [];
    const k = splitPoint(d.length);
    return m < k
      ? [...(await path(m, d.slice(0, k))), await mth(d.slice(k))]
      : [...(await path(m - k, d.slice(k))), await mth(d.slice(0, k))];
  };
  return (await path(m, leaves)).map(toHex);
}

/** RFC 9162 §2.1.3.2 inclusion verification. */
export async function verifyInclusion(r: Receipt, root: Hex): Promise<boolean> {
  if (r.index < 0 || r.index >= r.treeSize) return false;
  let fn = r.index, sn = r.treeSize - 1;
  let h = await leafHash(r.entryHash);
  for (const p of r.path) {
    if (sn === 0) return false;
    const ph = fromHex(p);
    if ((fn & 1) === 1 || fn === sn) {
      h = await nodeHash(ph, h);
      if ((fn & 1) === 0) { while ((fn & 1) === 0 && fn !== 0) { fn >>= 1; sn >>= 1; } }
    } else {
      h = await nodeHash(h, ph);
    }
    fn >>= 1; sn >>= 1;
  }
  return sn === 0 && toHex(h) === root;
}

/** A consistency proof between two tree sizes of the same log (RFC 9162 §2.1.4). */
export interface ConsistencyProof { from: number; to: number; proof: Hex[] }

/** RFC 9162 §2.1.4.1 consistency proof that the first `from` entries are a prefix of the first `to` entries. */
export async function consistencyProof(hashes: Hex[], from: number, to = hashes.length): Promise<Hex[]> {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || from > to || to > hashes.length) {
    throw new Error("invalid tree sizes");
  }
  if (from === to) return [];
  const leaves = await Promise.all(hashes.slice(0, to).map(leafHash));
  const sub = async (m: number, d: Uint8Array[], whole: boolean): Promise<Uint8Array[]> => {
    if (m === d.length) return whole ? [] : [await mth(d)];
    const k = splitPoint(d.length);
    return m <= k
      ? [...(await sub(m, d.slice(0, k), whole)), await mth(d.slice(k))]
      : [...(await sub(m - k, d.slice(k), false)), await mth(d.slice(0, k))];
  };
  return (await sub(from, leaves, true)).map(toHex);
}

/**
 * RFC 9162 §2.1.4.2 consistency verification. True only if the tree with root `oldRoot` at size `p.from`
 * is a prefix of the tree with root `newRoot` at size `p.to`, that is, the log only grew.
 * Tree size 0 is not accepted.
 */
export async function verifyConsistency(p: ConsistencyProof, oldRoot: Hex, newRoot: Hex): Promise<boolean> {
  const { from: m, to: n } = p;
  if (!Number.isInteger(m) || !Number.isInteger(n) || m < 1 || m > n || !Array.isArray(p.proof)) return false;
  if (m === n) return p.proof.length === 0 && oldRoot === newRoot;
  if (p.proof.length === 0) return false;
  try {
    const path = p.proof.map(fromHex);
    if ((m & (m - 1)) === 0) path.unshift(fromHex(oldRoot));
    let fn = m - 1, sn = n - 1;
    while ((fn & 1) === 1) { fn >>= 1; sn >>= 1; }
    let fr = path[0], sr = path[0];
    for (const c of path.slice(1)) {
      if (sn === 0) return false;
      if ((fn & 1) === 1 || fn === sn) {
        fr = await nodeHash(c, fr);
        sr = await nodeHash(c, sr);
        while ((fn & 1) === 0 && fn !== 0) { fn >>= 1; sn >>= 1; }
      } else {
        sr = await nodeHash(sr, c);
      }
      fn >>= 1; sn >>= 1;
    }
    return sn === 0 && toHex(fr) === oldRoot && toHex(sr) === newRoot;
  } catch {
    return false;
  }
}

/**
 * Pluggable signature checking (spec §6). An implementation knows the published keys and the algorithms it
 * supports; it returns false for an unknown algorithm or key id.
 */
export interface SignatureVerifier {
  verify(alg: string, kid: string, message: Uint8Array, signature: Uint8Array): Promise<boolean>;
}

/** Algorithms required from a given sequence number onward. A later rule replaces an earlier one. */
export interface SignatureRule { fromSeq: number; required: string[] }
export type SignaturePolicy = SignatureRule[];

/** Producing bodies, offices and Named Staffers: ML-DSA-65 AND Ed25519 (spec §6). */
export const PRODUCING_BODY_POLICY: SignaturePolicy = [{ fromSeq: 0, required: ["ml-dsa-65", "ed25519"] }];

/** The algorithms the policy requires at `seq`, or null if no rule covers it. */
export function requiredAlgorithms(policy: SignaturePolicy, seq: number): string[] | null {
  let found: SignatureRule | null = null;
  for (const r of policy) if (r.fromSeq <= seq && (!found || r.fromSeq >= found.fromSeq)) found = r;
  return found ? found.required : null;
}

/**
 * Accept an entry only if every algorithm required by the policy at its `seq` is present and every signature
 * under a required algorithm verifies. Signatures under algorithms the policy does not require are ignored.
 * An entry not covered by any rule, or a rule that requires nothing, is rejected.
 */
export async function verifySignatures(e: CivicEvent, verifier: SignatureVerifier,
  policy: SignaturePolicy = PRODUCING_BODY_POLICY): Promise<boolean> {
  const required = requiredAlgorithms(policy, e.seq);
  if (!required || required.length === 0 || !Array.isArray(e.sig)) return false;
  const msg = signingBytes(e);
  for (const alg of required) {
    const mine = e.sig.filter((s) => s.alg === alg);
    if (mine.length === 0) return false;
    for (const s of mine) {
      let ok = false;
      try { ok = await verifier.verify(alg, s.kid, msg, fromB64(s.value)); } catch { ok = false; }
      if (!ok) return false;
    }
  }
  return true;
}

/** Check the prev-hash chain and sequence numbers. Returns the index of the first bad entry, or -1. */
export async function verifyChain(events: CivicEvent[]): Promise<number> {
  let prev = ZERO;
  for (let i = 0; i < events.length; i++) {
    if (events[i].seq !== i || events[i].prev !== prev) return i;
    prev = await entryHash(events[i]);
  }
  return -1;
}

/** Verify that an event matches its receipt and the receipt proves inclusion under the checkpoint. */
export async function verifyEvent(e: CivicEvent, r: Receipt, cp: Checkpoint): Promise<boolean> {
  if (r.treeSize !== cp.treeSize || r.index !== e.seq) return false;
  if ((await entryHash(e)) !== r.entryHash) return false;
  return verifyInclusion(r, cp.root);
}

/** Suppression (OR.9). Only anonymous Freeholder counts may be held; everything else is never suppressed. */
export const DEFAULT_FLOOR = 10;
export type CellKind = "freeholder_count" | "money" | "vote" | "official" | "staffer" | "rule" | "record";
export interface Cell { kind: CellKind; geo: string; key?: string; count: number | null; display?: string; rolledInto?: string }
export interface Hold { cell: { kind: CellKind; geo: string; key?: string }; rule: "OR.9.3"; floor: number; rolledInto: string; time: string }
/** Geography as child -> parent (district -> county -> state). */
export type GeoTree = Record<string, string>;

export const TOP_LEVEL = "top level";

/**
 * Apply the floor. A Freeholder count below the floor is shown as "fewer than <floor>" and logged as a hold.
 * Its true value stays counted at the next geographic level: a published parent total already includes its
 * children; if no parent total exists, one is created from the children's true counts. Parents below the floor
 * are held in turn. Only at the top level, with no parent, is a held count not rolled further.
 * Every kind other than "freeholder_count" passes through unchanged.
 */
export function suppress(cells: Cell[], geo: GeoTree, floor = DEFAULT_FLOOR, time = new Date().toISOString()):
  { cells: Cell[]; holds: Hold[] } {
  if (!Number.isInteger(floor) || floor < 1) throw new Error("invalid floor");
  const out: Cell[] = cells.map((c) => ({ ...c }));
  const truth = new Map<Cell, number>(out.map((c) => [c, c.count ?? 0]));
  const holds: Hold[] = [];
  const done = new Set<Cell>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of [...out]) {
      if (done.has(c) || c.kind !== "freeholder_count" || truth.get(c)! >= floor) continue;
      done.add(c); changed = true;
      const parent = geo[c.geo];
      if (parent && !out.some((x) => x.kind === c.kind && x.geo === parent && x.key === c.key)) {
        const sum = out.filter((x) => x.kind === c.kind && x.key === c.key && geo[x.geo] === parent)
          .reduce((n, x) => n + truth.get(x)!, 0);
        const p: Cell = { kind: c.kind, geo: parent, key: c.key, count: sum };
        out.push(p); truth.set(p, sum);
      }
      const rolledInto = parent ?? TOP_LEVEL;
      holds.push({ cell: { kind: c.kind, geo: c.geo, key: c.key }, rule: "OR.9.3", floor, rolledInto, time });
      c.count = null; c.display = `fewer than ${floor}`; c.rolledInto = rolledInto;
    }
  }
  return { cells: out, holds };
}

/** Audit: true if a held cell is not a Freeholder count, lacks a display or roll-up, or has no matching hold. */
export function auditSuppression(cells: Cell[], holds: Hold[], floor = DEFAULT_FLOOR): string[] {
  const errs: string[] = [];
  const id = (c: { kind: string; geo: string; key?: string }) => `${c.kind}|${c.geo}|${c.key ?? ""}`;
  const logged = new Set(holds.map((h) => id(h.cell)));
  for (const c of cells) {
    if (c.count !== null) {
      if (c.kind === "freeholder_count" && c.count < floor) errs.push(`sub-floor count published: ${id(c)}`);
      continue;
    }
    if (c.kind !== "freeholder_count") errs.push(`never-suppressed cell held: ${id(c)}`);
    if (!c.display || !c.rolledInto) errs.push(`held cell without display or roll-up: ${id(c)}`);
    if (!logged.has(id(c))) errs.push(`held cell without suppression entry: ${id(c)}`);
  }
  for (const h of holds) if (!cells.some((c) => c.count === null && id(c) === id(h.cell))) errs.push(`hold without held cell: ${id(h.cell)}`);
  return errs;
}

/** Simple full-text + filter search over events. */
export function search(events: CivicEvent[], q: string, type?: string): CivicEvent[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  return events.filter((e) => {
    if (type && e.type !== type) return false;
    const hay = canonical(e).toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}
