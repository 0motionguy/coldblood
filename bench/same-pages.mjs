// Two versions of this project on the same saved pages: what does the newer one answer differently?
//   node bench/same-pages.mjs <folder of the older> <folder of the newer> <folder with dev/html and test/html of the WCXB benchmark>
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const [older, newer, pages] = process.argv.slice(2),
  [A, B] = await Promise.all([older, newer].map((d) => import(pathToFileURL(resolve(d, "src/index.ts")).href))),
  told = [],
  ms = [0, 0];
let n = 0,
  same = 0,
  more = 0;
for (const part of ["dev", "test"])
  for (const f of readdirSync(`${pages}/${part}/html`).sort()) {
    n++;
    const html = gunzipSync(readFileSync(`${pages}/${part}/html/${f}`)),
      [a, b] = [A, B].map((v, i) => {
        const t = performance.now(),
          p = v.readPage(html, "https://page.example/a/b");
        ms[i] += performance.now() - t;
        return p;
      });
    if (JSON.stringify(a) === JSON.stringify(b)) {
      same++;
      continue;
    }
    const { links: x, ...rest } = a,
      { links: y, ...other } = b,
      only = JSON.stringify(rest) === JSON.stringify(other) && JSON.stringify(x) === JSON.stringify(y.slice(0, x.length)),
      pagesOf = (l) => new Set(l.map((u) => u.url.split("#")[0])).size;
    if (only) more++;
    told.push(
      `${part}/${f}: ${only ? "only more links behind the same ones, all else the same" : `CHANGED: ${Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))}`}; links ${x.length} -> ${y.length}, pages they lead to ${pagesOf(x)} -> ${pagesOf(y)}`,
    );
  }
console.log(`${n} pages: ${same} the same to the letter, ${more} with more links and nothing else, ${n - same - more} changed otherwise`);
console.log(`the older ${Math.round(ms[0])} ms, the newer ${Math.round(ms[1])} ms`);
console.log(told.join("\n"));
process.exitCode = n - same - more ? 1 : 0;
