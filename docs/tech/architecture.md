# Reference Architecture — Open Record + Vote Engine

The first runnable kit is **turnkey** and contains **no value handling**. Open Record is the primary store for Civic Events **and** the vote message log (Decision 13). Chains carry anchoring hashes only; an optional commitment path may exist, but a chain is never the only copy. A chain failure cannot lose or alter a vote. The pilot depends on no chain.

Decisions 1–16 are binding where they touch this architecture. Confirmed Founder parameters (floors, inactivity, seat-finding threshold, organization independence, equal-time tie-break default, and `fee_wallet_cap`) are in `DECISIONS-1-16.md`.

---

## High-level component diagram

```mermaid
flowchart TB
  subgraph Clients["Clients (any-device, ≥2 builds, ≥3 channels)"]
    VoterClient["Voter Client"]
    Explorer["Record Explorer<br/>Freeholder / Official View"]
    StewardClient["Steward Key Client"]
  end

  subgraph Submission["Submission (no-value first kit)"]
    Direct["Direct Submission"]
    PrivateNet["Founder-funded Private Network<br/>(pilot only)"]
    FeeWallet["Capped fee wallets<br/>(Decision 14; not value-handling)"]
  end

  subgraph OpenRecord["Open Record (PRIMARY message log)"]
    LogServer["Log Server<br/>(append-only Civic Events<br/>+ message log)"]
    RecordCore["record-core library<br/>JCS, hash chain, RFC 9162 tree,<br/>receipts, consistency proofs"]
    CheckpointPub["Checkpoint Publisher<br/>Ed25519 + ML-DSA + SLH-DSA (all required)<br/>signer-agnostic 3-of-5"]
    Anchoring["Anchoring<br/>private local-network dry run now<br/>public multi-chain later<br/>(hashes only)"]
    LaunchVerifier["Launch-Checklist Verifier<br/>enforces gates, records misses"]
    Witness["Witness / Cross-check<br/>(equivocation detection)"]
  end

  subgraph Credential["Civis Credential Path"]
    Attester["Attester Networks<br/>(plurality, threshold PRF DUN)"]
    EnrollGate["EnrollmentGate + UniquenessSet<br/>+ ActionNullifiers"]
    Wallet["Wallet<br/>device-bound secret + ML-DSA"]
    Heartbeat["Heartbeat / Status"]
  end

  subgraph VoteEngine["Vote Engine (swappable; lead = Token-MACI + committee)"]
    FrozenRoot["Frozen Electorate Root<br/>(≥90 days, Tier 2)"]
    Claim["Claim<br/>STARK membership + hidden claim nullifier<br/>fresh voting-key commitment"]
    Reclaim["Late Re-claim Override"]
    CaptureWatch["Capture Watch<br/>(detection)"]
    MessageLog["Message Log<br/>(Open Record primary)<br/>encrypted messages<br/>token ID inside ciphertext<br/>+ per-message rate-limit nullifier"]
    Committee["Tally Committee<br/>5-of-7, ≥3 key-holding groups<br/>(organization independence)"]
    Tally["Tally<br/>reverse-order processing<br/>STARK proof of correct processing"]
    Audit["Pre-certification Audit<br/>aggregates only"]
  end

  subgraph CryptoAgile["Crypto-Agile Interfaces"]
    KeyProvider["KeyProvider<br/>ML-DSA + Ed25519 (both required)<br/>SLH-DSA added for checkpoint and root keys"]
    Eligibility["EligibilityProver / Verifier<br/>(STARK core; Groth16 non-core option only)"]
    MessageCipher["MessageCipher<br/>hybrid ML-KEM + X25519"]
    CommitteeKey["CommitteeKeyProvider<br/>DKG / reshare / replace"]
    TallyProv["TallyProver / Verifier"]
    VerifierReg["VerifierRegistry<br/>Upgrade Gate"]
  end

  Clients --> Submission
  Submission --> MessageLog
  FeeWallet -.-> Submission
  MessageLog --> OpenRecord
  Clients --> OpenRecord
  StewardClient --> CheckpointPub
  CheckpointPub --> Anchoring
  LogServer --> RecordCore
  LaunchVerifier --> OpenRecord
  Witness --> OpenRecord
  Credential --> FrozenRoot
  FrozenRoot --> Claim
  Claim --> Reclaim
  Reclaim --> CaptureWatch
  Reclaim --> MessageLog
  MessageLog --> Committee
  Committee --> Tally
  Tally --> OpenRecord
  CryptoAgile -.-> OpenRecord
  CryptoAgile -.-> Credential
  CryptoAgile -.-> VoteEngine
  OpenRecord --> Explorer
```

---

## Component and interface table

