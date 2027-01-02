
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
const upright = window.UPRIGHT, FLIGHT = [[20.82, 1010], [21.05, 1000], [22.15, 330], [22.6, 300], [24.02, 760]];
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
      put(fe("shade"), { opacity: 0.28 * (1 - sm(0, 0.9, t)) });
      put(fe("floor"), { opacity: sm(0.9, 1.4, t) });
      wipe(fe("t-page"), out3(0.95, 1.4, t), in3(3.05, 3.4, t));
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
        a = [-14.5, 5.8, -2, -20.5, 5.2, -21, 46, 0.55, 0, 1, 0.95, 0, 1.4, 0.1, -0.4, 0], b = [-23.5, 7.2, 21.5, -29.4, 4.9, -21, 44, 0.55, 0, 1, 0.91, 0, 1.4, 0, -0.4, 0];
      const s = mixes(a, b, k); s[0] -= on * 3.2; s[2] -= on * 6.2; s[13] -= on * 0.07; window.SHOT = s; window.CUT = 0.9;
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
        x = t < B(32) ? mix(r.right + 60, r.left + r.width * 0.5, out3(17.7, B(31), t)) : mix(r.left + r.width * 0.5, r.left + r.width * 0.035, sm(B(32), B(33) + 0.25, t)) + Math.sin((t - B(34)) * 1.4) * 5 * sm(B(34), B(35), t);
      window.CUT = cutAt(x, y);
    },
  },
  // what a website is built with
  spine: {
    from: 20.82, to: 24.02, warm: 1.6,
    set() { body.classList.add("only-ribs"); measure(); go("#autopsy"); site = Math.max(0, autopsies.sites.findIndex((a) => a.site === "openai.com")); dissected(); $("#finds-n").parentElement.replaceChildren(made("b", { textContent: "62 findings" }), made("br"), "in openai.com");
      if (!upright) return;
      const words = made("h2"), says = made("p"), halves = ["a", "b"].map((className) => made("span", { className, textContent: "Autopsy" })), head = made("div", { id: "mine" }), foot = made("div", { id: "last" });
      words.dataset.cut = ".2"; words.append(...halves); says.innerHTML = `<i>${$("#whose").innerHTML}</i><span><b>62 findings</b><br>in openai.com</span>`; head.append(words, says);
      foot.innerHTML = "<strong></strong><span></span><code></code>"; $("#autopsy").append(head, foot);
      cuts.push({ e: words, over: 0.2, left: halves[0], right: halves[1], was: "" });
    },
    at(t) {
      window.PACE = 0.12; window.CUT = undefined;
      // (upright the eye flies along the vessel: what is written goes with it. The same path as TALL.spine in cam.py)
      if (upright) { const k = FLIGHT.findIndex((f) => t <= f[0]), [a, b] = k < 0 ? [FLIGHT.at(-1), FLIGHT.at(-1)] : [FLIGHT[Math.max(0, k - 1)], FLIGHT[k]], x = mix(a[1], b[1], a[0] === b[0] ? 1 : sm(a[0], b[0], t)); const last = fe("last"), from = ["found", "kind", "proof"]; from.forEach((n, i) => say(last.children[i], fe(n).textContent)); for (const e of [fe("mine"), last]) put(e, { transform: `translateX(${(x - 640).toFixed(2)}px)` }); }
      const s = [...SHOTS.open]; window.SHOT = s;
      if (t < B(36) + 0.01) { opening = { done: false, from: 0, waits: 0, again: false }; picture.put(1.06); }
      else if (!opening.from) { opening.from = performance.now() - 1; opening.start = innerWidth + 60; }
    },
  },
  // the race at its true speed
  race: {
    from: 24.02, to: 30.42, warm: 1.5, early: 0.17,
    async set() { body.classList.add("only-race"); measure(); go("#race"); await book(race); Object.assign(dash, { state: "loads", clock: 0, was: 0, after: 0, back: 0, rest: undefined, home: [] }); picture.tray.uniforms.uClock.value = -1; picture.tray.uniforms.uRest.value.fill(0); SEG.race.on = false; $("#race .rows").append(made("p", { id: "terms", innerHTML: tall ? "One website, 575 pages.<br>Every crawler on its defaults.<br>Public run, 1 January 2027." : "One website, 575 pages. All on their defaults. Public run, 1 January 2027." })); const c = $("#clock"), own = made("b", { id: "own", textContent: "0.0" }); c.after(own); c.style.display = "none"; },
    at(t) { { const now = Number.parseFloat($("#clock").textContent); say(fe("own"), SEG.race.on ? Math.min(2.6, now > 50 ? 0 : now).toFixed(1) : "0.0"); } window.PACE = 0.1; window.SHOT = undefined; window.CUT = undefined; put(fe("shade"), { opacity: 0.8 * sm(B(54), B(54) + 0.3, t) }); put($("#race .start"), { opacity: 1 - sm(B(54) - 0.1, B(54) + 0.12, t) }); if (!tall) { const o = { opacity: 1 - sm(24.85, 25.2, t) + sm(27.15, 27.5, t) }; put($("#h-race"), o); put(fe("own"), o); }
      if (tall) { const by = { transform: `translateX(${((sm(24.02, 24.8, t) * 8 + sm(24.8, 26.6, t) * 108) * (1 - sm(26.6, 27.4, t))).toFixed(2)}px)` }; put($("#h-race"), { opacity: sm(26.8, 27.25, t) }); put(fe("own"), { display: "inline-block", ...by }); put(fe("terms"), by); } wipe(fe("t-won"), out3(B(54), B(54) + 0.35, t), in3(30.2, 30.42, t)); if (!SEG.race.on && t >= 24.02 - 0.17) { SEG.race.on = true; restart(performance.now()); } },
  },
  // blood runs into every agent
  agents: {
    from: 30.42, to: 33.62, warm: 1.2,
    set() { body.classList.add("only-wire"); say($("#wire-says"), "Into every agent"); wire.append(made("span", { id: "whom", textContent: "Claude Code, Codex, Cursor and 19 more" })); measure(); go("#cold"); },
    at(t) {
      window.PACE = 0.3; window.CUT = 0.2;
      const s = [...SHOTS.ice]; s[8] = tall ? 0.8 : 0.55; s[0] += sm(30.4, 33.6, t) * 1.2; window.SHOT = s;
      if (tall) put($("#wire-says"), { opacity: sm(32.5, 32.85, t) });
      const k = Math.min(1, Math.max(0, (t - B(60) - 0.1) / 2.3));
      const wide = tall ? 6 : 11;
      agents.forEach((b, i) => { const n = tall ? (i + 0.2) / agents.length : ((i % wide) + 0.2 + Math.floor(i / wide) * 0.35) / (wide + 0.4), d = tall ? 0.03 : 0.07; b.parentElement.style.setProperty("--run", Math.min(1, Math.max(0, (k - n + d) / d)).toFixed(3)); b.parentElement.style.setProperty("--wet", sm(n, n + d * 0.8, k).toFixed(3)); });
    },
  },
  // what the engines want from your computer
  seal: {
    from: 33.62, to: 36.82, warm: 1.2,
    async set() { body.classList.add("only-seal"); measure(); go("#cold"); if (!asks.every((a) => /asks for: \[\]/.test(a.textContent))) throw new Error("the page does not say what the engines ask for"); for (const a of asks) a.innerHTML = a.textContent.replace("[]", "<b>[]</b>"); fe("asks").before(made("p", { id: "nine", textContent: "Nine engines, written in Blood." })); },
    at(t) {
      window.PACE = 0.05; window.CUT = 0.2;
      const s = [...SHOTS.ice]; s[2] -= sm(33.6, 36.9, t) * 1.2; window.SHOT = shake(s, t, B(73), 0.8);
      wipe(fe("nine"), out3(33.8, 34.05, t));
      asks.forEach((a, i) => { const at = B(68) + 0.2 * (i + 1); a.style.opacity = "1"; a.style.visibility = t >= at ? "visible" : "hidden"; a.style.clipPath = `inset(0 ${(100 - 100 * out3(at, at + 0.16, t)).toFixed(1)}% 0 0)`; });
      [...fe("t-seal").children].forEach((p, i) => wipe(p, out3(B(69 + i * 1.5), B(69 + i * 1.5) + 0.28, t)));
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
      put(fe("shade"), { opacity: sm(43.3, 44.1, t) }); put(fe("flash"), { opacity: 0.6 * Math.exp(-Math.max(0, t - 38.42) * 14) });
      put(fe("t-name"), { visibility: "visible" });
      wipe(fe("t-free"), out3(B(82), B(82) + 0.35, t), 0); wipe(fe("t-site"), out3(B(84), B(84) + 0.35, t), 0);
    },
  },
};
window.director = { SEG, names: Object.keys(SEG), tall };
