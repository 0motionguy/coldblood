// The page looked at: pictures of its screens in several sizes, a hand on the blade, and the longest wait between two pictures on the way down.
//   npm i --no-save playwright-core && node site/build.mjs && node site/look.mjs run|sizes|phone|mouse|walk      pictures go to shots/
// A Chrome without a window on this computer, the page out of site/out with the headers it has in public.
import { mkdirSync, readFileSync } from "node:fs";
import http from "node:http";
import { extname } from "node:path";
import { chromium } from "playwright-core";

const what = process.argv[2] ?? "run",
  out = new URL("./out/", import.meta.url),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".pdf": "application/pdf",
  ".woff2": "font/woff2",
  ".jpg": "image/jpeg",
};
const headers = Object.fromEntries(
  readFileSync(new URL("_headers", out), "utf8")
    .split("\n")
    .slice(1)
    .filter(Boolean)
    .map((l) =>
      l
        .trim()
        .split(/: (.*)/s)
        .slice(0, 2),
    ),
);
const server = http.createServer((q, r) => {
  const path = new URL(q.url, "http://x").pathname.replace(/\/$/, "/index.html").replaceAll("..", "");
  try {
    r.writeHead(200, { ...headers, "content-type": TYPES[extname(path)] ?? "text/plain", "cache-control": "no-store" }).end(
      readFileSync(new URL(`.${path}`, out)),
    );
  } catch {
    r.writeHead(404).end();
  }
});
await new Promise((yes) => server.listen(0, "127.0.0.1", yes));
const SITE = `http://127.0.0.1:${server.address().port}/`,
  b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])],
  });
mkdirSync("shots", { recursive: true });
const shot = (p, name) => p.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 88 }),
  to = (p, id) => p.evaluate((i) => document.getElementById(i)?.scrollIntoView({ behavior: "instant" }), id),
  has = (p, id) => p.evaluate((i) => !!document.getElementById(i), id);
async function page(width, height, more = {}) {
  const p = await (await b.newContext({ viewport: { width, height }, ...more })).newPage();
  p.said = [];
  p.on("pageerror", (e) => p.said.push(`ERROR ${e.message} ${String(e.stack).split("\n")[1] ?? ""}`));
  p.on("console", (m) => /error|warning/.test(m.type()) && p.said.push(m.text().slice(0, 300)));
  await p.goto(SITE, { waitUntil: "load" });
  await p.waitForFunction(() => window.cold?.picture, null, { timeout: 20_000 }).catch(() => p.said.push("no picture after twenty seconds"));
  return p;
}
const facts = (p) =>
  p.evaluate(() => {
    const q = (s) => document.querySelector(s),
      x = window.cold?.picture,
      lanes = [...document.querySelectorAll("#ops .beats")].map((e) => e.getBoundingClientRect());
    return [
      `clock ${q("#beat")?.textContent} ${q("#beat-says")?.textContent}`,
      q("#came-who")?.textContent,
      x && lanes.length ? `blade at ${[lanes[0], lanes.at(-1)].map((e) => Math.round(x.bladeAt(e.top + e.height / 2))).join(" to ")}` : "",
      lanes.length ? `lanes ${[lanes[0], lanes.at(-1)].map((e) => [e.left, e.top, e.width, e.height].map(Math.round).join("/")).join(" ... ")}` : "",
      `easy ${x?.easy}`,
    ].join(" | ");
  });
