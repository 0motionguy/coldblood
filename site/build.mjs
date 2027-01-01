// Puts the page together in site/out: node site/build.mjs [port]   With a port it is served as well, on this computer only, and put together anew at every visit of "/".
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { extname } from "node:path";
import { brotliDecompressSync } from "node:zlib";

const root = new URL("../", import.meta.url),
  out = new URL("site/out/", root),
  at = (p) => new URL(p, root);
const FILES = [
  "index.html",
  "cold.css",
  "cold.js",
  "reader.js",
  "stream.js",
  "veins.js",
  "plates.js",
  "three/",
  "fonts/",
  "sample/",
  "card.jpg",
].filter((f) => existsSync(at(`site/${f}`)));
// What the page says about itself, that nothing leaves it, its own headers enforce: it may talk to the place it came from and to nobody else.
const HEADERS = {
  "content-security-policy":
    "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};
// The card that X, Discord and others show needs the page's full address, so it comes in only when that is known: SITE=https://... node site/build.mjs
const site = process.env.SITE?.replace(/\/$/, ""),
  card = !site
    ? ""
    : `<link rel="canonical" href="${site}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Coldblood">
<meta property="og:url" content="${site}/">
<meta property="og:title" content="Coldblood: scrape in cold blood">
<meta property="og:description" content="Web pages, PDFs, Office files and whole sites cut down to clean data, on your own machine. Open source, no key. The page measures its speed in your own tab.">
<meta property="og:image" content="${site}/card.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="An artery of red blood cells is cut by a blade of light; behind it the blood is ice and carries rows of data. Headline: Scrape in cold blood.">
<meta name="twitter:card" content="summary_large_image">${whole("facts.json", (s) => `\n<script type="application/ld+json">${JSON.stringify(JSON.parse(s)).replaceAll("<", "\\u003c")}</script>`)}`;
/** A file that speaks of the page's own address ({{SITE}}): nothing before that is known. */
function whole(name, as) {
  return site && existsSync(at(`site/${name}`)) ? as(readFileSync(at(`site/${name}`), "utf8").replaceAll("{{SITE}}", site)) : "";
}
const files = () => {
  for (const f of FILES) cpSync(at(`site/${f}`), new URL(f, out), { recursive: true });
  for (const f of ["llms.txt", "robots.txt", "sitemap.xml"]) whole(f, (s) => writeFileSync(new URL(f, out), s));
  // logos stand in the page itself, one path each ("e:" before it: what lies in it twice is a hole)
  const icons = JSON.parse(readFileSync(at("site/icons.json"), "utf8")),
    none = [],
    path = (d) => `<path${d.startsWith("e:") ? ' fill-rule="evenodd"' : ""} d="${d.replace("e:", "")}"/>`;
  const drawn = (html) =>
    html.replace(/<svg data-icon="(\w+)"><\/svg>/g, (_, name) =>
      icons[name] ? `<svg data-icon="${name}" viewBox="0 0 24 24" aria-hidden="true">${path(icons[name])}</svg>` : (none.push(name), ""),
    );
  // the numbers of the crawl come out of the crawl itself
  const crawl = JSON.parse(readFileSync(at("site/sample/crawl.json"), "utf8")),
    told = {
      pages: crawl.pages.length.toLocaleString("en"),
      links: crawl.links.toLocaleString("en"),
      took: (crawl.took / 1000).toFixed(1),
    };
  writeFileSync(
    new URL("index.html", out),
    drawn(readFileSync(at("site/index.html"), "utf8"))
      .replace("<!-- card -->\n", card && `${card}\n`)
      .replace(/(data-crawl="(\w+)">)[^<]*/g, (_, tag, what) => tag + told[what])
      // (what every engine asks for, for whoever reads the page without a script: out of the files themselves, in the words of cold.js)
      .replace(/<span>(\w+)\.wasm [^<]*<\/span>/g, (_, name) => {
        const file = brotliDecompressSync(readFileSync(at(`wasm/${name}.wasm.br`))),
          n = file.length;
        return `<span>${`${name}.wasm`.padEnd(12)}${(n > 1e6 ? `${(n / 1e6).toFixed(2)} MB` : `${Math.round(n / 1000)} KB`).padStart(8)}  asks for: ${JSON.stringify(WebAssembly.Module.imports(new WebAssembly.Module(file)).map((i) => `${i.module}.${i.name}`))}</span>`;
      }),
  );
  if (none.length) console.error(`without a logo: ${none.join(", ")}`);
  writeFileSync(
    new URL("_headers", out),
    `/*\n${Object.entries(HEADERS)
      .map(([k, v]) => `  ${k}: ${v}\n`)
      .join("")}`,
  );
};
rmSync(out, { recursive: true, force: true });
mkdirSync(new URL("lib/", out), { recursive: true });
files();
// (the part for browsers, and whatever it asks for in turn)
const lib = new Set(["web"]);
for (const f of lib) {
  const js = readFileSync(at(`dist/${f}.js`), "utf8");
  for (const [, next] of js.matchAll(/from "\.\/([\w-]+)\.js"/g)) lib.add(next);
  writeFileSync(new URL(`lib/${f}.js`, out), js);
}
for (const f of ["page", "paper", "pdf", "office", "mcp", "site", "judge", "places"])
  writeFileSync(new URL(`${f}.wasm`, out), brotliDecompressSync(readFileSync(at(`wasm/${f}.wasm.br`))));

const port = Number(process.argv[2]);
if (port) {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css",
    ".js": "text/javascript",
    ".json": "application/json",
    ".wasm": "application/wasm",
    ".pdf": "application/pdf",
    ".woff2": "font/woff2",
    ".jpg": "image/jpeg",
  };
  http
    .createServer((req, res) => {
      const path = new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html");
      try {
        if (path.includes("..")) throw new Error();
        if (path === "/index.html") files();
        res
          .writeHead(200, {
            ...HEADERS,
            "content-type": types[extname(path)] ?? "text/plain",
            "cache-control": path.startsWith("/sample/") ? "max-age=60" : "no-store",
          })
          .end(readFileSync(new URL(`.${path}`, out)));
      } catch {
        res.writeHead(404).end();
      }
    })
    .listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/`));
}
