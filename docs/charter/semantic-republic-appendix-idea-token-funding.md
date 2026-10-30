# THE SEMANTIC REPUBLIC — Appendix U
## Idea Token Funding, Escrow & Lawful Influence Protocol

# APPENDIX U

## Appendix U — Idea Token Funding, Escrow & Lawful Influence Protocol

**U.1 Purpose.** To define the lawful ways in which value pledged to an Idea Token may move, so that Freeholders can give their ideas material force without buying, rewarding or bargaining for the conduct of any official. This Appendix also fixes the drafting fields, escrow, triggers, lifecycle, refund and survival rules of every Idea Token, and reconciles them with the Clean Vote doctrine, the Protocol Operational Fraction and the prohibition on Freeholder scoring.

**U.2 Immutable Principle.** The Republic moves the world by demonstration, never by inducement. Freeholders may fund the *work* an idea requires, *show* the strength of their demand, *speak* through lawful and disclosed political association, *record* the conduct of those who govern, and *give* to the public good. **No thing of value shall ever pass, directly or indirectly, to any official in exchange for, or because of, any vote, sponsorship, claim or other official act.**

An idea that has passed the Republic's vetting is a living ember. It shall not be put out by a single failed vote. Its backers keep it alive until it is fulfilled or retired.

**U.3 Definitions.**
- **Lawful Flow Option (LF):** one of the five channels in U.5–U.9 through which an Idea Token may act.
  - LF-1 Outcome Bounty
  - LF-2 Constituent Mandate Signal
  - LF-3 Recognized Political Arm
  - LF-4 Scorecard Campaign Asset
  - LF-5 Public-Good Pledge
- **Covered Person:** any of the following.
  - (a) Any elected or appointed public official at any level of government, and any declared candidate for public office.
  - (b) The staff, employees and agents of any person in (a).
  - (c) The Immediate Family of any person in (a): spouse or domestic partner, children, parents, siblings, and members of the same household.
  - (d) Any campaign, authorized committee, leadership PAC or other political committee of any person in (a).
  - (e) Any entity owned, controlled, directed or employing in a compensated role any person in (a)–(d).
  - Holders of a Public Office Account, and their registered staff delegates, are Covered Persons by definition.
- **Disqualified Entity:** any entity described in (e) above, and any entity that has, within the Lookback Period, made or promised any payment, employment or other thing of value to a Covered Person connected to the measure at issue. **Lookback Period: 24 months (final).**
- **Eligible Implementer:** an entity that may receive an LF-1 disbursement under U.5.3. The default is the token's Implementation DAO.
- **Implementation DAO (IDAO):** the legally wrapped, single-purpose body chartered for one funded Idea Token under U.5.7. It governs that token's milestones, contractor selection and escrow releases.
- **IDAO Voter:** a person eligible to vote in an IDAO under U.5.9.
- **Contractor:** any person or entity engaged by an IDAO to deliver work, goods or services.
- **Related Party (of a person or entity X):**
  - (a) X's Immediate Family
  - (b) any entity X owns (10% or more), controls, directs, or is employed or compensated by
  - (c) any person or entity that has paid X, or been paid by X, more than a de minimis amount within the Lookback Period
  - (d) any person acting on X's behalf
  - **De minimis: US$1,000 aggregate**
- **Official-Linked Party:** a Covered Person, a Related Party of a Covered Person, or a Disqualified Entity.
- **Clean Enactment:** enactment that satisfies the Clean Vote rule in U.13.
- **Enactment Criteria:** the drafter's objective, pre-published description of what enacted law satisfies the Idea Token (U.4, field 6).
- **Escrow:** the Idea Token's bound Micro-Treasury contract.
- **Public Office Account (POA):** the public, named account of an elected officeholder or qualified candidate (U.14A; Appendix F-R §F-R.24).
- **Championing:** a POA's signed, public, value-free pledge to support an Idea Token (U.14A.4). Championing never triggers, releases or redirects any funds.

**U.4 Idea Token Drafting Fields.** Every Idea Token shall be drafted with the fields below before it may enter vetting. Fields marked † are frozen at the first stake. After that they may change only under U.12.8.

1. **Identity:**
   - Token ID (format IT00000001–IT99999999; IT00000000 remains reserved for the Yearning Registry)
   - title
   - plain-language summary
   - proposal content hash †
   - Charter Hash in force
2. **Drafter:** Civis proof of the drafter (zero-knowledge, per Appendix F-R). The drafter's certification under U.15.6 is attached.
3. **Jurisdiction †:**
   - level (municipal, county, state, federal, or other recognized level)
   - boundary pack reference (CS.4(b))
   - districts in scope
4. **Selected Flow Options †:** one or more of LF-1 to LF-5. Combination rules are in U.10.
5. **Allocation †:** the share of staked value assigned to each monetary channel (LF-1, LF-5, or LF-2 signal-only), stated in basis points that total 10,000. LF-3 and LF-4 receive no allocation, because no escrowed value ever flows to them (U.7, U.8).
6. **Enactment Criteria †:**
   - the operative provisions that must be enacted, stated objectively
   - acceptable forms of measure (statute, ordinance, resolution, regulation, ballot measure)
   - the germaneness statement used for Clean Vote review (U.13)
   - the minimum effective-date or funding conditions, if any
7. **Beneficiaries † (LF-1 and LF-5):** for each one:
   - legal name and type
   - public identifier (for example a tax or government identifier)
   - attestation reference (U.15A.4)
   - signed conflict certification (U.5.4)
   - milestone schedule
   - a named **fallback beneficiary** or a refund instruction
   - **for LF-1:** implementer type. The default is **Implementation DAO** (U.5.7). An existing independent implementer under U.5.3(f) may be named instead, with a stated reason.
   - **for an IDAO:**
     - electorate (stakers, verified district Freeholders, or both; U.5.9)
     - wrapper type (U.5.8)
     - designated **Asset Recipient**: the public body or nonprofit that will own any lasting asset on dissolution, with its written consent (U.5.17)
     - warranty or retainage period
8. **Triggers †:**
   - enactment trigger (U.11)
   - effective-date trigger
   - implementation milestones and their verification sources
   - implementation window
   - no trigger may reference the identity, vote, sponsorship, Championing or conduct of any person (U.15.2)
9. **Escrow †:**
   - reserve asset: fiat, or a third-party permitted payment stablecoin held by the licensed custodian (U.21.2). The Republic never issues a stablecoin.
   - yield policy (U.12.7: yield to the Treasury)
   - custodian account reference and escrow contract address
10. **Lifecycle †:**
    - **no expiry date.** Tokens persist indefinitely (U.12.3).
    - survival rule on failed vote (fixed by U.12.2: *persist*)
    - withdrawal penalty (U.12.5)
    - each staker's election for disposition on retirement (U.12.6)
11. **Demand-Signal Settings (LF-2):**
    - publication cadence
    - minimum cohort size (no lower than the privacy floor of U.6.3 and OR.9.2)
12. **Political Arm Association (LF-3):** whether the token is tagged as relevant to the issue areas of any Recognized Political Arm. **No solicitation or contribution link appears on the token** (U.7.2; LA-A3). The Arm is listed only in the neutral Directory of Recognized Organizations.
13. **Scorecard Asset (LF-4):** whether Accountability Records relating to this token are issued as verifiable campaign assets.
14. **Public-Good Pledge (LF-5):**
    - named program and recipient
    - pledge trigger (U.9.2)
    - deadline
15. **Certifications:**
    - anti-quid-pro-quo certification
    - no Covered Person beneficiary certification
    - acknowledgment of the Clean Vote rule
    - acknowledgment that stakers receive no financial return and recover principal only (U.12.1)
    - certification that no Covered Person drafted the token, proposed or selected its beneficiaries, or solicited its stakes (U.15.5(e))
    - the jurisdiction-review record required by U.21.5 for ballot-measure tokens and LF-1 tokens in a new jurisdiction
16. **Lawful Path:** required. A public, checkable claim of how the idea can be carried out lawfully (U.4B). An Idea Token without one may not enter vetting.

