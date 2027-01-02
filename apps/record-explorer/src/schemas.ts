// SPDX-License-Identifier: Apache-2.0
// Open Record event-type JSON Schema registry and dynamic facet derivation (docs/spec/open-record.md §2.1, §7, §8).

export type ScalarSchemaType = "string" | "integer" | "number" | "boolean";

export interface JsonSchemaProperty {
  type: ScalarSchemaType | "object" | "array" | readonly [ScalarSchemaType, "null"];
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

  // Founder seats and sunset (docs/tech/event-registry.md; Decision 16)
  {
    type: "seat.finding",
    description: "Finding concerning a seat holder, including entrenchment through blocking or stalling a handover.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        subject_key: { type: "string", description: "Key identifier of the seat holder subject to the finding." },
        reasons: { type: "string", description: "Published reasons for the finding." },
        standard: { type: "string", description: "Standard applied by the finding." },
        voters: { type: "array", description: "Eligible voters deciding the finding.", items: { type: "string", description: "Voter key identifier." } },
        votes_for: { type: "integer", description: "Votes in favor of the finding." },
        votes_total: { type: "integer", description: "Eligible voters counted, excluding involved Founders for an interim entrenchment finding." },
        appeal_ref: { type: ["string", "null"], description: "Reference to an appeal, or null." },
        finding_type: { type: "string", description: 'Kind of finding, including "entrenchment" for blocking or stalling a handover without a published cause.' },
        decided_by: { type: "string", description: "Body deciding the finding.", enum: ["interim_supermajority", "freeholder_panel", "civic_court"] },
        panel_ref: { type: "string", description: "Panel identifier of the panel.draw for a Freeholder panel decision." },
        result: { type: "string", description: "Result of the finding.", enum: ["upheld", "dismissed"] },
        tally_proof: { type: "string", description: "Zero-knowledge proof of the anonymous Freeholder panel tally." },
      },
      required: ["subject_key", "reasons", "standard", "voters", "votes_for", "votes_total", "appeal_ref"],
    },
  },
  {
    type: "founder.review",
    description: "Public Sunset Review of Founder-held roles or a published continuation.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        review_id: { type: "string", description: "Review identifier." },
        due_date: { type: "string", description: "Date the review is due." },
        published_at: { type: "string", description: "Date or UTC timestamp of publication." },
        roles: {
          type: "array",
          description: "Decisions for Founder-held roles.",
          items: {
            type: "object",
            description: "Sunset or continuation decision for one Founder-held role.",
            properties: {
              role: { type: "string", description: "Founder-held role." },
              holder_key: { type: "string", description: "Key identifier of the Founder holding the role." },
              decision: { type: "string", description: "Review decision.", enum: ["sunset", "continue"] },
              reasons: { type: "string", description: "Reasons for the decision; for a continuation, the unfinished work and the reasons." },
              criteria: { type: "array", description: "Measurable criteria for the next checkpoint.", items: { type: "string", description: "Measurable criterion." } },
              next_checkpoint: { type: ["string", "null"], description: "Next checkpoint for a continuation, or null for sunset." },
              evidence_hash: { type: "string", description: "Hash of the supporting evidence." },
            },
            required: ["role", "holder_key", "decision", "reasons", "criteria", "next_checkpoint", "evidence_hash"],
          },
        },
      },
      required: ["review_id", "due_date", "published_at", "roles"],
    },
  },
  {
    type: "founder.objection",
    description: "Aggregate Freeholder objection to the continuation of a Founder-held role.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        review_id: { type: "string", description: "Review publishing the contested continuation." },
        role: { type: "string", description: "Founder-held role under objection." },
        threshold_met: { type: "boolean", description: "Whether the petition meets the lesser of 1,000 and 10% of verified Freeholders." },
        verified_freeholders: { type: "integer", description: "Verified Freeholders when the continuation was published." },
        signatures: { type: "integer", description: "Verified Freeholders signing the petition." },
        threshold: { type: "integer", description: "Signatures required to call a vote." },
        window_closes: { type: "string", description: "Date the 60-day objection window closes." },
      },
      required: ["review_id", "role", "threshold_met", "window_closes"],
    },
  },
  {
    type: "founder.sunset",
    description: "Published sunset date, transfer, or retirement of a Founder-held role. Never affects Freeholder rights, votes or funds.",
    causeRequired: true,
    bodySchema: {
      type: "object",
      properties: {
        role: { type: "string", description: "Founder-held role." },
        holder_key: { type: "string", description: "Key identifier of the Founder holding the role." },
        sunset_date: { type: "string", description: "Date the role ends for its Founder holder." },
        successor_key: { type: ["string", "null"], description: "Designated non-Founder successor key identifier; null when the interim supermajority retires or replacement is pending." },
        replacement_pending: { type: "boolean", description: "Whether the normal replacement process must supply a missing successor." },
        mode: { type: "string", description: "Sunset mode.", enum: ["scheduled", "review", "missed_deadline", "finding"] },
        cause: { type: "string", description: "Published basis for the sunset." },
      },
      required: ["role", "holder_key", "sunset_date", "successor_key", "mode", "cause"],
    },
  },

  {
    "type": "founder.designate",
    "description": "Designation of a non-Founder successor for a Founder-held role.",
    "causeRequired": true,
    "bodySchema": {
      "type": "object",
      "properties": {
        "role": {
          "type": "string",
          "description": "Founder-held role."
        },
        "holder_key": {
          "type": "string",
          "description": "Key identifier of the outgoing Founder."
        },
        "successor_key": {
          "type": "string",
          "description": "Key identifier of the designated non-Founder successor."
        },
        "designated_at": {
          "type": "string",
          "description": "Date or UTC timestamp of the designation."
        },
        "designated_by": {
          "type": "array",
          "description": "Bodies or persons approving the designation; not solely the outgoing holder (TR-9).",
          "items": {
            "type": "string"
          }
        },
        "approval_ref": {
          "type": "string",
          "description": "Reference to the approving decision."
        }
      },
      "required": [
        "role",
        "holder_key",
        "successor_key",
        "designated_at",
        "designated_by",
        "approval_ref"
      ]
    }
  },
  {
    "type": "founder.miss",
    "description": "Public record of a missed successor designation or checkpoint.",
    "causeRequired": true,
    "bodySchema": {
      "type": "object",
      "properties": {
        "role": {
          "type": "string",
          "description": "Founder-held role."
        },
        "holder_key": {
          "type": "string",
          "description": "Key identifier of the Founder holding the role."
        },
        "miss_type": {
          "type": "string",
          "description": "Kind of missed deadline.",
          "enum": [
            "successor_designation",
            "checkpoint"
          ]
        },
        "due_date": {
          "type": "string",
          "description": "Missed deadline."
        },
        "recorded_at": {
          "type": "string",
          "description": "Date or UTC timestamp when the miss was recorded."
        },
        "replacement_process": {
          "type": "string",
          "description": "Replacement process triggered; FP.6.7(a), seat.replace, or none for a checkpoint miss."
        }
      },
      "required": [
        "role",
        "holder_key",
        "miss_type",
        "due_date",
        "recorded_at",
        "replacement_process"
      ]
    }
  },
  {
    "type": "founder.explain",
    "description": "One explanation for a missed checkpoint, counted as the role's next continuation.",
    "causeRequired": true,
    "bodySchema": {
      "type": "object",
      "properties": {
        "review_id": {
          "type": "string",
          "description": "Identifier used for objections to this continuation."
        },
        "role": {
          "type": "string",
          "description": "Founder-held role."
        },
        "holder_key": {
          "type": "string",
          "description": "Key identifier of the Founder holding the role."
        },
        "checkpoint": {
          "type": "string",
          "description": "Missed checkpoint."
        },
        "published_at": {
          "type": "string",
          "description": "Date or UTC timestamp of publication."
        },
        "reasons": {
          "type": "string",
          "description": "Explanation for the missed checkpoint."
        },
        "next_checkpoint": {
          "type": "string",
          "description": "New checkpoint date."
        },
        "criteria": {
          "type": "array",
          "description": "Measurable criteria; if omitted, the previous checkpoint criteria carry forward.",
          "items": {
            "type": "string"
          }
        },
        "evidence_hash": {
          "type": "string",
          "description": "Hash of supporting evidence."
        }
      },
      "required": [
        "review_id",
        "role",
        "holder_key",
        "checkpoint",
        "published_at",
        "reasons",
        "next_checkpoint"
      ]
    }
  },
  {
    "type": "panel.request",
    "description": "Opening of an entrenchment case and commitment to a future Freeholder panel draw.",
    "causeRequired": false,
    "bodySchema": {
      "type": "object",
      "properties": {
        "panel_id": {
          "type": "string",
          "description": "Panel case identifier."
        },
        "subject_key": {
          "type": "string",
          "description": "Key identifier of the Founder subject to the finding."
        },
        "role": {
          "type": "string",
          "description": "Founder-held role concerned."
        },
        "reasons": {
          "type": "string",
          "description": "Published grounds for the entrenchment finding."
        },
        "chain": {
          "type": "string",
          "description": "Anchoring chain supplying the future block."
        },
        "future_block_height": {
          "type": "integer",
          "description": "Future block height fixed before the draw."
        },
        "snapshot_seq": {
          "type": "integer",
          "description": "Open Record sequence at which the eligible set was frozen."
        },
        "eligible_set_root": {
          "type": "string",
          "description": "Commitment root of eligible anonymous case-specific nullifiers."
        },
        "eligible_count": {
          "type": "integer",
          "description": "Number of eligible active Freeholders after exclusions."
        },
        "panel_size": {
          "type": "integer",
          "description": "Number of panelists to draw."
        },
        "exclusion_proof": {
          "type": "string",
          "description": "Proof that the set contains only active Freeholders and excludes Founders and involved persons."
        }
      },
      "required": [
        "panel_id",
        "subject_key",
        "role",
        "reasons",
        "chain",
        "future_block_height",
        "snapshot_seq",
        "eligible_set_root",
        "eligible_count",
        "panel_size",
        "exclusion_proof"
      ]
    }
  },
  {
    "type": "panel.draw",
    "description": "Verifiable draw of an anonymous Freeholder panel for an entrenchment finding.",
    "causeRequired": true,
    "bodySchema": {
      "type": "object",
      "properties": {
        "panel_id": {
          "type": "string",
          "description": "Panel case identifier."
        },
        "chain": {
          "type": "string",
          "description": "Anchoring chain supplying the block."
        },
        "block_height": {
          "type": "integer",
          "description": "Block height used for the draw."
        },
        "block_hash": {
          "type": "string",
          "description": "Hash of the block supplying public randomness."
        },
        "seed": {
          "type": "string",
          "description": "Seed derived from the panel identifier and block hash."
        },
        "eligible_set_root": {
          "type": "string",
          "description": "Commitment root frozen by panel.request."
        },
        "panel_commitment": {
          "type": "string",
          "description": "Commitment to the anonymous drawn panel."
        },
        "panel_size": {
          "type": "integer",
          "description": "Number of panelists drawn."
        },
        "draw_proof": {
          "type": "string",
          "description": "Zero-knowledge proof that the committed panel is the correct draw."
        },
        "missed_block_height": {
          "type": "integer",
          "description": "Originally requested block height, if that height was missed."
        }
      },
      "required": [
        "panel_id",
        "chain",
        "block_height",
        "block_hash",
        "seed",
        "eligible_set_root",
        "panel_commitment",
        "panel_size",
        "draw_proof"
      ]
    }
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
  // Frontend Conformance Specification (docs/frontend-conformance.md §5)
  {
    type: "frontend.build",
    description: "Attestation of a reproducible frontend build hash, so any Client can check the build it is running.",
    causeRequired: false,
    bodySchema: {
      type: "object",
      properties: {
        frontend_id: { type: "string", description: "Stable identifier of the frontend." },
        fork_id: { type: "string", description: "Sister fork that publishes the build, when not the main line." },
        build_hash: { type: "string", description: "Lowercase hex SHA-256 of the canonical build output." },
        hash_method: {
          type: "string",
          description: "How the build hash was computed.",
          enum: ["sha256-file-manifest", "sha256-package"],
        },
        source_repo: { type: "string", description: "Public source repository URL." },
        source_commit: { type: "string", description: "Source commit the build was produced from." },
        build_recipe_hash: { type: "string", description: "SHA-256 of the published build recipe." },
        builders: {
          type: "array",
          description: "Independent builders that reproduced the hash (at least two).",
          items: { type: "string" },
        },
        manifest_hash: { type: "string", description: "SHA-256 of the frontend conformance manifest." },
        status: {
          type: "string",
          description: "Attestation status; a later entry supersedes or revokes an earlier build.",
          enum: ["released", "superseded", "revoked"],
        },
      },
      required: [
        "frontend_id",
        "build_hash",
        "hash_method",
        "source_repo",
        "source_commit",
        "build_recipe_hash",
        "builders",
        "status",
      ],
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
  for (const [key, original] of Object.entries(properties)) {
    const prop = Array.isArray(original.type) ? { ...original, type: original.type[0] as ScalarSchemaType } : original;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function matchesSchemaType(value: unknown, type: string): boolean {
  switch (type) {
    case "null": return value === null;
    case "string": return typeof value === "string";
    case "boolean": return typeof value === "boolean";
    case "integer": return typeof value === "number" && Number.isInteger(value);
    case "number": return typeof value === "number" && Number.isFinite(value);
    case "array": return Array.isArray(value);
    case "object": return isRecord(value);
    default: return false;
  }
}

function validDate(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z)?$/.exec(value);
  if (!m) return false;
  const day = new Date(m[1] + "T00:00:00Z");
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== m[1]) return false;
  if (m[2] !== undefined) {
    return Number(m[2]) < 24 && Number(m[3]) < 60 && Number(m[4]) < 60;
  }
  return true;
}

function checkBody(value: unknown, schema: JsonSchemaProperty | BodyJsonSchema, path: string, errors: string[]): void {
  const types: readonly string[] = typeof schema.type === "string" ? [schema.type] : schema.type;
  if (!types.some((t) => matchesSchemaType(value, t))) {
    errors.push(path + ": expected " + types.join(" or "));
    return;
  }
  if (value === null) return;
  if ("enum" in schema && schema.enum && !schema.enum.includes(value as string | number | boolean)) {
    errors.push(path + ": value is not one of " + schema.enum.join(", "));
  }
  if (Array.isArray(value)) {
    if ("items" in schema && schema.items) {
      const items = schema.items;
      value.forEach((item, i) => checkBody(item, items, path + "." + i, errors));
    }
  } else if (isRecord(value)) {
    for (const key of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(value, key) || value[key] === undefined) {
        errors.push(path + "." + key + ": required field is missing");
      }
    }
    for (const [key, prop] of Object.entries(schema.properties ?? {})) {
      if (Object.prototype.hasOwnProperty.call(value, key) && value[key] !== undefined) {
        checkBody(value[key], prop, path + "." + key, errors);
      }
    }
    if ("additionalProperties" in schema && schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(schema.properties ?? {}, key)) {
          errors.push(path + "." + key + ": unknown field");
        }
      }
    }
  }
}

