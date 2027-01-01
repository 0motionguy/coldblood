// The race of the crawlers as a picture that moves, for README.md.   node bench/race-crawl/svg.mjs   -> site/race.svg, out of site/sample/race-site.json
// It plays at true speed, over and over. Whoever asked for less motion, and a viewer without animation, sees the moment at which Coldblood is home.
import { readFileSync, writeFileSync } from "node:fs";

const { lanes, came, pages, at } = JSON.parse(readFileSync(new URL("../../site/sample/race-site.json", import.meta.url), "utf8")),
  PLAYS = 9, // seconds that are played, then everything stands for three
  LOOP = PLAYS + 3,
  W = 1200,
  PITCH = 36,
  TOP = 96,
  X = 348,
  CELL = 5, // 144 of them beside each other, 4 deep, as on the page
  WIDE = 144 * CELL,
  ICE = "#a9c9da",
  BLOOD = "#dc0428",
  H = TOP + lanes.length * PITCH + 52;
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
const rows = lanes.map(({ name, tool, text, seconds: s }, p) => {
  const y = TOP + p * PITCH;
  return `<text x="40" y="${y + 16}" class="${p ? "n" : "n us"}">${said(name)}</text><text x="152" y="${y + 16}" class="t">${said(tool === "HTML" ? "raw HTML" : tool)}</text>
<svg x="${X}" y="${y}" width="${WIDE}" height="20"><rect width="${WIDE}" height="20" fill="url(#seed)"/></svg><svg x="${X}" y="${y}" width="${WIDE}" height="20"><rect id="r${p}" class="go" width="${WIDE}" height="20" fill="url(#${text ? "ice" : "blood"})"/></svg>
<text x="1160" y="${y + 17}" class="${p ? "s" : "s us"}">${seconds(s)} s</text>`;
});
const cells = (id, colour, r) =>
  `<pattern id="${id}" x="0" y="0" width="${CELL}" height="${CELL}" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="${r}" fill="${colour}"/></pattern>`;
writeFileSync(
  new URL("../../site/race.svg", import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="One website of ${pages.length} pages, ${lanes.length} crawlers: Coldblood has all of it as clean text after ${seconds(lanes[0].seconds)} seconds, ${lanes
    .slice(1)
    .filter((l) => l.text)
    .map((l) => `${said(l.name)} ${said(l.tool)} after ${seconds(l.seconds)}`)
    .join(", ")}">
<style>text{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:16px;fill:#e9f5fb}.h{font:700 25px ui-sans-serif,system-ui,sans-serif}.t,.q{fill:#8fb3c6}.q{font-size:15px}.s{text-anchor:end;font-weight:700;font-size:18px;fill:#a9c9da}.us{fill:#fff;font-weight:700}.s.us{font-size:23px}
.go{animation:${LOOP}s linear infinite}${moves.join("")}.k{opacity:0;text-anchor:end;font-weight:700;font-size:34px;fill:#fff}.w{text-anchor:end}#now{opacity:1;animation:gone 1ms forwards}@keyframes gone{to{opacity:0}}${clock.join("")}@media(prefers-reduced-motion:reduce){.go,.k{animation:none!important}}</style>
<defs>${cells("ice", ICE, 2.1)}${cells("blood", BLOOD, 2.1)}${cells("seed", "#13222c", 1.1)}</defs>
<rect width="${W}" height="${H}" fill="#04070b"/>
<text x="40" y="44" class="h">One website, ${pages.length} pages, at true speed</text><text x="40" y="70" class="q">A dot is a page brought home.</text><circle cx="${X + 6}" cy="65" r="6" fill="${ICE}"/><text x="${X + 20}" y="70" class="q">clean text</text><circle cx="${X + 136}" cy="65" r="6" fill="${BLOOD}"/><text x="${X + 150}" y="70" class="q">raw HTML, still to be cut</text>
<text x="1160" y="48" id="now" class="k">${seconds(lanes[0].seconds)} s</text>${ticks.map((t, i) => `<text x="1160" y="48" id="k${i}" class="k">${t.toFixed(1)} s</text>`).join("")}<text x="1160" y="72" class="q w">on the clock</text>
${rows.join("\n")}
<text x="40" y="${H - 22}" class="q">Python’s documentation on a GitHub machine, 50 ms an answer, each crawler as it comes, ${at}</text>
</svg>
`,
);
