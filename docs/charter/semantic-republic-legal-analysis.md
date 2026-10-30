# The Semantic Republic — Legal Analysis of the Idea Token Funding Design

*Status: Not yet ratified.*

> **Not legal advice.** This is a best-practice issue analysis for planning only. It must be validated by qualified counsel before any reliance. It was not written by a lawyer, creates no attorney-client relationship, and may be wrong or out of date. US-focused (federal, with state notes).

**Companion to:** `semantic-republic-appendix-idea-token-funding.md` (Appendix U). Each item analyzes a legal question raised by that Appendix, plus a further question on escheat (Part H).

**Format of each item:**
- **Answer:** best-practice reasoning.
- **Design rule:** the rule as it stands in the Charter and appendices.
- **Risk:** Low / Medium / High, assessed with that design rule in place.
- **Matters to confirm:** points that remain for qualified counsel to verify.

**Citation confidence:** authorities are cited where the pin cite, date and current status are reasonably established. Where a pin cite, date or status is less certain, it is marked **[verify]**. Two legislative-status facts checked by web search on 9 Oct 2026:
- The **GENIUS Act** was enacted 18 Jul 2025. It takes effect on the earlier of 18 Jan 2027 or 120 days after final regulations, and implementing rules were still being proposed in Aug 2026.
- The **CLARITY Act** (H.R. 3633) failed Senate cloture 49–50 on 15 Sep 2026 and is stalled.

---

## Summary table

| # | Question | Assessed risk | Headline |
|---|---|---|---|
| A1 | Is the Republic a political committee / are its publications regulated communications? | **Low** | Its own website content is generally outside FECA "public communication" rules. Its major purpose is not electing candidates. Keep it non-electoral. |
| A2 | Are scorecard assets in-kind contributions? | **Low–Medium** | Public, uniform, uncoordinated voting records are a recognized safe pattern. No bespoke help to campaigns. |
| A3 | Which political-arm vehicle? | **Medium** | 501(c)(4) for issue work plus an independent-expenditure-only committee (Super PAC). The Republic must not establish, finance or control either. |
| A4 | Foreign money and identity at the Arm | **Medium** | A Civis can't prove citizenship. The Arm needs conventional contributor ID and citizenship attestations. |
| A5 | Crypto contributions to the Arm | **Medium** | Possible (FEC AO 2014-02) but complex. Start fiat-only. |
| A6 | Lobbying registration | **Low–Medium** | Publication isn't a lobbying contact. Direct delivery to officials can be, so the design is publish-only. |
| A7 | Ballot measures | **Medium** | State-law committee rules. Ballot-measure tokens are gated by jurisdiction review. |
| B1 | 18 USC 201 and outcome bounties | **Medium** (High if the implementer is the enacting body) | §201(b) reaches value to third-party entities, so "officials get nothing" isn't enough on its own. |
| B2 | McDonnell / Snyder | **Medium** | Voting is an official act, so the protection has to come from the absence of any quid pro quo. Snyder narrows §666 to bribes, not gratuities. |
| B3 | §666, honest services, Hobbs, Travel Act | **Medium** | Same core analysis. State/local officials are reached through §666 and state law. |
| B4 | Are safeguards adequate? | **Medium** | Covered Persons can't draft or select beneficiaries, there is no direct communication to officials, and enacting bodies are restricted as implementers. |
| B5 | Ethics/gift rules for officials | **Low** | Publicly available information isn't a gift. Officials' own stakes may need financial disclosure. |
| C1 | State bribery/gratuity | **Medium** | Varies by state. Many statutes reach third-party benefits. A state survey is needed before any pilot. |
| C2 | Governments accepting conditional gifts | **Medium** | Needs acceptance authority. Federal agencies are largely excluded (Miscellaneous Receipts Statute). |
| C3 | Charitable solicitation registration | **Medium** | Likely triggered. Recipient consent and registrations are needed. |
| C4 / H | Escheat / unclaimed property | **Medium** | Indefinite token life makes this real. Use a reaffirmation mechanic, notices and a chosen holder domicile. |
| D1 | Are stakes securities? | **Low** | With no profit, no yield to stakers and non-transferable positions, there is no expectation of profit (Howey/Forman). |
| D2 | Yield claims, managed portfolios and investment offerings | **High** | Securities, adviser and investment-company issues. Not provided for in the Charter. |
| D3 | Stablecoins / commodities | **Medium** | Use a third-party GENIUS-compliant payment stablecoin. Never issue one. |
| E1 | Deductibility / gift tax of stakes | **Low** | Refundable stakes are not deductible and are incomplete gifts. LF-5 deductibility is possible through a 501(c)(3) partner. |
| E2 | Yield and information reporting | **Low–Medium** | Yield goes to the Treasury entity, which is taxed (or exempt). Payments to implementers may need 1099s. |
| E3 | Fee and entity tax status | **Medium** | Recommend a nonprofit seeking 501(c)(4) status, not 501(c)(3). |
| E4 | Taxability of payments under value-paying laws | **Low** with U.17.3 | No exclusion applies; yield and finder's fees are income. |
| F1 | Money transmission | **High** (Medium with a licensed custodian) | Holding and routing value looks like transmission (FinCEN 2019). Use a licensed custodian or escrow agent. |
| F2 | KYC/AML/OFAC vs anonymity | **Medium** | Two-layer identity: the custodian does KYC; the Republic receives only ZK attestations. |
| F3 | Entity / DAO liability | **High** until an entity is formed | Courts have treated DAOs as partnerships or associations (bZx, Ooki, Lido). Form an entity. |
| G1 | Privacy / biometrics | **Medium** | BIPA/GDPR exposure. Biometrics on-device only, no personal data on-chain. |
| G2 | Foreign participants | **Medium** | Non-electoral staking is generally allowed, but exclude foreign value from mandate signals and from the Arm. Watch FARA. |
| G3 | Naming and trademark | **Low–Medium** (reputational) | Clear "Freeholder" and "the Civis" before launch. |
| I1 | IDAO wrapper and voter liability | **Medium** | Unwrapped DAOs have been held liable as associations or partnerships (Ooki, bZx). Wrap every IDAO, give voters governance-only rights, and use a single nonprofit member. |
| I2 | Wyoming DAO LLC mechanics and tax | **Medium** | Statute requirements and the tax status of a sole-member LLC need checking. |
| I3 | IDAO and bribery/gratuity (B1 revisited) | **Low–Medium** | An independent IDAO removes the enacting-body problem. The third-party-benefit theory remains. |
| I4 | Vote-buying and conflicts inside the IDAO | **Medium** | State commercial-bribery and fraud laws. Enforcement relies on certifications and audits under ZK privacy. |
| I5 | Public works and procurement | **Medium** | Permits, licensing, prevailing-wage and public-property rules when assets go to public bodies. |
| I6 | Securities, money transmission and arbitration in IDAOs | **Low–Medium** | Governance-only rights; custodian unchanged; arbitration needs real contracts. |
| J1 | Notaries as Attesters (state notary law) | **Medium** | Journal laws may conflict with "keep no copies" if enrollment is a notarial act. Choose notarial vs non-notarial by state. |
| J2 | Access and disparate impact of documentary proof of citizenship | **Medium** (legal) / **High** (legitimacy) | Private body, so voter-ID doctrine doesn't bind directly. But many Freeholders lack ready documents. Mitigate heavily. |
| J3 | Citizenship-only access to contract-like features | **Medium** | §1981 alienage claims (circuit split) and state civil-rights laws. |
| J4 | Death-record oracle data access | **Medium–High** (operational) | Access to federal and state death data is restricted. Blinded lookups need cooperative operators. |
| J5 | Privacy and biometric law; SSN handling; library and credit-union duties | **Low–Medium** | On-device biometrics and no retention help. Library-confidentiality and SSN laws need checking. |
| J6 | Deterring applicant fraud | **Low** | Federal false-citizenship and document-fraud statutes exist. Warnings must be accurate. |
| J7 | Credit unions and public libraries as Attesters | **Medium** | Institutional authority, neutrality and public-resource rules. |
| J8 | Confusion with official voter registration | **Low** | Clear disclaimers. |
| K1 | Early release / exit-poll rules | **Low** | Broad exit-poll bans have been struck down. Sealing until Official Close removes most risk. |
| K2 | FEC: poll results as contributions; coordination with the Arm | **Low–Medium** | Nonpublic poll data to campaigns can be an in-kind contribution. Release public-only and simultaneously. |
| K3 | Defamation from variance reporting | **Medium** (High without the fraud-claim ban) | Implied fraud claims have produced nine-figure liabilities. Use neutral statistics only. |
| K4 | Data used for weighting | **Low** | Only public Census data and official turnout. No voter files and no self-reports. |
| K5 | Misleading-election-communication and terminology laws; lobbying of election officials | **Low–Medium** | Disclaimers; no pre-close publication; check state lobbying law for letters to election officials. |
| K6 | Privacy of political preferences | **Low** | Encryption, destruction, no profiles, DP aggregates, no demographic data collected. |
| K8 | Sensitive-data privacy laws for the District Toggle | **Medium** | Race/ethnicity and similar answers are "sensitive" under several state laws. Opt-in, assessments and nonprofit coverage vary by state. Gate each Toggle on a recorded state check. |
| L1 | Championing and scorecards vs 18 USC 201 "thing of value" | **Low** | Unilateral, value-free record of the official's own pledge. Nothing is given for any act, and records are the same either way. |
| L2 | POAs as in-kind contributions | **Medium** | Equal, free access for all qualified candidates; no bespoke services, outreach or data (voter-guide/forum model). Consider an FEC advisory opinion. |
| L3 | Defamation in pledge labels and scores | **Low–Medium** | Actual malice applies. Use mechanical definitions, sources, replies and corrections. |
| L4 | Public-figure privacy; official-account blocking | **Low–Medium** | No personal data; no blocking (Lindke v. Freed). |
| L5 | Judicial candidates, appointed officials, Hatch Act | **Low** | Judicial and appointed officials excluded at launch. |
| L6 | Official resources vs campaign posting by staff | **Low–Medium** | Official/Campaign capacity tags and audit log. |
| L7 | POA and delegate verification records | **Low** | Minimal, consented, public-role data. |
| M1 | Nominee directors: legitimacy and fiduciary duties | **Medium** | Lawful if genuine. Duties can't be delegated, hidden controllers can be treated as fiduciaries or §4958 disqualified persons, and directed-trust parties are fiduciaries. |
| M2 | Form 990 Part VII/VI and Schedule L disclosure | **Medium** | A Steward acting as a de facto officer must be named. Disclose the trust's member rights in Part VI 7a/7b. No related-party deals keeps Schedule L empty. |
| M3 | CTA/BOI and bank/custodian KYC | **Low** (CTA, as narrowed in 2025 [verify]) / certain disclosure (KYC) | Banks must identify a control person, so account control sits with named officers. |
| M4 | State charity registration and annual reports | **Low–Medium** | Officer and director names are public in many states, so use the nominees and named staff. |
| M5 | Compelled disclosure vs the seal | **Medium** | Subpoenas and audits can unmask. NAACP and AFP v. Bonta help but are case-specific. |
| M6 | Fork asset transfers | **Low–Medium** | No inurement. Grants only to a qualifying nonprofit. |
| M7 | (c)(3)/(c)(4)/Arm relationships | **Low–Medium** | Real independence avoids SSF status. No (c)(3) subsidy of politics. |
| M8 | Confidentiality agreements, background checks, orientation balance, sole-trustee register | **Low–Medium** | Keep whistleblower carve-outs, run FCRA-compliant checks with consent, use only voluntary orientation data held by the trustee, and plan trustee succession. |
| K7 | Methodological credibility and standards | **Medium** (reputational) | Thin weighting means a member signal, not a poll. Mandatory disclosure, raw and weighted side by side, total-error intervals, wider thresholds, calibration period. |

---

## A. Election law / FEC

### A1. Is the Republic a political committee, or are its communications regulated?

**Answer.**
- **Political committee test.** Under FECA (52 U.S.C. §30101 et seq.), a "political committee" is a group that receives contributions or makes expenditures over $1,000 in a calendar year (§30101(4)). Under *Buckley v. Valeo*, 424 U.S. 1 (1976), it must also have as its **major purpose** the nomination or election of candidates. A civic platform whose major purpose is idea sponsorship and public-records accountability should not meet the major-purpose test, provided it does not engage in express advocacy at scale.
- **Express advocacy.** This is defined at 11 C.F.R. §100.22: "magic words", or communications only reasonably interpreted as urging election or defeat.
- **Internet content.** FEC regulations define "public communication" to exclude internet communications *except* those placed for a fee on another person's website (11 C.F.R. §100.26). The Republic's own website and ledger content is therefore generally outside the disclaimer and coordination rules that hinge on "public communication".
- **Electioneering communications** are limited to broadcast, cable and satellite within 30 or 60 days of an election (52 U.S.C. §30104(f); 11 C.F.R. §100.29), so they are not relevant to web and ledger publication.
- **Independent expenditures.** Express advocacy paid for by the Republic, for example paid ads saying "re-elect X", would be an independent expenditure. *Citizens United v. FEC*, 558 U.S. 310 (2010) permits corporations to make IEs, but they trigger reporting (52 U.S.C. §30104(c), over $250 per year) and disclaimers.

