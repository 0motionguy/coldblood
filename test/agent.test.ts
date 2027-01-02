// What an agent meets: the standard of 28 July 2026 and the ones before it, arguments as models write them, answers that fit and come in time. Everything offline.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { closeConnections, read } from "../src/index.ts";
import { answer, type Around } from "../src/mcp.ts";
import { unlinked, type PageOptions } from "../src/page.ts";

const SPACE = "io.modelcontextprotocol/",
  NEW = "2026-07-28";
const meta = (more: object = {}) => ({
  _meta: {
    [`${SPACE}protocolVersion`]: NEW,
    [`${SPACE}clientInfo`]: { name: "t", version: "1" },
    [`${SPACE}clientCapabilities`]: {},
    ...more,
  },
});
let last = 0;
const ask = (method: string, params?: object, o?: Around) => answer({ jsonrpc: "2.0", id: ++last, method, params }, o) as Promise<any>;
const LOCAL = { private: true, browser: false } as const;
const use = async (name: string, args: object, o: Around = {}) => {
  const { result, error } = await ask("tools/call", { name, arguments: args }, { ...o, here: { ...LOCAL, ...o.here } });
  assert.equal(error, undefined, JSON.stringify(error));
  return { text: result.content[0].text as string, wrong: result.isError === true, data: result.structuredContent };
};

const LONG = "The ice core from this depth was cut into slices and every slice was read twice before it went back into the cold. ";
let site: http.Server,
  at = "";
const asked: string[] = [];
/** A PDF whose pages all show the same text, large enough to be read on a thread of its own. */
function longPdf(pages: number): Buffer {
  const each = Array.from({ length: pages }),
    draw = Array.from(
      { length: 45 },
      (_, i) => `BT /F 10 Tf 60 ${740 - i * 15} Td (Row ${i + 1} of the ice that was measured by hand at every station of the north) Tj ET`,
    ).join("\n");
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    `<</Type/Pages/Count ${pages}/Kids[${each.map((_, i) => `${6 + i} 0 R`).join(" ")}]>>`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>",
    ...[draw, "x".repeat(300_000)].map((d) => `<</Length ${d.length}>>stream\n${d}\nendstream`),
    ...each.map(() => "<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F 3 0 R>>>>/Contents 4 0 R>>"),
  ];
  let out = "%PDF-1.4\n";
  const at = objects.map((o, i) => {
      const p = out.length;
      out += `${i + 1} 0 obj\n${o}\nendobj\n`;
      return p;
    }),
    xref = out.length;
  return Buffer.from(
    `${out}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`,
    "latin1",
  );
}
before(async () => {
  site = http
    .createServer((req, res) => {
      asked.push(req.url!);
      const page = (title: string, body: string) =>
        res
          .writeHead(200, { "content-type": "text/html", server: "nginx", "x-powered-by": "Next.js" })
          .end(`<html><head><title>${title}</title></head><body><main><h1>${title}</h1><p>${body}</p></main></body></html>`);
      const n = Number(/^\/(?:core|slow)\/(\d+)$/.exec(req.url!)?.[1] ?? NaN);
      if (req.url === "/robots.txt") return void res.writeHead(200, { "content-type": "text/plain" }).end("User-agent: *\nDisallow: /core/3$\n");
      if (req.url === "/large") return page("Long observations", LONG.repeat(900));
      if (req.url === "/changing") {
        const edition = asked.filter((s) => s === "/changing").length;
        return page("Observations", `Edition ${edition}. ${LONG.repeat(8)} End of edition ${edition}.`);
      }
      if (req.url === "/options")
        return void res.writeHead(200, { "content-type": "text/html" }).end(
          `<!doctype html><title>Station</title><main><h1>Station</h1><p>${LONG.repeat(16)} <a href="/cores">Index</a></p>
          <table><tr><th>Station</th><th>Depth</th></tr><tr><td>Arctic</td><td>423 m</td></tr></table></main>
          <footer><p>Email observatory@example.org</p></footer>`,
        );
      if (req.url === "/cores")
        return page("All cores", Array.from({ length: 24 }, (_, i) => `<a href="/core/${i + 1}">Core ${i + 1}</a>`).join(" "));
      if (req.url === "/slowly")
        return page("Slow cores", Array.from({ length: 40 }, (_, i) => `<a href="/slow/${i + 1}">Core ${i + 1}</a>`).join(" "));
      if (req.url === "/deep")
        return page("Deep cores", Array.from({ length: 90 }, (_, i) => `<a href="/deep/${i + 1}">Core ${i + 1}</a>`).join(" "));
      if (req.url!.startsWith("/deep/")) return void setTimeout(() => page(req.url!, `${req.url} ${LONG.repeat(60)}`), 700);
      if (req.url!.startsWith("/core/")) return page(`Core ${n}`, `Number ${n}. ${LONG.repeat(60)}`);
      if (req.url!.startsWith("/slow/")) return void setTimeout(() => page(`Slow ${n}`, `Number ${n}. ${LONG}`), 150);
      if (req.url === "/long.pdf") return void res.writeHead(200, { "content-type": "application/pdf" }).end(longPdf(400));
      if (req.url === "/never") return;
      if (req.url === "/heavy")
        return page("Heavy cores", Array.from({ length: 24 }, (_, i) => `<a href="/heavy/${i + 1}">Core ${i + 1}</a>`).join(" "));
      if (req.url!.startsWith("/heavy/")) return void setTimeout(() => page(req.url!, `${req.url} ${`${LONG}</p><p>`.repeat(6_000)}`), 120);
      if (req.url === "/faces") return page("Faces", `${LONG} ${"\u{1F600}".repeat(300)}`);
      if (req.url === "/zero")
        return void res.writeHead(200, { "content-type": "text/plain" }).end("The first half of the log.\0The second half of it.");
      if (req.url === "/title")
        return void res.writeHead(200, { "content-type": "text/html" }).end(`<html><head><title>${"no end of it ".repeat(20_000)}`);
      if (req.url === "/station") return page("Station", `${LONG} Write to <a href="mailto:ice@station.example">ice@station.example</a>`);
      res.writeHead(404, { "content-type": "text/html" }).end("no such page");
    })
    .listen(0, "127.0.0.1");
  await new Promise((r) => site.once("listening", r));
  at = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});
