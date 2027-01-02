// film.mjs <address> still|film <segment,segment|all> <wide|tall> [times of stills, by comma]
// The page's own scene, with its clock led by hand: a sixtieth of a second a picture. director.js and film.css are laid behind the page's own files on the way to the browser.
import { chromium } from "playwright-core"; import { mkdirSync, readFileSync } from "node:fs";
const [at, mode, which, shape, times = ""] = process.argv.slice(2), here = new URL("./", import.meta.url), mine = (f) => readFileSync(new URL(f, here), "utf8");
mkdirSync("shots", { recursive: true });
const FLAT = ["table", "spine", "race", "agents", "seal"], [W, H, D0] = shape === "tall" && which !== "spine" ? [405, 720, 1080 / 405] : [1280, 720, 1.5], D = mode === "film" && FLAT.includes(which) ? D0 * 2 : D0;
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const clock = () => {
  const raf = new Map(), timers = new Map(), seen = new Map(), base = Date.now(), v = { now: 0, n: 0 };
  performance.now = () => v.now; Date.now = () => base + v.now;
  window.requestAnimationFrame = (f) => (raf.set(++v.n, f), v.n); window.cancelAnimationFrame = (n) => void raf.delete(n);
  window.setTimeout = (f, ms = 0, ...a) => (timers.set(++v.n, { at: v.now + Math.max(0, Number(ms) || 0), f: () => f(...a) }), v.n);
  window.setInterval = (f, ms = 0, ...a) => (timers.set(++v.n, { at: v.now + Math.max(1, ms), every: Math.max(1, ms), f: () => f(...a) }), v.n);
  window.clearTimeout = window.clearInterval = (n) => void timers.delete(n);
  window.tick = (ms) => {
    const then = v.now + ms;
    for (const [n, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= then && timers.has(n)) { v.now = Math.max(v.now, t.at); t.every ? (t.at += t.every) : timers.delete(n); t.f(); }
    v.now = then; const due = [...raf.values()]; raf.clear(); for (const f of due) f(v.now);
    for (const a of document.getAnimations()) { if (a.timeline !== document.timeline) continue; if (!seen.has(a)) { seen.set(a, v.now); a.pause(); } const t = v.now - seen.get(a), end = a.effect.getComputedTiming().endTime; if (t >= end) a.finish(); else a.currentTime = t; }
  };
};
const change = (s, pairs) => { for (const [a, c] of pairs) { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${n} times: ${a.slice(0, 80)}`); s = s.replace(a, () => c); } return s; };
const FILM = `<div id="film"><div id="floor"></div><div id="shade"></div><i id="hair"></i>
<h2 id="t-page">This is a<br class="up"> web page</h2><h2 id="t-size">3,634 KB<br class="up"> of it</h2><h2 id="t-data">804 KB<br class="up"> of data</h2>
<h2 id="t-won">575 pages<br class="up"> in 2.6 seconds</h2><h2 id="t-vein">Every link<br class="up"> is a vein</h2><div id="count"><div><b id="n-pages">0</b><span>pages of docs.python.org</span></div><div><b id="n-secs">0.0</b><span>seconds, on a GitHub machine</span></div></div>
<div id="line"><i>$</i> <span id="typed"></span><b id="caret"></b><span id="untyped"></span></div>
<div id="t-seal"><p>No files.</p><p>No network.</p><p>No clock.</p></div>
<h2 id="t-name" data-cut=".2">Coldblood</h2><p id="t-free">A web crawler with engines<br class="up"> written in Blood.<br class="up"> Free. No key. No account.</p><p id="t-site"><span><i>$</i> npx coldblood</span><b>coldblood.dev</b></p><div id="flash"></div></div>`;
const files = {
  "/": (s) => change(s, [['<canvas id="stream" aria-hidden="true"></canvas>', `<canvas id="stream" aria-hidden="true"></canvas>${W < H ? FILM : FILM.replaceAll('<br class="up">', "")}`]]),
  "/cold.css": (s) => s + mine("film.css"),
  "/stream.js": (s) => change(s, [
    ["for (let i = 0; i < goal.length; i++) shot[i] += (goal[i] - shot[i]) * s;", "for (let i = 0; i < goal.length; i++) shot[i] = window.SHOT ? window.SHOT[i] : window.HARD ? goal[i] : shot[i] + (goal[i] - shot[i]) * s;"],
    ["now += (pace - now) * Math.min(1, dt * 2.4);", "now = window.PACE ?? pace; if (window.RATE === 0) now = 0;"],
    ["U.uCut.value = Math.min(1.08, Math.max(0.03, shot[7] + pulled));", "U.uCut.value = window.CUT ?? Math.min(1.08, Math.max(0.03, shot[7] + pulled));"],
    ["      uTouch: 0,", "      uTouch: 0,\n      uMirror: 0,\n      uThin: 1,\n      uKeep: 1,\n      uLetters: 1,"],
    // (fewer cells where the eye is among them, and no letters behind the lists)
    ["if(u>end||seen<.08){ gl_Position", "if(u>end||seen<.08||fract(aSeed.z*57.3)>uKeep){ gl_Position"], ["uniform sampler2D uGlyphs; uniform float uHigh; varying vec2 v;", "uniform sampler2D uGlyphs; uniform float uHigh,uLetters; varying vec2 v;"], ["fogged(c*dim,-vP.z)", "fogged(c*dim*uLetters,-vP.z)"],
    // (finer cells, smaller in the first scene so that they do not go through one another; and no bar at the top behind which letters would end)
    ["steps = 7;", "steps = 18;"], ["      44,\n    ),", "      88,\n    ),"], ["uniform float uTime,uDist,uCut,uSlant,uHurry; varying vec3 vN,vP; varying float vS,vR,vF;", "uniform float uTime,uDist,uCut,uSlant,uHurry,uThin,uKeep; varying vec3 vN,vP; varying float vS,vR,vF;"], ["float size=mix(.25,.44,aSeed.w)*", "float size=uThin*mix(.25,.44,aSeed.w)*"], ["*(1.-smoothstep(.885,.955,gl_FragCoord.y/uHigh))", ""],
    ["attribute vec3 aSlot; uniform float uTime,uDist,uCut,uSlant;", "attribute vec3 aSlot; uniform float uTime,uDist,uCut,uSlant,uMirror;"],
    [",${LINE}.); vec4 sign=", ",${LINE}.); if(uMirror>.5&&aSlot.z>.5) id=${LINE - 1}.-id; vec4 sign="],
    ["p=M*(T*position.x*s.x+N*position.y*s.y); v=uv;", "p=M*(T*position.x*s.x+N*position.y*s.y); v=uMirror>.5&&aSlot.z>.5?vec2(1.-uv.x,uv.y):uv;"],
    ["U.uTime.value += dt;", "U.uMirror.value = window.MIRROR ? 1 : 0; U.uThin.value = window.THIN ?? 1; U.uKeep.value = window.KEEP ?? 1; U.uLetters.value = window.LETTERS ?? 1; U.uTime.value += dt * (window.RATE ?? 1);"],
    ["U.uHurry.value = Math.max(0, now - 0.2);", "U.uHurry.value = Math.max(0, now - 0.2) * 0.3;"],
    ["Math.min(devicePixelRatio, x < 700 ? 1.75 : 1.5)", "devicePixelRatio"],
    // (the letters in the ice fill the picture here)
    ["c.width = 1024;\n  c.height = 768;\n  const g = c.getContext(\"2d\");", "c.width = 4096;\n  c.height = 3072;\n  const g = c.getContext(\"2d\"); g.scale(4, 4);"],
    // (at the film's speed a cell would turn by a radian a picture, and every picture be another one)
    ["uDist*(18.+30.*aSeed.w)", "uDist*(2.+4.*aSeed.w)"],
    ["a=aSeed.z+uDist*(aSeed.w-.5)*13.", "a=aSeed.z+uDist*(aSeed.w-.5)*3."],
    ["smoothstep(1.1,2.7,distance(cameraPosition,at))", "smoothstep(.5,1.5,distance(cameraPosition,at))"],
  ]),
  "/cold.js": (s) => change(s, [["if (!navigator.connection?.saveData) await run(2000);", ";"], ["Math.floor(room * 0.4)", "Math.floor(room * (window.WIDER ?? 0.4))"]]) + mine("director.js"),
};
const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: D });
await c.addInitScript(clock); await c.addInitScript((up) => { window.UPRIGHT = up; }, shape === "tall");
const names = which === "all" ? ["vein", "hair", "cut", "name", "crawl", "table", "spine", "race", "agents", "seal", "type", "end"] : which.split(","), want = times.split(",").filter(Boolean).map(Number), STEP = 1000 / 60;
await Promise.all(names.map(async (name, i) => {
  await new Promise((r) => setTimeout(r, mode === "still" ? i * 400 : 0));
  const p = await c.newPage(), said = []; p.on("pageerror", (e) => said.push(String(e))); p.on("console", (m) => m.type() === "error" && said.push(m.text()));
  await p.route("**/*", async (r) => { const path = new URL(r.request().url()).pathname, f = files[path]; if (!f) return r.continue(); const a = await r.fetch(); await r.fulfill({ response: a, body: f(await a.text()) }); });
  await p.goto(at, { waitUntil: "load" });
  for (let k = 0; k < 4000 && !(await p.evaluate(() => (window.tick(1000 / 60), !!window.director))); k++) if (said.length && k > 200) break;
  if (!(await p.evaluate(() => !!window.director))) return console.log(name, "has no director:", said.join(" | "));
  await p.evaluate((tall) => (document.documentElement.classList.toggle("tall", tall), document.documentElement.classList.toggle("up", !!window.UPRIGHT)), W < H);
  const ready = p.evaluate((n) => Promise.resolve(window.director.SEG[n].set()).then(() => "set"), name); let set; ready.then((x) => (set = x), (e) => { set = "no"; said.push(String(e)); });
  for (let k = 0; k < 1500 && !set; k++) await p.evaluate((s) => window.tick(s), STEP);
  const { from, to, warm } = await p.evaluate((n) => { const s = window.director.SEG[n]; return { from: s.from, to: s.to, warm: s.warm }; }, name);
  window_: for (let t = from - warm; t < from - 1e-6; t += 1 / 60) await p.evaluate(([n, x, s]) => { window.HARD = true; window.director.SEG[n].at(x); window.tick(s); }, [name, Math.max(t, n_early(name, from, t)), STEP]);
  const first = Math.round(from * 60), last = Math.round(to * 60), picks = new Set(want.filter((x) => x >= from && x < to).map((x) => Math.round(x * 60)));
  if (mode === "still" && !want.length) for (const k of [0.12, 0.45, 0.8]) picks.add(Math.round((from + (to - from) * k) * 60));
  for (let f = first; f < last; f++) {
    await p.evaluate(([n, x, s]) => { window.HARD = false; window.director.SEG[n].at(x); window.tick(s); }, [name, f / 60, STEP]);
    if (mode === "film" || picks.has(f)) await p.screenshot({ path: `shots/${mode === "film" ? String(f).padStart(5, "0") : `${(f / 60).toFixed(2).padStart(5, "0")}-${name}`}.jpg`, type: "jpeg", quality: mode === "film" ? 94 : 86 });
  }
  console.log(name, first, last, "easy", await p.evaluate(() => `${window.cold.picture?.easy} quiet ${window.cold.picture?.quiet}`), "said:", said.join(" | ") || "nothing"); await p.close();
}));
/** Before its first picture a scene stands at its beginning; the race alone is started a little earlier, so that its finish falls on the bar. */
function n_early(name, from, t) { return name === "race" ? t : from; }
await b.close();
