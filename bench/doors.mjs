// Which addresses does a website ask for its data? What this project reads out of the programs of a page beside LinkFinder and katana, all over the same kept programs.   npm run build, then
//   node bench/doors.mjs record <folder> hosts.txt      front pages and the programs they name, each asked once and kept (a host a line)
//   node bench/doors.mjs serve <folder> [port, 8099]    says them again, for the other programs, in a box without a network: /<n>/ is the n-th website, its programs lie beside it, any other address answers {}
//   node bench/doors.mjs count <folder> [katana=<folder of 0.jsonl, 1.jsonl ...>] [draw=40]     how many each finds, and so many of ours drawn by lot, to be looked at
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { select } from "../dist/index.js";
import { foreign, inlineOf, inTags, nothing, plain, scan } from "../dist/drill.js";
import { closeConnections, decode, get } from "../dist/net.js";

const [verb, folder, ...rest] = process.argv.slice(2);
/** Every website of the folder: its name, its page, its programs. */
const sites = () =>
  readdirSync(folder)
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((name) => {
      const at = join(folder, name),
        files = readdirSync(at)
          .filter((f) => f.endsWith(".js"))
          .sort((a, b) => parseInt(a) - parseInt(b));
      return {
        name: name.replace(/^\d+ /, ""),
        page: readFileSync(join(at, "page.html"), "utf8"),
        programs: files.map((f) => ({ file: f, body: readFileSync(join(at, f)) })),
      };
    });