after(() => {
  closeConnections();
  site.closeAllConnections();
  site.close();
});

test("the standard of 28 July 2026: no greeting, every question stands for itself, every answer says what it is", async () => {
  const found = (await ask("server/discover", meta())).result;
  assert.deepEqual(
    [found.resultType, found.supportedVersions, found.capabilities, found.cacheScope],
    ["complete", [NEW], { tools: {} }, "public"],
  );
  assert.ok(found.ttlMs > 0 && found._meta[`${SPACE}serverInfo`].name === "coldblood");
  const list = (await ask("tools/list", meta())).result;
  assert.deepEqual(
    [list.resultType, list.cacheScope, list.tools.map((t: any) => t.name)],
    ["complete", "public", ["read_page", "crawl_site", "inspect_site", "drill_site", "find_contacts", "open_page", "use_page"]],
  );
  const said = (await ask("tools/call", { ...meta(), name: "read_page", arguments: { url: `${at}/station` } }, { here: LOCAL })).result;
  assert.deepEqual([said.resultType, said.isError, said.content[0].type], ["complete", undefined, "text"]);
  assert.ok(said.content[0].text.includes("The ice core"));
});

test("the new standard's own refusals: a version it does not know, a question that lacks what it must carry, methods that are gone", async () => {
  const old = (await ask("tools/list", meta({ [`${SPACE}protocolVersion`]: "1900-01-01" }))).error;
  assert.deepEqual([old.code, old.data], [-32022, { supported: [NEW], requested: "1900-01-01" }]);
  assert.equal(
    (await ask("tools/list", { _meta: { [`${SPACE}protocolVersion`]: NEW } })).error.code,
    -32602,
    "without what the client can do",
  );
  assert.equal((await ask("server/discover")).error.code, -32602);
  for (const gone of ["initialize", "ping", "resources/list", "subscriptions/listen"])
    assert.equal((await ask(gone, meta())).error.code, -32601, gone);
  assert.equal((await ask("tools/call", { ...meta(), name: "nothing" })).error.code, -32602);
  assert.equal((await ask("tools/call", { ...meta(), name: "read_page", arguments: ["https://a.example"] })).error.code, -32602);
});

