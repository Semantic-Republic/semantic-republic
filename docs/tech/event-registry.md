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
- `seat.finding` — subject_key (string), reasons (string), standard (string), voters (array), votes_for (integer), votes_total (integer), appeal_ref (string or null), finding_type (string; includes "entrenchment"; required for every entrenchment finding), decided_by (optional string: interim_supermajority / freeholder_panel / civic_court), panel_ref (string; required for a Freeholder panel decision; references panel.draw), result (string: upheld / dismissed; required for a Freeholder panel decision), tally_proof (string; required for a Freeholder panel decision; zero-knowledge proof of the anonymous panel tally). For a Freeholder panel decision, voters is empty and votes_total is entrenchment_panel_size; 14 of 21 upholds. Cause: prior act or null. Threshold from genesis-params (confirmed `"2/3"`).
- `seat.appeal` — finding_ref (string), appellant_key (string), grounds (string). Cause: seat.finding (required).
- `seat.vacate` — subject_key (string), reason (string), inactivity_days (integer or null). Cause: seat.finding or inactivity evidence.
- `seat.replace` — trigger_type (string: signer_floor / committee_floor / unbalanced / missing_successor), signer_floor (integer), committee_floor (integer), current_counts (object), role (string; required when trigger_type is missing_successor). Cause: floor breach, finding.unbalanced or founder.miss (required). (was `seat.replace.trigger`)
- `finding.unbalanced` — description (string), evidence_hash (string). Cause: observed pattern (required).
- `founder.review` — review_id (string), due_date (string), published_at (string), roles (array of objects: role (string), holder_key (string), decision (string: sunset / continue), reasons (string; for continue, the unfinished work and the reasons), criteria (array of strings; measurable criteria), next_checkpoint (string or null), evidence_hash (string)). Cause: genesis.publication or prior founder.review (required). Public Sunset Review four years after Genesis Publication; a second continuation is published as a further `founder.review` whose due_date is the prior checkpoint. A sunset decision has null next_checkpoint. An explanation for a missed checkpoint is recorded as founder.explain.
- `founder.objection` — review_id (string), role (string), threshold_met (boolean; true when the petition meets the lesser of the FP.3.4 threshold of 1,000 and objection_threshold_pct of verified Freeholders, rounded up, minimum one), verified_freeholders (optional integer), signatures (optional integer), threshold (optional integer), window_closes (string; 60 days after publication of the continuation). Cause: founder.review or founder.explain (required). Aggregate only; no Freeholder identities.
- `founder.sunset` — role (string), holder_key (string), sunset_date (string), successor_key (string or null; designated non-Founder successor under Decision 16; null only when the interim supermajority retires or when replacement_pending is true because no successor is designated), replacement_pending (optional boolean; true starts the normal replacement process), mode (string: scheduled / review / missed_deadline / finding), cause (string). Event cause: published sunset schedule for `scheduled`; founder.review for `review`; genesis.publication or founder.review for `missed_deadline`; seat.finding for `finding` (required). `scheduled` publishes the sunset date; the other modes record the transfer or retirement. The twelve Founding Steward seats are `founding_steward_1` through `founding_steward_12` and are refilled under FP.6.7(a). Confirmed Founder sunset in `DECISIONS-1-16.md`. Never affects Freeholder rights, votes or funds.

- `founder.designate` — role (string; Founder-held role), holder_key (string; Key identifier of the outgoing Founder), successor_key (string; Key identifier of the designated non-Founder successor), designated_at (string; Date or UTC timestamp of the designation), designated_by (array of strings; Bodies or persons approving the designation; not solely the outgoing holder (TR-9)), approval_ref (string; Reference to the approving decision). Cause: approving decision or replacement process (required).
- `founder.miss` — role (string; Founder-held role), holder_key (string; Key identifier of the Founder holding the role), miss_type (string: successor_designation / checkpoint; Kind of missed deadline), due_date (string; Missed deadline), recorded_at (string; Date or UTC timestamp when the miss was recorded), replacement_process (string; Replacement process triggered; FP.6.7(a), seat.replace, or none for a checkpoint miss). Cause: genesis.publication for a successor designation; founder.review or founder.explain for a checkpoint (required).
- `founder.explain` — review_id (string; Identifier used for objections to this continuation), role (string; Founder-held role), holder_key (string; Key identifier of the Founder holding the role), checkpoint (string; Missed checkpoint), published_at (string; Date or UTC timestamp of publication), reasons (string; Explanation for the missed checkpoint), next_checkpoint (string; New checkpoint date), criteria (optional array of strings; Measurable criteria; if omitted, the previous checkpoint criteria carry forward), evidence_hash (optional string; Hash of supporting evidence). Cause: founder.miss recording the missed checkpoint, or the founder.review or founder.explain that set it (required).
- `panel.request` — panel_id (string; Panel case identifier), subject_key (string; Key identifier of the Founder subject to the finding), role (string; Founder-held role concerned), reasons (string; Published grounds for the entrenchment finding), chain (string; Anchoring chain supplying the future block), future_block_height (integer; Future block height fixed before the draw), snapshot_seq (integer; Open Record sequence at which the eligible set was frozen), eligible_set_root (string; Commitment root of eligible anonymous case-specific nullifiers), eligible_count (integer; Number of eligible active Freeholders after exclusions), panel_size (integer; Number of panelists to draw), exclusion_proof (string; Proof that the set contains only active Freeholders and excludes Founders and involved persons). Cause: prior act or null.
- `panel.draw` — panel_id (string; Panel case identifier), chain (string; Anchoring chain supplying the block), block_height (integer; Block height used for the draw), block_hash (string; Hash of the block supplying public randomness), seed (string; Seed derived from the panel identifier and block hash), eligible_set_root (string; Commitment root frozen by panel.request), panel_commitment (string; Commitment to the anonymous drawn panel), panel_size (integer; Number of panelists drawn), draw_proof (string; Zero-knowledge proof that the committed panel is the correct draw), missed_block_height (optional integer; Originally requested block height, if that height was missed). Cause: panel.request (required).

## Court

- `court.established` — magistrates (array), effective_seq (integer). Cause: election or founding act (required). Founding-phase placeholder; Steward resolution substitutes until then.
- `court.handover` — effective_seq (integer), retiring_rule (string). Cause: court.established (required).

## Frontends

- `frontend.build` — frontend_id (string), fork_id (string, optional), build_hash (string, lowercase hex SHA-256 of the canonical build output), hash_method (string: sha256-file-manifest / sha256-package), source_repo (string), source_commit (string), build_recipe_hash (string), builders (array, at least two independent builders), manifest_hash (string, optional), status (string: released / superseded / revoked). Cause: prior `frontend.build` for the same frontend_id, or null for the first. Defined in `docs/frontend-conformance.md` §5.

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
