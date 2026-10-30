# THE SEMANTIC REPUBLIC — Appendix CS: Civic Signal Protocol
## Shadow Candidate Voting, Sealed Results & Variance Reporting

**CS.1 Purpose.** To let verified Freeholders of the Republic cast a private, district-accurate **shadow vote** in the real candidate races on their official ballot. The results are then measured against certified outcomes with sound, published statistics. Any material variance is reported neutrally and raised only through the lawful processes that already exist.

**CS.2 Immutable Principle.** *The Republic counts quietly, speaks carefully, and accuses no one.*
- A Civic Signal is a mirror held up beside the official count. It is never a substitute for that count and never a verdict upon it.
- The Republic publishes what it measured, how it measured, and how uncertain it is.
- Where the mirror and the count disagree beyond chance, the Republic asks the lawful custodians of the count to look again. It does not tell the public what they will find.

**CS.3 Definitions.**
- **Civic Signal (Signal):** the Republic's shadow vote for one official election. It covers every candidate race on the official ballots in scope.
- **Shadow Ballot:** a Freeholder's private selections in the Signal.
- **Race:** one contest on an official ballot. Ballot measures may be added by law under §CS.16.
- **Ballot Oracle:** the multi-source service that publishes, for each race, the candidates and the district geometry, from official sample ballots.
- **Official Close:** the moment when all polls for a race are officially closed, including any extension ordered by a court or election authority.
- **Certified Result:** the result certified by the competent election authority.
- **Variance:** the difference between the weighted Signal estimate and the Certified Result, after bias correction (§CS.9).
- **Variance Report:** the neutral public report of §CS.11.
- **Methodology Panel:** the independent review body of §CS.13.

---

