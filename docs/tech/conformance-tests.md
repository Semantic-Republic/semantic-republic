# Conformance tests 1–44

Test 42 uses **committee organization independence**: ≥3 independent per-ceremony key-holding groups.

---

## Open Record / launch / founding (1–33)

1. **Genesis/sequence integrity** — every `seq` equals position.  
2. **Hash-chain integrity** — chain verifies end-to-end.  
3. **Entry-hash correctness** — 100% match.  
4. **Merkle-tree correctness** — roots identical.  
5. **Inclusion-receipt verification** — sampled receipts verify.  
6. **Consistency-proof verification** — pure extension.  
7. **Dual-signature requirement** — both algorithms verify.  
8. **Signer-threshold enforcement** — under-threshold fails.  
9. **Cause traceability** — no untraceable cause.  
10. **Suppression detection** — held counts have events.  
11. **Withholding detection** — hash/position remain.  
12. **Type-registry coverage** — all required types present.  
13. **Client conformance vectors** — all succeed.  
14. **Inv. 34 full replay** — suite green.  
15. **Second-implementation cross-check** — identical artifacts.  
16. **CC0 export integrity** — export verifies.  
17. **Schema evolution** — old events verify.  
18. **No personal data** — scan clean.  
19. **Split-view/equivocation** — no divergent histories.  
20. **Algorithm agility** — old entries remain valid.  
21. **Private anchoring dry run** — dry-run verifies.  
22. **Launch-checklist gates** — gates checked; misses public.  
23. **checklist.miss integrity** — event matches.  
24. **merge.ratify cause** — cause present.  
25. **signer.update validity** — new set respected.  
26. **params.publish match** — hash matches file.  
27. **Publication gate enforcement** — pilot blocked without models/review.  
28. **Tie-rule height precedence** — post-anchor height rejected.  
29. **Signing blocked without oath** — rejected if missing.  
30. **Vacated seat key cannot sign** — invalid thereafter.  
31. **Floor trigger** — `seat.replace` required at floors.  
32. **Oath required for merge** — equivalent oath prerequisite.  
33. **Interim rule retirement** — post-handover interim rejected.

---

## Seat / court / sunset / attestation (34–38)

34. **2/3 vote check on seat.finding.** Pass: a `seat.finding` is rejected unless `votes_for / votes_total` meets or exceeds the threshold recorded in the current genesis-params (threshold from genesis-params; confirmed `"2/3"`) and the voters list matches the seated Founders excluding the subject.  
35. **court.established.** Pass: a `court.established` event verifies, names magistrates, and is accepted as the cause for a subsequent `court.handover`.  
36. **committee.update floor rule.** Pass: a `committee.update` that would drop active members below the committee_floor (confirmed 6) is rejected unless a prior `seat.replace` naming that floor exists.  
37. **founder.sunset.** Pass: after a published `founder.sunset` takes effect, a Founder-role signature on a checkpoint or signer event is rejected. The confirmed Founder sunset rule in `DECISIONS-1-16.md` applies: successor designation by three years after Genesis Publication, default transfer four years after Genesis Publication, at most two continuations of at most 12 months each per role, automatic transfer after the 30-day review grace period or a failed checkpoint without a valid explanation, retirement of the interim supermajority at the later of the Sunset Review and the Civic Court's first seating, and a hard stop six years after Genesis Publication for other Founder-held roles, including the twelve Founding Steward seats. Freeholder rights, votes and funds are unaffected. Checked by `tools/founder_sunset_check.py --self-test`.  
38. **citizenship attestation field.** Pass: an `oath.publish` lacking the `citizenship_attestation` field (or with an empty value) is rejected; a present signed self-attestation is accepted and recorded.

---

## Formal models / tally / submission (39–44)

39. **Receipt-freeness indistinguishability.** Pass: an observer given a token secret and the full public record cannot distinguish “first cast”, “re-cast” or “key-change” better than chance.  
40. **Hidden claim nullifier.** Pass: a repeat claim produces no public signal of supersession; only the committee can resolve it as a re-claim.  
41. **Hybrid encryption both-required.** Pass: replacing either the ML-KEM or the X25519 half with a broken oracle still leaves the ballot hidden.  
42. **Committee organization independence.** Pass: a tally proof is rejected if the member set does not span ≥3 independent per-ceremony key-holding groups (self-published mapping on the Open Record before the ceremony); voiding + new ceremony is required. Standing political brands do not satisfy the span.  
43. **Reverse-order last-valid-wins.** Pass: given a known sequence of messages, the tally counts only the latest valid ballot per key.  
44. **Direct submission under relayer failure.** Pass: when all sponsored paths are unavailable, a direct submission still appears in the Open Record and is included in the tally.

---

## Notes

- Floors (`signer_floor` 4, `committee_floor` 6), `inactivity_days` 90, and `seat_finding_threshold` `"2/3"` are **confirmed** in `genesis-params.sample.yaml` / `DECISIONS-1-16.md`.  
- For test 42, independence means per-ceremony key-holding groups; mapping is self-published on the Open Record before the ceremony and challenged via `seat.finding`.  
- The Founder sunset rule and its parameters (`founder_review_years` 4, `continuation_max_months` 12, `continuation_max_count` 2, `review_grace_days` 30, `objection_window_days` 60, `entrenchment_panel_size` 21, `successor_designation_years` 3, `objection_threshold_pct` 10) are **confirmed** in `genesis-params.sample.yaml` / `DECISIONS-1-16.md`.  
- Tests 1–33 are summarized; deepen from the Open Record specification if a later pass needs full pass/fail prose.
