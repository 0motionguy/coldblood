// The judge that goes over the content once more. Offline.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeConnections, readPage } from "../src/index.ts";
import { crew } from "../src/crew.ts";
import { contentOf, factsOf, traitsOf } from "../src/judge.ts";

after(() => closeConnections());
const LONG =
  "Bread is made of flour, water, salt and time. The dough rests for a night, and in the morning it is shaped, scored and baked until its crust sings. Nobody can hurry it, and whoever tries gets a brick.";
const PAGE = `# How bread is made\n\n${LONG}\n\n## The flour\n\n${LONG.replace("Bread", "Good bread")}\n\n- strong flour for loaves, with twelve parts of protein\n- weak flour for cakes and pastry\n\n![A loaf](/loaf.jpg)\n\nShare on Facebook\n\n## You may also like\n\n[Ten soups for winter](/soups) [The best knives](/knives) [Our shop](/shop)\n\nSubscribe to our newsletter\n\nVisit us: Mon-Fri 8:00 - 17:00, call 020 7946 0958`;
/** The same as a whole article: four sections, and behind them what stands under every article. */
const WHOLE = `# How bread is made\n\n${["flour", "water", "salt", "time"].map((what) => `## The ${what}\n\n${LONG} ${LONG.replace("Bread", `Without good ${what} no bread`)}\n\n${LONG.replace("The dough", `With ${what} the dough`)} So it was in our village, and so it is today.`).join("\n\n")}\n\n- strong flour for loaves, with twelve parts of protein\n- weak flour for cakes and pastry\n\nShare on Facebook\n\nTweet\n\n## You may also like\n\n[Ten soups for winter](/soups)\n\n[The best knives](/knives)\n\n[Our shop](/shop)\n\n[Cakes for a birthday](/cakes)\n\nSubscribe to our newsletter\n\nEnter your email address\n\nVisit us: Mon-Fri 8:00 - 17:00, call 020 7946 0958`;
const facts = factsOf(
  {
    url: "https://a.example/blog/bread",
    meta: { "og:type": "article", description: "How bread is made at home" },
    data: [{ "@type": "BlogPosting", description: "x".repeat(300) }],
  },
  40_000,
);

test("sharp reads a fenced example containing other fences as a single block", () => {
  for (const code of ["````md\n```js\n\nx\n```\n\ny\n````", "```\n~~~\n\nx\n~~~\n\ny\n```", "~~~\n```\n\nx\n```\n\ny\n~~~~ \t"]) {
    const { rows, blocks } = traitsOf(code + "\nafter", "", facts);
    assert.equal(blocks, 2);
    assert.equal(rows[71], code.length);
    assert.equal(rows[73 + 70], code.length + 1);
  }
});

test("what a page says of itself becomes eleven numbers; an offer in a menu does not make a page one of a shop's goods", () => {
  assert.deepEqual([...facts], [40, 6, 3, 1, 0, 0, 0, 0, 0, 2, 0]);
  assert.deepEqual(
    [
      ...factsOf(
        {
          url: "https://a.example/forum/t/12",
          meta: { "og:type": "product" },
          data: [{ "@type": ["Thing", "Product"] }, { "@type": "Organization" }, { "@type": "BreadcrumbList" }],
        },
        500,
      ),
    ],
    [0.5, 1, 0, 0, 1, 1, 1, 1, 1, 3, 1],
  );
  const menu = factsOf(
    {
      url: "https://a.example/",
      meta: {},
      data: [
        {
          "@graph": [
            { "@type": "Restaurant", hasMenu: { hasMenuItem: [{ "@type": "MenuItem", offers: { "@type": "Offer", price: "9" } }] } },
          ],
        },
      ],
    },
    500,
  );
  assert.deepEqual([menu[4], menu[10]], [1, 0]);
});

test("content stays, clutter goes, hours and a telephone stay wherever they stand", () => {
  const out = contentOf(WHOLE, "How bread is made", facts);
  for (const stays of [
    "# How bread is made",
    "gets a brick",
    "## The flour",
    "## The time",
    "strong flour",
    "Mon-Fri 8:00 - 17:00, call 020 7946 0958",
  ])
    assert.ok(out.includes(stays), `${stays}\n${out}`);
  for (const goes of ["Share on Facebook", "Tweet", "You may also like", "Ten soups", "newsletter", "Enter your email"])
    assert.ok(!out.includes(goes), `${goes}\n${out}`);
  assert.equal(contentOf("", "", facts), "");
  assert.equal(contentOf("Hello", "", facts), "Hello", "one block stays in any case");
  const wide = `# Größe\n\n${"Überall liegt Schnee, und die Straßen sind leer. 東京の冬は寒いです。 ".repeat(9)}\n\n\u{1F9CA} Eis`;
  assert.ok(contentOf(wide, "Größe", facts).startsWith("# Größe\n\nÜberall liegt Schnee"), "letters of other scripts come back whole");
});

