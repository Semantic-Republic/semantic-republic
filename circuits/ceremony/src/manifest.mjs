// SPDX-License-Identifier: Apache-2.0
// Circuit manifest loader and repository path resolver for the Semantic Republic ceremony harness.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const CEREMONY_DIR = resolve(__dirname, "..");
export const REPO_ROOT = resolve(CEREMONY_DIR, "../..");
export const MANIFEST_PATH = resolve(CEREMONY_DIR, "circuits.json");

export function loadManifest() {
  return JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
}

export function listCircuits() {
  return loadManifest().circuits;
}

export function getCircuit(circuitId) {
  const manifest = loadManifest();
  const entry = manifest.circuits.find((c) => c.id === circuitId);
  if (!entry) {
    const known = manifest.circuits.map((c) => c.id).join(", ");
    throw new Error(`Unknown circuit "${circuitId}". Known circuits: ${known}`);
  }
  return {
    ...entry,
    absPackageDir: resolve(REPO_ROOT, entry.packageDir),
    absEntryPoint: resolve(REPO_ROOT, entry.entryPoint),
    absVerifierContract: resolve(REPO_ROOT, entry.verifierContract),
    absAdapterContract: resolve(REPO_ROOT, entry.adapterContract),
  };
}

export function getPpotReference(power) {
  const manifest = loadManifest();
  return manifest.ppot.references[String(power)] ?? null;
}
