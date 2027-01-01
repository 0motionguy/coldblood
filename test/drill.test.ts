// The deep look at a website. Offline: a made-up site on this machine, with programs written the way bundlers write them.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { brotliCompressSync } from "node:zlib";
import { drillText, fileAt, fits, foreign, inPage, nothing, plain, scan } from "../src/drill.ts";
import { shapeOfText } from "../src/shape.ts";
import { findChrome } from "../src/chrome.ts";
import { closeChrome, closeConnections, drill } from "../src/index.ts";

const said = (code: string) => scan("a.js", code),
  doors = (code: string) => said(code).doors.map((d) => `${d.method} ${d.address}`.trim()),
  lines = (code: string) => said(code).lines.map((l) => `${l.name} ${l.address}`.trim());

test("an address is told without keys, of its question only the names; files and the bare root are none", () => {
  assert.deepEqual(
    [
      "/api/items?page=2&token=abc&q={}",
      "https://api.example/v1/9f86d081884c7d659a2feaa0c55ad015/x",
      "/orders/123456/lines",
      "/app.js",
      "/",
      "/{}",
      "https://cdn.example/a.css",
      "wss://live.example/socket?key=abcdef",
      "/api/glossary-of-long-words-in-an-address",
      "/orders/123456",
      "{base}/v3/x?y=1",
      "{}{}",
      "//acme.example",
    ].map(plain),
    [
      "/api/items?page&token&q",
      "https://api.example/v1/***/x",
      "/orders/{}/lines",
      undefined,
      undefined,
      undefined,
      undefined,
      "wss://live.example/socket?key",
      "/api/glossary-of-long-words-in-an-address",
      "/orders/{}",
      "{base}/v3/x?y",
      undefined,
      "https://acme.example",
    ],
  );
});

test("data doors: by the call and its method, or by an address that only a program would write; pages about a library are none", () => {
  assert.deepEqual(
    doors(
      'fetch("/data/prices.json");fetch(`/api/cart/${e}`,{method:"POST",body:t});fetch(u,{method:"PUT"});r.post("/subscribe",{a:1});r.get("/pricing");n.get("/api/me?x=1");const b="https://api.example/v2/search";t="/graphql";s="/about/us"',
    ),
    ["GET /data/prices.json", "POST /api/cart/{}", "POST /subscribe", "GET /api/me?x", "https://api.example/v2/search", "/graphql"],
  );
  assert.deepEqual(
    doors(
      'fetch("/a/"+e,{headers:{a:1},method:"PATCH"});fetch("/b/x",t);fetch("/c/x",{...t});fetch("/d/x",{signal:s});fetch("/e/x",{body:{method:"no"},method:"DELETE"})',
    ),
    ["PATCH /a/{}", "/b/x", "/c/x", "GET /d/x", "DELETE /e/x"],
    "where the method cannot be seen, it is not guessed",
  );
  assert.deepEqual(
    doors('x=[{"path":"/api/chat","method":"POST"}];fetch(c.u+"/api/sign",{method:"POST"});H("/api/spam",{users:e});k("/api/k")'),
    ["POST {}/api/sign", "POST /api/chat", "/api/spam", "/api/k"],
    "a list says it too, and an address that begins with what the program puts in",
  );
  assert.deepEqual(
    doors(
      'fetch(`${t}/telemetry/reset`,{method:"POST"});fetch(`${this.endpoint}/x/y`);a=`${n.apiBase}/v3/${e}/plugins`;b=`${n}/pricing/${e}`;c=new URL("/v1/client/sync",base);d=new URL("/v1/here",location.href);e=new URL("/v1/there",window.location.origin);g(r()+"/api/late");fetch(url+"/x/z")',
    ),
    [
      "POST {}/telemetry/reset",
      "GET {endpoint}/x/y",
      "GET {url}/x/z",
      "{apiBase}/v3/{}/plugins",
      "{}/v1/client/sync",
      "/v1/here",
      "/v1/there",
      "{}/api/late",
    ],
    "the beginning is a brace",
  );
  assert.deepEqual(
    doors('fetch(e+"/api/a");x="/api/a";y=`${b}/api/a`;r.post("/api/a",z);w=`${b}/api/a?q=${s}`'),
    ["GET {}/api/a", "{}/api/a?q", "POST /api/a"],
    "and with another beginning it is the same door",
  );
  const two = nothing();
  scan("a.js", 'x="/api/b";y="/api/c"', two);
  scan("b.js", 'r.put("/api/b?z=1",e);fetch(q+"/api/c",{method:"POST"});x="/api/b"', two);
  assert.deepEqual(
    two.doors.map((d) => `${d.method} ${d.address} ${d.where.slice(0, 4)}`),
    ["PUT /api/b?z a.js", "POST /api/c a.js"],
    "what one program names and another one asks is one door, told where it stood first",
  );
  assert.deepEqual(
    doors(`fetch("/x/a",{headers:{${'"x-long":"1234567",'.repeat(15)}"y":"z"},body:[1,2],method:"PUT"});r.post("https://a.example/x/y",z)`),
    ["PUT /x/a", "POST https://a.example/x/y"],
    "the method may stand far behind",
  );
  assert.deepEqual(
    doors(
      'fetch("/api/a");const x="/api/a";fetch("/api/a",{method:"POST"});"https://reactjs.org/docs/error-decoder.html?invariant=";"https://github.com/api/v1/x";"http://www.w3.org/2000/svg"',
    ),
    ["GET /api/a", "POST /api/a"],
    "one door for one method, and its bare address is no second one",
  );
  assert.deepEqual(
    doors(
      'a="/api/";b="/v1";c="https://apisystem.example/x";d="https://api2.example";e="/shop/v2/items";f="https://maps.googleapis.com/maps/api/js?key=1";g="https://api.w.org/"',
    ),
    ["https://api2.example", "/shop/v2/items"],
    "a bare word is no door yet",
  );
  assert.deepEqual(doors('a="/dev-tools/gql-locks";b="/x/gql";c="/gql/y"'), ["/x/gql", "/gql/y"], "a page that is only called so is none");
  assert.deepEqual(
    doors('E={A:"//acme.example/api/v9",B:"/docs/api/users",C:"/de/docs/v2/x",D:"//just a remark",E:"//acme.example/api"}'),
    ["https://acme.example/api/v9", "https://acme.example/api"],
    "an address without http is one, a page about an API is none",
  );
  assert.deepEqual(
    inPage('<script>a={"u":"https:\\/\\/a.example\\/api\\/x","v":"\\u002Fapi\\u002Fy"}</script>').doors.map((d) => d[1]),
    ["https://a.example/api/x", "/api/y"],
    "data in a page often writes its slashes otherwise",
  );
  assert.deepEqual(doors('const x="/api/b";r.put("/api/b",e)'), ["PUT /api/b"], "a method that comes later belongs to the address");
  assert.match(
    said('var q=1;fetch("/api/a?key="+"AKIA1234567890ABCDEFGH")').doors[0].where,
    /^a\.js: var q=1;fetch\("\/api\/a\?key="\+"\*\*\*"\)$/,
    "the words around it stand there, a key does not",
  );
  assert.match(said('{nonce:"3860792439",u:"/api/v1/x"}').doors[0].where, /nonce:"\*\*\*"/);
  const accents = said(`${"é".repeat(200)};fetch("/api/größe/日本");${"ü".repeat(200)}`).doors[0];
  assert.ok(
    accents.address === "/api/größe/日本" && /^a\.js: é+;fetch\("\/api\/größe\/日本"\);ü+…?$/.test(accents.where),
    JSON.stringify(accents),
  ); // (no letter cut in two)
});

