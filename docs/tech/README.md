# Tech kit — decisions and reference materials

This folder holds the technology kit for the Semantic Republic: normative
decisions 1–16, reference architecture, Open Record specification, launch
checklist, sample genesis parameters, event-type registry, conformance tests,
Charter-aligned invariant restatements, and plain-language formal models.

These materials are a **reference kit** for a first start: they document the
decisions, architecture and checklists needed to work toward a signed, anchored
genesis without depending on any particular founder, incorporation, or the
twelve Founders. Substantial runtime pieces (full credential lifecycle, vote
engine, wallet SDK, launch ceremony tooling) remain future work; see
`docs/IMPLEMENTED.md`. Independent starts merge via a signed merge act.
Timelines are **loose and fluid** — getting it right matters more than an
arbitrary window. Day counts on the checklist are planning targets only; misses
still record as `checklist.miss`.

## Contents

| File | Role |
|------|------|
| [`DECISIONS-1-16.md`](DECISIONS-1-16.md) | Normative tech decisions (binding), confirmed Founder parameters, and items not yet confirmed |
| [`architecture.md`](architecture.md) | Reference architecture — Open Record + vote engine |
| [`open-record-spec.md`](open-record-spec.md) | Open Record permanent core |
| [`checklist.yaml`](checklist.yaml) | Machine-readable launch checklist (DAG) |
| [`../../tools/`](../../tools/README.md) | Launch-checklist verifier (gate 8) and seat inactivity check |
| [`genesis-params.sample.yaml`](genesis-params.sample.yaml) | Sample genesis parameters (confirmed floors; fee cap deferred) |
| [`event-registry.md`](event-registry.md) | Merged Civic Event type registry |
| [`conformance-tests.md`](conformance-tests.md) | Conformance tests 1–44 |
| [`invariant-restatements.md`](invariant-restatements.md) | Invariant restatements with Charter text |
| [`formal-models.md`](formal-models.md) | Plain-language claim / ballot / tally models |

Related Charter and existing Open Record notes live under `docs/charter/`,
`docs/FOUNDING-CHARTER.md`, and `docs/spec/`. Architecture Decision Records are
under `docs/adr/`.

## Not yet confirmed

- **Founder sunset.** Direction: no-stall handover; four-year public review after Genesis Publication; remedy for entrenchment that leaves room for published legitimate unfinished work (for example growth or adoption). Exact fields and remedy path are not yet confirmed.
- Charter-mandated event types listed by name only still need field/cause detail before the registry freezes.
