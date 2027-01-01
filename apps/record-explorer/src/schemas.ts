// SPDX-License-Identifier: Apache-2.0
// Open Record event-type JSON Schema registry and dynamic facet derivation (docs/spec/open-record.md §2.1, §7, §8).

export type ScalarSchemaType = "string" | "integer" | "number" | "boolean";

export interface JsonSchemaProperty {
  type: ScalarSchemaType | "object" | "array";
  description?: string;
  enum?: readonly (string | number | boolean)[];
  properties?: Record<string, JsonSchemaProperty>;
  items?: JsonSchemaProperty;
  required?: readonly string[];
}

export interface BodyJsonSchema {
  $schema?: string;
  type: "object";
  properties: Record<string, JsonSchemaProperty>;
  required?: readonly string[];
  additionalProperties?: boolean;
}

export interface EventTypeSchema {
  type: string;
  description: string;
  causeRequired: boolean;
  bodySchema: BodyJsonSchema;
}

export interface BodyFieldDescriptor {
  path: string;
  type: ScalarSchemaType;
  inArray: boolean;
  description: string;
  enum?: readonly (string | number | boolean)[];
}

export interface EnvelopeFilterDescriptor {
  param: string;
  target: string;
  type: string;
  description: string;
}

export interface SchemaRegistryEntry extends EventTypeSchema {
  filterableFields: BodyFieldDescriptor[];
}

export interface SchemasResponse {
  schema: string;
  types: SchemaRegistryEntry[];
}

export interface SearchFacetsResponse {
  schema: string;
  envelope: EnvelopeFilterDescriptor[];
  types: Record<string, BodyFieldDescriptor[]>;
}

const CELL_ITEM_SCHEMA: JsonSchemaProperty = {
  type: "object",
  description: "Aggregate cell entry.",
  properties: {
    kind: {
      type: "string",
      description: "Cell kind (only freeholder_count may be suppressed).",
      enum: ["freeholder_count", "money", "vote", "count"],
    },
    geo: { type: "string", description: "Geographic unit identifier." },
    key: { type: "string", description: "Cell category or option key." },
    count: { type: "number", description: "Published cell count (null when held)." },
    display: { type: "string", description: "Display text when a cell is held." },
    rolledInto: { type: "string", description: "Parent geography receiving a held cell." },
  },
};

const KEY_PUBLISH_ITEM_SCHEMA: JsonSchemaProperty = {
  type: "object",
  description: "Published public signing key.",
  properties: {
    alg: { type: "string", description: "Signature algorithm.", enum: ["ml-dsa-65", "ed25519"] },
    kid: { type: "string", description: "Key identifier." },
    key: { type: "string", description: "Base64-encoded public key." },
  },
};

const KEY_REVOKE_ITEM_SCHEMA: JsonSchemaProperty = {
  type: "object",
  description: "Revoked signing key reference.",
  properties: {
    alg: { type: "string", description: "Signature algorithm.", enum: ["ml-dsa-65", "ed25519"] },
    kid: { type: "string", description: "Key identifier." },
  },
};

/**
 * Canonical Open Record event-type JSON Schema registry.
 * Covers every Civic Event type listed in docs/spec/open-record.md §2.1 and the
 * on-chain contract bridge events emitted by apps/record-explorer/src/chain.ts.
 */
