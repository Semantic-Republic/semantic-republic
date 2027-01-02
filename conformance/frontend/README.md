# Frontend conformance

Machine-checkable part of the [Frontend Conformance Specification](../../docs/frontend-conformance.md)
(Founding Charter OR.7.3, Client Conformance Tests).

| File | Purpose |
|---|---|
| `manifest.schema.json` | JSON Schema for the conformance manifest a frontend publishes about its build and declared conformance. Unknown fields are rejected. |
| `checklist.json` | Every requirement in the specification, with its level (MUST, MUST NOT, SHOULD), spec section, manifest field, expected value, and how it is checked: `manifest`, `automated`, `build`, `record`, or `review`. |
| `check_frontend_manifest.py` | Checker for a manifest, with optional comparison against a local build output and exported `frontend.build` attestations. |
| `fixtures/` | Passing and failing manifests used by the self-test. |

## Usage

    python3 conformance/frontend/check_frontend_manifest.py path/to/manifest.json
    python3 conformance/frontend/check_frontend_manifest.py path/to/manifest.json --build-dir path/to/dist
    python3 conformance/frontend/check_frontend_manifest.py path/to/manifest.json --attestations record-export.json
    python3 conformance/frontend/check_frontend_manifest.py --self-test

Options:

- `--build-dir DIR` recomputes the build hash of a web build output as the
  SHA-256 of the canonical JSON list of `{path, sha256}` entries sorted by
  path (specification FC-REPRO-3) and fails on a mismatch.
- `--attestations FILE` reads a JSON array of Open Record entries (or an
  object with an `events` array) and checks that the manifest's build hash has
  a `frontend.build` attestation for the same `frontend_id` and `fork_id`,
  that the latest such attestation is not `revoked`, and that it lists at
  least two builders.
- `--strict` treats unmet SHOULD items as failures.
- `--json` prints the full report.

Checklist items with `applies_when` are checked only when that field is true. A frontend that does not offer a Command Center declares `command_center.provided` as false and skips the items in section 11.1.

Exit status is 0 when the manifest conforms and 1 otherwise.

## What a pass means

A manifest is a declaration by the frontend's publisher. A pass means the
declaration is complete and consistent with the specification. Items marked
`automated`, `build`, `record`, or `review` in the checklist still need
browser tests, build comparison, Open Record lookup, or manual review before a
frontend is treated as a Conformant Client.

The self-test runs as part of `make conformance`.
