# Formal models (plain-language)

Plain-language claim, ballot, and tally models for the first kit.

Invariant restatements live in `invariant-restatements.md`. Inv. 1 is vote equality (one person, one vote, no weighting), enforced here by one-action nullifiers. The tally committee spans at least three independent per-ceremony key-holding groups (committee organization independence).

**Gate (decisions 10–12):** No circuit goes live and no pilot opens until the formal versions of these models and their independent review are published on the Open Record. Private build and test are allowed before that. Founders own the formal versions and the review.

## Claim

**Threat model and properties**  
An attacker may attempt multiple claims, claim outside the frozen electorate, or observe all public data. The proof must guarantee: exactly one fresh voting key per identity in the frozen root; a repeat claim is not rejected publicly but resolved by the committee as a re-claim; membership is proven without revealing which credential. Properties: unlinkability (Inv. 35), vote equality via one-action nullifiers (Inv. 1), no single point of failure (Inv. 36 — any valid claimant can submit directly).

**Objects and state**  
Frozen electorate root (commitments of credentials enrolled ≥90 days). Hidden claim nullifier (inside encrypted message to committee). Fresh voting-key commitment. Committee public key.

**Transitions**  
1. Claimant proves root membership + produces hidden nullifier + registers fresh key.  
2. Committee later accepts a second claim with the same hidden nullifier as a late re-claim override. Public observers see only an ordinary claim.

**Proof sketch**  
The STARK shows knowledge of a secret that opens a commitment in the root and that the nullifier is correctly derived. The nullifier is encrypted to the committee so only they can detect repeats. No public value is shared with the later ballot.

**Mapping**  
Inv. 1, 35, 36.

## Ballot

**Threat model and properties**  
An attacker may submit without a key, flood the log, try to link a message to a claim, or decrypt without the threshold. The proof must guarantee: only a holder of a fresh voting key can submit; token identifier is hidden inside the hybrid ciphertext; per-message rate-limit nullifier stops spam without identifying the token; supersession is hidden. Properties: receipt-freeness (Inv. 8), unlinkability (Inv. 35), public verifiability of well-formedness, no single point of failure (direct submission always works).

**Objects and state**  
Fresh voting key. Hybrid ciphertext (ML-KEM + X25519) containing token ID + ballot or key-change. Per-message rate-limit nullifier. Open Record message log.

**Transitions**  
1. Holder encrypts payload (token ID hidden) under committee hybrid key and attaches rate-limit nullifier + eligibility proof.  
2. Message is appended to the Open Record. Later messages from the same key supersede earlier ones secretly.

**Proof sketch**  
The proof shows knowledge of the voting key and that the rate-limit nullifier is fresh for this epoch. The ciphertext is hybrid so both algorithms must be broken. An observer given the voter’s secrets still cannot distinguish first cast from re-cast or key-change.

**Mapping**  
Inv. 8, 35, 36.

## Tally

**Threat model and properties**  
An attacker may try to alter the count, omit messages, or collude with fewer than five members. The proof must guarantee: 5-of-7 from ≥3 organizations decrypt and process in reverse order (last valid wins); STARK shows the published tally matches that processing of the Open Record log; no individual ballot is revealed publicly; keys are destroyed and destruction attested. Properties: public verifiability (Inv. 9), unlinkability (Inv. 35), no single point of failure (loss of two members still allows tally; replacement path).

**Objects and state**  
Ordered message log on Open Record. Committee key shares (5 of 7). Processing rules. Published counts + STARK proof. Destruction attestation.

**Transitions**  
1. After close, any 5 members reconstruct, decrypt, process reverse-order.  
2. STARK proves correctness.  
3. Shares destroyed and attested. If <3 organizations, tally is voided and new ceremony required.

**Proof sketch**  
The STARK attests that the counts are exactly the result of the stated processing function on the committed messages. Public verifier needs only the log and the proof. Threshold and organization independence are checked before acceptance.

**Mapping**  
Inv. 9, 35, 36.
