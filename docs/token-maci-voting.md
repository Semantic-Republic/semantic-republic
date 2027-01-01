# Swappable Receipt-Free Token-MACI Voting Engine

This document describes the swappable voting engine architecture and the receipt-free Token-MACI implementation in `contracts/src/` and `wallet-sdk/src/maci.ts`. It implements Decision 5 (agnostic swappable vote engine) and supports Charter sections F-R.16 and CS.5 without modifying citizen enrollment, district groups, or heartbeat liveness.

## Swappable Engine Architecture

All voting engines expose a common read interface, `IVotingEngine`:

- `engineId()`: stable identifier (for example `keccak256("TOKEN_MACI")` or `keccak256("SEMAPHORE_V4")`).
- `isReceiptFree()`: declares whether the engine provides coercion-resistant, receipt-free voting.
- `getPollSummary(pollId)`, `getTally(pollId)`, and `isPollFinalized(pollId)`: uniform lifecycle and result queries.

`VotingEngineRegistry` is governed solely by the Upgrade Gate executor (`Roles.governance`). It registers active engines, sets the default engine, and immutably binds each `pollId` to its chosen engine. Two engines coexist out of the box:

| Engine | Contract | Receipt-Free | Eligibility Source |
|---|---|---|---|
| Direct Semaphore | `SemaphoreVotingAdapter` | No | `DistrictGroups` or active `HeartbeatGate` epoch |
| Receipt-Free Token-MACI | `TokenMaciVotingEngine` | Yes | `DistrictGroups` or active `HeartbeatGate` epoch |

A future lattice-homomorphic or post-quantum STARK engine can be registered behind `IVotingEngine` and selected for new polls without re-enrolling citizens or altering historical poll records.

## Threat Model: Coercion and Bribery Resistance

Direct anonymous voting proves membership and prevents double voting, but a voter who shows a coercer or vote buyer their secret or proof transaction can prove how they voted. Token-MACI removes the value of coercion and bribery through three mechanisms:

1. **Key Registration Without Identity Linkage:** During the signup window, an eligible citizen submits a Semaphore proof over `DistrictGroups` (or an active `HeartbeatGate` group) binding a fresh BabyJubjub voting public key inside the proof's `message` field. A relayer can submit the transaction without being able to substitute the key, and the on-chain state records only the public key and an append-only signup accumulator—never a wallet-to-citizen link.
2. **Indistinguishable Encrypted Messages:** Both vote payloads and key-change payloads are encrypted client-side into identical 10-word BN254 scalar field arrays (`uint256[10]`) paired with an ephemeral public key and chained into an immutable on-chain `messageRoot` accumulator via `publishMessage`. On-chain observers, relayers, and coercers cannot read ballots, link messages to signups, or distinguish a vote from a key-change.
3. **Key Rotation Overturning Coerced Votes:** A coerced voter can cast a ballot under their initial key, then submit an encrypted key-change message invalidating that key and cast their genuine ballot under a fresh key. Because messages are processed under zero-knowledge proof after voting closes, only votes signed by the voter's latest valid key count, and the voter cannot produce a receipt proving the coerced vote stood.

## Coordinator Trust Boundaries and Liveness Safety

The coordinator (intended in production to be a threshold tally committee generated via distributed key generation rather than a single operator) can decrypt messages, so the protocol enforces strict on-chain bounds on what the coordinator can and cannot do:

- **No Censorship or Reordering:** Every encrypted message is committed into the on-chain `messageRoot` accumulator at submission time. Batch proofs (`processMessages`) and the final tally proof (`finalizeTally`) must bind to the exact on-chain `messageRoot`, `coordinatorPubKeyHash`, and `signupCount`.
- **No Forged Tallies:** `finalizeTally` verifies a zero-knowledge proof via the pluggable `IMaciVerifier` interface, enforces `forVotes + againstVotes + abstainVotes == totalBallots`, enforces `totalBallots <= signupCount`, and requires a non-zero `tallyCommitment`.
- **Liveness Timeout Safety Valve:** If the coordinator stalls past `tallyDeadline`, any observer can call `markTimedOut(pollId)`. Once marked `TimedOut`, late batch or tally proofs revert and an auditable `PollTimedOut` event is recorded on the Open Record.
- **Bounded Safety Pause:** When `SafetyPause` is configured, guardians holding a 5-of-9 cross-jurisdictional quorum may pause only `SCOPE_POLL_SIGNUP`. Encrypted message submission and tally finalization cannot be paused.

## Poll Lifecycle

```text
createPoll() -> Open (signup <= signupDeadline)
             -> Voting (encrypted publishMessage <= votingDeadline)
             -> Processing (contiguous ZK processMessages batches <= tallyDeadline)
             -> Finalized (verified finalizeTally)
             -> TimedOut (permissionless markTimedOut if past tallyDeadline)
```

## Verifier Architecture and Remaining Production Work

`TokenMaciVotingEngine` depends only on `IMaciVerifier`. `Groth16MaciVerifier` provides a clean-room Apache-2.0 BN254 Groth16 adapter built on `Groth16BN254` with strict base-field and scalar-field bounds checking. Unit and fuzz tests under `contracts/test/` use a dedicated test-only `MockMaciVerifier` that is never deployed in production.

## Circom Message-Processing and Tally Circuits

Clean-room Apache-2.0 Circom circuits under `circuits/maci/src/` match `TokenMaciVotingEngine.sol` (Poseidon `LeanIMT` state and message trees), `Groth16MaciVerifier.sol` (exact public input order), and `wallet-sdk/src/maci.ts` (BabyJubjub ECDH + Poseidon stream cipher and EdDSA-Poseidon command signing):

| Circuit | Parameters | Constraints (`--O2`) | Public Signals | Role |
|---|---|---|---|---|
| `maci_process_messages.circom` | `STATE_MAX_DEPTH=4, MSG_MAX_DEPTH=4, BATCH_SIZE=4` | 77,596 | 8 (`ProcessMessagesSignals`) | Reverse-order ECDH decryption, non-reverting EdDSA-Poseidon signature checks, anti-censorship state lookup, and `LeanIMT` root transition |
| `maci_tally.circom` | `STATE_MAX_DEPTH=4` (16 voters) | 24,480 | 9 (`TallySignals`) | Bottom-up `LeanIMT` root reconstruction, vote-conservation enforcement, and Poseidon `tallyCommitment` binding |

Both circuits are parameterized so larger district depths and batch sizes can be instantiated for production ceremonies without changing the circuit logic or on-chain `IMaciVerifier` interface. `contracts/test/TokenMaciGroth16E2E.t.sol` verifies real BN254 Groth16 proofs from both circuits end-to-end on-chain through `Groth16MaciVerifier` and `TokenMaciVotingEngine` for a coercion-resistance scenario where a coerced `Against` vote is overturned by a key change and genuine `For` vote.

Remaining milestones before production deployment:

1. **Public Powers of Tau Ceremony:** Execute the multi-party ceremony using the reproducible harness in `circuits/ceremony/` (see [docs/ceremony.md](ceremony.md)) to produce audited production verifying keys for `Groth16MaciVerifier` (replacing the local development keys used in tests).
2. **Threshold Tally Committee DKG:** Replace any single-coordinator keypair with a threshold committee key ceremony so no single party can decrypt individual ballots.
3. **Post-Quantum STARK Twin:** Implement a transparent STARK verifier behind `IMaciVerifier` over the same public signals to eliminate trusted-setup dependence.
