// Steady hands: ten tasks told in words, each done by several browsers, as they were measured. A lane is a vein: flat while the model thinks, a beat where the browser did something. The blade
// is the hand of the clock: left of it is what has happened. Whoever has the right answer freezes; what was not right stays red. Then the blade belongs to the visitor: wherever it is held, every
// lane says what it was doing at that second.
const FAST = 4, // (so many times true speed, until ours is home)
  AWAY = 0.26; // (how much of a vein is seen of what is still to come)

/** A cut line of text that fits into `room`, in the font of `g`. */
function fitted(g, text, room) {
  if (g.measureText(text).width <= room) return text;
  let n = Math.floor((text.length * room) / g.measureText(text).width);
  while (n > 3 && g.measureText(`${text.slice(0, n).trimEnd()}…`).width > room) n--;
  return n > 6 ? `${text.slice(0, n).trimEnd()}…` : "";
}
/** The steps of a run: when each began, how long it took, and what it was. Of a cloud only their number is known: they stand evenly, and the page says so. */
function stepsOf({ did, took }) {
  if (Array.isArray(did)) return did;
  return Array.from({ length: did }, (_, i) => [(took * (i + 0.5)) / did, 0, `step ${i + 1} of ${did}`]);
}

/**
 * `data`: hands.json. `root`: the section. `inks`: the colours of the page. `quiet`: whether nothing may move. `say`: writes a text where it has changed.
 */
