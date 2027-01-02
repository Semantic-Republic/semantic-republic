// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { RecordLog } from "../src/log.js";
import { querySearch } from "../src/query.js";
import {
  buildSchemasResponse,
  buildSearchFacetsResponse,
  getFilterableFields,
  validateFounderEventBody,
} from "../src/schemas.js";

type Body = Record<string, unknown>;

function bodies(): Record<string, Body> {
  return {
    "founder.review": {
      review_id: "review-1",
      due_date: "2031-01-01",
      published_at: "2031-01-01T00:00:00Z",
      roles: [
        {
          role: "signer_slot_1", holder_key: "founder-a", decision: "continue",
          reasons: "Adoption work is unfinished because the published target is incomplete.",
          criteria: ["Publish adoption evidence"], next_checkpoint: "2032-01-01", evidence_hash: "sha256:a",
        },
        {
          role: "tally_seat_1", holder_key: "founder-b", decision: "sunset",
          reasons: "Handover is complete.", criteria: [], next_checkpoint: null, evidence_hash: "sha256:b",
        },
      ],
    },
    "founder.objection": {
      review_id: "review-1", role: "signer_slot_1", threshold_met: true, window_closes: "2031-03-02",
    },
    "founder.sunset": {
      role: "signer_slot_1", holder_key: "founder-a", sunset_date: "2031-01-01",
      successor_key: "steward-c", mode: "review", cause: "Sunset Review transfers the role",
    },
    "seat.finding": {
      subject_key: "founder-a", reasons: "Blocked a handover without a published cause.",
      standard: "FP.6.4(f)", voters: ["founder-b", "founder-c", "founder-d"],
      votes_for: 2, votes_total: 3, appeal_ref: null, finding_type: "entrenchment",
    },
  };
}

test("Founder sunset events validate required fields and nullable values", () => {
  for (const [type, body] of Object.entries(bodies())) {
    assert.deepEqual(validateFounderEventBody(type, body), [], type);
    for (const field of Object.keys(body)) {
      if (field === "finding_type") continue;
      const missing = { ...body };
      delete missing[field];
      assert.ok(validateFounderEventBody(type, missing).length > 0, type + " missing " + field);
    }
  }

  const b = bodies();
  const sunset = b["founder.sunset"];
  for (const mode of ["scheduled", "review", "missed_deadline", "finding"]) {
    assert.deepEqual(validateFounderEventBody("founder.sunset", { ...sunset, mode }), []);
  }
  assert.ok(validateFounderEventBody("founder.sunset", { ...sunset, mode: "extended" }).length > 0);
  assert.ok(validateFounderEventBody("founder.sunset", { ...sunset, successor_key: null }).length > 0);
  assert.ok(validateFounderEventBody("founder.sunset", { ...sunset, sunset_date: "2031-02-30" }).length > 0);
  assert.deepEqual(validateFounderEventBody("founder.sunset", {
    ...sunset, role: "interim_supermajority", successor_key: null,
  }), []);

  const review = b["founder.review"];
  const roles = review.roles as Body[];
  for (const change of [
    { decision: "extend" }, { criteria: [] }, { reasons: "" }, { next_checkpoint: null },
  ]) {
    assert.ok(validateFounderEventBody("founder.review", {
      ...review, roles: [{ ...roles[0], ...change }],
    }).length > 0, JSON.stringify(change));
  }
  assert.ok(validateFounderEventBody("founder.review", { ...review, roles: [roles[0], roles[0]] }).length > 0);

  assert.ok(validateFounderEventBody("founder.objection", {
    ...b["founder.objection"], threshold_met: "true",
  }).length > 0);
  assert.ok(validateFounderEventBody("seat.finding", {
    ...b["seat.finding"], voters: ["founder-a", "founder-b", "founder-c"],
  }).length > 0);
  const otherFinding = { ...b["seat.finding"] };
  delete otherFinding.finding_type;
  assert.deepEqual(validateFounderEventBody("seat.finding", otherFinding), []);
});

test("Founder sunset events appear in schemas and facets and support field filters", async () => {
  const expected: Record<string, string[]> = {
    "founder.review": ["review_id", "due_date", "published_at", "roles.role", "roles.holder_key",
      "roles.decision", "roles.reasons", "roles.criteria", "roles.next_checkpoint", "roles.evidence_hash"],
    "founder.objection": ["review_id", "role", "threshold_met", "window_closes"],
    "founder.sunset": ["role", "holder_key", "sunset_date", "successor_key", "mode", "cause"],
    "seat.finding": ["subject_key", "reasons", "standard", "voters", "votes_for", "votes_total",
      "appeal_ref", "finding_type"],
  };
  const schemas = buildSchemasResponse();
  const facets = buildSearchFacetsResponse(Object.keys(expected).join(","));
  assert.ok(facets.ok);
  const log = new RecordLog();
  const fixtures = bodies();
  for (const [type, fields] of Object.entries(expected)) {
    const schema = schemas.types.find((s) => s.type === type);
    assert.ok(schema, type);
    assert.deepEqual(schema.filterableFields.map((f) => f.path), fields);
    assert.deepEqual(getFilterableFields(type).map((f) => f.path), fields);
    if (facets.ok) assert.deepEqual(facets.value.types[type].map((f) => f.path), fields);
    await log.append({
      type, time: "2031-01-01T00:00:00Z", actor: { kind: "system", id: "republic" },
      body: fixtures[type], cause: { rule: "FP.2.2", charter: "Article FP" },
    });
  }
  assert.deepEqual(getFilterableFields("founder.sunset").find((f) => f.path === "mode")?.enum,
    ["scheduled", "review", "missed_deadline", "finding"]);

  const filters: [string, Record<string, string>, number][] = [
    ["founder.review", { "roles.decision": "continue" }, 1],
    ["founder.review", { "roles.decision": "sunset" }, 1],
    ["founder.objection", { threshold_met: "true" }, 1],
    ["founder.objection", { threshold_met: "false" }, 0],
    ["founder.sunset", { mode: "review", successor_key: "steward-c" }, 1],
    ["founder.sunset", { mode: "finding" }, 0],
    ["seat.finding", { finding_type: "entrenchment" }, 1],
  ];
  for (const [type, fields, count] of filters) {
    const result = querySearch(log.events, { type, fields });
    assert.ok(result.ok, JSON.stringify(result));
    if (result.ok) assert.equal(result.value.length, count, type + " " + JSON.stringify(fields));
  }
});