export const EVENT_SCHEMAS: readonly EventTypeSchema[] = [
  // §2.1 Civic Event types
  {
    type: "idea.create",
    description: "New civic idea opened in the Open Record.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Idea title." },
        district: { type: "string", description: "Originating district identifier." },
        summary: { type: "string", description: "Plain-language summary of the idea." },
      },
      required: ["title"],
    },
  },
  {
    type: "idea.milestone",
    description: "Milestone reached by an existing civic idea.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        milestone: { type: "string", description: "Milestone label." },
        status: { type: "string", description: "Milestone status." },
        district: { type: "string", description: "District identifier." },
      },
      required: ["milestone"],
    },
  },
  {
    type: "idea.aggregate",
    description: "Published aggregate counts for a civic idea with small-cell suppression applied.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        cells: { type: "array", description: "Aggregate count cells.", items: CELL_ITEM_SCHEMA },
      },
      required: ["cells"],
    },
  },
  {
    type: "signal.tally",
    description: "Civic Signal tally across Freeholder responses.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        question: { type: "string", description: "Signal question posed to Freeholders." },
        cells: { type: "array", description: "Tally cells.", items: CELL_ITEM_SCHEMA },
      },
      required: ["question", "cells"],
    },
  },
  {
    type: "official.champion",
    description: "Official office statement championing a civic idea.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Public statement text." },
        district: { type: "string", description: "District identifier." },
      },
      required: ["text"],
    },
  },
  {
    type: "official.post",
    description: "Public update posted by an office or Named Staffer.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Post body text." },
      },
      required: ["text"],
    },
  },
  {
    type: "official.reply",
    description: "Public reply posted by an office or Named Staffer.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Reply body text." },
      },
      required: ["text"],
    },
  },
  {
    type: "official.commit",
    description: "Recorded public commitment by an office.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Commitment statement." },
        deadline: { type: "string", description: "Target ISO-8601 date or timestamp." },
        status: { type: "string", description: "Commitment status.", enum: ["open", "fulfilled", "missed", "withdrawn"] },
      },
      required: ["text"],
    },
  },
  {
    type: "assembly.proposal",
    description: "Formal proposal placed before the Assembly.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        proposal_id: { type: "string", description: "Proposal identifier." },
        title: { type: "string", description: "Proposal title." },
        district: { type: "string", description: "Sponsoring district." },
        status: { type: "string", description: "Proposal status.", enum: ["open", "adopted", "rejected", "withdrawn"] },
        text: { type: "string", description: "Proposal text or summary." },
      },
      required: ["proposal_id", "title"],
    },
  },
  {
    type: "assembly.vote.result",
    description: "Certified result of an Assembly vote.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        proposal_id: { type: "string", description: "Proposal identifier." },
        result: { type: "string", description: "Certified outcome.", enum: ["adopted", "rejected", "tied"] },
        for: { type: "integer", description: "Count of votes in favor." },
        against: { type: "integer", description: "Count of votes against." },
        abstain: { type: "integer", description: "Count of abstentions." },
      },
      required: ["result", "for", "against"],
    },
  },
  {
    type: "pause.invoke",
    description: "Safety Pause invoked on a bounded scope.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        scope: { type: "string", description: "Bounded scope affected by the pause." },
        expires: { type: "string", description: "ISO-8601 UTC expiration timestamp." },
        reason: { type: "string", description: "Stated reason for invoking the pause." },
      },
      required: ["scope", "expires", "reason"],
    },
  },
  {
    type: "pause.expire",
    description: "Safety Pause expired automatically at its deadline.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        scope: { type: "string", description: "Scope whose pause expired." },
        expired_at: { type: "string", description: "ISO-8601 UTC expiration timestamp." },
      },
      required: ["scope"],
    },
  },
  {
    type: "pause.lift",
    description: "Safety Pause lifted prior to expiration.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        scope: { type: "string", description: "Scope whose pause was lifted." },
        reason: { type: "string", description: "Reason for lifting the pause." },
      },
      required: ["scope"],
    },
  },
  {
    type: "conformance.result",
    description: "Published conformance check outcome.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        suite: { type: "string", description: "Conformance suite name." },
        passed: { type: "boolean", description: "Whether the suite passed." },
        commit: { type: "string", description: "Source commit hash." },
      },
      required: ["suite", "passed"],
    },
  },
  {
    type: "upgrade.ratified",
    description: "Protocol or contract upgrade ratified by Freeholder vote.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        upgrade_id: { type: "string", description: "Upgrade identifier." },
        target: { type: "string", description: "Target component or contract." },
        effective_seq: { type: "integer", description: "Sequence number at which the upgrade takes effect." },
      },
      required: ["upgrade_id", "target"],
    },
  },
  {
    type: "attester.status",
    description: "Status or key update for an Accredited Attestation Network (AAN).",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        aanId: { type: "string", description: "Attester network identifier." },
        status: { type: "string", description: "Published attester status." },
        change: { type: "string", description: "Key or registration change kind." },
        epoch: { type: "string", description: "Epoch identifier." },
        metadataHash: { type: "string", description: "Hash of attester metadata." },
        reasonHash: { type: "string", description: "Hash of status reason." },
        active: { type: "boolean", description: "Whether the attester is active." },
        contract: { type: "string", description: "Emitting contract name." },
        event: { type: "string", description: "Emitted contract event name." },
      },
    },
  },
  {
    type: "agent.receipt",
    description: "Receipt recording an automated agent action.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        action: { type: "string", description: "Action identifier." },
        receipt_hash: { type: "string", description: "Hash of the receipt artifact." },
      },
      required: ["action", "receipt_hash"],
    },
  },
  {
    type: "capture.finding",
    description: "Published capture-resistance audit finding.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        severity: { type: "string", description: "Finding severity.", enum: ["low", "medium", "high", "critical"] },
        scope: { type: "string", description: "Affected subsystem or district." },
        summary: { type: "string", description: "Plain-language summary of the finding." },
      },
      required: ["severity", "summary"],
    },
  },
  {
    type: "record.correction",
    description: "Append-only correction referencing an earlier Open Record entry.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        target_hash: { type: "string", description: "Entry hash of the corrected entry." },
        field: { type: "string", description: "Field being corrected." },
        reason: { type: "string", description: "Reason for the correction." },
      },
      required: ["target_hash", "reason"],
    },
  },
  {
    type: "record.withheld",
    description: "Public notice that an entry was withheld under legal compulsion.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        entry_hash: { type: "string", description: "Entry hash of the withheld record." },
        position: { type: "integer", description: "Sequence position of the withheld record." },
        notice: { type: "string", description: "Public withholding notice." },
      },
      required: ["entry_hash", "notice"],
    },
  },
  {
    type: "record.suppression",
    description: "Audit log entry for a Freeholder count cell held below the suppression floor (OR.9).",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        rule: { type: "string", description: "Suppression rule identifier (e.g. OR.9.3)." },
        floor: { type: "integer", description: "Suppression floor in force." },
        rolledInto: { type: "string", description: "Parent geography into which the cell rolled up." },
        time: { type: "string", description: "Timestamp of the held aggregate." },
        cell: {
          type: "object",
          description: "Held cell coordinates.",
          properties: {
            kind: { type: "string", description: "Cell kind." },
            geo: { type: "string", description: "Held geography." },
            key: { type: "string", description: "Held cell key." },
          },
        },
      },
      required: ["rule", "floor", "rolledInto", "cell"],
    },
  },
  {
    type: "policy.floor",
    description: "Governance update to the Freeholder count suppression floor.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        floor: { type: "integer", description: "Minimum Freeholder count published without suppression." },
      },
      required: ["floor"],
    },
  },
  {
    type: "key.publish",
    description: "Publication of entry signing keys into the Open Record key history.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        keys: { type: "array", description: "Published public keys.", items: KEY_PUBLISH_ITEM_SCHEMA },
      },
      required: ["keys"],
    },
  },
  {
    type: "key.revoke",
    description: "Revocation of previously published entry signing keys.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        keys: { type: "array", description: "Revoked key references.", items: KEY_REVOKE_ITEM_SCHEMA },
      },
      required: ["keys"],
    },
  },

  // On-chain contract bridge event types (src/chain.ts)
  {
    type: "contract.config",
    description: "On-chain contract configuration or governance parameter event.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        event: { type: "string", description: "Contract event name." },
        verifier: { type: "string", description: "Verifier contract address." },
        active: { type: "boolean", description: "Active flag where applicable." },
        jurisdiction: { type: "string", description: "Guardian jurisdiction." },
        blockNumber: { type: "integer", description: "Chain block number." },
        txHash: { type: "string", description: "Transaction hash." },
      },
    },
  },
  {
    type: "district.created",
    description: "New district Semaphore group created on-chain.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        districtId: { type: "string", description: "District identifier bytes32." },
        groupId: { type: "string", description: "Semaphore group identifier." },
        blockNumber: { type: "integer", description: "Chain block number." },
      },
    },
  },
  {
    type: "district.member-removed",
    description: "Member removed from a district group on-chain.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        districtId: { type: "string", description: "District identifier bytes32." },
        newRoot: { type: "string", description: "Updated group Merkle root." },
        blockNumber: { type: "integer", description: "Chain block number." },
      },
    },
  },
  {
    type: "enrollment.queued",
    description: "Anonymous enrollment queued in EnrollmentGate.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        districtId: { type: "string", description: "District identifier bytes32." },
        queued: { type: "string", description: "Number of pending enrollments." },
        blockNumber: { type: "integer", description: "Chain block number." },
      },
    },
  },
  {
    type: "enrollment.batch",
    description: "Batch of enrollments flushed into a district group.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        districtId: { type: "string", description: "District identifier bytes32." },
        count: { type: "string", description: "Count of commitments added in the batch." },
        newRoot: { type: "string", description: "Updated district Merkle root." },
        blockNumber: { type: "integer", description: "Chain block number." },
      },
    },
  },
  {
    type: "heartbeat.group",
    description: "Epoch heartbeat group opened for a district.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        districtId: { type: "string", description: "District identifier bytes32." },
        epoch: { type: "string", description: "Heartbeat epoch number." },
        groupId: { type: "string", description: "Semaphore group identifier." },
        blockNumber: { type: "integer", description: "Chain block number." },
      },
    },
  },
  {
    type: "heartbeat.recorded",
    description: "Anonymous liveness heartbeat recorded for a district epoch.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        districtId: { type: "string", description: "District identifier bytes32." },
        epoch: { type: "string", description: "Heartbeat epoch number." },
        newRoot: { type: "string", description: "Updated active-group Merkle root." },
        blockNumber: { type: "integer", description: "Chain block number." },
      },
    },
  },
  {
    type: "revocation.suspended",
    description: "Credential suspended pending rebuttal.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        epoch: { type: "string", description: "Revocation epoch." },
        rebuttalDeadline: { type: "string", description: "Rebuttal deadline timestamp." },
      },
    },
  },
  {
    type: "revocation.rebutted",
    description: "Suspension rebutted on-chain.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        revTag: { type: "string", description: "Revocation tag." },
        epoch: { type: "string", description: "Revocation epoch." },
      },
    },
  },
  {
    type: "revocation.sealed",
    description: "Revocation sealed on-chain.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        revTag: { type: "string", description: "Revocation tag." },
        epoch: { type: "string", description: "Revocation epoch." },
      },
    },
  },
  {
    type: "revocation.fraud",
    description: "Revocation fraud report recorded on-chain.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        revTag: { type: "string", description: "Revocation tag." },
        reasonHash: { type: "string", description: "Reason hash." },
      },
    },
  },
  {
    type: "revocation.overturned",
    description: "Revocation overturned by review jury.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        revTag: { type: "string", description: "Revocation tag." },
      },
    },
  },
  {
    type: "park.queued",
    description: "Credential parking request queued.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        pendingCount: { type: "string", description: "Queued count." },
      },
    },
  },
  {
    type: "unpark.queued",
    description: "Credential unparking request queued.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        pendingCount: { type: "string", description: "Queued count." },
      },
    },
  },
  {
    type: "park.batch",
    description: "ParkedSet batch flushed on-chain.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        newRoot: { type: "string", description: "Updated parked-set root." },
        sizeBand: { type: "string", description: "Published size band." },
      },
    },
  },
  {
    type: "poa.registered",
    description: "Public Official Account registered on-chain.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        poaId: { type: "string", description: "Public Official Account identifier." },
        filingRef: { type: "string", description: "Filing reference hash." },
      },
    },
  },
  {
    type: "poa.key-rotated",
    description: "Public Official Account key rotated.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        poaId: { type: "string", description: "Public Official Account identifier." },
      },
    },
  },
  {
    type: "poa.status",
    description: "Public Official Account status updated.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        poaId: { type: "string", description: "Public Official Account identifier." },
        status: { type: "string", description: "Updated POA status." },
      },
    },
  },
  {
    type: "poa.delegate-added",
    description: "Named Staffer delegate added to a Public Official Account.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        poaId: { type: "string", description: "Public Official Account identifier." },
        delegateKey: { type: "string", description: "Delegate public key." },
      },
    },
  },
  {
    type: "poa.delegate-revoked",
    description: "Named Staffer delegate revoked from a Public Official Account.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        poaId: { type: "string", description: "Public Official Account identifier." },
        delegateKey: { type: "string", description: "Delegate public key." },
      },
    },
  },
  {
    type: "poa.audit",
    description: "Public Official Account audit event recorded.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        contract: { type: "string", description: "Emitting contract name." },
        poaId: { type: "string", description: "Public Official Account identifier." },
      },
    },
  },
];

