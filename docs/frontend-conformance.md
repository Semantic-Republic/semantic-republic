# Frontend Conformance Specification

Status: draft for review. Normative for every frontend that claims to be a
Conformant Client of the Semantic Republic (Founding Charter OR.7.3).

The Founding Charter is the canonical text. Where this specification and the
Charter differ, the Charter governs.

## 1. Purpose and scope

Article V of the Charter gives the Republic "one provable record, many ways to
see it" (OR.1, OR.7). Frontends are agnostic and interchangeable: any Client,
built by anyone, for any medium, is equal to the Republic's own once it passes
the published Client Conformance Tests (OR.7.3), and no Client is a dependency
of the Record (OR.7.4).

Interchangeable does not mean optional safeguards. This specification defines
the verification surface that every Conformant Client MUST present, the local
verification it MUST perform, and the privacy, accessibility, localization and
theming limits that keep a frontend from hiding safeguards or obscuring the
backend.

It applies to:

- the reference frontend and any sister-fork frontend, local or international;
- web, mobile, desktop, and command-line Clients, to the extent each
  requirement can apply to the medium (see §3.6 for non-visual Clients);
- third-party Clients that claim conformance.

## 2. Conformance language

The key words MUST, MUST NOT, REQUIRED, SHALL, SHALL NOT, SHOULD, SHOULD NOT,
RECOMMENDED, MAY and OPTIONAL in this document are to be interpreted as
described in RFC 2119 and RFC 8174 when, and only when, they appear in all
capitals.

## 3. The verification surface

### 3.1 The Trust Rail

FC-RAIL-1. Every Conformant Client MUST present a Trust Rail: a persistent
verification status element that is visible on every route and every view,
including modal dialogs and full-screen flows that lead to a signature.

FC-RAIL-2. The Trust Rail MUST NOT be placed only in a footer, a settings page,
an "about" page, or behind a menu that the reader must discover.

FC-RAIL-3. The Trust Rail MUST show, at minimum:

- (a) the overall local verification state: verified, verifying, stale,
  unverified, or failed;
- (b) the active voting engine and verifier binding for the poll or vote in
  view, or the default engine binding when no poll is in view (§3.2);
- (c) the Open Record state: the latest checkpoint tree size and sequence, the
  checkpoint signature quorum, and the age of that checkpoint (§3.3);
- (d) the frontend build-hash badge (§3.4);
- (e) a control that opens the "Show me the proof" panel (§3.5).

FC-RAIL-4. Each status in the Trust Rail MUST be conveyed by text and, where an
icon or color is used, by that icon or text label as well, never by color alone.

FC-RAIL-5. The Trust Rail SHOULD remain visible while the reader scrolls
(sticky), and MUST remain reachable by keyboard in the same position on every
route.

### 3.2 Engine and verifier bindings

FC-ENG-1. The Client MUST read the voting engine bound to a poll from
`VotingEngineRegistry` (`pollEngine(pollId)` and `getEngine(id)`), and the
default engine from `defaultEngineId` when no poll is in view. It MUST NOT rely
on a server-supplied label for the engine name, address, or receipt-free flag.

FC-ENG-2. The Client MUST display:

- (a) the engine identifier and engine contract address;
- (b) whether the engine is active;
- (c) whether the engine declares itself receipt-free (`isReceiptFree()`), in
  plain language, for example "Receipt-free: a voter cannot prove how they
  voted" or "Not receipt-free";
- (d) the verifier contract bound to that engine, its address, and the hash of
  its verification key;
- (e) whether that verification key comes from a published public ceremony
  (`ceremony.transcript`) or from a development setup.

FC-ENG-3. Before a Freeholder signs or submits a ballot, the Client MUST
re-read the poll's engine binding and MUST block submission if the binding
differs from the one shown when the ballot was prepared.

FC-ENG-4. If the engine bound to a poll is not receipt-free, the Client MUST
say so before the ballot is cast, in the same view as the cast control.

FC-ENG-5. The Client SHOULD link each binding to the Open Record entries that
registered or changed it (`contract.config`, `upgrade.ratified`).

### 3.3 Guards, proofs and Open Record state

