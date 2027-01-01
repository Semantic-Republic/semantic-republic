// SPDX-License-Identifier: Apache-2.0
// End-to-end tests for the Semantic Republic Powers of Tau and Phase-2 Groth16 ceremony harness.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test, { after } from "node:test";
import * as snarkjs from "snarkjs";
import { terminateCurves } from "../src/crypto.mjs";
import { exportSolidityVk } from "../src/export.mjs";
import { CEREMONY_DIR, getCircuit, getPpotReference, listCircuits } from "../src/manifest.mjs";
import { phase1Beacon, phase1Contribute, phase1Init, phase1Verify } from "../src/phase1.mjs";
import { phase2Beacon, phase2Contribute, phase2Init } from "../src/phase2.mjs";
import { verifyCeremony } from "../src/verify.mjs";

const tmpRoot = mkdtempSync(join(tmpdir(), "sr-ceremony-test-"));

after(async () => {
  rmSync(tmpRoot, { recursive: true, force: true });
  await terminateCurves();
});

const DETERMINISTIC_BEACON_P1 =
  "4a7b9c01e2d3f4a5b6c7d8e9f0123456789abcdef0123456789abcdef0123456";
const DETERMINISTIC_BEACON_P2 =
  "9f8e7d6c5b4a39281716151413121110ffeeddccbbaa99887766554433221100";

// Valid witness for circuits/parked/src/parked.circom:
// parkTag = Poseidon(2)([12345678901234567890, 32495161806254699 ("sr-park")])
const PARKED_WITNESS_INPUT = {
  identitySecret: "12345678901234567890",
  parkTag: "6233162213268224111135385553664704223301575044805277763271063676143117602779",
  actionType: "1",
};

test("manifest lists all five BN254 Circom circuits and valid repo paths", () => {
  const circuits = listCircuits();
  const ids = circuits.map((c) => c.id);
  for (const required of ["enrollment", "heartbeat", "parked", "maci_process_messages", "maci_tally"]) {
    assert.ok(ids.includes(required), `Manifest missing required circuit: ${required}`);
    const entry = getCircuit(required);
    assert.ok(existsSync(entry.absEntryPoint), `Entry point missing: ${entry.absEntryPoint}`);
    assert.ok(existsSync(entry.absVerifierContract), `Verifier contract missing: ${entry.absVerifierContract}`);
    const ppotRef = getPpotReference(entry.minPower);
    assert.ok(ppotRef, `Missing PPOT reference for power ${entry.minPower}`);
    assert.equal(ppotRef.power, entry.minPower);
  }
});

test("Phase-1 multi-party Powers of Tau: init -> 2 contributors -> beacon -> verify", async () => {
  const p1Dir = join(tmpRoot, "phase1-pot8");

  const p1Init = await phase1Init({ power: 8, outDir: p1Dir });
  assert.equal(p1Init.transcript.power, 8);
  assert.equal(p1Init.transcript.status, "initialized");

  const p1c1 = await phase1Contribute({
    outDir: p1Dir,
    contributor: "Contributor Alpha",
    attestation: "https://example.org/attest/p1-alpha",
    userEntropy: "alpha-test-entropy",
  });
  assert.equal(p1c1.record.index, 1);

  const p1c2 = await phase1Contribute({
    outDir: p1Dir,
    contributor: "Contributor Beta",
    attestation: "https://example.org/attest/p1-beta",
    userEntropy: "beta-test-entropy",
  });
  assert.equal(p1c2.record.index, 2);
  assert.equal(p1c2.record.inputSha256, p1c1.record.outputSha256);

  const p1Final = await phase1Beacon({
    outDir: p1Dir,
    beaconHash: DETERMINISTIC_BEACON_P1,
    beaconSource: "Ethereum beacon block (test vector)",
    iterationsExp: 10,
    preparePhase2: true,
  });
  assert.equal(p1Final.transcript.status, "finalized");
  assert.equal(p1Final.transcript.finalPtau.preparedForPhase2, true);

  const p1Check = await phase1Verify({
    ptauPath: p1Final.finalPtauPath,
    transcriptPath: join(p1Dir, "phase1_transcript.json"),
    expectedSha256: p1Final.transcript.finalPtau.sha256,
  });
  assert.equal(p1Check.ok, true, `Phase-1 verification failed: ${p1Check.errors.join("; ")}`);
  assert.ok(p1Check.checks.includes("snarkjs_powersoftau_verify"));

  const p1WrongPin = await phase1Verify({
    ptauPath: p1Final.finalPtauPath,
    expectedSha256: "0".repeat(64),
  });
  assert.equal(p1WrongPin.ok, false);
});

