// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { RecordLog } from "../src/log.js";
import { querySearch } from "../src/query.js";
import {
  buildSchemasResponse,
  buildSearchFacetsResponse,
  getFilterableFields,
  objectionThreshold,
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
    "founder.objection": ["review_id", "role", "threshold_met", "verified_freeholders", "signatures", "threshold", "window_closes"],
    "founder.sunset": ["role", "holder_key", "sunset_date", "successor_key", "replacement_pending", "mode", "cause"],
    "seat.finding": ["subject_key", "reasons", "standard", "voters", "votes_for", "votes_total",
      "appeal_ref", "finding_type", "decided_by", "panel_ref", "result", "tally_proof"],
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


test("Founder successors, Steward seats, explanations and objection thresholds validate", () => {
  const designation = {
    role: "founding_steward_1", holder_key: "founder-a", successor_key: "steward-next",
    designated_at: "2030-01-01", designated_by: ["council:FP.6.7(a)"], approval_ref: "decision-1",
  };
  assert.deepEqual(validateFounderEventBody("founder.designate", designation), []);
  assert.ok(validateFounderEventBody("founder.designate", {
    ...designation, designated_by: ["founder-a"],
  }).length > 0);
  assert.deepEqual(validateFounderEventBody("founder.designate", {
    ...designation, designated_by: ["founder-a", "council:FP.6.7(a)"],
  }), []);

  const miss = {
    role: "founding_steward_12", holder_key: "founder-a", miss_type: "successor_designation",
    due_date: "2030-01-01", recorded_at: "2030-01-02", replacement_process: "FP.6.7(a)",
  };
  assert.deepEqual(validateFounderEventBody("founder.miss", miss), []);
  assert.ok(validateFounderEventBody("founder.miss", { ...miss, recorded_at: "2030-01-01" }).length > 0);
  assert.ok(validateFounderEventBody("founder.miss", { ...miss, replacement_process: "seat.replace" }).length > 0);
  assert.deepEqual(validateFounderEventBody("founder.miss", {
    ...miss, role: "signer_slot_1", replacement_process: "seat.replace",
  }), []);

  const sunset = bodies()["founder.sunset"];
  assert.deepEqual(validateFounderEventBody("founder.sunset", { ...sunset, role: "founding_steward_1" }), []);
  assert.deepEqual(validateFounderEventBody("founder.sunset", {
    ...sunset, successor_key: null, replacement_pending: true,
  }), []);
  assert.ok(validateFounderEventBody("founder.sunset", {
    ...sunset, replacement_pending: true,
  }).length > 0);

  const explanation = {
    review_id: "explanation-1", role: "signer_slot_1", holder_key: "founder-a",
    checkpoint: "2032-01-01", published_at: "2032-01-31",
    reasons: "The required report was delayed.", next_checkpoint: "2033-01-01",
  };
  assert.deepEqual(validateFounderEventBody("founder.explain", explanation), []);
  for (const change of [
    { published_at: "2032-02-01" }, { published_at: "2031-12-31" },
    { reasons: "" }, { next_checkpoint: "2033-01-02" }, { criteria: [] },
  ]) {
    assert.ok(validateFounderEventBody("founder.explain", { ...explanation, ...change }).length > 0,
      JSON.stringify(change));
  }

  for (const [verified, expected] of [[0, 1], [5, 1], [21, 3], [500, 50], [10000, 1000], [50000, 1000]]) {
    assert.equal(objectionThreshold(verified), expected);
  }
  const objection = {
    ...bodies()["founder.objection"], verified_freeholders: 200, signatures: 20,
    threshold: 20, threshold_met: true,
  };
  assert.deepEqual(validateFounderEventBody("founder.objection", objection), []);
  assert.ok(validateFounderEventBody("founder.objection", { ...objection, signatures: 19 }).length > 0);
  assert.ok(validateFounderEventBody("founder.objection", { ...objection, threshold: 1000 }).length > 0);
  const incomplete: Body = { ...objection };
  delete incomplete.signatures;
  assert.ok(validateFounderEventBody("founder.objection", incomplete).length > 0);
});

test("anonymous Freeholder panel draw and decision events validate and are discoverable", async () => {
  const request = {
    panel_id: "panel-1", subject_key: "founder-a", role: "signer_slot_1",
    reasons: "Blocked a handover without a published cause.", chain: "anchoring-chain",
    future_block_height: 1200, snapshot_seq: 300, eligible_set_root: "sha256:eligible",
    eligible_count: 100, panel_size: 21, exclusion_proof: "proof:eligible",
  };
  const draw = {
    panel_id: "panel-1", chain: "anchoring-chain", block_height: 1200, block_hash: "0xblock",
    seed: "sha256:seed", eligible_set_root: "sha256:eligible",
    panel_commitment: "commitment:panel", panel_size: 21, draw_proof: "proof:draw",
  };
  const finding = {
    ...bodies()["seat.finding"], decided_by: "freeholder_panel", voters: [],
    votes_for: 14, votes_total: 21, panel_ref: "panel-1", result: "upheld", tally_proof: "proof:tally",
  };
  assert.deepEqual(validateFounderEventBody("panel.request", request), []);
  assert.deepEqual(validateFounderEventBody("panel.draw", draw), []);
  assert.deepEqual(validateFounderEventBody("seat.finding", finding), []);
  assert.deepEqual(validateFounderEventBody("seat.finding", {
    ...finding, votes_for: 13, result: "dismissed",
  }), []);
  assert.ok(validateFounderEventBody("panel.request", { ...request, eligible_count: 20 }).length > 0);
  assert.ok(validateFounderEventBody("panel.draw", { ...draw, panel_size: 20 }).length > 0);
  assert.ok(validateFounderEventBody("panel.draw", { ...draw, draw_proof: "" }).length > 0);
  assert.ok(validateFounderEventBody("panel.draw", { ...draw, missed_block_height: 1200 }).length > 0);
  for (const change of [
    { votes_for: 13 }, { voters: ["freeholder-a"] }, { votes_total: 20 },
    { panel_ref: "" }, { tally_proof: "" }, { decided_by: "civic_court" },
    { finding_type: "false_attestation" },
  ]) {
    assert.ok(validateFounderEventBody("seat.finding", { ...finding, ...change }).length > 0,
      JSON.stringify(change));
  }

  const log = new RecordLog();
  for (const [type, body] of Object.entries({
    "panel.request": request, "panel.draw": draw, "seat.finding": finding,
  })) {
    await log.append({
      type, time: "2031-03-01T00:00:00Z", actor: { kind: "system", id: "republic" },
      body, cause: { rule: "FP.6.4(f)", charter: "Article FP" },
    });
  }
  const facets = buildSearchFacetsResponse(
    "founder.designate,founder.miss,founder.explain,panel.request,panel.draw,seat.finding");
  assert.ok(facets.ok);
  if (facets.ok) {
    assert.deepEqual(facets.value.types["panel.draw"].map((f) => f.path),
      ["panel_id", "chain", "block_height", "block_hash", "seed", "eligible_set_root",
        "panel_commitment", "panel_size", "draw_proof", "missed_block_height"]);
    for (const field of ["decided_by", "panel_ref", "result", "tally_proof"]) {
      assert.ok(facets.value.types["seat.finding"].some((f) => f.path === field));
    }
  }
  const result = querySearch(log.events, {
    type: "seat.finding", fields: { decided_by: "freeholder_panel", panel_ref: "panel-1" },
  });
  assert.ok(result.ok);
  if (result.ok) assert.equal(result.value.length, 1);
});
