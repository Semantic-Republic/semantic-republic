# Technical Specification: The Civis System (Ethereum L2)

*Status: Not yet ratified.*

> **Scope.** This Specification implements Appendix F-R (identity, uniqueness, heartbeats, death-record oracles, Public Office Accounts, parking) on an Ethereum layer-2 network. **Post-quantum protection is active from launch (§16).** It is part of the **Replaceable Stack** (EA.4): it carries no guarantee of its own, and every rule here yields to the Charter and the Invariants (EA.3.2). Specifics marked **[verify]** must be confirmed against current upstream documentation before implementation. Not legal advice.

---

## 1. Design Principles

- **1.1 The credential is a membership, not a token.**
  - "Holding a Civis" means that the Freeholder's identity commitment is a member of the right groups.
  - No ERC-20, ERC-721, ERC-1155 or other transferable asset represents Freeholder status.
  - No contract in this system has a `transfer`, `approve` or `transferFrom` function, or any equivalent.
- **1.2 Prove, don't reveal.** Every action is authorized by a zero-knowledge proof of membership plus a nullifier scoped to that action. The chain learns that *some* eligible Freeholder acted once, and nothing more.
- **1.3 No personal data on-chain (Invariant 6).**
  - The chain stores commitments, roots, nullifiers, revocation tags, status of *systems*, and the public records of named power (POAs).
  - It never stores names, documents, addresses, dates of birth, images, biometrics, device identifiers or Attester-to-Freeholder links.
- **1.4 No per-Freeholder status record.** Paused or Active is expressed by membership in time-bounded groups (§6), not by a field on an account.
- **1.5 No single gatekeeper (Invariant 11).** There are several Attester networks, threshold uniqueness and 2-of-3 oracles, and no admin key can enroll or revoke alone.
- **1.6 Chain-agnostic.** Contracts use standard EVM features. The circuits, data formats and checkpoint format are chain-independent, so the system can migrate under EA.6.

---

## 2. Architecture Overview

| Layer | Component | Where |
|---|---|---|
| Wallet | Device-bound root secret, Semaphore identity, Enrollment Credential, proof generation | Freeholder's device |
| Attestation | Attester devices, Accredited Attester Networks (AANs), threshold-OPRF nodes for the DUN | AAN infrastructure (off-chain) |
| Oracles | Three independent Death Oracles (PSI or OPRF) | Off-chain, signing on-chain-verifiable statements |
| Contracts | `AttesterRegistry`, `EnrollmentGate`, `DistrictGroups`, `HeartbeatGate`, `UniquenessSet`, `RevocationRegistry`, `ParkedSet`, `ActionNullifiers`, `POARegistry`, `UpgradeGate`, `SafetyPause`, `CheckpointPublisher` (subset implemented today; see §4 status note and `docs/IMPLEMENTED.md`) | Canonical L2 |
| Relay | Permissionless relayers and an ERC-4337 paymaster, so Freeholders need no funded or linkable wallet **[verify paymaster setup]** | Off-chain plus L2 |
| Anchoring | State checkpoints to Ethereum L1 and to a standby L2 | L1 plus standby L2 |

---

## 3. Identity and Wallet

- **3.1 Root secret.**
  - The wallet derives a root secret protected by the device's secure hardware (F-R.7(a)).
  - The **Semaphore v4 identity** (an EdDSA key pair on Baby Jubjub; commitment = Poseidon hash of the public key **[verify v4 details]**) is derived from it, and is stored only encrypted under a non-exportable device key.
- **3.2 Device binding.**
  - Secure enclaves generally do not support Baby Jubjub keys **[verify]**.
  - Binding is therefore enforced by requiring, at Tier 2 and above, a **fresh passkey (P-256) signature verified inside the proof** (§7.3), without revealing the passkey public key. A PQ device key is also required (§16.4(e)).
  - Each Civis is bound to one hardware-backed passkey, and one device holds at most one active Civis (F-R.5(g); F-R.10(d)). Re-binding follows F-R.10, including the cooldown of F-R.10(e).
  - *Residual risk:* a determined holder can extract the identity secret from a compromised device. Receipt-free voting (F-R.16, MACI-type re-keying) removes the value of selling it.
- **3.3 Per-level identities.**
  - The wallet derives a separate identity commitment per group level (district, enclosing county or state), so that leaves in different trees do not visibly match.
  - *Trade-off:* this costs more insertions but prevents cross-level linkage of leaves.

---

## 4. Contracts

> **Implementation status (repository).** Present under `contracts/src/` with unit
> tests: `AttesterRegistry`, `UniquenessSet`, `EnrollmentGate`, `DistrictGroups`,
> `ActionNullifiers`, plus support contracts `CharterAnchor` and `Roles`.
> **Not yet present** in this repository (specified below; planned for later
> milestones in §15): `HeartbeatGate`, `RevocationRegistry`, `ParkedSet`,
> `POARegistry`, `UpgradeGate`, `SafetyPause`, `CheckpointPublisher`.
> See `docs/IMPLEMENTED.md`.

### 4.1 `AttesterRegistry` (plural networks, revocation)
- **Records:**
  - AANs: `aanId`, state coverage, status, accreditation reference, hash of their public metadata
  - Attester signing keys: Baby Jubjub EdDSA, for cheap in-circuit verification, or keys held in hardware security modules (HSMs) with a key-attestation certificate **[verify HSM curve support]**
- **Structure:** keys are stored in a **Merkle tree of active Attester keys**. Enrollment proofs show the signing key is a leaf of a recent root, so the specific Attester stays hidden.
- **Writes:**
  - Adding or removing an AAN happens only by executing a governance decision (FP / IO procedures) through `UpgradeGate`'s governance channel.
  - **Immediate suspension** of an Attester or AAN by the Attester Integrity Panel requires an M-of-N signature (**3-of-5**), published with a reason code (F-R.4(d), F-R.17).
