
// ── the film: everything below is laid behind cold.js for the camera only (film.mjs) ──
const { pathAt } = await import("./stream.js");
const B = (n) => 6.42 + n * 0.4, // the beat of the score, its first kick at 6.42
  sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); },
  out3 = (a, b, x) => 1 - (1 - Math.min(1, Math.max(0, (x - a) / (b - a)))) ** 3,
  out5 = (a, b, x) => 1 - (1 - Math.min(1, Math.max(0, (x - a) / (b - a)))) ** 5,
  in3 = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a))) ** 3,
  mix = (a, b, k) => a + (b - a) * k,
  mixes = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k),
  tall = innerHeight > innerWidth,
  fe = (i) => document.getElementById(i),
  body = document.body,
  HEART = [0.35, 0.62, 1.55, 1.82, 2.75, 3.02, 3.72, 3.95, 4.42, 4.63, 5.0, 5.18, 5.46, 5.62]; // (two knocks a beat)
/** A cut in the world shakes the camera: once, and dies away. */
const shake = (s, t, at, much = 1) => {
  for (const a of [at].flat()) {
    const d = t - a;
    if (d < 0 || d > 0.5) continue;
    const k = much * Math.exp(-d * 11), x = Math.sin(d * 131) * k, y = Math.cos(d * 97) * k;
    s[0] += x * 0.09; s[1] += y * 0.07; s[3] += x * 0.16; s[4] += y * 0.12; s[13] += x * 0.006;
  }
  return s;
};
/** Words come in the way everything here does: along a slanted edge. `k` 0 to 1; `away` takes them out at the other side. */
const wipe = (e, k, away = 0) => {
  if (!e) return;
  e.style.visibility = k > 0 && away < 1 ? "visible" : "hidden";
  const w = e.offsetWidth, h = e.offsetHeight, l = h * 0.24, x = mix(-l - 20, w + l + 40, k), y = mix(-l - 20, w + l + 40, away), p = (...a) => `polygon(${a.map(([m, n]) => `${m.toFixed(1)}px ${n.toFixed(1)}px`).join()})`;
  e.style.clipPath = k >= 1 && away <= 0 ? "none" : p([y + l, -h * 0.3], [x + l, -h * 0.3], [x - l, h * 1.3], [y - l, h * 1.3]);
};
const go = (sel) => { const s = $(sel); scrollTo({ top: s.offsetTop, behavior: "instant" }); scrolled(); },
  cutAt = (x, y = innerHeight * 0.55) => picture.under(x, y),
  put = (e, o) => Object.assign(e.style, o),
  inner = (t0, t1, side, high, fov) => { // the eye inside the vessel, looking against the stream
    const a = pathAt(t0), b = pathAt(t1);
    return [a.x, a.y + high, a.z + side, b.x, b.y, b.z, fov, 1.06, 0, 0, 0.55, 0, 1.4, 0, -0.4, 0];
  };
