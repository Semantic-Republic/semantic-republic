// SPDX-License-Identifier: Apache-2.0
// Standalone zero-trust verifier for a finalized Semantic Republic Phase-2 ceremony directory.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as snarkjs from "snarkjs";
import {
  blake2bFile,
  canonicalJson,
  computeTranscriptDigest,
  createSnarkLogger,
  sha256File,
  sha256Json,
} from "./crypto.mjs";

export async function verifyCeremony({
  outDir,
  r1csPath,
  ptauPath,
  zkeyPath,
  vkeyPath,
  transcriptPath,
  logger = createSnarkLogger(),
}) {
  const absOut = outDir ? resolve(outDir) : null;
  const resolvedTranscript = transcriptPath
    ? resolve(transcriptPath)
    : absOut
      ? join(absOut, "transcript.json")
      : null;

  const checks = [];
  const errors = [];

  if (!resolvedTranscript || !existsSync(resolvedTranscript)) {
    return {
      ok: false,
      checks,
      errors: [`Transcript file not found: ${resolvedTranscript}`],
      summary: null,
    };
  }

  let transcript;
  try {
    transcript = JSON.parse(readFileSync(resolvedTranscript, "utf8"));
  } catch (err) {
    return {
      ok: false,
      checks,
      errors: [`Failed to parse transcript.json: ${err.message}`],
      summary: null,
    };
  }

  // 1. Structural & transcript digest integrity check
  if (transcript.schema !== "semantic-republic.ceremony.phase2") {
    errors.push(`Unexpected transcript schema: ${transcript.schema}`);
  }
  if (transcript.status !== "finalized") {
    errors.push(`Ceremony transcript status is "${transcript.status}", expected "finalized"`);
  }
  const expectedDigest = computeTranscriptDigest(transcript);
  if (transcript.transcriptDigest !== expectedDigest) {
    errors.push(
      `Transcript integrity failure: recorded transcriptDigest ${transcript.transcriptDigest} != computed ${expectedDigest}`,
    );
  } else {
    checks.push("transcript_digest_valid");
  }

  // 2. Contribution chain linkage check
  if (!Array.isArray(transcript.contributions) || transcript.contributions.length === 0) {
    errors.push("Transcript has zero human contributions");
  } else if (!transcript.initialZkey || !transcript.beacon || !transcript.finalZkey || !transcript.verificationKey) {
    errors.push("Transcript is missing required initialZkey, beacon, finalZkey, or verificationKey sections");
  } else {
    let prevSha = transcript.initialZkey.sha256;
    let chainOk = true;
    for (let i = 0; i < transcript.contributions.length; i++) {
      const c = transcript.contributions[i];
      if (c.index !== i + 1) {
        errors.push(`Contribution index mismatch at position ${i}: got ${c.index}`);
        chainOk = false;
      }
      if (c.inputSha256 !== prevSha) {
        errors.push(
          `Contribution chain broken at index ${c.index}: inputSha256 ${c.inputSha256} != previous ${prevSha}`,
        );
        chainOk = false;
      }
      if (absOut && c.outputFile) {
        const intermediatePath = join(absOut, c.outputFile);
        if (existsSync(intermediatePath)) {
          const diskSha = await sha256File(intermediatePath);
          if (diskSha !== c.outputSha256) {
            errors.push(`Intermediate zkey ${c.outputFile} SHA-256 mismatch on disk`);
            chainOk = false;
          }
        }
      }
      prevSha = c.outputSha256;
    }
    if (transcript.beacon.inputSha256 !== prevSha) {
      errors.push("Beacon inputSha256 does not match final human contribution outputSha256");
      chainOk = false;
    }
    if (transcript.beacon.outputSha256 !== transcript.finalZkey.sha256) {
      errors.push("Beacon outputSha256 does not match finalZkey.sha256");
      chainOk = false;
    }
    if (chainOk) {
      checks.push("contribution_chain_linked");
    }
  }

  // Resolve artifact paths
  const resolvedR1cs = r1csPath ? resolve(r1csPath) : transcript.r1cs?.path;
  const resolvedPtau = ptauPath ? resolve(ptauPath) : transcript.ptau?.path;
  const resolvedZkey = zkeyPath
    ? resolve(zkeyPath)
    : absOut && transcript.finalZkey?.file
      ? join(absOut, transcript.finalZkey.file)
      : null;
  const resolvedVkey = vkeyPath
    ? resolve(vkeyPath)
    : absOut && transcript.verificationKey?.file
      ? join(absOut, transcript.verificationKey.file)
      : null;

  // 3. Verify R1CS on-disk digests
  if (!resolvedR1cs || !existsSync(resolvedR1cs)) {
    errors.push(`R1CS file not found: ${resolvedR1cs}`);
  } else {
    const [r1csSha, r1csB2b] = await Promise.all([sha256File(resolvedR1cs), blake2bFile(resolvedR1cs)]);
    if (r1csSha !== transcript.r1cs?.sha256 || r1csB2b !== transcript.r1cs?.blake2b) {
      errors.push(
        `R1CS digest mismatch: transcript expects sha256=${transcript.r1cs?.sha256}, disk has ${r1csSha}`,
      );
    } else {
      checks.push("r1cs_digest_match");
    }
  }

  // 4. Verify PTAU on-disk digests
  if (!resolvedPtau || !existsSync(resolvedPtau)) {
    errors.push(`PTAU file not found: ${resolvedPtau}`);
  } else {
    const [ptauSha, ptauB2b] = await Promise.all([sha256File(resolvedPtau), blake2bFile(resolvedPtau)]);
    if (ptauSha !== transcript.ptau?.sha256 || ptauB2b !== transcript.ptau?.blake2b) {
      errors.push(
        `PTAU digest mismatch: transcript expects sha256=${transcript.ptau?.sha256}, disk has ${ptauSha}`,
      );
    } else {
      checks.push("ptau_digest_match");
    }
  }

  // 5. Verify final zkey on-disk digests
  if (!resolvedZkey || !existsSync(resolvedZkey)) {
    errors.push(`Final zkey file not found: ${resolvedZkey}`);
  } else {
    const [zkeySha, zkeyB2b] = await Promise.all([sha256File(resolvedZkey), blake2bFile(resolvedZkey)]);
    if (zkeySha !== transcript.finalZkey?.sha256 || zkeyB2b !== transcript.finalZkey?.blake2b) {
      errors.push(
        `Final zkey digest mismatch: transcript expects sha256=${transcript.finalZkey?.sha256}, disk has ${zkeySha}`,
      );
    } else {
      checks.push("final_zkey_digest_match");
    }
  }

  // 6. Re-export verification key from final zkey and verify bit-for-bit equality with disk & transcript
  if (!resolvedVkey || !existsSync(resolvedVkey)) {
    errors.push(`Verification key file not found: ${resolvedVkey}`);
  } else if (resolvedZkey && existsSync(resolvedZkey)) {
    try {
      const diskVkeyRaw = readFileSync(resolvedVkey, "utf8");
      const diskVkeyObj = JSON.parse(diskVkeyRaw);
      const diskVkeySha256 = await sha256File(resolvedVkey);
      const diskCanonical = canonicalJson(diskVkeyObj);
      const diskCanonicalSha256 = sha256Json(diskVkeyObj);

      const exportedVkeyObj = await snarkjs.zKey.exportVerificationKey(resolvedZkey, logger);
      const exportedCanonical = canonicalJson(exportedVkeyObj);

      if (diskCanonical !== exportedCanonical) {
        errors.push("On-disk verification_key.json does not match key exported from final .zkey");
      } else {
        checks.push("vkey_matches_final_zkey");
      }

      if (
        diskVkeySha256 !== transcript.verificationKey?.sha256 ||
        diskCanonicalSha256 !== transcript.verificationKey?.canonicalSha256
      ) {
        errors.push("On-disk verification_key.json digest does not match transcript.verificationKey");
      } else {
        checks.push("vkey_digest_match");
      }
    } catch (err) {
      errors.push(`Verification key check failed: ${err.message}`);
    }
  }

  // 7. Full cryptographic snarkjs zkey verify against R1CS + PTAU (run once digest checks pass)
  if (
    errors.length === 0 &&
    resolvedR1cs &&
    resolvedPtau &&
    resolvedZkey &&
    existsSync(resolvedR1cs) &&
    existsSync(resolvedPtau) &&
    existsSync(resolvedZkey)
  ) {
    let zkeyVerified = false;
    try {
      zkeyVerified = await snarkjs.zKey.verifyFromR1cs(resolvedR1cs, resolvedPtau, resolvedZkey, logger);
    } catch (err) {
      errors.push(`snarkjs zKey.verifyFromR1cs threw: ${err.message}`);
    }
    if (zkeyVerified) {
      checks.push("snarkjs_zkey_verify");
    } else if (!errors.some((e) => e.includes("zKey.verifyFromR1cs"))) {
      errors.push("snarkjs zKey.verifyFromR1cs returned false");
    }
  }

  return {
    ok: errors.length === 0,
    checks,
    errors,
    summary: {
      circuitId: transcript.circuitId ?? null,
      contributorCount: Array.isArray(transcript.contributions) ? transcript.contributions.length : 0,
      r1csSha256: transcript.r1cs?.sha256 ?? null,
      ptauSha256: transcript.ptau?.sha256 ?? null,
      finalZkeySha256: transcript.finalZkey?.sha256 ?? null,
      vkeyCanonicalSha256: transcript.verificationKey?.canonicalSha256 ?? null,
      transcriptDigest: transcript.transcriptDigest ?? null,
      beaconHash: transcript.beacon?.beaconHash ?? null,
    },
  };
}