FC-PROOF-1. Every search result, Civic Event, tally and checkpoint that the
Client displays MUST be shown with its verification state, derived from the
Inclusion Receipt and checkpoint defined in `docs/spec/open-record.md` §4 and
§7. A result MUST NOT be marked verified until its receipt, entry signatures
and checkpoint signatures have all passed locally (OR.6.2).

FC-PROOF-2. The Client MUST check consistency between the last checkpoint it
trusted and each newer checkpoint (RFC 9162 §2.1.4) and MUST treat a failed
consistency check as a verification failure (§3.7).

FC-PROOF-3. The Client MUST show the Charter guards that apply to the view in
front of the reader. At minimum:

- (a) small-cell suppression: held Freeholder counts are shown as "fewer than"
  the floor, never as a number, and the floor in force is shown (OR.7.3, OR.9);
- (b) attribution: every action in the Official View is shown as taken by the
  officeholder personally or by a Named Staffer on their behalf (OR.7.2);
- (c) Safety Pause: when a pause is active for the scope in view, the Client
  shows its scope, reason and expiry (`pause.invoke`, `pause.expire`,
  `pause.lift`);
- (d) corrections, withholdings and suppressions that affect a displayed entry
  (`record.correction`, `record.withheld`, `record.suppression`).

FC-PROOF-4. The Client MUST NOT alter or omit Civic Events it displays
(OR.7.3).

FC-PROOF-5. The Client SHOULD show the conformance status of the deployment it
is connected to, including which of the 36 Invariants have published
`conformance.result` evidence, without presenting partial checks as full
passes.

### 3.4 Build-hash badge

FC-BUILD-1. The Trust Rail MUST include a build-hash badge showing the
SHA-256 hash of the running frontend build and whether that hash matches a
`frontend.build` attestation on the Open Record (§5).

FC-BUILD-2. The badge MUST show one of: matched (the hash is attested and the
attestation is included under a verified checkpoint), unmatched, revoked, or
not checked. "Not checked" MUST NOT be displayed as matched.

FC-BUILD-3. The badge SHOULD open a panel listing the attestation's source
commit, build recipe, independent builders, and the inclusion proof of the
attestation.

### 3.5 "Show me the proof" panel

FC-PANEL-1. Every verification status shown by the Client MUST be openable into
a panel that shows the evidence behind it: the entry hash, leaf index, tree
size, audit path, checkpoint root, checkpoint signatures and signer keys, and,
where present, the on-chain anchor.

FC-PANEL-2. The panel MUST state, in plain language first, what was checked and
what the result was, and MUST offer the raw values after that explanation.

FC-PANEL-3. The panel SHOULD let the reader export the receipt and checkpoint
so that an independent verifier can check them offline.

### 3.6 Non-visual Clients

FC-NV-1. A Client without a visual display (for example a command-line or
voice Client) MUST expose the same verification state, bindings, Open Record
state and build-hash status through its primary output, before any signing
action, and MUST apply the same signing interlocks.

### 3.7 Failure states and signing interlocks

FC-FAIL-1. The Client MUST treat each of the following as a verification
failure:

- (a) an inclusion or consistency proof that does not verify;
- (b) a checkpoint whose signatures do not meet the quorum and algorithm
  policy in force at that sequence;
- (c) a checkpoint older than the staleness limit the Client publishes, or a
  checkpoint that conflicts with another checkpoint of the same tree size
  (split view);
- (d) independent sources that disagree about chain state or registry
  bindings (§4.3);
- (e) a poll engine binding that changed after the ballot was prepared
  (FC-ENG-3);
- (f) a running build hash that is unmatched or revoked.

FC-FAIL-2. While a verification failure is active, the Client MUST disable
every control that signs, submits, or broadcasts a vote, enrollment,
heartbeat, proposal, stake, or officeholder act (the signing interlock). Read
access MAY continue, clearly marked as unverified.

FC-FAIL-3. A failure state MUST be shown in the Trust Rail and next to the
disabled control, with a plain-language explanation of what failed, what it
means for the reader, and what the reader can do next (for example retry,
switch to another mirror, or verify offline).

