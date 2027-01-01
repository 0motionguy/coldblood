import assert from "node:assert/strict";
import { test } from "node:test";
import "../src/engines.ts";
import { pageTold } from "../src/engine.ts";
import { plain, type Page } from "../src/page.ts";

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
  const html = '<main><p>Consult <a href="/guide">the <img src="cover.png" alt="cover"> guide</a> for details of the latest standards.</p></main>';
  const { page, letters } = pageTold<Page>(html, "https://example.org/", { counted: true });
  assert.match(page.markdown, /!\[cover\]/);
  assert.equal(letters, plain(page.markdown).length);
});
