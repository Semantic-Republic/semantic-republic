# Wallet SDK

Minimal client-side TypeScript SDK for Semantic Republic citizen credentials,
enrollment, epochal heartbeats, and scoped civic actions (Credential
Specification §14.1, §5, §6, §15).

## Scope

- **Identity & local storage** (`src/identity.ts`): Semaphore v4 identity
  creation, epoch-specific unlinkable active identities, in-memory/JSON local
  storage, and strict separation between local secrets and public views
  (`toPublicView()`, `JSON.stringify()`).
- **Scoped nullifiers** (`src/nullifiers.ts`): On-chain `ActionNullifiers`
  scope derivation, ballot/action payload hashing, and Poseidon heartbeat
  nullifier / revocation tag derivation matching the circuits.
- **Proof helpers** (`src/proofs.ts`):
  - Live Semaphore v4 Groth16 proof generation and verification for
    `ActionNullifiers.act`.
  - Enrollment and Heartbeat witness builders and `snarkjs` Groth16 provers
    when locally built `.wasm`/`.zkey` artifacts are supplied.
  - Development fixture loaders matching the repository's checked-in
    development Powers of Tau verifiers.
- **Contract client** (`src/client.ts`): `RepublicWalletClient` wrapping
  `EnrollmentGate`, `DistrictGroups`, `HeartbeatGate`, and
  `ActionNullifiers`.
- **Runnable local E2E demo** (`src/demo.ts`): Orchestrates a local Anvil
  chain, deploys the contracts via `contracts/script/WalletDemo.s.sol`, runs
  `enroll -> flushBatch -> heartbeat -> vote -> duplicate-vote rejection ->
  second-proposal vote`, and verifies the resulting Open Record entries,
  RFC 9162 inclusion receipts, signed checkpoints, and privacy invariants in
  `apps/record-explorer/`.

## Running

```bash
cd wallet-sdk
npm ci
npm run test:unit    # Fast unit tests (identity, nullifiers, live Semaphore proofs)
npm test             # Unit tests + full Anvil end-to-end test
npm run demo:e2e     # Verbose runnable enroll -> heartbeat -> vote walkthrough
```

## Security & Development Caveats

- Checked-in Groth16 verifying keys and fixtures for Enrollment and Heartbeat
  use a **local development Powers of Tau setup only** and are not
  production-ready.
- This package implements scoped one-citizen-one-action voting via
  `ActionNullifiers`. The full receipt-free Token-MACI tallying engine and
  post-quantum Dual-Proof Mode remain separate milestones.
