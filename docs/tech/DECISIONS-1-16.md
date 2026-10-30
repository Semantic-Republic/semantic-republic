# Decisions 1–16 (normative)

Accepted decisions bind the tech kit. Confirmed Founder parameters are listed
below the decisions. Items under “Not yet confirmed” still need exact wording.

---

## Accepted (binding)

1. **Spec-first Open Record.** Small permanent signed hash-chained specification; Trillian Tessera or sigsum only as first replaceable implementation; second independent implementation required before ratification.

2. **Anchoring.** Private local-network dry run now; public testnet/mainnet held until just before Genesis Publication; more than one chain over time.

3. **Signer-agnostic checkpoint signing.** Configurable public keys, 3-of-5 threshold, founder-run starter mode, at least 3 of 5 independent signers by ratification.

4. **Hybrid Steward Keys.** Ed25519 plus ML-DSA, both required; hardware neither required nor excluded. Applies to every signing act; SLH-DSA added for checkpoint and root keys only.

5. **Agnostic swappable vote engine** defined by requirements (anonymous, receipt-free, publicly verifiable, no single point of failure). Lead: Token-MACI with committee. Runner-up: anonymous claim plus lattice-homomorphic tally. Parallel cross-checking; no secret combination.

6. **Token identifier hidden** inside the encrypted ballot message with a per-message rate-limit nullifier.

7. **One-time witnessed key ceremony** for the pilot tally committee; assistants may orchestrate and verify but never hold key material or act as sole witness; not mandated.

8. **Credential sale.** No live check, no optional version. Rely on late re-claim override, hidden claim nullifier and Capture Watch detection.

9. **Hybrid ML-KEM plus X25519** key exchange required for the pilot.

10. **Plain-language formal models first.** Plain-language drafts come first; Founders own the formal versions and the independent review.

11. **Publish-before-live.** No proof circuit goes live and no pilot opens until both the formal models and their independent review are published in the Open Record. Private build/test is allowed before that publication.

12. **Turnkey sequencing.** Machine-readable launch checklist, self-running gates, missed deadlines recorded publicly, assistants only remind/guide/verify, fully assistant-free path. Anyone can start without any particular founder, incorporation or the twelve Founders; independent starts merge via signed merge act and joint ratification; earliest anchored genesis carries the name.

13. **Open Record primary for the vote message log.** Chains carry anchoring hashes only (optional commitment path permitted; a chain is never the only copy). A chain failure cannot lose or alter a vote. The pilot depends on no chain.

14. **Network fees are not value handling.** Fees are paid from small, publicly recorded limited-purpose fee wallets used only for network fees. Founding default `fee_wallet_cap` is **US$50 per wallet per calendar month** (Ordinary under FP.1.5). Prefer several small wallets over a single shared pot. Temporary bridge only—not per Freeholder, not value-handling. Sponsored relayers allowed only if they pay fees from such a wallet and never take custody; direct submission always works. Value-handling (escrow, stakes, treasuries) waits for incorporation + custodian.

15. **Earliest public-anchor tie-break.** Only a public anchor counts; time is the chain’s own block time; private dry-run never counts. When public-anchor times are equal, the **default** is a pre-published coin-flip: before any race, publish the tie-break chain and a future block height on the Open Record (`tie_rule.height`); one bit of that block hash decides; if the height is missed, use the next published height on the same chain. **`merge.ratify` is optional** when both sides prefer a signed merge over the flip.

16. **USA-seed Founder oath and seats.** USA-seed Founders (and starter-mode operators holding signer slots) publish a signed oath of their jurisdiction before any signer slot. Oath is a civic public signed commitment, not a legal office. Fixed Charter text with jurisdiction slot. False attestation recourse via `seat.finding`. Seats vacated by finding, death, incapacity, abandonment or inactivity. No inheritance. Attrition default; replacement only on published floor trigger. Roles move to non-Founders before floor. Interim supermajority until Civic Court; handover retires interim rule. Equivalent oath required from a merging jurisdiction (checklist step 15a).

---

## Confirmed Founder parameters

- `signer_floor: 4` (of 5 checkpoint signers; replace before the live 3-of-5 threshold goes brittle)
- `committee_floor: 6` (of 7 tally members; replace before the live 5-of-7 threshold goes brittle)
- `inactivity_days: 90` (no heartbeat / participation → seat may vacate; funds untouched)
- `seat_finding_threshold: "2/3"` (interim Founder supermajority to record a finding that vacates a seat, until Civic Court exists)
- **Organization independence** (≥3 span for the tally committee): independence means **per-ceremony key-holding groups**. Legal entities and non-legal standing teams may take part in a ceremony only as key-holding groups for that election—not as standing political brands or factions. Each member’s group mapping is self-published on the Open Record before the ceremony; false mapping is challenged via `seat.finding`. If the member set spans fewer than three independent groups, the tally is void and a new ceremony is required (test 42).
- **Equal-time tie-break:** coin-flip default as in Decision 15; `merge.ratify` optional.
- **`fee_wallet_cap`:** **US$50 per wallet per calendar month** (founding default; Ordinary under FP.1.5); several small fee wallets as a temporary network-fee bridge (Decision 14).

---

## Not yet confirmed

- **Founder sunset.** Direction: handover must not stall on Founder inactivity (floors and the inactivity window already vacate and replace); a public four-year review after Genesis Publication; remedy for entrenchment or blocking handover without a published legitimate cause. Legitimate unfinished work (for example growth or adoption still incomplete) must be publishable with reasons and a next checkpoint so the review cannot be used as a blunt weapon. Exact sunset event fields and remedy path are not yet confirmed.