**U.4.1 Data Structure (Idea Token Charter).**
```json
{
  "IdeaTokenCharter": {
    "tokenId": "string /^IT[0-9]{8}$/",
    "title": "string",
    "summary": "string",
    "proposalHash": "bytes32",
    "charterHash": "bytes32",
    "drafterProof": "bytes",
    "jurisdiction": { "level": "enum[Municipal, County, State, Federal, Other]", "boundaryPackId": "bytes32", "districtIds": ["string"] },
    "flowOptions": ["enum[LF1_OutcomeBounty, LF2_MandateSignal, LF3_PoliticalArmLink, LF4_ScorecardAsset, LF5_PublicGoodPledge]"],
    "allocationBps": { "LF1": "uint16", "LF5": "uint16", "LF2_SignalOnly": "uint16" },
    "enactmentCriteria": {
      "operativeProvisionsHash": "bytes32",
      "acceptableMeasureTypes": ["enum[Statute, Ordinance, Resolution, Regulation, BallotMeasure]"],
      "germanenessStatement": "string",
      "cleanVoteRequired": true
    },
    "beneficiaries": [{
      "role": "enum[Implementer, PublicGoodRecipient]",
      "legalName": "string",
      "entityType": "enum[GovernmentUnit, Nonprofit, Builder, DistrictProgram]",
      "publicIdentifier": "string",
      "attestationRef": "bytes32",
      "conflictCertificationRef": "bytes32",
      "milestones": [{ "id": "string", "description": "string", "amountBps": "uint16", "verificationSources": ["string"] }],
      "fallback": "enum[FallbackBeneficiary, RefundStakers]",
      "fallbackBeneficiaryRef": "bytes32"
    }],
    "implementationDAO": {
      "enabled": "bool",
      "wrapper": "enum[WyomingDAOLLC, NonprofitCorporation, DUNA]",
      "electorate": "enum[Stakers, DistrictCitizens, Both]",
      "quorumBps": "uint16",
      "assetRecipientRef": "bytes32",
      "retainageBps": "uint16",
      "warrantyDays": "uint32",
      "wrapperRegistrationRef": "bytes32",
      "status": "enum[Reserved, Chartered, Operating, Dissolving, Dissolved]"
    },
    "triggers": {
      "enactment": "CleanEnactmentVerified",
      "effectiveDateRequired": "bool",
      "implementationWindowDays": "uint32"
    },
    "escrow": { "reserveAsset": "enum[Fiat, PermittedPaymentStablecoin]", "custodianAccountRef": "bytes32", "yieldPolicy": "ToTreasury", "contract": "address" },
    "lifecycle": {
      "expiry": "None",
      "survivalOnFailedVote": "Persist",
      "withdrawalPenaltyBps": "uint16",
      "penaltyWaivedAfterDormantMonths": 24,
      "onRetirement": "RefundPrincipalOrPerStakerElection"
    },
    "visibility": { "tier": "enum[Rising, Active, Dormant, DeepDormant]", "lastActivity": "string", "rankInputsHash": "bytes32" },
    "jurisdictionReview": { "required": "bool", "recordRef": "bytes32" },
    "demandSignal": { "publish": "bool", "cadenceDays": "uint16", "minCohortSize": "uint32" },
    "politicalArmAssociation": { "issueTags": ["string"] },
    "scorecardAsset": { "enabled": "bool" },
    "publicGoodPledge": { "programRef": "bytes32", "trigger": "enum[Unconditional, OnEnactmentElseDeadline]", "deadline": "string" },
    "lawfulPath": { "claim": "string", "authorities": ["string"], "implementers": ["string"], "status": "enum[Unreviewed, Confirmed, Disputed, FoundUnlawful]", "recordRef": "bytes32" },
    "certifications": { "antiQuidProQuo": true, "noCoveredPersonBeneficiary": true, "cleanVoteAcknowledged": true, "noStakerReturnAcknowledged": true, "noCoveredPersonDrafting": true },
    "status": "enum[Draft, InVetting, RejectedAtVetting, Active, VoteFailedPersisting, EnactedPendingVerification, EnactedNotClean, Fulfilling, Fulfilled, Retired]"
  }
}
```

For a Civic Build Token (EA.10), only Draft, InVetting, RejectedAtVetting, Active, Fulfilling, Fulfilled and Retired apply; enactment statuses do not (EA.10.6(e)).

**U.4.2 Contract Invariants.** The Escrow contract shall reject, at execution time, any of the following:
- (a) a beneficiary whose attestation resolves to a Covered Person or Disqualified Entity in the Covered Person Registry (U.15.4)
- (b) any disbursement whose trigger references a person rather than the legal status of a measure or a verified implementation fact
- (c) any transfer of escrowed value to a Recognized Political Arm
- (d) any allocation that does not total 10,000 basis points
- (e) any staker refund above that staker's principal
- (f) any disbursement or refund not executed through the licensed custodian (U.21.2)
- (g) any LF-1 or LF-5 token whose drafting or beneficiary selection is attributed to a Covered Person
- (h) any IDAO action before its legal wrapper is registered, and any IDAO vote that counts a recused or Official-Linked voter or applies weighting other than one Civis, one vote
- (i) any Idea Token that enters vetting without a Lawful Path (U.4B)

---

**U.4A Support Threshold.** An Idea Token enters vetting only when it has at least **25 unique verified sponsors**.
- (a) The threshold is an **eligibility rule**, not a privacy rule. It is counted in full, on every sponsor, whether or not the count is above the privacy floor of U.6.3 and OR.9.2.
- (b) Whether a token has met the threshold, and the date it did so, is **always published** as a Civic Event (OR.2). Below the threshold, the count itself is shown under the privacy floor (OR.9.3).
- (c) Sponsorship is counted one per Civis by nullifier (F-R.7), and paused or parked accounts do not count (F-R.11; F-R.25).
- (d) The threshold may be changed only by Ordinary Amendment, and never so as to let value staked replace sponsors counted (U.6.4).

**U.4B Lawful Path.** Every Idea Token carries a **Lawful Path**, and no Idea Token may enter vetting without one (U.4, field 16).
- (a) **What it is.** A short, plain-language, public claim of how the idea can be carried out lawfully: which law, license, authority or procedure makes it possible, and who would carry it out. It is a claim that others can check and challenge. It is not a legal ruling.
- (b) **Attribution.** The claim is recorded on the Open Record as a Civic Event and is attributed to the drafter by the same drafter proof as the token (U.4, field 2). It stays on the record with every confirmation, dispute and revision (OR.2.1). The attribution shows that one accountable author made the claim. It never shows which Freeholder that is (Invariants 6 and 7).
- (c) **Vetting.** Members of the Vetting Panel (U.4C) may confirm or dispute the claim, with written reasons. Each confirmation and dispute is signed and recorded on the Open Record, and a disputed claim is shown as disputed wherever the token appears.
- (d) **Real disputes.** A real dispute about whether a Lawful Path holds goes to the Civic Court (Article IX). Disagreement among vetters is not by itself a dispute.
- (e) **Knowingly false claims.** A Lawful Path that the drafter knew to be false, or stated with reckless disregard for whether it was true, is a false certification under U.15A.2. Value obtained through it is subject to clawback (U.15A.3), and any stake posted in a vetting or attesting role is subject to slashing (U.15A.4), after due process (U.15A.6). A good-faith claim that proves wrong is not a false claim. It is corrected under (g), and the record keeps both the claim and the finding. Clawback and slashing never reach a Freeholder's refundable principal (U.15A.3(d); Invariant 16).
- (f) **Unlawful ideas.** An idea found unlawful is pulled from the process, with the reason logged on the Open Record as a Civic Event. Principal is returned under U.12.
- (g) **Revision.** The drafter may revise a Lawful Path by a new Civic Event. Earlier versions are never altered or deleted.
- (h) **No legal advice and no single authority.** The Republic gives no legal advice and does not rule on what is lawful. No office, vetter, Civic Steward Agent, Capture Watch Officer or the Operator decides alone whether an idea is lawful. The claim is tested by vetters and, where disputed, by the Civic Court, whose rulings bind only under this Charter (CC.1.4). Agents may help check the form of a claim, never its substance (Invariant 31).

**U.4C Vetting Panel.** Every Idea Token that meets the Support Threshold (U.4A) and carries a Lawful Path (U.4B) is vetted by a **Vetting Panel**.
- (a) **Composition.** The Panel has **5** members, drawn at random by a published, verifiable draw from Active Freeholders whose Attested Skills (F-R.27) are relevant to the proposal.
- (b) **Conflicts.** A drawn member who has staked or sponsored the token, or is a Related Party of its drafter or of any Registered Organizer for it, or has any other conflict, steps aside and is replaced by a further draw.
- (c) **Decision.** The Panel decides by majority whether the token meets U.4 and U.4B and is not a duplicate under U.15C.8(c). It gives written reasons within **30 days** of the token entering vetting. The decision and reasons are recorded on the Open Record as a Civic Event, and no member is named.
- (d) **Rejection.** A rejected token refunds all principal under U.12.9.
- (e) **Appeal.** The drafter, or any sponsor, may appeal the decision to the Civic Court (Article IX).
- (f) **One voice.** Each member has one equal vote. No member's voice is weighted by stake, funding or any score (U.15E.4).
- (g) **Bootstrap.** Until at least **25** Active Freeholders hold the required Attested Skill category, the Panel is drawn from all Active Tier-3 Freeholders in the affected districts, the skill filter is waived, and that fact is published with the draw.

### U.5 LF-1 — Outcome Bounty

**U.5.1 Function.** Once an idea has been cleanly enacted, escrowed value funds its implementation. **By default, implementation is governed by the token's own Implementation DAO (U.5.7).** The IDAO selects Contractors and accepts milestones, and the custodian releases funds by contract on verified delivery. **Officials never receive funds.**

**U.5.2 Trigger.** A bounty becomes payable only when both of these are true:
- (a) Clean Enactment has been verified under U.11 and U.13.
- (b) For each tranche, the drafted implementation milestone has been verified by no fewer than three independent sources.

Payment is made in milestone tranches. No tranche may be paid in advance of its milestone.

**U.5.3 Eligible Implementers.** The default implementer is the token's **Implementation DAO**, which pays Contractors under U.5.10. Where the drafter states a reason, LF-1 may instead name an existing implementer **independent** of the body that enacts the measure:
- registered nonprofit organizations
- builders and contractors selected by an open, published process stated in the token or in the enacted law
- district programs administered by either of those

Further rules (LA-B1, LA-C2):
- (a) **Enacting bodies.** A government unit whose own members enact the measure may be an implementer only if:
  - a jurisdiction-counsel sign-off is recorded under U.21.5, and
  - it accepts the funds through its standard gift- or grant-acceptance procedure **after** enactment.
- (b) **Federal agencies** may not be implementers unless counsel records that the agency has statutory gift-acceptance authority.
- (c) **No binding conditions.** No bounty term may purport to bind future legislation, repeal or enforcement discretion.
- (d) **Consent.** Every implementer must consent in writing before being named.
- (e) **Disqualified Entities** are never eligible.
- (f) **Non-IDAO implementers** remain subject to U.5.4–U.5.6. Where practical, they also follow the milestone, dispute and unspent-funds rules of U.5.12–U.5.16.

**U.5.4 Conflict Certification.** Each implementer shall certify, under the sworn-certification rules of U.15A.2 and the penalties of applicable law, that:
- no Covered Person connected to the measure owns, controls, directs or is compensated by it
- it has made no payment or promise to such a Covered Person within the Lookback Period
- no bounty funds will be used for the salary, bonus, travel, discretionary account or campaign of any Covered Person

**U.5.5 Restricted Use.** Bounty funds are restricted to the drafted program purpose. Where the implementer is the same government body whose members voted on the measure, funds shall be held in a restricted program account and published line by line. They shall never be available to members' office budgets or discretionary funds.

