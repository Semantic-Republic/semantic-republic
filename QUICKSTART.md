# Quickstart

Get the runnable parts of this repository working from a fresh clone or unpack.
Pinned toolchain versions live in `docs/adr/ADR-001-toolchain.md`.

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Foundry (`forge`, `cast`, `anvil`) | v1.8.5 | `foundryup --install v1.8.5` |
| Node.js | 20.19 or later | 22 in the devcontainer; the record explorer's runtime dependencies require 20.19 or later |
| npm | comes with Node | used by `contracts/` and `apps/record-explorer/` |
| Python 3 | 3.10+ | conformance mapping and fixity checks |
| Git | any recent | needed to restore `forge-std` from a zip or incomplete tree |

Optional: open the repo in the provided `.devcontainer` (Dockerfile + Node 22). Inside it, `make check` is the full gate.

## 1. Obtain the tree

**Git clone (preferred):**

```bash
git clone https://github.com/Semantic-Republic/semantic-republic.git
cd semantic-republic
```

A complete clone already vendors `contracts/lib/forge-std` at **1.17.0** (see ADR-001).

**Zip or other archive:** unpack, then ensure `forge-std` is present (next section). Archives that omit `contracts/lib/` will not build until that step is done.

## 2. Ensure `forge-std` (required for contract and conformance tests)

`foundry.toml` remaps `forge-std/=lib/forge-std/src/`. If `contracts/lib/forge-std/src/Test.sol` is missing:

```bash
make ensure-forge-std
# equivalent:
#   git clone --depth 1 --branch v1.17.0 \
#     https://github.com/foundry-rs/forge-std.git contracts/lib/forge-std
```

Do not use an unpinned `forge-std` tip; tests are written against **v1.17.0**.

## 3. Record explorer

Requires Node.js 20.19 or later.

```bash
cd apps/record-explorer
npm ci
npm test      # 97 tests, including the Anvil end-to-end test
npm start     # http://localhost:8787 — mock Open Record
```

Or from the repo root: `make record-explorer` (install + test only).

To read events from the local contracts instead of the mock log, start Anvil with `anvil --timestamp 1792065600`
and deploy the local demo (which wires the real Apache-2.0 BN254 Groth16 verifiers for enrollment, heartbeat,
and parked credentials using dev-only Powers of Tau fixtures) as described in `apps/record-explorer/README.md`
("Reading events from the local contracts"), then start the explorer with `RPC_URL` and `DEPLOYMENTS_PATH`:

```bash
cd apps/record-explorer
RPC_URL=http://127.0.0.1:8545 DEPLOYMENTS_PATH=../../contracts/local-demo/deployments.json npm start
```

This prototype builds a hash-chained mock log of signed Civic Events and an RFC 9162 Merkle tree over them:

- **Signatures.** Every mock event is signed with both ML-DSA-65 and Ed25519. The keys are deterministic, test-only keys derived from a seed published in the source; they are not real keys. The public halves are served at `GET /keys`.
- **Inclusion receipts.** Search results come with RFC 9162 inclusion receipts.
- **Consistency proofs.** RFC 9162 consistency proofs show that an earlier tree is a prefix of a later one, and a verifier checks them.
- **Signing key history.** The mock log records `key.publish` and `key.revoke` events with test-only keys. The entry at `seq` 0 is a bootstrap `key.publish`, and its `actor.id` is the only actor that may publish or revoke keys later. A key counts for an entry only if it was published at an earlier `seq` and not revoked at or before that `seq`. `GET /keys` also returns the key history derived from the log as `keyHistory`, and the page has a **Signing key history** view.
- **Browser check.** The browser checks every receipt and every required signature locally, using the key history it derives itself from the log rather than the key list at `/keys`. It also checks the checkpoint's co-signatures. It shows a **Verified** badge only when the receipt, the entry signatures and the checkpoint signatures all check out.
- **Checkpoint continuity in the browser.** The browser saves the latest checkpoint (tree size, root and time) in its own local storage. On a later visit it compares the latest checkpoint with the saved one. If the log has grown, it fetches a consistency proof and verifies it locally. It reports a first visit, an unchanged checkpoint, a checkpoint consistent with the last visit, or a warning that the record does not extend the earlier checkpoint or that the checkpoint is smaller or different. A failed check leaves the saved checkpoint unchanged. **Forget saved checkpoint** clears the saved value. A checkpoint is saved for comparison on the next visit only after its signatures verify.
- **Checkpoint co-signing.** Each checkpoint is co-signed by 5 test-only checkpoint signers, and 3 of them are required. Each signer signs with ML-DSA-65, Ed25519 and SLH-DSA-SHA2-128s over a domain-separated encoding of the checkpoint's tree size, root and time. A signer counts only when all three of its signatures verify with its own keys, and it counts once. The signed checkpoints are served at `GET /checkpoints/latest` and `GET /checkpoints/{size}` with a `sigs` field, and the public checkpoint signer set is served at `GET /keys` as `checkpointSigners`, marked test-only.