export const ENVELOPE_FILTERS: readonly EnvelopeFilterDescriptor[] = [
  { param: "q", target: "event", type: "string", description: "Full-text case-insensitive match across canonical entry JSON." },
  { param: "type", target: "event.type", type: "string", description: "Exact event type or comma-separated list of event types." },
  { param: "actor", target: "event.actor.id", type: "string", description: "Exact producing actor identifier." },
  { param: "actor_kind", target: "event.actor.kind", type: "string", description: "Exact actor kind (e.g. office, body, system)." },
  { param: "actor_via", target: "event.actor.via", type: "string", description: "Exact Named Staffer identifier for delegated office actions." },
  { param: "subject", target: "event.subject.id", type: "string", description: "Exact subject identifier." },
  { param: "subject_kind", target: "event.subject.kind", type: "string", description: "Exact subject kind (e.g. idea, district)." },
  { param: "cause", target: "event.cause", type: "string", description: "Exact match against cause.rule, cause.event, or cause.charter." },
  { param: "from", target: "event.time | event.seq", type: "string | integer", description: "Inclusive lower bound: UTC date (YYYY-MM-DD), ISO-8601 timestamp with TZ, or integer sequence number." },
  { param: "to", target: "event.time | event.seq", type: "string | integer", description: "Inclusive upper bound: UTC date (YYYY-MM-DD), ISO-8601 timestamp with TZ, or integer sequence number." },
  { param: "from_seq", target: "event.seq", type: "integer", description: "Inclusive lower sequence bound." },
  { param: "to_seq", target: "event.seq", type: "integer", description: "Inclusive upper sequence bound." },
  { param: "limit", target: "pagination", type: "integer", description: "Maximum number of hits to return (1..1000)." },
  { param: "offset", target: "pagination", type: "integer", description: "Number of matching hits to skip (>= 0)." },
];

