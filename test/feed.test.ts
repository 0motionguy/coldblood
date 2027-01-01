import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { closeConnections, crawl, read } from "../src/index.ts";
import { answer } from "../src/mcp.ts";

const atom = `<?xml version="1.0"?><!-- a community feed -->
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
<title>Field &amp; stream</title><link rel="self" href="/atom"/>
<entry><title>Winter river</title><author><name>River</name><uri>https://example.org/author</uri></author>
<id>tag:example.org,2026:ice</id><link href="/metadata" rel="self"/><link rel="alternate" href="/ice?a=1&amp;b=2"/>
<updated>2026-12-05</updated><published>2026-12-02</published>
<media:content url="https://example.org/file.jpg"/><summary>Only a sample</summary>
<content type="html">&lt;p&gt;The ice is three inches thick.&lt;/p&gt;</content></entry>
<entry><title>Rain</title><link href="rain"/><updated>2026-12-08</updated><summary>12 mm of rain</summary></entry></feed>`;
const rss = `<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel><title>Clouds</title><link>https://example.org/</link>
<item><title>Fog</title><dc:creator>Lake</dc:creator><pubDate>Fri, 04 Dec 2026 09:00:00 GMT</pubDate>
<link>https://example.org/fog</link><description>short</description>
<content:encoded><![CDATA[<p>Visibility is below 50 metres.</p>]]></content:encoded></item>
<item><title>Snow</title><guid>https://example.org/snow</guid><description><![CDATA[<p>A dusting.</p>]]></description></item>
<item><title>Wind</title><guid isPermaLink="false">https://example.org/old-id</guid></item>
<item><title>Mist</title><guid>local-id</guid><content:encoded><![CDATA[<p>&nbsp;</p>]]></content:encoded>
<description>Clear by noon</description></item></channel></rss>`;
let root: string;
const hits: string[] = [];
const site = http.createServer((req, res) => {
  const path = req.url!;
  hits.push(path);
  if (path === "/page") return res.end("<html><main>See the example <code>&lt;feed&gt;</code> here.</main></html>");
  if (path === "/ice?a=1&b=2" || path === "/rain") return res.end(`<main>Complete report for ${path} from the river.</main>`);
  res.setHeader("content-type", "application/atom+xml");
  if (path === "/gone") res.statusCode = 404;
  res.end(path === "/cut" ? atom.slice(0, -40) : path === "/many" ? "<feed>" + "<entry><title>x</title></entry>".repeat(501) + "</feed>" : atom);
});
const options = { private: true, browser: "never" } as const;
before(async () => {
  await new Promise<void>((ok) => site.listen(0, "127.0.0.1", ok));
  root = "http://127.0.0.1:" + (site.address() as AddressInfo).port;
});
after(() => {
  closeConnections();
  site.close();
});

test("Atom keeps source links, authors, dates and content in a text-only agent too", async () => {
  hits.length = 0;
  const url = root + "/atom",
    r = await read(url, options);
  assert.equal(r.meta.format, "atom");
  assert.equal(r.title, "Field & stream");
  assert.deepEqual(r.links.map((l) => l.url), [root + "/ice?a=1&b=2", root + "/rain"]);
  for (const s of ["Winter river", "River", "2026-12-02", "three inches", "Rain", "2026-12-08", "summary only", "12 mm"])
    assert.ok(r.markdown.includes(s), r.markdown);
  assert.doesNotMatch(r.markdown, /Only a sample|metadata|file.jpg|<p>/);
  assert.match(r.notes[0], /newest/);
  const reply = await answer({
    jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "read_page", arguments: { url } },
  }, { here: { browser: false, private: true } }) as any;
  const text = reply.result.content[0].text;
  assert.ok(text.includes(r.markdown) && text.includes(r.notes[0]), text);
  assert.deepEqual(hits, ["/atom", "/atom"]);
});

