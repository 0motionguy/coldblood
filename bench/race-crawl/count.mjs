// The race in one table and one file, out of the website's own book.
//   node bench/race-crawl/count.mjs <rows> <folder of the documentation> <race-crawl.json>
// Of several runs the one in the middle counts. `pages` in the file: each page of that run with the millisecond it was there, its path, the page that led to it, its size and the
// millisecond it was asked for.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";

const [rows, dir, out] = process.argv.slice(2),
  runs = readFileSync(rows, "utf8")
    .trim()
    .split("\n")
    .flatMap((l) => {
      try {
        return [JSON.parse(l)];
      } catch {
        return [];
      }
    });
const WHO = {
  coldblood: ["Coldblood", JSON.parse(readFileSync("package.json", "utf8")).version, "this project", "Markdown"],
  "firecrawl-blood": ["Firecrawl, fcb crawl", "0.6.0", "Firecrawl", "Markdown"],
  spider: ["Spider", "2.55.2", "spider-rs", "HTML"],
  katana: ["Katana", "1.9.0", "ProjectDiscovery", "HTML"],
  colly: ["Colly", "2.3.0", "gocolly", "HTML"],
  scrapy: ["Scrapy", "2.20.0", "Zyte and others", "HTML"],
  "scrapy-html2text": ["Scrapy with html2text", "2.20.0", "Zyte and others", "Markdown"],
  crawlee: ["Crawlee, CheerioCrawler", "4.0.2", "Apify", "HTML"],
  crawl4ai: ["Crawl4AI, with its browser", "0.9.7", "unclecode", "Markdown"],
  "crawl4ai-http": ["Crawl4AI, without a browser", "0.9.7", "unclecode", "Markdown"],
  wget: ["wget --recursive", "1.25", "GNU", "HTML"],
};
// which page links to which, as they stand in the documentation
const links = new Map(),
  bare = (p) => p.replace(/index\.html$/, "");
(function walk(d, base) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p, `${base}${f}/`);
    else if (f.endsWith(".html")) {
      const to = new Set();
      for (const m of readFileSync(p, "utf8").matchAll(/<a\b[^>]*?\shref="([^"#]+)/gi)) {
        const u = URL.parse(m[1].replaceAll("&amp;", "&"), `http://x${base}${f}`);
        if (u?.host === "x") to.add(bare(u.pathname));
      }
      links.set(bare(base + f), to);
    }
  }
})(dir, "/3/");
/** Each page once, when it was there first. */
const pagesOf = (run) => {
  const first = new Map();
  for (const [ms, path, size, status, asked, method] of run.log.toSorted((a, b) => a[0] - b[0]))
    if (status === 200 && size && method === "GET" && !first.has(bare(path))) first.set(bare(path), [Math.round(ms), bare(path), -1, size, Math.round(asked)]);
  const all = [...first.values()];
  for (const [i, x] of all.entries()) x[2] = all.findIndex((y, j) => j !== i && y[0] <= x[4] + 1 && links.get(y[1])?.has(x[1]));
  return all;
};
const middle = (a) => a.toSorted((x, y) => x - y)[a.length >> 1];
const told = (name, at) => {
  const mine = runs.filter((r) => r.name === name && r.at === at);
  if (!mine.length) return undefined;
  const ms = middle(mine.map((r) => r.took_ms)),
    run = mine.find((r) => r.took_ms === ms),
    pages = pagesOf(run),
    right = mine.find((r) => r.right)?.right;
  return {
    runs: mine.map((r) => r.took_ms),
    seconds: Math.round(ms / 10) / 100,
    pages: pages.length,
    right: right?.[0],
    page_ms: Math.round((ms / pages.length) * 10) / 10,
    processor_s: middle(mine.map((r) => r.processor_s)),
    memory_mb: middle(mine.map((r) => r.memory_mb)),
    at_once: run.at_once_seen,
    obeys_robots: run.obeys_robots,
    ended_with: run.code,
    log: pages,
  };
};
const crawlers = Object.entries(WHO)
  .filter(([name]) => runs.some((r) => r.name === name))
  .map(([name, [title, version, made_by, hands_over]]) => ({
    id: name,
    name: title,
    version,
    made_by,
    hands_over,
    browser: name === "crawl4ai",
    as_it_comes: told(name, 0),
    at_16: told(name, 16),
  }))
  .sort((a, b) => a.as_it_comes.seconds - b.as_it_comes.seconds);
const profiles = new Set(runs.map((r) => JSON.stringify(r.answer_ms ?? 50)));
if (profiles.size !== 1) throw new Error("use one file of rows for each set of delays");
const answer_ms = runs[0].answer_ms ?? 50,
  timing = Array.isArray(answer_ms) ? `The site cycles through ${answer_ms.length} delays by page` : `Every answer takes ${answer_ms} ms`,
  of = runs.find((r) => r.right)?.right[1],
  machine = `${cpus()[0].model.trim()}, three processors for the crawler and one for the website`;
writeFileSync(
  out,
  JSON.stringify({ at: new Date().toISOString().slice(0, 10), site: "the documentation of Python 3.15.0", answer_ms, with_a_sentence: of, machine, crawlers }),
);
console.log(
  `| Crawler | Version | Hands over | Seconds | Pages | Right of ${of} | Processor | Memory | At once | Seconds with 16 at once | robots.txt |\n|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|`,
);
for (const { name, version, hands_over, as_it_comes: a, at_16: b } of crawlers)
  console.log(
    `| ${name} | ${version} | ${hands_over} | ${a.seconds} | ${a.pages} | ${a.right ?? ""} | ${a.processor_s} s | ${a.memory_mb} MB | ${a.at_once} | ${b?.seconds ?? ""} | ${a.obeys_robots ? "kept" : "not kept"} |${a.ended_with ? ` ended with ${a.ended_with}` : ""}`,
  );
console.log(`\n${machine}. ${timing}. The middle of ${Math.max(...crawlers.map((c) => c.as_it_comes.runs.length))} runs.`);
