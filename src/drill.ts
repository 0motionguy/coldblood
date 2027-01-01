// A deeper cut than the autopsy. The page's own programs are read as well, for what they talk to: the addresses they ask for data, the lines they keep open, the libraries they carry and in which
// version, the routes of the site, what they make of the browser. And how all of it travels: protocol, packing, what may be kept and for how long, and what the site says to programs like ours.
// Asked for are the files the page itself loads and five that stand there for visitors like us (robots.txt, llms.txt, security.txt, an API catalog, the card of an MCP server). No address that is
// found is tried, what looks like a key is not told, and every finding says where it stands.
import { examine, signsOf, type Autopsy, type Finding } from "./autopsy.ts";
import { render, type Heard, type Opened } from "./chrome.ts";
import { places, select, WORK } from "./engine.ts";
import { decode, get, greeting, type Got, type Greeting } from "./net.ts";
import type { ReadOptions } from "./read.ts";
import { mayRead, parseRobots } from "./robots.ts";

/** An address a program asks for data. `method`: empty where only the address stands. `{}` is what the program puts in, also as its beginning: `{endpoint}/v3/items`. */
export type Door = {
  method: string;
  address: string;
  where: string;
  /** The page asked for it while it opened (`live`): what came back. */ asked?: string;
  /** And the names of the fields that came. */ gives?: string;
};
/** A line that stays open: a WebSocket, a stream of events, or the service that keeps it. */
export type Line = {
  name: string;
  address: string;
  where: string;
  /** The page opened it (`live`): how many messages came. */ messages?: number;
  /** And the fields of the first. */ gives?: string;
};
export type Library = { name: string; version: string; where: string };
export type Drill = Autopsy & {
  doors: Door[];
  lines: Line[];
  libraries: Library[];
  /** Names of its GraphQL questions. */
  operations: string[];
  /** Functions on its server that its programs call by name: server actions, tRPC. */
  functions: string[];
  /** Pages of the site that its programs know. */
  routes: string[];
  /** Hosts its own security rule lets the page talk to. */
  hosts: string[];
  /** What its programs make of the browser: workers, WebAssembly, IndexedDB ... */
  runs: { name: string; where: string }[];
  /** How the page opened in the browser of this computer (`live`). */
  opened?: Opened;
  loading: Partial<Greeting> & {
    /** It offers HTTP/3 as well. */ h3: boolean;
    firstByteMs: number;
    pageBytes: number;
    pagePacked: number;
    packing: string;
    scripts: number;
    read: number;
    scriptBytes: number;
    scriptsPacked: number;
    blocking: number;
    /** The three largest. */ heavy: { file: string; bytes: number }[];
    /** Programs that name a source map. */ maps: number;
  };
  keeping: {
    page: string;
    edge?: string;
    age?: number;
    /** Scripts that may be kept for a month or longer, of those that were read. */ long: number;
    worker: boolean;
  };
  guards: string[];
  says: {
    robots: boolean;
    sitemaps: number;
    llms: boolean;
    security: boolean;
    catalog: boolean;
    /** Name of the MCP server it has a card for. */ mcp?: string;
    /** AI programs that its robots.txt turns away. */ away: string[];
    /** Its own words on what may be done with its pages. */ signal?: string;
  };
  ms: number;
};
export type Scan = Pick<Drill, "doors" | "lines" | "libraries" | "operations" | "functions" | "routes" | "runs"> & {
  talks: Set<string>;
  files: Set<string>;
};

