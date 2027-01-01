// A stand-in for Chrome, for tests: speaks as much of its language over the two pipes as src/chrome.ts uses and writes a file into its profile as Chrome does.
//   node --import ./test/stand-in.mjs src/cli.ts ...   the program under test starts this file whenever it would start a browser
//   STAND_IN=silent    it is there and never answers
//   STAND_IN=stalled   only the first start is silent
//   STAND_IN=cold      starting the browser advances the clock by twenty seconds
//   STAND_IN=broken    it ends as soon as it is started
//   STAND_IN=stays     it does not end, neither when it is asked nor when it is killed, for ten seconds
//   STAND_IN_LOG=...   a file that gets a line with every start, and one with what a page's box is opened with
import cp from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { Socket } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const how = process.env.STAND_IN,
  log = process.env.STAND_IN_LOG,
  folder = process.argv.find((a) => a.startsWith("--user-data-dir="))?.slice(16);
if (process.argv[2] !== "as-browser") {
  const spawn = cp.spawn,
    wait = globalThis.setTimeout;
  cp.spawn = (program, args = [], options) => {
    if (!args.includes("--remote-debugging-pipe")) return spawn(program, args, options);
    const child = spawn(
      process.execPath,
      [fileURLToPath(import.meta.url), "as-browser", ...args.filter((a) => a.startsWith("--user-data-dir="))],
      options,
    );
    if (how === "stays") {
      const note=k=>appendFileSync(log,Date.now()+" "+k+" "+process.getActiveResourcesInfo().join(",")+"\n");
      child.kill=()=>{note("kill");return true};
      const unref=child.unref.bind(child);
      child.unref=()=>{note("unref");unref();setImmediate(()=>note("disposed")).unref()};
      child.once("exit",()=>note("browser-exit"));
      process.once("beforeExit",()=>note("beforeExit"));
      process.once("exit",()=>note("exit"));
      process.stdin.once("end",()=>note("read-end"));
      process.stdin.once("close",()=>note("read-close"));
      setInterval(()=>note("still"),2000).unref();
    }
    return child;
  };
  syncBuiltinESMExports();
  if (how === "cold") {
    const now = performance.now.bind(performance);
    Object.defineProperty(performance, "now", { value: () => now() + (existsSync(log) ? 20_000 : 0) });
    globalThis.setTimeout = (f, ms, ...a) => {
      if (ms >= 10_000) appendFileSync(log, `wait ${ms}\n`);
      return wait(f, ms, ...a);
    };
  }
  // Shorten only a silent handshake, once the child has actually started, even on a busy runner.
  if (how === "silent" || how === "stalled") {
    let starts = 0;
    globalThis.setTimeout = (f, ms, ...a) => {
      if (ms !== (starts ? 5_000 : 15_000) || (how === "stalled" && starts)) return wait(f, ms, ...a);
      const wanted = ++starts,
        end = performance.now() + ms,
        timer = wait(() => {
          if (performance.now() < end && (!existsSync(log) || readFileSync(log, "utf8").split("started\n").length <= wanted))
            timer.refresh();
          else f(...a);
        }, 50);
      return timer;
    };
  }
} else {
  const silent = how === "silent" || (how === "stalled" && !existsSync(log));
  writeFileSync(join(folder, "Local State"), "{}");
  if (log) appendFileSync(log, "started\n");
  if (how === "broken") process.exit(1);
  const from = new Socket({ fd: 3, readable: true, writable: false }),
    to = new Socket({ fd: 4, readable: false, writable: true });
  if (how === "stays") setTimeout(() => process.exit(0), 10_000);
  for (const what of ["close", "end", "error"]) from.on(what, () => how === "stays" || process.exit(0));
  to.on("error", () => process.exit(0));
  const say = (m) => to.write(`${JSON.stringify(m)}\0`);
  let rest = "",
    url = "about:blank";
  from.setEncoding("utf8").on("data", (d) => {
    const all = (rest + d).split("\0");
    rest = all.pop();
    if (silent) return;
    for (const one of all) {
      const { id, method, params, sessionId } = JSON.parse(one),
        back = (result = {}) => say({ id, result, ...(sessionId && { sessionId }) });
      if (how === "cold" && method === "Runtime.evaluate" && params.expression.includes("innerText.length"))
        appendFileSync(log, "checked\n");
      if (method === "Target.createBrowserContext") {
        if (process.env.STAND_IN_LOG) appendFileSync(process.env.STAND_IN_LOG, `box ${JSON.stringify(params)}\n`);
        back({ browserContextId: "c" });
      } else if (method === "Target.createTarget") back({ targetId: "t" });
      else if (method === "Target.attachToTarget") back({ sessionId: "s" });
      else if (method === "Browser.getVersion") back({ userAgent: "HeadlessChrome" });
      else if (method === "Page.navigate") {
        url = params.url;
        back({ frameId: "t" });
        say({ method: "Network.responseReceived", params: { type: "Document", frameId: "t", response: { status: 200 } }, sessionId });
        say({ method: "Page.loadEventFired", params: {}, sessionId });
      } else if (method === "Runtime.evaluate")
        back({
          result: {
            value: /innerText\.length/.test(params.expression)
              ? [900, 1]
              : [
                  url,
                  `<html><head><title>App</title></head><body><main><h1>App</h1><p>${"Words that a script has written into this page. ".repeat(20)}</p></main></body></html>`,
                ],
          },
        });
      else if (method === "Browser.close" && how !== "stays") {
        back();
        setTimeout(() => process.exit(0), 100);
      } else back();
    }
  });
}
