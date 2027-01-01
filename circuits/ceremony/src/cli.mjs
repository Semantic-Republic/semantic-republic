#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Command-line interface for the Semantic Republic Powers of Tau and Phase-2 Groth16 ceremony harness.
import { parseArgs } from "node:util";
import { createSnarkLogger, terminateCurves } from "./crypto.mjs";
import { exportSolidityVk } from "./export.mjs";
import { listCircuits, loadManifest } from "./manifest.mjs";
import { phase1Beacon, phase1Contribute, phase1Init, phase1Verify } from "./phase1.mjs";
import { phase2Beacon, phase2Contribute, phase2Init } from "./phase2.mjs";
import { verifyCeremony } from "./verify.mjs";

const USAGE = `Semantic Republic Powers of Tau & Phase-2 Groth16 Ceremony Harness

Usage:
  sr-ceremony <command> [options]

Commands:
  list-circuits         List all BN254 Circom circuits and PPOT power requirements
  phase1-init           Initialize a fresh Phase-1 Powers of Tau accumulator
  phase1-contribute     Add an independent Phase-1 contribution and verify it
  phase1-beacon         Apply a public randomness beacon and prepare Phase-2 .ptau
  phase1-verify         Verify a Phase-1 .ptau file (and optional transcript / SHA-256 pin)
  phase2-init           Initialize Phase-2 .zkey and transcript.json for a circuit
  phase2-contribute     Add an independent Phase-2 contribution and verify immediately
  phase2-beacon         Apply a public randomness beacon, export vkey, and lock transcript
  verify                Zero-trust verification of r1cs, ptau, final zkey, vkey, and transcript
  export-solidity-vk    Export Apache-2.0 Groth16BN254 Solidity VK library + Open Record attestation

Common options:
  --out-dir <dir>             Ceremony working/output directory
  --circuit <id>              Circuit ID (enrollment | heartbeat | parked | maci_process_messages | maci_tally)
  --power <n>                 Phase-1 power of two (4..28)
  --ptau <path>               Path to Phase-1 .ptau file
  --expected-ptau-sha256 <h>  Expected SHA-256 hex digest of the input .ptau file
  --r1cs <path>               Path to compiled .r1cs file
  --compile                   Compile the circuit with circom before phase2-init
  --contributor <name>        Contributor identifier for transcript metadata
  --attestation <text>        Optional public attestation URL or note
  --entropy <text>            Optional extra entropy mixed with OS CSPRNG
  --beacon-hash <hex>         Public randomness beacon hex value (e.g. Ethereum block hash or drand pulse)
  --beacon-source <text>      Description of the public beacon source
  --iterations-exp <n>        Beacon squaring iterations exponent (default: 10)
  --vkey <path>               Path to verification_key.json
  --zkey <path>               Path to final .zkey file
  --transcript <path>         Path to transcript.json
  --library-name <name>       Solidity library name for export-solidity-vk
  --out-sol <path>            Output path for exported Solidity verifying-key library
  --out-attestation <path>    Output path for Open Record ceremony attestation JSON
  --commit <sha>              Source git commit hash for Open Record attestation
  --verbose                   Print verbose snarkjs progress logs
  --help                      Show this help message
`;

