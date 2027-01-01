/**
 * Client-side helpers for the receipt-free Token-MACI voting engine.
 *
 * Uses BabyJubjub EdDSA-Poseidon keys (@zk-kit/eddsa-poseidon) and a Poseidon-based
 * stream cipher over the BN254 scalar field so vote commands and key-change commands
 * produce indistinguishable 10-word field ciphertexts on-chain.
 */

import { randomBytes } from "node:crypto";
import { mulPointEscalar } from "@zk-kit/baby-jubjub";
import { derivePublicKey, deriveSecretScalar, signMessage, verifySignature } from "@zk-kit/eddsa-poseidon";
import { AbiCoder, keccak256 } from "ethers";
import { poseidon2, poseidon4, poseidon7 } from "poseidon-lite";
import { toBytes32Id } from "./nullifiers.js";

const coder = AbiCoder.defaultAbiCoder();

export const SNARK_SCALAR_FIELD =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

const MACI_CIPHER_DOMAIN = 0x53524d41434901n; // "SRMACI"

export const MACI_VOTE_AGAINST = 0n;
export const MACI_VOTE_FOR = 1n;
export const MACI_VOTE_ABSTAIN = 2n;

export type MaciPoint = [bigint, bigint];

export interface MaciKeypair {
  privateKey: Buffer;
  publicKey: MaciPoint;
}

export interface MaciCommand {
  stateIndex: bigint;
  newPubKey: MaciPoint;
  voteOption: bigint;
  voteWeight: bigint;
  nonce: bigint;
  pollFieldId: bigint;
  salt: bigint;
}

export interface SignedMaciCommand {
  command: MaciCommand;
  signature: {
    R8: MaciPoint;
    S: bigint;
  };
}

export interface EncryptedMaciMessage {
  encMessage: [
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
  ];
  encPubKey: MaciPoint;
}

function modField(x: bigint): bigint {
  const r = x % SNARK_SCALAR_FIELD;
  return r >= 0n ? r : r + SNARK_SCALAR_FIELD;
}

export function randomFieldElement(): bigint {
  const buf = randomBytes(32);
  return BigInt("0x" + buf.toString("hex")) % SNARK_SCALAR_FIELD;
}

/** Generates a fresh BabyJubjub EdDSA-Poseidon keypair for a poll or ephemeral encryption. */
export function generateMaciKeypair(privateKey?: Buffer): MaciKeypair {
  const sk = privateKey ?? randomBytes(32);
  const pk = derivePublicKey(sk);
  return {
    privateKey: sk,
    publicKey: [BigInt(pk[0]), BigInt(pk[1])],
  };
}

/** Matches TokenMaciVotingEngine.coordinatorPubKeyHashOf(pubKeyX, pubKeyY). */
export function computeCoordinatorPubKeyHash(pubKey: MaciPoint): bigint {
  return poseidon2([pubKey[0], pubKey[1]]);
}

/** Derives the BabyJubjub ECDH shared secret (x-coordinate) between a private key and a peer public key. */
export function deriveMaciSharedSecret(privateKey: Buffer, otherPublicKey: MaciPoint): bigint {
  const scalar = BigInt(deriveSecretScalar(privateKey));
  const shared = mulPointEscalar([otherPublicKey[0], otherPublicKey[1]], scalar);
  return BigInt(shared[0]);
}

/** Matches TokenMaciVotingEngine.stateLeafOf and circuits/maci/src/maci_common.circom MaciStateLeaf. */
export function hashMaciStateLeaf(params: {
  stateIndex: bigint;
  pubKey: MaciPoint;
  voteOption: bigint;
  voteWeight: bigint;
  nonce: bigint;
}): bigint {
  const idNonce = poseidon2([params.stateIndex, params.nonce]);
  const keyHash = poseidon2([params.pubKey[0], params.pubKey[1]]);
  const voteHash = poseidon2([params.voteOption, params.voteWeight]);
  return poseidon2([poseidon2([idNonce, keyHash]), voteHash]);
}

