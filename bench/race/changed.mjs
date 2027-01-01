// Which of the 511 pages are read otherwise than before, whether that made them right or wrong, and the time of each of the three rounds.
//   node bench/race/changed.mjs <before> <after> <folder of the benchmark>      the answers stand in <before>-1, -2, -3 and <after>-1, -2, -3
import { readFileSync } from "node:fs";
import { pagesOf, score } from "../wcxb-count.mjs";

const [before, after, folder] = process.argv.slice(2),
  pages = pagesOf(folder),
  read = (at) => JSON.parse(readFileSync(at, "utf8")),
  rounds = (of, reader) =>
    [1, 2, 3].map(
      (n) =>
        `${(
          Object.values(read(`${of}-${n}/times-${reader}.json`).ms).reduce((a, b) => a + b, 0) / 1000
        ).toFixed(3)} s`,
    );
for (const reader of ["coldblood", "coldblood-sharp"]) {
  const [a, b] = [before, after].map((of) => read(`${of}-1/answers-${reader}.json`)),
    other = pages
      .filter((p) => a[p.id] !== b[p.id])
      .map((p) => ({ id: p.id, was: score(a[p.id], p.content)[0], is: score(b[p.id], p.content)[0] })),
    better = other.filter((p) => p.was < 0.8 && p.is >= 0.8),
    worse = other.filter((p) => p.was >= 0.8 && p.is < 0.8);
  console.log(
    `\n${reader}: ${other.length} of ${pages.length} pages are read otherwise, ${better.length} of them right now and wrong before, ${worse.length} wrong now and right before\n`,
  );
  for (const p of [...better, ...worse]) console.log(`- ${p.id}: ${p.was.toFixed(3)} -> ${p.is.toFixed(3)}`);
  console.log(`\nAll ${pages.length} pages, before ${rounds(before, reader).join(", ")}; after ${rounds(after, reader).join(", ")}`);
}
