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
npm test      # 54 unit tests
npm start     # http://localhost:8787 — mock Open Record
```

Or from the repo root: `make record-explorer` (install + test only).

This prototype builds a hash-chained mock log of signed Civic Events and an RFC 9162 Merkle tree over them:

- **Signatures.** Every mock event is signed with both ML-DSA-65 and Ed25519. The keys are deterministic, test-only keys derived from a seed published in the source; they are not real keys. The public halves are served at `GET /keys`.
- **Inclusion receipts.** Search results come with RFC 9162 inclusion receipts.
- **Consistency proofs.** RFC 9162 consistency proofs show that an earlier tree is a prefix of a later one, and a verifier checks them.
- **Browser check.** The browser checks every receipt and every required signature locally. It shows a **Verified** badge only when both check out.
- **Checkpoint continuity in the browser.** The browser saves the latest checkpoint (tree size, root and time) in its own local storage. On a later visit it compares the latest checkpoint with the saved one. If the log has grown, it fetches a consistency proof and verifies it locally. It reports a first visit, an unchanged checkpoint, a checkpoint consistent with the last visit, or a warning that the record does not extend the earlier checkpoint or that the checkpoint is smaller or different. A failed check leaves the saved checkpoint unchanged. **Forget saved checkpoint** clears the saved value.

Prototype API endpoints:

| Endpoint | Returns |
|---|---|
| `GET /checkpoints/latest`, `GET /checkpoints/{size}` | checkpoint (unsigned) |
| `GET /proofs/consistency?from=&to=` | consistency proof between two tree sizes |
| `GET /search?q=&type=` | matching events, each with an inclusion receipt |
| `GET /keys` | public keys for signature checks (test-only) |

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
```

The exit code is 0 when every check passes and 1 when one fails.

### Not built yet

- Checkpoint anchors on a public chain.
- Checkpoint co-signing and signed tree heads; checkpoints are unsigned.
- Real signing keys and key history.
- The `/entries`, `/proofs/inclusion`, `/cause` and `/exports` endpoints.
- Reading events from the local contracts.

Checkpoints are unsigned. The continuity check compares the latest checkpoint against what the same browser saw before; it does not prove anything to anyone else, because a reader who clears storage, or uses another browser, starts fresh.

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
cd conformance && forge test -vv          # 36 placeholder stubs (skipped, not failing)
```

Or: `make conformance`.

The Solidity suite under `conformance/test/InvariantConformance.t.sol` is a **scaffold**: every test calls `vm.skip(true)`. Skipped stubs are not evidence that an Invariant holds. See `conformance/README.md` and `docs/IMPLEMENTED.md`.

## 6. Full local gate

```bash
make check
```

Runs deps, `forge fmt --check`, build, contract tests, and conformance (Python + skipped stubs).

## What this quickstart does not cover

Circuits (`circuits/enrollment`, `circuits/pq-twin`), the wallet SDK, heartbeat/revocation/POA contracts, and a full enroll → vote path are specified but not yet a one-command run. See `docs/IMPLEMENTED.md` and `circuits/README.md`.