const gpu = async () => {
  const p = await page(300, 200),
    name = await p.evaluate(() => {
      const g = document.createElement("canvas").getContext("webgl2"),
        d = g?.getExtension("WEBGL_debug_renderer_info");
      return g ? g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER) : "none";
    });
  await p.context().close();
  return name;
};
console.log("graphics:", await gpu());
try {
  if (what === "run") {
    const p = await page(1440, 900);
    await wait(4_000);
    await p.mouse.move(700, 430);
    const first = (await has(p, "hands")) ? "hands" : "race";
    await to(p, first);
    const from = Date.now();
    for (const [i, ms] of [700, 1_800, 3_000, 4_300, 5_600, 7_000, 9_500].entries()) {
      await wait(Math.max(0, ms - (Date.now() - from)));
      await shot(p, `run-${i}`);
      console.log(i, await facts(p));
    }
    for (const id of ["speed", "race"]) {
      await to(p, id);
      await wait(4_000);
      await shot(p, `run-${id}`);
    }
    console.log("said:", p.said.join(" | ") || "nothing");
  }
  if (what === "sizes")
    for (const [w, h] of [
      [1280, 720],
      [1366, 768],
      [1440, 900],
      [1920, 1080],
    ]) {
      const p = await page(w, h);
      await wait(3_000);
      for (const [id, ms] of [
        ["hands", 9_500],
        ["speed", 3_200],
        ["race", 4_000],
      ]) {
        if (!(await has(p, id))) continue;
        await to(p, id);
        await wait(ms);
        await shot(p, `${w}-${id}`);
      }
      console.log(
        `${w}x${h}`,
        await p.evaluate(() => [...document.querySelectorAll("main > section")].map((s) => `${s.id} ${(s.offsetHeight / innerHeight).toFixed(2)}`).join(", ")),
        "|",
        await facts(p),
        "|",
        p.said.join(" | ") || "nothing said",
      );
      await p.context().close();
    }
  if (what === "phone") {
    const p = await page(390, 844, { deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await wait(3_000);
    for (const id of ["hands", "speed", "race"]) {
      if (!(await has(p, id))) continue;
      await to(p, id);
      await wait(id === "hands" ? 3_000 : 3_600);
      await shot(p, `phone-${id}-1`);
      const high = await p.evaluate((i) => document.getElementById(i).offsetHeight, id);
      for (let n = 2, y = 620; y < high - 300; y += 620, n++) {
        await p.evaluate(() => scrollBy({ top: 620, behavior: "instant" }));
        await wait(1_400);
        await shot(p, `phone-${id}-${n}`);
      }
    }
    console.log(
      "phone",
      await p.evaluate(
        () =>
          `${document.documentElement.scrollWidth} wide, beside the window: ${[...document.querySelectorAll("main #hands *, main #speed *, main #race *, main #cold *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".tabs, .cores, .unseen, svg") && getComputedStyle(e).position !== "absolute").map((e) => `${e.tagName}.${e.className}`).slice(0, 6).join(" ") || "nothing"}, ${[...document.querySelectorAll("main > section")].map((s) => `${s.id} ${(s.offsetHeight / innerHeight).toFixed(2)}`).join(", ")}`,
      ),
      p.said.join(" | ") || "nothing said",
    );
  }
  if (what === "mouse") {
    const p = await page(1440, 900);
    await wait(3_500);
    if (!(await has(p, "hands"))) {
      // (without that screen: the hand over the race when all are home)
      await to(p, "race");
      await wait(11_000);
      const r = await p.evaluate(() => {
        const e = document.querySelector("#field").getBoundingClientRect();
        return [e.left, e.top, e.width, e.height];
      });
      for (const [i, [x, y]] of [
        [0.4, 0.04],
        [0.62, 0.45],
        [0.5, 0.9],
      ].entries()) {
        await p.mouse.move(r[0] + r[2] * x, r[1] + r[3] * y, { steps: 14 });
        await wait(900);
        await shot(p, `race-${i}`);
      }
      for (const id of ["top", "crawl", "cut", "autopsy", "cold"]) {
        await p.mouse.move(700, 300);
        await to(p, id);
        await wait(5_000);
        await shot(p, id);
      }
      console.log("said:", p.said.join(" | ") || "nothing");
      process.exitCode = 0;
      await b.close();
      server.close();
      process.exit(0);
    }
    await to(p, "hands");
    await wait(9_500);
    const r = await p.evaluate(() => {
      const e = document.querySelector("#ops").getBoundingClientRect();
      return [e.left, e.top, e.width, e.height];
    });
    for (const [i, [x, y]] of [
      [0.35, 0.3],
      [0.5, 0.55],
      [0.62, 0.9],
    ].entries()) {
      await p.mouse.move(r[0] + r[2] * x, r[1] + r[3] * y, { steps: 14 });
      await wait(900);
      await shot(p, `hand-${i}`);
      console.log("hand", i, await facts(p));
    }
    await p.mouse.move(700, 60, { steps: 10 });
    await wait(1_300);
    await shot(p, "hand-out");
    console.log("out", await facts(p));
    await p.click("#jobs button:nth-of-type(5)");
    await wait(2_600);
    await shot(p, "task-run");
    await wait(8_000);
    await shot(p, "task-end");
    console.log("task", await facts(p));
    await p.focus("#beat-at");
    for (let i = 0; i < 6; i++) await p.keyboard.press("PageUp");
    await wait(700);
    await shot(p, "keys");
    console.log("keys", await facts(p), "| said:", p.said.join(" | ") || "nothing");
  }
  if (what === "film") {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: "shots", size: { width: 1440, height: 900 } } }),
      p = await c.newPage();
    await p.goto(SITE, { waitUntil: "load" });
    await p.waitForFunction(() => window.cold?.picture, null, { timeout: 20_000 });
    await wait(3_000);
    await to(p, "speed");
    await wait(5_000);
    await p.mouse.move(900, 300);
    await p.mouse.wheel(0, 900);
    await wait(13_000);
    await p.mouse.move(760, 330, { steps: 20 });
    await wait(1_500);
    await p.mouse.move(980, 560, { steps: 30 });
    await wait(2_500);
    await c.close();
    console.log("film", await p.video().path());
  }
  if (what === "walk")
    for (let turn = 0; turn < 3; turn++) {
      const p = await page(1440, 900);
      await wait(3_500);
      await p.mouse.move(420, 420, { steps: 12 });
      await wait(600);
      await p.evaluate(() => {
        window.waits = [];
        let last = performance.now();
        const f = (t) => {
          window.waits.push([t, t - last]);
          last = t;
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
      const said = [];
      for (const id of await p.evaluate(() => [...document.querySelectorAll("main > section")].slice(1).map((s) => s.id))) {
        const t0 = await p.evaluate(() => performance.now());
        await p.mouse.wheel(0, 900);
        await wait(3_200);
        said.push(
          await p.evaluate(
            ([t0, id]) => {
              const all = window.waits.filter(([t]) => t > t0),
                [at, worst] = all.reduce((a, x) => (x[1] > a[1] ? x : a), [0, 0]);
              return `${id} ${Math.round(worst)} ms after ${((at - t0) / 1000).toFixed(1)} s, ${Math.round((1000 * all.length) / (all.at(-1)[0] - t0))} a second`;
            },
            [t0, id],
          ),
        );
      }
      console.log(said.join(" | "));
      await p.context().close();
    }
} finally {
  await b.close();
  server.close();
}
