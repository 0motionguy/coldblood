// The browser on this computer, played by a stand-in (stand-in.mjs): one that works, one that never answers, one that does not start; and that no profile of it stays behind.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { read } from "../src/read.ts";
import { closeChrome, findChrome, render } from "../src/chrome.ts";

const box = mkdtempSync(join(tmpdir(), "stand-in-"));
let site: http.Server,
  at = "";
before(async () => {
  site = http
    .createServer(
      (_, res) =>
        void res
          .writeHead(200, { "content-type": "text/html" })
          .end(
            '<!doctype html><html><head><title>App</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>',
          ),
    )
    .listen(0, "127.0.0.1");
  await new Promise((r) => site.once("listening", r));
  at = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});
after(() => {
  site.closeAllConnections();
  site.close();
  rmSync(box, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});
/** The agent server with a stand-in for its browser and a folder for temporary things of its own. */
function server(how: string) {
  const temp = mkdtempSync(join(box, "temp-")),
    log = join(box, `${how}-${Math.random()}.log`);
  const p = spawn(process.execPath, ["--no-warnings", "--import", "./test/stand-in.mjs", "src/cli.ts", "mcp", "--private"], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, TMPDIR: temp, TMP: temp, TEMP: temp, STAND_IN: how, STAND_IN_LOG: log, COLDBLOOD_CHROME: process.execPath },
    }),
    waiting = new Map<number, (m: any) => void>();
  let rest = "",
    said = "",
    last = 0;
  p.stderr.setEncoding("utf8").on("data", (d: string) => (said += d));
  p.stdout.setEncoding("utf8").on("data", (d: string) => {
    const all = (rest + d).split("\n");
    rest = all.pop()!;
    for (const m of all.map((l) => JSON.parse(l))) waiting.get(m.id)?.(m);
  });
  const ask = (path: string) =>
    new Promise<string>((done) => {
      const id = ++last;
      waiting.set(id, (m) => done(m.result.content[0].text));
      p.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "read_page", arguments: { url: at + path } } })}\n`,
      );
    });
  return {
    p,
    ask,
    log,
    ended: new Promise<number | null>((r) => p.on("close", r)),
    /** (node-compile-cache is Node's own) */ left: () => readdirSync(temp).filter((f) => f !== "node-compile-cache"),
    temp,
    starts: () =>
      existsSync(log)
        ? readFileSync(log, "utf8")
            .split("\n")
            .filter((l) => l === "started").length
        : 0,
    said: () => said,
  };
}

test("a page made by its scripts is read in the browser, and the profile is gone when the agent is", { timeout: 30_000 }, async () => {
  const s = server(""),
    old = Date.now() / 1000 - 3600,
    dead = spawnSync(process.execPath, ["-e", ""]).pid;
  for (const name of [`coldblood-${dead}-old`, `coldblood-${process.pid}-old`, "coldblood-notes", "other"]) {
    mkdirSync(join(s.temp, name));
    utimesSync(join(s.temp, name), old, old);
  }
  mkdirSync(join(s.temp, `coldblood-${dead}-fresh`));
  assert.match(await s.ask("/a"), /Words that a script has written/);
  assert.ok(
    s.left().some((f) => f.startsWith(`coldblood-${s.p.pid}-`)),
    "while it runs its profile is there",
  );
  await s.ask("/b");
  s.p.stdin.end();
  assert.equal(await s.ended, 0, s.said());
  assert.deepEqual(
    s.left().sort(),
    [`coldblood-${dead}-fresh`, `coldblood-${process.pid}-old`, "coldblood-notes", "other"].sort(),
    "what a program that was killed has left is swept away, and nothing else",
  );
  assert.equal(s.starts(), 1);
});

test("the first visit keeps its status and waits for data even when the text stays the same length", {
  skip: !findChrome() && "no browser here",
  timeout: 45_000,
}, async () => {
  let visits = 0;
  const own = http.createServer((req, res) => {
    res.setHeader("cache-control", "no-store");
    if (req.url === "/news") return void setTimeout(() => res.end("News arrived"), 1_100);
    if (req.url !== "/") return void res.end();
    res.setHeader("content-type", "text/html");
    if (++visits === 2) return void res.writeHead(503).end("<main>Come back later</main>");
    res.end(`<!doctype html><main>More to come</main><script>
      fetch("/news").then(r => r.text()).then(t => setTimeout(() => document.querySelector("main").innerText = t, 120));
    </script>`);
  });
  await new Promise<void>((done) => own.listen(0, "127.0.0.1", done));
  try {
    const url = new URL(`http://127.0.0.1:${(own.address() as AddressInfo).port}/`),
      first = await render(url, { private: true, opened: {}, twice: true });
    assert.equal(visits, 2);
    assert.equal(first.status, 200);
    assert.match(first.html, /<main>News arrived<\/main>/);
  } finally {
    await closeChrome();
    own.closeAllConnections();
    own.close();
  }
});

test("calling off one browser read leaves the other page open", { skip: !findChrome() && "no browser here", timeout: 45_000 }, async () => {
  const stop = new AbortController();
  const own = http.createServer((req, res) => {
    if (req.url === "/data") {
      stop.abort();
      return;
    }
    res.setHeader("content-type", "text/html");
    if (req.url === "/waiting") res.end('<main>Waiting</main><script>fetch("/data")</script>');
    else res.end("<main>Still here</main>");
  });
  await new Promise<void>((done) => own.listen(0, "127.0.0.1", done));
  try {
    const base = `http://127.0.0.1:${(own.address() as AddressInfo).port}`,
      [other] = await Promise.all([
        render(new URL(base), { private: true }),
        assert.rejects(read(base + "/waiting", { browser: "always", private: true, signal: stop.signal }), /called off/),
      ]);
    assert.match(other.html, /Still here/);
  } finally {
    await closeChrome();
    own.closeAllConnections();
    own.close();
  }
});

