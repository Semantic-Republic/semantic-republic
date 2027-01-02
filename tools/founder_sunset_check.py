#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Founder sunset check (Decision 16; confirmed Founder sunset parameters).

Every Founder-held role has a published sunset date. Four years after Genesis Publication the
Founders publish a public Sunset Review. By default each role passes to its designated
non-Founder successor. The interim supermajority retires at the later of the Sunset Review or the
Civic Court's first seating. A role continues only under a
published Continuation Statement: at most two continuations per role, each at most 12 months,
and never past six years after Genesis Publication.

Sunset never touches Freeholder rights, votes or funds, so every report states
funds_affected: false.

Input file (JSON):
  {
    "genesis_date": "YYYY-MM-DD",
    "civic_court_seated_at": "YYYY-MM-DD or omit until seated",
    "verified_freeholders": 5000,
    "roles": [
      { "role": "signer_slot_1", "holder_key": "<founder key id>", "successor_key": "<non-Founder key id>",
        "designated_at": "YYYY-MM-DD", "designated_by": ["<designating body or person>"] },
      { "role": "founding_steward_1", "holder_key": "<founder key id>", "successor_key": null },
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
    "explanations": [
      { "review_id": "explanation-1", "role": "signer_slot_1", "holder_key": "<founder key id>",
        "checkpoint": "YYYY-MM-DD", "published_at": "YYYY-MM-DD", "reasons": "...",
        "next_checkpoint": "YYYY-MM-DD" }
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
retires with successor_key null. Every other role needs a designated non-Founder successor by
three years after Genesis Publication; successor_key null records a missing designation.
founding_steward_1 through founding_steward_12 are the twelve Founding Steward seats (FP.6.1).
designated_by must include at least one party other than the outgoing holder (TR-9).
Set "founder_keys" to a list of Founder key identifiers to check that no successor is a Founder.
A first continuation may be published in the review itself or in "continuations".
A further continuation may also be published as a founder.review event in "reviews", with
due_date set to the prior checkpoint.
"reviews", "continuations", "checkpoints", "explanations", "objections" and "findings" may be omitted.
An explanation for a missed checkpoint counts as the role's next continuation when a continuation
remains. It may omit "criteria"; the previous checkpoint's criteria then carry forward.
An objection may include "verified_freeholders" and "signatures" to compute threshold_met.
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
import hashlib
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
    "entrenchment_panel_size": 21,
    "successor_designation_years": 3,
    "objection_threshold_pct": 10,
    "inactivity_days": 90,
}
STEWARDS = {f"founding_steward_{i}" for i in range(1, 13)}


def is_steward(name):
    return name in STEWARDS


def objection_threshold(verified, params=None):
    p = CONFIRMED if params is None else params
    if isinstance(verified, bool) or not isinstance(verified, int) or verified < 0:
        raise InputError("verified_freeholders must be a non-negative integer")
    proportional = (verified * p["objection_threshold_pct"] + 99) // 100
    return min(1000, max(1, proportional))


def entrenchment_authority(review_start, court_seated, day):
    if court_seated is not None and day >= court_seated:
        return "civic_court"
    if day >= review_start:
        return "freeholder_panel"
    return "interim_supermajority"


def draw_panel(finding_id, block_hash, eligible, as_of, params=None):
    """Reference draw over case-specific anonymous nullifiers.

    Each eligible entry has nullifier, last_heartbeat, founder and involved flags. The published
    event commits to the selected entries and carries a zero-knowledge proof of this computation.
    """
    p = CONFIRMED if params is None else params
    if not text_value(finding_id) or not text_value(block_hash):
        raise InputError("panel draw needs finding_id and block_hash")
    active = []
    seen = set()
    for e in eligible:
        n = e.get("nullifier")
        if not text_value(n) or n in seen:
            raise InputError("panel draw needs unique case-specific nullifiers")
        seen.add(n)
        heartbeat = e.get("last_heartbeat")
        if heartbeat is None:
            continue
        day = parse_date(heartbeat, "last_heartbeat")
        age = (as_of - day).days
        if 0 <= age <= p["inactivity_days"] and not e.get("founder", False) and not e.get("involved", False):
            active.append(n)
    size = p["entrenchment_panel_size"]
    if len(active) < size:
        raise InputError(f"panel draw needs at least {size} eligible active Freeholders")
    seed = hashlib.sha256(f"sr.panel.draw|{finding_id}|{block_hash}".encode()).hexdigest()
    selected = sorted(active, key=lambda n: (
        hashlib.sha256(f"{seed}|{n}".encode()).hexdigest(), n))[:size]
    return {"seed": seed, "selected": selected, "eligible_count": len(active)}


def text_value(value):
    return isinstance(value, str) and bool(value.strip())


def panel_upholds(votes_for, params=None):
    p = CONFIRMED if params is None else params
    size = p["entrenchment_panel_size"]
    if isinstance(votes_for, bool) or not isinstance(votes_for, int) or not 0 <= votes_for <= size:
        raise InputError("invalid panel vote count")
    return 3 * votes_for >= 2 * size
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
        elif successor is not None and (not text(successor) or successor in founders):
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

    continuation_list = list(collections["continuations"])
    for e in records(data, "explanations"):
        if e.get("role") not in roles:
            raise InputError(f"explanations: unknown role {e.get('role')!r}")
        item = dict(e)
        item["_explanation"] = True
        parse_date(e.get("checkpoint"), f"explanation for {e.get('role')} checkpoint")
        continuation_list.append(item)
    collections["continuations"] = continuation_list

    verified = data.get("verified_freeholders")
    threshold = objection_threshold(verified, p) if verified is not None else None
    for o in collections["objections"]:
        if "verified_freeholders" in o or "signatures" in o:
            count = o.get("verified_freeholders", verified)
            signatures = o.get("signatures")
            if isinstance(signatures, bool) or not isinstance(signatures, int) or signatures < 0:
                raise InputError("objection signatures must be a non-negative integer")
            computed = signatures >= objection_threshold(count, p)
            if "threshold_met" in o and o["threshold_met"] is not computed:
                raise InputError("objection threshold_met does not match the objection threshold")
    # Work on copies so caller data is unchanged.
    collections["objections"] = [dict(o) for o in collections["objections"]]
    for o in collections["objections"]:
        if "verified_freeholders" in o or "signatures" in o:
            o["threshold_met"] = o["signatures"] >= objection_threshold(
                o.get("verified_freeholders", verified), p)

    first = next(iter(reviews.values()), None)
    review_start = grace_end + DAY
    if first is not None:
        published = parse_date(first["published_at"], "review published_at")
        if published <= grace_end:
            review_start = max(review_due, published)
    court = data.get("civic_court_seated_at")
    court = parse_date(court, "civic_court_seated_at") if court is not None else None
    if court is not None and court < genesis:
        raise InputError("civic_court_seated_at is before Genesis Publication")
    authority = entrenchment_authority(review_start, court, as_of)

    for f in collections["findings"]:
        day = parse_date(f.get("date"), "finding date")
        if f.get("finding_type") == "entrenchment" and "decided_by" in f:
            if f["decided_by"] != entrenchment_authority(review_start, court, day):
                raise InputError(f"finding for {f['role']}: must be decided by "
                                 f"{entrenchment_authority(review_start, court, day)}")
        if f.get("finding_type") == "entrenchment" and "votes_for" in f and \
                entrenchment_authority(review_start, court, day) == "freeholder_panel":
            if f.get("upheld") is not panel_upholds(f["votes_for"], p):
                raise InputError(f"finding for {f['role']}: upheld does not match the panel's two-thirds rule")

    designation_due = add_months(genesis, 12 * p["successor_designation_years"])
    report = []
    for name, r in roles.items():
        item = evaluate_role(name, r, first, collections, genesis, review_due, grace_end,
                             hard_stop, as_of, p)
        item["founding_steward"] = is_steward(name)
        item["entrenchment_decided_by"] = authority
        item["objection_threshold"] = threshold
        if name == INTERIM:
            item.update({
                "successor_designation_due": None,
                "successor_designation_missed": False,
            })
            item["continuations"] = 0
            item["objection_window_closes"] = None
            item["freeholder_vote_required"] = False
            item["record_miss"] = False
            item["required_events"] = []
            if court is None:
                item["sunset_date"] = None
                retired = False
            else:
                retire = max(review_start, court)
                item["sunset_date"] = retire.isoformat()
                retired = as_of >= retire
            if as_of < genesis:
                state = "before_genesis"
            elif retired:
                state = "retired"
            elif as_of >= review_start:
                state = "panel_decides"
            else:
                state = "active"
            item["state"] = state
            item["mode"] = "scheduled" if not retired else (
                "review" if court is not None and review_start >= court else "scheduled")
            item["cause"] = "later of the Sunset Review and the Civic Court's first seating"
            if retired:
                item["required_events"] = ["founder.sunset"]
            report.append(item)
            continue

        successor = r["successor_key"]
        designated = None
        if r.get("designated_at") is not None:
            designated = parse_date(r["designated_at"], f"role {name} designated_at")
            if designated < genesis:
                raise InputError(f"role {name}: successor designated before Genesis Publication")
        invalid_designation = False
        if successor is not None and "designated_by" in r:
            by = r["designated_by"]
            if not isinstance(by, list) or any(not text(x) for x in by):
                raise InputError(f"role {name}: designated_by must be a list")
            if not any(x != r["holder_key"] for x in by):
                invalid_designation = True
        if invalid_designation:
            successor = None
            item["rejected"].append({
                "date": (designated or genesis).isoformat(),
                "reason": "successor designated solely by the outgoing holder (TR-9)",
            })
        current_successor = successor
        if designated is not None and designated > as_of:
            current_successor = None
        timely = successor is not None and (designated is None or designated <= designation_due)
        missed = as_of > designation_due and not timely
        item["successor_key"] = current_successor
        item["successor_designation_due"] = designation_due.isoformat()
        item["successor_designation_missed"] = missed
        replacement = "FP.6.7(a)" if is_steward(name) else "seat.replace"
        item["replacement_process"] = replacement
        if missed:
            item["required_events"].append("founder.miss")
            if current_successor is None:
                item["required_events"].append(replacement)
        if item["state"] == "transfer_required":
            if current_successor is None:
                item["state"] = "replacement_required"
                if replacement not in item["required_events"]:
                    item["required_events"].append(replacement)
            elif is_steward(name):
                item["required_events"].append(replacement)
        report.append(item)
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

    grace = datetime.timedelta(days=p["review_grace_days"])

    def missed_on(cp):
        result = checkpoints.get(cp)
        if result is not None:
            if result[1]:
                return None
            return min(result[0], cp)
        return cp

    explained = set()

    # The 30-day grace period applies while no Sunset Review has been published by the due date.
    grace_applies = review_published is None or review_published > review_due

    for _, published, rid, c, order in statements:
        if name == INTERIM:
            reject(published, "interim supermajority retires at the later of the Sunset Review and the Civic Court's first seating")
            continue
        is_explanation = bool(c.get("_explanation"))
        if is_explanation:
            explanation_cp = parse_date(c["checkpoint"], f"explanation for {name} checkpoint")
            key = explanation_cp.isoformat()
            if key in explained:
                reject(published, "only one explanation is permitted for a missed checkpoint")
                continue
            explained.add(key)
        if len(periods) >= p["continuation_max_count"]:
            reject(published, f"limit of {p['continuation_max_count']} continuations reached")
            continue
        if periods:
            previous = periods[-1]
            start = previous["checkpoint"]
            if "_due_date" in c and c["_due_date"] != start.isoformat():
                reject(published, "continuation review due_date does not match the prior checkpoint")
                continue
            result = checkpoints.get(previous["checkpoint"])
            if is_explanation:
                if explanation_cp != start:
                    reject(published, "explanation does not match the prior checkpoint")
                    continue
                miss = missed_on(start)
                if miss is None:
                    reject(published, "explanation requires a missed checkpoint")
                    continue
                if published < miss:
                    reject(published, "explanation published before the missed checkpoint")
                    continue
                if published > miss + grace:
                    reject(published, "explanation published after the grace period")
                    continue
                result_future_success = result is not None and result[1]
                if result_future_success:
                    reject(published, "explanation requires a missed checkpoint")
                    continue
                c = dict(c)
                if "criteria" not in c:
                    c["criteria"] = previous["criteria"]
                if "evidence_hash" not in c:
                    c["evidence_hash"] = "explanation"
            else:
                if published > previous["checkpoint"]:
                    reject(published, "continuation published after the checkpoint")
                    continue
                if result is None or not result[1] or result[0] > published:
                    reject(published, "the prior checkpoint criteria are not recorded as met")
                    continue
            if any(d < published for d, _, _ in ends):
                reject(published, "continuation published after the role ended")
                continue
        else:
            start = review_due
            if is_explanation:
                reject(published, "explanation requires a prior continuation")
                continue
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
        if is_explanation and parse_date(c["next_checkpoint"], f"role {name} next_checkpoint") <= published:
            reject(published, "explanation next_checkpoint is not after its publication")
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
            "criteria": c["criteria"],
            "explanation": is_explanation,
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
    checkpoint_grace = None
    if periods:
        for i, period in enumerate(periods):
            cp = period["checkpoint"]
            result = checkpoints.get(cp)
            following = periods[i + 1] if i + 1 < len(periods) else None
            if result is not None and not result[1]:
                miss = missed_on(cp)
                if following is not None and following["explanation"]:
                    continue
                if i + 1 < p["continuation_max_count"] and cp < hard_stop:
                    deadline = miss + grace
                    end(deadline + DAY, "missed_deadline",
                        f"criteria not met at checkpoint {cp.isoformat()} and no valid explanation within the grace period")
                    if miss <= as_of <= deadline:
                        checkpoint_grace = deadline
                else:
                    end(result[0], "missed_deadline", f"criteria not met at checkpoint {cp.isoformat()}")
                break
            if following is not None:
                continue
            if len(periods) >= p["continuation_max_count"] or cp >= hard_stop:
                end(cp, "scheduled", "continuation limit reached")
            elif result is not None and result[1]:
                end(cp, "review", "checkpoint reached without a further continuation")
            elif as_of > cp:
                deadline = cp + grace
                end(deadline + DAY, "missed_deadline",
                    f"checkpoint {cp.isoformat()} passed without recorded criteria or a valid explanation")
                if cp < as_of <= deadline:
                    checkpoint_grace = deadline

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
    elif checkpoint_grace is not None:
        state = "explanation_period"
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
        "record_miss": (ended and mode == "missed_deadline") or checkpoint_grace is not None,
        "explanation_deadline": checkpoint_grace.isoformat() if checkpoint_grace is not None else None,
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
    states(default, [("2031-01-01", "panel_decides")], INTERIM)

    states(reviewed(published="2031-01-31"), [("2031-01-30", "grace_period"),
                                               ("2031-01-31", "transfer_required")])
    late = run(reviewed("continue", published="2031-02-01"), "2031-03-01")
    expect(late["state"] == "transfer_required" and late["mode"] == "missed_deadline",
           "review after the grace period restored a role")

    one = reviewed("continue")
    states(one, [("2030-12-31", "active"), ("2031-01-01", "continued"), ("2032-01-01", "continued"),
                 ("2032-01-02", "explanation_period"), ("2032-01-31", "explanation_period"),
                 ("2032-02-01", "transfer_required")])
    expect(run(one, "2031-01-01")["objection_window_closes"] == "2031-03-02",
           "objection window must close 60 days after publication")
    expect(run(one, "2032-02-01")["mode"] == "missed_deadline", "unrecorded checkpoint must transfer")

    failed = copy.deepcopy(one)
    failed["checkpoints"] = [{"role": "signer_slot_1", "checkpoint": "2032-01-01",
                              "recorded_at": "2032-01-01", "criteria_met": False}]
    states(failed, [("2032-01-01", "explanation_period"), ("2032-01-31", "explanation_period"),
                    ("2032-02-01", "transfer_required")])
    got = run(failed, "2032-01-01")
    expect(got["record_miss"] and got["explanation_deadline"] == "2032-01-31",
           "failed checkpoint must be recorded while allowing an explanation")
    got = run(failed, "2032-02-01")
    expect(got["mode"] == "missed_deadline" and not got["vote_needed_for_transfer"],
           "failed checkpoint without explanation must transfer automatically")

    def explanation(published="2032-01-31", **extra):
        e = {"review_id": "explanation-1", "role": "signer_slot_1", "holder_key": "founder-a",
             "checkpoint": "2032-01-01", "published_at": published,
             "reasons": "The adoption evidence depends on a delayed external report",
             "next_checkpoint": "2032-07-01"}
        e.update(extra)
        return e

    explained = copy.deepcopy(failed)
    explained["explanations"] = [explanation()]
    states(explained, [("2032-01-30", "explanation_period"), ("2032-01-31", "continued"),
                       ("2032-06-30", "continued"), ("2032-07-01", "transfer_required")])
    got = run(explained, "2032-01-31")
    expect(got["continuations"] == 2 and got["objection_window_closes"] == "2032-03-31",
           "explanation must count as the next continuation and open an objection window")

    for label, change in [
        ("late", {"published_at": "2032-02-01"}),
        ("no reasons", {"reasons": ""}),
        ("wrong holder", {"holder_key": "founder-c"}),
        ("over 12 months", {"next_checkpoint": "2033-01-02"}),
        ("past hard stop", {"next_checkpoint": "2033-02-01"}),
        ("wrong checkpoint", {"checkpoint": "2031-12-31"}),
    ]:
        bad = copy.deepcopy(failed)
        bad["explanations"] = [explanation(**change)]
        got = run(bad, "2032-02-02")
        expect(got["state"] == "transfer_required" and got["rejected"], f"invalid explanation accepted: {label}")

    twice = copy.deepcopy(failed)
    twice["explanations"] = [explanation(published="2032-01-05"), explanation(published="2032-01-06",
                             review_id="explanation-2", next_checkpoint="2032-12-01")]
    got = run(twice, "2032-02-01")
    expect(got["continuations"] == 2 and got["sunset_date"] == "2032-07-01" and got["rejected"],
           "second explanation accepted")

    protested = copy.deepcopy(explained)
    protested["objections"] = [{"review_id": "explanation-1", "role": "signer_slot_1",
                                "published_at": "2032-02-02", "window_closes": "2032-03-31",
                                "verified_freeholders": 200, "signatures": 20,
                                "vote": "rejected", "voted_at": "2032-03-01"}]
    states(protested, [("2032-02-29", "continued"), ("2032-03-01", "transfer_required")])
    expect(run(protested, "2032-02-02")["freeholder_vote_required"],
           "explanation must be subject to Freeholder objection")
    small = copy.deepcopy(protested)
    small["objections"][0]["signatures"] = 19
    expect(not run(small, "2032-03-01")["freeholder_vote_required"],
           "objection below the proportional threshold forced a vote")

    unexplained = copy.deepcopy(one)
    unexplained["explanations"] = [explanation(published="2032-01-10")]
    expect(run(unexplained, "2032-02-02")["state"] == "continued",
           "unrecorded checkpoint did not allow an explanation")

    met = copy.deepcopy(one)
    met["checkpoints"] = [{"role": "signer_slot_1", "checkpoint": "2032-01-01",
                           "recorded_at": "2032-01-01", "criteria_met": True}]
    states(met, [("2031-12-31", "continued"), ("2032-01-01", "transfer_required")])

    two = copy.deepcopy(met)
    two["continuations"] = [statement("2033-01-01", review_id="review-2", published_at="2032-01-01")]
    states(two, [("2032-01-01", "continued"), ("2032-12-31", "continued"),
                 ("2033-01-01", "transfer_required")])
    expect(run(two, "2032-06-01")["continuations"] == 2, "second continuation not counted")

    exhausted = copy.deepcopy(two)
    exhausted["checkpoints"].append({"role": "signer_slot_1", "checkpoint": "2033-01-01",
                                     "recorded_at": "2033-01-01", "criteria_met": False})
    exhausted["explanations"] = [explanation(published="2033-01-01", checkpoint="2033-01-01",
                                             next_checkpoint="2033-02-01")]
    got = run(exhausted, "2033-01-01")
    expect(got["state"] == "transfer_required" and got["explanation_deadline"] is None and got["rejected"],
           "missed checkpoint with no continuation left must transfer immediately")

    short_two = reviewed("continue", checkpoint="2031-07-01")
    short_two["checkpoints"] = [
        {"role": "signer_slot_1", "checkpoint": "2031-07-01", "recorded_at": "2031-07-01", "criteria_met": True},
        {"role": "signer_slot_1", "checkpoint": "2032-01-01", "recorded_at": "2032-01-01", "criteria_met": False},
    ]
    short_two["continuations"] = [statement("2032-01-01", review_id="review-2", published_at="2031-07-01")]
    expect(run(short_two, "2032-01-01")["state"] == "transfer_required",
           "second missed continuation must transfer immediately")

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

    # Interim supermajority and the decision-making authority.
    for court, review_published, expected_retire in [
        ("2030-06-01", "2031-01-01", "2031-01-01"),
        ("2031-01-01", "2031-01-01", "2031-01-01"),
        ("2031-09-01", "2031-01-01", "2031-09-01"),
        ("2030-06-01", "2031-01-20", "2031-01-20"),
        ("2034-01-01", "2031-01-01", "2034-01-01"),
    ]:
        data = reviewed(published=review_published)
        data["civic_court_seated_at"] = court
        retire = d(expected_retire)
        expect(run(data, (retire - DAY).isoformat(), INTERIM)["state"] != "retired",
               f"interim supermajority retired before {expected_retire}")
        expect(run(data, expected_retire, INTERIM)["state"] == "retired",
               f"interim supermajority did not retire on {expected_retire}")
    no_court = reviewed()
    got = run(no_court, "2034-01-01", INTERIM)
    expect(got["state"] == "panel_decides" and got["sunset_date"] is None
           and got["entrenchment_decided_by"] == "freeholder_panel",
           "Freeholder panel must decide until the Civic Court sits")
    for day, expected in [("2030-12-31", "interim_supermajority"), ("2031-01-01", "freeholder_panel"),
                          ("2031-08-31", "freeholder_panel"), ("2031-09-01", "civic_court")]:
        data = reviewed("continue")
        data["civic_court_seated_at"] = "2031-09-01"
        expect(run(data, day)["entrenchment_decided_by"] == expected, f"wrong entrenchment authority on {day}")
    court_first = reviewed()
    court_first["civic_court_seated_at"] = "2030-06-01"
    expect(run(court_first, "2030-06-01")["entrenchment_decided_by"] == "civic_court",
           "seated Civic Court must decide entrenchment findings")

    panel_case = reviewed("continue")
    panel_case["findings"] = [{"role": "signer_slot_1", "finding_type": "entrenchment",
                               "date": "2031-03-01", "upheld": True,
                               "decided_by": "freeholder_panel", "votes_for": 14}]
    expect(run(panel_case, "2031-03-01")["mode"] == "finding", "panel finding with 14 of 21 votes rejected")
    expect(not panel_upholds(13, p) and panel_upholds(14, p), "panel must uphold with two-thirds")
    wrong = copy.deepcopy(panel_case)
    wrong["findings"][0]["decided_by"] = "interim_supermajority"
    try:
        evaluate(wrong, d("2031-03-01"), p)
        expect(False, "interim supermajority decided a finding assigned to the panel")
    except InputError:
        expect(True, "")

    people = [{"nullifier": f"n{i}", "last_heartbeat": "2031-02-01"} for i in range(25)]
    people += [
        {"nullifier": "founder", "last_heartbeat": "2031-03-01", "founder": True},
        {"nullifier": "involved", "last_heartbeat": "2031-03-01", "involved": True},
        {"nullifier": "inactive", "last_heartbeat": "2030-11-30"},
        {"nullifier": "boundary", "last_heartbeat": (d("2031-03-01") - datetime.timedelta(days=90)).isoformat()},
        {"nullifier": "none", "last_heartbeat": None},
    ]
    drawn = draw_panel("finding-1", "block-a", people, d("2031-03-01"), p)
    expect(drawn == draw_panel("finding-1", "block-a", list(reversed(people)), d("2031-03-01"), p),
           "panel draw must be deterministic")
    expect(len(drawn["selected"]) == 21 and len(set(drawn["selected"])) == 21
           and drawn["eligible_count"] == 26
           and not set(drawn["selected"]) & {"founder", "involved", "inactive", "none"},
           "panel draw included ineligible Freeholders")
    try:
        draw_panel("finding-1", "block-a", people[:20], d("2031-03-01"), p)
        expect(False, "panel drawn with too few eligible Freeholders")
    except InputError:
        expect(True, "")

    # Objection threshold.
    for verified, expected in [(0, 1), (1, 1), (5, 1), (10, 1), (21, 3), (500, 50),
                               (9990, 999), (9991, 1000), (10000, 1000), (100000, 1000)]:
        expect(objection_threshold(verified, p) == expected,
               f"wrong objection threshold for {verified} verified Freeholders")
    counted = reviewed()
    counted["verified_freeholders"] = 350
    expect(run(counted, "2030-01-01")["objection_threshold"] == 35, "report lacks objection threshold")

    # Successor designation and Founding Steward seats.
    designated = reviewed()
    designated["roles"][0].update({"designated_at": "2030-01-01", "designated_by": ["successor-council"]})
    expect(not run(designated, "2031-01-01")["successor_designation_missed"],
           "designation on the third anniversary must be timely")
    missing = reviewed()
    missing["roles"][0]["successor_key"] = None
    expect(not run(missing, "2030-01-01")["successor_designation_missed"],
           "missing designation recorded before the deadline ended")
    got = run(missing, "2030-01-02")
    expect(got["successor_designation_missed"] and got["required_events"] == ["founder.miss", "seat.replace"]
           and got["state"] == "active", "missing designation must be recorded and start replacement")
    got = run(missing, "2031-01-01")
    expect(got["state"] == "replacement_required" and got["successor_key"] is None,
           "sunset without a successor must require replacement")
    solo = reviewed()
    solo["roles"][0].update({"designated_at": "2029-01-01", "designated_by": ["founder-a"]})
    got = run(solo, "2031-01-01")
    expect(got["successor_designation_missed"] and got["state"] == "replacement_required" and got["rejected"],
           "outgoing holder designated their own successor")
    late_designation = reviewed()
    late_designation["roles"][0].update({"designated_at": "2030-03-01", "designated_by": ["successor-council"]})
    got = run(late_designation, "2031-01-01")
    expect(got["successor_designation_missed"] and got["state"] == "transfer_required"
           and got["successor_key"] == "steward-b", "later replacement must retain the recorded miss")

    stewards = {"genesis_date": "2027-01-01", "roles": [
        {"role": f"founding_steward_{i}", "holder_key": f"founder-{i}",
         "successor_key": f"steward-successor-{i}", "designated_at": "2029-12-01",
         "designated_by": ["FP.6.7(a) council"]} for i in range(1, 13)
    ]}
    timely_review = {"review_id": "steward-review", "due_date": "2031-01-01", "published_at": "2031-01-01",
                     "roles": []}
    stewards["reviews"] = [timely_review]
    before = evaluate(stewards, d("2030-12-31"), p)
    after = evaluate(stewards, d("2031-01-01"), p)
    expect(len(after) == 12 and all(x["founding_steward"] for x in before),
           "twelve Founding Steward seats not recognized")
    expect(all(x["state"] == "active" for x in before), "Founding Steward seat ended early")
    expect(all(x["state"] == "transfer_required" and x["successor_key"].startswith("steward-successor-")
               and "FP.6.7(a)" in x["required_events"] and x["funds_affected"] is False for x in after),
           "Founding Steward seats must follow the sunset through FP.6.7(a)")
    first_steward = dict(statement("2032-01-01"), role="founding_steward_1", holder_key="founder-1",
                         decision="continue")
    timely_review["roles"] = [first_steward]
    after = evaluate(stewards, d("2031-01-01"), p)
    expect(after[0]["state"] == "continued" and all(x["state"] == "transfer_required" for x in after[1:]),
           "Founding Steward continuation differs from other Founder-held roles")
    no_successor = copy.deepcopy(stewards)
    no_successor["roles"][1]["successor_key"] = None
    got = evaluate(no_successor, d("2030-01-02"), p)[1]
    expect(got["required_events"] == ["founder.miss", "FP.6.7(a)"],
           "missing Founding Steward successor must start FP.6.7(a)")

    for successor in ("founder-a", "founder-c", ""):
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
