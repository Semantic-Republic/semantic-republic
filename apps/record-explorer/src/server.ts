import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, normalize } from "node:path";
import { mockLog, RecordLog } from "./log.js";
import { bridgeOptionsFromEnv, startBridge } from "./chain.js";
import { Checkpoint } from "./core.js";
import { publicKeys, KeySet } from "./sig.js";
import { testSigningKeys } from "./testkeys.js";
import { deriveKeyHistory } from "./keyhistory.js";
import { signCheckpoint, SignedCheckpoint } from "./checkpoint.js";
import { testCheckpointSigners, publicCheckpointSignerSet } from "./checkpointkeys.js";
import {
  CC0_LICENSE,
  queryEntriesRange,
  findEntryByHash,
  buildInclusionReceipt,
  buildCauseChain,
  buildExportIndex,
  buildDailyExportJsonl,
  buildDailyExportCheckpoint,
  searchQueryFromUrlParams,
  querySearchWithTotal,
} from "./query.js";
import { buildSchemasResponse, buildSearchFacetsResponse } from "./schemas.js";

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, "..", "..", "public");
const modules = join(here, "..", "..", "node_modules", "@noble");
// Default: the mock log. With RPC_URL and DEPLOYMENTS_PATH set, the log is built from events emitted by the
// local contracts on that JSON-RPC endpoint (for example a local Anvil chain) and refreshed by polling.
const bridgeOptions = bridgeOptionsFromEnv();
const bridge = bridgeOptions ? await startBridge(bridgeOptions) : null;
const log: RecordLog = bridge ? bridge.log : await mockLog();
const started = new Date().toISOString();
// Test-only checkpoint signers: 5 signers, 3 required. Their keys are derived from the published seed.
const checkpointSigners = await testCheckpointSigners();
const signedCache = new Map<string, Promise<SignedCheckpoint>>();
/** Co-sign a checkpoint once per distinct (treeSize, root, time). */
function signed(c: Checkpoint): Promise<SignedCheckpoint> {
  const k = `${c.treeSize}|${c.root}|${c.time}`;
  let v = signedCache.get(k);
  if (!v) { v = signCheckpoint(c, checkpointSigners); signedCache.set(k, v); }
  return v;
}
// The mock log never changes after startup, so its latest checkpoint is signed once. The chain-backed log
// grows as new contract events arrive, so its latest checkpoint is computed from the current log.
const startupCheckpoint = await signed(await log.checkpoint(started));
const latest = async (): Promise<SignedCheckpoint> =>
  bridge ? signed(await log.checkpoint(started)) : startupCheckpoint;
// Test-only keys. The mock log is signed with them; they are not real keys of any body.
const keySet: KeySet = { testOnly: true, keys: publicKeys(await testSigningKeys()),
  checkpointSigners: publicCheckpointSignerSet(checkpointSigners) };
