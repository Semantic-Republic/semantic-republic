// SPDX-License-Identifier: Apache-2.0
// Cryptographic hashing, canonical JSON serialization, entropy mixing, and curve lifecycle helpers.
import { createHash, randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";

export const BN254_PRIME_Q =
  21888242871839275222246405745257275088696311157297823662689037894645226208583n;

export const BN254_SCALAR_FIELD =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

/**
 * Stream a file and return its lowercase hex digest for the given hash algorithm.
 */
export function hashFile(filePath, algorithm = "sha256") {
  return new Promise((resolve, reject) => {
    const hash = createHash(algorithm);
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

export function sha256File(filePath) {
  return hashFile(filePath, "sha256");
}

export function blake2bFile(filePath) {
  return hashFile(filePath, "blake2b512");
}

/**
 * Recursively sort object keys so JSON hashing is deterministic across runtimes.
 */
export function sortKeysDeep(value) {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = sortKeysDeep(value[key]);
    }
    return out;
  }
  return value;
}

export function canonicalJson(value) {
  return JSON.stringify(sortKeysDeep(value));
}

export function sha256Json(value) {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

export function sha256String(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/**
 * Mix 64 bytes of OS CSPRNG randomness with optional user-supplied entropy.
 * Never logs or persists raw entropy.
 */
export function generateEntropy(userEntropy = "") {
  const osRandom = randomBytes(64);
  const mixer = createHash("sha512");
  mixer.update(osRandom);
  if (typeof userEntropy === "string" && userEntropy.length > 0) {
    mixer.update(Buffer.from(userEntropy, "utf8"));
  }
  mixer.update(Buffer.from(String(process.hrtime.bigint()), "utf8"));
  return mixer.digest("hex");
}

/**
 * Format a snarkjs returned contribution hash (Uint8Array or Buffer) as lowercase hex.
 */
export function formatContributionHash(hashBytes) {
  if (!hashBytes) return null;
  if (typeof hashBytes === "string") return hashBytes.toLowerCase();
  return Buffer.from(hashBytes).toString("hex");
}

/**
 * Validate a public randomness beacon hex string (with or without leading 0x).
 */
export function normalizeBeaconHash(beaconHash) {
  if (typeof beaconHash !== "string") {
    throw new Error("beaconHash must be a hex string");
  }
  const clean = beaconHash.startsWith("0x") || beaconHash.startsWith("0X")
    ? beaconHash.slice(2)
    : beaconHash;
  if (!/^[0-9a-fA-F]+$/.test(clean) || clean.length < 32 || clean.length % 2 !== 0) {
    throw new Error(
      "beaconHash must be an even-length hexadecimal string of at least 16 bytes (32 hex chars)",
    );
  }
  return clean.toLowerCase();
}

/**
 * Compute the canonical integrity digest of a transcript object (excluding transcriptDigest itself).
 */
export function computeTranscriptDigest(transcript) {
  const clone = { ...transcript };
  delete clone.transcriptDigest;
  return sha256Json(clone);
}

/**
 * Create a quiet logger for snarkjs that optionally collects log lines.
 */
export function createSnarkLogger({ verbose = false } = {}) {
  const lines = [];
  const record = (level, msg) => {
    const text = String(msg ?? "");
    lines.push({ level, text });
    if (verbose) {
      const fn = level === "error" ? console.error : console.log;
      fn(text);
    }
  };
  return {
    lines,
    debug: (m) => record("debug", m),
    info: (m) => record("info", m),
    warn: (m) => record("warn", m),
    error: (m) => record("error", m),
  };
}

/**
 * Terminate snarkjs global BN128 worker pool so Node exits cleanly.
 */
export async function terminateCurves() {
  if (globalThis.curve_bn128) {
    await globalThis.curve_bn128.terminate();
  }
}