test("the older ones: each client gets the version it asked for, and nothing of the new standard", async () => {
  for (const v of ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"])
    assert.equal((await ask("initialize", { protocolVersion: v })).result.protocolVersion, v);
  assert.equal((await ask("initialize", { protocolVersion: "2019-01-01" })).result.protocolVersion, "2025-11-25");
  const hello = (await ask("initialize", { protocolVersion: "2025-06-18" })).result,
    list = (await ask("tools/list")).result;
  assert.deepEqual([hello.resultType, hello._meta, list.resultType, list.ttlMs], [undefined, undefined, undefined, undefined]);
  assert.deepEqual((await ask("ping")).result, {});
  assert.equal((await ask("tools/unknown")).error.code, -32601);
});

test("an agent that sees only the names of the tools is told what they are for, in both standards and in few words", async () => {
  const [a, b] = [
    (await ask("server/discover", meta())).result.instructions,
    (await ask("initialize", { protocolVersion: "2025-11-25" })).result.instructions,
  ];
  assert.equal(a, b);
  for (const word of ["web page", "PDF", "website", "built with", "search", "use_page"]) assert.ok(a.includes(word), word);
  const away = (await ask("initialize", { protocolVersion: "2025-11-25" }, { here: { browser: false } })).result.instructions;
  assert.ok(!away.includes("use_page"), "where there is no browser nobody hears of it");
  assert.ok(a.length < 1000, `${a.length} letters`);
});

test("arguments as models write them: meant is taken, wrong is told in a sentence that helps", async () => {
  const wrong = async (name: string, args: object, says: RegExp) => {
    const r = await use(name, args);
    assert.ok(r.wrong && says.test(r.text), `${JSON.stringify(args)}: ${r.text.slice(0, 200)}`);
  };
  await wrong("read_page", { url: `${at}/station`, max_letters: 5 }, /knows no `max_letters`.*url, from, max_chars, links/);
  await wrong("read_page", {}, /`url` is missing/);
  await wrong("read_page", { url: 7 }, /`url` has to be a text/);
  await wrong("read_page", { url: `${at}/station`, max_chars: "many" }, /`max_chars` has to be a whole number/);
  await wrong("read_page", { url: `${at}/station`, links: 3 }, /`links` has to be true or false/);
  await wrong("crawl_site", { url: `${at}/cores`, include: [1] }, /`include` has to be a list/);
  await wrong("read_page", { url: "file:///etc/passwd" }, /only http and https/);
  const part = await use("read_page", { url: `${at}/core/1`, max_chars: "300", from: "10", links: "false" });
  assert.ok(!part.wrong && /ask again with from=310\]$/.test(part.text), part.text.slice(-200));
  const one = await use("crawl_site", { url: `${at}/cores`, include: "/core/3", max_pages: 5 });
  assert.ok(/^2 pages\./.test(one.text) && one.text.includes("# Core 3"), one.text.slice(0, 300));
  assert.ok((await use("crawl_site", { url: `${at}/cores`, include: '["/core/3"]' })).text.startsWith("2 pages."));
});

test("the server's page limit applies even when the caller takes the default", async () => {
  for (const max_pages of [undefined, null]) {
    const r = await use("crawl_site", { url: at + "/cores", max_pages }, { here: { pages: 2 } });
    assert.equal(r.wrong, false);
    assert.equal(sources(r.text).length, 2);
  }
});

test("read_page and crawl_site use the library's article, contact and link options", async () => {
  const url = at + "/options",
    names = (await ask("tools/list")).result.tools;
  for (const name of ["read_page", "crawl_site"]) {
    const fields = names.find((tool: { name: string }) => tool.name === name).inputSchema.properties;
    assert.deepEqual([fields.links.default, fields.foot.default, fields.sharp.default, fields.attachments.default], [true, false, false, false]);
  }
  for (const options of [{}, { foot: true }, { sharp: true }, { foot: true, sharp: true }]) {
    const page = await read(url, { private: true, browser: "never", ...options });
    assert.match(page.markdown, /\| Arctic \| 423 m \|/);
    if (options.foot && !options.sharp) assert.match(page.markdown, /observatory@example.org/);
    for (const links of [true, false]) {
      const want = links ? page.markdown : unlinked(page.markdown),
        args = { url, links, ...options },
        one = await use("read_page", args),
        many = await use("crawl_site", { ...args, depth: 0 });
      assert.equal(one.text.slice(one.text.indexOf("\n\n") + 2), want);
      assert.equal(many.wrong, false, many.text);
      assert.deepEqual(sources(many.text), [url]);
      assert.ok(many.text.endsWith("\n\n" + want));
    }
  }
});

test("a piped read and a crawl agree with the library and the agent, including every page option", async () => {
  const url = at + "/options",
    options: Required<PageOptions> = { sharp: true, foot: true, attachments: true },
    args = { url, ...options },
    flags = Object.keys(options).map((key) => "--" + key),
    cli = async (...argv: string[]) => {
      const { stdout } = await promisify(execFile)(process.execPath, [
        "--no-warnings", "src/cli.ts", ...argv, "--private", "--no-browser", ...flags,
      ]);
      return stdout.trimEnd();
    };
  const { ms, ...page } = await read(url, { private: true, browser: "never", ...options });
  for (const crawl of [false, true]) {
    const argv = crawl ? ["crawl", url, "--depth", "0"] : [url],
      raw = await cli(...argv, "--json"),
      result = JSON.parse(raw);
    assert.equal(raw, JSON.stringify(result));
    if (crawl) assert.equal(result.pages.length, 1);
    const { ms, ...fromCli } = crawl ? result.pages[0] : result;
    assert.deepEqual(fromCli, page);
    const agent = crawl ? await use("crawl_site", { ...args, depth: 0 }) : await use("read_page", args);
    assert.ok(!agent.wrong && agent.text.endsWith("\n\n" + page.markdown));
  }
  assert.equal(await cli(url, "--no-links"), unlinked(page.markdown).trimEnd());
  const part = await use("crawl_site", { ...args, depth: 0, links: false, max_chars_per_page: 200 });
  assert.match(part.text, /read_page with from=200 links=false sharp=true foot=true attachments=true/);
});

