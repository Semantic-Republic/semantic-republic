// Anvil bridge: reads events emitted by the local Republic contracts over JSON-RPC and maps them to
// canonical Open Record entries. Uses fetch and the pure-JavaScript keccak-256 from @noble/hashes.
//
// Privacy rules applied here (Open Record spec §1 goal 6: no individual Freeholder data, ever):
// - identity commitments, nullifiers, park tags, revocation tags and attester key commitments are never
//   copied into the Record, even when a contract event carries one;
// - ActionNullifiers.ActionRecorded is not ingested, because its only content is a nullifier and a message;
// - Semaphore group events (which list inserted commitments) are not ingested;
// - roots, counts, bands, district ids, office (POA) records and governance references are public and kept.
import { readFile } from "node:fs/promises";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { CivicEvent } from "./core.js";
import { RecordLog, publishBody } from "./log.js";
import { makeSigner } from "./sig.js";
import { testSigningKeys } from "./testkeys.js";
import { KEY_PUBLISH } from "./keyhistory.js";

export type AbiType = "uint256" | "uint64" | "uint32" | "uint8" | "bytes32" | "address" | "bool" | "string";

export interface EventParam { name: string; type: AbiType; indexed?: boolean }

/** A decoded value. Integers are decimal strings so 256-bit values survive JSON without rounding. */
export type DecodedValue = string | boolean;

export interface EventSpec {
  contract: string;
  event: string;
  signature: string;
  params: EventParam[];
  /** Open Record entry type. */
  type: string;
  /** Builds the public fields of the entry body from the decoded event. */
  fields: (v: Record<string, DecodedValue>) => Record<string, unknown>;
  subject?: (v: Record<string, DecodedValue>) => { kind: string; id: string } | undefined;
  actor?: (v: Record<string, DecodedValue>) => { kind: string; id: string };
}

export interface RpcLog {
  address: string;
  topics: string[];
  data: string;
  blockNumber: string;
  blockHash: string;
  transactionHash: string;
  transactionIndex: string;
  logIndex: string;
  removed?: boolean;
}

export interface DecodedEvent {
  spec: EventSpec;
  values: Record<string, DecodedValue>;
  log: RpcLog;
}

const hex = (b: Uint8Array) => "0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export function eventTopic(signature: string): string {
  return hex(keccak_256(new TextEncoder().encode(signature)));
}

const p = (name: string, type: AbiType, indexed = false): EventParam => ({ name, type, indexed });
const district = (v: Record<string, DecodedValue>) => ({ kind: "district", id: String(v.districtId) });
const office = (v: Record<string, DecodedValue>) => ({ kind: "office", id: `poa:${String(v.poaId)}` });
const pick = (v: Record<string, DecodedValue>, ...names: string[]) =>
  Object.fromEntries(names.map((n) => [n, v[n]]));

const ATTESTER_STATUS = ["none", "active", "suspended", "revoked"];
const POA_STATUS = ["none", "active", "suspended", "archived"];
const REVOCATION_STATUS = ["none", "suspended-death-match", "sealed", "revoked-fraud"];
const AUDIT_KIND = ["registered", "pledge", "pledge-edit", "pledge-withdraw", "capacity-policy", "delegate-added",
  "delegate-revoked", "post", "reply", "edit", "tombstone", "key-rotated", "status-changed"];
const UPGRADE_CLASS = ["standard", "verifier-or-circuit", "architecture", "emergency-fix"];
const label = (list: string[], v: DecodedValue) => list[Number(v)] ?? `unknown-${String(v)}`;

const AUDIT_TYPE: Record<string, string> = {
  pledge: "official.commit", "pledge-edit": "official.commit", "pledge-withdraw": "official.commit",
  post: "official.post", reply: "official.reply",
};

/**
 * Every contract event the bridge ingests. Events that carry only configuration of verifiers and roles are
 * included as `contract.config`, so the Record shows how the deployment was set up.
 */
