# THE FOUNDING CHARTER OF THE SEMANTIC REPUBLIC
## ARTICLE EA — THE ENDURING ARCHITECTURE: Enduring Core, Invariants, Replaceable Stack, Conformance, Fidelity, Intent & the Civic Build Track

## PART EA-I — PURPOSE AND LAYERS

### EA.1 Purpose and Immutable Principle

**EA.1.1 Purpose.** To let the Republic outlive every tool it uses. Technologies age, vendors fail, protocols are broken and better ones are found. The purposes of the Republic do not age. This Article separates the two, so that the tools can be renewed without the purposes being worn away, and so that any Freeholder can test whether they have been.

**EA.1.2 Immutable Principle.** *The purpose is permanent; the promises are tested; the tools are replaceable.*

**EA.1.3 The Three Layers.**

| Layer | What it contains | How it changes |
|---|---|---|
| **Enduring Core** (EA.2) | The Preamble; the Principles of Article I; the Entrenched Core Rights (FA.3) | **Never diminished.** The Preamble and the Principles are never amended (FA.3.3). Core Rights may only be added to or strengthened (FA.3.1). |
| **Invariants** (EA.3) | The numbered promises below, each derived from the Core and the Appendices, each stated without reference to any technology | Core-derived Invariants (◆) follow the Core. Others may be strengthened by Ordinary Amendment and weakened only by Structural Amendment after a Guardian Fidelity Review (EA.7). |
| **Replaceable Stack** (EA.4) | Technologies, protocols, cryptographic schemes, code, data formats, infrastructure, vendors and service providers | Replaceable at any time through the Conformance gate (EA.5) and the Migration and Sunset process (EA.6). |

**EA.1.4 Order of precedence.** Where layers conflict, the Enduring Core prevails over the Invariants, and the Invariants prevail over every element of the Stack, every operating rule and every parameter. No element of the Stack may be read as defining what an Invariant requires.

---

## PART EA-II — THE ENDURING CORE

### EA.2 The Enduring Core

**EA.2.1 Contents.** The Enduring Core consists of:
- (a) the **Preamble**, "We the People"
- (b) the **Principles of the People**, Article I §§1.0–1.12 and §1.14
- (c) the **Entrenched Core Rights**, FA.3.1, items 1–10, and any Core Right later added under FA.3.1

**EA.2.2 Fixity.**
- (a) **The text of the Preamble and of the Principles (Article I §§1.0–1.12 and §1.14) may not be amended** (FA.3.3). Its fixed text is verified in conformance against a published hash (EA.5.2(g)).
- (b) No interpretation, Legal Necessity action, emergency procedure, upgrade or vendor contract may diminish the Preamble or the Principles.
- (c) A Core Right may be **strengthened or added** by Structural Amendment (FA.3.1, FA.4.3). It may **never** be removed, suspended or diminished (FA.3.2, FA.6.3).
- (d) Where the law would require diminishing any part of the Core, the affected feature stops operating; the Core is not diminished (FA.6.3).

**EA.2.3 What is not in the Core.** The architecture table of §1.13, the Ceremonial Recognition of §1.15, and the specific licenses, thresholds and mechanisms named anywhere in the Charter are **not** part of the Core. They implement it, and they change under the rules for Invariants or the Stack.

**EA.2.4 Freeholders who want a different Core may fork** (FA.7; EA.9).

---

## PART EA-III — THE INVARIANTS

### EA.3 The Invariants

**EA.3.1 Nature.** An Invariant is a plain-language promise that every version of the Republic's systems must keep, whatever technology implements it.
- (a) Each Invariant is **implementation-agnostic**: it states an outcome, never a method.
- (b) Each Invariant has at least one public, testable check in the Conformance Suite (EA.5.2).
- (c) Each Invariant has an entry in the Intent Record (EA.8).
- (d) Invariants marked **◆** restate an Entrenched Core Right (FA.3.1) and share its entrenchment.

**EA.3.2 The List.**

