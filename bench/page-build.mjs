import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../baseline/src/engines.ts";
import "../src/engines.ts";
import { readCounted as original } from "../baseline/src/page.ts";
import { readCounted as candidate } from "../src/page.ts";

const file = (name) => readFileSync(new URL("../site/sample/" + name, import.meta.url));
const pages = JSON.parse(file("pages.json")).map((s) => Buffer.from(s));
const large = ["grids", "kev", "arxiv", "gpus"].map((s) => file(s + ".html"));
const address = "https://page.example/";
const readers = [original, candidate];
for (const html of [...pages, ...large]) {
  for (const options of [{}, { sharp: true }, { foot: true }]) {
    const [left, right] = readers.map((read) => read(html, address, options));
    assert.deepEqual(right, left);
    assert.notEqual(left.page.kind, "words");
  }
}
console.log(process.version, "all fields matched on", (pages.length + large.length) * 3, "reads");

for (const [name, inputs, options, repetitions] of [
  ["crawl", pages, {}, 12],
  ["sharp", pages, { sharp: true }, 8],
  ["large", large, {}, 3],
]) {
  const samples = [[], []];
  for (let round = -2; round < 12; round++) {
    for (const i of round % 2 ? [1, 0] : [0, 1]) {
      const read = readers[i], cpu = process.cpuUsage(), start = performance.now();
      for (let n = 0; n < repetitions; n++) for (const html of inputs) read(html, address, options);
      const wall = performance.now() - start, used = process.cpuUsage(cpu);
      if (round >= 0) samples[i].push({ cpu: (used.user + used.system) / 1000 / repetitions, wall: wall / repetitions });
    }
  }
  for (const clock of ["cpu", "wall"]) {
    const medians = samples.map((rows) => {
      const values = rows.map((r) => r[clock]).sort((a, b) => a - b);
      return (values[5] + values[6]) / 2;
    });
    console.log(name, clock, "ms per set, original and candidate", ...medians, "paired wins", samples[1].filter((v, i) => v[clock] < samples[0][i][clock]).length);
  }
}
