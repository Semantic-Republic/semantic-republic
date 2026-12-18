// Checkpoint co-signing: 3-of-5 checkpoint signers, each signing with ML-DSA-65, Ed25519 and
// SLH-DSA-SHA2-128s (spec §5, §6). Pure functions, no I/O; runs in Node and in the browser.
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { slh_dsa_sha2_128s } from "@noble/post-quantum/slh-dsa.js";
import { ed25519 } from "@noble/curves/ed25519.js";
import { Checkpoint, Signature, canonical, toB64, fromB64 } from "./core.js";
import { PublicKey, SigningKey, ML_DSA_65, ED25519 } from "./sig.js";

export const SLH_DSA_SHA2_128S = "slh-dsa-sha2-128s";
/** The three algorithms every checkpoint signer must use together. */
export const CHECKPOINT_ALGS: readonly string[] = [ML_DSA_65, ED25519, SLH_DSA_SHA2_128S];

/**
 * Domain-separation label for Semantic Republic checkpoints. It is the first part of every signed checkpoint
 * message, so a checkpoint signature can never be an entry signature, and an entry signature can never be a
 * checkpoint signature.
 */
export const CHECKPOINT_LABEL = "semantic-republic/open-record/checkpoint";

export const DEFAULT_CHECKPOINT_SIGNERS = 5;
export const DEFAULT_CHECKPOINT_THRESHOLD = 3;

/** One signature on a checkpoint, made by one checkpoint signer with one algorithm. */
export interface CheckpointSignature extends Signature { signer: string }

/** A checkpoint with its co-signatures, as returned by the checkpoint endpoints. */
export interface SignedCheckpoint extends Checkpoint { sigs: CheckpointSignature[] }

/** A checkpoint signer and its published keys, one for each of the three algorithms. */
export interface CheckpointSigner { id: string; keys: PublicKey[] }

/** The published checkpoint signer set. */
export interface CheckpointSignerSet {
  testOnly: boolean;
  threshold: number;
  signers: CheckpointSigner[];
}

/** A checkpoint signer with its signing keys. Only test keys exist in this repository. */
export interface CheckpointSignerKeys { id: string; keys: SigningKey[] }

const enc = new TextEncoder();

/**
 * The bytes a checkpoint signer signs: the UTF-8 label, a 0x00 separator, and the canonical JSON of
 * { root, time, treeSize }. The signatures themselves are not part of the message.
 */
export function checkpointSigningBytes(cp: Checkpoint): Uint8Array {
  const label = enc.encode(CHECKPOINT_LABEL);
  const body = enc.encode(canonical({ treeSize: cp.treeSize, root: cp.root, time: cp.time }));
  const out = new Uint8Array(label.length + 1 + body.length);
  out.set(label, 0);
  out[label.length] = 0;
  out.set(body, label.length + 1);
  return out;
}

function isCheckpointShape(cp: unknown): cp is Checkpoint {
  if (typeof cp !== "object" || cp === null) return false;
  const c = cp as Record<string, unknown>;
  return typeof c.treeSize === "number" && Number.isSafeInteger(c.treeSize) && c.treeSize >= 0
    && typeof c.root === "string" && typeof c.time === "string";
}

function signOne(k: SigningKey, msg: Uint8Array): Uint8Array {
  if (k.alg === ML_DSA_65) return ml_dsa65.sign(msg, k.secretKey, { extraEntropy: false });
  if (k.alg === ED25519) return ed25519.sign(msg, k.secretKey);
  if (k.alg === SLH_DSA_SHA2_128S) return slh_dsa_sha2_128s.sign(msg, k.secretKey);
  throw new Error("unsupported algorithm: " + k.alg);
}

function verifyOne(alg: string, sig: Uint8Array, msg: Uint8Array, pub: Uint8Array): boolean {
  if (alg === ML_DSA_65) return ml_dsa65.verify(sig, msg, pub);
  if (alg === ED25519) return ed25519.verify(sig, msg, pub, { zip215: false });
  if (alg === SLH_DSA_SHA2_128S) return slh_dsa_sha2_128s.verify(sig, msg, pub);
  return false;
}

/**
 * Co-sign a checkpoint with the given signers. Each signer signs with every key it holds. The result is the
 * checkpoint with a `sigs` array; any other fields of the checkpoint are kept.
 */