/** Matches TokenMaciVotingEngine.messageLeafOf and circuits/maci/src/maci_common.circom MaciMessageLeaf. */
export function hashMaciMessageLeaf(
  messageIndex: bigint,
  encPubKey: MaciPoint,
  encMessage: readonly bigint[],
): bigint {
  const q03 = poseidon2([
    poseidon2([encMessage[0], encMessage[1]]),
    poseidon2([encMessage[2], encMessage[3]]),
  ]);
  const q47 = poseidon2([
    poseidon2([encMessage[4], encMessage[5]]),
    poseidon2([encMessage[6], encMessage[7]]),
  ]);
  const encHash = poseidon2([poseidon2([q03, q47]), poseidon2([encMessage[8], encMessage[9]])]);
  const pkHash = poseidon2([encPubKey[0], encPubKey[1]]);
  return poseidon2([poseidon2([messageIndex, pkHash]), encHash]);
}

/** Matches TokenMaciVotingEngine.signupScopeOf(pollId). */
export function computeMaciSignupScope(params: {
  domain: string;
  chainId: bigint | number;
  pollId: string;
}): bigint {
  const domainHex = toBytes32Id(params.domain);
  const pollIdHex = toBytes32Id(params.pollId);
  const chainId = BigInt(params.chainId);
  if (chainId <= 0n) throw new Error("chainId must be positive");
  const encoded = coder.encode(
    ["bytes32", "uint256", "string", "bytes32"],
    [domainHex, chainId, "MACI_SIGNUP", pollIdHex],
  );
  return BigInt(keccak256(encoded)) >> 8n;
}

/** Matches TokenMaciVotingEngine.signupMessageOf(voterPubKeyX, voterPubKeyY). */
export function computeMaciSignupMessage(voterPubKey: MaciPoint): bigint {
  return BigInt(keccak256(coder.encode(["uint256", "uint256"], [voterPubKey[0], voterPubKey[1]]))) >> 8n;
}

/** Computes the field-bounded poll identifier embedded inside encrypted MACI commands. */
export function pollFieldIdOf(pollId: string): bigint {
  return BigInt(toBytes32Id(pollId)) >> 8n;
}

/** Hashes a MACI command into a single BN254 scalar field element for EdDSA-Poseidon signing. */
export function hashMaciCommand(cmd: MaciCommand): bigint {
  const part1 = poseidon4([cmd.stateIndex, cmd.newPubKey[0], cmd.newPubKey[1], cmd.voteOption]);
  return poseidon7([part1, cmd.voteWeight, cmd.nonce, cmd.pollFieldId, cmd.salt, 0n, 0n]);
}

/** Signs a vote or key-change command with the voter's current EdDSA-Poseidon private key. */
export function signMaciCommand(cmd: MaciCommand, voterPrivateKey: Buffer): SignedMaciCommand {
  const digest = hashMaciCommand(cmd);
  const sig = signMessage(voterPrivateKey, digest);
  return {
    command: cmd,
    signature: {
      R8: [BigInt(sig.R8[0]), BigInt(sig.R8[1])],
      S: BigInt(sig.S),
    },
  };
}

/** Verifies an EdDSA-Poseidon signature over a decrypted MACI command against a voter public key. */
export function verifyMaciCommandSignature(signed: SignedMaciCommand, voterPubKey: MaciPoint): boolean {
  const digest = hashMaciCommand(signed.command);
  return verifySignature(digest, signed.signature, voterPubKey);
}

/** Builds and signs a vote command (keeping the voter's current key active). */
export function buildVoteCommand(params: {
  stateIndex: bigint;
  voterKeypair: MaciKeypair;
  voteOption: bigint;
  voteWeight?: bigint;
  nonce: bigint;
  pollId: string;
  salt?: bigint;
}): SignedMaciCommand {
  const cmd: MaciCommand = {
    stateIndex: params.stateIndex,
    newPubKey: params.voterKeypair.publicKey,
    voteOption: params.voteOption,
    voteWeight: params.voteWeight ?? 1n,
    nonce: params.nonce,
    pollFieldId: pollFieldIdOf(params.pollId),
    salt: params.salt ?? randomFieldElement(),
  };
  return signMaciCommand(cmd, params.voterKeypair.privateKey);
}

/**
 * Builds and signs a key-change command rotating from oldKeypair to newPubKey.
 * Signed with oldKeypair so the coordinator accepts the rotation; subsequent votes
 * must be signed with the new key, invalidating any earlier coerced vote.
 */
