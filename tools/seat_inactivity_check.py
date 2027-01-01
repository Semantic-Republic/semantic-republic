#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Seat inactivity check (Decision 16; confirmed genesis parameter inactivity_days).

Decision 16 provides that Founder seats are vacated by finding, death, incapacity, abandonment,
or inactivity. The confirmed genesis parameter inactivity_days (90) sets the inactivity window.
This tool reads a seat roster and reports, for a given day, which seats have gone at least
inactivity_days without recorded participation and may therefore be vacated through a
seat.vacate event whose cause is inactivity evidence.

Inactivity pauses a seat only. It never touches funds (Invariant 16, "Pause, not funds"), so
every report states funds_affected: false.

This tool does not decide the Founder sunset rule. The sunset event fields and remedy path in
docs/tech/DECISIONS-1-16.md remain unconfirmed and are not evaluated here.

Roster file (JSON):
  {
    "seats": [
      { "seat": "<seat id or pseudonym>", "seated_on": "YYYY-MM-DD",
        "last_participation": "YYYY-MM-DD" }
    ]
  }
"last_participation" may be omitted; the seat is then measured from "seated_on".

Usage:
  python3 tools/seat_inactivity_check.py --roster PATH --as-of YYYY-MM-DD [--params PATH] [--json]
  python3 tools/seat_inactivity_check.py --self-test

Exit status: 0 on success, 1 on invalid input.
"""
import datetime
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_PARAMS = ROOT / "docs" / "tech" / "genesis-params.sample.yaml"


class InputError(Exception):
    pass


def inactivity_days(params_path):
    text = pathlib.Path(params_path).read_text()
    m = re.search(r"^inactivity_days:\s*(\d+)\s*$", text, flags=re.M)
    if not m:
        raise InputError(f"{params_path}: inactivity_days not found")
    return int(m[1])


def _date(value, where):
    try:
        return datetime.date.fromisoformat(value)
    except (TypeError, ValueError):
        raise InputError(f"{where}: invalid date {value!r}, expected YYYY-MM-DD")


def evaluate(roster, as_of, window):
    seats = roster.get("seats")
    if not isinstance(seats, list):
        raise InputError("roster 'seats' must be a list")
    report = []
    seen = set()
    for i, s in enumerate(seats):
        if not isinstance(s, dict) or not str(s.get("seat", "")).strip():
            raise InputError(f"seat #{i + 1}: missing seat id")
        seat = str(s["seat"])
        if seat in seen:
            raise InputError(f"duplicate seat {seat}")
        seen.add(seat)
        seated = _date(s.get("seated_on"), f"seat {seat} seated_on")
        last = _date(s["last_participation"], f"seat {seat} last_participation") if s.get("last_participation") else seated
        if last < seated:
            raise InputError(f"seat {seat}: last_participation is before seated_on")
        if last > as_of:
            raise InputError(f"seat {seat}: last_participation is after the as-of day")
        idle = (as_of - last).days
        vacate = idle >= window
        report.append({
            "seat": seat,
            "last_participation": last.isoformat(),
            "days_inactive": idle,
            "may_vacate": vacate,
            "seat_vacate_cause": "inactivity evidence" if vacate else None,
            "funds_affected": False,
        })
    return report


def self_test():
    failures = []
    window = inactivity_days(DEFAULT_PARAMS)
    if window != 90:
        failures.append(f"expected confirmed inactivity_days 90, found {window}")
    day = datetime.date(2027, 6, 1)
    roster = {"seats": [
        {"seat": "active", "seated_on": "2026-01-01", "last_participation": "2027-05-20"},
        {"seat": "edge-89", "seated_on": "2026-01-01", "last_participation": (day - datetime.timedelta(days=89)).isoformat()},
        {"seat": "edge-90", "seated_on": "2026-01-01", "last_participation": (day - datetime.timedelta(days=90)).isoformat()},
        {"seat": "never-participated", "seated_on": "2026-12-01"},
    ]}
    got = {r["seat"]: r for r in evaluate(roster, day, window)}
    if got["active"]["may_vacate"] or got["edge-89"]["may_vacate"]:
        failures.append("seat inside the inactivity window flagged")
    if not got["edge-90"]["may_vacate"] or not got["never-participated"]["may_vacate"]:
        failures.append("seat past the inactivity window not flagged")
    if any(r["funds_affected"] for r in got.values()):
        failures.append("inactivity must never affect funds")
    try:
        evaluate({"seats": [{"seat": "x", "seated_on": "2027-07-01"}]}, day, window)
        failures.append("future participation accepted")
    except InputError:
        pass
    return failures


def main(argv):
    if "--self-test" in argv:
        failures = self_test()
        for f in failures:
            print("SELF-TEST FAIL:", f)
        if failures:
            return 1
        print("OK: seat inactivity check self-test passed")
        return 0
    if "--roster" not in argv or "--as-of" not in argv:
        print(__doc__)
        return 1
    params = argv[argv.index("--params") + 1] if "--params" in argv else DEFAULT_PARAMS
    try:
        window = inactivity_days(params)
        as_of = _date(argv[argv.index("--as-of") + 1], "as-of")
        roster = json.loads(pathlib.Path(argv[argv.index("--roster") + 1]).read_text())
        report = evaluate(roster, as_of, window)
    except (InputError, OSError, json.JSONDecodeError) as e:
        print(f"ERROR: {e}")
        return 1
    if "--json" in argv:
        print(json.dumps({"as_of": as_of.isoformat(), "inactivity_days": window, "seats": report}, indent=2))
    else:
        print(f"As of {as_of.isoformat()}, inactivity window {window} days:")
        for r in report:
            state = "may be vacated (seat.vacate, cause: inactivity evidence)" if r["may_vacate"] else "active"
            print(f"  {r['seat']}: {r['days_inactive']} days inactive, {state}; funds unaffected")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
