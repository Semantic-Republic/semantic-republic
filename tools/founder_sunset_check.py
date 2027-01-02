#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Founder sunset check (Decision 16; confirmed Founder sunset parameters).

Every Founder-held role has a published sunset date. Four years after Genesis Publication the
Founders publish a public Sunset Review. By default each role passes to its designated
non-Founder successor and the interim supermajority retires. A role continues only under a
published Continuation Statement: at most two continuations per role, each at most 12 months,
and never past six years after Genesis Publication.

Sunset never touches Freeholder rights, votes or funds, so every report states
funds_affected: false.

Input file (JSON):
  {
    "genesis_date": "YYYY-MM-DD",
    "roles": [
      { "role": "signer_slot_1", "holder_key": "<founder key id>", "successor_key": "<non-Founder key id>" },
      { "role": "interim_supermajority", "holder_key": "<founder key id>", "successor_key": null }
    ],
    "reviews": [
      { "review_id": "review-1", "due_date": "YYYY-MM-DD", "published_at": "YYYY-MM-DD",
        "roles": [
          { "role": "signer_slot_1", "holder_key": "<founder key id>", "decision": "continue",
            "reasons": "<unfinished work and reasons>", "criteria": ["..."],
            "next_checkpoint": "YYYY-MM-DD", "evidence_hash": "<hash>" }
        ] }
    ],
    "continuations": [
      { "review_id": "review-2", "role": "signer_slot_1", "holder_key": "<founder key id>",
        "published_at": "YYYY-MM-DD", "reasons": "<unfinished work and reasons>",
        "criteria": ["..."], "next_checkpoint": "YYYY-MM-DD", "evidence_hash": "<hash>" }
    ],
    "checkpoints": [
      { "role": "signer_slot_1", "checkpoint": "YYYY-MM-DD", "recorded_at": "YYYY-MM-DD",
        "criteria_met": true }
    ],
    "objections": [
      { "review_id": "review-1", "role": "signer_slot_1", "published_at": "YYYY-MM-DD",
        "threshold_met": true, "window_closes": "YYYY-MM-DD",
        "vote": "rejected", "voted_at": "YYYY-MM-DD" }
    ],
    "findings": [
      { "role": "signer_slot_1", "finding_type": "entrenchment", "date": "YYYY-MM-DD", "upheld": true }
    ]
  }

A role may carry an earlier published "sunset_date". The role named "interim_supermajority"
retires with successor_key null; every other role needs a designated non-Founder successor.
Set "founder_keys" to a list of Founder key identifiers to check that no successor is a Founder.
A first continuation may be published in the review itself or in "continuations".
A further continuation may also be published as a founder.review event in "reviews", with
due_date set to the prior checkpoint.
"reviews", "continuations", "checkpoints", "objections" and "findings" may be omitted.
An objection's "vote" is optional: "approved" or "rejected", with "voted_at".

Usage:
  python3 tools/founder_sunset_check.py --input PATH --as-of YYYY-MM-DD [--params PATH] [--json]
  python3 tools/founder_sunset_check.py --self-test