test("crawl_site and the CLI crawl directly unless robots rules are requested", async () => {
  const url = at + "/cores", include = ["/core/3"];
  const tools = (await ask("tools/list")).result.tools;
  assert.equal(tools.find((t: { name: string }) => t.name === "crawl_site").inputSchema.properties.robots.default, false);
  for (const robots of [false, true]) {
    const expected = robots ? ["/robots.txt", "/cores"] : ["/cores", "/core/3"];
    asked.length = 0;
    const result = await use("crawl_site", { url, include, ...(robots && { robots }) });
    assert.equal(result.wrong, false);
    assert.deepEqual(asked, expected);
    asked.length = 0;
    const { stdout } = await promisify(execFile)(process.execPath, [
      "--no-warnings", "src/cli.ts", "crawl", url, "--private", "--no-browser", "--json", "--include", ...include, ...(robots ? ["--robots"] : []),
    ]);
    assert.equal(JSON.parse(stdout).pages.length, robots ? 1 : 2);
    assert.deepEqual(asked, expected);
  }
});

test("a part of an address that Git Bash on Windows has turned into a folder is taken as it was meant, or said to be wrong", async () => {
  const cli = (...argv: string[]) =>
    promisify(execFile)(process.execPath, ["--no-warnings", "src/cli.ts", "crawl", `${at}/cores`, "--private", "--no-browser", "--json", ...argv]);
  for (const part of ["/core/3", "C:/Program Files/Git/core/3", "D:/tools/PortableGit/core/3", "c:/msys64/core/3"])
    assert.deepEqual(
      JSON.parse((await cli("--include", part)).stdout).pages.map((p: { url: string }) => p.url),
      [`${at}/cores`, `${at}/core/3`],
      part,
    );
  await assert.rejects(cli("--include", "E:/shell/core/3"), (e: any) => e.code === 2 && /without its first slash/.test(e.stderr));
});

test("a continuation reuses only the matching reading and the cache evicts old pages", async () => {
  const url = at + "/options", small = { url, max_chars: 125 };
  asked.length = 0;
  await use("read_page", small);
  await use("read_page", { ...small, from: 125, links: false });
  assert.equal(asked.length, 1);
  await use("read_page", { ...small, from: 125, foot: true });
  await use("read_page", { ...small, from: 125, sharp: true });
  await use("read_page", { ...small, from: 125, attachments: true });
  assert.equal(asked.length, 4);
  for (let i = 1; i <= 4; i++) await use("read_page", { ...small, url: at + "/core/" + i });
  await use("read_page", { ...small, from: 125 });
  assert.equal(asked.length, 9);
});

test("a clipped crawl continues the same edition and detects a change after eviction", async () => {
  const url = at + "/changing";
  asked.length = 0;
  await use("read_page", { url, max_chars: 120 });
  const first = await use("crawl_site", { url, max_pages: 1, max_chars_per_page: 120 });
  assert.match(first.text, /Edition 2/);
  const from = Number(/read_page with from=(\d+)/.exec(first.text)?.[1]);
  const revision = /revision="(\w+)"/.exec(first.text)?.[1];
  const tail = await use("read_page", { url, from, revision });
  assert.match(tail.text, /End of edition 2/);
  assert.deepEqual(asked, ["/changing", "/changing"]);
  assert.ok(revision);
  const original = await use("read_page", { url, from });
  assert.match(original.text, /End of edition 1/);
  assert.equal(asked.length, 2);
  const part = await use("read_page", { url, from, revision, max_chars: 100 });
  assert.ok(part.text.includes(`revision="${revision}"`));
  for (let i = 1; i <= 4; i++) await use("crawl_site", { url: at + "/core/" + i, max_pages: 1, max_chars_per_page: 100 });
  // A crawl must not evict an ordinary continuation that has no revision to check.
  const still = await use("read_page", { url, from });
  assert.match(still.text, /End of edition 1/);
  const changed = await use("read_page", { url, from, revision });
  assert.ok(changed.wrong && /changed/.test(changed.text), changed.text);
  assert.doesNotMatch(changed.text, /End of edition/);
});

test("a crawl revision works with stripped links, including after a fresh read of unchanged text", async () => {
  const url = at + "/options", options = { url, links: false, foot: true, sharp: true, attachments: true };
  asked.length = 0;
  const first = await use("crawl_site", { ...options, depth: 0, max_chars_per_page: 200 });
  const revision = /revision="(\w+)"/.exec(first.text)?.[1];
  assert.ok(revision);
  const tail = await use("read_page", { ...options, from: 200, revision });
  assert.ok(!tail.wrong && /observatory@example.org/.test(tail.text), tail.text);
  assert.equal(asked.length, 1);
  const other = await use("read_page", { ...options, from: 200, revision, links: true });
  assert.ok(other.wrong && /changed/.test(other.text), other.text);
  const again = await use("read_page", { ...options, from: 200, revision }, { here: { goesOn: false } });
  assert.equal(again.text, tail.text);
  assert.equal(asked.length, 2);
});

