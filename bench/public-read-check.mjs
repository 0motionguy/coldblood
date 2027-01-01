// Compare the two source trees with identical answers. No public site is asked.
import { strict as assert } from "node:assert";
import http from "node:http";
import { spawnSync } from "node:child_process";
import { x, reddit, site, asked, shell } from "../test/post-site.ts";
import * as before from "../../before/src/index.ts";
import * as after from "../package/dist/index.js";

const here = { private: true, browser: "never" };
const calls = new Map();
const server = http.createServer((req, res) => {
  const url = req.url;
  calls.set(url, (calls.get(url) || 0) + 1);
  const send = (text, status = 200, type = "text/html", extra = {}) =>
    res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", ...extra }).end(text);
  if (url === "/robots.txt") return setTimeout(() =>
    send("User-agent: *\nDisallow: /\nSitemap: " + root + "/other.xml\n", 200, "text/plain"), 300);
  if (url === "/other.xml") return send("<urlset><url><loc>" + root + "/entry</loc></url></urlset>", 200, "application/xml");
  if (url.endsWith(".xml")) return send("No map", 404);
  if (url === "/shell")
    return calls.get(url) === 1 ? send(shell) : send("<p>Slow down</p>", 429, "text/html", { "Retry-After": "7" });
  if (url === "/refused") return send("<p>No</p>", 403);
  if (url === "/binary") return send("", 503, "application/octet-stream", { "Retry-After": "3" });
  if (url === "/app") return send(shell + '<script>document.getElementById("root").innerText = "Ferry at sunrise."</script>');
  if (url === "/app.js") return send("", 200, "text/javascript");
  const text = ("The station is open at seven on " + url + ". ").repeat(20);
  send("<main><p>" + text + "</p>" + (url === "/" ? '<a href="/first">First</a>' : "") + "</main>");
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const root = "http://127.0.0.1:" + server.address().port;
const observe = async call => {
  try {
    const r = await call();
    return r.markdown.trim() ? r.via : "empty";
  } catch (e) { return [e.code, e.status, e.waitMs].join("/"); }
};
const page = async lib => {
  const detail = {};
  calls.clear();
  const ordinary = await lib.read(root + "/control", here);
  detail.control = ordinary.markdown.includes("seven");
  const app = await lib.read(root + "/app", { private: true });
  detail.js = app.markdown.includes("Ferry at sunrise.");
  detail.shell = await observe(() => lib.read(root + "/shell", { private: true }));
  detail.forced = await observe(() => lib.read(root + "/refused", { private: true, browser: "always" }));
  detail.binary = await observe(() => lib.read(root + "/binary", here));
  const list = await lib.crawl(root, { ...here, max: 5 });
  detail.pages = list.pages.map(p => new URL(p.url).pathname).sort();
  const opt = await lib.crawl(root, { ...here, robots: true, max: 5 });
  detail.optIn = opt.pages.length;
  detail.x = await observe(() => lib.read(x, { browser: "never" }));
  detail.xReads = asked.splice(0).length;
  return detail;
};
try {
  for (const lib of [before, after]) {
    const record = await page(lib);
    console.log("COMPARISON", lib === before ? "published" : "candidate", JSON.stringify(record));
    assert.ok(record.control && record.js);
    if (lib === after) {
      assert.equal(record.shell, "refused/429/7000");
      assert.equal(record.forced, "refused/403/");
      assert.equal(record.binary, "refused/503/3000");
      assert.deepEqual(record.pages, ["/", "/entry", "/first"]);
      assert.equal(record.optIn, 0);
      assert.equal(record.x, "embed");
    }
    await lib.closeChrome();
    lib.closeConnections();
  }
  for (const entry of ["after/src/cli.ts", "after/package/dist/cli.js"]) {
    for (const [url, text] of [[x, "Ice at dawn"], [reddit, "First frost"]]) {
      const r = spawnSync(process.execPath, ["--import", "./after/test/post-site.ts", entry, url, "--embed", "--json"], {encoding:"utf8",timeout:20000});
      assert.equal(r.status, 0, r.stderr);
      const out = JSON.parse(r.stdout);
      assert.equal(out.via, "embed");
      assert.ok(out.markdown.includes(text) && out.notes.length);
      console.log("CLI", entry, new URL(url).hostname, out.via, Buffer.byteLength(r.stdout), out.notes[0]);
    }
  }
  const original = site.reply;
  site.reply = () => ({status: 403, body: "<p>No entry</p>"});
  asked.length = 0;
  await assert.rejects(after.read(reddit), {code:"refused",status:403});
  assert.equal(asked.length, 1);
  site.reply = original;
  console.log("CHECKS single Reddit refusal has no further requests");
} finally {
  await Promise.all([after.closeChrome(true), before.closeChrome(true)]);
  before.closeConnections();
  after.closeConnections();
  server.closeAllConnections();
  server.close();
}
