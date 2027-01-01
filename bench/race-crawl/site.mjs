// The website of the race: the documentation of Python as python.org gives it away, served from memory.
// It alone keeps the time, for every crawler in the same way: each question with the milliseconds since the first one.
//   node site.mjs <folder of the documentation> <ms or path to a JSON list of ms>      the site on port 80, its book on port 81: /begin, /log, /sentences
import { readdirSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { letters } from "./letters.mjs";

const [dir, wait = "50"] = process.argv.slice(2),
  files = new Map(),
  TYPE = {
    html: "text/html; charset=utf-8",
    css: "text/css",
    js: "text/javascript",
    png: "image/png",
    svg: "image/svg+xml",
    txt: "text/plain; charset=utf-8",
    json: "application/json",
  };
(function walk(folder, at) {
  for (const f of readdirSync(folder)) {
    const p = join(folder, f);
    if (statSync(p).isDirectory()) {
      walk(p, `${at}${f}/`);
      continue;
    }
    const raw = readFileSync(p),
      type = TYPE[f.split(".").pop().toLowerCase()] ?? "application/octet-stream";
    files.set(at + f, { raw, type, small: /^text|json|svg/.test(type) ? gzipSync(raw) : undefined });
  }
})(dir, "/3/");
/** One page that the front page links to and robots.txt closes to everybody: whoever asks for it does not keep to robots.txt. */
const CLOSED = "/3/copyright.html",
  ROBOTS = `User-agent: *\nDisallow: ${CLOSED}\n`;
/** The longest sentence of a page's own text that no tag interrupts and that stands on no other page (the line about the licence under every page is none): the page is right when it came home. */
const said = new Map(),
  times = new Map();
for (const [p, f] of files) {
  if (!p.endsWith(".html") || p === CLOSED) continue;
  const html = f.raw.toString("utf8"),
    own = html.slice(Math.max(0, html.indexOf('role="main"'))).replace(/<(script|style|pre|footer)\b[^]*?<\/\1>/g, "<>"),
    all = new Set([...own.matchAll(/>([^<>&]{50,})(?=<)/g)].map((m) => letters(m[1]).slice(0, 200)).filter((x) => x.length >= 40));
  said.set(p, all);
  for (const x of all) times.set(x, (times.get(x) ?? 0) + 1);
}
const sentences = [...said].flatMap(([p, all]) => {
  const [own] = [...all].filter((x) => times.get(x) === 1).sort((a, b) => b.length - a.length);
  return own ? [[p, own]] : [];
});
const pages = [...files.keys()].filter((p) => p.endsWith(".html"));
// Each page always draws the same delay, in sorted order, even if a different crawler asks first. A null drops the connection.
const delays = Number.isFinite(Number(wait)) ? [Number(wait)] : JSON.parse(readFileSync(wait, "utf8"));
if (!Array.isArray(delays) || !delays.length || delays[0] === null || delays.some((n) => n !== null && (!Number.isFinite(n) || n < 0 || n > 60_000)))
  throw new Error("give at least one delay in ms (0 to 60000), with null only after the first");
let next = 0;
for (const path of pages.sort()) {
  if (path !== "/3/index.html" && path !== CLOSED) files.get(path).delay = delays[next++ % delays.length];
}
for (const [p, f] of [...files]) if (p.endsWith("/index.html")) files.set(p.slice(0, -10), f);

let log = [],
  from = 0,
  now = 0,
  most = 0;
const site = http.createServer((q, r) => {
  const t = performance.now(),
    path = decodeURIComponent(q.url.split(/[?#]/)[0]),
    f = path === "/robots.txt" ? { raw: Buffer.from(ROBOTS), type: "text/plain" } : files.get(path),
    delay = f?.delay === undefined ? delays[0] : f.delay;
  from ||= t;
  most = Math.max(most, ++now);
  const record = (status) => {
    now--;
    const ms = (x) => Math.round((x - from) * 10) / 10;
    log.push([ms(performance.now()), path, /html/.test(f?.type ?? "") ? f.raw.length : 0, status, ms(t), q.method]);
  };
  if (delay === null) {
    record(0);
    return r.destroy();
  }
  setTimeout(() => {
    const moved = path === "/3",
      packed = f?.small && q.method === "GET" && /gzip/.test(q.headers["accept-encoding"] ?? ""),
      body = packed ? f.small : (f?.raw ?? Buffer.from("<title>Not found</title>"));
    r.writeHead(moved ? 301 : f ? 200 : 404, {
      "content-type": f?.type ?? "text/html",
      "content-length": body.length,
      ...(packed && { "content-encoding": "gzip" }),
      ...(moved && { location: "/3/" }),
    });
    r.on("finish", () => record(r.statusCode));
    r.end(q.method === "HEAD" ? undefined : body);
  }, delay);
});
site.keepAliveTimeout = 30_000;
site.maxRequestsPerSocket = 0;
site.listen(80, "0.0.0.0");
http
  .createServer((q, r) => {
    if (q.url === "/begin") {
      log = [];
      from = now = most = 0;
    }
    r.setHeader("content-type", "application/json");
    r.end(JSON.stringify(q.url === "/sentences" ? sentences : { log, most, closed: CLOSED, answer_ms: delays.length === 1 ? delays[0] : delays }));
  })
  .listen(81, "0.0.0.0");
console.log(`${pages.length} pages, ${sentences.length} of them with a sentence of their own, ${delays.length === 1 ? delays[0] + " ms" : wait}`);
