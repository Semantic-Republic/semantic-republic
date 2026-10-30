# Semantic Republic

Implementation of the citizen credential system specified in
`docs/charter/semantic-republic-spec-credential.md`. The Founding Charter,
`docs/FOUNDING-CHARTER.md`, is the canonical text; every rule in code yields to it.

**Start here:** [`QUICKSTART.md`](QUICKSTART.md) — run the record explorer, contract
tests, and conformance checks from a fresh clone or unpack.
See also [`docs/IMPLEMENTED.md`](docs/IMPLEMENTED.md) (what is built versus only
specified) and [`docs/GLOSSARY.md`](docs/GLOSSARY.md).

| Path | Contents |
|---|---|
| `docs/FOUNDING-CHARTER.md` | The Founding Charter (canonical, consolidated text) |
| `docs/charter/` | Individual Charter articles and appendices, legal analysis and technical specification |
| `docs/adr/` | Architecture decision records |
| `docs/registers/` | Living registers kept outside the Charter text |
| `docs/IMPLEMENTED.md` | Implemented versus specified status map |
| `docs/GLOSSARY.md` | Short newcomer glossary |
| `contracts/` | Foundry project (Solidity); `forge-std` v1.17.0 vendored under `lib/` |
| `circuits/` | Enrollment circuit draft and PQ prototype (see `circuits/README.md`) |
| `conformance/` | Conformance Suite: mapping checks plus one scaffold test per Invariant (EA.3.2) |
| `apps/record-explorer/` | Prototype Open Record explorer |
| `.devcontainer/` | Pinned build environment |

Build: `make check` (inside the devcontainer, or with Foundry v1.8.5 installed).
If `contracts/lib/forge-std` is missing (for example after unpacking an incomplete
archive), run `make ensure-forge-std` first.

## Licenses

- **Code** is licensed under the Apache License 2.0. See `LICENSE`.
- **Documentation, specifications and data** are dedicated to the public domain under CC0 1.0. See `LICENSE-CC0`.

This matches Charter §1.8 and EA.10.7.

## Community

- Contributing: `CONTRIBUTING.md`
- Code of Conduct: `CODE_OF_CONDUCT.md`
- Security: `SECURITY.md`
