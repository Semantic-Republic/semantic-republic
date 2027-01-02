# Conformance Suite

Supports EA.3.2 (Invariants) and EA.5.2 (conformance).

## What runs today

| Check | Command | Meaning |
|---|---|---|
| Mapping | `python3 conformance/check_mapping.py` | Every Invariant in the Charter list (EA.3.2) appears in `invariants.json` and has a named test `test_InvariantNN_`. |
| Enduring Core fixity | `python3 conformance/check_core_fixity.py` | Preamble / Article I hash matches `enduring-core.sha256`. |
| Founder sunset | `python3 tools/founder_sunset_check.py --self-test` | Self-tests for the confirmed Founder sunset rule (Decision 16): default transfer, continuation limits, automatic transfer, hard stop, and no effect on funds. Partial check of Invariant 30. |
| Named Invariant tests | `cd conformance && forge test -vv` | `test/InvariantConformance.t.sol` has one named test per Invariant. **All 36 call `vm.skip(true)`**, because no Invariant can be tested in full with the components in this repository yet. |
| Partial checks | `cd conformance && forge test -vv` | 61 tests (11 fuzz tests) across `test/InvariantPartial.t.sol` (29), `test/InvariantPartialCrypto.t.sol` (12), `test/InvariantPartialGovernance.t.sol` (14), and `test/InvariantPartialVoting.t.sol` (6). Each checks one part of an Invariant against the 14 implemented §4 contracts, the swappable voting engines (`TokenMaciVotingEngine` and `SemaphoreVotingAdapter`), the BN254 Groth16 verifiers (`Groth16EnrollmentVerifier`, `Groth16HeartbeatVerifier`, `Groth16ParkedVerifier`, and `Groth16MaciVerifier`), and the Semaphore verifier. |
| Frontend manifests | `python3 conformance/frontend/check_frontend_manifest.py MANIFEST.json` | A frontend conformance manifest matches `conformance/frontend/manifest.schema.json` and the checklist in `conformance/frontend/checklist.json` (`docs/frontend-conformance.md`). `--self-test` checks the checker against its fixtures. |

Or from the repo root: `make conformance` (needs `contracts/lib/forge-std` and the contract npm dependencies; see `QUICKSTART.md`).

## Placeholder policy

`test/InvariantConformance.t.sol` is a **scaffold**. Each pending test is labeled
as a placeholder and skipped. A skipped stub:

- does **not** count as a passing proof of the Invariant;
- exists so CI fails if an Invariant lacks a named test entry;
- must be replaced with a real assertion before that Invariant is claimed as met.

Do not remove `vm.skip(true)` to force a green pass. Implement the check, then
delete the skip.

## Partial checks (27 of 36 Invariants)

A partial check tests one part of an Invariant. Its name contains `partial` and
says which part it covers, and its comment lists what it does not cover. **A
passing partial check does not mean the Invariant is met.** The Invariant's named
test stays skipped until the whole Invariant can be tested.