**Design rule.**
- The Republic itself makes **no express advocacy, endorsements or paid political ads**. Endorsements live only in the separate Arm (U.7).
- Accountability Records must be factual, with no "vote for/against" language.
- Paid promotion of Accountability Records on third-party sites is prohibited for the Republic.

**Risk:** Low.

**Matters to confirm.** confirm the major-purpose analysis for the chosen entity. Confirm that LF-4 export tooling and any paid Idea Token promotion (Appendix V) don't become "public communications" or IEs. Check state campaign-finance definitions, which can be broader than FECA's.

### A2. Are LF-4 Scorecard Campaign Assets an in-kind contribution?

**Answer.**
- **The risk.** A contribution includes "anything of value" given to influence a federal election (52 U.S.C. §30101(8)(A); 11 C.F.R. §100.52(d)(1)). A thing of value given *to* a campaign, or coordinated with it (11 C.F.R. §109.20–109.21), can be an in-kind contribution. Corporate contributions are prohibited (52 U.S.C. §30118).
- **The safe pattern.** FEC rules expressly allow corporations to prepare and distribute **voting records** and **voter guides** to the general public, subject to conditions: no express advocacy, and for voter guides, no coordination and equal treatment (11 C.F.R. §114.4(c)(4)–(5) **[verify subsections]**).
- **Using public material.** A candidate's use of publicly available, uniformly offered factual records is generally not a contribution by the publisher.
- **The trouble zone.** Bespoke work for one campaign (custom graphics, early access, tailored data), and taking requests from campaigns.

**Design rule.** U.8.2 requires:
- identical format and timing for all
- no pre-release
- no requests accepted from campaigns
- no candidate-specific design
- every official and challenger can get the same export
- no commentary urging election or defeat

**Risk:** Low–Medium.

**Matters to confirm.** confirm that §114.4(c) voting-record treatment fits a ledger-based "verifiable credential" export. Confirm state analogs for state and local candidates.

### A3. Which vehicle for the Recognized Political Arm?

**Answer.** The workable pattern:
1. **A 501(c)(4) social-welfare organization** for lobbying, issue advocacy and voter education.
   - Its political campaign activity may not be its *primary* activity (Treas. Reg. §1.501(c)(4)-1(a)(2)(ii)).
   - It may owe tax under IRC §527(f) on political expenditures, up to its net investment income.
   - It must notify the IRS within 60 days of formation (IRC §506).
   - Donor names generally aren't publicly disclosed, but IE-related donor disclosure can apply. After *CREW v. FEC*, 316 F. Supp. 3d 349 (D.D.C. 2018) **[verify cite]**, contributors giving for the purpose of furthering IEs must be reported.
   - Constitutional limits on state donor-disclosure demands: *Americans for Prosperity Foundation v. Bonta*, 594 U.S. 595 (2021).
2. **An independent-expenditure-only political committee ("Super PAC")** for endorsements and electoral spending.
   - It may accept unlimited contributions from permissible sources: *SpeechNow.org v. FEC*, 599 F.3d 686 (D.C. Cir. 2010) (en banc); FEC AO 2010-11 (Commonsense Ten).
   - It may not contribute to candidates or coordinate with them (11 C.F.R. §109.21).
   - A hybrid ("Carey") committee with a separate contribution account is possible (*Carey v. FEC*, 791 F. Supp. 2d 121 (D.D.C. 2011)) but adds complexity.
3. **Affiliation and solicitation.** If the Republic, as a corporation, *establishes, finances, maintains or controls* a PAC, that PAC is the Republic's **separate segregated fund** (52 U.S.C. §30118(b)(4)). It could then solicit only the Republic's restricted class, and affiliation factors would apply (11 C.F.R. §100.5(g)(4)).
4. **Facilitation.** Using corporate resources to *facilitate* contributions to political committees is prohibited (11 C.F.R. §114.2(f)). A "contribute here" link inside the Republic's Idea Token interface creates facilitation risk.

**Design rule.**
- The Arm is structured as **a 501(c)(4) plus an independent-expenditure-only committee**, with **no direct candidate contributions** at launch.
- The Republic does **not** establish, finance, staff or control the Arm. "Recognition" is only a conformance listing.
- **There is no in-token referral link.** The Arm appears only in a neutral, non-soliciting public directory of recognized organizations.

**Risk:** Medium.

**Matters to confirm.**
- whether common founders or overlapping leadership create affiliation
- the directory's design under §114.2(f)
- state registration for state and local races
- the 501(c)(4) primary-purpose budget

### A4. Foreign money and contributor identity at the Arm

**Answer.**
- **The ban.** Foreign nationals may not make contributions, donations or expenditures in connection with **any** federal, state or local election, and no one may knowingly accept them (52 U.S.C. §30121; 11 C.F.R. §110.20). It was upheld in *Bluman v. FEC*, 800 F. Supp. 2d 281 (D.D.C. 2011), aff'd mem., 565 U.S. 1104 (2012).
- **"Knowingly"** includes awareness of facts that should prompt inquiry, such as a foreign address or foreign passport (11 C.F.R. §110.20(a)(4)).
- **Other rules.** Committees must itemize contributors over $200 with name, address, occupation and employer, using "best efforts" (52 U.S.C. §30104(b)(3)(A); 11 C.F.R. §104.7). Contributions in the name of another are banned (52 U.S.C. §30122). Anonymous cash contributions are tightly limited (11 C.F.R. §110.4(c) **[verify amounts]**).
- **Why the Civis isn't enough.** A ZK personhood proof says nothing about citizenship, lawful permanent residence or true source of funds.

**Design rule.**
- U.7.3 is tightened. The Arm must:
  - collect conventional identity, address, occupation and employer
  - get a US-citizen or LPR attestation
  - screen for foreign indicators
  - refuse anonymous and pass-through contributions
- Users are told plainly that the Arm is **not anonymous**.

**Risk:** Medium.

**Matters to confirm.** the Arm's foreign-national compliance program. Whether the Arm may rely on any third-party identity attestation.

### A5. Crypto contributions to the Arm

**Answer.**
- In **AO 2014-02 (Make Your Laws PAC)** the FEC allowed a PAC to accept bitcoin as in-kind contributions, valued at receipt, and to hold or liquidate them. The Commission deadlocked on some related questions **[verify scope]**.
- All the source, limit and itemization rules still apply, which is hard with pseudonymous wallets.

**Design rule.** The Arm accepts **fiat only** at launch. Any later crypto acceptance must go through a processor that does full contributor identification.

**Risk:** Medium (Low if fiat-only).

**Matters to confirm.** current FEC guidance on digital-asset contributions and any state rules.

### A6. Lobbying registration

**Answer.**
- The federal Lobbying Disclosure Act (2 U.S.C. §1601 et seq.) is triggered by **lobbying contacts**: oral or written communications to covered officials on behalf of a client, about legislation and similar matters, together with time and spend thresholds.
- **Grassroots lobbying** (urging the public to contact officials) is not an LDA "lobbying contact".
- Publishing aggregate demand on a website is not a contact. Republic staff sending mandate reports *to* officials' offices could be.
- Several states regulate grassroots lobbying or have lower thresholds **[state-specific; verify]**.

**Design rule.**
- LF-2 is **publish-only**. Officials may subscribe; the Republic does not deliver.
- Any direct Republic-to-official communication is logged and counted against LDA and state thresholds.

**Risk:** Low–Medium.

**Matters to confirm.** an LDA and state lobbying analysis for the operating entity and for any paid Appendix V promoters who contact officials.

### A7. Ballot measures

**Answer.**
- FECA concerns candidate elections. Ballot-measure activity is regulated mostly by **state** law (committee registration, disclosure, sometimes foreign-money bans).
- An LF-1 bounty conditioned on voters approving a measure doesn't involve paying officials. But stakes and publicity aimed at passage may count as ballot-measure contributions or expenditures under state law.
- Whether §30121 reaches ballot-measure spending has been treated as limited at the federal level, while some states ban foreign money there **[verify; state-specific]**.

**Design rule.** Idea Tokens whose Enactment Criteria include a **ballot measure** must carry a jurisdiction-review flag. LF-1 and LF-2 can't go live on them until a state-law check is recorded.

**Risk:** Medium.

**Matters to confirm.** a state-by-state ballot-committee analysis for the pilot state.

---

## B. Federal bribery and gratuity (18 U.S.C. §201) and related statutes

### B1. Is an LF-1 Outcome Bounty a "thing of value" given to influence an official act?