/** Pure: a drill as a person reads it, the first `most` of each kind. */
export function drillText(d: Drill, most = 20): string {
  const kb = (n: number) => `${n < 10_000 ? (n / 1000).toFixed(1) : Math.round(n / 1000).toLocaleString("en-US")} KB`,
    ms = (n: number) => `${n.toLocaleString("en-US")} ms`,
    l = d.loading,
    k = d.keeping,
    o = d.opened;
  const table = (name: string, rows: string[][], all = rows.length) => {
    const some = rows.slice(0, most),
      wide = some[0]?.map((_, i) => Math.min(60, Math.max(...some.map((r) => r[i].length)))) ?? [];
    return [
      ...some.map(
        (r, i) => `  ${(i ? "" : name).padEnd(12)}${r.map((x, j) => (j < r.length - 1 ? `${x.padEnd(wide[j])}  ` : x)).join("")}`,
      ),
      ...(all > some.length ? [`${"".padEnd(14)}and ${all - some.length} more`] : []),
    ];
  };
  const names = (name: string, l: string[]) =>
    l.length ? [`  ${name.padEnd(12)}${l.slice(0, most).join(", ")}${l.length > most ? ` and ${l.length - most} more` : ""}`] : [];
  const says = [
    d.says.robots && "robots.txt",
    d.says.sitemaps && `${d.says.sitemaps} sitemap${d.says.sitemaps > 1 ? "s" : ""}`,
    d.says.llms && "llms.txt",
    d.says.security && "security.txt",
    d.says.catalog && "an API catalog",
    d.says.mcp && `an MCP server (${d.says.mcp})`,
    d.says.signal && `"${d.says.signal}"`,
  ].filter((x): x is string => !!x);
  const kinds = [...new Set(d.found.map((f) => f.kind))];
  return [
    `${d.url}  HTTP ${d.status}, ${(d.ms / 1000).toFixed(1)} s: the page and ${l.read} of its programs`,
    ...kinds.flatMap((x) =>
      table(
        x,
        d.found.filter((f) => f.kind === x).map((f) => [f.name, f.where]),
      ),
    ),
    ...table(
      "data doors",
      d.doors.map((x) => [
        x.method || "?",
        x.address,
        x.gives ? `gives ${short(x.gives, 160)}` : x.asked && !x.where.startsWith("asked") ? `(asked: ${x.asked}) ${x.where}` : x.where,
      ]),
    ),
    ...names("GraphQL", d.operations),
    ...names("functions", d.functions),
    ...table(
      "open lines",
      d.lines.map((x) => [
        x.name,
        x.address,
        `${x.messages ? `${x.messages} messages${x.gives ? ` like ${short(x.gives, 140)}` : ""}; ` : ""}${x.where}`,
      ]),
    ),
    ...table(
      "carries",
      d.libraries.map((x) => [`${x.name} ${x.version}`.trim(), x.where]),
    ),
    ...table(
      "runs with",
      d.runs.map((x) => [x.name, x.where]),
    ),
    ...names("routes", d.routes),
    ...names("may talk to", d.hosts),
    `  loading     ${[l.protocol && `${l.protocol}${l.h3 ? ", offers HTTP/3" : ""}`, l.tls && `${l.tls} by ${l.issuer} until ${l.until}`, `first byte ${ms(l.firstByteMs)}`, `page ${kb(l.pageBytes)}${l.packing === "none" ? ", not packed" : ` as ${kb(l.pagePacked)} (${l.packing})`}`, `${l.scripts} programs named${l.blocking ? `, ${l.blocking} hold the page up` : ""}`, l.read ? `${l.read} read: ${kb(l.scriptBytes)} as ${kb(l.scriptsPacked)}` : ""].filter(Boolean).join(", ")}`,
    ...(l.heavy.length
      ? [
          `  heaviest    ${l.heavy.map((x) => `${x.file} ${kb(x.bytes)}`).join(", ")}${l.maps ? `; ${l.maps} name${l.maps === 1 ? "s" : ""} a source map` : ""}`,
        ]
      : []),
    ...(o
      ? [
          `  opened      first words after ${ms(o.firstMs)}, the largest thing after ${ms(o.largestMs)}, everything after ${ms(o.loadedMs)}; its programs ran ${ms(o.programsMs)}, laying out took ${ms(o.layoutMs)}; ${o.elements.toLocaleString("en-US")} elements, ${Math.round(o.memory / 1e6)} MB of memory, ${o.requests} questions, ${kb(o.bytes)}`,
        ]
      : []),
    ...(o?.again
      ? [
          `  again       first words after ${ms(o.again.firstMs)}, the largest thing after ${ms(o.again.largestMs)}, everything after ${ms(o.again.loadedMs)}; ${o.again.requests} questions, ${kb(o.again.bytes)}: ${o.bytes ? Math.round((1 - o.again.bytes / o.bytes) * 100) : 0} % came out of the browser's cache`,
        ]
      : []),
    `  keeping     page: ${k.page}${k.edge ? `; at the edge: ${k.edge}${k.age === undefined ? "" : `, ${k.age} s old`}` : ""}${l.read ? `; ${k.long} of ${l.read} programs for a month or longer` : ""}${k.worker ? "; a service worker" : ""}`,
    ...names("guards", d.guards),
    ...names("says", says),
    ...names("turns away", d.says.away),
    ...d.notes.map((n) => `  (${n})`),
  ].join("\n");
}

