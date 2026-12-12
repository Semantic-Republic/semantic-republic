# Open Record Explorer (prototype)

A minimal explorer for the Open Record (Article V of `docs/FOUNDING-CHARTER.md`, `docs/spec/open-record.md`).

- Builds a hash-chained log of mock Civic Events and an RFC 9162 Merkle tree over them (ADR-008).
- Signs every mock event with ML-DSA-65 AND Ed25519 using **test-only keys** (`src/testkeys.ts`). Those keys
  are derived from a seed published in the source, so anyone can recompute them. They are not real keys.
- Serves checkpoints, consistency proofs between tree sizes (RFC 9162 §2.1.4) and search results with
  Inclusion Receipts.
- The browser checks every receipt and every required signature locally and shows a **Verified** badge only
  when both check out.

```
npm ci
npm test     # unit tests
npm start    # http://localhost:8787
```

API (prototype subset of `docs/spec/open-record.md` §7):

| Endpoint | Returns |
|---|---|
| `GET /checkpoints/latest`, `/checkpoints/{size}` | checkpoint (unsigned) |
| `GET /proofs/consistency?from=&to=` | consistency proof between two tree sizes |
| `GET /search?q=&type=` | matching events, each with an Inclusion Receipt |
| `GET /keys` | public keys for signature checks (test-only) |

## Checking the log without the web page

Save the API responses as files and verify them from the command line:

```
npm run build
curl -s localhost:8787/checkpoints/4 > old.json
curl -s localhost:8787/checkpoints/latest > new.json
curl -s "localhost:8787/proofs/consistency?from=4&to=$(node -p 'require("./new.json").treeSize')" > proof.json
node dist/src/verify-files.js consistency old.json new.json proof.json

curl -s "localhost:8787/search?q=championing" | node -p 'JSON.stringify(JSON.parse(require("fs").readFileSync(0))[0])' > item.json
curl -s localhost:8787/keys > keys.json
node dist/src/verify-files.js inclusion item.json new.json --keys keys.json
```

The exit code is 0 when every check passes and 1 when one fails.

Not yet included: checkpoint signatures, anchors on a public chain, real keys published as Civic Events,
reading from the local contracts.
