// Everything that moves here stands for something: the blade is one and cuts picture, headline and file alike, the stream runs as fast as this tab really reads,
// the veins grow as the crawl really went, a rib opens where the blade has passed, and in the race every cell turns at the moment at which its reader was through with that page.
import { hands as operate } from "./hands.js";
import { SHOTS, stream } from "./stream.js";

const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  still = matchMedia("(prefers-reduced-motion: reduce)").matches,
  broadly = matchMedia("(pointer: fine)").matches,
  root = document.documentElement;
const figure = (n) => Math.round(n).toLocaleString("en"),
  kb = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${figure(n / 1000)} KB`),
  say = (e, text) => {
    if (e.textContent !== text) e.textContent = text;
  };
const made = (tag, more) => Object.assign(document.createElement(tag), more);
/** A logo: one path in a box of 24; with "e:" before it, what lies in it twice is a hole. */
function logo(d) {
  const [s, p] = ["svg", "path"].map((tag) => document.createElementNS("http://www.w3.org/2000/svg", tag));
  s.setAttribute("viewBox", "0 0 24 24");
  if (d.startsWith("e:")) p.setAttribute("fill-rule", "evenodd");
  p.setAttribute("d", d.replace("e:", ""));
  s.append(p);
  return s;
}

// ── what the readers are asked ─────────────────────────────────────────────
let last = 0;
const waiting = new Map();
function hire() {
  const w = new Worker(new URL("reader.js", import.meta.url), { type: "module" });
  w.onmessage = ({ data }) => {
    const job = waiting.get(data.id);
    if (data.n !== undefined) job.tick(data.n, data.size);
    if (data.n !== undefined && !data.over) return;
    waiting.delete(data.id);
    if (data.error) job.no(new Error(data.error));
    else job.done(data);
  };
  return (message = {}, give = [], tick) =>
    new Promise((done, no) => {
      waiting.set(++last, { done, no, tick });
      w.postMessage({ id: last, ...message }, give);
    });
}
const reader = hire(),
  get = async (name) => (await fetch(new URL(`sample/${name}`, import.meta.url))).arrayBuffer(),
  json = async (name) => JSON.parse(new TextDecoder().decode(await get(name))),
  early = [json("crawl.json"), json("autopsies.json"), json("marks.json").catch(() => ({}))];

// ── the picture ────────────────────────────────────────────────────────────
// (real values out of the files that can be read below)
const ROWS = [
  "~CVE-2026-160619~  PaperCut MF  deserialization of untrusted data    ",
  "JUPITER  142,984 km  ~23.1 m/s2~  59.5 km/s    ",
  "ML-KEM-768  ek 1184  dk 2400  ~ct 1088~  ss 32    ",
  "arXiv:2612.45468  Preference elicitation  ~358 entries~    ",
  "3,634 KB in  ~804 KB out~  every Nvidia card    ",
  "511 pages  ~425 right~  WCXB    ",
  "SATURN  120,536 km  9.0 m/s2  ~35.5 km/s~    ",
  "FIPS 203  ~56 pages~  126 KB of text    ",
  "Showing 1 to 20 of ~1882~ results    ",
];
await Promise.all([document.fonts.load('900 40px "Sofia Sans Extra Condensed"'), document.fonts.load('700 40px "Commit Mono"')]);
await new Promise((done) => requestAnimationFrame(() => setTimeout(done))); // the words are on the screen before the graphics card is asked for anything
const sections = all("main > section"),
  small = innerWidth < 700,
  slab = $("#slab"),
  grip = $("#grip"),
  id = () => sections[here].id;
root.classList.add("staged"); // (cold.css, "Change of scene")
sections[0].classList.add("front");
// the races one can choose from, each a field of its own in the HTML: `lost`, how much of our own lane is red at its end, is where the blade comes to rest
const races = all("#race .field").map((field) => {
  const of = Number(field.dataset.of),
    runners = [...field.children].map((e) => ({
      name: e.dataset.name,
      tool: e.querySelector("span").textContent,
      right: e.querySelector("b"),
      time: e.querySelector("time"),
    })),
    site = field.dataset.race === "site"; // (there the large number says how far each was when ours was home)
  return { id: field.dataset.race, field, of, places: Number(field.dataset.places), runners, wells: [...field.querySelectorAll("i")], lost: site ? 0 : of - Number(runners[0].right.textContent), red: runners.map((r) => (site ? 0 : 1 - Number(r.right.textContent) / of)), home: runners.map((r) => (site ? Number(r.right.textContent) / of : 1)) };
});
let race = races.find((r) => !r.field.hidden);
let picture,
  tops = [],
  here = 0,
  was = 0,
  pushed = 0,
  stir = 0,
  crawled = 0,
  crawlFrom = 0,
  names = [],
  held = false,
  cuts = [],
  aside = { left: 1e9, top: 0 },
  reach,
  again = () => {};
try {
  picture = stream($("#stream"), {
    rows: ROWS,
    font: '"Commit Mono"',
    cells: small ? 1000 : 2000,
    still,
    race: { cells: Math.max(...races.map((r) => r.of * r.wells.length)) },
  });
} catch {
  /* without WebGL the page is its words on black */
}
const quiet = () => still || Boolean(picture?.quiet);
if (!picture)
  for (const r of races) r.wells.forEach((e, p) => {
    const red = `${(r.red[p] * 100).toFixed(1)}%`,
      home = `${(r.home[p] * 100).toFixed(1)}%`,
      cold = r.runners[p].tool === "HTML" ? "var(--color-blood)" : "var(--color-thaw)";
    e.style.background = `linear-gradient(90deg, var(--color-blood) ${red}, ${cold} ${red} ${home}, var(--color-veil) ${home})`;
  });
if (picture) {
  // all is blood, then the blade comes in
  root.classList.add("live");
  // a headline stands once in the HTML, for everybody who reads it without this script; its two halves are made here
  for (const e of all(":is(h1, h2)[data-cut]")) {
    const words = e.innerHTML;
    e.setAttribute("aria-label", e.textContent.replace(/\s+/g, " ").trim());
    e.replaceChildren(...["a", "b"].map((className) => made("span", { className, innerHTML: words, ariaHidden: "true" })));
  }
  cuts = all("[data-cut]").map((e) => ({ e, over: Number(e.dataset.cut), left: e.children[0], right: e.children[1], was: "" }));
  picture.sweep(1.04 - SHOTS.stream[7], 1300, 2);
  picture.each = cutThrough;
}

/**
 * The one blade goes through everything that carries data-cut: left of it one half is seen, right of it the other. (Written onto the halves themselves: as variables
 * of their parent they would have every word inside looked at anew in each picture.)
 */
function cutThrough() {
  for (const [c, r] of cuts.map((c) => [c, c.e.getBoundingClientRect()])) {
    // (all is measured first, then all is written)
    const over = r.height * c.over;
    if (r.bottom < 0 || r.top > innerHeight) continue;
    const top = -over,
      end = r.height + over,
      x0 = picture.bladeAt(r.top + top) - r.left,
      x1 = picture.bladeAt(r.top + end) - r.left,
      is = [x0, x1, end].map((x) => x.toFixed(1)).join();
    if (is === c.was) continue;
    c.was = is;
    const four = (...at) => `polygon(${at.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join()})`,
      gap = over ? 3 : 0;
    c.left.style.clipPath = four([-99, top], [x0 - gap, top], [x1 - gap, end], [-99, end]);
    c.right.style.clipPath = four([x0 + gap, top], [9999, top], [9999, end], [x1 + gap, end]);
    if (c.e !== slab) continue;
    $("#edge").style.clipPath = four([x0 - 1.5, 0], [x0 + 1.5, 0], [x1 + 1.5, end], [x1 - 1.5, end]);
    grip.style.transform = `translateX(${((x0 + x1) / 2).toFixed(1)}px)`;
    const part = String(Math.round(Math.min(100, Math.max(0, ((x0 + x1) / 2 / r.width) * 100))));
    if (part !== grip.getAttribute("aria-valuenow")) grip.setAttribute("aria-valuenow", part);
  }
}
/** A box in its own screen: as it stands when that one is in front. (Not asked of the window: between two screens the text is on its way, cold.css) */
function inside(e) {
  let left = 0,
    top = 0;
  for (let x = e; x && x.tagName !== "SECTION"; x = x.offsetParent) {
    left += x.offsetLeft;
    top += x.offsetTop;
  }
  return { left, top, width: e.offsetWidth, height: e.offsetHeight };
}
/** A capital of the headlines as rows of ink, from its head to its foot: 16 rows, each a list of places from its left side, in hundredths of the type size. */
const inks = new Map(),
  shapeOf = (sign) => {
    if (!inks.has(sign)) {
      const g = Object.assign(made("canvas"), { width: 100, height: 100 }).getContext("2d", { willReadFrequently: true });
      g.font = '900 100px "Sofia Sans Extra Condensed"';
      g.fillText(sign, 0, 85);
      const seen = g.getImageData(0, 0, 100, 100).data,
        high = g.measureText("H").actualBoundingBoxAscent;
      inks.set(
        sign,
        Array.from({ length: 16 }, (_, k) =>
          Array.from({ length: 100 }, (_, x) => x).filter(
            (x) => seen[(Math.round(85 - high * (1 - (k + 0.5) / 16)) * 100 + x) * 4 + 3] > 127,
          ),
        ),
      );
    }
    return inks.get(sign);
  };
/** How far the blade has to go to the side so that it breaks the fewest letters of a headline. The gap between two words is best; a letter that loses as much as its foot is as good as broken in the middle. */
function between(h, line) {
  const at = inside(h),
    box = h.getBoundingClientRect(),
    one = document.createRange(),
    texts = document.createTreeWalker(h.firstElementChild, NodeFilter.SHOW_TEXT),
    signs = [],
    far = innerWidth * 0.045,
    size = parseFloat(getComputedStyle(h).fontSize);
  pen.font = '900 100px "Sofia Sans Extra Condensed"';
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down, actualBoundingBoxAscent: high } = pen.measureText("H");
  for (let n; (n = texts.nextNode()); )
    for (let i = 0; i < n.length; i++)
      if (n.data[i].trim()) {
        one.setStart(n, i);
        one.setEnd(n, i + 1);
        const b = one.getBoundingClientRect(),
          base = b.top - box.top + at.top + (b.height * up) / (up + down);
        signs.push({
          left: b.left - box.left + at.left,
          rows: shapeOf(n.data[i].toUpperCase()),
          worth: /[elf]/i.test(n.data[i]) ? 3 : 1,
          x: Array.from({ length: 16 }, (_, k) => line(base - (size / 100) * high * (1 - (k + 0.5) / 16))),
        }); // (the blade beside each row of this letter)
      }
  let best = 0,
    least = Infinity;
  for (let by = -far; by <= far; by += 2) {
    let broken = (Math.abs(by) / far) * 0.1;
    for (const { left, rows, worth, x } of signs) {
      let on = 0,
        all = 0;
      rows.forEach((row, k) => {
        const to = ((x[k] + by - left) / size) * 100;
        all += row.length;
        for (const p of row) if (p < to) on++;
      });
      broken += worth * Math.min(1, (7 * Math.min(on, all - on)) / all); // (an L without its foot is an I)
    }
    if (broken < least) {
      least = broken;
      best = by;
    }
  }
  return best;
}
/** Puts the resting place of a view through a headline, near x and where it breaks the fewest letters. */
function pass(view, h, x, y, foot) {
  const line = picture.fit(view, x, y, foot);
  return picture.fit(view, line(y) + between(h, line), y, foot);
}
/** Where small text fills the width the blade goes through the headline and ends below it. */
const headed = (view, h, b = inside(h)) =>
    pass(view, h, b.left + Math.min(b.width, innerWidth * 0.8) * 0.45, b.top + b.height / 2, b.top + b.height + 6),
  HOME = SHOTS.stream[7];
/** On the speed screen it goes through the headline and down to where the lanes end; asked for again when the true number stands there, for that has another width. */
function swift() {
  const h = $("#h-speed"),
    at = inside(h),
    lanesEnd = inside($("#cores"));
  pass("swift", h, innerWidth * (innerWidth < 700 ? 0.5 : 0.44), at.top + at.height / 2, lanesEnd.top + lanesEnd.height);
}
/** The middle of the gap before the last word of a headline, from its left side and from its head. */
function gapOf(h) {
  const words = h.firstElementChild.firstChild,
    at = words.data.search(/\s\S*$/),
    one = document.createRange();
  one.setStart(words, at);
  one.setEnd(words, at + 1);
  const gap = one.getBoundingClientRect(),
    all = h.getBoundingClientRect();
  return [gap.left + gap.width / 2 - all.left, gap.top + gap.height / 2 - all.top];
}
/** Where our own lane loses something the blade stands at the end of the loss, so there the headline gives way a little: it is as large as it takes for the gap before its last word to lie under the blade. Says whether it has changed, and nothing where a little is not enough. */
let large = 1;
function gives(h, x) {
  const next = x === undefined ? 1 : (large * (x - inside(h).left)) / gapOf(h)[0];
  if (next < 0.93 || next > 1.08) return undefined;
  if (Math.abs(next - large) < 0.004) return false;
  large = next;
  h.style.fontSize = next === 1 ? "" : `calc(var(--text-head) * ${next.toFixed(3)})`;
  return true;
}
/**
 * Where the blade stands in the race. Of the web pages everybody loses some, and there it stays at the end of our own red, through all lanes, where the headline has its gap near enough. Else it runs with our front until
 * we are done, and then goes back up into the gap of the headline, which is as large in all three.
 */
function stands() {
  const h = $("#h-race"),
    field = inside(race.field),
    foot = field.top + field.height + 8;
  let fits = race.id === "pages" && broad.matches;
  for (let i = 0, moved = true; fits && moved && i < 3; i++) {
    const ours = inside(race.wells[0]),
      at = inside(h),
      blade = picture.fit("plates", ours.left + ours.width * (race.lost / race.of), ours.top + ours.height / 2, foot);
    moved = gives(h, blade(at.top + at.height / 2));
    fits = moved !== undefined;
  }
  if (!fits) {
    gives(h);
    const at = inside(h),
      [x, y] = gapOf(h);
    pass("plates", h, at.left + x, at.top + y, broad.matches && (dash.state === "line" || (dash.state === "runs" && dash.clock < pagesOfRace.rows[0].took)) ? foot : at.top + at.height + 6);
  }
}
/** Where things stand on the page, and where the blade has to rest: beside what came out, and where the blood of our own row ends. It never goes through small text. */
function measure() {
  picture?.size();
  const stood = tops[here];
  tops = sections.map((s) => s.offsetTop);
  if (stood !== undefined && tops[here] !== stood)
    scrollTo({ top: tops[here] + Math.max(0, Math.min(scrollY - stood, sections[here].offsetHeight - innerHeight)), behavior: "instant" }); // (the window has another height now: the screen that was in front stays there)
  if (picture) {
    // on a phone the vessel lies above the headline, and where text lies over the picture the picture is darker
    const flat = innerHeight < 480,
      narrow = innerWidth < 700,
      column = innerWidth <= 960,
      title = inside($("h1"));
    Object.assign(SHOTS.stream, { 4: narrow ? -1.75 : flat ? 1.7 : 0.62, 8: flat ? 0.4 : 0 });
    aside = inside($(".side"));
    Object.assign(SHOTS.veins, { 8: flat ? 0.6 : 0, 15: narrow ? 1 - aside.top / innerHeight : 0 });
    SHOTS.open[8] = broad.matches ? 0 : 0.55;
    SHOTS.swift[8] = narrow ? 0.76 : 0.34; // (there the red number stands on the red vessel)
    SHOTS.cut[8] = narrow ? 0.6 : 0.34;
    SHOTS.ice[8] = Math.min(narrow ? 0.84 : 0.74, Math.max(0, (0.34 - inside($("#h-cold")).top / innerHeight) * 6));
    const foot = title.top + title.height + 8;
    reach = column
      ? undefined
      : {
          words: [...$("#top .row").children].map((e) => {
            const all = document.createRange(),
              at = inside(e);
            all.selectNodeContents(e);
            const words = all.getBoundingClientRect();
            return { ...at, left: at.left + words.left - e.getBoundingClientRect().left, width: words.width };
          }),
          foot,
        }; // (where the words are, not their column)
    SHOTS.stream[7] = HOME;
    pass("stream", $("h1"), undefined, title.top + title.height / 2, column ? foot : innerHeight * 1.05);
    const s = inside(slab),
      line = pass("cut", $("#h-cut"), s.left + s.width * (narrow || !column ? 0.36 : 0.42), s.top + s.height / 2, s.top + s.height + 4);
    slab.style.setProperty("--rest", `${Math.max(0, line(s.top) - s.left).toFixed(0)}px`);
    again();
    const time = inside($(".clock")),
      ends = document.createRange(),
      cold = inside($("#h-cold"));
    ends.selectNodeContents($("#h-cold"));
    if (!column) {
      picture.lift("plates", time.left + time.width, time.top - 10);
      picture.lift("ice", ends.getBoundingClientRect().right + 40, cold.top - 8);
    } // (the letters in the ice stand above the clock and the headline, never beside them)
    stands();
    SHOTS.hands[8] = narrow ? 0.84 : 0.72;
    if (!column && ops) {
      const beat = inside($("#hands .clock"));
      picture.lift("hands", beat.left + beat.width, beat.top - 10);
    }
    swift();
    lanes = picture.edges("stream", innerWidth * 0.42)[1] + 28;
    headline = title.top;
    ribs();
    if (traced.page >= 0 && dash.state === "done") trace(traced.page, true);
  }
  dials();
  scrolled();
}

// ── scrolling moves the camera ─────────────────────────────────────────────
let second = 0; // the second picture of a screen that stands still
function scrolled() {
  if (!tops.length) return;
  const y = scrollY,
    i = Math.max(
      0,
      tops.findLastIndex((t) => y >= t - 1),
    ),
    j = Math.min(sections.length - 1, i + 1),
    k = i === j ? 0 : Math.min(1, Math.max(0, (y + innerHeight - tops[j]) / innerHeight)),
    now = k > 0.5 ? j : i,
    calm = quiet();
  picture?.shoot(sections[calm ? now : i].dataset.shot, sections[calm ? now : j].dataset.shot, calm ? 0 : k * k * (3 - 2 * k));
  if (now !== here) {
    here = now;
    held = false;
    picture?.letGo(6);
    sections.forEach((s, n) => s.classList.toggle("front", n === now));
    for (const a of all(".bar nav a"))
      if (a.hash === `#${id()}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    if (id() === "crawl" && !crawled) crawlFrom = performance.now();
    if (id() === "speed" || id() === "race")
      book(race).then(
        () => {
          if (quiet()) picture?.once();
        },
        () => {},
      ); // (asked for one screen early; without it the race stands as it is)
    if (id() === "cut") through();
    if (id() === "speed" && !rushed) {
      rushed = true;
      Promise.resolve(current)
        .then(() => run(3000))
        .catch(() => {}); // (whoever comes while the page still counts by itself gets a count of their own right behind it)
    }
    if (id() === "cold") ask().catch(() => {}); // (what the page says without asking stays there)
    if (frozen[id()]) picture?.text(frozen[id()]);
  }
  if (calm && picture) {
    picture.once();
    cancelAnimationFrame(second);
    second = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => picture.once());
    });
  } // (and once more when the screen has come: until then the browser still says that nothing of it is seen, and the race would stand there without its cells. What a picture hands to the shaders, the veins of the crawl among it, is seen in the next one too)
}
/** What stands in the ice at which screen, and puts it there when that one is in front. */
const frozen = { top: ROWS };
function freeze(where, rows) {
  frozen[where] = Array.from({ length: 9 }, (_, i) => rows[(i * 5) % rows.length]);
  if (id() === where) picture?.text(frozen[where]);
}
/** What stands in the file before our passage runs through under the blade, and comes to rest where both sides show the same. */
function through() {
  const raw = $("#in span"),
    lead = raw?.firstElementChild;
  if (!picture || quiet() || !lead) return;
  rested = { x: mouse.x, y: mouse.y }; // (the blade comes back to its place for a new example, so that it can be read, and stays there until the hand moves on)
  picture.sweep(0.86 - SHOTS.cut[7], 1000);
  lead.hidden = false;
  const run = raw.animate([{ transform: "translateY(0)" }, { transform: `translateY(-${lead.offsetHeight}px)` }], {
    duration: 1100,
    easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    fill: "forwards",
  });
  run.finished.then(
    () => {
      lead.hidden = true;
      run.cancel();
    },
    () => {},
  );
}
addEventListener("scroll", scrolled, { passive: true });
// Between two screens there are no words, so nobody comes to rest there: the page ends the way the hand began, a turn of the wheel or a slow finger alike, and never takes either away.
if (!still) {
  let before = scrollY,
    down = true,
    rest,
    read = -1, // (the last of the high screens whose end was seen)
    fingers = 0;
  const settle = () => {
      clearTimeout(rest);
      if (fingers) return;
      const i = tops.findLastIndex((t) => scrollY >= t - 2),
        next = tops[i + 1],
        stay = Math.max(tops[i], next - innerHeight); // (a screen that is higher than the window can be read to its end)
      if (next === undefined || scrollY <= stay + 2 || next - scrollY < 2) {
        if (stay > tops[i] + 24 && Math.abs(scrollY - stay) < 24) read = i;
        return;
      }
      const first = stay > tops[i] + 24 && read !== i && scrollY - stay < innerHeight * 0.6; // (a turn that only just went past its end comes to rest there, once)
      if (first) read = i;
      scrollTo({ top: down && !first ? next : stay, behavior: "smooth" });
    },
    later = (ms) => {
      clearTimeout(rest);
      rest = setTimeout(settle, ms);
    };
  addEventListener(
    "scroll",
    () => {
      if (scrollY !== before) down = scrollY > before;
      before = scrollY;
      later(broadly ? 130 : 180); // (a flick of the finger goes on by itself, picture after picture: it is over when none has come for so long)
    },
    { passive: true },
  );
  for (const on of ["touchstart", "touchend", "touchcancel"])
    addEventListener(
      on,
      (e) => {
        fingers = e.touches.length;
        if (!fingers) later(180);
      },
      { passive: true },
    );
}
/** Whoever goes through the page with the keyboard sees where they are: the screen of what has the focus comes to the front at once. */
addEventListener("focusin", (e) => {
  const i = sections.findIndex((s) => s.contains(e.target));
  if (i >= 0 && i !== here) scrollTo({ top: tops[i], behavior: "instant" });
});