test("open lines: WebSockets by address or by how the program puts it together, streams of events, and the services that keep them; a developer's own machine is none", () => {
  assert.deepEqual(
    lines(
      'new WebSocket("wss://live.example/feed?token=1");new WebSocket(`${"https:"===a?"wss:":"ws:"}//${location.host}/ws/${id}`);new EventSource("/events");new WebSocket("ws://localhost:3000/hmr");"wss://ws-eu.pusher.com:443/app";io=x("socket.io")',
    ),
    [
      "WebSocket wss://live.example/feed?token",
      "WebSocket wss://{host}/ws/{}",
      "Event stream /events",
      "WebSocket wss://ws-eu.pusher.com:443/app",
      "Pusher",
      "Socket.IO",
    ].sort((a, b) => lines_order.indexOf(a) - lines_order.indexOf(b)),
  );
  assert.deepEqual(lines("new WebSocket(e)"), ["WebSocket"], "one whose address nobody can see is still one");
  assert.deepEqual(
    lines('new WebSocket("wss://127.0.0.1:3000/a");new WebSocket("wss://0.0.0.0/b");new WebSocket("wss://localhost:1/c")'),
    [],
  );
});
const lines_order = [
  "WebSocket wss://live.example/feed?token",
  "WebSocket wss://ws-eu.pusher.com:443/app",
  "WebSocket wss://{host}/ws/{}",
  "Event stream /events",
  "Pusher",
  "Socket.IO",
];

test("libraries with the version they write themselves, GraphQL questions by name, routes of the site", () => {
  const s = said(
    '/*! jQuery v3.7.1 | (c) OpenJS Foundation */ /** @license React\n * react-dom.production.js */ x={bundleType:0,version:"19.2.1",rendererPackageName:"react-dom"};window.next={version:"16.1.0",appDir:!0};/*! Bootstrap v5.3.3 (https://getbootstrap.com/) */ /* Copyright 2024.1 */ /*! GSAP 3.12.5 */ /* the header of 6.5 */ /*margin-bottom: 1.2;*/ sentry.javascript.unknown",v:"0.0.0"',
  );
  assert.deepEqual(
    s.libraries.map((l) => `${l.name} ${l.version}`).sort(),
    ["Bootstrap 5.3.3", "GSAP 3.12.5", "Next.js 16.1.0", "React 19.2.1", "jQuery 3.7.1"].sort(),
  );
  assert.deepEqual(
    said(
      'a=`query GetUser($id: ID!) { user(id: $id) { name } }`;b="mutation SaveIt{ok}";c={kind:"OperationDefinition",operation:"query",name:{kind:"Name",value:"Feed"}};d={name:"AppQuery",operationKind:"query"};e="the query is long, a query string (of text)"',
    ).operations,
    ["GetUser", "SaveIt", "Feed", "AppQuery"],
  );
  assert.deepEqual(said('a=`query Live @live{x}`;b="query lower{x}";c="query Live{y}";d="every query Must be short"').operations, ["Live"]);
  assert.deepEqual(
    said(
      `/*! Acme Kit 2.0.1 */${["copyright", "licence", "version", "released", "date", "build", "generated", "since", "webpack", "eslint", "the code", "a thing", "this", "for all", "from here", "ecma", "unicode", "mit licence", "apache", "bsd", "css", "html", "http"].map((w) => `/*! ${w} 2.0.1 */`).join("")}`,
    ).libraries.map((l) => l.name),
    ["Acme Kit"],
    "what stands at the head of a file and is no library",
  );
  assert.deepEqual(
    said(
      `a=(0,r.createServerReference)("${"a1".repeat(20)}",i.callServer,void 0,i.findSourceMapURL,"saveOrder");b=(0,r.createServerReference)("${"b2".repeat(20)}",i.callServer,void 0,i.findSourceMapURL,"saveOrder");c=(0,r.createServerReference)("${"c3".repeat(20)}",i.callServer,void 0,i.findSourceMapURL,"default")`,
    ).functions,
    ["saveOrder"],
  );
  assert.deepEqual(said('self.__BUILD_MANIFEST={"/":[],sortedPages:["/","/_app","/pricing","/team/[id]"]}').routes, [
    "/",
    "/pricing",
    "/team/[id]",
  ]);
  assert.deepEqual(
    [said('[{path:"/a"},{path:"/b/:id"},{path:"/c"}]').routes, said('{path:"/a"}').routes],
    [["/a", "/b/:id", "/c"], []],
    "one path alone may be anything",
  );
});

test("the client of another service that a program carries along: its addresses are no doors of this site", () => {
  const client = (n: number) =>
    `let c=_config.getServer("v2.X.y").makeRequestContext("/api/v2/monitors/${n}",g.HttpMethod.GET);c.setHeaderParam("Accept","application/json");let e="/api/v1/dashboard/${n}/{token}".replace("{token}",encodeURIComponent(t));s(_config,c,["apiKeyAuth","appKeyAuth"]);`;
  const all = nothing();
  scan("a.js", `${client(1)}${client(2)}fetch("/api/teams");fetch("/api/v3/user/tokens")`, all);
  scan("b.js", client(3), all);
  scan("c.js", 'fetch("/api/v2/teams")', all);
  assert.deepEqual(
    [all.doors.map((d) => d.address), all.libraries],
    [
      ["/api/teams", "/api/v3/user/tokens", "/api/v2/teams"],
      [{ name: "Datadog API client", version: "", where: "6 addresses of that service, none of this site's own" }],
    ],
  );
});

test("every way to ask, also the older ones and those in a text within a text", () => {
  const ways: [string, ...string[]][] = [
    ['r.get("/api/a")', "GET /api/a"],
    ['r.get(\n  "/api/a")', "GET /api/a"],
    ['r.put("/x/a",e)', "PUT /x/a"],
    ['r.patch("/x/a",e)', "PATCH /x/a"],
    ['r.delete("/x/a")', "DELETE /x/a"],
    ['$.getJSON("/x/a",f)', "GET /x/a"],
    ['navigator.sendBeacon("/x/a",b)', "POST /x/a"],
    ['r.get("/about")'],
    ['r.forget("/x/a")'],
    ...["GET", "POST", "PUT", "PATCH", "DELETE"].flatMap((m): [string, ...string[]][] => [
      [`x.open("${m}","/x/a")`, `${m} /x/a`],
      [`{url:"/api/a",method:"${m.toLowerCase()}"}`, `${m} /api/a`],
      [`{url:"/api/a",type:"${m}"}`, `${m} /api/a`],
      [`"{\\"url\\":\\"/api/a\\",\\"method\\":\\"${m}\\"}"`, `${m} /api/a`],
      ...["url", "path", "endpoint", "uri", "pathname"].map((k): [string, string] => [`{method:"${m}",${k}:"/api/a"}`, `${m} /api/a`]),
    ]),
    ['new Request("/api/a",{method:"POST"})', "POST /api/a"],
    ['"/api/a?x=1\\u0026y=2"', "/api/a?x&y"],
    ['{method:"POST",next:"/api/a"}', "/api/a"],
    ['fetch("/x/a",{method:e?"PUT":"POST"})', "/x/a"],
    ['fetch(`/x/a`,{headers:{method:"PUT"}})', "GET /x/a"],
    ['fetch("/x/a" ) ', "GET /x/a"],
    ['let t="/api/a",n=await fetch(t,{method:"PUT"})', "PUT /api/a"],
    ["let t=`/api/${e}`;let n=await fetch(t);", "GET /api/{}"],
    ["const $u = `${b}/api/a`; return fetch($u, {headers:h})", "GET {}/api/a"],
    ['t="/api/a";t=other;fetch(t)', "/api/a"],
    ['t="/api/a";fetch(tt)', "/api/a"],
    ['x.t="/api/a";fetch(t)', "/api/a"],
    ['t="/api/a";if(t==1)fetch(t,{method:"DELETE"})', "DELETE /api/a"],
    [`t="/api/a";${"y();".repeat(120)}fetch(t)`, "/api/a"],
    ...[
      "/trpc/a",
      "/rest/a",
      "/rpc/a",
      "/ajax/a",
      "/_api/a",
      "/wp-json/a",
      "/v1beta1/a",
      "/v12/a",
      "/v2alpha/a",
      "/graphql",
      "/gql",
      "/app/api/a",
      "/openapi.json",
      "/swagger.yaml",
      "/wp-admin/admin-ajax.php",
      "https://a.example/v1",
      "https://a.example/x/api/",
      ...["api", "graphql", "gql", "gateway", "backend", "bff", "api2", "api-eu"].map((h) => `https://${h}.a.example/x`),
    ].map((a): [string, string] => [`u="${a}"`, a]),
    ...[
      "/docs/api/a",
      "/en/documentation/api/a",
      "/reference/v1/a",
      "/blog/api/a",
      "/guides/api/a",
      "/help/api/a",
      "/learn/api/a",
      "/handbook/api/a",
      "/tutorial/api/a",
      "/changelog/v2/a",
      "/apiary",
      "/v1",
      "/rest",
      "https://github.com/api/a",
      "https://www.w3.org/api/a",
      "http://localhost:3000/api/a",
      "https://react.dev/api/a",
      "/api/a.js",
      "/api/a.png",
      "//",
      "https://",
    ].map((a): [string] => [`u="${a}"`]),
  ];
  for (const [code, ...expected] of ways) assert.deepEqual(doors(code), expected, code);
});