// ---------- what the programs say: a sealed engine reads them (engine/places), here it is put together ----------

const short = (s: string, most = 110) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > most ? `${t.slice(0, most - 1)}…` : t;
};
/** An address as it is told: without keys, of its question only the names. None when it is none for data. */
export const plain = (address: string): string | undefined =>
  places<string | null>((e, at, room, bytes) => e.places_plain(at, room, bytes), address) ?? undefined;
/** A beginning that the program puts in. */
const LEAD = /^\{[^}]*\}(?=\/)/;
/** What one program says, each list in the order in which it stands there. */
type Told = {
  doors: [method: string, address: string, where: string][];
  /** Another service's client that it carries along, and how many addresses were left out as that service's. */
  client: [] | [string, number];
  talks: string[];
  lines: [name: string, address: string, where: string][];
  runs: [name: string, where: string][];
  libraries: [name: string, version: string, where: string][];
  operations: string[];
  functions: string[];
  routes: string[];
  files: string[];
};
export const nothing = (): Scan => ({
  doors: [],
  lines: [],
  libraries: [],
  operations: [],
  functions: [],
  routes: [],
  runs: [],
  talks: new Set(),
  files: new Set(),
});
/** Engine steps for one of them: most take a hundredth of it, one made to be slow is over after half a second. */
const workFor = (text: { length: number }): bigint => 2n * WORK + 200n * BigInt(text.length);
/** Pure: what a program says of whom it talks to, added to what the others said: the first place where something stands is the one that is told. */
export function scan(file: string, program: string | Uint8Array, all: Scan = nothing()): Scan {
  const said = places<Told>(
    (e, at, room, bytes, name, letters) => e.places_tell(at, room, bytes, name, letters),
    program,
    file,
    workFor(program),
  );
  return add(said, all);
}
type InPage = Told & { tags: [method: string, address: string, attribute: string][]; ahead: boolean; forms: boolean };
/** Pure: what the programs say that stand in a page itself, the addresses for data in its tags, whether it has the next page loaded ahead and a form that is a tool for agents. */
export const inPage = (html: string): InPage =>
  places<InPage>((e, at, room, bytes) => e.places_page(at, room, bytes), html, "", workFor(html));
