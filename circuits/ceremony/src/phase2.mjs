// SPDX-License-Identifier: Apache-2.0
// Phase-2 circuit-specific Groth16 ceremony initialization, multi-party contribution, and beacon finalization.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import * as snarkjs from "snarkjs";
import {
  blake2bFile,
  canonicalJson,
  computeTranscriptDigest,
  createSnarkLogger,
  formatContributionHash,
  generateEntropy,
  normalizeBeaconHash,
  sha256File,
  sha256Json,
} from "./crypto.mjs";
import { CEREMONY_DIR, getCircuit } from "./manifest.mjs";

function padIndex(n) {
  return String(n).padStart(4, "0");
}

function writeTranscript(path, data) {
  const payload = { ...data };
  payload.transcriptDigest = computeTranscriptDigest(payload);
  writeFileSync(path, JSON.stringify(payload, null, 2) + "\n", "utf8");
  return payload;
}

export function loadPhase2Transcript(transcriptPath) {
  const data = JSON.parse(readFileSync(transcriptPath, "utf8"));
  if (data.schema !== "semantic-republic.ceremony.phase2") {
    throw new Error(`Unexpected transcript schema: ${data.schema}`);
  }
  const computed = computeTranscriptDigest(data);
  if (data.transcriptDigest !== computed) {
    throw new Error(
      `Phase-2 transcript integrity check failed: expected ${data.transcriptDigest}, computed ${computed}`,
    );
  }
  return data;
}

async function inspectR1cs(r1csPath) {
  const infoLogger = createSnarkLogger();
  await snarkjs.r1cs.info(r1csPath, infoLogger);
  const joined = infoLogger.lines.map((l) => l.text).join("\n");
  const parseMetric = (regex) => {
    const m = joined.match(regex);
    return m ? Number(m[1]) : null;
  };
  const constraints = parseMetric(new RegExp("# of Constraints:\\s*(\\d+)", "i"));
  const pubInputs = parseMetric(new RegExp("# of Public Inputs:\\s*(\\d+)", "i")) ?? 0;
  const outputs = parseMetric(new RegExp("# of Outputs:\\s*(\\d+)", "i")) ?? 0;
  return {
    constraints,
    nPublic: pubInputs + outputs,
    nPublicInputs: pubInputs,
    nOutputs: outputs,
  };
}

export function compileCircuit(circuitId, buildDir) {
  const circuit = getCircuit(circuitId);
  const absBuild = resolve(buildDir);
  mkdirSync(absBuild, { recursive: true });

  const args = [
    ...circuit.circomFlags,
    circuit.absEntryPoint,
    "--r1cs",
    "--wasm",
    "-l",
    join(circuit.absPackageDir, "node_modules"),
    "-l",
    join(circuit.absPackageDir, "node_modules", "circomlib", "circuits"),
    "-l",
    join(CEREMONY_DIR, "node_modules"),
    "-l",
    join(CEREMONY_DIR, "node_modules", "circomlib", "circuits"),
    "-o",
    absBuild,
  ];
  execFileSync("circom", args, { stdio: "pipe" });

  const stem = basename(circuit.absEntryPoint, ".circom");
  const r1csPath = join(absBuild, `${stem}.r1cs`);
  const wasmPath = join(absBuild, `${stem}_js`, `${stem}.wasm`);
  if (!existsSync(r1csPath)) {
    throw new Error(`Expected compiled R1CS at ${r1csPath}`);
  }
  return { r1csPath, wasmPath, circuit };
}

