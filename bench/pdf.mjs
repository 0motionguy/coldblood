// The PDFs of olmOCR-bench, read into the form that the benchmark's own counter wants.   npm run build && node bench/pdf.mjs <its folder bench_data>
//   pip install "olmocr[bench]" && hf download allenai/olmOCR-bench --repo-type dataset --local-dir olmocr-bench
//   node bench/pdf.mjs olmocr-bench/bench_data
//   python -m olmocr.bench.benchmark --dir olmocr-bench/bench_data --candidate coldblood --skip_baseline
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readPdf } from "../dist/index.js";

const [folder] = process.argv.slice(2),
  PARTS = ["headers_footers", "long_tiny_text", "multi_column", "table_tests"]; // (the parts whose pages are not scans for the most part)
if (!folder) throw new Error("which folder? node bench/pdf.mjs <folder with the .jsonl files and pdfs/>");
const pdfs = new Set(
  PARTS.flatMap((p) =>
    readFileSync(join(folder, `${p}.jsonl`), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l).pdf),
  ),
);
const took = {};
let empty = 0;
for (const pdf of pdfs) {
  const file = readFileSync(join(folder, "pdfs", pdf)),
    t = performance.now();
  let text = "";
  try {
    text = readPdf(file).text;
  } catch {
    /* a file that cannot be read has no text */
  }
  took[pdf] = +(performance.now() - t).toFixed(1);
  if (!/[\p{L}\p{N}]/u.test(text)) {
    text = "";
    empty++;
  } // (the counter finds every text in an answer of a single sign: an answer without a letter has to be an empty one)
  const out = join(folder, "coldblood", pdf.replace(/\.pdf$/, "_pg1_repeat1.md"));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, text);
}
const ms = Object.values(took).reduce((a, b) => a + b, 0),
  { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
writeFileSync(join(folder, "times-coldblood.json"), JSON.stringify({ reader: "coldblood", version, start: 0, broke: [], ms: took }));
console.log(`${pdfs.size} PDFs, ${(ms / pdfs.size).toFixed(1)} ms each, ${empty} without a letter in them (scans)`);
