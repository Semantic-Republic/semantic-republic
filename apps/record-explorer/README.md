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
- The mock log records its signing key history as Civic Events (`src/keyhistory.ts`, specification §6.1). The
  entry at `seq` 0 is a bootstrap `key.publish` of the first test-only key set, signed by the keys it
  publishes; its `actor.id` (`republic`) becomes the key administrator. Later, the administrator publishes a
  replacement test-only key set and then revokes the first key set. All of these keys are derived from the
  published seed and are not real.
- A key counts for an entry only if it was published at an earlier `seq` and was not revoked at or before the
  entry's `seq`. Entries signed before a revocation stay valid; entries signed at or after it with the revoked
  key are rejected. After the bootstrap, only the key administrator may publish or revoke. Unauthorized,
  duplicate, malformed and unknown-key events, and any attempt to publish a revoked key again, are rejected
  and change nothing. When the mock log is built, its append check applies the same rule and refuses to
  append an entry that fails it.
- The browser loads the log from `seq` 0, checks that it is the log committed to by the latest checkpoint
  (hash chain, tree size and Merkle root), and derives the key history itself. It does not use the key list
  or the key history served at `/keys` for the **Verified** badge. The page has a **Signing key history**
  view listing each key's algorithm, key id, the `seq` that published it and the `seq` that revoked it.
- The browser checks every receipt and every required signature locally, and checks the latest checkpoint's
  co-signatures against the published checkpoint signers. Entry signatures are checked against the key history
  derived from the log. It shows a **Verified** badge only when all three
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
| `GET /keys` | every published entry signing key, including revoked ones, the checkpoint signer set as `checkpointSigners` (test-only), and the key history derived from the log as `keyHistory` |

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

