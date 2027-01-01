// What README.md says first, out of the races themselves.   node bench/glance.mjs   writes what stands there between <!-- glance --> and <!-- /glance -->
// The web pages come from site/sample/race.json, the website from race-site.json, the tech stacks from race-stack.json, the PDFs from README's own table further down. Run it after any of them has changed.
import { readFileSync, writeFileSync } from "node:fs";

const at = (f) => new URL(`../${f}`, import.meta.url),
  data = (f) => JSON.parse(readFileSync(at(`site/sample/${f}.json`), "utf8")),
  readme = readFileSync(at("README.md"), "utf8"),
  race = data("race"),
  site = data("race-site"),
  stack = data("race-stack"),
  s = (x) => `${x < 0.995 ? x.toFixed(2) : x < 9.95 ? (x + 1e-9).toFixed(1) : Math.round(x)}\u00a0s`, // (4.85 is a little less than that in a computer)
  reader = (name) => race.lanes.find((l) => l.name === name),
  crawler = (id) => site.lanes.find((l) => l.id === id),
  named = (id) => stack.lanes.find((l) => l.id === id).right,
  pdfs = readme.slice(readme.indexOf("| Reader | 236 pages with text")),
  pdf = (name) => {
    const row = pdfs.match(new RegExp(`^\\| \\**${name}[^|]*\\| ([\\d.]+) \\| [\\d.]+ \\| ([^|]+) \\|$`, "m"));
    if (!row) throw new Error(`README has no PDF row for ${name}`);
    return [row[1], row[2].trim().replace(" ", "\u00a0")]; // (a number and its unit stay in one line)
  },
  words = "none one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" "),
  us = race.lanes[0],
  second = us.plain[2],
  others = ["bleedability", "Obsidian", "trafilatura", "Firefox", "Firecrawl"].map(reader),
  called = { Obsidian: "Defuddle", Firefox: "Readability (Firefox)" },
  tree = "https://github.com/0motionguy/coldblood/tree/main/bench";

const said = `<!-- glance -->
## At a glance

<a href="https://coldblood.dev/#race"><picture><source media="(max-width: 600px)" srcset="site/race-phone.svg"><img src="site/race.svg" alt="A moving picture: nine crawlers in eleven setups fetch the same website in real time. Coldblood has all ${site.pages.length} pages as clean text after ${s(crawler("coldblood").seconds)}"></picture></a>

| The same work, in the same run | Coldblood | The others |
|---|---|---|
| 511 web pages: [how many it gets right](${tree}#reading-right-wcxb) | **${us.right}** (\`--sharp\`) | ${others.map((l) => `${called[l.name] ?? l.name} ${l.right}`).join(" · ")} |
| Time for all 511, \`--sharp\` | **${s(us.seconds)}** | ${others.map((l) => `${called[l.name] ?? l.name} ${s(l.seconds)}`).join(" · ")} |
| [A website of ${site.pages.length} pages](${tree}#bringing-a-whole-website-home), crawled into clean text | **${s(crawler("coldblood").seconds)}** | Firecrawl ${s(crawler("firecrawl-blood").seconds)} · Scrapy with html2text ${s(crawler("scrapy-html2text").seconds)} · Crawl4AI ${s(crawler("crawl4ai-http").seconds)} |
| [What ${stack.sites} websites are built with](${tree}#what-a-website-is-built-with) | **${named("coldblood")} products** | httpx ${named("httpx")} · webanalyze ${named("webanalyze")} · WhatWeb ${named("whatweb")} |
| [One PDF page](${tree}#reading-pdfs-olmocr-bench), from a set we never looked at | **${pdf("Coldblood")[1]}**, ${pdf("Coldblood")[0]} % right | MinerU ${pdf("MinerU")[1]}, ${pdf("MinerU")[0]} % · Marker ${pdf("Marker")[1]}, ${pdf("Marker")[0]} % · Docling ${pdf("Docling")[1]}, ${pdf("Docling")[0]} % |

**Where others are ahead:** bloodstream is faster but gets fewer pages right. Firecrawl needs ${s(reader("Firecrawl").seconds)} for the 511 pages and gets ${us.right - reader("Firecrawl").right} fewer of them right; with up to 16 requests at once, as many as Coldblood sends by default, it also crawls the website faster (${s(crawler("firecrawl-blood").at16)} against ${s(crawler("coldblood").at16)}). Spider has the website after ${s(crawler("spider").seconds)}, but as raw HTML. MinerU reads PDFs better. [coldblood.dev](https://coldblood.dev/#race) replays three of these races, page by page.

## Why Blood

[Blood](https://blood-lang.org) is a young language that compiles to machine code and to WebAssembly. For a scraper that pays off twice:

- **It is fast.** One core turns ${Math.round(second)} web pages of 155 KB into Markdown every second, ${Math.round(us.second)} with \`--sharp\` (twelve pages, the best time of each). On the same core and the same pages Beautiful Soup does ${Math.round(reader("Beautiful Soup").second)}, Microsoft's MarkItDown ${Math.round(reader("Microsoft").second)} and Firefox's Readability ${Math.round(reader("Firefox").second)}. The ${words[race.blooded]} fastest of the ${words[race.ran]} readers in the race, bloodstream, firecrawl-blood, Coldblood and bleedability, are all written in Blood.
- **It is sealed.** A scraper feeds on pages from strangers. Each of the nine engines is a WebAssembly file that asks its host for nothing: no files, no network, no clock. A hostile page can garble its own text, and that is all it can reach. \`npx coldblood proof\` prints the empty list.

Blood reads the pages, PDFs, scans and Office files, identifies the technologies and talks to your agent. TypeScript makes the requests, drives the browser and writes the files. That is all there is: no dependencies, no Python, no service.
<!-- /glance -->`;
const block = /<!-- glance -->[^]*?<!-- \/glance -->/,
  ours = us.plain[1],
  times = (name) => {
    const n = Math.floor(reader(name).seconds / ours);
    return words[n] ?? String(n);
  },
  line = `<!-- speed -->\n\n**511 real web pages in ${s(ours)}, on one core**, and ${us.plain[0]} of them read right. That is ${times("Beautiful Soup")} times as fast as Beautiful Soup, ${times("Microsoft")} times as fast as Microsoft's MarkItDown and ${times("Firefox")} times as fast as Firefox's Readability, [all in the same public run](${race.run}). In that run only firecrawl-blood and bloodstream are faster, and both get fewer pages right. All three are written in [Blood](https://blood-lang.org).\n\n<!-- /speed -->`, // (the marks on lines of their own, else the stars stay stars)
  first = /<!-- speed -->[^]*?<!-- \/speed -->/;
if (race.quicker.join() !== "Firecrawl,bloodstream" || reader("Firecrawl").seconds > ours) throw new Error("the first line does not know who is faster now");
for (const place of [block, first]) if (!place.test(readme)) throw new Error("README.md has no place for it: <!-- glance --><!-- /glance --> and <!-- speed --><!-- /speed -->");
writeFileSync(at("README.md"), readme.replace(block, () => said).replace(first, () => line));
console.log(line);
console.log(said);
