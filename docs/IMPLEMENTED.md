# Implemented versus specified

This table states what this repository contains today versus what the Credential
Specification (`docs/charter/semantic-republic-spec-credential.md`) and related
ADRs describe. It is a status map only. The Founding Charter remains the
canonical text; every rule in code yields to it.

Status key:

- **Implemented** — source in this repository with passing unit tests (or a
  documented runnable prototype).
- **Draft** — source present; not production-ready; ceremony, verifier wiring,
  or audits still outstanding.
- **Specified** — described in the Credential Specification or an ADR; no
  matching implementation in this repository yet.
- **Scaffold** — test or doc placeholder that does not yet prove the claim.

## Contracts (Credential Specification §4)

| Component | Spec | Status | Location |
|---|---|---|---|
| `AttesterRegistry` | §4.1 | Implemented | `contracts/src/AttesterRegistry.sol` |
| `UniquenessSet` | §4.2 | Implemented | `contracts/src/UniquenessSet.sol` |
| `EnrollmentGate` | §4.3 | Implemented | `contracts/src/EnrollmentGate.sol` |
| `DistrictGroups` | §4.4 | Implemented | `contracts/src/DistrictGroups.sol` |
| `HeartbeatGate` | §4.5 / §6 | Implemented | `contracts/src/HeartbeatGate.sol` |
| `ActionNullifiers` | §4.6 | Implemented | `contracts/src/ActionNullifiers.sol` |
| `RevocationRegistry` | §4.7 | Implemented | `contracts/src/RevocationRegistry.sol` |
| `ParkedSet` | §4.8 | Implemented | `contracts/src/ParkedSet.sol` |
| `POARegistry` | §4.9 | Implemented | `contracts/src/POARegistry.sol` |
| `UpgradeGate` | §4.10 / §10 | Implemented | `contracts/src/UpgradeGate.sol` |
| `SafetyPause` | §4.10 / §10 | Implemented | `contracts/src/SafetyPause.sol` |
| `CheckpointPublisher` | §4.10 / §11 | Implemented | `contracts/src/CheckpointPublisher.sol` |
| `CharterAnchor` | (support) | Implemented | `contracts/src/CharterAnchor.sol` |
| `Roles` | (support) | Implemented | `contracts/src/Roles.sol` |

Milestone context: all 14 on-chain contracts in Credential Specification §4 are
implemented under `contracts/src/`, covering **M3** (on-chain registry
skeleton), **M4** (credential lifecycle: `HeartbeatGate`,
`RevocationRegistry`, `ParkedSet`), and **M5** (governance, safety, and
continuity: `POARegistry`, `UpgradeGate`, `SafetyPause`,
`CheckpointPublisher`).

## Circuits and proofs

| Component | Spec / ADR | Status | Location |
|---|---|---|---|
| Clean-room BN254 Groth16 verifier library | §7; ADR-002; ADR-006 | Implemented (dev setup) | `contracts/src/verifiers/Groth16BN254.sol` (Apache-2.0, EIP-196/197 precompiles, strict scalar-field checks) |
| Enrollment circuit & Solidity verifier | §7.1; ADR-002; ADR-005 | Draft (dev Powers of Tau) | `circuits/enrollment/src/enrollment.circom`, `contracts/src/verifiers/Groth16EnrollmentVerifier.sol`, `EnrollmentGroth16Verifier.sol` |
| Heartbeat circuit & Solidity verifier | §6.2; §7.2; ADR-002 | Draft (dev Powers of Tau) | `circuits/heartbeat/src/heartbeat.circom`, `contracts/src/verifiers/Groth16HeartbeatVerifier.sol`, `HeartbeatGroth16Verifier.sol` |
| ParkedSet circuit & Solidity verifier | §4.8; Invariant 22; ADR-002 | Draft (dev Powers of Tau) | `circuits/parked/src/parked.circom`, `contracts/src/verifiers/Groth16ParkedVerifier.sol`, `ParkedGroth16Verifier.sol` |
| Semaphore fixtures (test proofs) | ADR-002 | Implemented | `circuits/fixtures-gen/`; fixtures under `contracts/test/fixtures/` |
| Powers of Tau & Phase-2 ceremony harness | §7; ADR-002 | Implemented (tooling) | `circuits/ceremony/` (`sr-ceremony` CLI, standalone transcript verifier, Apache-2.0 `Groth16BN254` VK exporter, Open Record attestation builder) and [docs/ceremony.md](ceremony.md) |
| Production ceremony keys & audit | §7; ADR-002 | Specified | checked-in keys use local development Powers of Tau only; public multi-party execution and independent audit remain required before pilot |
| Post-quantum STARK twin | §16.4; ADR-003 | Draft prototype | `circuits/pq-twin/run-prototype.sh` (Winterfell demo; not a product verifier) |
| Dual-Proof Mode on-chain | §16; Invariant 33 | Specified | — |

