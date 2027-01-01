# Public Powers of Tau and Phase-2 Groth16 Ceremony

Semantic Republic uses BN254 Groth16 proofs as a transitional proving system alongside its planned post-quantum STARK twins (Charter §16.4; ADR-002; ADR-003). Groth16 requires a structured reference string (SRS) split into two phases:

1. **Phase 1 (Powers of Tau):** Universal BN254 parameters up to a power of two ($2^N$ constraints). Semantic Republic can either build on a verified public Perpetual Powers of Tau (Hermez / PSE) transcript or run a fresh multi-party Phase-1 ceremony.
2. **Phase 2 (Circuit-Specific Setup):** Independent multi-party contributions bound to each compiled circuit's exact `.r1cs` constraint system, finalized with a public randomness beacon to prevent last-contributor bias.

All ceremony tooling lives in `circuits/ceremony/` under the Apache-2.0 license and relies solely on `snarkjs` and Node.js built-in cryptographic primitives.

## Security Model: The 1-of-N Honesty Guarantee

In both Phase 1 and Phase 2, every participant multiplies secret random trapdoor values ("toxic waste") into the running accumulator and then destroys those secret values permanently. Soundness of the resulting proving and verifying keys holds as long as **at least one** participant in Phase 1 and **at least one** participant in Phase 2 acted honestly and destroyed their toxic waste—even if every other participant colluded.

Applying a pre-committed public randomness beacon after the final human contribution further eliminates any last-contributor grinding advantage.

## Circuits Covered

The manifest in `circuits/ceremony/circuits.json` registers every BN254 Circom circuit in this repository:

| Circuit ID | Entry Point | Public Signals | Approx. Constraints | Min Power | Target Solidity Verifier |
|---|---|---:|---:|---:|---|
| `enrollment` | `circuits/enrollment/src/enrollment.circom` | 5 | 19,566 | `pot15` | `EnrollmentGroth16Verifier.sol` |
| `heartbeat` | `circuits/heartbeat/src/heartbeat.circom` | 7 | 49,961 | `pot16` | `HeartbeatGroth16Verifier.sol` |
| `parked` | `circuits/parked/src/parked.circom` | 2 | 5,932 | `pot13` | `ParkedGroth16Verifier.sol` |
| `maci_process_messages` | `circuits/maci/src/maci_process_messages.circom` | 8 | 77,596 | `pot17` | `Groth16MaciVerifier.sol` |
| `maci_tally` | `circuits/maci/src/maci_tally.circom` | 9 | 24,480 | `pot15` | `Groth16MaciVerifier.sol` |

Inspect the live manifest and Perpetual Powers of Tau references at any time:

```sh
cd circuits/ceremony
npm ci
node src/cli.mjs list-circuits
```

## Phase 1: Verifying Public PPOT or Running a Fresh Accumulator

### Option A: Pin and Verify a Public Perpetual Powers of Tau File

Download the required `.ptau` file (or supply a local offline mirror) and verify it mathematically before Phase 2:

```sh
node src/cli.mjs phase1-verify \
  --ptau /path/to/powersOfTau28_hez_final_17.ptau \
  --expected-ptau-sha256 <pinned-sha256-hex>
```

### Option B: Run a Fresh Multi-Party Phase-1 Ceremony

```sh
# 1. Initialize accumulator
node src/cli.mjs phase1-init --power 17 --out-dir ./run-p1

# 2. Each independent contributor adds entropy and verifies the output
node src/cli.mjs phase1-contribute \
  --out-dir ./run-p1 \
  --contributor "Contributor Name or Handle" \
  --attestation "https://example.org/public-attestation"

# 3. Apply a pre-committed public randomness beacon and prepare for Phase 2
node src/cli.mjs phase1-beacon \
  --out-dir ./run-p1 \
  --beacon-hash <future-ethereum-block-hash-or-drand-pulse> \
  --beacon-source "Ethereum Mainnet block #<N>" \
  --iterations-exp 10

# 4. Independently verify the finalized Phase-1 .ptau and transcript
node src/cli.mjs phase1-verify \
  --ptau ./run-p1/pot17_final.ptau \
  --transcript ./run-p1/phase1_transcript.json
```

## Phase 2: Circuit-Specific Multi-Party Setup

### 1. Initialize from a Reproducible R1CS and Verified PTAU

```sh
node src/cli.mjs phase2-init \
  --circuit maci_process_messages \
  --compile \
  --ptau /path/to/pot17_final.ptau \
  --expected-ptau-sha256 <pinned-sha256-hex> \
  --out-dir ./run-p2-maci-proc
```

`phase2-init` compiles (or loads) the `.r1cs`, records its exact SHA-256 and BLAKE2b-512 digests and constraint count, verifies the input `.ptau`, generates `<circuit>_0000.zkey`, and writes an integrity-hashed `transcript.json`.

### 2. Independent Contributor Steps