| Invariant | Partial checks | Part covered | Not covered |
|---|---|---|---|
| 1 One person, one vote | 3 | One credential is recorded at most once per action scope in `ActionNullifiers`; the scope and nullifier are bound to the Semaphore proof. | No weighting by money, stake, activity, tenure, reputation or score (no tally exists); a second device; re-binding. |
| 2 Each person, once | 5 | One DUN enrolls at most once, including through a different Attester key, after batch flush, and in another district; only `EnrollmentGate` can consume a DUN; `Groth16EnrollmentVerifier` rejects tampered public signals and BN254 scalar-field overflows. | Off-chain OPRF uniqueness across physical documents; re-binding exception. |
| 3 Persons only | 5 | Acting, enrolling, and refreshing heartbeats require valid zero-knowledge proofs; removed credentials cannot act once the old root expires; `HeartbeatGate` with `Groth16HeartbeatVerifier` rejects tampered/replayed proofs, wrong epochs, zero nullifiers, and stale enrolled, revocation, or oracle-key roots. | Off-chain liveness proofing inside the wallet. |
| 4 No Freeholder is scored | 1 | None of the 14 implemented contracts exposes per-Freeholder scoring, ranking, rating, reputation, weight, tier, or karma selectors. | Off-chain services, UIs, and future voting or proposal contracts. |
| 5 Only power is named | 2 | `POARegistry` requires at least two distinct authorized verifiers, rejects duplicate or unknown verifiers, rejects expired or unscoped delegates, and blocks delegates from principal-only actions. | Off-chain Service Name isolation and Freeholder-path PII scanning across APIs and the Open Record. |
| 6 Freeholders are anonymous | 4 | Events of `EnrollmentGate`, `DistrictGroups`, `UniquenessSet`, `HeartbeatGate`, and `ParkedSet` carry no identity commitment, DUN, nullifier, or park tag; none of the 14 implemented contracts answers member-listing calls. | Semaphore `MembersAdded` events (public group data by design); transaction calldata; the Open Record; public APIs. |
| 7 No unmasking | 1 | `EnrollmentGate` enforces batching delay before inserting into `DistrictGroups`; real `Groth16HeartbeatVerifier` proofs across epochs produce distinct, unlinkable nullifiers and active commitments that never equal the enrolled commitment. | Network, mempool, and RPC correlation; full off-chain red-team linkage tests. |
| 8 Ballots are secret and receipt-free | 3 | `TokenMaciVotingEngine` declares itself receipt-free while the direct `SemaphoreVotingAdapter` does not; every published message, whether a vote or a key change, uses the same entry point and the same fixed 10-word ciphertext shape, and `MessagePublished` logs only the index, ephemeral key, ciphertext, and new root; the engine exposes no per-voter ballot, receipt, or vote-choice view; in the checked-in coercion-resistance fixture, verified with real BN254 Groth16 proofs, a later ballot overrides a coerced earlier vote (2 For, 0 Against). | Cryptographic receipt-freeness and ciphertext indistinguishability analysis; hybrid ML-KEM encryption; the 5-of-7 threshold tally committee (a single coordinator key is used today); wallet-side key storage. |
| 9 Counts are verifiable | 3 | `finalizeTally` publishes a tally only after every encrypted message is processed and only with a valid Groth16 tally proof bound to the on-chain message root, coordinator key hash, and final state root; tampered proofs, forged totals, skipped batches, and mismatched roots are rejected; the finalized tally is publicly readable by any address and conserves votes; any observer can mark a poll timed out when the coordinator stalls past the tally deadline. | An independent second re-tally implementation; tally committee threshold replacement; publication of tally data on the Open Record. |
| 10 Collect the least, keep it the shortest, publish only aggregates above the floor | 2 | `ParkedSet` enforces at least 20 dummy commitments per batch, suppresses counts below the 100-member band (reporting 0), and reports rounded multiples of 100 above the floor; retired roots in `AttesterRegistry` expire after `rootWindow`. | Off-chain data inventory, retention schedules, and aggregate floor suppression across civic signals and Open Record exports. |
| 11 No single gatekeeper | 3 | After one Attester network is suspended or revoked, enrollment continues through another network using real Enrollment Circuit proofs; a single Death Oracle cannot suspend a tag, and removing one of three Death Oracles leaves the remaining two able to submit a 2-of-3 match. | Removal of an OPRF node; vendors; government identity. |
| 14 The Republic never holds the money | 2 (shared with 15/16) | None of the 14 implemented contracts accepts or holds ETH. | External custodians and release confirmations. |
| 15 Stakes are personal | 2 (1 shared with 14) | None of the 14 implemented contracts exposes ERC-20, ERC-721, or ERC-1155 transfer or approval selectors. | Stake positions and Escrow claims (not built). |
| 16 Pause, not funds | 3 (1 shared with 14) | No implemented contract accepts or holds ETH; missed heartbeats pause active status only by absence after the 30-day grace period and restore cleanly in the next epoch using `Groth16HeartbeatVerifier`. | Principal refunds in stake and escrow contracts (not built). |
| 20 Equal terms, neutral order, right of reply | 1 | Every Public Office Account operates under identical verifier thresholds and action scopes, exposes `AuditKind.Reply` referencing prior entries, and retains reply rights during an active `SafetyPause`. | UI neutral/random ordering and off-chain candidate comparison views. |
| 21 The record of power is public, signed and append-only | 2 | `POARegistry` appends edits referencing prior sequence numbers without mutating earlier entries, rejects out-of-bounds `refSeq`, chains principal key rotations into the Audit Log and `globalAuditHash`, and preserves logs after archiving. | Open Record mirroring and off-chain replay verifiers. |
| 22 No dual-hatting | 4 | `ParkedSet` enforces 30-day batching, at least 20 dummy commitments, 24-month cooling-off, and park/unpark proof domain separation via `Groth16ParkedVerifier`; `POARegistry` onboarding forwards park tags via `queueParkByRegistrar` without storing or emitting the tag, and unauthorized callers cannot invoke `queueParkByRegistrar`. | In-circuit role-action non-membership proofs. |
| 23 Due process | 3 | A 2-of-3 death match cannot be sealed before the 30-day rebuttal window closes; accredited rebuttal clears suspension within the window and fails once closed; fraud revocation requires `onlyReviewJury` and a non-zero reason hash, and both sealed and fraud-revoked credentials can be overturned by the Review Jury on appeal. | Jury selection VRF, commit-reveal voting, and off-chain notice delivery. |
| 24 Open by default | 1 | Public read views across all implemented contracts are permissionless and free for any unprivileged address, while exposing no Freeholder list. | Open-source license audit of off-chain deployments and legal exclusivity review. |
| 27 Free to leave and fork | 1 | No implemented contract exposes an exit lock or departure list, and any unprivileged address can permissionlessly read every state root needed to snapshot a fork. | Wallet SDK credential export and end-to-end fork migration tooling. |
| 28 Lawful operation; suspension, never silent alteration | 3 | `SafetyPause` enforces non-zero reason hashes, rejects forbidden scopes outside `ALLOWED_SCOPES_MASK`, records full reason publication against the 24-hour deadline, auto-expires after 72 hours, and restricts extensions to governance; `UpgradeGate` enforces Charter hash equality, manifest/conformance equality, Fidelity clearance, and timelocks. | Legal-necessity 7-day off-chain basis review and Capture Watch review workflow. |
| 29 Software never amends the Charter | 2 | `CharterAnchor` rejects zero hashes and is immutable; `UpgradeGate` enforces Charter hash equality, manifest/conformance equality, Fidelity clearance, 14-day standard and 30-day verifier/circuit timelocks, and blocks execution while `SafetyPause` covers upgrade execution. | Off-chain CI attestation signing and constitutional review process. |
| 30 Capture resistance | 2 | A 2-jurisdiction guardian minority cannot trigger `SafetyPause`, guardian rotation cannot collapse jurisdiction diversity below 3, cooldown blocks consecutive pause cycling, `UpgradeGate` requires an active pause for emergency upgrades, and removing one of five checkpoint signers leaves `CheckpointPublisher` able to publish with 3 of the remaining 4. | Off-chain Threat Register maintenance, sequencer forced inclusion, relayer failover, and OPRF threshold rotation. |
| 32 Crypto-agility | 2 | Governance can hot-swap the Enrollment, Heartbeat, and ParkedSet proof verifiers behind their interfaces without resetting `DistrictGroups`, `UniquenessSet`, active groups, or `ParkedSet` state (no in-person re-enrollment); unauthorized callers cannot swap verifiers; `UpgradeGate` enforces the 30-day `VerifierOrCircuit` timelock. | Semaphore internal hash/curve swap, transport KEM agility, and a second production proof backend. |
| 34 One open, provable record | 1 | `CheckpointPublisher` anchors the Open Record Merkle root on-chain with non-decreasing `treeSize`, domain-separated quorum signatures (rejecting duplicate or unknown signers and zero hashes), and permissionless lookup by sequence and tree size. | Full off-chain Open Record log replay, suppression-entry roll-ups, and multi-client conformance tests (covered separately in `apps/record-explorer`). |
| 35 Ballots are unlinkable to identity | 1 | The same credential acting in two scopes via real Semaphore proofs produces distinct, unlinkable nullifiers; `ActionRecorded` events never contain the identity commitment. | Ballot Token claim-to-cast unlinkability and tally committee red-team linkage tests. |
| 36 No single point of failure in voting | 1 | Any unprivileged EOA can directly submit `EnrollmentGate.enroll`, `ParkedSet.queuePark`, and `ActionNullifiers.act` with no relayer allowlist or paymaster gate, and removing one Death Oracle does not disrupt actions or enrollment. | L2-to-Standby-Chain migration, Gas Reserve failover, tally committee threshold replacement, and client distribution failover. |

