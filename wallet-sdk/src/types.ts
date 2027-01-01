/**
 * Public-safe view of a citizen credential. Safe to display, log, or share
 * with a relayer when submitting enrollment or checking group membership.
 * Never contains the identity secret scalar or private key material.
 */
export interface PublicCredentialView {
  id: string;
  label?: string;
  commitment: string;
  districtId?: string;
  createdAt: string;
  epochCommitments: Record<string, string>;
}

/**
 * Serialized secret credential record for local device storage only.
 * Must never be transmitted to any server, relayer, or Open Record endpoint.
 */
export interface SerializedCredentialRecord {
  id: string;
  label?: string;
  /** Base64-encoded Semaphore v4 identity private key (local secret). */
  exportedPrivateKey: string;
  /** Public Poseidon2(Ax, Ay) identity commitment as a decimal string. */
  commitment: string;
  districtId?: string;
  createdAt: string;
  /** Epoch-specific fresh active identities (epoch -> exportedPrivateKey). */
  epochSecrets: Record<string, string>;
  /** Epoch-specific public commitments (epoch -> decimal string). */
  epochCommitments: Record<string, string>;
}

/** Pluggable persistence backend for citizen credentials. */
export interface CredentialStorage {
  get(id: string): Promise<SerializedCredentialRecord | null>;
  set(record: SerializedCredentialRecord): Promise<void>;
  delete(id: string): Promise<boolean>;
  list(): Promise<SerializedCredentialRecord[]>;
}

/** BN254 Groth16 proof points in EIP-197 Solidity verifier ordering. */
export interface Groth16ProofPoints {
  a: [string, string];
  b: [[string, string], [string, string]];
  c: [string, string];
}

/** Paths to locally built circom/snarkjs proving artifacts (dev or ceremony). */
export interface CircuitArtifacts {
  wasmPath: string;
  zkeyPath: string;
}

/** Matches IEnrollmentVerifier.EnrollmentSignals in contracts/src/interfaces/IEnrollmentVerifier.sol. */
export interface EnrollmentSignals {
  attesterRoot: bigint;
  districtId: string; // bytes32 hex
  dun: string; // bytes32 hex
  identityCommitment: bigint;
  epochMonth: number; // YYYYMM uint32
}

/** Matches IHeartbeatVerifier.HeartbeatSignals in contracts/src/interfaces/IHeartbeatVerifier.sol. */
export interface HeartbeatSignals {
  districtId: string; // bytes32 hex
  enrolledRoot: bigint;
  revRoot: bigint;
  oracleKeysRoot: bigint;
  epoch: bigint;
  nullifier: bigint;
  newCommitment: bigint;
}

/** Matches ISemaphore.SemaphoreProof expected by ActionNullifiers.act. */
export interface ActionProof {
  merkleTreeDepth: number;
  merkleTreeRoot: bigint;
  nullifier: bigint;
  message: bigint;
  scope: bigint;
  points: [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint];
}

/** Deployed contract addresses produced by WalletDemo.s.sol / LocalDemo.s.sol. */
export interface DeploymentManifest {
  chainId: number;
  fromBlock: number;
  districtId?: string;
  actionsDomain?: string;
  contracts: {
    Semaphore: string;
    AttesterRegistry: string;
    UniquenessSet: string;
    DistrictGroups: string;
    EnrollmentGate: string;
    RevocationRegistry: string;
    HeartbeatGate: string;
    ActionNullifiers: string;
    [name: string]: string;
  };
}

export interface EnrollResult {
  txHash: string;
  blockNumber: number;
  districtId: string;
  epochMonth: number;
}

export interface FlushBatchResult {
  txHash: string;
  blockNumber: number;
  districtId: string;
  newRoot: bigint;
}

export interface HeartbeatResult {
  txHash: string;
  blockNumber: number;
  districtId: string;
  epoch: bigint;
  nullifier: bigint;
  newCommitment: bigint;
  activeGroupRoot: bigint;
}

export interface ActionVoteRequest {
  districtId: string;
  actionType: string; // human label or bytes32 hex
  contextId: string; // human label or bytes32 hex
  payload: string | Uint8Array;
}

export interface ActionVoteResult {
  txHash: string;
  blockNumber: number;
  districtId: string;
  actionTypeHash: string;
  contextIdHash: string;
  scope: bigint;
  nullifier: bigint;
  message: bigint;
}