Prototype API endpoints:

| Endpoint | Returns |
|---|---|
| `GET /checkpoints/latest`, `GET /checkpoints/{size}` | co-signed checkpoint |
| `GET /entries?from=&to=` | entries by inclusive sequence range (`from` defaults to `0`, `to` defaults to latest `seq`), each with its entry hash and signatures |
| `GET /entries/{hash}` | one entry by entry hash, with its signatures |
| `GET /proofs/inclusion/{hash}?treeSize=` | inclusion receipt and co-signed checkpoint for `treeSize` (defaults to latest) |
| `GET /proofs/consistency?from=&to=` | consistency proof between two tree sizes |
| `GET /search?q=&type=&actor=&from=&to=` | matching events, each with an inclusion receipt; filters combine with AND, `actor` matches `actor.id`, and `from` and `to` are an inclusive time range |
| `GET /cause/{hash}` | cause chain back to the first rule-driven root, with entry hashes, signatures, and inclusion receipts |
| `GET /exports/` | CC0 daily export index, with per-day JSON Lines (`/exports/{date}.jsonl`) and co-signed checkpoints (`/exports/{date}.checkpoint.json`) |
| `GET /keys` | every published entry signing key, including revoked ones, the checkpoint signer set (test-only), and the key history derived from the log as `keyHistory` |

### Check the log from the command line

With the explorer running, save the API responses as files and verify them with `node dist/src/verify-files.js`:

```bash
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

With `--log`, the verifier checks that the saved log matches the checkpoint and checks entry signatures against the key history it derives from that log. With `--keys` only, it checks entry signatures against the fixed key list in the file, which does not show whether a key was published or revoked at that `seq`.

The exit code is 0 when every check passes and 1 when one fails.

### Not built yet

- Checkpoint anchors on a public chain.
- Signed tree heads every 10 minutes.
- Real signing keys.


Checkpoint co-signing uses test-only keys. The continuity check compares the latest checkpoint against what the same browser saw before; it does not prove anything to anyone else, because a reader who clears storage, or uses another browser, starts fresh.

See `apps/record-explorer/README.md` and `docs/IMPLEMENTED.md`.

## 4. Contract tests (Foundry)

```bash
cd contracts
npm ci          # Semaphore and related Solidity deps (pinned in package-lock)
forge build
forge test -vvv # expect 64 passing tests
```

Or from the repo root, after `forge-std` is present:

```bash
make deps build test
```

## 5. Conformance checks

```bash
python3 conformance/check_mapping.py      # invariant titles ↔ mapping file
python3 conformance/check_core_fixity.py   # Enduring Core hash
cd conformance && forge test -vv          # 36 named stubs (skipped) + 16 partial checks (passing)
```

Or: `make conformance`.

The Solidity suite under `conformance/test/InvariantConformance.t.sol` is a **scaffold**: every one of its 36 tests calls `vm.skip(true)`. Skipped stubs are not evidence that an Invariant holds. `conformance/test/InvariantPartial.t.sol` adds 16 partial checks, each covering one part of Invariant 1, 2, 3, 6, 11, 14, 15 or 16. A passing partial check does not mean the Invariant is met. See `conformance/README.md` and `docs/IMPLEMENTED.md`.

## 6. Full local gate

```bash
make check
```

Runs deps, `forge fmt --check`, build, contract tests, and conformance (Python checks, 36 skipped stubs, and 16 partial checks).

## What this quickstart does not cover

Circuits (`circuits/enrollment`, `circuits/pq-twin`), the wallet SDK, heartbeat/revocation/POA contracts, and a full enroll → vote path are specified but not yet a one-command run. See `docs/IMPLEMENTED.md` and `circuits/README.md`.