test("Phase-2 multi-party ceremony on real repo circuit (parked): compile, contribute, beacon, verify, Solidity VK export, Groth16 prove, and tamper detection", async () => {
  const p1Dir = join(tmpRoot, "phase1-pot13");
  const p2Dir = join(tmpRoot, "phase2-parked");

  // Prepare a fresh pot13 Phase-1 .ptau for the real parked circuit (5,932 constraints)
  // (Full Phase-1 multi-party + powersOfTau.verify is exercised in the dedicated Phase-1 test above.)
  const { sha256File } = await import("../src/crypto.mjs");
  const { mkdirSync } = await import("node:fs");
  mkdirSync(p1Dir, { recursive: true });
  const pot0 = join(p1Dir, "pot13_0.ptau");
  const pot1 = join(p1Dir, "pot13_1.ptau");
  const potFinal = join(p1Dir, "pot13_final.ptau");
  const curve = await snarkjs.curves.getCurveFromName("bn128");
  await snarkjs.powersOfTau.newAccumulator(curve, 13, pot0);
  await snarkjs.powersOfTau.contribute(pot0, pot1, "Phase-1 Bootstrap", "pot13-bootstrap-entropy");
  await snarkjs.powersOfTau.preparePhase2(pot1, potFinal);
  const potFinalSha256 = await sha256File(potFinal);

  // Phase 2: compile parked.circom -> init -> 2 independent contributors -> public beacon
  const p2Init = await phase2Init({
    circuitId: "parked",
    ptauPath: potFinal,
    expectedPtauSha256: potFinalSha256,
    skipPtauVerify: true,
    outDir: p2Dir,
    compile: true,
  });
  assert.equal(p2Init.transcript.circuitId, "parked");
  assert.equal(p2Init.transcript.r1cs.nPublic, 2);
  assert.ok(p2Init.transcript.r1cs.constraints > 5000);
  assert.ok(p2Init.wasmPath && existsSync(p2Init.wasmPath));

  const p2c1 = await phase2Contribute({
    outDir: p2Dir,
    contributor: "Independent Auditor One",
    attestation: "https://example.org/attest/p2-one",
    userEntropy: "auditor-one-entropy",
  });
  assert.equal(p2c1.record.index, 1);

  const p2c2 = await phase2Contribute({
    outDir: p2Dir,
    contributor: "Independent Auditor Two",
    attestation: "https://example.org/attest/p2-two",
    userEntropy: "auditor-two-entropy",
  });
  assert.equal(p2c2.record.index, 2);
  assert.equal(p2c2.record.inputSha256, p2c1.record.outputSha256);

  const p2Final = await phase2Beacon({
    outDir: p2Dir,
    beaconHash: DETERMINISTIC_BEACON_P2,
    beaconSource: "drand quicknet pulse (test vector)",
    iterationsExp: 10,
  });
  assert.equal(p2Final.transcript.status, "finalized");
  assert.equal(p2Final.transcript.contributions.length, 2);
  assert.equal(p2Final.transcript.verificationKey.nPublic, 2);

  // Standalone zero-trust verification
  const verifyRes = await verifyCeremony({ outDir: p2Dir });
  assert.equal(verifyRes.ok, true, `Ceremony verification failed: ${verifyRes.errors.join("; ")}`);
  for (const check of [
    "transcript_digest_valid",
    "contribution_chain_linked",
    "r1cs_digest_match",
    "ptau_digest_match",
    "final_zkey_digest_match",
    "snarkjs_zkey_verify",
    "vkey_matches_final_zkey",
    "vkey_digest_match",
  ]) {
    assert.ok(verifyRes.checks.includes(check), `Missing expected check: ${check}`);
  }

  // Export Apache-2.0 Solidity VK library + Open Record ceremony attestation
  const solOut = join(p2Dir, "ParkedVerifyingKey.sol");
  const attOut = join(p2Dir, "ceremony-attestation.json");
  const exp = exportSolidityVk({
    vkeyPath: p2Final.vkeyPath,
    transcriptPath: join(p2Dir, "transcript.json"),
    circuitId: "parked",
    outSolPath: solOut,
    outAttestationPath: attOut,
    commit: "deadbeef01234567",
  });
  assert.equal(exp.libraryName, "ParkedVerifyingKey");
  assert.ok(exp.soliditySource.includes("// SPDX-License-Identifier: Apache-2.0"));
  assert.ok(exp.soliditySource.includes("library ParkedVerifyingKey"));
  assert.ok(exp.soliditySource.includes(`0x${p2Final.transcript.transcriptDigest}`));
  const vk = p2Final.vkey;
  assert.ok(
    exp.soliditySource.includes(
      `[\n                    ${vk.vk_beta_2[0][1]},\n                    ${vk.vk_beta_2[0][0]}\n                ]`,
    ),
    "Expected EIP-197 G2 [x_im, x_re] coordinate ordering for beta",
  );
  assert.equal(exp.attestation.openRecordEvent.type, "conformance.result");
  assert.equal(exp.attestation.openRecordEvent.body.suite, "ceremony:parked");
  assert.equal(exp.attestation.openRecordEvent.body.passed, true);
  assert.equal(exp.attestation.ceremony.contributorCount, 2);
  assert.equal(exp.attestation.ceremony.transcriptDigest, p2Final.transcript.transcriptDigest);

  // Generate & verify a real Groth16 proof with the ceremony's final .zkey and verification_key.json
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    PARKED_WITNESS_INPUT,
    p2Init.wasmPath,
    p2Final.finalZkeyPath,
  );
  const diskVk = JSON.parse(readFileSync(p2Final.vkeyPath, "utf8"));
  assert.equal(await snarkjs.groth16.verify(diskVk, publicSignals, proof), true);
  assert.equal(await snarkjs.groth16.verify(diskVk, [publicSignals[0], "2"], proof), false);

  // CLI smoke tests
  const cliPath = resolve(CEREMONY_DIR, "src/cli.mjs");
  const cliListOut = execFileSync(process.execPath, [cliPath, "list-circuits"], { encoding: "utf8" });
  assert.equal(JSON.parse(cliListOut).circuits.length, 5);
  const cliSolOut = join(p2Dir, "ParkedVerifyingKeyCli.sol");
  const cliExportOut = execFileSync(
    process.execPath,
    [cliPath, "export-solidity-vk", "--vkey", p2Final.vkeyPath, "--transcript", join(p2Dir, "transcript.json"), "--circuit", "parked", "--out-sol", cliSolOut],
    { encoding: "utf8" },
  );
  assert.equal(JSON.parse(cliExportOut).libraryName, "ParkedVerifyingKey");
  assert.ok(existsSync(cliSolOut));

  // Negative security tests: tamper detection
  // 1. Tampering with transcript.json (changing a contribution hash)
  const tamperTranscriptDir = join(tmpRoot, "tamper-transcript");
  cpSync(p2Dir, tamperTranscriptDir, { recursive: true });
  const tPath = join(tamperTranscriptDir, "transcript.json");
  const tamperedTranscript = JSON.parse(readFileSync(tPath, "utf8"));
  tamperedTranscript.contributions[0].outputSha256 = "f".repeat(64);
  writeFileSync(tPath, JSON.stringify(tamperedTranscript, null, 2) + "\n", "utf8");
  const resTamperTranscript = await verifyCeremony({ outDir: tamperTranscriptDir });
  assert.equal(resTamperTranscript.ok, false);
  assert.ok(resTamperTranscript.errors.some((e) => e.includes("Transcript integrity failure")));

  // 2. Tampering with verification_key.json
  const tamperVkeyDir = join(tmpRoot, "tamper-vkey");
  cpSync(p2Dir, tamperVkeyDir, { recursive: true });
  const vkPath = join(tamperVkeyDir, "verification_key.json");
  const tamperedVk = JSON.parse(readFileSync(vkPath, "utf8"));
  tamperedVk.vk_alpha_1[0] = (BigInt(tamperedVk.vk_alpha_1[0]) + 1n).toString();
  writeFileSync(vkPath, JSON.stringify(tamperedVk, null, 2) + "\n", "utf8");
  const resTamperVkey = await verifyCeremony({ outDir: tamperVkeyDir });
  assert.equal(resTamperVkey.ok, false);
  assert.ok(resTamperVkey.errors.some((e) => e.includes("does not match key exported from final .zkey")));

  // 3. Supplying a mismatched .r1cs file
  const fakeR1csPath = join(tmpRoot, "mismatched.r1cs");
  const mutatedR1cs = Buffer.from(readFileSync(p2Init.r1csPath));
  mutatedR1cs[mutatedR1cs.length - 1] ^= 0xff;
  writeFileSync(fakeR1csPath, mutatedR1cs);
  const resBadR1cs = await verifyCeremony({ outDir: p2Dir, r1csPath: fakeR1csPath });
  assert.equal(resBadR1cs.ok, false);
  assert.ok(resBadR1cs.errors.some((e) => e.includes("R1CS digest mismatch")));
});
