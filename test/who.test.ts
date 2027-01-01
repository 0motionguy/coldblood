// Who stands behind a website, and what its robots.txt and sitemaps say: one question to each door of the sealed engine. (Its own tests, in engine/site, know the odd cases.)
import assert from "node:assert/strict";
import { test } from "node:test";
import { contactsIn } from "../src/contacts.ts";
import "../src/index.ts";
import { listed, parseRobots } from "../src/robots.ts";

const PAGE = `<html><body><p>Ask info@frost.example or sales [at] frost [dot] example, not name@site.example.</p>
<script>var x = "hidden@frost.example"</script><img src="logo@2x.png">
<a href="mailto:Press%40frost.example?subject=x">press</a> <a href="tel:+1 (503) 555-0142">call</a>
<a href="https://www.linkedin.com/company/frost/">in</a> <a href="https://x.com/share">share</a>
<p>Ada Example, the founder of it</p>
<script type="application/ld+json">{"@type":"Organization","name":"Frost &amp; Co","address":{"streetAddress":"12 King St","postalCode":"1010","addressLocality":"Vienna"}}</script></body></html>`;

test("who stands behind a page, each once and with its place", () => {
  const c = contactsIn(
    PAGE,
    "Open **Mon** to Fri, 9 am\n\nHead office: 8001 Zürich\n\nPhone 020 7946 0000, since 01.02.2026",
    "https://frost.example/",
  );
  assert.equal(c.name, "Frost & Co");
  assert.deepEqual(
    c.emails.map((x) => x.value),
    ["press@frost.example", "info@frost.example", "sales@frost.example"],
  );
  assert.deepEqual(
    c.phones.map((x) => x.value),
    ["+15035550142", "020 7946 0000"],
  );
  assert.deepEqual(
    c.lines.map((x) => x.value),
    ["Open Mon to Fri, 9 am", "Head office: 8001 Zürich", "12 King St, 1010 Vienna"],
  );
  assert.deepEqual(c.profiles, { linkedin: ["https://www.linkedin.com/company/frost"] });
  assert.deepEqual(c.people, [{ name: "Ada Example", role: "founder", page: "https://frost.example/" }]);
});

test("robots.txt and sitemaps, taken apart", () => {
  const r = parseRobots("User-agent: *\r\nDisallow: /a # not this\rCrawl-delay: 2\nCrawl-delay: soon\nSitemap: https://a.example/s.xml");
  assert.deepEqual(
    [r.groups.map((g) => [g.agents, g.rules.length, g.delay]), r.sitemaps, r.closed],
    [[[["*"], 1, 2]], ["https://a.example/s.xml"], false],
  );
  assert.deepEqual(
    listed("<urlset><url><loc> https://a.example/?a=1&amp;b=2 </loc></url><url><loc><![CDATA[https://a.example/c]]></loc></url></urlset>"),
    { index: false, urls: ["https://a.example/?a=1&b=2", "https://a.example/c"] },
  );
  assert.equal(listed("<html></html>"), null);
});

test("only a page's own location counts, including on a prefixed sitemap", () => {
  assert.deepEqual(
    listed(`<?xml version="1.0"?>
      <!-- <sitemapindex><sitemap><loc>https://example.org/old.xml</loc></sitemap></sitemapindex> -->
      <s:urlset xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
        <s:url id="one"><image:image><image:loc>https://example.org/thumb</image:loc></image:image>
          <s:loc >https://example.org/items?filter[tag]=ice&amp;lang=fr&#38;q=&#x96EA;</s:loc></s:url>
        <s:url><s:loc><![CDATA[https://example.org/items?list[]=1&amp;raw=2]]></s:loc></s:url>
      </s:urlset>`),
    { index: false, urls: ["https://example.org/items?filter[tag]=ice&lang=fr&q=雪", "https://example.org/items?list[]=1&amp;raw=2"] },
  );
  assert.deepEqual(
    listed(`<urlset><url/><loc>orphan</loc><url><extra><loc>child</loc></extra></url>
      <url><loc>https://[::1]/</loc><loc>duplicate</loc></url><!-- <url><loc>comment</loc></url> --></urlset>`),
    { index: false, urls: ["https://[::1]/"] },
  );
  assert.equal(listed("<html><!-- <urlset/> --></html>"), null);
  assert.equal(listed("<urlsettings/>"), null);
});
