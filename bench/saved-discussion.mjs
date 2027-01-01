// The same invented discussion as a saved page, with and without nested replies.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const { select } = await import(pathToFileURL(resolve("dist/index.js")));
const title = "When does the lake freeze over?",
  body = "Our first frost came on Monday. The wooden pier is still open, but the gate at the far end closes in November.",
  replies = ["The north shore froze on 8 December.", "Our gauge read minus six that night.", "Ice by sunrise."];
const reply = (i, children = "") =>
  `<shreddit-comment depth="${i === 1 ? 1 : 0}" author="observer${i}"><div slot="comment"><div class="md"><p>${replies[i]}</p></div></div>${children}</shreddit-comment>`;
const page = (posts) => `<!doctype html><html><head><title>${title} - r/ice</title>
  <link rel="canonical" href="https://www.reddit.com/r/ice/comments/b4y/first_frost/"></head><body>
  <nav>Navigation placeholder</nav><main><shreddit-post author="north" post-title="${title}"><h1 slot="title">${title}</h1>
  <div slot="text-body"><div class="md"><p>${body}</p></div></div></shreddit-post>
  <shreddit-comment-tree>${posts}</shreddit-comment-tree></main><script>throw Error("not published words")</script></body></html>`;
const cli = (...flags) => execFileSync(process.execPath, ["--import", "./no-connections.mjs", "dist/cli.js", "thread.html", ...flags], {encoding: "utf8"});
writeFileSync("no-connections.mjs", 'import net from "node:net"; net.Socket.prototype.connect = function() { throw Error("No network for a file") };');
for (const populated of [true, false]) {
  const html = page(populated ? reply(0, reply(1)) + reply(2) : "");
  writeFileSync("thread.html", html);
  for (const flags of [[], ["--sharp"]]) {
    const markdown = cli(...flags);
    const result = JSON.parse(cli("--json", ...flags));
    const expected = [title, body, ...replies];
    const count = expected.map(t => markdown.split(t).length - 1);
    console.log("THREAD", populated ? "with-comments" : "without-comments", flags[0] || "default", "title body first child last", ...count, "bytes", Buffer.byteLength(markdown));
    assert.equal(result.via, "file");
    assert.ok(markdown.includes(body));
    assert.ok(!markdown.includes("not published words"));
    assert.equal(markdown.trim(), result.markdown.trim());
    if (!populated) assert.ok(!count.slice(2).some(Boolean));
  }
  const picked = select(html, {title: "shreddit-post h1", body: "[slot='text-body']", replies: ["shreddit-comment [slot='comment']"]});
  assert.deepEqual(picked, {title, body, replies: populated ? replies : []});
  console.log("SELECT", picked.replies.length, "replies verified");
}
