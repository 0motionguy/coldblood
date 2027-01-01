// A deeper cut than the autopsy. The page's own programs are read as well, for what they talk to: the addresses they ask for data, the lines they keep open, the libraries they carry and in which
// version, the routes of the site, what they make of the browser. And how all of it travels: protocol, packing, what may be kept and for how long, and what the site says to programs like ours.
// Asked for are the files the page itself loads and five that stand there for visitors like us (robots.txt, llms.txt, security.txt, an API catalog, the card of an MCP server). No address that is
// found is tried, what looks like a key is not told, and every finding says where it stands.
import { examine, signsOf, type Autopsy, type Finding } from "./autopsy.ts";
import { render, type Heard, type Opened } from "./chrome.ts";
import { broke, placesIn, select } from "./engine.ts";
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

// ---------- reading a program: pure ----------

/** Letters that mean nothing else within quotes, taken at one stroke. */
const RUN = /[^"'`\\$\s<>|^]{1,400}/y;
/** The text in quotes that begins here, `{name}` where the program puts something in, and where it ends. Nothing when it is no address: a space in it, or no end within 400 letters. */
function quoted(code: string, at: number): { text: string; end: number } | undefined {
  const quote = code[at],
    inner = code[at - 1] === "\\"; // inner: a text within a text, "{\"url\":\"/api/x\"}"
  if (quote !== '"' && quote !== "'" && quote !== "`") return undefined;
  let out = "";
  for (let i = at + 1; i < code.length && i < at + 400; i++) {
    RUN.lastIndex = i;
    const run = RUN.exec(code)?.[0];
    if (run) {
      out += run;
      i += run.length;
      if (i >= at + 400) return undefined;
    }
    const c = code[i];
    if (c === quote) return { text: out, end: i + 1 };
    if (c === "\\") {
      if (inner && code[i + 1] === quote) return { text: out.replace(/\\+$/, ""), end: i + 2 };
      const letter = /^\\u([0-9a-f]{4})/i.exec(code.slice(i, i + 6))?.[1];
      out += letter ? String.fromCharCode(parseInt(letter, 16)) : (code[i + 1] ?? "");
      i += letter ? 5 : 1;
    } else if (c === "$" && quote === "`" && code[i + 1] === "{") {
      let deep = 1,
        j = i + 2;
      for (; j < code.length && j < i + 200 && deep; j++) deep += code[j] === "{" ? 1 : code[j] === "}" ? -1 : 0;
      if (deep) return undefined;
      const name = /([A-Za-z_$][\w$]*)(?:\([^()]*\))?$/.exec(code.slice(i + 2, j - 1))?.[1] ?? "";
      out += name.length > 2 ? `{${name}}` : "{}";
      i = j - 1;
    } else if (/[\s<>|^]/.test(c)) return undefined;
    else out += c;
  }
  return undefined;
}
const PUT_IN = /[\w$]+(?:\.[\w$]+){0,6}(?:\([\w$.,]{0,60}\))?/y;
/** An address with everything the program joins on to it: `"/users/" + id + "/posts"` is /users/{id}/posts. */
export function joined(code: string, at: number): { text: string; end: number } | undefined {
  const first = quoted(code, at);
  if (!first) return undefined;
  let { text, end } = first,
    inside = false; // inside: between the brackets of concat, where a comma joins
  for (let n = 0; n < 12; n++) {
    if (inside && code[end] === ")") {
      inside = false;
      end++;
      continue;
    }
    const step = (inside ? /^\s?,\s?/ : /^\s?(?:\+|\.concat\()\s?/).exec(code.slice(end, end + 12));
    if (!step) break;
    inside ||= step[0].includes("concat");
    const next = end + step[0].length,
      more = quoted(code, next);
    if (more) text += more.text;
    PUT_IN.lastIndex = next;
    const name = more ? undefined : PUT_IN.exec(code)?.[0];
    if (!more) text += `{${/([A-Za-z_$][\w$]{2,})(?:\([^()]*\))?$/.exec(name ?? "")?.[1] ?? ""}}`;
    end = more?.end ?? next + (name?.length ?? 0);
    if (!more && !name) break;
  }
  return { text, end };
}
export const textAt = (code: string, at: number): string | undefined => joined(code, at)?.text;
/** How a program asks, by what stands behind the address: a word; `none` when it says nothing of it; nothing when that cannot be seen. */
function methodAt(code: string, end: number, none: string): string {
  const rest = code.slice(end, end + 500);
  if (/^\s*\)/.test(rest)) return none;
  if (!/^\s*,\s*\{/.test(rest)) return "";
  let deep = 0,
    own = "";
  for (const c of rest.slice(rest.indexOf("{"))) {
    deep += c === "{" || c === "(" || c === "[" ? 1 : c === "}" || c === ")" || c === "]" ? -1 : 0;
    if (!deep)
      return /[{,\s]method:\s*["'`](\w{3,7})["'`]/.exec(own)?.[1].toUpperCase() ?? (/[{,\s](?:method\b|\.\.\.)/.test(own) ? "" : none);
    if (deep === 1) own += c;
  }
  return /[{,\s]method:\s*["'`](\w{3,7})["'`]/.exec(own)?.[1].toUpperCase() ?? "";
}
/** The method when the address first gets a name: `t="/api/x",n=await fetch(t,{method:"PUT"})`. Only in the same breath: behind it the name may mean something else. */
function methodOfName(code: string, before: string, end: number): string {
  const name = /(?:^|[\s,;({])([\w$]{1,30})\s?=\s?$/.exec(before)?.[1],
    next = name ? code.slice(end, end + 400) : "",
    again = name ? next.search(new RegExp(`(?<![\\w$.])${name.replaceAll("$", "\\$")}\\s?=(?!=)`)) : -1;
  for (const m of next.slice(0, again < 0 ? undefined : again).matchAll(/\bfetch\(\s?([\w$]{1,30})(?=\s?[,)])/g))
    if (m[1] === name) return methodAt(code, end + m.index + m[0].length, "GET");
  return "";
}
/** The method beside the address: `{url:"/api/x",method:"POST"}`, also in a text within a text, and the other way round; `open("POST","/x")`. */
const BEHIND = /^\s?,\s?\\*["']?(?:method|type)\\*["']?:\s?\\*["'](GET|POST|PUT|PATCH|DELETE)\\*["']/i,
  AHEAD = /\bmethod\\*["']?:\s?\\*["'](GET|POST|PUT|PATCH|DELETE)\\*["'],\s?\\*["']?(?:url|path|endpoint|uri|pathname)\\*["']?:\s?\\*$/i,
  OPENS = /\.open\(\s?["'`](GET|POST|PUT|PATCH|DELETE)["'`],\s?$/i;
const FILE = /\.(?:m?js|css|png|jpe?g|svg|gif|webp|avif|ico|woff2?|ttf|otf|mp[34]|webm|map|html?|pdf|wasm)$/i;
/** A run of letters and digits that a machine made: a key, a token, a customer's number. */
const machine = (s: string) => (s.match(/\d/g) ?? []).length > 3 && (s.match(/[a-z]/gi) ?? []).length > 3;
/** An address as it is told: without keys, of its question only the names. */
export function plain(address: string): string | undefined {
  const [whole, asked = ""] = address
      .replace(/^\/\/(?=[\w-]+(?:\.[\w-]+)+(?:[/:?]|$))/, "https://")
      .split("#")[0]
      .split("?", 2),
    path = whole.replace(/[A-Za-z0-9_-]{20,}/g, (run) => (machine(run) ? "***" : run)).replace(/\/\d{3,}(?=\/|$)/g, "/{}");
  if (
    path.length > 200 ||
    FILE.test(path) ||
    !/^(?:(?:https?|wss?):\/\/[\w{][^/]*|(?:\{[^}]*\})?\/[\w{@$.-])/i.test(path) ||
    /^\/(?:\{[^}]*\})?$/.test(path)
  )
    return undefined;
  const names = [
    ...new Set(
      asked
        .split("&")
        .map((p) => p.split("=")[0])
        .filter((n) => /^[A-Za-z][\w.[\]-]{0,39}$/.test(n)),
    ),
  ];
  return path + (names.length ? `?${names.join("&")}` : "");
}
/** A beginning that the program puts in. */
const LEAD = /^\{[^}]*\}(?=\/)/;
const API =
  /^https?:\/\/[^/]+(?:\/[\w{}.-]+)?\/(?:api|v\d{1,2})\/?$|^(?:https?:\/\/[^/]+)?(?:\/[\w{}.-]+)?\/(?:(?:api|trpc|rest|rpc|ajax|_api|wp-json|v\d{1,2}(?:(?:alpha|beta)\d?)?)(?:\/[\w{*]|\?)|graphql|gql(?![\w-])|(?:openapi|swagger)(?:\.json|\.ya?ml)?$|admin-ajax\.php)|^https?:\/\/(?:api|graphql|gql|gateway|backend|bff)(?:\d|[-.])/i;
/** What every address that `API` takes has in it: a quick look before the slow one. */
const MAYBE = /api|\/v\d|rest|rpc|ajax|wp-json|graphql|gql|swagger|gateway|backend|bff/i;
/** Pages about an API are none. */
const DOCS =
  /^(?:https?:\/\/[^/]+)?\/(?:[a-z]{2}\/)?(?:docs?|documentation|reference|blog|guides?|help|learn|handbook|tutorials?|changelog)\//i;
/** Pages that explain a library, and names of formats: in every program, and nobody asks them for data. */
const PAPER =
  /^https?:\/\/(?:www\.)?(?:w3\.org|schema\.org|github\.com|reactjs\.org|react\.dev|nextjs\.org|vuejs\.org|angular\.\w+|developer\.mozilla\.org|mozilla\.org|npmjs\.com|unpkg\.com|cdn\.jsdelivr\.net|example\.(?:com|org)|api\.w\.org|maps\.googleapis\.com\/maps\/api\/js|localhost|127\.0\.0\.1|fb\.me|goo\.gl|bit\.ly|stackoverflow\.com|tools\.ietf\.org|datatracker\.ietf\.org|spec\.\w+|json-schema\.org)(?:[/:?]|$)/i;

/** Services that keep lines open, by their host, and by words of their programs. */
const LINES_BY_HOST: Record<string, string> = {
  "pusher.com": "Pusher",
  "pusherapp.com": "Pusher",
  "realtime.ably.io": "Ably",
  "realtime.ably.net": "Ably",
  "ably-realtime.com": "Ably",
  "socket.io": "Socket.IO",
  "firebaseio.com": "Firebase Realtime Database",
  "firebasedatabase.app": "Firebase Realtime Database",
  "firestore.googleapis.com": "Cloud Firestore",
  "liveblocks.io": "Liveblocks",
  "partykit.dev": "PartyKit",
  "partykit.io": "PartyKit",
  "convex.cloud": "Convex",
  "livekit.cloud": "LiveKit",
  "pubnub.com": "PubNub",
  "pndsn.com": "PubNub",
  "getstream.io": "Stream",
  "stream-io-api.com": "Stream",
  "sendbird.com": "Sendbird",
};
const LINES_BY_WORD: Record<string, string> = {
  HubConnectionBuilder: "SignalR",
  "/signalr": "SignalR",
  phx_join: "Phoenix Channels",
  ActionCable: "Action Cable",
  actioncable: "Action Cable",
  "realtime/v1": "Supabase Realtime",
  partysocket: "PartyKit",
  livekit: "LiveKit",
  "graphql-transport-ws": "GraphQL subscriptions",
  "y-websocket": "Yjs",
  "y-protocols": "Yjs",
  "nexus-websocket": "Intercom",
  centrifuge: "Centrifugo",
};
const RUNS: Record<string, string> = {
  Worker: "web workers",
  SharedWorker: "web workers",
  RTCPeerConnection: "WebRTC",
  BroadcastChannel: "BroadcastChannel",
  indexedDB: "IndexedDB",
  caches: "Cache API",
};
/** The whole client of another service, carried along: its hundreds of addresses are that service's doors and not this site's. (vercel.com, 31 December 2026: 456 of 584 were Datadog's.) */
const CLIENTS = [{ name: "Datadog API client", words: ["appKeyAuth", "equestContext("], its: /^\/(?:api\/)?v[12]\// }];
const NONAME =
  /^(?:copyright|licen[sc]e|version|released|date|build|generated|since|webpack|eslint|(?:the|a|this|for|from|mit)(?: |$)|ecma|unicode|apache|bsd|css|html|http)/i;

const short = (s: string, most = 110) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > most ? `${t.slice(0, most - 1)}…` : t;
};
const safe = (s: string) =>
  s.replace(/[A-Za-z0-9_+/=-]{20,}/g, (run) => (machine(run) ? "***" : run)).replace(/(?<![\w-])\d{9,}(?![\w-])/g, "***");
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

/** What the look asks of a program, in the order of the engine that finds the places (engine/places). One pass for many names: each pass over the programs of a site takes time. */
const ASKS = {
  fetch: /\bfetch\(\s*(?:[\w$.]{1,40}\s?\+\s?)?(?=["'`])/g,
  call: /\(\s{0,12}(?=["'`](?:\/[\w{$]|https?:))(?<=\.(get|post|put|patch|delete|getJSON|sendBeacon)\(\s{0,12})/g,
  template: /`(?=\$\{[^{}`]{1,80}\}\/[\w$-])/g,
  text: /["'`](?=(?:https?:\/\/|wss:\/\/|\/\/?)[\w$-])/g,
  made: /\bnew (?:\w{1,10}\.)?((?:Shared)?Worker|RTCPeerConnection|BroadcastChannel|\w{0,20}WebSocket|WebTransport|EventSource|Pusher)\(\s*/g,
  host: /\.(?:com|io|net|app|dev|cloud)(?![\w-])/g,
  word: new RegExp(Object.keys(LINES_BY_WORD).join("|"), "g"),
  navigator: /navigator\.(?:(gpu)\.requestAdapter|(serviceWorker)\.register|credentials\.(?:get|create))\(/g,
  open: /(?<=\b(indexedDB|caches))\??\.open\(/g,
  wasm: /WebAssembly\.(?:instantiate|compile)(?:Streaming)?\(/g,
  context: /(?<=(get|model))Context(?:\(\s?["'`](?:experimental-)?webgl2?|\??\.(?:registerTool|provideContext)\()/g,
  version: /\bversion:\s?"(\d{1,3}\.\d{1,3}\.\d{1,3}[\w.-]{0,30})"/g,
  named: /\b(jquery|VERSION|REVISION)\s?[:=]\s?"(\d[\d.]{1,9})"/g,
  sentry: /sentry\.javascript\.[\w-]{2,30}[^]{0,120}?"(\d{1,2}\.\d+\.\d+)"/g,
  /** The banner over a file: `/*! name v1.2.3`. */
  banner:
    /\/\*(?:!|[\s*]{0,12}@(?:license|preserve)\s)[\s*]{0,12}([A-Za-z@][\w./@-]{1,30}(?: [A-Za-z][\w.™-]{1,20}){0,3})[\s,:–-]{1,4}v?(?:ersion:?\s?)?(\d{1,3}\.\d{1,3}(?:\.\d{1,3})?(?:-[a-z][\w.]{0,15})?)(?![\w.]*\d{4})/gi,
  question: /\b(?:query|mutation|subscription) ([A-Za-z_]\w{2,60})\s{0,3}(?:\(\s{0,3}\$|\{|@)/g,
  operation: /\boperation(?:Name|Kind)?:\s?"(\w{3,60})"/g,
  server: /createServerReference\)?\(\s?"[0-9a-f]{40,42}"[^()"]{0,120}"(\w{2,60})"\)/g,
  path: /\bpath:\s?"(\/[\w\-/:.*]{1,80})"/g,
  file: /\.m?js\\*(["'`])/g,
  parts: /\.u=(?:\(?\w+\)?=>|function\(\w+\)\{)/g,
};
type What = keyof typeof ASKS;
const ORDER = Object.keys(ASKS) as What[],
  RIGHT_HERE = ORDER.map((k) => new RegExp(ASKS[k].source, ASKS[k].flags.replace("g", "y")));

/** Names of the parts that a webpack program loads later, as its runtime puts them together: `t.u=e=>"assets/"+({12:"name"}[e]||e)+"-"+{12:"hash"}[e]+".js"`, or one after the other. */
function partsOf(code: string, at: number): string[] {
  const rest = code.slice(at, at + 200_000),
    pairs = (s: string) => new Map([...s.matchAll(/"?([\w-]+)"?:"([^"]*)"/g)].map((p) => [p[1], p[2]]));
  const m =
      /^[^"]{0,40}"([\w/.-]{0,60})"\+\(*(\{[^{}]*\})\)*\[\w+\](?:\|\|\w+)?\)*\+"([\w.-]{0,20})"\+\(*(\{[^{}]*\})\)*\[\w+\]\)*\+"([\w.-]{0,20}\.m?js)"/.exec(
        rest,
      ),
    names = m && pairs(m[2]);
  return m
    ? [...pairs(m[4])].map(([id, hash]) => `${/^\w/.test(m[1]) ? "" : "./"}${m[1]}${names!.get(id) ?? id}${m[3]}${hash}${m[5]}`)
    : [...rest.slice(0, 60_000).matchAll(/\b(\d{1,7})===\w{1,3}\)\s?return \w{1,3}\+"([\w.-]{5,60}\.m?js)"/g)].map(
        (p) => `./${p[1]}${p[2]}`,
      );
}

/** Letters that were read one byte each, as they were meant. */
const meant = (s: string) =>
  /[\x80-\xff]/.test(s)
    ? Buffer.from(s, "latin1")
        .toString("utf8")
        .replace(/^\ufffd+|\ufffd+$/g, "")
    : s;
/** Pure: what a program says of whom it talks to. Everything is added to `all`; the first place where something stands is the one that is told. `find` points to the places that are worth a look; without it the patterns walk through the program themselves, and the answer is the same. */
export function scan(
  file: string,
  program: string | Uint8Array,
  all: Scan = nothing(),
  find: (program: Uint8Array) => Uint32Array | undefined = placesIn,
): Scan {
  // (one letter a byte: so the engine's numbers fit, and the patterns are quicker than on letters of two bytes)
  const bytes = typeof program === "string" ? Buffer.from(program) : Buffer.from(program.buffer, program.byteOffset, program.byteLength),
    code = bytes.toString("latin1"),
    places = find(bytes);
  const by: number[][] | undefined = places && ORDER.map(() => []);
  if (by) for (const x of places!) by[x >>> 27].push(x & 0x7ff_ffff);
  function* each(what: What): Generator<RegExpExecArray, undefined> {
    if (!by) return void (yield* code.matchAll(ASKS[what]));
    const which = ORDER.indexOf(what),
      r = RIGHT_HERE[which];
    let end = 0;
    for (const at of by[which]) {
      if (at < end) continue;
      r.lastIndex = at;
      const m = r.exec(code);
      if (m) {
        end = r.lastIndex;
        yield m;
      }
    }
  }
  const text = (at: number) => {
    const a = joined(code, at);
    return a && { text: meant(a.text), end: a.end };
  };
  let theirs: (typeof CLIENTS)[number] | null | undefined,
    kept = 0;
  const near = (at: number) =>
    `${file}: ${short(meant(safe(code.slice(Math.max(0, at - 80), at)).slice(-14) + safe(code.slice(at, at + 140)).slice(0, 76)), 88)}`;
  const door = (raw: string, at: number, sure: boolean, how: () => string) => {
    const told = (!sure && !MAYBE.test(raw)) || PAPER.test(raw) ? undefined : plain(raw),
      ending = told?.replace(LEAD, "");
    if (!told || !ending || (!sure && (!API.test(ending) || DOCS.test(ending))) || all.doors.length > 2_000) return;
    if (
      /^\/(?:api\/)?v\d/.test(told) &&
      (theirs === undefined ? (theirs = CLIENTS.find((c) => c.words.every((w) => code.includes(w))) ?? null) : theirs)?.its.test(told)
    )
      return void kept++;
    // (what the program joins on in front of it: `base + "/api/x"`, `new URL("/api/x", base)`)
    const before = code.slice(Math.max(0, at - 60), at),
      front = /^\/(?!\/)/.test(raw)
        ? (/([\w$]+)(?:\([^()]{0,40}\))?\s?\+\s?$/.exec(before)?.[1] ??
          (/\bnew URL\($/.test(before) && /^\s?,\s?(?!(?:\w{1,10}\.)?location)/.test(code.slice(at + raw.length + 2, at + raw.length + 40))
            ? ""
            : undefined))
        : undefined;
    const address = front === undefined ? told : `{${front.length > 2 ? front : ""}}${told}`;
    // (one without a method says no more than one with, nor one without the names of its question, nor one with an unknown beginning)
    const method = how(),
      end = (a: string) => a.replace(LEAD, ""),
      mine = end(address),
      path = mine.split("?")[0],
      same = all.doors.filter((d) => end(d.address).split("?")[0] === path);
    if (same.some((d) => (end(d.address) === mine && d.method === method) || (!method && (end(d.address) === mine || path === mine))))
      return;
    const bare = same.find((d) => !d.method && (end(d.address) === mine || end(d.address) === path));
    if (bare) Object.assign(bare, { method, address: LEAD.test(address) ? bare.address.replace(path, () => mine) : address });
    else all.doors.push({ method, address, where: near(at) });
  };
  const line = (name: string, raw: string, at: number) => {
    const address =
      raw && (plain(raw.replace(/^(?:\{[^}]*\}|wss?):?\/\/(?=[\w{])/, "wss://").replace(/^\{[^}]*\}(?=\/)/, "wss://{host}")) ?? "");
    if (
      !/^wss:\/\/(?:localhost|127\.|0\.0\.0\.0)/.test(address) &&
      !all.lines.some((l) => l.name === name && (l.address === address || !address))
    )
      all.lines.push({ name, address, where: near(at) });
  };
  const keeps = (name: string | undefined, at: number) =>
    void (!name || all.lines.some((l) => l.name === name) || all.lines.push({ name, address: "", where: near(at) }));
  const runs = (name: string, at: number) => void (all.runs.some((r) => r.name === name) || all.runs.push({ name, where: near(at) }));
  const carry = (name: string, version: string, at: number) =>
    void (
      /^0+(?:\.0+)*$/.test(version) ||
      all.libraries.some((l) => l.name.toLowerCase() === name.toLowerCase()) ||
      all.libraries.push({ name, version, where: near(at) })
    );

  // doors: by the call, or by an address that only a program would write
  for (const m of each("fetch")) {
    const at = m.index + m[0].length,
      a = text(at);
    if (a) door(a.text, m[0].includes("+") ? at : m.index, true, () => methodAt(code, a.end, "GET"));
  }
  for (const m of each("template")) {
    const a = text(m.index);
    if (a)
      door(
        a.text,
        m.index,
        false,
        () => methodAt(code, a.end, "") || methodOfName(code, code.slice(Math.max(0, m.index - 60), m.index), a.end),
      );
  }
  for (const m of each("call"))
    door(text(m.index + m[0].length)?.text ?? "", m.index - m[1].length - 1, m[1] !== "get", () =>
      m[1] === "getJSON" ? "GET" : m[1] === "sendBeacon" ? "POST" : m[1].toUpperCase(),
    );
  for (const m of each("text")) {
    const a = text(m.index);
    if (!a) continue;
    if (a.text.startsWith("wss:")) {
      line("WebSocket", a.text, m.index);
      continue;
    }
    if (/^(?:https?:)?\/\/[\w-]+\./.test(a.text) && all.talks.size < 5_000) all.talks.add(a.text.slice(0, 120));
    const before = code.slice(Math.max(0, m.index - 60), m.index),
      opened = OPENS.exec(before)?.[1];
    door(
      a.text,
      m.index,
      !!opened,
      () =>
        (opened ?? BEHIND.exec(code.slice(a.end, a.end + 40))?.[1] ?? AHEAD.exec(before)?.[1])?.toUpperCase() ??
        (methodAt(code, a.end, "") || methodOfName(code, before, a.end)),
    );
  }
  if (theirs && kept) {
    const { name } = theirs,
      known = all.libraries.find((l) => l.name === name),
      n = kept + Number(/^\d+/.exec(known?.where ?? "")?.[0] ?? 0),
      where = `${n} addresses of that service, none of this site's own`;
    if (known) known.where = where;
    else all.libraries.push({ name, version: "", where });
  }
  // open lines, and what else a program makes of the browser
  for (const m of each("made")) {
    if (RUNS[m[1]]) runs(RUNS[m[1]], m.index);
    else if (m[1] === "Pusher") keeps(m[1], m.index);
    else
      line(
        m[1] === "EventSource" ? "Event stream" : m[1] === "WebTransport" ? m[1] : "WebSocket",
        text(m.index + m[0].length)?.text ?? "",
        m.index,
      );
  }
  for (const m of each("host")) {
    const [, above, name] = /(?:([a-z0-9-]*)\.)?([a-z0-9-]*)$/.exec(code.slice(Math.max(0, m.index - 24), m.index))!;
    keeps(LINES_BY_HOST[name + m[0]] ?? LINES_BY_HOST[`${above}.${name}${m[0]}`], m.index - name.length);
  }
  const words = !by && !code.includes("WebSocket") ? [] : [...each("word")];
  if (words.length && code.includes("WebSocket")) for (const m of words) keeps(LINES_BY_WORD[m[0]], m.index);
  for (const m of each("navigator"))
    if (m[1]) runs("WebGPU", m.index);
    else if (m[2]) runs("service worker", m.index);
    else if (/publicKey/.test(code.slice(m.index, m.index + 200))) runs("passkeys", m.index);
  for (const m of each("open")) runs(RUNS[m[1]], m.index - m[1].length);
  for (const m of each("wasm")) runs("WebAssembly", m.index);
  for (const m of each("context")) runs(m[1] === "get" ? "WebGL" : "WebMCP tools", m.index - m[1].length);
  // libraries that write their own version
  for (const m of each("version")) {
    const end = m.index + m[0].length,
      next = code.slice(end, end + 45);
    const name = code.startsWith("window.next={", m.index - 13)
      ? "Next.js"
      : next.startsWith(',rendererPackageName:"react-dom"')
        ? "React"
        : /^,mode:"(?:global|pure)"/.test(next)
          ? "core-js"
          : next.startsWith(",flushAndStopDeferringMutations")
            ? "Alpine.js"
            : /^[12]\./.test(m[1]) && code.slice(Math.max(0, m.index - 4_000), m.index).includes("htmx")
              ? "htmx"
              : undefined;
    if (name) carry(name, m[1], m.index);
  }
  for (const m of each("named")) {
    const name =
      m[1] === "jquery" ? "jQuery" : m[1] === "REVISION" ? /^\d{2,3}$/.test(m[2]) && "three.js" : /^4\.1[78]\.\d+$/.test(m[2]) && "Lodash";
    if (name) carry(name, m[2], m.index);
  }
  {
    const m = each("sentry").next().value;
    if (m) carry("Sentry", m[1], m.index);
  }
  for (const m of each("banner"))
    if (!NONAME.test(m[1])) carry(m[1].replace(/ JavaScript Library$|\s+(?:v|version|js|library)$/i, "").trim(), m[2], m.index);
  // names of GraphQL questions, functions of the server, pages of the site
  const asks = (name: string | undefined) =>
    void (name && /[A-Z_]/.test(name) && all.operations.length < 2_000 && !all.operations.includes(name) && all.operations.push(name));
  for (const m of each("question")) asks(m[1]);
  for (const m of each("operation")) {
    const word = m[0].slice(9, 13);
    asks(
      word === "Name"
        ? m[1]
        : word === "Kind"
          ? /name:"(\w{3,60})",$/.exec(code.slice(Math.max(0, m.index - 80), m.index))?.[1]
          : /^,name:\{kind:"Name",value:"(\w{3,60})"/.exec(code.slice(m.index + m[0].length, m.index + m[0].length + 100))?.[1],
    );
  }
  for (const m of each("server"))
    if (m[1] !== "default" && all.functions.length < 500 && !all.functions.includes(m[1])) all.functions.push(m[1]);
  const listed = code.slice(0, 400).includes("__BUILD_MANIFEST")
      ? [...(/sortedPages:\[((?:"[^"]{0,160}",?){1,3000})\]/.exec(code)?.[1].matchAll(/"(\/[^"]*)"/g) ?? [])]
          .map((m) => meant(m[1]))
          .filter((r) => !/^\/_(?:app|error|document)$/.test(r))
      : [],
    paths = [...each("path")].map((m) => m[1]);
  for (const r of [...listed, ...(paths.length > 2 ? paths : [])])
    if (all.routes.length < 2_000 && !all.routes.includes(r)) all.routes.push(r);
  // other programs of the site, read from the end of their names back to where they begin
  const later = code.length < 400_000 ? each("parts").next().value : undefined;
  if (later) for (const name of partsOf(code, later.index)) if (all.files.size < 1_000) all.files.add(name);
  for (const m of each("file")) {
    const from = code.lastIndexOf(m[1], m.index - 1),
      name = m.index - from < 160 ? code.slice(from + 1, m.index + m[0].lastIndexOf("js") + 2) : "";
    if (
      all.files.size < 1_000 &&
      (/^(?:\.{0,2}\/)?(?:_next\/static|static|assets|chunks|js|build|dist|_app\/immutable)\/[\w./@~-]+$/.test(name) ||
        (/^\.{1,2}\/[\w./@~-]+$/.test(name) && /\b(?:import\s?\(?|from)\s?$/.test(code.slice(Math.max(0, from - 10), from))))
    )
      all.files.add(name);
  }
  return all;
}

/** Pure: the programs that stand in a page itself, without its links and pictures. (Data in a page is often written with "\/" or "\u002F" for "/".) */
export function inlineOf(html: string): string {
  const low = html.toLowerCase(),
    out: string[] = [];
  for (let at = low.indexOf("<script"); at >= 0; at = low.indexOf("<script", at)) {
    const open = low.indexOf(">", at),
      end = open < 0 ? -1 : low.indexOf("</script", open);
    if (end < 0) break;
    if (!/ld\+json|\ssrc=/.test(low.slice(at, open))) out.push(html.slice(open + 1, end));
    at = end;
  }
  return out.join("\n;\n").replace(/\\u002f|\\\//gi, "/");
}

/** Pure: addresses for data that stand in the tags of a page: what its programs read there (`<script data-api="...">`), where htmx asks and where a form goes. A picture's address stands there too, and is none. */
export function inTags(html: string): Door[] {
  const out: Door[] = [];
  for (const [, tag, , raw] of html.matchAll(
    /\s(data-[\w-]{1,40}|hx-(?:get|post|put|patch|delete)|action)\s?=\s?(["'])((?:https?:\/)?\/[^"'<>\s]{2,300})\2/gi,
  )) {
    const name = tag.toLowerCase(),
      asks = name.startsWith("hx-"),
      address = PAPER.test(raw) ? undefined : plain(raw.replaceAll("&amp;", "&"));
    if (
      address &&
      (asks ||
        (API.test(address) &&
          !DOCS.test(address) &&
          !/src|im(?:g|age)|poster|thumb|photo|icon|logo|video|media|background|avatar/.test(name))) &&
      !out.some((d) => d.address === address) &&
      out.length < 200
    )
      out.push({ method: asks ? name.slice(3).toUpperCase() : "", address, where: `the page: in its attribute ${name}` });
  }
  return out;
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
    before = broke.places,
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
  scan("the page", inlineOf(html), all);
  named(wp, "GET", "the page: WordPress names it");
  for (const f of feeds.slice(0, 20)) named(f, "GET", "the page: a feed or a search the page offers");
  for (const a of apis.slice(0, 20)) named(a, "GET", "the page: what it says of its API");
  for (const j of asJson.slice(0, 5)) named(j, "GET", "the page: itself as JSON");
  for (const t of asText.slice(0, 5)) named(t, "GET", "the page: itself as Markdown");
  for (const d of inTags(html)) named(d.address, d.method, d.where);
  for (const m of header(got, "link")
    .slice(0, 8_000)
    .matchAll(/<([^<>]{1,300})>\s?;[^,<>]{0,200}\brel="?(service-desc|service-doc|api-catalog|https:\/\/api\.w\.org\/)"?/gi))
    named(m[1], "GET", `header link: rel="${m[2]}"`);
  if (/<script[^<>]{0,200}\stype=["']?speculationrules/i.test(html))
    all.runs.push({ name: "speculation rules", where: 'the page: <script type="speculationrules">, the next page is loaded ahead' });
  if (/<form[^<>]{0,500}\stoolname=/i.test(html) && !all.runs.some((r) => r.name === "WebMCP tools"))
    all.runs.push({ name: "WebMCP tools", where: "the page: <form toolname=...>" });

  // the page's own programs, two dozen at once over one line where the host can: those it names, then those that they name
  const root = URL.parse(base ?? "", got.url)?.href ?? got.url,
    known = new Set<string>(),
    line: string[] = [],
    took = { read: 0, bytes: 0, packed: 0, long: 0, maps: 0, heavy: [] as { file: string; bytes: number }[] };
  const add = (address: string | undefined) => {
    const u = address ? URL.parse(address, root) : null;
    if (!u || !/^https?:$/.test(u.protocol) || known.has(u.href) || known.size >= 2_000 || foreign(u.hostname, here.hostname)) return;
    known.add(u.href);
    line.push(u.href);
  };
  for (const s of [...srcs, ...ahead]) add(s ?? undefined);
  const scripts = new Set(srcs).size,
    places = [root, ...line.slice(0, 5)];
  for (const f of all.files) add(places.map((p) => fileAt(f, p)).find(Boolean));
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
    const mine = scan(file, utf8 ? r.body : decode(r.body, r.type), all),
      route = /\/_next\/static\/chunks\/app\/(.*)\/page-\w+\.js$/.exec(path)?.[1];
    if (route !== undefined) {
      const r = `/${route
        .split("/")
        .filter((p) => !/^[(@]/.test(p))
        .join("/")}`;
      if (!all.routes.includes(r)) all.routes.push(r);
    }
    for (const f of mine.files) add(fileAt(f, url));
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
  const shapes = new Map<string, RegExp>();
  /** Whether an address that was asked is this one; [1] is the beginning that the program put in. */
  const fits = (pattern: string, path: string) => {
    const p = pattern.split("?")[0],
      lead = LEAD.exec(p)?.[0] ?? "";
    let r = shapes.get(p);
    if (!r)
      shapes.set(
        p,
        (r = new RegExp(
          `^${lead && "(.*)"}${p
            .slice(lead.length)
            .split(/\{[^}]*\}/)
            .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
            .join("[^/]*")}$`,
        )),
      );
    return r.exec(path);
  };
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
        may = h.kind === "data" ? all.doors.filter((d) => (!d.method || d.method === h.method) && fits(d.address, path)) : [],
        door = may.find((d) => !LEAD.test(d.address)) ?? may[0];
      if (door)
        Object.assign(door, {
          method: h.method,
          address: door.address.replace(LEAD, () => fits(door.address, path)![1]),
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
          l = same.find((x) => fits(bare(x.address), bare(path))) ?? same.find((x) => !x.address),
          heard = { address: own(address), messages: h.messages, ...gives };
        if (l) Object.assign(l, heard);
        else if (!all.lines.some((x) => x.name === name && x.address === heard.address))
          all.lines.push({ name, where: "opened while the page loaded", ...heard });
      }
    }
  }

  if (broke.places > before)
    looked.notes.push(`the engine that finds the places broke on ${broke.places - before} of its programs; they were read the slow way`);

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
