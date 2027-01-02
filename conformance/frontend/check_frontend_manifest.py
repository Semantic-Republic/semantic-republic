#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Frontend conformance manifest checker (docs/frontend-conformance.md §12).

Validates a frontend conformance manifest against manifest.schema.json and the
requirement checklist in checklist.json. Optionally compares the manifest's
build hash with a local build output directory and with frontend.build
attestations exported from the Open Record.

A passing manifest is a complete and consistent declaration by the frontend's
publisher. It does not by itself prove that the running frontend behaves as
declared; the checklist records which items need automated tests, build
comparison, Open Record lookup, or manual review.

Usage:
  python3 conformance/frontend/check_frontend_manifest.py MANIFEST.json
      [--build-dir DIR] [--attestations FILE] [--json] [--strict]
  python3 conformance/frontend/check_frontend_manifest.py --self-test

--strict turns unmet SHOULD items into failures.
Exit status: 0 when the manifest conforms, 1 otherwise.
"""
import argparse
import hashlib
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
SCHEMA_PATH = HERE / "manifest.schema.json"
CHECKLIST_PATH = HERE / "checklist.json"
FIXTURES = HERE / "fixtures"

# Numeric and level expectations that are bounds rather than exact matches.
BOUNDS = {
    "privacy.query_log_retention_hours": "max",
    "accessibility.min_touch_target_px": "min",
    "performance.core_shell_kb_compressed": "max",
}
LEVEL_ORDER = {"A": 1, "AA": 2, "AAA": 3}
# Fields whose checklist "expect" lists allowed values rather than required members.
ENUM_FIELDS = {"local_verification.chain_state_strategy", "build.hash_method"}


def load_json(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def type_ok(value, expected):
    if expected == "object":
        return isinstance(value, dict)
    if expected == "array":
        return isinstance(value, list)
    if expected == "string":
        return isinstance(value, str)
    if expected == "boolean":
        return isinstance(value, bool)
    if expected == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if expected == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    return True


def validate_schema(value, schema, path, errors):
    """Validate the subset of JSON Schema used by manifest.schema.json."""
    expected = schema.get("type")
    if expected and not type_ok(value, expected):
        errors.append(f"{path or '$'}: expected {expected}")
        return
    if "const" in schema and value != schema["const"]:
        errors.append(f"{path or '$'}: must equal {schema['const']!r}")
    if "enum" in schema and value not in schema["enum"]:
        errors.append(f"{path or '$'}: {value!r} is not one of {schema['enum']}")
    if isinstance(value, str):
        if "pattern" in schema and not re.search(schema["pattern"], value):
            errors.append(f"{path}: {value!r} does not match {schema['pattern']}")
        if "minLength" in schema and len(value) < schema["minLength"]:
            errors.append(f"{path}: shorter than {schema['minLength']}")
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if "minimum" in schema and value < schema["minimum"]:
            errors.append(f"{path}: {value} is below minimum {schema['minimum']}")
        if "exclusiveMinimum" in schema and value <= schema["exclusiveMinimum"]:
            errors.append(f"{path}: {value} must be greater than {schema['exclusiveMinimum']}")
    if isinstance(value, list):
        if schema.get("uniqueItems") and len({json.dumps(v, sort_keys=True) for v in value}) != len(value):
            errors.append(f"{path}: items must be unique")
        if "items" in schema:
            for idx, item in enumerate(value):
                validate_schema(item, schema["items"], f"{path}[{idx}]", errors)
    if isinstance(value, dict):
        props = schema.get("properties", {})
        for key in schema.get("required", []):
            if key not in value:
                errors.append(f"{path + '.' if path else ''}{key}: required field missing")
        for key, item in value.items():
            child = f"{path + '.' if path else ''}{key}"
            if key in props:
                validate_schema(item, props[key], child, errors)
            elif schema.get("additionalProperties") is False:
                errors.append(f"{child}: unknown field")


def lookup(manifest, dotted):
    cur = manifest
    for part in dotted.split("."):
        if not isinstance(cur, dict) or part not in cur:
            return None, False
        cur = cur[part]
    return cur, True


def check_item(manifest, item):
    """Return None when the declared value meets the item, else a reason."""
    field = item.get("field")
    if field is None:
        return None
    value, present = lookup(manifest, field)
    if not present:
        return f"{field} is not declared"
    expect = item["expect"]
    if field in ENUM_FIELDS:
        if value not in expect:
            return f"{field} is {value!r}, requires one of {expect}"
        if field == "local_verification.chain_state_strategy" and value == "multi_rpc_quorum":
            sources, _ = lookup(manifest, "local_verification.independent_rpc_sources")
            if not isinstance(sources, int) or isinstance(sources, bool) or sources < 2:
                return "local_verification.independent_rpc_sources must be at least 2 for multi_rpc_quorum"
        return None
    if isinstance(expect, list):
        if not isinstance(value, list):
            return f"{field} must be a list"
        missing = [e for e in expect if e not in value]
        if missing:
            return f"{field} is missing {', '.join(missing)}"
        return None
    if field in BOUNDS:
        if not isinstance(value, (int, float)) or isinstance(value, bool):
            return f"{field} must be a number"
        if BOUNDS[field] == "max" and value > expect:
            return f"{field} is {value}, limit {expect}"
        if BOUNDS[field] == "min" and value < expect:
            return f"{field} is {value}, minimum {expect}"
        return None
    if field == "accessibility.wcag_level":
        if LEVEL_ORDER.get(value, 0) < LEVEL_ORDER[expect]:
            return f"{field} is {value!r}, requires at least {expect}"
        return None
    if value != expect or type(value) is not type(expect):
        return f"{field} is {json.dumps(value)}, requires {json.dumps(expect)}"
    return None


def canonical_file_manifest(build_dir):
    root = pathlib.Path(build_dir)
    entries = []
    for p in sorted(root.rglob("*")):
        if p.is_file():
            entries.append({"path": p.relative_to(root).as_posix(),
                            "sha256": hashlib.sha256(p.read_bytes()).hexdigest()})
    entries.sort(key=lambda e: e["path"])
    text = json.dumps(entries, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(text.encode("utf-8")).hexdigest(), len(entries)


def check_build_dir(manifest, build_dir):
    method, _ = lookup(manifest, "build.hash_method")
    if method != "sha256-file-manifest":
        return [f"build directory comparison supports sha256-file-manifest only, manifest declares {method!r}"]
    declared, _ = lookup(manifest, "build.build_hash")
    actual, count = canonical_file_manifest(build_dir)
    if count == 0:
        return [f"build directory {build_dir} contains no files"]
    if declared != actual:
        return [f"build hash mismatch: manifest {declared}, build output {actual}"]
    return []


def attestation_events(data):
    if isinstance(data, dict):
        data = data.get("events", data.get("entries", []))
    events = []
    for item in data if isinstance(data, list) else []:
        ev = item.get("event", item) if isinstance(item, dict) else {}
        if isinstance(ev, dict) and ev.get("type") == "frontend.build":
            events.append(ev)
    return events


def check_attestations(manifest, path):
    events = attestation_events(load_json(path))
    fid = manifest.get("frontend_id")
    fork = manifest.get("fork_id")
    declared, _ = lookup(manifest, "build.build_hash")
    matching = []
    for ev in events:
        body = ev.get("body", {})
        if body.get("frontend_id") == fid and body.get("fork_id") == fork:
            matching.append(body)
    if not matching:
        return [f"no frontend.build attestation for frontend_id {fid!r}"]
    # Later attestations supersede or revoke earlier ones for the same build hash.
    relevant = [b for b in matching if b.get("build_hash") == declared]
    if not relevant:
        return [f"no frontend.build attestation carries build hash {declared}"]
    status = relevant[-1].get("status")
    if status == "revoked":
        return [f"build hash {declared} is revoked by a later frontend.build attestation"]
    if status not in ("released", "superseded"):
        return [f"frontend.build attestation has unknown status {status!r}"]
    builders = relevant[-1].get("builders", [])
    if len(set(builders)) < 2:
        return ["frontend.build attestation lists fewer than two independent builders"]
    return []


def check_manifest(manifest, checklist, strict=False, build_dir=None, attestations=None):
    schema = load_json(SCHEMA_PATH)
    schema_errors = []
    validate_schema(manifest, schema, "", schema_errors)
    failures, warnings, results = [], [], []
    for item in checklist["items"]:
        reason = check_item(manifest, item) if not schema_errors else None
        applies = item.get("applies_when")
        if applies and not schema_errors:
            enabled, _ = lookup(manifest, applies)
            if enabled is not True:
                # A frontend that does not offer the optional feature skips its items,
                # but any declaration it still makes must not contradict the checklist.
                _, declared = lookup(manifest, item.get("field", ""))
                if not declared:
                    results.append({"id": item["id"], "level": item["level"], "ok": True,
                                    "reason": None, "skipped": f"{applies} is false"})
                    continue
        level = item["level"]
        ok = reason is None
        results.append({"id": item["id"], "level": level, "ok": ok, "reason": reason})
        if ok or schema_errors:
            continue
        if level == "SHOULD" and not strict:
            warnings.append(f"{item['id']} (SHOULD): {reason}")
        else:
            failures.append(f"{item['id']} ({level}): {reason}")
    if not schema_errors:
        hud = manifest.get("command_center", {})
        layouts = hud.get("layout_declarations")
        if hud.get("provided") and not layouts:
            failures.append("FC-HUD-5 (MUST): command_center.layout_declarations must describe the preset, saved and imported layouts")
        for layout in layouts or []:
            for part in ("trust_rail", "verification_surface"):
                if layout.get(part) != "pinned":
                    failures.append(f"FC-HUD-5 (MUST): layout {layout['name']!r} has {part} {layout[part]!r}; it must stay pinned and visible")
    builders, _ = lookup(manifest, "build.builders")
    if not schema_errors and isinstance(builders, list) and len(set(builders)) < 2:
        failures.append("FC-REPRO-4 (MUST): build.builders lists fewer than two independent builders")
    extra = []
    if build_dir:
        extra += check_build_dir(manifest, build_dir)
    if attestations:
        extra += check_attestations(manifest, attestations)
    failures += extra
    return {
        "ok": not schema_errors and not failures,
        "schema_errors": schema_errors,
        "failures": failures,
        "warnings": warnings,
        "items": results,
    }


def self_test():
    checklist = load_json(CHECKLIST_PATH)
    problems = []
    ids = [i["id"] for i in checklist["items"]]
    if len(ids) != len(set(ids)):
        problems.append("checklist has duplicate ids")
    spec = (HERE.parent.parent / "docs" / "frontend-conformance.md").read_text(encoding="utf-8")
    for cid in ids:
        if cid not in spec:
            problems.append(f"checklist id {cid} is not in docs/frontend-conformance.md")
    schema = load_json(SCHEMA_PATH)
    for item in checklist["items"]:
        field = item.get("field")
        if not field:
            continue
        node = schema
        for part in field.split("."):
            node = node.get("properties", {}).get(part)
            if node is None:
                problems.append(f"{item['id']}: field {field} is not in manifest.schema.json")
                break

    cases = sorted(FIXTURES.glob("*.json"))
    if not cases:
        problems.append("no fixtures found")
    for case in cases:
        if case.name.endswith(".attestations.json"):
            continue
        manifest = load_json(case)
        kwargs = {}
        att = case.with_name(case.stem + ".attestations.json")
        if att.exists():
            kwargs["attestations"] = att
        build_dir = case.with_name(case.stem + ".build")
        if build_dir.is_dir():
            kwargs["build_dir"] = build_dir
        report = check_manifest(manifest, checklist, **kwargs)
        expect_ok = case.name.startswith("pass-")
        if report["ok"] != expect_ok:
            problems.append(f"{case.name}: expected {'pass' if expect_ok else 'fail'}, got {'pass' if report['ok'] else 'fail'}")
        if not expect_ok and report["ok"] is False:
            text = " ".join(report["schema_errors"] + report["failures"])
            stem = case.name[len("fail-"):-len(".json")]
            if stem.startswith("schema-"):
                if not report["schema_errors"]:
                    problems.append(f"{case.name}: expected a schema error")
                continue
            elif stem.startswith("build-mismatch"):
                marker = "build hash mismatch"
            elif stem.startswith("revoked"):
                marker = "revoked"
            else:
                marker = "-".join(stem.split("-")[:3])
            if marker not in text:
                problems.append(f"{case.name}: failure output does not mention {marker}")
    return problems


def main(argv):
    parser = argparse.ArgumentParser(description="Check a frontend conformance manifest.")
    parser.add_argument("manifest", nargs="?")
    parser.add_argument("--build-dir")
    parser.add_argument("--attestations")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--strict", action="store_true")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args(argv)

    if args.self_test:
        problems = self_test()
        for p in problems:
            print(f"FAIL: {p}")
        if problems:
            return 1
        print("OK: frontend conformance checker self-test passed")
        return 0
    if not args.manifest:
        parser.error("MANIFEST.json is required unless --self-test is given")
    try:
        manifest = load_json(args.manifest)
    except (OSError, ValueError) as exc:
        print(f"FAIL: cannot read manifest: {exc}")
        return 1
    report = check_manifest(manifest, load_json(CHECKLIST_PATH), strict=args.strict,
                            build_dir=args.build_dir, attestations=args.attestations)
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        for e in report["schema_errors"]:
            print(f"SCHEMA: {e}")
        for f in report["failures"]:
            print(f"FAIL: {f}")
        for w in report["warnings"]:
            print(f"WARN: {w}")
        print("OK: manifest conforms to the Frontend Conformance checklist" if report["ok"]
              else "NOT CONFORMANT")
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