| # | Invariant (plain language) | Drawn from | Example conformance check |
|---|---|---|---|
| **1** ◆ | **One person, one vote.** Every vote counts once, and no vote is weighted by money, stake, activity, tenure, reputation or score. | FA.3.1(1); FP.5.1; U.5.9(b); IO.6.1 | Cast ballots from one credential on two devices and through a re-binding; the tally counts one. Attempt any weighted tally; the system rejects it. |
| **2** | **Each person, once.** One living person holds at most one active Civis. | F-R.7 | Attempt a second enrollment with the same person's documents through a different Attester network; it is refused. |
| **3** | **Persons only.** Only verified living persons vote, sponsor or stake. No organization, automated agent or proxy participates as a Freeholder. | F-R.1, F-R.13 | Submit a vote from an entity, a sealed credential or a revoked credential; it is refused. |
| **4** ◆ | **No Freeholder is scored.** No rating, ranking, reputation or score is computed about any Freeholder as a Freeholder. | FA.3.1(2); U.14.4; IO.5.1 | Scan code and data stores for any per-Freeholder score, rank or reputation field; none exists. |
| **5** ◆ | **Only power is named.** Officials and candidates act under their names. Inside the Republic the role is named, not the person. | FA.3.1(4); U.14A.2; F-R.24; F-R.26.1 | Every named account maps to a verified office or candidacy; every internal office maps to a Service Name with no linked identity. |
| **6** ◆ | **Freeholders are anonymous.** There is no member registry, and no personal data about any Freeholder appears on any public ledger. | FA.3.1(3); F-R.8; F-R.18 | Scan the full Open Record and every public API for personal data; none is found. Attempt to list members; no such list can be produced. |
| **7** ◆ | **No unmasking.** No system, record or process of the Republic is built or used to identify a Freeholder, a parked person or a sealed officeholder. | FA.3.1(3); FP.7.4; F-R.25.5 | Correlation and linkage red-team tests across public records fail to link any test identity above the published threshold. |
| **8** ◆ | **Ballots are secret and receipt-free.** No one can prove to another how they voted, and no one can learn how another voted. | FA.3.1(3); CS.5; F-R.16; U.5.9(c) | Attempt to produce a receipt or a coerced-vote proof; the protocol yields none. A later ballot overrides an earlier one. |
| **9** | **Counts are verifiable.** Any person can check every tally from public data without seeing any ballot. | CS.7; FP.5.1 | Independent re-tally from published data and proofs matches every certified result. |
| **10** | **Collect the least, keep it the shortest, publish only aggregates above the floor.** | F-R.18; CS.14; U.6.3; U.21.4 | Compare every data field against the published data inventory and retention schedule; no extra field, no overdue record; no published cell below the privacy floor. |
| **11** | **No single gatekeeper.** No one organization, government digital identity or vendor can decide alone who is a Freeholder. | F-R.4; F-R.5(a) | Remove any one Attester network or vendor in a test environment; enrollment continues through the others. |
| **12** ◆ | **No payment conditioned on an official's act.** No value of the Republic is offered, promised or released on condition of any official's vote or action. | FA.3.1(5); U.15.1–U.15.2 | Static and runtime checks reject any trigger referring to a named official's vote, act or office. |
| **13** ◆ | **No Republic value to covered persons or to any political arm.** | FA.3.1(5); U.15.3; U.16.4; U.7.2 | Every disbursement is screened against the Covered Person Registry and the list of political arms; test transfers to either are refused. |
| **14** | **The Republic never holds the money.** Value is held by licensed custodians; the Republic's contracts instruct and record only. | U.21.2; U.5.12(c) | No Republic-controlled key can move custodial funds; every release carries the custodian's independent confirmation. |
| **15** | **Stakes are personal.** Stake positions are non-transferable, and no claim, derivative or tradable instrument is built on them. | U.12.11 | Attempt to transfer, pledge or tokenize a stake; it is refused. |
| **16** ◆ | **Pause, not funds.** A Freeholder's principal is never forfeited for not taking part. Inactivity pauses voting rights; it never takes value. | FA.3.1(6); F-R.11; U.12 | Simulate long inactivity; governance rights pause, and the full principal remains refundable. |
| **17** | **Clean Vote.** An idea is fulfilled only by a clean enactment of what was drafted, never by a bundled substitute. | U.13.2 | Feed a bundled enactment to the Enactment Oracle in test; the token is marked "Enacted — Not Clean" and no bounty is released. |
| **18** | **Sealed until polls close.** Civic Signal results, counts and turnout stay sealed until every poll in scope has officially closed. | CS.6 | Attempt to compute or read any partial total before Official Close; it cannot be done without the threshold key, and no service exposes it. |
| **19** ◆ | **A measurement, never an accusation.** The Republic publishes what it measured and how uncertain it is, and escalates only through lawful channels. | FA.3.1(9); CS.2; CS.11 | Variance Report templates contain no fraud claim; every escalation path leads to a lawful channel. |
| **20** | **Equal terms, neutral order, right of reply.** Every official and candidate receives the same tools and rules, neutral ordering and a reply on every record. | U.8.2–U.8.3; U.14A.7; IO.4.3 | Compare features available to any two accounts of the same class; they are identical. Ordering tests show random or alphabetical order only. Every record exposes a reply field. |
| **21** | **The record of power is public, signed and append-only.** | F-R.24.8; F-R.26.5; IO.5 | Attempt to edit or delete a past Audit Log or Role Ledger entry; it is refused, and the attempt is itself recorded. |
| **22** ◆ | **No dual-hatting.** No real-world officeholder or candidate holds internal office or acts as an anonymous Freeholder; a Freeholder who enters public life is parked, never linked. | FA.3.1(4); IO.7; F-R.25 | Role actions without a valid non-membership proof for the Parked Set are refused. Parking events show the standard randomized delay. |
| **23** ◆ | **Due process.** No one loses a right without notice, a hearing before Freeholders and an appeal. | FA.3.1(7); F-R.15 | Trace every rights-reducing action in test; each requires a recorded notice, hearing and appeal path. |
| **24** | **Open by default.** Public data, interfaces and code are open, free and without exclusivity. Freeholder data is never included. | §1.8 | Every deployed component has published source under an approved open license; read-only APIs are free; no contract contains exclusivity. |
| **25** | **Serve and complement, never impersonate.** The Republic never presents itself as a government, an election authority or an official record. | §1.11; LA-J8 | Review interface text against the naming and disclosure rules; no official-seeming terms or seals appear. |
| **26** | **The Republic endorses no one.** It rates, ranks or endorses no candidate or party except through the mechanical, published record. | §1.12; U.14; U.7.2 | Scan all outputs for endorsements or editorial ratings; only formula-based records appear. |
| **27** ◆ | **Free to leave and fork.** Freeholders may leave or fork at any time and carry their credentials, and no list of who left is created. | FA.3.1(8); FA.7.5(c) | Run credential export to a test fork; it succeeds, and no record links the exporting Freeholder. |
| **28** ◆ | **Lawful operation; suspension, never silent alteration.** Where the law forbids a feature, the feature stops; it is never quietly changed. | FA.3.1(9); FA.6 | Every Legal Necessity suspension in the record carries a published basis within 7 days. |
| **29** | **Software never amends the Charter.** No upgrade, configuration or vendor change may alter a right or rule of the Charter. | FA.4.6; FP.6.3(b) | Every deployment is traced to a conformance run and, where required, a Fidelity clearance (EA.5–EA.7). |
| **30** | **Capture resistance.** No single person, faction, funder, vendor, custodian, government or foreign interest can take control of the Republic's decisions, data, money, voice or continuity. Every concentration of power has an independent check, and the known threats are kept in a public register. | §1.9; FP.8.6; EA.4.3; Article CW | Single-point-of-failure tests: remove or compromise any one key holder, vendor, custodian, oracle source or office in a test environment; core functions continue or fail safe. The Threat Register (CW.4) is current, and every High or Severe vector has a safeguard and a tested drill (CW.6). |
| **31** | **Agents propose, people decide.** No automated system decides, votes, signs, holds keys, moves funds or adjudicates for the Republic or any Freeholder. Agents act in the open, within least data, and never profile or persuade. | Article CSA; Invariants 4, 21, 29 | Attempt, through every Agent interface, to cast a vote, sign an act, move funds or record a decision; every attempt fails. Every Agent action appears in the Agent Action Log (CSA.5.1). |
| **32** | **Crypto-agility.** Every cryptographic scheme can be replaced without re-enrolling Freeholders in person, and no vendor's proprietary scheme or key format is a dependency. | EA.4.3(d); Invariants 11, 30 | Swap each primitive in test (signature, KEM, hash, proof system); the full Conformance Suite stays green without in-person re-enrollment. Every key provider and proof backend has at least two independent implementations. |
| **33** | **Post-quantum by default.** Every link, store, signature and proof that protects Freeholders, ballots, credentials or the record of power uses post-quantum (or hybrid post-quantum) cryptography wherever feasible. Every remaining classical dependency is listed publicly with a dated migration plan. No long-lived secret is ever placed on a ledger. | Article CW (TR-16); Credential Specification §16 | Disable classical primitives in test; all flows complete. Attempt a classical-only downgrade; it is refused. Scan captured traffic and ledgers; no elliptic-curve-only key exchange and no key material is found. The public classical-dependency list is current. |
| **34** ◆ | **One open, provable record.** The Republic keeps one public record of its civic acts that can only be added to, never altered or erased. Anyone may read, copy, search and verify it without permission or payment. Every entry shows the rule, decision and Charter provision behind it. Facts about officials, staff, money, rules, votes and the record itself are never hidden; only counts of anonymous Freeholders may be held below a floor, and every such hold is itself recorded. No interface, device or vendor is a dependency of the record, and it reveals no individual Freeholder. | FA.3.1(10); Article OR; Invariants 6, 9, 21, 24 | Replay the record from its first entry and verify every link and checkpoint; attempt to edit, delete or reorder a past entry and detection follows. Trace every rule-driven entry to its cause. Attempt to suppress any fact about an official, staffer, sum of money, rule or vote; it is refused. Check every held count against its logged suppression entry and its roll-up. Run the client conformance tests on a new interface. |
| **35** | **Ballots are unlinkable to identity.** No path links a nullifier, Ballot Token claim or ballot to a person or a credential, or a claim to a cast. | FA.4.5A; F-R.11A; F-R.16 | Attempt to link any ballot or nullifier to an identity from all data held by Attesters, tally committee members and the Open Record; the attempt fails. |
| **36** | **No single point of failure in voting.** Every component of the Vote Path has a tested fallback, and no single outside party can deplete, throttle or disable voting. | EA.6.6; CW.6.1A; F-R.11A | Run the Cut-Off Drill: remove each Vote Path component in turn; the vote completes with a verifiable count. Exhaust the Gas Reserve; direct submission still works. |