test("services that keep lines open by their host or by a word of their programs, what a program makes of the browser, libraries by their own version, and where the other programs lie", () => {
  for (const [name, ...hosts] of [
    ["Pusher", "ws-eu.pusher.com", "ws.pusherapp.com"],
    ["Ably", "realtime.ably.io", "main.realtime.ably.net", "a.ably-realtime.com"],
    ["Socket.IO", "socket.io"],
    ["Firebase Realtime Database", "x.firebaseio.com", "x.europe-west1.firebasedatabase.app"],
    ["Cloud Firestore", "firestore.googleapis.com"],
    ["Liveblocks", "api.liveblocks.io"],
    ["PartyKit", "x.partykit.dev", "x.partykit.io"],
    ["Convex", "x.convex.cloud"],
    ["LiveKit", "x.livekit.cloud"],
    ["PubNub", "ps.pubnub.com", "ps.pndsn.com"],
    ["Stream", "chat.getstream.io", "chat.stream-io-api.com"],
    ["Sendbird", "ws-x.sendbird.com"],
  ])
    for (const host of hosts) assert.deepEqual(lines(`h="${host}"`), [name], host);
  for (const host of ["ably.io", "storage.googleapis.com", "notpusher.com", "pusher.common", "pusher.com-pany"])
    assert.deepEqual(lines(`h="${host}"`), [], host);
  for (const [word, name] of [
    ["HubConnectionBuilder", "SignalR"],
    ["/signalr", "SignalR"],
    ["phx_join", "Phoenix Channels"],
    ["ActionCable", "Action Cable"],
    ["actioncable", "Action Cable"],
    ["/realtime/v1", "Supabase Realtime"],
    ["partysocket", "PartyKit"],
    ["livekit", "LiveKit"],
    ["graphql-transport-ws", "GraphQL subscriptions"],
    ["y-websocket", "Yjs"],
    ["y-protocols", "Yjs"],
    ["nexus-websocket", "Intercom"],
    ["centrifuge", "Centrifugo"],
  ])
    assert.deepEqual([lines(`W=WebSocket;w="${word}"`), lines(`w="${word}"`)], [[name], []], word);
  assert.deepEqual(
    lines(
      'new Pusher("key");new WebTransport("https://live.example/wt");new window.WebSocket("wss://a.example/x");new ReconnectingWebSocket("/ws")',
    ),
    ["WebTransport https://live.example/wt", "WebSocket wss://a.example/x", "WebSocket /ws", "Pusher"].sort(
      (a, b) =>
        ["WebSocket wss://a.example/x", "Pusher", "WebTransport https://live.example/wt", "WebSocket /ws"].indexOf(a) -
        ["WebSocket wss://a.example/x", "Pusher", "WebTransport https://live.example/wt", "WebSocket /ws"].indexOf(b),
    ),
  );
  for (const [code, ...expected] of [
    ["new Worker(u)", "web workers"],
    ["new SharedWorker(u)", "web workers"],
    ["new window.Worker(u)", "web workers"],
    ["new RTCPeerConnection()", "WebRTC"],
    ['new BroadcastChannel("x")', "BroadcastChannel"],
    ['window.indexedDB.open("x")', "IndexedDB"],
    ['caches.open("x")', "Cache API"],
    ['caches?.open("x")', "Cache API"],
    ["navigator.gpu.requestAdapter()", "WebGPU"],
    ['navigator.serviceWorker.register("/sw.js")', "service worker"],
    ["navigator.credentials.get({publicKey:o})", "passkeys"],
    ["navigator.credentials.create({publicKey:o})", "passkeys"],
    ["navigator.credentials.get({password:!0})"],
    ["WebAssembly.instantiate(b)", "WebAssembly"],
    ["WebAssembly.instantiateStreaming(r)", "WebAssembly"],
    ["WebAssembly.compileStreaming(r)", "WebAssembly"],
    ['c.getContext("webgl2",o)', "WebGL"],
    ["c.getContext('webgl')", "WebGL"],
    ['c.getContext("experimental-webgl")', "WebGL"],
    ['c.getContext("2d")'],
    ["document.modelContext.registerTool(t)", "WebMCP tools"],
    ["navigator.modelContext?.provideContext(t)", "WebMCP tools"],
    ['myindexedDB.open("x")'],
    ["new MyWorker(u)"],
  ])
    assert.deepEqual(
      said(code).runs.map((r) => r.name),
      expected,
      code,
    );
  for (const [code, ...expected] of [
    ['{version:"3.45.1",mode:"global"}', "core-js 3.45.1"],
    ['{version:"3.45.1",mode:"pure"}', "core-js 3.45.1"],
    ['{jquery:"3.7.1"}', "jQuery 3.7.1"],
    ['VERSION="4.17.21"', "Lodash 4.17.21"],
    ['VERSION="4.5.0"'],
    ['REVISION="180"', "three.js 180"],
    ['{REVISION:"180"}', "three.js 180"],
    ['VERSION="180"'],
    ['"sentry.javascript.nextjs",v="10.2.0"', "Sentry 10.2.0"],
    ['htmx={version:"2.0.4"}', "htmx 2.0.4"],
    ['{version:"2.0.4"}'],
    ['{version:"3.14.1",flushAndStopDeferringMutations:f}', "Alpine.js 3.14.1"],
    ["/*!\n * jQuery JavaScript Library v3.7.1\n */", "jQuery 3.7.1"],
    ["/** @license DOMPurify 3.2.4 | x */", "DOMPurify 3.2.4"],
    ["/*! Chart js v4.4.0 */", "Chart 4.4.0"],
    ["/*! licensed 1.2.3 */"],
    ["/* DOMPurify 3.2.4 */"],
  ])
    assert.deepEqual(
      said(code).libraries.map((l) => `${l.name} ${l.version}`),
      expected,
      code,
    );
  const files = (code: string) => [...said(code).files];
  assert.deepEqual(
    files(
      '["static/chunks/a.js","_next/static/chunks/b.js","/assets/c.mjs","../chunks/d.js","js/e.js","build/f.js","dist/g.js","_app/immutable/h.js","words/i.js","https://x.example/assets/j.js"]',
    ),
    [
      "static/chunks/a.js",
      "_next/static/chunks/b.js",
      "/assets/c.mjs",
      "../chunks/d.js",
      "js/e.js",
      "build/f.js",
      "dist/g.js",
      "_app/immutable/h.js",
    ],
  );
  assert.deepEqual(
    files(
      'import{a as b}from"./x.js";import"./y.js";import("./z.js");import ("../w.js");r("./no.js");"{\\"f\\":\\"static/chunks/q.js\\"}"',
    ),
    ["./x.js", "./y.js", "./z.js", "../w.js", "static/chunks/q.js"],
    "what it imports, now or later, and a name in a text within a text",
  );
  assert.deepEqual(
    files('d.u=e=>"assets/"+({12:"pages.home",15:"chat"}[e]||e)+"-"+{12:"aa11",15:"bb22",19:"cc33"}[e]+".js",d.g=1'),
    ["assets/pages.home-aa11.js", "assets/chat-bb22.js", "assets/19-cc33.js"],
    "the map of a webpack program",
  );
  assert.deepEqual(files('d.u=e=>""+(({7:"x"})[e]||e)+"."+({7:"h1"})[e]+".js"'), ["./x.h1.js"]);
  assert.deepEqual(files('d.u=e=>{if(28372===e)return e+"-5cc59b.js";if(9===e)return e+"-ad3dd5.js"}'), [
    "./28372-5cc59b.js",
    "./9-ad3dd5.js",
  ]);
});