function parseCliArgs(argv) {
  const [command, ...rest] = argv;
  const { values } = parseArgs({
    args: rest,
    strict: true,
    options: {
      "out-dir": { type: "string" },
      circuit: { type: "string" },
      power: { type: "string" },
      ptau: { type: "string" },
      "in-ptau": { type: "string" },
      "out-ptau": { type: "string" },
      "prepared-out-ptau": { type: "string" },
      "expected-ptau-sha256": { type: "string" },
      r1cs: { type: "string" },
      compile: { type: "boolean", default: false },
      contributor: { type: "string" },
      attestation: { type: "string" },
      entropy: { type: "string" },
      "beacon-hash": { type: "string" },
      "beacon-source": { type: "string" },
      "iterations-exp": { type: "string" },
      name: { type: "string" },
      vkey: { type: "string" },
      zkey: { type: "string" },
      transcript: { type: "string" },
      "library-name": { type: "string" },
      "out-sol": { type: "string" },
      "out-attestation": { type: "string" },
      commit: { type: "string" },
      "groth16-import": { type: "string" },
      "no-prepare-phase2": { type: "boolean", default: false },
      "skip-ptau-verify": { type: "boolean", default: false },
      "allow-zero-contributions": { type: "boolean", default: false },
      verbose: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  return { command, values };
}

async function run() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h") {
    console.log(USAGE);
    return;
  }

  const { command, values } = parseCliArgs(argv);
  if (values.help) {
    console.log(USAGE);
    return;
  }

  const logger = createSnarkLogger({ verbose: values.verbose });

  switch (command) {
    case "list-circuits": {
      const manifest = loadManifest();
      console.log(JSON.stringify({ ppot: manifest.ppot, circuits: listCircuits() }, null, 2));
      break;
    }
    case "phase1-init": {
      const res = await phase1Init({
        power: Number(values.power),
        outDir: values["out-dir"],
        logger,
      });
      console.log(JSON.stringify({ ptauPath: res.ptauPath, transcriptPath: res.transcriptPath, initialPtau: res.transcript.initialPtau }, null, 2));
      break;
    }
    case "phase1-contribute": {
      const res = await phase1Contribute({
        outDir: values["out-dir"],
        inPtau: values["in-ptau"],
        outPtau: values["out-ptau"],
        transcriptPath: values.transcript,
        contributor: values.contributor,
        attestation: values.attestation,
        userEntropy: values.entropy,
        logger,
      });
      console.log(JSON.stringify({ ptauPath: res.ptauPath, record: res.record }, null, 2));
      break;
    }
    case "phase1-beacon": {
      const res = await phase1Beacon({
        outDir: values["out-dir"],
        inPtau: values["in-ptau"],
        outPtau: values["out-ptau"],
        preparedOutPtau: values["prepared-out-ptau"],
        transcriptPath: values.transcript,
        beaconHash: values["beacon-hash"],
        beaconSource: values["beacon-source"],
        iterationsExp: values["iterations-exp"] ? Number(values["iterations-exp"]) : 10,
        name: values.name,
        preparePhase2: !values["no-prepare-phase2"],
        allowZeroContributions: values["allow-zero-contributions"],
        logger,
      });
      console.log(JSON.stringify({ beaconPtauPath: res.beaconPtauPath, finalPtauPath: res.finalPtauPath, finalPtau: res.transcript?.finalPtau }, null, 2));
      break;
    }
    case "phase1-verify": {
      const res = await phase1Verify({
        ptauPath: values.ptau,
        transcriptPath: values.transcript,
        expectedSha256: values["expected-ptau-sha256"],
        logger,
      });
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) process.exitCode = 1;
      break;
    }
    case "phase2-init": {
      const res = await phase2Init({
        circuitId: values.circuit,
        r1csPath: values.r1cs,
        ptauPath: values.ptau,
        outDir: values["out-dir"],
        compile: values.compile,
        expectedPtauSha256: values["expected-ptau-sha256"],
        skipPtauVerify: values["skip-ptau-verify"],
        logger,
      });
      console.log(JSON.stringify({ r1csPath: res.r1csPath, zkeyPath: res.zkeyPath, transcriptPath: res.transcriptPath, r1cs: res.transcript.r1cs }, null, 2));
      break;
    }
    case "phase2-contribute": {
      const res = await phase2Contribute({
        outDir: values["out-dir"],
        contributor: values.contributor,
        attestation: values.attestation,
        userEntropy: values.entropy,
        logger,
      });
      console.log(JSON.stringify({ zkeyPath: res.zkeyPath, record: res.record }, null, 2));
      break;
    }
    case "phase2-beacon": {
      const res = await phase2Beacon({
        outDir: values["out-dir"],
        beaconHash: values["beacon-hash"],
        beaconSource: values["beacon-source"],
        iterationsExp: values["iterations-exp"] ? Number(values["iterations-exp"]) : 10,
        name: values.name,
        allowZeroContributions: values["allow-zero-contributions"],
        logger,
      });
      console.log(JSON.stringify({ finalZkeyPath: res.finalZkeyPath, vkeyPath: res.vkeyPath, verificationKey: res.transcript.verificationKey, transcriptDigest: res.transcript.transcriptDigest }, null, 2));
      break;
    }
    case "verify": {
      const res = await verifyCeremony({
        outDir: values["out-dir"],
        r1csPath: values.r1cs,
        ptauPath: values.ptau,
        zkeyPath: values.zkey,
        vkeyPath: values.vkey,
        transcriptPath: values.transcript,
        logger,
      });
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) process.exitCode = 1;
      break;
    }
    case "export-solidity-vk": {
      const res = exportSolidityVk({
        vkeyPath: values.vkey,
        transcriptPath: values.transcript,
        circuitId: values.circuit,
        libraryName: values["library-name"],
        outSolPath: values["out-sol"],
        outAttestationPath: values["out-attestation"],
        commit: values.commit,
        groth16ImportPath: values["groth16-import"],
      });
      console.log(JSON.stringify({ libraryName: res.libraryName, outSolPath: res.outSolPath, outAttestationPath: res.outAttestationPath, attestation: res.attestation }, null, 2));
      break;
    }
    default:
      console.error(`Unknown command: ${command}\n`);
      console.log(USAGE);
      process.exitCode = 1;
  }
}

run()
  .catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await terminateCurves();
  });
