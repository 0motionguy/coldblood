// Everything that there is to say about each known page, for trying rules without the engine: its letters with the places of its pictures, what each picture says, and what the whole page says when it is looked at.
//   node bench/look-data.mjs <folder with pdfs/> <list of pdfs> <shard> <of> <out.jsonl>
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import "../dist/engines.js";
import { pictured } from "../dist/eyes.js";
import { readLetters } from "../dist/pdf.js";

const [folder, list, shard, of, out] = process.argv.slice(2);
const pdfs = readFileSync(list, "utf8").split(/\r?\n/).filter(Boolean).sort().filter((_, i) => i % Number(of) === Number(shard));
writeFileSync(out, "");
for (const pdf of pdfs) {
  const row = { pdf };
  try {
    const file = readFileSync(join(folder, "pdfs", pdf));
    const { out: pages, bare } = readLetters(file, Infinity, true);
    row.text = pages[0] ?? "";
    row.stamped = bare.some((b) => b.stamped);
    row.bare = bare.some((b) => !b.part);
    const see = pictured(file);
    row.parts = bare
      .filter((b) => b.part && b.page === 0)
      .map((b) => {
        const t = performance.now();
        return { part: b.part, text: see(b), ms: Math.round(performance.now() - t) };
      });
    const t = performance.now();
    row.whole = see({ page: 0 });
    row.ms = Math.round(performance.now() - t);
  } catch (e) {
    row.error = String(e.message ?? e);
  }
  appendFileSync(out, `${JSON.stringify(row)}\n`);
}