test("addresses for data in the tags of a page: what its programs read there, where htmx asks, where a form goes; pictures, files and pages about an API are none", () => {
  assert.deepEqual(
    inPage(`<script defer data-domain="a.example" data-api="https://count.example/api/event?token=1"></script><div class="x" data-endpoint='/api/cart?key=1&amp;id=2' data-image="/v1/pic/7" data-src="https://cdn.example/content/v1/9/a"></div>
    <button hx-post="/cart/add" hx-get="/cart?page=2">x</button><form method="post" action="/api/contact"></form><form action="/search"></form><a data-url="/docs/api/start" data-href="/shop">x</a><i data-api="/api/one.png" data-api-url="//api.example/x" data-again="/api/contact" data-w3="https://schema.org/api/x"></i>`)
      .tags,
    [
      ["", "https://count.example/api/event?token", "data-api"],
      ["", "/api/cart?key&id", "data-endpoint"],
      ["POST", "/cart/add", "hx-post"],
      ["GET", "/cart?page", "hx-get"],
      ["", "/api/contact", "action"],
      ["", "https://api.example/x", "data-api-url"],
    ],
  );
  const slow = performance.now(),
    long = "a".repeat(3_000_000);
  inPage(` data-${long}`);
  inPage(' data-x="/'.repeat(300_000));
  inPage(` action="/${long}`);
  inPage(" data-a ".repeat(400_000));
  assert.ok(performance.now() - slow < 10_000, `${Math.round(performance.now() - slow)} ms`);
});
test("counting, advertising and chat are other people's programs, but not on their own websites", () => {
  assert.deepEqual(
    [
      ["js.stripe.com", "acme.example"],
      ["o1.ingest.us.sentry.io", "acme.example"],
      ["www.googletagmanager.com", "acme.example"],
      ["js.stripe.com", "stripe.com"],
      ["www.cloudflare.com", "www.cloudflare.com"],
      ["cdn.acme.example", "www.acme.example"],
      ["notstripe.com", "acme.example"],
      ["stripe.com.example", "acme.example"],
    ].map(([host, home]) => foreign(host, home)),
    [true, true, true, false, false, false, false, false],
  );
});

test("the name of a program leads to the folder where the others lie", () => {
  for (const [name, from, to] of [
    ["static/chunks/x.js", "https://a.example/_next/static/chunks/main.js", "https://a.example/_next/static/chunks/x.js"],
    ["static/chunks/x.js", "https://a.example/shop/_next/static/chunks/main.js?v=1", "https://a.example/shop/_next/static/chunks/x.js"],
    ["_next/static/x.js", "https://a.example/pages", "https://a.example/_next/static/x.js"],
    ["assets/x.js", "https://cdn.example/app/assets/main.js", "https://cdn.example/app/assets/x.js"],
    ["./x.js", "https://cdn.example/app/assets/main.js", "https://cdn.example/app/assets/x.js"],
    ["../x.js", "https://cdn.example/app/assets/main.js", "https://cdn.example/app/x.js"],
    ["/x.js", "https://cdn.example/app/assets/main.js", "https://cdn.example/x.js"],
    ["assets/x.js", "https://a.example/", undefined],
  ] as const)
    assert.equal(fileAt(name, from), to, `${name} from ${from}`);
});

