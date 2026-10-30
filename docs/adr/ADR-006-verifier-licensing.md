# ADR-006: Licensing options for the Groth16 enrollment verifier

Status: options recorded; switch not yet confirmed.

## Problem
`EnrollmentGroth16Verifier.sol` comes from the snarkjs template, which is GPL-3.0. That conflicts with the
repository's Apache-2.0 license. The circuit, zkey and
proofs are unaffected: only the Solidity verifier text carries the license.

## Options (checked 2026-10-10; licenses [verify] against each upstream before adoption)
| # | Option | License | Fit | Risks |
|---|---|---|---|---|
| A | **taceo-groth16-sol** (Rust crate and CLI `groth16-sol-utils extract-verifier --vk vkey.json`). Reads the Circom/snarkjs verification key directly. Based on gnark's template | MIT OR Apache-2.0 | Drop-in: same zkey and proofs. Adds compressed proofs (128 B) | Small project; the generated code needs our own review. Different interface (`uint256[8]` proof, reverts instead of returning bool), so the adapter changes |
| B | **gnark** `ExportSolidity` template (the Remco Bloemen Groth16 verifier). Fill it in from our vkey by hand or with a script | MIT (template header); gnark itself is Apache-2.0 | The same audited-in-the-wild contract that A renders | gnark marks its generator "experimental, not thoroughly tested". We would maintain the vkey-to-template script |
| C | **Clean-room verifier**: one generic, MIT-licensed `Groth16Verifier(vk)` written in-house. It takes the vkey as immutable constructor data and uses the EIP-196/197 precompiles | Ours | No third-party license. One contract serves every circuit (enrollment, future ones) | We write and audit pairing code ourselves. Slightly more gas from reading the vkey |
| D | Adapt Semaphore's `SemaphoreVerifier` pattern (MIT) | MIT | Familiar code, already a dependency | It is circuit-specific (Semaphore vkeys). Its provenance from the snarkjs template should be checked [verify] |
| E | Keep the GPL verifier and isolate it as a separately deployed contract | GPL-3.0 | No work | Probably does not remove the obligation in an Apache-2.0 repository. Needs legal advice; not recommended |

## Leaning (not decided)
Use **A for M2**: lowest effort, permissive license, our existing artifacts. Record the generated output's
SHA-256, and keep the differential test in `EnrollmentCircuit.t.sol` (same fixtures pass). Make **C** the
long-term target if one generic verifier is wanted for the audit scope. Either switch must pass the full
real-proof suite before the GPL file is deleted.