### CS.4 Eligibility and Ballot Accuracy
- **(a) Who may vote.** A Freeholder with an Active Civis at Tier 2 assurance (Appendix F-R §F-R.11.1), enrolled in the relevant district at least **30 days** before election day (anti-brigading cut-off, §CS.12(b)).
- **(b) Ballot Oracle.** Races and candidate lists come from **official sample ballots**, confirmed by **at least three independent sources** (the election authority's sample ballot, a certified ballot publisher, an independent observer network). The same Ballot Oracle publishes the district geometry used for every race and for address checks (F-R.5(c)).
- **(c) District accuracy.**
  - Each Freeholder sees **only the races on their own official ballot**.
  - Eligibility is proven in zero knowledge, by showing that the Freeholder's committed geocell lies within each race's district (§CS.18(2)).
  - **No address, precinct or geocell is ever revealed.**
- **(d) One person, one vote.**
  - One Shadow Ballot per Civis per race, enforced by a per-race nullifier (`PRF(sk, signalId‖raceId)`, Appendix F-R §F-R.7(a)).
  - No weighting by stake, activity or any score.
- **(e) Labeling.** Every interface shall state: *"Civic Signal is not an official election, does not register you to vote, and does not count toward any official result. Vote in the official election."*
- **(f) Member-signal disclosure.** Every ballot screen, every Variance Report (at the top, before any figure) and every published chart or dataset shall carry this statement:

  > **"Civic Signal is a signal from Republic members, not a representative poll of the electorate. Members choose to take part, and results are weighted only by district and age band. Results may differ from the electorate, and from official results, for many reasons unrelated to how the election was conducted."**

  Republic channels shall not describe the Signal as a "poll of voters", a "survey of the electorate", or a "projection" or "forecast".
- **(g) No identity questions by default.** **The Signal asks no question about any personal characteristic** (race, ethnicity, sex, gender, religion, income, education, party or any other), whether required or optional, **unless** the District Toggle of §CS.8A is ON for the member's district. Even then, it may ask only within the guardrails of §CS.8A. Otherwise, only the shadow selections and the zero-knowledge district and age-band proofs are submitted.

### CS.5 Casting, Re-voting and Receipt-Freeness
- **(a) Window.** The Signal opens when the Ballot Oracle confirms the ballot, and closes at Official Close for each race.
- **(b) Re-voting.** A Freeholder may change their Shadow Ballot privately any number of times before close. **Only the last valid ballot counts.**
- **(c) Receipt-freeness and key change.**
  - Ballots are encrypted to the threshold tally committee.
  - Freeholders may secretly rotate keys.
  - No Freeholder can prove how they voted.
  
  All of this follows Appendix F-R §F-R.16, which applies in full.
- **(d) Anti-coercion.** A later Shadow Ballot supersedes an earlier one, and a coerced device can be privately re-bound (§F-R.16(d)). No Shadow Ballot is cast in person.

### CS.6 Sealing Until Official Close
- **(a) Encryption.** Every Shadow Ballot is encrypted to a **threshold key** held by a tally committee. The committee has **7** members drawn from **at least three** independent organizations, and any **5** are needed to decrypt.
- **(b) Release.** Decryption shares for a race may be released only after **Official Close** for every polling place in that race's jurisdiction. Official Close is confirmed by the Ballot Oracle from at least two official or independent sources. *For races spanning time zones, this means the last close.*
- **(c) No peeking.**
  - No running totals, partial tallies, turnout counts or "trend" indicators are computed or published before close. That includes counts of ballots cast.
  - Committee members sign an undertaking. Premature release is a breach under §CS.15(d).
- **(d) Extensions.** If any polling place's hours are extended by court order or official action, release waits for the extended close.

### CS.7 Tally
- After close, the committee decrypts and tallies with a zero-knowledge proof of correct counting.
- **Raw (unweighted) counts are sealed internally** until the weighted estimate and its intervals are ready. **Both are then always published together, side by side,** for every race-district (§CS.11(a)).

### CS.8 Weighting Methodology
- **(a) Documented in advance.**
  - The weighting methodology for each Signal is **pre-registered and published at least 90 days before election day**.
  - It is frozen at publication. Changes require Methodology Panel approval and a public changelog.
  - Code is open source.
- **(b) The only respondent attributes.** Exactly two attributes of a Shadow Ballot are used for weighting, and both are proven, not stated:
  - (i) **District**, from the zero-knowledge geocell proof (§CS.4(c)).
  - (ii) **Age band**, from a zero-knowledge range proof over the date of birth committed in the Freeholder's Enrollment Credential (Appendix F-R §F-R.6; §CS.18(1)).
    - **Bands:** 18–29, 30–44, 45–64, 65+.
    - The age band travels only inside the encrypted ballot and is never stored with any Civis.

  **These two proven attributes are the only inputs to the primary weighting.** Self-reported data, where a District Toggle permits it, is used only in the separate Extended View of §CS.8A(f) and never in the primary estimate.
- **(c) Population targets (public data only).**
  - The age-band composition of each district's actual voters is estimated by combining:
    - Census Bureau American Community Survey estimates of Freeholder voting-age population by age for the district, and
    - Census Current Population Survey Voting and Registration Supplement turnout rates by age for the state
  - That estimate is then scaled to the **official turnout total** for the race-district.
  - **No voter files are used.**
- **(d) Method.**
  - Post-stratification on age band within district, with weight trimming at pre-registered bounds, with weights capped at **4×** the mean.
  - Where an age-band cell has fewer than **25** ballots, adjacent bands are collapsed as pre-registered.
  - The design effect and **effective sample size** are reported.
- **(e) Raw results alongside.** For every race-district, the Report shows the **unweighted** shares next to the weighted shares, so readers can see exactly what weighting changed.
- **(f) Uncertainty.**
  - Signal participants are an **opt-in, non-probability sample** weighted on only two attributes, so most of the uncertainty is **not** sampling error.
  - Every interval is therefore built from **total error**:

    `SE_total = √(SE_model² + σ_bias²)`

    - `SE_model` is the post-stratified estimate's model-based standard error.
    - `σ_bias` is a **non-sampling error allowance**. It is estimated from the spread of past Signal residuals against certified results in comparable races. **Until calibrated, it may not fall below 4 percentage points.**
  - Intervals are 95% intervals on `SE_total`, described as model-based.
- **(g) Minimum sample.** No weighted estimate or Variance is published for a race-district with fewer than **400 unweighted ballots and an effective sample size of at least 250**. Below that, the Report shows the raw count only, with "insufficient sample for comparison".
- **(h) Bias calibration.**
  - The methodology estimates systematic member-versus-electorate bias from:
    - past Signals against certified results in the same jurisdiction
    - the current Signal's state-wide pattern across race-districts
  - Variance is the **residual after this correction**.
- **(i) Calibration period.** A jurisdiction's first **2** general-election Signals are **calibration Signals**. Variances are published, but **none may be classified "Significant"**.

### CS.8A District Toggle for Self-Reported Characteristics (OFF by default)

- **(a) Default.** **No self-reported personal characteristic shall be collected in any district unless that district's Toggle is ON.** The Toggle is **OFF** in every district at founding.
- **(b) District DAO vote.**
  - The Toggle is decided by the **District DAO**: the Tier 2 Freeholders of that district (Appendix F-R §F-R.11.1), voting one person, one vote.
  - **Turning ON** requires a **supermajority of two-thirds** of votes cast, with turnout of at least **10% of the district's Active Freeholders**.
  - **Turning OFF** requires only a **simple majority** and may be proposed **at any time**. There is no waiting period, and an OFF vote takes effect when it is tallied.
  - An ON setting is also reviewed automatically after each certified general election under §CS.8A(j).
- **(c) Public notice.**
  - The Toggle state of every district, the date and tally of the vote that set it, the categories in use, the next Anchor Race and its review date, and the result of the last review are shown on the Open Record and on every Signal screen in that district.
  - Every Variance Report states each district's Toggle state.
- **(d) Published category list.**
  - A district may enable only categories on the **Constitutional Category List**. The List is adopted by law on the Methodology Panel's recommendation and published with exact question wording and answer options.
  - Initial List:
    - (i) race and ethnicity, using federal statistical standard categories
    - (ii) sex
    - (iii) educational attainment band
    - (iv) household income band
  - **Never permitted on the List**, by immutable rule:
    - religion
    - health or disability
    - sexual orientation or gender identity
    - citizenship or immigration status beyond Republic eligibility
    - party registration, ideology or past votes
    - union membership
    - precise location
    - any category used to determine eligibility under Appendix F-R
  - A district may enable a subset of the List, but never add categories.
- **(e) Member-level guardrails.**
  1. **Opt-in per member.** Nothing is asked until the member affirmatively opts in. The opt-in screen explains, in plain language, what is asked, why, how it is protected, and that declining has no effect on anything.
  2. **Skippable per question.** Every question offers "Prefer not to say". A skipped answer is never inferred or imputed for that member.
  3. **On-device only.** Answers are stored only in the member's wallet, encrypted under the device key. They may be changed or deleted by the member at any time.
  4. **Released only as encrypted or aggregate.** Answers leave the device only inside the encrypted Shadow Ballot, as zero-knowledge-validated fields. They are decrypted only in the threshold tally, and are published only as **aggregates at or above the privacy floor of OR.9.2 per cell, rolled up and recorded as OR.9.3–OR.9.4 provide**, with differential-privacy noise on small cells.
  5. **Never linked to identity.** Answers are never attached to any Civis, nullifier, credential, stake or other Republic record, and never stored outside the device and the sealed ballot.
  6. **Never used for anything else.** Answers are never used for eligibility, assurance tiers, scoring, ranking, staking, payouts, IDAO voting, jury selection or any other Republic function.
  7. **Never shared.** Answers, and any cross-tabulation finer than published aggregates, are never shared with any candidate, campaign, official, Covered Person or Recognized Political Arm (§CS.14(a)).
- **(f) Extended View (secondary only).**
  - Where enough members answered, the Variance Report may publish an **Extended View**: an additional weighting that adds the self-reported categories to district and age band.
  - It is labeled **"Extended View — weighted using voluntary self-reports from members who chose to answer; secondary to the primary estimate."**
  - It carries the member-signal disclosure of §CS.4(f), its own response rates, and total-error intervals.
  - **The primary (district + age band) estimate remains the headline. Variance levels under §CS.10, including "Significant", are determined only from the primary estimate.**
  - The Extended View may never be cited alone as the Signal's result.
- **(g) Deletion when the Toggle turns OFF.** Within **7 days** of an OFF vote or an automatic shut-off under §CS.8A(j):
  - every wallet in the district deletes stored answers automatically
  - any not-yet-tallied encrypted answer fields held by the tally committee are destroyed unopened
  - already published aggregates, which contain no personal data, remain as historical record, annotated with the Toggle change
  - completion of deletion is attested on the Open Record by the committee and the wallet software release
- **(h) Member withdrawal.** A member may withdraw consent at any time. Their wallet then deletes their answers and excludes them from future ballots. The consent screen discloses that a Toggle may continue across election cycles under §CS.8A(j). After each review in which the Toggle continues, members re-confirm consent, and the answers of those who don't are deleted on their device (LA-K8).
- **(i) Legal gate.** No district may turn the Toggle ON until a jurisdiction privacy review under §CS.17(f) is recorded for its state.
- **(j) Election-synced review.**
  1. **Anchor Race.** Each Toggle district has one Anchor Race per general election. It is the **district's primary general-election race**: the highest-precedence general-election race on that ballot whose district contains the **whole** Toggle district. Precedence runs:
     - President
     - US Senate or Governor (where both appear, US Senate)
     - US House
     - statewide constitutional offices
     - state senate
     - state house
     - county executive or board
     - municipal executive or council
     
     Overlapping races of lower precedence, or races covering only part of the district, are never Anchor Races.
     - If the highest-precedence race is **uncontested**, or has fewer than two candidates on the ballot, the next race in precedence is used.
     - The Anchor Race for each upcoming election is published on the Open Record when the Ballot Oracle confirms the ballot.
  2. **When review happens.** A review occurs only after **certification of a general election that contains an Anchor Race** for the district.
     - **Primaries, runoffs, special elections and ballot-measure-only elections never trigger a review.**
     - **Off-year rule:** in any year with no general election containing an Anchor Race for the district, no review occurs, and the Toggle continues until the next such election.
     - Where a district's general elections are held in odd years (for example, municipal cycles), those count when they contain an Anchor Race.
  3. **Test.** Using the **primary estimate only** (district + age band; never the Extended View), the result is:
     - **"within margin"** if the certified two-party, or leading-two-candidate, share of the Anchor Race lies inside the Signal's 95% total-error interval (§CS.8(f))
     - **"outside margin"** otherwise
     
     **Insufficient sample** under §CS.8(g) is treated as **"within margin"**.
  4. **Outcome.**
     - **Outside margin:** the Toggle **continues automatically** to the next general election's review. No vote is needed.
     - **Within margin:** an **extension vote** opens automatically on certification and runs **14 days**.
       - If **two-thirds** of votes cast, at the turnout floor of §CS.8A(b), vote to extend, the Toggle continues to the next general election's review.
       - Otherwise the Toggle **shuts off automatically** when the window closes, and deletion follows under §CS.8A(g).
  5. **Simple-majority OFF remains.** Nothing in this review limits the right to turn the Toggle OFF by simple majority at any time (§CS.8A(b)).
  6. **Publication.** Each review publishes the Anchor Race, the interval, the certified share, the test result, any extension-vote tally, and the resulting Toggle state.
  7. **Neutral language.** A review outcome is a statistical housekeeping result about the Toggle only. It is not a Variance finding, and §CS.11(b)–(d) apply in full.

### CS.9 Variance Measurement
- **(a)** For each race and district meeting §CS.8(g), the Variance is the bias-corrected difference between:
  - the Signal estimate of each leading candidate's share, and
  - the Certified Result
  
  It is expressed in percentage points and in standard units, z = residual ÷ SE_total (§CS.8(f)).
- **(b)** Comparisons are made **only against Certified Results**, never against unofficial or election-night returns.

### CS.10 Thresholds

| Level | Condition (all must hold) | Action |
|---|---|---|
| **Within expectation** | \|z\| < 2.5, or below the minimum sample, or a calibration Signal not meeting "Notable" | Published in the standard report (raw and weighted) |
| **Notable** | 2.5 ≤ \|z\| < **4**, and an absolute residual ≥ **5 points** | Published with an explanatory note on why member signals differ from electorates |
| **Significant** | \|z\| ≥ **4**; an absolute residual ≥ **8 points**; **the raw and weighted gaps point the same way**; not a calibration Signal; no unresolved integrity flag (§CS.12); and confirmation by the Methodology Panel's independent re-run | Published, plus a lawful-channel letter (§CS.11(c)) |

*Thresholds are adjusted for multiple comparisons across the races in a Signal, by a pre-registered false-discovery-rate method. They are wider than for a representative survey because weighting uses only district and age band. They may be tightened by law only after the Panel's annual review shows the calibrated error supports it.*

### CS.11 Variance Report and Lawful Escalation
- **(a) Variance Report.** Published after certification of the races it covers. It contains:
  - the member-signal disclosure of §CS.4(f), at the top
  - **raw and weighted** shares side by side, intervals on total error, effective samples, weights, bias corrections, Variance and level for every race-district
  - integrity flags
  - methodology and code version
  - a standing **statement of limits**

  Every Report containing a "Significant" finding receives **pre-publication legal review** (LA-K3).
- **(b) Neutral language.** The Report uses only descriptive statistical language, for example: *"The Signal estimate differed from the certified result by X points (z = Y). Variance of this size can arise from sampling, non-response, model error, participation patterns or other causes."* It names no person and attributes no cause.
- **(c) Lawful escalation only.** For a **Significant** variance, the Operating Entity may send the competent election authority a short, private-then-public letter that:
  - attaches the Report
  - notes the variance
  - **respectfully asks the authority to consider whether any audit, canvass review or recount available under existing law is warranted**
  
  The Republic:
  - does not file election contests or lawsuits over results
  - does not petition for recounts in its own name, except where law gives it standing and the Freeholder Assembly approves by Major Resolution
  - does not organize protests about results
  - does not tell the public that any outcome is wrong
- **(d) Ban on fraud claims.** **The Republic shall not claim, imply or insinuate that any election, official, election worker, vendor or voter committed fraud, misconduct or error.** This binds:
  - the Operating Entity
  - its officers, staff and contractors
  - the tally committee and the Methodology Panel
  - any Republic channel

  As a condition of recognition, **Recognized Political Arms** may not cite Civic Signal data as evidence of fraud (§CS.15(c)). Individual Freeholders remain free to speak for themselves, but **not in the Republic's name**.
- **(e) Corrections.** Errors in a Report are corrected promptly, publicly and prominently, and the correction is recorded on the Open Record.

### CS.12 Anti-Manipulation
- **(a) Sybil resistance.** Only Tier 2 Freeholders under Appendix F-R vote:
  - in-person enrollment
  - Document Uniqueness Nullifier
  - device-bound heartbeat
  - per-race nullifier
- **(b) Brigading detection.**
  - (i) An enrollment cut-off before election day (§CS.4(a)).
  - (ii) Enrollment-velocity alerts by district and by Attester before each election.
  - (iii) Ballot-timing and re-vote-churn anomalies.
  - (iv) Unusual concentration of a district's participants on a single Attester or network.
  - (v) Coordinated-campaign signals from public sources, for example public calls to "flood the Signal".
- **(c) Consequences.**
  - Flagged clusters are reported in aggregate in the Variance Report.
  - They are tested by sensitivity analysis, with and without the cluster.
  - **A race-district with an unresolved integrity flag can't reach "Significant".**
  - Individual Freeholders are never scored or named.
  - Attester-level findings go to the Attester Integrity Panel (§F-R.17).
- **(d) No pre-close information to manipulate against.** Sealing (§CS.6) removes any feedback a brigade could use.

### CS.13 Independent Methodology Review
- **(a) Panel.** The Panel has **5** members with expertise in survey statistics, election administration and privacy.
  - They are selected by Major Resolution of the Freeholder Assembly from nominations by at least three unaffiliated institutions.
  - Covered Persons and Political Arm personnel are barred.
  - Tally-committee and Panel members may not work for any campaign or Arm during a Signal cycle (LA-K2).
  - Terms are staggered.
- **(b) Duties.**
  - approve the pre-registration
  - independently re-run every "Significant" finding
  - publish an annual methodology review, including the Signal's track record against certified results
- **(c) Reproducibility.** Code and a privacy-protected replication dataset are released after certification, with aggregates meeting §CS.14 and differential-privacy noise on small cells. Any qualified reviewer can reproduce the published estimates.

### CS.14 Privacy and Data Access
- **(a) No raw data access.**
  - **No candidate, campaign, official, Covered Person (Appendix U §U.3) or Political Arm** shall receive raw ballots, individual-level data, pre-release aggregates or any data not simultaneously public.
  - The Operating Entity's own staff see only post-close aggregates.
- **(b) Storage.**
  - Encrypted ballots exist only until the tally proof is published, plus **90 days** for challenges. They are then destroyed.
  - Decryption key shares are destroyed after tally.
  - Only aggregates and proofs persist.
- **(c) Aggregates.** No published count of Freeholders is based on fewer than the privacy floor of OR.9.2 (applied through U.6.3), in addition to §CS.8(g). Age-band breakdowns are published only at district level or above, and only where each band has at least 25 ballots. Small cells carry differential-privacy noise.
- **(d) Identity data.** By default no self-reported data exists (§CS.4(g)). Where a District Toggle is ON, §CS.8A(e)–(h) governs: on-device storage, encrypted release, aggregates at or above the privacy floor of OR.9.2 (with roll-up and recorded holds under OR.9.3–OR.9.4), no linkage, no other use, no sharing, and deletion on OFF. The age band exists only inside encrypted ballots and published aggregates.
- **(e) No profiles.** Shadow votes are never used to profile, score, target or contact any Freeholder. They are never combined with stakes, sponsorships or any other Republic data.

### CS.15 Safeguards and Enforcement
- **(a) Equal treatment.** Reports cover all races in scope with the same methodology, whatever the party or outcome.
- **(b) Timing.** Reports are published only after certification of the covered races.
- **(c) Arm conditions.** Recognized Political Arms receive Signal data only when it is public. They may not coordinate their messaging with the Signal's timing, and may not cite Signal data as evidence of fraud. Breach leads to derecognition (§U.7.4).
- **(d) Breaches.** Premature release, data leakage, fraud claims in the Republic's name, or manipulation by insiders lead to:
  - removal from role
  - forfeiture of bonds where held
  - Open Record entry
  - referral as law permits

### CS.16 Scope Limits
- Ballot measures, primaries and special elections may be included by law, with any added legal review (§CS.17).
- **No Signal shall be run for any election in a jurisdiction until the jurisdiction review of §CS.17 is recorded** (as in Appendix U §U.21.5).

### CS.17 Legal Notes (preliminary; not legal advice; to be validated by counsel)
- **(a) Early release and exit-poll rules.**
  - Courts have struck down broad state restrictions on exit polling as First Amendment violations. Buffer zones near polling places have been upheld.
  - The Signal is not conducted at polling places. Releasing it before close is likely protected speech, but **sealing until Official Close** avoids influence-on-turnout concerns and any state-specific rules on publishing results before polls close.
  - Check state laws on misleading election communications, and on the use of "vote" and "ballot" terminology.
  - See LA-K1, LA-K5.
- **(b) Election law and coordination with the Political Arm.**
  - Poll results provided to a candidate or committee can be an in-kind contribution under FEC rules.
  - Nonpublic Signal data shared with an Arm could feed coordination problems.
  - Hence §CS.14(a) and §CS.15(c): public-only and simultaneous.
  - See LA-K2.
- **(c) Defamation.**
  - Statements implying that election officials, workers or vendors committed fraud have produced very large defamation liabilities in recent years.
  - The ban on fraud claims and the neutral-language rule are the primary controls.
  - See LA-K3.
- **(d) Data inputs.** Only public Census data and official turnout totals are used. No voter files are used, which avoids state voter-list use restrictions (LA-K4).
- **(e) Privacy.** Political preferences are sensitive. Data minimization and destruction rules apply (LA-K6).
- **(f) Sensitive-data laws (District Toggle).** Self-reported race, ethnicity and similar characteristics are "sensitive" categories under several state privacy laws. Some laws require opt-in consent, data-protection assessments or use limits. California's CCPA/CPRA defines sensitive personal information but generally covers only for-profit businesses. Several other state laws reach nonprofits. A state-by-state check must be recorded before any Toggle can turn ON (LA-K8).

### CS.18 Related Provisions
1. **Age-band proof (Appendix F-R §F-R.6.2).** The wallet may produce a zero-knowledge range proof that the committed date of birth falls within a stated age band. This is used only inside encrypted Civic Signal ballots.
2. **Enrollment Credential (Appendix F-R §F-R.6).**
   - It carries `geocellCommitment`: a salted commitment to a coarse geographic cell derived from the Residency Proof. It is held only in the wallet and is never stored by the Republic or the Attester.
   - Moving (§F-R.10(c)) updates the geocell commitment.
3. **Governance interface (OR.4.2).** Published Signal reports have read-only endpoints. No ballot or individual endpoints exist.
4. **Political Arms (Appendix U §U.7.3(i)).** Arms may not cite Civic Signal data as evidence of fraud, and receive Signal data only when public.
5. **Accountability Records (Appendix U §U.14.2).** Civic Signal results are **not** part of any official's Accountability Record. *They measure the electorate, not the official.*

**CS.19 Ceremonial Recognition.** On election night the Republic's Freeholders have spoken privately, each once, and changed their minds as freely as they liked. Their voices wait, sealed, until the people's official ballots are closed, so that the Republic never leans on the scale. It asks its members nothing about who they are, and it never claims to speak for all who voted. Afterwards the Republic lays its mirror beside the count and says, plainly and without accusation, where the two agree and where they do not. It leaves the keeping of elections to those the law appoints.

**CS.20 Binding.** This Appendix is bound to the Charter Hash. **§§CS.2, CS.4(f)–(g), CS.6(c), CS.8A(a), CS.8A(d) (never-permitted categories), CS.8A(e), CS.8A(f) (primary view governs), CS.11(c)–(d) and CS.14(a)** are entrenched: they may be strengthened but never diminished. Any fork that publishes Signal data before Official Close, gives raw data to any candidate or official, or makes fraud claims in the Republic's name is a Non-Conformant Fork (FA.7.2(b)) and may not carry the name, the treasury or the commons.
