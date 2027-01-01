// One GET, with what a stranger's address can do to us kept in mind: every hop is checked, and we connect to the very address that was checked.
import { lookup as systemLookup } from "node:dns/promises";
import type { IncomingMessage } from "node:http";
import type { ClientHttp2Session } from "node:http2";
import https from "node:https";
import { createRequire } from "node:module";
import { BlockList, isIP, type LookupFunction } from "node:net";
import tls from "node:tls";
import { brotliDecompressSync, createBrotliDecompress, createGunzip, createInflate, gunzipSync, inflateSync } from "node:zlib";
import { onward, Problem, recordsFrom, webAddress, type GetOptions, type Got, type RecordType } from "./address.ts";
import { AGENT } from "./version.ts";

export { decode, isUtf8, Problem, waitOf, webAddress, type GetOptions, type Got } from "./address.ts";

// Taken with `require`: an `import` of node:http looks at everything it gives out, and that loads a second HTTP library nobody here uses, 60 ms at every start. HTTP/2 only the deep look needs.
const need = createRequire(import.meta.url),
  http = need("node:http") as typeof import("node:http");

const inside = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  inside.addSubnet(net, bits);
for (const [net, bits] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001::", 32],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const)
  inside.addSubnet(net, bits, "ipv6");
/** An address that belongs to this machine, this network or nobody. (IPv4 written as IPv6 counts as what it is.) */
export function isPrivate(address: string): boolean {
  const old = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  if (old) return inside.check(old);
  return /^::ffff:/i.test(address) || inside.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");
}

type Found = { address: string; family: number };
const system = (host: string): Promise<Found[]> => systemLookup(host, { all: true }).catch(() => []);
let lies: Promise<boolean> | undefined;
/** Some VPN and proxy programs answer every name with a private address and sort it out later. One name whose address everybody knows tells. */
const namesLie = () => (lies ??= system("one.one.one.one").then((all) => all.length > 0 && all.every((a) => isPrivate(a.address))));
/** What 1.1.1.1 knows of a name, asked over HTTPS; nothing when it cannot be asked. */
const ask = (name: string, type: string) =>
  new Promise<{ name: string; type: number; data: string }[]>((done) => {
    https
      .get(
        {
          host: "1.1.1.1",
          path: `/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
          headers: { accept: "application/dns-json" },
          signal: AbortSignal.timeout(5000),
        },
        (res) => {
          let s = "";
          res
            .setEncoding("utf8")
            .on("data", (d: string) => (s += d))
            .on("end", () => {
              try {
                done((JSON.parse(s) as { Answer?: { name: string; type: number; data: string }[] }).Answer ?? []);
              } catch {
                done([]);
              }
            })
            .on("error", () => done([])); // (it began to answer and stopped)
        },
      )
      .on("error", () => done([]));
  });
/** Then the true address comes from there. */
const overHttps = async (host: string): Promise<Found[]> =>
  (await Promise.all([ask(host, "A"), ask(host, "AAAA")]))
    .flat()
    .filter((a) => isIP(a.data))
    .map((a) => ({ address: a.data, family: isIP(a.data) }));

/** The public records of a name. */
export const nameRecords = (name: string, type: RecordType) => recordsFrom(ask, name, type);
/** The addresses of a host, all of them public; throws when it has none or one of them is private. */
async function publicAddresses(host: string): Promise<Found[]> {
  const name = host.replace(/^\[|\]$/g, "");
  let all: Found[] = isIP(name) ? [{ address: name, family: isIP(name) }] : await system(name);
  if (!isIP(name) && all.some((a) => isPrivate(a.address)) && (await namesLie())) all = await overHttps(name);
  if (!all.length) throw new Problem("unknown-host", `${name} leads to no address`);
  if (all.some((a) => isPrivate(a.address)))
    throw new Problem("private", `${name} is an address inside a private network; those are not read (allow it with --private)`);
  return all;
}

/** Throws when the address is not a public one. */
export const mustBePublic = async (u: URL): Promise<void> => void (await publicAddresses(u.hostname));

const keep = {
  http: new http.Agent({ keepAlive: true, timeout: 15_000 }),
  https: new https.Agent({ keepAlive: true, timeout: 15_000 }),
  fewHttp: new http.Agent({ keepAlive: true, timeout: 15_000, maxSockets: 6 }),
  few: new https.Agent({ keepAlive: true, timeout: 15_000, maxSockets: 6 }),
};
/** How a host greets: the best protocol it speaks with everybody, its TLS, and who vouches for it until when. */
export type Greeting = { protocol: string; tls: string; issuer: string; until: string };
type Shared = { hello: Greeting; line?: ClientHttp2Session };
const shared = new Map<string, Promise<Shared>>();
export function closeConnections(): void {
  for (const agent of Object.values(keep)) agent.destroy();
  for (const s of shared.values())
    void s.then(
      (x) => x.line?.destroy(),
      () => {},
    );
  shared.clear();
}

const lookupFor =
  (o: GetOptions): LookupFunction =>
  (host, opts, done) => {
    (o.private
      ? system(host).then((all) => (all.length ? all : Promise.reject(new Problem("unknown-host", `${host} leads to no address`))))
      : publicAddresses(host)
    ).then(
      (all) => (opts.all ? done(null, all) : done(null, all[0].address, all[0].family)),
      (e: NodeJS.ErrnoException) => done(e, "", 4),
    );
  };
/** For the browser, which asks through a gate of ours (gate.ts). */
export const publicLookup: LookupFunction = lookupFor({});
/** One line to a host. One that speaks HTTP/2 answers many questions over it, as it does for a browser; for the others it only greeted. */
function lineTo(host: string, port: number, o: GetOptions): Promise<Shared> {
  const key = `${host} ${port} ${!!o.private}`,
    known = shared.get(key);
  if (known) return known;
  const made = new Promise<Shared>((done, no) => {
    const s = tls.connect(
      { host, port, servername: isIP(host) ? undefined : host, ALPNProtocols: ["h2", "http/1.1"], lookup: lookupFor(o), timeout: 6_000 },
      () => {
        const by = s.getPeerCertificate(),
          two = s.alpnProtocol === "h2",
          hello = {
            protocol: two ? "HTTP/2" : "HTTP/1.1",
            tls: s.getProtocol() ?? "",
            issuer: String(by.issuer?.O ?? by.issuer?.CN ?? ""),
            until: by.valid_to ? new Date(by.valid_to).toISOString().slice(0, 10) : "",
          };
        s.setTimeout(0);
        if (!two) return void (s.destroy(), done({ hello }));
        const line = (need("node:http2") as typeof import("node:http2")).connect(`https://${host}`, { createConnection: () => s });
        line
          .on("error", () => {})
          .on("goaway", () => shared.delete(key))
          .on("close", () => shared.delete(key))
          .setTimeout(15_000, () => line.close());
        done({ hello, line });
      },
    );
    s.on("error", no).on("timeout", () => s.destroy(new Problem("time", `${host} did not answer in time`)));
  });
  shared.set(key, made);
  made.catch(() => shared.delete(key));
  return made;
}
export async function greeting(u: URL, o: GetOptions = {}): Promise<Greeting> {
  const name = u.hostname.replace(/^\[|\]$/g, "");
  if (!o.private && isIP(name)) await publicAddresses(name);
  return (await lineTo(name, Number(u.port) || 443, o)).hello;
}
const overLine = (line: ClientHttp2Session, u: URL, headers: Record<string, string>, signal: AbortSignal) =>
  new Promise<IncomingMessage>((done, no) => {
    const s = line.request(
      { ":method": "GET", ":scheme": "https", ":authority": u.host, ":path": u.pathname + u.search, ...headers },
      { endStream: true, signal },
    );
    s.on("response", (h) => done(Object.assign(s, { headers: h, statusCode: h[":status"] }) as unknown as IncomingMessage))
      .on("error", no)
      .on("close", () => no(new Problem("connection", `${u.hostname} closed the line`)));
  });

