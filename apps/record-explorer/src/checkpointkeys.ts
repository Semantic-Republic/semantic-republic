// TEST KEYS ONLY. Not for any real use.
// Checkpoint signer keys derived from the same published test-only seed as the entry keys, so anyone can
// recompute them. They exist only so the tests and the mock explorer are reproducible.
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { slh_dsa_sha2_128s } from "@noble/post-quantum/slh-dsa.js";
import { ed25519 } from "@noble/curves/ed25519.js";
import { toB64 } from "./core.js";
import { SigningKey, ML_DSA_65, ED25519, keyId } from "./sig.js";
import { CheckpointSignerKeys, CheckpointSignerSet, SLH_DSA_SHA2_128S, DEFAULT_CHECKPOINT_SIGNERS,
  DEFAULT_CHECKPOINT_THRESHOLD } from "./checkpoint.js";
import { TEST_ONLY_SEED } from "./testkeys.js";

async function digest(text: string, alg: "SHA-256" | "SHA-512"): Promise<Uint8Array> {
  return new Uint8Array(await globalThis.crypto.subtle.digest(alg, new TextEncoder().encode(text)));
}

async function signerKeys(id: string): Promise<CheckpointSignerKeys> {
  const label = (alg: string) => `${TEST_ONLY_SEED}:checkpoint:${id}:${alg}`;
  const pq = ml_dsa65.keygen(await digest(label(ML_DSA_65), "SHA-256"));
  const edSecret = await digest(label(ED25519), "SHA-256");
  const edPublic = ed25519.getPublicKey(edSecret);
  // SLH-DSA-SHA2-128s key generation takes a 48-byte seed.
  const slh = slh_dsa_sha2_128s.keygen((await digest(label(SLH_DSA_SHA2_128S), "SHA-512")).slice(0, 48));
  const mk = async (alg: string, secretKey: Uint8Array, publicKey: Uint8Array): Promise<SigningKey> =>
    ({ alg, kid: await keyId(alg, publicKey), secretKey, publicKey });
  return {
    id,
    keys: [
      await mk(ML_DSA_65, pq.secretKey, pq.publicKey),
      await mk(ED25519, edSecret, edPublic),
      await mk(SLH_DSA_SHA2_128S, slh.secretKey, slh.publicKey),
    ],
  };
}

/** Deterministic test-only checkpoint signers, named checkpoint-signer-1 upward. */
export async function testCheckpointSigners(count = DEFAULT_CHECKPOINT_SIGNERS): Promise<CheckpointSignerKeys[]> {
  const out: CheckpointSignerKeys[] = [];
  for (let i = 1; i <= count; i++) out.push(await signerKeys(`checkpoint-signer-${i}`));
  return out;
}

/** The public half of a set of checkpoint signers. */
export function publicCheckpointSignerSet(signers: CheckpointSignerKeys[], threshold = DEFAULT_CHECKPOINT_THRESHOLD,
  testOnly = true): CheckpointSignerSet {
  return {
    testOnly,
    threshold,
    signers: signers.map((s) => ({ id: s.id, keys: s.keys.map((k) => ({ alg: k.alg, kid: k.kid, key: toB64(k.publicKey) })) })),
  };
}

