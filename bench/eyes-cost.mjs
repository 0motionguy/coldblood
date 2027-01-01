// What the engine for pictures costs: its start, each page, and the memory it has grown to.   node bench/eyes-cost.mjs <folder bench_data>
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { pictured } from "../dist/eyes.js";
import { readPdf } from "../dist/index.js";

const [folder] = process.argv.slice(2), pdfs = readFileSync(join(folder, "pictures.txt"), "utf8").split("\n").filter(Boolean);
let t = performance.now(); const packed = readFileSync("wasm/eyes.wasm.br"), file = brotliDecompressSync(packed), unpacked = performance.now() - t;
t = performance.now(); const mod = new WebAssembly.Module(file), compiled = performance.now() - t;
t = performance.now(); new WebAssembly.Instance(mod, {}); const started = performance.now() - t;
console.log(`${packed.length} bytes packed, ${file.length} unpacked; unpacking ${unpacked.toFixed(0)} ms, compiling ${compiled.toFixed(0)} ms, an instance ${started.toFixed(1)} ms`);
const Real = WebAssembly.Instance; let last; WebAssembly.Instance = function (m, i) { const x = new Real(m, i); if (x.exports.eyes_page) last = x.exports; return x; };
const mb = [], first = [], again = []; readPdf(readFileSync(join(folder, "pdfs", pdfs[0]))); // (warm)
for (const p of pdfs) {
  const pdf = readFileSync(join(folder, "pdfs", p)), look = pictured(pdf); last = undefined;
  let t = performance.now(); look(9999); const open = performance.now() - t; t = performance.now(); const text = look(0); const ms = performance.now() - t; first.push(open); again.push(ms); mb.push(last.memory.buffer.byteLength / 1048576);
  console.log(`${p} ${(pdf.length / 1024).toFixed(0)} KB: opened in ${open.toFixed(0)} ms, read in ${ms.toFixed(0)} ms, ${text.length} letters, ${mb.at(-1).toFixed(0)} MB, ${(Number(120000000000n - last.work_left.value) / 1e9).toFixed(1)} thousand million steps`);
}
const mid = (v) => v.toSorted((a, b) => a - b)[v.length >> 1], most = (v) => Math.max(...v);
console.log(`opening ${mid(first).toFixed(0)} ms in the middle, ${most(first).toFixed(0)} at the most; a page ${mid(again).toFixed(0)} ms in the middle, ${most(again).toFixed(0)} at the most; memory ${mid(mb).toFixed(0)} MB in the middle, ${most(mb).toFixed(0)} at the most`);