- **Revocation never revokes Freeholders automatically** (F-R.17(d)). Credentials issued by a revoked key enter a *re-attestation window* flagged by key epoch, with no per-Freeholder data.
- **Concentration cap:** the 60% cap (F-R.4(a)) is enforced off-chain by AAN rate limits, with aggregate monthly counts per network and state published by `CheckpointPublisher` above the privacy floor.

### 4.2 `UniquenessSet`
- **Stores:** Document Uniqueness Nullifiers (DUNs, computed by threshold OPRF across at least 3 AANs, any 2 of them; F-R.7(b)) as a mapping `bytes32 → bool`.
- **On enrollment:** the proof outputs the DUN. The contract rejects any DUN already present, unless the call is a **re-binding** (§5.3).
- **Public at enrollment:** the DUN, the identity commitment, the district and the issuance month. None of these is a name or a document number. §12 covers the risk of threshold nodes colluding.

### 4.3 `EnrollmentGate`
- **Input:** a Groth16 or PLONK proof from the **Enrollment Circuit** (§7.1).
- **Public outputs:**
  - `attesterRoot`
  - `districtId` (or the enclosing district for small districts, F-R.8(c))
  - `dun`
  - `identityCommitment[]` (one per level)
  - `epochMonth`
- **Effect:**
  - checks the DUN against `UniquenessSet`
  - queues each commitment for **batched insertion**, **weekly** (F-R.8(b))
  - a permissionless `flushBatch()` inserts the queued commitments into each `DistrictGroups` Enrolled group in random order
- **No event** carries anything beyond the batch root and batch size.

### 4.4 `DistrictGroups` (Semaphore v4 groups)
- **Built on:** the Semaphore v4 `Semaphore.sol` group model (LeanIMT, depth up to 32 **[verify]**), with groups administered **only** by this system's gate contracts, never by a person.
- **Group families, per district `d`:**
  - `Enrolled[d]`: all enrolled, non-revoked commitments
  - `Active[d][e]`: refreshed commitments for heartbeat epoch `e` (§6)
- **Enclosing groups** (county, state, national) mirror both families for small-district proofs and statewide actions.
- **Removal** (death sealing, fraud revocation, move, re-binding) is only possible through `RevocationRegistry` or the re-binding flow. Each removal publishes only the removed leaf index.

### 4.5 `HeartbeatGate`: see §6.

### 4.6 `ActionNullifiers`
- **Scope:** every Freeholder action names a **scope** = `keccak256(chainId, contract, actionType, contextId)`, for example a specific Civic Signal poll, an Idea Token sponsorship or a jury draw.
- **Proof:** Semaphore v4 `validateProof` with the group root of `Active[d][e]` (current or grace epoch), the scope and a message binding the action payload.
- **Effect:** the nullifier is consumed per scope. The same Freeholder in a different scope produces an unlinkable nullifier (F-R.7(a)).
- **Votes** use a **MACI-type** receipt-free poll (CS.5, F-R.16). This credential system supplies only *poll sign-up eligibility*. The poll design is specified separately (a MACI v3 fork or equivalent; MACI upstream is archived with bug-fix support only **[verify]**).

### 4.7 `RevocationRegistry` (2-of-3 oracles)
- **Revocation tag:** each credential has `revTag = Poseidon(birthAttrCommitment, "sr-rev")`, computed in the wallet and never published unless a match occurs.
- **Death match:**
  - A Death Oracle that returns a *match* signs `(revTag, epoch, MATCH)`, bound to the blinded query (F-R.13(b)).
  - Anyone may submit **two signatures from different oracles**. The tag enters `Suspended—DeathMatch` with a **rebuttal deadline** of **30 days**.
- **Rebuttal:** an in-person Tier 4 check by the holder, where the Attester signs `(revTag, REBUT)`, clears the tag and reports the false match.
- **Sealing:** after the deadline, anyone may call `seal(revTag)`. Proofs from then on must show `revTag ∉ Revoked` (§7.2), and the sealed status is recorded in the memorial ledger without identity.
- **Single matches:** one oracle match alone has no on-chain effect (F-R.13(e)).
- **Fraud revocation:** follows the same structure, with a Review Jury decision (F-R.15) signed by the jury-result contract instead of oracles.
- **Funds:** **no revocation moves or freezes any funds** (F-R.13(f), Invariant 16).

### 4.8 `ParkedSet` (Invariant 22)
- **Park tags:** a Freeholder who enters public life posts a **park tag** `Poseidon(identitySecret, "sr-park")` through a relayer queue that applies the **Randomized Standard Delay** (F-R.25).
- **Role actions** (internal offices, Service Names, F-R.26) require an in-circuit **non-membership proof** against the Parked Set's sparse Merkle root.
- **Un-parking:** after the cooling-off period (F-R.25), un-parking removes the tag.
- **No link:** the tag cannot be linked to the person's POA.

### 4.9 `POARegistry` (Public Office Accounts)
- **Named accounts:** POAs are **named, public accounts** (U.14A.3, F-R.24), the only named accounts in the system (Invariant 5).
- **Each entry holds:**
  - office or candidacy
  - jurisdiction
  - term or filing reference
  - the POA's signing key(s)
  - verification statements from **at least two independent verifiers** (F-R.24)
  - status
- **Staff delegates:** delegate keys registered by the POA, each with a scope bitmask, an expiry and a revocation. They are separate from any Civis (F-R.24.6(a)).
- **Audit Log:** every Championing pledge, delegate action and record reply is an **append-only signed event** (Invariant 21). Edits are new events that reference the old one.
- **No value path:** the contract has **no value path at all**. It cannot receive, hold or route value, and no other contract may read POA actions as a trigger for value (Invariant 12, U.15). Static checks enforce this (§9).

### 4.10 `UpgradeGate`, `SafetyPause`, `CheckpointPublisher`: see §10–§11.

---

## 5. Flows

- **5.1 Enrollment.**
  1. In-person Attester session (F-R.5).
  2. The Enrollment Credential (EC) is signed to the wallet.
  3. The DUN is computed by threshold OPRF.
  4. The wallet builds the Enrollment proof.
  5. The proof is submitted through a relayer.
  6. The batch is inserted.
  7. The wallet joins `Active[d][e]` at the next heartbeat.
