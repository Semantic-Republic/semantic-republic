# ADR-004: Own nullifier registry; batched, shuffled enrollment

Status: accepted for M1.

## Decision
1. `ActionNullifiers` calls Semaphore's **view** `verifyProof` and stores nullifiers in its own
   `scope => nullifier` registry. It does not use `validateProof`: that function is callable by anyone, so a
   front-runner could replay a citizen's pending proof into Semaphore's per-group nullifier store and make the
   citizen's real action revert. Test: `test_FrontRunOnSemaphoreDoesNotGrief`.
2. Scope = `keccak256(domain, chainId, actionType, contextId) >> 8`. Message = payload hash bound in the proof.
3. `EnrollmentGate` consumes the DUN at once (Invariant 2). It queues commitments and inserts them in
   permissionless, interval-gated batches of at most 256, shuffled with block randomness (F-R.8(b)). The shuffle
   breaks arrival order only; it is not a security boundary. No event carries a commitment.
4. Attester roots are accepted while current or within a retirement window of 30 days.

## Open
- Re-binding and moving (F-R.10) need an Attester-authorized DUN path (M4).
- Proofs against enclosing groups for small districts (F-R.8(c)) (M3).
