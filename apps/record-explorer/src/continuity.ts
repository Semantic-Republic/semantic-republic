import { verifyConsistency, ConsistencyProof, Checkpoint } from "./core.js";

/**
 * Checkpoint continuity in the reader's browser.
 *
 * The browser keeps the last checkpoint that checked out and, on a later visit, checks that the latest
 * checkpoint extends it. This module holds the comparison only. It reads no storage and makes no request
 * other than the one consistency-proof fetch passed in by the caller.
 */

/** The only fields kept in the browser: the checkpoint's tree size, root and time. */
export interface SavedCheckpoint { treeSize: number; root: string; time: string }

/** Storage key used by the record explorer page. */
export const SAVED_CHECKPOINT_KEY = "open-record-explorer.saved-checkpoint";

export type ContinuityState =
  | "first-visit"
  | "unchanged"
  | "consistent"
  | "not-extended"
  | "shrunk-or-differs"
  | "unchecked";

export interface ContinuityResult {
  state: ContinuityState;
  message: string;
  warning: boolean;
  /** The checkpoint to save, or null to keep the saved checkpoint unchanged. */
  save: SavedCheckpoint | null;
}

export const MESSAGES = {
  firstVisit: "First visit on this browser. Checkpoint saved for comparison on your next visit.",
  unchanged: "Unchanged since your last visit.",
  notExtended: "Warning: the record does not extend the checkpoint from your last visit.",
  shrunkOrDiffers: "Warning: the latest checkpoint is smaller than, or differs from, the checkpoint from your last visit.",
  unchecked: "Checkpoint continuity could not be checked.",
  unavailable: "Checkpoint comparison is unavailable in this browser.",
  notLoaded: "The latest checkpoint could not be loaded, so checkpoint continuity was not checked.",
  signaturesFailed: "Checkpoint signatures did not verify, so this checkpoint was not saved for comparison.",
  forgotten: "Saved checkpoint forgotten. It will be saved again on your next visit.",
} as const;

const HEX64 = /^[0-9a-f]{64}$/;

/** Keep only treeSize, root and time. */
export function toSaved(cp: SavedCheckpoint): SavedCheckpoint {
  return { treeSize: cp.treeSize, root: cp.root, time: cp.time };
}

/** True if a value has the three checkpoint fields with the expected types. */
export function isCheckpoint(v: unknown): v is SavedCheckpoint {
  if (typeof v !== "object" || v === null) return false;
  const c = v as Record<string, unknown>;
  return typeof c.treeSize === "number" && Number.isSafeInteger(c.treeSize) && c.treeSize >= 1
    && typeof c.root === "string" && HEX64.test(c.root)
    && typeof c.time === "string";
}

/**
 * Parse the stored text. Returns null when nothing is stored, and also when the stored value cannot be
 * parsed, is missing fields, or has fields of the wrong type; both cases are a first visit.
 */
export function parseSaved(raw: string | null | undefined): SavedCheckpoint | null {
  if (raw === null || raw === undefined) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return isCheckpoint(v) ? toSaved(v) : null;
  } catch {
    return null;
  }
}

/** The subset of the Storage interface this page uses. */
export interface CheckpointStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type StoreAccess = { ok: true; store: CheckpointStore } | { ok: false };

/** Obtain the store. Reading the storage object itself can throw when the browser blocks it. */
export function openStore(get: () => CheckpointStore | null | undefined): StoreAccess {
  try {
    const store = get();
    return store ? { ok: true, store } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export interface ContinuityView { message: string; warning: boolean }

/**
 * Compare the saved checkpoint with the latest checkpoint.
 * `fetchProof(from, to)` returns the consistency proof between those tree sizes and throws if it cannot.
 */
export async function compareCheckpoints(
  saved: SavedCheckpoint | null,
  latest: Checkpoint,
  fetchProof: (from: number, to: number) => Promise<unknown>,
): Promise<ContinuityResult> {
  const next = toSaved(latest);
  if (saved === null || !isCheckpoint(saved)) {
    return { state: "first-visit", message: MESSAGES.firstVisit, warning: false, save: next };
  }
  if (latest.treeSize === saved.treeSize) {
    if (latest.root === saved.root) {
      return { state: "unchanged", message: MESSAGES.unchanged, warning: false, save: null };
    }
    return { state: "shrunk-or-differs", message: MESSAGES.shrunkOrDiffers, warning: true, save: null };
  }
  if (latest.treeSize < saved.treeSize) {
    return { state: "shrunk-or-differs", message: MESSAGES.shrunkOrDiffers, warning: true, save: null };
  }
  let proof: unknown;
  try {
    proof = await fetchProof(saved.treeSize, latest.treeSize);
  } catch {
    return { state: "unchecked", message: MESSAGES.unchecked, warning: false, save: null };
  }
  if (typeof proof !== "object" || proof === null || "error" in proof) {
    return { state: "unchecked", message: MESSAGES.unchecked, warning: false, save: null };
  }
  const p = proof as ConsistencyProof;
  if (!Array.isArray(p.proof) || !Number.isInteger(p.from) || !Number.isInteger(p.to)) {
    return { state: "unchecked", message: MESSAGES.unchecked, warning: false, save: null };
  }
  const ok = p.from === saved.treeSize && p.to === latest.treeSize
    && await verifyConsistency(p, saved.root, latest.root);
  if (ok) {
    return {
      state: "consistent",
      message: `Consistent with the checkpoint from your last visit (${saved.treeSize} entries, now ${latest.treeSize}).`,
      warning: false,
      save: next,
    };
  }
  return { state: "not-extended", message: MESSAGES.notExtended, warning: true, save: null };
}

export interface ContinuityOutcome extends ContinuityView { state: ContinuityState | "unavailable" | "not-loaded" | "signatures-failed" }

/**
 * Run the continuity check for one page load: read the saved checkpoint, compare, and save when the result
 * calls for it. Storage failures make comparison unavailable and never count as a continuity failure.
 */
export async function checkContinuity(
  access: StoreAccess,
  latest: unknown,
  fetchProof: (from: number, to: number) => Promise<unknown>,
  signaturesVerified = true,
): Promise<ContinuityOutcome> {
  if (!isCheckpoint(latest)) return { state: "not-loaded", message: MESSAGES.notLoaded, warning: false };
  // A checkpoint is saved for comparison on the next visit only after its signatures verify.
  if (!signaturesVerified) return { state: "signatures-failed", message: MESSAGES.signaturesFailed, warning: true };
  if (!access.ok) return { state: "unavailable", message: MESSAGES.unavailable, warning: false };
  let saved: SavedCheckpoint | null;
  try {
    saved = parseSaved(access.store.getItem(SAVED_CHECKPOINT_KEY));
  } catch {
    return { state: "unavailable", message: MESSAGES.unavailable, warning: false };
  }
  const result = await compareCheckpoints(saved, latest, fetchProof);
  if (result.save) {
    try {
      access.store.setItem(SAVED_CHECKPOINT_KEY, JSON.stringify(result.save));
    } catch {
      return { state: "unavailable", message: MESSAGES.unavailable, warning: false };
    }
  }
  return { state: result.state, message: result.message, warning: result.warning };
}

/** Remove the saved checkpoint. Returns false if storage is unavailable. */
export function forgetSaved(access: StoreAccess): boolean {
  if (!access.ok) return false;
  try {
    access.store.removeItem(SAVED_CHECKPOINT_KEY);
    return true;
  } catch {
    return false;
  }
}