**U.5.6 Unfulfilled Bounties.** If the implementation window lapses with tranches unpaid, the remainder goes to the drafted fallback beneficiary or is refunded to stakers pro rata (principal only), as drafted. For IDAOs, see U.5.16.

#### Implementation DAOs (default LF-1 implementer)

**U.5.7 Charter.**
- When an LF-1 token first receives stake, an IDAO is **reserved** on the Open Record.
- It is **chartered**, meaning the legal wrapper is formed and the governance contracts are deployed, only after Clean Enactment is verified. Wrappers are therefore never formed for ideas that do not pass.
- Each IDAO serves exactly one Idea Token and one purpose: implementing the enacted measure as drafted.
- It uses the Republic's standard IDAO charter template, so any deviation from the template is visible on the Open Record.

**U.5.8 Legal Wrapper.** No IDAO may act, contract or receive funds until it is wrapped in a legal entity. *An unwrapped DAO's participants risk being treated as an unincorporated association or general partnership and held liable (LA-I1).*
- The drafter selects one of:
  - (a) a **Wyoming DAO LLC** (Wyo. Stat. §17-31-101 et seq.) whose sole economic member is the Republic Operating Entity or the 501(c)(3) partner
  - (b) a **nonprofit corporation**
  - (c) a **decentralized unincorporated nonprofit association** where available
- The default form is **(a)**, with the 501(c)(3) partner as sole member, subject to counsel's opinion for the state concerned.
- In every form:
  - IDAO Voters hold **governance rights only**. They have no ownership, profit, distribution or liquidation rights.
  - The wrapper's articles identify the governing smart contracts.
  - The operating agreement or bylaws bind the IDAO to this Appendix and the Charter Hash.
  - The wrapper carries general liability insurance and, where available, D&O insurance.
- The wrapper's authorized signatory is an **Implementation Steward** (U.5.11). The Steward signs contracts and tax forms on the IDAO's instructions and may refuse only an unlawful instruction.

**U.5.9 Electorate and Voting.**
- (a) **Electorate.** The drafter selects one of:
  - **Stakers:** every person holding a live LF-1 stake in the token
  - **District Freeholders:** every Civis holder verified as resident in a district in scope
  - **Both:** the union of the two
- (b) **One person, one vote.** Each Civis casts one vote, whatever the value staked and whether the person is in one class or both. **Votes are never weighted by tokens, stake or any score.**
- (c) **Privacy.** Votes are cast by zero-knowledge proof of eligibility. Tallies are public; individual votes are not.
- (d) **No delegation** at launch. If delegation is later allowed by law, it must be revocable at any time and capped at 5 delegated votes per delegate.
- (e) **Quorum.** The quorum is the lesser of **10%** of the electorate or **500** voters, and never fewer than **25**.

**U.5.10 Matters Decided by Vote.**
- (a) **Contractor selection.**
  - Selection follows an open call for bids with criteria published in advance.
  - At least three bids are required, or a published statement explaining why fewer were received.
  - Voters choose among bidders that have passed the conflict screen (U.5.11).
- (b) **Milestone acceptance** under U.5.12.
- (c) **Within-purpose budget reallocation**, up to 10% of the escrow, by simple majority. Above 10%, a two-thirds supermajority is required.
- (d) **Contractor replacement for cause**, by a two-thirds supermajority after the dispute process of U.5.14.
- (e) **Dissolution for impossibility** under U.5.17, by a two-thirds supermajority.

Voters may **not**:
- change the enacted purpose
- add beneficiaries outside it
- direct funds to any voter, Steward or Official-Linked Party
- make any distribution to members

**U.5.11 Conflict Checks for Voters, Stewards and Contractors.**
- (a) **Bar on Official-Linked Parties.** No Official-Linked Party may vote in an IDAO, serve as its Steward, bid or contract with it, or act as a subcontractor or supplier to it above the de minimis amount.
- (b) **Lookback.** A Contractor, its owners and officers, and their Related Parties must certify that none of them has, in the last **24 months**, given or promised anything of value to a Covered Person connected to the measure, and that none is an Official-Linked Party.
- (c) **Recusal.** An IDAO Voter who is a Related Party of a bidder or Contractor must recuse from every vote concerning that bidder or Contractor.
  - Before each such vote, every voter makes a zero-knowledge **no-conflict attestation**.
  - Each Contractor's ownership and Related-Party disclosure is checked against it.
  - A recused vote is never counted.
- (d) **Steward.** The Implementation Steward:
  - is chosen by vote from candidates who pass the conflict screen
  - must be bonded in an amount never less than **US$5,000** (founding default under FP.1.5; Ordinary)
  - may not bid, hold any interest in a Contractor, or be a Related Party of one
  - serves a term no longer than the implementation window, and may be removed by majority vote
- (e) **Vote-buying ban.** No person shall offer, give or receive anything of value for an IDAO vote, recusal or abstention. Breach voids the vote, disqualifies the Contractor, and triggers clawback under U.15A.3. The ban on paid participation in U.15B reaches sponsorship, staking and signals as well.
- (f) **Verification and audit.**
  - Certifications are made under U.15A.2 and the penalties of applicable law.
  - The custodian's KYC records and the Covered Person Registry (U.15.4) are checked before any contract is awarded or any payment is made.
  - Random post-award audits are published.

**U.5.12 Milestones, Oracles and Release.**
- (a) **Attestation.** Each milestone is attested by **at least three independent sources** drawn from the classes the drafter listed, for example:
  - a licensed engineer, inspector or auditor
  - a government permit, inspection or registry record
  - a randomly drawn panel of district Freeholders making a verified site visit
  - an independent data provider for non-physical outcomes
  
  Attestors are staked and slashable under U.15A.4. No attestor may be a Related Party of the Contractor.
- (b) **Acceptance.** After attestation there is an objection window of **14 days**.
  - With no sustained objection, the milestone is accepted by default.
  - Any voter may call an acceptance vote during the window by objecting.
- (c) **Release.** On acceptance, the IDAO contract instructs the **licensed custodian** to release that tranche to the Contractor, less retainage. The custodian independently confirms:
  - the attestations
  - the conflict screen
  - sanctions screening
  - the 0.5% operational fraction (U.16)

  The Republic and the IDAO **never hold funds**. Custody and KYC remain exactly as in U.21.2.
- (d) **No advance payment** except mobilization costs. Those may not exceed **10%** of the contract, must be secured by a performance bond, and require a two-thirds vote.

**U.5.13 Retainage and Warranty.** A retainage of **5%** of each tranche is held until the drafted warranty period ends without a valid claim.

**U.5.14 Dispute Resolution.** Disputes are resolved in tiers:
- (a) **Objection and cure.** A published objection is answered by the Contractor, who has a cure period.
- (b) **Freeholder jury.** The Civic Court (Article IX) draws a jury under CC.4 of Civis holders with no conflicts, plus an independent technical attestor. The jury may accept, reject, or partially accept a milestone.
- (c) **Binding arbitration.** Each Contractor's contract with the wrapper provides for binding arbitration of commercial disputes under recognized arbitral rules, seated in the wrapper's state. This makes outcomes enforceable in the physical world.

While any tier is pending, disputed amounts stay with the custodian.

**U.5.15 Anti-Capture Safeguards.**
- one person, one vote; no token weighting; delegation capped or barred (U.5.9)
- conflict screens and recusal (U.5.11)
- open bidding with criteria published in advance (U.5.10(a))
- supermajority and time-lock for budget changes, Contractor replacement and dissolution, with a time-lock of **7 days**
- no single Contractor may receive more than 60% of the escrow unless that is justified in the bid record and approved by two-thirds
- automated collusion signals (correlated voting with bidder Related Parties, sudden electorate surges) trigger an audit
- a constitutional veto: the Operating Entity, as the wrapper's member, may block only actions that violate law or this Appendix, and must publish its reasons
- every IDAO record is public on the Open Record

**U.5.16 Unspent Funds.** Funds left after the final milestone and warranty, and funds stranded when the implementation window lapses or the IDAO dissolves for impossibility, are handled as follows:
- They go to the drafted fallback beneficiary if one was named.
- Otherwise they are refunded to stakers pro rata, **principal only**.
- Yield always goes to the Treasury (U.12.7).
- No unspent funds may go to any voter, Steward, Contractor (beyond contract) or Official-Linked Party.
- Unclaimed refunds follow U.12.4(d).

**U.5.17 Dissolution.** An IDAO dissolves on any of:
- (i) final acceptance plus the end of the warranty period
- (ii) lapse of the implementation window
- (iii) a two-thirds vote for impossibility under U.5.10(e)
- (iv) an order of a competent authority

The process:
- (a) a final financial and delivery audit, published on the Open Record
- (b) disposition of unspent funds under U.5.16
- (c) transfer of every lasting asset (works, equipment, data, IP licenses) to the designated Asset Recipient, which must have consented in writing and, for public bodies, accepted under its gift-acceptance procedure (U.5.3(a))
- (d) the wrapper's statutory dissolution filings
- (e) archive of all contracts and records
- (f) freezing of the governance contracts

The token is then marked **Fulfilled**, or for case (iii) **Retired**.

**U.5.18 Ceremonial Recognition.** The Implementation DAO is the Republic's barn-raising: neighbors who chose an idea join to see it built, hire honestly, judge the work by evidence, and hand the finished thing to the public before they disband.

### U.6 LF-2 — Constituent Mandate Signal

**U.6.1 Function.** The Republic publishes, for each Idea Token and each district in scope:
- verified counts of unique Civis-holding sponsors
- total value staked, broken down by channel

This is a public *proof of constituent demand*: a mandate signal, not an offer.

**U.6.2 Signal-Only Stakes.** A Freeholder may stake value as **signal-only**. Such value is held in Escrow, counted in the published totals, and returned to the staker (principal only) at the token's fulfillment or retirement. It never goes to any beneficiary. Early withdrawal is governed by U.12.5.

