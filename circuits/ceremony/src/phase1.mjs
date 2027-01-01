// SPDX-License-Identifier: Apache-2.0
// Phase-1 Perpetual Powers of Tau initialization, contribution, beacon finalization, and verification.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import * as snarkjs from "snarkjs";
import {
  blake2bFile,
  computeTranscriptDigest,
  createSnarkLogger,
  formatContributionHash,
  generateEntropy,
  normalizeBeaconHash,
  sha256File,
} from "./crypto.mjs";

function padIndex(n) {
  return String(n).padStart(4, "0");
}

function writeTranscript(path, data) {
  const payload = { ...data };
  payload.transcriptDigest = computeTranscriptDigest(payload);
  writeFileSync(path, JSON.stringify(payload, null, 2) + "\n", "utf8");
  return payload;
}

function readTranscript(path) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  if (data.transcriptDigest) {
    const expected = computeTranscriptDigest(data);
    if (data.transcriptDigest !== expected) {
      throw new Error("Phase-1 transcript digest mismatch: transcript.json has been modified");
    }
  }
  return data;
}

export async function phase1Init({ power, outDir, curveName = "bn128", logger = createSnarkLogger() }) {
  const pow = Number(power);
  if (!Number.isInteger(pow) || pow < 4 || pow > 28) {
    throw new Error(`Invalid Powers of Tau power "${power}": expected integer in [4, 28]`);
  }
  const absOut = resolve(outDir);
  mkdirSync(absOut, { recursive: true });

  const ptau0File = `pot${pow}_0000.ptau`;
  const ptau0Path = join(absOut, ptau0File);
  const transcriptPath = join(absOut, "phase1_transcript.json");

  const curve = await snarkjs.curves.getCurveFromName(curveName);
  await snarkjs.powersOfTau.newAccumulator(curve, pow, ptau0Path, logger);

  const [sha256, blake2b] = await Promise.all([sha256File(ptau0Path), blake2bFile(ptau0Path)]);
  const transcript = writeTranscript(transcriptPath, {
    schema: "semantic-republic.ceremony.phase1",
    curve: curveName,
    power: pow,
    status: "initialized",
    createdAtUtc: new Date().toISOString(),
    initialPtau: { file: ptau0File, sha256, blake2b },
    contributions: [],
    beacon: null,
    finalPtau: null,
  });

  return { ptauPath: ptau0Path, transcriptPath, transcript };
}

export async function phase1Contribute({
  outDir,
  inPtau,
  outPtau,
  transcriptPath,
  contributor,
  attestation = "",
  userEntropy = "",
  logger = createSnarkLogger(),
}) {
  if (!contributor || typeof contributor !== "string" || contributor.trim().length === 0) {
    throw new Error("contributor name is required");
  }

  const absOut = outDir ? resolve(outDir) : null;
  const resolvedTranscriptPath = transcriptPath
    ? resolve(transcriptPath)
    : absOut
      ? join(absOut, "phase1_transcript.json")
      : null;

  const transcript = resolvedTranscriptPath && existsSync(resolvedTranscriptPath)
    ? readTranscript(resolvedTranscriptPath)
    : null;

  if (transcript && transcript.status === "finalized") {
    throw new Error("Phase-1 ceremony is already finalized; cannot append another contribution");
  }

  const nextIndex = transcript ? transcript.contributions.length + 1 : 1;
  const prevFile = transcript
    ? (transcript.contributions.length > 0
      ? transcript.contributions[transcript.contributions.length - 1].outputFile
      : transcript.initialPtau.file)
    : null;

  const resolvedIn = inPtau
    ? resolve(inPtau)
    : absOut && prevFile
      ? join(absOut, prevFile)
      : null;
  if (!resolvedIn || !existsSync(resolvedIn)) {
    throw new Error(`Input .ptau not found: ${resolvedIn}`);
  }

  const expectedInSha256 = transcript
    ? (transcript.contributions.length > 0
      ? transcript.contributions[transcript.contributions.length - 1].outputSha256
      : transcript.initialPtau.sha256)
    : null;

  const inSha256 = await sha256File(resolvedIn);
  if (expectedInSha256 && inSha256 !== expectedInSha256) {
    throw new Error(
      `Input .ptau SHA-256 mismatch: expected ${expectedInSha256}, got ${inSha256}`,
    );
  }

  const resolvedOut = outPtau
    ? resolve(outPtau)
    : join(absOut, `pot${transcript.power}_${padIndex(nextIndex)}.ptau`);

  const entropy = generateEntropy(userEntropy);
  const contributionHashBytes = await snarkjs.powersOfTau.contribute(
    resolvedIn,
    resolvedOut,
    contributor.trim(),
    entropy,
    logger,
  );

  const verified = await snarkjs.powersOfTau.verify(resolvedOut, logger);
  if (!verified) {
    throw new Error(`snarkjs powersOfTau.verify failed for ${resolvedOut}`);
  }

  const [outSha256, outBlake2b] = await Promise.all([
    sha256File(resolvedOut),
    blake2bFile(resolvedOut),
  ]);

  const record = {
    index: nextIndex,
    contributor: contributor.trim(),
    attestation: String(attestation ?? ""),
    timestampUtc: new Date().toISOString(),
    inputFile: basename(resolvedIn),
    inputSha256: inSha256,
    outputFile: basename(resolvedOut),
    outputSha256: outSha256,
    outputBlake2b: outBlake2b,
    snarkjsHash: formatContributionHash(contributionHashBytes),
  };

  let updatedTranscript = transcript;
  if (transcript && resolvedTranscriptPath) {
    transcript.contributions.push(record);
    transcript.status = "contributing";
    updatedTranscript = writeTranscript(resolvedTranscriptPath, transcript);
  }

  return { ptauPath: resolvedOut, record, transcript: updatedTranscript };
}