async function once(u: URL, o: GetOptions, signal: AbortSignal): Promise<{ res: IncomingMessage }> {
  const secure = u.protocol === "https:",
    headers = {
      "user-agent": AGENT,
      accept: "text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8",
      "accept-language": "en-US,en;q=0.9,*;q=0.5",
      "accept-encoding": "gzip, deflate, br",
      ...o.headers,
    };
  if (o.many && secure) {
    const line = (await lineTo(u.hostname.replace(/^\[|\]$/g, ""), Number(u.port) || 443, o).catch(() => undefined))?.line;
    if (line && !line.closed && !line.destroyed) {
      const res = await overLine(line, u, headers, signal).catch((e) => {
        if (signal.aborted) throw e;
      });
      if (res) return { res };
    } // (else, or when the line broke, the old way: a line for each question, six at the most)
  }
  const agent = o.many ? (secure ? keep.few : keep.fewHttp) : secure ? keep.https : keep.http;
  return new Promise((done, no) => {
    const send = (fresh: boolean) => {
      let answered = false;
      const req = (secure ? https : http).get(u, { lookup: lookupFor(o), signal, headers, agent: fresh ? false : agent }, (res) => {
        answered = true;
        done({ res });
      });
      req.on("error", (e: NodeJS.ErrnoException) => {
        // The server may have closed an idle line just as we took it. One fresh GET within the original deadline.
        if (!fresh && !answered && !signal.aborted && req.reusedSocket && e.code === "ECONNRESET") send(true);
        else no(e);
      });
    };
    send(false);
  });
}