**EA.3.3 Changing an Invariant.**
- (a) **◆ Invariants** may be strengthened by Structural Amendment and never weakened (FA.3).
- (b) **Other Invariants** may be:
  - **strengthened or clarified** by Ordinary Amendment
  - **weakened or removed** only by Structural Amendment, and only after a Guardian Fidelity Review finds that the change diminishes no part of the Enduring Core. The Review's finding and reasons are printed on the ballot.
- (c) **New Invariants** may be added by Ordinary Amendment. Each must arrive with its Intent Record entry and at least one conformance check.
- (d) Every change is recorded in the Intent Record with its reasons (EA.8.3(b)).

---

## PART EA-IV — THE REPLACEABLE STACK

### EA.4 The Replaceable Stack

**EA.4.1 Declaration.** **Every technology, protocol, cryptographic scheme, ledger, programming language, codebase, data format, hosting arrangement, device requirement, vendor and service provider used by the Republic is replaceable.** None is part of the Charter's guarantees. The Charter names a technology only as an example or as the current implementation.

**EA.4.2 The Stack Register.** The Operator keeps a public **Stack Register** listing every component in production, with:
- (a) the Invariants it helps keep
- (b) its conformance status and last audit
- (c) its vendor or maintainer, license and support horizon
- (d) its replacement or exit plan (EA.4.3(c))

**EA.4.3 No lock-in.**
- (a) Every vendor contract includes an exit clause, a duty to hand over data in open, documented formats, and reasonable transition assistance for **6 months**.
- (b) No component may be adopted whose replacement would require the Republic to learn any Freeholder's identity, rebuild a member registry or break any Invariant.
- (c) Every component in the Register has a documented exit plan, reviewed at each audit.
- (d) **Cryptographic agility.** Wherever practical, cryptographic schemes are swappable without re-enrolling Freeholders in person. Where in-person re-enrollment is unavoidable, the Migration process (EA.6) applies.

**EA.4.4 Licenses are Stack.** The specific open licenses used under §1.8 are Stack-level choices. They may be changed only to a license that is at least as open (EA.10.7), so that Invariant 24 is kept.

---

## PART EA-V — CONFORMANCE

### EA.5 The Conformance Suite, Audits and the Upgrade Gate

**EA.5.1 Purpose.** To make every Invariant testable by anyone, so that the question "is the Republic still keeping its promises?" has a public, repeatable answer.

**EA.5.2 The Public Conformance Suite.**
- (a) The Operator maintains a **Public Conformance Suite**: an open-source collection of tests, specifications and procedures with **at least one testable check for every Invariant**.
- (b) Checks are of the kinds best suited to each Invariant, including:
  - automated functional, property-based and adversarial tests
  - formal specifications and proofs, where practical
  - privacy scans of public ledgers, APIs and exports
  - red-team and linkage tests
  - documentary checks of contracts, policies and registers
- (c) Each check states the Invariant it tests, its method, its pass criteria and its known limits.
- (d) The Suite, its results and its run logs are **published**. Any person may run the automated parts against a published test environment.
- (e) **Changing the Suite.** Checks may be **added or made stricter** by the Council (or, during the Founding Phase, the Stewards). A check may be **removed or weakened** only after a Guardian Fidelity Review finds that the Invariant remains fully tested.
- (f) **Bug bounty.** Any person who shows that a deployed component breaks an Invariant, or that a check fails to test what it claims, may receive a published reward, under a safe-harbor policy for good-faith research that never touches real Freeholder data.
- (g) **Fixity check.** The Suite includes a documentary check that the text of the Preamble and of Article I §§1.0–1.12 and §1.14 in every published Charter, and in every Conformant Fork, matches the hash recorded at Genesis Publication (EA.2.2(a); FA.3.3).

**EA.5.3 Independent Audits.**
- (a) **Scheduled audits.** At least **2** independent auditors review the Stack against the Suite **every 12 months**, and every Upgrade and Replacement before it is ratified (EA.5.4).
- (b) **Independence.** An auditor may not be a vendor, contributor, Related Party or recent employee (within **3 years**) of the component under audit. Auditors are rotated **at least every 3 years**.
- (c) **Scope.** Audits cover security, privacy, correctness against the Suite, supply chain (including dependencies and build reproducibility), and the adequacy of the Suite itself.
- (d) **Publication.** Audit reports are published in full, with any redactions limited to unfixed vulnerabilities, which are published once fixed **within 90 days**.
- (e) **Payment.** Auditors are paid fixed fees from the Treasury budget, never contingent on findings.

**EA.5.4 The Upgrade Gate.**
- (a) **Classes of change.**

| Class | Examples | Gate |
|---|---|---|
| **Patch** | Bug fixes and security fixes that change no interface or behavior covered by an Invariant | Full automated Suite passes |
| **Upgrade** | New features or changes to covered behavior | Suite passes **and** independent audit **and** Fidelity clearance (EA.7) **and** ratification by the Council or, during the Founding Phase, the Stewards |
| **Replacement** | Swapping a component, protocol, cryptographic scheme or vendor | As for Upgrade, plus an approved Migration Plan (EA.6) |
| **Architecture change** | Changing how the Layers relate, or how an Invariant is kept across components | As for Replacement, plus a published notice period of **60 days** and public comment |