test("a single long page fits the crawl reply and read_page continues at the indicated offset", async () => {
  const url = at + "/large",
    whole = await read(url, { private: true, browser: "never" }),
    r = await use("crawl_site", { url, max_pages: 1, max_chars_per_page: 100_000 });
  const from = Number(/read_page with from=(\d+)/.exec(r.text)?.[1]);
  assert.ok(from > 40_000 && r.text.length <= 44_000, String(r.text.length));
  assert.ok(r.text.includes(whole.markdown.slice(0, from)));
  const tail = await use("read_page", { url, from, max_chars: 200_000 });
  assert.equal(tail.text.slice(tail.text.indexOf("\n\n") + 2), whole.markdown.slice(from));
});

test("a number above its limit becomes the limit, and the answer says so", async () => {
  asked.length = 0;
  const r = await use("crawl_site", { url: `${at}/cores`, max_pages: 1_000_000, max_chars_per_page: 100 }, { here: { pages: 6 } });
  assert.ok(r.text.startsWith("6 pages.") && /`max_pages` goes up to 6/.test(r.text), r.text.slice(0, 300));
  assert.ok(asked.length <= 16, `${asked.length} questions`);
});

test("what fits no answer comes in parts: every page once, in the order it was read, and each part small enough for an agent", async () => {
  const seen: string[] = [],
    sizes: number[] = [];
  let r = await use("crawl_site", { url: `${at}/cores`, max_pages: 25, max_chars_per_page: 100_000 }),
    parts = 1;
  for (; ; parts++) {
    sizes.push(r.text.length);
    seen.push(...[...r.text.matchAll(/^Source: (\S+)/gm)].map((m) => m[1]));
    const next = /next="(\w+)"/.exec(r.text)?.[1];
    if (!next) break;
    if (parts === 1) await new Promise((done) => setTimeout(done, 500)); // an agent reads for a while, and by then all pages have come
    r = await use("crawl_site", { next });
    assert.ok(!r.wrong, r.text);
  }
  assert.deepEqual([seen.length, new Set(seen).size], [25, 25]);
  assert.ok(!/Stopped/.test(r.text), "it came to its end by itself");
  assert.ok(parts >= 4 && Math.max(...sizes) < 50_000, `${parts} parts: ${sizes}`);
  assert.match((await use("crawl_site", { next: "gone1234" })).text, /no longer known/);
  assert.match(
    (await use("crawl_site", { url: `${at}/core/1`, max_pages: 1, max_chars_per_page: 200 })).text,
    /read_page with from=200/,
    "where the rest of one page is",
  );
});

test("a slow site: the agent hears what is there before its patience ends, and the rest goes on meanwhile", async () => {
  const here = { soonMs: 500 },
    r = await use("crawl_site", { url: `${at}/slowly`, max_pages: 41 }, { here }),
    first = [...r.text.matchAll(/^Source: /gm)].length;
  assert.ok(first < 41, `${first} pages`); // (none yet on a computer with much else to do)
  let n = first,
    next = /next="(\w+)"/.exec(r.text)?.[1];
  for (let i = 0; next && i < 20; i++) {
    const more = await use("crawl_site", { next }, { here });
    n += [...more.text.matchAll(/^Source: /gm)].length;
    next = /next="(\w+)"/.exec(more.text)?.[1];
  }
  assert.equal(n, 41);
});

test("a long PDF is read beside everything else: what is asked after it is answered before it, and it can be called off", async () => {
  const order: string[] = [],
    off = new AbortController(),
    pdf = use("read_page", { url: `${at}/long.pdf`, max_chars: 200 }).then((r) => (order.push("pdf"), r)),
    gone = use("read_page", { url: `${at}/long.pdf` }, { signal: off.signal }).then((r) => (order.push("called off"), r)),
    page = use("read_page", { url: `${at}/core/1`, max_chars: 200 }).then(() => (order.push("page"), setTimeout(() => off.abort(), 50)));
  const [r, none] = await Promise.all([pdf, gone, page]);
  assert.ok(r.text.includes("(PDF, 400 pages)") && r.text.includes("Row 5 of the ice"), r.text);
  assert.ok(none.wrong && /called off/.test(none.text), none.text.slice(0, 200));
  assert.deepEqual(order, ["page", "called off", "pdf"]);
});

test("called off: the crawl asks the site for nothing more", async () => {
  const off = new AbortController(),
    run = use("crawl_site", { url: `${at}/slowly`, max_pages: 41 }, { signal: off.signal });
  await new Promise((r) => setTimeout(r, 250));
  off.abort();
  await run;
  await new Promise((r) => setTimeout(r, 200));
  const then = asked.length;
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(asked.length, then);
});

const sources = (text: string) => [...text.matchAll(/^Source: (\S+)/gm)].map((m) => m[1]),
  next = (text: string) => /next="(\w+)"/.exec(text)?.[1];