- **5.2 Moving district.** A Tier 4 Residency Proof leads to a new EC with a new `districtId`. A move proof removes the old leaf and queues the new commitment; the DUN is unchanged.
- **5.3 Re-binding.**
  - A Tier 4 Attester check. The **Re-binding Circuit** proves knowledge of the same DUN with a new device identity, and an Attester re-bind signature authorizes removing the old leaf.
  - History stays unlinkable, because the old nullifiers derive from the old secret.
- **5.4 Exit and fork export (Invariant 27).**
  - The wallet can produce fork-specific identities from the same root secret, with domain separation by chain or fork ID.
  - No on-chain record is made of who exported.

---

## 6. Heartbeat and Liveness (anonymous refresh)

- **6.1 Epochs.** Heartbeat epoch length is **90 days**, with a grace of one further epoch fraction **30 days** (F-R.11(b)).
- **6.2 The refresh proof.** Once per epoch the wallet submits a **Heartbeat proof** (§7.2) showing:
  - (a) membership of its identity in `Enrolled[d]`
  - (b) its revocation tag is not revoked or suspended
  - (c) a fresh passkey signature over the epoch challenge, verified in-circuit
  - (d) at least once every **12 months**, two **no-match** statements from different Death Oracles, bound to its `birthAttrCommitment` and the current epoch
  - (e) the on-device liveness check passed, conveyed by platform attestation **[verify feasibility of in-circuit attestation; otherwise checked by the relayer and logged]**

  The nullifier scope is `"hb" ∥ d ∥ e`. The proof inserts a **fresh, unlinkable commitment** into `Active[d][e]`.
- **6.3 Status without a status field.**
  - **Active** means membership in `Active[d][e]` or `Active[d][e-1]` within grace.
  - **Paused** means absence. Nothing on-chain says *who* is paused (F-R.11(c)).
  - **Restoration** is simply the next successful refresh. After **24 months**, restoration requires Tier 4 re-binding (F-R.11(d)); this is enforced by an `issuedAt`/re-bind epoch predicate in the circuit.
- **6.4 Tiers (F-R.11.1).**
  - Tier 1 accepts an `Active` proof.
  - Tier 2 adds a fresh passkey signature bound to the action message. Every Charter-level vote and internal election is Tier 2.
  - Tier 3 adds liveness within 24 h and an oracle non-match within 12 months, proven in the action circuit. Tier 3 covers only stakes above US$5,000, withdrawals from long-paused credentials, jury service and office roles.

- **6.5 Votes (F-R.11A).**
  - The vote circuit proves membership in the frozen eligibility root (credentials enrolled at least 90 days before the vote qualified), Active and not-parked status, and an oracle non-match in the latest heartbeat within 12 months.
  - It outputs only a per-vote nullifier `H(DUN_secret, vote_id)` and the encrypted ballot. It takes no name, document, device identifier or Attester identifier as public input.
  - **Ballot Token claim.** `claim(vote_id, root, nf, π)` where `π` proves knowledge of a credential in the frozen root, Active, not parked, heartbeat non-match within 12 months, and `nf = H(DUN_secret, vote_id)`. The contract rejects a repeated `nf`. The token is a commitment `tok = H(token_secret, vote_id)`, soulbound (no transfer function), with no value, expiring at close.
  - **Cast.** `cast(vote_id, tok_nf, Enc_tally(ballot), π')`, where `π'` proves knowledge of a valid unexpired token without revealing which; `tok_nf` is constant per token so a later cast supersedes the earlier one inside the tally. Claim and cast share no public value.
  - **Relayer.** Both calls are relayed with gas paid by the Republic; any relayer may be used, and direct submission is always allowed.
  - **Pilot.** Deployed to a public testnet faucet before mainnet.
  - **Devices.** Any device (phone, computer or FIDO2 key) may hold the credential; the open-source client installs outside app stores; vendor attestation is optional.
  - Tier 4 is in person only.

---

## 7. Circuits

| Circuit | Basis | Public signals (indicative) |
|---|---|---|
| 7.1 Enrollment | Custom (Noir or circom), verifying the EC's EdDSA signature and Attester-tree membership | `attesterRoot, districtId, dun, idCommitments[], epochMonth` |
| 7.2 Heartbeat / Tier 3 action | Custom: Semaphore-compatible membership plus non-membership of the revocation set, oracle signatures and P-256 passkey verification **[verify proving time on mid-range phones; target under 10 s]** | `enrolledRoot, revRoot, oracleKeysRoot, epoch, nullifier, newCommitment` |
| 7.3 Action (Tiers 1–2) | **Semaphore v4 circuit** unmodified (Tier 1); a wrapper adds the passkey check (Tier 2) | `merkleRoot, nullifier, message, scope` |
| 7.4 Role action | Semaphore v4 plus Parked Set non-membership | plus `parkedRoot` |
| 7.5 Re-binding / Move | Custom | `dun, oldLeafIndex, newCommitment, attesterRoot` |

- **Trusted setup:** Semaphore v4 uses its published ceremony **[verify]**. Custom circuits use a universal-setup system (PLONK/UltraHonk) or a public multi-party ceremony.
- **Publication:** all circuits, keys and ceremony records are published (Invariant 24).

---

## 8. Data Inventory (Invariant 10)

| Data | Location | Retention |
|---|---|---|
| Identity secret, EC, salted birth attributes | Wallet only, encrypted | Holder-controlled |
| Identity commitments, group roots, nullifiers, DUNs, revocation and park tags | L2 (public) | Permanent (needed for verification) |
| Enrollment Event Log (counts, no identities) | AAN | Per F-R.18(b) |
| Oracle query logs | Oracles | At most **72 h** |
| Relayer logs | Relayers | **No IP logging; at most 24 h of abuse counters** |
| POA names, keys, pledges, Audit Log | L2 (public) | Permanent (record of power) |

---