- (b) **No upgrade may be ratified or deployed without passing.** A change that fails any check is not ratified, whatever its benefits. A failing check may not be waived. It may only be changed under EA.5.2(e).
- (c) **Emergency security fixes** (FP.6.3(b); FP.6.6) may be deployed once the automated Suite passes. The independent audit and Fidelity Review follow within **14 days**. A fix that then fails is reversed or replaced, and the failure is published. No more than **2** consecutive emergency deployments may proceed without an intervening Fidelity clearance; a further emergency deployment before that clearance is refused, and the Capture Watch publishes a notice under CW.4.
- (d) **Records.** Each deployment is published with its class, conformance run, audit, Fidelity clearance and the Stack Register entries it changes (Invariant 29).

---

## PART EA-VI — MIGRATION AND SUNSET

### EA.6 Migration and Sunset of Technology

**EA.6.1 Purpose.** To retire tools before they fail, and to move Freeholders to new ones without loss of rights, value, privacy or trust.

**EA.6.2 Sunset triggers.** A component is placed on the sunset path when any of the following occurs:
- (a) it fails a conformance check that cannot be fixed in place
- (b) its cryptography or security is credibly weakened
- (c) its vendor or maintainer withdraws support, fails, or becomes ineligible (for example through a conflict or sanctions)
- (d) it reaches the end of its declared support horizon
- (e) a conformant replacement is ratified (EA.5.4)

**EA.6.3 Migration Plan.** Every Replacement and sunset requires a published Migration Plan covering:
- (a) **continuity of rights:** no Freeholder loses a vote, credential, stake, refund right or record because of the migration
- (b) **privacy:** migration never requires collecting, centralizing or linking Freeholder identities; Freeholders move their own credentials from their own wallets (as in FA.7.5(c))
- (c) **parallel operation** of old and new for **at least 90 days**, unless security requires a faster cut-over
- (d) **verifiable carry-over** of ledgers, records and balances, with a published reconciliation checked by an independent auditor
- (e) **assistance** for Freeholders who need help, including in-person help through Attester sites where re-enrollment is unavoidable, at no cost to Freeholders
- (f) a **rollback** plan

**EA.6.4 Sunset notice.** A component is retired only after public notice of **180 days**, except where security requires sooner. The reasons are published.

**EA.6.5 Archival.** Retired code and specifications stay published in the commons. Retired data is kept or destroyed under the retention schedule of F-R.18 and CS.14. Nothing is kept merely because a component was retired.

**EA.6.6 No Single Point of Failure in Voting.**
- (a) **Rule.** No component of the Vote Path may be a single point of failure. The Vote Path is every component a vote depends on: the chain or layer-2 network, relayers, the threshold tally committee, proof libraries, oracles, client distribution, Attester networks for enrollment, and the gas-sponsor treasury.
- (b) **Fallbacks.** Every Vote Path component has a documented, tested fallback, listed in the Stack Register (EA.4) with its owner and its last drill result.
- (c) **No outside veto.** No single outside party, whether vendor, host, chain operator, government, funder or relayer, can deplete, throttle or disable voting.
- (d) **Minimums.** At least:
  - **Gas.** A Gas Reserve held for the relayers, never allowed below a funding floor set and published by the Assembly to cover at least two full Charter-level votes. Falling below the floor is logged and triggers top-up before any other spending. Direct submission by any Freeholder is always allowed, so the reserve is never the only way to vote.
  - **Relayers.** At least **three** independent relayers run by unrelated operators, each interchangeable in the client.
  - **Tally.** A threshold tally committee with independent members (CS.6(a)), and a published replacement procedure that seats a new member from a vetted standby pool within the vote window without exposing any key share.
  - **Chains.** At least one Standby Chain kept ready, with the eligibility root, tokens and ballots checkpointed so that a vote can migrate mid-cycle and finish there with the same result (Checkpoint Migration).
  - **Clients.** At least two independent client builds, reproducibly built and published through at least three distribution channels, including one outside any app store (F-R.11A.5).
  - **Proofs.** Proof libraries sit behind the crypto-agile interface (Invariant 32), with a vetted alternate implementation able to verify every vote.
  - **Oracles and enrollment.** The oracle redundancy of F-R.13 and the Attester plurality of F-R.4(a), and votes proceed during an oracle outage (F-R.11A.3).
- (e) **Proof by drill.** Each fallback is proven by the Capture Watch Cut-Off Drills of CW.6.1A (Invariant 36).

---

## PART EA-VII — GUARDIAN FIDELITY REVIEW

### EA.7 Guardian Fidelity Review

**EA.7.1 Purpose.** To guard against drift: change that passes every test yet wears away the purpose of the Republic. Tests check the letter; the Fidelity Review also checks the purpose.

**EA.7.2 The Fidelity Panel.**
- (a) Each Review is heard by a **Fidelity Panel** of the Constitutional Division of the Civic Court (FA.2.3):
  - **3** Magistrates of the Constitutional Division, drawn by lot
  - a Freeholder jury of **12**, randomly drawn from Active Freeholders who are not parked and hold no internal office
- (b) A Magistrate or juror with a conflict in the change under review recuses (FP.9.3).

**EA.7.3 When a Review is required.**
- (a) every Upgrade, Replacement and Architecture change (EA.5.4)
- (b) every removal or weakening of a conformance check (EA.5.2(e))
- (c) every proposal to weaken or remove a non-◆ Invariant (EA.3.3(b))
- (d) every proposed Article of Amendment, together with the Constitutional Opinion of FA.4.2
- (e) on a **Freeholder petition** of **500** verified Freeholders alleging drift in any rule, practice or component already in operation

**EA.7.4 The standard: letter and purpose.** The Panel asks:
- (a) **Letter:** does the change keep every Invariant and pass every conformance check?
- (b) **Purpose:** read with the Intent Record (EA.8), does the change keep the purpose of every principle and Invariant it touches?
- (c) **Drift** means a change that, though it keeps the letter, defeats or materially weakens a purpose recorded in the Intent Record, or moves power, information or money in a way the Enduring Core forbids.

**EA.7.5 Findings.** The Panel finds the change **Cleared**, **Cleared with Conditions** or **Drift**.
- (a) **Drift is a veto.** A change found to be Drift may not be ratified, deployed or placed on a ballot in that form. Where it is already in operation (EA.7.3(e)), it is suspended or reversed within the period the Panel sets, under a Migration Plan where needed.
- (b) Every finding names the specific principle, Invariant and Intent Record entry on which it rests, with reasons, and is published.
- (c) **No veto for preference.** The Panel may not find Drift because it judges a change unwise, inefficient or unpopular. It may find Drift only by reference to the Enduring Core, an Invariant or the Intent Record.
- (d) **No power to initiate.** The Panel may block a change. It may never order, design or adopt one.
- (e) **Time limits.** A finding is due within **30 days** of referral, or **72 hours** for an emergency security fix. Where the Panel fails to decide in time, the change is referred directly to the Appeal Tier, which decides within the same period. A change is never cleared by default.

