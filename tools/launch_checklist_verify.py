#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Launch-checklist verifier (Decision 12; checklist gate 8).

Reads the machine-readable launch checklist (docs/tech/checklist.yaml) and, optionally, a
progress file that records which gates have passed and what evidence was published. It checks:

  structure   unique gate ids, every required field present, every prerequisite names an
              existing gate, and the prerequisite graph has no cycle;
  progress    a gate counts as passed only when it records non-empty evidence, and only when
              every prerequisite gate has itself passed;
  actions     whether signing, public anchoring, the pilot, merge, or ratification may proceed,
              based on the gate rules in the checklist.

Deadlines in the checklist are loose planning targets, so this verifier never fails a gate for
lateness. It reports missed planning targets only when the progress file supplies dates, and a
miss is a public record, not a block.

Progress file (JSON):
  {
    "gates": { "<gate id>": { "evidence": "<hash or reference>", "completed_on": "YYYY-MM-DD" } },
    "targets": { "<gate id>": "YYYY-MM-DD" }
  }

Usage:
  python3 tools/launch_checklist_verify.py [--checklist PATH] [--progress PATH] [--json]
  python3 tools/launch_checklist_verify.py --self-test

Exit status: 0 when the checklist and progress are consistent, 1 otherwise.
"""
import datetime
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_CHECKLIST = ROOT / "docs" / "tech" / "checklist.yaml"
REQUIRED_FIELDS = ["title", "tag", "prerequisites", "owner_role", "deadline", "evidence", "gate"]

# Which gates must have passed before a launch action may proceed. Each rule names the gate
# whose own "gate" field states the requirement, plus any gates that requirement depends on.
ACTION_RULES = {
    "signing": lambda g: "before_any_signing" in g["gate"],
    "public_anchoring": lambda g: g["gate"] == "must_pass_before_public_anchoring",
    "pilot": lambda g: g["gate"] == "must_pass_before_pilot"
    or g["gate"] == "must_pass_before_any_circuit_live_or_pilot_opens",
    "merge": lambda g: g["gate"] == "must_pass_before_merge",
    "ratification": lambda g: g["gate"] == "must_pass_before_ratification",
}


class ChecklistError(Exception):
    pass


def _scalar(raw):
    raw = raw.strip()
    if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in "\"'":
        return raw[1:-1]
    return raw


def parse_checklist(text):
    gates = []
    current = None
    in_list = False
    for lineno, line in enumerate(text.splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if line.strip() == "checklist:":
            in_list = True
            continue
        if not in_list:
            raise ChecklistError(f"line {lineno}: unexpected content before 'checklist:'")
        m = re.match(r"  - id:\s*(.+)$", line)
        if m:
            current = {"id": _scalar(m[1])}
            gates.append(current)
            continue
        m = re.match(r"    (\w+):\s*(.*)$", line)
        if m and current is not None:
            current[m[1]] = _scalar(m[2])
            continue
        raise ChecklistError(f"line {lineno}: cannot parse {line!r}")
    return gates


def check_structure(gates):
    errors = []
    ids = [g["id"] for g in gates]
    for gid in sorted(set(i for i in ids if ids.count(i) > 1)):
        errors.append(f"duplicate gate id {gid}")
    known = set(ids)
    for g in gates:
        for field in REQUIRED_FIELDS:
            if not g.get(field):
                errors.append(f"gate {g['id']}: missing {field}")
        for p in prerequisites(g):
            if p not in known:
                errors.append(f"gate {g['id']}: unknown prerequisite {p}")
            if p == g["id"]:
                errors.append(f"gate {g['id']}: depends on itself")
    if not errors:
        cycle = find_cycle(gates)
        if cycle:
            errors.append("prerequisite cycle: " + " -> ".join(cycle))
    return errors


def prerequisites(g):
    raw = g.get("prerequisites", "[]").strip()
    if not (raw.startswith("[") and raw.endswith("]")):
        return []
    return [p.strip() for p in raw[1:-1].split(",") if p.strip()]


def find_cycle(gates):
    deps = {g["id"]: prerequisites(g) for g in gates}
    state = {}
    found = []

    def dfs(node, stack):
        if found:
            return
        state[node] = 1
        for d in deps.get(node, []):
            if state.get(d) == 1:
                found.extend(stack[stack.index(d):] + [d])
                return
            if state.get(d) is None:
                dfs(d, stack + [d])
        state[node] = 2

    for g in gates:
        if state.get(g["id"]) is None:
            dfs(g["id"], [g["id"]])
    return found


def _date(value, where):
    try:
        return datetime.date.fromisoformat(value)
    except (TypeError, ValueError):
        raise ChecklistError(f"{where}: invalid date {value!r}, expected YYYY-MM-DD")


def check_progress(gates, progress):
    errors = []
    by_id = {g["id"]: g for g in gates}
    recorded = progress.get("gates", {})
    if not isinstance(recorded, dict):
        raise ChecklistError("progress 'gates' must be an object keyed by gate id")
    for gid in recorded:
        if gid not in by_id:
            errors.append(f"progress names unknown gate {gid}")
    passed = set()
    for gid, rec in recorded.items():
        if gid not in by_id:
            continue
        if not isinstance(rec, dict) or not str(rec.get("evidence", "")).strip():
            errors.append(f"gate {gid}: recorded without evidence")
            continue
        passed.add(gid)
    # A gate passes only if all prerequisites pass; iterate to a fixed point.
    changed = True
    blocked = {}
    while changed:
        changed = False
        for gid in sorted(passed):
            missing = [p for p in prerequisites(by_id[gid]) if p not in passed]
            if missing:
                blocked[gid] = missing
                passed.discard(gid)
                changed = True
    for gid, missing in sorted(blocked.items()):
        errors.append(f"gate {gid}: recorded as passed but prerequisite(s) not passed: {', '.join(missing)}")

    misses = []
    targets = progress.get("targets", {})
    for gid, target in targets.items():
        if gid not in by_id:
            errors.append(f"targets name unknown gate {gid}")
            continue
        t = _date(target, f"target for gate {gid}")
        rec = recorded.get(gid) if isinstance(recorded.get(gid), dict) else {}
        done = rec.get("completed_on")
        if gid in passed and done:
            if _date(done, f"completed_on for gate {gid}") > t:
                misses.append(gid)
        elif gid not in passed and "as_of" in progress:
            if _date(progress["as_of"], "as_of") > t:
                misses.append(gid)

    actions = {}
    for action, rule in ACTION_RULES.items():
        required = [g["id"] for g in gates if rule(g)]
        waiting = [gid for gid in required if gid not in passed]
        actions[action] = {"allowed": not waiting, "required_gates": required, "waiting_on": waiting}
    return errors, sorted(passed, key=lambda x: [g["id"] for g in gates].index(x)), misses, actions


def verify(checklist_path, progress_path):
    gates = parse_checklist(pathlib.Path(checklist_path).read_text())
    result = {"checklist": str(checklist_path), "gate_count": len(gates), "errors": check_structure(gates)}
    if progress_path and not result["errors"]:
        progress = json.loads(pathlib.Path(progress_path).read_text())
        errors, passed, misses, actions = check_progress(gates, progress)
        result.update({"errors": errors, "passed": passed, "missed_planning_targets": misses, "actions": actions})
    result["ok"] = not result["errors"]
    return result


def self_test():
    import tempfile

    failures = []
    gates = parse_checklist(DEFAULT_CHECKLIST.read_text())
    if len(gates) != 25:
        failures.append(f"expected 25 gates in the repository checklist, found {len(gates)}")
    errs = check_structure(gates)
    if errs:
        failures.append(f"repository checklist failed structure checks: {errs}")

    bad_cycle = "checklist:\n  - id: 1\n    title: a\n    tag: Genesis\n    prerequisites: [2]\n    owner_role: B\n    deadline: x\n    evidence: e\n    gate: g\n  - id: 2\n    title: b\n    tag: Genesis\n    prerequisites: [1]\n    owner_role: B\n    deadline: x\n    evidence: e\n    gate: g\n"
    if not any("cycle" in e for e in check_structure(parse_checklist(bad_cycle))):
        failures.append("cycle not detected")
    bad_ref = bad_cycle.replace("prerequisites: [2]", "prerequisites: [99]", 1)
    if not any("unknown prerequisite" in e for e in check_structure(parse_checklist(bad_ref))):
        failures.append("unknown prerequisite not detected")

    with tempfile.TemporaryDirectory() as tmp:
        p = pathlib.Path(tmp) / "progress.json"
        # Gate 2 recorded without its prerequisite gate 1: rejected.
        p.write_text(json.dumps({"gates": {"2": {"evidence": "hash"}}}))
        r = verify(DEFAULT_CHECKLIST, p)
        if r["ok"] or "2" in r["passed"]:
            failures.append("gate passed without its prerequisite")
        # Gate recorded without evidence: rejected.
        p.write_text(json.dumps({"gates": {"1": {"evidence": ""}}}))
        if verify(DEFAULT_CHECKLIST, p)["ok"]:
            failures.append("gate without evidence accepted")
        # Gate 1 passed: signing still waits on the signing gates.
        p.write_text(json.dumps({"gates": {"1": {"evidence": "spec hash"}}}))
        r = verify(DEFAULT_CHECKLIST, p)
        if not r["ok"] or r["actions"]["signing"]["allowed"] or "3" not in r["actions"]["signing"]["waiting_on"]:
            failures.append("signing rule not enforced")
        # Missed planning target is reported but does not fail verification.
        p.write_text(json.dumps({"gates": {"1": {"evidence": "spec hash", "completed_on": "2027-03-01"}},
                                 "targets": {"1": "2027-02-01"}}))
        r = verify(DEFAULT_CHECKLIST, p)
        if not r["ok"] or r["missed_planning_targets"] != ["1"]:
            failures.append("missed planning target handling wrong")
    return failures


def main(argv):
    checklist = DEFAULT_CHECKLIST
    progress = None
    as_json = "--json" in argv
    if "--self-test" in argv:
        failures = self_test()
        for f in failures:
            print("SELF-TEST FAIL:", f)
        if failures:
            return 1
        print("OK: launch-checklist verifier self-test passed")
        return 0
    args = list(argv)
    if "--checklist" in args:
        checklist = args[args.index("--checklist") + 1]
    if "--progress" in args:
        progress = args[args.index("--progress") + 1]
    try:
        result = verify(checklist, progress)
    except (ChecklistError, OSError, json.JSONDecodeError) as e:
        print(f"ERROR: {e}")
        return 1
    if as_json:
        print(json.dumps(result, indent=2))
    else:
        print(f"Checklist: {result['checklist']} ({result['gate_count']} gates)")
        for e in result["errors"]:
            print("ERROR:", e)
        if "passed" in result:
            print("Passed gates:", ", ".join(result["passed"]) or "none")
            for m in result["missed_planning_targets"]:
                print(f"MISSED PLANNING TARGET (recorded publicly, not a block): gate {m}")
            for action, a in result["actions"].items():
                state = "allowed" if a["allowed"] else "waiting on gates " + ", ".join(a["waiting_on"])
                print(f"{action}: {state}")
        print("OK" if result["ok"] else "FAILED")
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