/** Validate a Founder seat or sunset event body; return an empty list when valid. */
export function validateFounderEventBody(type: string, body: unknown): string[] {
  if (!["seat.finding", "founder.review", "founder.objection", "founder.sunset", "founder.designate",
        "founder.miss", "founder.explain", "panel.request", "panel.draw"].includes(type)) {
    return ["unknown Founder event type: " + type];
  }
  const schema = SCHEMA_BY_TYPE.get(type)!;
  const errors: string[] = [];
  checkBody(body, schema.bodySchema, "body", errors);
  if (errors.length > 0 || !isRecord(body)) return errors;

  const requiredText = (obj: Record<string, unknown>, fields: string[], path: string) => {
    for (const field of fields) {
      const v = obj[field];
      if (typeof v === "string" && v.trim() === "") errors.push(path + "." + field + ": must not be empty");
    }
  };
  const dates = (obj: Record<string, unknown>, fields: string[], path: string) => {
    for (const field of fields) {
      if (obj[field] !== null && obj[field] !== undefined && !validDate(obj[field])) {
        errors.push(path + "." + field + ": expected YYYY-MM-DD or UTC timestamp");
      }
    }
  };

  for (const field of ["verified_freeholders", "signatures", "threshold", "future_block_height",
    "snapshot_seq", "eligible_count", "block_height", "missed_block_height"]) {
    if (typeof body[field] === "number" && (body[field] as number) < 0) {
      errors.push("body." + field + ": must not be negative");
    }
  }

  if (type === "founder.sunset") {
    requiredText(body, ["role", "holder_key", "cause"], "body");
    dates(body, ["sunset_date"], "body");
    if (body.role === "interim_supermajority") {
      if (body.successor_key !== null) errors.push("body.successor_key: interim supermajority retires and requires null");
    } else if (body.successor_key === null && body.replacement_pending === true) {
      // The normal replacement process supplies the missing successor.
    } else if (typeof body.successor_key !== "string" || body.successor_key.trim() === "") {
      errors.push("body.successor_key: designated non-Founder successor is required");
    } else if (body.successor_key === body.holder_key) {
      errors.push("body.successor_key: successor must differ from the holder");
    }
  } else if (type === "founder.review") {
    requiredText(body, ["review_id"], "body");
    dates(body, ["due_date", "published_at"], "body");
    const seen = new Set<string>();
    (body.roles as Record<string, unknown>[]).forEach((r, i) => {
      const path = "body.roles." + i;
      requiredText(r, ["role", "holder_key", "evidence_hash"], path);
      dates(r, ["next_checkpoint"], path);
      if (seen.has(r.role as string)) errors.push(path + ".role: duplicate role");
      seen.add(r.role as string);
      const criteria = r.criteria as string[];
      if (r.decision === "continue") {
        requiredText(r, ["reasons"], path);
        if (criteria.length === 0 || criteria.some((c) => c.trim() === "")) {
          errors.push(path + ".criteria: continuation requires measurable criteria");
        }
        if (r.next_checkpoint === null) errors.push(path + ".next_checkpoint: continuation requires a checkpoint");
      } else if (r.next_checkpoint !== null) {
        errors.push(path + ".next_checkpoint: sunset requires null");
      }
    });
  } else if (type === "founder.objection") {
    requiredText(body, ["review_id", "role"], "body");
    dates(body, ["window_closes"], "body");
    const counts = ["verified_freeholders", "signatures", "threshold"];
    if (counts.some((f) => body[f] !== undefined)) {
      if (!counts.every((f) => body[f] !== undefined)) {
        errors.push("body.threshold: verified_freeholders, signatures and threshold are recorded together");
      } else {
        const expected = objectionThreshold(body.verified_freeholders as number);
        if (body.threshold !== expected) errors.push("body.threshold: expected " + expected);
        if (body.threshold_met !== ((body.signatures as number) >= expected)) {
          errors.push("body.threshold_met: does not match the objection threshold");
        }
      }
    }
  } else if (type === "seat.finding") {
    requiredText(body, ["subject_key", "reasons", "standard", "finding_type"], "body");
    const votesFor = body.votes_for as number;
    const votesTotal = body.votes_total as number;
    if (votesFor < 0 || votesTotal < 0 || votesFor > votesTotal) {
      errors.push("body.votes_for: votes must satisfy 0 <= votes_for <= votes_total");
    }
    if (body.finding_type === "entrenchment") {
      const voters = body.voters as string[];
      if (voters.includes(body.subject_key as string)) {
        errors.push("body.voters: the subject of an entrenchment finding cannot vote");
      }
    }
  } else if (type === "founder.designate") {
    requiredText(body, ["role", "holder_key", "successor_key", "approval_ref"], "body");
    dates(body, ["designated_at"], "body");
    const by = body.designated_by as string[];
    if (!by.some((x) => x.trim() !== "" && x !== body.holder_key)) {
      errors.push("body.designated_by: successor cannot be designated solely by the outgoing holder (TR-9)");
    }
    if (body.successor_key === body.holder_key) {
      errors.push("body.successor_key: successor must differ from the holder");
    }
    if (body.role === "interim_supermajority") {
      errors.push("body.role: interim supermajority retires and has no successor");
    }
  } else if (type === "founder.miss") {
    requiredText(body, ["role", "holder_key", "replacement_process"], "body");
    dates(body, ["due_date", "recorded_at"], "body");
    if (body.miss_type === "successor_designation") {
      const day = (v: unknown) => String(v).slice(0, 10);
      if (day(body.recorded_at) <= day(body.due_date)) {
        errors.push("body.recorded_at: a missing successor is recorded after the designation deadline");
      }
      const expected = /^founding_steward_([1-9]|1[0-2])$/.test(body.role as string) ? "FP.6.7(a)" : "seat.replace";
      if (body.replacement_process !== expected) {
        errors.push("body.replacement_process: expected " + expected);
      }
    }
  } else if (type === "founder.explain") {
    requiredText(body, ["review_id", "role", "holder_key", "reasons"], "body");
    dates(body, ["checkpoint", "published_at", "next_checkpoint"], "body");
    if (errors.length === 0) {
      const day = (v: unknown) => new Date(String(v).slice(0, 10) + "T00:00:00Z");
      const checkpoint = day(body.checkpoint);
      const published = day(body.published_at);
      const next = day(body.next_checkpoint);
      const elapsed = (published.getTime() - checkpoint.getTime()) / 86_400_000;
      if (elapsed < 0 || elapsed > 30) {
        errors.push("body.published_at: explanation must be published within 30 days of the missed checkpoint");
      }
      const year = checkpoint.getUTCFullYear() + 1;
      const month = checkpoint.getUTCMonth();
      const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const limit = new Date(Date.UTC(year, month, Math.min(checkpoint.getUTCDate(), last)));
      if (next <= published) errors.push("body.next_checkpoint: must be after publication");
      if (next > limit) errors.push("body.next_checkpoint: must be no more than 12 months after the missed checkpoint");
    }
    if (Array.isArray(body.criteria)) {
      const criteria = body.criteria as string[];
      if (criteria.length === 0 || criteria.some((c) => c.trim() === "")) {
        errors.push("body.criteria: must contain measurable criteria when present");
      }
    }
  } else if (type === "panel.request" || type === "panel.draw") {
    requiredText(body, Object.keys(body).filter((k) => typeof body[k] === "string"), "body");
    if (body.panel_size !== 21) errors.push("body.panel_size: expected 21");
    if (type === "panel.request" && (body.eligible_count as number) < 21) {
      errors.push("body.eligible_count: at least 21 eligible active Freeholders are required");
    }
    if (type === "panel.draw" && body.missed_block_height !== undefined &&
        (body.block_height as number) <= (body.missed_block_height as number)) {
      errors.push("body.block_height: must follow the missed block height");
    }
  }

  if (type === "founder.sunset" && body.replacement_pending === true && body.successor_key !== null) {
    errors.push("body.replacement_pending: requires a null successor");
  }
  if (type === "seat.finding") {
    if (body.decided_by === "freeholder_panel") {
      if (body.finding_type !== "entrenchment") {
        errors.push("body.finding_type: a Freeholder panel decides entrenchment findings");
      }
      for (const field of ["panel_ref", "result", "tally_proof"]) {
        if (body[field] === undefined) errors.push("body." + field + ": required for a Freeholder panel decision");
      }
      requiredText(body, ["panel_ref", "tally_proof"], "body");
      if ((body.voters as unknown[]).length !== 0) {
        errors.push("body.voters: Freeholder panelists must remain anonymous");
      }
      if (body.votes_total !== 21) errors.push("body.votes_total: expected the full panel of 21");
      const upheld = 3 * (body.votes_for as number) >= 2 * 21;
      if (body.result !== undefined && body.result !== (upheld ? "upheld" : "dismissed")) {
        errors.push("body.result: does not match the panel's two-thirds rule");
      }
    } else if (body.panel_ref !== undefined || body.tally_proof !== undefined) {
      errors.push("body.decided_by: panel fields require decided_by freeholder_panel");
    }
  }
  return errors;
}

/** Objection petition threshold: lesser of 1,000 and 10% of verified Freeholders, minimum one. */
export function objectionThreshold(verifiedFreeholders: number): number {
  return Math.min(1000, Math.max(1, Math.ceil(verifiedFreeholders / 10)));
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