let typed = "";
const upright = window.UPRIGHT, FLIGHT = upright ? [[20.82, 1010], [21.05, 1000], [22.3, 470], [24.02, 590]] : [[20.82, 790, 1.35], [21.0, 785, 1.35], [21.95, 500, 1.35], [22.55, 640, 1.07], [24.02, 640, 1.1]];
const SEG = {
  // inside an artery: cells come at the lens, the heart gives the time
  vein: {
    from: 0, to: 5.72, warm: 2,
    set() { body.classList.add("bare"); go("#top"); },
    at(t) {
      const knock = HEART.reduce((s, a) => s + (t >= a ? Math.exp(-(t - a) * 9) : 0), 0), run = sm(3.2, 5.6, t);
      window.PACE = 0.3 + run * 1.1 + knock * 0.45;
      const s = inner(mix(0.9, 0.84, t / 5.7), mix(0.62, 0.56, t / 5.7), 0.25 + Math.sin(t * 0.9) * 0.2, 0.1 + Math.cos(t * 0.7) * 0.16, 74 - knock * 3.2 - run * 9);
      s[13] = Math.sin(t * 0.5) * 0.05;
      window.SHOT = s; window.CUT = 1.3;
      window.THIN = tall ? 1.05 : 0.84; window.KEEP = tall ? 0.85 : 0.66; put(fe("shade"), { opacity: 0.1 * (1 - sm(0, 0.9, t)) });
      put(fe("floor"), { opacity: sm(0.9, 1.4, t) });
      wipe(fe("t-page"), 1, in3(3.05, 3.4, t));
      wipe(fe("t-size"), out3(3.72, 4.05, t), in3(5.45, 5.72, t));
    },
  },
  // nothing moves. A hair of light is drawn from above
  hair: {
    from: 5.72, to: 6.42, warm: 0.5,
    set() { body.classList.add("bare"); go("#top"); },
    at(t) {
      window.PACE = 0; window.RATE = 0; window.CUT = 1.3; window.SHOT = inner(0.84, 0.56, 0.05, 0.1, 62);
      put(fe("shade"), { opacity: 0.55 + 0.45 * sm(5.72, 5.9, t) });
      put(fe("hair"), { visibility: "visible", clipPath: `inset(0 0 ${(100 - 100 * out5(5.8, 6.3, t)).toFixed(2)}% 0)` });
    },
  },
  // the cut
  cut: {
    from: 6.42, to: 9.62, warm: 1.5,
    set() { body.classList.add("bare"); go("#top"); },
    at(t) {
      window.MIRROR = true; // (read from within the vessel)
      window.PACE = mix(0.05, 0.3, sm(6.5, 7.5, t));
      // (the eye stays in the vessel: the blade goes away from it, and where it has been is ice, with the data coming at the lens)
      const s = inner(mix(0.86, 0.93, sm(6.42, 9.62, t)), 0.6, 0.15 + 0.25 * sm(6.5, 9.6, t), 0.2, mix(70, 58, sm(6.6, 9.6, t)));
      s[13] = mix(-0.05, 0.1, sm(6.42, 9.62, t)); s[10] = 0.75;
      window.SHOT = shake(s, t, 6.42, 2.4);
      window.CUT = mix(0.83, 0.63, out5(6.42, 7.3, t));
      put(fe("shade"), { opacity: 0, background: "" });
      put(fe("flash"), { opacity: t < 6.5 ? 0.85 : 0.85 * Math.exp(-(t - 6.5) * 14) });
      put(fe("floor"), { opacity: sm(7.3, 7.9, t) });
      wipe(fe("t-data"), out3(B(3), B(3) + 0.35, t), in3(9.4, 9.62, t));
    },
  },
  // the name of the thing, cut by the same blade
  name: {
    from: 9.62, to: 12.82, warm: 1.5,
    set() { body.classList.add("title"); go("#top"); },
    at(t) {
      window.PACE = 0.2;
      const s = [...SHOTS.stream], push = sm(9.6, 12.9, t);
      s[2] -= push * 1.5; s[0] += push * 0.35;
      const fly = 1 - out5(9.62, 10.9, t); s[2] -= fly * 7.5; s[0] += fly * 3.4; s[1] += fly * 0.6; s[13] += fly * 0.22; s[6] += fly * 10;
      window.SHOT = shake(s, t, 9.62, 1.3);
      const h = $("h1").getBoundingClientRect(), y = h.top + h.height / 2;
      const x = mix(mix(innerWidth * 1.08, innerWidth * 0.06, out5(9.62, 10.3, t)), innerWidth * 0.5, sm(10.4, 12.5, t));
      window.CUT = cutAt(x, y);
    },
  },
  // the crawl at its true speed
  crawl: {
    from: 12.82, to: 17.62, warm: 1.2,
    set() { body.classList.add("bare", "no-names"); go("#crawl"); crawlFrom = 0; crawled = 0; },
    at(t) {
      const start = B(17) - 0.02;
      if (t >= start && !SEG.crawl.on) { SEG.crawl.on = true; crawlFrom = performance.now(); }
      if (!SEG.crawl.on) { crawlFrom = 0; crawled = 0; }
      window.PACE = 0.5;
      const k = sm(12.7, 15.8, t), on = sm(15.2, 17.8, t),
        a = [-14.5, 5.8, -2, -20.5, 5.2, -21, 46, 0.55, 0, 1, 0.95, 0, 1.4, 0.1, -0.4, 0], b = [-24.2, 7.8, 24, tall ? -30 : -33.4, tall ? 5.6 : 6.4, -21, 44, 0.55, 0, 1, 0.91, 0, 1.4, 0, -0.4, 0];
      const s = mixes(a, b, k); s[0] -= on * 1.6; s[2] -= on * 1.2; s[13] -= on * 0.05; window.SHOT = s; window.CUT = 0.9;
      const when = crawled * crawl.took, n = crawl.pages.filter((p) => p[2] <= when).length;
      say(fe("n-pages"), figure(n)); say(fe("n-secs"), (when / 1000).toFixed(1));
      wipe(fe("t-vein"), out3(12.86, 13.15, t), in3(14.75, 15.05, t));
      wipe(fe("count"), out3(B(19), B(19) + 0.25, t), 0);
      const done = crawled >= 1 ? (SEG.crawl.home ??= t) : undefined;
      put(fe("count"), { color: done ? "var(--color-ice)" : "var(--color-thaw)", scale: done ? String(1 + 0.05 * Math.exp(-(t - done) * 8)) : "1" });
    },
  },
  // one page under the blade
  table: {
    from: 17.62, to: 20.82, warm: 1.6,
    async set() { if (tall) window.WIDER = 1; body.classList.add("only-slab"); go("#cut"); measure(); await open(EXAMPLES[0], buttons[0]); },
    at(t) {
      window.PACE = 0.2;
      const s = [...SHOTS.cut]; s[8] = 0.62; s[2] -= sm(17.6, 20.8, t) * 0.5; window.SHOT = shake(s, t, [17.62, B(32)], 0.7);
      const r = slab.getBoundingClientRect(), y = r.top + r.height / 2,
        x = mix(r.right + 60, r.left + r.width * (tall ? 0.01 : 0.035), sm(17.72, 19.5, t)) + Math.sin((t - 19.5) * 1.6) * 5 * sm(19.5, 20, t);
      window.CUT = cutAt(x, y);
    },
  },
  // what a website is built with
  spine: {
    from: 20.82, to: 24.02, warm: 1.6,
    set() { body.classList.add("only-ribs"); measure(); go("#autopsy"); site = Math.max(0, autopsies.sites.findIndex((a) => a.site === "openai.com")); dissected(); $("#finds-n").parentElement.replaceChildren(made("b", { textContent: "62 findings" }), made("br"), "in openai.com");
      const foot = made("div", { id: "last" }); foot.innerHTML = "<i></i><strong></strong><span></span><code></code>"; $("#autopsy").append(foot); SEG.spine.told = false;
      if (!upright) return;
      const words = made("h2"), says = made("p"), halves = ["a", "b"].map((className) => made("span", { className, textContent: "Autopsy" })), head = made("div", { id: "mine" });
      words.dataset.cut = ".2"; words.append(...halves); says.innerHTML = `<i>${$("#whose").innerHTML}</i><span><b>62 findings</b><br>in openai.com</span>`; head.append(words, says);
      $("#autopsy").append(head);
      cuts.push({ e: words, over: 0.2, left: halves[0], right: halves[1], was: "" });
    },
    at(t) {
      window.PACE = 0.12; window.CUT = undefined;
      // (upright the eye flies along the vessel: what is written goes with it. The same path as TALL.spine in cam.py)
      { const k = FLIGHT.findIndex((f) => t <= f[0]), [a, b] = k < 0 ? [FLIGHT.at(-1), FLIGHT.at(-1)] : [FLIGHT[Math.max(0, k - 1)], FLIGHT[k]], e = a[0] === b[0] ? 1 : b[0] === 22.55 ? 1 - (1 - (t - a[0]) / (b[0] - a[0])) ** 4 * (1 + 4 * (t - a[0]) / (b[0] - a[0])) : sm(a[0], b[0], t), x = mix(a[1], b[1], e), near = mix(a[2] ?? 1, b[2] ?? 1, e), last = fe("last"); if (fe("found").textContent) { if (chosen && opening.done) turns = performance.now() + 1e9; if (SEG.spine.told !== fe("found").textContent) { SEG.spine.told = fe("found").textContent; last.children[0].innerHTML = fe("mark").innerHTML; ["found", "kind", "proof"].forEach((n, i) => say(last.children[i + 1], fe(n).textContent)); } } const by = { transform: `translate(${(upright ? x - 640 : x - 566 / near - 90).toFixed(2)}px, ${upright ? 0 : 16}px)` }; for (const e of [upright ? fe("mine") : $("#autopsy .head"), last]) put(e, by); }
      const s = [...SHOTS.open]; window.SHOT = s;
      if (t < B(36) + 0.01) { opening = { done: false, from: 0, waits: 0, again: false }; picture.put(1.06); }
      else if (!opening.from) { opening.from = performance.now() - 1; opening.start = innerWidth + 60; }
    },
  },
  // the race at its true speed
  race: {
    from: 24.02, to: 28.82, warm: 1.5, early: 0.17,
    async set() { body.classList.add("only-race"); measure(); go("#race"); await book(race); Object.assign(dash, { state: "loads", clock: 0, was: 0, after: 0, back: 0, rest: undefined, home: [] }); picture.tray.uniforms.uClock.value = -1; picture.tray.uniforms.uRest.value.fill(0); SEG.race.on = false; $("#race .rows").append(made("p", { id: "terms", innerHTML: tall ? "A copy of Python’s docs, 575 pages.<br>Every crawler on its defaults.<br>Spider: 2.2 s, raw HTML. 1 January 2027." : "A copy of Python’s docs, 575 pages. Every crawler on its defaults: Coldblood 16 requests at once, Firecrawl 8.<br>Spider is home after 2.2 s, with raw HTML. Public run, 1 January 2027." })); const c = $("#clock"), own = made("b", { id: "own", textContent: "0.0" }); c.after(own); c.style.display = "none"; },
    at(t) { { const now = Number.parseFloat($("#clock").textContent); say(fe("own"), SEG.race.on ? Math.min(2.6, now > 50 ? 0 : now).toFixed(1) : "0.0"); } window.PACE = 0.1; window.SHOT = undefined; window.CUT = undefined; if (tall) { const h = $("#h-race").getBoundingClientRect(), p = Number.parseFloat(fe("own").textContent) / 2.6; window.CUT = cutAt(mix(h.left - 24, h.right + 46, p), h.top + h.height / 2); } put(fe("shade"), { opacity: 0.8 * sm(27.46, 27.7, t) }); put($("#race .start"), { opacity: 1 - sm(27.4, 27.6, t) }); wipe(fe("t-won"), out3(27.48, 27.82, t), 0); if (!SEG.race.on && t >= 24.02 - 0.17) { SEG.race.on = true; restart(performance.now()); } },
  },
  // blood runs into every agent
  agents: {
    from: 28.82, to: 32.82, warm: 1.6,
    set() { body.classList.add("only-wire"); say($("#wire-says"), "Into every agent"); wire.append(made("span", { id: "whom", textContent: "Claude Code, Codex, Cursor and 19 more" })); measure(); go("#cold"); },
    at(t) {
      const go = (t - 28.82) / 4, beat = Math.exp(-(((t - 6.42) % 0.8) + 0.8) % 0.8 * 7);
      window.THIN = tall ? 1.02 : 0.84; window.KEEP = 0.62; window.CUT = 1.3; window.PACE = 0.5 + beat * 0.5;
      const s = inner(mix(0.88, 0.8, go), mix(0.6, 0.52, go), 0.3 - go * 0.5, 0.12, 72 - beat * 2); s[8] = 0.62; s[13] = mix(-0.06, 0.08, go); window.SHOT = s;
      const k = Math.min(1, Math.max(0, (t - 28.97) / 2.9));
      const wide = tall ? 6 : 11;
      agents.forEach((b, i) => { const n = tall ? (i + 0.2) / agents.length : ((i % wide) + 0.2 + Math.floor(i / wide) * 0.35) / (wide + 0.4), d = tall ? 0.03 : 0.07; b.parentElement.style.setProperty("--run", Math.min(1, Math.max(0, (k - n + d) / d)).toFixed(3)); b.parentElement.style.setProperty("--wet", sm(n, n + d * 0.8, k).toFixed(3)); });
    },
  },
  // what the engines want from your computer
  seal: {
    from: 32.82, to: 36.82, warm: 1.6,
    async set() { body.classList.add("only-seal"); $("#h-cold").innerHTML = "Nine engines<br>ask for nothing"; measure(); go("#cold"); if (!asks.every((a) => /asks for: \[\]/.test(a.textContent))) throw new Error("the page does not say what the engines ask for"); for (const a of asks) a.innerHTML = a.textContent.replace("[]", "<b>[]</b>"); fe("asks").before(made("p", { id: "nine", textContent: tall ? "Written in Blood. What each one may touch:" : "Written in Blood. What each one may touch on your computer:" })); },
    at(t) {
      const go = (t - 32.82) / 4; window.MIRROR = true; window.LETTERS = 0; window.PACE = 0.3; window.CUT = 0.1;
      const s = inner(mix(0.97, 0.84, go), 0.6, 0.3 - go * 0.25, 0.2, mix(64, 56, go)); s[10] = 0.75; s[8] = 0.5; s[13] = mix(0.1, -0.1, go); window.SHOT = shake(s, t, 35.22, 1.2);
      wipe(fe("nine"), out3(32.95, 33.2, t));
      asks.forEach((a, i) => { const at = 33.05 + 0.22 * (i + 1); a.style.opacity = "1"; a.style.visibility = t >= at ? "visible" : "hidden"; a.style.clipPath = `inset(0 ${(100 - 100 * out3(at, at + 0.16, t)).toFixed(1)}% 0 0)`; });
      [...fe("t-seal").children].forEach((p, i) => wipe(p, out3(B(68 + i * 2), B(68 + i * 2) + 0.28, t)));
    },
  },
  // one line
  type: {
    from: 36.82, to: 38.42, warm: 0.3,
    set() { body.classList.add("bare"); go("#top"); },
    at(t) {
      window.PACE = 0; window.RATE = 0; window.CUT = 1.3; window.SHOT = inner(0.84, 0.56, 0.05, 0.1, 62);
      put(fe("shade"), { opacity: 1 });
      const all = "npx coldblood", n = Math.max(0, Math.min(all.length, Math.floor((t - 36.92) / 0.05)));
      say(fe("typed"), all.slice(0, n)); say(fe("untyped"), all.slice(n));
      put(fe("line"), { visibility: "visible" }); put(fe("caret"), { opacity: t > 37.8 && Math.floor((t - 37.8) / 0.2) % 2 ? 0 : 1 });
    },
  },
  // the end
  end: {
    from: 38.42, to: 44.2, warm: 1.5,
    set() { body.classList.add("bare", "last"); go("#top"); for (const e of fe("t-name").children) e.innerHTML = "<i>Cold</i><i>blood</i>"; },
    at(t) {
      const parted = t > 39.15; for (const [e, n] of [[fe("t-name").children[0], 1], [fe("t-name").children[1], 0]]) e.children[n].style.visibility = parted ? "hidden" : "inherit";
      put(fe("floor"), { opacity: sm(38.5, 39, t) });
      window.RATE = undefined; window.PACE = mix(0.2, 0.06, sm(38.4, 43, t));
      const s = [...SHOTS.stream]; s[2] += 1.6 - sm(38.4, 44, t) * 1.5; s[4] = tall ? s[4] : 0.2; s[1] += 0.25; const fly = 1 - out5(38.42, 39.9, t); s[2] -= fly * 8; s[0] += fly * 2.6; s[13] -= fly * 0.2; s[6] += fly * 12; window.SHOT = shake(s, t, 38.42, 1.8);
      const h = fe("t-name").getBoundingClientRect();
      window.CUT = cutAt(mix(innerWidth * 1.1, h.left + h.width * (fe("t-name").children[0].children[1].offsetLeft - 0.035 * Number.parseFloat(getComputedStyle(fe("t-name")).fontSize)) / h.width, out5(38.42, 39.1, t)) + Math.sin((t - 39) * 0.7) * 2 * sm(39, 40.5, t), h.top + h.height / 2);
      put(fe("shade"), { opacity: 0 }); put(fe("flash"), { opacity: 0.6 * Math.exp(-Math.max(0, t - 38.42) * 14) });
      put(fe("t-name"), { visibility: "visible" });
      wipe(fe("t-free"), out3(B(82), B(82) + 0.35, t), 0); wipe(fe("t-site"), out3(B(84), B(84) + 0.35, t), 0);
    },
  },
};
window.director = { SEG, names: Object.keys(SEG), tall };