export const EVENT_SPECS: EventSpec[] = [
  // AttesterRegistry
  { contract: "AttesterRegistry", event: "NetworkAccredited", signature: "NetworkAccredited(bytes32,bytes32)",
    params: [p("aanId", "bytes32", true), p("metadataHash", "bytes32")], type: "attester.status",
    fields: (v) => ({ ...pick(v, "aanId", "metadataHash"), status: "accredited" }),
    subject: (v) => ({ kind: "attester-network", id: String(v.aanId) }) },
  { contract: "AttesterRegistry", event: "NetworkStatusChanged", signature: "NetworkStatusChanged(bytes32,uint8,bytes32)",
    params: [p("aanId", "bytes32", true), p("status", "uint8"), p("reasonHash", "bytes32")], type: "attester.status",
    fields: (v) => ({ aanId: v.aanId, status: label(ATTESTER_STATUS, v.status), reasonHash: v.reasonHash }),
    subject: (v) => ({ kind: "attester-network", id: String(v.aanId) }) },
  // KeyAdded and KeyStatusChanged carry an attester key commitment, which is dropped.
  { contract: "AttesterRegistry", event: "KeyAdded", signature: "KeyAdded(bytes32,uint256,uint64)",
    params: [p("aanId", "bytes32", true), p("keyCommitment", "uint256", true), p("epoch", "uint64")],
    type: "attester.status", fields: (v) => ({ aanId: v.aanId, epoch: v.epoch, change: "key-added" }),
    subject: (v) => ({ kind: "attester-network", id: String(v.aanId) }) },
  { contract: "AttesterRegistry", event: "KeyStatusChanged", signature: "KeyStatusChanged(uint256,uint8,bytes32)",
    params: [p("keyCommitment", "uint256", true), p("status", "uint8"), p("reasonHash", "bytes32")],
    type: "attester.status",
    fields: (v) => ({ status: label(ATTESTER_STATUS, v.status), reasonHash: v.reasonHash, change: "key-status" }) },
  { contract: "AttesterRegistry", event: "IntegrityPanelChanged", signature: "IntegrityPanelChanged(address)",
    params: [p("panel", "address")], type: "contract.config", fields: (v) => pick(v, "panel") },

  // UniquenessSet
  { contract: "UniquenessSet", event: "GateSet", signature: "GateSet(address)",
    params: [p("gate", "address")], type: "contract.config", fields: (v) => pick(v, "gate") },

  // DistrictGroups
  { contract: "DistrictGroups", event: "DistrictCreated", signature: "DistrictCreated(bytes32,uint256)",
    params: [p("districtId", "bytes32", true), p("groupId", "uint256")], type: "district.created",
    fields: (v) => pick(v, "districtId", "groupId"), subject: district },
  { contract: "DistrictGroups", event: "RolesUpdated", signature: "RolesUpdated(address,address)",
    params: [p("enrollmentGate", "address"), p("revoker", "address")], type: "contract.config",
    fields: (v) => pick(v, "enrollmentGate", "revoker") },
  { contract: "DistrictGroups", event: "BatchInserted", signature: "BatchInserted(bytes32,uint256,uint256)",
    params: [p("districtId", "bytes32", true), p("count", "uint256"), p("newRoot", "uint256")],
    type: "enrollment.batch", fields: (v) => pick(v, "districtId", "count", "newRoot"), subject: district },
  { contract: "DistrictGroups", event: "MemberRemoved", signature: "MemberRemoved(bytes32,uint256)",
    params: [p("districtId", "bytes32", true), p("newRoot", "uint256")], type: "district.member-removed",
    fields: (v) => pick(v, "districtId", "newRoot"), subject: district },

  // EnrollmentGate
  { contract: "EnrollmentGate", event: "Enrolled", signature: "Enrolled(bytes32,uint256)",
    params: [p("districtId", "bytes32", true), p("queued", "uint256")], type: "enrollment.queued",
    fields: (v) => pick(v, "districtId", "queued"), subject: district },
  { contract: "EnrollmentGate", event: "BatchFlushed", signature: "BatchFlushed(bytes32,uint256)",
    params: [p("districtId", "bytes32", true), p("count", "uint256")], type: "enrollment.batch",
    fields: (v) => pick(v, "districtId", "count"), subject: district },
  { contract: "EnrollmentGate", event: "VerifierSet", signature: "VerifierSet(address)",
    params: [p("verifier", "address")], type: "contract.config", fields: (v) => pick(v, "verifier") },
  { contract: "EnrollmentGate", event: "ParamsSet", signature: "ParamsSet(uint256,uint256)",
    params: [p("batchInterval", "uint256"), p("rootWindow", "uint256")], type: "contract.config",
    fields: (v) => pick(v, "batchInterval", "rootWindow") },

  // HeartbeatGate
  { contract: "HeartbeatGate", event: "VerifierSet", signature: "VerifierSet(address)",
    params: [p("verifier", "address")], type: "contract.config", fields: (v) => pick(v, "verifier") },
  { contract: "HeartbeatGate", event: "RootWindowSet", signature: "RootWindowSet(uint256)",
    params: [p("rootWindow", "uint256")], type: "contract.config", fields: (v) => pick(v, "rootWindow") },
  { contract: "HeartbeatGate", event: "ActiveGroupCreated", signature: "ActiveGroupCreated(bytes32,uint256,uint256)",
    params: [p("districtId", "bytes32", true), p("epoch", "uint256", true), p("groupId", "uint256")],
    type: "heartbeat.group", fields: (v) => pick(v, "districtId", "epoch", "groupId"), subject: district },
  { contract: "HeartbeatGate", event: "HeartbeatRecorded", signature: "HeartbeatRecorded(bytes32,uint256,uint256)",
    params: [p("districtId", "bytes32", true), p("epoch", "uint256", true), p("newRoot", "uint256")],
    type: "heartbeat.recorded", fields: (v) => pick(v, "districtId", "epoch", "newRoot"), subject: district },

  // RevocationRegistry. Events about one credential carry its revocation tag, which is dropped; the Record
  // keeps only the fact, the epoch and public reason hashes.
  { contract: "RevocationRegistry", event: "OracleAdded", signature: "OracleAdded(address)",
    params: [p("oracle", "address", true)], type: "contract.config", fields: (v) => pick(v, "oracle") },
  { contract: "RevocationRegistry", event: "OracleRemoved", signature: "OracleRemoved(address)",
    params: [p("oracle", "address", true)], type: "contract.config", fields: (v) => pick(v, "oracle") },
  { contract: "RevocationRegistry", event: "OracleKeysRootUpdated", signature: "OracleKeysRootUpdated(uint256)",
    params: [p("newRoot", "uint256")], type: "contract.config", fields: (v) => pick(v, "newRoot") },
  { contract: "RevocationRegistry", event: "RebuttalSignerSet", signature: "RebuttalSignerSet(address,bool)",
    params: [p("signer", "address", true), p("active", "bool")], type: "contract.config",
    fields: (v) => pick(v, "signer", "active") },
  { contract: "RevocationRegistry", event: "ReviewJurySet", signature: "ReviewJurySet(address)",
    params: [p("reviewJury", "address", true)], type: "contract.config", fields: (v) => pick(v, "reviewJury") },
  { contract: "RevocationRegistry", event: "RebuttalWindowSet", signature: "RebuttalWindowSet(uint256)",
    params: [p("window", "uint256")], type: "contract.config", fields: (v) => pick(v, "window") },
  { contract: "RevocationRegistry", event: "DeathMatchSuspended", signature: "DeathMatchSuspended(uint256,uint64,uint64)",
    params: [p("revTag", "uint256", true), p("epoch", "uint64"), p("rebuttalDeadline", "uint64")],
    type: "revocation.suspended", fields: (v) => pick(v, "epoch", "rebuttalDeadline") },
  { contract: "RevocationRegistry", event: "DeathMatchRebutted", signature: "DeathMatchRebutted(uint256,uint64)",
    params: [p("revTag", "uint256", true), p("epoch", "uint64")], type: "revocation.rebutted",
    fields: (v) => pick(v, "epoch") },
  { contract: "RevocationRegistry", event: "CredentialSealed", signature: "CredentialSealed(uint256,uint64)",
    params: [p("revTag", "uint256", true), p("epoch", "uint64")], type: "revocation.sealed",
    fields: (v) => pick(v, "epoch") },
  { contract: "RevocationRegistry", event: "FraudRevoked", signature: "FraudRevoked(uint256,bytes32)",
    params: [p("revTag", "uint256", true), p("reasonHash", "bytes32")], type: "revocation.fraud",
    fields: (v) => pick(v, "reasonHash") },
  { contract: "RevocationRegistry", event: "RevocationOverturned",
    signature: "RevocationOverturned(uint256,uint8,bytes32)",
    params: [p("revTag", "uint256", true), p("previousStatus", "uint8"), p("reasonHash", "bytes32")],
    type: "revocation.overturned",
    fields: (v) => ({ previousStatus: label(REVOCATION_STATUS, v.previousStatus), reasonHash: v.reasonHash }) },

  // ParkedSet. Park tags are never emitted by these events; only pending counts, roots and bands are.
  { contract: "ParkedSet", event: "VerifierSet", signature: "VerifierSet(address)",
    params: [p("verifier", "address")], type: "contract.config", fields: (v) => pick(v, "verifier") },
  { contract: "ParkedSet", event: "PoaRegistrarSet", signature: "PoaRegistrarSet(address)",
    params: [p("registrar", "address")], type: "contract.config", fields: (v) => pick(v, "registrar") },
  { contract: "ParkedSet", event: "ParamsSet", signature: "ParamsSet(uint256,uint256,uint256)",
    params: [p("batchInterval", "uint256"), p("minPadding", "uint256"), p("coolingOffPeriod", "uint256")],
    type: "contract.config", fields: (v) => pick(v, "batchInterval", "minPadding", "coolingOffPeriod") },
  { contract: "ParkedSet", event: "ParkQueued", signature: "ParkQueued(uint256)",
    params: [p("pendingCount", "uint256")], type: "park.queued", fields: (v) => pick(v, "pendingCount") },
  { contract: "ParkedSet", event: "UnparkQueued", signature: "UnparkQueued(uint256)",
    params: [p("pendingCount", "uint256")], type: "unpark.queued", fields: (v) => pick(v, "pendingCount") },
  { contract: "ParkedSet", event: "BatchPublished", signature: "BatchPublished(uint256,uint256)",
    params: [p("newRoot", "uint256"), p("sizeBand", "uint256")], type: "park.batch",
    fields: (v) => pick(v, "newRoot", "sizeBand") },

  // POARegistry. Public Office Accounts are the named accounts of public power.
  { contract: "POARegistry", event: "VerifierAdded", signature: "VerifierAdded(address)",
    params: [p("verifier", "address", true)], type: "contract.config", fields: (v) => pick(v, "verifier") },
  { contract: "POARegistry", event: "VerifierRemoved", signature: "VerifierRemoved(address)",
    params: [p("verifier", "address", true)], type: "contract.config", fields: (v) => pick(v, "verifier") },
  { contract: "POARegistry", event: "ParkedSetConfigured", signature: "ParkedSetConfigured(address)",
    params: [p("parkedSet", "address", true)], type: "contract.config", fields: (v) => pick(v, "parkedSet") },
  { contract: "POARegistry", event: "POARegistered", signature: "POARegistered(bytes32,address,bytes32,uint256)",
    params: [p("poaId", "bytes32", true), p("principalKey", "address", true), p("filingRef", "bytes32"),
      p("verifierCount", "uint256")],
    type: "poa.registered", fields: (v) => pick(v, "poaId", "principalKey", "filingRef", "verifierCount"),
    subject: office },
  { contract: "POARegistry", event: "PrincipalKeyRotated", signature: "PrincipalKeyRotated(bytes32,address,address)",
    params: [p("poaId", "bytes32", true), p("oldKey", "address", true), p("newKey", "address", true)],
    type: "poa.key-rotated", fields: (v) => pick(v, "poaId", "oldKey", "newKey"), subject: office },
  { contract: "POARegistry", event: "POAStatusChanged", signature: "POAStatusChanged(bytes32,uint8,uint8,bytes32)",
    params: [p("poaId", "bytes32", true), p("oldStatus", "uint8"), p("newStatus", "uint8"), p("reasonHash", "bytes32")],
    type: "poa.status",
    fields: (v) => ({ poaId: v.poaId, oldStatus: label(POA_STATUS, v.oldStatus),
      newStatus: label(POA_STATUS, v.newStatus), reasonHash: v.reasonHash }),
    subject: office },
  { contract: "POARegistry", event: "DelegateRegistered",
    signature: "DelegateRegistered(bytes32,address,uint256,uint64,bytes32)",
    params: [p("poaId", "bytes32", true), p("delegateKey", "address", true), p("scopeMask", "uint256"),
      p("expiresAt", "uint64"), p("roleHash", "bytes32")],
    type: "poa.delegate-added", fields: (v) => pick(v, "poaId", "delegateKey", "scopeMask", "expiresAt", "roleHash"),
    subject: office },
  { contract: "POARegistry", event: "DelegateRevoked", signature: "DelegateRevoked(bytes32,address,bytes32)",
    params: [p("poaId", "bytes32", true), p("delegateKey", "address", true), p("reasonHash", "bytes32")],
    type: "poa.delegate-revoked", fields: (v) => pick(v, "poaId", "delegateKey", "reasonHash"), subject: office },
  { contract: "POARegistry", event: "AuditAppended",
    signature: "AuditAppended(bytes32,uint64,uint8,address,bytes32,uint64,bytes32)",
    params: [p("poaId", "bytes32", true), p("seq", "uint64", true), p("kind", "uint8"), p("actor", "address", true),
      p("contentHash", "bytes32"), p("refSeq", "uint64"), p("entryHash", "bytes32")],
    type: "poa.audit",
    fields: (v) => ({ poaId: v.poaId, auditSeq: v.seq, kind: label(AUDIT_KIND, v.kind), actorKey: v.actor,
      contentHash: v.contentHash, refSeq: v.refSeq, auditEntryHash: v.entryHash }),
    subject: office,
    actor: (v) => ({ kind: "office", id: `poa:${String(v.poaId)}` }) },

  // SafetyPause
  { contract: "SafetyPause", event: "GuardianRotated",
    signature: "GuardianRotated(uint256,address,address,bytes32)",
    params: [p("slot", "uint256", true), p("oldGuardian", "address", true), p("newGuardian", "address", true),
      p("jurisdiction", "bytes32")],
    type: "contract.config", fields: (v) => pick(v, "slot", "oldGuardian", "newGuardian", "jurisdiction") },
  { contract: "SafetyPause", event: "CooldownSet", signature: "CooldownSet(uint256)",
    params: [p("cooldown", "uint256")], type: "contract.config", fields: (v) => pick(v, "cooldown") },
  { contract: "SafetyPause", event: "PauseTriggered",
    signature: "PauseTriggered(uint256,uint256,bytes32,uint64,uint64)",
    params: [p("pauseId", "uint256", true), p("scopeMask", "uint256"), p("reasonHash", "bytes32"),
      p("startedAt", "uint64"), p("expiresAt", "uint64")],
    type: "pause.invoke", fields: (v) => pick(v, "pauseId", "scopeMask", "reasonHash", "startedAt", "expiresAt"),
    subject: (v) => ({ kind: "pause", id: `pause:${String(v.pauseId)}` }) },
  { contract: "SafetyPause", event: "FullReasonPublished",
    signature: "FullReasonPublished(uint256,bytes32,string,bool)",
    params: [p("pauseId", "uint256", true), p("fullReasonHash", "bytes32"), p("uri", "string"),
      p("withinDeadline", "bool")],
    type: "pause.reason", fields: (v) => pick(v, "pauseId", "fullReasonHash", "uri", "withinDeadline"),
    subject: (v) => ({ kind: "pause", id: `pause:${String(v.pauseId)}` }) },
  { contract: "SafetyPause", event: "PauseExtended", signature: "PauseExtended(uint256,uint64,bytes32,uint32)",
    params: [p("pauseId", "uint256", true), p("newExpiresAt", "uint64"), p("decisionRef", "bytes32"),
      p("extensionCount", "uint32")],
    type: "pause.extend", fields: (v) => pick(v, "pauseId", "newExpiresAt", "decisionRef", "extensionCount"),
    subject: (v) => ({ kind: "pause", id: `pause:${String(v.pauseId)}` }) },
  { contract: "SafetyPause", event: "PauseLifted", signature: "PauseLifted(uint256,address,bytes32)",
    params: [p("pauseId", "uint256", true), p("liftedBy", "address", true), p("reasonHash", "bytes32")],
    type: "pause.lift", fields: (v) => pick(v, "pauseId", "liftedBy", "reasonHash"),
    subject: (v) => ({ kind: "pause", id: `pause:${String(v.pauseId)}` }) },
  { contract: "SafetyPause", event: "ReviewRecorded", signature: "ReviewRecorded(uint256,bytes32)",
    params: [p("pauseId", "uint256", true), p("reviewHash", "bytes32")], type: "pause.review",
    fields: (v) => pick(v, "pauseId", "reviewHash"),
    subject: (v) => ({ kind: "pause", id: `pause:${String(v.pauseId)}` }) },
  { contract: "SafetyPause", event: "AppealRecorded", signature: "AppealRecorded(uint256,bytes32)",
    params: [p("pauseId", "uint256", true), p("appealHash", "bytes32")], type: "pause.appeal",
    fields: (v) => pick(v, "pauseId", "appealHash"),
    subject: (v) => ({ kind: "pause", id: `pause:${String(v.pauseId)}` }) },

  // UpgradeGate
  { contract: "UpgradeGate", event: "ProposalCreated",
    signature: "ProposalCreated(uint256,bytes32,address,uint8,bytes32,bytes32,uint64,uint64)",
    params: [p("proposalId", "uint256", true), p("moduleId", "bytes32", true), p("newImplementation", "address", true),
      p("upgradeClass", "uint8"), p("decisionId", "bytes32"), p("payloadHash", "bytes32"), p("executableAt", "uint64"),
      p("expiresAt", "uint64")],
    type: "upgrade.proposed",
    fields: (v) => ({ ...pick(v, "proposalId", "moduleId", "newImplementation", "decisionId", "payloadHash",
      "executableAt", "expiresAt"), upgradeClass: label(UPGRADE_CLASS, v.upgradeClass) }),
    subject: (v) => ({ kind: "upgrade", id: `proposal:${String(v.proposalId)}` }) },
  { contract: "UpgradeGate", event: "FidelityCleared", signature: "FidelityCleared(uint256,bytes32,bool)",
    params: [p("proposalId", "uint256", true), p("clearanceHash", "bytes32"), p("interim", "bool")],
    type: "upgrade.cleared", fields: (v) => pick(v, "proposalId", "clearanceHash", "interim"),
    subject: (v) => ({ kind: "upgrade", id: `proposal:${String(v.proposalId)}` }) },
  { contract: "UpgradeGate", event: "PostAuditRecorded", signature: "PostAuditRecorded(uint256,bytes32,bool)",
    params: [p("proposalId", "uint256", true), p("auditHash", "bytes32"), p("withinDeadline", "bool")],
    type: "upgrade.audited", fields: (v) => pick(v, "proposalId", "auditHash", "withinDeadline"),
    subject: (v) => ({ kind: "upgrade", id: `proposal:${String(v.proposalId)}` }) },
  { contract: "UpgradeGate", event: "ProposalCancelled", signature: "ProposalCancelled(uint256,address,bytes32)",
    params: [p("proposalId", "uint256", true), p("cancelledBy", "address", true), p("reasonHash", "bytes32")],
    type: "upgrade.cancelled", fields: (v) => pick(v, "proposalId", "cancelledBy", "reasonHash"),
    subject: (v) => ({ kind: "upgrade", id: `proposal:${String(v.proposalId)}` }) },
  { contract: "UpgradeGate", event: "ProposalExecuted",
    signature: "ProposalExecuted(uint256,bytes32,address,address,bytes32)",
    params: [p("proposalId", "uint256", true), p("moduleId", "bytes32", true), p("oldImplementation", "address", true),
      p("newImplementation", "address"), p("payloadHash", "bytes32")],
    type: "upgrade.ratified",
    fields: (v) => pick(v, "proposalId", "moduleId", "oldImplementation", "newImplementation", "payloadHash"),
    subject: (v) => ({ kind: "upgrade", id: `proposal:${String(v.proposalId)}` }) },

  // CheckpointPublisher
  { contract: "CheckpointPublisher", event: "SignerAdded", signature: "SignerAdded(address)",
    params: [p("signer", "address", true)], type: "contract.config", fields: (v) => pick(v, "signer") },
  { contract: "CheckpointPublisher", event: "SignerRemoved", signature: "SignerRemoved(address)",
    params: [p("signer", "address", true)], type: "contract.config", fields: (v) => pick(v, "signer") },
  { contract: "CheckpointPublisher", event: "ThresholdSet", signature: "ThresholdSet(uint256)",
    params: [p("threshold", "uint256")], type: "contract.config", fields: (v) => pick(v, "threshold") },
  { contract: "CheckpointPublisher", event: "CheckpointPublished",
    signature: "CheckpointPublished(uint64,uint64,bytes32,bytes32,bytes32,bytes32,bool)",
    params: [p("sequence", "uint64", true), p("treeSize", "uint64", true), p("checkpointHash", "bytes32", true),
      p("openRecordRoot", "bytes32"), p("schemaSetHash", "bytes32"), p("conformanceStatusHash", "bytes32"),
      p("pausedAtCheckpoint", "bool")],
    type: "checkpoint.anchored",
    fields: (v) => pick(v, "sequence", "treeSize", "checkpointHash", "openRecordRoot", "schemaSetHash",
      "conformanceStatusHash", "pausedAtCheckpoint"),
    subject: (v) => ({ kind: "checkpoint", id: `checkpoint:${String(v.sequence)}` }) },
];