// ── the hand of the visitor ────────────────────────────────────────────────
// The blade goes where the hand goes, on the whole screen. Towards the edges it gives way softly; when the hand leaves the window it stays where it was left, and a hand that comes back
// finds it there and takes it along, slowly at first. It is asked for in every picture and not only when the hand moves: so it holds while the page scrolls and the camera flies.
const mouse = { x: -1, y: -1, at: -1e9, left: -1e9 };
let rested = { x: -99, y: -99 };
/** x held between a and b: untouched in the middle, ever slower towards the ends, never a wall. */
const soft = (x, a, b) => {
  const c = (a + b) / 2,
    h = (b - a) / 2,
    d = (x - c) / h,
    m = Math.abs(d);
  return m < 0.7 ? x : c + Math.sign(d) * h * (0.7 + 0.3 * Math.tanh((m - 0.7) / 0.3));
};
/** Whether the hand is at work. One that has not moved for `ms` rests, and a nudge is not work again. */
function works(now, ms) {
  if (mouse.x < 0 || now - mouse.at > ms) rested = { x: mouse.x, y: mouse.y };
  else if (rested && Math.hypot(mouse.x - rested.x, mouse.y - rested.y) > 30) rested = undefined;
  return !rested;
}
let finger; // (a finger that goes sideways over the picture is a hand as well; one that goes up or down turns the page)
addEventListener(
  "pointermove",
  (e) => {
    if (!picture || (e.pointerType === "touch" && !(finger !== undefined && Math.abs(e.clientX - finger) > 12))) return;
    if (mouse.x >= 0)
      stir = Math.min(1, stir + Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) / 1600); // (a quick hand stirs the blood)
    else picture.greet();
    Object.assign(mouse, { x: e.clientX, y: e.clientY, at: performance.now() });
    picture.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  },
  { passive: true },
);
addEventListener(
  "pointerdown",
  (e) => {
    if (e.pointerType !== "touch") return;
    finger = e.target.id === "stream" ? e.clientX : undefined;
    if (id() === "crawl") Object.assign(mouse, { x: e.clientX, y: e.clientY }); // (a page of the crawl says who it is)
  },
  { passive: true },
);
root.addEventListener("pointerleave", (e) => {
  finger = undefined;
  if (e.pointerType !== "touch" || id() !== "crawl") Object.assign(mouse, { x: -1, left: performance.now() });
});
/** Where the blade has to go in this picture; every screen has its own way. Says whether the hand has it. Left alone it stays where the hand left it, however long: only another screen, or another
 *  example, sends it back to its place. */
