// TEST KEYS ONLY. Not for any real use.
// These keys are derived from a fixed seed that is published right here, so anyone can recompute the secret
// keys. They exist only so the tests and the mock explorer are reproducible. Real keys are never stored in this
// repository and are published as Civic Events (spec §6).
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { ed25519 } from "@noble/curves/ed25519.js";
import { SigningKey, ML_DSA_65, ED25519, keyId } from "./sig.js";

export const TEST_ONLY_SEED = "semantic-republic/record-explorer/test-only-insecure-seed";

async function seedFor(alg: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(TEST_ONLY_SEED + ":" + alg);
  return new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", data));
}

async function seedForLabel(label: string, alg: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(TEST_ONLY_SEED + ":" + label + ":" + alg);
  return new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", data));
}

/**
 * Deterministic test-only ML-DSA-65 and Ed25519 key pairs for a producing body. The default label gives the
 * first key set, published by the mock log's bootstrap. Other labels give further test-only key sets, such as
 * the replacement keys published later in the mock log.
 */
export async function testSigningKeys(label?: string): Promise<SigningKey[]> {
  const pq = ml_dsa65.keygen(label ? await seedForLabel(label, ML_DSA_65) : await seedFor(ML_DSA_65));
  const edSecret = label ? await seedForLabel(label, ED25519) : await seedFor(ED25519);
  const edPublic = ed25519.getPublicKey(edSecret);
  return [
    { alg: ML_DSA_65, kid: await keyId(ML_DSA_65, pq.publicKey), secretKey: pq.secretKey, publicKey: pq.publicKey },
    { alg: ED25519, kid: await keyId(ED25519, edPublic), secretKey: edSecret, publicKey: edPublic },
  ];
}