## 9. Conformance Tests Mapped to Invariants

The **Conformance Suite** (EA.5.2) is in the repository and runs in CI on every change. A release is eligible for the Upgrade Gate only with a full pass and a signed report.

| Inv. | Test(s) |
|---|---|
| 1 | Two proofs from one identity in the same scope: the second is rejected. A re-bound identity cannot vote again in an open scope (old-leaf nullifier domain check). No tally function accepts weights. |
| 2 | Re-submitting a DUN reverts unless it comes through the re-bind flow with an Attester signature. |
| 3 | Proofs against revoked or sealed tags, a Paused (absent) identity, or a contract caller without a proof are all rejected. |
| 5 | Every `POARegistry` entry has at least 2 verifier statements. No Freeholder-path contract stores a name. |
| 6 | Ledger scanner: every event and storage slot matches the §8 inventory schema; personal data detectors (names, address patterns, DOB formats) report zero. No function enumerates members. |
| 7 | Linkage red-team harness: simulated enrollments, heartbeats and votes. Linkage accuracy is at or below the published threshold. |
| 8 | Hook to the poll suite: the receipt-free and re-vote tests are imported. |
| 10 | Schema-diff test: any new field fails CI until it is added to the inventory, together with a retention rule. |
| 11 | Remove any one AAN, OPRF node or oracle in the test environment: enrollment and heartbeats continue under 2-of-3 rules. |
| 12, 13 | Static analysis: no value transfer reachable from `POARegistry` or from any function reading POA state. Bytecode has no `CALL` with value in Freeholder and registry contracts. |
| 14, 16 | No contract holds ETH or tokens beyond paymaster gas. Revocation and pause paths contain no transfer. |
| 15 | Bytecode selector scan: no ERC-20/721/1155 selectors (`transfer`, `transferFrom`, `approve`, `safeTransferFrom`, `setApprovalForAll`) in any contract. |
| 21 | POA Audit Log: no update or delete. Replaying events reconstructs state. |
| 22 | Role action without Parked Set non-membership fails. Park-tag posting shows a delay distribution matching the published Randomized Standard Delay. |
| 23 | Every removal path requires a recorded notice reference and an appeal window, either on-chain or as a referenced Review Jury result. |
| 27 | Fork export produces a valid identity in a fork test chain, with no on-chain trace on the source. |
| 28, 29 | Deployment manifest hash equals the conformance-report hash equals the `UpgradeGate` payload. Safety Pause events carry a reason hash. |
| 30 | Single-point-of-failure suite: compromise any one key (guardian, Integrity Panel member, relayer, oracle, sequencer simulated by forced-inclusion test). Core functions continue or fail safe. |
| 31 | Agent keys (CSA) can call no state-changing function except the queue/flag interfaces. |
| 32 | The crypto-agility tests of §16.9 (algorithm swap, vendor independence). |
| 33 | Classical removal, downgrade resistance, traffic harvest and ledger secret scan (§16.9). Dual-Proof Mode counts only STARK-verified actions. |

---

## 10. Upgradeability and Governance of Code

- **10.1 Separation of data and logic.**
  - Group trees, nullifier sets, `UniquenessSet`, `RevocationRegistry` and the POA Audit Log live in **non-upgradeable storage contracts**.
  - Logic modules (gates, verifiers) are swapped by updating a module pointer, so no proxy can rewrite history.
- **10.2 The Upgrade Gate (EA.5).** A module change executes only when **all** of the following hold:
  - (a) a Freeholder-ratified decision (Ordinary or Structural, per FA.4) recorded by the vote-result contract
  - (b) a Fidelity clearance where required (EA.7)
  - (c) the **conformance report hash** and **independent audit hash** match the deployment payload
  - (d) a **timelock** of **14 days; 30 days for verifier or circuit changes** has elapsed
- **10.3 No admin key.** There is no owner or admin role with general powers. Deployer keys are renounced after M6. Emergency powers are limited to §10.4.
- **10.4 Transparent Safety Pause.**
  - **Signers:** a guardian multisig **5-of-9, cross-partisan, from at least 3 jurisdictions**.
  - **Can pause:** new enrollment, new poll sign-ups, and module execution in `UpgradeGate`.
  - **Can never pause or touch:** heartbeats already valid, exit and fork export, POA reply rights, and anything involving funds.
  - **Conditions:**
    - a reason hash is required, and the full reason is published within **24 h**
    - the pause expires automatically after **72 h**
    - extension only by Freeholder vote
    - every use is reviewed by Capture Watch and is appealable to the Civic Court
- **10.5 Fixes.** Exploit fixes still pass the gate. A **shortened timelock 72 h** is allowed only with a pause in force and a Fidelity panel's interim clearance.

---

## 11. Resilience and Continuity

- **11.1 Canonical chain.** There is one canonical L2 at any time; uniqueness requires one nullifier universe.
- **11.2 Forced inclusion.** Relayers and wallets support the L2's L1 forced-inclusion path, so a censoring sequencer cannot exclude Freeholders **[verify per L2]**.
- **11.3 Health and attestation.**
  - A public dashboard tracks sequencer liveness, proof-system status, oracle and AAN availability, relayer health and pause status.
  - A signed **System Attestation** (checkpoint hash, conformance status, pause status) is published **daily**.
  - Monitoring informs only. It never triggers any automatic action.
- **11.4 Checkpoints and standby.**
  - `CheckpointPublisher` posts state roots (all groups, nullifier sets, revocation and parked roots, POA log hash) to Ethereum L1 **daily**.
  - The same roots go to a standby L2 and to content-addressed storage with multiple pinning providers.
  - Moving canonical status to the standby happens only through a **Continuity Migration** under EA.6, ratified by Freeholders, or under FA.7 for forks. It never happens automatically.

---

## 12. Threat Model