const SPECS_BY_KEY = new Map<string, EventSpec>();
for (const s of EVENT_SPECS) SPECS_BY_KEY.set(`${s.contract}|${eventTopic(s.signature)}`, s);

function word(data: string, index: number): string {
  const start = index * 64;
  const w = data.slice(start, start + 64);
  if (w.length !== 64) throw new Error("log data is truncated");
  return w;
}

function decodeValue(type: AbiType, w: string, data: string): DecodedValue {
  switch (type) {
    case "uint256": case "uint64": case "uint32": case "uint8": return BigInt("0x" + w).toString(10);
    case "bytes32": return "0x" + w;
    case "address": return "0x" + w.slice(24);
    case "bool": return BigInt("0x" + w) !== 0n;
    case "string": {
      const offset = Number(BigInt("0x" + w));
      const len = Number(BigInt("0x" + word(data, offset / 32)));
      const bytes = data.slice((offset / 32 + 1) * 64, (offset / 32 + 1) * 64 + len * 2);
      if (bytes.length !== len * 2) throw new Error("string data is truncated");
      const out = new Uint8Array(len);
      for (let i = 0; i < len; i++) out[i] = parseInt(bytes.slice(i * 2, i * 2 + 2), 16);
      return new TextDecoder().decode(out);
    }
  }
}