function led(now) {
  if (held) return false;
  if (Math.abs(scrollY - tops[here]) > innerHeight * 0.15) return void picture.letGo(5); // (on the way to another screen it flies along in its own place)
  const where = id();
  if (where === "autopsy") return walk(now);
  if (where === "race") return false; // (there it is our own place)
  if (where === "hands") return operating(now);
  const to = (left, right) => (picture.follow(picture.under(soft(mouse.x, left, right), mouse.y) - picture.rest), true);
  if (where === "top" || where === "speed") return mouse.x >= 0 && to(innerWidth * 0.04, innerWidth * 0.96);
  if (where === "cut") {
    const r = slab.getBoundingClientRect();
    if (reading) {
      // (somebody reads the data: the blade rests in its place and covers none of it, until the hand goes over it to the raw page, or out of the panel)
      if (mouse.at > reading.at) {
        const x = picture.bladeAt(mouse.y);
        if (mouse.x > r.left && mouse.x < r.right && mouse.y > r.top && mouse.y < r.bottom) {
          reading.in = true;
          if (mouse.x > x + 8) reading.right = true;
          else if (reading.right && mouse.x < x - 8) out.blur();
        } else if (reading.in && mouse.x >= 0) out.blur();
      }
      return void picture.letGo(3.4);
    }
    return works(now, Infinity) && mouse.y < r.bottom && to(r.left + r.width * 0.04, r.left + r.width * 0.86);
  }
  picture.letGo(3);
}
// A click anywhere in the panel, or on the words below it, opens the data for reading: from then on the wheel turns it, wherever over this screen the hand is, and at its end the page again.
const out = $("#out");
let reading,
  dragged = 0;
out.addEventListener("focus", () => {
  reading = { at: performance.now(), in: false, right: false };
});
out.addEventListener("blur", () => {
  reading = undefined;
});
slab.addEventListener("click", () => {
  if (dragged < 5) out.focus({ preventScroll: true });
});
$("#more").addEventListener("click", () => out.focus({ preventScroll: true }));
$("#cut").addEventListener(
  "wheel",
  (e) => {
    if (!reading || out.contains(e.target) || e.ctrlKey) return;
    const before = out.scrollTop;
    out.scrollTop += e.deltaMode ? e.deltaY * 24 : e.deltaY;
    if (out.scrollTop !== before) e.preventDefault();
  },
  { passive: false },
);
const slide = (x, y) => {
  const r = slab.getBoundingClientRect();
  picture.follow(picture.under(Math.min(r.right - 24, Math.max(r.left + 12, x)), y) - picture.rest, 45);
  if (quiet()) picture.once();
};
let grabbed = 0; // (where beside its middle the grip was taken: it does not jump to the finger)
grip.addEventListener("pointerdown", (e) => {
  dragged = 0;
  if (picture) {
    const g = grip.getBoundingClientRect();
    held = true;
    grabbed = e.clientX - g.left - g.width / 2;
    grip.setPointerCapture(e.pointerId);
    slide(e.clientX - grabbed, e.clientY);
    e.preventDefault();
  }
});
grip.addEventListener("pointermove", (e) => {
  if (grip.hasPointerCapture(e.pointerId)) ((dragged += Math.abs(e.movementX)), slide(e.clientX - grabbed, e.clientY));
});
grip.addEventListener("pointerup", (e) => {
  if (e.pointerType === "mouse" && !quiet()) held = false;
}); // (a mouse leads it anyway; a finger puts it somewhere)
grip.addEventListener("keydown", (e) => {
  const step = { ArrowLeft: -0.012, ArrowRight: 0.012, Home: -0.5, End: 0.5 }[e.key];
  if (!step || !picture) return;
  e.preventDefault();
  const g = grip.getBoundingClientRect(),
    r = slab.getBoundingClientRect(),
    goal = g.left + g.width / 2 + step * r.width * 4;
  held = true;
  slide(goal, g.top + g.height / 2);
});

// ── the crawl ──────────────────────────────────────────────────────────────
const crawl = await early[0],
  told = Object.fromEntries(all("[data-crawl]").map((e) => [e.dataset.crawl, e])),
  tag = (text) => $("#names").appendChild(made("span", { textContent: text }));
let near;
if (picture) {
  picture.crawl(crawl);
  names = crawl.pages
    .map(([name, parent], i) => ({ name, i, parent }))
    .filter((p) => p.parent === 0 && p.i < 11)
    .map((p) => ({ ...p, el: tag(p.name) }));
  for (const n of names) [n.w, n.tall] = [n.el.offsetWidth, n.el.offsetHeight];
  near = { el: tag(""), i: -1 };
  near.el.className = "near";
}
function veinsNow() {
  const when = crawled * crawl.took,
    n = crawl.pages.filter((p) => p[2] <= when).length;
  say(told.pages, figure(n));
  say(told.links, figure(crawl.links * (n / crawl.pages.length)));
  say(told.took, (when / 1000).toFixed(1));
  // names never stand on each other: whoever is lower gives way, and stands so close that nothing shines through between them
  const placed = [],
    tall = names[0]?.tall;
  for (const p of names.map((n) => ({ n, at: picture.spot(n.i) })).sort((a, b) => a.at[1] - b.at[1])) {
    let [x, y] = [p.at[0] + 14, p.at[1] - 10];
    for (const [a, b, w] of placed) if (Math.abs(y - b) < tall && x < a + w + 4 && x + p.n.w + 4 > a) y = b + tall;
    placed.push([x, y, p.n.w]);
    p.n.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    p.n.el.style.opacity = crawl.pages[p.n.i][2] <= when && !(x + p.n.w > aside.left - 12 && y + 24 > aside.top) ? 1 : 0; // (and none on the text beside them)
  }
  // and the page under the pointer says who it is
  let best = 34,
    i = -1;
  if (mouse.x >= 0)
    crawl.pages.forEach((p, k) => {
      if (!k || p[2] > when) return;
      const [x, y] = picture.spot(k),
        d = Math.hypot(x - mouse.x, y - mouse.y);
      if (d < best) {
        best = d;
        i = k;
      }
    });
  if (i !== near.i) {
    near.i = i;
    if (i >= 0) {
      const [name, , ms, letters] = crawl.pages[i];
      near.el.textContent = `${name}  ${figure(letters)} letters  read after ${(ms / 1000).toFixed(1)} s`;
    }
  }
  near.el.style.opacity = i >= 0 ? 1 : 0;
  if (i >= 0) {
    const [x, y] = picture.spot(i);
    near.el.style.transform = `translate(${x + 14}px,${y - 12}px)`;
  }
}

// ── some cells say which page they are: those of the speed test and of the examples, with their true size in KB ──
const PAGES = [
  ["nasa.gov/missions", 313],
  ["arxiv.org/list/cs.AI/new", 1177],
  ["cdc.gov/flu/about", 73],
  ["cisa.gov/known-exploited-vulnerabilities-catalog", 288],
  ["usa.gov/agency-index", 40],
  ["science.nasa.gov/mission/webb", 539],
  ["nist.gov/si-redefinition/meet-constants", 126],
  ["loc.gov/about/fascinating-facts", 66],
  ["wikipedia.org/wiki/List_of_Nvidia_graphics_processing_units", 3634],
  ["nps.gov/yell/planyourvisit/basicinfo.htm", 56],
  ["weather.gov/safety/lightning-science-overview", 29],
  ["eia.gov/tools/faqs/faq.php", 56],
  ["nssdc.gsfc.nasa.gov/planetary/factsheet", 14],
];
const tags = Array.from({ length: picture && !small ? picture.tagged : 0 }, () => $("#tags").appendChild(made("span")));
let lanes = 0,
  headline = 0;
/** Each hangs down to one of three lines. Where two would touch on one line, the one that stood there first stays. */
function tagsNow() {
  const taken = [[], [], []];
  for (const e of [...tags].sort((a, b) => b.style.opacity - a.style.opacity)) {
    const i = tags.indexOf(e);
    const [x, y, u, round] = picture.cell(i),
      n = round * tags.length - i,
      [name, size] = PAGES[((n % PAGES.length) + PAGES.length) % PAGES.length],
      text = `${name}  ${figure(size)} KB`,
      end = lanes + (i % 3) * 26;
    if (e.textContent !== text) {
      e.textContent = text;
      e.wide = e.offsetWidth;
    }
    e.style.setProperty("--long", `${Math.max(0, end - y).toFixed(0)}px`);
    e.style.transform = `translate(calc(${x.toFixed(1)}px - 100%),${end.toFixed(1)}px)`;
    const on =
      u < picture.cut - 0.012 &&
      x < picture.bladeAt(end) - 16 &&
      x - e.wide > 30 &&
      end - y > 20 &&
      end < headline - 26 &&
      taken[i % 3].every(([a, b]) => x < a - 20 || x - e.wide > b + 20);
    if (on) taken[i % 3].push([x - e.wide, x]);
    e.style.opacity = on ? 1 : 0;
  }
}

// ── what websites are built with: found by `coldblood autopsy` on the day the file says ──
// The frozen vessel lies across the screen like a spine, and what was found in the site stands out of it as ribs. Where the window is too small for that, the spine
// stands upright and the ribs are written straight (cold.css, the same line there).
// (whatever kind stands in none of them is something the page loads)
const PARTS = [
    ["built with", ["framework", "builder", "shop", "library", "language", "backend"]],
    ["runs on", ["hosting", "network", "server", "guard"]],
    [
      "loads",
      ["analytics", "tags", "errors", "experiments", "payments", "support", "consent", "search", "login", "fonts", "video", "pictures"],
    ],
    ["mail, names", ["mail", "dns"]],
    ["verified with", ["account"]],
  ],
  DEEP = [
    ["asks for data at", ["door"]],
    ["open lines", ["line"]],
    ["GraphQL", ["operation"]],
    ["carries", ["library"]],
    ["runs with", ["runs"]],
    ["loads", ["loading"]],
    ["keeps", ["keeping"]],
    ["guards itself with", ["guard"]],
    ["tells programs", ["says"]],
  ];
const LEAN = 44,
  RISE = Math.sin((LEAN / 180) * Math.PI),
  RUN = Math.cos((LEAN / 180) * Math.PI),
  broad = matchMedia("(min-width: 62.01rem) and (min-height: 38.01rem)"),
  pen = made("canvas").getContext("2d");
let parts = [],
  spine = [],
  order = [],
  rung = 60,
  wave = 0,
  guide,
  goes = 1,
  turns = 0,
  upper = true,
  chosen,
  opening = { done: false, from: 0, waits: 0 },
  mid = 0,
  foot = 0,
  crown = 0,
  edge = 0,
  toldWide = 0; // (heights and widths on this screen: the spine's middle, where the blade ends below and above, the left margin, the proof)