export async function phase2Init({
  circuitId,
  r1csPath,
  ptauPath,
  outDir,
  compile = false,
  expectedPtauSha256,
  skipPtauVerify = false,
  logger = createSnarkLogger(),
}) {
  if (!circuitId || typeof circuitId !== "string") {
    throw new Error("circuitId is required");
  }
  if (!ptauPath) {
    throw new Error("ptauPath is required");
  }

  const absOut = resolve(outDir);
  mkdirSync(absOut, { recursive: true });

  let circuitMeta = null;
  try {
    circuitMeta = getCircuit(circuitId);
  } catch {
    if (!r1csPath) {
      throw new Error(`Unknown circuit "${circuitId}" and no explicit --r1cs path provided`);
    }
  }

  let resolvedR1cs;
  let compiledWasmPath = null;
  if (compile || !r1csPath) {
    const compiled = compileCircuit(circuitId, join(absOut, "build"));
    resolvedR1cs = compiled.r1csPath;
    compiledWasmPath = compiled.wasmPath;
  } else {
    resolvedR1cs = resolve(r1csPath);
  }

  if (!existsSync(resolvedR1cs)) {
    throw new Error(`R1CS file not found: ${resolvedR1cs}`);
  }

  const resolvedPtau = resolve(ptauPath);
  if (!existsSync(resolvedPtau)) {
    throw new Error(`PTAU file not found: ${resolvedPtau}`);
  }

  const [ptauSha256, ptauBlake2b] = await Promise.all([
    sha256File(resolvedPtau),
    blake2bFile(resolvedPtau),
  ]);

  if (expectedPtauSha256) {
    const cleanExpected = expectedPtauSha256.toLowerCase().replace(/^0x/, "");
    if (ptauSha256 !== cleanExpected) {
      throw new Error(`PTAU SHA-256 mismatch: expected ${cleanExpected}, got ${ptauSha256}`);
    }
  }

  if (!skipPtauVerify) {
    const ptauValid = await snarkjs.powersOfTau.verify(resolvedPtau, logger);
    if (!ptauValid) {
      throw new Error(`Input Phase-1 .ptau failed snarkjs powersOfTau.verify: ${resolvedPtau}`);
    }
  }

  const [r1csSha256, r1csBlake2b, r1csMetrics] = await Promise.all([
    sha256File(resolvedR1cs),
    blake2bFile(resolvedR1cs),
    inspectR1cs(resolvedR1cs),
  ]);

  const zkey0File = `${circuitId}_0000.zkey`;
  const zkey0Path = join(absOut, zkey0File);

  await snarkjs.zKey.newZKey(resolvedR1cs, resolvedPtau, zkey0Path, logger);
  const [zkey0Sha256, zkey0Blake2b] = await Promise.all([
    sha256File(zkey0Path),
    blake2bFile(zkey0Path),
  ]);

  const transcriptPath = join(absOut, "transcript.json");
  const transcript = writeTranscript(transcriptPath, {
    schema: "semantic-republic.ceremony.phase2",
    circuitId,
    entryPoint: circuitMeta ? circuitMeta.entryPoint : null,
    verifierContract: circuitMeta ? circuitMeta.verifierContract : null,
    status: "initialized",
    createdAtUtc: new Date().toISOString(),
    r1cs: {
      file: basename(resolvedR1cs),
      path: resolvedR1cs,
      sha256: r1csSha256,
      blake2b: r1csBlake2b,
      constraints: r1csMetrics.constraints,
      nPublic: r1csMetrics.nPublic,
    },
    ptau: {
      file: basename(resolvedPtau),
      path: resolvedPtau,
      sha256: ptauSha256,
      blake2b: ptauBlake2b,
    },
    initialZkey: {
      file: zkey0File,
      sha256: zkey0Sha256,
      blake2b: zkey0Blake2b,
    },
    contributions: [],
    beacon: null,
    finalZkey: null,
    verificationKey: null,
  });

  return {
    r1csPath: resolvedR1cs,
    wasmPath: compiledWasmPath,
    zkeyPath: zkey0Path,
    transcriptPath,
    transcript,
  };
}

export async function phase2Contribute({
  outDir,
  contributor,
  attestation = "",
  userEntropy = "",
  logger = createSnarkLogger(),
}) {
  if (!contributor || typeof contributor !== "string" || contributor.trim().length === 0) {
    throw new Error("contributor name is required");
  }

  const absOut = resolve(outDir);
  const transcriptPath = join(absOut, "transcript.json");
  const transcript = loadPhase2Transcript(transcriptPath);

  if (transcript.status === "finalized") {
    throw new Error("Phase-2 ceremony is already finalized; cannot append another contribution");
  }

  const prev = transcript.contributions.length > 0
    ? {
        file: transcript.contributions[transcript.contributions.length - 1].outputFile,
        sha256: transcript.contributions[transcript.contributions.length - 1].outputSha256,
      }
    : {
        file: transcript.initialZkey.file,
        sha256: transcript.initialZkey.sha256,
      };

  const prevPath = join(absOut, prev.file);
  if (!existsSync(prevPath)) {
    throw new Error(`Previous zkey not found: ${prevPath}`);
  }

  const actualPrevSha256 = await sha256File(prevPath);
  if (actualPrevSha256 !== prev.sha256) {
    throw new Error(
      `Previous zkey SHA-256 mismatch: expected ${prev.sha256}, got ${actualPrevSha256}`,
    );
  }

  const nextIndex = transcript.contributions.length + 1;
  const nextFile = `${transcript.circuitId}_${padIndex(nextIndex)}.zkey`;
  const nextPath = join(absOut, nextFile);

  const entropy = generateEntropy(userEntropy);
  const hashBytes = await snarkjs.zKey.contribute(
    prevPath,
    nextPath,
    contributor.trim(),
    entropy,
    logger,
  );

  const verified = await snarkjs.zKey.verifyFromR1cs(
    transcript.r1cs.path,
    transcript.ptau.path,
    nextPath,
    logger,
  );
  if (!verified) {
    throw new Error(`snarkjs zKey.verifyFromR1cs failed immediately after contribution ${nextIndex}`);
  }

  const [outSha256, outBlake2b] = await Promise.all([
    sha256File(nextPath),
    blake2bFile(nextPath),
  ]);

  const record = {
    index: nextIndex,
    contributor: contributor.trim(),
    attestation: String(attestation ?? ""),
    timestampUtc: new Date().toISOString(),
    inputFile: prev.file,
    inputSha256: actualPrevSha256,
    outputFile: nextFile,
    outputSha256: outSha256,
    outputBlake2b: outBlake2b,
    snarkjsHash: formatContributionHash(hashBytes),
  };

  transcript.contributions.push(record);
  transcript.status = "contributing";
  const updated = writeTranscript(transcriptPath, transcript);

  return { zkeyPath: nextPath, record, transcript: updated };
}

