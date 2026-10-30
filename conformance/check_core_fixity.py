#!/usr/bin/env python3
"""Fixity check (EA.5.2(g); FA.3.3): the Preamble and Article I §§1.0–1.12 and §1.14
of the Founding Charter must match the recorded hash in enduring-core.sha256."""
import hashlib, pathlib, sys
root = pathlib.Path(__file__).parent
charter = (root.parent / "docs" / "FOUNDING-CHARTER.md").read_text()

def between(start, end):
    i = charter.index(start)
    return charter[i:charter.index(end, i)]

core = (between("## Preamble — We the People", "#### §1.13 ")
        + between("#### §1.14 Reading the Principles", "#### §1.15 "))
core = "\n".join(l.rstrip() for l in core.strip().splitlines()) + "\n"
digest = hashlib.sha256(core.encode()).hexdigest()
if "--print" in sys.argv:
    print(digest); sys.exit(0)
expected = (root / "enduring-core.sha256").read_text().split()[0]
if digest != expected:
    sys.exit(f"Enduring Core text changed: sha256={digest} expected={expected}")
print(f"OK: Preamble and Principles match the recorded hash ({digest[:16]}…)")
