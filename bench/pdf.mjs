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
let ms = 0,
  empty = 0;
const looked = []; // how long each took that is a picture
for (const pdf of pdfs) {
  const file = readFileSync(join(folder, "pdfs", pdf)),
    t = performance.now();
  let text = "";
  try {
    const got = readPdf(file);
    text = got.text;
    if (got.seen) looked.push(performance.now() - t);
  } catch {
    /* a file that cannot be read has no text */
  }
  ms += performance.now() - t;
  if (!/[\p{L}\p{N}]/u.test(text)) {
    text = "";
    empty++;
  } // (the counter finds every text in an answer of a single sign: an answer without a letter has to be an empty one)
  const out = join(folder, "coldblood", pdf.replace(/\.pdf$/, "_pg1_repeat1.md"));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, text);
}
const slow = looked.reduce((a, b) => a + b, 0);
looked.sort((a, b) => a - b);
console.log(`${pdfs.size} PDFs, ${((ms - slow) / (pdfs.size - looked.length)).toFixed(1)} ms each, ${empty} without a letter in the answer`);
if (looked.length) console.log(`${looked.length} of them are pictures: ${(looked[looked.length >> 1] / 1000).toFixed(1)} s in the middle, ${(looked.at(-1) / 1000).toFixed(1)} s at the most`);
