// One crawler once, alone in its box: the whole program from its start to its end, and what the box used meanwhile. Each of them begins at the front page, follows the links and
// hands over what it hands over: Markdown or HTML.
//   node one.mjs <name> <address> <pages at most> <requests at once, 0: as it comes> <seconds at most> [judge]
// judge: afterwards look whether each page came home, by the longest sentence of its own text.
import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { letters } from "./letters.mjs";

const [name, url, pages, at, most = "300", judge] = process.argv.slice(2),
  OUT = "/tmp/out",
  own = (flag) => (at === "0" ? [] : [flag, at]),
  py = (file, ...more) => ["/py/bin/python", `/race/${file}`, url, pages, at, OUT, ...more];
mkdirSync(OUT, { recursive: true });
const WAYS = {
  coldblood: ["node", "/coldblood/dist/cli.js", "crawl", url, "--max", pages, "--depth", "50", "--private", "--no-browser", "--out", OUT, ...own("--at-once")],
  ...Object.fromEntries(["main", "links", "reads"].map((v) => [`v-${v}`, ["node", `/race/v/${v}/dist/cli.js`, "crawl", url, "--max", pages, "--depth", "50", "--private", "--no-browser", "--out", OUT, ...own("--at-once")]])),
  "firecrawl-blood": ["fcb", "crawl", url, "--limit", pages, "--max-depth", "50", "--out", OUT, ...own("--concurrency")],
  spider: py("with_spider.py"),
  katana: ["katana", "-u", url, "-d", "50", "-fs", "fqdn", "-sr", "-srd", OUT, "-duc", "-silent", ...own("-c"), ...(at === "0" ? [] : ["-rl", "100000"])],
  colly: ["with_colly", url, pages, at, OUT],
  scrapy: py("with_scrapy.py"),
  "scrapy-html2text": py("with_scrapy.py", "markdown"),
  crawlee: ["node", "/race/with_crawlee.mjs", url, pages, at, OUT],
  crawl4ai: py("with_crawl4ai.py"),
  "crawl4ai-http": py("with_crawl4ai.py", "http"),
  wget: ["wget", "--recursive", "--level=inf", "--no-parent", "--no-verbose", "--directory-prefix", OUT, url],
};
// (memory: what the programs hold themselves, without the files that the system keeps for them)
const box = (f) => readFileSync(`/sys/fs/cgroup/${f}`, "utf8"),
  processor = () => Number(/^usage_usec (\d+)/m.exec(box("cpu.stat"))[1]) / 1e6,
  memory = () => Number(/^anon (\d+)/m.exec(box("memory.stat"))[1]) / 1048576,
  book = async (path) => (await fetch(`http://${new URL(url).hostname}:81${path}`)).json();
await book("/begin");
const m0 = memory(),
  p0 = processor(),
  mine0 = process.cpuUsage(),
  t0 = performance.now(),
  [cmd, ...args] = WAYS[name];
let top = 0,
  said = "";
const look = setInterval(() => (top = Math.max(top, memory() - m0)), 25),
  p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, FIRECRAWL_CLOUD: "off", HOME: "/tmp" } });
for (const s of [p.stdout, p.stderr]) s.on("data", (d) => said.length < 200_000 && (said += d));
const late = setTimeout(() => p.kill("SIGKILL"), Number(most) * 1000),
  code = await new Promise((done) => p.on("close", (c, s) => done(s ?? c)).on("error", (e) => done(e.message)));
clearTimeout(late);
clearInterval(look);
const took = performance.now() - t0,
  mine = process.cpuUsage(mine0),
  used = processor() - p0 - (mine.user + mine.system) / 1e6,
  { log, most: atOnce, closed } = await book("/log");

const files = [];
(function walk(d) {
  for (const f of existsSync(d) ? readdirSync(d) : []) {
    const x = join(d, f);
    if (statSync(x).isDirectory()) walk(x);
    else files.push(x);
  }
})(OUT);
let right, missed;
if (judge) {
  const open = new Map(await book("/sentences"));
  const look = (text) => {
    const all = letters(text);
    for (const [page, sentence] of open) if (all.includes(sentence)) open.delete(page);
  };
  const of = open.size;
  for (const f of files)
    if (f.endsWith(".jsonl")) {
      for await (const line of createInterface({ input: createReadStream(f) })) {
        const page = JSON.parse(line);
        look(page.markdown ?? page.html ?? ""); // (a list of files has neither)
      }
    } else if (!/\.(?:png|css|js|txt|svg)$/.test(f) || name === "katana") look(readFileSync(f, "utf8"));
  right = [of - open.size, of];
  missed = [...open].map(([page, sentence]) => [page, sentence.slice(0, 120)]);
}
console.log(
  JSON.stringify({
    name,
    at: Number(at),
    code,
    took_ms: Math.round(took),
    processor_s: Math.round(used * 100) / 100,
    memory_mb: Math.round(top),
    at_once_seen: atOnce,
    obeys_robots: log.some((x) => x[1] === "/robots.txt") && !log.some((x) => x[1] === closed),
    files: files.length,
    bytes: files.reduce((n, f) => n + statSync(f).size, 0),
    right,
    missed,
    said: said.slice(-400),
    log,
  }),
);