test("a bare URL at the start of the page or title does not stop the judge", () => {
  const url = "https://example.org/some/path",
    { rows } = traitsOf(`${url} Example bread\n\n${LONG}`, `${url} bread`, facts);
  assert.equal(rows[2], 2, "only the words after the URL count");
  assert.equal(rows[21], 0.5, "the title shares only the word bread");
  for (const [text, title] of [
    [`${url}\n\n${WHOLE}`, ""],
    [WHOLE, "http://example.org/"],
  ]) {
    const out = contentOf(text, title, facts);
    assert.ok(out.includes("gets a brick") && !out.includes("Share on Facebook"));
  }
});

test("the teaching rows own just their bytes after the judge handles another page", () => {
  const { rows } = traitsOf(PAGE, "How bread is made", facts);
  assert.equal(rows.buffer.byteLength, rows.byteLength);
  const saved = rows.slice();
  assert.deepEqual(traitsOf(PAGE, "How bread is made", facts, 0).rows, saved);
  contentOf(WHOLE, "", facts);
  assert.deepEqual(rows, saved);
});

test("seventy numbers a block, where it stands, and whether it holds a fact", () => {
  const { rows, blocks } = traitsOf(PAGE, "How bread is made", facts),
    row = (i: number) => [...rows.slice(i * 73, i * 73 + 73)],
    bytes = Buffer.from(PAGE);
  assert.equal(blocks, 11);
  assert.deepEqual(
    [row(0)[0], row(0)[1], row(4)[0], row(4)[4], row(5)[0], row(8)[6], row(8)[7]],
    [1, 1, 2, 2, 6, 3, 1],
    "a heading, a list of two lines, a picture, three links and nothing else",
  );
  assert.equal(bytes.subarray(row(6)[70], row(6)[71]).toString(), "Share on Facebook");
  assert.deepEqual(
    Array.from({ length: 11 }, (_, i) => row(i)[72]),
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    "the last one has hours and a telephone",
  );
  assert.equal(
    traitsOf(Array.from({ length: 900 }, (_, i) => `Line ${i}`).join("\n\n"), "", facts).blocks,
    900,
    "more blocks than there was room for at first",
  );
});

test("the reader with it and without it, at home and on another thread", async () => {
  const html = `<!doctype html><title>How bread is made</title><meta property="og:type" content="article"><main><article><h1>How bread is made</h1><p>${LONG}</p><h2>The flour</h2><p>${LONG}</p><p>${LONG}</p></article><section><h2>You may also like</h2><p><a href="/a">Ten soups for winter</a> <a href="/b">The best knives</a></p></section></main>`,
    url = "https://a.example/blog/bread";
  const all = readPage(html, url),
    sharp = readPage(html, url, { sharp: true }),
    hands = crew(1);
  assert.equal(sharp.markdown, contentOf(all.markdown, all.title, factsOf(all, html.length)));
  assert.ok(sharp.markdown.includes("gets a brick") && sharp.markdown.length <= all.markdown.length);
  for (let i = 0; i < 9; i++) assert.equal((await hands.see(html, url, 200, { sharp: true })).page.markdown, sharp.markdown);
  hands.close();
});

test("a page made to be slow is judged in time", () => {
  for (const text of [
    "[".repeat(200_000),
    "a\n\n".repeat(60_000),
    "[a](b)".repeat(60_000),
    "1".repeat(200_000),
    "1 ".repeat(100_000),
    "@a".repeat(100_000),
    "9:00 ".repeat(50_000),
    `${"```\n\n".repeat(30_000)}`,
    "share ".repeat(60_000),
    "(".repeat(200_000),
    "![".repeat(100_000),
  ]) {
    const t = process.cpuUsage();
    try {
      contentOf(text, "a b c d", facts);
    } catch {
      /* it may give up, it may not hang */
    }
    const ms = process.cpuUsage(t).user / 1000;
    assert.ok(ms < 3_000, `${text.slice(0, 12)}: ${Math.round(ms)} ms`);
  }
});

test("a menu keeps its dishes, its prices and its days: no holes in a list", () => {
  const dishes = Array.from(
    { length: 24 },
    (_, i) =>
      `<div><h4>Dish number ${i + 1}</h4><p>tomato, basil and a little oil</p><p>${i % 3 ? `${9 + i},50 €` : `KSh ${900 + i}`}</p></div>`,
  ).join("");
  const page = `<!doctype html><title>Menu</title><nav><a href="/">Home</a> <a href="/b">Book</a></nav><main><h1>Our menu</h1>${dishes}<h3>Opening hours</h3><p>Monday</p><p>closed</p><p>Tuesday to Sunday</p><p>12:00 - 22:00</p><p><a href="https://www.google.com/maps/place/x">12 High Street</a></p></main><footer><a href="/p">Privacy</a></footer>`;
  const md = readPage(page, "https://a.example/menu", { sharp: true }).markdown;
  for (let i = 1; i <= 24; i++)
    assert.ok(
      new RegExp(`Dish number ${i}\\n[^]*?tomato, basil and a little oil\\n[^]*?${i % 3 === 1 ? `KSh ${899 + i}` : `${8 + i},50 €`}`).test(
        md,
      ),
      `dish ${i}\n${md}`,
    );
  for (const what of ["# Our menu", "Opening hours", "Monday", "closed", "Tuesday to Sunday", "12:00 - 22:00", "12 High Street"])
    assert.ok(md.includes(what), what);
});
