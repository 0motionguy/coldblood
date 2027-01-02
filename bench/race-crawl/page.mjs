// Puts a finished race of the crawlers on the page.   node bench/race-crawl/page.mjs <address of the run> <race-crawl.json>   -> site/sample/race-site.json
// race-crawl.json hangs at the foot of every run of the workflow "race of the crawlers". Each crawler as it comes, with the millisecond at which each page was there.
import { readFileSync, writeFileSync } from "node:fs";

const [run, file] = process.argv.slice(2),
  race = JSON.parse(readFileSync(file, "utf8")),
  of = new Map(race.crawlers.map((c) => [c.id, c]));
// the name people know, what it was told, its language as a logo (site/icons.json)
const SHOWN = [
  ["coldblood", "Coldblood", "crawl", "blood"],
  ["firecrawl-blood", "Firecrawl", "fcb crawl", "firecrawl"],
  ["scrapy-html2text", "Scrapy", "with html2text", "scrapy"],
  ["crawl4ai-http", "Crawl4AI", "without a browser", "python"],
  ["crawl4ai", "Crawl4AI", "with its browser", "python"],
  ["spider", "Spider", "HTML", "rust"],
  ["katana", "Katana", "HTML", "go"],
  ["scrapy", "Scrapy", "HTML", "scrapy"],
  ["colly", "Colly", "HTML", "go"],
  ["wget", "wget", "HTML", "gnu"],
  ["crawlee", "Crawlee", "HTML", "javascript"],
];
const [ours, ...others] = SHOWN.map(([id, name, tool, icon]) => {
  const { hands_over, as_it_comes: a, at_16 } = of.get(id);
  return { id, name, tool, icon, text: hands_over !== "HTML", seconds: a.seconds, once: a.at_once, at16: at_16?.seconds, keeps: a.obeys_robots, log: a.log };
});
others.sort((a, b) => b.text - a.text || a.seconds - b.seconds); // (those that bring clean text first)
const all = [ours, ...others],
  open = new Set(all.filter((l) => l.keeps).flatMap((l) => l.log.map(([, path]) => path))), // (the one that robots.txt closes is no part of the race)
  pages = ours.log.map(([, path]) => path).filter((path) => open.has(path)), // (the pages links lead to, in the order in which they came to us)
  known = new Map(pages.map((p, i) => [p, i])),
  months = "January February March April May June July August September October November December".split(" "),
  [y, m, d] = race.at.split("-").map(Number);
writeFileSync(
  new URL("../../site/sample/race-site.json", import.meta.url),
  JSON.stringify({
    at: `${d} ${months[m - 1]} ${y}`,
    run,
    machine: race.machine,
    crawlers: new Set(all.map((l) => l.name)).size,
    pages: pages.map((p) => p.replace(/^\/3\//, "").replace(/\.html$|\/$/, "") || "the front page"),
    lanes: all.map(({ log: _, keeps: __, ...lane }) => lane),
    came: all.map(({ log }) => log.filter(([, p]) => known.has(p)).map(([ms, p]) => [known.get(p), ms])),
  }),
);
console.log(all.map((l) => `${l.name}, ${l.tool}: ${l.log.filter(([, p]) => known.has(p)).length} pages in ${l.seconds} s`).join("\n"));