test("the same word asked twice at once: one after the other, every page once, and nobody waits for ever", async () => {
  const r = await use("crawl_site", { url: `${at}/cores`, max_pages: 25, max_chars_per_page: 100_000 }),
    word = next(r.text)!;
  const both = await Promise.all([use("crawl_site", { next: word }), use("crawl_site", { next: word })]),
    told = [r, ...both].flatMap((x) => sources(x.text));
  assert.ok(
    both.every((x) => !x.wrong && sources(x.text).length > 0),
    both.map((x) => x.text.slice(0, 120)).join("\n"),
  );
  assert.equal(new Set(told).size, told.length);
});

test("called off while it reads on: what it has stays for the next question", async () => {
  const here = { soonMs: 300 },
    r = await use("crawl_site", { url: `${at}/slowly`, max_pages: 41 }, { here }),
    off = new AbortController();
  const gone = use("crawl_site", { next: next(r.text) }, { signal: off.signal, here: { soonMs: 5_000 } });
  setTimeout(() => off.abort(), 50);
  assert.match((await gone).text, /called off/);
  let n = sources(r.text).length;
  for (let word = next(r.text), i = 0; word && i < 30; i++) {
    const more = await use("crawl_site", { next: word }, { here });
    n += sources(more.text).length;
    word = next(more.text);
  }
  assert.equal(n, 41);
});

test("a crawl that somebody waits for is not thrown away for a ninth one", async () => {
  const here = { soonMs: 250 },
    first = await use("crawl_site", { url: `${at}/slowly`, max_pages: 41 }, { here }),
    waits = use("crawl_site", { next: next(first.text) }, { here: { soonMs: 2_000 } });
  const others = await Promise.all(Array.from({ length: 9 }, () => use("crawl_site", { url: `${at}/deep`, max_pages: 91 }, { here })));
  const said = await waits;
  assert.ok(!/called off/.test(said.text) && sources(said.text).length > 5, said.text.slice(0, 200));
  for (const o of others) if (next(o.text)) await use("crawl_site", { next: next(o.text) }, { here: { soonMs: 1, goesOn: false } }); // (ends them)
});

test("crawls that run at once share the threads, and the first one that ends takes none away", { timeout: 30_000 }, async () => {
  const long = use("crawl_site", { url: `${at}/heavy`, max_pages: 25, max_chars_per_page: 100 }, { here: { soonMs: 20_000 } });
  for (let i = 0; i < 4; i++)
    assert.match((await use("crawl_site", { url: `${at}/cores`, max_pages: 12, max_chars_per_page: 100 })).text, /^12 pages\./);
  assert.match((await long).text, /^25 pages\./);
});

test("as many pages as were asked for, and more there: it says so. A crawl that ran out of time does not call its last pages unreachable", async () => {
  const r = await use("crawl_site", { url: `${at}/cores`, max_pages: 5, max_chars_per_page: 100 });
  assert.match(r.text, /^5 pages\.[^]*At least 20 more are known: call crawl_site again with a larger max_pages \(up to 200\)/);
  assert.ok(!(await use("crawl_site", { url: `${at}/cores`, max_pages: 25, max_chars_per_page: 100 })).text.includes("more are known"));
  const cut = await use("crawl_site", { url: `${at}/slowly`, max_pages: 41 }, { here: { goesOn: false, soonMs: 400 } });
  assert.ok(/Stopped: there is no more time/.test(cut.text) && !/no connection|Not read/.test(cut.text), cut.text.slice(0, 300));
});

test("no answer holds half a letter, and the parts put together are the whole text", async () => {
  const body = (text: string) => text.slice(text.indexOf("\n\n") + 2).replace(/\n\n\[\d+ more letters.*$/s, ""),
    all = body((await use("read_page", { url: `${at}/faces` })).text);
  for (const most of [99, 100, 1]) {
    let put = "";
    for (let from: number | undefined = most === 1 ? all.length - 5 : 0; from !== undefined; ) {
      const r: { text: string } = await use("read_page", { url: `${at}/faces`, from, max_chars: most });
      assert.ok(r.text.isWellFormed(), `max_chars ${most} from ${from}`);
      put += body(r.text);
      const on: string | undefined = /with from=(\d+)\]$/.exec(r.text)?.[1];
      from = on === undefined ? undefined : Number(on);
    }
    assert.ok(all.endsWith(put) && (most === 1 || put === all), `${most}: ${put.length} of ${all.length}`);
  }
});

test("a zero byte in a page does not end the answer", async () => {
  const { text } = await use("read_page", { url: `${at}/zero` });
  assert.ok(
    text.includes("The first half of the log.") && text.includes("The second half of it.") && !text.includes("\0"),
    JSON.stringify(text),
  );
});

test("a title as long as a page is cut like everything else", async () => {
  const r = await use("read_page", { url: `${at}/title`, max_chars: 1000 });
  assert.ok(r.text.length < 2_000, `${r.text.length} letters`);
});

test("a question that is not what it should be gets an answer and never ends the program", async () => {
  for (const name of [{ toString: null }, ["read_page"], 5, null])
    assert.equal((await ask("tools/call", { name })).error.code, -32602, JSON.stringify(name));
  assert.equal(
    (await ask("tools/list", { _meta: { [`${SPACE}clientCapabilities`]: {} } })).error.code,
    -32602,
    "of the new kind, without its version",
  );
});

