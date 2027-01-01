// Puts a finished race on the page.   node bench/race/lanes.mjs <address of the run> <race.json> [more of them]      -> site/sample/race.json
// race.json hangs at the foot of every run of the workflow "race"; a hosted reader stands in a file of its own. Which readers the page shows is said here, all of them stand in bench/README.md.
import { readFileSync, writeFileSync } from "node:fs";

const [run, ...files] = process.argv.slice(2),
  F = new URL("../../site/sample/race.json", import.meta.url),
  of = new Map(files.flatMap((f) => JSON.parse(readFileSync(f, "utf8")).readers).map((r) => [r.name, r]));
// name on the page, who stands behind it, its logo (site/icons.json)
const SHOWN = [
  ["coldblood-sharp", "Coldblood", "Blood", "blood", "--sharp"],
  ["bleedability", "bleedability", "Blood", "blood"],
  ["defuddle", "Defuddle", "Obsidian’s clipper", "obsidian"],
  ["trafilatura", "trafilatura", "FineWeb’s reader", "huggingface"],
  ["readability", "Readability", "Firefox’s reader", "firefox"],
  ["firecrawl-blood", "firecrawl-blood", "Firecrawl", "firecrawl"],
  ["jina", "Jina Reader", "Jina AI, a cloud", "jina"],
  ["crawl4ai", "Crawl4AI", "Python", "python"],
  ["docling", "Docling", "IBM", "ibm"],
  ["markitdown", "MarkItDown", "Microsoft", "microsoft"],
  ["langchain", "Html2Text", "LangChain", "langchain"],
  ["beautifulsoup", "Beautiful Soup", "Python", "python"],
];
const lanes = SHOWN.filter(([id]) => of.has(id)).map(([id, name, who, icon, call]) => ({ id, name, who, icon, call, r: of.get(id) })),
  [ours, ...others] = lanes;
others.sort((a, b) => b.r.right - a.r.right || a.r.seconds - b.r.seconds);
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
    lanes: all.map(({ name, who, icon, call, r }, i) => ({
      name,
      who,
      icon,
      ...(call ? { call } : {}),
      right: r.right,
      seconds: r.seconds,
      second: r.second,
      ...(i ? {} : { plain: [plain.right, plain.seconds, plain.second] }),
    })),
    pages: old.pages,
    show: old.show,
    readers: all.map(({ r }) => r.bits),
    took: all.map(({ r }) => r.took),
  }),
);
console.log(all.map(({ name, r }) => `${name} ${r.right} in ${r.seconds} s`).join(", "));