function add(said: Told, all: Scan): Scan {
  const end = (a: string) => a.replace(LEAD, ""),
    path = (a: string) => end(a).split("?")[0];
  for (const [method, address, where] of said.doors) {
    if (all.doors.length > 2_000) break;
    // (one without a method says no more than one with, nor one without the names of its question, nor one with an unknown beginning)
    const mine = end(address),
      own = path(address),
      same = all.doors.filter((d) => path(d.address) === own);
    if (same.some((d) => (end(d.address) === mine && d.method === method) || (!method && (end(d.address) === mine || own === mine))))
      continue;
    const bare = same.find((d) => !d.method && (end(d.address) === mine || end(d.address) === own));
    if (bare) Object.assign(bare, { method, address: LEAD.test(address) ? bare.address.replace(own, () => mine) : address });
    else all.doors.push({ method, address, where });
  }
  const [client, kept] = said.client;
  if (client && kept) {
    const known = all.libraries.find((l) => l.name === client),
      where = `${kept + Number(/^\d+/.exec(known?.where ?? "")?.[0] ?? 0)} addresses of that service, none of this site's own`;
    if (known) known.where = where;
    else all.libraries.push({ name: client, version: "", where });
  }
  for (const t of said.talks) if (all.talks.size < 5_000) all.talks.add(t);
  for (const [name, address, where] of said.lines)
    if (!all.lines.some((l) => l.name === name && (l.address === address || !address))) all.lines.push({ name, address, where });
  for (const [name, where] of said.runs) if (!all.runs.some((r) => r.name === name)) all.runs.push({ name, where });
  for (const [name, version, where] of said.libraries)
    if (!all.libraries.some((l) => l.name.toLowerCase() === name.toLowerCase())) all.libraries.push({ name, version, where });
  const more = (to: string[], from: string[], most: number) => {
    for (const x of from) if (to.length < most && !to.includes(x)) to.push(x);
  };
  more(all.operations, said.operations, 2_000);
  more(all.functions, said.functions, 500);
  more(all.routes, said.routes, 2_000);
  for (const f of said.files) if (all.files.size < 1_000) all.files.add(f);
  return all;
}

// ---------- asking the site ----------

/** Counting, advertising, chat and consent: programs of other companies on the page, which say nothing of this site. */
const OTHERS =
  /(?:^|\.)(?:googletagmanager|google-analytics|googleadservices|googlesyndication|doubleclick|gstatic|google|facebook|hotjar|clarity|segment|intercom(?:cdn)?|zdassets|zendesk|hubspot|hs-(?:scripts|analytics|banner)|hsforms|onetrust|cookielaw|cookiebot|usercentrics|optimizely|launchdarkly|stripe|recaptcha|hcaptcha|cloudflare|cloudflareinsights|newrelic|nr-data|datadoghq(?:-browser-agent)?|sentry-cdn|typekit|youtube|vimeo|twitter|ads-twitter|linkedin|licdn|tiktok|pinterest|bing|marketo|drift|qualified|6sc|clearbit(?:scripts)?|amplitude|mxpnl|mixpanel|fullstory|heapanalytics|pendo|trustpilot|osano|transcend(?:-cdn)?|sentry|posthog|plausible|statsigapi)\.(?:com|net|io|co|org|ms|us|eu|cn|be)$/i;
/** Whether a host is one of those. On their own websites they are at home. */
export const foreign = (host: string, home: string): boolean =>
  OTHERS.test(host) && host.split(".").slice(-2).join() !== home.split(".").slice(-2).join();
