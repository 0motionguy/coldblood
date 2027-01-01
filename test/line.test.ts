// One line for the many files of a page. A server on this machine with a certificate made for this run; nobody outside is asked.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import http2 from "node:http2";
import https from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, afterEach, test } from "node:test";
import tls from "node:tls";
import { closeConnections, drill, Problem } from "../src/index.ts";
import { get } from "../src/net.ts";

const folder = mkdtempSync(join(tmpdir(), "coldblood-line-")),
  [key, cert] = ["key.pem", "cert.pem"].map((f) => join(folder, f)),
  trust = (tls as unknown as { setDefaultCACertificates?: (all: string[]) => void }).setDefaultCACertificates;
const openssl = ["openssl", "C:/Program Files/Git/usr/bin/openssl.exe"].find((x) => {
  try {
    return x === "openssl" ? !!execFileSync(x, ["version"], { stdio: ["ignore", "pipe", "ignore"] }) : existsSync(x);
  } catch {
    return false;
  }
});
if (openssl)
  execFileSync(
    openssl,
    [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-nodes",
      "-keyout",
      key,
      "-out",
      cert,
      "-days",
      "2",
      "-subj",
      "/O=Coldblood test/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost",
    ],
    { stdio: "ignore", env: { ...process.env, MSYS_NO_PATHCONV: "1" } },
  );
const no = !openssl ? "no openssl here" : !trust && "this Node cannot trust a certificate made for a test",
  own = no ? { key: "", cert: "" } : { key: readFileSync(key, "utf8"), cert: readFileSync(cert, "utf8") };
if (!no) trust!([...(tls as unknown as { getCACertificates: (which: string) => string[] }).getCACertificates("default"), own.cert]);
after(() => rmSync(folder, { recursive: true, force: true }));
const ends: (() => void)[] = [];
afterEach(() => {
  closeConnections();
  for (const end of ends.splice(0)) end();
});

type Answer = (path: string, stream: http2.ServerHttp2Stream | undefined) => { type: string; body: string } | undefined;
/** Speaks both: HTTP/2 to those who ask for it. `lines`: how often somebody connected, by protocol. */
async function both(answer: Answer) {
  const lines: string[] = [],
    asked: string[] = [],
    server = http2.createSecureServer({ ...own, allowHTTP1: true }, (q, r) => {
      asked.push(`${q.httpVersion} ${q.url}`);
      const a = answer(q.url!, q.stream);
      if (a) r.writeHead(200, { "content-type": a.type, "cache-control": "max-age=31536000" }).end(a.body);
    });
  server.on("secureConnection", (s) => {
    lines.push(String(s.alpnProtocol || "none"));
    s.on("error", () => {});
  });
  const sessions = new Set<http2.ServerHttp2Session>();
  server.on("session", (s) => {
    sessions.add(s);
    s.on("error", () => {});
  });
  await new Promise<void>((ok) => server.listen(0, "localhost", ok));
  ends.push(() => {
    for (const s of sessions) s.destroy();
    server.close();
  });
  return { at: `https://localhost:${(server.address() as AddressInfo).port}`, lines, asked, sessions };
}
const file = (path: string) => ({ type: "text/javascript", body: `a="${path}"` }),
  text = (b: Uint8Array) => Buffer.from(b).toString();

test(
  "sixty files of a page come over one line, each with its own answer; without that wish each question has a line of its own",
  { skip: no },
  async () => {
    const s = await both(file),
      all = await Promise.all(Array.from({ length: 60 }, (_, i) => get(`${s.at}/f/${i}.js?v=${i}`, { private: true, many: true })));
    assert.deepEqual(
      all.map((r) => [r.status, text(r.body), r.headers["cache-control"]]),
      all.map((_, i) => [200, `a="/f/${i}.js?v=${i}"`, "max-age=31536000"]),
    );
    assert.deepEqual([s.lines, s.asked.every((x) => x.startsWith("2.0 "))], [["h2"], true]);
    await Promise.all([1, 2, 3].map((i) => get(`${s.at}/f/${i}.js`, { private: true })));
    assert.equal(s.lines.length, 4);
  },
);

