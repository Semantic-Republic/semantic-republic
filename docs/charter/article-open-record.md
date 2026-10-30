# THE FOUNDING CHARTER OF THE SEMANTIC REPUBLIC
## ARTICLE OR — THE OPEN RECORD: One Provable Record, Many Ways to See It

## PART OR-I — PURPOSE

### OR.1 Purpose and Immutable Principle

**OR.1.1 Purpose.** A republic that cannot show its own history cannot be held to account. Freeholders and Statesmen alike must be able to see what was proposed, who championed it, how the Republic signaled, what was decided, by which rule, and what was done, and must be able to prove that what they see is genuine and complete. The Open Record is that history. It belongs to no application, vendor or office.

**OR.1.2 Immutable Principle.** *One record, open to all, provable by anyone, revealing no one.*

**OR.1.3 Definitions.**
- **Civic Event:** any act of the Republic or of a Public Office listed in OR.2.2, written to the Open Record as a single signed entry.
- **Open Record (Record):** the append-only, hash-chained log of all Civic Events, together with its checkpoints and published schema.
- **Inclusion Receipt (Receipt):** a compact proof that a given Civic Event is contained in the Record at a given checkpoint.
- **Checkpoint:** a signed commitment to the entire Record up to a point, anchored on Ethereum L1 and on the standby chain.
- **Record Schema (Schema):** the published, versioned format of Civic Events.
- **Client:** any application, on any device or medium, that reads, searches, displays or verifies the Record.
- **Conformant Client:** a Client that passes the published Client Conformance Tests (OR.7.3).
- **Statesman:** a holder of Public Office acting in that capacity, including officials who interact with the Republic through the Official View.
- **Named Staffer:** a person publicly registered as acting on behalf of a Statesman.

---

## PART OR-II — THE RECORD

### OR.2 An Append-Only, Signed, Chained Record

**OR.2.1 Append-only.** Entries are only ever added. No Civic Event is edited or deleted. A correction, retraction or court-ordered change is itself a new Civic Event that references the entry it concerns and states its reason and authority. Authority to emit a `record.correction` is limited to: (i) the producing body, for a clerical error in its own entry; (ii) a Civic Court order; or (iii) a Legal Necessity publication under FA.6. Any other purported correction is rejected at schema and conformance.

**OR.2.2 Coverage.** The Record contains, at minimum:
- (a) Idea Token creation, sponsorship totals, milestones, acceptances and closures (Appendix U), as aggregates under OR.9;
- (b) Civic Signal tallies, as aggregates under OR.9;
- (c) championing, progress posts, replies and commitments by Statesmen;
- (d) Freeholder Assembly and Council proposals, votes and results;
- (e) Safety Pause invocations, expiries and lifts;
- (f) conformance results, upgrades, Fidelity Reviews and forks (Article EA);
- (g) Attester network status changes and their reason codes (F-R.4, F-R.17);
- (h) Civic Steward Agent receipts and action logs (CSA.5);
- (i) Capture Watch findings and their resolution (Article CW).

**OR.2.3 Signed.** Every Civic Event is signed by the key of the body, office or system that produced it, using the signature schemes required by Invariants 32 and 33.

**OR.2.4 Chained.** Every Civic Event commits to the one before it, so that removing, reordering or altering any past entry is detectable by anyone holding a later entry.

**OR.2.5 Anchored.** The Record is committed in a Checkpoint at least **daily**, co-signed by independent checkpoint signers and anchored on Ethereum L1 and on the standby chain, alongside the System Attestation.

**OR.2.6 Receipts.** Every Civic Event has an Inclusion Receipt, available to anyone without account, fee or permission. A Receipt can be checked on the reader's own device without trusting the server that supplied it.

### OR.3 Explainability

**OR.3.1 Every record has a cause.** Every Civic Event that results from a rule names, by reference within the Record:
- (a) the rule or procedure that applied;
- (b) the proposal, vote, trigger or prior event that caused it; and
- (c) the Charter Article, Appendix section or Invariant under which it was made.