**EA.7.6 Appeal.**
- (a) The proponent, or any **100** verified Freeholders, may appeal a finding within **30 days** to the **Appeal Tier** of the Civic Court, sitting as a **Full Fidelity Bench**: **5** Magistrates who did not sit on the Panel, with a new Freeholder jury of **24**.
- (b) The Full Bench reviews the finding afresh on letter and purpose. It may affirm, reverse or modify.
- (c) The Full Bench's finding is final within the Republic, subject to EA.7.6(d).
- (d) **Recourse to the Freeholders.** Where Drift is affirmed against a change touching only a non-◆ Invariant, the proponents may seek a Structural Amendment to change that Invariant itself (EA.3.3(b)). The Fidelity findings are printed on the ballot. **No recourse exists against Drift affecting the Enduring Core or a ◆ Invariant**; Freeholders who want a different Core may fork (EA.9).

**EA.7.7 Records.** Every Review, finding and appeal is entered in the Intent Record as a Fidelity Decision (EA.8.3(c)).

---

## PART EA-VIII — THE INTENT RECORD

### EA.8 The Intent Record

**EA.8.1 Purpose.** To keep, beside the words of the Charter, the reasons for them, so that those who come later can keep a promise faithfully even when the means of keeping it have changed.

**EA.8.2 Status.**
- (a) The Intent Record is **interpretive, not operative**. It guides the reading of the Charter (§1.14) and the Fidelity Review (EA.7.4(b)). It creates no right or duty of its own, and it may never be read to diminish a Core Right.
- (b) It is published on the Open Record and is **append-only**. Entries are never deleted. An entry may be corrected only by a later entry that states what it corrects and why.

**EA.8.3 Kinds of entry.**
- (a) **Foundational entries:** for the Preamble, each Principle and each Invariant (EA.8.5)
- (b) **Amendment entries:** the reasons for every Article of Amendment, adopted with it
- (c) **Fidelity Decisions:** every finding under EA.7
- (d) **Stack entries:** the reasons for any Architecture change

**EA.8.4 Additions.** Amendment entries are drafted by the proponents and published with the proposal. Other entries are added by the Council on the recommendation of the Constitutional Division. No entry is valid unless it is neutral in tone, states reasons rather than outcomes desired for any party or person, and names no person.

**EA.8.5 Initial Entries.**

**IR-P The Preamble.** A free people already holds the lawful tools of self-government. Those tools grow stronger when Freeholders use them together, openly, each counted once. The Republic exists to help them do so, as an association of Freeholders and never as a rival to any government.

**IR-1.1 Sovereignty of the People.** Legitimate power flows from the consent of the governed. An instrument that claimed authority of its own would contradict the reason it exists, so the Republic claims none and holds only what its Freeholders lend it.

**IR-1.2 The Common Good.** A good pursued for all is found by many voices reasoning together, not by the loudest voice or the largest purse. Mechanisms count persons, not wealth, because the common good is a good of persons.

**IR-1.3 Persuasion, Never Coercion.** Ideas that win by pressure are not held; ideas that win by persuasion endure. The Republic offers reasons, evidence and demonstration, and never threat, inducement or compulsion.

**IR-1.4 Lawfulness and the Lawful Tools.** The lawful channels of self-government, voting, petition, speech, assembly, inquiry, comment and proposal, are sufficient when they are used fully and well. Acting within the law protects Freeholders and lends their work credibility that no other path can.

**IR-1.5 Light on Power, Shelter for the People.** Those who exercise power over others owe them an account of it. Those who only speak owe no one their names. Visibility follows power, and privacy follows the Freeholder.

**IR-1.6 Integrity of the Signal.** A voice counted twice silences another; a voice bought is no voice at all. The worth of every signal the Republic sends depends on each being honest, unique and free.

**IR-1.7 Fund Outcomes, Never Persons.** Money may build what Freeholders want built. It may never be pointed at what an official does. Funding the work and never the decision keeps generosity from becoming influence.

**IR-1.8 Open Infrastructure, Freely Given.** What is built in common should be usable by all, including those who disagree. Openness lets anyone verify the Republic's work, reuse it, or do better.

**IR-1.9 Independence from Capture.** An instrument that can be captured will be. Caps, separations, sealed identities and public records exist so that no party, donor, vendor, government or faction can make the Republic its own.

**IR-1.10 Subsidiarity.** Decisions are best made closest to those who live with them. The district is where a Freeholder's voice is clearest, and larger bodies act only on larger matters.

**IR-1.11 Serve and Complement, Never Impersonate.** The Republic adds to public life; it does not imitate public authority. A Freeholder must never mistake the Republic for a government, an election office or an official record.

**IR-1.12 Non-Partisanship.** Faction cannot be abolished, only kept from ruling unchecked. The Republic gives every side the same tools, the same rules and the same light, and judges ideas on merit and officials on record.

**IR-1.14 Reading the Principles.** Words age and circumstances change. Reading each provision in the light of the principles keeps the purpose steady when the text must meet a case its drafters did not foresee.

**IR-CR The Entrenched Core Rights.** Some protections matter only if they cannot be voted away in a moment of fear, anger or advantage. Entrenching them lets every Freeholder join knowing that what protects them today will protect them tomorrow, and that those who want otherwise may leave and build anew.

**IR-INV-1 One person, one vote.** Equality of voice is the foundation of legitimacy. Any weighting, however reasonable it seems, lets some Freeholders count for more than others.

**IR-INV-2 Each person, once.** One person with two credentials holds two voices. Uniqueness is what makes "one person, one vote" true in practice.

**IR-INV-3 Persons only.** Organizations, machines and proxies have their own lawful channels. The Republic's voice is the voice of living persons, so that it means what it claims to mean.

**IR-INV-4 No Freeholder is scored.** A score about Freeholders invites ranking, exclusion and pressure, and turns an association of equals into a hierarchy. Freeholders are counted, never graded.

**IR-INV-5 Only power is named.** Accountability belongs to those who hold power. Naming the role rather than the person inside the Republic lets service be judged by its acts without exposing the servant.

**IR-INV-6 Freeholders are anonymous.** A list of members can be seized, leaked or misused. A register that does not exist cannot be. Anonymity lets Freeholders speak without fear of retaliation from anyone.

**IR-INV-7 No unmasking.** Privacy promised but not defended is no promise. Forbidding attempts to identify protects those who rely on it, and protects the Republic from becoming a tool of exposure.

**IR-INV-8 Secret, receipt-free ballots.** A vote that can be proved can be bought or coerced. Secrecy that the voter cannot waive protects the voter most when pressure is greatest.

**IR-INV-9 Verifiable counts.** Trust in a count should not depend on trust in those who keep it. Anyone should be able to check the result without seeing any ballot.

