# Lawful influence: Lawful Path, paid participation and Organizer funding

Source: docs/FOUNDING-CHARTER.md, U.4B, U.15B, U.15C (including the Organizer pay terms of U.15C.2(d)), U.15D, CC.1.4, FP.8A; Invariants 1, 3, 30 and 34.

This spec adds no Invariant. It gives pending test cases for the rules the code can check. Rules that depend on disclosure and community judgment (U.15D.3) are listed at the end as review items, not automated tests.

## Test cases (automated)

1. **Lawful Path required (U.4.2(i)).** An Idea Token submitted to vetting without a Lawful Path is rejected. The same token with a Lawful Path is accepted.
2. **Lawful Path on the record (U.4B(b)).** Each Lawful Path, confirmation, dispute and revision appears on the Open Record as a Civic Event. The author appears only as the drafter proof, never as a Freeholder identity. An earlier version is never altered.
3. **Disputed status shown (U.4B(c)).** A disputed Lawful Path shows its status as Disputed wherever the token is read.
4. **Pulled idea (U.4B(f)).** A token marked FoundUnlawful leaves the process, principal is returned in full, and the reason is logged. Resubmission without a new Lawful Path is rejected.
5. **Own funds counted, never identified (U.15B.2).** A stake funded by the Freeholder counts in the published totals only above the privacy floor, and no record links it to a Civis.
6. **Paid participation rejected (U.15B.1).** An offer, promise or payment recorded against a sponsorship, stake or signal is flagged as a breach as soon as the offer is filed, whether or not any payment is made.
7. **Principal untouched (U.15B.3; Invariant 16).** On a breach finding, the sponsorship, stake or signal is voided and principal is returned. Clawback and slashing never reduce a Freeholder's refundable principal.
8. **Money gives no weight (U.6.4; U.15C.4(d); Invariant 1).** Across any mix of Organizer funding and stake sizes, one Civis contributes one counted voice and no funding amount changes any count or tally.
9. **Registered Funders only (U.15C.4(a)).** Organizer funding from a source that is not a Registered Funder is refused. Funds are held at the custodian and never by the Republic.
10. **Per-funder and linked-group cap (U.15C.4(b)).** A payment that would take one funder, or one linked group, above the cap on an Organizer's budget is refused.
11. **Outcome bonus allowed (U.15C.2(d)(ii)).** An Organizer registration that discloses a success bonus tied to the idea's outcome, such as passing vetting or reaching a final result, is accepted, and the bonus and its trigger appear on the Open Record.
12. **Per-head bonus rejected (U.15C.2(d)(iii)).** A registration or amendment that ties any pay or bonus to a count of individual sponsors, stakes, signals or votes, to named individuals, or to a per-head or per-signup measure is refused.
13. **Funding Panel (U.15C.5).** Every Idea Token shows its Funding Panel. A change is reflected within the stated time. A token with a missing or stale panel cannot be promoted through the Republic's channels.
14. **Disclosure Deadline and Quiet Window (U.15C.7).** After the Disclosure Deadline, a late funder entry is flagged. Inside the Quiet Window, a new funder, a new Organizer registration and a budget increase are refused, and spending above the stated daily average is refused.
15. **Anti-flooding (U.4A; U.15C.8).** A drafter at the queue limit cannot add a token. The queue is served in arrival order. The 25-sponsor Support Threshold counts unique verified Civis keys only.
16. **Consequences execute only on a decision (U.15C.9; U.15A.6; Invariant 31).** Slashing, clawback and suspension of promotion rights run only on a final Civic Court decision, or on an interim order that lapses on its own deadline. No automated component imposes them alone.
17. **Everything on the record (Invariant 34).** Each registration, funding entry, referral, suspension and decision is a Civic Event on the Open Record.
18. **Civic Court limits (CC.1.4).** Every Civic Court ruling states that it binds members only, under the Charter, and is not a judgment of any court of law.
19. **No treasury before incorporation (FP.8A.2(b)).** While the Pre-Incorporation Period is in effect, no Escrow opens and no treasury balance is recorded.

## Review items (not automated)

These depend on disclosure and judgment (U.15D.3). They are covered by Capture Watch reviews and Civic Court findings, and by drills that check the reports are produced and published.

1. Whether a funder is a proxy or front.
2. Whether a payment or favor was an exchange for a sponsorship, stake or signal.
3. Foreign-linked funding found by Capture Watch.
4. Off-platform activity.
5. Whether Organizer pay was structured, for example by events or hours, to track sponsor numbers (U.15C.2(d)(iv)).

## Status

Pending. No Solidity test is added for this spec, and `conformance/invariants.json` is unchanged. Each case is picked up under the Invariant named in its source line when the relevant components are implemented.