test("a line that ends, breaks or turns one question away costs no answer", { skip: no }, async () => {
  let turn = 0;
  const s = await both((path, stream) => {
      if (path === "/refused" && stream && !turn++) return void stream.close(http2.constants.NGHTTP2_REFUSED_STREAM);
      if (path === "/broken" && stream) return void stream.session!.destroy();
      return file(path);
    }),
    ask = async (path: string) => text((await get(s.at + path, { private: true, many: true })).body);
  assert.equal(await ask("/a.js"), 'a="/a.js"');
  assert.equal(await ask("/refused"), 'a="/refused"');
  assert.deepEqual(s.asked, ["2.0 /a.js", "2.0 /refused", "1.1 /refused"], "asked once more in the old way");
  assert.equal(await ask("/broken"), 'a="/broken"');
  assert.equal(await ask("/b.js"), 'a="/b.js"', "a new line after the broken one");
  for (const x of s.sessions) x.close();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(await ask("/c.js"), 'a="/c.js"', "and after one that said goodbye");
  assert.deepEqual(s.asked.slice(-2), ["2.0 /b.js", "2.0 /c.js"]);
});

test(
  "a host that speaks only the old way gets six lines at the most, as from a browser; one that never answers is given up in time",
  { skip: no },
  async () => {
    let open = 0,
      most = 0;
    const old = https.createServer(
      own,
      (q, r) => void setTimeout(() => (q.url === "/never" ? undefined : r.writeHead(200, { "content-type": "text/plain" }).end(q.url)), 5),
    );
    old.on("secureConnection", (s) => {
      most = Math.max(most, ++open);
      s.on("close", () => open--).on("error", () => {});
    });
    await new Promise<void>((ok) => old.listen(0, "localhost", ok));
    ends.push(() => {
      old.closeAllConnections();
      old.close();
    });
    const at = `https://localhost:${(old.address() as AddressInfo).port}`,
      all = await Promise.all(Array.from({ length: 30 }, (_, i) => get(`${at}/${i}`, { private: true, many: true })));
    assert.deepEqual(
      all.map((r) => text(r.body)),
      all.map((_, i) => `/${i}`),
    );
    assert.ok(most <= 7 && most > 1, `${most} lines (one more: the greeting)`);
    const never = await both((path) => (path === "/never" ? undefined : file(path)));
    for (const where of [`${at}/never`, `${never.at}/never`]) {
      const t = performance.now();
      await assert.rejects(get(where, { private: true, many: true, timeoutMs: 400 }), (e: Problem) => e.code === "time");
      assert.ok(performance.now() - t < 10_000);
    }
    assert.equal(
      text((await get(`${never.at}/after.js`, { private: true, many: true })).body),
      'a="/after.js"',
      "and the line still serves",
    );
  },
);

test("the deep look over one line: the greeting, the page and its programs", { skip: no }, async () => {
  const s = await both((path) =>
    path === "/"
      ? {
          type: "text/html",
          body: '<!doctype html><title>x</title><script src="/assets/a.js"></script><script src="/assets/b.js"></script>',
        }
      : path.startsWith("/assets/")
        ? { type: "text/javascript", body: `fetch("/api${path.replace(".js", "")}")` }
        : { type: "text/html", body: "none" },
  );
  const d = await drill(`${s.at}/`, { private: true });
  assert.deepEqual(
    [d.loading.protocol, d.loading.tls, d.loading.issuer, d.loading.h3, d.loading.read, d.keeping.long],
    ["HTTP/2", "TLSv1.3", "Coldblood test", false, 2, 2],
  );
  assert.match(d.loading.until!, /^20\d\d-\d\d-\d\d$/);
  assert.deepEqual(
    d.doors.map((x) => `${x.method} ${x.address}`),
    ["GET /api/assets/a", "GET /api/assets/b"],
  );
  assert.deepEqual([s.lines, s.asked.length], [["h2"], 8], "one line for all eight questions");
});