curl -s localhost:8787/entries > entries.json
node dist/src/verify-files.js log entries.json new.json
node dist/src/verify-files.js inclusion item.json new.json --log entries.json
node dist/src/verify-files.js export day.jsonl day.checkpoint.json --keys keys.json --log entries.json
```

The exit code is 0 when every check passes and 1 when one fails.

### What each check establishes

- **Browser.** It checks that the log it loaded is the log committed to by the latest checkpoint, derives the
  key history from that log, and marks a result **Verified** only when the receipt, the entry signatures
  under the keys valid at that entry's `seq`, and the checkpoint signatures all pass. It relies on the
  checkpoint signer set served at `/keys`, and it cannot by itself detect a split view shown to different
  readers.
- **`verify-files log`, and `inclusion` or `export` with `--log`.** `entries.json` is a saved `GET /entries`
  response from `seq` 0. The verifier checks that it matches the checkpoint, derives the key history from it,
  and applies the key history rule. With `--log`, the key list in a `--keys` file is not used for entry
  signatures; `--keys` still supplies the checkpoint signer set for `export`. These checks show that the
  entries are consistent with the checkpoint given. They do not show that the checkpoint is the one others
  see, and checkpoint signatures are checked only when a `--keys` file is given.
- **`inclusion` or `export` with `--keys` only.** Entry signatures are checked against the fixed key list in
  the file. This shows that each entry was signed by a key in that list. It does not show whether that key
  was published before the entry or revoked by then, so an entry signed with a revoked key can still pass.
  These commands keep working as before.

Checkpoint co-signing uses test-only keys. The continuity check compares the latest checkpoint against what the same browser
saw on an earlier visit. It cannot detect a split view shown to different readers.

## Reading events from the local contracts

By default the explorer serves the mock log. When the environment variable `RPC_URL` is set, it builds the
log from events emitted by the local Republic contracts on that JSON-RPC endpoint instead, for example a
local Anvil chain. `DEPLOYMENTS_PATH` must point to a JSON file with the deployed addresses:

```json
{ "chainId": 31337, "fromBlock": 0, "contracts": { "EnrollmentGate": "0x...", "HeartbeatGate": "0x..." } }
```

The bridge (`src/chain.ts`) reads logs with `eth_getLogs`, decodes the known events of `AttesterRegistry`,
`UniquenessSet`, `DistrictGroups`, `EnrollmentGate`, `HeartbeatGate`, `RevocationRegistry`, `ParkedSet`,
`POARegistry`, `SafetyPause`, `UpgradeGate` and `CheckpointPublisher`, and maps each one to an Open Record
entry. The log starts with the test-only bootstrap `key.publish`, and every mapped entry is signed with the
same test-only keys, chained, and covered by the co-signed checkpoints, so the browser and `verify-files`
verify these entries exactly as they verify mock entries. Each mapped entry carries a `chain` object in its
body with the chain id, contract name and address, event name, block number, block hash, transaction hash
and log index. Entry times are the block timestamps.

The bridge keeps no individual Freeholder data. Identity commitments, nullifiers, park tags, revocation tags
and attester key commitments are never copied into the Record, even when an event carries one.
`ActionNullifiers.ActionRecorded` and the Semaphore group events are not ingested.

Polling is idempotent. Each log is tracked by its transaction hash and log index, and each poll re-reads
from the last scanned block, so repeated polls never append an entry twice. `POLL_INTERVAL_MS` sets the
polling interval (default 2000; 0 turns polling off).

To deploy the contracts and real Apache-2.0 BN254 Groth16 verifiers locally and run a sample lifecycle, start `anvil --timestamp 1792065600` (2026-10-15T12:00:00Z, matching the `202610` issuance month in `contracts/test/fixtures/enrollment.json`) and, from `contracts/`:

```bash
mkdir -p local-demo
export LOCAL_DEMO_OUT=local-demo/deployments.json
export LOCAL_DEMO_GOVERNANCE=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
forge script script/LocalDemo.s.sol --tc LocalDemo --rpc-url http://127.0.0.1:8545 --broadcast --private-key $KEY
cast rpc evm_increaseTime 2592001 --rpc-url http://127.0.0.1:8545
cast rpc evm_mine --rpc-url http://127.0.0.1:8545
forge script script/LocalDemo.s.sol --tc LocalDemo --sig "finish()" --rpc-url http://127.0.0.1:8545 --broadcast --private-key $KEY
```

The sender and key above are the first public Anvil development account. The demo deploys the real Apache-2.0
BN254 Groth16 verifiers (`Groth16EnrollmentVerifier`, `Groth16HeartbeatVerifier`, `Groth16ParkedVerifier`) and
verifies real Groth16 proofs from `contracts/test/fixtures/` generated with a local development Powers of Tau
setup (not a production ceremony). It is only for a local chain. Then, from `apps/record-explorer/`:

```bash
npm run build
RPC_URL=http://127.0.0.1:8545 DEPLOYMENTS_PATH=../../contracts/local-demo/deployments.json npm start
```

`npm test` runs the unit tests for decoding, mapping, idempotent polling and verification. It also runs the
Anvil end-to-end test, which starts `anvil` on a free port, runs the demo lifecycle, and checks `/entries`,
`/proofs/inclusion/{hash}`, `/proofs/consistency`, `/checkpoints/latest` and offline `verify-files`. The
end-to-end test needs `anvil`, `forge` and `cast` on `PATH`; without them it is skipped locally and fails in CI.

Not yet included: anchors on a public chain, signed tree heads every 10 minutes, and real signing keys.

## Smart-document `/search`, schema registry, and facets

- `GET /schemas` returns the event-type JSON Schema registry and schema-derived filterable body fields.
- `GET /search/facets` (optional `?type=...`) returns envelope filter definitions and per-type schema-derived body facets.
- `GET /search` composes Layer 1 typed envelope filters (`q`, `type`, `actor`, `actor_kind`, `actor_via`, `subject`, `subject_kind`, `cause`, `from`, `to`, `from_seq`, `to_seq`, `limit`, `offset`) with Layer 2 schema-driven body filters (`field.<path>=<value>`, including nested objects and arrays of objects such as `field.cell.geo=SD-13` or `field.cells.kind=money`).
- Every search hit returns a self-contained Inclusion Receipt (`entryHash`, `index`, `treeSize`, `path`, and co-signed `checkpoint`) verified locally by the browser UI and CLI.