export function hands({ data, root, inks, quiet, say }) {
  const $ = (s) => root.querySelector(s),
    canvas = $("#pulse"),
    g = canvas.getContext("2d", { willReadFrequently: true }), // (drawn by the processor, like the lanes of the speed screen: no program for the graphics card on the way in)
    cells = [...root.querySelectorAll("[data-hand]")],
    tabs = [...root.querySelectorAll("#jobs button")],
    clock = $("#beat"),
    pacing = $("#beat-says"),
    came = $(".came"),
    end = "seconds until all are home";
  let task = data.tasks[0],
    runs = [],
    span = 1,
    boxes = [],
    lines,
    wide = 0,
    high = 0;
  const race = { state: "waits", from: 0, clock: 0, home: [] }; // waits, runs, done
  let held, // (the second at which the visitor holds the blade)
    fresh = true; // (something has changed since the last picture)
  const at = (lane, t) => {
    const [a, b] = boxes[lane] ?? [0, 1];
    return a + ((b - a) * t) / span;
  };

  /** Another task: everybody back to the start. */
  function choose(id) {
    task = data.tasks.find((t) => t.id === id) ?? data.tasks[0];
    runs = data.hands.map((h) => {
      const r = h.runs[task.id];
      return { ...r, steps: stepsOf(r), name: h.name };
    });
    const longest = Math.max(...runs.map((r) => r.took)),
      step = [2, 5, 10, 20, 50, 100].find((s) => longest / s <= 7) ?? 200;
    span = longest * 1.02;
    Object.assign(race, { step, longest });
    for (const b of tabs) b.setAttribute("aria-pressed", String(b.value === task.id));
    const words = task.task.includes('"') ? `'${task.task}'` : `"${task.task}"`;
    say($("#order"), `coldblood do ${task.site} ${words}`);
    $("#order").closest("[data-copy]").dataset.copy = `npx coldblood do ${task.url} ${words}`;
    cells.forEach((c, i) => {
      // (what the picture says, for whoever does not see it)
      c.querySelector("ol").replaceChildren(
        ...runs[i].steps.map(([when, , what]) =>
          Object.assign(document.createElement("li"), { textContent: `${when.toFixed(1)} s: ${what}` }),
        ),
      );
    });
    Object.assign(race, { state: quiet() ? "done" : "waits", clock: quiet() ? span : 0, home: quiet() ? runs.map(() => 1) : [], from: 0 });
    held = undefined;
    answer(0);
    fresh = true;
    draw(0);
  }
  /** What came out, of the lane that is looked at. */
  let asked = -1;
  function answer(lane) {
    if (asked === lane + data.tasks.indexOf(task) * 100) return;
    asked = lane + data.tasks.indexOf(task) * 100;
    const r = runs[lane];
    say($("#came-who"), `${r.name}\n${r.right ? "right" : "not right"} after ${r.took.toFixed(1)} s`);
    say($("#came"), r.answer ?? "no answer");
    $("#came").classList.toggle("lost", !r.right);
  }

  /** Where the lanes stand. `start` and `end`: where the blade crosses a height when the clock is at nothing and at its end, or nothing where there is no blade. */
  function measure(start, end) {
    const box = canvas.parentElement,
      dots = Math.min(2, devicePixelRatio);
    wide = box.clientWidth;
    high = box.clientHeight;
    if (canvas.width !== Math.round(wide * dots) || canvas.height !== Math.round(high * dots))
      Object.assign(canvas, { width: Math.round(wide * dots), height: Math.round(high * dots) });
    g.setTransform(dots, 0, 0, dots, 0, 0);
    lines = start && end ? [start, end] : undefined;
    const own = canvas.getBoundingClientRect();
    boxes = cells.map((c) => {
      const r = c.getBoundingClientRect(),
        y = r.top - own.top + r.height / 2,
        left = r.left - own.left,
        right = left + r.width;
      return [...(lines ? lines.map((l) => l(y)) : [left + 2, right - 2]), y, r.height, right];
    });
    fresh = true;
    draw(0);
  }

  /** One vein, as far as `to`, in one colour. */
  function vein(lane, from, to, colour, thick = 2) {
    const [, , y, h] = boxes[lane],
      r = runs[lane],
      tall = h * 0.36,
      x = (t) => at(lane, t);
    if (to <= from) return;
    g.save();
    g.beginPath();
    g.rect(x(from) - (from ? 0 : 2), y - h, x(to) - x(from) + (from ? 0 : 2), h * 2);
    g.clip();
    g.strokeStyle = colour;
    g.lineJoin = "round";
    g.lineWidth = thick;
    g.beginPath();
    g.moveTo(x(0), y);
    let past = -9;
    for (const [when] of r.steps) {
      const c = x(when),
        k = Math.min(1, Math.max(0.35, (c - past) / 11)); // (beats that follow quickly are lower, or they would be one block)
      g.lineTo(c - 2.5 * k, y);
      g.lineTo(c - 0.5 * k, y - tall * k);
      g.lineTo(c + 2 * k, y + tall * 0.55 * k);
      g.lineTo(c + 4 * k, y);
      past = c;
    }
    g.lineTo(x(r.took), y);
    g.stroke();
    // (as long as the browser is at it, a page that loads for one, the vein is full)
    g.lineWidth = thick * 2.5;
    g.beginPath();
    for (const [when, ms] of r.steps)
      if (ms > 250) {
        g.moveTo(Math.min(x(when) + 4, x(when + ms / 1000)), y);
        g.lineTo(x(when + ms / 1000), y);
      }
    g.stroke();
    g.restore();
  }
  /** `behind`: something of the lane stands there. */
  function text(words, x, y, colour, align = "left", behind = align === "right") {
    g.textAlign = align;
    const w = g.measureText(words).width,
      tall = boxes[0][3] * 0.44,
      left = align === "left" ? x : x - w;
    if (behind || lines) {
      // (with soft ends: no box stands in the light of the blade)
      const veil = g.createLinearGradient(left - 10, 0, left + w + 22, 0),
        soft = 16 / (w + 32);
      veil.addColorStop(0, inks.clear);
      veil.addColorStop(soft / 2, inks.veil);
      veil.addColorStop(1 - soft, inks.veil);
      veil.addColorStop(1, inks.clear);
      g.fillStyle = veil;
      g.fillRect(left - 10, y - tall, w + 32, 2 * tall);
    }
    g.fillStyle = colour;
    g.fillText(words, x, y + 0.5);
  }

  function draw(passed) {
    if (!boxes.length || !runs.length) return;
    // (the blade comes a moment behind the clock, and no lane runs ahead of it)
    const t = held ?? (race.state === "runs" ? Math.max(0, Math.min(race.clock, race.blade)) : race.clock),
      over = race.state === "done";
    if (over && !fresh && race.home.every((x) => x >= 1)) return;
    fresh = false;
    g.clearRect(0, 0, wide, high);
    g.font = '400 14px "Commit Mono", Consolas, monospace';
    g.textBaseline = "middle";
    // the seconds
    const [, , first, h] = boxes[0],
      last = boxes.at(-1)[2];
    g.lineWidth = 1;
    for (let s = 0; s < span; s += race.step) {
      g.strokeStyle = inks.line;
      g.globalAlpha = 0.6;
      g.beginPath();
      g.moveTo(at(0, s), first - h * 0.5);
      g.lineTo(at(boxes.length - 1, s), last + h * 0.5);
      if (boxes.length > 1 && boxes[1][2] - first < h * 1.6) g.stroke(); // (on a phone the lanes stand apart, under their names)
      g.globalAlpha = 1;
      g.fillStyle = inks.thaw;
      g.textAlign = s ? "center" : "left";
      const x = at(0, s) + (lines ? lines[0](first - h * 0.5 - 11) - lines[0](first) : 0);
      if (x + 20 < boxes[0][4]) g.fillText(s ? `${s} s` : "0", x, first - h * 0.5 - 11);
    }
    runs.forEach((r, i) => {
      const [, , y, , right] = boxes[i],
        now = Math.min(t, r.took),
        x = at(i, now),
        done = t >= r.took;
      if (over) {
        g.globalAlpha = AWAY;
        vein(i, 0, r.took, r.right ? inks.thaw : inks.vein);
        g.globalAlpha = 1;
      }
      if (done) race.home[i] = Math.min(1, (race.home[i] ?? 0) + passed / 0.42);
      else if (!over) race.home[i] = 0;
      // the right answer freezes its vein, from the answer back to the beginning
      const ice = done && r.right ? 1 - (1 - (over && held !== undefined ? 1 : race.home[i])) ** 3 : 0,
        border = now * (1 - ice);
      vein(i, 0, border, inks.vein);
      vein(i, border, now, i ? inks.thaw : inks.ice, i ? 2 : 2.5);
      if (done) {
        const colour = r.right ? (i ? inks.thaw : inks.ice) : inks.vein;
        g.fillStyle = colour;
        g.fillRect(x - 1, y - h * 0.3, 2.5, h * 0.6);
        const words = `${r.took.toFixed(1)} s${r.right ? "" : ", not right"}`;
        if (x + 10 + g.measureText(words).width < right) text(words, x + 10, y, colour);
        else text(words, x - 10, y, colour, "right");
      } else if (t > 0) {
        if (!lines) {
          g.fillStyle = inks.ice; // (on a phone there is no blade: the clock has a hand of its own in each lane)
          g.fillRect(x - 0.75, y - h * 0.42, 1.5, h * 0.84);
        }
        let on = -1;
        while (on + 1 < r.steps.length && r.steps[on + 1][0] <= t) on++;
        const [when, ms, what] = r.steps[on] ?? [0, 0, "opens the page"],
          says = on < 0 || t < when + Math.max(ms / 1000, 0.9) ? what : "thinks",
          room = right - x - 12,
          short = fitted(g, says, room);
        if (short && (short === says || room > 190)) text(short, x + 12, y, says === "thinks" ? inks.thaw : inks.ice, "left", over);
        else text(fitted(g, says, x - at(i, 0) - 24), x - 12, y, says === "thinks" ? inks.thaw : inks.ice, "right");
      }
    });
    say(clock, Math.min(t, race.longest).toFixed(1));
    came.classList.toggle("waits", !over && t < runs[0].took); // (the answer stands there when it has come)
  }

  return {
    tabs,
    choose,
    measure,
    draw,
    get span() {
      return span;
    },
    get state() {
      return race.state;
    },
    get clock() {
      return held ?? race.clock;
    },
    /** Where the blade is, as a second of the race. */
    set blade(t) {
      race.blade = t;
    },
    /** Everybody to the start, and off. */
    start(now) {
      if (quiet()) return;
      Object.assign(race, { state: "runs", from: now + 380, clock: 0, blade: Infinity, home: [] });
      held = undefined;
      answer(0);
    },
    /** The same once more. */
    again() {
      if (!quiet()) choose(task.id);
    },
    /** To the end at once, for those who do not want movement. */
    finish() {
      if (race.state === "done") return;
      Object.assign(race, { state: "done", clock: span, home: runs.map(() => 1) });
      fresh = true;
    },
    /** The clock of the race: so many times true speed until ours is home and frozen, then ever faster until the slowest is. It says at any moment how fast. */
    run(now) {
      if (race.state !== "runs") return;
      const t = Math.max(0, (now - race.from) / 1000),
        slow = runs[0].took + 0.7 * FAST,
        last = Math.max(slow, race.longest) + 0.01,
        lasts = Math.min(3.6, (last - slow) / FAST),
        k = lasts > 0 ? Math.min(1, Math.max(0, (t - slow / FAST) / lasts)) : t * FAST >= slow ? 1 : 0,
        before = race.clock,
        first = Math.min(1, (lasts * FAST) / (last - slow || 1));
      race.clock = Math.min(last, k ? slow + (last - slow) * (first * k + (1 - first) * k * k * (3 - 2 * k)) : t * FAST);
      const speed = k && k < 1 ? ((last - slow) * (first + (1 - first) * 6 * k * (1 - k))) / lasts : FAST;
      say(pacing, k === 1 ? end : `seconds, ×${Math.round(Math.max(FAST, speed))} speed`);
      if (k === 1 && race.home.every((x) => x >= 1)) {
        race.state = "done";
        race.clock = span;
        fresh = true;
      }
      return race.clock - before;
    },
    /** The visitor holds the blade at a second, and looks at a lane; or lets go. */
    hold(t, lane) {
      if (race.state !== "done") return;
      const now = t === undefined ? undefined : Math.min(span, Math.max(0, t));
      if (now !== held) fresh = true;
      held = now;
      say(pacing, held === undefined ? end : "seconds, in your hand");
      answer(held !== undefined && lane !== undefined ? lane : 0);
    },
    /** The second at a place of the window, and the lane there. */
    read(x, y) {
      const own = canvas.getBoundingClientRect(),
        lane = boxes.reduce((best, b, i) => (Math.abs(b[2] - (y - own.top)) < Math.abs(boxes[best][2] - (y - own.top)) ? i : best), 0),
        [a, b] = boxes[lane];
      return [((x - own.left - a) / (b - a)) * span, lane];
    },
  };
}