export async function phase2Beacon({
  outDir,
  beaconHash,
  beaconSource = "public-randomness-beacon",
  iterationsExp = 10,
  name = "Semantic Republic Phase-2 Public Beacon",
  allowZeroContributions = false,
  logger = createSnarkLogger(),
}) {
  const cleanHash = normalizeBeaconHash(beaconHash);
  const exp = Number(iterationsExp);
  if (!Number.isInteger(exp) || exp < 1 || exp > 32) {
    throw new Error(`Invalid iterationsExp "${iterationsExp}": expected integer in [1, 32]`);
  }

  const absOut = resolve(outDir);
  const transcriptPath = join(absOut, "transcript.json");
  const transcript = loadPhase2Transcript(transcriptPath);

  if (transcript.status === "finalized") {
    throw new Error("Phase-2 ceremony is already finalized");
  }
  if (!allowZeroContributions && transcript.contributions.length === 0) {
    throw new Error("At least one human contribution is required before applying the beacon");
  }

  const prev = transcript.contributions.length > 0
    ? {
        file: transcript.contributions[transcript.contributions.length - 1].outputFile,
        sha256: transcript.contributions[transcript.contributions.length - 1].outputSha256,
      }
    : {
        file: transcript.initialZkey.file,
        sha256: transcript.initialZkey.sha256,
      };

  const prevPath = join(absOut, prev.file);
  const actualPrevSha256 = await sha256File(prevPath);
  if (actualPrevSha256 !== prev.sha256) {
    throw new Error(
      `Previous zkey SHA-256 mismatch: expected ${prev.sha256}, got ${actualPrevSha256}`,
    );
  }

  const finalFile = `${transcript.circuitId}_final.zkey`;
  const finalPath = join(absOut, finalFile);
  const vkeyFile = "verification_key.json";
  const vkeyPath = join(absOut, vkeyFile);

  const hashBytes = await snarkjs.zKey.beacon(
    prevPath,
    finalPath,
    name,
    cleanHash,
    exp,
    logger,
  );

  const verified = await snarkjs.zKey.verifyFromR1cs(
    transcript.r1cs.path,
    transcript.ptau.path,
    finalPath,
    logger,
  );
  if (!verified) {
    throw new Error("snarkjs zKey.verifyFromR1cs failed after applying the public beacon");
  }

  const vkeyObj = await snarkjs.zKey.exportVerificationKey(finalPath, logger);
  writeFileSync(vkeyPath, JSON.stringify(vkeyObj, null, 2) + "\n", "utf8");

  const [finalSha256, finalBlake2b, vkeySha256] = await Promise.all([
    sha256File(finalPath),
    blake2bFile(finalPath),
    sha256File(vkeyPath),
  ]);
  const vkeyCanonicalSha256 = sha256Json(vkeyObj);

  transcript.beacon = {
    name,
    beaconSource,
    beaconHash: cleanHash,
    iterationsExp: exp,
    timestampUtc: new Date().toISOString(),
    inputFile: prev.file,
    inputSha256: actualPrevSha256,
    outputFile: finalFile,
    outputSha256: finalSha256,
    outputBlake2b: finalBlake2b,
    snarkjsHash: formatContributionHash(hashBytes),
  };
  transcript.finalZkey = {
    file: finalFile,
    sha256: finalSha256,
    blake2b: finalBlake2b,
  };
  transcript.verificationKey = {
    file: vkeyFile,
    sha256: vkeySha256,
    canonicalSha256: vkeyCanonicalSha256,
    nPublic: vkeyObj.nPublic,
    canonicalByteLength: Buffer.byteLength(canonicalJson(vkeyObj), "utf8"),
  };
  transcript.status = "finalized";

  const updated = writeTranscript(transcriptPath, transcript);
  return { finalZkeyPath: finalPath, vkeyPath, vkey: vkeyObj, transcript: updated };
}