if (verb === "record") {
  for (const [n, host] of readFileSync(rest[0], "utf8").split(/\s+/).filter(Boolean).entries()) {
    try {
      const g = await get(`https://${host}/`, { timeoutMs: 20_000, maxBytes: 6_000_000 }),
        html = decode(g.body, g.type),
        at = join(folder, `${n} ${host}`),
        named = select(html, { of: ["script[src] @src"], early: ["link[rel='modulepreload'] @href"], ahead: ["link[as='script'] @href"] });
      const line = [
        ...new Set(
          [...named.of, ...named.early, ...named.ahead].flatMap((s) => {
            const u = URL.parse(s, g.url);
            return u && /^https?:$/.test(u.protocol) && !foreign(u.hostname, new URL(g.url).hostname) ? [u.href] : [];
          }),
        ),
      ].entries();
      mkdirSync(at, { recursive: true });
      writeFileSync(join(at, "page.html"), html);
      let kept = 0;
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          for (const [i, url] of line) {
            const p = await get(url, { timeoutMs: 20_000, maxBytes: 10_000_000 }).catch(() => undefined);
            if (p?.status === 200 && !/html/i.test(p.type)) (writeFileSync(join(at, `${i}.js`), p.body), kept++);
          }
        }),
      );
      console.log(`${host}: ${kept} programs`);
    } catch (e) {
      console.log(`${host}: ${e.message}`);
    }
  }
  closeConnections();
} else if (verb === "serve") {
  const pages = new Map();
  for (const [n, s] of sites().entries()) {
    for (const p of s.programs) pages.set(`/${n}/${p.file}`, ["text/javascript; charset=utf-8", p.body]);
    pages.set(`/${n}/`, [
      "text/html; charset=utf-8",
      `<!doctype html><html><head>${s.programs.map((p) => `<script src="/${n}/${p.file}"></script>`).join("")}</head><body>${(s.page.match(/<script(?![^>]*\ssrc=)[^>]*>[^]*?<\/script>/gi) ?? []).join("\n")}</body></html>`,
    ]);
  }
  http
    .createServer((q, a) => {
      const [type, body] = pages.get(q.url.split("?")[0]) ?? ["application/json", "{}"];
      a.writeHead(200, { "content-type": type }).end(body);
    })
    .listen(Number(rest[0] ?? 8099), "127.0.0.1", () => console.log(`${sites().length} websites`));
} else if (verb === "count") {
  // the same measure for all: a path that says it gives data; a page about an API is none, nor is a developer's own machine
  const DATA =
      /^(?:https?:\/\/[^/]+)?(?:\/[\w{}.-]+)?\/(?:(?:api|trpc|rest|rpc|ajax|_api|wp-json|v\d{1,2})(?:\/[\w{*]|\?)|graphql|gql(?![\w-]))/i,
    ABOUT = /^(?:https?:\/\/[^/]+)?\/(?:docs?|reference|blog|guides?)\/|^https?:\/\/(?:localhost|127\.)/i;
  /** One address, one name: a part that changes is {} for all (katana writes EXPR), and what follows the question mark does not count. */
  const name = (a) =>
    a
      .replace(/^\{[^}]*\}(?=\/)/, "")
      .split("?")[0]
      .replace(/\/$/, "")
      .replace(/\{[^}]*\}|EXPR/g, "{}");
  const data = (list) =>
    new Set(
      list.flatMap((a) => {
        const p = DATA.test(a.replace(/^\{[^}]*\}(?=\/)/, "")) && !ABOUT.test(a) && plain(a.replace(/\\+$/, ""));
        return p ? [name(p)] : [];
      }),
    );
  /** LinkFinder's own pattern (github.com/GerbenJavado/LinkFinder, commit 1debac5, MIT, © Gerben Javado). */
  const LINKFINDER =
    /(?:"|')(((?:[a-zA-Z]{1,10}:\/\/|\/\/)[^"'\/]{1,}\.[a-zA-Z]{2,}[^"']{0,})|((?:\/|\.\.\/|\.\/)[^"'><,;| *()(%%$^\/\\\[\]][^"'><,;|()]{1,})|([a-zA-Z0-9_\-\/]{1,}\/[a-zA-Z0-9_\-\/.]{1,}\.(?:[a-zA-Z]{1,4}|action)(?:[\?|#][^"|']{0,}|))|([a-zA-Z0-9_\-\/]{1,}\/[a-zA-Z0-9_\-\/]{3,}(?:[\?|#][^"|']{0,}|))|([a-zA-Z0-9_\-]{1,}\.(?:php|asp|aspx|jsp|json|action|html|js|txt|xml)(?:[\?|#][^"|']{0,}|)))(?:"|')/g;
  const all = sites(),
    read = () =>
      all.map((s) => {
        const d = nothing();
        scan("the page", inlineOf(s.page), d);
        for (const p of s.programs) scan(p.file, p.body, d);
        d.doors.push(...inTags(s.page).filter((x) => !d.doors.some((y) => y.address === x.address)));
        return d;
      });
  read();
  const t0 = performance.now(),
    ours = read(),
    ms = performance.now() - t0,
    mine = ours.map((d) => new Set(d.doors.map((x) => name(x.address))));
  const rows = [
    ["**Coldblood**", ours.map((d) => data(d.doors.map((x) => x.address)))],
    [
      "LinkFinder, its pattern",
      all.map((s) =>
        data(
          [inlineOf(s.page), ...s.programs.map((p) => p.body.toString("utf8"))].flatMap((t) =>
            [...t.matchAll(LINKFINDER)].map((m) => m[1]),
          ),
        ),
      ),
    ],
  ];
  const from = rest.find((r) => r.startsWith("katana="))?.slice(7);
  if (from)
    rows.push([
      "katana",
      all.map((_, n) =>
        data(
          readFileSync(join(from, `${n}.jsonl`), "utf8")
            .split("\n")
            .filter(Boolean)
            .map((l) =>
              JSON.parse(l)
                .request.endpoint.replace(/^http:\/\/127\.0\.0\.1:\d+/, "")
                .replace(/%7B/gi, "{")
                .replace(/%7D/gi, "}"),
            ),
        ),
      ),
    ]);
  console.log(
    `${all.length} websites, ${all.reduce((n, s) => n + s.programs.length, 0)} programs\n\n| | Addresses for data | Of them Coldblood has |\n|---|---:|---:|`,
  );
  for (const [who, found] of rows) {
    const n = found.reduce((x, s) => x + s.size, 0),
      both = found.reduce(
        (x, s, i) =>
          x + [...s].filter((a) => mine[i].has(a) || [...mine[i]].some((m) => m.startsWith(`${a}/{`) || m.startsWith(`${a}{`))).length,
        0,
      );
    console.log(`| ${who} | ${n} | ${both} |`);
  }
  const doors = ours.flatMap((d, i) => d.doors.map((x) => `${all[i].name}  ${x.method || "?"} ${x.address}   (${x.where})`));
  console.log(
    `\nIn all Coldblood names ${doors.length} doors, ${ours.reduce((n, d) => n + d.doors.filter((x) => x.method).length, 0)} with their method, and ${ours.reduce((n, d) => n + d.lines.length, 0)} open lines. It read the ${Math.round(all.reduce((n, s) => n + inlineOf(s.page).length + s.programs.reduce((m, p) => m + p.body.length, 0), 0) / 1e6)} MB in ${Math.round(ms)} ms (the second time; one core).`,
  );
  let seed = 20270101; // the same draw for everybody
  for (let k = Number(rest.find((r) => r.startsWith("draw="))?.slice(5) ?? 0); k > 0 && doors.length; k--) {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    console.log(doors.splice(Math.floor((seed / 2_147_483_648) * doors.length), 1)[0]);
  }
} else console.log("record, serve or count: the first lines of this file say how");
