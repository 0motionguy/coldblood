// Puts a finished race on the page.   node bench/race/lanes.mjs <address of the run> <race.json> [more of them]      -> site/sample/race.json
// race.json hangs at the foot of every run of the workflow "race"; a hosted reader stands in a file of its own. Which readers the page shows is said here, all of them stand in bench/README.md.
import { readFileSync, writeFileSync } from "node:fs";

const [run, ...files] = process.argv.slice(2),
  F = new URL("../../site/sample/race.json", import.meta.url),
  of = new Map(files.flatMap((f) => JSON.parse(readFileSync(f, "utf8")).readers).map((r) => [r.name, r]));
// the name people know, its tool, its logo (site/icons.json)
const SHOWN = [
  ["coldblood-sharp", "Coldblood", "", "blood", "--sharp"],
  ["bleedability", "bleedability", "Readability in Blood", "blood"],
  ["defuddle", "Obsidian", "Defuddle", "obsidian"],
  ["trafilatura", "trafilatura", "used by Hugging Face", "python"],
  ["readability", "Firefox", "Readability", "firefox"],
  ["firecrawl-blood", "Firecrawl", "firecrawl-blood", "firecrawl"],
  ["jina", "Jina AI", "Reader, a cloud", "jina"],
  ["crawl4ai", "Crawl4AI", "", "python"],
  ["docling", "IBM", "Docling", "ibm"],
  ["markitdown", "Microsoft", "MarkItDown", "microsoft"],
  ["langchain", "LangChain", "Html2Text", "langchain"],
  ["beautifulsoup", "Beautiful Soup", "", "python"],
];
// those written in Blood: how many of them come in before the first that is not
const BLOOD = /^(?:coldblood|bloodstream|firecrawl-blood|bleedability)$/,
  quick = [...of.values()].filter((r) => r.name !== "coldblood-sharp" && r.name !== "jina").sort((a, b) => a.seconds - b.seconds);
const lanes = SHOWN.filter(([id]) => of.has(id)).map(([id, name, tool, icon, call]) => ({ id, name, tool, icon, call, r: of.get(id) })),
  [ours, ...others] = lanes;
others.sort((a, b) => b.r.right - a.r.right || a.r.seconds - b.r.seconds);
const named = (is) => [...of.values()].filter((r) => !r.name.startsWith("coldblood") && is(r)).map((r) => SHOWN.find(([id]) => id === r.name)?.[1] ?? r.name);
const old = JSON.parse(readFileSync(F, "utf8")),
  all = [ours, ...others],
  plain = of.get("coldblood"),
  months = "January February March April May June July August September October November December".split(" "),
  d = new Date(ours.r.at);
if (all.some(({ r }) => r.took.length !== old.pages.length)) throw new Error("another number of pages");
writeFileSync(
  F,
  JSON.stringify({
    at: `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
    run,
    machine: ours.r.machine,
    lanes: all.map(({ name, tool, icon, call, r }, i) => ({
      name,
      tool,
      icon,
      ...(call ? { call } : {}),
      right: r.right,
      seconds: r.seconds,
      second: r.second,
      ...(i ? {} : { plain: [plain.right, plain.seconds, plain.second] }),
    })),
    ran: new Set([...of.keys()].map((n) => n.replace(/-sharp$/, ""))).size, // (ours stands in the table twice, with and without --sharp)
    // who is quicker: over the 511 pages than the lane that is shown, and on the twelve than we are as we come (within 3 per cent is level)
    blooded: quick.findIndex((r) => !BLOOD.test(r.name)),
    quicker: named((r) => r.seconds < ours.r.seconds),
    faster: named((r) => r.second > plain.second * 1.03),
    level: named((r) => Math.abs(r.second / plain.second - 1) <= 0.03),
    pages: old.pages,
    show: old.show,
    readers: all.map(({ r }) => r.bits),
    took: all.map(({ r }) => r.took),
  }),
);
console.log(all.map(({ name, tool, r }) => `${name}${tool && ` ${tool}`} ${r.right} in ${r.seconds} s`).join(", "));