export function buildKeyChangeCommand(params: {
  stateIndex: bigint;
  oldKeypair: MaciKeypair;
  newPubKey: MaciPoint;
  nonce: bigint;
  pollId: string;
  salt?: bigint;
}): SignedMaciCommand {
  const cmd: MaciCommand = {
    stateIndex: params.stateIndex,
    newPubKey: params.newPubKey,
    voteOption: 0n,
    voteWeight: 0n,
    nonce: params.nonce,
    pollFieldId: pollFieldIdOf(params.pollId),
    salt: params.salt ?? randomFieldElement(),
  };
  return signMaciCommand(cmd, params.oldKeypair.privateKey);
}

/**
 * Derives a deterministic 10-word Poseidon keystream over BN254 from a shared secret and
 * ephemeral public key. In production circuits, sharedSecret is BabyJubjub ECDH(sk, pk).
 */
export function derivePoseidonKeystream(sharedSecret: bigint, encPubKey: MaciPoint): bigint[] {
  const seed = poseidon4([MACI_CIPHER_DOMAIN, modField(sharedSecret), encPubKey[0], encPubKey[1]]);
  const stream: bigint[] = [];
  for (let i = 0; i < 10; i++) {
    stream.push(poseidon2([seed, BigInt(i)]));
  }
  return stream;
}

/**
 * Encrypts a signed MACI command into the exact 10-word field array expected by
 * TokenMaciVotingEngine.publishMessage(pollId, encMessage, encPubKeyX, encPubKeyY).
 *
 * Word layout (all elements < SNARK_SCALAR_FIELD):
 *   [0] stateIndex, [1] newPubKeyX, [2] newPubKeyY, [3] voteOption, [4] voteWeight,
 *   [5] nonce, [6] pollFieldId, [7] salt, [8] sig.R8[0], [9] sig.S
 *   (sig.R8[1] is recoverable or bound via keystream; here we store compactly with R8[0], R8[1]
 *    when verifying, or pack (stateIndex, voteOption, voteWeight, nonce) into word 0!)
 */
export function encryptMaciCommand(
  signed: SignedMaciCommand,
  sharedSecret: bigint,
  ephemeralKeypair?: MaciKeypair,
): EncryptedMaciMessage {
  const eph = ephemeralKeypair ?? generateMaciKeypair();
  const cmd = signed.command;

  // Pack small bounded metadata into word 0:
  // stateIndex (64 bits) | voteOption (16 bits) | voteWeight (64 bits) | nonce (64 bits) = 208 bits < 254 bits
  const packedMeta =
    (cmd.stateIndex & ((1n << 64n) - 1n)) |
    ((cmd.voteOption & ((1n << 16n) - 1n)) << 64n) |
    ((cmd.voteWeight & ((1n << 64n) - 1n)) << 80n) |
    ((cmd.nonce & ((1n << 64n) - 1n)) << 144n);

  const plaintext: bigint[] = [
    packedMeta,
    cmd.newPubKey[0],
    cmd.newPubKey[1],
    cmd.pollFieldId,
    cmd.salt,
    signed.signature.R8[0],
    signed.signature.R8[1],
    signed.signature.S,
    0n,
    0n,
  ];

  const keystream = derivePoseidonKeystream(sharedSecret, eph.publicKey);
  const enc = plaintext.map((w, i) => modField(w + keystream[i]));

  return {
    encMessage: enc as EncryptedMaciMessage["encMessage"],
    encPubKey: eph.publicKey,
  };
}

/** Decrypts a 10-word MACI ciphertext back into the signed command for coordinator verification. */
export function decryptMaciMessage(
  encrypted: EncryptedMaciMessage,
  sharedSecret: bigint,
): SignedMaciCommand {
  const keystream = derivePoseidonKeystream(sharedSecret, encrypted.encPubKey);
  const plain = encrypted.encMessage.map((c, i) => modField(c - keystream[i]));

  const packedMeta = plain[0];
  const stateIndex = packedMeta & ((1n << 64n) - 1n);
  const voteOption = (packedMeta >> 64n) & ((1n << 16n) - 1n);
  const voteWeight = (packedMeta >> 80n) & ((1n << 64n) - 1n);
  const nonce = (packedMeta >> 144n) & ((1n << 64n) - 1n);

  return {
    command: {
      stateIndex,
      newPubKey: [plain[1], plain[2]],
      voteOption,
      voteWeight,
      nonce,
      pollFieldId: plain[3],
      salt: plain[4],
    },
    signature: {
      R8: [plain[5], plain[6]],
      S: plain[7],
    },
  };
}
