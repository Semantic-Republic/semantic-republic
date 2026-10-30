# ADR-005: Enrollment Circuit

Status: accepted for M1b (transitional Groth16; the PQ twin follows ADR-003).

## Statement (`circuits/enrollment/src/enrollment.circom`, Circom 2.2.2)
Public inputs: `attesterRoot`, `districtId` (field = `uint256(id) >> 8`), `dun`, `identityCommitment`,
`epochMonth`.

The prover shows, without revealing which Attester signed or any personal data:
1. **Key membership.** `Poseidon(Ax, Ay, pqKeyHash)` is a leaf of the on-chain Attester-key tree
   (LeanIMT, max depth 10). The leaf commits to the hybrid key; the ML-DSA half of the signature is checked
   off-chain by the custodian and relayer.
2. **Attester signature.** An EdDSA-Poseidon (BabyJubJub) signature by that key over
   `Poseidon(dun, districtId, epochMonth, identityCommitment)`.
3. **Identity possession.** The prover knows the identity secret behind `identityCommitment`, derived the
   same way as in Semaphore v4. A stolen credential therefore cannot be enrolled to burn someone else's DUN.
4. `dun != 0`.

19,566 constraints.

## Tooling (pinned)
- circom 2.2.2: binary SHA-256 f3d8d1fd…9d5.
- snarkjs 0.7.5, circomlib 2.0.5, @zk-kit/binary-merkle-root.circom 2.0.0, @zk-kit/eddsa-poseidon 1.0.4
  (1.1.0 fails to load under Node ESM), @zk-kit/lean-imt 2.2.3, poseidon-lite 0.3.0,
  @semaphore-protocol/identity 4.14.3.
- Powers of tau: PSE perpetual ceremony `ppot_0080_15.ptau`, SHA-256 4a8eb5a7…2f3d.
- Phase-2 zkey: **single test-only contribution** (SHA-256 ec6f373c…0711). A public multi-party phase 2 is
  required before any deployment.

`make enrollment` rebuilds the circuit, setup, verifier and fixtures. Committed outputs: the generated
verifier `EnrollmentGroth16Verifier.sol` and `contracts/test/fixtures/enrollment.json`.

## Contract changes
- `Groth16EnrollmentVerifier` implements `IEnrollmentVerifier` and rejects inputs that are not field elements.
- `AttesterRegistry` keeps the root history and a `rootsInvalidBefore` timestamp. Suspending or revoking a key
  or network **immediately** invalidates all retired roots. Adding a key keeps the old root valid only for the
  window.
  - Root retirement is recorded immediately on suspension or revocation, so a suspended key's proofs
    cannot remain valid through a deferred window.

## Open
- Network suspension is scoped to that network (ADR-007).
- The generated verifier is GPL-3.0 (snarkjs template). Options: ADR-006.
- The enrollment PQ twin (hash-based signature + STARK) is covered by ADR-003.