const SCHEMA_BY_TYPE = new Map<string, EventTypeSchema>(EVENT_SCHEMAS.map((s) => [s.type, s]));

function isScalarType(t: JsonSchemaProperty["type"]): t is ScalarSchemaType {
  return t === "string" || t === "integer" || t === "number" || t === "boolean";
}

function collectFilterableFields(
  properties: Record<string, JsonSchemaProperty>,
  prefix: string,
  inArray: boolean,
  out: BodyFieldDescriptor[],
): void {
  for (const [key, prop] of Object.entries(properties)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isScalarType(prop.type)) {
      const desc: BodyFieldDescriptor = {
        path,
        type: prop.type,
        inArray,
        description: prop.description ?? "",
      };
      if (prop.enum) desc.enum = prop.enum;
      out.push(desc);
    } else if (prop.type === "object" && prop.properties) {
      collectFilterableFields(prop.properties, path, inArray, out);
    } else if (prop.type === "array" && prop.items) {
      if (isScalarType(prop.items.type)) {
        const desc: BodyFieldDescriptor = {
          path,
          type: prop.items.type,
          inArray: true,
          description: prop.description ?? prop.items.description ?? "",
        };
        if (prop.items.enum) desc.enum = prop.items.enum;
        out.push(desc);
      } else if (prop.items.type === "object" && prop.items.properties) {
        collectFilterableFields(prop.items.properties, path, true, out);
      }
    }
  }
}

