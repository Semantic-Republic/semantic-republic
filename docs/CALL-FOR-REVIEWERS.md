# Call for Reviewers and Stewards

The Semantic Republic is an association of U.S. citizens, called Freeholders, who organize within their districts to carry shared ideas forward through lawful channels. Its [Founding Charter](FOUNDING-CHARTER.md) and code are open to examination by anyone.

Begin with the part that matches your craft. To see what runs today and what exists only as a specification, read [IMPLEMENTED.md](IMPLEMENTED.md). Start local work with the [Quickstart](../QUICKSTART.md). All keys in this repository are for local testing.

- [Counsel](#counsel)
- [Cryptographers and ZK engineers](#cryptographers-and-zk-engineers)
- [Security and Solidity auditors](#security-and-solidity-auditors)
- [Early stewards and civic organizers](#early-stewards-and-civic-organizers)
- [How to engage](#how-to-engage)

## Counsel

Constitutional, nonprofit, election, tax, and privacy lawyers are invited to review the [Founding Charter](FOUNDING-CHARTER.md). The questions below are open legal review questions for independent counsel. The [legal analysis](charter/semantic-republic-legal-analysis.md) and the Charter's legal notes are preliminary statements of issues that await validation by qualified counsel. Each "LA" reference below points to an item in that analysis. Civic Signal and the funding mechanisms in Appendices CS and U are specified in the Charter and have yet to be implemented in code.

### Charter structure and enrollment

- How does anonymous participation by Freeholders fit within the First Amendment freedoms of speech, association, and petition (Preamble, §1.4, FA.3, F-R.8)?
- Under what form should the Charter bind the Republic's entities and members, and how should the amendment rules (FA.4) and the rules for conflicts with binding law (FA.6) operate under state law?
- Are the intended 501(c)(4) Operator, 501(c)(3) Civic Partner, and independent Political Arm (FP.8) adequately separated for nonprofit, tax, and campaign finance purposes? What duties would the nominee directors owe (LA-M1 through LA-M7)?
- Should enrollment before a notary be a notarial act, given state journal requirements and the rule that Attesters keep no copies of documents (F-R.4, F-R.5, F-R.20)? What privacy, biometric, and accessibility requirements apply to Attesters (LA-J1 through LA-J8)?

### Lawful Path

- Every Idea Token must name a Lawful Path, such as legislative sponsorship, an initiative or referendum, or an agency rulemaking comment (U.4B). When would organizing Freeholders along these paths require federal or state lobbying registration (LA-A6), or make the Republic a political committee (LA-A1)?
- How should the Vetting Panel (U.4C) and the Civic Court (Article IX) handle disputes over a Lawful Path, and how well would their rulings hold up alongside the courts?

### Civic Signal and variance reporting

- Civic Signal collects private votes from Freeholders on candidate races and compares the results with certified outcomes. How do state rules on early release, misleading election communications, and terminology apply (CS.6, CS.17, LA-K1, LA-K5)?
- Under what circumstances could Civic Signal data become an in-kind contribution or evidence of coordination with a candidate or committee (LA-K2)?
- After a significant variance, the Operating Entity may send a letter asking an election authority to consider an audit, canvass review, or recount (CS.11). Are the pre-publication legal review and the neutral-language rules sufficient to address defamation risk (LA-K3)?
- What state privacy laws apply to the weighting data and to the optional District Toggle (CS.8, CS.8A, LA-K4, LA-K6, LA-K8)?

### Funding and treasury

- Could Idea Token stakes, escrow yield paid to the Treasury (U.12.7), the operational fraction (U.16), or the permitted payment stablecoin raise securities, commodities, or money transmission issues (LA-D1 through LA-D3, LA-F1)?
- What tax treatment applies to contributors, escrow yield, fees, and the Republic itself (LA-E1 through LA-E4)? How should treasury funds be treated in each entity's tax filings?
- Do the rules barring payments to officials and quid pro quo arrangements (U.5, U.13, U.15) sufficiently address bribery, gift, and ethics laws (LA-B1 through LA-B5)?
- How can the custody model reconcile Freeholder privacy with identity checks, anti-money-laundering rules, sanctions, foreign-source restrictions, and unclaimed property laws (U.21, LA-F2, Part H)?
- Are elected Treasury Stewards (FA.2.4, IO.2), donor limits (FP.8.6), and the limits on Founding Steward spending (FP.6.4) compatible with the fiduciary duties of nonprofit directors and officers?

### Pre-incorporation governance

- Before incorporation, the Republic operates with no legal entity, no treasury, and no escrow (FP.8A). What personal liability would the founding Freeholders bear during this period, and what protections would an unincorporated nonprofit association provide (LA-F3)?
- How should assets, contracts, and intellectual property pass to the Operating Entity when it is formed?
- Can sealed Steward identities (FP.7) be reconciled with beneficial ownership reporting, tax filings, and compelled disclosure (LA-M2 through LA-M5)?

## Cryptographers and ZK engineers

The development circuits and their keys are ready for close examination, and several parts of the system await design.

### Development Circom circuits

- Review the [enrollment](../circuits/enrollment/src/enrollment.circom), [heartbeat](../circuits/heartbeat/src/heartbeat.circom), and [parked-set](../circuits/parked/src/parked.circom) circuits for under-constrained signals, missing range checks, weak domain separation, and linkage through public signals. See the [circuits guide](../circuits/README.md), [enrollment circuit notes](adr/ADR-005-enrollment-circuit.md), and Section 7 of the [Credential Specification](charter/semantic-republic-spec-credential.md).
- Help design the parts that remain to be built, including the indexed sparse Merkle tree non-membership gadget, and the role action and district-move circuits.
- Advise on proving passkey signatures on phones and on verifying platform attestations inside the circuit. These are listed among the open items in Section 17 of the Credential Specification.
- Run the circuit checks with `make circuits-test`.

### Public Powers of Tau ceremony

- Audit and participate in the public multi-party Powers of Tau and Phase-2 ceremony harness in [`circuits/ceremony/`](../circuits/ceremony/) (see [ceremony guide](ceremony.md)), which covers all five BN254 Groth16 circuits (`enrollment`, `heartbeat`, `parked`, `maci_process_messages`, and `maci_tally`) with standalone transcript verification and Open Record anchoring. The current checked-in keys remain local development artifacts.
- Propose how participants contribute, how the final beacon is chosen, and how the resulting keys are published and installed. Compare this approach with the universal-setup systems also named in Section 7 of the Credential Specification.

### Swappable receipt-free voting engine

- Design the interface for a voting engine that is anonymous, receipt-free, publicly verifiable, and free of any single point of failure. The leading candidate combines Token-MACI with a threshold tally committee, and an anonymous claim with a lattice-homomorphic tally is the alternative. See [system architecture](tech/architecture.md), [design decisions](tech/DECISIONS-1-16.md), and Charter sections F-R.16 and CS.5.
- Assess how the tally committee generates, reshards, and destroys its keys, and what happens if members collude or become unavailable. The local demo currently uses `ActionNullifiers` to enforce one action per citizen per scope.

### Post-quantum Dual-Proof Mode

- Each action is to carry both a Groth16 proof and a hash-based STARK proof, checked before the action counts. The current STARK work is a research prototype in [`circuits/pq-twin/`](../circuits/pq-twin/). See [post-quantum design notes](adr/ADR-003-pq-stark-twin.md), Section 16 of the Credential Specification, and Invariant 33.
- Recommend a STARK backend, an aggregation design, and a hash for the mirrored commitment tree. Consider on-chain cost, mobile proving time, and how to bind the two proofs to the same action so that a classical-only action is refused.

## Security and Solidity auditors

Run the system locally and try to break it. Test against your own local setup with synthetic data. Report any suspected vulnerability privately through [SECURITY.md](../SECURITY.md).

### On-chain contracts

- Examine the fourteen contracts in [`contracts/src/`](../contracts/src/), listed in [IMPLEMENTED.md](IMPLEMENTED.md#contracts-credential-specification-4). Look for duplicate enrollment, duplicate actions, errors across districts and epochs, revocation bypasses, and privilege escalation in `Roles`, `SafetyPause`, and `UpgradeGate`.
- Start from the [Foundry tests](../contracts/test/) and the [conformance suite](../conformance/README.md). The current partial conformance tests cover 25 of the Charter's 36 Invariants, and every new test that checks a Charter rule adds to that coverage.

### Groth16 verifiers

- Test the clean-room Apache-2.0 BN254 Groth16 verifiers in [`contracts/src/verifiers/`](../contracts/src/verifiers/). Examine field and curve checks, proof malleability, and whether each verifier binds every public signal correctly. See also [verifier licensing and construction notes](adr/ADR-006-verifier-licensing.md) and [`circuits/export-apache-verifier.mjs`](../circuits/export-apache-verifier.mjs).

### Wallet SDK

- Review [`wallet-sdk/`](../wallet-sdk/README.md) for any path by which secret keys could reach public views, logs, or the Open Record, and for timing or transaction data that could link one Freeholder's actions across epochs or proposals.
- Run the local walkthrough from enrollment through heartbeat to voting with `cd wallet-sdk && npm ci && npm run demo:e2e`.

### Open Record explorer

- Review the [Open Record explorer](../apps/record-explorer/README.md) against its [specification](spec/open-record.md). Try to make the browser display **Verified** for an altered entry, an invalid receipt, a revoked signing key, or a rewritten history.
- Focus on [`src/core.ts`](../apps/record-explorer/src/core.ts), key history in [`src/keyhistory.ts`](../apps/record-explorer/src/keyhistory.ts), continuity in [`src/continuity.ts`](../apps/record-explorer/src/continuity.ts), and the [browser page](../apps/record-explorer/public/index.html).

## Early stewards and civic organizers

The district is the first home of a Freeholder's voice (Charter §1.10). Civic organizers can judge whether these rules will work for ordinary people in real communities.

### District mapping

- Review how district geometry from the Ballot Oracle is used to confirm residence (F-R.5(c)), match Freeholders to the races on their ballots (CS.4), and group members in `DistrictGroups` ([Credential Specification §4.4](charter/semantic-republic-spec-credential.md)).
- Assess the protection for small districts, where fewer than 100 members lead to proofs against a larger enclosing district (F-R.8), and the process when a Freeholder moves (F-R.10).
- Propose how districts can be checked and corrected after boundary changes with help from local volunteers.

### Freeholder onboarding

- Walk through in-person enrollment (F-R.5) and the periodic heartbeat (F-R.11). Where would an eligible citizen struggle, particularly someone without ready access to documents, a compatible device, or transportation?
- Consider how to work with notaries, credit unions, public libraries, and similar institutions so that each state has at least two accredited Attester networks (F-R.4).
- Review how device loss is handled (F-R.10) and whether a denied applicant can understand and use the appeal process (F-R.14, F-R.15).

### Stewardship before ratification

- Read the duties and limits of the twelve Founding Stewards (FP.6), the sealing rules (FP.7), the public Progress Reports (FP.4), and the safeguards (FP.9). Every act of a Steward is signed and recorded on the Open Record, and Steward powers lapse at ratification.
- Assess whether the ratification process (FP.5) and the transfer of governance to the Freeholder Assembly (FP.10) give citizens a fair and understandable handoff.
- The four groups of Steward seats cover law and governance, technology and security, civic organizing and outreach, and finance and operations. Anyone interested in serving may describe the experience they would bring in a public discussion.

## How to engage

- **Raise a specific issue.** Open a [GitHub issue](https://github.com/Semantic-Republic/semantic-republic/issues) naming the Charter section or file in question.
- **Discuss a design or offer your skills.** Start a thread in [GitHub Discussions](https://github.com/Semantic-Republic/semantic-republic/discussions) and say which kind of review or stewardship you would like to undertake.
- **Propose a change.** Open a [pull request](https://github.com/Semantic-Republic/semantic-republic/pulls) following [CONTRIBUTING.md](../CONTRIBUTING.md). Cite the relevant legal authority for legal suggestions, and include a test for code changes where practical.
- **Report a vulnerability.** Use the private channel in [SECURITY.md](../SECURITY.md).

All public issues, discussions, and pull requests can be read by anyone. Leave out personal data, and use an identity you are comfortable making public. Participation follows the [Code of Conduct](../CODE_OF_CONDUCT.md).
