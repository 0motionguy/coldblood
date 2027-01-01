// Puts the answers of all readers together: how many of the 511 pages each read right (F1 of 0.8 or more by the benchmark's own formula), and how long each took.
//   node bench/race/count.mjs <folder of the benchmark> <folder with the answers>      -> a table, and race.json beside the answers
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pagesOf, score } from "../wcxb-count.mjs";

const [folder, out] = process.argv.slice(2),
  read = (f) => JSON.parse(readFileSync(join(out, f), "utf8")),
  pages = pagesOf(folder),
  mean = (a) => a.reduce((n, x) => n + x, 0) / a.length;
/** Which pages were right, a sign for four of them. */
const packed = (right) =>
  right
    .map(Number)
    .join("")
    .match(/.{1,4}/g)
    .map((x) => parseInt(x.padEnd(4, "0"), 2).toString(16))
    .join("");
const readers = readdirSync(out)
  .filter((f) => /^answers-.*\.json$/.test(f))
  .map((f) => {
    const name = f.slice(8, -5),
      answers = read(f),
      { ms, broke, ...facts } = read(`times-${name}.json`),
      s = pages.map((p) => score(answers[p.id] ?? "", p.content)),
      right = s.map((x) => x[0] >= 0.8),
      took = pages.map((p) => ms[p.id]),
      twelve = `twelve-${name}.json`;
    return {
      name,
      ...facts,
      right: right.filter(Boolean).length,
      f1: +mean(s.map((x) => x[0])).toFixed(4),
      precision: +mean(s.map((x) => x[1])).toFixed(4),
      kept: +mean(s.map((x) => x[2])).toFixed(4),
      seconds: +(took.reduce((a, b) => a + b, 0) / 1000).toFixed(2),
      broke: broke.length,
      second: existsSync(join(out, twelve)) ? read(twelve).second : undefined, // (of the twelve pages a second)
      bits: packed(right),
      took,
    };
  })
  .sort((a, b) => b.right - a.right || a.seconds - b.seconds);
writeFileSync(join(out, "race.json"), JSON.stringify({ pages: pages.length, readers }));
console.log(
  "| Reader | Version | Right of 511 | F1 | Precision | Words kept | Seconds | Twelve pages, a second |\n|---|---|---:|---:|---:|---:|---:|---:|",
);
for (const r of readers)
  console.log(
    `| ${r.name} | ${r.version} | ${r.right} | ${r.f1.toFixed(3)} | ${r.precision.toFixed(3)} | ${r.kept.toFixed(3)} | ${r.seconds} | ${r.second ?? ""} |`,
  );
console.log(`\n${[...new Set(readers.map((r) => r.machine))].join(" and ")}`);
