# ADR-006: Licensing of the Groth16 verifiers

Status: accepted. The clean-room option is implemented in Apache-2.0 across every Groth16 verifier.

## Problem
The Solidity verifier produced by the snarkjs template is GPL-3.0. That conflicts with the
repository's Apache-2.0 license. The circuit, zkey and proofs are unaffected: only the Solidity
verifier text carries the license.

## Options (licenses [verify] against each upstream before adoption)
| # | Option | License | Fit | Risks |
|---|---|---|---|---|
| A | **taceo-groth16-sol** (Rust crate and CLI `groth16-sol-utils extract-verifier --vk vkey.json`). Reads the Circom/snarkjs verification key directly. Based on gnark's template | MIT OR Apache-2.0 | Drop-in: same zkey and proofs. Adds compressed proofs (128 B) | Small project; the generated code needs our own review. Different interface (`uint256[8]` proof, reverts instead of returning bool), so the adapter changes |
| B | **gnark** `ExportSolidity` template (the Remco Bloemen Groth16 verifier). Fill it in from our vkey by hand or with a script | MIT (template header); gnark itself is Apache-2.0 | The same audited-in-the-wild contract that A renders | gnark marks its generator "experimental, not thoroughly tested". We would maintain the vkey-to-template script |
| C | **Clean-room verifier**: one generic Groth16 verifier written in-house. It uses the EIP-196/197 precompiles and carries the repository's own license | Ours | No third-party license. One implementation serves every circuit | We write and audit pairing code ourselves |
| D | Adapt Semaphore's `SemaphoreVerifier` pattern (MIT) | MIT | Familiar code, already a dependency | It is circuit-specific (Semaphore vkeys). Its provenance from the snarkjs template should be checked [verify] |
| E | Keep the GPL verifier and isolate it as a separately deployed contract | GPL-3.0 | No work | Probably does not remove the obligation in an Apache-2.0 repository. Needs legal advice; not recommended |

## Decision
Option **C**, written as Apache-2.0 to match the repository. `contracts/src/verifiers/Groth16BN254.sol`
is a clean-room BN254 Groth16 pairing library built on the EIP-196 (0x06, 0x07) and EIP-197 (0x08)
precompiles. It enforces strict scalar-field bounds on public inputs and base-field bounds on proof
coordinates, so proofs and inputs cannot be mauled.

Every Groth16 verifier in `contracts/src/verifiers/` is Apache-2.0 and rests on this library:
`EnrollmentGroth16Verifier`, `Groth16EnrollmentVerifier`, `HeartbeatGroth16Verifier`,
`Groth16HeartbeatVerifier`, `ParkedGroth16Verifier`, `Groth16ParkedVerifier`, and `Groth16MaciVerifier`.
The earlier GPL-3.0 enrollment verifier text was replaced by an Apache-2.0 implementation with the
same proof interface, so existing enrollment proofs still verify. `circuits/export-apache-verifier.mjs`
and the ceremony harness export new verification keys as Apache-2.0 Solidity backed by the same library.

## Consequences
- No GPL-3.0 Solidity remains in the repository's own sources.
- The real-proof tests in `EnrollmentCircuit.t.sol` and `RealVerifiers.t.sol`
  and `TokenMaciGroth16E2E.t.sol` check that the clean-room verifiers accept the same proofs and reject
  tampered ones.
- The pairing library is in scope for the independent security audit before any pilot.
- The verifying keys checked in today come from local development Powers of Tau setups. Production
  keys come from the public ceremony described in `docs/ceremony.md`.