test("a cold start leaves a measured visit time to settle, while a normal read keeps its deadline", () => {
  for (const measure of [false, true]) {
    const log = join(box, `cold-${measure}.log`),
      script = `
        import { closeChrome, render } from "./src/chrome.ts";
        try {
          await render(new URL("https://page.example/"), { private: true, timeoutMs: 15_000, opened: ${measure ? "{}" : "undefined"} });
        } finally { await closeChrome(); }
      `,
      r = spawnSync(process.execPath, ["--import", "./test/stand-in.mjs", "--input-type=module", "-e", script], {
        encoding: "utf8",
        timeout: 30_000,
        env: { ...process.env, STAND_IN: "cold", STAND_IN_LOG: log, COLDBLOOD_CHROME: process.execPath },
      });
    assert.equal(r.status, 0, r.stderr);
    const calls = readFileSync(log, "utf8");
    assert.equal(calls.match(/^wait (\d+)/m)?.[1], measure ? "20000" : "15000");
    assert.equal(calls.includes("checked"), measure);
  }
});

test("a stalled start is replaced once and the next page shares the working browser", { timeout: 30_000 }, async () => {
  const s = server("stalled");
  try {
    assert.match(await s.ask("/a"), /Words that a script has written/);
    assert.match(await s.ask("/b"), /Words that a script has written/);
    assert.equal(s.starts(), 2);
    assert.equal(s.left().length, 1);
  } finally {
    s.p.stdin.end();
    assert.equal(await s.ended, 0, s.said());
    assert.deepEqual(s.left(), []);
  }
});

test(
  "a browser that never answers, and one that does not start: the page is told as it came, and says why, and it is not tried with every page",
  { timeout: 30_000 },
  async () => {
    for (const how of ["silent", "broken"]) {
      const s = server(how);
      try {
        for (const path of ["/a", "/b"]) {
          assert.match(
            await s.ask(path),
            /made by its scripts, and the browser could not show them: the browser on this computer does not start for this program/,
            how,
          );
          assert.equal(s.starts(), how === "silent" ? 2 : 1, how);
          assert.deepEqual(s.left(), [], `${how}: nothing is kept of it`);
        }
      } finally {
        s.p.stdin.end();
        assert.equal(await s.ended, 0, s.said());
        assert.deepEqual(s.left(), [], how);
      }
    }
  },
);

test(
  "an agent that dies in the middle of a question: the server ends without a fault and leaves nothing",
  { timeout: 30_000 },
  async () => {
    const s = server("");
    await s.ask("/a");
    void s.ask("/b");
    s.p.stdout.destroy();
    s.p.stdin.destroy();
    assert.equal(await s.ended, 0, s.said());
    assert.deepEqual([s.left(), s.said()], [[], ""]);
  },
);

test("a browser that does not end, not even when it is killed, keeps nobody waiting", { timeout: 150_000 }, async () => {
  for (const count of [1, 4, 6, 4]) await Promise.all(Array.from({length:count},async(_,i)=>{
    const s = server("stays");
    const body=await s.ask("/a");
    const t=Date.now(), events: Record<string,number> = {};
    for(const [key, stream] of [["in",s.p.stdin],["out",s.p.stdout],["err",s.p.stderr]] as const){
      for(const event of ["finish","close","end"]) stream.once(event,()=>{events[key+event]=Date.now()-t});
    }
    s.p.once("exit",()=>{events.exit=Date.now()-t});
    s.p.stdin.end();
    const code=await s.ended;
    const ms=Date.now()-t;
    const lines=readFileSync(s.log,"utf8").split("\n").filter(l=>/^\d+ /.test(l)).map(l=>(Number(l.split(" ")[0])-t)+" "+l.slice(l.indexOf(" ")+1));
    console.log("SHUT",JSON.stringify({i,count,code,ms,ok:body.includes("Words that a script"),events,lines}));
    assert.equal(code,0,s.said());
  }));
});

test(
  "ended by a signal: the browser and its profile go first",
  { timeout: 30_000, skip: process.platform === "win32" && "Windows has no such signals" },
  async () => {
    const s = server("");
    await s.ask("/a");
    s.p.kill("SIGTERM");
    assert.equal(await s.ended, 143);
    assert.deepEqual(s.left(), []);
  },
);

test(
  "the browser asks through the gate, also for what looks like this computer, unless private addresses are allowed",
  { timeout: 30_000 },
  () => {
    for (const [more, wanted] of [
      [[], /^box {"proxyServer":"http:\/\/127\.0\.0\.1:\d+","proxyBypassList":"<-loopback>"}$/m],
      [["--private"], /^box {}$/m],
    ] as const) {
      const log = join(box, `gate-${Math.random()}.log`),
        r = spawnSync(
          process.execPath,
          ["--no-warnings", "--import", "./test/stand-in.mjs", "src/cli.ts", "http://93.184.215.14/", "--browser", ...more],
          { encoding: "utf8", env: { ...process.env, STAND_IN: "", STAND_IN_LOG: log, COLDBLOOD_CHROME: process.execPath } },
        );
      assert.match(r.stdout, /Words that a script has written/, r.stderr);
      assert.match(readFileSync(log, "utf8"), wanted);
    }
  },
);