function ribs() {
  const area = $("#finds"),
    wide = Boolean(picture) && broad.matches;
  area.classList.toggle("ribs", wide);
  spine = order = [];
  if (!wide) {
    for (const r of parts.flat()) {
      for (const x of [r.e, r.logo]) x?.removeAttribute("style");
      r.e.classList.remove("open");
      r.is = "";
    }
    $("#told").style.transform = "";
    $("#told").classList.remove("waits");
    if (picture) picture.fit("open", innerWidth + 60, 0); // (no blade is seen there, so it cuts no letter)
    return;
  }
  const box = inside(area),
    rem = parseFloat(getComputedStyle(root).fontSize) / 16;
  edge = box.left;
  mid = box.top + box.height / 2;
  foot = inside($("#told")).top - 6;
  crown = box.top - 2;
  picture.level("open", mid);
  // two by two, one up and one down; between two parts a gap
  let at = 0;
  const slots = parts.flatMap((p) => {
      const from = at;
      at += Math.ceil(p.length / 2) + 0.7;
      return p.map((r, i) => ({ r, col: from + i / 2, up: i % 2 === 0 }));
    }),
    step = Math.min(118 * rem, (box.width - 128 * rem) / (at - 0.7));
  pen.font = '900 100px "Sofia Sans Extra Condensed"';
  for (const { r, col, up } of slots) {
    const x = box.left + 12 * rem + col * step,
      [top, bottom] = picture.edges("open", x),
      y = up ? top - 3 : bottom + 3,
      room = Math.min((up ? y - box.top : box.top + box.height - y) / RISE, (innerWidth - 12 - x) / RUN) / 1.1 - 40 * rem; // (the one that is told is a tenth larger and steps aside)
    Object.assign(r, { x, y, up, most: 99 });
    if (r.f) {
      // (a name is as long as its letters and half as high again at its end. One that would be too small to read loses its last letters; the line below says it in full)
      const fits = (name) => room / (pen.measureText(deep ? name : name.toUpperCase()).width / 100 + 0.55);
      let name = r.f.name;
      for (let n = name.length - 1; fits(name) < 12 * rem && n > 3; n--) name = `${r.f.name.slice(0, n).trimEnd()}…`;
      say(r.e.lastChild, name);
      r.most = fits(name);
    }
    spine.push(r);
  }
  // one size for all but the longest names, which stay in the window by being smaller
  const size = Math.min(
    step * RISE,
    40 * rem,
    spine.map((r) => r.most).sort((a, b) => a - b)[Math.min(spine.length - 1, Math.max(2, Math.floor(spine.length / 4)))],
  );
  for (const r of spine) {
    if (r.f) r.e.style.fontSize = `${Math.min(size, r.most).toFixed(1)}px`;
    r.e.style.translate = `${(r.x - box.left).toFixed(1)}px ${(r.y - box.top).toFixed(1)}px`;
    spread(r, opening.done || r.open);
  }
  for (const r of spine) r.long = r.e.offsetWidth; // (all is written first, then all is measured)
  order = spine.filter((r) => r.f).sort((a, b) => a.x - b.x);
  rung = step;
  rest();
}
/** A rib lies on the spine until the blade has passed. */
function spread(r, open) {
  r.open = Boolean(open);
  r.e.classList.toggle("open", r.open);
  const lean = (r.up ? -1 : 1) * (r.open ? LEAN : 5);
  r.e.style.rotate = `${lean}deg`;
  if (r.logo) r.logo.style.rotate = `${-lean}deg`;
}
/** Before a site is opened the blade waits beyond the right end; later it rests among the findings (at the one that is told, where nothing moves). */
function rest() {
  if (spine.length)
    picture.fit(
      "open",
      !opening.done ? innerWidth + 60 : quiet() && chosen ? chosen.x : order[0].x + (order.at(-1).x - order[0].x) * 0.4,
      mid,
      foot,
      crown,
    );
}
function choose(r) {
  if (r === chosen) return;
  chosen?.e.setAttribute("aria-pressed", "false");
  r.e.setAttribute("aria-pressed", "true");
  chosen = r;
  $("#mark").replaceChildren(...(r.logo ? [logo(marks[r.f.name])] : []));
  say($("#found"), r.f.name);
  say($("#kind"), r.part);
  say($("#proof"), r.f.where);
  toldWide = $("#told").offsetWidth;
  if (opening.done && quiet()) {
    rest();
    scrolled();
  }
}
/** The rib under the hand, if there is one. */
function under(top) {
  let best = 17,
    is;
  for (const r of order) {
    const dx = mouse.x - r.x - (r.aside ?? 0),
      dy = (mouse.y - top - r.y) * (r.up ? -1 : 1),
      along = dx * RUN + dy * RISE,
      d = Math.abs(dy * RUN - dx * RISE) + Math.max(0, -along) + Math.max(0, along - r.long);
    if (d < best) {
      best = d;
      is = r;
    }
  }
  return is;
}
/** The blade walks along the spine with the hand, wherever on the screen that is, and what it stands at is told. While no hand moves it goes for a walk by itself, from finding to finding. */
function walk(now) {
  if (!order.length || !opening.done) return false;
  const gone = mouse.x < 0 && now - mouse.left < 4000 && !guide; // (the hand has gone out: the blade glides to where it was led, says what it comes by, stands there, and goes for its walk later)
  const focus = order.find((r) => r.e === document.activeElement),
    top = sections[here].getBoundingClientRect().top,
    on = mouse.x >= 0 ? under(top) : undefined,
    by = gone || works(now, 4000) || Boolean(on); // (whoever reads what they point at is left in peace)
  if (by && !gone) {
    guide = undefined;
    upper = mouse.y - top < mid;
    picture.follow(
      picture.under(soft(mouse.x + picture.bladeAt(mid) - picture.bladeAt(mouse.y), order[0].x - 50, order.at(-1).x + 70), mid) -
        picture.rest,
    );
  } else if (!gone) {
    if (focus) guide = focus;
    else if (!guide || now > turns) {
      const at = order.indexOf(guide ?? chosen);
      if (!order[at + goes * 3]) goes = -goes;
      guide = order[Math.min(order.length - 1, Math.max(0, at + goes * 3))];
      turns = now + 2300;
    }
    upper = guide.up;
    picture.follow(picture.under(guide.x, mid) - picture.rest, 3.2);
  }
  $("#told").setAttribute("aria-live", by || focus ? "polite" : "off"); // (nobody has the walk read out to them)
  const x = picture.bladeAt(mid);
  let best = chosen?.up === upper ? Math.abs(chosen.x - x) - 6 : 1e9,
    is = on;
  if (!by)
    is = Math.abs(guide.x - x) < rung * 0.7 ? guide : chosen; // (on its walk it says only where it stops, not whom it passes)
  else if (!is)
    for (const r of order) {
      const d = Math.abs(r.x - x);
      if (r.up === upper && d < best) {
        best = d;
        is = r;
      }
    }
  if (is) choose(is);
  // the ribs beside the blade rise, like the keys under a hand, and those to its left and right make room for the one that is told
  wave += ((on ?? (by ? undefined : chosen))?.x ?? x) * 0.3 - wave * 0.3; // (on a walk the gap opens around the one that is told, not around the blade)
  const room = Math.min(12, rung * 0.24);
  for (const r of spine) {
    const u = (r.x - wave) / rung,
      l = Math.exp(-((u / 1.5) ** 2));
    r.aside = room * (u / 1.1) * Math.exp(0.5 - (u * u) / 2.42); // (along the spine; most beside the blade, nothing at it and nothing far away)
    const is = `translate(${(l * 13 + (r === chosen ? 7 : 0) + r.aside * RUN).toFixed(1)}px,${(r.aside * RISE * (r.up ? 1 : -1)).toFixed(1)}px) scale(${(1 + l * (r === chosen ? 0.1 : 0.04)).toFixed(3)})`;
    if (is !== r.is) r.e.style.transform = r.is = is;
  }
  return by && !gone;
}
/** The blade comes from the right to the left end and opens rib after rib; then it goes back to the one that is chosen. */
function dissect(now) {
  if (opening.done) return;
  if (quiet()) {
    for (const r of spine) spread(r, true);
    opening.done = true;
    rest();
    return scrolled();
  }
  if (!opening.from) {
    // (first the screen stands still)
    if (Math.abs(scrollY - tops[here]) < 3 || ++opening.waits > 90)
      Object.assign(opening, { from: now + (opening.again ? 0 : 320), start: opening.again ? picture.bladeAt(mid) : innerWidth + 60 });
    return;
  }
  if (now < opening.from) return;
  const back = opening.again ? 220 : 0,
    first = Math.min(...spine.map((r) => r.x)) - 26,
    right = innerWidth + 60,
    k = Math.min(1, (now - opening.from - back) / (opening.again ? 780 : 1100)),
    ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  if (k < 0) return picture.put(picture.under(opening.start + (right - opening.start) * ease((now - opening.from) / back), mid));
  const x = right + (first - right) * ease(k);
  picture.put(picture.under(x, mid));
  for (const r of spine) if (!r.open && r.x >= x) spread(r, true);
  if (k < 1) return;
  opening.done = true;
  // (from here on the place where it rests is another one, so it is held where it is, and goes on from there)
  const stands = picture.cut;
  rest();
  scrolled();
  picture.put(stands);
}
/** The proof stands beside the lower end of the blade, once everything is open. */
function sides() {
  $("#told").classList.toggle("waits", !opening.done);
  const x0 = picture.bladeAt(0),
    x1 = (picture.bladeAt(1000) - x0) / 1000;
  $("#told").style.transform =
    `translateX(${Math.max(0, Math.min(innerWidth - 2 * edge - toldWide, x0 + x1 * foot + 16 - edge)).toFixed(1)}px)`;
}
const autopsies = await early[1],
  SAYS = [
    $("#finds-says").textContent,
    "what its programs talk to, carry and keep. The page is opened once, no address found is tried. In a test over fifteen tech sites it found 385 addresses for data, LinkFinder 312.",
  ];
let deep = 0,
  drills,
  site = 0,
  marks = {};
const bodies = autopsies.sites.map((a, i) => {
    const b = made("button", { type: "button", textContent: a.site.replace(/\.\w+$/, "") });
    b.addEventListener("click", () => {
      site = i;
      dissected();
      if (quiet()) picture?.once(); // (a picture that stands still opens the ribs when it is drawn, and nobody else asks for it here)
    });
    $("#bodies").append(b);
    return b;
  }),
  depths = all("#deep button");
depths.forEach((b, i) =>
  b.addEventListener("click", async () => {
    if (i) drills ??= new Map((await json("drills.json")).sites.map((s) => [s.site, s]));
    deep = i;
    dissected();
    if (quiet()) picture?.once();
  }),
);
function dissected() {
  const a = deep ? drills.get(autopsies.sites[site].site) : autopsies.sites[site];
  bodies.forEach((x, i) => x.setAttribute("aria-pressed", i === site));
  depths.forEach((x, i) => x.setAttribute("aria-pressed", i === deep));
  const table = deep ? DEEP : PARTS,
    named = table.flatMap(([, kinds]) => kinds);
  parts = table.flatMap(([part, kinds]) => {
    const found = [
      ...kinds.flatMap((k) => a.found.filter((f) => f.kind === k)),
      ...(part === "loads" ? a.found.filter((f) => !named.includes(f.kind)) : []),
    ];
    return found.length
      ? [
          [
            { part, e: made("dt", { textContent: part }) },
            ...found.map((f) => {
              const r = { f, part, e: made("button", { type: "button", textContent: f.name, className: deep ? "plain" : "" }) };
              r.e.setAttribute("aria-pressed", "false");
              if (marks[f.name]) r.e.prepend((r.logo = logo(marks[f.name])));
              for (const on of ["click", "focus"])
                r.e.addEventListener(on, () => {
                  rested = { x: mouse.x, y: mouse.y };
                  guide = r;
                  choose(r);
                }); // (then the blade comes to it)
              return r;
            }),
          ],
        ]
      : [];
  });
  $("#finds").replaceChildren(
    ...parts.flatMap(([label, ...found]) => {
      const row = made("dd");
      row.append(...found.map((r) => r.e));
      return [label.e, row];
    }),
  );
  opening = { done: false, from: 0, waits: 0, again: opening.from > 0 };
  chosen = guide = undefined;
  const found = parts.flat().filter((r) => r.f);
  freeze(
    "autopsy",
    a.found.map(
      (f) =>
        `~${f.name}~  ${f.where
          .replace(/^(?:header|page|cookie|TXT|NS|MX|CNAME) /, "")
          .replace(/[^\x20-\x7d]/g, " ")
          .slice(0, 80)}     `,
    ),
  );
  say($("#finds-n"), `${a.all ?? a.found.length} findings`); // (where there are more than the vessel has room for, the file holds the first ones and says how many there were)
  say($("#finds-in"), a.site);
  say($("#finds-says"), SAYS[deep]);
  $("#told").classList.toggle("plain", Boolean(deep));
  $("#whose").replaceChildren(...(marks[a.site] ? [logo(marks[a.site])] : []));
  say($("#body"), `${deep ? "drill" : "autopsy"} ${a.site}`);
  $("#body").closest("[data-copy]").dataset.copy = `npx coldblood ${deep ? "drill" : "autopsy"} ${a.site}`;
  ribs();
  choose(
    (deep
      ? found.find((r) => r.f.kind === "line")
      : (found.find((r) => r.f.name === "Cursor") ?? found.find((r) => r.f.name === "Notion"))) ?? found[Math.floor(found.length / 2)],
  );
}
say($("#finds-at"), autopsies.at);
dissected();
early[2].then((m) => {
  marks = m;
  if (!opening.from) dissected();
}); // (the logos are the larger file: nothing waits for them)

// ── the races: every one a run that was measured, played back at its own speed. The same 511 pages in the same order for every reader; one website of 575 pages, each crawler in the order in which
// its pages came home; sixty front pages, and on each all that any of four programs names ──
// The blade is our own place in it, like the line of the record in a swimming pool. Whoever is through lets its blood run to the left: how long the red is, is what it has lost. Then the clock
// runs faster, and says so, until the slowest is home.
const thread = $("#thread polyline"),
  which = $("#which"),
  clock = $("#clock"),
  pacing = $("#pacing"),
  traced = { page: -1, next: 0, nth: 0, hand: false };
const dash = { state: "waits", from: 0, clock: 0, was: 0, after: 0, back: 0, home: [] }; // waits, line (all go to the start), runs, done
let pagesOfRace; // the race that is chosen: what each cell is, and for each lane where it is read and comes to rest, whether it is right, and when
const signs = (hex, n) =>
  [...hex]
    .flatMap((x) => [...parseInt(x, 16).toString(2).padStart(4, "0")])
    .map(Number)
    .slice(0, n);