FC-FAIL-4. The Client MUST NOT offer a way to dismiss, hide, or bypass a
signing interlock. Recovery happens only when verification passes again.

FC-FAIL-5. A stale but otherwise valid checkpoint SHOULD be shown as stale
before it becomes a failure, with its age.

## 4. Local, client-side verification

FC-LOCAL-1. The Client MUST verify Inclusion Receipts, consistency proofs,
entry signatures and checkpoint signatures on the reader's own device. A
server's statement that something is verified MUST NOT be displayed as
verification.

FC-LOCAL-2. The Client MUST apply the signature algorithm policy in force at
each entry's sequence (`docs/spec/open-record.md` §6) and MUST NOT let the
reader or a server weaken it.

FC-LOCAL-3. The Client MUST obtain chain state that backs a displayed binding
(engine registry entries, verifier addresses, anchors) from raw chain data and
MUST check it locally to the extent the chain allows: for an anchor, by
checking that the anchored hash matches the checkpoint; for contract state,
by the strategy in FC-LOCAL-4.

FC-LOCAL-4. Until a browser light client is adopted, the Client MUST read
chain state from at least two independent RPC sources and MUST treat any
disagreement as a verification failure (FC-FAIL-1(d)). The Client SHOULD move
to verifying state against block headers with a light client when one fits the
performance budget in §8.4.

FC-LOCAL-5. Verification code SHOULD run in an isolated worker so that a slow
proof check never blocks the interface, and MUST NOT send proofs, receipts or
keys to any third party to be checked.

FC-LOCAL-6. The Client SHOULD keep the last verified checkpoint so that it can
detect rollback or split views across sessions. Stored checkpoints MUST NOT be
linked to a Freeholder credential.

## 5. Reproducible builds and build attestation

FC-REPRO-1. A Conformant Client MUST be built reproducibly: two independent
builders following the published build recipe from the same source commit MUST
produce byte-identical output.

FC-REPRO-2. The build recipe MUST pin every dependency by lockfile and content
hash, MUST fix timestamps (for example `SOURCE_DATE_EPOCH`), and MUST NOT
embed build-machine paths, host names, or wall-clock times.

FC-REPRO-3. The build hash is the SHA-256 hash of the canonical build output.
For a web Client, the canonical build output is a manifest listing every
shipped file path and its SHA-256 hash, sorted by path, serialized as
canonical JSON. For packaged Clients, it is the hash of the signed package
before platform signing, with the method stated in the attestation.

FC-REPRO-4. Each released build MUST be attested on the Open Record as a
`frontend.build` Civic Event with this body:

| Field | Type | Required | Meaning |
|---|---|---|---|
| `frontend_id` | string | yes | Stable identifier of the frontend, for example `citizen-desk`. |
| `fork_id` | string | no | Identifier of the sister fork that publishes the build, when not the main line. |
| `build_hash` | string | yes | Lowercase hex SHA-256 of the canonical build output (FC-REPRO-3). |
| `hash_method` | string | yes | One of `sha256-file-manifest`, `sha256-package`. |
| `source_repo` | string | yes | Public source repository URL. |
| `source_commit` | string | yes | Source commit the build was produced from. |
| `build_recipe_hash` | string | yes | SHA-256 of the published build recipe. |
| `builders` | array of strings | yes | Identifiers of the independent builders that reproduced the hash; at least two. |
| `manifest_hash` | string | no | SHA-256 of the frontend conformance manifest (§11). |
| `status` | string | yes | One of `released`, `superseded`, `revoked`. |

The cause of a `frontend.build` event is the prior `frontend.build` event for
the same `frontend_id`, or null for the first. A build is revoked or
superseded by a new `frontend.build` event; earlier entries are never edited
(OR.2.1).

FC-REPRO-5. The schema for `frontend.build` is registered in
`apps/record-explorer/src/schemas.ts`, so `GET /schemas` and the schema-driven
search filters expose it.

FC-REPRO-6. A Client SHOULD check its own build hash at startup and whenever
the reader opens the build-hash badge, and MUST re-check it before the first
signing action in a session.

