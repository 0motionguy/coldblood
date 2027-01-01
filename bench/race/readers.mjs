// One reader over the 511 test pages of WCXB: all in memory first, then one page after the other, called the way its own README shows it.
//   node bench/race/readers.mjs <reader> <folder of the benchmark> <folder for the answers>      -> answers-<reader>.json, times-<reader>.json
//   node bench/race/readers.mjs <reader> twelve <folder for the answers>                         the twelve pages of the page's own speed test, the best time of each counts
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { cpus } from "node:os";
import { join } from "node:path";
import { pagesOf } from "../wcxb-count.mjs";

const need = createRequire(import.meta.url),
  versionOf = (name) => JSON.parse(readFileSync(new URL(`node_modules/${name}/package.json`, import.meta.url), "utf8")).version,
  own = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;
const READERS = {
  coldblood: async () => {
    const { readPage } = await import("../../dist/index.js");
    return [own, (html, url) => readPage(html, url).markdown];
  },
  "coldblood-sharp": async () => {
    const { readPage } = await import("../../dist/index.js");
    return [own, (html, url) => readPage(html, url, { sharp: true }).markdown];
  },
  // README: htmlToMarkdown(html, { minimal: true, origin })
  bloodstream: async () => {
    const { htmlToMarkdown } = await import("bloodstream");
    return [versionOf("bloodstream"), (html, origin) => htmlToMarkdown(html, { minimal: true, origin })];
  },
  bleedability: async () => {
    const { load } = await import("bleedability"),
      { convert } = await load();
    return [versionOf("bleedability"), (html, url) => convert(html, "markdown", { url })];
  },
  // README, Node: Defuddle(document, url, { markdown: true })
  defuddle: async () => {
    const { Defuddle } = await import("defuddle/node"),
      { parseHTML } = await import("linkedom");
    return [
      versionOf("defuddle"),
      async (html, url) => (await Defuddle(parseHTML(html).document, url, { markdown: true, useAsync: false })).content ?? "",
    ];
  },
  // The reader of Firefox, with Turndown for the Markdown; where it finds no article the whole page goes through Turndown, as most programs do it
  readability: async () => {
    const { Readability } = await import("@mozilla/readability"),
      { JSDOM } = need("jsdom"),
      Turndown = need("turndown"),
      { gfm } = need("turndown-plugin-gfm");
    const t = new Turndown({ headingStyle: "atx" });
    t.use(gfm);
    t.remove(["script", "style", "noscript"]);
    return [
      versionOf("@mozilla/readability"),
      (html, url) => {
        const d = new JSDOM(html, { url }),
          article = new Readability(d.window.document.cloneNode(true)).parse(),
          md = t.turndown(article?.content || d.window.document.body?.innerHTML || "");
        d.window.close();
        return md;
      },
    ];
  },
  // `fcb serve` keeps running, so no start of a program counts; the pages come from a small server beside it. FCB=<the program>
  "firecrawl-blood": async (pages) => {
    const of = new Map(pages.map((p) => [`/${p.id}.html`, Buffer.from(p.html)]));
    http
      .createServer((q, r) => {
        const b = of.get(q.url);
        if (b) r.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-length": b.length }).end(b);
        else r.writeHead(404).end();
      })
      .listen(8080, "127.0.0.1");
    const child = spawn(process.env.FCB, ["serve", "--port", "3002", "--allow-private"], {
      env: { ...process.env, FIRECRAWL_CLOUD: "off" },
      stdio: "ignore",
    });
    process.on("exit", () => child.kill());
    const ask = async (id) => {
      const r = await fetch("http://127.0.0.1:3002/v2/scrape", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: `http://127.0.0.1:8080/${id}.html`, formats: ["markdown"] }),
      });
      return (await r.json()).data?.markdown ?? "";
    };
    for (let i = 0; i < 60; i++)
      try {
        await ask(pages[0].id);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    return [process.env.FCB_VERSION ?? "", (_, __, id) => ask(id)];
  },
  // https://jina.ai/reader: the page's own HTML is sent along. A cloud: the time holds the way there and back. Without a key twenty pages a minute
  jina: async () => [
    "r.jina.ai",
    async (html, url) => {
      for (let i = 0; i < 4; i++) {
        const r = await fetch("https://r.jina.ai/", {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json", "x-return-format": "markdown" },
          body: JSON.stringify({ url, html }),
          signal: AbortSignal.timeout(60_000),
        });
        if (r.ok) return (await r.json()).data?.content ?? "";
        if (r.status !== 429 && r.status < 500) return "";
        await new Promise((f) => setTimeout(f, 30_000));
      }
      return "";
    },
  ],
};

const [name, folder, out = "."] = process.argv.slice(2),
  twelve = folder === "twelve",
  cloud = name === "jina",
  pages = twelve
    ? JSON.parse(readFileSync(new URL("../../site/sample/pages.json", import.meta.url), "utf8")).map((html, i) => ({
        id: String(i),
        url: "https://page.example/",
        html,
      }))
    : pagesOf(folder).map((p) => ({ ...p, html: p.html() })),
  [version, read] = await READERS[name](pages),
  facts = { reader: name, version, node: process.version, machine: cpus()[0]?.model, at: new Date().toISOString() };
mkdirSync(out, { recursive: true });
if (twelve) {
  const best = Array(pages.length).fill(Infinity),
    until = performance.now() + 20_000;
  for (let round = 0; round < 3 || (round < 40 && performance.now() < until); round++)
    for (const [i, p] of pages.entries()) {
      const t = performance.now();
      await read(p.html, p.url, p.id);
      best[i] = Math.min(best[i], performance.now() - t);
    }
  const second = (1000 * pages.length) / best.reduce((a, b) => a + b, 0);
  writeFileSync(
    join(out, `twelve-${name}.json`),
    JSON.stringify({ ...facts, second: +second.toFixed(2), best: best.map((x) => +x.toFixed(2)) }),
  );
  console.log(name.padEnd(18), version.padEnd(12), second.toFixed(1), "of the twelve pages a second");
  process.exit(0);
}
for (const p of pages.slice(0, cloud ? 0 : 5)) await read(p.html, p.url, p.id); // (warm)
const answers = {},
  ms = {},
  broke = [];
for (const p of pages) {
  const t = performance.now();
  try {
    answers[p.id] = String((await read(p.html, p.url, p.id)) ?? "");
  } catch (e) {
    answers[p.id] = ""; // it broke on this one: the time counts, the answer is empty
    broke.push(`${p.id}: ${e.message}`.slice(0, 160));
  }
  ms[p.id] = +(performance.now() - t).toFixed(2);
  if (cloud) await new Promise((r) => setTimeout(r, Math.max(0, 3_050 - ms[p.id])));
  else await new Promise((r) => setImmediate(r)); // (outside the clock: jsdom gives a page's memory back only when the loop turns)
}
const all = Object.values(ms).sort((a, b) => a - b),
  took = all.reduce((a, b) => a + b, 0);
writeFileSync(join(out, `answers-${name}.json`), JSON.stringify(answers));
writeFileSync(join(out, `times-${name}.json`), JSON.stringify({ ...facts, broke, ms }));
console.log(
  name.padEnd(18),
  version.padEnd(12),
  `${pages.length} pages in ${(took / 1000).toFixed(1)} s, middle ${all[all.length >> 1]} ms, slowest ${all.at(-1)} ms, broke on ${broke.length}`,
  broke[0] ?? "",
);
process.exit(0);