**U.6.3 Privacy Floor.** Counts of sponsors and other anonymous Freeholders are published only for cohorts at or above the privacy floor of the Open Record (OR.9.2). Smaller cells are shown as "fewer than" the floor and rolled up into the next level, and every hold is recorded (OR.9.3–OR.9.4). Facts that OR.9.1 never suppresses, including sums of money, are published at any size. This floor is a **privacy floor** only: it decides whether a count may be shown, never whether an idea qualifies. Any support threshold an Idea Token must meet (for example a minimum number of sponsors to enter vetting or to be funded) is a separate eligibility rule. It is measured on the full count, whether or not that count is above the privacy floor, and its result is always published. No individual sponsor, stake or district-level identity is ever published. Proofs are aggregate zero-knowledge attestations.

**U.6.4 Weighting.** In proposal prioritization, the **number of unique verified sponsors** governs. Dollar totals are published for information only and carry no governance weight.

**U.6.5 No Conditional Messaging.** Publications state demand. They shall not state, imply or forecast any benefit to any official contingent on any act.

**U.6.6 Publish-Only.** Mandate signals are published, not delivered. Officials may subscribe to them. Any direct communication from Republic personnel to an official's office is logged publicly and counted toward lobbying-registration thresholds (LA-A6).

**U.6.7 Residents Only.** Published mandate figures count only value and sponsors verified as resident in the district. Foreign-origin and out-of-district value is labeled and shown separately (U.21.3).

### U.7 LF-3 — Recognized Political Arm (optional, external)

**U.7.1 Function.** Freeholders who wish to take part in electoral speech may do so only through a **Recognized Political Arm**. This is a legally separate organization, such as an FEC-registered political committee (PAC) and/or a 501(c)(4) social-welfare organization, or the state-law equivalents. It may conduct issue advocacy, voter education and scorecard-based endorsements.

**U.7.2 Separation.**
- The Arm is not the Republic. It has its own officers, treasurer, counsel, books and compliance program.
- The Republic and the Republic Operating Entity shall not **establish, finance, maintain, staff or control** any Arm (LA-A3).
- **No Republic Treasury, Escrow, Micro-Treasury, protocol-fee or other funds held or directed for the Republic shall ever be transferred to an Arm.**
- The Arm is funded only by contributions made directly to it, outside the Republic's escrow, by contributors who have chosen to give to it.
- **No Republic interface shall solicit, link to or facilitate contributions to an Arm.** Arms appear only in a neutral Directory of Recognized Organizations, which lists every conforming organization on equal terms and contains no call to contribute.

**U.7.3 Arm-Specific Compliance.** Recognition of an Arm requires its published commitment to the following:
- (a) **Structure:** a 501(c)(4) social-welfare organization for issue advocacy, lobbying and voter education, and/or an independent-expenditure-only political committee for endorsements and independent expenditures. Each must be registered and reporting as applicable law requires. **No direct contributions to candidates** may be made until the Republic amends this clause on counsel's advice.
- (b) **Registration and disclosure:** reporting, disclaimers and public disclosure as applicable law requires. The Arm mirrors its public filings to the Open Record (OR.2).
- (c) **Identity:** contributor name, address, occupation and employer, plus a US-citizen or lawful-permanent-resident attestation, collected as applicable law requires. Anonymous, cash-equivalent and pass-through contributions are refused. Contributors are told plainly that **Arm contributions are not anonymous**, unlike Republic participation.
- (d) **Foreign money:** a written foreign-national screening program. A Civis proves personhood, not citizenship or lawful source, and is never sufficient.
- (e) **Fiat only:** no digital-asset contributions until the Arm's counsel approves a compliant method (LA-A5).
- (f) **Limits:** contribution limits, source prohibitions and coordination rules **as set by applicable law**. This Constitution sets none and defers entirely to law.
- (g) **Not tied to specific votes:**
  - Endorsements and expenditures are based on published, retrospective Accountability Records applied uniformly.
  - The Arm shall make no communication to any official or candidate that any expenditure, endorsement or forbearance depends on a particular future vote or act.
  - The Arm does not coordinate with candidates.
- (h) **Data firewall:** the Arm receives no Republic Freeholder data except data a Freeholder personally and expressly chooses to give it.
- (i) **Civic Signal:** the Arm receives Civic Signal data only once it is public, does not coordinate its messaging with a Signal's timing, and does not cite Signal data as evidence of fraud (Appendix CS §CS.15(c)). Breach is grounds for derecognition (U.7.4).

**U.7.4 Derecognition.** An Arm that breaches U.7.2 or U.7.3 is derecognized by Major Resolution of the Freeholder Assembly (FA.4A.3). Its referral links are removed and the breach is recorded on the Open Record.

### U.8 LF-4 — Scorecard Campaign Asset

**U.8.1 Function.** The Republic issues **verifiable, public Accountability Records** (U.14) for officials as signed credentials. An official, a challenger, the press or any member of the public may cite and display them.

**U.8.2 Equal Availability.**
- Every Accountability Record and its export are available on identical terms to the official concerned, all opponents and the public.
- The Republic provides no bespoke service, design, advertising, list or other campaign resource to any person.
- The Republic itself endorses no one. Endorsement is reserved to a Recognized Political Arm under U.7.
- Records contain no words urging election or defeat. The Republic accepts no requests from campaigns and places no paid promotion of any record (LA-A1, LA-A2).

**U.8.3 Right of Reply.** Every official may attach a reply, correction request or contextual statement to their record. Disputes go to the Civic Court under Article IX and are decided by a randomly drawn Freeholder jury with attestor review (CC.4, CC.7).

### U.9 LF-5 — Public-Good Pledge

**U.9.1 Function.** Stakers make an **irrevocable** pledge to a named public-good program connected to the idea's purpose. Money goes to programs, not people.
- Pledges are routed through a **501(c)(3) partner**, meaning the recipient itself or a fiscal sponsor, so that the gift is completed to a qualified donee (LA-E1).
- Recipients must meet the eligibility, consent, conflict and restricted-use rules of U.5.3–U.5.5.
- Staking screens state the tax position plainly. LF-5 "may be deductible" only where the partner confirms it.

**U.9.2 Trigger.** The drafter selects one:
- (a) **Unconditional:** paid to the program at the deadline whatever the legislative outcome. This demonstrates commitment without leverage.
- (b) **On Enactment, Else Deadline:** paid on Clean Enactment to the program as a complement to implementation. If no Clean Enactment occurs by the deadline, it is paid to the same program anyway.

In both cases the value **never returns to stakers and never depends on any person's act**.

**U.9.3 No Withdrawal.** LF-5 value may not be withdrawn after staking, except in the refund window of U.12.8.

### U.10 Combining Options

**U.10.1** A drafter may select any combination of LF-1 to LF-5.

**U.10.2** Monetary allocation is limited to LF-1, LF-5 and LF-2 signal-only stakes. LF-3 and LF-4 are non-monetary with respect to the Escrow.

**U.10.3** Each staker chooses, at the time of staking, how their stake is split among the drafted monetary channels, within the drafter's permitted allocation. Their choice is recorded in the staker ledger.

**U.10.4** LF-2 publication is enabled by default for every Idea Token unless the drafter opts out for a privacy reason stated in the token.

---

### U.11 Enactment Verification

**U.11.1 Enactment Oracle.** Enactment is verified by an Enactment Oracle, under a multi-source rule. No fewer than three independent sources must confirm both the enacted text and its effective status. Examples:
- the official legislative or municipal record
- a certified publisher of the law
- an independent observer network

**U.11.2 Match Review.** A **Match Review Panel** decides whether the enacted text satisfies the drafted Enactment Criteria and the Clean Vote rule. The Panel consists of a randomly drawn jury of Civis holders from the affected jurisdiction plus no fewer than two independent attestors. Its written determination, with hashes of the reviewed texts, is recorded on the Open Record and may be appealed to the Civic Court under Article IX.

**U.11.3 Object of Review.** The Panel reviews **texts and legal status only**. It does not consider who voted, sponsored or claimed. Those facts belong to the Accountability Record (U.14) and never to the funding trigger.

### U.12 Escrow, Lifecycle, Refund, Persistence & Dormancy Rules

**U.12.1 No Return to Stakers.**
- Stakers receive no profit, dividend, yield or other financial return from any Idea Token, whatever the outcome.
- Their consideration is civic.
- On any refund, a staker receives **their principal only**.
- No Republic communication may describe staking as an investment or as profitable (LA-D1).
- Stakes and contributor rights do not vest; only milestone acceptance and retainage schedules control release (U.5.12–U.5.13; EA.10.11).
- *The staker ledger routes refunds only.*

**U.12.2 Survival of a Failed Vote.** A failed legislative vote does **not** expire, reject or refund an Idea Token. The token enters **VoteFailedPersisting**, stays in the Yearning Registry and keeps its Escrow.

*A token is never extinguished by a single failed vote.*

**U.12.3 Indefinite Persistence & Visibility Decay.**
- (a) **No lifespan.** An unrealized Idea Token has no expiry date and persists until fulfillment or retirement under U.12.6.
- (b) **Visibility Rank.** Each token carries a Visibility Rank that orders the Yearning Registry's default views. *It ranks ideas, never Freeholders.* The rank is computed only from unique verified sponsors and dated public events:

  `Rank(t) = Σ_s 2^(−(t − a_s)/H) + λ · Σ_e 2^(−(t − d_e)/H)`

  - `a_s` is the date of sponsor *s*'s most recent **Sponsorship Act**: stake, or reaffirmation (U.12.4(b)).
  - `d_e` is the date of each verified **Public Event**: introduction, hearing, committee action, floor vote, a new Clean Vote Petition milestone, or an implementer commitment.
  - `H` is the half-life, **12 months**.
  - `λ` is the event weight, **5**.
  - **Dollar amounts never enter the rank.** Each sponsor counts once.
