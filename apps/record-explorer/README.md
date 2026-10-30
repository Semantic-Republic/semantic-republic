# Open Record Explorer (prototype)

A minimal explorer for the Open Record (Article V of `docs/FOUNDING-CHARTER.md`, `docs/spec/open-record.md`).

- Builds a hash-chained log of mock Civic Events and an RFC 9162 Merkle tree over them (ADR-008).
- Serves a checkpoint and search results with Inclusion Receipts.
- The browser verifies every receipt locally with WebCrypto and shows a **Verified** badge.

```
npm ci
npm test     # unit tests
npm start    # http://localhost:8787
```

Not yet included: signatures, L1 anchors, consistency proofs, reading from the local contracts.