## Applications and SDKs

| Component | Spec | Status | Location |
|---|---|---|---|
| Open Record explorer (mock) | Article V; `docs/spec/open-record.md` | Implemented (prototype) | `apps/record-explorer/` |
| Wallet SDK (minimal) | §14.1 | Implemented (dev prototype) | `wallet-sdk/` (Semaphore v4 identity/storage, scoped nullifiers, live action proofs, Enrollment/Heartbeat proof helpers using dev Powers of Tau keys) |
| Launch ceremony / genesis tooling | `docs/tech/checklist.yaml` | Partial | checklist and sample params; `tools/launch_checklist_verify.py` checks the checklist DAG, gate evidence, prerequisites, and signing, anchoring, pilot, merge, and ratification readiness (gate 8); `tools/seat_inactivity_check.py` reports seats past the confirmed 90-day inactivity window (Decision 16). `tools/founder_sunset_check.py` computes the required state of each Founder-held role under the confirmed Founder sunset rule (Decision 16); the record explorer lists and filters the sunset events |
| Swappable voting engine & Token-MACI | F-R.16; CS.5; Decision 5 | Implemented (contracts, Circom circuits & SDK) | `VotingEngineRegistry.sol`, `SemaphoreVotingAdapter.sol`, `TokenMaciVotingEngine.sol`, `Groth16MaciVerifier.sol`, `circuits/maci/` (`maci_process_messages.circom`, `maci_tally.circom`), `contracts/test/TokenMaciGroth16E2E.t.sol`, `wallet-sdk/src/maci.ts`, and [docs/token-maci-voting.md](token-maci-voting.md) (public Powers of Tau ceremony and threshold tally DKG remain separate milestones) |
| Local enroll → heartbeat → vote demo | §5; §6; §15 | Implemented (local Anvil) | `wallet-sdk/src/demo.ts` (`npm run demo:e2e`), `contracts/script/WalletDemo.s.sol` (real dev Groth16 verifiers + live Semaphore v4 `ActionNullifiers` voting + Open Record verification; the receipt-free Token-MACI engine is exercised separately by `contracts/test/TokenMaciGroth16E2E.t.sol`) |

## Open Record core (`apps/record-explorer/`)

