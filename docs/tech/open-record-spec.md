# Open Record Specification — Core

**Pointers (do not duplicate here):**
- Event types → `event-registry.md`
- Full conformance suite 1–44 → `conformance-tests.md`
- Launch checklist → `checklist.yaml`
- Genesis parameters (confirmed floors; fee cap deferred) → `genesis-params.sample.yaml`

---

## 1. Role

The Open Record is the **primary** append-only store for Civic Events and the vote message log (Decision 13). Chains carry anchoring hashes only. Spec-first: a small permanent signed specification; first implementation replaceable (Trillian Tessera or sigsum permitted); second independent implementation required before ratification (Decision 1).

---

## 2. Event schema

Every Civic Event is a JSON object in canonical form (**RFC 8785 / JCS**). Required fields:

| Field | Meaning |
|-------|---------|
| `schema` | Version identifier of the event schema |
| `type` | String from the type registry |
| `seq` | Strictly increasing integer sequence number |
| `time` | RFC 3339 timestamp (UTC) |
| `prev` | Hash of the immediately preceding entry (`null` only for genesis) |
| `actor` | Public key or role identifier of the producing body or office |
| `subject` | Optional reference to another entity or event |
| `body` | Type-specific payload (JSON object) |
| `cause` | Optional reference to a prior event that caused this one (`null` only where the type registry explicitly permits it) |
| `sig` | Array of signatures |

**Entry hash** = `SHA-256(0x02 ‖ JCS(entry without sig) ‖ JCS(sig))`.  
Prefix `0x02` is a founding default.

Signatures are produced and verified under the algorithm set required at that `seq`. For the first kit the required set is **Ed25519 and ML-DSA** (both must verify). For checkpoint and root keys, SLH-DSA is also required, in addition to both (Decision 4).

---

## 3. Type registry

The type registry is part of the permanent specification. Each type has a plain-language description, a JSON Schema, and a statement of whether `cause` may be null. Old versions remain readable forever; changes pass through the Upgrade Gate.

**Authoritative merged list:** `event-registry.md` (naming: `domain.verb`; Open Record core types merged with oath / seat / review / ceremony / process types). Charter-mandated types listed only by name (`lawful_path.*`, `organizer.*`, `funding.*`, `referral.*`, `suspension.*`, `court.filing` / `notice` / `hearing` / `decision` / `appeal` / `recusal`, `idea.sponsor_threshold`, `drill.*`, `steward.resolution`, `incorporation.*`) still need field/cause detail before the registry freezes; they are **not invented here**.

Test 12 (`conformance-tests.md`) checks coverage of the full required set.

---

## 4. Hash chain, Merkle tree, receipts, consistency proofs

- **Hash chain.** Each entry commits to `prev`. The genesis entry has `prev = null`.
- **Merkle tree.** RFC 6962 / **RFC 9162**, SHA-256. Leaf prefix `0x00`, internal-node prefix `0x01`. The tree root is the commitment used in checkpoints.
- **Inclusion receipt.** For every event: entry hash, Merkle path, tree size, and the checkpoint (or signed tree head) against which it is verified. A reader can verify the receipt on their own device without trusting the server.
- **Consistency proofs.** Between any two checkpoints (or signed tree heads) a consistency proof demonstrates that the later tree is a pure extension of the earlier tree. Required in the permanent core.

---

## 5. Checkpoint and signing rules

- A checkpoint is a signed commitment to the entire log (tree root + tree size + `seq` range).
- Minimum cadence: **daily**. Signed tree heads may be issued more frequently (10 min candidate; open parameter).
- Signing is **signer-agnostic**: configurable public keys with a threshold (**3-of-5**). Both Ed25519 and ML-DSA signatures are required from each participating signer. Each signer also supplies an SLH-DSA signature, which adds to and never replaces either required algorithm (Decisions 3–4).
- Founder-run **starter mode** is permitted until ratification, at which point at least three of the five signers must be independent.
- Checkpoints are anchored (**hashes only**). The first kit uses a private local-network dry run; public multi-chain anchors begin just before Genesis Publication (Decision 2). Private dry-runs never count for the earliest-anchor name tie-break (Decision 15). Equal public-anchor times: default coin-flip via pre-published `tie_rule.height` (chain + future block height; next height on the same chain if missed); `merge.ratify` optional when both sides prefer merge.

---

## 6. Algorithm agility (versioned by `seq`)

The permanent specification defines a path for adding or retiring signature, hash and KEM algorithms without breaking old entries. Each `seq` records the algorithm set required at that point. Old entries continue to verify under the algorithm set that was required when they were created.