| Threat | Vector | Safeguard | Residual |
|---|---|---|---|
| Sybil enrollment | Same person, second Attester or second device | DUN threshold OPRF; liveness binding; Device Binding (F-R.10(d)); Ephemeral Enrollment Signals (F-R.5(j)); Random Re-verification (F-R.11B); Attester liability (F-R.17(f)); Attester audits | Persons holding genuine documents with divergent birth attributes (F-R.7(c)); real-person recruitment |
| Attester fraud or collusion | Fake ECs | Bonded Attesters; key tree with suspension; rate caps; Integrity Panel; F-R.17 | A colluding Attester before detection; re-attestation by key epoch limits the blast radius |
| OPRF collusion | 2 of 3 AAN nodes collude to compute DUNs | Independent operators; HSMs; audits; key rotation | DUN reversal for targeted persons, including their enrollment record; move to a higher threshold (**3-of-5**) at scale |
| Credential sale or coercion | Identity secret sold or extracted | Passkey-in-proof; MACI-type re-keying; Tier 3 liveness | Determined device extraction |
| Deanonymization | Timing and graph analysis of inserts, heartbeats, relayer IPs | Weekly batches; per-level identities; relayers; small-district enclosure; red-team (Inv. 7) | Network-level adversaries; mitigated by mixnet or Tor support |
| Oracle abuse | False death matches to disenfranchise | 2-of-3 from different source classes; 30-day rebuttal; jury appeal | Short-term pausing of targeted persons |
| Governance capture of code | Malicious upgrade | Freeholder ratification, Fidelity Review, conformance and audit hashes, timelock, no admin | Long-horizon social capture (CW) |
| Guardian abuse | Pausing at a strategic moment | Limited scope; auto-expiry; publication; review | A pause of up to 72 h |
| Sequencer censorship or outage | L2 operator | Forced inclusion; checkpoints; standby; migration | Delays during an outage |
| Cryptographic break | Curve or proof system | Crypto agility (EA.4.3(d)); versioned verifiers; re-proof from wallet secrets | Breaks of the root primitives require re-enrollment |
| Smart-contract bug | Exploit | Audits; fuzz and invariant tests; bounties (CW); pause; no funds held | Data-integrity incidents (no funds at risk) |
| Agent manipulation | Prompt injection of CSA | Agents hold no state-changing keys (Inv. 31) | Misleading summaries (CSA oversight) |

---

## 13. Choice of L2

| Option | Strengths | Weaknesses | Notes |
|---|---|---|---|
| **Arbitrum One** | Mature; large ecosystem; permissionless fraud proofs (BoLD) **[verify stage]**; full EVM equivalence; RIP-7212 P-256 precompile **[verify]**; forced inclusion | Seven-day withdrawal window (irrelevant here: no funds); Security Council upgrade powers | Strong default |
| **OP Mainnet (OP Stack)** | Permissionless fault proofs **[verify stage]**; Superchain standard; RIP-7212 **[verify]** | Security Council and Foundation upgrade keys | Good alternative; same tooling |
| **Base (OP Stack)** | Cheapest, largest user base, good wallets | A single corporate operator and sequencer, a concentration and legal-pressure vector (CW TR-4, TR-1) | Acceptable as a standby or mirror, not canonical |
| **Scroll** | zkEVM, bytecode-compatible; validity proofs **[verify stage]** | Smaller ecosystem; prover centralization | Good standby; candidate future canonical |
| **zkSync Era** | Validity proofs; native account abstraction | Non-standard EVM (separate compiler, foundry-zksync fork); Semaphore compatibility not assured **[verify]** | Not recommended at launch |

**Post-quantum considerations (§16).**
- No listed L2 is post-quantum at its own consensus or bridge layer today **[verify]**, so PQ does not eliminate any EVM option.
- It does favor chains where **STARK and PQ signature verification is cheap**:
  - Arbitrum's **Stylus** (WASM contracts in Rust) can run Plonky3/Stwo-class verifiers and ML-DSA verification at lower cost than Solidity **[verify benchmarks]**
  - Scroll's validity proofs are hash-based at the proving layer **[verify]**
- **Starknet** is STARK-native, with native account abstraction allowing PQ signatures. It is the most PQ-aligned Ethereum L2, but it is not EVM (Cairo), so Semaphore and Foundry cannot be used. It is kept as the **candidate PQ-2 settlement layer** **[verify]**.

**Recommendation.**
- **Canonical: Arbitrum One**, confirmed and **strengthened by PQ needs** (Stylus for STARK and ML-DSA verifiers).
- **Standby and checkpoint mirror: Scroll** (or OP Mainnet).
- **Development and test:** Arbitrum Sepolia, plus a local Anvil chain.
- **Reasons:**
  - The most decentralized proof system available today among EVM-equivalent L2s **[verify current L2BEAT stages]**.
  - Unmodified Semaphore v4 and Foundry work there, and Stylus makes Dual-Proof Mode cheaper.
  - A standby on a different proof technology diversifies risk.
- **Review:** the choice goes in the Stack Register (EA.4.2) and is reviewed at every audit.

---

## 14. Development Environment

- **14.1 Repository.**
  - A private repository during development, and open at public pilot under the licenses then adopted (§1.8; Invariant 24 applies to deployed components).
  - Layout:
    - `contracts/` (Foundry)
    - `circuits/`
    - `wallet-sdk/` (TypeScript) — **planned; not yet present in this repository**
    - `conformance/`
    - `docs/` (Founding Charter, charter articles, ADRs, tech kit; Charter files also mirrored under `docs/charter/`)
    - `docs/adr/`
    - `apps/record-explorer/` (prototype Open Record explorer)
- **14.2 Pinned toolchain [verify exact versions at M0 and record them in ADR-001].**
  - Foundry, pinned with `foundryup --install <tag>`, and `foundry.toml` with `solc` pinned (0.8.x)
  - OpenZeppelin Contracts 5.x
  - `@semaphore-protocol/contracts` and `@semaphore-protocol/core` 4.x
  - Noir (nargo) or circom 2.x with snarkjs, chosen in ADR-002
  - Node 22 LTS with pnpm, locked
  - Slither and Aderyn for static analysis
  - liboqs (0.16.x or later) and OpenSSL 3.5+ for PQ primitives; audited ML-DSA / Falcon Solidity verifiers; a STARK backend (Plonky3 or Stwo) and Arbitrum Stylus tooling, chosen in ADR-003