**Answer.**
- **Third-party benefit is covered.** §201(b)(1) punishes anyone who "directly or indirectly, corruptly gives, offers or promises anything of value to any public official … **or offers or promises any public official … to give anything of value to any other person or entity**, with intent to influence any official act." So the fact that officials personally receive nothing does **not** end the analysis.
- **The key elements** are *corruptly*, *intent to influence an official act*, and in practice an offer or promise directed at the official (a quid pro quo).
- **The gratuity provision**, §201(c)(1)(A), reaches things of value given "to any public official … for or because of any official act". Its text does not include the third-party "other person or entity" language of (b) **[verify, but I'm fairly confident]**. *United States v. Sun-Diamond Growers*, 526 U.S. 398 (1999) requires a link to a specific official act.
- **How the Republic's bounty differs from bribery:**
  - It is public, open-ended, and payable on enactment no matter who voted.
  - It pays independent implementers to *carry out* the law.
  - It isn't offered to any official or to anyone they designate.
  - That resembles conditional philanthropic or government grants more than a bribe.
- **The gap.** **No case squarely addressing** a privately funded, publicly posted bounty payable to third parties on enactment is known. That is why the risk is Medium, not Low.
- **The highest-risk form** is a bounty payable to the **same governmental body whose members enact the measure**, for example a city council passing an ordinance that unlocks money for the city. That is closest to offering an "entity" something of value to influence the official act.

**Design rule.**
1. Default LF-1 implementers are **independent** nonprofits, builders and district programs.
2. **An enacting body as implementer** is allowed only with a recorded jurisdiction-counsel sign-off and the government's standard gift-acceptance procedure *after* enactment (U.5.3).
3. **Covered Persons may not draft LF-1 or LF-5 tokens, propose or select beneficiaries, or solicit stakes** for them (U.15.5(e)).
4. **No direct communication** of bounty information to officials (publish-only).

**Risk:** Medium. High where the implementer is the enacting body without counsel sign-off. Where an Implementation DAO is the default implementer (see I3), residual risk on the default path is **Low–Medium**.

**Matters to confirm.** a formal opinion on §201(b) third-party-benefit exposure for the LF-1 model, with and without enacting-body implementers. Whether "corruptly" can be satisfied by a public, non-negotiated, outcome-only bounty.

### B2. Effect of *McDonnell* and *Snyder*

**Answer.**
- ***McDonnell v. United States*, 579 U.S. 550 (2016)** narrowed "official act" to a decision or action on a specific question or matter, or pressure or advice to another official on one. **Voting on a bill is plainly an official act**, so McDonnell does not help this design. The protection has to come from the absence of any *quid pro quo* and of any value flowing to the official or their designee.
- ***Snyder v. United States*, 603 U.S. 1 (2024)** held that 18 U.S.C. §666 criminalizes **bribes** (agreements before the act), not **gratuities** given after the fact, for state and local officials.
- **What Snyder does not do:**
  - It does not affect §201(c), which still covers gratuities to *federal* officials.
  - It does not displace **state** gratuity laws.
  - It leaves bribery (an agreement to be influenced) fully covered.

**Design rule.**
- Trigger neutrality (U.15.2) and the ban on any value to Covered Persons apply.
- An explicit prohibition on *after-the-fact* thank-you payments applies (U.15.1 already covers "before or after").

**Risk:** Medium.

**Matters to confirm.** confirm that no element of LF-1 to LF-5 can be characterized as an agreement with an official, including implied agreements arising from public pledges.

### B3. §666, honest-services fraud, Hobbs Act, Travel Act

**Answer.**
- **18 U.S.C. §666** applies to agents of state, local or tribal governments and organizations receiving over $10,000 a year in federal funds, which covers almost every city and state. It covers corruptly giving "anything of value to **any person**" intending to influence an agent in connection with a transaction of $5,000 or more. That includes third-party benefits, and after *Snyder* it covers bribes only.
- **Honest-services fraud (§1346)** is limited to bribery and kickbacks: *Skilling v. United States*, 561 U.S. 358 (2010).
- **The Hobbs Act (§1951)**, for extortion under color of official right, requires an *explicit* quid pro quo where campaign contributions are involved: *McCormick v. United States*, 500 U.S. 257 (1991). See also *Evans v. United States*, 504 U.S. 255 (1992).
- **The Travel Act (§1952)** can federalize state bribery.
- All of these turn on the same quid-pro-quo core as §201.

**Design rule.** Same as B1 and B2. The Covered Person definition already includes state and local officials.

**Risk:** Medium.

**Matters to confirm.** §666 exposure for state and local pilots in particular.

### B4. Are the safeguards adequate?

**Answer.** The original safeguards (Covered Person registry, conflict certification, restricted use, trigger neutrality) address the main routes. The remaining gaps were:
- officials or allies **designing** tokens that steer money to favored entities
- **private side-communications** linking a bounty to an official's vote
- **enacting-body** implementers

**Design rule.** U.15.5(e)–(g):
- Covered Persons may not draft, select beneficiaries or solicit for LF-1 or LF-5.
- No private communications with Covered Persons about any bounty. Any contact is logged and public.
- Beneficiaries must certify that no Covered Person suggested them.

**Risk:** Medium.

**Matters to confirm.** a red-team review of the anti-circumvention clause.

### B5. Ethics and gift rules for officials

**Answer.**
- **Who is covered.** Members of Congress fall under House Rule XXV (cl. 5) and Senate Rule XXXV on gifts. Executive branch employees fall under 5 C.F.R. part 2635 and 18 U.S.C. §209 (salary supplementation).
- **Scorecard assets.** Information available to the general public on equal terms is generally not a "gift" under these regimes **[verify the specific exceptions]**.
- **Officials' own stakes.** An official's own principal and its refund are not gifts, but stakes may be **reportable assets** on financial-disclosure forms under the Ethics in Government Act (now codified at 5 U.S.C. §13101 et seq. **[verify recodification]**).

**Design rule.** Officials who stake receive a disclosure notice. Refunds return principal only, with no yield, since yield goes to the Treasury.

**Risk:** Low.

**Matters to confirm.** confirm the House and Senate gift-rule treatment of LF-4 exports.

---

## C. State law

### C1. State bribery, unlawful-compensation and gratuity laws

**Answer.**
- State bribery statutes commonly cover benefits conferred on *another* person at the official's direction or for their sake.
- Many states also criminalize gratuities or "unlawful compensation". Examples (**[verify current text]**):
  - New York Penal Law §200.30 (giving unlawful gratuities)
  - Texas Penal Code §36.02 (bribery, which addresses benefits to third persons) and §36.08 (gifts to public servants)
- Definitions and defenses vary widely.

**Design rule.** A **50-state survey is not needed before launch**, but a **pilot-state review is required** before LF-1 goes live there (U.21 jurisdiction gating).

**Risk:** Medium.

**Matters to confirm.** a pilot-state memo on bribery, gratuity, gift-ban and municipal ethics code exposure.

### C2. Can governments accept conditional gifts?

**Answer.**
- **State and local.** Local governments generally need statutory or charter authority, and usually governing-body approval, to accept gifts. Conditions must be lawful and must not purport to bind future legislative discretion. Under the reserved-powers principle (*Stone v. Mississippi*, 101 U.S. 814 (1880)), a government can't contract away police power.
- **Federal.** Agencies may accept gifts only under specific statutory gift authority. Otherwise money received must go to the general Treasury under the Miscellaneous Receipts Statute (31 U.S.C. §3302(b)), and voluntary services are restricted (31 U.S.C. §1342).

**Design rule.**
- **Federal agencies are excluded as LF-1 implementers** unless counsel confirms gift authority.
- State and local implementers accept only through their standard acceptance process.
- No bounty term may purport to bind future legislation, repeal or enforcement.

**Risk:** Medium.

**Matters to confirm.** the pilot jurisdiction's gift-acceptance law and whether a post-enactment acceptance satisfies it.

### C3. Charitable solicitation registration

**Answer.**
- About 40 states and DC require registration before soliciting charitable contributions, and many regulate "commercial co-venturers" and "professional fundraisers".
- **California AB 488** (regulating "charitable fundraising platforms" and "platform charities", effective 2023 **[verify]**) is a likely model for treating a platform that solicits and routes donations to nonprofits. It requires charity consent and disclosures.

**Design rule.**
- **Beneficiary consent** is required before any nonprofit is listed.
- Platform disclosures (fees, timing, what happens if the beneficiary is ineligible) are required.
- The operating entity or its 501(c)(3) partner registers where required.

**Risk:** Medium.

**Matters to confirm.** platform-charity registration analysis in the pilot state and California.

### C4. Escheat / unclaimed property

See Part H.

---

## D. Securities and commodities

### D1. Are Idea Token stakes securities?

**Answer.**
- **The test.** An investment contract requires (1) an investment of money (2) in a common enterprise (3) with an expectation of profits (4) from the efforts of others: *SEC v. W.J. Howey Co.*, 328 U.S. 293 (1946). Where purchasers are motivated by use or consumption rather than financial return, there is no security: *United Housing Foundation v. Forman*, 421 U.S. 837 (1975).
- **SEC guidance** applies Howey to tokens: the *Framework for "Investment Contract" Analysis of Digital Assets* (staff, 3 Apr 2019) and the *Report of Investigation … The DAO* (2017).
- **Why this design passes.** Under the adopted design:
  - stakers can receive only their principal back
  - yield goes to the Treasury
  - positions are non-transferable
  - nothing is marketed as a return
- On those facts there is **no expectation of profit**, which supports a non-security conclusion.
- **The refund promise** might be analyzed as a note under *Reves v. Ernst & Young*, 494 U.S. 56 (1990). The absence of interest and of an investment motive points against it.
- **Remaining risk.** Marketing language that suggests financial upside, such as D2's "primary income stream" or "career-level" returns, would undercut this.

**Design rule.**
- The no-return rule (U.12.1) is an immutable clause and covers yield as well as principal.
- **Marketing rule:** no Republic communication may describe staking as an investment or as profitable.

**Risk:** Low.

**Matters to confirm.** confirm the Howey and Reves analysis, and state blue-sky treatment. Check whether holding refundable funds raises state **deposit-taking** or escrow-licensing issues (see F1).

### D2. Yield claims, managed portfolios and investment offerings

**Answer.** These are classic securities and fund structures:
- **Tradable claims on future yield** are investment contracts and possibly swaps.
- **An automated agent managing others' assets for return** raises investment-adviser registration (Investment Advisers Act of 1940) and investment-company issues (Investment Company Act of 1940).
- **Angel pools, revenue-backed securities and Freeholder-to-Freeholder investment** are securities offerings. They would need registration or an exemption and generally a registered intermediary. Options include Regulation Crowdfunding (Securities Act §4(a)(6), up to $5M per 12 months after 2021 amendments), Regulation A Tier 2 (up to $75M) or Regulation D.
- **Uncertain landscape.** The CLARITY Act's failure (15 Sep 2026) leaves the SEC/CFTC perimeter to agency action.

**Design rule.**
- No claim, derivative or tradable instrument may be built on Idea Token stakes (U.12.11; Invariant 15).
- **No automated agent may manage Escrow** (Invariant 31). Escrow is held by the licensed custodian in law-approved cash-equivalents.
- The Charter provides for no investment offering (FP.1.6). Any future offering would need registration or an exemption and licensed partners, and could be added only by Structural Amendment.

**Risk:** High (if pursued without that structure).

**Matters to confirm.** a structuring memo if any such offering is pursued in a later phase.

### D3. Stablecoins and commodity questions

**Answer.**
- **GENIUS Act** (enacted 18 Jul 2025; effective the earlier of 18 Jan 2027 or 120 days after final rules):
  - only *permitted payment stablecoin issuers* may issue payment stablecoins in the US
  - from 18 Jul 2028, digital-asset service providers may not offer or sell non-permitted payment stablecoins to US persons
  - the statute also carves payment stablecoins out of the securities definitions **[verify the exact carve-out text]**
- **The Republic issuing its own "operational stablecoin"** would be issuance requiring permitted-issuer status.
- **Commodities.** "Tokenized commodities" and derivatives bring in the CEA and CFTC. Since CLARITY stalled, spot "digital commodity" status remains statutorily undefined.

**Design rule.**
- The "operational stablecoin" is redefined as **a third-party permitted payment stablecoin (or fiat held by the custodian)**. The Republic never issues one.
- Escrow reserve assets are limited to fiat and permitted payment stablecoins. Tokenized commodities and other crypto assets are removed from Escrow.

**Risk:** Medium.

**Matters to confirm.** the GENIUS final-rule status at launch, and custodian eligibility.

---

## E. Tax

### E1. Deductibility and gift tax of stakes

**Answer.**
- **Refundable stakes (LF-1, LF-2):**
  - Not charitable deductions. IRC §170 requires a completed gift to a qualified donee, and gifts subject to a condition aren't deductible unless the chance the condition fails is "so remote as to be negligible" (Treas. Reg. §1.170A-1(e)).
  - Because the staker keeps refund rights, the transfer is an **incomplete gift** for gift-tax purposes (Treas. Reg. §25.2511-2(c)) until the refund right ends.
- **LF-5 pledges** are irrevocable and always go to a program. If routed through a 501(c)(3), as donee or through a fiscal sponsor, they may be deductible when the donor gives up dominion and control. The exact timing for escrowed, deadline-triggered pledges is **uncertain**.
- **Contributions to a 501(c)(4)** aren't deductible as charitable gifts. Business deductions for lobbying and political spending are disallowed by IRC §162(e). Gifts to (c)(4)s are excluded from gift tax by IRC §2501(a)(6) (added 2015).

**Design rule.**
- LF-5 runs through a **501(c)(3) partner** (fiscal sponsor or the recipient itself).
- Staking screens state plainly: "not tax-deductible" for LF-1 and LF-2, and "may be deductible" only where confirmed for LF-5.

**Risk:** Low.

**Matters to confirm.** LF-5 deduction timing and the fiscal-sponsor structure. Avoid DAF earmarking problems.

### E2. Yield, and who reports what

**Answer.**
- **Yield.** With yield allocated by contract to the Republic Treasury, it is income of the entity that owns it. It is taxable, or for an exempt organization, interest and dividends are generally excluded from unrelated business income under IRC §512(b)(1). For a 501(c)(4), investment income also caps the §527(f) political-expenditure tax base.
- **Disbursements.** Payments to for-profit implementers for services may require Form 1099 reporting. The thresholds changed for 2026 **[verify: the 1099-NEC/MISC threshold under 2025 legislation, reported as rising from $600 to $2,000]**. Grants to governments and 501(c)(3)s generally don't need 1099s.
- **Refunds.** Returning a staker's principal is not income. Digital assets are property (IRS Notice 2014-21), so stablecoin round-trips create negligible gain or loss. Whether the Republic is a "broker" for digital-asset reporting (Form 1099-DA) is **uncertain** and depends on the custody structure.

**Design rule.** The **custodian** handles tax information reporting where required. Yield accrues to the Treasury entity (U.12.6).

**Risk:** Low–Medium.

**Matters to confirm.** information-reporting obligations under the chosen custody structure.

### E3. Protocol fee and the Republic's own tax status

**Answer.**
- **Why not 501(c)(3).** A 501(c)(3) may not intervene in candidate campaigns at all, and lobbying is limited (the "no substantial part" test or the §501(h) expenditure test). The Republic's core purpose of getting Freeholder ideas enacted is lobbying, and its scorecards would need careful voter-education treatment (Rev. Rul. 78-248 on voter guides; Rev. Rul. 80-282 on voting records).
- **Why 501(c)(4) fits.** A (c)(4) may lobby without limit in furtherance of social welfare and do limited political activity.
- **The 0.5% fee** charged on disbursements to fund the platform is likely related income for a (c)(4), but that should be confirmed.

**Design rule.** The recommended operating entity is a **nonprofit corporation seeking 501(c)(4) status** ("Republic Operating Entity"). A separate 501(c)(3) partner handles LF-5, and the Arm (c)(4) and Super PAC stay independent.

**Risk:** Medium.

**Matters to confirm.** entity choice and the (c)(4) application, including whether a Wyoming DUNA or DAO LLC wrapper (see F3) can coexist with exempt status.

### E4. Taxability of payments under value-paying laws

**Answer.**
- **No exclusion applies.** Gross income includes all accessions to wealth unless excluded (IRC §61; *Commissioner v. Glenshaw Glass Co.*, 348 U.S. 426 (1955)). **Finder's fees are ordinary income.**
- **Government analog.** Universal government dividends are taxable. **Alaska Permanent Fund dividends are federally taxable.** The administrative "general welfare exclusion" applies only to need-based government payments, so a universal payment made under a value-paying law would not qualify without a new statute.

**Design rule.** U.17.3 states that no tax exclusion exists. Any proposed law paying such amounts would need its own statutory exclusion.

**Risk:** Low.

**Matters to confirm.** none needed beyond confirming that no such provision exists.

---

## F. Money transmission, custody, KYC/AML

### F1. Is the Escrow money transmission?

**Answer.**
- **Definition.** A money transmitter accepts value from one person and transmits it to another location or person (31 C.F.R. §1010.100(ff)(5)). The unlicensed version is a federal crime (18 U.S.C. §1960).
- **FinCEN 2019 guidance** (FIN-2019-G001, 9 May 2019) applies this to convertible virtual currency:
  - persons who accept and transmit CVC are money transmitters
  - when a decentralized application performs money transmission, the definition can apply to the DApp, its owners or operators, or both
  - providers of truly non-custodial software, and certain multi-signature arrangements where the provider lacks total independent control, are treated differently
- **The Republic's Escrow** accepts value from stakers and routes it to beneficiaries or back. That is close to the core definition.
- **States** separately license money transmitters (many under the CSBS Money Transmission Modernization Act model). New York has the BitLicense, 23 NYCRR Part 200.
- **Enforcement climate (mixed):**
  - *Van Loon v. Department of the Treasury*, 122 F.4th 549 (5th Cir. 2024) held that immutable smart contracts weren't sanctionable "property".
  - Tornado Cash developer Roman Storm was nonetheless convicted in 2025 on an unlicensed-money-transmitting conspiracy count **[verify outcome and post-trial status]**.
  - A 7 Apr 2025 DOJ memo deprioritized some such prosecutions **[verify]**.

**Design rule.**
- **Escrow is held by a licensed custodian or escrow agent** (bank, trust company or licensed money transmitter). The Republic's contracts **instruct** and **record** but never hold or control funds.
- If a smart-contract escrow is used, the regulated custodian is still the legal holder of the reserve assets.

**Risk:** High without a custodian; Medium with one.

**Matters to confirm.** custody structure, custodian selection, and whether the operating entity needs any license given the custodian model.

### F2. KYC/AML/OFAC vs anonymity

**Answer.**
- **MSB duties.** Money services businesses must keep AML programs (31 C.F.R. §1022.210) and follow the recordkeeping and "Travel Rule" for transmittals of $3,000 or more (31 C.F.R. §1010.410(f)).
- **Sanctions.** OFAC sanctions apply to everyone, with strict civil liability, and include listed crypto addresses.
- **Fully anonymous value-staking** is therefore not realistic.
- **What can be preserved** is *public* and *on-chain* anonymity: the regulated custodian knows the customer, and the Republic and the public see only zero-knowledge attestations.

**Design rule.** U.21.2, two-layer identity:
- All **value-bearing** stakes require custodian KYC and sanctions screening.
- The Republic receives only a ZK "KYC-cleared, eligible, district X" attestation.
- **Non-monetary** participation (sponsorship without value, voting, deliberation) stays fully anonymous.
- The Charter's anonymity language is adjusted to say this honestly.

**Risk:** Medium.

**Matters to confirm.** the custodian's CIP/AML program and the acceptability of ZK attestations for the Republic's own records.

### F3. Which entity, and DAO liability

**Answer.**
- **Unincorporated DAOs expose participants:**
  - *Sarcuni v. bZx DAO*, 664 F. Supp. 3d 1100 (S.D. Cal. 2023): plausibly a general partnership, so members could be jointly liable.
  - *CFTC v. Ooki DAO* (N.D. Cal. 2023): an unincorporated association that can be sued and held liable.
  - *Samuels v. Lido DAO* (N.D. Cal. 2024) **[verify]**: similar partnership theory.
- **Wrapper options:**
  - a US nonprofit corporation
  - a Wyoming DAO LLC (Wyo. Stat. §17-31-101 et seq.)
  - a Wyoming Decentralized Unincorporated Nonprofit Association (DUNA, 2024) **[verify cite]**

**Design rule.** U.21.1. The Constitution recognizes a **Republic Operating Entity**: a nonprofit corporation (or DUNA) seeking 501(c)(4) status. It holds contracts, IP, insurance and vendor relationships and is bound by the Constitution through its bylaws. Separate entities are the Arm (c)(4) and Super PAC, the 501(c)(3) partner and the licensed custodian.

**Risk:** High until formed; Low–Medium after.

**Matters to confirm.** formation, bylaws binding to the constitutional hash, D&O and cyber insurance.

---

## G. Cross-cutting

### G1. Privacy and biometrics

**Answer.**
- **Illinois BIPA** (740 ILCS 14) requires written consent and a retention policy for biometric identifiers and gives a private right of action.
  - *Rosenbach v. Six Flags*, 2019 IL 123186: no actual harm required.
  - *Cothron v. White Castle*, 2023 IL 128004: per-scan accrual, later limited by a 2024 amendment **[verify]**.
  - Texas and Washington have biometric statutes.
- **CCPA/CPRA** treats biometrics as sensitive personal information.
- **GDPR** treats biometric data used for unique identification as special-category data (Art. 9). Its right to erasure (Art. 17) conflicts with immutable ledgers. The EDPB has issued blockchain guidance (Guidelines 02/2025 **[verify status]**).

**Design rule.** U.21.4:
- biometric matching only **on-device**, with no retention by the Republic
- explicit written consent where biometric laws apply
- **no personal data on-chain**, including hashes of personal data where avoidable
- off-chain stores that support erasure
- aggregate-only publication (the 25-sponsor floor)

**Risk:** Medium.

**Matters to confirm.** a privacy impact assessment for the proof-of-life ladder.

### G2. Foreign participants

**Answer.**
- §30121 bars foreign money only "in connection with" elections. Non-electoral staking on Idea Tokens isn't an election contribution.
- **But:**
  - people acting for foreign principals to influence US policy may have to register under **FARA** (22 U.S.C. §611 et seq.)
  - sanctions apply
  - foreign-funded bounties for US legislation are a serious legitimacy and optics risk
  - the Arm must exclude foreign nationals entirely (A4)

**Design rule.** U.21.3:
- custodian KYC records country of residence
- **foreign-origin value is labeled and excluded from LF-2 mandate figures**
- LF-2 counts only verified in-district residents
- tokens may set a cap on foreign-origin value

**Risk:** Medium.

**Matters to confirm.** FARA screening approach and whether any state bans foreign money in issue or ballot advocacy.

### G3. Naming and trademark

**Answer.**
- The member title **Freeholder** and the credential name **the Civis** must not be mistaken for a government title or status, or for the vocabulary of pseudo-legal anti-government movements. Every interface states that membership confers no legal status (Charter §2.8).
- Trademark clearance (Lanham Act §2(d), 15 U.S.C. §1052(d)) is needed for both names.

**Design rule.** Appendix U §U.21.6 requires clearance and review before public launch.

**Risk:** Low–Medium (reputational).

**Matters to confirm.** trademark clearance for both names.

---

## H. Long-dormant Idea Tokens, escrowed funds and escheat 

**Answer.**
- **Dormancy.** Unclaimed-property laws require holders to report and remit property after a **dormancy period** without owner-generated activity, typically 3–5 years depending on state and property type. The *Revised Uniform Unclaimed Property Act* (ULC 2016) expressly covers **virtual currency** and defines "indication of apparent owner interest" that resets dormancy. Holders must send due-diligence notices before reporting.
- **Which state takes it** (federal common-law priority):
  - **first**, the state of the owner's last known address in the holder's records
  - **second**, if there is no address, the **holder's state of incorporation**
  - Authorities: *Texas v. New Jersey*, 379 U.S. 674 (1965); *Pennsylvania v. New York*, 407 U.S. 206 (1972); *Delaware v. New York*, 507 U.S. 490 (1993).
- **Why this matters here.** Pseudonymous stakers often mean "no address" for the Republic, but the **custodian's KYC record will have one**. So the custodian is likely the holder that reports.
- **Escheat doesn't end the owner's claim.** The owner can generally reclaim from the state.
- **Indefinite token life makes escheat a live issue.** A staker's refund right is property owed to them, so it is likely subject to escheat after dormancy even though the token persists.
- **Yield to Treasury.** Allocating yield to the Treasury is permissible if **disclosed at staking as a term** (the owner's property is principal only). Some states restrict dormancy charges, but keeping principal intact avoids that problem **[verify per state]**.

**Design rule.** U.12.3 to U.12.5:
- **Indefinite persistence with visibility decay** (token ranking only; Freeholders are never scored).
- **Annual stake reaffirmation:** a one-tap ZK wallet action, which can ride on the Civis heartbeat, records owner interest.
- **Notices** before dormancy, through the custodian.
- **Penalty-free withdrawal** once a token is Dormant 24 months or more.
- **Escheated stakes** are removed from LF-2 counts but stay recorded as "held for owner".
- **Principal-only refund rights; yield to the Treasury**, disclosed up front.
- **Holder domicile** chosen deliberately through custodian and entity selection.

**Risk:** Medium.

**Matters to confirm.** an unclaimed-property memo covering the custodian vs. Republic as "holder", whether reaffirmation through a ZK wallet counts as owner activity, dormancy periods for virtual currency in key states, and the yield-allocation disclosure.

---

## I. Implementation DAOs, the default LF-1 implementer

**The design** (appendix U.5.7–U.5.18):
- Each funded LF-1 Idea Token reserves an IDAO when it is first staked and charters it after Clean Enactment, inside a legal wrapper.
- Stakers and/or verified district Freeholders vote one person, one vote by Civis on contractor selection and milestones.
- The licensed custodian releases escrow on attested delivery.
- Conflict screens, recusal, anti-capture rules, tiered disputes, unspent-funds rules and dissolution all apply.

### I1. Wrapper and voter liability

**Answer.**
- **Unwrapped DAOs.** A DAO with no legal entity risks being treated as an **unincorporated association** or **general partnership**. That exposes participants, especially those who vote, to personal liability.
  - In ***CFTC v. Ooki DAO*** (N.D. Cal. 2023), the court treated the Ooki DAO as an unincorporated association that could be sued, allowed service through its online help-chat and forum, and entered a default judgment imposing a civil penalty and trading and registration bans. The earlier ruling on service was in Dec 2022 **[verify exact dates, docket and amounts]**. The CFTC's theory focused on token holders who **voted** on governance.
  - In ***Sarcuni v. bZx DAO***, 664 F. Supp. 3d 1100 (S.D. Cal. 2023), the court found it plausible that the DAO's token holders were general partners. *Samuels v. Lido DAO* (N.D. Cal. 2024) reached a similar result **[verify]**.
- **A wrapper is the core mitigation**:
  - a **Wyoming DAO LLC** (Wyo. Stat. §17-31-101 et seq.), or
  - a **nonprofit corporation**, or
  - a Wyoming **DUNA** (2024) **[verify cite and fit]**
- **A further step:** make the 501(c)(3) partner or the Operating Entity the **sole economic member**, and give voters **contractual governance rights only**. This keeps voters out of membership, ownership and profit, which also helps on securities (I6) and tax (I2).
- **Limits.** A shield is not absolute. Individuals who personally direct unlawful acts can still be liable, and courts may disregard a sham wrapper.

**Design rule.**
- No IDAO acts before its wrapper is registered (U.4.2(h), U.5.8).
- Voters hold governance-only rights, and the wrapper has a sole member.
- Insurance is required.
- The Steward signs contracts.
- The Operating Entity holds a narrow legality veto.

**Risk:** Medium (High if unwrapped).

**Matters to confirm.**
- whether governance-only participants of a sole-member LLC or nonprofit are shielded from association or partnership theories
- the effect of the Operating Entity's veto on the voters' role
- D&O availability for IDAOs

### I2. Wyoming DAO LLC mechanics and tax

**Answer.**
- **Statute.** Wyoming's DAO LLC statute requires:
  - a "DAO" designation in the name
  - articles that identify the smart contracts used to manage the company **[verify]**
  - an election between member-managed and algorithmically managed **[verify]**
  
  It also lets the operating agreement and smart contracts define governance, and permits narrowing members' fiduciary duties **[verify scope]**.
- **Tax.** A single-member LLC owned by a 501(c)(3) is generally a **disregarded entity**, so its activity is treated as the parent's. The IRS has addressed single-member LLCs of exempt organizations, for example in Notice 2012-52 on charitable contributions to them **[verify]**. Payments to Contractors may require Form 1099 reporting and W-9 collection, which the Steward and custodian handle.
- **Cost.** Forming one wrapper per token may be expensive at scale. Wyoming **series LLCs** could reduce it **[verify whether series are compatible with DAO LLCs]**.

**Design rule.**
- Default (not yet confirmed): a Wyoming DAO LLC with the 501(c)(3) partner as sole member.
- Nonprofit-corporation and DUNA alternatives remain available.
- A standard template is used.

**Risk:** Medium.

**Matters to confirm.**
- confirm the DAO LLC requirements
- disregarded-entity status and charitable-deduction flow-through for LF-1 funds
- series options
- foreign-qualification needs where work is done outside Wyoming

### I3. Bribery and gratuity, revisited (§201, §666, state law)

**Answer.**
- **The IDAO pattern.** Funds flow to a single-purpose IDAO governed by Freeholders and screened against Official-Linked Parties. They don't flow to the enacting body or to anyone an official designates. That removes the highest-risk pattern in B1.
- **What remains.** §201(b)(1) and §666 still reach value to "any other person or entity" when it is given corruptly to influence an official act. A publicly posted, outcome-triggered bounty for an IDAO is still a thing of value conditioned on enactment.
- **The defense** rests on four facts: no offer or agreement directed at officials, no benefit to them or their designees, trigger neutrality, and public transparency. No case directly on point is known.

**Design rule.**
- The bar on Official-Linked Parties applies to voters, Stewards, Contractors and subcontractors.
- The 24-month lookback certification is required.
- No private channel to officials (U.15.5(f)).

**Risk:** Low–Medium.

**Matters to confirm.** include the IDAO model in the formal §201(b)/§666 opinion (B1).

### I4. Vote-buying and conflicts inside the IDAO

**Answer.**
- **Who could be bribed.** IDAO voters aren't public officials, so §201 doesn't apply to them. But Contractors paying voters for votes could violate **state commercial-bribery** statutes **[state-specific; verify]**, and potentially wire-fraud theories when there is deception about conflicts.
- **The enforcement tension.** ZK voting protects privacy but makes conflicts harder to detect. The design therefore relies on:
  - sworn no-conflict attestations before each relevant vote
  - Contractor disclosure of owners and Related Parties
  - collusion analytics
  - random audits
  - voiding of votes, disqualification and clawback

**Design rule.** U.5.11(c)–(f) and U.5.15. Recusal is enforced at the contract level for any voter whose attestation flags a relationship.

**Risk:** Medium.

**Matters to confirm.**
- enforceability of the attestation and clawback regime against private voters and Contractors
- whether a mechanism for law-enforcement or court-ordered de-anonymization is needed, held by the custodian under KYC

### I5. Public works, procurement and assets for public bodies

**Answer.**
- **Licensing and permits.** Contractors building on public property, or delivering works that a public body will own, must hold the required licenses and permits.
- **Prevailing wage.** It may apply. Federal Davis-Bacon applies to federally funded or assisted construction, which this generally isn't. Many **state prevailing-wage laws** apply to "public works", and that can include privately funded works on public property **[state-specific; verify]**.
- **Donated assets.** A public body receiving a donated asset needs gift-acceptance authority (C2) and may have its own standards and procurement expectations.
- **Workers.** Employment and independent-contractor classification rules apply to Contractors and the Steward.

**Design rule.**
- The Asset Recipient must consent in writing and accept under its procedure (U.5.17(c)).
- Contractors must hold the required licenses, insurance and bonds.
- A pilot-state check of prevailing-wage and public-works rules is part of jurisdiction gating (U.21.5).

**Risk:** Medium.

**Matters to confirm.** a pilot-state memo on public-works, prevailing-wage and donated-asset acceptance.

### I6. Securities, money transmission and arbitration in IDAOs

**Answer.**
- **Securities.** IDAO voters get no profit, distribution or liquidation rights, and stakers recover principal only. Governance-only participation with no expectation of profit sits outside *Howey* and *Forman* (D1).
- **Money transmission.** This is unchanged from F1. The **licensed custodian** holds and releases all funds, and the IDAO and Republic only instruct. FinCEN's 2019 guidance (FIN-2019-G001) on DApps makes it important that no IDAO contract or Steward has independent control of funds.
- **Arbitration.** Clauses are generally enforceable under the Federal Arbitration Act (9 U.S.C. §1 et seq.) when they are in a signed contract between the wrapper and the Contractor. Disputes between the IDAO and its own voters are better handled by the internal Dispute Module plus the operating agreement.

**Design rule.**
- Custody and KYC are unchanged (U.5.12(c), U.21.2).
- Arbitration is placed in Contractor contracts only (U.5.14(c)).

**Risk:** Low–Medium.

**Matters to confirm.**
- confirm that the custodian-release model avoids MSB status for IDAOs and Stewards
- review the template Contractor contract, including the arbitration and bond clauses

### Residual legal risks (IDAO model, summary)
1. **Voter liability** is not fully removed by a wrapper (I1).
2. **The §201(b) and §666 third-party-benefit theory** is reduced but not eliminated (I3).
3. **State commercial-bribery and conflict enforcement** is hard to police under ZK privacy (I4).
4. **Public-works and prevailing-wage rules, and gift acceptance** when assets go to public bodies (I5).
5. **Cost and complexity** of forming one wrapper per token, and the tax status of each wrapper (I2).
6. **Operational dependence on the custodian.** If the custodian exits, releases halt, so a backup custodian should be named.

---

## J. Identity & Enrollment (Appendix F-R)

**Design summary:**
- In-person enrollment through plural accredited Attester networks: notaries first, then credit unions, libraries and similar.
- An original US citizenship document plus district residency proof. Nothing is retained.
- Only ZK proofs, a device nullifier and a threshold-OPRF document nullifier are kept on-chain.
- No SSN.
- Age from the document date of birth, with a review flag at 110 and above.
- 2-of-3 death oracles.
- Device-bound heartbeats that pause voting and staking, never funds.
- Freeholder juries as appeal only.

### J1. Notaries as Attesters

**Answer.**
- **Regulation.** Notaries are commissioned and regulated under each state's law. Many states have adopted versions of the Revised Uniform Law on Notarial Acts (RULONA) **[verify adoption by pilot state]**.
- **Journals.** A number of states **require a journal** of notarial acts recording the type of identification relied on. California additionally requires a thumbprint in the journal for certain real-property documents (Cal. Gov. Code §8206 **[verify current text]**).
- **The conflict.** If enrollment is a **notarial act**, such as an acknowledgment or a jurat on the applicant's declaration, the notary's statutory journal duties likely override the Republic's "keep no copies" rule, at least for the information the statute requires.
- **The alternative.** If enrollment is a **non-notarial service** performed by a person who happens to be a notary, journal duties generally don't apply. The notary must then not use their seal or title in a way that implies an official act.
- **Other rules:**
  - Many states restrict notaries from certifying copies of vital records such as birth certificates. The design certifies no copies, so this is avoided.
  - Some states restrict notaries from advertising in ways connected with immigration services, for example rules on "notario" advertising **[state-specific; verify]**. Enrollment materials must avoid implying immigration-law services.

**Design rule.**
- §F-R.4(c) and §F-R.5(h) reserve the notarial vs. non-notarial choice to counsel, state by state.
- The default is **non-notarial enrollment** with no seal.
- The Enrollment Event Log contains no applicant data, and a notarial journal is kept only where enrollment is notarial and state law requires it.

**Risk:** Medium.

**Matters to confirm.**
- a pilot-state notary memo: journal content, whether a non-notarial "identity verification service" is permitted, use of the title, and fee rules
- whether a sworn declaration (jurat) is worth the journal trade-off, since it adds perjury exposure (J6)

### J2. Access and disparate impact (voter-ID analogs)

**Answer.**
- **Constitutional doctrine doesn't apply directly.** Voter-ID and proof-of-citizenship laws are tested against constitutional and statutory voting protections that bind **governments**:
  - *Crawford v. Marion County Election Board*, 553 U.S. 181 (2008) upheld Indiana's photo-ID law on its record.
  - *Arizona v. Inter Tribal Council of Arizona, Inc.*, 570 U.S. 1 (2013) held that the NVRA preempted Arizona's added documentary-proof requirement for the federal form.
  - *Fish v. Schwab*, 957 F.3d 1105 (10th Cir. 2020) affirmed that Kansas's documentary-proof requirement violated the NVRA and the Constitution as applied **[verify holding scope]**.
  
  The Republic is private and not an election authority, so these doctrines don't bind it.
- **The practical burden is real.** Survey research has estimated that roughly **9% of voting-age citizens (about 21 million)** lack ready access to documentary proof of citizenship: Brennan Center / University of Maryland, 2024 **[verify figure and source]**. The burden falls more heavily on some groups, for example married women whose current names differ from their birth certificates, and lower-income Freeholders, given passport and certified-copy fees.
- **Accessibility law.** Whether ADA Title III reaches websites and apps of private entities without a physical place of public accommodation is unsettled across circuits **[verify current state]**. Physical enrollment sites hosted by libraries and credit unions are subject to the ADA.

**Design rule.** In §F-R.4(f), §F-R.5(b)–(c) and §F-R.20(b):
- free enrollment
- accepting expired passports and name-linking documents
- shelter and care-facility residency letters
- mobile and home-visit Attesters
- accessible devices
- published access metrics by region

A "document-help" fund from the Treasury to cover certified-copy fees for applicants who need them.

**Risk:** Medium legal; High for legitimacy if access is not addressed.

**Matters to confirm.** ADA obligations for the wallet app and enrollment sites, and whether any state public-accommodation law reaches the Republic's services.

### J3. Citizenship-only access to contract-like features

**Answer.**
- **§1981.** 42 U.S.C. §1981 guarantees "all persons" the same right "to make and enforce contracts … as is enjoyed by white citizens." Circuits are **split** on whether it reaches **private** alienage discrimination:
  - The Second Circuit held it does: *Anderson v. Conboy*, 156 F.3d 167 (2d Cir. 1998).
  - The en banc Fifth Circuit held it does not: *Bhandari v. First National Bank of Commerce*, 829 F.2d 1343 (5th Cir. 1987).
  - **[verify both and any later developments]**
- **State law.** Some state civil-rights statutes protect citizenship or immigration status in business establishments. California's Unruh Civil Rights Act was amended to include citizenship, primary language and immigration status **[verify]**.
- **Governance vs. economics.** Limiting **governance participation** (voting, mandate signals) to Freeholders is likely the most defensible piece, especially for an association with an expressive civic purpose. Limiting **economic** features (staking, IDAO contracting) to Freeholders is more exposed.
- **Cross-reference.** The Republic's foreign-money rules (Appendix U §U.21.3) already use custodian KYC for value-bearing stakes.

**Design rule.**
- Citizenship remains the condition for *Freeholder* status and for governance.
- **Open question:** whether lawfully present non-citizen residents may make **non-governance** stakes (LF-1 or LF-5 money only), excluded from mandate counts, juries and IDAO votes. This question forms part of the securities and stake-structure review of Appendix U.

**Risk:** Medium.

**Matters to confirm.** a §1981 and state civil-rights analysis of citizenship-gated contract features in the pilot state.

### J4. Death-record oracle data access

**Answer.**
- **SSA Death Master File.** Access to the full DMF is restricted. Under §203 of the Bipartisan Budget Act of 2013, NTIS runs the **Limited Access DMF** certification program (15 C.F.R. Part 1110), and non-certified persons may receive a record only after a delay of about 3 years. Since Nov 2011, the publicly released DMF has excluded many state-reported deaths **[verify]**, which limits its completeness.
- **State fact-of-death data.** This is available through NAPHSIS's **EVVE Fact of Death** service, but its user eligibility is restricted **[verify whether a private nonprofit could qualify, or must partner with a government user]**.
- **Commercial obituary and funeral data.** Available but incomplete. If it comes from a consumer reporting agency, FCRA permissible-purpose rules may restrict uses not tied to credit, employment, insurance or similar purposes **[verify]**.
- **Blinded matching.** PSI/OPRF-blinded queries require the oracle operator to run that protocol over the source data. Data owners may prohibit it, or may require the operator to hold the data in the clear under contract.

**Design rule.**
- §F-R.13 depends on data agreements with the oracle sources.
- The 2-of-3 rule needs three sources that are actually obtainable.
- The liveness heartbeat remains the first-line control.

**Risk:** Medium–High (operational).

**Matters to confirm.**
- LADMF certification eligibility for the Operating Entity or an oracle partner
- EVVE eligibility
- data-use terms permitting privacy-preserving matching

### J5. Privacy and biometric law; SSN; library and credit-union duties

**Answer.**
- **Biometrics.** Illinois BIPA (740 ILCS 14) regulates private entities that "collect, capture … or otherwise obtain" biometric identifiers. Processing that stays entirely on the user's device, with no access by the entity, is a strong mitigation. Courts have not uniformly resolved on-device scenarios **[verify]**. Texas (Bus. & Com. Code §503.001) and Washington (RCW 19.375) have narrower statutes. An Attester's visual comparison of a face to a document photo is not a biometric "scan".
- **SSN.** Many states restrict collection, display and use of SSNs. Ephemeral, applicant-initiated input into a keyed query is designed to fall outside "collection and storage", but this should be checked **[state-specific]**.
- **Libraries.** Almost all states have **library-records confidentiality** statutes **[verify count]**. Library-hosted enrollment must keep Republic activity out of patron records.
- **Credit unions.** They remain bound by federal financial-privacy rules for their members' data. Enrollment must be kept separate from account records.
- **GDPR** does not apply to a US-only enrollment.

**Design rule.**
- §F-R.18 (retention table, no transfer of biometrics, keyed SSN query).
- AAN accreditation includes an institutional data-separation requirement (§F-R.4(b), "privacy" training).

**Risk:** Low–Medium.

**Matters to confirm.** BIPA treatment of on-device liveness; pilot-state SSN statute; library-confidentiality compliance memo for library AANs.

### J6. Deterring applicant fraud

**Answer.**
- **Federal statutes** penalize, among other things:
  - willfully and falsely claiming to be a US citizen: 18 U.S.C. §911 **[verify its reach to statements made to private parties]**
  - forging or falsely using a passport: 18 U.S.C. §1543
  - producing, transferring or possessing false identification documents in specified circumstances: 18 U.S.C. §1028
- **State perjury law** applies only to sworn statements, for example a notarial jurat.
- Warnings should be **accurate and non-threatening**, and the Republic must not suggest it is a law-enforcement or immigration body.

**Design rule.** §F-R.17(e) (revocation and referral "as the law permits"); §F-R.5(h) (sworn vs. unsworn declaration reserved to counsel).

**Risk:** Low.

**Matters to confirm.** warning text, and whether a jurat is advisable.

### J7. Credit unions and public libraries as Attesters

**Answer.**
- **Credit unions.** Federal credit unions act under the Federal Credit Union Act and NCUA "incidental powers" rules (12 C.F.R. Part 721 **[verify]**). Notary and identity-related member services are common, but serving non-members, and fee arrangements, need confirmation.
- **Public libraries** are government bodies. They must avoid partisan political activity, and state constitutions and laws often bar using public resources for political campaigns or making "gifts of public funds" **[state-specific]**. The Republic's non-electoral posture (LA-A1) helps.
- **Viewpoint neutrality.** A library offering space to one civic platform may have to offer comparable access to others.

**Design rule.**
- AAN accreditation requires the institution's own counsel sign-off.
- Enrollment is offered as a neutral civic service.
- The Republic doesn't fund any library or credit-union activity beyond the flat per-enrollment fee.

**Risk:** Medium.

**Matters to confirm.** NCUA incidental-powers fit, and pilot-state public-library rules.

### J8. Confusion with official voter registration

**Answer.** State laws prohibit deceptive election-related communications, and some prohibit impersonating election officials **[state-specific]**. Republic enrollment is not voter registration.

**Design rule.** §F-R.20(e) requires prominent disclaimers ("not voter registration; no legal status conferred") and avoids official-looking seals at enrollment.

**Risk:** Low.

**Matters to confirm.** disclaimer text review.

---

## K. Civic Signal (Appendix CS)

**Design summary:**
- Verified members cast private shadow votes in real ballot races, one person, one vote, district-accurate.
- Re-voting is allowed until close, with receipt-freeness.
- Ballots are threshold-sealed until Official Close.
- Results are weighted **only by district and a ZK-proven age band**, against public Census data and official turnout.
  - Raw results are always published alongside.
  - Intervals are built on total error.
  - Thresholds are widened, with a calibration period.
  - The Signal is disclosed as a member signal, not a representative poll.
  - **No self-reported or demographic data is collected by default.** A later revision adds a District Toggle, OFF by default, with strict guardrails (Appendix CS §CS.8A).
- Variance is published neutrally after certification, with lawful-channel letters only for "Significant" variance.
- The Republic is banned from making fraud claims.
- No candidate or official access to data.

### K1. Early release of results; exit-poll rules

**Answer.**
- **Exit-poll restrictions.** State laws restricting exit polling have repeatedly been struck down as First Amendment violations. In *Daily Herald Co. v. Munro*, 838 F.2d 380 (9th Cir. 1988), the court invalidated Washington's 300-foot exit-poll ban. Other states saw similar outcomes, for example *CBS Inc. v. Smith*, 681 F. Supp. 794 (S.D. Fla. 1988) **[verify]**.
- **Buffer zones.** Narrow campaign-free buffer zones at polling places were upheld in *Burson v. Freeman*, 504 U.S. 191 (1992).
- **Election-day speech.** It is strongly protected: *Mills v. Alabama*, 384 U.S. 214 (1966).
- **Network practice.** The networks' practice of not projecting a state before its polls close is a **voluntary** commitment, made after the 1980s controversies **[verify history]**. No general federal statute bars publishing poll results before close.
- **Fit to the Signal.** The Signal involves no polling-place activity and publishes nothing before close, so these rules pose little risk. Some states have statutes on election-day activity or on misleading communications (K5) that should be checked.

**Design rule.**
- Threshold sealing with no running counts (§CS.6).
- Release only after the last Official Close, including court-ordered extensions.
- Reports only after certification.

**Risk:** Low.

**Matters to confirm.** pilot-state statutes on publishing poll results or "election results" on election day, and any limits on calling a private survey a "vote" or "ballot".

### K2. FEC: poll results as contributions; coordination with the Political Arm

**Answer.**
- **Poll results as contributions.** Under 11 C.F.R. §106.4, poll results provided to a candidate or political committee, at its request or with its acceptance, are generally an in-kind contribution, valued under the rule's depreciation schedule.
  - For a corporation, a contribution to a **candidate** is prohibited (52 U.S.C. §30118).
  - A contribution to an independent-expenditure-only committee is permitted but reportable.
- **Coordination.** Sharing **nonpublic** Signal data with a Recognized Political Arm, which then communicates with candidates, risks a chain of coordination under 11 C.F.R. §109.21. The "common vendor" and "former employee" conduct standards are among the concerns **[verify subsection numbers]**. The coordination rules treat information obtained from **publicly available sources** differently **[verify scope]**.
- **Simultaneous public release** to everyone is the clean path.

**Design rule.**
- §CS.14(a): no raw or pre-release data to candidates, campaigns, officials or Arms.
- §CS.15(c): Arms see data only when it is public.
- Tally committee members and Panel members may not also work for any Arm or campaign during the Signal cycle (§CS.13(a)).

**Risk:** Low–Medium.

**Matters to confirm.** confirm that simultaneous public release avoids §106.4 and coordination issues. Confirm the personnel separation rules.

### K3. Defamation risk from variance reporting

**Answer.**
- **Standards.** Statements about public officials require proof of **actual malice** (*New York Times Co. v. Sullivan*, 376 U.S. 254 (1964)). Private figures, which may include rank-and-file election workers, need only show negligence for actual damages under most states' law (*Gertz v. Robert Welch, Inc.*, 418 U.S. 323 (1974)).
- **Opinion is not a shield.** Statements framed as opinion are actionable if they imply false, provable facts (*Milkovich v. Lorain Journal Co.*, 497 U.S. 1 (1990)). "Statistics show the election was stolen" implies facts.
- **Recent liabilities from election-fraud claims:**
  - Dominion's suit against Fox settled in April 2023 for about **$787.5 million**.
  - A D.C. jury in Dec 2023 awarded about **$148 million** to two Georgia election workers against Rudolph Giuliani (*Freeman v. Giuliani*, D.D.C.).
  - Voting-equipment vendors can also sue as corporations.
- **The Republic's protections.**
  - Truth, meaning accurate statistics with stated uncertainty.
  - Neutral, non-attributive language.
  - No naming of persons.
  - State **anti-SLAPP** statutes in many states may provide early dismissal and fee-shifting for speech on public issues **[state-specific]**.

**Design rule.**
- §CS.11(b): neutral language.
- §CS.11(d): an absolute ban on fraud claims by the Republic and on Arms citing the Signal as evidence of fraud.
- §CS.11(e): prompt correction.
- **Pre-publication legal review** of every Variance Report containing a "Significant" finding (§CS.11(a)).

**Risk:** Medium (High without the ban).

**Matters to confirm.** template report language, the pre-publication review protocol, anti-SLAPP coverage in the pilot state, and media-liability insurance.

### K4. Data used for weighting

**Answer.**
- **Inputs.** Weighting now uses only two kinds of public data:
  - Census Bureau public tables: ACS Freeholder voting-age population by age, and CPS Voting and Registration Supplement turnout by age.
  - official turnout totals
- **Census data** is public and may be used freely with attribution.
- **No voter files** are used, so state voter-list use restrictions are not engaged.
- **No self-reported data** is collected by default. Where a District Toggle is ON, it feeds only the secondary Extended View, and the legal duties are analyzed in K8.
- **Fit caveats** (statistical, not legal):
  - ACS district estimates have their own margins of error.
  - CPS turnout-by-age figures are state-level and self-reported by CPS respondents.
  - The methodology must carry these uncertainties into `σ_bias`.

**Design rule.** Appendix CS §CS.8(b)–(c) and §CS.4(g).

**Risk:** Low.

**Matters to confirm.** none beyond confirming Census attribution terms.

### K5. Misleading-communication laws, terminology and lobbying of election officials

**Answer.**
- **Misleading communications.** A number of states criminalize knowingly false statements about the time, place or manner of elections, or about voter eligibility **[state-specific; verify]**. A shadow "vote" that a member could mistake for an official ballot creates a confusion risk.
- **Letters to election officials.** Sending letters to state or local election officials asking them to consider audits may, in some states, fall within the definition of **executive-branch lobbying** **[state-specific]**. The federal LDA covers only covered federal officials.
- **Standing.** Requests for recounts and contests are generally available only to candidates, and sometimes to voters or committees, under state law. The Republic usually lacks standing, which is why the design stops at a request letter.

**Design rule.**
- §CS.4(e) mandatory labeling.
- §CS.11(c) letters only.
- Letters are logged toward lobbying thresholds (consistent with Appendix U §U.6.6).

**Risk:** Low–Medium.

**Matters to confirm.** the pilot state's election-communication statutes and its lobbying definitions for communications with election officials.

### K6. Privacy of political preferences

**Answer.**
- Candidate preferences are sensitive. Some US state privacy laws treat certain categories as "sensitive data", and breach-notification laws apply if data were exposed.
- The design holds no plaintext ballots after tally and links no ballots to identities.
- no race, ethnicity, sex or other demographic data is collected at all, which removes a category of sensitive data entirely. The only attribute attached to a ballot is a ZK-proven age band. It exists only inside encrypted ballots and in aggregates of 25 or more.
- **Coverage depends on entity status.** Nonprofits are exempt from some state comprehensive privacy laws but not others **[verify per state]**.

**Design rule.** §CS.14: encrypted ballots destroyed after the challenge window; key shares destroyed; differential privacy on small cells; age-band breakdowns only at district level or above with at least 25 per band; no profiling or combination with other data; §CS.4(g) no identity questions.

**Risk:** Low.

**Matters to confirm.** applicability of state privacy laws to the Operating Entity, and a breach-response plan.

### K7. Methodological credibility

**Answer.**
- **Why this matters more now.** Opt-in, non-probability samples have well-documented selection biases. Weighting on only district and age band leaves differences in partisanship, education, race and other factors **uncorrected**. The Signal is therefore, by construction, a **member signal**, not an estimate of the electorate.
- **The guidance.** The American Association for Public Opinion Research's 2013 task-force report on non-probability sampling cautions against presenting margins of error as if from probability samples. AAPOR's **Transparency Initiative** sets disclosure norms.
- **The risk.** Overstating precision would harm credibility and could support a defamation-by-implication theory (K3).
- **What the design does:**
  - a mandatory member-signal disclosure at the top of every report
  - a ban on calling the Signal a poll, projection or forecast
  - raw and weighted results side by side
  - intervals on **total error**, with a non-sampling allowance floor of at least 4 points until calibrated
  - wider thresholds (Significant needs |z| ≥ 4, at least 8 points, and the same direction in raw and weighted results)
  - two calibration Signals before any "Significant" finding
  - multiple-comparison control
  - an independent Panel re-run
- **Consequence for the design goal.** With this weighting, the Signal will rarely reach "Significant" except for very large gaps. That is the price of collecting no identity data, and it is the honest result.

**Design rule.**
- §CS.4(f), §CS.8(e)–(i), §CS.10, §CS.11(a).
- Seek AAPOR Transparency Initiative membership.

**Risk:** Medium (reputational), reduced by the disclosures.

**Matters to confirm.** review the disclosure wording for consumer-protection and defamation purposes (K3). Otherwise this is a statistical-governance item.

### K8. Sensitive-data privacy laws for the District Toggle

**Answer (preliminary).**
- **California.** The **CCPA as amended by the CPRA** (Cal. Civ. Code §1798.100 et seq.) defines "sensitive personal information". It includes racial or ethnic origin, religious or philosophical beliefs, union membership, health, sex life or sexual orientation, and **[verify]** citizenship or immigration status, which was added by later amendment. Consumers get a right to limit its use (§1798.121).
  - The CCPA applies to for-profit "businesses" meeting thresholds, so a **nonprofit Operating Entity is generally outside it**. A for-profit vendor processing on the Republic's behalf could be inside it **[verify]**.
- **Other state comprehensive privacy laws** (for example Virginia, Colorado, Connecticut and others) generally:
  - define **sensitive data** to include racial or ethnic origin, religious beliefs, health diagnoses, sex life or sexual orientation, and citizenship or immigration status
  - require **opt-in consent** before processing it
  - require **data-protection assessments** for processing sensitive data
- **Nonprofit coverage varies.** Colorado's law is generally understood to reach nonprofits that meet its thresholds, and several newer laws (for example Oregon, Delaware, New Jersey, Minnesota) cover nonprofits in some form **[verify each, including effective dates and thresholds]**. Applicability also depends on volume thresholds, often 100,000 or more consumers, which the Republic may or may not meet in a given state.
- **How the design limits exposure:**
  - Data stays on the device.
  - It is released only inside encrypted ballots and as aggregates of at least 25.
  - It is never linked to identity.
  - It is deleted when the Toggle turns OFF.
  
  This supports an argument that the Republic processes only **de-identified or aggregate** data. Many state laws exempt de-identified data if the controller publicly commits not to re-identify it and binds recipients contractually **[verify per state]**. **However**, the decrypted per-ballot fields inside the tally process may still count as processing of sensitive data, even briefly. Counsel should assume the opt-in and assessment rules apply.
- **Retention tied to the election-synced review.** Most state laws require purpose specification, data minimization and retention limited to what is reasonably necessary. Because a Toggle may now last indefinitely (it continues while results stay outside the margin, or after a two-thirds extension):
  - the **consent screen must disclose** that retention lasts until a simple-majority OFF vote or an automatic shut-off after an election review, and may continue across election cycles
  - the member's own withdrawal right and on-device deletion must remain available at all times
  - Members are asked to **re-confirm consent after each review in which the Toggle continues**, and answers of members who don't re-confirm are deleted on their device. This is a conservative reading of minimization and periodic-consent expectations **[verify whether any state requires it]**.
- **Washington's My Health My Data Act** and similar health-data laws would apply if any health-related category were added. The never-permitted list excludes health for this reason.
- **No federal bar.** No federal statute prohibits a private survey from asking race or ethnicity. Using such data for statistical weighting is standard practice. The federal statistical standards for race and ethnicity categories were revised by OMB in 2024 (SPD 15).
- **Anti-discrimination.** The never-used-for-eligibility, scoring, staking and payouts rule (CS.8A(e)(6)) keeps the data out of any decision about a member. That avoids discrimination theories tied to those functions.

**Design rule.**
- §CS.8A(e): opt-in per member, skippable, on-device, aggregate-only, no linkage, no other use, no sharing.
- §CS.8A(g)–(h): deletion on OFF (including automatic shut-off after an election review, §CS.8A(j)) and on withdrawal; consent disclosure of review-based retention.
- §CS.8A(d): a closed category list excluding health, religion, sexual orientation and gender identity, immigration status and political affiliation.
- §CS.8A(i) and §CS.17(f): a **recorded state privacy review before any Toggle can turn ON**, including any required data-protection assessment and a public de-identification commitment.

**Risk:** Medium, if a Toggle is ON in a covered state. None while OFF.

**Matters to confirm.**
- whether the Operating Entity and the tally process are "controllers" processing sensitive data under each relevant state law, given nonprofit status and thresholds
- consent-screen wording
- data-protection assessment template
- de-identification commitment language
- whether including sex or gender categories triggers any additional state rules

---

## L. Public Office Accounts & Championing

**Design summary:**
- Officials and candidates are the only named, scored accounts. They are onboarded separately: a Tier 4 identity check, an Office Oracle check of filings or oath, official-channel confirmation, and consent to public naming.
- Championing is a signed, value-free, non-transferable public pledge on an Idea Token. It unlocks nothing and does not affect rank or money.
- Progress posts are verified against public records, and an Oracle also records votes automatically.
- Pledge statuses are mechanically defined (Pledged, Acting, Enacted, Stalled, Broken, Abandoned, Ended), with a right of reply.
- Guardrails:
  - officeholders can't stake, fund, draft or edit any token, and champions can't for tokens they champion
  - no Freeholder data and no outreach on the platform (outreach only via the Arm)
  - equal access and neutrality
  - no blocking
  - capacity tags
- Named staff delegates have role-based permissions, the principal is accountable, and every action goes into a public Audit Log. Staffers keep their Freeholder anonymity.

### L1. Is a Championing badge or a scorecard a "thing of value" under 18 U.S.C. §201?

**Answer.**
- **"Anything of value" is read broadly** and can include intangibles. Courts have treated things like a promise of future employment, loans and other non-cash benefits as things of value, measured by the subjective value to the recipient **[verify specific cases for the pilot circuit]**. Political support itself can matter in bribery and extortion analysis: campaign contributions are things of value, though they require an *explicit* quid pro quo (*McCormick v. United States*, 500 U.S. 257 (1991)).
- **So the defense is not that the badge is worthless.** It is that **nothing is given in exchange for an official act**:
  - The badge is merely the Republic's **record of the official's own unilateral public statement**. The official makes the pledge; the Republic confers nothing for it.
  - **No value flows to the official**, and championing triggers no funds or flows (U.14A.4(d)).
  - **Accountability records are produced the same way whatever position the official takes.** A Broken pledge is recorded just as faithfully as a kept one. There is no "if you vote X, you get Y".
  - This mirrors the **long-standing practice of interest groups publishing vote ratings and scorecards**, which has not been treated as bribery absent a quid pro quo **[general practice; no single case cited]**.
  - *Sun-Diamond* (526 U.S. 398 (1999)) requires a link to a specific official act for a gratuity, and the Republic provides no gratuity at all.
- **Residual concern.** A scheme where a third party offers something to officials *because* they champion a token. U.15.5 and U.14A.7(d) prohibit this.

**Design rule.**
- U.14A.4(b) and (d): no value, no unlocks, not an input to rank or flows.
- U.14A.7(d): no payments.
- U.15.1: covers "Championing" expressly.

**Risk:** Low.

**Matters to confirm.** confirm the analysis, including under §666 and state law for state and local officials. Include championing in the formal §201(b) opinion (B1).

### L2. In-kind contributions: is a POA a valuable service to candidates?

**Answer.**
- **The risk.** A contribution includes "anything of value" given to influence a federal election (52 U.S.C. §30101(8)(A); 11 C.F.R. §100.52(d)). Corporations, including nonprofit corporations, may not contribute to candidates (52 U.S.C. §30118). A free profile, publishing tools and an audience could be valuable services.
- **Recognized safe patterns depend on nonpartisanship and equal access:**
  - **Candidate debates.** 11 C.F.R. §110.13 and §114.4(f) permit 501(c)(3) and (c)(4) organizations that don't endorse candidates to stage debates using pre-established, objective criteria.
  - **Voter guides and candidate questionnaires.** 11 C.F.R. §114.4(c)(5) permits corporations to distribute voter guides, including candidates' positions, under conditions on non-coordination, equal treatment and no electioneering message **[verify current conditions]**.
  - **Free services to all campaigns.** The FEC has approved them where offered on non-partisan, pre-established terms in the ordinary course. Examples: **AO 2018-11 (Microsoft)**, for enhanced account security at no extra charge for election-sensitive customers, and **AO 2019-12 (Defending Digital Campaigns)**, for a nonprofit providing free or reduced-cost cybersecurity to campaigns on a non-partisan basis **[verify details]**.
- **Tax-exempt status.**
  - For a **501(c)(4)**, campaign intervention is allowed but may not be the primary activity, and may trigger §527(f) tax.
  - The IRS's situations for (c)(3)s in **Rev. Rul. 2007-41** (candidate forums, appearances, issue advocacy) are a useful benchmark for neutrality.
- **What the design does:**
  - identical, free POAs for **every** qualified candidate for an office
  - no featured placement, ordering random or alphabetical
  - no bespoke services, no fundraising or volunteer tools, no donate links, no contact lists, no Freeholder data
  - no endorsement by the Republic
  - outreach only through the separately regulated Arm

  This keeps the POA close to the voter-guide and candidate-forum model.
- **Residual concern.** Tools that let a candidate *publish to an audience* look more like a service than a static voter guide.

**Design rule.**
- U.14A.7(b), (c) and (e).
- F-R.24.2: eligibility tied to official qualification, giving objective criteria.
- Before launch, the Operating Entity publishes a written **Equal Access Policy** covering identical features, response-time standards and neutral ordering. It may consider asking the FEC for an advisory opinion.

**Risk:** Medium.

**Matters to confirm.**
- whether POAs fit §114.4(c)(5) voter-guide rules or need an advisory opinion
- state campaign-finance analogs for state and local candidates
- (c)(4) treatment

### L3. Defamation in scoring

**Answer.**
- **Standards.** Officials and candidates are public figures. Defamation requires **actual malice** (*New York Times Co. v. Sullivan*, 376 U.S. 254 (1964)), and that standard applies to candidates (*Monitor Patriot Co. v. Roy*, 401 U.S. 265 (1971)).
- **Labels can imply facts.** Labels such as "Broken" or "Abandoned" can be actionable if they imply false facts (*Milkovich*, 497 U.S. 1 (1990)).
- **Defenses:**
  - mechanical, published definitions
  - links to source records
  - automatic recording of public votes
  - right of reply shown with each label
  - jury dispute process
  - prompt corrections
- **Highest risk.** "Broken" based on a contested Match Review finding that a measure matches the token. Disclosing the match determination, and the official's reply, is important.

**Design rule.**
- U.14A.6(a)–(d): definitions beside labels, source links, replies, corrections, no adjectives.
- "Broken" is applied only after the Match Review determination is final, and the label links to it.

**Risk:** Low–Medium.

**Matters to confirm.** review the label definitions and display; anti-SLAPP coverage; media-liability insurance (see K3).

### L4. Public-figure privacy, official accounts and blocking

**Answer.**
- **Public role vs private life.** Officials' public acts and statements are matters of public concern, so privacy torts (public disclosure of private facts, false light) have little application to public-record data. Personal information is different:
  - Many states, and federal law for federal judges, restrict publishing certain officials' **home addresses** and personal details. Examples: New Jersey's "Daniel's Law" (2020) and the federal Daniel Anderl Judicial Security and Privacy Act (2022) **[verify scope]**.
  - Several states have laws against "doxxing" public officials **[state-specific]**.
- **Official accounts and blocking.** When officials use accounts for official business, blocking critics may be **state action** subject to the First Amendment: *Lindke v. Freed*, 601 U.S. 187 (2024); *O'Connor-Ratcliff v. Garnier*, 601 U.S. 205 (2024). Because POAs cannot block or hide Freeholder questions (U.14A.7(f)), officials are not put in that position. Moderation by the Republic's neutral rules is private-platform moderation.
- **Staff delegates' names.** They are published with consent. Legislative staff names are often public already, but publication raises harassment risk.

**Design rule.**
- F-R.24.4: no home address, family, personal contacts, DOB, ID numbers or images.
- U.14A.7(f): no blocking.
- F-R.24.9: post-archive minimization of delegate names (not yet confirmed).
- A security escalation path for delegates facing harassment.

**Risk:** Low–Medium.

**Matters to confirm.** state address-confidentiality laws for officials and staff, and moderation-policy review.

### L5. Judicial candidates, appointed officials and federal employees

**Answer.**
- **Judicial candidates.** Most state codes of judicial conduct, based on the ABA Model Code (Rule 4.1(A)(13)), bar judges and judicial candidates from making **pledges, promises or commitments** inconsistent with impartial performance on cases or issues likely to come before the court. *Republican Party of Minnesota v. White*, 536 U.S. 765 (2002) struck down an "announce" clause, but pledge-and-promise clauses generally remain **[verify per state]**. Championing is a pledge, so excluding judicial officers and candidates protects them.
- **Federal employees.** Executive-branch employees are subject to the Hatch Act (5 U.S.C. §§7321–7326), which limits their political activity. Executive staff acting as delegates for a candidate could face issues.
- **Prosecutors and other officials** may have their own ethics rules.

**Design rule.**
- F-R.24.2(c): judges, judicial candidates and appointed officials are excluded at launch.
- Delegates must attest that their delegate role is consistent with any Hatch Act or employer rules that apply to them.

**Risk:** Low (with the exclusions).

**Matters to confirm.** confirm the exclusions; review the Hatch Act for executive staff serving as delegates.

### L6. Official resources vs campaign activity (staff posting)

**Answer.**
- **Congress.** Members' official resources, including official staff time, may not be used for campaign purposes under House and Senate rules and ethics guidance (for example, the House Ethics Manual).
- **States.** Most states have analogous "use of public resources" prohibitions.
- **The risk.** Pledges and progress posts can be **official** (reporting legislative work) or **campaign** (persuading voters). If official staff post campaign content on a POA, the official risks a violation.

**Design rule.**
- U.14A.7(g) and F-R.24.6(g): every post is tagged Official or Campaign.
- Official staff may post only Official content, and campaign staff only Campaign content, unless the principal's recorded policy says otherwise.
- The Audit Log makes this reviewable.
- Candidates who are not officeholders post only in Campaign capacity.

**Risk:** Low–Medium (the risk falls mainly on the official, not the Republic).

**Matters to confirm.** confirm the House, Senate and pilot-state rules on official-capacity use of third-party platforms, and on franking or mass-communication rules if official posts reach large audiences **[verify whether franking or "mass communication" rules could apply]**.

### L7. Verification and record-keeping for POAs and delegates

**Answer.**
- Keeping only the type of ID inspected, filing references and Attester IDs fits data-minimization principles.
- Publishing names and public-role data is consistent with the consent obtained.
- Restricted DUN sets let the Republic enforce bans on staking, funding and drafting against officials' and staffers' anonymous Freeholder accounts without de-anonymizing them. That supports both anti-corruption and privacy goals.
- If a state privacy law applies (K8), the POA program would need notice and possibly a data-protection assessment, but the data is public-role and consented.

**Design rule.** F-R.24.3–F-R.24.9.

**Risk:** Low.

**Matters to confirm.** confirm retention periods and the consent text.

---

## M. Founding structure: sealed Stewards, nominee directors, entities

**Design summary** (`semantic-republic-founding-provisions.md`):
- Twelve pseudonymous **Founding Stewards** in four triads (each with one vote and no veto) direct a **private directed trust** in WY, SD or NV.
- The trust is sole member of a **nonprofit operator seeking 501(c)(4) status**, whose board of record is made up of **professional nominee directors**.
- Steward identities are held only by the trustee. Counsel has access only through the trustee, on a logged need.
- A separate **501(c)(3) Civic Partner** handles education, LF-5 and IDAO wrappers.
- An **independent PAC/IE committee** receives no Republic funds.
- The Charter bans unmasking, requires genuine arrangements and truthful filings, and states plainly that lawful process can compel disclosure.

### M1. Are nominee directors legitimate, and what duties do they owe?

**Answer.**
- **Board of record.** Using professional or corporate-services directors is lawful in the U.S. Nothing generally forbids a nonprofit's member from appointing a professional director.
- **Duties can't be delegated.** Under state nonprofit law, each director personally owes **duties of care, loyalty and (for charitable assets) obedience to purpose**. Examples are the RMNCA-based statutes and Delaware and Wyoming nonprofit law **[verify for the chosen state]**.
  - A director who simply rubber-stamps instructions from undisclosed principals risks breaching the duty of care, through abdication.
  - That director can be personally liable, and can be removed by a court or the state attorney general (strongest for 501(c)(3) assets).
- **Hidden controllers can be treated as fiduciaries.** Persons who actually control an entity from behind the board may themselves be treated as owing fiduciary duties, or as **"disqualified persons"** for excess-benefit purposes (§4958 applies to both (c)(3) and (c)(4)). §4958 reaches anyone "in a position to exercise substantial influence."
- **Directed trusts.** These are recognized in South Dakota, Wyoming and Nevada, and their statutes generally make the directing party (here, the Stewards acting by resolution) a **fiduciary** for the powers it holds, unless the instrument provides otherwise **[verify per state: SD's directed-trust statute; WY and NV equivalents]**.
- **Upshot.** The structure is lawful if it is **genuine**:
  - The nominees exercise real judgment and refuse unlawful instructions.
  - The Stewards accept fiduciary status.
  - The trust's powers are used as written.

  The structure becomes risky if it is a façade.

**Design rule.**
- FP.7.3(a): nominees are real fiduciaries, must refuse unlawful or out-of-scope instructions, and refusals are recorded on the Open Record.
- FP.6.4(f) and FP.8.4: no self-dealing, and related-party disclosure.
- **Recommended:** the trust instrument names the Stewards as fiduciary directing parties, and D&O insurance covers nominees and Stewards.

**Risk:** Medium.

**Matters to confirm.**
- choice of state for the trust and the operator
- the directed-trust statute and fiduciary allocation
- the nominee engagement terms (indemnity, a refusal right, information rights)
- whether any state treats undisclosed controllers as de facto directors

### M2. Form 990: Part VII officers, Part VI governance, Schedule L

**Answer.**
- **Public returns.** Form 990 is publicly available (IRC §6104(b) and (d)).
- **Part VII** lists current **officers, directors, trustees and key employees**, plus the highest-compensated employees above the thresholds.
  - The instructions treat as officers the persons with **ultimate responsibility** for implementing decisions or managing finances (top management and top financial officials), **regardless of title** **[verify current instructions]**.
  - **If a Steward in fact functions as CEO or CFO, that Steward must be listed by name.** Sealing works only if Stewards act purely through the member and trust role, and paid management is carried out by named staff or the nominee officers.
- **Part VI:**
  - line 7a asks whether any persons had the power to elect or appoint governing-body members
  - line 7b asks whether any persons' approval was required for governing-body decisions

  The Founding Trust's member rights must be disclosed there, with an explanation in Schedule O. That discloses the *trust*. Whether the trust's directing parties must be named is unclear, and generally they are not required **[verify]**.
- **Schedule L** (transactions with interested persons) can require **names** of interested persons, including officers, directors, key employees, substantial contributors, family members and controlled entities, for:
  - excess-benefit transactions
  - loans
  - grants
  - business transactions above thresholds

  *No such transactions with Stewards means nothing to list.*
- **Donors.** Schedule B donor names are not publicly disclosed for (c)(3) and (c)(4) organizations. Since the 2020 final regulations (T.D. 9898), (c)(4)s need not report donor names and addresses to the IRS at all, though they must keep them on file **[verify]**.
- **Perjury exposure.** An officer signs the return under penalties of perjury. A materially false Part VII or Part VI exposes the signer to perjury (IRC §7206) and the organization to penalties.

**Design rule.**
- FP.7.3(b) truthful filings and FP.7.6 fallback: a Steward either genuinely holds a non-officer role or accepts naming.
- FP.6.4(f): no Steward compensation or related transactions, so Schedule L stays empty.
- **Recommended:** named, salaried executive staff (an Executive Director and a Treasurer) hold the officer roles.

**Risk:** Medium. The main danger is inaccurate filings if roles drift.

**Matters to confirm.**
- officer status under the Part VII instructions, given the actual workflow
- the Part VI 7a/7b and Schedule O wording
- Schedule L screening

### M3. Corporate Transparency Act / BOI, and bank and custodian KYC

**Answer.**
- **CTA.** The Corporate Transparency Act (31 U.S.C. §5336) originally required most U.S. entities to report beneficial owners to FinCEN.
  - **Narrowed in 2025.** In March 2025, FinCEN issued an interim final rule that **exempts domestic reporting companies and U.S. persons from BOI reporting**, leaving only certain foreign reporting companies covered **[verify current status; litigation and final rulemaking could change this]**.
  - **Separate exemption.** Organizations described in §501(c) and exempt under §501(a) were exempt in any case (§5336(a)(11)(B)(xix)). That includes an organization *pending* recognition **[verify the treatment of a (c)(4) that has only filed Form 8976]**.
  - Trusts not formed by a state filing are generally not reporting companies.
  - **So the CTA is unlikely to force disclosure now, but that could change.**
- **Bank and custodian KYC is the real limit.**
  - The FinCEN Customer Due Diligence rule (31 C.F.R. §1010.230) requires banks to identify, for legal-entity customers, **one individual with significant responsibility to control** the entity. Nonprofits are subject only to this control prong.
  - Signers on accounts are identified too.
  - The licensed custodian applies similar programs.
  - **Whoever really controls the accounts will be identified to the bank or custodian.** That should be a named officer or nominee who genuinely holds that control.
  - Pseudonymous signing works for the Republic's *protocol* actions. It does not work for bank mandates.

**Design rule.**
- FP.7.5 states this limit plainly.
- Account control sits with named officers or nominees under FP.7.3(b), never with a pseudonymous Steward key.

**Risk:**
- CTA: Low (as of now).
- KYC: not a legal risk but a **certain disclosure** of the controllers to the bank or custodian.

**Matters to confirm.** confirm current CTA/BOI status at formation; design the bank-mandate and custodian control-person roles.

### M4. State charity registration and state filings

**Answer.**
- **Charitable solicitation registration.** About 40 states require registration before soliciting contributions **[verify count]**.
  - It always applies to (c)(3)s.
  - Some states also cover (c)(4)s or "charitable" purposes broadly.
- **Officer names.** Registration forms and annual reports commonly require **officer and director names** (often with addresses), and are public.
- **Corporate annual reports.** State nonprofit-corporation annual reports list directors and/or officers. Here, these are the nominees.
- **Multi-state solicitation.** Online solicitation can trigger registration in states with donors, under the Charleston Principles (non-binding guidance) **[verify the state approach]**.

**Design rule.**
- FP.8.5 registration duty, using the nominee and named-staff structure from M1 and M2.
- A solicitation-compliance vendor is engaged before any public fundraising.

**Risk:** Low–Medium (administrative).

**Matters to confirm.** a state-by-state registration map for both entities; whether directing-party disclosure is required anywhere.

### M5. How strong is the seal against compelled disclosure?

**Answer.**
- **Courts and agencies.** Grand-jury subpoenas, civil discovery, IRS and state-AG examinations, and FEC or state election-agency investigations can all compel the trustee or counsel to identify Stewards.
  - Attorney-client privilege protects *communications*, **not** generally a client's identity. Narrow exceptions exist **[verify]**.
  - A trustee has no privilege.
- **First Amendment protection.** *NAACP v. Alabama ex rel. Patterson*, 357 U.S. 449 (1958) and *Americans for Prosperity Foundation v. Bonta*, 594 U.S. 595 (2021) protect associational privacy against compelled disclosure absent narrow tailoring. *McIntyre v. Ohio Elections Commission*, 514 U.S. 334 (1995) protects anonymous political speech.
  - These arguments are real but **case-specific**.
  - They are weakest where there is evidence of wrongdoing, or where electioneering disclosure laws apply (*Citizens United* upheld disclosure).
- **The ban on unmasking** binds participants by contract and Charter. It cannot bind courts, governments or the press.

**Design rule.**
- FP.7.4(c) carve-outs and the FP.7.5 plain statement of limits.
- Notice to the affected Steward where the law allows.
- The Arm stays fully outside sealing (FP.8.3(d)).

**Risk:** Medium. Expect disclosure in any serious dispute.

**Matters to confirm.** a litigation-response protocol, the trustee's and counsel's disclosure policies, and the attorney-client privilege position on client identity.

### M6. Fork asset transfers and the nonprofit asset lock

**Answer.**
- **No inurement.** A (c)(4) may not let its net earnings inure to any private shareholder or individual (§501(c)(4)(B)). §4958 excess-benefit rules apply. A (c)(3)'s assets are dedicated to charitable purposes.
- **What a transfer to a fork requires.** A grant to a fork is possible only to an organization that will use the funds for the transferor's exempt purposes, typically another exempt organization with similar purposes.
  - It needs board approval and fair documentation.
  - For a (c)(3), assets must stay charitable.
- **What cannot happen.** Per-Freeholder distributions are not possible.

**Design rule.**
- Treasury and commons stay with the line that holds continuity: the continuing Charter, or a Conformant Fork that prevails in a Continuity Vote (FA.7.3–FA.7.4). Assets are not distributed among lines and never per Freeholder.
- Where a Conformant Fork prevails, the directed trust directs the existing entities to serve it. Assets stay in their entities and move only as their governing documents and the law permit. Counsel should confirm that a change in the governing direction of a (c)(4) and a (c)(3) on a Freeholder vote is consistent with their exempt purposes, articles and any state-AG notice duties **[verify]**.
- Non-Conformant Forks receive no treasury assets (FA.7.5(d)).
- Stakers' own principal moves only by their own withdrawal.

**Risk:** Medium (a contested Continuity Vote could produce litigation over control of the entities).

**Matters to confirm.** the continuity mechanics in the trust instrument and the entities' governing documents, and any state-AG notice.

### M7. Relationships among the entities

**Answer.**
- **(c)(3) and (c)(4) affiliates are common and lawful.**
  - Affiliates may share some board members.
  - The (c)(3) may not subsidize the (c)(4)'s lobbying or political activity.
  - Shared costs are allocated at fair value.
  - The (c)(3) may not intervene in campaigns at all.
- **The Arm stays independent.** If the operator "establishes, finances, maintains or controls" a political committee, the committee becomes a **connected/separate segregated fund**, subject to solicitation limits and affiliation rules (52 U.S.C. §30118(b); 11 C.F.R. §§100.5(g), 114.5). The choice of an **independent** Arm avoids this, but **independence must be real**:
  - no common control
  - no funding
  - no Steward officers
  - no coordination
- **IDAOs.** The (c)(3)'s role as sole member or wrapper of IDAOs must fit its charitable purposes (public-benefit projects). Purely private-benefit projects should use a non-charitable wrapper (LA-I1, I2).

**Design rule.**
- FP.8.2: an independent board majority, cost-sharing and no politics.
- FP.8.3: the Arm is independent, with no Steward officers.

**Risk:** Low–Medium.

**Matters to confirm.** the affiliate agreement, the IDAO charitable-purpose screen, and the FEC "establish, finance, maintain or control" factors.

### M8. Twelve-seat recruiting: confidentiality agreements, background checks, balance by orientation

**Answer.**
- **Confidentiality agreements are enforceable, with limits.**
  - Non-waivable carve-outs must be preserved:
    - **SEC Rule 21F-17** (no impeding communications with the SEC)
    - the **Defend Trade Secrets Act** whistleblower-immunity notice (18 U.S.C. §1833(b)), needed to recover exemplary damages and fees from employees and contractors
    - the **Speak Out Act** (2022), which makes pre-dispute non-disclosure clauses unenforceable for sexual-assault and harassment disputes
    - for employees, NLRA §7 rights (*McLaren Macomb*, NLRB 2023)
    - state whistleblower laws **[verify per state]**
  - An agreement that purports to bar reports to authorities is unenforceable, and also looks like the "shield for wrongdoing" that FP.7.3(c) forbids.
- **Background checks.**
  - Checks obtained through a consumer reporting agency for "employment purposes" require a standalone disclosure and written authorization under the **FCRA** (15 U.S.C. §1681b(b)), plus adverse-action notices.
  - Whether unpaid fiduciaries or contractors fall within "employment purposes" is unsettled. The FTC staff has taken broad views in the past **[verify]**. **Follow the FCRA process anyway.**
  - Some states and cities restrict criminal-history inquiries ("ban-the-box") **[verify applicability to non-employees]**.
- **Pre-contact research** should use primary public records only:
  - FEC and state campaign-finance records
  - LDA and FARA filings
  - the OFAC list
  - court records
  - licensing boards
  - Form 990s

  *Do not use data-broker profiles.* Information from a broker used to decide eligibility can make the broker a consumer reporting agency. Keep notes minimal and destroy them for candidates not selected **within 90 days**. Several state privacy laws now reach nonprofits (for example Colorado and Oregon) **[verify]**.
- **Balance by political orientation.**
  - Political affiliation is a protected category for **employment** in some jurisdictions. Examples: California Labor Code §§1101–1102 and the D.C. Human Rights Act **[verify scope]**.
  - Founding Stewards are volunteer fiduciaries, not employees. Still, the balance rule should:
    - rely on **voluntary self-declaration**
    - be used only for balance, never for exclusion on viewpoint
    - be held only by the trustee
  - Party *ties* (officer, staff, candidate or PAC roles, large donations, lobbying) are a conflict-of-interest screen tied to the Charter's non-partisanship and anti-capture principles. That is a defensible basis distinct from mere affiliation.
- **Trustee as sole identity holder.** The trustee becomes a single point of compulsion and of compromise. Mitigations:
  - a licensed trust company rather than an individual
  - encrypted register with split-key access
  - a logged access policy
  - a designated successor trustee
  - insurance

**Design rule.**
- FP.6.1B (self-declared orientation, held by the trustee)
- FP.7.2(c), (e), (f) (trustee-only register, compartmentalization, carve-outs)
- the founder-seats pipeline (public-record-only research, an FCRA-compliant check with consent, destruction of non-selected files)

**Risk:** Low–Medium.

**Matters to confirm.**
- agreement template and carve-outs
- FCRA and ban-the-box applicability
- political-affiliation law in the trustee's and the operator's states
- trustee succession and the register-security policy

---