| Component | Responsibility | Key interfaces / contracts | Notes / binding constraints |
|-----------|----------------|----------------------------|-----------------------------|
| **Open Record** | Primary store for Civic Events **and** the vote message log; append-only; hash chain; RFC 9162 Merkle tree; signed entries; inclusion receipts; consistency proofs; checkpoints | `record-core` (pure: JCS, hashing, Merkle, suppression, pluggable `SignatureVerifier`); `record-client` (I/O); event schema (JSON + JCS) | Spec-first permanent signed specification (Decision 1). First implementation may be Trillian Tessera or sigsum; second independent implementation required before ratification. CC0 bulk exports. **Message log lives here; chains are never the only copy** (Decision 13). Detail: `open-record-spec.md`. |
| **Checkpoint Publisher** | Signed commitment to the full log (daily minimum); co-signed by independent signers | Signer-agnostic: configurable public keys, threshold (3-of-5); **Ed25519 + ML-DSA both required**; SLH-DSA added for checkpoint and root keys, never a replacement | Founder-run starter mode allowed; ≥3 of 5 independent signers by ratification (Decision 3). Applies to every signing act (Decision 4). |
| **Anchoring** | Anchors checkpoint hashes only | Private local-network dry run now; public testnet/mainnet deferred until just before Genesis Publication; multi-chain over time | Hashes only (Decision 2). Optional commitment path may exist on a chain; chain is never the only copy. Pilot depends on no chain. Tie-break uses earliest **public** anchor by chain block time (Decision 15); private dry-runs never count. Equal public times: default coin-flip via pre-published `tie_rule.height` (chain + future height; next height if missed); `merge.ratify` optional. |
| **Witness / Cross-check** | Detects split-view / equivocation | Independent witnesses or cross-check against multiple mirrors | A log cannot show different histories to different readers. Divergence is a conformance defect and a Civic Event. |
| **Launch-Checklist Verifier** | Enforces turnkey gates; records missed deadlines publicly | Machine-readable checklist; self-running checks; evidence and owner-role fields | Fully assistant-free path (Decision 12). Assistants remind/guide/verify only. Independent starts merge via signed merge act. Checklist: `checklist.yaml`. Deadlines are **loose / fluid** planning targets. |
| **KeyProvider** | Crypto-agile signing and KEM | `KeyProvider { algId, publicKey(), sign(), kemEncap/Decap(), attest() }` | **Ed25519 + ML-DSA both required** for all signing (Decision 4). SLH-DSA added for checkpoint and root keys. Hardware neither required nor excluded. Two implementations before M2. |
| **Civis Credential** | One-per-person uniqueness with anonymity; enrollment; DUN; nullifiers; heartbeat; status | `AttesterRegistry`, `EnrollmentGate`, `UniquenessSet`, `ActionNullifiers`; threshold PRF DUN (symmetric MPC) | On public surfaces: ZK proof, commitment, DUN, device nullifier only. No personal data. |
| **Frozen Electorate Root** | Fixes the electorate for a vote | Root over commitments of credentials enrolled ≥90 days earlier | Published to the Open Record on the day the vote qualifies. |
| **Claim** | One token per electorate member | STARK proof of root membership + hidden claim nullifier (inside encrypted message to committee); registers fresh voting-key commitment | Late re-claim override supported (Decision 8). |
| **Late Re-claim Override** | Original identity may supersede an earlier claim after a potential sale | Hidden claim nullifier; committee accepts later re-claim by same identity | Explicit edge to Capture Watch for claim-rate anomalies. No live check; no optional version (Decision 8). |
| **Capture Watch** | Detection of anomalies (including claim-rate) | Read-only observation; flags published as Civic Events | No executive power. |
| **Message Log / Cast** | Encrypted ballot or key-change messages | `MessageCipher` (hybrid ML-KEM + X25519); token identifier inside ciphertext; per-message rate-limit nullifier | **Primary store is the Open Record** (Decisions 6, 9, 13). Optional chain commitment path may exist; chain is never the only copy. Chain failure cannot lose or alter a vote. Submission via Submission component. Claim and cast share no public value. Supersession is hidden. |
| **Tally Committee** | Threshold decryption and processing | `CommitteeKeyProvider` (DKG / reshare / replace); **5-of-7** from **≥3 independent key-holding groups** (**organization independence**) | One-time witnessed key ceremony for the pilot (Decision 7): assistants may orchestrate/verify but never hold key material or act as sole witness; ceremony not mandated. Keys destroyed after tally; destruction attested. Independence is **per-ceremony**: legal entities and non-legal standing teams count only as key-holding groups for that election, not as standing political brands. Each member’s group mapping is self-published on the Open Record before the ceremony; false mapping → `seat.finding`. If the member set spans fewer than three independent groups, the tally is void and a new ceremony is required (test 42). |
| **Tally** | Reverse-order processing + proof | `TallyProver / Verifier`; STARK proof that the published tally follows from the Record-committed messages | Lead = Token-MACI with committee (Decision 5). Runner-up (anonymous claim + lattice-homomorphic tally) is a swap-in behind the same interfaces. No secret combination. |
| **Submission** | Message intake for the no-value first kit | Direct submission (always allowed); founder-funded private network for pilot; sponsored relayers only via capped fee wallets | **Network fees are not value handling** (Decision 14). Fees from small, capped, publicly recorded limited-purpose fee wallets. Sponsored relayers pay from such a wallet and never take custody; direct submission always works. Value-handling (escrow, stakes, treasuries) waits for incorporation + custodian. No `RelayerTransport` interface in the first kit. |
| **EligibilityProver / Verifier** | Membership and rate-limit proofs | Pluggable; **STARK core only**; Groth16 permitted solely as a clearly marked non-core optional twin (never wrapping, never required) | Proof system left open/swappable. Trusted setup excluded from core. |
| **VerifierRegistry** | Registers verifiers by `algId` | Changeable only via Upgrade Gate | Verifier license left open. |
| **Clients** | Voter, explorer, Steward | Any-device, open-source, installable outside stores; ≥2 independent builds, ≥3 distribution channels. An OS or app-store age or identity signal is never an enrollment input; where a law requires one, the client passes on only a yes/no age band and stores nothing. | Client Conformance Tests (public vectors). |
| **Upgrade Gate / Stack Register** | Controls upgrades; public inventory | Patch / upgrade / replacement / architecture classes; no admin key after hardening | Who ratifies during Founding Phase left open. Stack Register lists every component, fallback, and last drill result. |
| **Turnkey / Independent Start** | Launch by anyone | Machine-readable checklist enforced by Launch-Checklist Verifier; self-running gates; signed merge act | Earliest public-anchored genesis carries the name (Decision 15). Fully assistant-free path exists (Decision 12). USA-seed Founder oath / seats: Decision 16. |

