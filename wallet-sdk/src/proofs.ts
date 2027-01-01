import { readFile } from "node:fs/promises";
import { Group } from "@semaphore-protocol/group";
import { Identity } from "@semaphore-protocol/identity";
import { generateProof, verifyProof } from "@semaphore-protocol/proof";
import { AbiCoder } from "ethers";
import * as snarkjs from "snarkjs";
import {
  computeActionScope,
  districtFieldId,
  hashActionPayload,
  toBytes32Id,
} from "./nullifiers.js";
import type {
  ActionProof,
  CircuitArtifacts,
  EnrollmentSignals,
  Groth16ProofPoints,
  HeartbeatSignals,
} from "./types.js";

const coder = AbiCoder.defaultAbiCoder();

/**
 * ABI-encodes BN254 Groth16 proof points (a, b, c) for Groth16EnrollmentVerifier
 * and Groth16HeartbeatVerifier (matching Groth16BN254.sol).
 */
export function encodeGroth16Proof(points: Groth16ProofPoints): string {
  return coder.encode(
    ["uint256[2]", "uint256[2][2]", "uint256[2]"],
    [
      [BigInt(points.a[0]), BigInt(points.a[1])],
      [
        [BigInt(points.b[0][0]), BigInt(points.b[0][1])],
        [BigInt(points.b[1][0]), BigInt(points.b[1][1])],
      ],
      [BigInt(points.c[0]), BigInt(points.c[1])],
    ],
  );
}

/**
 * Converts a snarkjs Groth16 proof object into EIP-197 Solidity verifier ordering
 * (swapping the inner G2 coordinates on pi_b).
 */
export function snarkjsProofToPoints(proof: {
  pi_a: string[];
  pi_b: string[][];
  pi_c: string[];
}): Groth16ProofPoints {
  return {
    a: [proof.pi_a[0], proof.pi_a[1]],
    b: [
      [proof.pi_b[0][1], proof.pi_b[0][0]],
      [proof.pi_b[1][1], proof.pi_b[1][0]],
    ],
    c: [proof.pi_c[0], proof.pi_c[1]],
  };
}

/** Witness inputs for circuits/enrollment/src/enrollment.circom. */
export interface EnrollmentWitnessInput {
  attesterRoot: bigint;
  districtId: string; // bytes32 or label
  dun: bigint;
  identityCommitment: bigint;
  epochMonth: number;
  attesterAx: bigint;
  attesterAy: bigint;
  pqKeyHash: bigint;
  sigR8x: bigint;
  sigR8y: bigint;
  sigS: bigint;
  keyDepth: number;
  keyIndex: number;
  keySiblings: bigint[];
  identitySecret: bigint;
}

const ENROLLMENT_MAX_DEPTH = 10;

/**
 * Generates a real BN254 Groth16 enrollment proof using snarkjs and locally built
 * circuit artifacts (.wasm and .zkey). Checked-in keys are dev-only Powers of Tau.
 */
export async function proveEnrollment(
  input: EnrollmentWitnessInput,
  artifacts: CircuitArtifacts,
): Promise<{ signals: EnrollmentSignals; proof: string; points: Groth16ProofPoints }> {
  const districtHex = toBytes32Id(input.districtId);
  const siblings = [
    ...input.keySiblings,
    ...Array(Math.max(0, ENROLLMENT_MAX_DEPTH - input.keySiblings.length)).fill(0n),
  ];
  const circuitInput = {
    attesterRoot: input.attesterRoot,
    districtId: districtFieldId(districtHex),
    dun: input.dun,
    identityCommitment: input.identityCommitment,
    epochMonth: BigInt(input.epochMonth),
    attesterAx: input.attesterAx,
    attesterAy: input.attesterAy,
    pqKeyHash: input.pqKeyHash,
    sigR8x: input.sigR8x,
    sigR8y: input.sigR8y,
    sigS: input.sigS,
    keyDepth: input.keyDepth,
    keyIndex: input.keyIndex,
    keySiblings: siblings,
    identitySecret: input.identitySecret,
  };
  const { proof } = await snarkjs.groth16.fullProve(
    circuitInput,
    artifacts.wasmPath,
    artifacts.zkeyPath,
  );
  const points = snarkjsProofToPoints(proof as { pi_a: string[]; pi_b: string[][]; pi_c: string[] });
  const dunHex = "0x" + input.dun.toString(16).padStart(64, "0");
  return {
    signals: {
      attesterRoot: input.attesterRoot,
      districtId: districtHex,
      dun: dunHex,
      identityCommitment: input.identityCommitment,
      epochMonth: input.epochMonth,
    },
    points,
    proof: encodeGroth16Proof(points),
  };
}

