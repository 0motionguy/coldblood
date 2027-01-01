// A whole website brought home as Markdown: the documentation of Python, the folder Doc/html that comes with Python for Windows, or the archive from https://docs.python.org/3/download.html.
// No server of anybody is asked: the website stands on this computer, and every answer of it takes 50 ms to begin, like one from a server not far away.   npm run build, then
//   node bench/crawl.mjs <Doc/html>                                 Coldblood over it, the whole command from its start to its end
//   node bench/crawl.mjs serve <Doc/html> [port, 8099] [ms, 50]     the same website for any other crawler; /__asked says how many pages it asked for, how often one twice, and how many at once
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const args = process.argv.slice(2),
  serving = args[0] === "serve" && args.shift(),
  [folder, port = "8099", ms = "50"] = args;
const pages = new Map(
  readdirSync(folder, { recursive: true })
    .filter((f) => f.endsWith(".html"))
    .map((f) => {
      const b = readFileSync(join(folder, f));
      return [`/${f.replaceAll("\\", "/")}`, [b, gzipSync(b)]];
    }),
);
const asked = new Map();
let now = 0,
  most = 0;
const told = () => {
  const real = [...asked].filter(([p]) => pages.has(p));
  return { pages: pages.size, asked: real.length, twice: real.reduce((n, [, k]) => n + k - 1, 0), atOnce: most };
};
const site = http.createServer((q, a) => {
  if (q.url === "/__asked") return void a.end(JSON.stringify(told()));
  const path = q.url.replace(/\?.*$/, "").replace(/\/$/, "/index.html"),
    page = pages.get(path),
    packed = Number(/gzip/.test(q.headers["accept-encoding"] ?? ""));
  asked.set(path, (asked.get(path) ?? 0) + 1);
  most = Math.max(most, ++now);
  setTimeout(() => {
    now--;
    if (!page) return void a.writeHead(404).end();
    a.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "content-length": page[packed].length,
      ...(packed && { "content-encoding": "gzip" }),
    }).end(page[packed]);
  }, Number(ms));
});
await new Promise((done) => site.listen(Number(port), "127.0.0.1", done));
if (serving) console.log(`${pages.size} pages on http://127.0.0.1:${port}/`);
else {
  const out = mkdtempSync(join(tmpdir(), "cold-crawl-")),
    from = performance.now();
  const p = spawn(
    process.execPath,
    [
      fileURLToPath(new URL("../dist/cli.js", import.meta.url)),
      "crawl",
      `http://127.0.0.1:${port}/`,
      "--max",
      "1000",
      "--depth",
      "50",
      "--private",
      "--no-browser",
      "--out",
      out,
    ],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  await new Promise((done) => p.on("close", done));
  const s = (performance.now() - from) / 1000,
    files = readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".md")).length;
  console.log(`${files} of ${pages.size} pages as Markdown in ${s.toFixed(1)} s, ${Math.round(files / s)} a second`, told());
  rmSync(out, { recursive: true });
  site.close();
  site.closeAllConnections();
}
