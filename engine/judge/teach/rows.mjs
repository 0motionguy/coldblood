// The marked pages of WCXB as rows of numbers, measured by the judge's own engine:
//   node engine/judge/teach/rows.mjs <web-content-extraction-benchmark> <folder for the rows>
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { readPage } from "../../../src/index.ts";
import { factsOf, traitsOf } from "../../../src/judge.ts";

const [, , WCXB, OUT] = process.argv,
  WIDE = 73;
const bare = (md) =>
  md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#>*_`|~]+/g, " ");
const wordsOf = (t) => t.toLowerCase().match(/[\p{L}\p{N}_\p{M}]+/gu) ?? [];
/** How much of a block stands in the content, by its runs of three words; a short one has to stand there as a whole. */
function truth(blocks, content) {
  const grams = new Set(),
    whole = ` ${content.join(" ")} `;
  for (let i = 0; i + 2 < content.length; i++) grams.add(content.slice(i, i + 3).join(" "));
  return blocks.map((ws) => {
    if (!ws.length) return 1;
    if (ws.length < 5) return whole.includes(` ${ws.join(" ")} `) ? 1 : 0;
    let hit = 0;
    for (let i = 0; i + 2 < ws.length; i++) if (grams.has(ws.slice(i, i + 3).join(" "))) hit++;
    return Math.round((hit / (ws.length - 2)) * 100) / 100;
  });
}
for (const split of ["dev", "test"]) {
  const pages = [],
    rows = [],
    at = `${WCXB}/${split}`;
  for (const f of readdirSync(`${at}/ground-truth`)
    .filter((x) => x.endsWith(".json"))
    .sort()) {
    const id = f.slice(0, -5),
      marked = JSON.parse(readFileSync(`${at}/ground-truth/${f}`, "utf8")),
      html = gunzipSync(readFileSync(`${at}/html/${id}.html.gz`)).toString("utf8");
    const page = readPage(html, marked.url || "https://example.com/"),
      { rows: r, blocks } = traitsOf(page.markdown, page.title, factsOf(page, html.length)),
      bytes = Buffer.from(page.markdown);
    const words = Array.from({ length: blocks }, (_, i) =>
        wordsOf(bare(bytes.subarray(r[i * WIDE + 70], r[i * WIDE + 71]).toString("utf8"))),
      ),
      content = wordsOf(marked.ground_truth?.main_content ?? "");
    const no = new Map(),
      num = (w) => no.get(w) ?? (no.set(w, no.size), no.size - 1);
    rows.push(Buffer.from(Float32Array.from(r).buffer));
    pages.push({
      id,
      n: blocks,
      label: truth(words, content),
      words: words.map((w) => w.length),
      w: words.map((ws) => ws.map(num)),
      t: content.map(num),
    });
  }
  writeFileSync(`${OUT}/${split}.f32`, Buffer.concat(rows));
  writeFileSync(`${OUT}/${split}.json`, JSON.stringify(pages));
  console.log(`${split}: ${pages.length} pages, ${pages.reduce((n, p) => n + p.n, 0)} blocks`);
}
