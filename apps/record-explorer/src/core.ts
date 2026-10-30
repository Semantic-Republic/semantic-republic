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
}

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

export async function entryHash(e: CivicEvent): Promise<Hex> {
  return toHex(await sha256(new Uint8Array([2]), enc.encode(canonical(e))));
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
