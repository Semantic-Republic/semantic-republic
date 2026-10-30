# Conformance Suite

Supports EA.3.2 (Invariants) and EA.5.2 (conformance).

## What runs today

| Check | Command | Meaning |
|---|---|---|
| Mapping | `python3 conformance/check_mapping.py` | Every Invariant title in the Charter mapping appears in `invariants.json` with a matching stub. |
| Enduring Core fixity | `python3 conformance/check_core_fixity.py` | Preamble / Article I hash matches `enduring-core.sha256`. |
| Solidity stubs | `cd conformance && forge test -vv` | One test function per Invariant. **All 36 call `vm.skip(true)`.** |

Or from the repo root: `make conformance` (needs `contracts/lib/forge-std`; see `QUICKSTART.md`).

## Placeholder policy

`test/InvariantConformance.t.sol` is a **scaffold**. Each pending test is labeled
as a placeholder and skipped. A skipped stub:

- does **not** count as a passing proof of the Invariant;
- exists so CI fails if an Invariant lacks a named test entry;
- must be replaced with a real assertion before that Invariant is claimed as met.

Do not remove `vm.skip(true)` to force a green pass. Implement the check, then
delete the skip.
