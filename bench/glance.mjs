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

[![A moving picture: nine crawlers, run in eleven ways, bring the same website home at true speed. Coldblood has all ${site.pages.length} pages as clean text after ${s(crawler("coldblood").seconds)}](site/race.svg)](https://coldblood.dev/#race)

| The same work, in the same run | Coldblood | The others |
|---|---|---|
| 511 web pages: [how many it reads right](${tree}#reading-right-wcxb) | **${us.right}** (\`--sharp\`) | ${others.map((l) => `${called[l.name] ?? l.name} ${l.right}`).join(" · ")} |
| and all 511 take | **${s(us.seconds)}** | ${others.map((l) => `${called[l.name] ?? l.name} ${s(l.seconds)}`).join(" · ")} |
| [A website of ${site.pages.length} pages](${tree}#bringing-a-whole-website-home), home as clean text | **${s(crawler("coldblood").seconds)}** | Firecrawl ${s(crawler("firecrawl-blood").seconds)} · Scrapy with html2text ${s(crawler("scrapy-html2text").seconds)} · Crawl4AI ${s(crawler("crawl4ai-http").seconds)} |
| [What ${stack.sites} websites are built with](${tree}#what-a-website-is-built-with) | **${named("coldblood")} products** | httpx ${named("httpx")} · webanalyze ${named("webanalyze")} · WhatWeb ${named("whatweb")} |
| [A PDF page](${tree}#reading-pdfs-olmocr-bench) nobody here had seen | **${pdf("Coldblood")[1]}**, ${pdf("Coldblood")[0]} % right | MinerU ${pdf("MinerU")[1]}, ${pdf("MinerU")[0]} % · Marker ${pdf("Marker")[1]}, ${pdf("Marker")[0]} % · Docling ${pdf("Docling")[1]}, ${pdf("Docling")[0]} % |

Where somebody else is ahead: bloodstream reads faster and loses more, Firecrawl takes ${s(reader("Firecrawl").seconds)} for the 511 pages and reads ${us.right - reader("Firecrawl").right} fewer of them right, and is quicker on the website at 16 requests at once (${s(crawler("firecrawl-blood").at16)} against ${s(crawler("coldblood").at16)}), Spider has the website after ${s(crawler("spider").seconds)} but as raw HTML, MinerU reads PDFs better. [coldblood.dev](https://coldblood.dev/#race) plays three of these races back, page by page.

## Why Blood

[Blood](https://blood-lang.org) is a young language that compiles to machine code and to WebAssembly. Two things come out of that here:

- **It is fast.** One core turns ${Math.round(second)} web pages of 155 KB into Markdown in a second, ${Math.round(us.second)} with \`--sharp\`. On the same core and the same pages Beautiful Soup does ${Math.round(reader("Beautiful Soup").second)}, Microsoft's MarkItDown ${Math.round(reader("Microsoft").second)} and Firefox's Readability ${Math.round(reader("Firefox").second)}. The ${words[race.blooded]} quickest of the ${words[race.ran]} readers in the race are all written in Blood.
- **It is sealed.** Whoever reads a stranger's page reads a stranger's bytes. Each of the nine engines is a WebAssembly file that asks its host for nothing: no file, no network, no clock. A hostile page can spoil its own text, and that is all it can reach. \`npx coldblood proof\` prints the empty list.

Blood reads the pages, the PDFs, the scans and the Office files, finds the technologies and speaks with your agent. TypeScript asks the network, steers the browser and writes the files. There is nothing else: no dependency, no Python, no service.
<!-- /glance -->`;
const block = /<!-- glance -->[^]*?<!-- \/glance -->/,
  times = (name) => words[Math.floor(second / reader(name).second)] ?? String(Math.floor(second / reader(name).second)),
  line = `<!-- speed -->\n\n**${Math.round(second)} web pages a second on one core**: more than ${times("Beautiful Soup")} times as many as Beautiful Soup, ${times("Microsoft")} times as many as Microsoft's MarkItDown, ${times("Firefox")} times as many as Firefox's Readability, [in the same run](${race.run}). It is written in Blood.\n\n<!-- /speed -->`, // (the marks on lines of their own, else the stars stay stars)
  first = /<!-- speed -->[^]*?<!-- \/speed -->/;
for (const place of [block, first]) if (!place.test(readme)) throw new Error("README.md has no place for it: <!-- glance --><!-- /glance --> and <!-- speed --><!-- /speed -->");
writeFileSync(at("README.md"), readme.replace(block, () => said).replace(first, () => line));
console.log(line);
console.log(said);