**IR-INV-10 Data minimization.** Data that is never collected can never be lost, sold, seized or misused. Collecting the least and keeping it briefly is the strongest privacy protection there is.

**IR-INV-11 No single gatekeeper.** Whoever alone decides who may join could decide who may not. Plural, replaceable paths to membership keep that power from resting in any one hand.

**IR-INV-12 No payment conditioned on an official's act.** Value tied to an official's decision corrupts the decision, whatever the intent. Keeping money apart from official acts keeps both the official and the Freeholder clean.

**IR-INV-13 No value to covered persons or political arms.** Even unconditioned value can become influence when it flows to those with power or to those who campaign for it. Keeping the Republic's value away from both keeps its independence real.

**IR-INV-14 The Republic never holds the money.** An institution that holds money becomes a target and a temptation. Licensed custodians who answer to the law hold value, and the Republic only records and instructs.

**IR-INV-15 Stakes are personal.** A stake is a statement of what a Freeholder wants, not an asset to trade. Keeping it personal keeps speculation and influence-buying out of civic signals.

**IR-INV-16 Pause, not funds.** Civic participation should never be compelled by the threat of losing money. Inactivity may pause a voice; it never takes a Freeholder's property.

**IR-INV-17 Clean Vote.** An idea diluted by bundling is not the idea Freeholders asked for. Recognizing only clean enactment keeps the record honest and keeps Freeholders' wishes from being traded away inside larger packages.

**IR-INV-18 Sealed until polls close.** Results released early can influence those still deciding. The Republic measures after the people have spoken, never while they speak.

**IR-INV-19 Measurement, never accusation.** Numbers carry uncertainty, and accusations carry consequences. Publishing measurements with their limits, and leaving judgment to lawful authorities, keeps the Republic truthful and fair.

**IR-INV-20 Equal terms, neutral order, right of reply.** Fairness to all who seek or hold office is what lets Freeholders of every view trust the record. Everyone recorded deserves the same tools and a chance to answer.

**IR-INV-21 Public, signed, append-only record of power.** A record that can be quietly changed cannot be relied on. Signed, permanent records of public acts let anyone check what was done and by whom in their public capacity.

**IR-INV-22 No dual-hatting.** One person should not be both a named holder of public power and an anonymous voice among Freeholders, or an internal officer at the same time. Separating these roles prevents hidden influence in either direction.

**IR-INV-23 Due process.** Rights that can be taken without a hearing are not secure. Notice, a hearing before fellow Freeholders and an appeal make every loss of rights answerable.

**IR-INV-24 Open by default.** Openness invites scrutiny and reuse, and it outlives any single steward. Freeholder data is never part of it, because openness about power must never become exposure of persons.

**IR-INV-25 Serve and complement, never impersonate.** Confusion between the Republic and public authority would mislead Freeholders and undermine both. Clear identity protects the public and the Republic alike.

**IR-INV-26 The Republic endorses no one.** An association of Freeholders of every view can serve them all only if it takes no side. Mechanical, published records let Freeholders judge for themselves.

**IR-INV-27 Free to leave and fork.** Consent that cannot be withdrawn is not consent. The freedom to leave, and to build anew from shared work, keeps the Republic accountable to those who stay.

**IR-INV-28 Lawful operation; suspension, never silent alteration.** When the law and a feature conflict, honesty requires stopping openly rather than changing quietly. Freeholders should always know what has been suspended and why.

**IR-INV-29 Software never amends the Charter.** Rules that can be changed by changing code would belong to whoever controls the code. Every change to what the Republic promises must pass through its Freeholders.

**IR-INV-30 Capture resistance.** Every institution with influence attracts those who would take it. The Republic cannot rely on the good intentions of any person or body. It divides power, keeps the threats in public view and tests its own defenses, so that its independence does not depend on anyone's restraint.

**IR-INV-31 Agents propose, people decide.** Tools that make self-government easier can also make it hollow, if they come to choose in place of those they serve. Agents may carry the burden of process. The judgment and the responsibility stay with people, who can always see what the agents did and set it aside.

**IR-INV-32 Crypto-agility.** Mathematics that is trusted today may fail tomorrow, and a Republic meant to last cannot be tied to any one scheme or any one maker. What must endure is the promise, not the cipher. So every lock must be replaceable without asking Freeholders to begin again.

**IR-INV-33 Post-quantum by default.** What is recorded today may be read tomorrow by whoever holds tomorrow's machines. A ballot or a credential that could be opened years from now protects no one now. The Republic therefore protects every secret against the strongest adversary it can foresee, says plainly where it cannot yet do so, and closes each gap on a schedule.

**IR-INV-34 One open, provable record.** A people cannot govern what it cannot see, and cannot trust what it cannot check. Memory kept by one hand can be rewritten by that hand. So the Republic keeps its history in the open, where anyone may hold a copy and prove it whole, where every act can be traced to the rule that allowed it, and where only the anonymity of Freeholders is ever protected, never the conduct of power. The ways people read the record will change with the times; the record itself, and these promises, do not.

**IR-INV-35 Ballots are unlinkable to identity.** A secret ballot is only as strong as its weakest link. Every proof, log and audit around a vote must end in a ballot that no one can tie back to the person who cast it, or the freedom of the vote is lost.

**IR-INV-36 No single point of failure in voting.** The easiest way to capture a vote is not to change it but to stop it: cut the funding, block the relay, lean on the host. A people that can be switched off is not self-governing. So every part of the vote has a second path, tested in the open before it is needed.

---

## PART EA-IX — FORKS AND THE ENDURING ARCHITECTURE

### EA.9 Forks

**EA.9.1 Freedom to change.** A fork may change anything, including its technology, its Stack, its Invariants and its Core (FA.7.1). Nothing in this Article limits the right to fork.

**EA.9.2 Conformance is continuity.** A fork that keeps the Enduring Core and every Invariant, passes the full Public Conformance Suite with independent audit, and is confirmed by a Guardian Fidelity Review is a **Conformant Fork** (FA.7.2(a)). **A Conformant Fork is the same Republic** (FA.7.3). It may carry the name and keeps access to the treasury and the commons. *Access to the treasury is the incentive to conform.*

**EA.9.3 Competing lines.** Where more than one conformant line exists, including the continuing Charter, a **Continuity Vote** of Freeholders decides which line holds the name, the treasury and the commons (FA.7.4).

**EA.9.4 Losing lines and non-conformant forks.**
- (a) A Non-Conformant Fork receives the code, its Open Record history up to the fork point and Freeholders' carried credentials (FA.7.5). It receives neither the name nor the treasury nor the commons funds.
- (b) A conformant line that does not prevail in a Continuity Vote is treated in the same way. While it remains conformant, it may describe itself, factually and with its own distinct name, as **"conformant with the Enduring Architecture of the Semantic Republic"**.