/** A lane: `right` and `at` (the second) for each page, `order`, the pages as they came, `alone`, which of them nobody else has. */
function lane(right, at, order, took, alone) {
  const slot = [],
    rest = [],
    sum = [0],
    worth = (i) => right[i] + (alone?.[i] ?? 0),
    still = order.toSorted((a, b) => worth(a) - worth(b)); // (who has been through first stays in front)
  order.forEach((page, k) => {
    slot[page] = k;
    sum.push(sum[k] + right[page]);
  });
  still.forEach((page, k) => {
    rest[page] = k;
  });
  return { right, alone, at, slot, rest, sum, still, when: order.map((page) => at[page]), took: took ?? at[order.at(-1)] };
}
const LASTS = 4; // (nobody's time was taken over the sixty websites: they go by in so many seconds)
const tenths = (t) => (t < 99.95 ? t.toFixed(1) : String(Math.round(t))); // (never more than four signs: a wider clock would push the headline into a second line)
const KINDS = {
  pages: {
    file: "race.json",
    clock: tenths,
    runs: "seconds, real time",
    ends: (last) => `seconds; the slowest took ${figure(last)}`,
    marks: () => [], // (a label on a lane this low would cover the beginning of its red, and the shortest would look shorter still)
    read({ pages, readers, show, took }) {
      const order = [...pages.keys()];
      return {
        show,
        rows: readers.map((hex, p) => {
          let sum = 0;
          return lane(signs(hex, pages.length), took[p].map((ms) => (sum += ms / 1000)), order);
        }),
        says(page, rows, name) {
          const n = rows.filter((r) => r.right[page]).length,
            those = (right) => name.filter((_, p) => rows[p].right[page] === right),
            few = n * 2 > rows.length ? those(0) : those(1),
            list = few.length > (small ? 2 : 3) ? "" : and(few);
          return [`${n} of ${rows.length}`, ` read ${short(pages[page])}${!list ? `, Coldblood ${rows[0].right[page] ? "too" : "did not"}` : n * 2 > rows.length ? `, ${list} lost it` : `, only ${list}`}`]; // (its address where it is documentation, else what kind of page it is; then the smaller side by name)
        },
      };
    },
    numbers: (r, n, t) => [String(r.sum[n]), seconds(t < r.took ? Math.max(0, t) : r.took)],
  },
  site: {
    file: "race-site.json",
    clock: tenths,
    runs: "seconds, real time",
    ends: (_, n, there) => (there ? "seconds, and Coldblood has the whole site" : "seconds, back to Coldblood’s finish"),
    back: true, // (all full, eleven lanes say nothing: when the last is home the field goes back to the moment at which ours was)
    marks: () => [],
    heads: (rows, there) => (there ? [`pages at ${seconds(rows[0].took)}`, "finish"] : ["pages fetched", "time"]),
    read({ pages, lanes, came }) {
      return {
        tour(rows, name) {
          const some = ["Firecrawl", "Scrapy", "Crawl4AI"].map((x) => [x, rows[name.indexOf(x)]]),
            then = (n) => [`Page ${n}`, `: Coldblood ${seconds(rows[0].when[n - 1])}, ${some.map(([x, r]) => `${x} ${seconds(r.when[n - 1])}`).join(", ")}`];
          return [
            then(300),
            then(500),
            then(100),
          ];
        },
        rows: lanes.map(({ text, seconds: took }, p) => {
          const at = Array(pages.length).fill(1e9),
            first = came[p].map(([page, ms]) => ((at[page] = ms / 1000), page)),
            order = [...first, ...[...pages.keys()].filter((i) => at[i] === 1e9)]; // (a page that never came has its place at the end, and stays dark)
          return { ...lane(Array(pages.length).fill(Number(text)), at, order, took), faint: text ? 0 : 0.42 };
        }),
        says(page, rows, name) {
          const t = (p) => (rows[p].at[page] < 1e8 ? seconds(rows[p].at[page]) : "never"),
            then = name.flatMap((x, p) => (["Firecrawl", "Scrapy", "Crawl4AI"].includes(x) && name.indexOf(x) === p ? [`${x} ${t(p)}`] : []));
          return [short(pages[page]), `: Coldblood ${t(0)}, ${then.join(", ")}`];
        },
      };
    },
    numbers: (r, n, t) => [String(n), seconds(t < r.took ? Math.max(0, t) : r.took)],
  },
  stack: {
    file: "race-stack.json",
    clock: (t, sites) => String(Math.max(0, Math.min(sites, Math.ceil((t / LASTS) * sites)))),
    runs: "websites, counted, not\u00a0timed",
    ends: (_, n) => `websites, ${n} products found in all`,
    marks: (r, rows) => [["", r.right.length - r.sum.at(-1), "missed"], ...(r === rows[0] ? [["white", r.right.length - r.alone.filter(Boolean).length, `${r.alone.filter(Boolean).length} nobody else found`]] : [])],
    read({ sites, products, finds, readers }) {
      const order = [...finds.keys()],
        on = finds.map(([, i]) => i),
        many = on.map((i) => on.filter((x) => x === i).length),
        at = on.map((i, k) => ((i + (k - on.indexOf(i) + 1) / many[k]) / sites) * LASTS),
        all = readers.map((hex) => signs(hex, finds.length)),
        once = finds.map((_, k) => all.filter((r) => r[k]).length === 1);
      return {
        sites,
        show: order.filter((k) => ["WordPress", "Cloudflare", "Shopify", "Google Analytics", "Google Tag Manager", "jQuery", "React", "Next.js", "Stripe", "Sentry", "WooCommerce", "Klaviyo", "nginx", "Yoast SEO", "Meta Pixel", "Google Fonts"].includes(products[finds[k][0]])),
        rows: all.map((right) => lane(right, at, order, undefined, right.map((x, k) => Number(x && once[k])))),
        says(k, rows, name) {
          const has = name.filter((_, p) => rows[p].right[k]);
          return [products[finds[k][0]], ` on website ${finds[k][1] + 1}: ${has.length === name.length ? "all four found it" : `found by ${and(has)}${has.length === 1 ? " alone" : ""}`}`];
        },
      };
    },
    numbers: (r, n) => [String(r.sum[n]), `${Math.round((100 * r.sum[n]) / r.right.length)} %`],
  },
};
const and = (list) => list.join(", ").replace(/, ([^,]*)$/, " and $1"),
  room = small ? 22 : 60, // (on a phone a caption has two lines)
  short = (s) => (s.length > room ? `${s.slice(0, room - 2)}…` : s);
/** What was measured in a race. The first is asked for one screen early, the others when somebody chooses them. */
const book = (r) =>
  (r.asked ??= json(KINDS[r.id].file).then((file) => {
    const kind = KINDS[r.id],
      data = kind.read(file);
    r.data = { ...data, kind, last: Math.max(...data.rows.map((x) => x.took)) };
    data.rows.forEach((row, p) => {
      r.wells[p].replaceChildren(
        ...kind.marks(row, data.rows).map(([className, n, says]) => {
          const e = made("small", { textContent: /^\d/.test(says) ? says : `${n} ${says}`, className });
          if (className) e.style.left = `${(n / r.places) * 100}%`; // (how much is lost stands at the head of the lane, one under the other)
          return e;
        }),
      );
    }); // (at the end of the red, or where a lane stands when ours is home)
  })).then(() => {
    if (race !== r || pagesOfRace === r.data) return; // (somebody has chosen another one meanwhile)
    pagesOfRace = r.data;
    picture?.tray.load(r.data.rows, r.places);
    if (picture && !quiet()) {
      tally(-1);
      say(pacing, r.data.kind.runs);
    } // (what the page says without the race is its end)
  });
