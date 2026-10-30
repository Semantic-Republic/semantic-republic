# Circuits

Enrollment, heartbeat, action, role and re-binding circuits (Credential
Specification §7) and their post-quantum STARK twins (Credential Specification
§16.4). Proof systems are chosen in ADR-002 (SNARK / Semaphore) and ADR-003
(STARK backend).

## Present in this repository

| Path | Status |
|---|---|
| `enrollment/src/enrollment.circom` | Draft enrollment circuit (spec §7.1). Compiles with circom 2.x once dependencies and a powers-of-tau file are available. Not wired to a production on-chain verifier; contract tests use a mock (`IEnrollmentVerifier`). |
| `enrollment/` (`Makefile` target `enrollment`) | Local Groth16 setup helper for the draft circuit. Requires `circom`, `snarkjs`, and a `PTAU` file. |
| `fixtures-gen/` | Generates committed Semaphore v4 test fixtures used by `contracts/test/`. |
| `pq-twin/run-prototype.sh` | Winterfell-based Merkle-membership STARK prototype (ADR-003). Needs a Rust toolchain; it is a research demo, not a product verifier. |

## Not yet in this repository

- Heartbeat, action, role and re-binding circuits beyond the enrollment draft
- Production verifier keys and a ceremony transcript suitable for public pilot
- On-chain Dual-Proof Mode (Groth16 + STARK twin) required by Invariant 33

See `docs/IMPLEMENTED.md` for the wider implemented-versus-specified map.