**EA.9.5 Continuing conformance.** The line that holds continuity is the Republic and is bound by EA.5 like any other: it must pass the Suite and its audits continuously. A line holding continuity can never keep the name or treasury by ceasing to conform, because every change it makes passes the Upgrade Gate (EA.5.4) and the Fidelity Review (EA.7).

**EA.9.6 Code is always free.** The published code, data and Civic Build outputs remain available to every fork, conformant or not, under their open licenses (FA.7.5(a); §1.8). Conformance governs the name, the treasury and the commons funds; it never governs the right to use open work.

---

## PART EA-X — THE CIVIC BUILD TRACK

### EA.10 Civic Build Tokens

**EA.10.1 Purpose.** To let Freeholders build, in the open and for all, the tools the Republic and the public need when no adequate tool exists on the market, and to keep those tools maintained after they are built.

**EA.10.2 Immutable Principle.** *What the people need and no one offers, the people may build together, in the open, for everyone.*

**EA.10.3 What may be built.** A **Civic Build Token** is an Idea Token (U.4) of the Civic Build track. It may propose:
- (a) a new application, tool, library or service for the Republic's Stack
- (b) an upgrade or replacement of a Stack component (EA.4), including a cryptographic migration
- (c) improvements to the Public Conformance Suite (EA.5.2)
- (d) an open public-interest tool usable by Freeholders or public bodies, consistent with §1.8 and §1.11

It may **not** propose:
- (e) anything that would break an Invariant, including any tool for scoring, identifying or unmasking Freeholders
- (f) any political communication, campaign tool or service for a candidate, party or political arm
- (g) anything that would benefit a Covered Person (U.15.3)

**EA.10.4 The Market-Gap Statement.**
- (a) Each Civic Build Token includes a **Market-Gap Statement**: a published search showing that no existing tool meets the need on terms consistent with the Invariants (for example open source, no lock-in, no Freeholder data).
- (b) A public comment period of **30 days** follows. Any person may point to an existing tool.
- (c) The Vetting Panel (U.4C) decides whether a gap exists, with reasons. Where an adequate open tool exists, the token may be redrafted to adapt, integrate or improve it.

**EA.10.5 Drafting fields.** In addition to the fields of U.4, a Civic Build Token states:
- (a) the specification of what is to be built
- (b) the Invariants it touches, and how it will keep them
- (c) **acceptance tests**: the conformance checks it must pass, plus new tests specific to the build
- (d) milestones, with the tests and deliverables for each
- (e) the budget, including the maintenance reserve (EA.10.9)
- (f) the **Attested Skills** required (F-R.27), by category and level
- (g) the maintenance plan and support horizon
- (h) the commons license (EA.10.7)

**EA.10.6 Funding and chartering.**
- (a) **Staking.** Freeholders stake under the rules of Appendix U, through the licensed custodian (U.21.2). The Support Threshold (U.4A) and the refund window of Appendix U apply. Stakes are personal and non-transferable (U.12.11). **No contributor, staker or sponsor receives equity, tokens, revenue, royalties or any expectation of profit.**
- (b) **Trigger.** Because a Civic Build involves no enactment, a **Funding Trigger** applies in place of the trigger of U.5.2: the token reaches its drafted budget and the Market-Gap determination is final. Until then, stakes remain refundable under U.12.5.
- (c) **Chartering.** On the Funding Trigger, an **Implementation DAO** is chartered under U.5.7–U.5.8. U.5.9–U.5.17 apply, with the references to "Contractor" read as "Contributor", and with the Asset Recipient being the Commons Steward (EA.10.8).
- (d) If the budget is not reached within **24 months**, the token remains open under U.12.3, and stakers may withdraw principal under U.12.5 **without penalty**, as under U.12.4(e).
- (e) **Statuses.** A Civic Build Token uses only the statuses Draft, InVetting, RejectedAtVetting, Active, Fulfilling, Fulfilled and Retired. Enactment statuses (including EnactedPendingVerification and EnactedNotClean) do not apply on the Civic Build track.

**EA.10.7 Commons license.** All outputs are open:
- (a) **Code** under the open-source license of §1.8 **Apache-2.0**
- (b) **Data, specifications and documentation** under the open license of §1.8 **CC0**
- (c) Each contributor certifies that they have the right to contribute the work, and licenses it under the commons license. No contributor or employer may later restrict its use.
- (d) Dependencies must be compatible with the commons license and listed in a published software bill of materials.
- (e) A license may be changed only to one at least as open (EA.4.4).

**EA.10.8 Commons Steward.** Lasting assets of a Civic Build (code repositories, specifications, domain names, test environments) are held by a **Commons Steward**: the Civic Partner (FP.8.2) or another nonprofit designated by the Council, which must have consented in writing. The Commons Steward holds them for public use under the commons license and may not restrict, sell or relicense them on less open terms.

**EA.10.9 Contributors: matching by Attested Skills.**
- (a) **Open call.** The IDAO publishes each work package with its required Attested Skills and acceptance tests.
- (b) **Who may apply.** Any person or organization may apply. An individual applies under a contributor Service Name (F-R.26.2) showing only Attested Skills (F-R.27) and their record of accepted Civic Build milestones. **Legal identity, party, demographics and affiliations are never shown to voters.**
- (c) **Selection.** Contributors are chosen by IDAO vote (U.5.10) against the published criteria, or by a published rubric applied to skills and the proposed approach. Ties are broken by lot.
- (d) **Records.** A contributor's record shows only facts about their role in Civic Builds: milestones accepted, defects found after acceptance and maintenance commitments kept. It is a role record (IO.5), never a Freeholder score (Invariant 4).

**EA.10.10 Verification and conflict checks.**
- (a) Before any award, every contributor is verified by the licensed custodian (KYC and sanctions screening) under U.21.2. The Republic and the IDAO see only the custodian's attestation.
- (b) The conflict checks of U.5.11 apply. In addition, no contributor may be:
  - a Covered Person or a parked person (U.15.3; F-R.25)
  - the Implementation Steward or an IDAO voter's Related Party, unless recused under U.5.11(c)
  - an auditor of the same component (EA.5.3(b))
  - a vendor whose product competes with the build, unless disclosed and approved by a two-thirds vote
- (c) Founding Stewards, Council members and Treasury Stewards may not contribute for pay to a build that they would later vote to adopt into the Stack. They may contribute without pay, with disclosure.

**EA.10.11 Milestone payment.**
- (a) Contributors are paid by milestone only, through the licensed custodian, under U.5.12–U.5.13. Retainage applies.
- (b) A milestone is attested when its acceptance tests pass in a published, reproducible build, and it is confirmed under U.5.12(a) by at least three independent, staked sources, none of them a Related Party of the contributor.
- (c) No advance payment except as permitted by U.5.12(d).
- (d) The anti-capture rules of U.5.15 apply, including the cap on any single contributor's share of the escrow.