test("findings come as data as well, in the shape the tool has announced", async () => {
  const tools = (await ask("tools/list")).result.tools;
  const fits = (schema: any, x: any, where: string): void => {
    const types = [schema.type].flat(),
      is = x === null ? "null" : Array.isArray(x) ? "array" : Number.isInteger(x) ? "integer" : typeof x;
    assert.ok(types.includes(is), `${where}: ${is} is not ${types}`);
    if (is === "array") x.forEach((y: any, i: number) => fits(schema.items, y, `${where}[${i}]`));
    if (is !== "object") return;
    for (const k of schema.required ?? []) assert.ok(k in x, `${where} lacks ${k}`);
    for (const [k, y] of Object.entries(x))
      if (schema.properties?.[k] ?? schema.additionalProperties)
        fits(schema.properties?.[k] ?? schema.additionalProperties, y, `${where}.${k}`);
      else assert.fail(`${where}.${k} was not announced`);
  };
  for (const name of ["inspect_site", "find_contacts"]) {
    const r = await use(name, { url: `${at}/station` });
    assert.deepEqual(JSON.parse(r.text), r.data);
    fits(tools.find((t: any) => t.name === name).outputSchema, r.data, name);
  }
  assert.ok((await use("inspect_site", { url: `${at}/station` })).data.found.some((f: any) => f.name === "Next.js"));
  assert.match(
    (await use("drill_site", { url: `${at}/station` })).text,
    /^http:\/\/127\.0\.0\.1:\d+\/station  HTTP 200, [^]*Next\.js[^]*\n  loading     first byte /,
  );
  const contacts = await use("find_contacts", { url: `${at}/station` });
  assert.equal(contacts.wrong, false, contacts.text);
  assert.deepEqual(contacts.data.emails, [
    { value: "ice@station.example", page: `${at}/station` },
  ]);
});

test("where there is no browser and no second question, the tools say so", async () => {
  const tools = async (here: Around["here"]) => (await ask("tools/list", undefined, { here })).result.tools,
    [home, away] = [await tools({}), await tools({ browser: false, pages: 50, goesOn: false })];
  assert.ok(home[0].description.includes("browser on this computer") && !away[0].description.includes("browser"));
  for (const tool of away) {
    const fields = tool.inputSchema.properties;
    for (const field of [fields.max_chars, fields.max_chars_per_page]) {
      if (field) assert.match(field.description, /characters/i);
    }
  }
  assert.match(away[2].description, /hosting/i);
  assert.match(away[3].description, /API/);
  assert.match(away[4].description, /e-mail/i);
  assert.deepEqual([home[1].inputSchema.properties.max_pages.maximum, away[1].inputSchema.properties.max_pages.maximum], [200, 50]);
  assert.deepEqual(
    ["live" in home[3].inputSchema.properties, "live" in away[3].inputSchema.properties, away[3].description.includes("browser")],
    [true, false, false],
  );
  assert.deepEqual(
    ["next" in home[1].inputSchema.properties, "next" in away[1].inputSchema.properties, away[1].inputSchema.required],
    [true, false, ["url"]],
  );
  // a page that stays open needs both: a browser, and a program that lives on
  const last = (all: any[]) => all.at(-1).name;
  assert.deepEqual(
    [last(home), last(away), last(await tools({ browser: false })), last(await tools({ goesOn: false })), home.at(-1).inputSchema.required],
    ["use_page", "find_contacts", "find_contacts", "find_contacts", ["page", "steps"]],
  );
  const all = await use("crawl_site", { url: `${at}/cores`, max_pages: 25, max_chars_per_page: 100_000 }, { here: { goesOn: false } });
  assert.ok(all.text.startsWith("25 pages.") && !all.text.includes("next="));
  const some = await use("crawl_site", { url: `${at}/slowly`, max_pages: 41 }, { here: { goesOn: false, soonMs: 400 } });
  assert.ok(/^\d+ pages\.\n\nStopped: there is no more time/.test(some.text) && !some.text.startsWith("41 "), some.text.slice(0, 200));
});