/** Witness inputs for circuits/heartbeat/src/heartbeat.circom. */
export interface HeartbeatWitnessInput {
  districtId: string;
  enrolledRoot: bigint;
  revRoot: bigint;
  oracleKeysRoot: bigint;
  epoch: bigint;
  nullifier: bigint;
  newCommitment: bigint;
  identitySecret: bigint;
  enrolledDepth: number;
  enrolledIndex: number;
  enrolledSiblings: bigint[];
  oracle1Ax: bigint;
  oracle1Ay: bigint;
  oracle1S: bigint;
  oracle1R8x: bigint;
  oracle1R8y: bigint;
  oracle1Depth: number;
  oracle1Index: number;
  oracle1Siblings: bigint[];
  oracle2Ax: bigint;
  oracle2Ay: bigint;
  oracle2S: bigint;
  oracle2R8x: bigint;
  oracle2R8y: bigint;
  oracle2Depth: number;
  oracle2Index: number;
  oracle2Siblings: bigint[];
  newIdentitySecret: bigint;
}

const ENROLLED_MAX_DEPTH = 20;
const ORACLE_MAX_DEPTH = 10;

/**
 * Generates a real BN254 Groth16 heartbeat proof using snarkjs and locally built
 * circuit artifacts (.wasm and .zkey). Checked-in keys are dev-only Powers of Tau.
 */
export async function proveHeartbeat(
  input: HeartbeatWitnessInput,
  artifacts: CircuitArtifacts,
): Promise<{ signals: HeartbeatSignals; proof: string; points: Groth16ProofPoints }> {
  const districtHex = toBytes32Id(input.districtId);
  const pad = (arr: bigint[], len: number) => [...arr, ...Array(Math.max(0, len - arr.length)).fill(0n)];
  const circuitInput = {
    districtId: districtFieldId(districtHex),
    enrolledRoot: input.enrolledRoot,
    revRoot: input.revRoot,
    oracleKeysRoot: input.oracleKeysRoot,
    epoch: input.epoch,
    nullifier: input.nullifier,
    newCommitment: input.newCommitment,
    identitySecret: input.identitySecret,
    enrolledDepth: input.enrolledDepth,
    enrolledIndex: input.enrolledIndex,
    enrolledSiblings: pad(input.enrolledSiblings, ENROLLED_MAX_DEPTH),
    oracle1Ax: input.oracle1Ax,
    oracle1Ay: input.oracle1Ay,
    oracle1S: input.oracle1S,
    oracle1R8x: input.oracle1R8x,
    oracle1R8y: input.oracle1R8y,
    oracle1Depth: input.oracle1Depth,
    oracle1Index: input.oracle1Index,
    oracle1Siblings: pad(input.oracle1Siblings, ORACLE_MAX_DEPTH),
    oracle2Ax: input.oracle2Ax,
    oracle2Ay: input.oracle2Ay,
    oracle2S: input.oracle2S,
    oracle2R8x: input.oracle2R8x,
    oracle2R8y: input.oracle2R8y,
    oracle2Depth: input.oracle2Depth,
    oracle2Index: input.oracle2Index,
    oracle2Siblings: pad(input.oracle2Siblings, ORACLE_MAX_DEPTH),
    newIdentitySecret: input.newIdentitySecret,
  };
  const { proof } = await snarkjs.groth16.fullProve(
    circuitInput,
    artifacts.wasmPath,
    artifacts.zkeyPath,
  );
  const points = snarkjsProofToPoints(proof as { pi_a: string[]; pi_b: string[][]; pi_c: string[] });
  return {
    signals: {
      districtId: districtHex,
      enrolledRoot: input.enrolledRoot,
      revRoot: input.revRoot,
      oracleKeysRoot: input.oracleKeysRoot,
      epoch: input.epoch,
      nullifier: input.nullifier,
      newCommitment: input.newCommitment,
    },
    points,
    proof: encodeGroth16Proof(points),
  };
}

/**
 * Loads a dev Powers of Tau enrollment proof fixture from contracts/test/fixtures/enrollment.json.
 * For local development and testing against the checked-in dev EnrollmentGroth16Verifier only.
 */