Each contributor receives the previous `.zkey` and `transcript.json`, verifies the input digest automatically, mixes OS CSPRNG entropy with optional local entropy, and publishes their signed/hashed contribution record:

```sh
node src/cli.mjs phase2-contribute \
  --out-dir ./run-p2-maci-proc \
  --contributor "Independent Auditor Handle" \
  --attestation "https://example.org/attestation-link"
```

`phase2-contribute` mixes 64 bytes of OS CSPRNG randomness with any optional `--entropy` input via SHA-512, never writes raw entropy to disk or logs, runs `snarkjs zkey verify` immediately against the `.r1cs` and `.ptau`, and appends the contributor metadata, UTC timestamp, input/output SHA-256 digests, output BLAKE2b-512 digest, and `snarkjs` contribution hash to `transcript.json`.

### 3. Public Randomness Beacon Finalization

Before the final human contribution closes, the ceremony coordinator must publicly announce a **future** unpredictable randomness source (such as a future Ethereum beacon block hash or a future drand quicknet round) and an iteration exponent (`--iterations-exp 10` or higher). Once that public value is observed, anyone can reproduce the exact finalization step:

```sh
node src/cli.mjs phase2-beacon \
  --out-dir ./run-p2-maci-proc \
  --beacon-hash <announced-beacon-hex> \
  --beacon-source "drand quicknet round #<R>" \
  --iterations-exp 10
```

This produces `<circuit>_final.zkey`, exports `verification_key.json`, verifies the finalized `.zkey`, and locks `transcript.json` with its canonical `transcriptDigest`.

## Hardware, Air-Gap, and Entropy Hygiene

Independent contributors participating in a production ceremony should follow strict operational hygiene:

- **Prefer air-gapped or freshly booted machines:** Boot from a read-only live image with networking disabled during `phase1-contribute` or `phase2-contribute`, transferring only the input and output artifact files over verified media.
- **Independent entropy sources:** The harness always draws 64 bytes from the OS CSPRNG (`crypto.randomBytes`). Contributors may pass additional physical entropy (dice rolls, hardware RNG output, or ambient noise hashes) via `--entropy`; weak user input can never weaken the OS CSPRNG.
- **Destroy toxic waste immediately:** Never run a contribution on a shared cloud VM with persistent swap or snapshots. Reboot and wipe RAM/temporary storage immediately after copying out the verified contribution artifact and publishing your public attestation.
- **Publish an independent attestation:** Post the input SHA-256, output SHA-256, output BLAKE2b-512, and `snarkjsHash` from your contribution record on a public channel (such as GitHub, Nostr, or a signed document) so auditors can cross-check the transcript.

## Standalone Zero-Trust Verification

Any citizen, auditor, or client can independently verify a completed ceremony directory without trusting the coordinator:

```sh
node src/cli.mjs verify --out-dir ./run-p2-maci-proc
```

The verifier exits with code `0` only if every check passes:

1. `transcript.json` is finalized and its canonical `transcriptDigest` matches.
2. Every contribution record links cleanly from `initialZkey` through each human contributor to the public beacon and `finalZkey`.
3. On-disk `.r1cs`, `.ptau`, and `final.zkey` SHA-256 and BLAKE2b-512 digests match the transcript.
4. On-disk `verification_key.json` matches the verification key freshly re-exported from `final.zkey` bit-for-bit.
5. Full cryptographic `snarkjs zkey verify` passes against the exact `.r1cs` and `.ptau`.

## Exporting Solidity Verifying Keys and Anchoring in the Open Record

Once verified, export a clean Apache-2.0 Solidity verifying-key library formatted for `Groth16BN254.VerifyingKey` (with EIP-197 G2 `[x_im, x_re]`, `[y_im, y_re]` coordinate order) alongside a structured Open Record ceremony attestation payload:

```sh
node src/cli.mjs export-solidity-vk \
  --vkey ./run-p2-maci-proc/verification_key.json \
  --transcript ./run-p2-maci-proc/transcript.json \
  --circuit maci_process_messages \
  --commit "$(git rev-parse HEAD)" \
  --out-sol ./run-p2-maci-proc/MaciProcessMessagesVerifyingKey.sol \
  --out-attestation ./run-p2-maci-proc/ceremony-attestation.json
```

The generated Solidity library embeds `TRANSCRIPT_DIGEST`, `R1CS_SHA256`, and `VKEY_SHA256` as immutable constants. The accompanying `ceremony-attestation.json` emits a `conformance.result` event payload (`suite: "ceremony:<circuitId>"`) and a `key.publish` digest summary so the ceremony transcript hash can be anchored permanently in the Open Record and verified by any client.

## Running the Automated Ceremony Test Suite

```sh
make ceremony-test
```

This runs an end-to-end multi-party Phase-1 ceremony, a multi-party Phase-2 ceremony against the repository's `parked.circom` circuit, standalone verification, Apache-2.0 Solidity VK export, real Groth16 proof generation and verification, and negative tamper-detection tests (modified transcript, modified verification key, and mismatched `.r1cs`).
