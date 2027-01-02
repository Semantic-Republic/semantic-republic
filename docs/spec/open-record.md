# Open Record — Technical Specification

*Status: Accepted. Implements Article OR (`docs/charter/article-open-record.md`). Design choices are recorded in ADR-008. **[verify]** marks figures to be confirmed.*

## 1. Goals

1. One append-only log of Civic Events (OR.2), verifiable by anyone from public data alone.
2. Compact inclusion and consistency proofs that a phone or browser can check locally.
3. Checkpoints anchored on Ethereum L1 and the standby chain (spec-credential §11.4).
4. Crypto-agile, hybrid post-quantum signatures (Invariants 32, 33; spec-credential §16).
5. Open data: CC0 bulk exports, a public query API and verifiable search (OR.4, OR.6).
6. No individual Freeholder data, ever (OR.8, OR.9).

## 2. Event schema

Each Civic Event is a JSON object, canonicalized with **RFC 8785 (JCS)** before hashing and signing.

```json
{
  "schema": "sr.record/1",
  "type": "official.champion",
  "seq": 1042,
  "time": "2026-10-10T14:00:00Z",
  "prev": "<hex sha256 of previous entry hash>",
  "actor": { "kind": "office", "id": "office:sd-house-12", "via": "staffer:sd-house-12/alex-m" },
  "subject": { "kind": "idea", "id": "idea:7f3a" },
  "body": { "text": "I am championing this idea." },
  "cause": {
    "rule": "U.5.12",
    "event": "<entry hash of the proposal or vote>",
    "charter": "Article U"
  },
  "sig": [
    { "alg": "ml-dsa-65", "kid": "<key id>", "value": "<b64>" },
    { "alg": "ed25519",   "kid": "<key id>", "value": "<b64>" }
  ]
}
```

| Field | Rule |
|---|---|
| `schema` | Schema identifier and major version. Changed only through EA.5 (OR.5.2). |
| `type` | Dotted event type from the published type registry (§2.1). |
| `seq` | Gap-free sequence number from 0. |
| `prev` | Entry hash of `seq − 1` (all zeros for genesis). This is the hash chain. |
| `actor` | Producing body. For Official View actions `via` is either absent (the Statesman personally) or a Named Staffer id (OR.7.2). |
| `cause` | Required for every rule-driven type (OR.3.1); `null` only for types the registry marks spontaneous (e.g. a reply). |
| `body` | Type-specific payload. Aggregates carry `cells`, each with a `kind` (`freeholder_count`, `money`, `vote`, …) and a `geo`; only `freeholder_count` cells can be held (§8). |
| `sig` | Hybrid signature set over the JCS bytes of the entry with `sig` removed (§6). |

**Entry hash** = `SHA-256(0x02 ‖ JCS(entry without sig) ‖ JCS(sig))`.

### 2.1 Type registry
`idea.create`, `idea.milestone`, `idea.aggregate`, `signal.tally`, `official.champion`, `official.post`, `official.reply`, `official.commit`, `assembly.proposal`, `assembly.vote.result`, `pause.invoke`, `pause.expire`, `pause.lift`, `conformance.result`, `upgrade.ratified`, `attester.status`, `agent.receipt`, `capture.finding`, `record.correction`, `record.withheld`, `record.suppression`, `policy.floor`, `key.publish`, `key.revoke`.

Founder seat and sunset types: `seat.finding`, `founder.review`, `founder.objection`, `founder.sunset`, `founder.designate`, `founder.miss`, `founder.explain`, `panel.request`, `panel.draw`. Each type ships with a JSON Schema and a plain-language description (OR.3.4).

## 3. Merkle structure

The log is a **Merkle tree in the RFC 6962 / RFC 9162 (Certificate Transparency) form** over entry hashes, chosen in ADR-008:

- leaf = `SHA-256(0x00 ‖ entryHash)`
- node = `SHA-256(0x01 ‖ left ‖ right)`
- the tree over *n* leaves splits at the largest power of two below *n*.

The `prev` hash chain and the Merkle tree are complementary: the chain lets anyone holding consecutive entries detect reordering cheaply; the tree gives O(log n) proofs.

