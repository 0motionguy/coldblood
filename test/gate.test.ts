// The browser's way out: to the address that was checked, and to none inside a private network. All of it on this computer.
import assert from "node:assert/strict";
import http from "node:http";
import { connect, type AddressInfo } from "node:net";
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
const plain = (gate: string, url: string) =>
  new Promise<string>((done) =>
    http.get(gate, { path: url, headers: { host: new URL(url).host }, agent: false }, (r) => {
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
    assert.match(await plain(gate.at, `http://${host}:${port}/secret`), /^403 $/, host);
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
