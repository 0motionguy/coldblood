// What a website is built with: the signs of this project beside other programs, all over the same recorded front pages.   npm run build, then
//   node bench/stack.mjs record <folder> hosts.txt     asks every front page once, four at a time, and keeps the answer as it came (a host a line)
//   node bench/stack.mjs serve <folder> [port, 80]     says every recorded answer again under its own name: for the other programs, in a box without a network (docker run --add-host <host>:127.0.0.1 ...)
//   node bench/stack.mjs count <folder> [httpx=out.json] [webanalyze=out.json] [whatweb=out.json]     how many each names, and how many of those that two others agree on it has;
//                                                                                     page=site/sample/race-stack.json writes what the page plays back as well
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import "../dist/index.js";
import { dissect } from "../dist/autopsy.js";
import { closeConnections, decode, get } from "../dist/net.js";

const [verb, folder, ...rest] = process.argv.slice(2),
  host = (address) => new URL(address).hostname;
const recorded = () => readdirSync(folder).map((f) => JSON.parse(readFileSync(join(folder, f), "utf8")));

if (verb === "record") {
  mkdirSync(folder, { recursive: true });
  const line = readFileSync(rest[0], "utf8").split(/\s+/).filter(Boolean);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let h = line.shift(); h; h = line.shift()) {
        try {
          const g = await get(`https://${h}/`, { timeoutMs: 15_000, maxBytes: 6_000_000 }),
            html = /html/i.test(g.type) ? decode(g.body, g.type) : "";
          if (g.status === 200 && html.length > 2000)
            writeFileSync(join(folder, `${h}.json`), JSON.stringify({ host: h, status: g.status, headers: g.headers, html }));
          else console.log(`${h}: HTTP ${g.status}, ${html.length} letters`);
        } catch (e) {
          console.log(`${h}: ${e.message}`);
        }
      }
    }),
  );
  closeConnections();
  console.log(`${readdirSync(folder).length} front pages`);
} else if (verb === "serve") {
  const sites = new Map(recorded().map((r) => [r.host, r])),
    way = /^(?:content-length|content-encoding|transfer-encoding|connection|keep-alive|trailer|upgrade)$/i; // (how the bytes travelled, not what was said)
  http
    .createServer((q, a) => {
      const r =
        q.url === "/"
          ? sites.get(
              String(q.headers.host ?? "")
                .toLowerCase()
                .replace(/:\d+$/, ""),
            )
          : undefined;
      if (!r) return void a.writeHead(404).end();
      for (const [k, v] of Object.entries(r.headers))
        if (!way.test(k))
          try {
            a.setHeader(k, v);
          } catch {
            /* a letter that a header may not hold */
          }
      a.setHeader("content-type", "text/html; charset=utf-8"); // (the text is kept as UTF-8, whatever it was)
      a.writeHead(r.status).end(q.method === "HEAD" ? undefined : r.html);
    })
    .listen(Number(rest[0] ?? 80), () => console.log(`${sites.size} websites`));
} else if (verb === "count") {
  // one name for one thing
  const SAME = {
    "site kit by google": "site kit",
    foundation: "zurb foundation",
    aws: "amazon web services",
    "wordpress.com stats": "jetpack stats",
    "google tag": "google tag manager",
    google_tag: "google tag manager",
    "google-tag-manager": "google tag manager",
    "google analytics ga4": "google analytics",
    "google analytics ua": "google analytics",
    "google-analytics": "google analytics",
    "amazon cloudfront": "cloudfront",
    "amazon-cloudfront": "cloudfront",
    "microsoft-iis": "iis",
    "microsoft asp.net": "asp.net",
    "yoast seo": "yoast",
    "yoast seo premium": "yoast",
    "facebook pixel": "meta pixel",
    "google font api": "google fonts",
    typekit: "adobe fonts",
    wpengine: "wp engine",
    "apache http server": "apache",
    "microsoft iis": "iis",
    nuxt: "nuxt.js",
    vue: "vue.js",
    "wpbakery page builder": "wpbakery",
    "header footer code manager": "draftpress hfcm",
    "all in one seo pack": "all in one seo",
    "linkedin insight tag": "linkedin ads",
    "varnish cache": "varnish",
    "incapsula-waf": "imperva",
    "wordpress-contact-form": "contact form 7",
  };
  // what is no product, or only follows from another finding, counts for nobody
  const NONE =
    /^(hsts|http\/3|http\/2|country|html5|ip|script|uncommonheaders|title|httpserver|open-graph-protocol|open graph|strict-transport-security|x-frame-options|email|metagenerator|frame|cookies|x-xss-protection|via-proxy|httponly|poweredby|x-ua-compatible|x-powered-by|passwordfield|content-language|meta-author|opensearch|x-hacker|access-control-allow-methods|mysql|php|pwa|webpack|json-ld|rss|module federation|priority hints|cart functionality|core-js|google hosted libraries|jquery cdn|jsdelivr|cdnjs|unpkg|babel|java|ruby|python|node\.js|perl|cfml)$/;
  const norm = (n) => {
    const x = n
        .replace(/:[\d.]+.*$/, "")
        .toLowerCase()
        .trim(),
      bare = x === "contact form 7" ? x : x.replace(/ v?\.?\d[\w.+-]*$/, "");
    return SAME[bare] ?? bare;
  };
  const pages = recorded().filter((r) => r.html),
    named = {},
    called = new Map(), // (each product the way the first program that names it writes it)
    put = (who, h, names) => {
      const all = (named[who] ??= new Map()).get(h) ?? new Set();
      for (const name of names) {
        const n = norm(name);
        if (NONE.test(n)) continue;
        all.add(n);
        if (!called.has(n)) called.set(n, name.replace(/:[\d.]+.*$| v?\.?\d+\.[\w.+-]*$/, "").trim());
      }
      named[who].set(h, all);
    };
  for (const r of pages)
    put(
      "coldblood",
      r.host,
      dissect({ ...r, records: [] }).map((f) => f.name),
    ); // (the page alone: the name records of a domain are no part of what the others look at)
  const lines = (f) =>
    readFileSync(f, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l));
  const READ = {
    httpx: (f) => lines(f).map((x) => [host(x.input), x.tech ?? []]),
    webanalyze: (f) => lines(f).map((x) => [host(x.hostname), (x.matches ?? []).map((m) => m.app_name)]),
    whatweb: (f) =>
      JSON.parse(
        readFileSync(f, "utf8")
          .trim()
          .replace(/^\[?/, "[")
          .replace(/,?\s*\]?$/, "]"),
      )
        .filter((x) => x.target)
        .map((x) => [host(x.target), Object.keys(x.plugins ?? {})]),
  };
  for (const r of rest.filter((x) => !x.startsWith("page="))) {
    const [who, file] = [r.slice(0, r.indexOf("=")), r.slice(r.indexOf("=") + 1)];
    for (const [h, names] of READ[who](file)) put(who, h, names);
  }
  const who = Object.keys(named),
    has = (w, h, n) => named[w].get(h)?.has(n);
  console.log(`${pages.length} front pages\n\n| | Named | Of those two others agree on |\n|---|---:|---:|`);
  for (const w of who) {
    const others = who.filter((x) => x !== w),
      agreed = pages.flatMap(({ host: h }) =>
        [...new Set(others.flatMap((o) => [...(named[o].get(h) ?? [])]))]
          .filter((n) => others.filter((o) => has(o, h, n)).length > 1)
          .map((n) => [h, n]),
      );
    console.log(
      `| ${w} | ${[...named[w].values()].reduce((n, x) => n + x.size, 0)} | ${agreed.filter(([h, n]) => has(w, h, n)).length} of ${agreed.length} |`,
    );
  }
  // For the page: website after website everything that any of them names there, and for each program a sign whether it named it. Of the websites only their number is told.
  const page = rest.find((x) => x.startsWith("page="))?.slice(5);
  if (page) {
    const finds = pages.flatMap(({ host: h }, i) => [...new Set(who.flatMap((w) => [...(named[w].get(h) ?? [])]))].map((n) => [n, h, i])),
      hex = (bits) => bits.replace(/.{1,4}/g, (x) => parseInt(x.padEnd(4, "0"), 2).toString(16)),
      products = [...new Set(finds.map(([n]) => n))];
    writeFileSync(
      page,
      JSON.stringify({
        at: "31 December 2026",
        sites: pages.length,
        products: products.map((n) => called.get(n)),
        finds: finds.map(([n, , i]) => [products.indexOf(n), i]),
        lanes: who.map((w) => ({ id: w, right: finds.filter(([n, h]) => has(w, h, n)).length })),
        readers: who.map((w) => hex(finds.map(([n, h]) => Number(Boolean(has(w, h, n)))).join(""))),
      }),
    );
    console.log(`\n${page}: ${finds.length} findings of ${products.length} products`);
  }
} else console.log("record, serve or count: the first lines of this file say how");
