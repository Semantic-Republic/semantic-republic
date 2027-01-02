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

16. **USA-seed Founder oath and seats.** USA-seed Founders (and starter-mode operators holding signer slots) publish a signed oath of their jurisdiction before any signer slot. Oath is a civic public signed commitment, not a legal office. Fixed Charter text with jurisdiction slot. False attestation recourse via `seat.finding`. Seats vacated by finding, death, incapacity, abandonment or inactivity. No inheritance. Attrition default; replacement only on published floor trigger. Roles move to non-Founders before floor. Interim supermajority until Civic Court; handover retires interim rule. Equivalent oath required from a merging jurisdiction (checklist step 15a). Founder-held roles end under the confirmed Founder sunset below.

---

## Confirmed Founder parameters

- `signer_floor: 4` (of 5 checkpoint signers; replace before the live 3-of-5 threshold goes brittle)
- `committee_floor: 6` (of 7 tally members; replace before the live 5-of-7 threshold goes brittle)
- `inactivity_days: 90` (no heartbeat / participation → seat may vacate; funds untouched)
- `seat_finding_threshold: "2/3"` (interim Founder supermajority to record a finding that vacates a seat, until Civic Court exists)
- **Organization independence** (≥3 span for the tally committee): independence means **per-ceremony key-holding groups**. Legal entities and non-legal standing teams may take part in a ceremony only as key-holding groups for that election—not as standing political brands or factions. Each member’s group mapping is self-published on the Open Record before the ceremony; false mapping is challenged via `seat.finding`. If the member set spans fewer than three independent groups, the tally is void and a new ceremony is required (test 42).
- **Equal-time tie-break:** coin-flip default as in Decision 15; `merge.ratify` optional.
- **`fee_wallet_cap`:** **US$50 per wallet per calendar month** (founding default; Ordinary under FP.1.5); several small fee wallets as a temporary network-fee bridge (Decision 14).
- `founder_review_years: 4` (Sunset Review due this many years after Genesis Publication)
- `continuation_max_months: 12` (longest single continuation of a Founder-held role)
- `continuation_max_count: 2` (continuations per Founder-held role; hard stop six years after Genesis Publication)
- `review_grace_days: 30` (after the Sunset Review due date; then automatic transfer)
- `objection_window_days: 60` (Freeholder objections to a continuation; FP.3.4 petition threshold)

---

## Confirmed: Founder sunset (extends Decision 16; binding)

Sunset is the default. This section governs Founder-held roles; it does not set an end date for the Founding Phase (FP.3.1). Ratification ends Founding Steward powers if it comes first (FP.5.6, FP.10).

1. **Published sunset dates.** Every Founder-held role (signer slot, tally seat, interim supermajority, and any other Founder-held role) has a sunset date published on the Open Record as `founder.sunset` with mode `scheduled`. An earlier published date stands.
2. **Sunset Review.** Four years (`founder_review_years`) after Genesis Publication, the Founders publish a public Sunset Review on the Open Record (`founder.review`) covering every remaining Founder-held role. By default, every remaining Founder role passes to the non-Founder successor already designated under Decision 16, and the interim supermajority retires.
3. **Continuation.** A Founder keeps a role only by publishing a Continuation Statement for that role: the unfinished work and the reasons (in `reasons`), measurable `criteria`, and a `next_checkpoint` no more than `continuation_max_months` (12) out. The first continuation is published with the Sunset Review. At most `continuation_max_count` (2) continuations per role. A second continuation requires that the first checkpoint's criteria are met and is published no later than that checkpoint. Six years after Genesis Publication is the hard stop; no continuation, objection or vote extends past it. At a checkpoint without a valid further continuation, the role passes to its successor.
4. **Freeholder objections.** Each continuation opens an objection window of `objection_window_days` (60) from its publication; objections are recorded as `founder.objection`. If a petition meets the FP.3.4 threshold (1,000 verified Freeholders, one nullifier per Freeholder per petition), Freeholders vote on that continuation, one person, one vote (FP.5.1); the vote is called within 30 days of a valid petition (FP.3.4). If Freeholders reject the continuation, the role passes to its designated successor. FP.2.2: Founders build the house; Freeholders decide whether to live in it.
5. **Automatic remedy.** If the Sunset Review is not published within `review_grace_days` (30) after its due date, or a checkpoint's criteria are not met, the miss is recorded publicly and the role passes to its successor automatically as `founder.sunset` with mode `missed_deadline`, with no vote needed (Decision 12 self-running gates). The interim supermajority retires instead.
6. **Entrenchment.** If a Founder blocks or stalls a handover act without a published cause, anyone may raise `seat.finding` with `finding_type` "entrenchment". Until the Civic Court exists, the finding is decided by two-thirds of the Founders who are not involved; involved Founders are excluded from the vote. Once the Civic Court exists, it decides. An upheld finding vacates the seat (`seat.vacate`), revokes the holder's keys for that role (`key.revoke`, FP.6.7(d)), and passes the role to its designated successor (`founder.sunset`, mode `finding`). Charter remedies for breach apply: recorded breach (FP.9.4), removal for cause (FP.6.7(b); extending one's own term or powers is prohibited by FP.6.4(f)), Freeholder recall (FP.6.7(c)), and the remedies of EA.11(c) where that clause applies.
7. **Freeholders untouched.** Sunset never touches Freeholder rights, votes or funds (Invariant 16).

---

## Not yet confirmed

None.
