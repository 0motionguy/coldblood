import assert from "node:assert/strict";
import { test } from "node:test";
import "../src/engines.ts";
import { pageTold } from "../src/engine.ts";
import { plain, readPage, type Page } from "../src/page.ts";

test("restoring a missing headline skips hidden headings and hidden ancestors", () => {
  const article = `<main><article><p>${"Example coverage of international standards. ".repeat(16)}</p></article></main>`;
  for (const head of ["<h1 hidden>Obsolete title</h1>", '<div style="display:none"><h1>Obsolete title</h1></div>']) {
    assert.equal(readPage(head + article).markdown, readPage(article).markdown);
    assert.match(readPage(head + "<h1>Current title</h1>" + article).markdown, /^# Current title/);
  }
});

test("links keep their visible text or a name supplied for an icon or picture", () => {
  const html = `<main>
    <a href="/one" aria-label="Other">Get<br>started</a>
    <a href="/two" aria-label="  Read   the guide "><svg></svg></a>
    <a href="/three" title="Other"><img alt=""><img alt="Download PDF"></a>
    <a href="/four" title="Top of page"></a>
    <a href="/five" aria-label="icon-next" title="Next"></a>
    <a href="/six"><img alt="Other">Real text</a>
    <a href="/seven" aria-label="${"雪".repeat(199)}📘"></a>
    <a href="/eight" aria-label="https://example.org/"></a>
  </main>`;
  const labels = readPage(html, "https://example.org/").links.map((link) => link.text);
  assert.deepEqual(labels, ["Get started", "Read the guide", "Download PDF", "Top of page", "Next", "Real text", "雪".repeat(199), ""]);
});

test("the judge measures repaired text before XHTML expansion without repeating the repairs", () => {
  const labels = Array.from({ length: 32 }, (_, i) => "Standard " + i + " \u{1f4d6}"),
    prefix = '<?xml version="1.0"?><html><title/><script/><body>',
    suffix = "</body></html>",
    block = (label: string, text: string) => '<p aria-label="' + label + '">' + text + "</p>",
    split = (label: string) => block(label, [...label].map((c) => '<i aria-hidden="true">' + c + "</i>").join("")),
    html = "\uFEFF" + prefix + '<section class="usa-banner">Official site</section>' + labels.map(split).join("") + suffix,
    repaired = prefix + labels.map((label) => block(label, label)).join("") + suffix;
  // The sealed engine charges for instructions, independently of how busy the computer is.
  const result = pageTold<Page>(Buffer.from(html), "https://example.org/", { sized: true, counted: true, work: 1_100_000n });
  assert.equal(result.size, repaired.length);
  assert.equal(result.page.markdown, labels.join("\n\n"));
  assert.equal(result.letters, labels.join(" ").length);
});

test("a picture inside a link leaves just the words around it in the count", () => {
  const html =
    '<main><p>Consult <a href="/guide">the <img src="cover.png" alt="cover"> guide</a> for details of the latest standards.</p></main>';
  const { page, letters } = pageTold<Page>(html, "https://example.org/", { counted: true });
  assert.match(page.markdown, /!\[cover\]/);
  assert.equal(letters, plain(page.markdown).length);
});
