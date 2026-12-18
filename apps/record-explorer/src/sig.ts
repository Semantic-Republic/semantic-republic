// Signature algorithms for the record core: ML-DSA-65 (FIPS 204), Ed25519 (RFC 8032) and, for checkpoints,
// SLH-DSA-SHA2-128s (FIPS 205).
// Pure functions, no I/O; runs in Node and in the browser.
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { ed25519 } from "@noble/curves/ed25519.js";
import { slh_dsa_sha2_128s } from "@noble/post-quantum/slh-dsa.js";
import { CivicEvent, Signature, SignatureVerifier, toHex, toB64, fromB64, signingBytes } from "./core.js";
import type { CheckpointSignerSet } from "./checkpoint.js";

export const ML_DSA_65 = "ml-dsa-65";
export const ED25519 = "ed25519";
const SUPPORTED = [ML_DSA_65, ED25519];

/** A published verification key. `key` is base64. */
export interface PublicKey { alg: string; kid: string; key: string }
/** A signing key pair. Only test keys exist in this repository. */
export interface SigningKey { alg: string; kid: string; secretKey: Uint8Array; publicKey: Uint8Array }
/** A published key set, as served by the explorer and read by the file verifier. */
export interface KeySet { testOnly: boolean; keys: PublicKey[]; checkpointSigners?: CheckpointSignerSet }

/** Key id: hex of the first 16 bytes of SHA-256(alg || 0x00 || public key). */
export async function keyId(alg: string, publicKey: Uint8Array): Promise<string> {
  const a = new TextEncoder().encode(alg);
  const buf = new Uint8Array(a.length + 1 + publicKey.length);
  buf.set(a, 0); buf.set(publicKey, a.length + 1);
  return toHex(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", buf))).slice(0, 32);
}

export function publicKeys(keys: SigningKey[]): PublicKey[] {
  return keys.map((k) => ({ alg: k.alg, kid: k.kid, key: toB64(k.publicKey) }));
}

/** Verifies ML-DSA-65 and Ed25519 signatures against a fixed set of published keys. */
export class HybridVerifier implements SignatureVerifier {
  private keys = new Map<string, Uint8Array>();
  constructor(keys: PublicKey[]) {
    for (const k of keys) if (SUPPORTED.includes(k.alg)) this.keys.set(k.alg + "|" + k.kid, fromB64(k.key));
  }
  async verify(alg: string, kid: string, message: Uint8Array, signature: Uint8Array): Promise<boolean> {
    const pub = this.keys.get(alg + "|" + kid);
    if (!pub) return false;
    try {
      if (alg === ML_DSA_65) return ml_dsa65.verify(signature, message, pub);
      if (alg === ED25519) return ed25519.verify(signature, message, pub, { zip215: false });
    } catch {
      return false;
    }
    return false;
  }
}

export type Signer = (e: CivicEvent) => Promise<Signature[]>;

/** Sign the canonical bytes of an entry (without `sig`) with every given key. ML-DSA signing is deterministic. */
export function makeSigner(keys: SigningKey[]): Signer {
  return async (e) => {
    const msg = signingBytes(e);
    return keys.map((k) => {
      let sig: Uint8Array;
      if (k.alg === ML_DSA_65) sig = ml_dsa65.sign(msg, k.secretKey, { extraEntropy: false });
      else if (k.alg === ED25519) sig = ed25519.sign(msg, k.secretKey);
      else throw new Error("unsupported algorithm: " + k.alg);
      return { alg: k.alg, kid: k.kid, value: toB64(sig) };
    });
  };
}