const seconds = (t) => `${t < 9.95 ? t.toFixed(1) : figure(t)} s`;
/** How many pages a reader has behind it. */
function behind({ when }, t) {
  let a = 0,
    b = when.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (when[m] <= t) a = m + 1;
    else b = m;
  }
  return a;
}
/** The heads over the two columns of numbers, where they change with the race: while it runs, and when it is over. */
function headed_by(there) {
  const { kind, rows } = pagesOfRace,
    words = kind.heads?.(rows, there);
  if (words) $(`#race .heads[data-race="${race.id}"]`).childNodes.forEach((e) => e.nodeType === 1 && say(e, words.shift()));
}
/** What stands beside the lanes at a moment of the race. */
function tally(t) {
  const { rows, kind, sites } = pagesOfRace,
    read = rows.map((r) => behind(r, t)),
    most = Math.max(1, ...rows.map((r, p) => r.sum[read[p]]));
  say(clock, kind.clock(Math.max(0, t), sites));
  rows.forEach((r, p) => {
    const n = read[p],
      { right, time } = race.runners[p],
      [large, little] = kind.numbers(r, n, t);
    say(right, large);
    say(time, little);
    right.classList.toggle("first", race.id === "site" ? !p : r.sum[n] === most); // (whoever has the most at this moment; of the crawlers ours, the first one home with clean text)
    time.classList.toggle("on", t < r.took);
  });
}
/** All are home: the clock goes back to what ours took, for that is the number to take along, and says how long the last one needed. */
function homeward(now) {
  const { rows, last, kind, sites } = pagesOfRace,
    k = Math.min(1, Math.max(0, now - dash.back - (kind.back ? 500 : 0)) / (kind.back ? 1500 : 800)),
    done = 1 - (1 - k) ** 3,
    t = kind.back ? rows[0].took * (last / rows[0].took) ** (1 - done) : last * (1 - done) + rows[0].took * done; // (back from 184 to 2.4 each part of the way takes as long as it took forward)
  say(clock, kind.clock(t, sites));
  if (kind.back) {
    dash.rest = t;
    rows.forEach((r, p) => say(race.runners[p].right, String(behind(r, t))));
  }
  if (k === 1) headed_by(true);
  say(pacing, kind.ends(last, rows[0].right.length, k === 1));
  if (k === 1) dash.back = 0;
}
function raced(now) {
  if (!pagesOfRace) return;
  const { rows, last } = pagesOfRace,
    u = picture.tray.uniforms,
    ours = race.wells[0].getBoundingClientRect(),
    us = rows[0].took,
    y = ours.top + ours.height / 2,
    line = (k) => picture.follow(picture.under(ours.left + ours.width * k, y) - picture.rest, 45),
    before = dash.clock;
  if (quiet()) {
    if (dash.state !== "done") {
      // (the picture can fall still in the middle of it, on a device that is too slow: then the end stands there, its numbers too)
      tally(last + 0.01);
      dash.state = "done";
      homeward(Infinity);
      $("#again").hidden = true;
      stands();
      requestAnimationFrame(scrolled);
    }
    race.field.classList.add("home");
    u.uClock.value = pagesOfRace.kind.back ? rows[0].took + 0.2 : 1e6; // (and a moment for the last cell to turn)
    return void u.uRest.value.fill(1);
  }
  if (dash.state === "waits") {
    if (id() === "race" && Math.abs(scrollY - tops[here]) < 3) restart(now);
    else return;
  }
  if (dash.state === "line") {
    const k = Math.min(1, (now - dash.from) / 520);
    dash.clock = dash.was * (1 - k) ** 3 - 0.001;
    rows.forEach((_, p) => {
      u.uRest.value[p] = Math.min(u.uRest.value[p], Math.max(0, 1 - k * 1.6));
    });
    if (broad.matches) picture.follow(picture.under(ours.left, y) - picture.rest, 9);
    if (now - dash.from > 760) Object.assign(dash, { state: "runs", from: now, clock: 0, home: [] });
  }
  if (dash.state === "runs") {
    // (the clock keeps its true speed until ours is through and the red has run. What is left goes by in a few seconds, ever faster to its last moment, for at the end nearly all lanes are full
    // and little happens. It begins at true speed and says at any moment how much faster it runs)
    const t = (now - dash.from) / 1000,
      slow = us + 1.7,
      end = Math.max(slow, last) + 0.01,
      lasts = Math.min(4.6, end - slow),
      k = Math.min(1, Math.max(0, (t - slow) / lasts)),
      far = Math.log(end / slow),
      first = Math.min(1, lasts / (slow * far));
    dash.clock = k ? slow * Math.exp(far * (first * k + (1 - first) * k * k)) : t;
    const speed = (dash.clock * far * (first + (1 - first) * 2 * k)) / lasts,
      home = race.id !== "stack" && dash.clock >= us;
    if (home && before < us) {
      const { right, time } = race.runners[0];
      for (const e of [right, time]) e.animate([{ scale: 1.25 }, { scale: 1 }], { duration: 700, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      stands();
      scrolled();
    } // (the one moment the race is about)
    say(pacing, k === 1 && last > slow ? "seconds, and everybody is done" : k && speed > 1.5 ? `seconds, ×${Math.round(speed)} speed` : home ? "seconds: Coldblood is\u00a0done" : pagesOfRace.kind.runs);
    if (dash.clock < us) {
      const n = behind(rows[0], dash.clock),
        a = rows[0].when[n - 1] ?? 0;
      if (broad.matches) line((n + (dash.clock - a) / (rows[0].when[n] - a || 1)) / race.places);
    } else picture.letGo(3);
    rows.forEach((r, p) => {
      if (dash.clock >= r.took) u.uRest.value[p] = pagesOfRace.kind.back ? 1 : Math.min(1, (now - (dash.home[p] ??= now)) / 1150); // (where nothing is lost nothing has to flow)
    });
    if (k === 1 && u.uRest.value.subarray(0, rows.length).every((x) => x === 1)) {
      dash.state = "done";
      dash.back = now;
      traced.next = now + 1600;
      race.field.classList.add("home");
      stands();
      scrolled();
    }
  }
  if (dash.state !== "done" || before !== dash.clock) tally(dash.clock);
  else if (dash.back) homeward(now);
  dash.after = dash.clock > last && dash.clock === before ? Math.min(9, dash.after + passed) : 0; // (all are home and the clock stands: the cells that were read last still turn to their end)
  u.uClock.value = dash.rest ?? dash.clock + dash.after;
  u.uPop.value = dash.rest ? 0.001 : 0.2 * Math.max(1, Math.min(30, (dash.clock - before) / Math.max(0.004, passed))); // (on the way back no cell stays in the middle of its turn)
}
/** Everybody to the start: what was read becomes dark again, the blood goes back to its place. */
function restart(now = performance.now()) {
  if (!pagesOfRace || !picture) return;
  Object.assign(dash, { state: "line", from: dash.state === "waits" ? now + 400 : now, was: dash.rest ?? dash.clock, rest: undefined, back: 0 }); // (the first time a moment more, until the eye has found the lanes)
  race.field.classList.remove("home", "traced");
  traced.hand = false;
  stands();
  scrolled();
  headed_by(false);
  if (pagesOfRace.tour) traced.nth = 0;
  say(pacing, pagesOfRace.kind.runs);
  traced.page = -1;
  picture.tray.mark(-9);
  thread.setAttribute("points", "");
  which.replaceChildren();
}
$("#again").addEventListener("click", () => {
  if (quiet()) return;
  restart();
});
/** Another race: its lanes, its words and its headline take the place of the last one's, and it begins at once. */
function choose_race(id) {
  const next = races.find((r) => r.id === id);
  if (next === race) return quiet() ? undefined : restart();
  race.field.classList.remove("home", "traced");
  race = next;
  traced.told = false;
  for (const e of all("#race [data-race]")) e.hidden = e.dataset.race !== id;
  for (const b of $("#races").children) b.setAttribute("aria-pressed", b.value === id);
  const h = $("#h-race"),
    title = race.field.dataset.title;
  h.setAttribute("aria-label", title.replace(/\s/g, " "));
  for (const half of picture ? h.children : [h]) half.textContent = title;
  $("#again").textContent = id === "stack" ? "Count again" : "Race again";
  traced.page = -1;
  traced.hand = false;
  thread.setAttribute("points", "");
  which.replaceChildren();
  pagesOfRace = undefined;
  Object.assign(dash, { state: "loads", clock: 0, was: 0, after: 0, back: 0, rest: undefined, home: [] });
  if (picture) {
    picture.tray.mark(-9);
    picture.tray.uniforms.uClock.value = -1;
    picture.tray.uniforms.uRest.value.fill(0);
  }
  measure();
  book(next).then(
    () => {
      if (race !== next) return;
      if (!picture) {
        tally(pagesOfRace.last + 0.01);
        homeward(Infinity);
      } else if (quiet()) {
        dash.state = "waits";
        picture.once();
        picture.once();
      } else restart();
    },
    () => {},
  ); // (without its file the end of the race stands there, as the HTML has it)
}
for (const b of $("#races").children) b.addEventListener("click", () => choose_race(b.value));
/** Where a page stands in a lane, once all are home, in the box of all lanes. */
function cellAt(row, k) {
  const e = race.wells[row].getBoundingClientRect(),
    all = thread.parentElement.getBoundingClientRect(), // (never by offsetTop: a lane that stands for itself would count from its own head)
    { across, deep } = picture.tray,
    d = e.width / across,
    col = Math.floor((k + 0.5) / deep);
  return [e.left - all.left + (col + 0.5) * d, e.top - all.top + (k - col * deep + 0.5) * d];
}
/** Whether a thread goes past all labels in the lanes: what comes by itself shall not run behind words. */
function clear(at) {
  const all = thread.parentElement.getBoundingClientRect().left;
  return race.wells.every((e, p) =>
    [...e.children].every((label) => {
      const { left, right } = label.getBoundingClientRect(),
        x = at.slice(Math.max(0, p - 1), p + 2).map((a) => a[0] + all);
      return Math.min(...x) > right + 8 || Math.max(...x) < left - 8;
    }),
  );
}
/** What stands under the lanes; a number and its unit stay in one line. */
function caption(name, rest) {
  which.replaceChildren(made("b", { textContent: name.replace(/(\d) s\b/g, "$1\u00a0s") }), rest.replace(/(\d) s\b/g, "$1\u00a0s"));
}
// Whoever points at a cell sees what it is and where it stands in every lane, lost or right. While nobody does, some that are worth a look come in turn.
function trace(page, once = false) {
  if (page === traced.page && !once) return;
  const { rows, says } = pagesOfRace,
    at = rows.map((r, p) => cellAt(p, r.rest[page])),
    end = at.at(-1)[0];
  traced.page = page;
  picture.tray.mark(traced.hand || broad.matches ? page : -9); // (on a phone only what a finger asks for)
  const [name, rest] = says(page, rows, race.runners.map((r) => r.name));
  caption(name, rest);
  which.style.transform = `translateX(${Math.max(0, Math.min(which.parentElement.offsetWidth - which.offsetWidth, end - 6)).toFixed(0)}px)`;
  thread.setAttribute(
    "points",
    [...at, [end, thread.parentElement.clientHeight + 18]].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "),
  );
  if (traced.hand) for (const a of thread.getAnimations()) a.cancel(); // (under a hand it stands there whole at once, else a moving hand sees nothing but its beginnings)
  if (quiet()) picture.once();
  else if (!once && !traced.hand)
    thread.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
}
const point = (e) => {
  const box = e.target.closest("i"),
    p = race.wells.indexOf(box);
  if (p < 0 || !picture || !pagesOfRace || dash.state !== "done") return;
  const r = box.getBoundingClientRect(),
    { across, deep } = picture.tray,
    d = r.width / across,
    k = Math.floor((e.clientX - r.left) / d) * deep + Math.min(deep - 1, Math.max(0, Math.floor((e.clientY - r.top) / d))),
    page = pagesOfRace.rows[p].still[k];
  if (page === undefined) return;
  traced.hand = true;
  race.field.classList.add("traced");
  trace(page);
};
for (const { field } of races) {
  for (const on of ["pointermove", "pointerdown"]) field.addEventListener(on, point, { passive: true });
  field.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "touch") return; // (what a finger has tapped stays until it taps another one)
    traced.hand = false;
    field.classList.remove("traced");
    traced.next = performance.now() + 2600;
  });
}
function follow(now) {
  if (!pagesOfRace || dash.state !== "done" || traced.hand || now < traced.next || (quiet() && (traced.page >= 0 || traced.told))) return;
  const { show, tour, rows } = pagesOfRace;
  traced.next = now + 2600;
  if (tour) {
    // (a race of whole runs: what comes by itself is how far everybody was, one page alone says who points at it)
    const all = tour(rows, race.runners.map((r) => r.name)),
      [name, rest] = all[traced.nth++ % all.length];
    traced.next = now + 4200;
    traced.told = true;
    picture.tray.mark(-9);
    thread.setAttribute("points", "");
    which.style.transform = "";
    return caption(name, rest);
  }
  const turn = () => show[(traced.nth++ * 7 + 11) % show.length]; // (all of them, but not one Flutter page after the other)
  let page = turn();
  for (let i = 1; i < show.length && !clear(rows.map((r, p) => cellAt(p, r.rest[page]))); i++) page = turn();
  trace(page);
}

// ── speed: a lane for every thread of this computer that reads (several, where there are few), and a streak for every few pages it has really read. Raw and thick before the blade, thin and
// clean behind it ──
const has = Math.min(small ? 4 : 32, navigator.hardwareConcurrency || 4),
  threads = Math.max(1, has - Math.max(1, Math.round(has / 8))); // (an eighth stays free: the picture and whatever else runs on this computer)
const per = Math.ceil(14 / threads),
  rows = threads * per;
const track = $("#cores"),
  did = Array(threads).fill(0),
  went = Array(threads).fill(0),
  ink = (name) => getComputedStyle(root).getPropertyValue(name).trim(),
  APART = 170,
  chance = (i, k) => {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
let rushed = false,
  busy = false,
  spoken = false,
  drift = 0,
  pack = 5,
  pace = []; // (`pack`: pages a streak, so many that the eye can still follow, set once by the first run; `pace`: pages a second of each thread, as it was measured)
// (`willReadFrequently`: drawn by the processor. The graphics card would first build a program for these streaks, and the whole picture would stand still for a quarter of a second, right before the screen about speed)
function streaks() {
  const w = track.clientWidth,
    h = track.clientHeight,
    dots = Math.min(1.5, devicePixelRatio),
    g = (track.g ??= track.getContext("2d", { willReadFrequently: true })),
    box = track.getBoundingClientRect(),
    gap = h / rows,
    thick = Math.max(1.5, Math.min(6, gap * 0.36));
  if (track.width !== Math.round(w * dots) || track.height !== Math.round(h * dots))
    Object.assign(track, { width: Math.round(w * dots), height: Math.round(h * dots) });
  g.setTransform(dots, 0, 0, dots, 0, 0);
  g.clearRect(0, 0, w, h);
  drift += passed * 0.8;
  if (!busy && spoken && !quiet())
    pace.forEach((n, i) => {
      did[i] += n * passed;
    }); // (when the count is over the lanes play on what it has measured)
  const quick = went.map((x, i) => {
    const v = (did[i] - x) * 7;
    went[i] = quiet() ? did[i] : x + (did[i] - x) * (1 - Math.exp(-passed * 7));
    return Math.min(1, v / 90);
  });
  const x0 = (picture ? picture.bladeAt(box.top) : w * 0.44) - box.left,
    x1 = (picture ? picture.bladeAt(box.bottom) : w * 0.4) - box.left;
  for (const [side, colour, high] of [
    [-9, "--color-blood", thick],
    [w + 9, "--color-ice", thick * 0.5],
  ]) {
    g.save();
    g.beginPath();
    for (const [x, y] of [
      [side, 0],
      [x0, 0],
      [x1, h],
      [side, h],
    ])
      g.lineTo(x, y);
    g.clip();
    const comet = g.createLinearGradient(0, 0, 1, 0);
    for (const [at, light] of [
      [0, 0],
      [0.6, 0.16],
      [0.9, 0.7],
      [1, 1],
    ])
      comet.addColorStop(at, ink(colour).replace(/\)$/, ` / ${light})`));
    g.fillStyle = comet;
    for (let i = 0; i < rows; i++) {
      const own = i % threads,
        y = (i + 0.5) * gap - high / 2,
        at = went[own] / per / pack + drift * (0.7 + chance(i, 1) * 0.6) + chance(i, 2) * 40,
        long = 44 + quick[own] * 70;
      for (let k = Math.ceil(at - (w + long) / APART) - 1; k <= at + 1; k++) {
        const x = (at - k) * APART + chance(i, k) * 44;
        g.setTransform(dots * long, 0, 0, dots * high, dots * (x - long), dots * y);
        g.globalAlpha = 0.35 + 0.65 * chance(k, i);
        g.fillRect(0, 0, 1, 1);
      }
    }
    g.restore();
  }
}

// ── steady hands: ten tasks told in words, the browsers side by side (hands.js). The blade is the hand of the clock, and afterwards the visitor's ──
const theatre = $("#hands"),
  jobs = theatre && (await json("hands.json").catch(() => undefined)),
  ops =
    jobs &&
    operate({
      data: jobs,
      root: theatre,
      inks: Object.fromEntries(["vein", "ice", "thaw", "line", "veil", "clear"].map((n) => [n, ink(`--color-${n}`)])),
      quiet,
      say,
    }),
  dial = { mid: 0, from: 0, to: 1, over: [-0.4, 1.4], rest: [-0.4, 1.4], own: false }; // (at the middle height of the lanes: where the blade stands when the clock is at nothing and at its end; where it ends above and below over the lanes, and at rest; whether a key or a finger holds it)