export async function loadEnrollmentFixture(
  fixturePath: string,
  entryName: "citizenA" | "citizenB" | "citizenBSameDun" | "citizenBAfterSuspendA",
  districtId = "district-1",
  epochMonth = 202610,
): Promise<{ signals: EnrollmentSignals; proof: string; points: Groth16ProofPoints }> {
  const raw = JSON.parse(await readFile(fixturePath, "utf8")) as Record<string, any>;
  const entry = raw[entryName];
  if (!entry) throw new Error(`enrollment fixture entry "${entryName}" not found`);
  const points: Groth16ProofPoints = { a: entry.a, b: entry.b, c: entry.c };
  const dunHex = "0x" + BigInt(entry.dun).toString(16).padStart(64, "0");
  return {
    signals: {
      attesterRoot: BigInt(raw.attesterRoot),
      districtId: toBytes32Id(districtId),
      dun: dunHex,
      identityCommitment: BigInt(entry.commitment),
      epochMonth,
    },
    points,
    proof: encodeGroth16Proof(points),
  };
}

/**
 * Loads a dev Powers of Tau heartbeat proof fixture from contracts/test/fixtures/heartbeat.json.
 * For local development and testing against the checked-in dev HeartbeatGroth16Verifier only.
 */
export async function loadHeartbeatFixture(
  fixturePath: string,
  entryName: "citizenAEpoch0" | "citizenBEpoch0" | "citizenAEpoch1" | "citizenAEpoch0WithRev",
  districtId = "district-1",
): Promise<{
  signals: HeartbeatSignals;
  proof: string;
  points: Groth16ProofPoints;
  enrolledCommitments: bigint[];
}> {
  const raw = JSON.parse(await readFile(fixturePath, "utf8")) as Record<string, any>;
  const entry = raw[entryName];
  if (!entry) throw new Error(`heartbeat fixture entry "${entryName}" not found`);
  const points: Groth16ProofPoints = { a: entry.a, b: entry.b, c: entry.c };
  return {
    signals: {
      districtId: toBytes32Id(districtId),
      enrolledRoot: BigInt(raw.enrolledRoot),
      revRoot: BigInt(entry.revRoot),
      oracleKeysRoot: BigInt(raw.oracleKeysRoot),
      epoch: BigInt(entry.epoch),
      nullifier: BigInt(entry.nullifier),
      newCommitment: BigInt(entry.newCommitment),
    },
    points,
    proof: encodeGroth16Proof(points),
    enrolledCommitments: (raw.enrolledCommitments as string[]).map((x) => BigInt(x)),
  };
}

/**
 * Generates a live Semaphore v4 Groth16 proof for ActionNullifiers.act.
 * Binds the citizen's membership in the district group, the action scope
 * (domain, chainId, actionType, contextId), and the hashed ballot/action payload.
 */
export async function generateActionProof(params: {
  identity: Identity;
  groupCommitments: bigint[];
  domain: string;
  chainId: bigint | number;
  actionType: string;
  contextId: string;
  payload: string | Uint8Array;
}): Promise<{
  proof: ActionProof;
  scope: bigint;
  message: bigint;
  actionTypeHash: string;
  contextIdHash: string;
}> {
  const actionTypeHash = toBytes32Id(params.actionType);
  const contextIdHash = toBytes32Id(params.contextId);
  const scope = computeActionScope({
    domain: params.domain,
    chainId: params.chainId,
    actionType: actionTypeHash,
    contextId: contextIdHash,
  });
  const message = hashActionPayload(params.payload);
  const group = new Group(params.groupCommitments);
  const sp = await generateProof(params.identity, group, message, scope);
  const proof: ActionProof = {
    merkleTreeDepth: sp.merkleTreeDepth,
    merkleTreeRoot: BigInt(sp.merkleTreeRoot),
    nullifier: BigInt(sp.nullifier),
    message: BigInt(sp.message),
    scope: BigInt(sp.scope),
    points: sp.points.map((x: string) => BigInt(x)) as ActionProof["points"],
  };
  return { proof, scope, message, actionTypeHash, contextIdHash };
}

/** Off-chain verification helper for a Semaphore v4 ActionProof. */
export async function verifyActionProofOffchain(proof: ActionProof): Promise<boolean> {
  return verifyProof({
    merkleTreeDepth: proof.merkleTreeDepth,
    merkleTreeRoot: proof.merkleTreeRoot.toString(),
    nullifier: proof.nullifier.toString(),
    message: proof.message.toString(),
    scope: proof.scope.toString(),
    points: proof.points.map((x) => x.toString()) as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ],
  });
}
