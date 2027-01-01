# ADR-008: Open Record log structure

Status: accepted. Implemented in the Open Record prototype under `apps/record-explorer`.

## Problem
Article OR requires an append-only, signed, chained record with inclusion receipts that a phone or browser
can verify locally, and checkpoints anchored on L1. We need a log structure that is simple, well-analyzed,
and has existing tooling and test vectors.

## Options
| Option | Proofs | Tooling | Notes |
|---|---|---|---|
| Plain hash chain only | O(n) inclusion | trivial | Too slow for clients |
| RFC 6962 / RFC 9162 Merkle log (Certificate Transparency) | O(log n) inclusion and consistency | Trillian, Tessera, sigsum, many verifiers | Proven at web scale |
| Merkle Mountain Range | O(log n) | used in some chains | Fewer independent implementations |
| Sparse Merkle tree | key lookups | common in chains | Not append-ordered; wrong shape |

## Decision
1. **RFC 9162 Merkle tree over SHA-256**, with domain-separated leaf (0x00) and node (0x01) hashes.
2. Keep a **`prev` hash chain** inside each entry as well, so ordering is visible without a proof.
3. Entries canonicalized with **RFC 8785 (JCS)**.
4. Signatures are hybrid per spec-credential §16 and sit outside the hashed body, behind a pluggable
   `SignatureVerifier` (Invariant 32).
5. Production log server: evaluate Trillian Tessera and sigsum before writing our own [verify licenses].

## Consequences
- Off-the-shelf monitors and witnesses can watch the log.
- SHA-256 is PQ-acceptable for collision resistance at this size; a Poseidon2 mirror tree may be added
  later if in-circuit proofs about the Record are needed.
- The prototype in `apps/record-explorer` implements this structure: an RFC 9162 Merkle tree over
  SHA-256 with 0x00 leaf and 0x01 node prefixes, a `prev` hash chain inside each entry, RFC 8785
  canonical JSON, and hybrid Ed25519, ML-DSA-65, and SLH-DSA-SHA2-128s checkpoint signatures verified
  through a pluggable `SignatureVerifier`. Inclusion and consistency proofs are checked locally in the
  browser, and every `/search` hit carries its own inclusion receipt.
- The prototype runs as a single node with test-only keys. Production mirrors, multi-chain anchoring,
  and the second independent implementation remain open.