const FIELDS_BY_TYPE = new Map<string, Map<string, BodyFieldDescriptor>>();
for (const s of EVENT_SCHEMAS) {
  const list: BodyFieldDescriptor[] = [];
  collectFilterableFields(s.bodySchema.properties, "", false, list);
  FIELDS_BY_TYPE.set(s.type, new Map(list.map((f) => [f.path, f])));
}

/** Look up an event type's schema in the registry. */
export function getEventSchema(type: string): EventTypeSchema | undefined {
  return SCHEMA_BY_TYPE.get(type);
}

/** Return all schema-derived filterable body fields for a registered event type. */
export function getFilterableFields(type: string): BodyFieldDescriptor[] {
  const map = FIELDS_BY_TYPE.get(type);
  return map ? Array.from(map.values()) : [];
}

/** Look up a single schema-declared filterable body field by dot-path for a given event type. */
export function getBodyFieldDescriptor(type: string, path: string): BodyFieldDescriptor | undefined {
  return FIELDS_BY_TYPE.get(type)?.get(path);
}

/** Full schema registry payload for GET /schemas. */
export function buildSchemasResponse(): SchemasResponse {
  return {
    schema: "sr.record/1",
    types: EVENT_SCHEMAS.map((s) => ({
      ...s,
      filterableFields: getFilterableFields(s.type),
    })),
  };
}

/** Facet discovery payload for GET /search/facets, optionally narrowed to a comma-separated list of types. */
export function buildSearchFacetsResponse(
  typeParam?: string | null,
): { ok: true; value: SearchFacetsResponse } | { ok: false; error: string } {
  const types: Record<string, BodyFieldDescriptor[]> = {};
  if (typeParam && typeParam.trim() !== "") {
    const requested = typeParam.split(",").map((s) => s.trim()).filter(Boolean);
    for (const t of requested) {
      if (!SCHEMA_BY_TYPE.has(t)) {
        return { ok: false, error: `unknown event type: ${t}` };
      }
      types[t] = getFilterableFields(t);
    }
  } else {
    for (const s of EVENT_SCHEMAS) {
      types[s.type] = getFilterableFields(s.type);
    }
  }
  return {
    ok: true,
    value: {
      schema: "sr.record/1",
      envelope: [...ENVELOPE_FILTERS],
      types,
    },
  };
}
