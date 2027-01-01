import { AbiCoder, isHexString, keccak256, id as keccakId, toUtf8Bytes } from "ethers";
import { poseidon2, poseidon4 } from "poseidon-lite";

const coder = AbiCoder.defaultAbiCoder();

/** Domain separation constants matching circuits/heartbeat/src/heartbeat.circom. */
export const REV_DOMAIN = 126934225937782n; // "sr-rev"
export const HB_NULLIFIER_DOMAIN = 495836817506n; // "sr-hb"
export const ORACLE_NOMATCH_DOMAIN = 39284240101195654548494736573484691121000n; // "sr-oracle-nomatch"

/** Default on-chain domain constants matching WalletDemo.s.sol. */
export const DEFAULT_ACTIONS_DOMAIN = keccakId("sr.actions");
export const DEFAULT_HEARTBEAT_DOMAIN = keccakId("sr.heartbeat");

/**
 * Normalizes a bytes32 identifier: if already a 32-byte hex string, returns it as-is;
 * otherwise hashes the UTF-8 label with keccak256.
 */
export function toBytes32Id(labelOrHex: string): string {
  if (!labelOrHex) throw new Error("identifier must be non-empty");
  if (isHexString(labelOrHex, 32)) return labelOrHex;
  return keccakId(labelOrHex);
}

/**
 * Projects a bytes32 district id into the BN254 scalar field by dropping the low byte
 * (shift right 8 bits), matching DistrictGroups.sol and enrollment/heartbeat circuits.
 */
export function districtFieldId(districtIdOrLabel: string): bigint {
  const b32 = toBytes32Id(districtIdOrLabel);
  return BigInt(b32) >> 8n;
}

/**
 * Computes the on-chain ActionNullifiers scope:
 *   uint256(keccak256(abi.encode(domain, chainId, actionType, contextId))) >> 8
 * Matches ActionNullifiers.scopeOf(bytes32 actionType, bytes32 contextId) exactly.
 */
export function computeActionScope(params: {
  domain: string;
  chainId: bigint | number;
  actionType: string;
  contextId: string;
}): bigint {
  const domainHex = toBytes32Id(params.domain);
  const actionTypeHex = toBytes32Id(params.actionType);
  const contextIdHex = toBytes32Id(params.contextId);
  const chainId = BigInt(params.chainId);
  if (chainId <= 0n) throw new Error("chainId must be positive");
  const encoded = coder.encode(
    ["bytes32", "uint256", "bytes32", "bytes32"],
    [domainHex, chainId, actionTypeHex, contextIdHex],
  );
  return BigInt(keccak256(encoded)) >> 8n;
}

/**
 * Hashes an arbitrary action/ballot payload into a 248-bit BN254 scalar field element,
 * bound inside the Semaphore v4 proof to prevent relayer payload substitution.
 */
export function hashActionPayload(payload: string | Uint8Array): bigint {
  const bytes = typeof payload === "string" ? toUtf8Bytes(payload) : payload;
  if (bytes.length === 0) throw new Error("action payload must be non-empty");
  return BigInt(keccak256(bytes)) >> 8n;
}

/**
 * Derives the citizen's revocation tag: Poseidon(2)([identitySecret, REV_DOMAIN]).
 * Matches circuits/heartbeat/src/heartbeat.circom.
 */
export function deriveRevocationTag(identitySecret: bigint): bigint {
  return poseidon2([identitySecret, REV_DOMAIN]);
}

/**
 * Derives the epoch-scoped heartbeat nullifier:
 *   Poseidon(4)([HB_NULLIFIER_DOMAIN, identitySecret, districtField, epoch])
 * Matches circuits/heartbeat/src/heartbeat.circom.
 */
export function deriveHeartbeatNullifier(params: {
  identitySecret: bigint;
  districtId: string;
  epoch: bigint | number;
}): bigint {
  const districtField = districtFieldId(params.districtId);
  return poseidon4([HB_NULLIFIER_DOMAIN, params.identitySecret, districtField, BigInt(params.epoch)]);
}

/**
 * Derives the Death Oracle no-match message hash signed by 2-of-N distinct oracles:
 *   Poseidon(4)([ORACLE_NOMATCH_DOMAIN, revTag, revRoot, epoch])
 */
export function deriveOracleNoMatchMessage(params: {
  revTag: bigint;
  revRoot: bigint;
  epoch: bigint | number;
}): bigint {
  return poseidon4([ORACLE_NOMATCH_DOMAIN, params.revTag, params.revRoot, BigInt(params.epoch)]);
}
