#!/usr/bin/env python3
"""Fails if any Invariant in invariants.json lacks a conformance test function (EA.3.1(b)),
or if the Invariants in invariants.json do not match the list in the Founding Charter (EA.3.2)."""
import json, re, sys, pathlib
root = pathlib.Path(__file__).parent
charter_path = root.parent / "docs" / "FOUNDING-CHARTER.md"
inv = json.load(open(root / "invariants.json"))["invariants"]
src = "".join(p.read_text() for p in (root / "test").glob("*.t.sol"))
missing = [i["id"] for i in inv if not re.search(rf"function test_Invariant{i['id']:02d}_", src)]
if len(inv) != 36 or missing:
    sys.exit(f"Conformance mapping incomplete: count={len(inv)} missing={missing}")
charter = charter_path.read_text()
start = charter.index("**EA.3.2 The List.**")
end = charter.index("**EA.3.3", start)
listed = [int(n) for n in re.findall(r"^\| \*\*(\d+)\*\*", charter[start:end], flags=re.M)]
ids = sorted(i["id"] for i in inv)
if listed != ids:
    sys.exit(f"Invariants in {charter_path.name} (EA.3.2) do not match invariants.json: charter={listed} json={ids}")
print(f"OK: {len(inv)} Invariants mapped to tests and to the Founding Charter (EA.3.2)")
