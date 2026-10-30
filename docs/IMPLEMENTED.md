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
| `HeartbeatGate` | §4.5 / §6 | Specified | — |
| `ActionNullifiers` | §4.6 | Implemented | `contracts/src/ActionNullifiers.sol` |
| `RevocationRegistry` | §4.7 | Specified | — |
| `ParkedSet` | §4.8 | Specified | — |
| `POARegistry` | §4.9 | Specified | — |
| `UpgradeGate` | §4.10 / §10 | Specified | — |
| `SafetyPause` | §4.10 / §10 | Specified | — |
| `CheckpointPublisher` | §4.10 / §11 | Specified | — |
| `CharterAnchor` | (support) | Implemented | `contracts/src/CharterAnchor.sol` |
| `Roles` | (support) | Implemented | `contracts/src/Roles.sol` |

Milestone context: the implemented set aligns with Credential Specification
§15 milestone **M3** (on-chain registry skeleton). **M4** and **M5** contracts
are specified, not present under `contracts/src/`.

## Circuits and proofs

| Component | Spec / ADR | Status | Location |
|---|---|---|---|
| Enrollment circuit (circom draft) | §7.1; ADR-002 | Draft | `circuits/enrollment/src/enrollment.circom` |
| Semaphore v4 fixtures (test proofs) | ADR-002 | Implemented | `circuits/fixtures-gen/`; fixtures under `contracts/test/fixtures/` |
| Production enrollment verifier wiring | §7; ADR-002 | Specified | tests use a mock verifier |
| Post-quantum STARK twin | §16.4; ADR-003 | Draft prototype | `circuits/pq-twin/run-prototype.sh` (Winterfell demo; not a product verifier) |
| Dual-Proof Mode on-chain | §16; Invariant 33 | Specified | — |

## Applications and SDKs

| Component | Spec | Status | Location |
|---|---|---|---|
| Open Record explorer (mock) | Article V; `docs/spec/open-record.md` | Implemented (prototype) | `apps/record-explorer/` |
| Wallet SDK | §14.1 | Specified | planned path `wallet-sdk/`; not in this repository |
| Launch ceremony / genesis tooling | `docs/tech/checklist.yaml` | Specified | checklist and sample params only |
| Full enroll → heartbeat → vote path | §5; §15 | Specified | no end-to-end runnable demo yet |

## Conformance

| Component | Status | Notes |
|---|---|---|
| `conformance/check_mapping.py` | Implemented | Checks invariant titles against `invariants.json` |
| `conformance/check_core_fixity.py` | Implemented | Checks Enduring Core hash |
| `conformance/test/InvariantConformance.t.sol` | Scaffold | 36 tests; each calls `vm.skip(true)`. Skips are **not** passes. |

## Reading order for newcomers

1. `QUICKSTART.md` — run what exists.
2. This file — know what does not exist yet.
3. `docs/GLOSSARY.md` — short term list.
4. `docs/tech/architecture.md` — system shape.
5. `docs/FOUNDING-CHARTER.md` — canonical governance text.