/** Decode one log against the spec of the contract that emitted it. Returns null for events not ingested. */
export function decodeLog(contract: string, log: RpcLog): DecodedEvent | null {
  if (!log.topics.length) return null;
  const spec = SPECS_BY_KEY.get(`${contract}|${log.topics[0].toLowerCase()}`);
  if (!spec) return null;
  const data = log.data.startsWith("0x") ? log.data.slice(2).toLowerCase() : log.data.toLowerCase();
  const values: Record<string, DecodedValue> = {};
  let topicIndex = 1;
  let dataIndex = 0;
  for (const param of spec.params) {
    let w: string;
    if (param.indexed) {
      const t = log.topics[topicIndex++];
      if (!t) throw new Error(`missing indexed topic for ${spec.event}.${param.name}`);
      w = t.slice(2).toLowerCase().padStart(64, "0");
      values[param.name] = decodeValue(param.type, w, "");
    } else {
      w = word(data, dataIndex++);
      values[param.name] = decodeValue(param.type, w, data);
    }
  }
  return { spec, values, log };
}

export interface ChainRef {
  chainId: number;
  contract: string;
  address: string;
  event: string;
  blockNumber: number;
  blockHash: string;
  transactionHash: string;
  logIndex: number;
}

/** Map a decoded contract event to an unsigned Open Record entry (without seq and prev). */
export function mapEvent(d: DecodedEvent, chainId: number, blockTimestamp: number):
  Omit<CivicEvent, "seq" | "prev" | "schema" | "sig"> {
  const { spec, values, log } = d;
  const kind = spec.event === "AuditAppended" ? label(AUDIT_KIND, values.kind) : "";
  const type = spec.event === "AuditAppended" ? (AUDIT_TYPE[kind] ?? "poa.audit") : spec.type;
  const chain: ChainRef = {
    chainId,
    contract: spec.contract,
    address: log.address.toLowerCase(),
    event: spec.event,
    blockNumber: Number(BigInt(log.blockNumber)),
    blockHash: log.blockHash.toLowerCase(),
    transactionHash: log.transactionHash.toLowerCase(),
    logIndex: Number(BigInt(log.logIndex)),
  };
  const entry: Omit<CivicEvent, "seq" | "prev" | "schema" | "sig"> = {
    type,
    time: new Date(blockTimestamp * 1000).toISOString().replace(/\.000Z$/, "Z"),
    actor: spec.actor ? spec.actor(values) : { kind: "contract", id: `contract:${spec.contract}` },
    body: { ...spec.fields(values), chain },
    cause: null,
  };
  const subject = spec.subject?.(values);
  if (subject) entry.subject = subject;
  return entry;
}

