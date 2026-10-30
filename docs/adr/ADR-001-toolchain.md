# ADR-001: Toolchain pins (M0)

Status: accepted for M0.

| Tool | Version | Source |
|---|---|---|
| Foundry (forge, anvil, cast) | v1.8.5 | foundryup / foundry-rs/foundry-toolchain |
| Solidity | 0.8.30 | foundry.toml `solc_version` |
| EVM target | cancun | foundry.toml **[verify target L2 support for later forks]** |
| forge-std | 1.17.0 | vendored in contracts/lib |
| Devcontainer base | mcr.microsoft.com/devcontainers/base:ubuntu-24.04 **[pin by digest before M2]** | |
| Node | 22 LTS | devcontainer feature |

Changes to any pin require a new ADR and a green CI run.

## Amendment (M1)
| @semaphore-protocol/contracts | 4.14.3 (exact, package-lock) | npm |
| @zk-kit/lean-imt.sol | 2.0.1 (transitive) | npm |
Remapping note: `@zk-kit/=node_modules/@zk-kit/` (a `.sol/`-suffixed remapping key is mis-resolved by forge 1.8.5).
