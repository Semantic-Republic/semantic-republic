# ADR-003: Post-quantum STARK twin for membership and nullifier proofs

Status: proposed. The deployment plan is [verify] until a Stylus verifier
has been benchmarked on Arbitrum Sepolia.

## Problem
M1 proves membership and nullifiers with Semaphore v4 (Groth16 on BN254). That proof is not sound against a
quantum adversary (spec §16.4(b)). Invariant 33 requires a hash-based twin (Dual-Proof Mode): each action
carries both proofs, and the hash-based proof must be checked before the action counts.

Statement the twin must prove: *I know `secret` such that `leaf = H(secret)` is in the tree with root `R`,
and `nullifier = H(secret, scope)`*. `H` is a STARK-friendly hash (Poseidon2 or Rescue-Prime). The tree is
a mirror of the district group under that hash, maintained next to the BN254 Poseidon tree.

## Options (sources checked 2026-10-10; figures are [verify] unless reproduced here)

| Option | Fit for this statement | On-chain path on Arbitrum | Maturity and audits | Mobile proving |
|---|---|---|---|---|
| Plonky3 (custom AIR, Poseidon2 over KoalaBear/BabyBear) | Very good: small AIR, fast prover | Rust verifier compiled to Stylus (WASM). No production EVM verifier yet | Used in production zkVMs (SP1, OpenVM). Audits exist through those systems [verify] | Good: pure Rust, small trace |
| Stwo (Circle STARK over M31) | Good | No EVM/Stylus verifier. Starknet-centric | In production (Starknet's prover since 2025-11). Standalone audits not yet published | Peak memory reported down to about 2.1 GiB for transaction proofs |
| RISC Zero zkVM | Overkill (general VM) | Usually wraps the STARK into Groth16/BN254, which **loses PQ soundness** | Production, audited | Heavy |
| SP1 zkVM | Overkill | Same wrap into Groth16/Plonk on BN254, so **not PQ** | Production; audits by Veridise, Cantina, Zellic, KALOS | Heavy (UniFFI covers verifying only) |
| Winterfell (custom AIR, Rescue-Prime) | Good; ships a Merkle example | Rust verifier could run on Stylus | Mature but slow-moving. Its own examples' serialization was broken in v0.12 | Good |

Public on-chain data points (third-party, [verify]):
- A full StarkEx verifier costs about 4.5M L2 gas in Solidity and 7.5M in Stylus (LimeChain benchmark).
- A small custom STARK verifier on Stylus costs about 1.25M gas.
- A Groth16 check costs about 0.28M gas.
- STARK proofs are tens of KB, so L1 data cost on Arbitrum dominates unless proofs are aggregated.

## Prototype (reproduced on the build box; `circuits/pq-twin/run-prototype.sh`)
Winterfell v0.12.0 STARK of Merkle membership with Rescue-Prime: depth-16 tree; 64 queries; quadratic
extension; blowup 16; grinding 20.
- Security: 128 bits conjectured; 128 bits proven (list-decoding regime).
- Proof: **53 KB**. Proving: **245 ms** on 8 cores. Verifying: **1.0 ms** natively.
- With default parameters: 19 KB, but only 99 bits conjectured and 57 bits proven. **Not acceptable.**
- Finding: the upstream example fails its own proof serialization round-trip, so the prototype verifies the
  proof in memory.

This shows the membership half works at mobile-feasible sizes. The nullifier is one extra hash in the trace,
not yet built.

## Decision
1. Engine: **Plonky3**, with a custom AIR for membership and nullifier, using Poseidon2. Reasons:
   - it is the fastest small-statement STARK in Rust;
   - its Rust verifier can be compiled to Arbitrum Stylus;
   - it avoids the BN254 wrap that makes the zkVM options not post-quantum.
   Winterfell stays as the reference prototype. Stwo is the fallback if a Stylus Circle-STARK verifier appears.
2. Verification: per action, Groth16 on-chain as today, plus the STARK twin posted with the action. A Stylus
   verifier checks twins **in batches**, as an aggregated recursive STARK per batch window. An action
   finalizes only after its twin is verified. Tally finality waits for the batch (ballot windows already have
   a delay, so this fits).
3. If the Stylus verifier costs more than 3M gas per batch, or is not audited before public pilot,
   escalate to the Upgrade Gate. Options: per-poll checkpoint proofs, or moving to a chain with native STARK
   verification (spec §14).

## Next steps
- Build the Plonky3 AIR (membership + nullifier), with benchmarks on a mid-range Android device and an iPhone.
- Stylus verifier on Arbitrum Sepolia: measure gas and calldata.
- Mirror tree: append-only Poseidon2 commitments kept next to each DistrictGroups tree.
- Audit both, in the same scope as the M6 audit.