/** The server as an agent starts it: a program, its pipes, and nothing else. */
function program(...flags: string[]) {
  const p = spawn(process.execPath, ["--no-warnings", "src/cli.ts", "mcp", ...flags], { stdio: ["pipe", "pipe", "inherit"] }),
    heard: any[] = [],
    waiting: (() => void)[] = [];
  let rest = "";
  p.stdout.setEncoding("utf8").on("data", (d: string) => {
    const all = (rest + d).split("\n");
    rest = all.pop()!;
    heard.push(...all.map((l) => JSON.parse(l)));
    for (const go of waiting.splice(0)) go();
  });
  return {
    p,
    heard,
    say: (m: object) => void p.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...m })}\n`),
    async until(what: (m: any) => boolean) {
      for (;;) {
        const m = heard.find(what);
        if (m) return m;
        await new Promise<void>((r) => waiting.push(r));
      }
    },
    ended: new Promise<number | null>((r) => p.on("close", r)),
  };
}

test(
  "a message that breaks the engine costs nobody an answer: who sent it is told, who waits is told, and what comes behind it is answered",
  { timeout: 30_000 },
  async (t) => {
    const s = program("--private", "--no-browser");
    t.after(() => void s.p.kill());
    s.say({ id: "waits", method: "tools/call", params: { name: "read_page", arguments: { url: `${at}/never` } } });
    s.p.stdin.write(
      `{"jsonrpc":"2.0","id":"heavy","method":"tools/call","params":{"name":"read_page","arguments":{"url":[${"[],".repeat(3_000_000)}[]]}}}\n`,
    );
    s.say({ id: "behind", method: "tools/call", params: { name: "read_page", arguments: { url: `${at}/station` } } });
    const [heavy, waits, behind] = await Promise.all(["heavy", "waits", "behind"].map((id) => s.until((m) => m.id === id)));
    assert.match(heavy.error.message, /too large, or takes too much work/);
    assert.match(waits.error.message, /please ask again/);
    assert.ok(behind.result.content[0].text.includes("The ice core"), JSON.stringify(behind).slice(0, 200));
    assert.equal(s.heard.length, 3);
  },
);

test("a hundred calls at once are all answered", { timeout: 30_000 }, async (t) => {
  const s = program("--private", "--no-browser");
  t.after(() => void s.p.kill());
  for (let id = 0; id < 100; id++) s.say({ id, method: "tools/call", params: { name: "read_page", arguments: { url: "file:///x" } } });
  await s.until(() => s.heard.length === 100);
  assert.ok(
    s.heard.every((m) => /only http and https/.test(m.result?.content[0].text)),
    JSON.stringify(s.heard.find((m) => !m.result)),
  );
});

test(
  "over the pipes: progress while a crawl runs, silence after it was called off, and an end when the agent is gone",
  { timeout: 30_000 },
  async (t) => {
    const s = program("--private", "--no-browser");
    t.after(() => void s.p.kill());
    s.say({
      id: 1,
      method: "tools/call",
      params: { ...meta({ progressToken: "p1" }), name: "crawl_site", arguments: { url: `${at}/slowly`, max_pages: 12 } },
    });
    const done = await s.until((m) => m.id === 1),
      told = s.heard.filter((m) => m.method === "notifications/progress");
    assert.ok(done.result.content[0].text.startsWith("12 pages."), done.result.content[0].text.slice(0, 100));
    assert.ok(
      told.length >= 2 &&
        told.every(
          (m, i) => m.params.progressToken === "p1" && m.params.total === 12 && m.params.progress > (i ? told[i - 1].params.progress : 0),
        ),
      JSON.stringify(told).slice(0, 400),
    );
    assert.ok(s.heard.indexOf(done) > s.heard.indexOf(told.at(-1)), "nothing after the answer");

    s.say({ id: "two", method: "tools/call", params: { name: "read_page", arguments: { url: `${at}/never` } } });
    s.say({ method: "notifications/cancelled", params: { requestId: "two" } });
    s.say({ id: 3, method: "ping" });
    await s.until((m) => m.id === 3);
    s.p.stdin.write('[]\n{"id":4}\n\nnonsense\n');
    await s.until(() => s.heard.filter((m) => m.error).length === 3);
    assert.deepEqual(
      s.heard
        .filter((m) => m.error)
        .map((m) => `${m.error.code} ${"id" in m ? m.id : "without an id"}`)
        .sort(),
      ["-32600 4", "-32600 without an id", "-32700 without an id"],
    );
    assert.ok(!s.heard.some((m) => m.id === "two"), "no answer to what was called off");

    s.say({ id: "a\u2028b", method: "ping", params: { note: "ends a line\u2028elsewhere\u2029and not here" } });
    await s.until((m) => m.id === "a\u2028b");
    s.p.stdin.write(
      `[{"jsonrpc":"2.0","id":10,"method":"ping"},{"jsonrpc":"2.0","method":"notifications/initialized"},{"jsonrpc":"2.0","id":11,"method":"ping"}]\n`,
    );
    assert.deepEqual(
      (await s.until((m) => Array.isArray(m))).map((m: any) => m.id),
      [10, 11],
      "several in one line, as one standard has it",
    );

    s.say({
      id: 5,
      method: "tools/call",
      params: { name: "crawl_site", arguments: { url: `${at}/deep`, max_pages: 91, max_chars_per_page: 100_000 } },
    });
    assert.match((await s.until((m) => m.id === 5)).result.content[0].text, /next="/);
    const from = performance.now();
    s.p.stdin.end();
    assert.equal(await s.ended, 0);
    assert.ok(performance.now() - from < 3_000, "a crawl nobody asks about any more holds nothing open");
  },
);
