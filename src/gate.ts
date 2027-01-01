// The browser's only way out: a proxy on this computer. All that a page asks for goes through it: the page itself, its parts, and wherever it sends the browser on. Each name is looked up and
// checked here as for a plain request (net.ts), and the line goes to the very address that was checked, never to one inside a private network. What a website answers is handed on as it comes,
// byte for byte: to judge it is the browser's work.
import { randomUUID } from "node:crypto";
import { connect, createServer, isIP, type AddressInfo, type LookupFunction, type Socket } from "node:net";
import { Problem } from "./address.ts";
import { mustBePublic, publicLookup } from "./net.ts";

export type Ways = {
  /** Throws for an address that nobody may go to. (Node looks no name up when it is an address already.) */ check(u: URL): Promise<void>;
  look: LookupFunction;
};
/** How much a question may say before its body, and how long it may take for that. */
const HEAD = 128 * 1024,
  HEAD_MS = 30_000;

/** Where a question wants to go, and what is said there first: nothing for a line that stays open, as for https. */
function asked(head: string): { u: URL; port: number; first?: string } | undefined {
  const [start, ...lines] = head.split("\r\n"),
    [, method, target, version] = /^(\S+) (\S+) (HTTP\/1\.[01])$/.exec(start) ?? [];
  if (!target) return;
  const u = URL.parse(method === "CONNECT" ? `http://${target}` : target);
  if (u?.protocol !== "http:" || !u.hostname) return;
  if (method === "CONNECT") return { u, port: Number(/:(\d+)$/.exec(target)?.[1] ?? 443) };
  const path = target.replace(/^http:\/\/[^/?#]*/i, ""),
    kept = lines.filter((l) => !/^(?:connection|proxy-[\w-]+):/i.test(l));
  return {
    u,
    port: Number(u.port || 80),
    first: [`${method} ${path.startsWith("/") ? "" : "/"}${path} ${version}`, ...kept, "Connection: close", "", ""].join("\r\n"),
  };
}

/** Opens it; tells where it listens. It keeps no program from ending. */
export function openGate({ check, look }: Ways = { check: mustBePublic, look: publicLookup }): Promise<{ at: string; mark: string; close(): void }> {
  const open = new Set<Socket>(),
    mark = randomUUID();
  const server = createServer((from) => {
    open.add(from);
    from.on("error", () => from.destroy()).on("close", () => open.delete(from));
    from.setTimeout(HEAD_MS, () => from.destroy());
    const no = (status: string) => void from.end(`HTTP/1.1 ${status}\r\nX-Coldblood-Gate: ${mark}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`),
      failed = (e: unknown) => no(e instanceof Problem && e.code === "private" ? "403 Forbidden" : "502 Bad Gateway");
    let said = Buffer.alloc(0);
    from.on("data", function read(data: Buffer) {
      said = Buffer.concat([said, data]);
      const end = said.indexOf("\r\n\r\n");
      if (end < 0 && said.length <= HEAD) return;
      from.off("data", read).pause().setTimeout(0);
      const to = end < 0 ? undefined : asked(said.toString("latin1", 0, end));
      if (!to) return no("400 Bad Request");
      const host = to.u.hostname.replace(/^\[|\]$/g, "");
      void (isIP(host) ? check(to.u) : Promise.resolve()).then(() => {
        if (from.destroyed) return;
        let there = false;
        const line = connect({ host, port: to.port, lookup: look }, () => {
          there = true;
          if (to.first === undefined) from.write("HTTP/1.1 200 OK\r\n\r\n");
          else line.write(to.first, "latin1");
          line.write(said.subarray(end + 4));
          line.pipe(from).pipe(line);
        });
        line.on("error", (e) => {
          if (!there) failed(e);
        });
        // (what has come is still handed over before the other side is closed)
        line.on("close", () => from.destroySoon());
        from.on("close", () => line.destroy());
      }, failed);
    });
  });
  return new Promise((done, no) =>
    server.on("error", no).listen(0, "127.0.0.1", () => {
      server.unref();
      done({
        at: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        mark,
        close() {
          server.close();
          for (const s of open) s.destroy();
        },
      });
    }),
  );
}