/** Where the lanes stand, and how the blade leans over them: each begins where the blade is when the clock begins, so that it crosses all of them at the same second. */
function dials() {
  if (!ops) return;
  const lanesOf = all("#ops .beats").map(inside),
    [first, last] = [lanesOf[0], lanesOf.at(-1)],
    box = inside($("#ops"));
  if (!picture || !broad.matches) {
    if (picture) headed("hands", $("#h-hands"));
    return ops.measure();
  }
  const head = first.top - 4,
    foot = last.top + last.height + 4,
    at = (x) => {
      const f = picture.fit("hands", x, dial.mid, foot, head),
        [a, b] = [f(0), f(1000)];
      return (y) => a + ((b - a) * y) / 1000;
    };
  dial.mid = (head + foot) / 2;
  const middle = at(first.left + first.width / 2),
    slack = Math.abs(middle(head) - middle(foot)) / 2 + 3;
  dial.from = first.left + slack;
  dial.to = first.left + first.width - slack;
  const [start, end] = [at(dial.from), at(dial.to)];
  dial.over = [SHOTS.hands[14], SHOTS.hands[12]];
  ops.measure(
    (y) => start(y + box.top) - box.left,
    (y) => end(y + box.top) - box.left,
  );
  headed("hands", $("#h-hands"));
  dial.rest = [SHOTS.hands[14], SHOTS.hands[12]];
}
/** In this screen the clock leads the blade until the last one is home; then the hand over the lanes does. */
function operating(now) {
  if (!ops) return false;
  const shift = theatre.getBoundingClientRect().top,
    reach = (to) => {
      if (SHOTS.hands[12] === to[1] && SHOTS.hands[14] === to[0]) return;
      [SHOTS.hands[14], SHOTS.hands[12]] = to;
      scrolled();
    },
    second = () => ((picture.bladeAt(dial.mid + shift) - dial.from) / (dial.to - dial.from)) * ops.span,
    clock = () => {
      if (!broad.matches) return;
      reach(dial.over);
      picture.follow(picture.under(dial.from + ((dial.to - dial.from) * ops.clock) / ops.span, dial.mid + shift) - picture.rest, 45);
    };
  if (ops.state === "waits") {
    if (Math.abs(scrollY - tops[here]) < 3) ops.start(now);
    return void picture.letGo(4);
  }
  if (ops.state === "runs") {
    ops.run(now);
    clock();
    if (broad.matches) ops.blade = second();
    return false;
  }
  if (dial.own) return void clock();
  const r = $("#ops").getBoundingClientRect();
  if (!broad.matches || mouse.x < r.left || mouse.x > r.right || mouse.y < r.top || mouse.y > r.bottom) {
    ops.hold();
    reach(dial.rest);
    return void picture.letGo(3);
  }
  reach(dial.over);
  picture.follow(
    picture.under(
      soft(mouse.x + picture.bladeAt(dial.mid + shift) - picture.bladeAt(mouse.y), dial.from - 24, dial.to + 24),
      dial.mid + shift,
    ) - picture.rest,
  );
  ops.hold(second(), ops.read(mouse.x, mouse.y)[1]);
  return true;
}
if (ops) {
  freeze(
    "hands",
    jobs.tasks.map(
      (t) =>
        `${t.site}  ~${String(jobs.hands[0].runs[t.id].answer)
          .replace(/["{}[\]]/g, " ")
          .replace(/[^\x20-\x7d]/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 64)}~     `,
    ),
  );
  ops.choose(jobs.tasks[0].id);
  for (const b of ops.tabs) b.addEventListener("click", () => ops.choose(b.value));
  $("#beat-again").addEventListener("click", () => ops.again());
  const second = $("#beat-at"),
    own = (t, lane) => {
      dial.own = t !== undefined;
      ops.hold(t, lane);
      if (quiet()) picture?.once();
      ops.draw(0);
    };
  second.addEventListener("input", () => own((second.value / 100) * ops.span));
  second.addEventListener("blur", () => own());
  for (const on of ["pointerdown", "pointermove"])
    $("#ops").addEventListener(
      on,
      (e) => {
        if (e.pointerType === "touch" && e.target.closest(".beats")) own(...ops.read(e.clientX, e.clientY));
      },
      { passive: true },
    );
  for (const on of ["pointerup", "pointercancel"])
    $("#ops").addEventListener(on, (e) => e.pointerType === "touch" && own(), { passive: true });
}

// ── the agents: blood runs out of the command into all of them, or into the one that is pressed ──
const wire = $("#wire"),
  every = { says: $("#wire-says").textContent, line: wire.dataset.copy },
  row = $("#agents"),
  agents = [...row.querySelectorAll("button")];
function wired(b) {
  const on = b.getAttribute("aria-pressed") === "true" ? undefined : b,
    name = on?.textContent.trim(); // (pressed once more: all again)
  for (const x of agents) x.setAttribute("aria-pressed", x === on);
  row.classList.toggle("one", Boolean(on));
  if (on) {
    const gap = parseFloat(getComputedStyle(row, "::before").left) || 0;
    row.style.setProperty("--to", ((on.parentElement.offsetLeft + on.offsetWidth / 2 - gap + 1) / (row.offsetWidth - gap)).toFixed(4));
  }
  say($("#wire-says"), on ? `Into ${name} alone` : every.says);
  wire.dataset.copy = on ? `${every.line} ${name.toLowerCase().replace(" ", "-")}` : every.line;
  wire
    .querySelector("code")
    .replaceChildren(every.line, ...(on ? [" ", made("span", { textContent: wire.dataset.copy.split(" ").at(-1) })] : [])); // (a name never breaks over two lines)
}
agents.forEach((b, i) => {
  b.parentElement.style.setProperty("--i", i); // (one after the other, as the vein comes by)
  b.tabIndex = i ? -1 : 0; // (one stop for the Tab key, the arrows go on from there)
  b.addEventListener("click", () => wired(b));
  b.addEventListener("keydown", (e) => {
    const to = agents[{ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: agents.length - 1 }[e.key]];
    if (!to) return;
    e.preventDefault();
    b.tabIndex = -1;
    to.tabIndex = 0;
    to.focus();
  });
});

// ── the seal: all engines are asked what they want from this computer, at the moment the screen that says so is there ──
const asks = all("#asks span");
let asked = false;
async function ask() {
  if (asked) return;
  asked = true;
  try {
    if (!quiet()) for (const a of asks) a.style.opacity = 0;
    for (const a of asks) {
      const which = a.textContent.split(".")[0],
        { wants, size } = await reader({ seal: which }); // (a property of the file: nothing can be imported that it does not name)
      say(
        a,
        `${which}.wasm`.padEnd(12) +
          (size > 1e6 ? `${(size / 1e6).toFixed(2)} MB` : `${Math.round(size / 1000)} KB`).padStart(8) +
          `  asks for: ${JSON.stringify(wants)}`,
      );
      a.style.opacity = "";
      if (!quiet())
        await a.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 300, easing: "steps(28)" })
          .finished;
    }
  } finally {
    for (const a of asks) a.style.opacity = "";
  }
}

// ── each picture ───────────────────────────────────────────────────────────
const arena = $("#race"),
  shows = (section) => {
    const r = section.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight ? Number(getComputedStyle(section.firstElementChild).opacity) : 0;
  }; // (what is drawn comes and goes with its text)
let passed = 0, // seconds since the last picture
  stood = 0,
  moved = 0; // (where the page was scrolled to, and when something last moved on the race screen)
function frame(now) {
  passed = Math.min(0.05, Math.max(0, (now - was) / 1000));
  was = now;
  const front = id() === "top" && scrollY < innerHeight * 0.2,
    calm = quiet();
  if (!calm)
    picture.touch(
      led(now)
        ? mouse.y
        : id() === "race" && dash.state === "line" && now - dash.from > 380
          ? race.wells[0].getBoundingClientRect().top
          : undefined,
    ); // (in the race a light on the line is the signal)
  cutThrough();
  $("#tags").classList.toggle("on", front);
  if (front) tagsNow();
  if (front && reach) {
    // the blade never goes through small text: over words it ends below the headline, between them it falls through
    const over = reach.words.some((w) => {
        const a = picture.bladeAt(w.top),
          b = picture.bladeAt(w.top + w.height);
        return Math.max(a, b) > w.left - 12 && Math.min(a, b) < w.left + w.width + 12;
      }),
      ends = over ? reach.foot / innerHeight : 1.05;
    if (SHOTS.stream[12] !== ends) {
      SHOTS.stream[12] = ends;
      scrolled();
    }
  }
  if (crawlFrom) crawled = calm ? 1 : Math.min(1, (now - crawlFrom) / crawl.took); // as fast as it really went
  picture.grow(crawled);
  if (id() === "crawl") veinsNow();
  $("#names").classList.toggle("on", id() === "crawl" && Math.abs(scrollY - tops[here]) < innerHeight * 0.05);
  stir *= Math.exp(-passed * 2.2);
  picture.pace = Number(sections[here].dataset.pace) + pushed + stir * 0.35;
  if (id() === "autopsy" && spine.length) {
    dissect(now);
    sides();
  }
  if (shows($("#speed")) > 0.01) streaks();
  if (ops && shows(theatre) > 0.01) {
    if (calm) {
      ops.finish();
      $("#beat-again").hidden = true;
    }
    ops.draw(passed);
  }
  const seen = shows(arena),
    u = picture.tray.uniforms;
  if (seen > 0.01) raced(now);
  u.uSeen.value = seen;
  u.uHand.value.set(mouse.x, mouse.y);
  u.uNear.value += ((id() === "race" && mouse.x >= 0 ? 1 : 0) - u.uNear.value) * Math.min(1, passed * 8);
  picture.tray.put(seen > 0.01 && pagesOfRace ? race.wells.map((e) => e.getBoundingClientRect()) : [], ...picture.room);
  if (id() === "race") follow(now);
  if (scrollY !== stood || id() !== "race" || dash.state !== "done" || dash.back || now - mouse.at < 900) moved = now;
  stood = scrollY;
  picture.resting = now - moved > 1200;
}
new ResizeObserver(measure).observe($("main"));
addEventListener("resize", measure);
measure();
// Every screen is painted once where nobody sees it, while the first picture is still being made ready: a browser builds what it needs to paint a kind of box only when it first meets one, and
// the page would stand still for that on the way into the screen.
if (picture && !quiet()) {
  for (const [i, s] of sections.entries())
    if (i) {
      s.style.setProperty("--up", `${scrollY - tops[i]}px`);
      s.classList.add("warm");
    }
  setTimeout(() => sections.forEach((s) => s.classList.remove("warm")), 120);
}
if (picture) picture.each = frame;
else streaks();

// ── the speed test: every core of this computer reads real pages ───────────
let crew = [],
  ready,
  pagesOf = 0;
const rates = all("[data-rate]"),
  means = all("[data-means]");
const lasts = (s) =>
  s < 9.95
    ? `${s.toFixed(s < 0.095 ? 2 : 1)} s`
    : s < 90
      ? `${Math.round(s)} s`
      : s < 5400
        ? `${Math.round(s / 60)} min`
        : s < 129_600
          ? `${(s / 3600).toFixed(1)} hours`
          : `${(s / 86_400).toFixed(1)} days`;
/** The speed, everywhere it is said: of this moment, and of the run so far, in a sentence and in what it means. */
const counted = $("#bench-says");
function says(rate, n, size, ms) {
  for (const r of rates) say(r, figure(rate));
  for (const m of means) say(m, lasts((Number(m.dataset.means) * ms) / n / 1000));
  say(
    counted,
    `${figure(n)} pages in ${(ms / 1000).toFixed(1)} seconds on ${crew.length} threads of this computer, ${figure(size / ms / 1000)} MB of HTML a second: twelve real pages of ${kb(pagesOf)} each, turned into Markdown again and again. One streak is ${pack} ${pack === 1 ? "page" : "pages"}.`,
  );
}
const gather = () =>
  (ready ??= (async () => {
    const [{ module }] = await Promise.all([reader(), get("pages.json")]);
    crew = Array.from({ length: threads }, hire);
    pagesOf = (await Promise.all(crew.map((w) => w({ load: "sample/pages.json", module }))))[0].size;
  })());
let current; // (the run that is on)
const run = (ms) =>
  (current ??= reads(ms).finally(() => {
    current = undefined;
  }));