/** AI programs by the names they give a robots.txt. */
const AI = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "Google-Extended",
  "PerplexityBot",
  "CCBot",
  "Applebot-Extended",
  "meta-externalagent",
  "Amazonbot",
  "Bytespider",
];
/** Where a name in a program leads: programs say "assets/x.js" and mean the folder the other programs lie in. */
export function fileAt(name: string, from: string): string | undefined {
  if (/^\.{0,2}\//.test(name)) return URL.parse(name, from)?.href;
  const u = new URL(from),
    next = u.pathname.indexOf("/_next/"),
    first = `/${name.split("/")[0]}/`,
    at = u.pathname.indexOf(first);
  return next >= 0 && !name.startsWith("_next/")
    ? u.origin + u.pathname.slice(0, next + 7) + name
    : at >= 0
      ? u.origin + u.pathname.slice(0, at + 1) + name
      : name.startsWith("_next/")
        ? `${u.origin}/${name}`
        : undefined;
}
/** Whether an address that was asked is this pattern of one: then the beginning that the program put in, which is empty when it puts none in. (Part by part, for no brace reaches over a "/".) */
export function fits(pattern: string, path: string): string | undefined {
  const p = pattern.split("?")[0],
    lead = LEAD.exec(p)?.[0].length ?? 0,
    want = p.slice(lead).split("/"),
    is = path.split("/"),
    from = is.length - want.length;
  if (lead ? from < 0 : from) return undefined;
  const one = (pattern: string, s: string): boolean => {
    const [first, ...more] = pattern.split(/\{[^}]*\}/),
      last = more.pop();
    if (last === undefined) return s === first;
    if (!s.startsWith(first) || s.length < first.length + last.length || !s.endsWith(last)) return false;
    let at = first.length;
    for (const x of more) {
      const i = s.indexOf(x, at);
      if (i < 0) return false;
      at = i + x.length;
    }
    return at <= s.length - last.length;
  };
  return want.every((x, i) => (lead && !i) || one(x, is[from + i])) ? is.slice(0, from + (lead ? 1 : 0)).join("/") : undefined;
}
const seconds = (rule: string) => Number(/(?:^|[\s,])(?:s-)?max-?age=(\d+)/i.exec(rule)?.[1] ?? 0);
const header = (g: Got, name: string) => String(g.headers[name] ?? "");
const json = (text: string): any => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
/** Of all that a page needs from outside: marks in its head that lead to its data or its programs. */
const MARKS = {
  wp: 'link[rel="https://api.w.org/"] @href',
  apis: ['link[rel="service-desc"],link[rel="api-catalog"],link[rel="service-doc"] @href'],
  feeds: [
    'link[rel="alternate"][type="application/rss+xml"],link[rel="alternate"][type="application/atom+xml"],link[rel="alternate"][type="application/feed+json"],link[type="application/opensearchdescription+xml"] @href',
  ],
  json: ['link[rel="alternate"][type="application/json"],link[rel="alternate"][type="application/activity+json"] @href'],
  text: ['link[rel="alternate"][type="text/markdown"] @href'],
  srcs: ["script[src] @src"],
  ahead: ['link[rel="modulepreload"],link[rel="preload"][as="script"] @href'],
  base: "base @href",
  head: "head script[src]:not([async]):not([defer]):not([type=module]) #",
  rules: 'meta[http-equiv="content-security-policy" i] @content',
} as const;