- **14.3 Devcontainer.**
  - `.devcontainer/Dockerfile` from a **digest-pinned** base image installs exactly the versions above.
  - Builds run inside it: on the build agent's machine, in CI, or in Codespaces. No toolchain is installed on personal machines.
- **14.4 CI** (GitHub Actions, the same container):
  - `forge fmt --check`, `forge build`, `forge test` with fuzz and invariant runs
  - circuit tests
  - `slither`
  - the conformance suite, producing a signed report artifact
  - gas snapshot
  - dependency audit
  - **A red CI build blocks merge.**
- **14.5 Working rules.**
  - The build agent runs every command itself and reports CI output.
  - One milestone per working session, starting from that milestone's open issues.
  - Every error is logged in the issue tracker before a fix is attempted.
  - Versions are taken only from official documentation and cited.

---

## 15. Milestones and Acceptance Tests

| M | Deliverable | Acceptance |
|---|---|---|
| **M0 Hygiene** | Repo, devcontainer, CI, ADR-001 (versions), ADR-002 (proof system), STATUS and ERRORS files | CI green on a trivial contract plus test, inside the pinned container; rebuilding from a clean clone matches the artifact hash |
| **M1 Spec and suite skeleton** | `spec/` imported; Invariant→test matrix; threat model; all §9 tests present (pending) | The suite runs and lists every Invariant with at least one test; a CI check fails if an Invariant lacks one |
| **M2 Off-chain credential** | Mock Attester issuing ECs; wallet SDK; Semaphore identities; mock threshold OPRF; Enrollment circuit | Unit tests: valid EC → proof verifies; forged Attester key → fails; same birth attributes → same DUN via 2 of 3 nodes; no PII in any output (Inv. 2, 6, 10, 11). **PQ:** hybrid TLS between all components; SLH-DSA-hybrid ECs; symmetric-PRF MPC DUN; `KeyProvider` with 2 implementations (Inv. 32, 33) |
| **M3 On-chain registry (local + Sepolia)** | AttesterRegistry, EnrollmentGate, UniquenessSet, DistrictGroups with batching, ActionNullifiers | Inv. 1, 2, 6, 15 tests pass; double action rejected; selector scan clean; batch insertion order randomized; deployed to Arbitrum Sepolia. **PQ:** STARK twin proof generated and verified for every action in tests; certified count ignores Groth16-only actions |
| **M4 Heartbeat and revocation** | HeartbeatGate, epoch groups, RevocationRegistry (2-of-3), mock oracles, re-bind and move flows | Paused = absent; a single oracle match has no effect; 2-of-3 suspends; rebuttal restores; seal blocks proofs; no funds path (Inv. 3, 16, 23, 27) |
| **M5 POA, Parked Set, Upgrade Gate** | POARegistry with delegates and Audit Log; ParkedSet with delay; UpgradeGate and timelock; SafetyPause; CheckpointPublisher | Inv. 5, 12, 21, 22, 28, 29 tests pass; an unratified upgrade cannot execute; the pause auto-expires; checkpoints match recomputed roots. **PQ:** guardian, POA and executor accounts validate ML-DSA + classical; a 7702/ECDSA-only path is refused; checkpoints co-signed with SLH-DSA |
| **M6 Hardening** | Linkage red-team; single-point-of-failure suite; external audit; bug bounty (Civic Build); first Capture Watch drill; deployer keys renounced on testnet | All §9 tests green; audit findings High or above resolved; Inv. 7 linkage at or below threshold; Inv. 30 and 31 suites pass; signed conformance report published. **PQ:** quantum-trigger drill reaches PQ-only operation in 72 h or less; STARK aggregation audited |

---

## 16. Post-Quantum Security

**16.1 Threat model.**
- The adversary includes any government with large-scale quantum resources. Three goals are assumed:
  - **(a) Harvest now, decrypt later.** Everything encrypted today with elliptic-curve or RSA key exchange is recorded and read later.
  - **(b) Forgery.** Future signatures or proofs are forged, creating false Freeholders, double votes or false official acts.
  - **(c) Retroactive coercion.** Ballots or credentials captured today are decrypted later to prove how a Freeholder voted or to unmask them.
