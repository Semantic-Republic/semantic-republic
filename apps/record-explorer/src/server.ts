import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, normalize } from "node:path";
import { mockLog } from "./log.js";
import { search } from "./core.js";

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, "..", "..", "public");
const log = await mockLog();
const cp = await log.checkpoint();
const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const json = (v: unknown) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(v)); };
  if (url.pathname === "/checkpoints/latest") return json(cp);
  if (url.pathname === "/search") {
    const hits = search(log.events, url.searchParams.get("q") ?? "", url.searchParams.get("type") || undefined);
    return json(await Promise.all(hits.map(async (e) => ({ event: e, receipt: await log.receipt(e.seq, cp.treeSize) }))));
  }
  try {
    const p = url.pathname === "/" ? "index.html" : normalize(url.pathname).replace(/^[/\\]+/, "");
    const file = p === "core.js" ? join(here, "core.js") : join(pub, p);
    if (!file.startsWith(pub) && file !== join(here, "core.js")) throw new Error("forbidden");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[file.slice(file.lastIndexOf("."))] ?? "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end("not found"); }
});
const port = Number(process.env.PORT ?? 8787);
server.listen(port, () => console.log(`record-explorer on http://localhost:${port}`));
