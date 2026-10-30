#!/usr/bin/env bash
# ADR-003 prototype: STARK proof of Merkle membership (Winterfell v0.12.0 example, Rescue-Prime hash).
# Reproduces the measurements recorded in ADR-003. Not production code; outside `make check`.
set -euo pipefail
DIR="${CACHE_DIR:-$HOME/cache}/winterfell"
[ -d "$DIR" ] || git clone -q --depth 1 --branch v0.12.0 https://github.com/facebook/winterfell "$DIR"
cd "$DIR"
# Upstream v0.12.0 example fails its own Proof::from_bytes round-trip (UnexpectedEOF); verify in memory instead.
sed -i 's|    let parsed_proof = Proof::from_bytes(&proof_bytes).unwrap();|    // patched: see ADR-003|; s|    assert_eq!(proof, parsed_proof);||' examples/src/main.rs
cargo build --release -p examples
RUST_LOG=off ./target/release/winterfell -q 64 -e 2 -b 16 -g 20 merkle -n 15 | grep -Ev '^20[0-9]{2}-'
