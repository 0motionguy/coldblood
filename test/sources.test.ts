import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import "../src/engines.ts";
import { answer, type Here } from "../src/mcp.ts";
import { querySource, question, savedSource, type Source } from "../src/sources.ts";

const thread = "https://www.reddit.com/r/example/comments/abc123/",
  video = "abcdefghijk",
  monid = (output: unknown) => ({ status: "COMPLETED", outcome: "SUCCESS", cost: { value: 0 }, output }),
  comments = monid({ data: { comments: [
    { id: "a", text: "First", author: "Bee", likes: 0, depth: 0, postedAt: "2026-08-11" },
    { id: "b", parentId: "a", text: "Same words", depth: 1 },
    { id: "b", parentId: "a", text: "Same words", depth: 1 },
    { id: "c", parentId: "a", text: "Same words", author: { handle: "Finch" }, depth: 1 },
    { id: "d", text: "Beginning…" },
  ] } });
type Seen = { url: string; headers: Headers; body?: any; redirect?: string; method?: string };
function offline(t: TestContext, ...responses: Response[]) {
  const seen: Seen[] = [];
  process.env.COLDBLOOD_MONID_KEY = "example-one";
  process.env.COLDBLOOD_TREG_TOKEN = "example-two";
  t.mock.method(globalThis, "fetch", async (url: URL | string, init: RequestInit) => {
    seen.push({ url: String(url), headers: new Headers(init.headers), redirect: init.redirect, method: init.method,
      body: init.body && JSON.parse(String(init.body)) });
    const response = responses.shift();
    if (!response) throw new Error("Unexpected request");
    return response;
  });
  return seen;
}
const ask = (method: string, params: object, here: Partial<Here> = {}) =>
  answer({ jsonrpc: "2.0", id: 1, method, params }, { here }) as Promise<any>;
const call = (args: object, here: Partial<Here>) => ask("tools/call", { name: "query_source", arguments: args }, here);
const search = question("treg", "web", "snow & ice");
const hits = { rows: [{ url: "https://example.com/ice", title: "Ice", snippet: "A short preview" }] };
const result = () => Response.json(hits, { headers: { "x-treg-cost-micro": "0" } });

test("sources are absent by default, including when credentials exist, and cannot be selected by the agent", async (t) => {
  const seen = offline(t);
  const list = async (sources?: Source[]) => (await ask("tools/list", {}, { sources })).result.tools;
  assert.ok(!(await list()).some((tool: any) => tool.name === "query_source"));
  assert.deepEqual((await list(["monid"])).at(-1).inputSchema.required, ["source", "job", "subject"]);
  const args = { source: "treg", job: "web", subject: "ice" };
  assert.ok((await call(args, {})).error);
  assert.ok((await call(args, { sources: ["monid"] })).result.isError);
  const extra = (await call({ ...args, paid: true }, { sources: ["treg"] })).result;
  assert.equal(extra.isError, true);
  assert.match(extra.content[0].text, /knows no .*paid/);
  assert.equal(seen.length, 0);
});

test("a free post question sends only its canonical address and preserves distinct replies, zero and unknown", async (t) => {
  const seen = offline(t, Response.json(comments));
  const q = question("monid", "comments", thread + "?ref=elsewhere#words");
  const data = await querySource(q);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, "https://api.monid.ai/v1/run");
  assert.equal(seen[0].redirect, "error");
  assert.equal(seen[0].headers.get("authorization"), "Bearer example-one");
  assert.deepEqual(seen[0].body, { provider: "sft", endpoint: "/free/reddit/comments", input: { body: { post: thread, limit: 25 } } });
  assert.deepEqual(data.items.map((i) => i.id), ["a", "b", "c", "d"]);
  assert.deepEqual(data.items.map((i) => i.author), ["Bee", undefined, "Finch", undefined]);
  assert.equal(data.items[0].score, 0);
  assert.equal(data.items[1].score, undefined);
  assert.equal(data.items[0].date, "2026-08-11");
  assert.equal(data.items[2].parent, "a");
  assert.equal(data.items[3].truncated, true);
  assert.equal(data.thread, thread);
  assert.equal(data.costUsd, 0);
  assert.doesNotMatch(JSON.stringify(data), /example-one|example-two/);
});

