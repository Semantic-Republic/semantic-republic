import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, normalize } from "node:path";
import { mockLog } from "./log.js";
import { search } from "./core.js";
import { publicKeys, KeySet } from "./sig.js";
import { testSigningKeys } from "./testkeys.js";
import { signCheckpoint, SignedCheckpoint } from "./checkpoint.js";
import { testCheckpointSigners, publicCheckpointSignerSet } from "./checkpointkeys.js";
import { Checkpoint } from "./core.js";

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, "..", "..", "public");
const modules = join(here, "..", "..", "node_modules", "@noble");
const log = await mockLog();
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
const cp = await signed(await log.checkpoint(started));
// Test-only keys. The mock log is signed with them; they are not real keys of any body.
const keySet: KeySet = { testOnly: true, keys: publicKeys(await testSigningKeys()),
  checkpointSigners: publicCheckpointSignerSet(checkpointSigners) };
const coreModules = new Set(["core.js", "sig.js", "continuity.js", "checkpoint.js"]);
const size = (s: string | null) => (s !== null && /^\d+$/.test(s) ? Number(s) : NaN);
const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".ico": "image/x-icon" };

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const json = (v: unknown) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(v)); };
  const bad = (msg: string) => { res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ error: msg })); };
  if (url.pathname === "/checkpoints/latest") return json(cp);
  const cpMatch = /^\/checkpoints\/(\d+)$/.exec(url.pathname);
  if (cpMatch) {
    const n = Number(cpMatch[1]);
    if (n > log.events.length) return bad("tree size larger than the log");
    return json(await signed(await log.checkpointAt(n, started)));
  }
  if (url.pathname === "/proofs/consistency") {
    const from = size(url.searchParams.get("from")), to = size(url.searchParams.get("to") ?? String(cp.treeSize));
    if (!(from >= 1 && from <= to && to <= cp.treeSize)) return bad("need 1 <= from <= to <= latest tree size");
    return json(await log.consistency(from, to));
  }
  if (url.pathname === "/keys") return json(keySet);
  if (url.pathname === "/search") {
    const hits = search(log.events, url.searchParams.get("q") ?? "", url.searchParams.get("type") || undefined);
    return json(await Promise.all(hits.map(async (e) => ({ event: e, receipt: await log.receipt(e.seq, cp.treeSize) }))));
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
});