/** GETs a public address, following redirects. A bad status is no error: the caller decides. */
export async function get(raw: string | URL, o: GetOptions = {}): Promise<Got> {
  let u = typeof raw === "string" ? webAddress(raw) : raw;
  const clock = AbortSignal.timeout(Math.ceil(o.timeoutMs ?? 20_000)),
    silent = new AbortController(),
    early = o.firstMs === undefined ? undefined : setTimeout(() => silent.abort(), o.firstMs);
  const signal = AbortSignal.any([clock, silent.signal, ...(o.signal ? [o.signal] : [])]);
  try {
    for (let hop = 0; hop < 9; hop++) {
      if (!o.private && isIP(u.hostname.replace(/^\[|\]$/g, ""))) await publicAddresses(u.hostname); // no name, so nobody looks it up
      const asked = performance.now(),
        { res } = await once(u, o, signal),
        to = res.headers.location,
        status = res.statusCode ?? 0;
      o.heard?.(performance.now() - asked);
      if (status >= 300 && status < 400 && to) {
        res.resume();
        u = onward(to, u);
        continue;
      }
      clearTimeout(early);
      return {
        url: u.href,
        status,
        type: String(res.headers["content-type"] ?? ""),
        headers: res.headers,
        ...(await bodyOf(res, o.maxBytes ?? 25_000_000)),
      };
    }
  } catch (e) {
    throw problemOf(e, u, clock.aborted || silent.signal.aborted);
  } finally {
    clearTimeout(early);
  }
  throw new Problem("site-error", `${u.hostname} sends its visitor on and on`);
}

const ZIPS = {
  br: [brotliDecompressSync, createBrotliDecompress],
  gzip: [gunzipSync, createGunzip],
  "x-gzip": [gunzipSync, createGunzip],
  deflate: [inflateSync, createInflate],
} as const;
type Body = { body: Uint8Array; cut: boolean };
/** What comes in parts, `most` bytes at the most. What came before the line broke still reads. */
async function collect(from: AsyncIterable<Buffer>, most: number): Promise<Body> {
  const parts: Buffer[] = [];
  let size = 0;
  try {
    for await (const part of from) {
      parts.push(part);
      if ((size += part.length) > most) return { body: Buffer.concat(parts).subarray(0, most), cut: true };
    }
  } catch (e) {
    if (!size) throw e;
    return { body: Buffer.concat(parts), cut: true };
  }
  return { body: parts.length === 1 ? parts[0]! : Buffer.concat(parts), cut: false };
}
async function bodyOf(res: IncomingMessage, most: number): Promise<Body & { wire: number }> {
  const zip =
    ZIPS[
      String(res.headers["content-encoding"] ?? "")
        .trim()
        .toLowerCase() as keyof typeof ZIPS
    ];
  const got = await collect(res, zip ? Math.max(most, 1_000_000) : most), // (packed it says more than its length)
    wire = got.body.length;
  if (!zip || !wire) return { ...got, wire };
  const [atOnce, inParts] = zip;
  // In one go: a stream for every answer, by way of another thread, cost a crawl more than the unpacking itself.
  try {
    return { body: atOnce(got.body, { maxOutputLength: most }), cut: got.cut, wire };
  } catch {
    // larger than was asked for, or broken in the middle: as far as it goes
    const stream = inParts();
    stream.end(got.body);
    const some = await collect(stream, most);
    return { body: some.body, cut: true, wire };
  }
}

function problemOf(e: unknown, u: URL, late: boolean): Problem {
  const cause = e as NodeJS.ErrnoException,
    inner = (cause as { errors?: NodeJS.ErrnoException[] }).errors?.[0] ?? cause;
  if (inner instanceof Problem) return inner;
  if (late) return new Problem("time", `${u.hostname} did not answer in time`);
  const code = String(inner.code ?? "");
  if (/CERT|SELF_SIGNED|UNABLE_TO|ALTNAME/.test(code))
    return new Problem("certificate", `${u.hostname} has a security certificate a browser would warn about (${code})`);
  if (/ENOTFOUND|EAI_/.test(code)) return new Problem("unknown-host", `${u.hostname} leads to no address`);
  return new Problem("connection", `no connection to ${u.hostname} (${code || String(inner.message).slice(0, 80)})`);
}
