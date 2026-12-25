# Open Record Explorer (prototype)

A minimal explorer for the Open Record (Article V of `docs/FOUNDING-CHARTER.md`, `docs/spec/open-record.md`).

- Builds a hash-chained log of mock Civic Events and an RFC 9162 Merkle tree over them (ADR-008).
- Signs every mock event with ML-DSA-65 AND Ed25519 using **test-only keys** (`src/testkeys.ts`). Those keys
  are derived from a seed published in the source, so anyone can recompute them. They are not real keys.
- Serves checkpoints, consistency proofs between tree sizes (RFC 9162 §2.1.4) and search results with
  Inclusion Receipts.
- Co-signs every checkpoint with 5 test-only checkpoint signers, 3 of which are required. Each signer signs
  with ML-DSA-65, Ed25519 and SLH-DSA-SHA2-128s (`src/checkpoint.ts`; keys in `src/checkpointkeys.ts` are
  derived from the published seed and are not real). The signed bytes are a fixed domain-separation label,
  a zero byte, and the canonical JSON of the checkpoint's `treeSize`, `root` and `time`, so a checkpoint
  signature cannot double as an entry signature. A signer counts only when all three of its signatures
  verify with that signer's own keys, and each signer counts once. Unknown signers, and signatures whose
  `alg` or `kid` does not match the signer's key, do not count.
- The browser checks every receipt and every required signature locally, and checks the latest checkpoint's
  co-signatures against the published checkpoint signers. It shows a **Verified** badge only when all three
  check out, and shows how many checkpoint signers verified, for example "Checkpoint signatures: 5 of 5
  signers verified (3 required, test-only keys)." If the checkpoint signatures fail, every result is shown
  as not verified.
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

  A checkpoint is saved for comparison on the next visit only after its signatures verify. If they do not,
  the page says so and the saved checkpoint stays as it was.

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

API (`docs/spec/open-record.md` §7):

| Endpoint | Returns |
|---|---|
| `GET /checkpoints/latest`, `/checkpoints/{size}` | co-signed checkpoint, with a `sigs` field |
| `GET /entries?from=&to=` | entries by inclusive sequence range (`from` defaults to `0`, `to` defaults to the latest `seq`), each with its entry hash and signatures |
| `GET /entries/{hash}` | one entry by 64-character lowercase hex entry hash, with its signatures |
| `GET /proofs/inclusion/{hash}?treeSize=` | Inclusion Receipt and co-signed checkpoint for `treeSize` (defaults to latest) |
| `GET /proofs/consistency?from=&to=` | consistency proof between two tree sizes |
| `GET /search?q=&type=&actor=&from=&to=` | matching events, each with an Inclusion Receipt. Filters combine with AND. `actor` matches `actor.id` exactly. `from` and `to` are an inclusive time range over the event time (UTC dates or timestamps with a time zone; a date-only `to` covers that whole day). Invalid or reversed time bounds return 400 |
| `GET /cause/{hash}` | cause chain from the requested entry back to the first rule-driven root (or a `cause: null` entry), with entry hashes, signatures, and Inclusion Receipts |
| `GET /exports/` | CC0 bulk export index listing one export per UTC day present in the log, with `/exports/{date}.jsonl` and `/exports/{date}.checkpoint.json` |
| `GET /keys` | public keys for signature checks, and the checkpoint signer set as `checkpointSigners` (test-only) |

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
node dist/src/verify-files.js checkpoint new.json keys.json

curl -s localhost:8787/exports/2026-10-03.jsonl > day.jsonl
curl -s localhost:8787/exports/2026-10-03.checkpoint.json > day.checkpoint.json
node dist/src/verify-files.js export day.jsonl day.checkpoint.json --keys keys.json
```

The exit code is 0 when every check passes and 1 when one fails.

Checkpoint co-signing uses test-only keys. The continuity check compares the latest checkpoint against what the same browser
saw on an earlier visit. It cannot detect a split view shown to different readers.

Not yet included: anchors on a public chain, signed tree heads every 10 minutes, real keys published as Civic Events,
reading from the local contracts.