- (c) **Tiers.**
  - **Rising:** rank increasing over the last 90 days.
  - **Active:** activity within 24 months.
  - **Dormant:** no Sponsorship Act or Public Event for 24 months.
  - **Deep Dormant:** none for 48 months.

  Dormant and Deep Dormant tokens drop out of default listings but remain searchable, linkable and fully visible on direct request. **No token is ever hidden.**
- (d) **Restoration.** Any new Sponsorship Act or Public Event recomputes the rank immediately and restores the tier. No vote or permission is needed.
- (e) **Algorithm transparency.** The formula, parameters and every input are published and versioned. Parameters may be changed by law within the bounds above; dollar weighting may never be introduced.

**U.12.4 Escrow on Long-Dormant Tokens.**
- (a) **Refund rights persist.** A staker's right to recover principal under U.12.5 and U.12.6 never lapses because a token is dormant.
- (b) **Annual reaffirmation.** Each staker is invited once a year to reaffirm each stake by a one-tap, zero-knowledge wallet action. It may be combined with the Civis heartbeat (F-R.11). A reaffirmation is a Sponsorship Act under U.12.3.
- (c) **Notices.** Before any stake reaches the dormancy period applicable under unclaimed-property law, the custodian sends the due-diligence notices that law requires.
- (d) **Escheat.** If a stake is reported and delivered to a state as unclaimed property:
  - it is removed from the token's live totals and LF-2 figures
  - it is recorded on the Open Record as "held for owner by [state]"
  - the owner keeps whatever right of reclaim the state's law provides
  - no stake is escheated earlier than the law requires
  - the custodian is the reporting holder, and the custodian and Operating Entity are chosen with their state of domicile in mind (LA-H)
- (e) **Penalty waiver.** Once a token has been Dormant for 24 months or more, its stakers may withdraw refundable value **without penalty**.

**U.12.5 Withdrawal Before Resolution.** A staker may withdraw refundable value (LF-1 and LF-2 signal-only) before resolution, subject to a penalty:
- Default: 70% of principal returned and 30% retained, except as waived by U.12.4(e).
- The retained portion goes to the token's LF-1 allocation where one exists. Otherwise it goes to the Yearning Registry commons (IT00000000), where it may be used only for civic education and registry operations and **never** for any Political Arm.
- The penalty may be lowered by Ordinary Amendment but never raised without Structural Amendment.
- LF-5 value cannot be withdrawn (U.9.3).

**U.12.6 Retirement.** A token is retired only in one of these ways:
- (a) **Sponsor and drafter action:** the drafter retires it, and either no stakes remain or a majority of unique sponsors (by count) consents.
- (b) **Governance retirement vote:** at the close of any four-year governance administration, by supermajority, for tokens that are Deep Dormant.
- (c) **Fulfillment.**

On retirement under (a) or (b):
- refundable value is returned as **principal only, without penalty**, unless the staker elected at staking to send it to a fallback beneficiary
- LF-5 value is paid to its program under U.9.2
- unreturned principal is handled under U.12.4(d)

**U.12.7 Escrow Assets and Yield.**
- Escrow is held by the licensed custodian (U.21.2) in fiat or a third-party permitted payment stablecoin, and may be placed only in cash-equivalent instruments approved by law.
- No Civic Steward Agent may hold or direct Escrow (CSA.3.1(c)–(d)).
- **All yield accrues to the Republic Treasury.** This term is disclosed to every staker before staking.
- Treasury yield is recorded on the Open Record. It is used for operations, security and civic education, and **never** for any Political Arm.
- Beneficiaries receive principal allocations only.

**U.12.8 Charter Revision After Staking.** Frozen fields (†) may be revised only by:
- the drafter's proposal, and
- the assent of a majority of unique sponsors (by count, not value).

On any revision affecting beneficiaries, triggers or allocation, every staker gets a **penalty-free refund window. Refund window: 30 days (final).**

**U.12.9 Rejection at Vetting.** A token rejected at vetting refunds all principal in full, without penalty or fee.

**U.12.10 Life-Status.** When a staker's Civis is Sealed on confirmed death (F-R.13), their refundable principal is returned to their estate or designated beneficiary as applicable law provides. Their LF-5 pledges stand.

**U.12.11 Non-Transferability.** Stake positions are personal and non-transferable. No claim token, derivative or other instrument representing a share in any Escrow may be issued.

### U.13 The Clean Vote Rule

**U.13.1 Principle.** "All yearning should be clean vote or unfulfilled/unclaimable." A yearning watered down by bundling is a broken promise. A clean vote is signal; bundling is noise.

**U.13.2 Rule.** An Idea Token is fulfilled only by **Clean Enactment**: enactment of its operative provisions either as a standalone measure, or within a measure whose other provisions the Match Review Panel finds germane under the drafter's germaneness statement. Enactment carrying non-germane riders does not satisfy the token.

**U.13.3 Enacted — Not Clean.** Where the substance is enacted but not cleanly:
- The token is marked **EnactedNotClean**.
- No LF-1 bounty is paid.
- The token persists under U.12.2 until a clean vehicle is enacted or the token is retired.
- LF-5 pledges proceed under their own trigger, because they never depend on enactment form.

**U.13.4 Clean Vote Petition.** Freeholders may stake into a public "Clean Vote Now" petition attached to a token. Its counts are published under LF-2.
- *No rule that a number of stakers "forces scheduling" is adopted, because the Republic cannot compel any legislature.*
- *An official's conduct on a petitioned vote is recorded only as a factual Accountability Record entry under U.14.*

### U.14 Accountability Records — Officials and Candidates Only

**U.14.1 Scope.** Scoring, rating and ranking in the Republic apply **only** to:
- (a) **holders of public office and candidates for it**, as named public actors (U.14A)
- (b) **internal Republic offices**, scored on the role actions of a pseudonymous Service Name and never on any Freeholder account (Founding Provisions IO.5). *The role is named, not the person.*
- (c) attestors, oracles and Recognized Political Arms, as institutions, measured solely on their institutional reliability

**U.14.2 Contents.** An official's Accountability Record may include only public-record or Open Record facts, such as:
- Championing pledges, progress updates and pledge statuses (U.14A)
- recorded votes on measures matching Idea Tokens
- conduct relevant to the Clean Vote rule (for example a recorded vote to attach or strip riders)
- responsiveness to published mandate signals
- verified implementation outcomes

Civic Signal results are **never** part of any official's Accountability Record, and no score, rating or pledge status may draw on them (Appendix CS §CS.18(5)). *They measure the electorate, not the official.*

**U.14.3 Method.**
- Methodology is published, versioned, hashed to the Charter Hash and applied uniformly.
- Any composite index is published with its formula and weights.
- Records may be kept for any official on the basis of public record, whether or not they hold a POA. Officials without a POA have no pledges, only public-record entries.
- Every official has the right of reply under U.8.3.

**U.14.4 Freeholders Are Never Scored.**
- `FREEHOLDER_SCORING_PERMITTED = false` is a hard-coded constant in the Civis schema and Governance contract.
- No metric, score, rank, reputation value, vitality curve or influence weight shall be computed, stored or inferred about any Freeholder.
- Freeholder activity appears only in aggregate under the U.6.3 privacy floor.
- One verified Freeholder, one vote.
- *No social scoring of Freeholders is hard-coded. The scorecard is only a mechanism to track a representative's adherence to commitments over time.*

**U.14.5 Coalitions.** Coalitions may publish factual aggregate records (members by count, ideas supported, outcomes). They shall not be scored or ranked in any way that weights the votes of their members.

### U.14A Public Office Accounts & Championing

**U.14A.1 Purpose.** To let those who hold or seek public office stand openly beside the ideas Freeholders have raised. They may pledge to champion those ideas, report what they have done, and be measured on whether they kept their word, while no money, privilege or Freeholder data ever passes to them.

**U.14A.2 Immutable Principle.** *In the Republic, only power is named.*
- Officials and candidates are the **only** non-anonymous accounts. They are publicly named, watched, analyzed and scored.
- Every Freeholder remains anonymous and unscored (U.14.4).
- A champion's pledge is a public promise, not a purchase. It carries no value and unlocks nothing.

**U.14A.3 Public Office Accounts (POAs).**
- A POA is the public, named account of an elected officeholder or a qualified candidate for elective office. It is onboarded under Appendix F-R §F-R.24, separately from Freeholder enrollment.
- A POA is **not** Freeholder status and confers no Freeholder rights.
- POA holders are Covered Persons (U.3).

**U.14A.4 Championing.**
- (a) **Act.** A POA may **champion** any Active Idea Token, including one that is VoteFailedPersisting or EnactedNotClean. Championing is a **signed, time-stamped public pledge**. It is signed with the **principal's own key** (§F-R.24.5) and includes optional pledge text of up to **500** characters.
- (b) **Badge.** A champion receives a non-transferable **Champion badge** on their POA and on the token.
  - The badge has **no monetary value**.
  - It involves **no transfer of funds**.
  - It **unlocks, triggers or releases nothing**.
  - It cannot be sold, transferred, delegated or tokenized.
- (c) **Many champions.** Any number of POAs may champion the same token.
  - The token shows an **alignment count**: the total number of champions, broken down by office level, incumbency and ballot-listed party.
  - It does **not** rank champions against one another.
- (d) **No effect on Freeholder ranking or money.**
  - Championing is **not** an input to the Visibility Rank (U.12.3). Rank stays Freeholder-driven, though verified legislative actions remain Public Events.
  - Championing is **not** a trigger, condition or input to any LF-1 to LF-5 flow (U.15.2).
- (e) **Withdrawal.** A champion may withdraw at any time, by principal signature only, with an optional public reason. The withdrawal is recorded on the Open Record and the pledge's history stays visible.

**U.14A.5 Progress Publishing.**
- (a) Champions may post **progress updates** on a championed token, for example:
  - a bill introduced or co-sponsored
  - a vote cast
  - a committee or hearing action
  - an amendment offered
  - a public statement
  - a letter to an agency
