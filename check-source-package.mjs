import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { question, savedSource } from "coldblood/sources";

const url = "https://www.reddit.com/r/example/comments/abc123/";
const input = JSON.stringify({ status: "COMPLETED", outcome: "SUCCESS", cost: { value: 0 }, output: {
  comments: Array.from({ length: 25 }, (_, i) => ({
    id: "reply-" + i, text: "Published details of the town planning application including all changes to the roof. " + i,
    parentId: i > 0 ? "reply-0" : "abc123", likes: i, depth: i > 0 ? 1 : 0, postedAt: "2026-12-12",
    author: i % 3 === 0 ? { handle: "writer" + i } : i % 3 === 1 ? "writer" + i : { displayName: "not a handle" },
    ignored: "not part of the answer ".repeat(6),
  })),
} });
writeFileSync("answer.json", input);
writeFileSync("mock.mjs", `import { readFileSync } from "node:fs";
let count = 0;
globalThis.fetch = async (url, init) => {
  if (String(url) !== "https://api.monid.ai/v1/run" || ++count !== 1 || init.method !== "POST") throw Error("unexpected fetch");
  return new Response(readFileSync("answer.json"));
};`);
const q = question("monid", "comments", url);
const { saved, ...expected } = savedSource(q, input);
assert.ok(saved);
assert.equal(expected.items.length, 25);
for (const [i, record] of expected.items.entries()) assert.equal(record.author, i % 3 === 2 ? undefined : "writer" + i);
console.log("bylines", expected.items.filter(r => r.author).length);
const cold = ["--import", "./mock.mjs", "./node_modules/coldblood/dist/cli.js"];
const env = { ...process.env, COLDBLOOD_MONID_KEY: "local-example-value" };
const cli = spawnSync(process.execPath, [...cold, "data", "monid", "comments", url], { env, encoding: "utf8", timeout: 10000 });
assert.equal(cli.status, 0, cli.stderr);
assert.deepEqual(JSON.parse(cli.stdout), JSON.parse(JSON.stringify(expected)));

const agent = spawn(process.execPath, [...cold, "mcp", "--sources", "monid", "--no-browser"], { env, stdio: ["pipe", "pipe", "inherit"] });
const limit = setTimeout(() => { agent.kill(); process.exitCode = 1; }, 15000);
const incoming = createInterface({ input: agent.stdout })[Symbol.asyncIterator]();
const send = async (id, method, params) => {
  agent.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  const line = await incoming.next();
  const response = JSON.parse(line.value);
  assert.equal(response.id, id);
  return response.result;
};
try {
  const list = await send(1, "tools/list", {});
  assert.ok(list.tools.some(t => t.name === "query_source"));
  const result = await send(2, "tools/call", { name: "query_source", arguments: { source: "monid", job: "comments", subject: url } });
  assert.deepEqual(result.structuredContent, JSON.parse(cli.stdout));
  assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
} finally {
  agent.stdin.end();
  clearTimeout(limit);
}
for (let n = 0; n < 100; n++) savedSource(q, input);
const times = [];
for (let n = 0; n < 2000; n++) {
  const started = performance.now();
  const output = JSON.stringify(savedSource(q, input));
  if (output.length < 1000) throw Error("truncated output");
  times.push(performance.now() - started);
}
times.sort((a, b) => a - b);
console.log("Fixture", JSON.stringify({ records: 25, rawBytes: Buffer.byteLength(input),
  answerBytes: Buffer.byteLength(cli.stdout.trim()), iterations: 2000, p50ms: times[1000], p95ms: times[1900] }));
