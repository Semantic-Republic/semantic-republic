// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  CivicEvent,
  entryHash,
  verifyEvent,
  verifySignatures,
  PRODUCING_BODY_POLICY,
} from "../src/core.js";
import { RecordLog, mockLog } from "../src/log.js";
import { HybridVerifier, KeySet, makeSigner } from "../src/sig.js";
import { testSigningKeys } from "../src/testkeys.js";
import { verifyCheckpointSignatures } from "../src/checkpoint.js";
import {
  SearchHit,
  querySearch,
  querySearchWithTotal,
  searchQueryFromUrlParams,
} from "../src/query.js";
import {
  EVENT_SCHEMAS,
  buildSchemasResponse,
  buildSearchFacetsResponse,
  getFilterableFields,
} from "../src/schemas.js";

const here = dirname(fileURLToPath(import.meta.url));
const serverJs = join(here, "..", "src", "server.js");

function startServer(): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [serverJs], {
      env: { ...process.env, PORT: "0" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let errBuf = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("server startup timed out: " + errBuf));
    }, 15_000);
    child.stderr.on("data", (d) => { errBuf += String(d); });
    child.stdout.on("data", (d) => {
      const m = new RegExp("http://localhost:(\\d+)").exec(String(d));
      if (m) {
        clearTimeout(timer);
        resolve({
          url: `http://127.0.0.1:${m[1]}`,
          close: () => new Promise<void>((done) => {
            child.once("exit", () => done());
            child.kill();
          }),
        });
      }
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited early (${code}): ${errBuf}`));
    });
  });
}

test("schema registry derives filterable body fields dynamically for all spec types", () => {
  const schemas = buildSchemasResponse();
  assert.equal(schemas.schema, "sr.record/1");
  assert.ok(schemas.types.length >= 24);
  for (const s of EVENT_SCHEMAS) {
    const fields = getFilterableFields(s.type);
    assert.ok(fields.length > 0, `expected filterable fields for ${s.type}`);
  }
  const voteFields = getFilterableFields("assembly.vote.result");
  const forField = voteFields.find((f) => f.path === "for");
  assert.equal(forField?.type, "integer");
  const resultField = voteFields.find((f) => f.path === "result");
  assert.deepEqual(resultField?.enum, ["adopted", "rejected", "tied"]);

  const suppFields = getFilterableFields("record.suppression");
  assert.ok(suppFields.some((f) => f.path === "cell.geo" && f.type === "string" && !f.inArray));
  assert.ok(suppFields.some((f) => f.path === "floor" && f.type === "integer"));

  const aggFields = getFilterableFields("idea.aggregate");
  assert.ok(aggFields.some((f) => f.path === "cells.geo" && f.inArray));
});

test("Layer 1 envelope filters: actor_kind, actor_via, subject, cause, multi-type, seq bounds, pagination", async () => {
  const log = await mockLog();
  const events = log.events;

  // actor_kind
  const offices = querySearch(events, { actorKind: "office" });
  assert.equal(offices.ok, true);
  if (offices.ok) {
    assert.ok(offices.value.length >= 4);
    assert.ok(offices.value.every((e) => e.actor.kind === "office"));
  }

  // actor_via (Named Staffer)
  const staffer = querySearch(events, { actorVia: "staffer:sd-house-12/alex-m" });
  assert.equal(staffer.ok, true);
  if (staffer.ok) {
    assert.deepEqual(staffer.value.map((e) => e.seq), [5]);
  }

  // subject & subject_kind
  const distSubj = querySearch(events, { subject: "SD-12", subjectKind: "district" });
  assert.equal(distSubj.ok, true);
  if (distSubj.ok) {
    assert.deepEqual(distSubj.value.map((e) => e.seq), [6]);
  }

  // cause by rule, charter, and referenced event hash
  const byRule = querySearch(events, { cause: "FP.3" });
  assert.equal(byRule.ok, true);
  if (byRule.ok) assert.deepEqual(byRule.value.map((e) => e.seq), [10]);

  const byCharter = querySearch(events, { cause: "Article U" });
  assert.equal(byCharter.ok, true);
  if (byCharter.ok) assert.deepEqual(byCharter.value.map((e) => e.seq), [1, 2]);

  const byEventHash = querySearch(events, { cause: log.hashes[1] });
  assert.equal(byEventHash.ok, true);
  if (byEventHash.ok) assert.deepEqual(byEventHash.value.map((e) => e.seq), [2, 4]);

  // comma-separated type list
  const multiType = querySearch(events, { type: "assembly.vote.result,pause.invoke" });
  assert.equal(multiType.ok, true);
  if (multiType.ok) assert.deepEqual(multiType.value.map((e) => e.seq), [10, 11]);

  // from / to as integer sequence bounds
  const seqRange = querySearch(events, { from: "2", to: "5" });
  assert.equal(seqRange.ok, true);
  if (seqRange.ok) assert.deepEqual(seqRange.value.map((e) => e.seq), [2, 3, 4, 5]);

  // explicit from_seq / to_seq combined with time bounds
  const combinedBounds = querySearch(events, {
    from: "2026-10-03",
    to: "2026-10-10",
    fromSeq: "4",
    toSeq: "8",
  });
  assert.equal(combinedBounds.ok, true);
  if (combinedBounds.ok) assert.deepEqual(combinedBounds.value.map((e) => e.seq), [4, 5, 6, 7, 8]);

  // pagination with total count
  const paged = querySearchWithTotal(events, { actorKind: "office", limit: "2", offset: "1" });
  assert.equal(paged.ok, true);
  if (paged.ok) {
    assert.equal(paged.value.total, 5);
    assert.equal(paged.value.hits.length, 2);
    assert.deepEqual(paged.value.hits.map((e) => e.seq), [5, 12]);
  }

  // malformed bounds and params rejected
  for (const bad of [
    { from: "5", to: "2" },
    { from: "2", to: "2026-10-08" },
    { from: "2026-10-03", to: "8" },
    { fromSeq: "-1" },
    { fromSeq: "abc" },
    { fromSeq: "5", toSeq: "3" },
    { type: "idea.create," },
    { limit: "0" },
    { limit: "1001" },
    { offset: "-1" },
  ]) {
    const r = querySearch(events, bad);
    assert.equal(r.ok, false, `expected failure for ${JSON.stringify(bad)}`);
  }
});

test("Layer 2 schema-driven body filters: strings, integers, booleans, nested objects, arrays, validation", async () => {
  const log = await mockLog();
  // Also append a conformance.result event to verify boolean coercion
  const keys = await testSigningKeys();
  const customLog = new RecordLog(makeSigner(keys));
  for (const e of log.events) {
    customLog.events.push(e);
  }
  await customLog.append({
    type: "conformance.result",
    time: "2026-10-12T14:00:00.000Z",
    actor: { kind: "system", id: "republic" },
    body: { suite: "core-invariants", passed: true, commit: "abc1234" },
    cause: { rule: "C.1", charter: "Article C" },
  });
  await customLog.append({
    type: "conformance.result",
    time: "2026-10-12T15:00:00.000Z",
    actor: { kind: "system", id: "republic" },
    body: { suite: "core-invariants", passed: false, commit: "def5678" },
    cause: { rule: "C.1", charter: "Article C" },
  });
  const events = customLog.events;

  // String body filter with explicit type
  const byDistrict = querySearch(events, { type: "idea.create", fields: { district: "SD-12" } });
  assert.equal(byDistrict.ok, true);
  if (byDistrict.ok) assert.deepEqual(byDistrict.value.map((e) => e.seq), [1]);

  // Integer & enum body filters
  const byVote = querySearch(events, {
    type: "assembly.vote.result",
    fields: { result: "adopted", for: "61", against: "22" },
  });
  assert.equal(byVote.ok, true);
  if (byVote.ok) assert.deepEqual(byVote.value.map((e) => e.seq), [10]);

  // Boolean body filter
  const passedOnly = querySearch(events, {
    type: "conformance.result",
    fields: { passed: "true" },
  });
  assert.equal(passedOnly.ok, true);
  if (passedOnly.ok) {
    assert.equal(passedOnly.value.length, 1);
    assert.equal(passedOnly.value[0].body.commit, "abc1234");
  }

  // Nested object dot-path (record.suppression -> cell.geo)
  const byCellGeo = querySearch(events, {
    type: "record.suppression",
    fields: { "cell.geo": "SD-13", floor: "10" },
  });
  assert.equal(byCellGeo.ok, true);
  if (byCellGeo.ok) assert.deepEqual(byCellGeo.value.map((e) => e.seq), [3]);

  // Array-of-objects dot-path (idea.aggregate -> cells.kind)
  const byCellKind = querySearch(events, {
    type: "idea.aggregate",
    fields: { "cells.kind": "money", "cells.geo": "SD-13" },
  });
  assert.equal(byCellKind.ok, true);
  if (byCellKind.ok) assert.deepEqual(byCellKind.value.map((e) => e.seq), [2]);

  // Type omitted: matches any event whose registered schema declares the property and matches
  const untypedDistrict = querySearch(events, { fields: { district: "SD-12" } });
  assert.equal(untypedDistrict.ok, true);
  if (untypedDistrict.ok) assert.deepEqual(untypedDistrict.value.map((e) => e.seq), [1]);

  const untypedFloor = querySearch(events, { fields: { floor: "10" } });
  assert.equal(untypedFloor.ok, true);
  if (untypedFloor.ok) assert.deepEqual(untypedFloor.value.map((e) => e.seq), [3, 7, 8, 9]);

  // Unknown field for a specified type -> rejected
  const unknownField = querySearch(events, { type: "idea.create", fields: { nonexistent: "x" } });
  assert.equal(unknownField.ok, false);
  if (!unknownField.ok) {
    assert.equal(unknownField.code, "unknown_field");
    assert.match(unknownField.error, /nonexistent/);
  }

  // Invalid scalar type for a declared integer/boolean field -> rejected
  const badInt = querySearch(events, { type: "assembly.vote.result", fields: { for: "not-a-number" } });
  assert.equal(badInt.ok, false);
  if (!badInt.ok) assert.equal(badInt.code, "invalid_field_value");

  const badBool = querySearch(events, { type: "conformance.result", fields: { passed: "yes" } });
  assert.equal(badBool.ok, false);
  if (!badBool.ok) assert.equal(badBool.code, "invalid_field_value");

  // Unknown type with field.* -> rejected
  const unknownType = querySearch(events, { type: "custom.unregistered", fields: { district: "SD-12" } });
  assert.equal(unknownType.ok, false);
  if (!unknownType.ok) assert.equal(unknownType.code, "unknown_type");

  // Prototype pollution / malformed field paths rejected
  for (const badKey of ["field.", "field.__proto__", "field.constructor", "field.cell..geo", "field.bad-name"]) {
    const p = new URLSearchParams([[badKey, "x"]]);
    const parsed = searchQueryFromUrlParams(p);
    assert.equal(parsed.ok, false, `expected failure for ${badKey}`);
  }
});

test("HTTP API: /schemas, /search/facets, smart-doc /search filters, and verifiable receipts with tamper rejection", async () => {
  const srv = await startServer();
  try {
    const get = (path: string) => fetch(srv.url + path);

    // 1. GET /schemas
    const schemasRes = await get("/schemas");
    assert.equal(schemasRes.status, 200);
    const schemasBody = await schemasRes.json() as ReturnType<typeof buildSchemasResponse>;
    assert.equal(schemasBody.schema, "sr.record/1");
    assert.ok(schemasBody.types.some((t) => t.type === "assembly.vote.result"));
    for (const type of ["founder.review", "founder.objection", "founder.sunset", "seat.finding", "founder.designate", "founder.miss", "founder.explain", "panel.request", "panel.draw"]) {
      assert.ok(schemasBody.types.some((t) => t.type === type), "expected " + type + " in /schemas");
    }

    // 2. GET /search/facets (all and narrowed)
    const facetsRes = await get("/search/facets");
    assert.equal(facetsRes.status, 200);
    const facets = await facetsRes.json() as { envelope: unknown[]; types: Record<string, unknown[]> };
    assert.ok(facets.envelope.length >= 10);
    assert.ok(Array.isArray(facets.types["record.suppression"]));
    for (const type of ["founder.review", "founder.objection", "founder.sunset", "seat.finding", "founder.designate", "founder.miss", "founder.explain", "panel.request", "panel.draw"]) {
      assert.ok(Array.isArray(facets.types[type]), "expected " + type + " in /search/facets");
    }

    const narrowedRes = await get("/search/facets?type=idea.create,assembly.vote.result");
    assert.equal(narrowedRes.status, 200);
    const narrowed = await narrowedRes.json() as { types: Record<string, unknown[]> };
    assert.deepEqual(Object.keys(narrowed.types).sort(), ["assembly.vote.result", "idea.create"]);

    assert.equal((await get("/search/facets?type=does.not.exist")).status, 400);
    assert.equal(buildSearchFacetsResponse("does.not.exist").ok, false);

    // 3. Load keys for local cryptographic verification
    const keys = await (await get("/keys")).json() as KeySet;
    const verifier = new HybridVerifier(keys.keys);

    // 4. Smart-doc search: Layer 1 + Layer 2 combined over HTTP
    const res1 = await get("/search?type=assembly.vote.result&actor_kind=body&cause=FP.3&field.result=adopted&field.for=61");
    assert.equal(res1.status, 200);
    assert.equal(res1.headers.get("x-total-count"), "1");
    const hits1 = await res1.json() as SearchHit[];
    assert.equal(hits1.length, 1);
    assert.equal(hits1[0].event.seq, 10);

    // Verify self-contained inclusion receipt + checkpoint co-signatures + entry signatures locally
    for (const h of hits1) {
      assert.equal(await entryHash(h.event), h.receipt.entryHash);
      assert.equal(h.receipt.index, h.event.seq);
      assert.ok(h.receipt.checkpoint, "expected self-contained signed checkpoint on search receipt");
      assert.equal(h.receipt.treeSize, h.receipt.checkpoint.treeSize);
      assert.equal(await verifyEvent(h.event, h.receipt, h.receipt.checkpoint), true);
      assert.equal((await verifyCheckpointSignatures(h.receipt.checkpoint, keys.checkpointSigners!)).ok, true);
      assert.equal(await verifySignatures(h.event, verifier, PRODUCING_BODY_POLICY), true);
    }

    // Tampered entry MUST fail local client-side receipt verification
    const tampered: CivicEvent = {
      ...hits1[0].event,
      body: { ...hits1[0].event.body, for: 999 },
    };
    assert.equal(
      await verifyEvent(tampered, hits1[0].receipt, hits1[0].receipt.checkpoint),
      false,
      "tampered search hit must fail local Merkle receipt verification",
    );

    // Nested schema field + seq range + pagination over HTTP
    const res2 = await get("/search?type=record.suppression&field.cell.geo=SD-13&from=1&to=10");
    assert.equal(res2.status, 200);
    const hits2 = await res2.json() as SearchHit[];
    assert.deepEqual(hits2.map((h) => h.event.seq), [3]);
    assert.equal(await verifyEvent(hits2[0].event, hits2[0].receipt, hits2[0].receipt.checkpoint), true);

    const res3 = await get("/search?actor_kind=office&limit=2&offset=1");
    assert.equal(res3.status, 200);
    assert.equal(res3.headers.get("x-total-count"), "5");
    const hits3 = await res3.json() as SearchHit[];
    assert.equal(hits3.length, 2);

    // Validation 400 checks over HTTP
    for (const badPath of [
      "/search?type=idea.create&field.unknown_prop=abc",
      "/search?type=assembly.vote.result&field.for=abc",
      "/search?field.__proto__=1",
      "/search?from=5&to=2",
      "/search?from=2&to=2026-10-08",
      "/search?from_seq=bad",
      "/search?limit=0",
      "/search?offset=-2",
    ]) {
      const r = await get(badPath);
      assert.equal(r.status, 400, `expected 400 for ${badPath}`);
      const body = await r.json() as { error?: string };
      assert.ok(typeof body.error === "string" && body.error.length > 0, badPath);
    }
  } finally {
    await srv.close();
  }
});