- (b) **Verification.**
  - Each update must cite a public record.
  - The **Legislative Record Oracle** checks it against at least two independent public sources, such as the official legislative journal or roll-call record plus a certified publisher.
  - Statements are verified as issued if they appear on an official or campaign channel listed in public filings.
  - Each update shows as **Verified**, **Pending**, **Unverified** or **Disputed**. **Only Verified updates count toward scores.**
- (c) **Oracle-originated actions.** The Oracle also records relevant public actions automatically, whether or not the champion posts them. These include any roll-call vote on a measure matching a championed token, and any vote on attaching non-germane riders (U.13). *Scoring therefore never depends on self-reporting.*

**U.14A.6 Pledge Status and Scorecards.**
- (a) **Pledge statuses.** Each has a published, mechanical definition, displayed beside the label:
  - **Pledged:** championed, with no verified action yet.
  - **Acting:** at least one Verified supportive action.
  - **Enacted:** the token reached Clean Enactment while the pledge was in force.
  - **Stalled:** no Verified supportive action for **12 months** while the champion held an office able to act.
  - **Broken:** a Verified action contrary to the pledge, for example:
    - a recorded vote against a measure that the Match Review Panel (U.11.2) found matches the token
    - a recorded vote to add non-germane riders to such a measure
    - a vote to table it
    
    No reply is required for the label to apply. **Any reply is shown with it.** "Broken" applies only after the Match Review determination is final, and the label links to that determination.
  - **Abandoned:** withdrawn by the champion, or Stalled for **24 months**.
  - **Ended:** the term or candidacy ended (U.14A.9).
- (b) **Pledge-to-Action Scorecard.** For each POA, the record publishes:
  - counts of pledges by status
  - the **action rate**: the share of pledges with a Verified supportive action within 12 months of pledging, or of taking office for candidate pledges
  - median time to first action
  - **Broken** and **Abandoned** counts
  - Clean Vote conduct (U.13)

  Composite indices follow U.14.3: a published formula and weights, applied uniformly. **Candidates** are scored only on actions within their power (statements, platform inclusion, pledge maintenance). Their record converts to the officeholder scorecard if they are elected.
- (c) **Right of reply and correction.**
  - Every status and score carries the POA's reply, if any.
  - Disputes about facts or classification go to the Civic Court under Article IX: a randomly drawn Freeholder jury with an independent records attestor.
  - Corrections are prompt, prominent and recorded on the Open Record.
- (d) **Factual and sourced.** Every label links to its source records and to the published definition. *No adjectives are used beyond the defined labels.*

**U.14A.7 Guardrails.**
- (a) **No funds, no stakes, no drafting.**
  - A **champion** may not stake, fund, draft or edit any token they champion.
  - An **officeholder** POA may not stake, fund, draft or edit **any** Idea Token.
  - **Parking.** Every officeholder and candidate has their anonymous Freeholder account **parked** for the whole candidacy or term, plus a cooling-off period (Appendix F-R §F-R.25).
    - A parked account cannot stake, fund, sponsor, draft, edit, vote, serve on a jury or shadow-vote. It may only withdraw principal.
    - Parking is enforced without de-anonymization through the Parked Set.
    - **No score carries between the POA and the Freeholder account in either direction.**
  - The same bars extend to registered staff delegates for tokens their principal champions.
- (b) **No Freeholder data.**
  - POAs receive **no sponsor identities, stake data, contact lists, follower lists, Civic Signal data or any other non-public data**.
  - They see only what the public sees: aggregates at or above the U.6.3 floor.
  - Freeholders may follow a POA **privately**. The POA never learns who follows it, and no follower counts are published.
- (c) **No outreach on the platform.**
  - POAs may not solicit contributions, volunteers or votes, or link to donation pages, from any Republic interface.
  - POAs may not message Freeholders directly. They may reply publicly to public, anonymous Freeholder questions.
  - **Campaign outreach to Republic members occurs only through a Recognized Political Arm (U.7), using its own opt-in lists.**
- (d) **No payments.** No value passes to or from any POA in connection with championing, progress publishing or scoring (U.15).
- (e) **Neutrality and equal access.**
  - The Republic endorses no POA.
  - Every qualified candidate for an office may open a POA free and on identical terms, with identical features.
  - No featured placement, paid promotion or bespoke service is offered.
  - Default listings of champions and candidates are ordered **randomly per viewer, or alphabetically**.
- (f) **No blocking.**
  - POAs cannot block, hide or delete Freeholder questions or replies on their pages. Only neutral platform rules, applied by the Republic, moderate content (LA-L4).
  - POAs may delete their own posts. Deletions leave a public tombstone with the content hash.
- (g) **Office capacity labels.** Each post is tagged **Official** or **Campaign** capacity by the posting principal or delegate, in line with the rules governing that official's use of public resources (LA-L6). Candidates who hold no office post only in Campaign capacity.
- (h) **Equal Access Policy.** Before launch, the Operating Entity publishes a written Equal Access Policy covering identical features, response-time standards and neutral ordering. It considers requesting an FEC advisory opinion (LA-L2).

**U.14A.8 Staff Delegates.** Staff delegates are defined in Appendix F-R §F-R.24.6. The principal is accountable for every post made by any delegate. Every staff action appears in the public POA Audit Log.

**U.14A.9 End of Term or Candidacy.**
- (a) **Candidates.** When a candidacy ends (withdrawal, failure to qualify, primary loss, or certification of an election the candidate did not win), within **30 days**:
  - the POA is **archived read-only**
  - pledges are marked **Ended**
  - the scorecard is frozen
  - all delegates are removed

  The archive stays public by direct link but is **delisted from search, listings and alignment counts after 24 months**. A new qualified candidacy reactivates it.
- (b) **Officeholders.** At the end of the term without re-election, the POA is archived read-only and delegates are removed. The officeholder record is kept **permanently** as a record of public conduct, but is delisted from current listings.
- (c) **Cooling-off.** The Freeholder account stays parked for **24 months** after the candidacy ends or the person leaves office, matching the U.3 Lookback Period. The shortened rule for early withdrawals in Appendix F-R §F-R.25.6(a) applies. Return is by in-person re-attestation, and nothing carries over.

**U.14A.10 Ceremonial Recognition.** When one who holds power stands beside a Freeholder's idea, the Republic writes it down in the open: who stood, when, and what they then did. Nothing is given for the pledge, and nothing is taken for breaking it, except the truth recorded.


### U.15 Anti-Quid-Pro-Quo Clause & Prohibited Flows

**U.15.1 Absolute Bar.** No instrument, contract, interface, Arm or participant of the Republic shall offer, promise, condition, solicit or deliver any thing of value to any Covered Person **in exchange for, or because of**, any vote, sponsorship, Championing, official act or forbearance, whether before or after the act.

**U.15.2 Trigger Neutrality.** Funding triggers may reference only:
- (a) the legal status and text of a measure
- (b) verified implementation facts
- (c) dates

They shall never reference the identity, vote, sponsorship, Championing or conduct of any person.

**U.15.3 No Funds to Covered Persons.** No Escrow, Treasury, protocol-fee or other value held or directed for the Republic shall reach any Covered Person, directly or indirectly, through any intermediary, implementer, program, grant, employment, contract or gift. The **sole** channel for lawful political money is a Recognized Political Arm under U.7. That Arm is funded only from outside the Republic's escrow and is bound by its own compliance with law.

**U.15.4 Covered Person Registry.**
- The Republic maintains a Registry of Covered Persons and Disqualified Entities, built from:
  - Public Office Account records
  - Election Oracle data
  - public records
  - implementer conflict certifications
- The Escrow contract checks every beneficiary against it at disbursement (U.4.2).
- A false certification triggers clawback under U.15A.3, derecognition and referral as law permits.

**U.15.5 Anti-Circumvention.**
- (a) Look-through applies to straw beneficiaries, pass-through grants and structured payments.
- (b) **Officeholders and candidates have their Freeholder accounts parked** (U.14A.7(a); Appendix F-R §F-R.25). Staff delegates may not stake, fund, draft or edit tokens their principal champions (Champion-Restricted Sets, §F-R.24.7). Covered Persons may never be beneficiaries.
- (c) Republic staff, stewards, attestors and jurors may not be paid by any party to promote a token to any official.
- (d) Whistleblower reports are accepted anonymously. Successful reports may be rewarded from the Whistleblower Pool (U.15A.5), never from Escrow.
- (e) **No Covered Person drafting.** No Covered Person may draft an LF-1 or LF-5 token, propose or select its beneficiaries, or solicit stakes for it (LA-B4).
- (f) **No private channel.** No participant shall communicate privately with any Covered Person about any bounty or pledge. Any such contact is logged on the Open Record.
- (g) **Beneficiary independence.** Each beneficiary certifies that it was not suggested, introduced or recommended by any Covered Person.
- (h) **Pre-existing stakes.**
  - From the moment of parking, a parked person's existing stakes are **excluded from LF-2 counts** and receive no visibility weight. They must be withdrawn, refund-only and without penalty, within **30 days** through the custodian. *This is the one action a parked account can take.*
  - Staff delegates follow the same rule for tokens their principal champions.

**U.15.6 Drafter Certification.** Each drafter certifies that the token complies with U.15 and that they know of no understanding with any Covered Person regarding it.

### U.15A Certifications, Clawback and Slashing

**U.15A.1 Purpose.** To give every certification in this Appendix a consequence, so that a false statement or a breach costs more than it gains, and every penalty follows due process.

**U.15A.2 Sworn certifications.** Every certification required by this Appendix (including U.4B, U.5.4, U.5.11, U.15.5(e), U.15.6 and U.15C.1(c)) is made in writing, signed with the certifier's key, recorded on the Open Record, and given under penalty of perjury where the law allows. A certification states who certifies, what is certified and the date. A certifier must correct a certification that becomes untrue within **7 days** of learning of it.

