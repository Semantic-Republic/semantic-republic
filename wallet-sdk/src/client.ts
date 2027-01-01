import { Contract, type Signer } from "ethers";
import { generateActionProof } from "./proofs.js";
import { computeActionScope, toBytes32Id } from "./nullifiers.js";
import type { CitizenCredential } from "./identity.js";
import type {
  ActionVoteRequest,
  ActionVoteResult,
  DeploymentManifest,
  EnrollResult,
  EnrollmentSignals,
  FlushBatchResult,
  HeartbeatResult,
  HeartbeatSignals,
} from "./types.js";

const ENROLLMENT_GATE_ABI = [
  "function enroll((uint256 attesterRoot, bytes32 districtId, bytes32 dun, uint256 identityCommitment, uint32 epochMonth) s, bytes proof) external",
  "function flushBatch(bytes32 districtId) external",
  "function isAcceptableAttesterRoot(uint256 r) external view returns (bool)",
  "function isAcceptableEpochMonth(uint32 epochMonth) external view returns (bool)",
];

const DISTRICT_GROUPS_ABI = [
  "function groupOf(bytes32 districtId) external view returns (uint256)",
  "function root(bytes32 districtId) external view returns (uint256)",
  "function isRecentRoot(bytes32 districtId, uint256 r, uint256 window) external view returns (bool)",
];

const HEARTBEAT_GATE_ABI = [
  "function refresh((bytes32 districtId, uint256 enrolledRoot, uint256 revRoot, uint256 oracleKeysRoot, uint256 epoch, uint256 nullifier, uint256 newCommitment) s, bytes proof) external",
  "function currentEpoch() external view returns (uint256)",
  "function activeGroupOf(bytes32 districtId, uint256 epoch) external view returns (uint256)",
  "function heartbeatScope(bytes32 districtId, uint256 epoch) external view returns (uint256)",
  "function nullifierUsed(uint256 scope, uint256 nullifier) external view returns (bool)",
];

const ACTION_NULLIFIERS_ABI = [
  "function domain() external view returns (bytes32)",
  "function scopeOf(bytes32 actionType, bytes32 contextId) external view returns (uint256)",
  "function nullifierUsed(uint256 scope, uint256 nullifier) external view returns (bool)",
  "function act(bytes32 districtId, bytes32 actionType, bytes32 contextId, uint256 message, (uint256 merkleTreeDepth, uint256 merkleTreeRoot, uint256 nullifier, uint256 message, uint256 scope, uint256[8] points) proof) external",
];

const SEMAPHORE_ABI = [
  "function getMerkleTreeRoot(uint256 groupId) external view returns (uint256)",
  "function getMerkleTreeSize(uint256 groupId) external view returns (uint256)",
];

/**
 * Minimal client for submitting citizen enrollment, epochal heartbeats, and
 * scoped civic actions/votes against Semantic Republic contracts.
 */
export class RepublicWalletClient {
  readonly enrollmentGate: Contract;
  readonly districtGroups: Contract;
  readonly heartbeatGate: Contract;
  readonly actionNullifiers: Contract;
  readonly semaphore: Contract;

  constructor(
    private readonly signer: Signer,
    readonly manifest: DeploymentManifest,
  ) {
    this.enrollmentGate = new Contract(manifest.contracts.EnrollmentGate, ENROLLMENT_GATE_ABI, signer);
    this.districtGroups = new Contract(manifest.contracts.DistrictGroups, DISTRICT_GROUPS_ABI, signer);
    this.heartbeatGate = new Contract(manifest.contracts.HeartbeatGate, HEARTBEAT_GATE_ABI, signer);
    this.actionNullifiers = new Contract(manifest.contracts.ActionNullifiers, ACTION_NULLIFIERS_ABI, signer);
    this.semaphore = new Contract(manifest.contracts.Semaphore, SEMAPHORE_ABI, signer);
  }