## 4. Receipts

An **Inclusion Receipt** is:

```json
{ "entryHash": "...", "index": 1042, "treeSize": 5000, "path": ["...", "..."],
  "checkpoint": { "treeSize": 5000, "root": "...", "time": "...", "anchors": [...], "sigs": [...] } }
```

The verifier recomputes the root from the leaf and audit path (RFC 9162 §2.1.3.2) and checks it equals the checkpoint root, then checks the checkpoint signatures and (optionally) its L1 anchor. **Consistency proofs** (RFC 9162 §2.1.4) between checkpoints let mirrors and clients prove the log only grew.

## 5. Checkpoint anchoring

- At least **daily**, `CheckpointPublisher` posts `(treeSize, root, schemaSetHash)` to Ethereum L1 and the standby chain, alongside the System Attestation.
- The checkpoint is co-signed by **3-of-5** independent checkpoint signers with **ML-DSA, Ed25519 and SLH-DSA**, all three required (spec-credential §16, checkpoint and root keys).
- Between anchors, the log publishes signed tree heads every **10 minutes**; each is provably consistent with the next anchor.
- Anchors store hashes only; no payloads go on-chain.

## 6. Signatures (crypto-agile, PQ)

Consistent with spec-credential §16 and Invariants 32–33:

| Signer | Scheme |
|---|---|
| Producing bodies, offices, Named Staffers | ML-DSA-65 AND Ed25519 (AND-hybrid) |
| Checkpoint signers and roots of trust | ML-DSA-65 AND Ed25519 AND SLH-DSA |
| Hash function | SHA-256; a SHA3-256 tree may be added by Schema change if needed |

- Each `sig` element names its `alg` and `kid`. Keys are published as Civic Events (`key.publish`, `key.revoke`) so key history is itself in the Record.
- Verifiers accept an entry only if **every** algorithm required by the policy in force at that `seq` verifies. Algorithm policy is changed through EA.5, never by a client.
- The prototype (§10) verifies entry signatures through a `SignatureVerifier` interface, with ML-DSA-65 AND Ed25519 required for every entry and test-only keys. The prototype also verifies checkpoint co-signatures from 3 of 5 test-only checkpoint signers, each signing with ML-DSA-65, Ed25519 and SLH-DSA-SHA2-128s.

### 6.1 Key events and key history (prototype rules)

The points below that §6 does not state are prototype choices. They apply to entry signing keys.

**Event shape.** A `key.publish` body is `{ "keys": [ { "alg": "ml-dsa-65", "kid": "<key id>", "key": "<base64 public key>" }, … ] }`. A `key.revoke` body is `{ "keys": [ { "alg": "…", "kid": "…" }, … ] }`. `keys` is a non-empty array, and no other body fields are allowed. On publish, `kid` must equal the key id computed from `alg` and `key`. `alg` is `ml-dsa-65` or `ed25519`. Key events have `cause: null`.

**Bootstrap.** The entry at `seq` 0 must be a `key.publish`. It is accepted only if it is well formed and its signatures verify, under the policy at `seq` 0, against the keys it publishes itself. Its `actor.id` becomes the **key administrator**. If `seq` 0 is not an accepted bootstrap, the log has no key history, and no entry signature can be accepted from key history.

**Who may publish or revoke.** After the bootstrap, only an event whose `actor.id` is the key administrator may publish or revoke keys. The event must also be signed by keys that are valid at its own `seq`.

**Validity by seq.** A key is valid for the entry at `seq` S if it was published at a `seq` P with P < S, and it has not been revoked at a `seq` R with R ≤ S. So a key cannot sign the event that publishes it (except in the bootstrap), entries signed before a revocation stay valid, and entries signed at or after the revocation `seq` are rejected. A key revoked by a `key.revoke` event cannot sign that event.

**Rejected key events.** A key event is rejected, and changes nothing, if it is malformed, if its actor is not the key administrator, if its signatures do not verify under keys valid at its `seq`, if it publishes a key that was published before (including a revoked key, which is never revived), or if it revokes a key that was never published or is already revoked. A rejected key event stays in the log, is listed as rejected in the key history, and is itself not accepted.

