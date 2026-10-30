# ADR-007: Network-scoped suspension (replaces the global fail-closed taint)

Status: accepted. Supersedes the "taint" cascade recorded in ADR-005.

## Problem
Suspending one Attester network used to taint the registry: no root was accepted until every key of that
network was purged, so **all** networks' enrollments paused.

## Decision
- `suspendNetwork` / `revokeNetwork` take the network's in-tree key commitments plus LeanIMT siblings for each
  sequential removal, and remove them **in the same transaction**. They revert with `IncompleteCascade` if any
  key of that network stays in the tree, and with `KeyNotInNetwork` if a listed key belongs to another network.
  There is never a moment when a suspended network's key can still prove.
- Every root that contained the removed keys is retired at once (`rootsInvalidBefore`). Other networks keep
  enrolling against the new current root in the same block. Their clients re-prove with the new root and
  siblings (published by the registry events; no new data from the citizen). No enrollment of another network
  is refused.
- Siblings are computed off-chain by the Integrity Panel's tooling, as in `circuits/enrollment/gen.mjs`.
  The registry verifies them.
- Gas grows linearly with the network's key count. A network with very many keys must be split across
  key batches; until then, the keys-per-network cap is 64.

## Trade-off
Proofs still hide which network signed. Pausing one network without revealing the signer's network is only
possible by removing that network's keys from the shared tree, which this ADR does.