A new algorithm is introduced by a `policy.algorithm` event (or equivalent) that names:
- the new set,
- the first `seq` at which it applies,
- evidence that the second independent implementation supports it.

Retirement follows the same path and never invalidates prior entries. Both Ed25519 and ML-DSA remain required until an explicit, reviewed change is ratified.

---

## 7. Split-view / equivocation

A witness or cross-check requirement is part of the permanent core. Independent witnesses (or a set of mirrors) periodically exchange signed tree heads. Any divergence in history is a conformance defect and is itself recorded as a Civic Event. A log cannot show different histories to different readers.

---

## 8. Minimal permanent core versus replaceable implementation

**Permanent core (the specification itself):**
- Event schema and canonicalization rules (JCS / RFC 8785)
- Type registry (including the requirement that all Charter-mandated Civic Event types exist)
- Hash-chain and entry-hash rules
- Merkle-tree construction (RFC 9162, prefixes, SHA-256)
- Signature algorithm requirements (Ed25519 + ML-DSA both required)
- Receipt and consistency-proof formats
- Suppression and withholding rules
- Checkpoint format and threshold rules
- Algorithm-agility and split-view / witness rules
- CC0 dedication for the Record, schema and checkpoints

**Replaceable implementation:**
- Log server, storage engine, query API, search index, mirror network, and any particular library (Trillian Tessera or sigsum may be the first implementation).
- The first implementation is explicitly replaceable. A second independent implementation is required before ratification.

---

## 9. Second-independent-implementation requirement

Before ratification a second implementation, written independently of the first, must exist and must pass the full conformance suite against the same permanent specification.

**How to test:**
- Both implementations are given identical genesis parameters and the same sequence of signed events.
- The conformance suite is run against each. Both must produce identical entry hashes, identical Merkle roots, identical receipts, and identical consistency proofs.
- A cross-check harness feeds events produced by one implementation into the other and verifies that receipts and consistency proofs remain valid.
- Any divergence is a conformance failure. The second implementation must not share code, libraries or build pipelines with the first beyond the public specification and test vectors.

---

## 10. Withholding and suppression

- **Suppression.** Counts of Freeholder activity below the floor (read from the latest `policy.floor` event, default **10**, not yet confirmed) are replaced by the string “fewer than 10” and a roll-up. Every suppression is itself logged as a `record.suppression` event before the aggregate is published. Officials, staffers, money, rules, body votes and the Record itself are never suppressed.
- **Withholding.** A court-ordered payload may be withheld. The hash and position remain; a `record.withheld` event records the withholding notice. The permanent core never deletes an entry.
- Detection is performed by the conformance suite (replay must show every held count has a corresponding suppression event; never-held facts must appear).

---

## 11. CC0 export

The Record, schema and checkpoints are dedicated to the public domain under **CC0**. Bulk exports are provided as JSON Lines plus the corresponding checkpoint, one file per day. A stable, documented, free query API (no account required) is part of the permanent core. Equal per-IP rate limits apply. Anyone may mirror; clients implement mirror failover.

---

## 12. Founding default parameters

- Suppression floor of **10**
- Entry-hash prefix **`0x02`**
- Intermediate signed tree-head cadence of **10 minutes**

These are founding defaults. Signer / committee floors, inactivity, and seat-finding threshold are confirmed in `genesis-params.sample.yaml`, not here.

---

## 13. Conformance-test pointers

Open Record core and related launch/founding tests live in `conformance-tests.md`:

| Band | Coverage |
|------|----------|
| **1–18** | Genesis/seq, hash chain, entry hash, Merkle, receipts, consistency, dual-sig, threshold, cause, suppression, withholding, registry coverage, client vectors, Inv. 34 replay, second-impl cross-check, CC0 export, schema evolution, no personal data |
| **19–22** | Split-view / equivocation; algorithm agility; private anchoring dry run; launch-checklist gates |
| **23–38** | Process / oath / seat / merge / floors / sunset / attestation |
| **39–44** | Formal-model / tally / **committee organization independence** (test 42) |

Pass criteria are stated in `conformance-tests.md`. This file does not restate them.

---

## 14. Open questions (not resolved here)

- Exact JSON Schema field sets for Charter-mandated types still listed by name only in the registry.
- Precise witness / cross-check protocol and minimum number of independent witnesses.
- Whether an optional chain commitment path records full message hashes or only checkpoint roots.
- Cadence of intermediate signed tree heads (10 min candidate).
- Exact mirror-failover behavior.
- Checklist deadlines remain **loose / fluid** planning targets; right over arbitrary windows. Misses still log as `checklist.miss`.