FC-REPRO-7. Build attestations SHOULD be published only after at least two
independent builders report the same hash. The attestation records who built,
never who uses the frontend.

## 6. Two visual registers

FC-REG-1. The Client MUST present public power and private citizen activity in
two distinguishable visual registers:

- (a) the **public register** for facts about power: officeholders, candidates,
  Named Staffers, their acts, votes of bodies, money, rules, and the Record
  itself (OR.9.1);
- (b) the **private register** for a Freeholder's own local workspace: their
  keys, drafts, ballots before submission, and device settings (OR.7.1(a)).

FC-REG-2. The register of a view MUST be identifiable by more than color, for
example by a text label such as "Public record" or "Private, on this device".

FC-REG-3. The private register MUST state that its contents stay on the
device, and MUST NOT display any element that suggests private activity is
published.

FC-REG-4. The verification surface MUST be legible in both registers and in
both light and dark themes.

## 7. Privacy

FC-PRIV-1. The Client MUST NOT collect behavioral telemetry: no analytics of
views, searches, clicks, votes, drafts, or time spent.

FC-PRIV-2. The Client MUST NOT load third-party trackers, analytics scripts,
advertising, tag managers, or remotely hosted fonts, styles, or scripts. All
assets MUST be served from the Client's own origin or bundled.

FC-PRIV-3. The Client MUST NOT fingerprint the reader's device or browser.

FC-PRIV-4. Keys and credentials MUST be generated and stored on the reader's
device (local-first keys). The Client MUST NOT transmit secret keys, seeds, or
credential secrets to any server.

FC-PRIV-5. District lookup from a postal code or address MUST run locally or
against a data set downloaded in full, so that the lookup does not reveal the
reader's location to a server.

FC-PRIV-6. Any server that serves the Client or answers its queries MUST NOT
log, retain or sell what readers look at or search for beyond 24 hours of
abuse protection, and never in a form linked to a Freeholder credential
(OR.8.2).

FC-PRIV-7. Network requests made during voting SHOULD NOT reveal which poll or
choice a Freeholder acts on beyond what the protocol itself publishes. Where a
relayer is used, direct submission MUST remain available (Decision 14).

FC-PRIV-8. The Client MUST NOT write receipts that let a voter prove how they
voted when the active engine is receipt-free, and MUST NOT store ballot
plaintext after submission.

## 8. Accessibility, language and performance

### 8.1 Accessibility

FC-A11Y-1. The Client MUST meet WCAG 2.2 Level AA.

FC-A11Y-2. The Client SHOULD meet WCAG 2.2 Level AAA contrast for ballot
choices, Charter text, and verification failure messages.

FC-A11Y-3. Every verification status MUST be available to assistive technology
as text, and changes to verification state MUST be announced through a polite
live region.

FC-A11Y-4. Every chart, map and visualization MUST have an equivalent table or
text view that carries the same suppression markings.

FC-A11Y-5. The Client MUST be fully operable by keyboard, with a visible focus
indicator, and MUST respect `prefers-reduced-motion`.

FC-A11Y-6. Touch targets SHOULD be at least 44 by 44 CSS pixels.

### 8.2 Plain language

FC-LANG-1. Citizen-facing text SHOULD be written in plain language, and each
verification failure MUST have a plain-language explanation (FC-FAIL-3).

FC-LANG-2. The Client SHOULD offer the plain-language summary of a proposal
beside its formal text.

### 8.3 Mobile, offline and low bandwidth

FC-MOBILE-1. The Client MUST work on small screens without hiding the Trust
Rail; on narrow screens the Trust Rail MAY collapse to a single status line
that expands to the full set in FC-RAIL-3.

FC-MOBILE-2. The Client SHOULD allow reading cached, previously verified
records offline, marked with the time of the last verification.

### 8.4 Performance

FC-PERF-1. The core shell SHOULD stay under 150 KB compressed, with proving
code loaded only when enrollment, heartbeat, or voting needs it.

FC-PERF-2. Verification MUST NOT depend on a network round trip beyond
fetching the data and proofs being verified.

## 9. Internationalization and right-to-left layout

FC-I18N-1. All user-facing strings, including verification messages, MUST be
externalized so that a fork can translate them without changing code.