**EA.10.12 Delivery.** A Civic Build is **delivered** only when all of the following are met:
- (a) the build passes the full Public Conformance Suite and its own acceptance tests
- (b) an independent audit under EA.5.3 finds no unresolved high-severity issue in security, privacy or correctness
- (c) the source, specifications, tests, software bill of materials and reproducible build instructions are published under the commons license
- (d) the assets have been transferred to the Commons Steward

Delivery releases the final tranche, less the warranty retainage of U.5.13.

**EA.10.13 Adoption is separate.** Delivery does not oblige the Republic to adopt the build. A build enters the Stack only through the Upgrade Gate (EA.5.4) and the Fidelity Review (EA.7). A build that is not adopted remains in the commons, free for any person, public body or fork to use.

**EA.10.14 Maintenance and stewardship.**
- (a) **Maintenance reserve.** Each Civic Build budget includes a maintenance reserve of **15%** of the budget (founding default under FP.1.5; Ordinary) held by the custodian and released per maintenance period against published maintenance milestones (security fixes, dependency updates, conformance with Suite changes).
- (b) **Maintainer role.** A maintainer is chosen under EA.10.9 for a term of **24 months**, renewable, with a published security-response commitment **critical fixes within 72 hours**.
- (c) **Renewal.** When the reserve runs low, Freeholders may post a **Maintenance Token** on the Civic Build track, with no new Market-Gap Statement required.
- (d) **Handover.** If no maintainer can be found, the Commons Steward keeps the work published and, for any component in the Stack, the sunset process of EA.6 begins.

**EA.10.15 Unspent and failed builds.** Funds unspent at completion, or stranded when a build fails, are handled under U.5.16 and U.5.17. Partial work is published under the commons license.

**EA.10.16 Safeguards.**
- Every Civic Build record is public on the Open Record.
- No Civic Build output may carry any message for or against a candidate, party or measure.
- Automated collusion signals (U.5.15) apply to contributor selection and milestone acceptance.
- The Operating Entity may block only actions that violate law, an Invariant or this Article, and must publish its reasons (U.5.15).

---

## PART EA-XI — SAFEGUARDS, LEGAL NOTES, AMENDMENTS AND BINDING

### EA.11 Safeguards

- (a) **No silent change.** Every change to the Stack is published with its class, conformance run, audit and Fidelity finding (EA.5.4(d)).
- (b) **No bypass.** No emergency, contract, vendor, Legal Necessity action or software change may bypass the Upgrade Gate, except the emergency security path of EA.5.4(c), which is audited and reviewed after the fact.
- (c) **Remedies.** A knowing breach of this Article by a Steward, officer, employee, contractor or contributor is grounds for removal, termination of contract, clawback under U.15A.3 and referral to the Civic Court.
- (d) **Annual Enduring Architecture Report.** Each year the Operator publishes the state of conformance for every Invariant, open audit findings, Fidelity Decisions, Stack changes, components on the sunset path and the condition of the Civic Build commons.

### EA.12 Related Provisions
- (a) A Guardian Fidelity finding of Drift bars a proposal from the ballot, subject to appeal under EA.7.6 (FA.4.2).
- (b) Every Patch, Upgrade, Replacement and Architecture change passes the Upgrade Gate of EA.5.4 (FP.6.3(b)).
- (c) Fork continuity: every fork receives the full Open Record history (FA.7.5(b)). No Conformant Fork may relax U.14.4 or U.15 (U.18).
- (d) Idea Tokens carry a **Track** field, Standard or Civic Build (EA.10). For a Civic Build Token, the fields of EA.10.5 also apply, and its IDAO is chartered on the Funding Trigger of EA.10.6(b) (U.4; U.5.7).
- (e) Attested Skills may be used for contributor matching on the Civic Build track (F-R.27.5; EA.10.9).
- (f) Invariants 30, 31 and 33 rest on Article VII (CW), Article VI (CSA) and the Credential Specification §16 respectively; Invariant 34 rests on Article V (OR).

### EA.13 Legal Notes (preliminary; not legal advice; to be validated by counsel)

- **Securities.** Civic Build stakes and contributions carry no profit, yield, equity or transferability, which supports the conclusion in LA-D1 that they are not investment contracts. Counsel should confirm for the Civic Build structure, including any maintenance reserve.
- **Money transmission and custody.** All value moves through the licensed custodian, as in LA-F1 and LA-F2.
- **Contributor classification and reporting.** Paid contributors are engaged as independent contractors through the IDAO's legal wrapper. Worker-classification tests vary by state, and some states apply an "ABC" test (for example California Labor Code §2775) **[verify]**. Payments to contractors may require information returns (Form 1099-NEC). The reporting threshold was changed for recent tax years **[verify current threshold]**.
- **Sanctions and export controls.** Contributors are screened by the custodian (LA-F2). Publicly available open-source encryption code is generally outside the Export Administration Regulations, but some publication-notice duties may apply (15 C.F.R. §§734.3(b)(3), 742.15(b)) **[verify current rule]**.
- **Intellectual property.** The contributor certification of EA.10.7(c) should be supported by a contributor agreement or certificate of origin. The Apache-2.0 license includes an express patent license from contributors (Apache License 2.0, §3).
- **Charitable status of the Commons Steward.** If the Civic Partner holds commons assets, counsel should confirm that open-source development and stewardship fit its exempt purposes and avoid private benefit to contributors or vendors **[verify]**.
- **Public bodies.** Adoption of Civic Build outputs by public bodies may engage procurement, accessibility and security-accreditation rules; the Republic only offers outputs openly and asks for no exclusive arrangement (§1.8; LA-I5).
- **Guardian Fidelity Review.** The Review is an internal governance process of a private association. It does not displace any court, regulator or legal duty, and Legal Necessity (FA.6) continues to apply.

### EA.14 Ceremonial Recognition

Let it be said at every Ratification Day: the tools we use today will one day be replaced, and we will not grieve them; the promises we keep today will be kept by those who come after us, because we wrote down not only what we promised but why. Let every Freeholder be able to test, with their own hands, whether the Republic is still the Republic.

### EA.15 Binding

- This Article is bound to the Charter Hash (FP.1.2).
- **EA.1.2, EA.2, EA.5.2(g) and the ◆ Invariants** share the entrenchment of the Enduring Core and may be strengthened but never diminished. The Preamble and the Principles themselves are never amended (FA.3.3).
- **EA.3.3, EA.5.4(b), EA.7.5(a) and EA.7.6** may be amended only by Structural Amendment, and never so as to permit any change to bypass conformance or fidelity review.
- The rest of this Article is amendable by Ordinary Amendment.