**OR.3.2 Traceability.** Any outcome can be followed, entry by entry, back to the decisions and rules that produced it. A Civic Event whose cause cannot be traced is a conformance defect.

**OR.3.3 Agents cite.** Every answer a Civic Steward Agent gives about the Republic's history, decisions or data cites the Civic Events on which it relies, with their Receipts. An answer without citations is labeled as unverified guidance (CSA.5).

**OR.3.4 Plain language.** Every Schema event type is accompanied by a plain-language description of what it means and what it does not mean.

---

## PART OR-III — OPEN DATA

### OR.4 Open by Default

**OR.4.1 License.** The Record, its Schema and its Checkpoints are dedicated to the public domain under **CC0**.

**OR.4.2 Access.** The Republic provides, at no charge:
- (a) complete bulk exports of the Record, with their Checkpoints;
- (b) a public query interface, documented and stable; and
- (c) Receipts for every Civic Event.

**OR.4.3 Mirrors.** Anyone may operate a full or partial mirror of the Record, and any query or search service over it. Mirrors need no permission and pay no fee. Because every entry is chained and anchored, a mirror is as trustworthy as the original.

**OR.4.4 No gatekeeping.** No account, identity, payment or particular application is required to read or verify the Record. Rate limits may protect availability but shall not favor any reader over another.

### OR.5 The Schema

**OR.5.1 Versioned.** Every Civic Event declares the Schema version it follows. Old versions remain published and readable for as long as the Record exists.

**OR.5.2 Changes through conformance only.** The Schema changes only through the Conformance and Upgrade Gate (EA.5). A change that would remove information from the Record, weaken verification or narrow access is a weakening of Invariant 34.

---

## PART OR-IV — SEARCH AND VIEWS

### OR.6 Verifiable Search

**OR.6.1 Search.** The Republic provides full-text, filtered and natural-language search over the Record.

**OR.6.2 Every result carries its proof.** Each result is returned with its Receipt and the Checkpoint it is proven against, so that a Client can mark it verified on the reader's own device.

**OR.6.3 Honest ranking.** Search ranking is published, applies equally to all, and is never sold, sponsored or tuned to favor any person, office, faction or idea (Invariant 30).

### OR.7 Views and Clients

**OR.7.1 One record, two views.** The Republic maintains two views over the same Record:
- (a) the **Freeholder View**: a Freeholder's own ideas, held privately on their own device; their district's Civic Signal; what their Statesmen have championed, said and done; and how that compares with what was committed;
- (b) the **Official View**: a public workspace in which Statesmen champion ideas, post progress and reply.

Neither view holds data the other cannot see, except a Freeholder's own private wallet data, which never enters the Record.

**OR.7.2 Attribution.** Every action in the Official View is recorded as taken either by the Statesman personally or by a Named Staffer on their behalf, and is shown that way in every Conformant Client.

**OR.7.3 Replaceable interfaces.** The Republic provides Clients for the devices of the times, at present mobile applications and personal computers. Any Client, built by anyone, for any medium, is equal to the Republic's own once it passes the published Client Conformance Tests. The tests check at least that a Client verifies Receipts, shows attribution truthfully, applies OR.9 (including showing held counts as "fewer than" the floor), and does not alter or omit Civic Events it displays.

**OR.7.4 Interfaces never bind the Record.** No Client, vendor or medium is a dependency of the Record. Retiring a Client never alters the Record.

---

## PART OR-V — PRIVACY

### OR.8 Public Facts Only

**OR.8.1** The Record contains only public facts about public acts, and aggregates. It never contains any individual Freeholder's activity: no sponsorship, signal, vote, enrollment, heartbeat, view, search or query of any identified or identifiable Freeholder (Invariant 10).

**OR.8.2** Clients and query services shall not log, retain or sell what readers look at or search for, beyond what is needed for **24 hours** of abuse protection, and never in a form linked to a Freeholder credential.