FC-I18N-2. Layout MUST use logical CSS properties (for example
`margin-inline-start`) so that right-to-left languages mirror correctly.

FC-I18N-3. In right-to-left layouts, the Trust Rail MUST keep the same content
and order of importance, mirrored, and MUST NOT be moved off screen.

FC-I18N-4. Hashes, addresses, and sequence numbers MUST be displayed
left-to-right inside right-to-left text.

FC-I18N-5. Dates and times SHOULD be shown in the reader's locale and time
zone, with UTC available, and money amounts SHOULD be shown in the currency
recorded on the Open Record.

FC-I18N-6. A translation MUST NOT weaken or omit a verification message,
warning, or guard.

## 10. Fork theming limits

FC-THEME-1. A fork or third-party Client MAY restyle colors, typography,
spacing, iconography, imagery, and its own seal or wordmark.

FC-THEME-2. A fork or theme MUST NOT hide, remove, cover, collapse
permanently, or move the verification surface out of view.

FC-THEME-3. A fork or theme MUST NOT reorder the verification surface so that
it appears after the content or controls it qualifies, and MUST NOT reduce its
contrast below WCAG 2.2 AA.

FC-THEME-4. A fork or theme MUST NOT rename verification states so that a
failure reads as success, or a "not checked" state reads as verified.

FC-THEME-5. Theming SHOULD be expressed as a declarative set of design tokens.
The verification surface SHOULD render from a fixed component whose required
content tokens cannot be set to hidden, transparent, or zero size.

FC-THEME-6. A fork that diverges from the Charter MUST show its conformance
status (Conformant Fork or Non-Conformant Fork, FA.7.2) in the public
register.

## 11. Interchangeable architecture

FC-ARCH-1. Verification logic SHOULD live in a headless library, `@sr/verify`,
with no dependency on any UI framework, built on the Open Record core
described in `docs/spec/open-record.md` §9. Any frontend MAY implement the same
checks itself, provided the results are identical for the published test
vectors.

FC-ARCH-2. Shared protocol access (Open Record queries, registry reads, wallet
and proof helpers) SHOULD live in a shared core SDK, `@sr/core`, built from
`wallet-sdk` and the record client.

FC-ARCH-3. Sections of a frontend SHOULD be registered in a section and panel registry
that declares each section's route, role visibility, register (public or
private), and the guards it must display. A fork MAY add, remove, or replace
sections, but MUST NOT register a section that removes the verification
surface.

FC-ARCH-4. Voting flows SHOULD use an engine adapter chosen by the engine
identifier read from `VotingEngineRegistry`, so that a newly registered engine
can be supported without re-enrolling Freeholders (Decision 5).

FC-ARCH-5. A frontend MUST publish a conformance manifest describing its build
and its declared conformance, validated by the checker in
`conformance/frontend/` (§12).

### 11.1 Command Center

FC-HUD-1. The default layout SHOULD be a spacious reading layout. A Client MAY
also offer a Command Center: an opt-in, customizable heads-up display in which
the reader composes a layout from a registry of panels and widgets. The Client
MUST NOT switch a reader to the Command Center without the reader's choice,
and the reader MUST be able to return to the default layout at any time.

Suggested panels include the live Open Record heartbeat, watched proposals,
tallies with proof status, officeholder act feeds, district maps, treasury
flows, the invariant board, fork network health, ceremony status, and alerts.

FC-HUD-2. The Command Center MUST be fully usable from the keyboard
(FC-A11Y-5) and SHOULD provide a command palette opened with Cmd+K (Ctrl+K on systems without a
Command key) for adding, moving, resizing and removing panels and for
switching layouts.

FC-HUD-3. The Command Center SHOULD let the reader save multiple named
layouts and place panels across multiple monitors. Every window or monitor
showing Command Center content MUST show its own pinned Trust Rail and
verification surface (FC-HUD-5).

FC-HUD-4. Layouts, watched items, alert rules and preferences MUST be stored
only on the reader's device. The Client MAY export them as a file the reader
controls and import such a file. The Client MUST NOT store layouts or
preferences in a server-side profile, synchronize them through a server, or
send telemetry about layouts, panels or watches.

