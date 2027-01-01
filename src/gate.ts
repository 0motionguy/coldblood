// The browser's only way out: a proxy on this computer. All that a page asks for goes through it: the page itself, its parts, and wherever it sends the browser on. Each name is looked up and
// checked here as for a plain request (net.ts), and the line goes to the very address that was checked, never to one inside a private network.
import http from "node:http";
import { connect, isIP, type AddressInfo, type LookupFunction, type Socket } from "node:net";
import type { Duplex } from "node:stream";
import { mustBePublic, publicLookup } from "./net.ts";

export type Ways = {
  /** Throws for an address that nobody may go to. (Node looks no name up when it is an address already.) */ check(u: URL): Promise<void>;
  look: LookupFunction;
};
/** Opens it; tells where it listens. It keeps no program from ending. */
export function openGate({ check, look }: Ways = { check: mustBePublic, look: publicLookup }): Promise<{ at: string; close(): void }> {
  const allowed = async (u: URL): Promise<string> => {
    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host)) await check(u);
    return host;
  };
  const line = async (to: string): Promise<Socket> => {
    const u = new URL(`http://${to}`),
      host = await allowed(u),
      port = Number(/:(\d+)$/.exec(to)?.[1] ?? 443);
    return new Promise((done, no) => {
      const s = connect({ host, port, lookup: look }, () => done(s.off("error", no))).on("error", no);
    });
  };
  const server = http
    .createServer((asks, answer) => {
      const u = URL.parse(asks.url ?? ""),
        refuse = () => void (answer.headersSent ? answer.destroy() : answer.writeHead(403).end());
      if (u?.protocol !== "http:") return refuse();
      const { "proxy-connection": _, ...headers } = asks.headers;
      void allowed(u).then(
        () =>
          asks.pipe(
            http
              .request(u, { method: asks.method, headers, lookup: look, agent: false }, (r) =>
                r.pipe(answer.writeHead(r.statusCode ?? 502, r.headers)),
              )
              .on("error", refuse),
          ),
        refuse,
      );
    })
    .on("connect", (asks, from: Duplex, first: Buffer) => {
      // https, and the lines that stay open
      from.on("error", () => from.destroy());
      void line(asks.url ?? "").then(
        (to) => {
          for (const [a, b] of [
            [from, to],
            [to, from],
          ])
            a.on("error", () => b.destroy()).on("close", () => b.destroy());
          from.write("HTTP/1.1 200 OK\r\n\r\n");
          if (first.length) to.write(first);
          to.pipe(from).pipe(to);
        },
        () => from.end("HTTP/1.1 403 Forbidden\r\n\r\n"),
      );
    });
  return new Promise((done, no) =>
    server.on("error", no).listen(0, "127.0.0.1", () => {
      server.unref();
      done({
        at: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        close: () => void (server.closeAllConnections(), server.close()),
      });
    }),
  );
}