### OR.9 What May Be Held, and What Never Is

**OR.9.1 Never suppressed.** No fact about any of the following is ever withheld, merged or suppressed for privacy, at any size:
- (a) officials, candidates and Statesmen, and their acts, statements, commitments and championing;
- (b) Named Staffers and the actions they take on behalf of a Statesman;
- (c) money: every sum raised, staked, held, released, refunded or spent, in total and by idea, district and custodian;
- (d) rules, and every application of a rule;
- (e) votes of bodies and offices, and every certified tally;
- (f) the Record itself: its entries, checkpoints, corrections, withholdings and suppressions.

**OR.9.2 The floor.** A floor applies only to counts of anonymous Freeholders. The floor is **10**. It changes only through the Conformance and Upgrade Gate on a vote of Freeholders (EA.5), and every change is itself a Civic Event.

**OR.9.3 Below the floor.** A count of anonymous Freeholders below the floor:
- (a) is shown as **"fewer than 10"** (stating the floor then in force), never as a blank or a zero; and
- (b) is rolled up into the next geographic level, so that it is still counted in every total above it. A count that is below the floor at the highest level is shown as "fewer than 10" and is never dropped. A count is held only as long as its own cell, or the cells needed to recover it by subtraction, fall below the floor.

**OR.9.4 Every hold is recorded.** Each time a count is held under OR.9.3, the Record contains a suppression entry stating the cell held, the rule applied, the floor in force, the level it was rolled up into and the time. No count may be held without such an entry. Anyone may audit suppression entries against the published totals; a hold outside OR.9.2 is a conformance defect and a breach of Invariant 34.

**OR.9.5** Proofs over the Record show that an entry is genuine without revealing who produced any individual action within a count.

---

## PART OR-VI — INVARIANT

### OR.10 Invariant 34: One Open, Provable Record

**OR.10.1 Text.** *The Republic keeps one public record of its civic acts that can only be added to, never altered or erased. Anyone may read, copy, search and verify it without permission or payment. Every entry shows the rule, decision and Charter provision behind it. Facts about officials, staff, money, rules, votes and the record itself are never hidden; only counts of anonymous Freeholders may be held below a floor, and every such hold is itself recorded. No interface, device or vendor is a dependency of the record, and it reveals no individual Freeholder.*

**OR.10.2 Test.** Invariant 34 is tested in conformance by: replaying the Record from genesis and checking every chain link and Checkpoint; verifying Receipts for a random sample against L1 anchors; checking every rule-driven event for a traceable cause; checking that no fact listed in OR.9.1 is ever held, and that every held count has its suppression entry and roll-up; and running the Client Conformance Tests.

**OR.10.3** Invariant 34 is a ◆ Invariant. It restates the Core Right in FA.3.1(10) and shares its entrenchment.

**OR.10.4 Related provisions.**
- (a) Invariant 34 is set out in EA.3.2, its Intent Record entry IR-INV-34 in EA.8.5, and the Core Right it restates in FA.3.1(10).
- (b) The Capture Watch adds threats to the Record (suppression, forged mirrors, ranking manipulation, re-identification) to the Threat Register (CW.4).

---

## PART OR-VII — LEGAL NOTES

### OR.11 Preliminary Legal Notes

- (a) **Public-domain dedication.** CC0 covers the Republic's own rights in the Record. Content posted by Statesmen is published under terms they accept on posting **[verify]**.
- (b) **Court orders and unlawful content.** Where law requires content to be withheld, the entry's payload may be withheld from publication while its hash, its position in the chain and a withholding notice stating the authority remain (FA.6.1) **[verify]**.
- (c) **Defamation.** Statesmen's posts are attributed to their authors; the Republic records and does not adopt them **[verify 47 U.S.C. §230]**.
- (d) **Privacy law.** Because the Record holds no individual Freeholder data, state privacy statutes should not attach to it; reader-side logs under OR.8.2 are to be reviewed **[verify]**.