test("what an answer looks like: names of fields and kinds of values, never a value", () => {
  assert.deepEqual(
    [
      '{"a":1,"b":"x","c":null,"d":true,"e":"2026-12-31T10:00:00Z","f":"https://a.example","g":[],"h":{}}',
      '[{"id":1},{"id":2,"name":"Ann"}]',
      '{"items":[{"x":{"y":{"z":1}}}]}',
      '{"1":{"p":1},"2":{"p":1},"3":{"p":1},"4":{"p":1},"5":{"p":1},"6":{"p":1}}',
      '{"sk1234567890abcdefghij":1}',
      '42["hi",{"a":1}]',
      ')]}\',\n{"a":1}',
      "for (;;);[1,2]",
      "hello",
      '{"a":',
      "",
      '"text"',
    ].map((t) => shapeOfText(t)),
    [
      "{ a: number, b: text, c: null, d: yes or no, e: date, f: address, g: [], h: {} }",
      "[2 × { id: number, name: text }]",
      "{ items: [1 × { x: {…} }] }",
      "{ 6 by number or id: { p: number } }",
      "{ ***: number }",
      "[2 × text]",
      "{ a: number }",
      "[2 × number]",
      undefined,
      undefined,
      undefined,
      undefined,
    ],
  );
  assert.match(
    shapeOfText(JSON.stringify(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}x`, i]))))!,
    /k24x: number, and 5 more \}$/,
  );
  assert.match(
    shapeOfText(
      JSON.stringify(Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`${"long".repeat(12)}${String.fromCharCode(97 + i)}`, i]))),
    )!,
    /^.{799}…$/,
  );
});

/** Bits of programs as they come, and such as nearly are one of ours. */
const BITS = [
  'fetch("/x/a")',
  "fetch(`/x/${id}`,{method:'PUT'})",
  'fetch(b.u+"/api/q",{method:"POST"})',
  'prefetch("/x")',
  "$fetch('/x/b')",
  'r.get("/api/a")',
  'r.get(  "/pricing")',
  'r.post("/x",e)',
  "r.patch('/x')",
  '$.getJSON("/d/a",f)',
  'navigator.sendBeacon("/t",b)',
  'forget("/x/a")',
  '"/api/a"',
  '"/about"',
  '"/about/v2/x"',
  '"/v1/x?y=1"',
  '"/V2/x"',
  '"/victory"',
  "'/graphql'",
  '"/x\\/api\\/y"',
  '"/a"+b+"/api/c"',
  '"/a".concat(b,"/v1/c")',
  '"/two words/api"',
  '"https://api.a.example/x"',
  '"http://a.example"',
  '"//cdn.example/a.js"',
  '"///"',
  '"wss://a.example/s?k=1"',
  '"wss:"',
  "`${e}/api/x`",
  "`${e}/x`",
  "`${a.b(c)}/v3/${d}`",
  "`/u/${a?{b:1}:2}/api/x`",
  'x.open("GET","/d/x")',
  'x.open( "post", "/d/x")',
  'window.open("/d/x","GET")',
  '{url:"/api/x",method:"PUT"}',
  '{method:"PUT",path:"/api/x"}',
  '"{\\"url\\":\\"/api/x\\",\\"method\\":\\"POST\\"}"',
  't="/api/x";fetch(t,{method:"PUT"})',
  "new Worker(a)",
  "new window.SharedWorker(a)",
  "new Worker",
  "new MyWorker(a)",
  "renew Worker(a)",
  "new RTCPeerConnection()",
  'new BroadcastChannel("a")',
  'new WebSocket("wss://b.example/x")',
  "new ReconnectingWebSocket('/ws')",
  'new EventSource("/ev")',
  'new a.b.WebSocket("x")',
  "new WebTransport('https://a.example/w')",
  'new Pusher("k")',
  "new Map(a)",
  '"ws.pusher.com"',
  '"notpusher.common"',
  '"realtime.ably.io"',
  '"ably.io"',
  '"a.convex.cloud"',
  '"firestore.googleapis.com"',
  '"storage.googleapis.com"',
  '"x.partykit.dev"',
  '"chat.stream-io-api.com"',
  '"socket.io-client"',
  "WebSocket",
  "phx_join",
  "HubConnectionBuilder",
  '"/signalr"',
  "ActionCable",
  "actioncable",
  "/realtime/v1",
  "partysocket",
  "livekit",
  "graphql-transport-ws",
  "y-websocket",
  "y-protocols",
  "nexus-websocket",
  "centrifuge",
  "navigator.gpu.requestAdapter()",
  'navigator.serviceWorker.register("/s")',
  "navigator.credentials.get({publicKey:a})",
  "navigator.credentials.get({password:1})",
  "navigator.language",
  'indexedDB.open("a")',
  "caches?.open('a')",
  "document.open()",
  "WebAssembly.instantiate(b)",
  "WebAssembly.compileStreaming(b)",
  "WebAssembly.Memory",
  'c.getContext("webgl2")',
  "c.getContext( 'experimental-webgl')",
  'c.getContext("2d")',
  "document.modelContext.registerTool(a)",
  "modelContext?.provideContext(a)",
  "createContext(a)",
  '{version:"1.2.3"}',
  'version: "19.2.1",rendererPackageName:"react-dom"',
  'window.next={version:"16.1.0"}',
  'conversion:"1.2.3"',
  '{version:"3.4.5",mode:"global"}',
  'jquery:"3.7.1"',
  'VERSION="4.17.21"',
  "REVISION:'180'",
  'REVISION="180"',
  "SUBVERSION=1",
  'sentry.javascript.nextjs",v="10.2.0"',
  "sentry.javascript.",
  "/*! GSAP 3.12.5 */",
  "/** @license React v18.3.1 */",
  "/* a remark 1.2 */",
  "/*!\n * jQuery JavaScript Library v3.7.1\n */",
  "/*",
  "*/",
  "query Feed{a}",
  "query GetUser($id: ID!){a}",
  "mutation SaveIt @x{a}",
  "subscription OnIt {a}",
  "a query string",
  "every query ",
  'operationName:"Go"',
  'operationKind:"query"',
  'name:"AppQuery",operationKind:"query"',
  'operation:"query",name:{kind:"Name",value:"Feed2"}',
  "operational:1",
  `createServerReference)("${"a1".repeat(20)}",b.c,void 0,d.e,"doIt")`,
  "createServerReference",
  'path:"/p"',
  "path: '/p'",
  'path:"/p/:id"',
  'path:"/q/x"',
  'width:"/p"',
  '"static/chunks/a.js"',
  'from"./b.js"',
  "import('./c.mjs')",
  '"{\\"f\\":\\"assets/d.js\\"}"',
  '"json"',
  ".js",
  'd.u=e=>"assets/"+({1:"n"})[e]+"-"+({1:"h"})[e]+".js"',
  "e.u=1",
  'self.__BUILD_MANIFEST={sortedPages:["/","/größe"]}',
  '"/api/größe"',
  "é",
  "\u00a0",
  "日本",
  "\\",
  '"',
  "'",
  "`",
  "${",
  "}",
  "(",
  ")",
  "/",
  "//",
  ";",
  "\n",
  " ",
  "",
  "a",
  "0",
  "_",
  "$",
  "-",
  ".",
];
test("four thousand programs made by chance say what they said to the patterns in JavaScript that this engine was written from", () => {
  let seed = 20261231;
  const dice = (n: number) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), Math.floor((seed / 4294967296) * n)),
    all = createHash("sha256");
  let found = 0;
  for (let n = 0; n < 4_000; n++) {
    let code = "x".repeat(dice(17));
    for (let k = dice(n % 10 ? 25 : 200); k >= 0; k--) {
      const bit = BITS[dice(BITS.length)],
        cut = dice(12);
      code +=
        (cut === 0 ? bit.slice(0, dice(bit.length + 1)) : cut === 1 ? bit.slice(dice(bit.length + 1)) : bit) +
        ["", "", ";", ",", " ", "\n", "+", "(", "a"][dice(9)];
    }
    const s = scan("a.js", code);
    all.update(JSON.stringify({ ...s, talks: [...s.talks], files: [...s.files] }));
    found += s.doors.length;
  }
  assert.ok(found > 10_000, String(found));
  assert.equal(all.digest("hex"), "b5146945f88a377e3be50ed4e70ce9eb91ec3878e635d0ff94a3fe51f675f8a4");
});

test("an address that was asked is known by what a program says of it, and a pattern made to be slow costs no time", () => {
  for (const [pattern, path, beginning] of [
    ["/api/items/{}", "/api/items/7", ""],
    ["/api/items/{}?page", "/api/items/7", ""],
    ["/api/items/{}", "/api/items/7/x", undefined],
    ["/api/v{}-{id}x/a", "/api/v1-22x/a", ""],
    ["/api/v{}-{id}x/a", "/api/v1x/a", undefined],
    ["{base}/v3/{}", "https://a.example/shop/v3/9", "https://a.example/shop"],
    ["{}/v3/{}", "/v3/9", ""],
    ["{}/v3/{}", "/v4/9", undefined],
    ["/a", "/b", undefined],
  ] as const)
    assert.equal(fits(pattern, path), beginning, `${pattern} ${path}`);
  const t = process.cpuUsage();
  fits(`/${"{}a".repeat(60)}b`, `/${"a".repeat(5_000)}`);
  assert.ok(process.cpuUsage(t).user < 500_000);
});

test("a program made to be slow is read in time", () => {
  for (const code of [
    "/*".repeat(200_000),
    '"/api/'.repeat(100_000),
    "`${".repeat(100_000),
    "new WebSocket(".repeat(60_000),
    "fetch('".repeat(100_000),
    'fetch("/a",{'.repeat(60_000),
    "query a".repeat(100_000),
    "htmx".repeat(100_000),
    "sentry.javascript.aa".repeat(20_000),
    "https://a.a.a.a.a".repeat(50_000),
    "sortedPages:[".repeat(50_000),
    "/*! a".repeat(100_000),
  ]) {
    const t = process.cpuUsage(); // (of this program alone: other work on the computer does not count)
    said(code);
    inPage(`<script>${code.replaceAll("/", "<script>")}`);
    const ms = Math.round(process.cpuUsage(t).user / 1000);
    assert.ok(ms < 1_500, `${code.slice(0, 20)}: ${ms} ms`);
  }
});

// ---------- a whole website ----------