**Deriving history.** A verifier derives key history from the log entries, starting at `seq` 0, and checks that those entries are the log committed to by a checkpoint it has verified: an intact hash chain, the checkpoint's tree size, and the checkpoint's Merkle root. A key list served by a server, such as `GET /keys`, is not a substitute for this derivation.

## 7. Query API

Public, unauthenticated, read-only HTTP/JSON (OpenAPI document published with the Schema):

| Endpoint | Returns |
|---|---|
| `GET /checkpoints/latest`, `/checkpoints/{size}` | signed checkpoint |
| `GET /entries?from=&to=` | entries by sequence range |
| `GET /entries/{hash}` | one entry |
| `GET /proofs/inclusion/{hash}?treeSize=` | Inclusion Receipt |
| `GET /proofs/consistency?from=&to=` | consistency proof |
| `GET /schemas` | event-type JSON Schema registry and derived filterable body fields |
| `GET /search/facets?type=` | envelope filter specs and schema-derived body facets per event type |
| `GET /search?q=&type=&actor=&...&field.<path>=` | results, each with a self-contained Inclusion Receipt and signed Checkpoint |
| `GET /cause/{hash}` | the cause chain back to the first rule-driven root |
| `GET /exports/` | CC0 bulk exports (JSON Lines + checkpoint), one file per day |

`GET /search` uses a two-layer smart-document query model combining all supplied filters with AND. Any parameter may be omitted or empty, which applies no filter for it, and `q` may be empty:

1. **Typed envelope filters:** `q` matches full text across canonical entry JSON; `type` matches an exact event type or comma-separated list of types; `actor` matches `actor.id`; `actor_kind` matches `actor.kind`; `actor_via` matches `actor.via` (Named Staffer); `subject` matches `subject.id`; `subject_kind` matches `subject.kind`; `cause` matches `cause.rule`, `cause.event`, or `cause.charter`. `from` and `to` are inclusive bounds accepting either UTC dates (`YYYY-MM-DD`, spanning `00:00:00Z` through `23:59:59.999Z`), ISO 8601 timestamps with a time zone (`Z` or an offset), or non-negative integer sequence numbers (`seq`), without mixing modes. Explicit `from_seq` and `to_seq` integer bounds may also be combined with time bounds. Optional `limit` (`1..1000`) and `offset` (`>= 0`) paginate matches, with the unpaginated total returned in the `X-Total-Count` response header. Malformed bounds, reversed ranges, or invalid pagination return `400` with a JSON `error` message.
2. **Schema-driven body filters (`field.<path>=<value>`):** Filterable body properties are derived dynamically from the event-type JSON Schema registry (`GET /schemas`, `GET /search/facets`), supporting dot-path traversal into nested objects and arrays of objects (for example `field.district=SD-12`, `field.for=61`, `field.cell.geo=SD-13`, `field.cells.kind=money`) with safe scalar coercion (`string`, `integer`, `number`, `boolean`). When `type` is specified, unknown fields or unparseable scalar values for that type's schema return `400`. When `type` is omitted, only entries whose registered schema declares `<path>` and whose body matches are returned.

Every hit returned by `GET /search` carries a self-contained Inclusion Receipt (`entryHash`, `index`, `treeSize`, `path`, and the co-signed `checkpoint`) so clients locally recompute the Merkle root and verify checkpoint signatures without trusting the search index.

Rate limits are per-IP and equal for all (OR.4.4). Servers keep no query logs beyond abuse protection (OR.8.2).

## 8. Search index and small-cell suppression