/** Stable identity of a log: transaction hash plus log index. */
export function logKey(log: { transactionHash: string; logIndex: string | number }): string {
  return `${log.transactionHash.toLowerCase()}:${Number(BigInt(log.logIndex))}`;
}

export function compareLogs(a: RpcLog, b: RpcLog): number {
  const bn = Number(BigInt(a.blockNumber)) - Number(BigInt(b.blockNumber));
  if (bn !== 0) return bn;
  const ti = Number(BigInt(a.transactionIndex)) - Number(BigInt(b.transactionIndex));
  if (ti !== 0) return ti;
  return Number(BigInt(a.logIndex)) - Number(BigInt(b.logIndex));
}

export interface Deployments {
  chainId?: number;
  fromBlock?: number;
  contracts: Record<string, string>;
}

export async function loadDeployments(path: string): Promise<Deployments> {
  const d = JSON.parse(await readFile(path, "utf8")) as Deployments;
  if (!d || typeof d.contracts !== "object" || d.contracts === null) throw new Error("deployments file has no contracts object");
  for (const [name, addr] of Object.entries(d.contracts)) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(addr)) throw new Error(`deployments file: bad address for ${name}`);
  }
  return d;
}

export class RpcClient {
  private id = 0;
  constructor(readonly url: string) {}
  async call<T>(method: string, params: unknown[] = []): Promise<T> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++this.id, method, params }),
    });
    if (!res.ok) throw new Error(`RPC ${method} failed with HTTP ${res.status}`);
    const body = (await res.json()) as { result?: T; error?: { message: string } };
    if (body.error) throw new Error(`RPC ${method} error: ${body.error.message}`);
    return body.result as T;
  }
  async blockNumber(): Promise<number> {
    return Number(BigInt(await this.call<string>("eth_blockNumber")));
  }
  async chainId(): Promise<number> {
    return Number(BigInt(await this.call<string>("eth_chainId")));
  }
  async blockTimestamp(blockNumber: number): Promise<number> {
    const b = await this.call<{ timestamp: string } | null>("eth_getBlockByNumber", ["0x" + blockNumber.toString(16), false]);
    if (!b) throw new Error(`block ${blockNumber} not found`);
    return Number(BigInt(b.timestamp));
  }
  async getLogs(addresses: string[], fromBlock: number, toBlock: number): Promise<RpcLog[]> {
    if (addresses.length === 0 || fromBlock > toBlock) return [];
    return this.call<RpcLog[]>("eth_getLogs", [{
      address: addresses,
      fromBlock: "0x" + fromBlock.toString(16),
      toBlock: "0x" + toBlock.toString(16),
    }]);
  }
}