const AS_READ = `http://HERE/  HTTP 200, N s: the page and 5 of its programs
  framework   Next.js  page /_next/static/chunks/app/
  analytics   Google Analytics  page googletagmanager.com/gtag/js?id=G-ABCDEFG
  builder     Astro v5.2.1  page <meta name="generator" content="Astro v5.2.1">
  errors      Sentry  a program of the page names sentry-cdn.com
  data doors  GET     /.well-known/api-catalog               header link: rel="api-catalog"
              GET     /api/hello                             the page: fetch("/api/hello") ; navigator.serviceWorker.register("/sw.js")
              DELETE  /api/late                              lazy-d4.js: fetch("/api/late",{method:"DELETE"})
              POST    /api/orders                            index-a1.js: lazy-d4.js"];r.post("/api/orders",x);new WebSocket(\`wss://live.acme.example/v1/\${room}\`…
              GET     /feed.xml                              the page: a feed or a search the page offers
              GET     /help/api                              header link: rel="service-doc"
              GET     /openapi.yaml                          the page: what it says of its API
              GET     /wp-json/                              the page: WordPress names it
              POST    https://acme.example/mcp               the card of its MCP server Acme tools
              GET     https://api.acme.example/openapi.json  its API catalog: what the API can do
              ?       https://api.acme.example/v2            its API catalog
  GraphQL     GetUser
  functions   saveOrder
  open lines  WebSocket  wss://live.acme.example/v1/{room}  index-a1.js: new WebSocket(\`wss://live.acme.example/v1/\${room}\`);h="https://js.sentry-cdn.com/x.min.…
              WebSocket  wss://live.acme.example            content-security-policy: connect-src
  carries     React 19.2.1   vendor-b2.js: .1.4 */var v={version:"19.2.1",rendererPackageName:"react-dom"};a=\`query GetUser($id: I…
              Swiper 11.1.4  vendor-b2.js: /*! Swiper 11.1.4 */var v={version:"19.2.1",rendererPackageName:"react-dom"}
  runs with   service worker  the page: api/hello") ; navigator.serviceWorker.register("/sw.js")
              web workers     vendor-b2.js: ,{path:"/c"}];new Worker(x);indexedDB.open("d") //# sourceMappingURL=vendor-b2.js.map
              IndexedDB       vendor-b2.js: new Worker(x);indexedDB.open("d") //# sourceMappingURL=vendor-b2.js.map
  routes      /a, /b/:id, /c, /pricing
  may talk to https://api.acme.example, wss://live.acme.example
  loading     first byte N ms, page 0.7 KB as N KB (br), 4 programs named, 2 hold the page up, 5 read: 0.6 KB as N KB
  heaviest    vendor-b2.js 0.4 KB, index-a1.js 0.2 KB, lazy-d4.js 0.0 KB; 1 names a source map
  keeping     page: public, max-age=0; at the edge: HIT, 12 s old; 3 of 5 programs for a month or longer; a service worker
  guards      HTTPS only, kept 365 days, content rules (CSP), no guessing of types
  says        robots.txt, 1 sitemap, llms.txt, an API catalog, an MCP server (Acme tools), "search=yes, ai-train=no"
  turns away  GPTBot
  (a bare address has no name records)`;

const asked: string[] = [],
  SLOW = 'fetch("/a",{'.repeat(250_000);
const FILES: Record<string, [string, string, Record<string, string>?]> = {
  "/": [
    "text/html",
    '<!doctype html><title>Acme</title><meta name="generator" content="Astro v5.2.1"><script src="/assets/index-a1.js" type="module"></script><script src="/old.js"></script><script src="https://www.googletagmanager.com/gtag/js?id=G-ABCDEFG"></script><link rel="modulepreload" href="/assets/vendor-b2.js"><link rel="modulepreload" href="/old.js"><link rel="alternate" type="application/rss+xml" href="/feed.xml"><link rel="https://api.w.org/" href="/wp-json/"><link rel="service-desc" href="/openapi.yaml"><script src="/_next/static/chunks/app/(shop)/pricing/page-0f1e.js" defer></script><h1>Acme</h1><script>fetch("/api/hello")</script><script>navigator.serviceWorker.register("/sw.js")</script>',
    {
      "cache-control": "public, max-age=0",
      "cf-cache-status": "HIT",
      age: "12",
      "strict-transport-security": "max-age=31536000",
      "alt-svc": 'h3=":443"; ma=86400',
      link: '</.well-known/api-catalog>; rel="api-catalog", </style.css>; rel=preload; as=style, </help/api>; rel=service-doc',
      "content-security-policy": "default-src 'self'; connect-src 'self' https://api.acme.example wss://live.acme.example",
      "x-content-type-options": "nosniff",
    },
  ],
  "/assets/index-a1.js": [
    "text/javascript",
    'import("./lazy-c3.js");const f=["assets/lazy-d4.js"];r.post("/api/orders",x);new WebSocket(`wss://live.acme.example/v1/${room}`);h="https://js.sentry-cdn.com/x.min.js"',
    { "cache-control": "public, max-age=31536000, immutable" },
  ],
  "/assets/vendor-b2.js": [
    "text/javascript",
    '/*! Swiper 11.1.4 */var v={version:"19.2.1",rendererPackageName:"react-dom"};a=`query GetUser($id: ID!) { user(id: $id) { name } }`;b=(0,r.createServerReference)("7f16b56176d9438f38980ba0a6dc7d9d17f37818d4",i.callServer,void 0,i.findSourceMapURL,"saveOrder");c=[{path:"/a"},{path:"/b/:id"},{path:"/c"}];new Worker(x);indexedDB.open("d")\n//# sourceMappingURL=vendor-b2.js.map',
    { "cache-control": "public, max-age=31536000, immutable" },
  ],
  "/assets/lazy-d4.js": ["text/javascript", 'fetch("/api/late",{method:"DELETE"})', { "cache-control": "max-age=2592000" }],
  "/_next/static/chunks/app/(shop)/pricing/page-0f1e.js": ["text/javascript", "1", { "cache-control": "max-age=2591999" }],
  "/.well-known/security.txt": ["text/plain", "Contact: x@acme.example", { ":status": "404" }],
  "/based": [
    "text/html",
    '<!doctype html><base href="/sub/"><title>x</title><form toolname="order"></form><script type="speculationrules">{}</script><script src="a.js"></script><script src="/gone.js"></script><script src="/fallback.js"></script><script src="/big.js"></script><script src="https://"></script><script src="data:text/javascript,1"></script>',
    { link: '</wp-json/>; rel="https://api.w.org/"', "content-security-policy-report-only": "connect-src https://report.acme.example" },
  ],
  "/tags": [
    "text/html",
    '<!doctype html><title>x</title><link rel="alternate" title="JSON" type="application/json" href="/wp-json/wp/v2/pages/14278"><link rel="alternate" type="application/json+oembed" href="/wp-json/oembed/1.0/embed?url=x"><link href="tags.md" type="text/markdown" rel="alternate"><link rel="alternate" hreflang="de" href="/de"><p data-api="/api/basket" data-src="/api/pic">x</p><script>fetch("/api/basket")</script>',
  ],
  "/gone.js": ["text/javascript", 'fetch("/api/gone")', { ":status": "404" }],
  "/fallback.js": ["text/html", 'fetch("/api/fallback")'],
  "/big.js": ["text/javascript", `/*${"x".repeat(700_000)}*/fetch("/api/big")`],
  "/many": [
    "text/html",
    `<!doctype html><title>Many</title>${Array.from({ length: 30 }, (_, i) => `<script src="/m/${i}.js"></script>`).join("")}<script src="/_next/static/chunks/app/(shop)/prices/page-1a.js"></script><script src="/_next/static/chunks/app/prices/page-2b.js"></script>`,
  ],
  ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`/m/${i}.js`, ["text/javascript", `fetch("/api/m/${i}");u="/api/m"`]])),
  "/_next/static/chunks/app/(shop)/prices/page-1a.js": ["text/javascript", "1"],
  "/_next/static/chunks/app/prices/page-2b.js": ["text/javascript", "1"],
  "/sub/a.js": ["text/javascript", "1"],
  "/again": [
    "text/html",
    '<!doctype html><title>Again</title><h1>words that stay</h1><script src="/kept.js"></script><script src="/fresh.js"></script>',
    { "cache-control": "no-store" },
  ],
  "/kept.js": [
    "text/javascript",
    `fetch("/api/kept");//${Array.from({ length: 1_500 }, (_, i) => createHash("sha1").update(String(i)).digest("base64")).join("")}`,
    { "cache-control": "max-age=86400" },
  ],
  "/fresh.js": ["text/javascript", "1", { "cache-control": "no-store" }],
  "/api/kept": ["application/json", '{"a":1}', { "cache-control": "max-age=86400" }],
  "/old.js": ["text/javascript", "document.title"],
  "/slow": [
    "text/html",
    `<!doctype html><title>Slow</title><h1>words</h1><script>${SLOW}</script><script src="/slow.js"></script><script src="/quick.js"></script>`,
  ],
  "/slow.js": ["text/javascript", SLOW],
  "/quick.js": ["text/javascript", 'fetch("/api/quick")'],
  "/live": [
    "text/html",
    '<!doctype html><title>Live</title><h1>Live</h1><p id="p">words that stand there</p><script>const w="/api/named";fetch("/api/named?token=abc").then((r)=>r.json()).then((j)=>{p.textContent=j.said});fetch("/data/"+["a","b"].join("-"),{method:"POST"});new WebSocket("ws://"+location.host+"/feed?key=1");new EventSource("/events");const b="";fetch(b+"/api/led");const s="ws://"+location.host+"/second";new WebSocket(s);new window["Web"+"Socket"]("ws://"+location.host+"/third");fetch("/pricing?_rsc=1a2b",{headers:{RSC:"1"}});fetch("/about/team",{headers:{"next-router-prefetch":"1"}})</script>',
  ],
  "/nameless": [
    "text/html",
    '<!doctype html><title>Nameless</title><h1>words that stand there</h1><script>const s="ws://"+location.host+"/second";new WebSocket(s)</script>',
  ],
  "/api/led": ["application/json", '{"led":[1]}'],
  "/api/named?token=abc": ["application/json", '{"said":"it came"}'],
  "/events": ["text/event-stream", 'data: {"price":1}\n\ndata: {"price":2}\n\n'],
  "/data/a-b": ["application/json", "{}"],
  "/robots.txt": [
    "text/plain",
    "User-agent: *\nContent-Signal: search=yes, ai-train=no\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: https://acme.example/sitemap.xml\n",
  ],
  "/.well-known/api-catalog": [
    "application/linkset+json",
    '{"linkset":[{"anchor":"https://api.acme.example/v2","service-desc":[{"href":"https://api.acme.example/openapi.json","type":"application/json"}]}]}',
  ],
  "/.well-known/mcp/server-card.json": [
    "application/json",
    '{"serverInfo":{"name":"acme","title":"Acme tools"},"transport":{"type":"streamable-http","endpoint":"https://acme.example/mcp"}}',
  ],
  "/llms.txt": ["text/plain", "# Acme\n\nWhat we do, for programs."],
};
const site = http.createServer((q, r) => {
  asked.push(q.url!);
  const f = FILES[q.url!];
  if (!f) return void r.writeHead(404, { "content-type": "text/html" }).end("<h1>Not found</h1>");
  const { ":status": status = "200", ...more } = f[2] ?? {};
  r.writeHead(Number(status), { "content-type": f[0], "content-encoding": "br", ...more }).end(brotliCompressSync(f[1]));
});
// (a WebSocket by hand: the greeting, and two messages)
site.on("upgrade", (q, line) => {
  line
    .on("error", () => {})
    .write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(`${q.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64")}\r\n\r\n`,
    );
  for (const said of ['{"op":"hi"}', "ho"]) line.write(Buffer.concat([Buffer.from([0x81, said.length]), Buffer.from(said)]));
});
await new Promise<void>((ok) => site.listen(0, "127.0.0.1", ok));
after(async () => {
  await closeChrome();
  closeConnections();
  site.close();
  site.closeAllConnections();
});