Exit status: 0 on success, 1 on invalid input. An invalid continuation does not retain its role;
the report lists why it was rejected.
"""
import argparse
import calendar
import copy
import datetime
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_PARAMS = ROOT / "docs" / "tech" / "genesis-params.sample.yaml"
INTERIM = "interim_supermajority"
CONFIRMED = {
    "founder_review_years": 4,
    "continuation_max_months": 12,
    "continuation_max_count": 2,
    "review_grace_days": 30,
    "objection_window_days": 60,
}
DAY = datetime.timedelta(days=1)


class InputError(Exception):
    pass


def load_params(params_path=DEFAULT_PARAMS):
    text = pathlib.Path(params_path).read_text()
    params = {}
    for name, expected in CONFIRMED.items():
        matches = re.findall(rf"^{name}:\s*(\d+)\s*$", text, flags=re.M)
        if len(matches) != 1:
            raise InputError(f"{params_path}: expected one {name}")
        value = int(matches[0])
        if value != expected:
            raise InputError(f"{params_path}: {name} is {value}, confirmed value is {expected}")
        params[name] = value
    return params


def parse_date(value, where):
    if isinstance(value, str):
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            try:
                return datetime.date.fromisoformat(value)
            except ValueError:
                pass
        elif re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z", value):
            try:
                return datetime.datetime.fromisoformat(value[:-1] + "+00:00").astimezone(
                    datetime.timezone.utc).date()
            except ValueError:
                pass
    raise InputError(f"{where}: invalid date {value!r}, expected YYYY-MM-DD or UTC timestamp")


def add_months(day, months):
    index = day.year * 12 + day.month - 1 + months
    year, month0 = divmod(index, 12)
    month = month0 + 1
    return datetime.date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def text(value):
    return isinstance(value, str) and bool(value.strip())


def records(data, name):
    value = data.get(name, [])
    if not isinstance(value, list) or any(not isinstance(v, dict) for v in value):
        raise InputError(f"'{name}' must be a list of objects")
    return value


def evaluate(data, as_of, params=None):
    p = dict(CONFIRMED if params is None else params)
    if not isinstance(data, dict):
        raise InputError("input must be an object")
    genesis = parse_date(data.get("genesis_date"), "genesis_date")
    review_due = add_months(genesis, 12 * p["founder_review_years"])
    grace_end = review_due + datetime.timedelta(days=p["review_grace_days"])
    hard_stop = add_months(review_due, p["continuation_max_months"] * p["continuation_max_count"])

    # Further founder.review events publish a second continuation; their due_date is the prior checkpoint.
    initial_reviews = []
    further = []
    for rv in records(data, "reviews"):
        due = parse_date(rv.get("due_date"), "review due_date")
        if due > review_due:
            ids = [x.get("review_id") for x in records(data, "reviews")]
            if not text(rv.get("review_id")) or ids.count(rv.get("review_id")) != 1:
                raise InputError("each review needs a unique review_id")
            parse_date(rv.get("published_at"), "review published_at")
            for entry in records(rv, "roles"):
                if entry.get("decision") == "continue":
                    item = dict(entry)
                    item.update({"review_id": rv["review_id"], "published_at": rv["published_at"],
                                 "_due_date": due.isoformat()})
                    further.append(item)
                elif entry.get("decision") != "sunset":
                    raise InputError("review decision must be sunset or continue")
        else:
            initial_reviews.append(rv)
    if further or len(initial_reviews) != len(records(data, "reviews")):
        data = dict(data)
        data["reviews"] = initial_reviews
        data["continuations"] = list(records(data, "continuations")) + further

    roles = {}
    founder_keys = data.get("founder_keys", [])
    if not isinstance(founder_keys, list) or any(not text(k) for k in founder_keys):
        raise InputError("'founder_keys' must be a list of key identifiers")
    founders = set(founder_keys)
    for r in records(data, "roles"):
        name = r.get("role")
        if not text(name) or not text(r.get("holder_key")):
            raise InputError("each role needs a role and a holder_key")
        if name in roles:
            raise InputError(f"duplicate role {name}")
        founders.add(r["holder_key"])
        roles[name] = r
    if "roles" not in data:
        raise InputError("input needs 'roles'")
    for name, r in roles.items():
        if "successor_key" not in r:
            raise InputError(f"role {name}: successor_key is required")
        successor = r["successor_key"]
        if name == INTERIM:
            if successor is not None:
                raise InputError(f"role {name}: interim supermajority retires; successor_key must be null")
        elif not text(successor) or successor in founders:
            raise InputError(f"role {name}: successor_key must name a designated non-Founder")

    reviews = {}
    review_ids = set()
    for rv in records(data, "reviews"):
        rid = rv.get("review_id")
        if not text(rid) or rid in review_ids:
            raise InputError("each review needs a unique review_id")
        review_ids.add(rid)
        due = parse_date(rv.get("due_date"), f"review {rid} due_date")
        published = parse_date(rv.get("published_at"), f"review {rid} published_at")
        if due != review_due:
            raise InputError(f"review {rid}: due_date must be {review_due.isoformat()}")
        if published < genesis:
            raise InputError(f"review {rid}: published before Genesis Publication")
        if reviews:
            raise InputError("only one Sunset Review is permitted; publish further continuations separately")
        reviews[rid] = rv
        seen = set()
        for entry in records(rv, "roles"):
            name = entry.get("role")
            if name not in roles or name in seen:
                raise InputError(f"review {rid}: unknown or duplicate role {name!r}")
            seen.add(name)
            if entry.get("holder_key") != roles[name]["holder_key"]:
                raise InputError(f"review {rid}: holder_key does not match role {name}")
            if entry.get("decision") not in ("sunset", "continue"):
                raise InputError(f"review {rid}: role {name} decision must be sunset or continue")

    collections = {}
    for kind in ("continuations", "checkpoints", "objections", "findings"):
        collections[kind] = records(data, kind)
        for item in collections[kind]:
            if item.get("role") not in roles:
                raise InputError(f"{kind}: unknown role {item.get('role')!r}")

    first = next(iter(reviews.values()), None)
    report = []
    for name, r in roles.items():
        report.append(evaluate_role(name, r, first, collections, genesis, review_due, grace_end,
                                    hard_stop, as_of, p))
    return report


def evaluate_role(name, r, review, collections, genesis, review_due, grace_end, hard_stop, as_of, p):
    holder = r["holder_key"]
    rejected = []
    scheduled = review_due
    if r.get("sunset_date") is not None:
        scheduled = parse_date(r["sunset_date"], f"role {name} sunset_date")
        if scheduled < genesis or scheduled > hard_stop:
            raise InputError(f"role {name}: sunset_date must fall between Genesis Publication and the hard stop")

    statements = []
    review_published = None
    entry = None
    if review is not None:
        published = parse_date(review["published_at"], "review published_at")
        if published <= as_of:
            if published > grace_end:
                rejected.append({"date": published.isoformat(), "reason": "Sunset Review published after the grace period"})
            else:
                review_published = published
                entry = next((e for e in review.get("roles", []) if e["role"] == name), None)
                if entry is not None and entry["decision"] == "continue":
                    statements.append((review_due, published, review["review_id"], entry, 0))

    for i, c in enumerate(collections["continuations"]):
        if c.get("role") != name:
            continue
        published = parse_date(c.get("published_at"), f"continuation for {name} published_at")
        if published >= genesis and published <= as_of:
            rid = c.get("review_id")
            if not text(rid):
                raise InputError(f"continuation for {name}: review_id is required")
            statements.append((None, published, rid, c, i + 1))
        elif published < genesis:
            raise InputError(f"continuation for {name}: published before Genesis Publication")
    statements.sort(key=lambda s: (s[1], s[4]))

    # Each end is (date, mode, cause). The earliest end wins; an ended role never returns.
    ends = [(hard_stop, "scheduled", "six years after Genesis Publication")]
    if scheduled < review_due:
        ends.append((scheduled, "scheduled", "published sunset date"))

    def end(day, mode, cause):
        ends.append((day, mode, cause))

    def reject(day, reason):
        rejected.append({"date": day.isoformat(), "reason": reason})

    # Determine the first continuation before setting the initial review transition.
    periods = []
    known_reviews = {}

    def statement_error(c, start):
        if c.get("holder_key") != holder:
            return "holder_key does not match the role holder"
        for field in ("reasons", "evidence_hash"):
            if not text(c.get(field)):
                return f"Continuation Statement lacks {field}"
        criteria = c.get("criteria")
        if not isinstance(criteria, list) or not criteria or any(not text(x) for x in criteria):
            return "Continuation Statement lacks measurable criteria"
        if c.get("next_checkpoint") is None:
            return "Continuation Statement lacks next_checkpoint"
        checkpoint = parse_date(c["next_checkpoint"], f"role {name} next_checkpoint")
        if checkpoint <= start:
            return "next_checkpoint is not after the start of the continuation"
        if checkpoint > add_months(start, p["continuation_max_months"]):
            return f"next_checkpoint is more than {p['continuation_max_months']} months out"
        if checkpoint > hard_stop:
            return "next_checkpoint is after the six-year hard stop"
        return None

    checkpoints = {}
    for c in collections["checkpoints"]:
        if c["role"] != name:
            continue
        cp = parse_date(c.get("checkpoint"), f"role {name} checkpoint")
        recorded = parse_date(c.get("recorded_at"), f"role {name} checkpoint recorded_at")
        if not isinstance(c.get("criteria_met"), bool):
            raise InputError(f"role {name}: criteria_met must be a boolean")
        if recorded <= as_of:
            key = cp
            if key in checkpoints:
                raise InputError(f"role {name}: duplicate result for checkpoint {cp.isoformat()}")
            checkpoints[key] = (recorded, c["criteria_met"])

    objections = []
    for o in collections["objections"]:
        if o["role"] != name:
            continue
        published = parse_date(o.get("published_at"), f"objection for {name} published_at")
        closes = parse_date(o.get("window_closes"), f"objection for {name} window_closes")
        if not isinstance(o.get("threshold_met"), bool):
            raise InputError(f"objection for {name}: threshold_met must be a boolean")
        vote = o.get("vote")
        if vote not in (None, "approved", "rejected"):
            raise InputError(f"objection for {name}: vote must be approved or rejected")
        voted = parse_date(o.get("voted_at"), f"objection for {name} voted_at") if vote else None
        if published <= as_of:
            objections.append((published, closes, o, voted))

    def continuation_vote(period):
        for published, closes, o, voted in objections:
            if o.get("review_id") != period["review_id"]:
                continue
            if published < period["published"] or published > period["window"]:
                continue
            if closes != period["window"]:
                raise InputError(
                    f"objection for {name}: window_closes must be {period['window'].isoformat()}")
            if o["threshold_met"]:
                period["vote_required"] = True
                if voted is not None and voted <= as_of:
                    if voted < published:
                        raise InputError(f"objection for {name}: vote precedes the objection")
                    period["vote"] = o["vote"]
                    if o["vote"] == "rejected":
                        end(max(voted, period["start"]), "review", "Freeholders rejected the continuation")

    # The 30-day grace period applies while no Sunset Review has been published by the due date.
    grace_applies = review_published is None or review_published > review_due

    for _, published, rid, c, order in statements:
        if len(periods) >= p["continuation_max_count"]:
            reject(published, f"limit of {p['continuation_max_count']} continuations reached")
            continue
        if periods:
            previous = periods[-1]
            start = previous["checkpoint"]
            if "_due_date" in c and c["_due_date"] != start.isoformat():
                reject(published, "continuation review due_date does not match the prior checkpoint")
                continue
            if published > previous["checkpoint"]:
                reject(published, "continuation published after the checkpoint")
                continue
            result = checkpoints.get(previous["checkpoint"])
            if result is None or not result[1] or result[0] > published:
                reject(published, "the prior checkpoint criteria are not recorded as met")
                continue
            if any(d < published for d, _, _ in ends):
                reject(published, "continuation published after the role ended")
                continue
        else:
            start = review_due
            if "_due_date" in c:
                reject(published, "no prior continuation for this review")
                continue
            if review_published is None:
                reject(published, "no timely Sunset Review")
                continue
            if published > max(review_due, review_published):
                reject(published, "initial continuation published after the Sunset Review took effect")
                continue
        error = statement_error(c, start)
        if error:
            reject(published, error)
            continue
        if rid in known_reviews:
            reject(published, f"duplicate continuation review_id {rid}")
            continue
        period = {
            "review_id": rid,
            "published": published,
            "start": start,
            "checkpoint": parse_date(c["next_checkpoint"], f"role {name} next_checkpoint"),
            "window": published + datetime.timedelta(days=p["objection_window_days"]),
            "vote_required": False,
            "vote": None,
        }
        periods.append(period)
        known_reviews[rid] = period
        continuation_vote(period)

    if not periods:
        if review_published is not None:
            if review_published <= review_due:
                end(review_due, "review", "Sunset Review does not continue this role")
            else:
                end(review_published, "review", "late Sunset Review does not continue this role")
        else:
            end(grace_end + DAY, "missed_deadline", "Sunset Review missed and grace period ended")
    else:
        for i, period in enumerate(periods):
            cp = period["checkpoint"]
            result = checkpoints.get(cp)
            if result is not None and not result[1]:
                end(result[0], "missed_deadline", f"criteria not met at checkpoint {cp.isoformat()}")
                break
            if i + 1 < len(periods):
                continue
            if len(periods) >= p["continuation_max_count"] or cp >= hard_stop:
                end(cp, "scheduled", "continuation limit reached")
            elif result is not None and result[1]:
                end(cp, "review", "checkpoint reached without a further continuation")
            elif as_of > cp:
                end(cp + DAY, "missed_deadline", f"checkpoint {cp.isoformat()} passed without recorded criteria")

    for f in collections["findings"]:
        if f["role"] != name:
            continue
        day = parse_date(f.get("date"), f"finding for {name} date")
        if not isinstance(f.get("upheld"), bool):
            raise InputError(f"finding for {name}: upheld must be a boolean")
        if f.get("finding_type") == "entrenchment" and f["upheld"] and day <= as_of:
            if day < genesis:
                raise InputError(f"finding for {name}: date is before Genesis Publication")
            end(day, "finding", "entrenchment finding")

    # On the same day an entrenchment finding takes precedence because it revokes keys.
    final_day, mode, cause = min(ends, key=lambda e: (e[0], 0 if e[1] == "finding" else 1))
    active_periods = [x for x in periods if x["published"] <= as_of]

    state = "active"
    if as_of < genesis:
        state = "before_genesis"
    elif as_of >= final_day:
        state = "retired" if name == INTERIM else "transfer_required"
    elif review_due <= as_of and grace_applies and review_published is None:
        state = "grace_period"
    elif any(x["start"] <= as_of for x in active_periods):
        state = "continued"
    elif review_due <= as_of and grace_applies:
        state = "grace_period"

    ended = state in ("retired", "transfer_required")
    required_events = []
    if ended:
        required_events.append("founder.sunset")
        if mode == "finding":
            required_events += ["seat.vacate", "key.revoke"]

    current = None
    for x in active_periods:
        current = x
    return {
        "role": name,
        "holder_key": holder,
        "state": state,
        "sunset_date": final_day.isoformat(),
        "successor_key": r["successor_key"],
        "mode": mode if ended else "scheduled",
        "cause": cause,
        "continuations": len(active_periods),
        "hard_stop": hard_stop.isoformat(),
        "objection_window_closes": current["window"].isoformat() if current else None,
        "freeholder_vote_required": bool(current and current["vote_required"]),
        "record_miss": ended and mode == "missed_deadline",
        "vote_needed_for_transfer": False,
        "required_events": required_events,
        "rejected": rejected,
        "freeholder_rights_affected": False,
        "freeholder_votes_affected": False,
        "funds_affected": False,
    }


def self_test():
    failures = []
    checks = 0

    def expect(condition, message):
        nonlocal checks
        checks += 1
        if not condition:
            failures.append(message)

    def d(value):
        return parse_date(value, "self-test")

    try:
        p = load_params()
    except (InputError, OSError) as e:
        return [str(e)]

    def statement(checkpoint, **extra):
        s = {
            "role": "signer_slot_1",
            "holder_key": "founder-a",
            "reasons": "Adoption work is unfinished: the published adoption target is incomplete",
            "criteria": ["Publish adoption evidence"],
            "next_checkpoint": checkpoint,
            "evidence_hash": "sha256:evidence",
        }
        s.update(extra)
        return s

    def base():
        return {
            "genesis_date": "2027-01-01",
            "roles": [
                {"role": "signer_slot_1", "holder_key": "founder-a", "successor_key": "steward-b"},
                {"role": INTERIM, "holder_key": "founder-c", "successor_key": None},
            ],
        }

    def reviewed(decision="sunset", published="2031-01-01", checkpoint="2032-01-01"):
        data = base()
        if decision == "continue":
            first = statement(checkpoint, decision="continue")
        else:
            first = statement(None, decision="sunset", criteria=[])
        data["reviews"] = [{
            "review_id": "review-1", "due_date": "2031-01-01", "published_at": published,
            "roles": [first],
        }]
        return data

    def run(data, day, role="signer_slot_1"):
        report = evaluate(data, d(day), p)
        for item in report:
            expect(item["funds_affected"] is False and item["freeholder_rights_affected"] is False
                   and item["freeholder_votes_affected"] is False, f"{day}: sunset affected Freeholders")
        return next(item for item in report if item["role"] == role)

    def states(data, cases, role="signer_slot_1"):
        for day, state in cases:
            got = run(data, day, role)["state"]
            expect(got == state, f"{role} on {day}: expected {state}, found {got}")

    states(base(), [("2030-12-31", "active"), ("2031-01-01", "grace_period"),
                    ("2031-01-31", "grace_period"), ("2031-02-01", "transfer_required")])
    missed = run(base(), "2031-02-01")
    expect(missed["mode"] == "missed_deadline" and missed["record_miss"]
           and not missed["vote_needed_for_transfer"] and missed["successor_key"] == "steward-b",
           "missed review must record the miss and transfer without a vote")

    default = reviewed()
    states(default, [("2030-12-31", "active"), ("2031-01-01", "transfer_required")])
    expect(run(default, "2031-01-01")["mode"] == "review", "default transfer mode must be review")
    states(default, [("2031-01-01", "retired")], INTERIM)

    states(reviewed(published="2031-01-31"), [("2031-01-30", "grace_period"),
                                               ("2031-01-31", "transfer_required")])
    late = run(reviewed("continue", published="2031-02-01"), "2031-03-01")
    expect(late["state"] == "transfer_required" and late["mode"] == "missed_deadline",
           "review after the grace period restored a role")

    one = reviewed("continue")
    states(one, [("2030-12-31", "active"), ("2031-01-01", "continued"), ("2032-01-01", "continued"),
                 ("2032-01-02", "transfer_required")])
    expect(run(one, "2031-01-01")["objection_window_closes"] == "2031-03-02",
           "objection window must close 60 days after publication")
    expect(run(one, "2032-01-02")["mode"] == "missed_deadline", "unrecorded checkpoint must transfer")

    failed = copy.deepcopy(one)
    failed["checkpoints"] = [{"role": "signer_slot_1", "checkpoint": "2032-01-01",
                              "recorded_at": "2032-01-01", "criteria_met": False}]
    got = run(failed, "2032-01-01")
    expect(got["state"] == "transfer_required" and got["mode"] == "missed_deadline",
           "failed checkpoint must transfer immediately")

    met = copy.deepcopy(one)
    met["checkpoints"] = [{"role": "signer_slot_1", "checkpoint": "2032-01-01",
                           "recorded_at": "2032-01-01", "criteria_met": True}]
    states(met, [("2031-12-31", "continued"), ("2032-01-01", "transfer_required")])

    two = copy.deepcopy(met)
    two["continuations"] = [statement("2033-01-01", review_id="review-2", published_at="2032-01-01")]
    states(two, [("2032-01-01", "continued"), ("2032-12-31", "continued"),
                 ("2033-01-01", "transfer_required")])
    expect(run(two, "2032-06-01")["continuations"] == 2, "second continuation not counted")

    as_review = copy.deepcopy(two)
    second = dict(as_review.pop("continuations")[0])
    rid = second.pop("review_id")
    published = second.pop("published_at")
    second["decision"] = "continue"
    as_review["reviews"].append({"review_id": rid, "due_date": "2032-01-01",
                                 "published_at": published, "roles": [second]})
    expect(run(as_review, "2032-06-01") == run(two, "2032-06-01"),
           "further founder.review differs from an equivalent continuation")

    third = copy.deepcopy(two)
    third["checkpoints"].append({"role": "signer_slot_1", "checkpoint": "2033-01-01",
                                 "recorded_at": "2033-01-01", "criteria_met": True})
    third["continuations"].append(statement("2033-06-01", review_id="review-3",
                                            published_at="2033-01-01"))
    got = run(third, "2033-01-01")
    expect(got["state"] == "transfer_required" and got["continuations"] == 2 and got["rejected"],
           "third continuation accepted")

    short = reviewed("continue", checkpoint="2031-07-01")
    short["checkpoints"] = [{"role": "signer_slot_1", "checkpoint": cp, "recorded_at": cp,
                             "criteria_met": True} for cp in ("2031-07-01", "2032-01-01")]
    short["continuations"] = [
        statement("2032-01-01", review_id="review-2", published_at="2031-07-01"),
        statement("2032-07-01", review_id="review-3", published_at="2032-01-01"),
    ]
    got = run(short, "2032-01-01")
    expect(got["state"] == "transfer_required" and got["continuations"] == 2,
           "short continuations exceeded the two-continuation limit")

    for label, change in [
        ("over 12 months", {"next_checkpoint": "2032-01-02"}),
        ("no criteria", {"criteria": []}),
        ("no reasons", {"reasons": ""}),
        ("no checkpoint", {"next_checkpoint": None}),
    ]:
        bad = reviewed("continue")
        bad["reviews"][0]["roles"][0].update(change)
        got = run(bad, "2031-01-01")
        expect(got["state"] == "transfer_required" and got["rejected"], f"invalid continuation accepted: {label}")

    unverified = copy.deepcopy(one)
    unverified["continuations"] = [statement("2033-01-01", review_id="review-2",
                                             published_at="2031-12-01")]
    expect(run(unverified, "2032-01-02")["continuations"] == 1,
           "second continuation accepted without met checkpoint criteria")

    resurrect = copy.deepcopy(two)
    resurrect["continuations"][0]["published_at"] = "2032-01-02"
    expect(run(resurrect, "2032-02-01")["state"] == "transfer_required",
           "late continuation restored an ended role")

    objected = copy.deepcopy(two)
    objected["objections"] = [{"review_id": "review-1", "role": "signer_slot_1",
                               "published_at": "2031-02-01", "threshold_met": True,
                               "window_closes": "2031-03-02"}]
    expect(run(objected, "2031-02-01")["freeholder_vote_required"], "threshold petition must require a vote")
    expect(run(objected, "2033-01-01")["state"] == "transfer_required", "pending vote passed the hard stop")
    objected["objections"][0].update({"vote": "rejected", "voted_at": "2031-03-20"})
    states(objected, [("2031-03-19", "continued"), ("2031-03-20", "transfer_required")])
    below = copy.deepcopy(objected)
    below["objections"][0]["threshold_met"] = False
    got = run(below, "2031-03-20")
    expect(got["state"] == "continued" and not got["freeholder_vote_required"],
           "petition below the threshold forced a vote")

    finding = copy.deepcopy(one)
    finding["findings"] = [{"role": "signer_slot_1", "finding_type": "entrenchment",
                            "date": "2029-05-01", "upheld": True}]
    states(finding, [("2029-04-30", "active"), ("2029-05-01", "transfer_required")])
    got = run(finding, "2029-05-01")
    expect(got["mode"] == "finding" and "key.revoke" in got["required_events"]
           and "seat.vacate" in got["required_events"], "entrenchment must vacate the seat and revoke keys")
    finding["findings"][0]["upheld"] = False
    states(finding, [("2029-05-01", "active")])

    early = base()
    early["roles"][0]["sunset_date"] = "2029-01-01"
    states(early, [("2028-12-31", "active"), ("2029-01-01", "transfer_required")])

    leap = base()
    leap["genesis_date"] = "2028-02-29"
    expect(run(leap, "2031-01-01")["sunset_date"] == "2032-03-31", "leap-day review and grace calculation")
    expect(run(leap, "2031-01-01")["hard_stop"] == "2034-02-28", "leap-day hard stop calculation")

    for successor in ("founder-a", "founder-c", None):
        bad = base()
        bad["roles"][0]["successor_key"] = successor
        try:
            evaluate(bad, d("2031-01-01"), p)
            expect(False, f"invalid successor accepted: {successor}")
        except InputError:
            expect(True, "")
    try:
        evaluate(base(), d("not-a-date"), p)
        expect(False, "invalid date accepted")
    except InputError:
        expect(True, "")
    self_test.checks = checks
    return failures


def main(argv):
    parser = argparse.ArgumentParser(description="Compute the required state of each Founder-held role.")
    parser.add_argument("--input")
    parser.add_argument("--as-of")
    parser.add_argument("--params", default=str(DEFAULT_PARAMS))
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args(argv)
    if args.self_test:
        failures = self_test()
        for f in failures:
            print("SELF-TEST FAIL:", f)
        if failures:
            return 1
        print(f"OK: Founder sunset check self-test passed ({getattr(self_test, 'checks', 0)} checks)")
        return 0
    if not args.input or not args.as_of:
        parser.print_usage(sys.stderr)
        return 1
    try:
        params = load_params(args.params)
        as_of = parse_date(args.as_of, "as-of")
        data = json.loads(pathlib.Path(args.input).read_text())
        report = evaluate(data, as_of, params)
    except (InputError, OSError, json.JSONDecodeError) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        return 1
    if args.json:
        print(json.dumps({"as_of": as_of.isoformat(), "roles": report, "funds_affected": False}, indent=2))
    else:
        print(f"As of {as_of.isoformat()}:")
        for item in report:
            target = f" -> {item['successor_key']}" if item["successor_key"] else ""
            print(f"  {item['role']}: {item['state']}; sunset {item['sunset_date']} ({item['mode']}){target}; "
                  f"{item['cause']}; funds unaffected")
            for rej in item["rejected"]:
                print(f"    rejected {rej['date']}: {rej['reason']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
