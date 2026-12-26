# Circuits

Enrollment, heartbeat, parked-set, action, role, and re-binding circuits
(Credential Specification §4.8, §6, §7) and their post-quantum STARK twins
(Credential Specification §16.4). Proof systems are chosen in ADR-002 (SNARK /
Semaphore) and ADR-003 (STARK backend).

> **Development setup notice:** All verifying keys and test proof fixtures
> checked into this repository are generated from local development Powers of
> Tau and single test-only phase-2 contributions. They are **not** production
> ceremony artifacts. Nothing is deployed; a public multi-party ceremony and
> independent audit are required before any pilot or production use.

## Present in this repository

| Path | Public Signals | Constraints | Status |
|---|---|---|---|
| `enrollment/src/enrollment.circom` | 5 (`attesterRoot`, `districtId`, `dun`, `identityCommitment`, `epochMonth`) | 19,566 | Draft circuit & Apache-2.0 Groth16 verifier (`Groth16EnrollmentVerifier`); Attester LeanIMT max depth 10 |
| `heartbeat/src/heartbeat.circom` | 7 (`districtId`, `enrolledRoot`, `revRoot`, `oracleKeysRoot`, `epoch`, `nullifier`, `newCommitment`) | 49,961 | Draft circuit & Apache-2.0 Groth16 verifier (`Groth16HeartbeatVerifier`); Enrolled LeanIMT max depth 20, Oracle LeanIMT max depth 10, 2-of-N distinct Death Oracle no-match attestations |
| `parked/src/parked.circom` | 2 (`parkTag`, `actionType`) | 5,932 | Draft circuit & Apache-2.0 Groth16 verifier (`Groth16ParkedVerifier`); enforces action-type domain separation (`1` = park, `2` = unpark) |
| `export-apache-verifier.mjs` | — | — | Exports `snarkjs` verification keys into Apache-2.0 Solidity contracts backed by `contracts/src/verifiers/Groth16BN254.sol` (zero GPL code) |
| `fixtures-gen/` | — | — | Generates committed Semaphore test fixtures used by `contracts/test/` |
| `pq-twin/run-prototype.sh` | — | — | Winterfell-based Merkle-membership STARK prototype (ADR-003). Needs a Rust toolchain; it is a research demo, not a product verifier |

## Running locally

```sh
# Run circuit compilation, R1CS witness checks, and proof tests (requires circom and Node)
make circuits-test

# Rebuild circuits, local dev verifying keys, and Solidity fixtures (requires PTAU files)
make enrollment
make heartbeat
make parked
```

## Not yet in this repository

- Role action and re-binding / district-move circuits beyond enrollment, heartbeat, and parked-set
- Indexed sparse Merkle tree non-membership gadget inside `RevocationRegistry` and `heartbeat.circom` (the current circuit binds `revTag` and `revRoot` through 2-of-N distinct Death Oracle no-match signatures)
- Production verifier keys and a public multi-party ceremony transcript
- On-chain Dual-Proof Mode (Groth16 + STARK twin) required by Invariant 33

See `docs/IMPLEMENTED.md` for the wider implemented-versus-specified map.
