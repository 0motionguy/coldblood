// Readers on the test pages of the public benchmark WCXB, by its own formula (words in common, F1).
//   git clone https://github.com/Murrough-Foley/web-content-extraction-benchmark && npm run build
//   node bench/wcxb.mjs <that folder> [name=answers.json ...]
// Coldblood reads the pages here. Any other reader hands in its answers as a file: { "<id of the page>": "<its text>" }.
import { readFileSync } from "node:fs";
import { readPage } from "../dist/index.js";
import { pagesOf, score } from "./wcxb-count.mjs";

const [folder, ...others] = process.argv.slice(2),
  pages = pagesOf(folder);
const say = (name, answers) => {
  const s = pages.map((p) => score(answers[p.id] ?? "", p.content)),
    mean = (i) => (s.reduce((n, x) => n + x[i], 0) / s.length).toFixed(3);
  console.log(`${name.padEnd(24)} ${mean(0)}      ${mean(1)}       ${mean(2)}         ${s.filter((x) => x[0] >= 0.8).length}`);
};

console.log(`${`${pages.length} pages`.padEnd(24)} F1         precision   words kept    right (F1 of 0.8 or more)`);
say("coldblood", Object.fromEntries(pages.map((p) => [p.id, readPage(p.html(), p.url).markdown])));
say("coldblood, sharp", Object.fromEntries(pages.map((p) => [p.id, readPage(p.html(), p.url, { sharp: true }).markdown])));
for (const o of others) say(o.slice(0, o.indexOf("=")), JSON.parse(readFileSync(o.slice(o.indexOf("=") + 1), "utf8")));
