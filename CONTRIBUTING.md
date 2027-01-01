# Contributing

Thank you for considering a contribution to the Semantic Republic reference implementation.

## Governing text

The Founding Charter in `docs/FOUNDING-CHARTER.md` is the canonical text. Every rule in code yields to it. Contributions that would violate a Charter Invariant (EA.3.2) will not be accepted.

## How to contribute

For review questions by craft, see the [Call for Reviewers and Stewards](docs/CALL-FOR-REVIEWERS.md).

1. Open an issue describing the change, or reference an existing issue.
2. Fork the repository and work on a branch.
3. Keep commits focused. Prefer small, reviewable changes.
4. Run `make check` (or the equivalent in the provided `.devcontainer`) and ensure it passes before opening a pull request.
5. Open a pull request against the default branch. Explain what changes and why, in plain public language. Do not include internal deliberation, rejected alternatives, or process notes in the pull request title, body, commits or diffs.

## Certificate of origin

By contributing, you certify that:

- (a) The contribution was created in whole or in part by you, and you have the right to submit it under the same licenses as this repository; or
- (b) The contribution is based on previous work under an compatible open license, and you have the right to submit that work with modifications under the same licenses as this repository; and
- (c) You understand and agree that this project and the contribution are public, and that a record of the contribution (including your authorship metadata as recorded by Git) may be redistributed indefinitely.

This is the Developer Certificate of Origin, version 1.1, in substance. Adding a `Signed-off-by:` line to each commit is encouraged:

```
Signed-off-by: Your Name <your.email@example.com>
```

Use a name and email you are willing to have appear in public Git history. Do not use a personal identity that must remain private for Charter-related reasons; use a steward or contributor identity instead.

## Licenses

- **Code** (for example under `contracts/`, `circuits/`, `conformance/`, `apps/`) is licensed under Apache-2.0. See `LICENSE`.
- **Documentation, specifications and data** (for example under `docs/`) are dedicated to the public domain under CC0 1.0. See `LICENSE-CC0`.

Contributions are accepted under those same licenses.

## Conduct

Participation is governed by `CODE_OF_CONDUCT.md`.

## Security

Report vulnerabilities privately as described in `SECURITY.md`. Do not open a public issue for a suspected vulnerability.
