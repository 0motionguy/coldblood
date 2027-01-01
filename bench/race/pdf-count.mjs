// The readers of PDFs, scored out of what the benchmark's own counter says about each question.
//   python -m olmocr.bench.benchmark --dir bench_data --candidate <reader> --skip_baseline > count-<reader>.txt
//   node bench/race/pdf-count.mjs <bench_data> <folder with the count-*.txt>      -> a table, and race-pdf.json beside them
// Two counts: every page, and those with text in them. A page is a picture when not one reader of a file's own text finds fifty letters there.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [data, out] = process.argv.slice(2),
  PARTS = ["headers_footers", "long_tiny_text", "multi_column", "table_tests"],
  PLAIN = ["pypdfium2", "pypdf", "pdfminer"];
const tests = PARTS.flatMap((part) =>
  readFileSync(join(data, `${part}.jsonl`), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => ({ part, ...JSON.parse(l) })),
);
const letters = (reader, pdf) => {
  const f = join(data, reader, pdf.replace(/\.pdf$/, "_pg1_repeat1.md"));
  return existsSync(f) ? (readFileSync(f, "utf8").match(/[\p{L}\p{N}]/gu) ?? []).length : 0;
};
const pages = [...new Set(tests.map((t) => t.pdf))],
  pictures = new Set(pages.filter((p) => PLAIN.every((r) => letters(r, p) < 50))),
  sets = { all: tests, text: tests.filter((t) => !pictures.has(t.pdf)) };
const middle = (ms, of) => +(of.reduce((n, p) => n + (ms[p] ?? 0), 0) / of.length).toFixed(1);
const readers = readdirSync(out)
  .filter((f) => /^count-.*\.txt$/.test(f))
  .map((f) => {
    const name = f.slice(6, -4),
      said = readFileSync(join(out, f), "utf8"),
      failed = new Set([...said.matchAll(/\[FAIL\] Test (.+?) on /g)].map((m) => m[1])),
      times = join(data, `times-${name}.json`),
      { version, start, ms, broke } = existsSync(times) ? JSON.parse(readFileSync(times, "utf8")) : {};
    if (!/Average Score|Average/.test(said)) return console.log(`${name}: no count`);
    const score = (of) => {
      const by = PARTS.map((part) => {
        const l = of.filter((t) => t.part === part);
        return (100 * l.filter((t) => !failed.has(t.id)).length) / l.length;
      });
      return [by.reduce((a, b) => a + b, 0) / by.length, ...by].map((x) => +x.toFixed(1));
    };
    return {
      name,
      version,
      start,
      broke: broke?.length ?? 0,
      ms:
        ms &&
        middle(
          ms,
          pages.filter((p) => !pictures.has(p)),
        ), // (of a page with text in it, in the mean)
      pictureMs: ms && middle(ms, [...pictures]),
      all: score(sets.all),
      text: score(sets.text),
    };
  })
  .filter(Boolean)
  .sort((a, b) => b.text[0] - a.text[0]);
writeFileSync(
  join(out, "race-pdf.json"),
  JSON.stringify({ pages: pages.length, pictures: pictures.size, questions: tests.length, readers }),
);
console.log(
  `${pages.length - pictures.size} pages with text in them, ${sets.text.length} questions (and in brackets all ${pages.length}, ${pictures.size} of them pictures)\n`,
);
console.log(
  "| Reader | Version | Mean | Heads and feet | Small text | Columns | Tables | A page with text takes | A picture |\n|---|---|---:|---:|---:|---:|---:|---:|---:|",
);
for (const r of readers)
  console.log(
    `| ${r.name} | ${r.version ?? ""} | ${r.text[0]} (${r.all[0]}) | ${r.text.slice(1).join(" | ")} | ${r.ms ? `${r.ms} ms | ${r.pictureMs} ms` : " | "} |`,
  );
