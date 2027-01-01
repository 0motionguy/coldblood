import { strict as assert } from "node:assert";
import { readPage as before } from "./old/src/index.ts";
import { readPage as after } from "./src/index.ts";
import { readFeed as oldFeed } from "./old/src/feed.ts";
import { readFeed as newFeed } from "./src/feed.ts";
import { pagesOf } from "./bench/wcxb-count.mjs";

const pages = pagesOf("wcxb");
assert.equal(pages.length, 511);
for (const options of [{}, { sharp: true }, { attachments: true }, { sharp: true, attachments: true }]) {
  let changed = 0, listed = 0;
  for (const p of pages) {
    const html = p.html(), a = before(html, p.url, options), b = after(html, p.url, options);
    if (JSON.stringify(a) !== JSON.stringify(b)) changed++;
    listed += b.attachments?.length ?? 0;
  }
  console.log("WCXB", { pages: pages.length, options, listed, changed });
  assert.equal(changed, 0);
}

let oldCount = 0, newCount = 0, expectedCount = 0;
const base = "https://example.org/public/show.xml";
for (let n = 0; n < 2048; n++) {
  const atom = !!(n % 2);
  const files = [], entries = [];
  for (let k = 0; k <= (n % 7); k++) {
    const title = "Épisode " + n + " • " + k;
    const href = "../files/" + k + "?q=1&amp;v=" + n;
    const dup = k % 2 === 0;
    const media = atom ? '<link rel="enclosure" href="' + href + '"/>' : '<enclosure url="' + href + '"/>';
    const tag = atom ? "entry" : "item";
    const article = atom ? '<link href="/' + k + '"/>' : '<link>https://example.org/' + k + '</link>';
    const part = "<title>" + title + "</title>" + article;
    entries.push("<" + tag + ">" + (dup ? media : "") + part + media + "</" + tag + ">");
    files.push({ url: "https://example.org/files/" + k + "?q=1&v=" + n, text: title });
  }
  const bytes = Buffer.from((atom ? "<feed>" : "<rss><channel>") + entries.join("") + (atom ? "</feed>" : "</channel></rss>"));
  const args = [bytes, atom ? "atom" : "rss", base, 200];
  const a = oldFeed(...args), b = newFeed(...args), { attachments, ...c } = newFeed(...args, true);
  assert.deepEqual(b, a);
  assert.deepEqual(c, a);
  assert.deepEqual(attachments, files);
  oldCount += a.attachments?.length ?? 0;
  newCount += attachments.length;
  expectedCount += files.length;
}
console.log("Synthetic feeds", { feeds: 2048, oldCount, newCount, expectedCount, textChanges: 0 });