test("an Atom video description fills a missing body without displacing an article or summary", async () => {
  const group = `<media:group><media:title>Other title</media:title><media:content url="https://example.org/video"/>
    <media:description>Ice &amp; snow
2 &lt; 5</media:description></media:group>`;
  const dir = mkdtempSync(join(tmpdir(), "atom-")), file = join(dir, "videos.atom");
  try {
    writeFileSync(file, `<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
      <entry><title>River</title><link href="https://example.org/watch"/><published>2026-12-02</published>${group}</entry>
      <entry><title>Lake</title>${group}<summary>A short note</summary></entry>
      <entry><title>Field</title><content>Full article</content>${group}</entry></feed>`);
    const r = await read(file);
    assert.equal(r.markdown.match(/Ice & snow/g)?.length, 1);
    assert.match(r.markdown, /2026-12-02.*summary only\s+Ice & snow\s+2 < 5/);
    assert.match(r.markdown, /A short note/);
    assert.match(r.markdown, /Full article/);
    assert.doesNotMatch(r.markdown, /Other title|no body/);
    assert.deepEqual(r.links.map((l) => l.url), ["https://example.org/watch"]);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("a crawl starting at a feed follows its articles within the depth limit", async () => {
  hits.length = 0;
  const r = await crawl(root + "/atom", { ...options, depth: 1 });
  assert.equal(r.pages.length, 3, JSON.stringify(r.skipped));
  assert.deepEqual(hits.sort(), ["/atom", "/ice?a=1&b=2", "/rain"]);
});

test("an RSS file gives the CLI and library identical entries, even with no usable GUID", async () => {
  const dir = mkdtempSync(join(tmpdir(), "feed-")),
    file = join(dir, "clouds.xml");
  try {
    writeFileSync(file, rss);
    const r = await read(file);
    assert.equal(r.meta.format, "rss");
    assert.deepEqual(r.links.map((l) => l.url), ["https://example.org/fog", "https://example.org/snow"]);
    for (const s of ["Fog", "Lake", "04 Dec 2026", "50 metres", "Snow", "A dusting", "Wind", "no body"])
      assert.ok(r.markdown.includes(s), r.markdown);
    assert.doesNotMatch(r.markdown, /short|local-id|old-id/);
    assert.match(r.markdown, /Mist[\s\S]*summary only[\s\S]*Clear by noon/);
    const cli = spawnSync(process.execPath, ["src/cli.ts", file, "--json"], { encoding: "utf8", timeout: 20_000 });
    assert.equal(cli.status, 0, cli.stderr);
    assert.deepEqual({ ...JSON.parse(cli.stdout), ms: r.ms }, r);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("feed limits are visible, a broken entry is an error, and an HTML example stays HTML", async () => {
  const r = await read(root + "/many", options);
  assert.equal(r.markdown.match(/^## /gm)?.length, 500);
  assert.match(r.notes.join(" "), /first 500/);
  await assert.rejects(read(root + "/cut", options), { code: "unreadable" });
  await assert.rejects(read(root + "/gone", options), { status: 404 });
  assert.notEqual((await read(root + "/page", options)).kind, "document");
});

test("Atom XHTML keeps its markup and relative base, a URL-shaped ID alone is no article link", async () => {
  const dir = mkdtempSync(join(tmpdir(), "atom-")),
    file = join(dir, "community.atom");
  try {
    writeFileSync(file, `<feed xmlns="http://www.w3.org/2005/Atom" xml:base="https://example.org/">
      <entry xml:base="winter/"><title>December</title><link xml:base="posts/" href="3"/>
      <content type="xhtml" xml:base="reports/"><div xmlns="http://www.w3.org/1999/xhtml">
      <p>See the <a href="ice">ice report</a> for the full forecast.</p></div></content></entry>
      <entry><title>January</title><id>https://example.org/id</id><content>2 &lt; 5</content></entry></feed>`);
    const r = await read(file);
    assert.deepEqual(r.links.map((l) => l.url), ["https://example.org/winter/posts/3"]);
    assert.ok(r.markdown.includes("https://example.org/winter/reports/ice"), r.markdown);
    assert.ok(r.markdown.includes("2 < 5"), r.markdown);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