**U.15A.3 Clawback.**
- (a) Any value received through a false certification, a knowingly false Lawful Path (U.4B), a vote-buying breach (U.5.11(e)), a paid-participation breach (U.15B), undisclosed or proxy organizer funding (U.15C), a prohibited flow (U.15) or a breach of EA.11(c) is subject to clawback.
- (b) The licensed custodian holds back unreleased tranches as soon as a claim is filed, and returns recovered value to the Escrow it came from or, if that Escrow has closed, to its stakers pro rata (principal only).
- (c) Every contract with an Implementer, Contractor, Contributor or attestor contains the clawback clause and consent to enforcement in court.
- (d) Clawback never reaches a Freeholder's refundable principal (Invariant 16).

**U.15A.4 Staked attestors.**
- (a) Every milestone attestor and records attestor posts a stake with the custodian before attesting, sized to the value its attestations release.
- (b) An attestation found false, negligent or conflicted is **slashed**: part or all of the stake is forfeited, as the Civic Court decides.
- (c) Slashed stakes go first to repair the affected Escrow, and the remainder to the Whistleblower Pool (U.15A.5).
- (d) Every attestation, stake and slashing is recorded on the Open Record. Stakes appear as anonymous amounts under U.15E.5.
- (e) Every Registered Organizer posts a stake with the custodian before promoting an idea, sized to its published budget, on the terms of (a) to (d). A breach of U.15B or U.15C is grounds for slashing it. Refundable principal of a Freeholder is never reached (U.15A.3(d)).

**U.15A.5 Whistleblower Pool.** A pool held by the custodian, funded only from slashed stakes, rewards reports that lead to a final finding of breach. Rewards are set on a published scale, paid without revealing the reporter, and never paid from Escrow or the operational fraction.

**U.15A.6 Due process.** No clawback, slashing or penalty is final until the Civic Court decides it under Article IX, after notice, a hearing and the right of appeal (Invariant 23). Interim holds under U.15A.3(b) are not penalties and are lifted if no claim is filed within **30 days**.

### U.15B Paid Participation Ban

**U.15B.1 The rule.** No person shall offer, promise, give, solicit or accept any payment or other thing of value in exchange for, or because of, another person's **sponsorship, stake or signal** on an Idea Token. "Signal" means a signal-only stake (U.6.2), a Civic Signal ballot (Appendix CS) and any other expression of demand that the Republic counts. This extends the vote-buying ban of U.5.11(e) and the juror rule of CC.5(c).
- (a) **Offers count.** The breach is complete when the offer or promise is made, whether or not anything is paid or the act is done.
- (b) **Look-through.** U.15.5(a) applies: straw payers, pass-through gifts, jobs, grants, favors and structured payments are treated as the payment they stand in for.

**U.15B.2 Own funds are allowed.** A Freeholder may commit their **own** funds to back an idea by staking under this Appendix. That backing appears on the Open Record in the published counts and totals (U.6.1), under the privacy floor (U.6.3), without identifying the Freeholder (Invariants 6, 7 and 10). A stake paid for by someone else in return for any expectation about the Freeholder's sponsorship, stake or signal is within U.15B.1.

**U.15B.3 Consequences.** After due process (U.15A.6), a breach of U.15B.1:
- (a) voids the sponsorship, stake or signal concerned, and returns the principal under U.12
- (b) subjects any value received to clawback (U.15A.3)
- (c) subjects any stake posted by a Registered Organizer or other staked role to slashing (U.15A.4)
- (d) is recorded on the Open Record as a Civic Event, without identifying any Freeholder

**U.15B.4 Reports.** Anyone may report a breach anonymously, and the Whistleblower Pool of U.15A.5 applies.

### U.15C Organizers and Funding Safeguards

**U.15C.1 Organizers.**
- (a) An **Organizer** is a person or group that campaigns, for pay or unpaid, to have Freeholders sponsor, stake on, signal for or vote on an Idea Token, or that runs promotion of one through the Republic's channels.
- (b) An Organizer that uses the Republic's channels must register as a **Registered Organizer**. Registration states its name, its budget, and every funder and any compensation it pays, including any outcome bonus and the outcome that triggers it. It is recorded on the Open Record as a Civic Event.
- (c) Each registration includes a sworn certification under U.15A.2 that the disclosure is complete and that no funder is acting through a proxy or front.

**U.15C.2 What Organizers may do.** Organizers may:
- (a) campaign, speak, write and publish
- (b) organize events, volunteers and coalitions
- (c) ask people, in public, to sponsor, stake on or signal for an idea
- (d) be paid openly for their work, such as running a campaign or writing proposals, on these terms:
  - (i) **Disclosed.** All pay, including any bonus, is disclosed on the Open Record in the registration of U.15C.1(b).
  - (ii) **Outcome bonuses allowed.** Pay may include a success bonus tied to the **outcome of the idea**, such as the Idea Token passing vetting or reaching a final result. The outcome must be an event that happens to the idea as a whole.
  - (iii) **Never tied to individuals.** No pay, bonus or other compensation may be tied to the count of individual sponsors, stakes, signals or votes obtained, to named individuals, or to any per-head or per-signup measure.
  - (iv) **No evasion.** Pay may not be structured to get around (iii), for example by paying per event or per hour in a way that tracks the number of sponsors, stakes or signals gained. Pay structured that way is treated as pay tied to those counts.

Organizers may influence as hard as they like. They may not buy the outcome.

**U.15C.3 What Organizers may not do.**
- (a) Hide who funds them, or take funding through a proxy or front.
- (b) Do anything barred by U.15B.
- (c) Create, rent or direct false or duplicate accounts, or any participant that is not a verified living person (Invariants 2 and 3).

**U.15C.4 Funding caps and sources.**
- (a) **Named, verified sources only.** A Registered Organizer may take promotion funding only from **Registered Funders**: named sources verified through the licensed custodian (U.21.2), paying into an Organizer account held there. The Republic never holds the money (Invariant 14). Anonymous funding is not accepted.
- (b) **Caps.** No single funder, and no group of linked funders (common control, family or household, or common source of funds), may supply more than **20%** of one Organizer's published budget. This matches the donor cap of FP.8.6.
- (c) **Foreign-origin funding.** Foreign-origin funding is labeled and shown separately (U.21.3).
- (d) **No weight.** Money never counts toward sponsorship, stake or vote weight. One Freeholder has one voice (Invariant 1; U.6.4).
- (e) Funders are named as funders. The Republic never links a funder's name to any Civis, ballot or stake (Invariants 6 and 7).

**U.15C.5 The Funding Panel.** Every Idea Token carries a **Funding Panel**, published on the Open Record and updated within **7 days** of any change. It shows each Registered Organizer promoting the idea, each Registered Funder of each Organizer, the amount, the funder's share of the Organizer's budget and of the token's total promotion budget, any foreign-origin label, and the Organizer's compliance status. A token whose Funding Panel is missing or out of date may not be promoted through the Republic's channels.

**U.15C.6 Capture Watch review.** The Capture Watch reviews concentrated funding, meaning any funder or linked group that supplies an outsized share of a token's total promotion budget, and any foreign-linked funding. It publishes what it finds in its quarterly report (CW.3.1(h)), and it may refer matters to the Civic Court (CW.3.1(e)). It may watch, test, report and refer. It never disciplines (CW.3.2(a)).

**U.15C.7 Disclosure Deadline and Quiet Window.** Before any vote of the Freeholder Assembly or of an IDAO:
- (a) **Earlier disclosure.** Every Organizer, funder and budget relating to the matter is on the Funding Panel at least **30 days** before the vote opens.
- (b) **Quiet Window.** From **14 days** before the vote opens until it closes, no new funder may be accepted, no new Organizer may register, no budget may be increased, and promotion spending may not exceed the daily average of the preceding 30 days.
- (c) **Speech.** Unpaid speech, and the persuasion of any person who is not a Registered Organizer, is not limited by this section. This section binds those who choose to promote through the Republic's channels, by their agreement to the Charter.

**U.15C.8 Anti-flooding.** The Support Threshold of U.4A and the vetting queue limits protect the vetting process from floods of proposals:
- (a) A drafter may have no more than **3** Idea Tokens in the vetting queue at once.
- (b) The queue is served in the order of arrival. No payment or preference buys a place in it.
- (c) A token whose operative provisions duplicate an active or queued token is directed to that token as a sponsorship, not a new place in the queue, as the vetters decide with reasons.
- (d) A token pulled under U.4B(f) may return only with a new Lawful Path.

The limits in this section may be changed only by Ordinary Amendment.

**U.15C.9 Consequences.** After notice, a hearing and the right of appeal (U.15A.6), undisclosed funding, funding through a proxy or front, or a breach of U.15C.4 or U.15C.7 results in:
- (a) clawback of value obtained (U.15A.3)
- (b) slashing of the Organizer's stake (U.15A.4(e))
- (c) **suspension of promotion rights**: the Organizer may not promote through the Republic's channels until the breach is cured or for the period the decision sets

On a referral, a Magistrate may suspend an Organizer's promotion rights pending the decision. That interim suspension is not a penalty, and it lapses if no claim is filed within **30 days**. Every step is recorded on the Open Record.

### U.15D What Code Enforces and What It Does Not

**U.15D.1 Honesty about limits.** The Republic does not claim that software can guarantee fair influence. Software enforces the rules it can check. Everything else is watched in the open and decided by Freeholders. Overstating what code can enforce would itself be a weakness.

**U.15D.2 Enforced in code.**
- (a) One Civis per person, and one counted voice per Freeholder (Invariants 1, 2 and 3).
- (b) Money never converts to sponsorship, stake or vote weight (U.6.4; U.15C.4(d)).
- (c) The funding caps of U.15C.4(b), for Registered Funders paying through the custodian.
- (d) The required disclosure fields: a Lawful Path (U.4.2(i)) and a Funding Panel (U.15C.5), and the Organizer pay terms of U.15C.2(d)(i) to (iii), so that a registered pay term tied to a count of individuals or to a per-head measure is refused.
- (e) The Disclosure Deadline and the Quiet Window, for Registered Organizers (U.15C.7).
- (f) The anti-flooding limits (U.4A; U.15C.8).
- (g) Automatic logging of every filing, registration, funding entry and decision on the Open Record (Invariant 34).
- (h) Suspension and slashing, carried out once the Civic Court has found a breach. Code carries out the decision and never makes it (Invariant 31).