test("Reddit posts keep author handles without guessing from display names", () => {
  const posts = [
    { title: "Moon", author: { handle: " night_owl ", displayName: "Owl" } },
    { title: "Sun", author: "dawn" },
    { title: "Stars", author: { displayName: "Sky" } },
    { title: "Comet", author: null },
  ];
  const raw = JSON.stringify(monid({ data: { posts } }));
  for (const job of ["community", "reddit"]) {
    const data = savedSource(question("monid", job, "astronomy"), raw);
    assert.deepEqual(data.items.map((item) => item.author), ["night_owl", "dawn", undefined, undefined]);
  }
});

test("saved, library, CLI and agent answers carry the same facts, including text-only agents", async (t) => {
  const seen = offline(t, Response.json(comments));
  const q = question("monid", "comments", thread);
  const { saved, ...expected } = JSON.parse(JSON.stringify(savedSource(q, JSON.stringify(comments))));
  assert.equal(saved, true);
  const folder = mkdtempSync(join(tmpdir(), "source-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const file = join(folder, "response.json");
  writeFileSync(file, JSON.stringify(comments));
  const cli = spawnSync(process.execPath, ["--no-warnings", "src/cli.ts", "data", "monid", "comments", thread, "--saved", file],
    { encoding: "utf8", env: { ...process.env, COLDBLOOD_MONID_KEY: "", COLDBLOOD_TREG_TOKEN: "" } });
  assert.equal(cli.status, 0, cli.stderr);
  assert.deepEqual(JSON.parse(cli.stdout), { ...expected, saved: true });
  const { result } = await call({ source: q.via, job: q.job, subject: q.subject }, { sources: ["monid"] });
  assert.deepEqual(result.structuredContent, expected);
  assert.deepEqual(JSON.parse(result.content[0].text), expected);
  assert.equal(seen.length, 1);
});

test("search is a free, encoded GET. A long answer can continue without another request", async (t) => {
  const seen = offline(t, result());
  const here: Partial<Here> = { sources: ["treg"], letters: 55 };
  const args = { source: "treg", job: "web", subject: search.subject };
  const first = (await call(args, here)).result.content[0].text;
  assert.match(first, /from=55/);
  const tail = (await call({ ...args, from: 55 }, { ...here, letters: 500 })).result.content[0].text;
  const joined = JSON.parse(first.slice(0, 55) + tail);
  assert.equal(joined.items[0].snippet, "A short preview");
  assert.equal(joined.items[0].text, undefined);
  assert.equal(joined.costUsd, 0);
  assert.equal(joined.via, "treg");
  assert.ok((await call({ ...args, from: 55 }, { sources: ["treg"] })).result.isError);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, "https://treg.to/call/crawl4ai.web.search:free?q=snow+%26+ice");
  assert.equal(seen[0].method, "GET");
  assert.equal(seen[0].headers.get("x-treg-token"), "example-two");
  assert.equal(seen[0].headers.get("authorization"), null);
  assert.equal(seen[0].redirect, "error");
});

test("both caption formats keep times in milliseconds and omit a duplicate transcript", async (t) => {
  const seen = offline(t,
    Response.json(monid({ text: "One", language: "en", segments: [{ startMs: 0, durationMs: 1500, text: "One" }] })),
    Response.json({ rows: [{ language: "en", is_auto_generated: false, segments: [{ start_s: 0, duration_s: 1.5, text: "One" }] }] }));
  for (const via of ["monid", "treg"]) {
    const data = await querySource(question(via, "captions", "https://youtu.be/" + video + "?ref=none"));
    assert.deepEqual(data.items[0].segments, [{ startMs: 0, durationMs: 1500, text: "One" }]);
    assert.equal(data.items[0].text, undefined);
    assert.equal(data.items[0].language, "en");
    if (via === "treg") assert.equal(data.items[0].automatic, false);
  }
  assert.deepEqual(seen[0].body.input.body, { video });
  assert.deepEqual(seen[1].body, { video });
});

test("search, communities, individual posts and partial threads use only fixed endpoints", async (t) => {
  const post = { title: "A new book", url: thread, comments: 0, text: null, subreddit: "example" };
  const seen = offline(t, Response.json(monid({ posts: [post] })), Response.json(monid([post])),
    Response.json(monid(post)), Response.json({ rows: [post] }),
    Response.json({ rows: [{ parent: "abc", text: "One" }], data: { meta: { partial: true } } }));
  const search = await querySource(question("monid", "reddit", "books"));
  assert.deepEqual(seen[0].body.input.body, { query: "books", limit: 25 });
  assert.equal(search.items[0].text, undefined);
  assert.match(search.notes!.join(" "), /no body/);
  await querySource(question("monid", "community", "/r/example"));
  await querySource(question("monid", "post", thread));
  await querySource(question("treg", "community", "example"));
  const replies = await querySource(question("treg", "comments", thread));
  assert.deepEqual(seen[1].body.input.body, { subreddit: "example", limit: 25 });
  assert.deepEqual(seen[2].body.input.body, { post: thread });
  assert.deepEqual(seen[3].body, { subreddit: "example" });
  assert.deepEqual(seen[4].body, { url: thread });
  assert.match(replies.notes!.join(" "), /partial/);
  for (const [via, job, topic] of [["monid", "post", "https://example.com"], ["treg", "comments", thread.replace("www.", "me@")],
    ["treg", "community", "../place"], ["monid", "captions", "invalid"], ["monid", "toString", "q"], ["any", "web", "q"]])
    assert.throws(() => question(via, job, topic));
  assert.equal(seen.length, 5);
});

test("HTTP errors, refusals, private provider messages and malformed answers stay distinct from empty results", async (t) => {
  const seen = offline(t,
    new Response("private message", { status: 429, headers: { "retry-after": "23" } }),
    new Response("private message", { status: 403 }),
    new Response("private message"), new Response("x".repeat(2 * 1024 * 1024 + 1)),
    Response.json({ rows: [], data: { meta: { blocked: true } } }),
    Response.json({ status: "COMPLETED", outcome: "FAILED", output: null }),
    Response.json({ status: "COMPLETED", outcome: "FAILED", providerResponse: { httpStatus: 404 } }),
    Response.json({ ...monid([]), cost: { value: 0.001 } }),
    Response.json({ status: "RUNNING", runId: "../unknown" }, { status: 202 }),
    Response.json({ ...monid([]), providerResponse: { httpStatus: 429 } }));
  const post = question("monid", "post", thread);
  await assert.rejects(querySource(search), /^Error: treg HTTP 429. Retry after 23 seconds$/);
  await assert.rejects(querySource(search), /^Error: treg HTTP 403$/);
  await assert.rejects(querySource(search), /unreadable/);
  await assert.rejects(querySource(search), /2 MiB/);
  await assert.rejects(querySource(search), /refusal/);
  await assert.rejects(querySource(post), /did not complete/);
  const empty = await querySource(post);
  assert.deepEqual(empty.items, []);
  assert.match(empty.notes!.join(" "), /could not see/);
  await assert.rejects(querySource(post), /reported \$0.001/);
  await assert.rejects(querySource(post), /did not finish/);
  await assert.rejects(querySource(post), /HTTP 429/);
  assert.equal(seen.length, 10);
});

test("an accepted Monid run is checked by ID, never started again", async (t) => {
  const seen = offline(t, Response.json({ runId: "job-2" }, { status: 202 }),
    Response.json({ status: "COMPLETED", output: [{ text: "First" }], billing: { actualCost: { value: 0 } } }));
  assert.equal((await querySource(question("monid", "comments", thread))).costUsd, 0);
  assert.equal(seen.length, 2);
  assert.equal(seen[1].method, "GET");
  assert.equal(seen[1].url, "https://api.monid.ai/v1/runs/job-2");
});

test("an empty provider page and an hourly or daily limit are different answers", async (t) => {
  const seen = offline(t, Response.json({ rows: [] }), new Response(null, { status: 429 }));
  const empty = await querySource(search);
  assert.match(empty.notes!.join(" "), /could not see/);
  await assert.rejects(querySource(question("monid", "reddit", "books")), /429.*hour or day/);
  assert.equal(seen.length, 2);
});

const price = (unit = "call", usd = 0.00089) => Response.json({ endpoint: {
  id: "crawl4ai.web.search", method: "GET", cost: { type: "per_call", usd, per: 1, unit },
} });

test("quotes round-trip through whole millionths without rounding down a fraction", async (t) => {
  const seen = offline(t, price("call", 0.0001235), price("call", 0.000123),
    Response.json(hits, { headers: { "x-treg-cost-micro": "123" } }));
  const paid = { maxCostUsd: 0.001, accept: (usd: number) => usd === 0.000123 };
  await assert.rejects(querySource(search, { paid }), /No exact price/);
  assert.equal(seen.length, 1);
  assert.equal((await querySource(search, { paid })).costUsd, 0.000123);
  assert.equal(seen[2].headers.get("x-treg-route-max-cost"), "0.000123");
});

test("a quote is public, fixed, within the limit and accepted before any priced request", async (t) => {
  const seen = offline(t, price("word"), price(), price(), price(), Response.json(hits, { headers: { "x-treg-cost-micro": "890" } }));
  let approved = false;
  const paid = { maxCostUsd: 0.001, accept: (n: number) => n === 0.00089 && approved };
  await assert.rejects(querySource(search, { paid }), /fixed price/);
  await assert.rejects(querySource(search, { paid: { ...paid, maxCostUsd: 0.0001 } }), /not approved/);
  await assert.rejects(querySource(search, { paid }), /not approved/);
  assert.equal(seen.length, 3);
  approved = true;
  assert.equal((await querySource(search, { paid })).costUsd, 0.00089);
  assert.equal(seen.length, 5);
  for (const q of seen.slice(0, 4)) {
    assert.equal(q.url, "https://treg.to/catalog/endpoints/crawl4ai.web.search");
    assert.equal(q.headers.get("x-treg-token"), null);
  }
  assert.equal(seen[4].url, "https://treg.to/call/crawl4ai.web.search?q=snow+%26+ice");
  assert.equal(seen[4].headers.get("x-treg-route-max-cost"), "0.00089");
  assert.equal(seen[4].headers.get("x-treg-route-waterfall"), "0");
});

test("missing and unexpected charges are never reported as free", async (t) => {
  const seen = offline(t, price(), Response.json(hits), result(), Response.json(hits, { headers: { "x-treg-cost-micro": "2" } }));
  const paid = { maxCostUsd: 0.01, accept: () => true };
  await assert.rejects(querySource(question("monid", "reddit", "ice"), { paid }), /Only free/);
  await assert.rejects(querySource(search, { paid }), /valid charge/);
  assert.equal((await querySource(search)).costUsd, 0);
  await assert.rejects(querySource(search), /above/);
  await assert.rejects(querySource(search, { signal: AbortSignal.abort() }), /abort/i);
  assert.equal(seen.length, 4);
});

test("an excerpt does not replace a fuller transcript and unavailable replies are not counted as text", () => {
  const answer = savedSource(question("monid", "captions", video), JSON.stringify(monid({
    fullText: "One two three", segments: [{ startMs: 0, text: "One" }],
  })));
  assert.equal(answer.items[0].text, "One two three");
  const partial = savedSource(question("treg", "comments", thread), JSON.stringify({
    data: { meta: { blocked: ["one"] } },
    rows: [{ text: "[removed]" }, { id: "a", text: "Start…", score: 0 }, { id: "a", text: "Start here", author: "A" }],
  }));
  assert.equal(partial.items.length, 1);
  assert.equal(partial.items[0].text, "Start here");
  assert.equal(partial.items[0].score, 0);
  assert.equal(partial.items[0].author, "A");
  assert.match(partial.notes!.join(" "), /partial.*unavailable/);
  assert.doesNotMatch(partial.notes!.join(" "), /cut short/);
});

test("credentials never belong in public questions or results", async (t) => {
  const seen = offline(t, Response.json({ rows: [{ title: "example-two", url: "https://example.com/" }] }));
  await assert.rejects(querySource(question("treg", "web", "public example-two")), /credential/);
  await assert.rejects(querySource(search), /unreadable/);
  assert.equal(seen.length, 1);
});

test("the agent cannot enable billing and the CLI requires an explicit limit", () => {
  for (const args of [
    ["mcp", "--max-cost", "0.01"], ["data", "treg", "web", "ice", "--paid"],
    ["data", "treg", "web", "ice", "--max-cost", "0.01"], ["data", "treg", "web", "ice", "--paid", "--max-cost", "Infinity"],
  ]) {
    const cli = spawnSync(process.execPath, ["--no-warnings", "src/cli.ts", ...args], {
      encoding: "utf8", timeout: 8_000, env: { ...process.env, COLDBLOOD_MONID_KEY: "", COLDBLOOD_TREG_TOKEN: "" },
    });
    assert.notEqual(cli.status, 0);
    assert.match(cli.stderr, /max-cost|dollar limit/);
  }
});