const coreModules = new Set(["core.js", "sig.js", "continuity.js", "checkpoint.js", "keyhistory.js"]);
const size = (s: string | null) => (s !== null && /^\d+$/.test(s) ? Number(s) : NaN);
const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".ico": "image/x-icon" };

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const json = (v: unknown, extraHeaders?: Record<string, string>) => {
    res.writeHead(200, { "content-type": "application/json", ...extraHeaders });
    res.end(JSON.stringify(v));
  };
  const err = (status: number, msg: string) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: msg }));
  };
  const bad = (msg: string) => err(400, msg);

  if (url.pathname === "/checkpoints/latest") return json(await latest());
  const cpMatch = /^\/checkpoints\/(\d+)$/.exec(url.pathname);
  if (cpMatch) {
    const n = Number(cpMatch[1]);
    if (n > log.events.length) return bad("tree size larger than the log");
    return json(await signed(await log.checkpointAt(n, started)));
  }
  if (url.pathname === "/entries") {
    const r = queryEntriesRange(log, url.searchParams.get("from"), url.searchParams.get("to"));
    return r.ok ? json(r.value) : bad(r.error);
  }
  if (url.pathname.startsWith("/entries/")) {
    const hash = url.pathname.slice("/entries/".length);
    if (hash.includes("/")) return bad("invalid entry hash; expected 64 lowercase hex characters");
    const r = findEntryByHash(log, hash);
    if (!r.ok) return err(r.code === "not_found" ? 404 : 400, r.error);
    return json(r.value.record);
  }
  if (url.pathname.startsWith("/proofs/inclusion/")) {
    const hash = url.pathname.slice("/proofs/inclusion/".length);
    if (hash.includes("/")) return bad("invalid entry hash; expected 64 lowercase hex characters");
    const r = await buildInclusionReceipt(log, hash, url.searchParams.get("treeSize"), signed, started);
    if (!r.ok) return err(r.code === "not_found" ? 404 : 400, r.error);
    return json(r.value);
  }
  if (url.pathname === "/proofs/consistency") {
    const from = size(url.searchParams.get("from")), to = size(url.searchParams.get("to") ?? String((await latest()).treeSize));
    if (!(from >= 1 && from <= to && to <= (await latest()).treeSize)) return bad("need 1 <= from <= to <= latest tree size");
    return json(await log.consistency(from, to));
  }
  if (url.pathname.startsWith("/cause/")) {
    const hash = url.pathname.slice("/cause/".length);
    if (hash.includes("/")) return bad("invalid entry hash; expected 64 lowercase hex characters");
    const r = await buildCauseChain(log, hash, await latest());
    if (!r.ok) {
      const status = r.code === "not_found" ? 404 : r.code === "invalid_hash" ? 400 : 409;
      return err(status, r.error);
    }
    return json(r.value);
  }
  if (url.pathname === "/exports" || url.pathname === "/exports/") {
    return json(buildExportIndex(log, await latest()), { "x-license": CC0_LICENSE });
  }
  if (url.pathname.startsWith("/exports/")) {
    const rest = url.pathname.slice("/exports/".length);
    if (rest.includes("/")) return bad("invalid export path");
    if (rest.endsWith(".jsonl")) {
      const date = rest.slice(0, -".jsonl".length);
      const r = await buildDailyExportJsonl(log, date);
      if (!r.ok) return err(r.code === "not_found" ? 404 : 400, r.error);
      res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "x-license": CC0_LICENSE });
      res.end(r.value);
      return;
    }
    if (rest.endsWith(".checkpoint.json")) {
      const date = rest.slice(0, -".checkpoint.json".length);
      const r = await buildDailyExportCheckpoint(log, date, signed, started);
      if (!r.ok) return err(r.code === "not_found" ? 404 : 400, r.error);
      return json(r.value, { "x-license": CC0_LICENSE });
    }
    return err(404, "export not found");
  }
  if (url.pathname === "/keys") {
    // keyHistory is derived from the log on each request. It is a convenience view; a verifier that has the
    // log derives the history itself and checks the log against a checkpoint.
    const history = await deriveKeyHistory(log.events);
    return json({ ...keySet, keys: history.keys.map((k) => ({ alg: k.alg, kid: k.kid, key: k.key })), keyHistory: history });
  }
  if (url.pathname === "/schemas") {
    return json(buildSchemasResponse());
  }
  if (url.pathname === "/search/facets") {
    const r = buildSearchFacetsResponse(url.searchParams.get("type"));
    if (!r.ok) return bad(r.error);
    return json(r.value);
  }
  if (url.pathname === "/search") {
    const parsed = searchQueryFromUrlParams(url.searchParams);
    if (!parsed.ok) return bad(parsed.error);
    const r = querySearchWithTotal(log.events, parsed.value);
    if (!r.ok) return bad(r.error);
    const cp = await latest();
    const results = await Promise.all(
      r.value.hits.map(async (e) => ({
        event: e,
        receipt: { ...(await log.receipt(e.seq, cp.treeSize)), checkpoint: cp },
      })),
    );
    return json(results, { "x-total-count": String(r.value.total) });
  }
  try {
    const p = url.pathname === "/" ? "index.html" : normalize(url.pathname).replace(/^[/\\]+/, "");
    let file: string;
    if (coreModules.has(p)) file = join(here, p);
    else if (p.startsWith("vendor/@noble/")) {
      // Browser copies of the signature libraries (pure ES modules), mapped by the import map in index.html.
      file = join(modules, p.slice("vendor/@noble/".length));
      if (!file.startsWith(modules + "/") || !file.endsWith(".js")) throw new Error("forbidden");
    } else {
      file = join(pub, p);
      if (!file.startsWith(pub)) throw new Error("forbidden");
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[file.slice(file.lastIndexOf("."))] ?? "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end("not found"); }
});
const port = Number(process.env.PORT ?? 8787);
server.listen(port, () => {
  const a = server.address();
  console.log(`record-explorer on http://localhost:${typeof a === "object" && a ? a.port : port}`);

  if (bridge) console.log(`reading contract events from ${bridgeOptions!.rpcUrl} (${log.events.length} entries)`);
});
if (bridge && bridgeOptions!.pollMs && bridgeOptions!.pollMs > 0) {
  setInterval(() => {
    bridge.ingestor.poll().catch((e: unknown) => console.error(`contract event poll failed: ${String(e)}`));
  }, bridgeOptions!.pollMs).unref();
}
