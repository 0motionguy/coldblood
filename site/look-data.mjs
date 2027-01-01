// Made-up runs for the window "Steady hands", so that it can be looked at before the real ones are there: made-up names, made-up numbers, and the page says so. This is never committed as data and never goes up.
//   node site/look-data.mjs && node site/build.mjs
import { writeFileSync } from "node:fs";

const TASKS = [
  ["packages", "Dart packages", "dart", "pub.dev", 'Search for "markdown", sort the results by downloads and give the names of the first five packages.'],
  ["gems", "RubyGems", "rubygems", "rubygems.org", 'Search for the gem "nokogiri", open it and give its newest version and the names of its runtime dependencies.'],
  ["wiki", "Wikipedia", "wikipedia", "en.wikipedia.org", "Find the article about web crawlers, switch to its German version and give the title of the German article and its address."],
  ["release", "GitHub", "github", "github.com/denoland/deno/releases", "On which day was the release v2.0.0 published?"],
  ["papers", "arXiv", "arxiv", "arxiv.org", 'Search in the titles for "web agents", put the newest announcements first and give the arXiv numbers of the first five papers.'],
  ["form", "A form", "", "quotes.toscrape.com/search.aspx", 'Choose the author Albert Einstein and the tag "success", search, and give the quote that comes.'],
  ["scroll", "Endless list", "", "quotes.toscrape.com/scroll", "The list goes on as one scrolls down. How many quotes by Albert Einstein does the whole list hold, to its end?"],
  ["books", "Book shop", "", "books.toscrape.com", 'Go through all pages of the category "Mystery" and give the five cheapest books in it with their prices, the cheapest first.'],
  ["films", "Oscars", "", "scrapethissite.com/pages", "Among the sandbox pages open the one about Oscar winning films, show the year 2012 and give the three films with the most awards, each with its nominations and awards."],
  ["rust", "Rust docs", "rust", "doc.rust-lang.org/std", "Search this documentation for the method retain of HashMap: since which version of Rust is it there?"],
];
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  DID = ['presses "Search"', "opens the third result", 'types "markdown"', "scrolls down", 'chooses "Price"', "goes back", "reads from line 80", 'presses "Next"'];
const hand = (name, where, pace, wrong, told) => {
  const runs = Object.fromEntries(
    TASKS.map(([id]) => {
      const took = +((6 + rnd() * 16) * pace).toFixed(1),
        n = 3 + Math.floor(rnd() * 9),
        think = (took * 0.62) / (n + 1),
        act = (took * 0.38) / n;
      return [
        id,
        {
          took,
          right: !wrong.includes(id),
          answer: wrong.includes(id) ? "null" : '[{"name":"an example"},{"name":"another one"}]',
          did: told[3] === "not told" ? n : Array.from({ length: n }, (_, i) => [+(think * (i + 1) + act * i).toFixed(2), Math.round(act * 1000), DID[Math.floor(rnd() * DID.length)]]),
        },
      ];
    }),
  );
  return {
    name,
    where,
    told: [String(10 - wrong.length), `${Math.round(Object.values(runs).reduce((n, r) => n + r.took, 0))} s`, ...told.slice(2)],
    runs,
  };
};
writeFileSync(
  new URL("sample/hands.json", import.meta.url),
  JSON.stringify({
    at: "MADE UP",
    tasks: TASKS.map(([id, tab, icon, site, task]) => ({ id, tab, icon, site, url: `https://${site}`, task })),
    heads: ["Right", "Time", "Cost", "Tokens"],
    hands: [
      hand("Coldblood", "your own Chrome", 1, [], ["", "", "$0.15", "93k"]),
      hand("Example cloud", "its cloud, its model", 2.6, [], ["", "", "$1.00", "not told"]),
      hand("example-one", "same PC, same model", 2.5, ["scroll"], ["", "", "$0.90", "610k"]),
      hand("Example MCP", "A maker, same model", 2.1, ["books"], ["", "", "$1.40", "980k"]),
      hand("Example Tools MCP", "A maker, same model", 2.4, ["books", "papers"], ["", "", "$1.10", "720k"]),
      hand("Example 3", "A maker, same model", 3.1, ["scroll", "books"], ["", "", "$0.80", "540k"]),
    ],
    how: "MADE-UP NAMES AND NUMBERS, FOR THE LOOK ALONE. Ten tasks written before any of them was tried, each done once by everybody, with one model on one computer. The one in a cloud says how many steps it took, not when: they stand evenly. Flat: the model thinks. A beat: the browser does something.",
  }),
);
