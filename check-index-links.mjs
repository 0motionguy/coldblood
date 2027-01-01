import { strict as assert } from "node:assert";
import { readPage as before } from "./old/src/index.ts";
import { readPage as after } from "./src/index.ts";
import { LEFT, pageTold } from "./src/engine.ts";
import { pagesOf } from "./bench/wcxb-count.mjs";

if (process.argv[2]) {
  const pages = pagesOf(process.argv[2]);
  assert.equal(pages.length, 511);
  for (const options of [{}, { sharp: true }, { foot: true }, { attachments: true }, { sharp: true, attachments: true }]) {
    let changed = 0, links = 0;
    for (const p of pages) {
      const html = p.html(), a = before(html, p.url, options), b = after(html, p.url, options);
      if (JSON.stringify(a) !== JSON.stringify(b)) changed++;
      links += b.links.length;
    }
    console.log(JSON.stringify({ pages: pages.length, options, links, changed }));
    assert.equal(changed, 0);
  }
} else {
  const url = "https://docs.example/manual";
  const median = a => a.toSorted((a,b) => a-b)[Math.floor(a.length / 2)];
  for (const [count, per, times] of [[100, 1, 120], [1000, 1, 16], [1001, 1, 16], [5000, 50, 6], [10000, 1, 4]]) {
    const html = Buffer.from('<a href="https://münchen.example/">Index</a>' +
      Array.from({ length: count-1 }, (_, i) => '<a href="/section/' + Math.floor(i/per) + '#entry' + i + '">Entry ' + i + '</a>').join(" "));
    assert.ok(pageTold(html, url).left & LEFT.LINKS);
    const old = before(html, url);
    assert.deepEqual(after(html, url), old);
    const sample = read => {
      global.gc();
      const start = performance.now(), t = process.cpuUsage();
      let n = 0;
      for (let i = 0; i < times; i++) n += read(html,url).links.length;
      const cpu = process.cpuUsage(t), ms = performance.now() - start;
      assert.equal(n, times * old.links.length);
      return [(cpu.user + cpu.system) / 1000 / times, ms/times];
    };
    sample(before);
    sample(after);
    const pairs = Array.from({length: 13}, (_, i) =>
      i%2 ? [sample(after),sample(before)].reverse() : [sample(before),sample(after)]);
    const med = (side, index) => Number(median(pairs.map(p => p[side][index])).toFixed(3));
    console.log(JSON.stringify({count, per, returned: old.links.length, pairs: pairs.length,
      cpuMs: [med(0,0),med(1,0)], elapsedMs:[med(0,1),med(1,1)], cpuWins:pairs.filter(([a,b]) => b[0]<a[0]).length}));
  }
}
