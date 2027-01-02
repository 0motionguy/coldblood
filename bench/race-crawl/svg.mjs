// The race of the crawlers as a picture that moves, for README.md.   node bench/race-crawl/svg.mjs   -> site/race.svg and, for phones, site/race-phone.svg, out of site/sample/race-site.json
// It plays at true speed, over and over. Whoever asked for less motion, and a viewer without animation, sees the moment at which Coldblood is home.
import { readFileSync, writeFileSync } from "node:fs";

const site = (f) => new URL(`../../site/${f}`, import.meta.url),
  { lanes, came, pages, at } = JSON.parse(readFileSync(site("sample/race-site.json"), "utf8")),
  font = (f) => `url(data:font/woff2;base64,${readFileSync(site(`fonts/${f}`)).toString("base64")})`, // (a picture on GitHub may ask for nothing: its letters are in it)
  PLAYS = 9, // seconds that are played, then everything stands for three
  LOOP = PLAYS + 3,
  W = 1200,
  PITCH = 36,
  TOP = 158,
  X = 348,
  CELL = 5, // 144 of them beside each other, 4 deep, as on the page
  WIDE = 144 * CELL,
  APART = 30, // those that bring HTML run in a class of their own
  ICE = "#a9c9da",
  BLOOD = "#dc0428",
  H = TOP + lanes.length * PITCH + APART + 50;
const said = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;"),
  seconds = (s) => (s < 9.95 ? s.toFixed(1) : String(Math.round(s)));
/** How far a lane is at a moment, in parts of all pages. */
const far = (log, t) => log.filter(([, ms]) => ms <= t * 1000).length / pages.length;
// (the dots come in from the left, out of a window of their own: a shape that cuts another one does not move in every browser)
const away = (part) => `${Math.round((part - 1) * 144) * CELL}px`;
const moves = lanes.map((_, p) => {
  const steps = Array.from({ length: PLAYS * 10 + 1 }, (_, i) => i / 10),
    line = steps.map((t) => `${((100 * t) / LOOP).toFixed(2)}%{transform:translateX(${away(far(came[p], t))})}`);
  return `@keyframes r${p}{${line.join("")}100%{transform:translateX(${away(far(came[p], PLAYS))})}}#r${p}{animation-name:r${p};transform:translateX(${away(far(came[p], lanes[0].seconds))})}`;
});
// the clock: a text for each half second, one seen at a time; standing still it says when ours was home
const ticks = Array.from({ length: PLAYS * 2 + 1 }, (_, i) => i / 2),
  clock = ticks.map((t, i) => {
    const from = ((100 * t) / LOOP).toFixed(2),
      to = i === ticks.length - 1 ? "100" : ((100 * (t + 0.5)) / LOOP - 0.01).toFixed(2);
    return `@keyframes k${i}{0%,${from}%{opacity:0}${(Number(from) + 0.01).toFixed(2)}%,${to}%{opacity:1}${to === "100" ? "" : `${(Number(to) + 0.01).toFixed(2)}%,100%{opacity:0}`}}#k${i}{animation:k${i} ${LOOP}s step-end infinite}`;
  });
const raw = lanes.findIndex((l) => !l.text),
  row = (p) => TOP + p * PITCH + (p >= raw ? APART : 0);
const rows = lanes.map(({ name, tool, text, seconds: s }, p) => {
  const y = row(p);
  return `<g${text ? "" : ' opacity=".66"'}><text x="40" y="${y + 16}" class="${p ? "n" : "n us"}">${said(name)}</text><text x="152" y="${y + 16}" class="t">${said(tool)}</text>
<svg x="${X}" y="${y}" width="${WIDE}" height="20"><rect width="${WIDE}" height="20" fill="url(#seed)"/></svg><svg x="${X}" y="${y}" width="${WIDE}" height="20"><rect id="r${p}" class="go" width="${WIDE}" height="20" fill="url(#${text ? "ice" : "blood"})"/></svg>
<text x="1160" y="${y + (p ? 18 : 20)}" class="${p ? "s" : "s us"}">${seconds(s)} s</text></g>`;
});
const cells = (id, colour, r) =>
  `<pattern id="${id}" x="0" y="0" width="${CELL}" height="${CELL}" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="${r}" fill="${colour}"/></pattern>`;