  /** Submits an enrollment proof to EnrollmentGate.enroll (normally relayed). */
  async enroll(signals: EnrollmentSignals, proof: string): Promise<EnrollResult> {
    const tx = await this.enrollmentGate.enroll(
      {
        attesterRoot: signals.attesterRoot,
        districtId: toBytes32Id(signals.districtId),
        dun: signals.dun,
        identityCommitment: signals.identityCommitment,
        epochMonth: signals.epochMonth,
      },
      proof,
    );
    const receipt = await tx.wait();
    return {
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      districtId: toBytes32Id(signals.districtId),
      epochMonth: signals.epochMonth,
    };
  }

  /** Flushes queued enrollment commitments into the district's Semaphore group. */
  async flushEnrollmentBatch(districtId: string): Promise<FlushBatchResult> {
    const districtHex = toBytes32Id(districtId);
    const tx = await this.enrollmentGate.flushBatch(districtHex);
    const receipt = await tx.wait();
    const newRoot: bigint = await this.districtGroups.root(districtHex);
    return {
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      districtId: districtHex,
      newRoot,
    };
  }

  /** Submits a HeartbeatGate.refresh proof to enter Active[district][epoch]. */
  async submitHeartbeat(signals: HeartbeatSignals, proof: string): Promise<HeartbeatResult> {
    const districtHex = toBytes32Id(signals.districtId);
    const tx = await this.heartbeatGate.refresh(
      {
        districtId: districtHex,
        enrolledRoot: signals.enrolledRoot,
        revRoot: signals.revRoot,
        oracleKeysRoot: signals.oracleKeysRoot,
        epoch: signals.epoch,
        nullifier: signals.nullifier,
        newCommitment: signals.newCommitment,
      },
      proof,
    );
    const receipt = await tx.wait();
    const activeGroupId: bigint = await this.heartbeatGate.activeGroupOf(districtHex, signals.epoch);
    const activeGroupRoot: bigint = await this.semaphore.getMerkleTreeRoot(activeGroupId);
    return {
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      districtId: districtHex,
      epoch: signals.epoch,
      nullifier: signals.nullifier,
      newCommitment: signals.newCommitment,
      activeGroupRoot,
    };
  }

  /**
   * Generates a live Semaphore v4 Groth16 proof for the citizen's credential and
   * submits a scoped civic action/vote to ActionNullifiers.act.
   */
  async vote(
    credential: CitizenCredential,
    groupCommitments: bigint[],
    request: ActionVoteRequest,
  ): Promise<ActionVoteResult> {
    const districtHex = toBytes32Id(request.districtId);
    const domain: string = await this.actionNullifiers.domain();
    const network = await this.signer.provider!.getNetwork();
    const { proof, scope, message, actionTypeHash, contextIdHash } = await generateActionProof({
      identity: credential.semaphoreIdentity,
      groupCommitments,
      domain,
      chainId: network.chainId,
      actionType: request.actionType,
      contextId: request.contextId,
      payload: request.payload,
    });

    const tx = await this.actionNullifiers.act(
      districtHex,
      actionTypeHash,
      contextIdHash,
      message,
      proof,
    );
    const receipt = await tx.wait();
    return {
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      districtId: districtHex,
      actionTypeHash,
      contextIdHash,
      scope,
      nullifier: proof.nullifier,
      message,
    };
  }

  async getDistrictRoot(districtId: string): Promise<bigint> {
    return this.districtGroups.root(toBytes32Id(districtId));
  }

  async isActionNullifierUsed(
    actionType: string,
    contextId: string,
    nullifier: bigint,
  ): Promise<boolean> {
    const domain: string = await this.actionNullifiers.domain();
    const network = await this.signer.provider!.getNetwork();
    const scope = computeActionScope({
      domain,
      chainId: network.chainId,
      actionType,
      contextId,
    });
    return this.actionNullifiers.nullifierUsed(scope, nullifier);
  }
}
