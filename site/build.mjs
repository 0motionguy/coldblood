// Puts the page together in site/out: node site/build.mjs [port]   With a port it is served as well, on this computer only, and put together anew at every visit of "/".
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { extname } from "node:path";
import { brotliDecompressSync } from "node:zlib";

const root = new URL("../", import.meta.url),
  out = new URL("site/out/", root),
  at = (p) => new URL(p, root);
/** In the order in which the page asks them what they want. */
const ENGINES = ["page", "paper", "pdf", "eyes", "office", "mcp", "site", "judge", "places"];
const FILES = [
  "index.html",
  "cold.css",
  "cold.js",
  "reader.js",
  "stream.js",
  "hands.js",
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
  // the race of the browsers comes out of what was measured (sample/hands.json); without that there is no such screen and no way to it
  const measured = at("site/sample/hands.json"),
    words = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const operated = (html) => {
    if (!existsSync(measured))
      return html.replace(/<!-- hands -->[^]*?<!-- \/hands -->\n*/, "").replace('<a href="#hands">Operate</a>', "");
    const { tasks, hands, heads, how } = JSON.parse(readFileSync(measured, "utf8")),
      cell = (role, inner, more = "") => `<span role="${role}"${more}>${inner}</span>`,
      tabs = tasks.map(
        (t, i) =>
          `<button type="button" value="${t.id}" aria-pressed="${!i}">${t.icon ? `<svg data-icon="${t.icon}"></svg>` : ""}${words(t.tab)}</button>`,
      ),
      top = `<div class="op" role="row">${cell("columnheader", "", ' aria-label="Browser"')}${cell("columnheader", "", ' aria-label="What it did, second by second"')}${heads.map((x) => cell("columnheader", words(x))).join("")}</div>`,
      rows = hands.map(
        (x, i) =>
          `<div class="op${i ? "" : " us"}" role="row">${cell("rowheader", `<strong>${words(x.name)}</strong><small>${words(x.where)}</small>`)}${cell("cell", '<ol class="unseen"></ol>', ' class="beats" data-hand')}${x.told.map((v) => cell("cell", words(v))).join("")}</div>`,
      );
    return html
      .replace('id="jobs"></div>', () => `id="jobs">${tabs.join("")}</div>`)
      .replace(
        '<canvas id="pulse" aria-hidden="true"></canvas>\n',
        () => `<canvas id="pulse" aria-hidden="true"></canvas>\n      ${[top, ...rows].join("\n      ")}\n`,
      )
      .replace('id="order"></span>', () => `id="order">coldblood do ${words(tasks[0].site)} "${words(tasks[0].task)}"</span>`)
      .replace(
        'id="came-who"></h3><pre id="came"></pre>',
        () => `id="came-who">${words(hands[0].name)}</h3><pre id="came">${words(hands[0].runs[tasks[0].id].answer ?? "")}</pre>`,
      )
      .replace('id="ops-how"></p>', () => `id="ops-how">${how}</p>`);
  };
  // the lanes of the race, and what is said about them, come out of the race itself (sample/race.json, written by bench/race/lanes.mjs)
  const { lanes, at: day, run, ran, quicker, faster, level, blooded } = JSON.parse(readFileSync(at("site/sample/race.json"), "utf8")),
    NUMBER = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"],
    big = (s) => s[0].toUpperCase() + s.slice(1);
  const raced = (html) => {
    if (!lanes) return html;
    const [ours, ...others] = lanes,
      most = Math.max(...lanes.map((l) => l.right)),
      named = (l) => (l.icon === "ibm" ? `<span class="unseen">${words(l.name)}</span>` : words(l.name)), // (that logo is the name)
      row = (l, i) =>
        `<li${i ? (l.tool.length > 16 ? ' class="long"' : "") : ' class="us"'} data-name="${words(l.tool && !/ /.test(l.tool) ? l.tool : l.name)}"><strong>${l.icon ? `<svg data-icon="${l.icon}"></svg>` : ""}${named(l)}</strong> <span>${l.call ? `<code>${words(l.call)}</code>` : words(l.tool)}</span> <i></i> <b${l.right === most ? ' class="first"' : ""}>${l.right}</b> <time>${l.seconds < 9.95 ? l.seconds.toFixed(1) : Math.round(l.seconds).toLocaleString("en")} s</time></li>`,
      better = others.filter((l) => l.right > ours.right);
    if (better.length) throw new Error(`the words on the page do not know that ${better[0].name} loses less`);
    return html
      .replace(
        /(<ol class="field"[^>]*aria-label=")\w+( readers[^>]*>)[^]*?(<\/ol>)/,
        (_, a, b, c) => `${a}${big(NUMBER[lanes.length])}${b}\n      ${lanes.map(row).join("\n      ")}\n    ${c}`,
      )
      .replaceAll("{{lanes}}", NUMBER[lanes.length])
      .replace('id="beside"></dl>', () => {
        // (on the same machine as the race: names one knows, the quickest first, each with a bar to the scale of ours)
        const second = ours.plain[2],
          beside = lanes
            .filter((l) => l.second && ["beautifulsoup", "langchain", "microsoft", "ibm", "firefox"].includes(l.icon === "python" && /Soup/.test(l.name) ? "beautifulsoup" : l.icon))
            .sort((a, b) => b.second - a.second),
          line = (l, said, n) =>
            `<div${n === second ? ' class="us"' : ""}><dt><svg data-icon="${l.icon}"></svg>${named(l)}${l.tool ? ` <small>${words(l.tool)}</small>` : ""}</dt><dd>${said}</dd><svg viewBox="0 0 1000 1" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h${((1000 * n) / second).toFixed(1)}v1H0z"/></svg></div>`;
        return `id="beside">${[line({ ...ours, tool: "" }, `${Math.round(second)} <small>a second</small>`, second), ...beside.map((l) => line(l, `${Math.round(second / l.second)} <small>times slower</small>`, l.second))].join("")}</dl>`;
      })
      .replaceAll("{{ran}}", NUMBER[ran])
      .replaceAll("{{blooded}}", NUMBER[blooded])
      .replaceAll("{{quicker}}", `${big(quicker.join(" and "))} ${quicker.length === 1 ? "is" : "are"} faster but ${quicker.length === 1 ? "loses" : "lose"} more`)
      .replaceAll("{{faster}}", `${big(faster.join(" and "))} ${faster.length === 1 ? "is" : "are"} quicker${level.length ? ` and ${level.join(" and ")} as quick` : ""}, and ${faster.length + level.length === 1 ? "loses" : faster.length + level.length === 2 ? "both lose" : "all lose"} more`)
      .replaceAll("{{day}}", day)
      .replaceAll("{{run}}", run)
      .replaceAll("{{plain}}", `${lanes[0].plain[0]}, in ${lanes[0].plain[1].toFixed(1)}&nbsp;s`);
  };
  // two more races to choose from, each out of its own file (bench/race-crawl/page.mjs, bench/stack.mjs)
  const site = JSON.parse(readFileSync(at("site/sample/race-site.json"), "utf8")),
    stack = JSON.parse(readFileSync(at("site/sample/race-stack.json"), "utf8")),
    PROGRAMS = { coldblood: ["Coldblood", "autopsy", "blood"], httpx: ["httpx", "-td", "go"], webanalyze: ["webanalyze", "-crawl 0", "go"], whatweb: ["WhatWeb", "--aggression 1", "ruby"] };
  const more = (html) => {
    const lane = ({ name, tool, icon, code, raw }, i, big, small, first) =>
        `<li${i ? (first ? "" : raw ? ' class="raw"' : "") : ' class="us"'} data-name="${words(name)}"><strong><svg data-icon="${icon}"></svg>${words(name)}</strong> <span>${code && tool ? `<code>${words(tool)}</code>` : words(tool)}</span> <i></i> <b${first ? ' class="first"' : ""}>${big}</b> <time>${small}</time></li>`,
      took = (s) => (s < 9.95 ? s.toFixed(1) : String(Math.round(s))),
      fill = (race, of, rows) => {
        html = html.replace(new RegExp(`(<ol class="field" data-race="${race}"[^>]*data-of=")\\d+("[^>]*>)`), (_, a, b) => `${a}${of}${b}\n      ${rows.join("\n      ")}\n    `);
      },
      by = (id) => site.lanes.find((l) => l.id === id);
    const [ours, ...others] = site.lanes;
    if (others.some((l) => l.text && l.seconds <= ours.seconds)) throw new Error("the words on the page do not know that another crawler brings clean text first");
    if (stack.lanes.some((l, i) => i && l.right >= stack.lanes[0].right)) throw new Error("the words on the page do not know that another program names more");
    fill("site", site.pages.length, site.lanes.map((l, i) => lane({ ...l, raw: !l.text, code: l.id === "coldblood" || l.id === "firecrawl-blood" }, i, site.came[i].filter(([, ms]) => ms <= ours.seconds * 1000).length, `${took(l.seconds)} s`, !i))); // (how far each was when ours was home, and when it had everything);
    fill("stack", stack.finds.length, stack.lanes.map(({ id, right }, i) => lane({ name: PROGRAMS[id][0], tool: PROGRAMS[id][1], icon: PROGRAMS[id][2], code: true }, i, right, `${Math.round((100 * right) / stack.finds.length)} %`, !i)));
    return html
      // (without a script the clock stands at what ours took)
      .replace(/<b id="clock">[^<]*<\/b> <span id="pacing">[^<]*<\/span>/, () => `<b id="clock">${took(ours.seconds)}</b> <span id="pacing">seconds, and Coldblood has the whole site</span>`)
      .replaceAll("{{home}}", took(ours.seconds))
      .replace(/\{\{took:([\w-]+)\}\}/g, (_, id) => took(by(id).seconds))
      .replaceAll("{{finds}}", String(stack.finds.length))
      .replaceAll("{{stackday}}", stack.at)
      .replaceAll("{{siteday}}", site.at)
      .replaceAll("{{siterun}}", site.run)
      .replaceAll("{{setups}}", NUMBER[site.lanes.length])
      .replaceAll("{{spider}}", took(by("spider").seconds))
      .replaceAll("{{oursonce}}", String(ours.once))
      .replaceAll("{{fireonce}}", String(by("firecrawl-blood").once))
      .replaceAll("{{fire16}}", by("firecrawl-blood").at16.toFixed(1))
      .replaceAll("{{ours16}}", ours.at16.toFixed(1));
  };
  // the numbers of the crawl come out of the crawl itself
  const crawl = JSON.parse(readFileSync(at("site/sample/crawl.json"), "utf8")),
    told = {
      pages: crawl.pages.length.toLocaleString("en"),
      links: crawl.links.toLocaleString("en"),
      took: (crawl.took / 1000).toFixed(1),
    };
  writeFileSync(
    new URL("index.html", out),
    drawn(more(raced(operated(readFileSync(at("site/index.html"), "utf8")))))
      .replace("<!-- card -->\n", card && `${card}\n`)
      .replace(/(data-crawl="(\w+)">)[^<]*/g, (_, tag, what) => tag + told[what])
      .replace("{{engines}}", NUMBER[ENGINES.length])
      .replace("{{seals}}", ENGINES.map((name) => `<span>${name}.wasm</span>`).join("\n"))
      // (what every engine asks for, for whoever reads the page without a script: out of the files themselves, in the words of cold.js)
      .replace(/<span>(\w+)\.wasm<\/span>/g, (_, name) => {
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
for (const f of ENGINES) writeFileSync(new URL(`${f}.wasm`, out), brotliDecompressSync(readFileSync(at(`wasm/${f}.wasm.br`))));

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