// the title is cut as on the page: left of the blade it is blood, right of it ice, a little higher
const title = `ONE WEBSITE, ${pages.length} PAGES`,
  blade = [471, 0, 435, 128];
writeFileSync(
  site("race.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="One website of ${pages.length} pages, ${lanes.length} crawlers: Coldblood has all of it as clean text after ${seconds(lanes[0].seconds)} seconds, ${lanes
    .slice(1)
    .filter((l) => l.text)
    .map((l) => `${said(l.name)} ${said(l.tool)} after ${seconds(l.seconds)}`)
    .join(", ")}">
<style>@font-face{font-family:H;src:${font("sofia-sans-extra-condensed-latin-900-normal.woff2")} format("woff2")}@font-face{font-family:M;src:${font("commit-mono-latin-400-normal.woff2")} format("woff2")}@font-face{font-family:M;font-weight:700;src:${font("commit-mono-latin-700-normal.woff2")} format("woff2")}
text{font:16px M,ui-monospace,Menlo,Consolas,monospace;fill:#e9f5fb}.h{font:900 84px H,Impact,sans-serif;word-spacing:13px}.t,.q{fill:#8fb3c6}.q{font-size:15px}.s{text-anchor:end;font:900 27px H,Impact,sans-serif;fill:#a9c9da}.us{fill:#fff;font-weight:700}.s.us{font-size:38px;font-weight:900}.v{fill:#ff6a5e;font-size:14px}
.go{animation:${LOOP}s linear infinite}${moves.join("")}.k{opacity:0;text-anchor:end;font:900 84px H,Impact,sans-serif;fill:#fff}.w{text-anchor:end}#now{opacity:1;animation:gone 1ms forwards}@keyframes gone{to{opacity:0}}${clock.join("")}@media(prefers-reduced-motion:reduce){.go,.k{animation:none!important}}</style>
<defs>${cells("ice", ICE, 2.1)}${cells("blood", BLOOD, 2.1)}${cells("seed", "#13222c", 1.1)}<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#bfe3f5" stop-opacity="0"/></linearGradient><radialGradient id="warm"><stop offset="0" stop-color="#5a0514" stop-opacity=".55"/><stop offset="1" stop-color="#5a0514" stop-opacity="0"/></radialGradient>
<clipPath id="left"><path d="M0 0H${blade[0]}L${blade[2]} ${blade[3]}H0z"/></clipPath><clipPath id="right"><path d="M${blade[0] + 3} 0H${W}V${blade[3]}H${blade[2] + 3}z"/></clipPath></defs>
<rect width="${W}" height="${H}" fill="#04070b"/><ellipse cx="120" cy="40" rx="520" ry="190" fill="url(#warm)"/>
<g clip-path="url(#left)"><text x="40" y="90" class="h" style="fill:${BLOOD}">${title}</text></g><g clip-path="url(#right)"><text x="40" y="83" class="h" style="fill:#e9f5fb">${title}</text></g>
<path d="M${blade[0] - 1} 0h4L${blade[2] + 1} ${blade[3]}h-1z" fill="url(#edge)"/>
<text x="1160" y="86" id="now" class="k">${seconds(lanes[0].seconds)} s</text>${ticks.map((t, i) => `<text x="1160" y="86" id="k${i}" class="k">${t.toFixed(1)} s</text>`).join("")}<text x="960" y="62" class="q w">real time</text><text x="960" y="82" class="q w">each dot is a page</text>
<text x="40" y="${TOP - 18}" class="q">Clean text, ready to use</text><text x="1160" y="${TOP - 18}" class="q w">finished after</text><text x="40" y="${row(raw) - 11}" class="v">Raw HTML, not cleaned</text>
${rows.join("\n")}
<text x="40" y="${H - 20}" class="q">Python’s documentation on a GitHub machine, 50 ms per answer, every crawler on its default settings, ${at}</text>
</svg>
`,
);

// the same race for a narrow window: letters twice as large for the picture's width, and of the eleven those that most people know, in both classes
const few = ["coldblood", "firecrawl-blood", "scrapy-html2text", "crawl4ai-http", "spider", "scrapy"].map((id) => lanes.findIndex((l) => l.id === id)),
  PW = 640,
  ACROSS = 96, // 6 deep
  PC = 6.25,
  HIGH = PC * 6,
  head = 214,
  STEP = 96,
  split = few.findIndex((p) => !lanes[p].text),
  place = (k) => head + k * STEP + (k >= split ? 46 : 0),
  PH = place(few.length - 1) + STEP + 48,
  off = (part) => `${(Math.round((part - 1) * ACROSS) * PC).toFixed(2)}px`,
  runs = few.map((p) => {
    const line = Array.from({ length: PLAYS * 10 + 1 }, (_, i) => `${((10 * i) / LOOP).toFixed(2)}%{transform:translateX(${off(far(came[p], i / 10))})}`);
    return `@keyframes r${p}{${line.join("")}100%{transform:translateX(${off(far(came[p], PLAYS))})}}#r${p}{animation-name:r${p};transform:translateX(${off(far(came[p], lanes[0].seconds))})}`;
  }),
  dots = (id, colour, r) => `<pattern id="${id}" width="${PC}" height="${PC}" patternUnits="userSpaceOnUse"><circle cx="${PC / 2}" cy="${PC / 2}" r="${r}" fill="${colour}"/></pattern>`;
writeFileSync(
  site("race-phone.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" role="img" aria-label="One website of ${pages.length} pages: Coldblood has all of it as clean text after ${seconds(lanes[0].seconds)} seconds">
<style>@font-face{font-family:H;src:${font("sofia-sans-extra-condensed-latin-900-normal.woff2")} format("woff2")}@font-face{font-family:M;src:${font("commit-mono-latin-400-normal.woff2")} format("woff2")}
text{font:25px M,ui-monospace,Menlo,Consolas,monospace;fill:#e9f5fb}.h{font:900 92px H,Impact,sans-serif}.t,.q{fill:#8fb3c6}.q{font-size:22px}.s{text-anchor:end;font:900 40px H,Impact,sans-serif;fill:#a9c9da}.us{fill:#fff}.s.us{font-size:52px}.v{fill:#ff6a5e;font-size:22px}
.go{animation:${LOOP}s linear infinite}${runs.join("")}.k{opacity:0;text-anchor:end;font:900 92px H,Impact,sans-serif;fill:#fff}#now{opacity:1;animation:gone 1ms forwards}@keyframes gone{to{opacity:0}}${clock.join("")}@media(prefers-reduced-motion:reduce){.go,.k{animation:none!important}}</style>
<defs>${dots("ice", ICE, 2.6)}${dots("blood", BLOOD, 2.6)}${dots("seed", "#13222c", 1.4)}<radialGradient id="warm"><stop offset="0" stop-color="#5a0514" stop-opacity=".55"/><stop offset="1" stop-color="#5a0514" stop-opacity="0"/></radialGradient></defs>
<rect width="${PW}" height="${PH}" fill="#04070b"/><ellipse cx="60" cy="40" rx="420" ry="220" fill="url(#warm)"/>
<text x="20" y="92" class="h" style="fill:${BLOOD}">${pages.length} PAGES</text><text x="620" y="92" id="now" class="k">${seconds(lanes[0].seconds)} s</text>${ticks.map((t, i) => `<text x="620" y="92" id="k${i}" class="k">${t.toFixed(1)} s</text>`).join("")}
<text x="20" y="136" class="q">one website, each dot is a page</text><text x="20" y="${head - 30}" class="q">Clean text, ready to use</text><text x="620" y="${head - 30}" class="q" text-anchor="end">finished after</text><text x="20" y="${place(split) - 30}" class="v">Raw HTML, not cleaned</text>
${few
  .map((p, k) => {
    const { name, tool, text, seconds: s } = lanes[p],
      y = place(k);
    return `<g${text ? "" : ' opacity=".7"'}><text x="20" y="${y + 22}" class="${p ? "n" : "us"}">${said(name)}${text && !["crawl", "HTML"].includes(tool) ? ` <tspan class="t" font-size="22">${said(tool)}</tspan>` : ""}</text><text x="620" y="${y + 26}" class="${p ? "s" : "s us"}">${seconds(s)} s</text>
<svg x="20" y="${y + 36}" width="600" height="${HIGH}"><rect width="600" height="${HIGH}" fill="url(#seed)"/><rect id="r${p}" class="go" width="600" height="${HIGH}" fill="url(#${text ? "ice" : "blood"})"/></svg></g>`;
  })
  .join("\n")}
<text x="20" y="${PH - 20}" class="q">six of eleven setups, ${at}</text>
</svg>
`,
);
