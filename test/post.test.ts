import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { beforeEach, test } from "node:test";
import { read } from "../src/index.ts";
import { answer } from "../src/mcp.ts";
import { asked, reddit, shell, site, topic, tweet, x } from "./post-site.ts";

const usual = site.reply,
  plain = { browser: "never" } as const;
beforeEach(() => {
  asked.length = 0;
  site.reply = usual;
});

test("a public X preview asks only for the post, without the query, and keeps the author's words and date", async () => {
  const r = await read("twitter.com/ice/status/123?s=20#here", { embed: true });
  assert.equal(asked.length, 1);
  assert.equal(asked[0].origin + asked[0].pathname, "https://publish.x.com/oembed");
  assert.deepEqual(Object.fromEntries(asked[0].searchParams), { url: x, omit_script: "true", dnt: "true" });
  assert.deepEqual([r.url, r.status, r.via, r.meta.author], [x, 200, "embed", "River"]);
  assert.match(r.markdown, /Cold & clear[\s\S]*Ice at dawn\.[\s\S]*River[\s\S]*January 2/);
  assert.match(r.notes[0], /without replies/);
  site.reply = () => ({ body: { ...tweet, html: tweet.html.replace("Ice at dawn.", "Ice at… <a href='https://link.example/'>more</a>") } });
  assert.match((await read(x, { embed: true })).notes[0], /cut short/);
  site.reply = () => ({ body: { ...tweet, html: tweet.html.replace("Ice at dawn.", "Wait… the ice broke.") } });
  assert.doesNotMatch((await read(x, { embed: true })).notes[0], /cut short/);
});

test("only an empty X script shell gets a preview. A short post, a wall and a login redirect do not", async () => {
  assert.equal((await read(x, plain)).via, "embed");
  assert.deepEqual(asked.map((u) => u.hostname), ["x.com", "publish.x.com"]);
  asked.length = 0;
  site.reply = () => ({ body: '<p>Ice at dawn.</p><script src="app.js"></script>' });
  const short = await read(x);
  assert.equal(short.via, "plain");
  assert.match(short.markdown, /Ice at dawn/);
  assert.deepEqual(short.notes, []);
  site.reply = () => ({ body: "<title>Access denied</title>" + shell });
  await assert.rejects(read(x), { code: "refused" });
  site.reply = (u) => u.href === x ? { status: 302, body: "", headers: { location: "/login" } } : { body: shell };
  await assert.rejects(read(x), { code: "unreadable" });
  assert.deepEqual(asked.map((u) => u.href), [x, x, x, "https://x.com/login"]);
});

test("an empty result or a login form is not post text. A Reddit refusal explains the preview without requesting it", async () => {
  site.reply = () => ({ body: shell });
  await assert.rejects(read(x, { ...plain, embed: false }), { code: "unreadable" });
  site.reply = () => ({ body: '<title>Sign in to X</title><form><input type="password"><button>Sign in</button></form><script></script>' });
  await assert.rejects(read(x, plain), { code: "refused" });
  site.reply = () => ({ status: 403, body: "<p>Unavailable</p>" });
  await assert.rejects(read(reddit), /403.*title, author and community.*--embed.*embed: true/);
  assert.deepEqual(asked.map((u) => u.href), [x, x, reddit]);
});

test("previews never turn refusals, deleted posts, malformed answers or the wrong post into a page", async () => {
  for (const status of [403, 404, 410, 429]) {
    site.reply = () => ({ status, body: "<p>Unavailable</p>", headers: { "retry-after": "7" } });
    for (const embed of [true, undefined]) {
      const n = asked.length;
      await assert.rejects(read(reddit, { embed }), {
        code: status === 404 || status === 410 ? "not-found" : "refused", status, ...(status === 429 && { waitMs: 7_000 }),
      });
      assert.equal(asked.length, n + 1);
    }
  }
  for (const body of [
    "not JSON",
    "<h1>Not here</h1>",
    { ...tweet, url: x + "9" },
    { ...tweet, html: '<blockquote class="twitter-tweet">Only the date</blockquote>' },
    { ...tweet, html: tweet.html + " ".repeat(130_000) },
  ]) {
    site.reply = () => ({ body, headers: body === "not JSON" ? { "content-type": "application/json" } : undefined });
    await assert.rejects(read(x, { embed: true }), { code: "unreadable" });
  }
  site.reply = () => ({ body: { ...topic, html: topic.html.replace("/b4y/", "/other/") } });
  await assert.rejects(read(reddit, { embed: true }), { code: "unreadable" });
});

test("a preview cannot be asked for a profile, another host, a reply, an inbox or a local file", async () => {
  for (const url of ["https://x.com/ice", "https://x.com.example/ice/status/123", "https://x.com:123/ice/status/123",
    "https://www.reddit.com/message/inbox/", reddit + "c7/", "./README.md"]) {
    await assert.rejects(read(url, { embed: true }), { code: "address" });
  }
  await assert.rejects(read(x, { embed: true, headers: { "x-page": "one" } }), { code: "address" });
  await assert.rejects(read(x, { embed: true, browser: "always" }), { code: "address" });
  assert.equal(asked.length, 0);
});

test("Reddit gives a title and attribution. The library, CLI and text-only agent all say what is missing", async () => {
  const url = reddit + "?share=123",
    r = await read(url, { embed: true });
  assert.equal(asked[0].origin + asked[0].pathname, "https://www.reddit.com/oembed");
  assert.equal(asked[0].searchParams.get("url"), reddit);
  assert.deepEqual([r.url, r.title, r.meta.author, r.via], [reddit, "First frost", "river", "embed"]);
  assert.match(r.markdown, /First frost[\s\S]*u\/river[\s\S]*ice/);
  assert.doesNotMatch(r.markdown, /never include me/);
  assert.match(r.notes[0], /without the post body or comments/);
  const cli = spawnSync(process.execPath, ["--import", "./test/post-site.ts", "src/cli.ts", url, "--embed", "--json"], {
    encoding: "utf8", timeout: 20_000,
  });
  assert.equal(cli.status, 0, cli.stderr);
  assert.deepEqual({ ...JSON.parse(cli.stdout), ms: r.ms }, r);
  const reply = await answer({
    jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "read_page", arguments: { url, embed: true } },
  }, { here: { browser: false } }) as any;
  const text = reply.result.content[0].text;
  assert.ok(text.includes(r.notes[0]) && text.includes(r.markdown), text);
  assert.equal(asked.length, 2);
});
