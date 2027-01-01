// Run only in a fresh, disposable Compose project with a volume of its own.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import "../dist/engines.js";
import { seen } from "../dist/seen.js";

const compose = ["compose", "-p", "coldblood-test-" + process.pid, "-f", "worker/compose.yaml"];
const run = (args, input) => execFileSync("docker", args, { input, encoding: "utf8", maxBuffer: 32 * 1024 * 1024, timeout: 120_000 });
const up = () => run([...compose, "up", "-d", "--no-build", "--wait", "--wait-timeout", "45"]);
const line = (row) => JSON.stringify(row) + "\n";
const op = (id, op) => ({ id, op });
const fixture = (i) => ({
  id: "page-" + i, url: "https://example.org/guide/" + i, status: i === 7 ? 404 : 200,
  sharp: !!(i % 2), foot: !!(i % 4 < 2),
  html: '<html lang="de"><title>Feldarbeit ' + i + '</title><script type="application/ld+json">{"name":"Süden"}</script>' +
    '<main><h1>Record ' + i + '</h1><p>東京 / Δ / café 🐦</p><a href="../map">Map</a>' +
    Array.from({ length: i === 3 ? 1700 : 12 }, (_, k) => '<p>Row ' + k + ' of the field journal lists where the birds spent the night and what they ate.</p>').join("") +
    '</main><footer>Write to info@example.org</footer></html>',
});
const pages = Array.from({ length: 32 }, (_, i) => fixture(i));
const expected = pages.map(({ id, url, html, status, ...options }) => JSON.parse(JSON.stringify({ id, ...seen(html, url, status, options) })));
run([...compose, "config", "--quiet"]);
try {
  up();
  const container = run([...compose, "ps", "-q", "reader"]).trim();
  const [{ HostConfig: host, Config: config, Image, NetworkSettings }] = JSON.parse(run(["inspect", container]));
  const [{ Size }] = JSON.parse(run(["image", "inspect", Image]));
  assert(Size < 500_000_000);
  assert.equal(config.User, "node");
  assert.equal(host.NetworkMode, "none");
  assert.equal(Object.keys(NetworkSettings.Ports ?? {}).length, 0);
  assert(host.ReadonlyRootfs && host.CapDrop.includes("ALL"));
  assert.equal(host.NanoCpus, 1e9);
  assert.equal(host.Memory, 512 * 1024 * 1024);
  assert.equal(host.MemorySwap, host.Memory);
  assert.equal(host.CpuShares, 2);
  assert.equal(host.PidsLimit, 64);
  assert.equal(host.RestartPolicy.Name, "no");
  assert.equal(host.LogConfig.Config["max-size"], "1m");
  console.log("SIZE", Size, "bytes, container limits checked");
  const client = ["exec", "-i", container, "node", "worker/client.mjs"];
  const request = (s) => run(client, s).trim().split("\n").map(l => JSON.parse(l));
  const ask = (rows) => request(rows.map(line).join(""));
  const bad = request("bad\n" + "x".repeat(2 ** 23 + 1) + "\n" +
    line({ id: "bad", url: "file:///missing", html: "x" }) +
    line({ id: "missing", url: "https://example.org" }) + line({ id: "bad id" }) + "{}");
  assert.deepEqual(bad.map(x => x.error), ["invalid JSON", "line too long", "invalid base URL", "invalid page", "invalid id", "missing newline"]);
  const all = ask(pages);
  assert.deepEqual(all, expected);
  assert(all[3].page.markdown.includes("Row 1699"));
  assert.deepEqual(ask([pages[3], { ...pages[3], html: "changed" }, fixture(32)]), [
    expected[3], { id: pages[3].id, error: "id already used" }, { id: "page-32", error: "full" }
  ]);
  console.log("PARITY", all.length, "full answers including long text, options, links and flags");
  run([...compose, "kill", "-s", "SIGKILL", "reader"]);
  up();
  assert.deepEqual(ask(pages.map(p => op(p.id, "get"))), expected);
  const removed = ask(pages.map(p => op(p.id, "ack")));
  assert(removed.every(r => r.acknowledged));
  assert.equal(ask([op(pages[0].id, "get")])[0].error, "unknown id");
  assert.equal(ask([op(pages[0].id, "ack")])[0].acknowledged, false);
  const large = { ...pages[0], html: "<!--" + "a".repeat(7_500_000) + "--><p>End of the document.</p>" };
  assert.equal(ask([large])[0].page.markdown, "End of the document.");
  assert(ask([op(large.id, "ack")])[0].acknowledged);
  console.log("RESTART", removed.length, "recovered, acknowledged and removed");

  // Seed the two durable states an interrupted parse can leave before its result commits.
  run([...compose, "stop", "-t", "20"]);
  run([...compose, "run", "--rm", "--no-deps", "-T", "reader", "node", "--input-type=module", "-e", `
    import { DatabaseSync } from "node:sqlite";
    import { createHash } from "node:crypto";
    const db = new DatabaseSync("/jobs/reader.db");
    const { id, url, html, status, sharp, foot } = JSON.parse(process.argv[1]);
    const input = JSON.stringify({ url, html, status, sharp, foot });
    const digest = createHash("sha256").update(input).digest("hex");
    const add = db.prepare("INSERT INTO jobs(id, input, digest, attempts) VALUES (?, ?, ?, ?)");
    add.run(id, input, digest, 1);
    add.run("twice", input, digest, 2);
    db.close();`, JSON.stringify(pages[0])]);
  up();
  assert.deepEqual(ask([pages[0], op("twice", "get")]), [expected[0], { id: "twice", error: "interrupted twice" }]);
  assert(ask([op(pages[0].id, "ack"), op("twice", "ack")]).every(r => r.acknowledged));
  console.log("RESTART", "pending page retried, repeat interruptions bounded");

  const sample = pages.slice(0, 16);
  const direct = `
    import "./dist/engines.js";
    import {seen} from "./dist/seen.js";
    import {createInterface} from "node:readline";
    for await (const line of createInterface({input:process.stdin})){
      const {id,html,url,status,...options}=JSON.parse(line);
      console.log(JSON.stringify({id,...seen(html,url,status,options)}));
    }`;
  const plain = ["exec", "-i", container, "node", "--input-type=module", "-e", direct];
  const cold = [], warm = [], durable = [];
  async function start(args) {
    const child = spawn("docker", args, { stdio: ["pipe", "pipe", "inherit"] });
    const done = once(child, "close");
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    return {
      async batch(requests) {
        const t = performance.now();
        child.stdin.write(requests.map(line).join(""));
        const answers = [];
        for (const _ of requests) answers.push((await lines.next()).value);
        return [performance.now() - t, answers.map(l => JSON.parse(l))];
      },
      async close() {
        child.stdin.end();
        assert.equal((await done)[0], 0);
      }
    };
  }
  const active = await start(plain), saved = await start(client);
  try {
    for (let n = 0; n < 10; n++) {
      const t = performance.now();
      const fresh = await start(plain);
      const [, c] = await fresh.batch(sample);
      if (n) cold.push(performance.now() - t);
      await fresh.close();
      const [a, w] = await active.batch(sample);
      const [b, d] = await saved.batch(sample);
      const [ackMs, receipts] = await saved.batch(sample.map(p => op(p.id, "ack")));
      assert(receipts.every(r => r.acknowledged));
      for (const answers of [c, w, d]) assert.deepEqual(answers, expected.slice(0, sample.length));
      if (n) { warm.push(a); durable.push(b + ackMs); }
    }
  } finally {
    await Promise.all([active.close(), saved.close()]);
  }
  const median = xs => xs.sort((a,b) => a-b)[xs.length >> 1].toFixed(2);
  console.log("BATCH", sample.length, "pages, medians in ms, fresh docker exec, warm library, durable with ack", ...[cold, warm, durable].map(median));
  console.log("MEMORY", run(["exec", container, "cat", "/sys/fs/cgroup/memory.peak"]).trim(), "peak bytes for the service and clients");
} finally {
  run([...compose, "stop", "-t", "20"]);
}
