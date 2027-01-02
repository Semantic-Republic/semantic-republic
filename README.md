# Semantic Republic

Semantic Republic is an association of citizens, governed by a written Founding Charter. It exists "to make the will of the people visible, the conduct of power accountable, and the ideas of the people achievable, by persuasion and never by force, within the law and in the light of day." It is not a government, and never a rival to one.

Promises made in public can be edited, buried or forgotten. The Charter's answer is the Open Record, a public log where entries are only ever added. A correction is a new entry, and nothing is erased. Anyone can check that what they see is genuine. This repository holds the Charter and the software built for it so far.

## What works today

- **Open Record explorer (prototype).** A local web page that shows a hash-chained log of mock Civic Events. The browser checks each result's inclusion receipt and signatures itself, and shows a **Verified** badge only when every check passes.
- **Credential and voting contracts.** All 14 core Solidity contracts covering enrollment, district groups, heartbeats, action nullifiers, revocations, parked sets, POA registry, safety pause, upgrade gate, and checkpoints, plus clean-room Apache-2.0 BN254 Groth16 verifiers (dev Powers of Tau keys) and a swappable voting engine layer (`VotingEngineRegistry`, `SemaphoreVotingAdapter`, receipt-free `TokenMaciVotingEngine`, and `Groth16MaciVerifier`; see [docs/token-maci-voting.md](docs/token-maci-voting.md)).
- **Minimal Wallet SDK and local end-to-end demo.** `wallet-sdk/` implements citizen identity storage, scoped action nullifiers, live Semaphore v4 action proofs, and a runnable local Anvil `enroll -> heartbeat -> vote` walkthrough (`cd wallet-sdk && npm run demo:e2e`) verified against the Open Record explorer.
- **Conformance checks.** Scripts that check the Invariant titles and the hash of the Charter's Enduring Core.

## What is not ready yet

- The explorer's events are mock events, and all of its signatures use test-only keys.
- Nothing is deployed, and the code has not been audited.
- Enrollment, Heartbeat, and ParkedSet verifying keys and fixtures come from a local development Powers of Tau setup only (not a production ceremony). The local `enroll -> heartbeat -> vote` demo uses `ActionNullifiers` for one-citizen-one-action voting; production Circom/STARK tally circuits, a public Powers of Tau ceremony for `Groth16MaciVerifier`, threshold committee DKG, and post-quantum Dual-Proof Mode remain separate milestones.
- None of the Charter's 36 Invariants can be tested in full yet. Their 36 named tests are skipped, and a skip is not a pass. Another 61 tests check parts of 27 of the 36 Invariants.

## Try it yourself

The explorer needs Node.js 20.19 or later.

```bash
git clone https://github.com/Semantic-Republic/semantic-republic.git
cd semantic-republic/apps/record-explorer
npm ci
npm test
npm start
```

Then open http://localhost:8787 and search the record. Each result shows whether the browser verified it.

## Follow and contribute

- Follow [@SemRepublic on X](https://x.com/SemRepublic) for updates from Cincinnatus, the project's steward.
- Follow on Nostr: [`npub1ejw2f5vy9ggv3utgxva9wzdn5vwzd3t88rvng8wjrqaepuugvlnsmerant`](https://njump.me/npub1ejw2f5vy9ggv3utgxva9wzdn5vwzd3t88rvng8wjrqaepuugvlnsmerant)
- Review the Charter or the cryptography through the [call for lawyers](docs/CALL-FOR-REVIEWERS.md#counsel) and the [call for cryptographers and ZK engineers](docs/CALL-FOR-REVIEWERS.md#cryptographers-and-zk-engineers).
- Start contributing with [CONTRIBUTING.md](CONTRIBUTING.md), or raise a question or propose a change in [GitHub Issues](https://github.com/Semantic-Republic/semantic-republic/issues).

## Get involved

Read the [Founding Charter](docs/FOUNDING-CHARTER.md) and test its rules against the code. To contribute, open an issue or a pull request as described in [CONTRIBUTING.md](CONTRIBUTING.md). Report suspected vulnerabilities privately, as [SECURITY.md](SECURITY.md) describes.

Counsel, cryptographers, auditors, and civic organizers can find the review work open to each craft in the [Call for Reviewers and Stewards](docs/CALL-FOR-REVIEWERS.md).

This repository is an implementation of the citizen credential system specified in
`docs/charter/semantic-republic-spec-credential.md`. The Founding Charter,
`docs/FOUNDING-CHARTER.md`, is the canonical text; every rule in code yields to it.

**Start here:** [`QUICKSTART.md`](QUICKSTART.md) — run the record explorer, contract
tests, and conformance checks from a fresh clone or unpack.
See also [`docs/IMPLEMENTED.md`](docs/IMPLEMENTED.md) (what is built versus only
specified) and [`docs/GLOSSARY.md`](docs/GLOSSARY.md).

| Path | Contents |
|---|---|
| `docs/FOUNDING-CHARTER.md` | The Founding Charter (canonical, consolidated text) |
| `docs/charter/` | Individual Charter articles and appendices, legal analysis and technical specification |
| `docs/adr/` | Architecture decision records |
| `docs/token-maci-voting.md` | Swappable voting engine registry and receipt-free Token-MACI architecture |
| `docs/ceremony.md` | Public Powers of Tau and Phase-2 Groth16 ceremony harness and verification guide |
| `docs/registers/` | Living registers kept outside the Charter text |
| `docs/IMPLEMENTED.md` | Implemented versus specified status map |
| `docs/GLOSSARY.md` | Short newcomer glossary |
| `docs/frontend-conformance.md` | Frontend Conformance Specification: the verification surface every Conformant Client must present (OR.7.3) |
| `contracts/` | Foundry project (Solidity); `forge-std` v1.17.0 vendored under `lib/` |
| `circuits/` | Enrollment circuit draft and PQ prototype (see `circuits/README.md`) |
| `conformance/` | Conformance Suite: mapping checks, one scaffold test per Invariant, and 61 partial checks covering 27 of the 36 Invariants (EA.3.2) |
| `wallet-sdk/` | Minimal TypeScript Wallet SDK and runnable local `enroll -> heartbeat -> vote` Anvil demo |
| `apps/record-explorer/` | Prototype Open Record explorer |
| `.devcontainer/` | Pinned build environment |

Build: `make check` (inside the devcontainer, or with Foundry v1.8.5 installed).
If `contracts/lib/forge-std` is missing (for example after unpacking an incomplete
archive), run `make ensure-forge-std` first.

## Licenses

- **Code** is licensed under the Apache License 2.0. See `LICENSE`.
- **Documentation, specifications and data** are dedicated to the public domain under CC0 1.0. See `LICENSE-CC0`.

This matches Charter §1.8 and EA.10.7.

## Community

- Contributing: `CONTRIBUTING.md`
- Code of Conduct: `CODE_OF_CONDUCT.md`
- Security: `SECURITY.md`