test("a whole website: its programs and those they name are read once, other companies' are not, nothing that is found is tried", async () => {
  const d = await drill(`http://127.0.0.1:${(site.address() as AddressInfo).port}/`, { private: true });
  assert.deepEqual(
    d.doors.map((x) => `${x.method} ${x.address}`.trim()),
    [
      "GET /.well-known/api-catalog",
      "GET /api/hello",
      "DELETE /api/late",
      "POST /api/orders",
      "GET /feed.xml",
      "GET /help/api",
      "GET /openapi.yaml",
      "GET /wp-json/",
      "POST https://acme.example/mcp",
      "GET https://api.acme.example/openapi.json",
      "https://api.acme.example/v2",
    ],
  );
  assert.deepEqual(
    d.lines.map((x) => `${x.address} | ${x.where.split(":")[0]}`),
    ["wss://live.acme.example/v1/{room} | index-a1.js", "wss://live.acme.example | content-security-policy"],
  );
  assert.deepEqual(d.libraries.map((x) => `${x.name} ${x.version}`).sort(), ["React 19.2.1", "Swiper 11.1.4"]);
  assert.ok(
    d.found.some((f) => f.name === "Astro v5.2.1") &&
      d.found.some((f) => f.name === "Sentry" && /a program of the page names/.test(f.where)),
    JSON.stringify(d.found),
  );
  assert.deepEqual(
    [
      d.loading.scripts,
      d.loading.read,
      d.loading.packing,
      d.loading.blocking,
      d.loading.pagePacked < d.loading.pageBytes,
      d.loading.pagePacked > 100,
    ],
    [4, 5, "br", 2, true, true],
    "the old one and the counter hold the page up",
  );
  assert.deepEqual(
    [d.keeping.page, d.keeping.edge, d.keeping.age, d.keeping.long, d.keeping.worker],
    ["public, max-age=0", "HIT", 12, 3, true],
  );
  assert.deepEqual(
    [d.says, d.hosts],
    [
      {
        robots: true,
        sitemaps: 1,
        llms: true,
        security: false,
        catalog: true,
        mcp: "Acme tools",
        away: ["GPTBot"],
        signal: "search=yes, ai-train=no",
      },
      ["https://api.acme.example", "wss://live.acme.example"],
    ],
  );
  assert.ok(d.guards.includes("HTTPS only, kept 365 days") && d.guards.includes("content rules (CSP)"));
  assert.deepEqual(
    asked.toSorted(),
    [
      "/",
      "/.well-known/api-catalog",
      "/.well-known/mcp/server-card.json",
      "/.well-known/security.txt",
      "/_next/static/chunks/app/(shop)/pricing/page-0f1e.js",
      "/assets/index-a1.js",
      "/assets/lazy-c3.js",
      "/assets/lazy-d4.js",
      "/assets/vendor-b2.js",
      "/llms.txt",
      "/old.js",
      "/robots.txt",
    ],
    "nothing else, and nothing twice",
  );
  assert.equal(
    drillText(d)
      .replace(/127\.0\.0\.1:\d+/, "HERE")
      .replace(/\d+\.\d s:/, "N s:")
      .replace(/first byte \d+ ms/, "first byte N ms")
      .replace(/as \d\.\d KB/g, "as N KB"),
    AS_READ,
  );
  const few = drillText(d, 2);
  for (const line of [
    "\n              and 9 more\n",
    "\n              and 1 more\n",
    "/a, /b/:id and 2 more\n",
    "robots.txt, 1 sitemap and 4 more\n",
  ])
    assert.ok(few.includes(line), line);
  const many = drillText({
    ...d,
    doors: [
      { method: "", address: "/x", where: "asked while the page opened: HTTP 200", asked: "HTTP 200" },
      { method: "GET", address: "/y", where: "a.js: y", asked: "HTTP 204" },
    ],
    says: { ...d.says, sitemaps: 2 },
    loading: {
      ...d.loading,
      protocol: "HTTP/2",
      tls: "TLSv1.3",
      issuer: "Let's Encrypt",
      until: "2027-03-01",
      pageBytes: 1_234_567,
      packing: "none",
      blocking: 0,
      read: 0,
      heavy: [],
    },
  });
  for (const line of [
    "  data doors  ?    /x  asked while the page opened: HTTP 200\n              GET  /y  (asked: HTTP 204) a.js: y\n",
    "HTTP/2, offers HTTP/3, TLSv1.3 by Let's Encrypt until 2027-03-01, first byte ",
    "page 1,235 KB, not packed, 4 programs named\n",
    "robots.txt, 2 sitemaps, llms.txt",
    "HIT, 12 s old; a service worker\n",
  ])
    assert.ok(many.includes(line), `${line}\n${many}`);
  assert.ok(!many.includes("heaviest"));
});

