// How long the page's own examples take on one core of your machine: npm run build && node bench/speed.mjs   (best and middle of seven runs)
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import { readPage, readPdf } from "../dist/index.js";

const file = (f) => readFileSync(new URL(`../site/sample/${f}`, import.meta.url)),
  kb = (n) => `${Math.round(n / 1000).toLocaleString("en")} KB`;
const time = (run) => {
  const t = Array.from({ length: 7 }, () => {
    const a = performance.now();
    run();
    return performance.now() - a;
  }).sort((a, b) => a - b);
  return `${t[0].toFixed(1)} ms | ${t[3].toFixed(1)} ms`;
};
console.log(`${cpus()[0].model.trim()}, Node ${process.version}\n\n| Page | In | Out | Best | Middle |\n|---|---:|---:|---:|---:|`);
for (const [f, name] of [
  ["grids.html", "EPA, how greenhouse gases are counted"],
  ["kev.html", "CISA, exploited vulnerabilities"],
  ["arxiv.html", "arXiv, a day of AI papers"],
  ["gpus.html", "Wikipedia, every Nvidia card"],
  ["fips203.pdf", "NIST FIPS 203, a PDF of 56 pages"],
]) {
  const b = file(f),
    html = b.toString("utf8"),
    run = f.endsWith(".pdf") ? () => readPdf(b).text : () => readPage(html, "https://page.example/").markdown;
  console.log(`| ${name} | ${kb(b.length)} | ${kb(Buffer.byteLength(run()))} | ${time(run)} |`);
}
// Whatever else runs on the computer only makes a reading longer: of five seconds of rounds the best time of each page counts
const pages = JSON.parse(file("pages.json").toString("utf8")),
  best = pages.map(() => Infinity),
  until = performance.now() + 5000;
while (performance.now() < until)
  pages.forEach((p, i) => {
    const t = performance.now();
    readPage(p, "https://page.example/");
    best[i] = Math.min(best[i], performance.now() - t);
  });
console.log(
  `\n${pages.length} government pages, ${kb(pages.reduce((s, p) => s + p.length, 0) / pages.length)} each: ${Math.round((pages.length / best.reduce((a, b) => a + b)) * 1000)} pages a second on one core`,
);
