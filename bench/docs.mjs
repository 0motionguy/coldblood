// The crawl that the page plays back: docs.python.org itself, over the real line, 400 pages.   npm run build, then   node bench/docs.mjs <takes> <crawl.json>   -> site/sample/crawl.json
// The middle one of the takes is written. Every take asks somebody's server for 400 pages, so let it be few of them.
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const [takes = "3", out = "crawl.json", from = new URL("../dist/index.js", import.meta.url).href] = process.argv.slice(2),
  { crawl } = await import(/^\w+:\/\//.test(from) ? from : pathToFileURL(from).href),
  // (a page's name: what follows /3/, without its ending)
  name = (url) => new URL(url).pathname.replace(/^\/3\/?/, "").replace(/(?:\/index)?\.html$|\/$/, "") || "docs.python.org";

async function take() {
  const began = performance.now(),
    came = [],
    { pages } = await crawl("https://docs.python.org/3/", {
      include: ["/3/"],
      max: 400,
      onPage: () => came.push(Math.round(performance.now() - began)),
    }),
    took = Math.round(performance.now() - began),
    first = new Map(), // which page named an address first
    links = new Set();
  for (const [i, p] of pages.entries())
    for (const { url } of p.links) {
      const at = url.replace(/#.*/, "");
      links.add(at);
      if (at.startsWith("https://docs.python.org/3/") && !first.has(name(at))) first.set(name(at), i);
    }
  return {
    start: "docs.python.org/3/",
    at: new Date().toISOString().slice(0, 10),
    took,
    links: links.size,
    letters: pages.reduce((n, p) => n + p.markdown.length, 0),
    atOnce: 16,
    pages: pages.map((p, i) => {
      const by = first.get(name(p.url)) ?? 0;
      return [name(p.url), i ? (by < i ? by : 0) : -1, came[i], p.markdown.length];
    }),
  };
}

const all = [];
for (let i = 0; i < Number(takes); i++) {
  all.push(await take());
  const { pages, took, links } = all.at(-1);
  console.log(`${pages.length} pages, ${links} links, ${(took / 1000).toFixed(2)} s`);
  await new Promise((done) => setTimeout(done, 3000));
}
all.sort((a, b) => a.took - b.took);
writeFileSync(out, JSON.stringify(all[all.length >> 1]));
