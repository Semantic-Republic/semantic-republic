# Invariant 35: Ballots are unlinkable to identity

Source: docs/FOUNDING-CHARTER.md, EA.3.2 (Invariant 35), FA.4.5A, F-R.11A, F-R.16.

## Property

No party, and no coalition short of the full threshold tally committee acting inside the tally proof, can link any ballot or vote nullifier to a person, a credential, a DUN or a device.

## Test cases

1. **Remote path.** Collect every public input and output of the vote circuit. Assert that none is a name, document hash, device key, Attester identifier or credential commitment, and that the nullifier `H(DUN_secret, vote_id)` differs per vote and is not derivable without `DUN_secret`.
2. **Logs and Attesters.** Give a simulated coalition of Attesters, oracles, tally committee members short of the threshold, and the Open Record every record they hold. Assert that matching ballots or nullifiers to people does no better than chance.
3. **Re-voting.** Cast a ballot, then a second ballot from the same Freeholder. Assert that only the last counts, and that the public outputs do not reveal that an override occurred.
4. **Receipt-freeness.** Assert that the voter cannot produce, from their device or any vote output, any proof of how they voted.
5. **Audit.** Assert that the pre-certification audit reads only aggregate cells of at least 10 and never a ballot, nullifier.

## Ballot Token cases

6. **Claim unlinkability.** From every public claim (root, per-vote nullifier, proof) and all relayer logs, assert that no claim can be tied to a credential, DUN, device or person, and that per-vote nullifiers of one Freeholder across two votes are unlinkable.
7. **One claim per person.** Assert that a second claim with the same per-vote nullifier is rejected, and that a credential outside the Frozen Electorate cannot claim.
8. **Claim-to-cast unlinkability.** Give an observer every claim and every cast, with timestamps and relayer identities. Assert that matching casts to claims does no better than chance: they share no public value, and casting proves token knowledge without revealing which token.
9. **Token properties.** Assert that a token cannot be transferred, carries no value, and is rejected after close.
10. **Supersession.** Cast twice with one token before the deadline. Assert that only the latest counts and that the public record does not reveal that a ballot was superseded.
11. **Relayer neutrality.** Assert that a relayer sees only proofs and ciphertexts, and that direct submission yields identical outputs.
12. **No in-person or paper vote path exists**, so none can leak identity.

## Status

Pending. `test_Invariant35_Ballots_are_unlinkable_to_identity` is skipped until the vote circuit are implemented.