export async function phase1Beacon({
  outDir,
  inPtau,
  outPtau,
  preparedOutPtau,
  transcriptPath,
  beaconHash,
  beaconSource = "public-randomness-beacon",
  iterationsExp = 10,
  name = "Semantic Republic Phase-1 Public Beacon",
  preparePhase2 = true,
  allowZeroContributions = false,
  logger = createSnarkLogger(),
}) {
  const cleanHash = normalizeBeaconHash(beaconHash);
  const exp = Number(iterationsExp);
  if (!Number.isInteger(exp) || exp < 1 || exp > 32) {
    throw new Error(`Invalid iterationsExp "${iterationsExp}": expected integer in [1, 32]`);
  }

  const absOut = outDir ? resolve(outDir) : null;
  const resolvedTranscriptPath = transcriptPath
    ? resolve(transcriptPath)
    : absOut
      ? join(absOut, "phase1_transcript.json")
      : null;

  const transcript = resolvedTranscriptPath && existsSync(resolvedTranscriptPath)
    ? readTranscript(resolvedTranscriptPath)
    : null;

  if (transcript && transcript.status === "finalized") {
    throw new Error("Phase-1 ceremony is already finalized");
  }
  if (transcript && !allowZeroContributions && transcript.contributions.length === 0) {
    throw new Error("At least one human contribution is required before applying the beacon");
  }

  const prevFile = transcript
    ? (transcript.contributions.length > 0
      ? transcript.contributions[transcript.contributions.length - 1].outputFile
      : transcript.initialPtau.file)
    : null;

  const resolvedIn = inPtau
    ? resolve(inPtau)
    : absOut && prevFile
      ? join(absOut, prevFile)
      : null;
  if (!resolvedIn || !existsSync(resolvedIn)) {
    throw new Error(`Input .ptau not found: ${resolvedIn}`);
  }

  const inSha256 = await sha256File(resolvedIn);
  if (transcript) {
    const expected = transcript.contributions.length > 0
      ? transcript.contributions[transcript.contributions.length - 1].outputSha256
      : transcript.initialPtau.sha256;
    if (inSha256 !== expected) {
      throw new Error(`Input .ptau SHA-256 mismatch: expected ${expected}, got ${inSha256}`);
    }
  }

  const powerLabel = transcript ? `pot${transcript.power}` : "pot";
  const resolvedBeaconOut = outPtau
    ? resolve(outPtau)
    : join(absOut, `${powerLabel}_beacon.ptau`);

  const beaconHashBytes = await snarkjs.powersOfTau.beacon(
    resolvedIn,
    resolvedBeaconOut,
    name,
    cleanHash,
    exp,
    logger,
  );

  if (!preparePhase2) {
    const beaconVerified = await snarkjs.powersOfTau.verify(resolvedBeaconOut, logger);
    if (!beaconVerified) {
      throw new Error(`snarkjs powersOfTau.verify failed after beacon on ${resolvedBeaconOut}`);
    }
  }

  const [beaconSha256, beaconBlake2b] = await Promise.all([
    sha256File(resolvedBeaconOut),
    blake2bFile(resolvedBeaconOut),
  ]);

  let finalPath = resolvedBeaconOut;
  let finalSha256 = beaconSha256;
  let finalBlake2b = beaconBlake2b;

  if (preparePhase2) {
    finalPath = preparedOutPtau
      ? resolve(preparedOutPtau)
      : join(absOut, `${powerLabel}_final.ptau`);
    await snarkjs.powersOfTau.preparePhase2(resolvedBeaconOut, finalPath, logger);
    const prepVerified = await snarkjs.powersOfTau.verify(finalPath, logger);
    if (!prepVerified) {
      throw new Error(`snarkjs powersOfTau.verify failed after preparePhase2 on ${finalPath}`);
    }
    [finalSha256, finalBlake2b] = await Promise.all([sha256File(finalPath), blake2bFile(finalPath)]);
  }

  let updatedTranscript = transcript;
  if (transcript && resolvedTranscriptPath) {
    transcript.beacon = {
      name,
      beaconSource,
      beaconHash: cleanHash,
      iterationsExp: exp,
      timestampUtc: new Date().toISOString(),
      inputFile: basename(resolvedIn),
      inputSha256: inSha256,
      outputFile: basename(resolvedBeaconOut),
      outputSha256: beaconSha256,
      outputBlake2b: beaconBlake2b,
      snarkjsHash: formatContributionHash(beaconHashBytes),
    };
    transcript.finalPtau = {
      file: basename(finalPath),
      preparedForPhase2: Boolean(preparePhase2),
      sha256: finalSha256,
      blake2b: finalBlake2b,
    };
    transcript.status = "finalized";
    updatedTranscript = writeTranscript(resolvedTranscriptPath, transcript);
  }

  return {
    beaconPtauPath: resolvedBeaconOut,
    finalPtauPath: finalPath,
    transcript: updatedTranscript,
  };
}