FC-HUD-5. In every layout, on every monitor, and while editing a layout, the
Trust Rail and the verification surface MUST stay pinned and visible. They
MUST NOT be removed, hidden, covered, collapsed permanently, reordered below
the fold, or restyled away. The Client MUST reject an imported or saved layout
that attempts any of these, restore a conforming layout, and tell the reader
what it rejected.

FC-HUD-6. Every panel MUST show its own verification state as text and MUST
link to the "Show me the proof" panel for the data it displays (FC-PANEL-1).
A panel showing unverified or failed data MUST NOT present it as verified.

FC-HUD-7. Every panel MUST come from the section and panel registry
(FC-ARCH-3). Each registry entry MUST declare the panel's identifier, register
(public or private), data sources, and the guards it must display. A fork MAY
add panels to the registry, but MUST NOT register a panel that removes or
hides a safeguard. The Client MUST NOT load a panel that is absent from the
registry or that requests removal of a safeguard.

FC-HUD-8. Alerts MUST be computed on the reader's device from data the Client
already has. Alert rules, thresholds and watched items MUST NOT be sent to a
server to evaluate them.

FC-HUD-9. Each panel MUST be a named landmark or region for screen readers,
with an accessible name that matches its visible title. Keyboard focus MUST
move between panels and their controls in a logical order. Panel updates and
layout changes MUST respect prefers-reduced-motion, and alerts MUST follow
the announcement rules of FC-A11Y-3.

FC-HUD-10. Every Command Center action available by dragging MUST also be
available by keyboard.

## 12. Machine-checkable conformance

`conformance/frontend/` contains:

- `manifest.schema.json`: the JSON Schema for a frontend conformance manifest;
- `checklist.json`: every requirement in this specification with its level
  (MUST, SHOULD, MAY), the manifest field that declares it, and how it is
  checked (manifest declaration, automated test, or manual review);
- `check_frontend_manifest.py`: a checker that validates a manifest against
  the schema and the checklist, and optionally compares the manifest's build
  hash with a local build output and with `frontend.build` attestations;
- `fixtures/`: one passing manifest and failing manifests used by the
  self-test.

A manifest declaration is a claim by the frontend's publisher. Passing the
manifest check shows that the claim is complete and consistent; it does not by
itself prove the running frontend behaves as declared. Automated browser tests
and manual review cover behavior, as the checklist records for each item.

Run the checker:

    python3 conformance/frontend/check_frontend_manifest.py MANIFEST.json
    python3 conformance/frontend/check_frontend_manifest.py --self-test

The self-test runs as part of `make conformance`.

## 13. Decisions recorded in this draft

These defaults are proposed for review and can be overruled before adoption:

1. Founder sunset fields are out of scope for this specification and are
   unchanged.
2. Chain-state verification uses at least two independent RPC sources with
   disagreement treated as failure, until a browser light client fits the
   performance budget (FC-LOCAL-4).
3. Resolved. The default is a spacious reading layout, with an optional
   Command Center: a customizable heads-up display whose panels the reader
   chooses from the section and panel registry. Offering a Command Center is
   optional; a Client that offers one MUST follow §11.1.
4. The first sister-fork template targets a local municipal chapter, while
   right-to-left support is required from the start (§9).
5. The Civic Steward Agent guide is left to a later phase; this specification
   requires that any agent output be shown as a proposal with its
   `agent.receipt` (Invariant 31).
6. The reference stack is TypeScript with framework-agnostic verification
   components; the checker and manifest are stack-neutral.

## 14. References

- Founding Charter: OR.2, OR.6, OR.7, OR.8, OR.9, FA.7, EA.5; Invariants 8, 10,
  21, 31, 34.
- `docs/spec/open-record.md` §4, §6, §7, §9.
- `docs/token-maci-voting.md` (VotingEngineRegistry and receipt-free engines).
- `docs/tech/DECISIONS-1-16.md` Decisions 5 and 14.
- RFC 9162 (Certificate Transparency 2.0) for Merkle inclusion and consistency
  proofs.
- WCAG 2.2.