- Planning assumes a cryptographically relevant quantum computer could exist **as early as 2030** **[verify; Ethereum's own planning target treats Q-day as early as 2030 and aims for L1 post-quantum readiness by December 2029]**.
- **Rule:** post-quantum (PQ) protection is **active at launch wherever feasible**. Where it is not yet feasible, the gap is stated here with a dated migration plan (16.6).

**16.2 Approved primitives (vendor-neutral, open standards).**

| Use | Primary (PQ) | Hybrid partner (classical) | Notes |
|---|---|---|---|
| Key establishment | **ML-KEM-768 / 1024** (FIPS 203) | X25519 | TLS 1.3 group `X25519MLKEM768`, on by default in OpenSSL 3.5+ **[verify per deployment]** |
| All signatures | **ML-DSA-65 / 87** (FIPS 204) | Ed25519 | Both signatures required (AND-hybrid) on every signing act, including Attester credential signatures. Wallet passkeys (P-256) bind a wallet to its device (§7.3) and are not Republic signatures |
| Checkpoint and root keys (added) | **SLH-DSA** (FIPS 205), stateless hash-based | — | Added to the ML-DSA and Ed25519 pair, never in place of it; used only for checkpoint signing and roots of trust |
| Stateful hash-based (optional) | **XMSS / LMS** (NIST SP 800-208) | — | Only in HSMs with state management **[verify HSM support]**; never in software wallets |
| Symmetric | AES-256-GCM, ChaCha20-Poly1305, SHA-256/384, SHA3-256, Keccak-256 | — | 256-bit keys and at least 256-bit hashes against Grover-type attacks |
| Zero-knowledge proofs (PQ) | **Hash-based STARKs** (Plonky3, Stwo, or equivalent), **without** Groth16/PLONK wrapping | Groth16 / PLONK (transitional only) | STARK-to-SNARK wrapping (as commonly used by zkVMs) is **not** PQ-secure and is never counted as PQ |

**Reference libraries:**
- open implementations only: Open Quantum Safe (liboqs, oqs-provider), PQClean-derived code, OpenSSL 3.5+ native PQ, mldsa-native, and audited Solidity verifiers
- every library has a second independent implementation for cross-testing
- **no proprietary or single-vendor PQ product is a dependency** (Invariants 11 and 30)

**16.3 PQ active at launch (off-chain, all of it).**
- **(a) Transport:**
  - every link between wallets, relayers, Attester devices, AAN systems, OPRF nodes, Death Oracles, custodians, the Operator and agents uses TLS 1.3 with hybrid ML-KEM key exchange, or an equivalent hybrid Noise/MLS channel
  - classical-only negotiation is refused
  - this alone closes the largest harvest-now-decrypt-later exposure
- **(b) Attester credentials:**
  - Enrollment Credentials are signed with **ML-DSA plus Ed25519 (hybrid)**
  - Attester and AAN keys are generated and held in HSMs
  - the `AttesterRegistry` key tree commits to both public keys
- **(c) Custodian links:**
  - every Republic-to-custodian instruction and every custodian confirmation is signed **ML-DSA plus Ed25519**, over hybrid-PQ transport
  - custodian contracts require PQ support as a condition of selection **[verify custodian capability]**
- **(d) Staff, guardian, Steward, Integrity Panel and Public Office keys:** hybrid ML-DSA plus Ed25519, held in hardware where supported (16.5).
- **(e) Data at rest:**
  - AES-256-GCM, with data keys wrapped by **ML-KEM plus X25519**
  - this covers wallet backups, the encrypted birth attributes in wallets, AAN event logs, oracle buffers and every Operator store
- **(f) Uniqueness and oracle protocols:**
  - Elliptic-curve OPRFs let a quantum adversary holding recorded protocol messages recover the PRF key and test birth attributes against the permanent DUN set, which would break Invariant 7.
  - Therefore the **DUN is computed by a threshold MPC evaluation of a symmetric PRF (HMAC-SHA-256 or AES-256)** across the AAN nodes, which is PQ by construction **[verify performance; enrollment volumes tolerate seconds of latency]**.
  - Death-oracle matching uses the same symmetric-PRF approach or a lattice-based OPRF once it is standardized **[verify]**.
  - Until then, oracle sessions run only over hybrid-PQ transport and keep no message records.
- **(g) Ballots:**
  - ballot and key-change messages are encrypted to the poll coordinators under **hybrid ML-KEM plus ECDH**, so that harvested ciphertexts never become retroactive receipts (Invariant 8)
  - tally correctness is proven with a **STARK (no wrapping)** verified on-chain once per poll **[verify gas on chosen L2; expected 2.5M–20M gas, acceptable once per poll]**

**16.4 On-chain membership and nullifiers: an honest statement of the gap.**
- **(a) What is already PQ-safe:**
  - identity commitments, Merkle trees and nullifiers are **hashes**, and Groth16 proofs are zero-knowledge
  - a quantum adversary therefore **cannot unmask** Freeholders from harvested proofs, provided no elliptic-curve public key is ever published: Semaphore v4 publishes only the hash commitment
  - **privacy is not the gap**
- **(b) What is not PQ-safe:**
  - **soundness**: a quantum adversary could forge Groth16/BN254 proofs and make false memberships or double actions
  - the Baby Jubjub EdDSA signatures inside the Semaphore v4 identity and Attester circuits are also forgeable
  - this is a **future active attack**, not a harvest attack, so it can be closed by migrating before Q-day
- **(c) Is a STARK-native path practical today?**
  - PQ "Semaphore-shaped" STARK proofs (membership, scope and nullifier) exist as research prototypes using Plonky3 with dual-hash FRI, but are **unaudited** **[verify]**
  - native STARK verification on an EVM costs roughly **2.5M–20M gas per proof** (about 5–40 KB or more of proof data), against about 0.25M for Groth16 **[verify]**
  - on an L2 this is affordable for rare events (enrollment, heartbeat, poll tally) but heavy for every action unless proofs are **aggregated**
- **(d) Launch posture: Dual-Proof Mode**.
  - Every enrollment, heartbeat and action carries **two proofs over the same statement**:
    - a **Semaphore v4 Groth16 proof** for cheap on-chain enforcement
    - a **hash-based STARK proof** (PQ commitment tree using Poseidon2 or Keccak, PQ nullifier, ML-DSA Attester signature check)
  - STARK proofs are posted to the L2 (calldata or blob) and verified:
    - **on-chain** for enrollments, heartbeats and tallies
    - **by aggregation** for ordinary actions: a permissionless aggregator recursively folds each batch into one STARK verified on-chain. The aggregator sees only zero-knowledge proofs and learns nothing.
  - Two commitment trees (BN254-Poseidon and PQ-hash) are maintained in lockstep from the same wallet secret.
  - **The PQ nullifier is canonical** for uniqueness.
  - A certified count counts only actions whose STARK proof verifies (Invariant 9), so a forged Groth16 proof without a valid STARK is never counted.
- **(e) Device binding.**
  - Platform passkeys (P-256) are classical, and PQ passkeys are not yet generally available **[verify]**.
  - At launch the wallet holds an **ML-DSA device key encrypted under the secure element's AES-256 key** and signs heartbeats with **both** the passkey and the ML-DSA key. The STARK heartbeat proof checks the PQ signature.
- **(f) The chain itself.**
  - No Ethereum L2 is post-quantum today. Sequencer, validator and bridge signatures and data commitments are classical, and Ethereum's L1 PQ milestones are planned through about 2029 **[verify]**.
  - **Mitigation:**
    - every checkpoint (§11.4) is co-signed with **ML-DSA, Ed25519 and SLH-DSA** by independent checkpoint signers and anchored as hashes
    - the Republic's state history therefore stays provable after chain signatures fail
    - migration to a PQ-secured settlement layer follows EA.6

**16.5 PQ-signed smart accounts (guardians, POAs, staff, upgrade executors).**
- **(a) Account form.**
  - These keys live in **ERC-4337 smart accounts** whose validation requires **ML-DSA-44/65 (FIPS 204) AND an Ed25519 signature (hybrid)**.
  - Audited open Solidity verifiers exist for ML-DSA and Falcon. FIPS-compliant ML-DSA-44 verification has been reported at about **1.2M gas** **[verify]**.
  - EVM-optimized SLH-DSA variants cost about 0.1–0.3M gas but use non-FIPS parameter sets with capped signature counts. They are allowed only after independent review **[verify]**.
- **(b) No ECDSA bypass.**
  - **EIP-7702 delegated EOAs are not used for these roles**, because the original ECDSA key can still act and would bypass PQ validation.
  - Native account abstraction with per-account signature agility (proposed upstream, for example EIP-8141) is adopted when available **[verify]**.
- **(c) Guardian multisig (§10.4) and Upgrade Gate executors:** M-of-N PQ-hybrid accounts, on hardware that holds the PQ key **[verify hardware availability]**.
- **(d) POA Audit Log entries:**
  - signed by the POA's PQ-hybrid account
  - staff-delegate keys are PQ-hybrid session keys with scope and expiry
  - the Audit Log also records the ML-DSA public-key hash, so authorship stays provable after Q-day

**16.6 Migration plan (dated, with triggers).**

| Phase | When | What |
|---|---|---|
| **PQ-0** | Launch | 16.3 in full; Dual-Proof Mode (16.4(d)); PQ-hybrid smart accounts (16.5); SLH-DSA checkpoint co-signing |
| **PQ-1** | Within **12 months** of launch, or earlier on a trigger | All proofs verified on-chain as STARKs (directly or aggregated); Groth16 becomes advisory only. Attester EdDSA is no longer accepted. |
| **PQ-2** | **by end of 2028** | Groth16 and Baby Jubjub removed; PQ-only accounts; migration to a PQ-secured settlement layer (L2 or L1) once available, under EA.6 and a Continuity Migration (§11.4) |
| **Emergency** | Capture Watch declares a **quantum trigger**: a credible public demonstration or intelligence-grade warning of breaking 256-bit elliptic curves or a NIST deprecation **[criteria not yet confirmed]** | A Safety Pause on classical-only paths; immediate PQ-only operation for all actions with STARK proofs (no new enrollment needed, since wallets already hold PQ secrets); compressed migration under EA.5.4(c) |

**16.7 Pluggable key interface (vendor-neutral).**
- **Interface:** all signing and KEM operations go through a single interface, `KeyProvider { algId, publicKey(), sign(msg), kemEncap/Decap(), attest() }`, with implementations for:
  - liboqs
  - OpenSSL 3.5+
  - HSMs (PKCS#11)
  - mobile secure elements
  - test vectors
- **Algorithm identifiers** follow IANA/IETF registries **[verify]**.
- **Contracts:** on-chain verifiers are registered by `algId` in a `VerifierRegistry` that only the Upgrade Gate can change.
- **No vendor lock-in:** no component may hard-code a vendor key format or a proprietary scheme.

**16.8 No long-lived secrets on-chain.**
- No private key, seed, symmetric key, encrypted secret, key share or decryptable personal ciphertext is ever written to any ledger.
- Encrypted ballots are the only ciphertexts. They are PQ-hybrid (16.3(g)), and the coordinator keys are destroyed after tally publication.
- No elliptic-curve public key that guards Freeholder anonymity is ever published.

**16.9 Crypto-agility tests (added to §9).**

| Test | Pass condition |
|---|---|
| Algorithm swap | Replace each primitive in the test environment (for example ML-DSA → SLH-DSA, Poseidon2 → Keccak tree, STARK backend A → B). The full suite stays green without re-enrolling test Freeholders in person. |
| Classical removal | Disable every classical primitive. All Tier 1–4 flows still complete through the PQ path. |
| Downgrade resistance | Attempt classical-only TLS, a classical-only signature on a hybrid account, or a Groth16-only action. Each is refused or not counted. |
| Traffic harvest | Capture all traffic in the test environment. No elliptic-curve-only key exchange is observed. |
| Ledger secret scan | No key material or decryptable personal ciphertext appears on any ledger. |
| Vendor independence | Each `KeyProvider` and STARK backend has at least two independent implementations passing the same vectors. |
| Quantum-trigger drill | Run the Emergency phase (16.6) annually. Time to PQ-only operation is no more than **72 h**. |

**16.10 Honest feasibility summary.**
- **Feasible now:** hybrid-PQ transport, data at rest, Attester and custodian signatures, PQ-hybrid smart accounts on an L2, and STARK tally proofs.
- **Feasible with engineering effort:** Dual-Proof Mode with STARK aggregation. It is the largest new build item and needs independent audit; the PQ-Semaphore circuits are research-grade today.
- **Not achievable by the Republic alone:** PQ security of the L2's own consensus and bridge, and PQ platform passkeys. These are mitigated by PQ-signed checkpoints and PQ device keys, and closed by migration as upstream support arrives.

---

## 17. Open Items
- (a) Proving P-256 passkey signatures inside the proof on phones, versus alternatives **[verify]**.
- (b) The in-circuit platform-attestation feasibility (§6.2(e)).
- (c) The poll protocol: a MACI-type fork or an alternative.
- (d) Paymaster funding model and relayer privacy.
- (e) The guardian composition for §10.4.
- (f) Final epoch, batch and threshold values.
- (g) The STARK backend (Plonky3 or Stwo), the aggregation design, and the PQ hash for the commitment tree (16.4).
- (h) Custodian and HSM PQ capability (16.3, 16.5).
- (i) The quantum-trigger criteria (16.6).