---

## Crypto-agile interfaces

| Interface | Role |
|-----------|------|
| `KeyProvider` | Signing + KEM; algId; Ed25519 + ML-DSA both required |
| `EligibilityProver` / `EligibilityVerifier` | Membership and rate-limit proofs; STARK core |
| `MessageCipher` | Hybrid ML-KEM + X25519 |
| `CommitteeKeyProvider` | DKG / reshare / replace |
| `TallyProver` / `TallyVerifier` | Reverse-order processing proof |
| `VerifierRegistry` | Verifiers by algId; Upgrade Gate only |

Algorithm agility is versioned by `seq` (see `open-record-spec.md`). Old entries remain verifiable under the algorithm set required when they were created. Both Ed25519 and ML-DSA remain required until an explicit, reviewed change is ratified.

---

## Architectural invariants and constraints

- Every technology is replaceable; every component has an exit plan in the Stack Register.
- Data and logic are separated (non-upgradeable storage, swappable logic by pointer).
- No personal data and no long-lived secret material on any public ledger.
- Formal models (claim, ballot, tally) are drafted in plain language first; no circuit goes live and no pilot opens until the models and their independent review are published in the Open Record (Decisions 10–11). Private build and test are allowed.
- Cut-Off Drill harness and Inv. 35 / 36 conformance are gates before any binding vote. Restatements: `invariant-restatements.md`.
- The architecture is turnkey: a stranger can discover the repository and reach a signed, anchored genesis without any particular founder, incorporation, or the twelve Founders.
- Every signing act requires both Ed25519 and ML-DSA; SLH-DSA is added for checkpoint and root keys only.
- Tally committee **organization independence**: member set must span ≥3 independent per-ceremony key-holding groups, or the tally is voided.

---

## Fee wallets vs value-handling (Decision 14)

| | Fee wallets | Value-handling |
|---|---|---|
| **What** | Small, capped, publicly recorded, limited-purpose wallets that pay network fees | Escrow, stakes, treasuries, custody of funds |
| **When** | Allowed as a temporary multi-wallet bridge when public anchoring needs network fees (`fee_wallet_cap` US$50 / wallet / month founding default) | Waits for incorporation + custodian |
| **Relayers** | May pay fees from a fee wallet; never take custody | Not applicable until value path exists |
| **Direct submission** | Always works | — |

The first kit remains a **no-value** kit. Prefer several small fee wallets over one shared pot. Gas sponsorship via those wallets is fee payment, not value handling, and is not a per-Freeholder allowance.

---

## Related documents

- `open-record-spec.md` — Open Record core
- `event-registry.md` — merged types
- `checklist.yaml` — launch DAG (incl. step 15a)
- `conformance-tests.md` — tests 1–44 (test 42 = committee organization independence)
- `DECISIONS-1-16.md` — normative register
- `invariant-restatements.md` — Charter-aligned restatements