/**
 * Appends decoded contract events to a RecordLog. The cursor keeps the next poll idempotent: every log is
 * keyed by (transactionHash, logIndex), and each poll re-reads from the last scanned block so logs that
 * arrive late in that block are still picked up without being appended twice.
 */
export class ChainIngestor {
  readonly seen = new Set<string>();
  readonly addressToContract = new Map<string, string>();
  nextFrom: number;
  lastBlock = -1;
  appended = 0;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(readonly rpc: RpcClient, readonly deployments: Deployments, readonly log: RecordLog,
    readonly chainId: number) {
    for (const [name, addr] of Object.entries(deployments.contracts)) {
      this.addressToContract.set(addr.toLowerCase(), name);
    }
    this.nextFrom = deployments.fromBlock ?? 0;
  }

  /** Poll once. Concurrent calls run one after another. Returns the number of entries appended. */
  poll(): Promise<number> {
    const run = this.queue.then(() => this.pollOnce());
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async pollOnce(): Promise<number> {
    const head = await this.rpc.blockNumber();
    const logs = await this.rpc.getLogs([...this.addressToContract.keys()], this.nextFrom, head);
    logs.sort(compareLogs);
    const times = new Map<number, number>();
    let added = 0;
    for (const l of logs) {
      if (l.removed) continue;
      const key = logKey(l);
      if (this.seen.has(key)) continue;
      const contract = this.addressToContract.get(l.address.toLowerCase());
      if (!contract) continue;
      const decoded = decodeLog(contract, l);
      this.seen.add(key);
      if (!decoded) continue;
      const bn = Number(BigInt(l.blockNumber));
      let ts = times.get(bn);
      if (ts === undefined) { ts = await this.rpc.blockTimestamp(bn); times.set(bn, ts); }
      await this.log.append(mapEvent(decoded, this.chainId, ts));
      added++;
    }
    this.lastBlock = Math.max(this.lastBlock, head);
    this.nextFrom = head;
    this.appended += added;
    return added;
  }
}

/** A new log that starts with the test-only bootstrap key.publish, ready for chain entries. */
export async function chainLog(): Promise<RecordLog> {
  const keys = await testSigningKeys();
  const log = new RecordLog(makeSigner(keys), true);
  await log.append({ type: KEY_PUBLISH, time: new Date(0).toISOString().replace(/\.000Z$/, "Z"),
    actor: { kind: "system", id: "republic" }, body: publishBody(keys), cause: null });
  return log;
}

export interface BridgeOptions { rpcUrl: string; deploymentsPath: string; pollMs?: number }

/** Read bridge settings from the environment. Returns null when RPC_URL is not set (mock mode). */
export function bridgeOptionsFromEnv(env: NodeJS.ProcessEnv = process.env): BridgeOptions | null {
  if (!env.RPC_URL) return null;
  if (!env.DEPLOYMENTS_PATH) throw new Error("RPC_URL is set but DEPLOYMENTS_PATH is not");
  const pollMs = env.POLL_INTERVAL_MS ? Number(env.POLL_INTERVAL_MS) : 2000;
  return { rpcUrl: env.RPC_URL, deploymentsPath: env.DEPLOYMENTS_PATH, pollMs };
}

/** Build the chain-backed log and ingestor, and ingest everything up to the current head. */
export async function startBridge(opts: BridgeOptions): Promise<{ log: RecordLog; ingestor: ChainIngestor }> {
  const rpc = new RpcClient(opts.rpcUrl);
  const deployments = await loadDeployments(opts.deploymentsPath);
  const chainId = await rpc.chainId();
  if (deployments.chainId !== undefined && deployments.chainId !== chainId) {
    throw new Error(`deployments file is for chain ${deployments.chainId}, but the RPC reports chain ${chainId}`);
  }
  const log = await chainLog();
  const ingestor = new ChainIngestor(rpc, deployments, log, chainId);
  await ingestor.poll();
  return { log, ingestor };
}