async function reads(ms) {
  busy = true;
  await gather();
  if (picture) picture.busy = true;
  const t0 = performance.now(),
    recent = [[t0, 0]];
  const mine = Array(threads).fill(0);
  let n = 0,
    size = 0;
  const show = () => {
    if (!busy) return; // (what stands there at the end is the count of the whole run, not of its last moment)
    const now = performance.now(),
      [t, before] = recent[0],
      rate = ((n - before) / Math.max(1, now - t)) * 1000;
    recent.push([now, n]);
    while (recent.length > 2 && now - recent[0][0] > 700) recent.shift();
    if (n) says(rate, n, size, now - t0);
    pushed = Math.min(0.6, rate / 3500); // (faster, and what is red would flicker)
    requestAnimationFrame(show);
  };
  requestAnimationFrame(show);
  await Promise.all(
    crew.map((w, i) =>
      w({ run: ms }, [], (k, s) => {
        n += k;
        size += s;
        did[i] += k;
        mine[i] += k;
      }),
    ),
  );
  busy = false;
  if (picture) picture.busy = false;
  const took = performance.now() - t0;
  pace = mine.map((k) => (k / took) * 1000);
  if (picture) {
    swift();
    scrolled();
  }
  $("#h-speed").setAttribute("aria-label", `${figure((n / took) * 1000)} pages a second`); // (its halves are not read out)
  pushed = 0;
  if (!spoken) pack = Math.max(1, Math.round(((n / took) * 1000) / rows / 15));
  spoken = true;
  says((n / took) * 1000, n, size, took);
}
$("#go").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  b.style.minWidth = `${b.offsetWidth}px`; // (it stays where it was pressed, whatever it says)
  b.disabled = true;
  b.textContent = "Reading";
  while (current) await current; // (pressed while the page counts by itself: the five seconds begin right behind that)
  await run(5000);
  b.disabled = false;
  b.textContent = "Again, five seconds";
});

// ── examples, and files of the visitor ─────────────────────────────────────
const HIGH = "⁰¹²³⁴⁵⁶⁷⁸⁹",
  LOW = "₀₁₂₃₄₅₆₇₈₉",
  digits = (row, minus) => (_, n) =>
    n
      .replace(/\d/g, (d) => row[d])
      .replace("-", minus)
      .replace("+", "");
/** A line of Markdown as one reads it: without the marks, and with what was raised or lowered still so (10²⁴ is not 1024). */
const bare = (l) =>
  l
    .replace(/[\u{1d400}-\u{1d7ff}]/gu, (c) => c.normalize("NFKC"))
    .replace(/!?\[((?:\\.|[^\]\\])*)\]\((?:[^()\s]|\([^()\s]*\))*(?:\s"[^"]*")?\)/g, "$1")
    .replace(/<br>/g, " ")
    .replace(/<sup>([-+]?\d+)<\/sup>/g, digits(HIGH, "⁻"))
    .replace(/<sub>(\d+)<\/sub>/g, digits(LOW, ""))
    .replace(/<[^>]*>/g, "")
    .replace(/\\(.)/g, "$1")
    .replace(/\*\*|\[\^\d+\]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
const EXAMPLES = [
  {
    name: "Every Nvidia card",
    file: "gpus.html",
    url: "https://en.wikipedia.org/wiki/List_of_Nvidia_graphics_processing_units",
    says: "Wikipedia, one page of tables",
    raw: (t) => t.indexOf("<table", t.indexOf('id="GeForce_RTX_40_series"')),
    out: (t) => t.indexOf("| Model |", t.indexOf("# GeForce RTX 40 series")),
  },
  {
    name: "Exploited CVEs",
    file: "kev.html",
    url: "https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
    says: "CISA, known exploited vulnerabilities",
    raw: (t) => t.indexOf('<div class="c-teaser__row"'),
    out: (t) => t.search(/^#+ \[?CVE-/m),
  },
  {
    name: "A day of AI papers",
    file: "arxiv.html",
    url: "https://arxiv.org/list/cs.AI/new",
    says: "arXiv, cs.AI, 30 December 2026",
    raw: (t) => t.indexOf("<dt>"),
    out: (t) => t.search(/^\*\*\[1\]/m),
  },
  {
    name: "A crypto standard, PDF",
    file: "fips203.pdf",
    says: "NIST FIPS 203, PDF",
    more: "olmOCR-bench, 236 unseen pages with text: 80.0 of 100. bloodparse, whose reader is in it, 73.0.",
    raw: (t) => t.indexOf("stream"),
    out: (t) => t.search(/^Table 2\. .*\n\|/m),
  },
  {
    name: "UK energy, Excel",
    file: "energy.xlsx",
    says: "UK government, energy since 1970",
    raw: () => 0,
    out: (t) => t.indexOf("| Year |"),
  },
  {
    name: "Power grids",
    file: "grids.html",
    url: "https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references",
    says: "EPA, every power grid of the USA",
    raw: (t) => t.lastIndexOf("<table", t.indexOf("eGRID subregion acronym")),
    out: (t) => t.indexOf("| eGRID subregion acronym"),
  },
];
const escaped = (s) => s.replace(/[&<]/g, (c) => (c === "&" ? "&amp;" : "&lt;"));
const NUMBER = /(?<![\w.])[-+]?\d[\d,.:/-]*\d?(?![\w])/g,
  HOT = /^(#* ?(?:CVE-\S+|ML-KEM-\d+|GeForce RTX \S+(?: Ti)?|\[\d+\] \[?arXiv:[\d.]+))?([^]*)$/;
/** The lines of a table of Markdown in columns, its head first: as many columns as stand beside each other in `room` signs. */
function columns(rows, room) {
  const cells = rows
      .filter((l) => !/^\|(?:\s*:?-+:?\s*\|)+\s*$/.test(l))
      .map((l) =>
        l
          .replace(/^\||\|\s*$/g, "")
          .split(/(?<!\\)\|/)
          .map(bare),
      ),
    most = Math.max(10, Math.min(26, Math.floor(room * 0.4))),
    fit = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s),
    set = [];
  for (let i = 0, used = 0; i < cells[0].length; i++) {
    const body = cells.slice(1).map((c) => c[i] ?? ""),
      long = Math.min(most, Math.max(Math.min(cells[0][i].length, 13), ...body.map((s) => s.length))),
      right = body.filter((s) => /^[~<$]?\d/.test(s)).length > body.length * 0.7 && i > 0;
    if (used + long > room) break;
    if (!body.some(Boolean)) continue; // (nothing in it)
    set.push({ i, long, right });
    used += long + 2;
  }
  // the room that is left goes to the heads that were cut, a sign each in turn: two columns that begin alike can be told apart
  let left = room - set.reduce((n, c) => n + c.long + 2, -2);
  for (let short; left > 0 && (short = set.filter((c) => c.long < Math.min(most, cells[0][c.i].length))).length; )
    for (const c of short) if (left-- > 0) c.long++;
  return cells.map((c) =>
    set
      .map(({ i, long, right }) => {
        const s = fit(c[i] ?? "", long);
        return right ? s.padStart(long) : s.padEnd(long);
      })
      .join("  "),
  );
}
let whole = "",
  shown;
/** Writes what came out into the panel: a table in columns, all the rest line by line. Again when the panel has another width. */
function lay(always) {
  if (!shown) return [];
  const out = $("#out"),
    style = getComputedStyle(out);
  pen.font = `${style.fontSize} "Commit Mono"`;
  const room = Math.floor((out.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / pen.measureText("0").width),
    lines = [],
    source = shown.split("\n");
  if (room === lay.room && !always) return [];
  lay.room = room;
  for (let i = 0; i < source.length && lines.length < 160; i++) {
    if (!/^\|.*\|\s*$/.test(source[i])) {
      const l = bare(source[i]);
      if (l) lines.push({ l });
      continue;
    }
    let to = i;
    while (to < source.length && /^\|/.test(source[to])) to++;
    columns(source.slice(i, Math.min(to, i + 60)), room).forEach((l, k) => lines.push({ l, row: true, head: !k }));
    i = to - 1;
  }
  out.innerHTML = lines
    .map(({ l, row, head }) => {
      if (head) return `<i>${escaped(l)}</i>`;
      const [, hot, rest] = HOT.exec(l);
      return (hot ? `<b>${escaped(hot)}</b>` : "") + (row ? escaped(rest) : escaped(rest).replace(NUMBER, "<em>$&</em>"));
    })
    .join("\n");
  $("#more").hidden = out.scrollHeight < out.clientHeight + 24;
  return lines;
}
function show(r, e) {
  const text = r.text,
    from = Math.max(0, e.raw ? e.raw(r.raw) : r.raw.indexOf("<body")),
    at = Math.max(0, e.out ? e.out(text) : 0),
    part = text.slice(at, at + 60_000);
  const clean = (s) =>
      s
        .replace(/[^\x20-\x7e\n]/g, (c) => (r.packed ? "·" : c))
        .replace(/[ \t]+/g, " ")
        .replace(/\s*\n\s*/g, "\n"),
    raw = made("span");
  raw.append(
    made("span", {
      textContent: `${clean(r.raw.slice(Math.max(0, from - 30_000), from))
        .slice(-5_000)
        .trim()}\n`,
      hidden: true,
    }),
    clean(r.raw.slice(from, from + 16_000)).slice(0, 7_000),
  );
  $("#in-says").textContent = `${e.says}, ${kb(r.size)}`;
  $("#in").replaceChildren(raw);
  $("#out-says").textContent = `${r.pdf ? `text of ${r.pages} pages` : "Markdown"}, ${kb(new Blob([text]).size)}`;
  shown = part.length < 60_000 ? part : part.slice(0, part.lastIndexOf("\n")); // (no line that is cut in two)
  const lines = lay(true);
  $("#out").scrollTop = 0;
  $("#ms").textContent = `${r.ms < 10 ? r.ms.toFixed(1) : Math.round(r.ms)} ms`;
  $("#ms-says").textContent = `one core, best of three. Nothing was sent.${e.more ? `\n${e.more}` : ""}`;
  const rows = lines
    .filter((x) => !x.head)
    .map(({ l }) =>
      l
        .replace(/[^\x20-\x7e]/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((l) => l.length > 24 && /\d/.test(l))
    .map((l) => {
      let hot = 0;
      return `${l.slice(0, 110).replace(NUMBER, (m) => (hot++ === 0 && m.length > 1 ? `~${m}~` : m))}     `;
    });
  if (rows.length > 3) freeze("cut", rows);
  held = false;
  whole = text;
  if (id() === "cut") through();
}
again = lay;
if (matchMedia("(pointer: coarse)").matches) $("#more").textContent = "Tap to scroll";
const tabs = $("#tabs"),
  buttons = [...EXAMPLES, { name: "Your file", own: true }].map((e) => {
    const b = made("button", { type: "button", textContent: e.name });
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => (e.own ? $("#file").click() : open(e, b)));
    tabs.append(b);
    return b;
  });
async function open(e, b, bytes) {
  for (const x of buttons) x.setAttribute("aria-pressed", x === b);
  try {
    bytes ??= await get(e.file);
    const size = bytes.byteLength;
    show({ ...(await reader({ bytes, name: e.name, url: e.url }, [bytes])), size }, e);
  } catch (why) {
    // (nothing of the last file stays standing under the name of this one)
    for (const s of ["#in", "#out", "#in-says", "#out-says"]) $(s).textContent = "";
    $("#more").hidden = true;
    whole = "";
    $("#ms").textContent = "No.";
    $("#ms-says").textContent =
      `${e.name} could not be read: ${why.message}. A PDF with text in it, an Office file or a saved web page will do.`;
  }
}
const own = async (f) => {
  if (f) {
    $("#cut").scrollIntoView();
    await open({ name: f.name, says: f.name }, buttons.at(-1), await f.arrayBuffer());
  }
};
$("#file").addEventListener("change", (e) => {
  own(e.target.files[0]);
  e.target.value = "";
});
let over = 0;
addEventListener("dragenter", (e) => {
  if (e.dataTransfer?.types.includes("Files")) {
    over++;
    $("#drop").hidden = false;
  }
});
addEventListener("dragleave", () => {
  if (over && !--over) $("#drop").hidden = true;
});
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => {
  e.preventDefault();
  over = 0;
  $("#drop").hidden = true;
  own(e.dataTransfer.files[0]);
});
for (const b of all("[data-copy]"))
  b.addEventListener("click", async () => {
    const said = b.querySelector(".said");
    try {
      await navigator.clipboard.writeText(b.dataset.copy || whole);
      said.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(b.querySelector("code") ?? $("#out"));
      said.textContent = "Marked";
    }
    setTimeout(() => (said.textContent = "Copy"), 1600);
  });

window.cold = {
  picture,
  get frames() {
    return picture?.frames;
  },
};
gather();
await open(EXAMPLES[1], buttons[1]);
if (!navigator.connection?.saveData) await run(2000); // (while the blade is still on its way: the first number comes with the first cut)
