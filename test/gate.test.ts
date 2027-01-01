// The browser's way out: to the address that was checked, and to none inside a private network. All of it on this computer.
import assert from "node:assert/strict";
import http from "node:http";
import { connect, createServer, type AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { openGate } from "../src/gate.ts";

let site: http.Server,
  port = 0;
const asked: string[] = [];
before(async () => {
  site = http
    .createServer(
      (req, res) => (asked.push(`${req.headers.host} ${req.url}`), void res.writeHead(200, { "content-type": "text/plain" }).end("ice")),
    )
    .listen(0, "127.0.0.1");
  await new Promise((r) => site.once("listening", r));
  port = (site.address() as AddressInfo).port;
});
after(() => void (site.closeAllConnections(), site.close()));
/** What the gate answers to a plain question, and to one for a line that stays open (with a question over that line when it does). */
const plain = (gate: string, url: string, mark?: string) =>
  new Promise<string>((done) =>
    http.get(gate, { path: url, headers: { host: new URL(url).host }, agent: false }, (r) => {
      assert.equal(r.headers["x-coldblood-gate"], mark);
      let s = "";
      r.on("data", (d) => (s += d)).on("end", () => done(`${r.statusCode} ${s}`));
    }),
  );
const over = (gate: string, to: string) =>
  new Promise<string>((done) => {
    let s = "";
    const line = connect(Number(new URL(gate).port), "127.0.0.1", () => line.write(`CONNECT ${to} HTTP/1.1\r\nHost: ${to}\r\n\r\n`))
      .on("data", (d) => {
        s += d;
        if (/^HTTP\/1\.1 200 OK\r\n\r\n$/.test(s)) line.write(`GET /line HTTP/1.1\r\nHost: ${to}\r\nConnection: close\r\n\r\n`);
      })
      .on("close", () => done(s));
  });

test("nothing inside a private network is reached, by its number or by a name, in a plain question or over a line", async () => {
  const gate = await openGate();
  for (const host of ["127.0.0.1", "localhost", "[::1]", "169.254.169.254"]) {
    assert.match(await plain(gate.at, `http://${host}:${port}/secret`, gate.mark), /^403 $/, host);
    assert.match(await over(gate.at, `${host}:${port}`), /^HTTP\/1\.1 403 /, host);
  }
  assert.deepEqual(asked, []);
  gate.close();
});

test("a public name is reached at the very address that was looked up, once a line", async () => {
  const names: string[] = [],
    gate = await openGate({
      check: async () => {},
      look: (host, o, done) => (names.push(host), o.all ? done(null, [{ address: "127.0.0.1", family: 4 }]) : done(null, "127.0.0.1", 4)),
    });
  assert.equal(await plain(gate.at, `http://ice.example:${port}/page?a=1`), "200 ice");
  assert.match(await over(gate.at, `ice.example:${port}`), /^HTTP\/1\.1 200 OK\r\n\r\nHTTP\/1\.1 200 OK[^]*\nice\r/);
  assert.deepEqual(
    [asked, names],
    [
      [`ice.example:${port} /page?a=1`, `ice.example:${port} /line`],
      ["ice.example", "ice.example"],
    ],
  );
  gate.close();
});

/** What comes back for a plain question, byte for byte, when the website says exactly this and hangs up; `slow`: the browser reads only after a while. */
async function raw(says: string | Buffer, slow = 0): Promise<Buffer> {
  const web = createServer((s) => s.on("error", () => {}).once("data", () => s.end(says)));
  await new Promise<void>((r) => web.listen(0, "127.0.0.1", r));
  const gate = await openGate({
    check: async () => {},
    look: (_, o, done) => (o.all ? done(null, [{ address: "127.0.0.1", family: 4 }]) : done(null, "127.0.0.1", 4)),
  });
  const parts: Buffer[] = [];
  await new Promise<void>((done) => {
    const url = `http://ice.example:${(web.address() as AddressInfo).port}/`,
      s = connect(Number(new URL(gate.at).port), "127.0.0.1", () => s.write(`GET ${url} HTTP/1.1\r\nHost: ${new URL(url).host}\r\n\r\n`));
    s.on("data", (d) => parts.push(d))
      .on("error", () => done())
      .on("close", () => done());
    if (slow) {
      s.pause();
      setTimeout(() => s.resume(), slow);
    }
  });
  gate.close();
  web.close();
  return Buffer.concat(parts);
}

test("whatever a website answers comes through as it is, and nobody waits for the rest of an answer that was cut off", { timeout: 20_000 }, async () => {
  for (const says of [
    "HTTP/1.1 099 Odd\r\nContent-Length: 2\r\n\r\nok",
    "HTTP/1.1 000 Odd\r\nContent-Length: 2\r\n\r\nok",
    "HTTP/1.1 200 OK\r\nTrailer: X-Sum\r\nContent-Length: 2\r\n\r\nok",
    `HTTP/1.1 200 OK\r\nX-Long: ${"a".repeat(20_000)}\r\nContent-Length: 2\r\n\r\nok`,
    "HTTP/1.1 101 Switching Protocols\r\nUpgrade: x\r\n\r\n",
    "HTTP/1.1 200 OK\r\nContent-Length: 1000\r\n\r\nonly this much",
    "",
  ])
    assert.equal((await raw(says)).toString("latin1"), says);
});

test("a long answer is handed over whole to a browser that reads slowly", { timeout: 60_000 }, async () => {
  const sizes = Array.from({ length: 60 }, (_, i) => 200_000 + i * 150_000);
  for (let i = 0; i < sizes.length; i += 10)
    assert.deepEqual(
      (await Promise.all(sizes.slice(i, i + 10).map((n) => raw(Buffer.alloc(n, "x"), 300)))).map((b) => b.length),
      sizes.slice(i, i + 10),
    );
});

test("what cannot be reached is said apart from what may not be asked, and a question that is none is told so", async () => {
  const free = await new Promise<number>((r) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => r(port));
    });
  });
  const gate = await openGate({
    check: async () => {},
    look: (_, o, done) => (o.all ? done(null, [{ address: "127.0.0.1", family: 4 }]) : done(null, "127.0.0.1", 4)),
  });
  assert.equal(await plain(gate.at, `http://ice.example:${free}/`, gate.mark), "502 ");
  assert.match(await over(gate.at, `ice.example:${free}`), /^HTTP\/1\.1 502 /);
  assert.equal(await plain(gate.at, "ftp://ice.example/", gate.mark), "400 ");
  gate.close();
});