export async function phase1Verify({
  ptauPath,
  transcriptPath,
  expectedSha256,
  logger = createSnarkLogger(),
}) {
  const absPtau = resolve(ptauPath);
  const checks = [];
  const errors = [];

  if (!existsSync(absPtau)) {
    return { ok: false, checks, errors: [`PTAU file not found: ${absPtau}`], sha256: null, blake2b: null };
  }

  const [sha256, blake2b] = await Promise.all([sha256File(absPtau), blake2bFile(absPtau)]);

  if (expectedSha256) {
    const cleanExpected = expectedSha256.toLowerCase().replace(/^0x/, "");
    if (sha256 !== cleanExpected) {
      errors.push(`PTAU SHA-256 mismatch: expected ${cleanExpected}, got ${sha256}`);
    } else {
      checks.push("expected_sha256_match");
    }
  }

  if (transcriptPath) {
    const absTranscript = resolve(transcriptPath);
    if (!existsSync(absTranscript)) {
      errors.push(`Phase-1 transcript not found: ${absTranscript}`);
    } else {
      const data = JSON.parse(readFileSync(absTranscript, "utf8"));
      const computedDigest = computeTranscriptDigest(data);
      if (data.transcriptDigest !== computedDigest) {
        errors.push(
          `Phase-1 transcriptDigest mismatch: recorded ${data.transcriptDigest}, computed ${computedDigest}`,
        );
      } else {
        checks.push("transcript_digest_valid");
      }
      if (!data.finalPtau || data.finalPtau.sha256 !== sha256 || data.finalPtau.blake2b !== blake2b) {
        errors.push("Phase-1 transcript finalPtau digest does not match on-disk .ptau");
      } else {
        checks.push("transcript_final_ptau_match");
      }
    }
  }

  let snarkOk = false;
  try {
    snarkOk = await snarkjs.powersOfTau.verify(absPtau, logger);
  } catch (err) {
    errors.push(`snarkjs powersOfTau.verify threw: ${err.message}`);
  }
  if (snarkOk) {
    checks.push("snarkjs_powersoftau_verify");
  } else if (errors.length === 0 || !errors.some((e) => e.includes("powersOfTau.verify"))) {
    errors.push("snarkjs powersOfTau.verify returned false");
  }

  return { ok: errors.length === 0, checks, errors, sha256, blake2b };
}