## Invariants outside current on-chain scope (9 of 36)

These 9 Invariants depend on components not yet built on-chain or on legal,
editorial, or off-chain operational rules. None has a partial contract check:

| Invariant | Why outside current on-chain scope |
|---|---|
| 12 No payment conditioned on an official's act | Requires disbursement, bounty, and conditional-trigger contracts (not yet built). |
| 13 No Republic value to covered persons or to any political arm | Requires disbursement contracts, a Covered Person Registry, and a political-arm registry (not yet built). |
| 17 Clean Vote | Requires Idea Token, Lawful Path, and Enactment Oracle contracts (not yet built). |
| 18 Sealed until polls close | Requires Civic Signal polling, threshold decryption, and Official Close contracts (not yet built). |
| 19 A measurement, never an accusation | Requires Variance Report templates and lawful escalation workflows (off-chain / not yet built). |
| 25 Serve and complement, never impersonate | Interface copy, naming, and disclosure rules (UI and organizational; not on-chain). |
| 26 The Republic endorses no one | Editorial and output scanning rules (UI and publication layer; not on-chain). |
| 31 Agents propose, people decide | Requires Agent interfaces and an Agent Action Log contract (not yet built). |
| 33 Post-quantum by default | Requires on-chain Dual-Proof Mode pairing classical proofs with a post-quantum STARK verifier (specified in §16 and ADR-003; not yet implemented on-chain). |
