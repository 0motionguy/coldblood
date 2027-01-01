// Real feeds and real pages with files, read by this version; the answers go to judge.py, which reads the same bytes with other people's parsers.
import { mkdirSync, writeFileSync } from "node:fs";
import { read } from "../../src/index.ts";
const FEEDS = `https://blog.rust-lang.org/feed.xml https://github.com/denoland/deno/releases.atom https://hnrss.org/frontpage https://www.theverge.com/rss/index.xml https://feeds.arstechnica.com/arstechnica/index https://xkcd.com/atom.xml https://xkcd.com/rss.xml https://www.heise.de/rss/heise-atom.xml https://feeds.bbci.co.uk/news/technology/rss.xml https://www.nasa.gov/feed/ https://planetpython.org/rss20.xml https://news.ycombinator.com/rss https://simonwillison.net/atom/everything/ https://lwn.net/headlines/rss https://export.arxiv.org/rss/cs.AI https://www.youtube.com/feeds/videos.xml?channel_id=UC_x5XG1OV2P6uZZ5FSM9Ttw https://stackoverflow.com/feeds/tag?tagnames=node.js https://css-tricks.com/feed/ https://jvns.ca/atom.xml https://nodejs.org/en/feed/blog.xml https://www3.nhk.or.jp/rss/news/cat0.xml https://feeds.simplecast.com/54nAGcIl https://www.w3.org/blog/feed/ https://pypi.org/rss/updates.xml`.split(" ");
const PAGES = `https://www.irs.gov/forms-instructions https://www.bls.gov/cpi/tables/supplemental-files/ https://bitcoin.org/en/bitcoin-paper https://arxiv.org/abs/1706.03762 https://papers.nips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html https://en.wikipedia.org/wiki/Web_crawler https://www.w3.org/WAI/WCAG22/Understanding/ https://www.gov.uk/government/publications/the-highway-code https://www.ecb.europa.eu/pub/annual/html/index.en.html https://www.nist.gov/cyberframework https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm https://www.python.org/downloads/`.split(" ");
mkdirSync("real", { recursive: true });
const out = [];
const one = async (kind, url) => {
  const t = performance.now();
  const r = await read(url, { browser: false, timeoutMs: 30_000, ...(kind === "page" && { attachments: true }) }).then((x) => ({ status: x.status, title: x.title, kind: x.kind, meta: x.meta, notes: x.notes, links: x.links, markdown: x.markdown, attachments: x.attachments, attachmentNote: x.attachmentNote }), (e) => ({ failed: String(e.message ?? e) }));
  const raw = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; coldblood test)" }, signal: AbortSignal.timeout(30_000) }).then(async (x) => Buffer.from(await x.arrayBuffer()).toString("base64"), () => null);
  out.push({ what: kind, asked: url, ms: Math.round(performance.now() - t), raw, ...r, url });
};
for (let i = 0; i < FEEDS.length; i += 6) await Promise.all(FEEDS.slice(i, i + 6).map((u) => one("feed", u)));
for (let i = 0; i < PAGES.length; i += 6) await Promise.all(PAGES.slice(i, i + 6).map((u) => one("page", u)));
writeFileSync("real/answers.json", JSON.stringify(out));
process.exit(0);