- **Index:** an inverted full-text index plus facet indexes over `type`, `actor.id`, `subject.id`, `cause.rule` and time. Natural-language search is a front end that translates to these queries; it never returns text not present in the Record.
- **Results** always include Receipts so the client can show a verified badge.
- **Suppression (OR.9):**
  - *never suppressed:* anything whose subject or actor is an office, candidate, Statesman or Named Staffer; any money figure; rules and their application; votes of bodies and certified tallies; the Record's own entries. The publisher refuses to hold such a cell, and conformance fails if one is held.
  - *floor:* applies only to cells of kind `freeholder_count`. Default **10**; the value in force is read from the latest `policy.floor` Civic Event, which only the Conformance and Upgrade Gate can emit after a Freeholder vote.
  - *display:* a held cell is published as `{"count": null, "display": "fewer than 10", "rolledInto": "<parent geo>"}`, never blank.
  - *roll-up:* geography is a tree (district → county → state). A held count stays in its parent's total (a published parent already includes it; if none is published, the parent is created from its children's true counts), so every total above it is complete. A parent below the floor is held in turn; at the top level the cell is shown as "fewer than 10" with `rolledInto: "top level"`. Complementary holding applies only where a held count could otherwise be recovered by subtraction among siblings.
  - *audit:* every hold emits a `record.suppression` Civic Event: `{cell, rule: "OR.9.3", floor, rolledInto, time, cause: <aggregate entry hash>}`. Conformance re-derives every aggregate and checks that the set of held cells equals the set of logged holds.
  - suppression is applied *before* an aggregate becomes a Civic Event, so the Record never contains a sub-floor Freeholder count.

## 9. Client library architecture

```
@semantic-republic/record-core     (pure, no I/O)
  ├─ canonical JSON (JCS), entry hashing
  ├─ Merkle tree, inclusion + consistency proof verification
  ├─ SignatureVerifier interface (pluggable algorithms)
  └─ suppression checker
@semantic-republic/record-client   (I/O)
  ├─ API client, mirror failover, checkpoint cache
  └─ L1 anchor check via any Ethereum RPC
views (replaceable): mobile app, PC/web app, third-party Conformant Clients
```

`record-core` is the shared, audited heart. Mobile and PC apps, and any third-party client, wrap it. The **Client Conformance Tests** (OR.7.3) are a public test vector suite: valid and tampered entries, receipts and checkpoints, attribution cases, held and never-held cells, and suppression entries.

## 10. Prototype (`apps/record-explorer/`)

TypeScript, Node 20; the only runtime dependencies are the pure-JavaScript `@noble` ML-DSA and Ed25519 implementations:
- generates mock Civic Events, chains them and signs each with test-only ML-DSA-65 and Ed25519 keys;
- builds the RFC 9162 tree, receipts and consistency proofs, and serves the query API (`/entries`, `/entries/{hash}`, `/proofs/inclusion/{hash}`, `/proofs/consistency`, `/search`, `/cause/{hash}`, and CC0 daily `/exports/`);
- co-signs checkpoints with 5 test-only checkpoint signers, 3 required, each signing with ML-DSA-65, Ed25519 and SLH-DSA-SHA2-128s, and serves them with a `sigs` field;
- verifies receipts and the required signatures in the browser, checking entry signatures against the key history it derives from the log, and the checkpoint co-signatures against the published checkpoint signer set;
- serves a small search UI that marks each result **Verified** only after the receipt, the entry signatures and the checkpoint signatures all pass;
- includes a command-line verifier for consistency proofs, receipts, co-signed checkpoints and CC0 daily exports saved as files;
- tests cover hashing, chain tampering, inclusion proofs for every tree size up to 64, consistency proofs for every pair of sizes up to 64 (including altered roots and rewritten logs), hybrid signatures (one algorithm missing, body changed after signing), tampered receipts, search, never-suppressed categories, the floor, roll-up and suppression logging.

Checkpoint co-signing is implemented in the prototype with test-only keys. The prototype publishes and revokes test-only keys as `key.publish` and `key.revoke` events and derives key history from the log (§6.1). Not yet in the prototype: L1 anchors, signed tree heads every 10 minutes, real keys, reading from the local contracts.

## 11. Open questions

- Hash function for the long term (SHA-256 vs SHA3-256 vs Poseidon2 for in-circuit proofs about the Record).
- Signed tree head cadence and the checkpoint signer set.
- The exact event type registry and which types may have `cause: null`.