test("a page that says where its files lie, names tools for agents and pages to load ahead, and has scripts that lead nowhere", async () => {
  asked.length = 0;
  const d = await drill(`http://127.0.0.1:${(site.address() as AddressInfo).port}/based`, { private: true });
  assert.deepEqual(
    [d.loading.read, asked.filter((x) => x.endsWith(".js")).sort()],
    [2, ["/big.js", "/fallback.js", "/gone.js", "/sub/a.js"]],
  );
  assert.deepEqual(
    d.runs.map((r) => r.name),
    ["speculation rules", "WebMCP tools"],
  );
  assert.deepEqual(
    [
      d.doors.map((x) => x.address).filter((a) => a.startsWith("/") && !a.startsWith("/.well-known/")),
      d.hosts.includes("https://report.acme.example"),
    ],
    [["/api/big", "/wp-json/"], true],
    "a long program is read to its end; an error page and a page in the place of a program are not read as one; rules that are only tried out count too",
  );
});

test("a page says itself where it is given as data: as JSON, as Markdown, and in its tags", async () => {
  const d = await drill(`http://127.0.0.1:${(site.address() as AddressInfo).port}/tags`, { private: true });
  assert.deepEqual(
    d.doors.filter((x) => x.where.startsWith("the page")).map((x) => `${x.method} ${x.address} | ${x.where.split(": ")[1]}`),
    ['GET /api/basket | fetch("/api/basket")', "GET /tags.md | itself as Markdown", "GET /wp-json/wp/v2/pages/{} | itself as JSON"],
  );
});
test("many programs: each of them is read, a route is told once, and the beginning of other doors is a door when it is no bare word", async () => {
  const d = await drill(`http://127.0.0.1:${(site.address() as AddressInfo).port}/many`, { private: true }),
    own = d.doors.filter((x) => x.address.startsWith("/api/m"));
  assert.deepEqual([d.loading.read, own.length, own.filter((x) => x.address === "/api/m").length, d.routes], [32, 31, 1, ["/prices"]]);
});

test("a number of files is a number of files, and a site that turns us away still says what its headers say", async () => {
  asked.length = 0;
  const d = await drill(`http://127.0.0.1:${(site.address() as AddressInfo).port}/`, { private: true, files: 1 });
  assert.deepEqual([d.loading.read, asked.filter((x) => x.endsWith(".js")).length], [1, 1]);
  const none = await drill(`http://127.0.0.1:${(site.address() as AddressInfo).port}/nowhere`, { private: true });
  assert.deepEqual(
    [none.status, none.doors.map((x) => x.where), none.notes[0]],
    [
      404,
      ["the card of its MCP server Acme tools", "its API catalog: what the API can do", "its API catalog"],
      "it answers HTTP 404: only its headers and name records speak",
    ],
  );
});

test("programs made to be slow are given up after a moment, and it says so; the others are read", async () => {
  const d = await drill(`http://127.0.0.1:${(site.address() as AddressInfo).port}/slow`, { private: true });
  const own = d.doors.map((x) => x.address).filter((a) => a.startsWith("/"));
  assert.deepEqual(
    [own, d.notes.filter((n) => /too much work/.test(n))],
    [["/api/quick"], ["the programs in the page itself take too much work to read", "1 of its programs took too much work to read"]],
  );
});

test(
  "opened a second time, what the browser may keep is not asked for again",
  { skip: !findChrome() && "no browser here", timeout: 60_000 },
  async () => {
    asked.length = 0;
    const port = (site.address() as AddressInfo).port,
      d = await drill(`http://127.0.0.1:${port}/again`, { private: true, twice: true }),
      o = d.opened;
    assert.ok(o?.again, d.notes.join("\n"));
    assert.deepEqual(
      [
        o.requests - asked.filter((x) => x === "/favicon.ico").length,
        o.again.requests,
        asked.filter((x) => x === "/kept.js").length,
        asked.filter((x) => x === "/fresh.js").length,
      ],
      [4, 2, 2, 3],
      "the page, two programs and an answer (and the browser's own question for an icon); then the page and what may not be kept (the look itself reads each program once)",
    );
    assert.ok(o.bytes > 30_000 && o.again.bytes < 3_000, JSON.stringify(o));
    assert.deepEqual(
      d.doors.filter((x) => x.asked).map((x) => [x.address, x.gives]),
      [["/api/kept", "{ a: number }"]],
      "the second visit adds nothing",
    );
    assert.match(
      drillText(d),
      /\n  again +first words after \d+ ms, the largest thing after \d+ ms, everything after \d+ ms; 2 questions, \d\.\d KB: 9\d % came out of the browser's cache\n/,
    );
  },
);

test(
  "opened in the browser of this computer it says what the page really asked for, what came back, and which lines it opened",
  { skip: !findChrome() && "no browser here", timeout: 60_000 },
  async () => {
    const port = (site.address() as AddressInfo).port,
      d = await drill(`http://127.0.0.1:${port}/live`, { private: true, live: true });
    assert.deepEqual(
      d.doors.filter((x) => x.asked).map((x) => [x.method, x.address, x.asked, x.gives]),
      [
        ["GET", "/api/led", "HTTP 200, application/json", "{ led: [1 × number] }"],
        ["GET", "/api/named?token", "HTTP 200, application/json", "{ said: text }"],
        ["POST", "/data/{}", "HTTP 200, application/json", "{}"],
      ],
      "one that the program names, one it puts together, and one whose beginning it puts in",
    );
    assert.deepEqual(
      d.doors.filter((x) => x.address.includes("led")).map((x) => x.where.split(":")[0]),
      ["the page"],
      "told once, with the address it really had and the place that names it",
    );
    assert.deepEqual(
      d.lines.map((x) => [x.name, x.address, x.messages, x.gives]).sort(),
      [
        ["Event stream", "/events", 2, "{ price: number }"],
        ...["feed?key", "second", "third"].map((x) => ["WebSocket", `ws://127.0.0.1:${port}/${x}`, 2, "{ op: text }"]),
      ],
      "each line once, with the address it really had",
    );
    const named = await drill(`http://127.0.0.1:${port}/nameless`, { private: true, live: true });
    assert.deepEqual(
      [d.lines.find((l) => l.address.endsWith("third"))!, ...named.lines].map((l) => [l.address.split("/").at(-1), l.where.split(":")[0]]),
      [
        ["third", "opened while the page loaded"],
        ["second", "the page"],
      ],
      "a line whose address the program does not say gets the one it really had",
    );
    assert.deepEqual(
      [d.routes, d.doors.filter((x) => /pricing|team/.test(x.address)).map((x) => x.asked)],
      [
        ["/about/team", "/pricing"],
        [undefined, undefined],
      ],
      "pages that are fetched ahead are routes, not doors that gave data",
    );
    assert.match(drillText(d), /GET +\/api\/named\?token +gives \{ said: text \}\n/);
    assert.match(drillText(d), /WebSocket +ws:\S+ +2 messages like \{ op: text \}; the page: /);
    assert.ok(
      d.opened &&
        d.opened.elements >= 7 &&
        d.opened.requests >= 4 &&
        d.opened.bytes > 300 &&
        d.opened.firstMs > 0 &&
        d.opened.loadedMs > 0 &&
        d.opened.memory > 100_000,
      JSON.stringify(d.opened),
    );
  },
);
