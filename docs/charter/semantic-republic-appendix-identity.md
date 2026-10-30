# THE SEMANTIC REPUBLIC — Appendix F-R: Freeholder Enrollment, Personhood & Life-Status Protocol

## Appendix F-R — Freeholder Enrollment, Personhood & Life-Status Protocol

**F-R.1 Purpose.** To define how a living adult citizen of the United States comes to hold the Civis and becomes a Freeholder, proves continuing life and uniqueness, and loses voting standing at death. All of this is done:
- without any government digital identity system
- without any single gatekeeper
- without any registry of members
- without the Republic, or any attester, keeping a copy of who the Freeholder is

**F-R.2 Immutable Principle.** *The Republic must know that each Freeholder is real, living, adult, a citizen, of a district, and one; and it must know nothing else.*
- Proof is presented in person, to people accountable for their honesty, and then forgotten.
- What survives is mathematics: proofs that reveal only what they must.
- Neighbors may correct an error. Neighbors may never make a Freeholder.

**F-R.3 Definitions.**
- **Attester:** a natural person acting for an Accredited Attester Network. The Attester inspects documents in person and signs an Enrollment Credential.
- **Accredited Attester Network (AAN):** an organization the Republic accredits to field Attesters. In launch order:
  - (i) **commissioned notaries public**, organized as one or more networks
  - (ii) **credit unions**
  - (iii) **public libraries**
  - (iv) similar civic institutions accredited by law (for example, universities or veterans' and community organizations)
- **Enrollment Credential (EC):** the Attester-signed verifiable credential held only in the Freeholder's wallet (§F-R.6).
- **Citizenship Document:** one of:
  - a valid or expired US passport or passport card
  - a US birth certificate
  - a Certificate of Naturalization
  - a Certificate of Citizenship
- **Residency Proof:** documents under §F-R.5(c) showing a current address in a district.
- **Device Nullifier:** a value derived from a secret key held in the Freeholder's device secure hardware (§F-R.7(a)).
- **Document Uniqueness Nullifier (DUN):** a value derived by threshold computation from normalized birth attributes (§F-R.7(b)).
- **Commitment Set:** the on-chain set of credential commitments for a district, against which zero-knowledge membership proofs are made. It holds no identities and is not a registry (§F-R.8).
- **Heartbeat:** a periodic proof that the enrolled person is alive and still holds their device (§F-R.11).
- **Death Oracle:** an independent service answering privacy-preserving death-record queries (§F-R.13).
- **Review Jury:** a randomly selected jury of verified district Freeholders that hears appeals (§F-R.15).
- **Device Binding:** the binding of one Civis to one hardware-backed, non-exportable passkey on one device at a time (§F-R.5(g); §F-R.10(d)).
- **Ephemeral Enrollment Signal:** a transient network or timing indicator evaluated only at enrollment and then deleted (§F-R.5(j)).
- **Random Re-verification:** the annual sample of Active Freeholders required to re-attest in person (§F-R.11B).
- **Pattern Referral:** a Capture Watch referral to the Civic Court based on statistical clusters in the anonymous Open Record, never on an individual match alone (§CW.4.6; §F-R.15(h)).

---

### F-R.4 Accredited Attester Networks

- **(a) Plurality.**
  - No AAN is required for any Freeholder. Any accredited Attester in any network may enroll any eligible applicant.
  - The Republic shall keep **at least two** AANs accredited in each state where it enrolls Freeholders, and **at least one** of them shall not be commissioned, owned or funded by that state or any other government. This is a conformance requirement: a state that fails it is reported on the Open Record, and binding votes are not staged there until it is met (FP.5.5A).
  - Every AAN shall offer **document-access assistance** free of charge: help to obtain, replace or substitute the documents enrollment requires, by referral, fee waivers it funds, or the alternative evidence of §F-R.5.
  - No network may hold more than **60%** of enrollments in any state over a rolling 12 months. When this cap is reached, that network's new enrollments are rate-limited.
- **(b) Accreditation.** An AAN is accredited by Major Resolution of the Freeholder Assembly (FA.4A.3) on evidence of:
  - legal standing
  - Attester vetting: identity verification of each Attester by the Operating Entity, plus a background check as law permits
  - training in document examination, privacy and this Appendix
  - secure signing keys held in hardware
  - a fidelity bond or errors-and-omissions insurance for each Attester, never less than **US$2,500** (founding default under FP.1.5; Ordinary)
  - written acceptance of §§F-R.16–F-R.17
- **(c) Notaries first.** Commissioned notaries are the launch network because they are state-commissioned, bonded in most states, and trained to verify identity in person. *Whether an enrollment is performed as a notarial act or as a separate, non-notarial service affects journal-keeping duties under state notary law. That choice is reserved to counsel (§F-R.20(a); LA-J1).*
- **(d) Revocability.** Accreditation of an AAN, or of an individual Attester, may be suspended immediately by the Attester Integrity Panel (§F-R.17) on credible evidence of fraud, and revoked by Major Resolution of the Freeholder Assembly (FA.4A.3). Revocation never automatically revokes Freeholders; see §F-R.17(d).
- **(e) Accountability scores.** AANs and Attesters are institutions and professionals acting in a public role. They may be measured and published on integrity metrics: error rates, audit results, flag rates. *This is permitted under Appendix U §U.14.1. Freeholders are never scored.*
- **(f) No fee to Freeholders.** Enrollment is free to the applicant. Attesters are paid a flat per-enrollment fee from the Republic Treasury, identical across networks, so that no network profits from volume beyond cost.

### F-R.5 In-Person Enrollment

- **(a) Presence.** Enrollment requires the applicant's physical presence before an Attester. No remote, video or "online notarization" enrollment is permitted. **No government digital ID, mobile driver's license or government identity API is used or accepted.**
- **(b) Citizenship (required).** The applicant presents an original **Citizenship Document**.
  - The Attester examines its physical security features.
  - Where the document is an ePassport, the Attester's device may optionally check the chip's issuer signature, offline and without retaining data; it reads the document itself and contacts no government system.
  - **Linking documents.** If the name on the Citizenship Document differs from the applicant's current name, the applicant presents original linking documents (for example a marriage certificate or court name-change order).
- **(c) Residency (required).** The applicant presents **two** current proofs of residential address in the district from different sources. Examples:
  - lease, mortgage statement or property-tax bill
  - utility bill dated within 90 days
  - bank or credit-union statement dated within 90 days
  - official government mail
  - a residency letter from a recognized shelter, care facility or tribal authority, for Freeholders without a conventional address

  The Attester confirms the address falls in the stated district using the district geometry published by the Ballot Oracle (CS.4(b)).
- **(d) Binding the person to the document.**
  - **Photo document:** where the Citizenship Document bears a photograph (passport, passport card, naturalization or citizenship certificate), the Attester compares it with the applicant.
  - **No photo (birth certificate):** the Attester also **inspects, but does not record,** any current government-issued physical photo identification bearing the same name or a linked name. *This is inspection of a physical card, not use of a government digital ID.*
- **(e) Age.** The Attester's device reads the **date of birth** from the Citizenship Document. It computes **adult = (age ≥ 18 on the enrollment date)** (voting-age threshold set by law; default 18) and the Age-Review flag of §F-R.12.
- **(f) No SSN.** The Republic never requests or records a Social Security number. *Optional, applicant-initiated only:* to strengthen the death check, an applicant may type their SSN into the Attester device. There it is used **once, in memory**, to form a **keyed** blinded query to the Death Oracles (§F-R.13(c)), then destroyed. *A plain hash is forbidden: with only about a billion possible SSNs, an unkeyed hash can be reversed by brute force.* The applicant may decline without consequence.
- **(g) Liveness binding.** In the Attester's presence, the applicant's wallet:
  - generates the device keys and a **device-bound, non-exportable, hardware-backed passkey** (platform authenticator or FIDO2 security key; P-256 device-binding as specified in the Credential Specification)
  - captures an on-device liveness template, stored only in the device's secure hardware
  - proves that the device holds **no other active Civis** (§F-R.10(d))

  The Attester confirms that the person enrolling the template is the person matched to the documents. Hardware key storage for Freeholder passkeys is the ordinary binding path; Steward Keys remain under FP.6.2(e) (hardware neither required nor excluded).
- **(h) Declaration.** The applicant affirms their citizenship, age, residence, uniqueness and Charter Oath. *Whether this affirmation is sworn before a notary, which carries penalty-of-perjury consequences under state law, is reserved to counsel (§F-R.20(a)).*
- **(i) Nothing kept.**
  - The Attester **makes and keeps no copy, scan, photograph or note** of any document, number, image or biometric.
  - The Attester's device processes data in memory only and erases it at the end of the session.
  - The only record the AAN keeps is the **Enrollment Event Log** of §F-R.18(b).
- **(j) Ephemeral enrollment signals.** At enrollment, and only at enrollment, the Attester's systems may evaluate **Ephemeral Enrollment Signals** in real time:
  - (i) **Signals permitted:** coarse IP-range class, datacenter or VPN indicators, and burst rate (enrollments from the same coarse network class at the same AAN within **24 hours**).
  - (ii) **Use:** a signal may **throttle** the session or **queue** it for a second Attester from a different AAN. A VPN or datacenter indicator, standing alone, requires added attestation and is **never** a denial.
  - (iii) **Never a sole basis for denial.** No applicant is refused on Ephemeral Enrollment Signals alone. Denial requires a ground listed in §F-R.14.
  - (iv) **Deletion.** Raw signals are deleted within **72 hours** (founding default under FP.1.5; Ordinary). Only aggregate counts, rolled up above the privacy floor, may be retained.
  - (v) **No linkage.** Signals are never linked to a Civis, a DUN, a Device Nullifier, an Enrollment Credential or any Freeholder identifier.
  - (vi) **Prohibitions.** Browser fingerprinting is forbidden. Long-term IP logs are forbidden. Signals are never sold, shared, rented or transferred to any third party, and never used for advertising, scoring of Freeholders or any purpose other than (ii).
  - (vii) **Burst threshold.** More than **5** enrollments from the same coarse network class at the same AAN within **24 hours** (founding default under FP.1.5; Ordinary) queues later sessions in that class for a second Attester.

### F-R.6 The Enrollment Credential

**F-R.6.1** On completion, the Attester signs an Enrollment Credential to the applicant's wallet. It contains only:
- `Freeholder: true`
- `adult: true`
- `districtId`
- `issuedAt` (month precision)
- the Attester's and AAN's public keys
- a **salted commitment** to the normalized birth attributes, held for the death check
- a **geocell commitment** (`geocellCommitment`): a salted commitment to the coarse geographic cell derived from the Residency Proof (§F-R.5(c)), used only to prove district eligibility in zero knowledge (Appendix CS §CS.4(c))
- the Device Nullifier public commitment
- the DUN
- an `ageReviewFlag` if raised
- the credential's expiry for residency purposes, which is **4 years**, renewable by any Attester

It contains no name, number, address, date of birth or image.

**F-R.6.2 Wallet-held attributes.** The salted birth attributes, the geocell and their salts are stored **only in the Freeholder's wallet, encrypted under the device key**, and are never stored by the Republic or the Attester. They are used only:
- (a) to form death-oracle queries (§F-R.13);
- (b) to produce a zero-knowledge range proof that the committed date of birth falls within a stated age band, carried only inside an encrypted Civic Signal ballot (Appendix CS §CS.8(b)(ii));
- (c) to prove in zero knowledge that the committed geocell lies within a race's district (Appendix CS §CS.4(c)).

No proof reveals a date of birth, address, precinct or geocell. Moving (§F-R.10(c)) replaces the geocell commitment.

**F-R.6.3 Data Structure.**
```json
{
  "EnrollmentCredential": {
    "type": "SR-EC",
    "claims": { "citizen": true, "adult": true, "districtId": "string" },
    "issuedAt": "YYYY-MM",
    "residencyExpiresAt": "YYYY-MM",
    "attesterKey": "bytes",
    "aanId": "bytes32",
    "birthAttrCommitment": "bytes32",
    "geocellCommitment": "bytes32",
    "deviceNullifierCommitment": "bytes32",
    "documentUniquenessNullifier": "bytes32",
    "ageReviewFlag": "bool",
    "signature": "bytes"
  }
}
```

**F-R.6.4 What the Republic stores on-chain.** On minting the Civis, the chain records **only**:
- (i) the wallet's zero-knowledge proof that it holds a valid EC with `Freeholder`, `adult` and `districtId` claims, signed by an accredited Attester
- (ii) the credential commitment, inserted into the district Commitment Set
- (iii) the DUN, in the uniqueness set
- (iv) the Device Nullifier commitment
- (v) the Civis's status

**No name, document data, address, date of birth, image, biometric, SSN or Attester-to-Freeholder link is ever stored by the Republic.** The credential commitment of (ii) is a hiding commitment: it reveals no location, birth or other credential data.

### F-R.7 Uniqueness

- **(a) Device Nullifier**.
  - The wallet derives a root secret in the device's secure hardware.
  - **Per-context nullifiers**, `PRF(sk, context)`, prevent double voting, double sponsorship and double jury service in any single context without linking a Freeholder's actions across contexts.
  - The Device Nullifier binds the Civis to one device at a time.
- **(b) Document Uniqueness Nullifier**.
  - **The gap it fills:** a device-derived value alone can't stop the same person enrolling again on a second device at a second Attester, because the Republic keeps no member registry.
  - **How it is computed:** the Attester's device computes the DUN from normalized birth attributes (birth name, date of birth, place of birth) through a **threshold oblivious pseudo-random function**. The threshold key is shared among **at least three independent AANs**, with any two required.
  - **Why it is safe:** no single network, nor the Republic, can compute or reverse a DUN alone, so the uniqueness set reveals nothing about identity.
  - **What it enforces:** a second enrollment with the same birth attributes produces the same DUN. That enrollment is refused unless it is a **device re-binding** (§F-R.10).
- **(c) Residual risk, stated plainly.**
  - Inconsistent records, or a person holding genuine documents with different birth attributes, could defeat the DUN.
  - A real person who recruits other real persons to enroll cannot be fully prevented by these controls; Attester liability (§F-R.17(f)), Device Binding (§F-R.10(d)), Ephemeral Enrollment Signals (§F-R.5(j)), Random Re-verification (§F-R.11B) and Pattern Referral (§CW.4.6) raise the cost and risk of that path.
  - Liveness binding, Attester training, rate limits and audits are the backstops.
  - See the threat model (§F-R.19).

### F-R.8 No Member Registry; Anonymity Sets

- **(a)** The Commitment Set contains commitments only. It is the minimum structure needed for zero-knowledge membership proofs. **It is not, and shall never be joined to, a list of persons.**
- **(b) Batching.** New commitments are inserted in batches **weekly**. This breaks timing links between an Attester visit and an on-chain event.
- **(c) Small districts.** Where a district's set is smaller than **100**, proofs are made against the enclosing larger district (for example, county or state). The finer district is disclosed only inside aggregate tallies that meet Appendix U §U.6.3's floor.

### F-R.9 Minting and Status
- The Civis is minted on verification of the §F-R.6.4 proofs and on DUN uniqueness.
- **Statuses:**
  - **Active**
  - **Paused** (heartbeat lapsed)
  - **Review** (flagged)
  - **Suspended — Death Match**
  - **Sealed** (deceased)
  - **Revoked** (fraud)

### F-R.10 Device Loss, Re-binding and Moving
- **(a) Re-binding.** A Freeholder who loses or changes a device re-binds in person with any Attester.
  - The Attester re-inspects the Citizenship Document.
  - The DUN matches the existing record.
  - The old Device Nullifier is revoked and a new one bound.
  - Voting history is never linkable across the re-binding.
- **(b) Social recovery is not an entry path.** Optional guardian recovery may restore access to a wallet's *encrypted backups*. It never substitutes for in-person re-binding.
- **(c) Moving.** A change of district requires only new Residency Proof before any Attester. The old district commitment is revoked and a new one inserted.
- **(d) One credential per device.** Each Civis is bound to one hardware-backed, non-exportable passkey. One device shall not hold more than one active Civis at a time. An enrollment or re-binding that would place a second active Civis on a device already holding one is refused. Any type of device may hold a Civis (F-R.11A.5); this rule limits count per device, not device type.
- **(e) Re-bind cooldown.** After a completed re-binding, a further ordinary re-binding of the same Civis is refused for **30 days** (founding default under FP.1.5; Ordinary). An emergency re-binding within the cooldown proceeds only with a second Attester from a different AAN, who re-inspects the Citizenship Document and records the emergency reason category (no applicant data) in the Enrollment Event Log.

### F-R.11 Heartbeats

- **(a) Mechanism.** A Heartbeat is a zero-knowledge **"still me" proof**. It shows that, within the stated window:
  - the device-bound, non-exportable passkey signed a fresh challenge
  - an on-device liveness check matched the enrolled template, with anti-spoofing
  - the Civis is not Sealed or Revoked

  **No image, template or biometric leaves the device.**
- **(b) Cadence.** Refresh is due **every 90 days**, with a **30-day** grace period.
- **(c) Missed heartbeat.**
  - After the grace period the Civis is **Paused**: voting, sponsorship, staking of new value, IDAO voting and jury service are suspended.
  - **Funds are never frozen, forfeited or redirected.**
  - Existing stakes stay in escrow, keep their refund rights, and stay subject to Appendix U.
  - Paused stakes are excluded from *live* mandate tallies (Appendix U §U.6).
  - Withdrawals require either a restored heartbeat or the custodian's estate process.
- **(d) Restoration.** One successful heartbeat restores Active status. After **24 months** Paused, restoration requires in-person re-binding.
- **(e) Device integrity.**
  - Heartbeat apps use platform attestation of app integrity where available.
  - Proofs from compromised devices are rejected or escalated a tier.
  - *Platform attestation services are a dependency on device makers. That dependency is disclosed and can be swapped (§F-R.19).*

**F-R.11.1 Tiered Assurance by Action.**

| Tier | Actions | Required |
|---|---|---|
| 0 | Reading, browsing, public data | None |
| 1 | Deliberation, sponsorship without value | Active Civis; heartbeat within cadence |
| 2 | Every Charter-level vote (Articles of Amendment, ratification, recall, fork and Continuity votes); internal elections; governance and IDAO votes; staking value up to **US$5,000**; LF-2 counting | Tier 1 + fresh passkey signature at the time of action |
| 3 | Jury service; Steward, office or attester-panel roles; stakes above **US$5,000**; withdrawals from long-paused Civis credentials | Tier 2 + liveness proof within 24 hours + death-oracle non-match within 12 months (§F-R.13) |
| 4 | Device re-binding; district change; restoration after a long pause; Review appeals | In-person Attester |

### F-R.11A Charter-Level Votes

**F-R.11A.1 Scope.** This section governs every vote of the Freeholder Assembly, the Ratification Vote and every internal election. Each is held at Tier 2. Fresh liveness and the per-action death check are **not** required to vote; they apply only to the Tier 3 actions of §F-R.11.1.

**F-R.11A.2 Frozen electorate.**
- (a) The electorate is fixed when the vote qualifies or is called. Its eligibility root is published to the Open Record that day.
- (b) Only credentials enrolled **at least 90 days** before that day are in the root. This blunts any rush of bulk enrollments aimed at a single vote.
- (c) The root holds commitments only. It never lists a name, a document or a DUN.
- (d) A Freeholder in the root who is later parked, sealed or found dead cannot vote; one who re-binds a device keeps their place.

**F-R.11A.3 Death check by heartbeat.**
- (a) For a vote, the death check is satisfied by the oracle non-match in the Freeholder's **latest heartbeat**, if that heartbeat is within **12 months** (§F-R.13(d)).
- (b) An oracle outage never stops a vote. While an oracle is down, votes proceed on the latest valid heartbeat; the outage, its length and the number of affected heartbeats (rolled up below the floor of 10) are logged to the Open Record.

**F-R.11A.4 Ballot Tokens.**
- (a) **Claim.** For each vote, every member of the Frozen Electorate may claim **exactly one** Ballot Token. The claim is a zero-knowledge proof of membership in the eligibility root plus a **per-vote nullifier** derived from the Freeholder's secret and the vote's identifier. A second claim with the same nullifier is rejected. The proof reveals nothing else, and the nullifier cannot be linked to a person, a credential or any other vote.
- (b) **The token.** A Ballot Token has **no monetary value**, **cannot be transferred**, is bound to the claimant's secret, and **expires** when the vote closes.
- (c) **Casting.** The vote is cast with the token. It carries a ballot encrypted to the threshold tally committee (§F-R.16(b)) and is recorded immutably on chain and in the Open Record. No ballot is readable before the tally; the tally publishes a count with a public proof that anyone can verify.
- (d) **Re-voting.** Until the deadline, the holder may cast again with the same token. The latest valid ballot supersedes every earlier one, and no one can tell from the record whether a ballot was superseded. This keeps votes receipt-free and blunts coercion.
- (e) **No crypto needed.** Claims and casts are submitted through a gas-sponsored relayer paid by the Republic. Voters never hold, buy or spend a cryptocurrency. Any party may run a relayer; a relayer sees only proofs and encrypted ballots, and a Freeholder may submit directly.
- (f) **Pilot.** Ballot Tokens are first run on a public testnet faucet, with the full audit, before any binding vote on mainnet (FP.5.5A(a)).

**F-R.11A.5 Device-neutral access.**
- (a) Any device may hold the Civis and cast a vote: a phone, a computer or a FIDO2 hardware key.
- (b) The client is open source and installable outside any app store. No single vendor's hardware, operating system or attestation service is required. Vendor attestation may be offered as an option and is never mandatory.
- (c) This is a conformance requirement. A release that fails it may not be used for any Republic vote.

**F-R.11A.6 Pre-certification audit.**
- (a) Before any result is certified, the Audit Division runs a published statistical audit on **aggregates only**: turnout, re-vote rates, enrollment age, by district and by Attester network.
- (b) Every cell must hold at least **10** voters. Smaller cells are rolled up before analysis. The audit never reads an individual ballot, nullifier or credential.
- (c) A cell whose pattern exceeds the published thresholds is flagged. Flagged cells go to the Civic Court (Article IX). **Only the flagged cells are held**; the rest of the result is certified on time, and the flagged cells are added or voided by the Court's ruling.
- (d) The method, the thresholds and every flag are published to the Open Record.

### F-R.11B Annual Random Re-verification

- **(a) Sample.** Each year, a verifiable random function draws **2%** of Active Freeholders (founding default under FP.1.5; Ordinary), by credential commitment only, for in-person re-attestation before any Attester.
- **(b) Window.** Each drawn Freeholder has **90 days** (founding default under FP.1.5; Ordinary) from notice to complete re-attestation. Notice is delivered to the device through the ordinary heartbeat channel and states the window and the consequences of (c).
- **(c) Failure to respond.** If the window closes without re-attestation, the Civis moves to **Paused** only after a further notice and an opportunity to appeal to a Review Jury (§F-R.15). Failure to respond **never** causes automatic revocation. Restoration is by completing the re-attestation, or by Review Jury overturn.
- **(d) Privacy.** The draw uses commitments only. No name, document, address or Attester-to-Freeholder link is produced. Aggregate completion rates are published above the privacy floor.
- **(e) Effect.** Successful re-attestation renews Device Binding and residency as under ordinary renewal and does not link voting history.

### F-R.12 Age Logic and the Age-Review Flag
- **(a) Source of age.**
  - Age is computed only from the document **date of birth**.
  - *The SSN is not used and cannot serve: SSNs never encoded age reliably, and since the Social Security Administration adopted randomized assignment in June 2011, their digits carry no geographic or chronological meaning.*
- **(b) Adulthood.** `adult` must be true at enrollment. Freeholders under the threshold may not enroll (default 18; set by law).
- **(c) Age-Review flag.**
  - If the date of birth implies an age at or above the **Age-Review Threshold** (default 110 years; adjustable by law), the EC carries `ageReviewFlag`.
  - At enrollment, a flag requires a second Attester from a different AAN to confirm.
  - For existing Freeholders, the wallet's ZK age predicate raises the flag when the threshold is crossed. The Civis then enters **Review** until the Freeholder completes a Tier 4 in-person check.
  - *The flag is never a presumption of fraud. It ensures that unusually long-lived records are seen by a human.*

### F-R.13 Death-Record Oracles

- **(a) Network.** **Three** independent Death Oracles operate under contract with the Operating Entity. They draw on different source classes, for example:
  - (i) state vital-records fact-of-death services
  - (ii) federal death data available to certified users
  - (iii) funeral-home and obituary aggregators

  Source access is subject to the eligibility rules of each source (LA-J4).
- **(b) Privacy-preserving lookup.**
  - The wallet forms a **blinded query** from its committed birth attributes.
  - Each Oracle answers through private set-intersection or oblivious-PRF matching with a **signed match or no-match bound to the commitment**, learning nothing on a no-match.
  - Oracles keep no query logs beyond **72 hours**, used only for abuse prevention.
- **(c) SSN-assisted query (optional).** If the applicant chose §F-R.5(f), the one-time keyed SSN query is performed at enrollment only.
- **(d) When.** Death checks run at three points:
  - at enrollment
  - at least every **12 months**, as part of a heartbeat
  - before any Tier 3 action (stakes above US$5,000, withdrawals from long-paused credentials, jury service and office roles)

  For Tier 2 actions, including every vote, the latest heartbeat's check within 12 months is enough (§F-R.11A.3). An oracle outage never blocks a vote and is logged.

  *A heartbeat that omits a required check is invalid. A wallet controlled by a conspirator therefore cannot "skip" the check, because the Oracle signatures are bound to the committed attributes.*
- **(e) Decision rule: 2-of-3.**
  - When **two of three** Oracles return a match, the Civis moves to **Suspended — Death Match** and the device is notified.
  - A single match leads only to a silent re-query at the next cycle.
  - A **rebuttal window** of **30 days** follows. Any in-person Tier 4 check by the holder restores Active status, and the false match is reported to the Oracles.
  - Absent rebuttal, the Civis is **Sealed** and entered in the memorial ledger (F-R.13).
  - The holder, an estate or a guardian may appeal to a Review Jury (§F-R.15).
- **(f) Funds at death.** Sealing never moves funds. The custodian handles estate claims under applicable law (Appendix U §U.12.10).

### F-R.14 Flags and Denials

Any of the following routes a case to **Review**:
- an Attester's refusal
- an Age-Review flag not resolved by a second Attester
- a DUN collision not explained as a re-binding
- a single-oracle anomaly that persists
- integrity alerts
- an Attester Integrity Panel finding against the issuing Attester

The applicant or Freeholder is told the reason category, and the evidence where lawful, and may appeal under §F-R.15.

### F-R.15 Review Juries (Appeal, Not Entry)

- **(a) Role.** A Review Jury may **uphold or overturn** a flag, denial, suspension or seal.
  - **It may never waive the requirement of a Citizenship Document or Residency Proof.**
  - **It may never enroll a person who has presented none.**
  - Freeholder vouching is an escalation and appeal mechanism only. It is never an entry path.
- **(b) Selection.**
  - **7** jurors are selected by verifiable random function from Tier-3-eligible Freeholders of the same district, or of the enclosing district where the set is small.
  - Selection happens **after** the case is filed.
  - No juror serves more than **2** cases per 12 months.
- **(c) Conflicts.** Each juror makes a zero-knowledge no-conflict attestation and recuses if they are:
  - a Related Party (Appendix U §U.3) of the applicant or the Attester
  - in the same household
  - an employer or employee of either
  - involved in the original decision

  Covered Persons may not serve.
- **(d) Anti-collusion.**
  - Jurors are anonymous to each other and to the parties until the verdict.
  - Each juror reviews the redacted record and votes **independently by commit-reveal**, before any optional moderated deliberation and a final commit-reveal vote.
  - Offering, giving or accepting anything of value for a juror's vote is prohibited. Breach voids the verdict, refers the matter for clawback and penalties under U.15A, and triggers re-hearing.
  - Patterns of overturns concentrated by Attester, network or locality trigger an audit.
- **(e) Evidence and hearing.**
  - The applicant may present new documents before a fresh Attester, who reports to the jury, and may address the jury in person or by video.
  - Jurors see only what is needed: document *types* examined, flag reasons, Attester reports. **No copies of documents are ever given to jurors.**
- **(f) Decision.**
  - Overturning requires **5 of 7**.
  - A verdict is final except on new evidence or proof of jury misconduct.
  - The decision is published as a hash with its reason category only.
- **(g) Juror stipend.** Jurors receive a flat stipend from the Treasury. *It is never contingent on the outcome.*
- **(h) Outside status challenges.**
  - No Civis is flagged, suspended or revoked on the basis of an outside list, bulk data match or unsupported allegation alone.
  - A challenge is acted on only when it is individual and supported by evidence. The Freeholder receives notice and keeps full standing while the matter is open.
  - The Freeholder may answer by re-attestation before a fresh Attester (§F-R.15(e)), and any adverse outcome is appealable to a Review Jury under this section.
  - The number of outside challenges received and their outcomes are published in the Legal Pressure Log (CW.9.5), with no identity.
- **(i) Officeholders under outside pressure.** An Attester, Steward or other officeholder who is asked or ordered by anyone outside the Republic to act against a Civis on the basis of an outside list or bulk data match:
  - refers the request to counsel under CW.9.6 and takes no action on it alone (§F-R.15(h));
  - receives counsel and indemnity under CW.9.1(d) for a good-faith refusal or referral;
  - is never penalized under §F-R.17 for a good-faith referral; and
  - each such request is counted in the Legal Pressure Log (CW.9.5), with no identity.

### F-R.16 Coercion Resistance

- **(a) Re-voting.** In every Republic vote, a Freeholder may vote again any number of times until close. **Only the last valid vote counts.**
- **(b) Receipt-freeness.**
  - Votes are encrypted to a **threshold tally committee**, with no single coordinator, using an anti-collusion design of the MACI type.
  - The committee size, threshold and independence grouping are published in the Stack Register and may not fall below **5** members, a threshold of **ceil(2/3)** of members, and **3** independent key-holding groups.
  - Tallies are published with zero-knowledge proofs of correct counting.
  - **A voter cannot prove to anyone how they voted.**
- **(c) Secret key change.**
  - A Freeholder may privately rotate their voting key at any time. The rotation message is indistinguishable from a vote.
  - A coercer who obtained a key cannot tell whether it is still valid.
- **(d) Anti-coercion without a physical path.** Votes are never cast in person. A Freeholder under pressure is protected by re-voting (§F-R.16(a)), which supersedes any earlier ballot, and by a private device re-bind (§F-R.10): the coerced device then fails silently, and the Freeholder votes again from the new one before close. In-person Attester visits serve only enrollment, re-binding and rebuttals, never the casting of a vote.
- **(e) Heartbeat coercion.**
  - Heartbeats reveal nothing about votes or stakes.
  - A Freeholder who fears a household abuser may ask any Attester to re-bind privately to a new device (§F-R.10). The old device then fails silently.
- **(f) Vote-buying signals.** Unusual patterns (vote reversals clustered in time and place, key-change bursts) trigger audits. They never trigger scoring of Freeholders.

### F-R.17 Attester Fraud: Detection and Penalties

- **(a) Detection.** The Attester Integrity Panel, an independent body drawn from multiple AANs plus randomly selected Freeholders, monitors:
  - per-Attester enrollment rates
  - Age-Review and death-match rates per Attester
  - DUN collision rates
  - geographic and timing anomalies
  - **mystery-applicant audits** using lawful test scenarios
- **(b) Penalties** are cumulative and proportionate:
  - (i) suspension of signing keys
  - (ii) forfeiture of the bond or insurance claim
  - (iii) revocation of accreditation and a public record on the Open Record
  - (iv) referral to the commissioning authority (for notaries, the state commissioning office) and to law enforcement
  - (v) civil recovery of costs
  - (vi) for an AAN that fails to supervise, suspension of the whole network
- **(c) Due process.** Attesters receive notice, a summary of the evidence, and a hearing before the Panel, with appeal to a Review Jury of Freeholders (§F-R.15). A suspension of a whole network under (b)(vi) is equivalent to revocation of accreditation and stands only if confirmed by Major Resolution of the Freeholder Assembly (FA.4A.3). Liability under (f) is imposed only on a Civic Court finding after notice, hearing and appeal (Invariant 23; Article IX), and the Attester may appeal that finding under CC.8.
- **(d) Affected Freeholders.** Credentials issued by a fraudulent Attester are moved to **Review**, not revoked.
  - Holders have **90 days** to re-attest before any other Attester.
  - Where re-attestation succeeds, Active status is restored and history is unaffected.
- **(e) Applicant fraud.** Presenting forged or another person's documents, or false declarations, leads to:
  - Revocation
  - an Open Record entry of the revocation (no identity)
  - referral as the law permits (LA-J6)
- **(f) Attester liability for proven fraudulent enrollments.** When the Civic Court finds that an identity an Attester enrolled was fraudulent, that Attester:
  - (i) forfeits a share of the fidelity bond or insurance claim on the following scale (founding defaults under FP.1.5; Ordinary), counted by Civic Court findings against that Attester in any rolling **10 years**:
    - first finding: **25%** of the bond, and attestation standing suspended for **12 months**
    - second finding: **50%** of the bond, and attestation standing suspended for **36 months**
    - third or further finding: the **remaining** bond, and attestation standing **revoked**
  - (ii) has signing keys suspended for the same period as the standing suspension or revocation under (i)
  - (iii) remains subject to the other penalties of (b) where they apply
  - Forfeited amounts are applied first to the costs of re-attestation of affected Freeholders under (d), then to the Whistleblower Pool (U.15A) where any remainder exists.

### F-R.18 Privacy Guarantees and Data Retention

**(a) Guarantees.**
1. The Republic stores no personally identifying information about Freeholders.
2. No Attester keeps copies.
3. Biometrics never leave the device.
4. No SSN is collected; the optional query is keyed, in memory and ephemeral.
5. No member registry exists.
6. Per-context nullifiers prevent linking a Freeholder's actions across contexts.
7. Death Oracles learn nothing on a no-match.
8. Juries see redacted, minimal records.
9. Ephemeral Enrollment Signals are never linked to a Civis and are deleted within the published window (§F-R.5(j)).
10. No browser fingerprinting and no long-term IP logs.

**(b) Retention schedule.**

| Data | Holder | Retention |
|---|---|---|
| Documents, images, numbers, addresses, DOB | Attester device | **Session memory only; erased at session end** |
| Liveness template, birth attributes, salt, device keys | Freeholder's device (secure hardware) | Until the Freeholder deletes or re-binds |
| Enrollment Event Log (AAN ID, Attester ID, timestamp to the hour, credential-serial hash; **no applicant data**) | AAN | **5 years**, for audit; *subject to state notary journal law if enrollment is a notarial act (LA-J1)* |
| Commitments, DUNs, nullifiers, status | Open Record | Permanent (contains no PII) |
| Death-oracle query logs | Oracle | ≤ 72 hours |
| Review case files (redacted) | Civic Court (Article IX), encrypted | 90 days after final decision; then only the decision hash |
| Attester fraud files | Integrity Panel | Duration of proceedings + **7 years** |
| Ephemeral Enrollment Signals (raw) | Attester / AAN enrollment path | **≤ 72 hours**; then deleted; aggregates only thereafter (§F-R.5(j)) |

**(c) Legal process.** The Republic will answer lawful process truthfully, but by design it has no identifying data to produce. Value-bearing stakes are held by the licensed custodian under U.21.2; the custodian holds no staker identity record, and third-party payment rails may keep their own legally required records outside the Republic's control (U.15E.5).

### F-R.19 Threat Model

| Threat | Vector | Primary controls | Residual |
|---|---|---|---|
| Sybil / double enrollment | Same person, second device or second Attester | DUN via threshold OPRF; in-person presence; liveness binding; Device Binding (§F-R.10(d)); Ephemeral Enrollment Signals (§F-R.5(j)); Random Re-verification (§F-R.11B); rate limits | Inconsistent birth records; corrupt Attester; recruitment of real persons |
| Foreign or non-citizen capture | Forged or purchased documents; straw applicants | Original Citizenship Document; trained examination; optional ePassport chip check; liveness; Attester bonds; audits | High-quality forgeries; genuine documents of impostors (no lost/stolen database check by design) |
| Dead kept on the books | Conspirators keep the device and pass heartbeats | 2-of-3 Death Oracles bound to commitments; liveness match; Age-Review at 110; annual checks; Tier 3 gates | Deaths missing from all sources; liveness spoofing on compromised devices |
| Attester corruption / collusion | Mass false enrollments | Plural AANs with concentration caps; Integrity Panel; mystery audits; bonds; scaled Attester liability (§F-R.17(f)); revocation; second Attester for flags | Short-lived fraud before detection |
| Single-gatekeeper failure | One network or service withdraws | ≥2 AANs per state; no network required; oracle and platform dependencies swappable | Device-platform attestation dependency |
| Device theft / takeover | Stolen phone | Non-exportable passkey + on-device liveness; Tier 2–3 freshness; in-person re-binding with cooldown (§F-R.10(e)) | Coerced liveness |
| Coordinated fake-identity wave | Paid or organized real-person enrollments; bot-assisted bursts | Ephemeral Enrollment Signals; Pattern Referral (§CW.4.6); Attester liability; Random Re-verification | Real-person recruitment cannot be fully prevented |
| Coercion / vote buying | Family or employer pressure; paid voting | Re-voting; receipt-freeness; secret key change; private device re-bind | Persistent physical coercion |
| De-anonymization | Timing, small districts, cross-context linking | Batching; minimum set sizes; per-context nullifiers; no PII on-chain | Metadata at the network layer |
| Oracle compromise | False death matches; or suppressed matches | 2-of-3; signed responses; rebuttal window; jury appeal | Correlated source errors |
| Jury capture | Bribery; collusion | VRF selection after filing; anonymity; commit-reveal; caps; audits | Small-district jury pools |
| Exclusion | Citizens without ready documents, disabled or rural citizens | Free enrollment; mobile Attesters; accepted linking documents; expired passports accepted; shelter and care-facility letters; accessibility duty (§F-R.20(b)) | Cost and access of documents |
| Compelled disclosure | Subpoena to the Republic or Attesters | Nothing retained | Custodian KYC for value-bearing stakes |

### F-R.20 Legal Notes (preliminary; not legal advice; to be validated by counsel)

- **(a) State notary law.**
  - Notaries are commissioned and regulated by each state. Many states require a **journal** of notarial acts recording signer identification, and some require thumbprints for certain acts. Some states restrict notaries from certifying copies of vital records.
  - If enrollment is a **notarial act** (for example, a jurat on the declaration), journal requirements may conflict with "keep no copies".
  - If it is **non-notarial**, the notary must not use their seal or imply official capacity.
  - Either way, notary fee caps and advertising rules (including state rules on notaries and immigration-related services) may apply.
  - See LA-J1.
- **(b) Access and disparate impact.**
  - Requiring documentary proof of citizenship mirrors debates over voter-ID and proof-of-citizenship laws. Many eligible citizens lack ready access to such documents, with burdens falling unevenly by age, income, race and sex (for example, name changes on marriage).
  - The Republic is a private body, so constitutional voting-rights doctrine does not apply directly. But civil-rights statutes, accessibility law and reputational legitimacy do.
  - **Design duty:** free enrollment; mobile and home-visit Attesters; acceptance of expired passports and linking documents; accessible devices; published access metrics by region.
  - Requiring US citizenship for **contract-like** features (staking, IDAO participation) may raise **alienage-discrimination** questions under 42 U.S.C. §1981 and some state civil-rights laws.
  - See LA-J2–J3.
- **(c) Privacy and biometric law.**
  - On-device-only biometrics with no transfer to the Republic reduce, but may not eliminate, exposure under biometric statutes (for example, Illinois BIPA).
  - Library participation must respect state library-records confidentiality laws.
  - Credit-union Attesters remain subject to their own privacy obligations.
  - The death-data sources carry access-certification and use restrictions.
  - Keyed handling of SSNs is required by design, and state SSN-protection laws should be checked.
  - See LA-J4–J5.
- **(d) Applicant fraud.** False claims of citizenship and use of false passports may be federal crimes. Whether and how to warn applicants (and whether to swear declarations) is a counsel question (LA-J6).
- **(e) Not an official process.** Republic enrollment is not voter registration and confers no legal status. Interfaces must say so, to avoid confusion with official election processes.

### F-R.21 Related Provisions
- (a) Custodian identity checks for value-bearing stakes are a separate, regulated process. Their data never flows to the Republic (Appendix U §U.21.2).
- (b) The no-personal-data guarantee of §§F-R.6.4 and F-R.18 applies to every Freeholder. Public-role data of a Public Office Account (§F-R.24.4) is the sole, enumerated exception.
- (c) The bars on officials and candidates in Appendix U §§U.14A.7(a), U.14A.9(c) and U.15.5(b), (h) apply through the Parked Set (§F-R.25). Internal offices use Service Names (§F-R.26).
- (d) Each enrollment is performed by a single accredited Attester, and uniqueness is enforced by threshold computation across Accredited Attester Networks (§F-R.7(b)).

**F-R.22 Ceremonial Recognition.** At a library desk or a notary's table, a Freeholder shows who they are, once, to someone answerable for the truth. The record of it is burned the same hour, and what remains is a proof that a living Freeholder stands here, and only one. Each season the Freeholder's own hand renews it. When at last they are gone, the Republic does not pretend otherwise. It seals their place and remembers their service.

**F-R.23 Binding.** This Appendix is bound to the Charter Hash. **§§F-R.2, F-R.5(a) (in-person enrollment; no government digital ID), F-R.5(f) (no SSN collection), F-R.6.4 (no PII stored), F-R.8(a) (no registry), F-R.11(c) (pause, not funds), F-R.15(a) (juries cannot enroll), F-R.24.6(a) (staff delegates separate from Freeholder accounts; staffers keep Freeholder anonymity) and F-R.24.7(c) (restrictions enforced without de-anonymization)** are entrenched: they may be strengthened but never diminished. Any fork that stores identities, accepts a single gatekeeper, or admits Freeholders by vouching is a Non-Conformant Fork (FA.7.2(b)) and may not carry the name, the treasury or the commons.

---

### F-R.24 Public Office Accounts: Onboarding, Staff Delegates & Audit

**F-R.24.1 Nature.**
- A Public Office Account (POA) is the **only** kind of named, non-anonymous account in the Republic (Appendix U §U.14A).
- It is **separate from Freeholder status**. Its onboarding path is distinct from §§F-R.5–F-R.9, and it gives no Freeholder rights.
- A person who is also an enrolled Freeholder has that Civis **parked** for the duration of their candidacy or office, plus a cooling-off period (§F-R.25). The two are never linked.

**F-R.24.2 Eligibility.**
- (a) **Elected officeholders** at any level, including persons appointed to fill an elective vacancy.
- (b) **Qualified candidates** for elective office: persons who have filed the official candidacy documents for that office and have not withdrawn or been disqualified. Examples:
  - for federal office, a Statement of Candidacy filed with the FEC and/or ballot qualification by the state
  - for state and local office, the declaration or certification filed with the competent election office
- (c) **Excluded at launch**:
  - judges and judicial candidates, because judicial-conduct rules restrict pledges about issues likely to come before the court (LA-L5)
  - appointed officials and career civil servants

**F-R.24.3 Verification of the Principal.** All of the following are required:
1. **Identity.** An in-person (Tier 4) check by an accredited Attester (any AAN). The Attester matches a physical government photo ID to the name on the official filing.
   - **Unlike Freeholder enrollment**, the Attester records the *type* of ID inspected and the filing references, and both are published.
   - ID numbers, date of birth, home address and images are **not** recorded.
2. **Office or candidacy.** The **Office Oracle** confirms it from **at least two** official sources. Examples:
   - the FEC or state or local filing record
   - the certificate of election, or the oath-of-office record
   - the official roster of the legislature or government
3. **Official-channel confirmation.** A one-time code is sent to an official or campaign contact channel **listed in public filings or official directories** (for example, the official office's government domain email or the committee's filed address). The principal must return it. *This blocks impersonation.*
4. **Public-naming consent.** The principal consents in writing to public naming, scoring and the Audit Log, and accepts the guardrails of Appendix U §U.14A.7.
5. **Principal key.** The principal binds a device-bound, non-exportable passkey. **Only this key may sign pledges, pledge withdrawals and delegate changes.**

**F-R.24.4 What Is Public about a POA.**
- name as filed
- office or office sought
- jurisdiction and district
- party as listed on the ballot (if any)
- filing and oracle references
- term or candidacy dates
- pledges, posts and scorecard
- delegate names and roles
- the Audit Log

**Never published or stored:** home address, personal contact details, family members, ID numbers, date of birth or images. *The no-PII guarantee of §F-R.6.4 continues to apply to every Freeholder. This section is its only exception, and it covers only the public-role information listed here.*

**F-R.24.5 Principal Accountability.**
- The principal is **accountable for every post and action** made from the POA, including those by delegates.
- **Pledges** (championing, withdrawal, edits to pledge text), **delegate appointment and removal**, and **capacity policy** (Official vs Campaign) require the **principal's own signature**.

**F-R.24.6 Staff Delegates.**
- (a) **Separate credential.** A staffer acts only through a **Staff Delegate Credential**.
  - It is **entirely separate** from the staffer's own Freeholder Civis, with separate keys and no link.
  - **The staffer keeps full Freeholder anonymity.** The delegate credential may never be used for any Freeholder action, and the Freeholder Civis may never be used for any POA action.
- (b) **Verification.** Each delegate is:
  - (i) verified in person (Tier 4) by an Attester, matching a physical photo ID to the name given
  - (ii) appointed by a principal-signed appointment naming their role
  - (iii) where available, confirmed against an official staff listing or employment record (optional)
  
  The delegate's **name and role are public**.
- (c) **Attribution.** Every delegate post or reply shows *"Posted by [Delegate Name], [Role], on behalf of [Principal]"*.
- (d) **Roles** (role-based permissions):

  | Role | May | May not |
  |---|---|---|
  | **Communications Delegate** | Post progress updates; reply publicly to Freeholder questions; tag posts Official or Campaign within the principal's policy | Champion, withdraw or edit pledges; change delegates; delete others' posts |
  | **Records Delegate** | Attach public-record references; respond to verification queries | Post statements; reply; pledge changes |
  | **Principal** (not delegable) | Everything, including pledges and delegate management | — |
  
  - A delegate may *draft* a pledge change. It takes effect only on the **principal's signature**.
- (e) **Revocation and lapse.** Access ends in any of these ways:
  - **Instant revocation** by the principal at any time.
  - **Automatic removal** when the staffer leaves. The principal must record departures within **7 days**, and every delegation also lapses unless re-confirmed by the principal every **90 days**.
  - **Automatic removal of all delegates** when the term or candidacy ends (Appendix U §U.14A.9).
  
  Revoked credentials are listed in a public revocation set.
- (e2) **Delegate safeguards.**
  - Each delegate attests that serving is consistent with any Hatch Act or employer rules that apply to them (LA-L5).
  - A security escalation path is available to delegates facing harassment (LA-L4).
- (e3) **No dual-hatting for delegates**. While registered, a staff delegate may not hold or stand for any internal Republic office (§F-R.26), and for **12 months** after leaving the role. Delegate DUNs are held in a Delegate Set for this check.
- (f) **Covered status.** Delegates are Covered Persons (Appendix U §U.3(b)). The bars of Appendix U §U.14A.7(a) extend to them for tokens their principal champions. These bars are enforced through §F-R.24.7 without revealing the staffer's Freeholder identity.
- (g) **Capacity tagging.** Delegates on official (government-paid) staff may post only in **Official** capacity, and campaign staff only in **Campaign** capacity, unless the principal's recorded policy says otherwise (LA-L6).

**F-R.24.7 Restricted Sets: How POA Bars Reach Anonymous Freeholder Accounts.**
- (a) At POA or delegate verification, the Attester computes the person's **Document Uniqueness Nullifier** (§F-R.7(b)) by the same threshold process used for Freeholders, without learning any Civis.
- (b) The DUN is added to:
  - the **Parked Set** (§F-R.25), for every principal, whether officeholder or candidate. Because the Freeholder account is fully frozen, the per-token bars on officials and candidates are covered automatically.
  - each championed token's **Champion-Restricted Set**, for **staff delegates** only, since they keep their active Freeholder accounts
- (c) Any Freeholder action covered by Appendix U §U.14A.7(a) requires a zero-knowledge proof that the actor's DUN is **not** in the relevant set. The same applies to IDAO voting, juries, Steward and Attester roles (Appendix U §U.5.11; §F-R.15(c)).
  - *The proof reveals nothing else. No one learns which Civis, if any, belongs to an official or staffer.*
- (d) Removal from the Parked Set follows §F-R.25.6. Removal of delegates from Champion-Restricted Sets follows Appendix U §U.14A.9(c).

**F-R.24.8 Public Audit Log.** Every POA has a **public, append-only Audit Log** recording, with timestamps and the acting principal or delegate's name and role:
- delegate appointments, role changes, re-confirmations, revocations and departures
- every post, reply, edit and deletion (deletions keep a tombstone with the content hash)
- every pledge, withdrawal and pledge-text edit, with the principal's signature reference
- capacity tags
- verification and oracle events (office confirmed, candidacy ended, archived)

The Log is part of the POA record and survives archiving.

**F-R.24.9 Retention.**
- POA public records are retained as set out in Appendix U §U.14A.9.
- Attester verification records for POAs and delegates (ID type, filing references, Attester ID, date) are retained for **the term plus 7 years** for audit.
- A delegate's public name stays in the Audit Log for the life of the POA record. After the POA is archived, the delegate's name may be reduced to initials and role on request, except for posts that are the subject of a pending dispute.

---

### F-R.25 Parking: Freeholders Who Run for or Hold Real-World Office

**F-R.25.1 Principle.** *A person cannot be both a named holder of public power and an anonymous voice among the Freeholders.* When a Freeholder enters public life, their Freeholder account is **parked**: set aside quietly, intact and unlinkable, until they return.

**F-R.25.2 Trigger.** Parking applies from the earlier of:
- (a) the date the Freeholder files to become a candidate for, or is appointed or sworn into, any elective public office (the POA eligibility of §F-R.24.2(a)–(b)), whether or not they open a POA
- (b) their POA verification under §F-R.24.3

The Freeholder **must self-park** under (a) within **7 days** of filing.

**F-R.25.3 Mechanism: automatic and discreet.**
- (a) At POA verification, or on self-parking, the person's Document Uniqueness Nullifier (DUN) is placed in the **Parked Set**.
  - The Parked Set includes the Champion-Restricted Set of §F-R.24.7 for officials and candidates.
  - Self-parking is done from the Freeholder's own wallet by a zero-knowledge proof that inserts the DUN, without revealing the Civis.
- (b) Every Freeholder action, at every tier, requires a zero-knowledge proof that the actor's DUN is **not** in the Parked Set. *A parked account therefore simply cannot act.*
  - **No per-account "parked" flag, event or status is ever written to the Open Record.**
  - No one, including the Stewards, the Council, the Attester and the POA's own staff, learns which Civis was parked.
- (c) Self-parking is mandatory. **Acting through an account that should have been parked is a Charter breach**, and nullifiers make it detectable after the fact. The remedies are:
  - voiding of the tainted actions where they can be identified
  - Civic Court sanctions

**F-R.25.4 What a parked account can and cannot do.**

| Frozen while parked | Still allowed |
|---|---|
| Voting in any Assembly, ratification, recall or district vote | **Withdrawing staked principal** (refund-only action under Appendix U §U.15.5(h); *pause, not funds*) |
| Sponsoring, staking, drafting, editing Idea Tokens; Clean Vote petitions | Heartbeats (optional; missed heartbeats while parked carry no penalty) |
| Civic Signal shadow ballots | Reading all public content |
| Jury service; IDAO voting; Attester, oracle, tally or panel roles | — |
| Holding or standing for any internal Republic office (§F-R.26; Founding Provisions IO.7) | — |
| Giving peer skill attestations (§F-R.27) | — |

**F-R.25.5 Unlinkability.**
- (a) No record of any kind connects a parked Civis to a POA. The POA and its scorecard are built from the POA onboarding path alone (§F-R.24).
- (b) **No score carries over in either direction.**
  - A POA scorecard never attaches to a Freeholder account.
  - Nothing from the person's Freeholder history ever informs the POA's record. *Freeholders have no scores in any case (U.14.4).*
- (c) The person's internal **Service Name** (§F-R.26), if any, is suspended for the same period. Timing signals are masked by the Randomized Standard Delay and cover patterns of §F-R.25.7.

**F-R.25.6 Return.**
- (a) **Cooling-off.** A person may unpark **24 months** after the later of:
  - the end of their candidacy (withdrawal, failure to qualify, defeat, or certification of a result they lost)
  - leaving office

  The period matches the U.3 Lookback Period. *Someone who never qualified, and withdrew within 30 days of filing, cools off for 6 months instead.*
- (b) **How.** The person re-attests in person (Tier 4) at any Attester. The Attester's device:
  - confirms the cooling-off has elapsed, using the Office Oracle's public end dates matched against the DUN
  - removes the DUN from the Parked Set

  The original Civis then resumes, with no record of where it has been.
- (c) **Clean return.** No POA record, pledge status or scorecard follows the person back. Their returned account is an ordinary, unscored Freeholder account.
- (d) **Running again** during or after cooling-off simply re-parks the account.

**F-R.25.7 Randomized Standard Delay and Cover Patterns.**

*Purpose: no publicly observable change on the Republic's side may reveal that someone has entered public life.*

- (a) **The freeze is immediate. Only the visible signal is delayed.**
  - Parking takes effect at once: the Freeholder account is frozen and the Role Key is revoked.
  - **What is delayed is every public sign of it.** The delay never creates a window of dual-hatting.
- (b) **Randomized Standard Delay (RSD).** Every public change of Service Name status, for **any** reason, is published only after an independent random delay drawn uniformly from **30 to 120 days**. This covers:
  - resignation
  - vacancy
  - leave
  - return
  - a new candidacy for internal office
  - reactivation after unparking (with a separate draw of **0 to 60 days**)

  The delay is drawn on-chain by a verifiable random function, and applies to **every** status change. *A parking-related change is therefore indistinguishable from an ordinary one.*
- (c) **Standard leave as cover.**
  - Every internal officeholder takes **2** randomly scheduled **standard leaves** per year, each of **2 to 6 weeks**, drawn by the same random function.
  - During the RSD that follows a resignation, the Service Name shows **"on standard leave"**, exactly as in a routine leave.
  - Role votes missed on leave are recorded as "absent (leave)", whatever the reason.
  - Quorum and vacancy rules count leaves the same way, whatever their cause.
  - Standard leaves do **not** count against participation metrics (Founding Provisions IO.5.2).
- (d) **No activity timestamps.**
  - Service Name profiles never display "last active" times or activity feeds.
  - Out-of-office Service Names show activity only at year granularity ("served in office during [year]").
  - Role actions are shown with their dates only while the person is in office, and those actions are public by design.
- (e) **Batched, padded Parked Set.**
  - Insertions into and removals from the Parked Set are published only in fixed batches every **30 days**.
  - Each batch is padded with **at least 20** indistinguishable dummy commitments, inserted and expired on a random schedule.
  - Set size is reported only in rounded bands of **100**.
- (f) **Freeholder-side cover.** Parked Freeholder accounts were already invisible per account (§F-R.25.3(b)). In addition, wallets send periodic cover traffic (dummy heartbeats and proof requests) on the same schedule whether the account is active, paused or parked. *Network observers cannot tell them apart.*
- (g) **Sealed true dates.**
  - The true dates of resignation and parking are held under seal by the trustee and counsel (FP.7).
  - They may be opened only by order of a Civic Court panel, in a proceeding about a breach of the no-dual-hatting rule or of parking, or as FP.7.5 compels.
  - *The delay protects privacy. It is never a shelter for misconduct.*
- (h) **Limits.** RSD and cover patterns defeat **timing inference from Republic data**. They cannot defeat:
  - stylometry
  - self-disclosure
  - outside information, such as a public candidate filing combined with knowledge of who a Service Name is

  The residual-risk statement in §F-R.26.6 still applies.

---

### F-R.26 Service Names: Pseudonymous Accounts for Internal Republic Offices

**F-R.26.1 Principle.** *Inside the Republic, the role is named, not the person.* Holders of internal offices are **pseudonymous**, but everything they do in office is public and scored. The offices covered are:
- the Elected Council
- Civic Court Magistrates
- Treasury Stewards
- before ratification, the Founding Stewards
- any office later created by amendment

These are listed in Founding Provisions IO.2.

**F-R.26.2 Service Name.**
- (a) A Freeholder who wishes to stand for any internal office creates **one Service Name for life**: a pseudonym chosen from a published, neutral naming scheme. It is bound to a separate, device-bound **Role Key**.
- (b) **Uniqueness.** At creation, the Freeholder proves in zero knowledge that their DUN has never created a Service Name before, using a service-context nullifier. *There is one Service Name per person, so a bad record cannot be shed by starting over.*
- (c) **Separation.**
  - The Service Name is **never linked** to the Freeholder's Civis.
  - The Freeholder keeps voting anonymously as a Freeholder. Their Freeholder votes are unlinkable to the Service Name, under the same separation rule as staff delegates (§F-R.24.6(a)).
  - Role actions are taken only with the Role Key.
- (d) A Founding Steward's pseudonym (Founding Provisions FP.6.2) **is** that person's Service Name. Any Founding Steward record therefore follows them into any later candidacy.

**F-R.26.3 Legal identity (sealed).** Before taking office, an officeholder's legal identity is verified in person (Tier 4) and **sealed** with the trustee and counsel on the FP.7 model. This is needed because Council members and Treasury Stewards act as fiduciaries of the Charter Trust and the Operating Entity.
- That identity is **never** disclosed to voters, other officeholders, or the public, except as FP.7.5 compels.
- *Candidates who are not elected are never identity-verified at all.*

**F-R.26.4 Eligibility checks at candidacy and in office.** Each candidate and officeholder must prove in zero knowledge, at filing and at every role action:
- (a) an Active Civis at Tier 3, without revealing which one
- (b) that their DUN is **not** in the Parked Set (**no dual-hatting**, IO.7)
- (c) any district requirement of the office

**F-R.26.5 Public by design.** Every role action is signed with the Role Key and recorded in the public **Role Ledger** under the Service Name. These include votes, resolutions, rulings, approvals, recusals, statements and missed deadlines. Actions are scored under Founding Provisions IO.5.

**F-R.26.6 Residual linkage risks (disclosed).** Pseudonymity can be eroded by:
- writing style
- the timing of activity. *This is largely neutralized for Republic data by §F-R.25.7: randomized delay, standard leaves, no timestamps, and a padded Parked Set.*
- skill attestations that are too specific
- self-disclosure

Mitigations include:
- coarse skill categories (§F-R.27.4)
- a bar on self-identification (Founding Provisions IO.4)
- the ban on unmasking (FP.7.4)

*No pseudonym is guaranteed against a determined, well-resourced adversary.*

---

### F-R.27 Attested Skills

**F-R.27.1 Definition.** An **Attested Skill** is a verifiable claim that a Service Name holds a skill, qualification or record of service. It can be checked by anyone, **without revealing who the holder is**.

**F-R.27.2 Sources.**
- (a) **Credentialing bodies.** Accredited educational institutions, state licensing boards and recognized professional certification bodies, registered as **Skill Issuers** alongside the Accredited Attester Networks (F-R.4).
  - The issuer gives the person a credential in their own wallet, through the issuer's ordinary process, and so knows only that it issued a credential.
  - The holder presents it **unlinkably** to their Service Name, using a selective-disclosure, zero-knowledge presentation (for example, BBS-style signatures). The issuer never learns where, or under what name, the credential was used.
  - Revocation is checked through privacy-preserving status lists.
- (b) **Verified Freeholders (peer attestations).** A Freeholder with an Active Civis at Tier 2 or higher may attest that a Service Name showed a specific skill in **Republic work they personally observed**, such as role actions, IDAO deliverables, published analyses or Civic Court rulings.
  - Each attestation is anonymous and limited to one per attester, per Service Name, per skill, enforced by nullifier.
  - Self-attestation is blocked by DUN check.
  - Each attestation cites the Open Record entries it relies on.
  - A skill is displayed only once it has **5** or more peer attestations, and it is shown as a count.
  - Brigading detection applies (Appendix CS §CS.10).
- (c) **The Republic Service Record.** This is automatically generated from the Role Ledger, for example "served 24 months as Treasury Steward; budget adopted on time 4 of 4."

**F-R.27.3 Integrity.**
- No value may be offered, given or received for any attestation (U.15 applies by analogy).
- False attestation is a Charter breach.
- Peer attesters may withdraw their attestations.
- Issuer credentials lapse on revocation or expiry.

**F-R.27.4 What may not be attested, and coarseness.**
- (a) **Never attestable:** identity or demographic traits (name, race, ethnicity, sex, gender, religion, national origin, disability, age beyond "adult"), party affiliation, employer name, or any specific institution name.
- (b) **Shown coarsely:**
  - Credentials appear only as **category and level**. Examples: "licensed attorney (U.S.)", "CPA, active", "master's degree, statistics", "10+ years' experience, civil engineering".
  - A category is shown at a given granularity only if at least **1,000** people nationally hold it at that granularity. Otherwise the display is generalized.
- (c) Attested Skills are **inputs for voters**, not scores. They never weigh votes and never touch any Freeholder account.

**F-R.27.5 Use outside internal offices.** Freeholders may use Attested Skills elsewhere, for example to qualify as IDAO contractors or Methodology Panel members, where the relevant appendix requires them. They are never required for ordinary Freeholder status and never used for eligibility to vote.