**U.15D.3 Dependent on disclosure and community judgment.**
- (a) Whether a funder is independent or a proxy or front for someone else.
- (b) Whether a payment or favor was an exchange for a sponsorship, stake or signal.
- (c) Whether a piece of content is misleading or merely persuasive.
- (d) Foreign influence, which the Capture Watch reviews and publishes but cannot prove without outside evidence.
- (e) Off-platform activity: advertising, events, gifts and side deals outside the Republic's channels.
- (f) Whether an Organizer's pay was structured to evade U.15C.2(d)(iii), for example by paying per event or per hour in a way that tracks sponsor numbers.

**U.15D.4 Who handles the second list.** The Capture Watch watches, publishes and refers (U.15C.6). The Civic Court decides, with a Freeholder jury and an appeal (Article IX). The Republic cannot police the outside world. It makes outside influence visible, and it keeps money from becoming counted weight.

### U.15E Stake Limits and Staker Privacy

**U.15E.1 No cap on stake size.** A Freeholder may stake any amount. Stake size never buys influence (U.15E.4).

**U.15E.2 Concentration Limit.** No single staker may hold more than **45%** of an Idea Token's vetted funding target. The share is measured against the target fixed at vetting, not against the amount staked so far. The Limit is enforced cryptographically: each stake is bound to the staker's Civis through a per-token one-way **Stake Nullifier** that proves the same person without revealing who, and any part of a stake that would push that nullifier past the Limit is directed to Overflow Escrow (U.15E.3).

**U.15E.3 Overflow Escrow.**
- (a) Any part of a stake above the Concentration Limit is held by the custodian in a separate **Overflow Escrow**.
- (b) Overflow never counts toward funding, never raises the target, and cannot block or displace any other staker.
- (c) Overflow is refunded in full, as principal only, to the originating wallet or commitment, when the target is met or the token closes.
- (d) Overflow not used is refunded automatically after **24 months** in the Overflow Escrow, to the originating wallet or commitment.

**U.15E.4 One Freeholder, one voice.** Influence in sponsorship, prioritization or vetting never scales with money. Each Freeholder has one voice, whatever they stake (U.4A(d); U.6.4).

**U.15E.5 Staker privacy; no identity record.**
- (a) No staker is named publicly unless they choose to be.
- (b) Every stake appears on the Open Record as an anonymous amount, bound to a per-token Stake Nullifier that reveals neither the person nor any other stake.
- (c) The Republic keeps no record that links a stake to a Freeholder's identity. The custodian holds funds only and keeps no staker identity record.
- (d) Fiat and other payment rails operated by third parties may keep their own legally required customer records. Those records are outside the Republic's control and never flow to the Republic (Invariant 7; U.21.2).
- (e) On any demand directed at the custodian for staker identity or for records linking funds to persons, the custodian notifies Republic counsel where the law permits, challenges overbroad demands, and discloses only what it holds: fund balances and escrow instructions. It holds no identity data to produce.

**U.15E.6 No proxy or nominee staking.** No person may stake for another, or through a nominee, agent or entity, so as to hide the true staker or evade the Concentration Limit. After due process (U.15A.6), a proxy or nominee stake proven by outside evidence before the Civic Court is refunded as principal under the ordinary rules (U.12; U.15A.3(d); Invariant 16), and the person responsible is barred from staking for **3 years**, applied by refusing that person's Civis-derived Stake Nullifiers for the bar period.

**U.15E.7 Registered Pools.**
- (a) Freeholders may stake together through a **Registered Pool**, open on published terms and registered for escrow routing with the custodian.
- (b) Every member is a verified Freeholder. Membership is proven by each member's per-token Stake Nullifier; the pool holds no identity list, and neither the Republic nor the custodian keeps one.
- (c) Each member's share counts toward that member's own Concentration Limit, and the pool as a whole is also subject to the Concentration Limit.
- (d) A pool used to hide a true staker or evade the Concentration Limit is treated under U.15E.6.

### U.16 Protocol Operational Fraction

**U.16.1** An operational fraction of **0.5%** applies to each **disbursement** from an Escrow to a beneficiary (LF-1 or LF-5). It is directed to the Republic Treasury solely for core governance, security and maintenance.

**U.16.2** The fraction **is not applied** to:
- refunds
- withdrawals (which bear the U.12.5 penalty instead)
- signal-only returns
- rejection at vetting

**U.16.3** It may be lowered by Ordinary Amendment but raised, or extended to new transaction types, only by Structural Amendment.

**U.16.4** No fraction proceeds may be transferred to any Political Arm or used for any purpose described in U.7.

### U.17 Ideas for Laws That Pay Value

**U.17.1** An Idea Token proposing a public policy that itself pays value is an idea for a *law*. Any payments under it are made by the enacting government under that law, not by the Republic.

**U.17.2** Such a token may select LF-1 to LF-5 like any other.

**U.17.3** No tax treatment is asserted by this Charter. **No tax exclusion exists for payments under such a law, finder's fees or any similar civic payment.** Such amounts are presumptively gross income unless a future statute excludes them (LA-E4).
- *No statute makes such payments non-taxable. Tax treatment follows the general rules (LA Part E).*

### U.18 Safeguards (summary)
- **No Confiscation:** Escrow moves only under this Appendix, by law, or by retirement vote.
- **Transparency:** balances, disbursements, determinations and Arm filings are public. Individual stakes are not.
- **Lawful influence:** every Idea Token carries a Lawful Path (U.4B) and a Funding Panel (U.15C.5). Paid participation is banned (U.15B). Organizer funding is capped, named and verified (U.15C).
- **Privacy:** aggregate-only publication under the U.6.3 floor; zero-knowledge proofs throughout.
- **Rate limits:** large disbursements are tranche-limited and multi-source verified (U.5.2(b); U.11.1).
- **Fork continuity:** Escrow state, the Registry and determinations are preserved in the Open Record history every fork receives (FA.7.5(b)). No Conformant Fork may relax U.14.4 or U.15.

**U.19 Ceremonial Recognition.** Here the Republic sets down its oldest promise in new form: that the people may move their government by the strength of their reasons, the plainness of their demand and the generosity of their gifts, but never by a purse held out to those who govern. Every bounty paid builds something real; every published mandate is a voice raised in the open; every record kept is a mirror held to power. No hand that votes is ever filled.

**U.20 Binding.** This Appendix is bound to the Charter Hash. It may be altered only by Structural Amendment. **U.2, U.12.1, U.14.4, U.14A.2, U.14A.4(b) and (d), U.14A.7(a)–(d) and U.15 are entrenched: they may be strengthened but never diminished.** Any fork or derivative system that routes value to a Covered Person outside U.7, conditions any payment on a person's act, scores Freeholders, or issues transferable claims on Escrow is a Non-Conformant Fork (FA.7.2(b)) and may not carry the name, the treasury or the commons.

### U.21 Compliance Architecture

**U.21.1 Republic Operating Entity.** The Republic acts in the physical world through a **Republic Operating Entity**: a nonprofit corporation, or an equivalent wrapper such as a decentralized unincorporated nonprofit association, seeking 501(c)(4) status.
- Its bylaws bind it to the Charter Hash.
- It holds contracts, intellectual property, insurance and vendor relationships.
- The Operating Entity, the Recognized Political Arms, the 501(c)(3) partner, the custodian and each **Implementation DAO wrapper** are **legally separate** (LA-E3, LA-F3, LA-I1).

**U.21.2 Licensed Custodian & Two-Layer Identity.**
- All Escrow is held by a **licensed custodian or escrow agent** (bank, trust company or licensed money transmitter). The Republic's contracts instruct and record, but **never hold or control** funds (LA-F1).
- Every **value-bearing** stake requires a zero-knowledge attestation that the staker is cleared, eligible and resident in a stated district. The Republic receives only that attestation (LA-F2).
- The custodian holds funds and escrow instructions only. It keeps **no staker identity record** linking stakes to persons (U.15E.5). The Republic never holds such a record.
- **Non-monetary** participation (sponsorship without value, voting, deliberation) requires only the Civis and stays fully anonymous.
- Fiat and other payment rails operated by third parties may keep their own legally required customer records. Those records are outside the Republic's control and never flow to the Republic (Invariant 7).
- The Republic shall never issue a stablecoin (LA-D3).

**U.21.3 Foreign-Origin Value.**
- Each value-bearing stake carries a zero-knowledge attestation of residency class (domestic or foreign-origin) without revealing identity (U.21.2).
- Foreign-origin value is labeled and excluded from LF-2 mandate figures.
- A drafter may cap foreign-origin value for a token.
- Recognized Political Arms accept no foreign-national money (U.7.3) (LA-G2).

**U.21.4 Privacy.**
- Biometric matching for proof of life is performed only on the Freeholder's device and never retained by the Republic. Explicit written consent is obtained wherever biometric law requires it.
- No personal data, and where avoidable no hash of personal data, is written on-chain.
- Off-chain stores must support erasure (LA-G1).

**U.21.5 Jurisdiction Gating.** A jurisdiction-review record (state bribery and gratuity law, gift acceptance, charitable solicitation and ballot-measure rules) must be on the Open Record before either of these may go live:
- (a) the first LF-1 token in a new state or locality
- (b) any LF-1 or LF-2 on a ballot measure (LA-A7, LA-C1–C3)
- (c) the first IDAO that will deliver public works or transfer assets to a public body in a jurisdiction. Its review covers public-works, licensing and prevailing-wage rules (LA-I5).

**U.21.6 Naming.** The credential is **the Civis**, and a member is **a Freeholder of the Republic**. Before public launch, both names shall be cleared for trademark and reviewed for confusion with any government title or any pseudo-legal movement (LA-G3).
