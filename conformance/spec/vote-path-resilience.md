# Invariant 36: No single point of failure in voting

Source: docs/FOUNDING-CHARTER.md, EA.6.6, CW.6.1A, Invariant 36.

## Test cases (Cut-Off Drill harness)

For each case, run a full synthetic vote on a test network and assert a correct, verifiable count, no voter turned away, and no ballot or nullifier linked to anyone.

1. **Chain or L2 halts mid-vote.** Migrate from the last checkpoint to the Standby Chain; the vote completes with the same eligibility root and ballots.
2. **Relayers.** Disable each relayer, then all but one, then all; with all down, direct submission still works.
3. **Gas Reserve exhausted or frozen.** Direct submission works; the floor breach is logged; top-up is triggered.
4. **Tally committee.** Remove members up to the threshold margin and run the replacement procedure; decryption and the tally proof succeed and no key share is exposed.
5. **Proof library.** Disable the primary prover and verifier; the vetted alternate behind the crypto-agile interface verifies every ballot.
6. **Oracles.** Take each death oracle offline; votes proceed on the latest heartbeat and the outage is logged.
7. **Client distribution.** Remove each client build and each distribution channel in turn; voters can still install a conformant client, including outside app stores.
8. **Attester networks.** Remove each network in a state; enrollment continues through another.
9. **No outside veto.** For every outside party in the Stack Register, the drill removes everything that party controls at once; the vote completes.

## Status

Pending. `test_Invariant36_No_single_point_of_failure_in_voting` is skipped until the drill harness is implemented.
