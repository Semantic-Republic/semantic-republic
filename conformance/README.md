# Conformance Suite

Supports EA.3.2 (Invariants) and EA.5.2 (conformance).

## What runs today

| Check | Command | Meaning |
|---|---|---|
| Mapping | `python3 conformance/check_mapping.py` | Every Invariant in the Charter list (EA.3.2) appears in `invariants.json` and has a named test `test_InvariantNN_`. |
| Enduring Core fixity | `python3 conformance/check_core_fixity.py` | Preamble / Article I hash matches `enduring-core.sha256`. |
| Named Invariant tests | `cd conformance && forge test -vv` | `test/InvariantConformance.t.sol` has one named test per Invariant. **All 36 call `vm.skip(true)`**, because no Invariant can be tested in full with the components in this repository yet. |
| Partial checks | `cd conformance && forge test -vv` | `test/InvariantPartial.t.sol` has 16 tests (3 of them fuzz tests). Each checks one part of an Invariant against the contracts in `contracts/src`. |

Or from the repo root: `make conformance` (needs `contracts/lib/forge-std` and the contract npm dependencies; see `QUICKSTART.md`).

## Placeholder policy

`test/InvariantConformance.t.sol` is a **scaffold**. Each pending test is labeled
as a placeholder and skipped. A skipped stub:

- does **not** count as a passing proof of the Invariant;
- exists so CI fails if an Invariant lacks a named test entry;
- must be replaced with a real assertion before that Invariant is claimed as met.

Do not remove `vm.skip(true)` to force a green pass. Implement the check, then
delete the skip.

## Partial checks

A partial check tests one part of an Invariant. Its name contains `partial` and
says which part it covers, and its comment lists what it does not cover. **A
passing partial check does not mean the Invariant is met.** The Invariant's named
test stays skipped until the whole Invariant can be tested.

| Invariant | Partial checks | Part covered | Not covered |
|---|---|---|---|
| 1 One person, one vote | 3 | One credential is recorded at most once per action scope in `ActionNullifiers`; the scope and the nullifier are bound to the proof. | No weighting by money, stake, activity, tenure, reputation or score (no tally exists); a second device; re-binding. |
| 2 Each person, once | 4 | One DUN enrolls at most once, including a second credential attested by a different Attester key, after the batch is flushed, and in another district; only the enrollment gate can consume a DUN. | "Living" (HeartbeatGate is not built); "active" across revocation (RevocationRegistry is not built); the re-binding exception. |
| 3 Persons only | 3 | Acting and enrolling require a valid zero-knowledge proof; a credential removed from its district group can no longer act once the old root expires. | Living-person checks; sealed or parked credentials; revocation (those contracts are not built). |
| 6 Freeholders are anonymous | 2 | Events of `EnrollmentGate`, `DistrictGroups` and `UniquenessSet` carry no identity commitment and no DUN; `AttesterRegistry`, `UniquenessSet`, `DistrictGroups`, `EnrollmentGate` and `ActionNullifiers` answer none of six common member-listing calls. | The Semaphore `MembersAdded` event, which lists inserted commitments (public group data by design); transaction calldata; the Open Record; public APIs. |
| 11 No single gatekeeper | 2 | After one Attester network is suspended or revoked, enrollment continues through another network, using real Enrollment Circuit proofs. | Removal of an OPRF node or a death oracle (not built); vendors; government identity. |
| 14 The Republic never holds the money | 1 (shared with 16) | No implemented contract accepts or holds ETH. | Custodians and release confirmations. |
| 15 Stakes are personal | 1 | No implemented contract exposes a token transfer or approval function. | Stake positions and Escrow claims (not built). |
| 16 Pause, not funds | 1 (shared with 14) | No implemented contract accepts or holds ETH, so none can hold or take principal. | Inactivity pausing and principal refunds (HeartbeatGate and stake contracts are not built). |

The other 28 Invariants have no partial check yet. They need components that are
not built, such as the vote and tally path, stake and escrow contracts,
HeartbeatGate, RevocationRegistry, ParkedSet, POARegistry, UpgradeGate,
SafetyPause or CheckpointPublisher, or they are legal or organizational rules
that code cannot check.