export type DrillOptions = Pick<ReadOptions, "timeoutMs" | "private" | "signal"> & {
  /** So many of the page's programs are read at the most. */ files?: number;
  /** Also open the page in the browser on this computer and listen to what it asks for. */ live?: boolean;
  /** And open it a second time: what does the browser's cache save? */ twice?: boolean;
};
export async function drill(site: string, o: DrillOptions = {}): Promise<Drill> {
  const t0 = performance.now(),
    most = o.files ?? 200,
    until = t0 + (o.timeoutMs ?? 20_000),
    ask = { private: o.private, signal: o.signal, many: true, headers: { accept: "*/*" } };
  let firstByteMs = 0;
  const { got, html, ...looked } = await examine(site, { ...o, many: true, heard: (ms) => (firstByteMs = Math.round(ms)) }),
    here = new URL(got.url),
    all = nothing();
  const {
    srcs,
    ahead,
    base,
    head,
    rules,
    wp,
    feeds,
    apis,
    json: asJson,
    text: asText,
  } = html
    ? select(html, MARKS)
    : { srcs: [], ahead: [], base: null, head: 0, rules: null, wp: null, feeds: [], apis: [], json: [], text: [] };
  const own = (address: string) => (address.startsWith(`${here.origin}/`) ? address.slice(here.origin.length) : address);
  /** A door that the site itself names for everybody. */
  const named = (address: unknown, method: string, where: string) => {
    const u = typeof address === "string" ? URL.parse(address, got.url) : null,
      told = u && /^https?:$/.test(u.protocol) ? plain(u.href) : undefined;
    if (told && !all.doors.some((d) => own(d.address) === own(told))) all.doors.push({ method, address: told, where });
  };
  let inside: Pick<InPage, "tags" | "ahead" | "forms"> = { tags: [], ahead: false, forms: false };
  try {
    const page = inPage(html);
    add(page, all);
    inside = page;
  } catch {
    looked.notes.push("the programs in the page itself take too much work to read");
  }
  named(wp, "GET", "the page: WordPress names it");
  for (const f of feeds.slice(0, 20)) named(f, "GET", "the page: a feed or a search the page offers");
  for (const a of apis.slice(0, 20)) named(a, "GET", "the page: what it says of its API");
  for (const j of asJson.slice(0, 5)) named(j, "GET", "the page: itself as JSON");
  for (const t of asText.slice(0, 5)) named(t, "GET", "the page: itself as Markdown");
  for (const [method, address, attribute] of inside.tags) named(address, method, `the page: in its attribute ${attribute}`);
  for (const m of header(got, "link")
    .slice(0, 8_000)
    .matchAll(/<([^<>]{1,300})>\s?;[^,<>]{0,200}\brel="?(service-desc|service-doc|api-catalog|https:\/\/api\.w\.org\/)"?/gi))
    named(m[1], "GET", `header link: rel="${m[2]}"`);
  if (inside.ahead)
    all.runs.push({ name: "speculation rules", where: 'the page: <script type="speculationrules">, the next page is loaded ahead' });
  if (inside.forms && !all.runs.some((r) => r.name === "WebMCP tools"))
    all.runs.push({ name: "WebMCP tools", where: "the page: <form toolname=...>" });

  // the page's own programs, two dozen at once over one line where the host can: those it names, then those that they name
  const root = URL.parse(base ?? "", got.url)?.href ?? got.url,
    known = new Set<string>(),
    line: string[] = [],
    took = { read: 0, bytes: 0, packed: 0, long: 0, maps: 0, broke: 0, heavy: [] as { file: string; bytes: number }[] };
  const load = (address: string | undefined) => {
    const u = address ? URL.parse(address, root) : null;
    if (!u || !/^https?:$/.test(u.protocol) || known.has(u.href) || known.size >= 2_000 || foreign(u.hostname, here.hostname)) return;
    known.add(u.href);
    line.push(u.href);
  };
  for (const s of [...srcs, ...ahead]) load(s ?? undefined);
  const scripts = new Set(srcs).size,
    beside = [root, ...line.slice(0, 5)];
  for (const f of all.files) load(beside.map((p) => fileAt(f, p)).find(Boolean));
  all.files.clear();
  const one = async (url: string): Promise<void> => {
    const r = await get(url, { ...ask, timeoutMs: Math.max(500, Math.min(10_000, until - performance.now())), maxBytes: 6_000_000 }).catch(
      () => undefined,
    );
    if (!r || r.status !== 200 || /html/i.test(r.type)) return;
    const path = decodeURIComponent(new URL(url).pathname),
      file = short(path.split("/").at(-1) || "script", 40),
      utf8 = !/charset=\s*"?(?!utf-?8)\w/i.test(r.type);
    took.read++;
    took.bytes += r.body.length;
    took.packed += r.wire;
    took.heavy.push({ file, bytes: r.body.length });
    if (seconds(header(r, "cache-control")) >= 30 * 86_400) took.long++;
    if (/\/\/[#@] sourceMappingURL=(?!data:)/.test(Buffer.from(r.body.subarray(-500)).toString("latin1")) || header(r, "sourcemap"))
      took.maps++;
    try {
      scan(file, utf8 ? r.body : decode(r.body, r.type), all);
    } catch {
      took.broke++;
    }
    const route = /\/_next\/static\/chunks\/app\/(.*)\/page-\w+\.js$/.exec(path)?.[1];
    if (route !== undefined) {
      const r = `/${route
        .split("/")
        .filter((p) => !/^[(@]/.test(p))
        .join("/")}`;
      if (!all.routes.includes(r)) all.routes.push(r);
    }
    for (const f of all.files) load(fileAt(f, url));
    all.files.clear();
  };
  const crew = () =>
    new Promise<void>((done) => {
      let next = 0,
        busy = 0;
      const go = () => {
        for (; busy < 24 && next < line.length && next < most && took.bytes < 40_000_000 && performance.now() < until - 500; busy++)
          void one(line[next++])
            .catch((e: Error) => looked.notes.push(e.message))
            .finally(() => {
              busy--;
              go();
            });
        if (!busy) done();
      };
      go();
    });
  const file = (path: string) =>
    get(new URL(path, got.url), { ...ask, timeoutMs: 6_000, maxBytes: 500_000 }).then(
      (r) => (r.status === 200 && !/html/i.test(r.type) ? decode(r.body, r.type) : ""),
      () => "",
    );
  const [, robots, llms, security, catalog, mcp, hello] = await Promise.all([
    crew(),
    file("/robots.txt"),
    file("/llms.txt"),
    file("/.well-known/security.txt"),
    file("/.well-known/api-catalog").then(json),
    file("/.well-known/mcp/server-card.json").then(json),
    here.protocol === "https:" ? greeting(here, o).catch(() => undefined) : undefined,
  ]);

  // what the site offers to programs, in its own words
  const apiList = [catalog?.linkset ?? []].flat().slice(0, 50),
    server =
      mcp && typeof mcp === "object" ? short(String(mcp.serverInfo?.title ?? mcp.serverInfo?.name ?? mcp.title ?? mcp.name ?? ""), 60) : "";
  for (const x of apiList) {
    named(x?.anchor, "", "its API catalog");
    for (const d of [x?.["service-desc"] ?? []].flat().slice(0, 5)) named(d?.href, "GET", "its API catalog: what the API can do");
  }
  if (server) named(mcp.transport?.endpoint ?? mcp.remotes?.[0]?.url ?? mcp.url, "POST", `the card of its MCP server ${server}`);
  const law = parseRobots(robots),
    signal = /^content-signal:\s*(\S.{0,120})/im.exec(robots)?.[1].trim() ?? header(got, "content-signal").slice(0, 120);

  // what the page really asks for while it opens
  for (const d of all.doors) d.address = own(d.address);
  all.doors = all.doors.filter(
    (d) =>
      d.method ||
      !/^\/(?:api|v\d{1,2})\/?$/.test(d.address) ||
      !all.doors.some((x) => x.address.length > d.address.length && x.address.startsWith(d.address)),
  ); // (the beginning of all the others)
  const opened: Partial<Opened> = {};
  if (o.live || o.twice) {
    const talk: Heard[] = [];
    await render(here, { timeoutMs: 15_000, private: o.private, talk, opened, twice: o.twice }).catch((e: Error) =>
      looked.notes.push(`not opened in a browser: ${e.message}`),
    );
    for (const h of talk) {
      const u = URL.parse(h.url),
        address = !u || foreign(u.hostname, here.hostname) || u.pathname.startsWith("/cdn-cgi/") ? undefined : plain(h.url),
        came = `${h.status ? `HTTP ${h.status}` : "no answer yet"}${h.type ? `, ${h.type}` : ""}`,
        gives = h.gives && { gives: h.gives };
      if (!address) continue;
      if (h.page || /x-component/.test(h.type)) {
        const route = own(address).split("?")[0];
        if (route.startsWith("/") && !all.routes.includes(route)) all.routes.push(route);
        continue;
      }
      const path = own(address).split("?")[0],
        may = h.kind === "data" ? all.doors.filter((d) => (!d.method || d.method === h.method) && fits(d.address, path) !== undefined) : [],
        door = may.find((d) => !LEAD.test(d.address)) ?? may[0];
      if (door)
        Object.assign(door, {
          method: h.method,
          address: door.address.replace(LEAD, () => fits(door.address, path)!),
          asked: came,
          ...gives,
        });
      else if (h.kind === "data")
        all.doors.push({ method: h.method, address: own(address), where: `asked while the page opened: ${came}`, asked: came, ...gives });
      else {
        // (one that the program puts together, or says nothing of, gets the address it really had)
        const name = h.kind === "socket" ? "WebSocket" : "Event stream",
          bare = (a: string) => a.replace(/^wss?:/, ""),
          same = all.lines.filter((x) => x.name === name && x.messages === undefined),
          l = same.find((x) => fits(bare(x.address), bare(path)) !== undefined) ?? same.find((x) => !x.address),
          heard = { address: own(address), messages: h.messages, ...gives };
        if (l) Object.assign(l, heard);
        else if (!all.lines.some((x) => x.name === name && x.address === heard.address))
          all.lines.push({ name, where: "opened while the page loaded", ...heard });
      }
    }
  }

  if (took.broke) looked.notes.push(`${took.broke} of its programs took too much work to read`);

  // what its own security rule allows it to talk to
  const csp = header(got, "content-security-policy") || header(got, "content-security-policy-report-only") || (rules ?? ""),
    allowed =
      /(?:^|;)\s*connect-src\s([^;]*)/i
        .exec(csp)?.[1]
        .split(/\s+/)
        .filter((x) => /^(?:(?:https?|wss?):\/\/)?[\w*-]+(?:\.[\w*-]+)+/.test(x)) ?? [];
  for (const x of allowed)
    if (/^wss?:/i.test(x) && !all.lines.some((l) => l.address === x))
      all.lines.push({ name: "WebSocket", address: x.slice(0, 200), where: "content-security-policy: connect-src" });
  const signs = signsOf([...all.talks].join("\n"), "a program of the page names"),
    found: Finding[] = [...looked.found, ...signs.filter((f) => !looked.found.some((x) => x.kind === f.kind && x.name === f.name))];
  const said = (name: string) => !!header(got, name),
    days = Math.round(seconds(header(got, "strict-transport-security")) / 86_400);
  const edge = ["cf-cache-status", "x-vercel-cache", "x-cache", "x-cache-status", "x-nextjs-cache", "cdn-cache"]
    .map((h) => header(got, h))
    .find(Boolean);
  return {
    ...looked,
    found,
    doors: all.doors.sort(
      (a, b) => Number(!!b.asked) - Number(!!a.asked) || Number(!!b.method) - Number(!!a.method) || a.address.localeCompare(b.address),
    ),
    lines: all.lines.filter((l) => l.address || !all.lines.some((x) => x.name === l.name && x.address)),
    libraries: all.libraries,
    operations: all.operations,
    functions: all.functions,
    routes: all.routes.sort(),
    hosts: [...new Set(allowed)].slice(0, 200),
    runs: all.runs,
    ...(opened.loadedMs !== undefined && { opened: opened as Opened }),
    loading: {
      ...hello,
      h3: /\bh3(?:-\d+)?=/.test(header(got, "alt-svc")),
      firstByteMs,
      pageBytes: got.body.length,
      pagePacked: got.wire,
      packing: header(got, "content-encoding") || "none",
      scripts,
      read: took.read,
      scriptBytes: took.bytes,
      scriptsPacked: took.packed,
      blocking: head,
      heavy: took.heavy.sort((a, b) => b.bytes - a.bytes).slice(0, 3),
      maps: took.maps,
    },
    keeping: {
      page: header(got, "cache-control") || "not said",
      ...(edge && { edge: short(edge, 40) }),
      ...(said("age") && { age: Number(header(got, "age")) || 0 }),
      long: took.long,
      worker: all.runs.some((r) => r.name === "service worker"),
    },
    guards: [
      days && `HTTPS only, kept ${days} days`,
      said("content-security-policy") || rules
        ? "content rules (CSP)"
        : said("content-security-policy-report-only") && "content rules, reported only",
      (said("x-frame-options") || /frame-ancestors/i.test(csp)) && "not to be framed",
      said("x-content-type-options") && "no guessing of types",
      said("referrer-policy") && "referrer policy",
      said("permissions-policy") && "permissions policy",
      said("cross-origin-opener-policy") && "own window group",
    ].filter((x): x is string => !!x),
    says: {
      robots: !!robots,
      sitemaps: (robots.match(/^sitemap:/gim) ?? []).length,
      llms: llms.length > 20,
      security: /^contact:/im.test(security),
      catalog: apiList.length > 0,
      ...(server && { mcp: server }),
      away: AI.filter((name) => !mayRead(law, name, "/")),
      ...(signal && { signal }),
    },
    ms: Math.round(performance.now() - t0),
  };
}
