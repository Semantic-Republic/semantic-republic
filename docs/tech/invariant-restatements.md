# Invariant restatements

The binding list of Invariants is Article EA §EA.3.2 of the Enduring Architecture.
This file restates the Invariants that the tech kit verifies directly
(1, 2, 6, 8, 9, 11, 15, 16, 27, 35, 36), each with its Charter text and the
kit components that implement it. Where a restatement and the Charter differ,
the Charter governs.

---

## Inv. 1 ◆ — One person, one vote

**Charter title:** One person, one vote.  
**Short restatement:** Every vote counts once, and no vote is weighted by money, stake, activity, tenure, reputation or score.

**Charter quote** (EA.3.2):

> **1** ◆ | **One person, one vote.** Every vote counts once, and no vote is weighted by money, stake, activity, tenure, reputation or score.

**Implementation:** one-action nullifiers in the vote engine enforce vote equality.

---

## Inv. 2 — Each person, once

**Charter title:** Each person, once.  
**Short restatement:** One living person holds at most one active Civis; DUN refuses a second enrollment with the same birth attributes (except device re-binding).

**Charter quote** (EA.3.2):

> **2** | **Each person, once.** One living person holds at most one active Civis.

---

## Inv. 6 ◆ — Freeholders are anonymous

**Charter title:** Freeholders are anonymous.  
**Short restatement:** There is no member registry, and no personal data about any Freeholder appears on any public ledger.

**Charter quote** (EA.3.2):

> **6** ◆ | **Freeholders are anonymous.** There is no member registry, and no personal data about any Freeholder appears on any public ledger.

**Related:** aggregate floors and small-count suppression are governed by Inv. 10 and Inv. 34.

---

## Inv. 8 ◆ — Ballots are secret and receipt-free

**Charter title:** Ballots are secret and receipt-free.  
**Short restatement:** No one can prove to another how they voted, and no one can learn how another voted.

**Charter quote** (EA.3.2):

> **8** ◆ | **Ballots are secret and receipt-free.** No one can prove to another how they voted, and no one can learn how another voted.

---

## Inv. 9 — Counts are verifiable

**Charter title:** Counts are verifiable.  
**Short restatement:** Any person can check every tally from public data without seeing any ballot.

**Charter quote** (EA.3.2):

> **9** | **Counts are verifiable.** Any person can check every tally from public data without seeing any ballot.

**Implementation:** verified by the poll conformance suite and the tally model.

---

## Inv. 11 — No single gatekeeper

**Charter title:** No single gatekeeper.  
**Short restatement:** No one organization, government digital identity or vendor can decide alone who is a Freeholder (Attester plurality implements this).

**Charter quote** (EA.3.2):

> **11** | **No single gatekeeper.** No one organization, government digital identity or vendor can decide alone who is a Freeholder.

---

## Inv. 15 — Stakes are personal

**Charter title:** Stakes are personal.  
**Short restatement:** Stake positions are non-transferable, and no claim, derivative or tradable instrument is built on them.

**Charter quote** (EA.3.2):

> **15** | **Stakes are personal.** Stake positions are non-transferable, and no claim, derivative or tradable instrument is built on them.

**Drawn-from** (U.12.11):

> **U.12.11 Non-Transferability.** Stake positions are personal and non-transferable. No claim token, derivative or other instrument representing a share in any Escrow may be issued.

**Scope:** Inv. 15 governs stake positions and Escrow claims. The credential's own non-transferability is set by the credential specification.

---

## Inv. 16 ◆ — Pause, not funds

**Charter title:** Pause, not funds.  
**Short restatement:** A Freeholder’s principal is never forfeited for not taking part; inactivity pauses voting rights and never takes value.

**Charter quote** (EA.3.2):

> **16** ◆ | **Pause, not funds.** A Freeholder's principal is never forfeited for not taking part. Inactivity pauses voting rights; it never takes value.

---

## Inv. 27 ◆ — Free to leave and fork

**Charter title:** Free to leave and fork.  
**Short restatement:** Freeholders may leave or fork at any time and carry their credentials, and no list of who left is created.

**Charter quote** (EA.3.2):

> **27** ◆ | **Free to leave and fork.** Freeholders may leave or fork at any time and carry their credentials, and no list of who left is created.

---

## Inv. 35 — Ballots are unlinkable to identity

**Charter title:** Ballots are unlinkable to identity.  
**Short restatement:** No path links a nullifier, Ballot Token claim or ballot to a person or a credential, or a claim to a cast.

**Charter quote** (EA.3.2):

> **35** | **Ballots are unlinkable to identity.** No path links a nullifier, Ballot Token claim or ballot to a person or a credential, or a claim to a cast.

---

## Inv. 36 — No single point of failure in voting

**Charter title:** No single point of failure in voting.  
**Short restatement:** Every component of the Vote Path has a tested fallback, and no single outside party can deplete, throttle or disable voting.

**Charter quote** (EA.3.2):

> **36** | **No single point of failure in voting.** Every component of the Vote Path has a tested fallback, and no single outside party can deplete, throttle or disable voting.

**Related ceremony rule:** the tally committee member set spans at least three independent per-ceremony key-holding groups (committee organization independence; test 42).

---

## Summary

| # | Charter title | Notes |
|---|---|---|
| 1 | One person, one vote | Enforced by one-action nullifiers |
| 2 | Each person, once | — |
| 6 | Freeholders are anonymous | Aggregate floors under Inv. 10 / 34 |
| 8 | Ballots are secret and receipt-free | — |
| 9 | Counts are verifiable | — |
| 11 | No single gatekeeper | — |
| 15 | Stakes are personal | Stake positions and Escrow claims |
| 16 | Pause, not funds | — |
| 27 | Free to leave and fork | — |
| 35 | Ballots are unlinkable to identity | — |
| 36 | No single point of failure in voting | Committee organization independence (test 42) |