| Component | Spec | Status | Location |
|---|---|---|---|
| Hash-chained log, RFC 9162 Merkle tree, inclusion receipts | `open-record.md` §2–§4 | Implemented (prototype) | `src/core.ts`, `src/log.ts` |
| Consistency proofs and verifier (RFC 9162 §2.1.4) | `open-record.md` §4 | Implemented (prototype) | `src/core.ts`; tested for every pair of tree sizes up to 64 |
| `GET /proofs/consistency?from=&to=`, `GET /checkpoints/{size}` | `open-record.md` §7 | Implemented (prototype) | `src/server.ts` |
| `SignatureVerifier` interface and per-`seq` algorithm policy | `open-record.md` §6 | Implemented (prototype) | `src/core.ts` |
| Entry signatures, ML-DSA-65 AND Ed25519 | `open-record.md` §6 | Implemented (prototype, test keys only) | `src/sig.ts`; keys in `src/testkeys.ts` are derived from a public seed and are not real |
| Browser shows Verified only when receipt, required entry signatures and checkpoint signatures check out | `open-record.md` §8, §10 | Implemented (prototype) | `public/index.html` |
| Browser checks that the latest checkpoint extends the checkpoint it saved on an earlier visit, using a consistency proof | `open-record.md` §4 | Implemented (prototype) | `public/index.html`, `src/continuity.ts`; the check compares against what the same browser saw before, and a checkpoint is saved only after its signatures verify |
| Command-line verifier for proofs, receipts, checkpoints and daily exports saved as files | `open-record.md` §4, §7 | Implemented (prototype) | `src/verify-files.ts` |
| Checkpoint anchors on Ethereum L1 and the standby chain | `open-record.md` §5 | Specified | not included; no public-chain anchoring in this repository |
| Checkpoint co-signing (3-of-5, ML-DSA-65 AND Ed25519 AND SLH-DSA-SHA2-128s) | `open-record.md` §5, §6 | Implemented (prototype, test keys only) | `src/checkpoint.ts`, `src/checkpointkeys.ts`; signed checkpoints at `/checkpoints/latest` and `/checkpoints/{size}`, signer set at `/keys`; verified in the browser and by `verify-files checkpoint` |
| Signed tree heads every 10 minutes | `open-record.md` §5 | Specified | not included |
| `key.publish` / `key.revoke` events and key history (test-only keys) | `open-record.md` §6, §6.1 | Implemented (prototype, test keys only) | `src/keyhistory.ts`; the mock log starts with a bootstrap `key.publish`, then publishes a replacement key set and revokes the first; the append check, the browser's Verified badge, and `verify-files log` and `--log` apply the key history rule; `/keys` includes `keyHistory` |
| Real signing keys | `open-record.md` §6 | Specified | not included; every key in the explorer is test-only and derived from a published seed |
| Query endpoints (`/entries`, `/entries/{hash}`, `/proofs/inclusion/{hash}`, `/cause/{hash}`, `/exports/`) | `open-record.md` §7 | Implemented (prototype) | `src/query.ts`, `src/server.ts`; CC0 daily JSON Lines exports and co-signed checkpoints verify offline via `verify-files export` |
| Smart-document `/search`, schema registry (`/schemas`), and facets (`/search/facets`) | `open-record.md` §2.1, §7, §8 | Implemented (prototype) | `src/schemas.ts`, `src/query.ts`, `src/server.ts`, `public/index.html`; Layer 1 typed envelope filters (`q`, `type`, `actor`, `actor_kind`, `actor_via`, `subject`, `subject_kind`, `cause`, `from`/`to` timestamps or `seq`, `from_seq`/`to_seq`, `limit`/`offset`) and Layer 2 schema-driven `field.<path>` body filters with self-contained Inclusion Receipts and signed checkpoints on every hit; tested by `test/smart-search.test.ts` and `test/query.test.ts` |
| Separate `record-core` and `record-client` packages, mirror failover | `open-record.md` §9 | Specified | core functions live inside the explorer app |
| Reading events from the local contracts | `open-record.md` §10 | Implemented (prototype) | `apps/record-explorer/src/chain.ts`; set `RPC_URL` and `DEPLOYMENTS_PATH` to build the log from events emitted by the local contracts on a JSON-RPC endpoint such as Anvil. The local demo deployment is `contracts/script/LocalDemo.s.sol`, which deploys and exercises the Apache-2.0 BN254 Groth16 verifiers (`Groth16EnrollmentVerifier`, `Groth16HeartbeatVerifier`, `Groth16ParkedVerifier`) with dev-only Powers of Tau proof fixtures on Anvil. Without `RPC_URL`, the explorer serves the mock log as before. Tested by `test/chain.test.ts` and the Anvil end-to-end test `test/anvil-e2e.test.ts` |

## Conformance

| Component | Status | Notes |
|---|---|---|
| `conformance/check_mapping.py` | Implemented | Checks invariant titles against `invariants.json` |
| `conformance/check_core_fixity.py` | Implemented | Checks Enduring Core hash |
| `conformance/test/InvariantConformance.t.sol` | Scaffold | 36 tests; each calls `vm.skip(true)`. Skips are **not** passes. |
| `conformance/test/InvariantPartial*.t.sol` | Partial | 61 tests (11 fuzz tests) across `InvariantPartial.t.sol` (29), `InvariantPartialCrypto.t.sol` (12), `InvariantPartialGovernance.t.sol` (14), and `InvariantPartialVoting.t.sol` (6), exercising all 14 §4 contracts, the Token-MACI and Semaphore voting engines, the BN254 Groth16 verifiers (Enrollment, Heartbeat, ParkedSet, MACI), and the Semaphore verifier across 27 of 36 Invariants (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 20, 21, 22, 23, 24, 27, 28, 29, 30, 32, 34, 35, and 36). The remaining 9 Invariants (12, 13, 17, 18, 19, 25, 26, 31, and 33) remain outside current on-chain scope. A passing partial check does **not** mean the Invariant is met; all 36 named placeholders stay skipped. See `conformance/README.md`. |

## Reading order for newcomers

1. `QUICKSTART.md` — run what exists.
2. This file — know what does not exist yet.
3. `docs/GLOSSARY.md` — short term list.
4. `docs/tech/architecture.md` — system shape.
5. `docs/FOUNDING-CHARTER.md` — canonical governance text.
