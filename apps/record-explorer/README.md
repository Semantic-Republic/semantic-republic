# Open Record Explorer (prototype)

A minimal explorer for the Open Record (Article V of `docs/FOUNDING-CHARTER.md`, `docs/spec/open-record.md`).

- Builds a hash-chained log of mock Civic Events and an RFC 9162 Merkle tree over them (ADR-008).
- Signs every mock event with ML-DSA-65 AND Ed25519 using **test-only keys** (`src/testkeys.ts`). Those keys
  are derived from a seed published in the source, so anyone can recompute them. They are not real keys.
- Serves checkpoints, consistency proofs between tree sizes (RFC 9162 §2.1.4) and search results with
  Inclusion Receipts.
- The browser checks every receipt and every required signature locally and shows a **Verified** badge only
  when both check out.
- The browser checks checkpoint continuity. It saves the latest checkpoint (`treeSize`, `root` and `time`
  only) in local storage under `open-record-explorer.saved-checkpoint`. On a later visit it compares the
  latest checkpoint with the saved one:
  - nothing saved, or a saved value that is unreadable or malformed: first visit, and the latest checkpoint
    is saved;
  - same tree size and same root: unchanged;
  - larger tree size: the browser fetches `GET /proofs/consistency?from=<saved size>&to=<latest size>` and
    verifies the proof itself. If it verifies, the checkpoint is consistent with the last visit and the
    latest checkpoint is saved. If it does not, the page shows a warning;
  - smaller tree size, or the same size with a different root: the page shows a warning.

  After a warning, or when the proof cannot be fetched or the latest checkpoint cannot be loaded, the saved
  checkpoint stays as it was. **Forget saved checkpoint** clears it. If the browser blocks local storage,
  the page still loads and verifies results, and says that checkpoint comparison is unavailable. The saved
  checkpoint never leaves the browser; the proof request carries only the two tree sizes. The comparison
  logic is in `src/continuity.ts`.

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

Checkpoints are unsigned. The continuity check compares the latest checkpoint against what the same browser
saw on an earlier visit. It cannot detect a split view shown to different readers.

Not yet included: checkpoint signatures, anchors on a public chain, real keys published as Civic Events,
reading from the local contracts.
