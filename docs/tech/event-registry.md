# Merged event-type registry

**Naming rule:** `domain.verb` (exactly two parts). Three-part names flattened — see map below.  
**Test 12** checks presence of the full required set.

---

## Open Record / founding core

- `charter.sign` — charter_hash (string), signer_public_key (object). Cause: null permitted for initial.
- `charter.hash` — charter_hash (string). Cause: null permitted.
- `genesis.publication` — publication_hash (string). Cause: charter.sign or null.
- `key.publish` — public_key (object), alg_set (array). Cause: null or prior key event.
- `key.revoke` — public_key (object), reason (string). Cause: seat.vacate or explicit act (required).
- `checkpoint` — tree_root (string), tree_size (integer), seq_range (object). Cause: null permitted.
- `record.suppression` — aggregate_ref (string), floor (integer). Cause: policy.floor (required).
- `record.withheld` — entry_hash (string), position (integer), notice (string). Cause: court order or null.
- `policy.floor` — floor (integer). Cause: null or prior policy.
- `policy.algorithm` — alg_set (array), first_seq (integer). Cause: null or prior policy.
- `agent.receipt` — action (string), receipt_hash (string). Cause: prior event (required).

## Checklist, params, tie, review, models, ceremony

- `checklist.miss` — step_id (string), evidence_hash (string). Cause: checklist step (null only if none).
- `params.publish` — params_hash (string). Cause: null permitted for initial.
- `tie_rule.height` — chain (string), future_height (integer), recorded_at_seq (integer, set by the log), first_public_anchor_ref (string or null). Cause: null permitted. Must precede any public anchor. Default equal-time tie-break: one bit of the named block hash; if the height is missed, the next published height on the same chain. `merge.ratify` remains optional.
- `review.commission` — reviewer_identity (string), scope (string). Cause: formal-model document hash (required).
- `review.receive` — review_hash (string), commission_ref (string). Cause: review.commission (required).
- `models.publish` — model_hashes (array), review_hash (string). Cause: review.receive (required).
- `ceremony.transcript` — committee_members (array), organizations (array; per-ceremony key-holding groups, not standing political brands), transcript_hash (string). Cause: models.publish (required). Group mapping must already be self-published on the Open Record.
- `key.destruction` — ceremony_ref (string), attestation_hash (string). Cause: ceremony.transcript (required).

## Signers, committee, merge, process

- `signer.update` — action (string), public_keys (object), starter_mode (bool). Cause: prior signer event or null for first.
- `committee.update` — action (string), members (array), organizations (array; per-ceremony key-holding groups). Cause: prior committee event or null for first.
- `merge.ratify` — merge_act_hash (string), participating_signers (array). Cause: signed merge act (required).
- `process.ratify` — prior_gates (array). Cause: second-implementation evidence and models.publish (required). (was `ratification`)

## Oath and seats

- `oath.publish` — oath_text (string), jurisdiction (string), citizenship_attestation (string; signed self-attestation, not a verification), signer_public_key (object). Cause: null permitted for initial.
- `seat.finding` — subject_key (string), reasons (string), standard (string), voters (array), votes_for (integer), votes_total (integer), appeal_ref (string or null), finding_type (string; includes "entrenchment"; required for every entrenchment finding). Cause: prior act or null. Threshold from genesis-params (confirmed `"2/3"`).
- `seat.appeal` — finding_ref (string), appellant_key (string), grounds (string). Cause: seat.finding (required).
- `seat.vacate` — subject_key (string), reason (string), inactivity_days (integer or null). Cause: seat.finding or inactivity evidence.
- `seat.replace` — trigger_type (string: signer_floor / committee_floor / unbalanced), signer_floor (integer), committee_floor (integer), current_counts (object). Cause: floor breach or finding.unbalanced (required). (was `seat.replace.trigger`)
- `finding.unbalanced` — description (string), evidence_hash (string). Cause: observed pattern (required).
- `founder.review` — review_id (string), due_date (string), published_at (string), roles (array of objects: role (string), holder_key (string), decision (string: sunset / continue), reasons (string; for continue, the unfinished work and the reasons), criteria (array of strings; measurable criteria), next_checkpoint (string or null), evidence_hash (string)). Cause: genesis.publication or prior founder.review (required). Public Sunset Review four years after Genesis Publication; a second continuation is published as a further `founder.review` whose due_date is the prior checkpoint. A sunset decision has null next_checkpoint.
- `founder.objection` — review_id (string), role (string), threshold_met (boolean; true when the petition meets FP.3.4, 1,000 verified Freeholders), window_closes (string; 60 days after publication of the continuation). Cause: founder.review (required). Aggregate only; no Freeholder identities.
- `founder.sunset` — role (string), holder_key (string), sunset_date (string), successor_key (string or null; designated non-Founder successor under Decision 16; null only when the interim supermajority retires), mode (string: scheduled / review / missed_deadline / finding), cause (string). Event cause: published sunset schedule for `scheduled`; founder.review for `review`; genesis.publication or founder.review for `missed_deadline`; seat.finding for `finding` (required). `scheduled` publishes the sunset date; the other modes record the transfer or retirement. Confirmed Founder sunset in `DECISIONS-1-16.md`. Never affects Freeholder rights, votes or funds.

## Court

- `court.established` — magistrates (array), effective_seq (integer). Cause: election or founding act (required). Founding-phase placeholder; Steward resolution substitutes until then.
- `court.handover` — effective_seq (integer), retiring_rule (string). Cause: court.established (required).

## Charter-mandated types (names only — fields not yet specified)

These remain in the registry with the same field/cause pattern (identifier fields + cause referencing the prior act), but field lists are **not invented here**. Fold field/cause detail in a later pass from Charter / Open Record sources before the registry freezes:

- `lawful_path.*`
- `organizer.*`
- `funding.*`
- `referral.*`
- `suspension.*`
- `court.filing` / `court.notice` / `court.hearing` / `court.decision` / `court.appeal` / `court.recusal`
- `idea.sponsor_threshold`
- `drill.result` / `drill.failure`
- `steward.resolution`
- `incorporation.*`

Test 12 still expects the full required set to be present once those fields are filled.

---

## Naming map (old → new)

Rule: `domain.verb` (exactly two parts).

| Old | New |
|---|---|
| `ratification` | `process.ratify` |
| `seat.replace.trigger` | `seat.replace` |
| `finding.unbalanced` | `finding.unbalanced` (unchanged; already compliant) |
| `trigger_type` value `unbalanced_voting` | `unbalanced` |

All registry entries, tests, and glossary references in this kit use the new names.