export async function signCheckpoint(cp: Checkpoint, signers: CheckpointSignerKeys[]): Promise<SignedCheckpoint> {
  const msg = checkpointSigningBytes(cp);
  const sigs: CheckpointSignature[] = [];
  for (const s of signers) {
    for (const k of s.keys) sigs.push({ signer: s.id, alg: k.alg, kid: k.kid, value: toB64(signOne(k, msg)) });
  }
  const { sigs: _old, ...rest } = cp as Checkpoint & { sigs?: unknown };
  return { ...rest, sigs };
}

export interface CheckpointVerification {
  /** True only if at least `threshold` distinct known signers each verified with all three algorithms. */
  ok: boolean;
  /** Number of distinct signers that count. */
  verified: number;
  /** Number of signers in the set. */
  signers: number;
  threshold: number;
  /** Ids of the signers that count, in signer-set order. */
  counted: string[];
}

interface SignerState { valid: Set<string>; broken: boolean }

/**
 * Verify the co-signatures on a checkpoint against a signer set.
 *
 * A signer counts only when it has a valid ML-DSA-65, Ed25519 and SLH-DSA-SHA2-128s signature, each made
 * with that signer's own key for that algorithm. A signer is counted at most once. A signature from an
 * unknown signer, or one whose `alg` or `kid` does not match the named signer's key, does not count; if it
 * names a known signer, that signer does not count at all. Malformed input never throws.
 */
export async function verifyCheckpointSignatures(cp: unknown, set: unknown): Promise<CheckpointVerification> {
  const fail = (signers = 0, threshold = 0): CheckpointVerification =>
    ({ ok: false, verified: 0, signers, threshold, counted: [] });
  if (typeof set !== "object" || set === null) return fail();
  const s = set as Partial<CheckpointSignerSet>;
  if (!Array.isArray(s.signers) || typeof s.threshold !== "number" || !Number.isInteger(s.threshold) || s.threshold < 1) {
    return fail();
  }
  const threshold = s.threshold;
  const signerList = s.signers;
  const total = signerList.length;
  if (!isCheckpointShape(cp)) return fail(total, threshold);
  const sigs = (cp as { sigs?: unknown }).sigs;
  if (!Array.isArray(sigs)) return fail(total, threshold);

  let msg: Uint8Array;
  try { msg = checkpointSigningBytes(cp); } catch { return fail(total, threshold); }

  const byId = new Map<string, CheckpointSigner>();
  for (const signer of signerList) {
    if (signer && typeof signer.id === "string" && Array.isArray(signer.keys) && !byId.has(signer.id)) byId.set(signer.id, signer);
  }
  const state = new Map<string, SignerState>();
  const stateOf = (id: string) => {
    let st = state.get(id);
    if (!st) { st = { valid: new Set(), broken: false }; state.set(id, st); }
    return st;
  };

  for (const raw of sigs) {
    if (typeof raw !== "object" || raw === null) continue;
    const sig = raw as Partial<CheckpointSignature>;
    if (typeof sig.signer !== "string") continue;
    const signer = byId.get(sig.signer);
    if (!signer) continue; // unknown signer
    const st = stateOf(sig.signer);
    if (typeof sig.alg !== "string" || typeof sig.kid !== "string" || typeof sig.value !== "string") { st.broken = true; continue; }
    const key = signer.keys.find((k) => k && k.alg === sig.alg);
    if (!CHECKPOINT_ALGS.includes(sig.alg) || !key || key.kid !== sig.kid || typeof key.key !== "string") { st.broken = true; continue; }
    let good = false;
    try { good = verifyOne(sig.alg, fromB64(sig.value), msg, fromB64(key.key)); } catch { good = false; }
    if (good) st.valid.add(sig.alg);
    else st.broken = true;
  }

  const counted: string[] = [];
  for (const signer of signerList) {
    if (!signer || typeof signer.id !== "string" || counted.includes(signer.id)) continue;
    const st = state.get(signer.id);
    if (st && !st.broken && CHECKPOINT_ALGS.every((a) => st.valid.has(a))) counted.push(signer.id);
  }
  return { ok: counted.length >= threshold, verified: counted.length, signers: total, threshold, counted };
}

/** One line describing a checkpoint verification, for the page and the command line. */
export function describeCheckpointVerification(v: CheckpointVerification, testOnly: boolean): string {
  return `Checkpoint signatures: ${v.verified} of ${v.signers} signers verified (${v.threshold} required${testOnly ? ", test-only keys" : ""})`;
}
