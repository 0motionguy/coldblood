// What a website is made of, as far as it tells everybody: its front page, the headers it comes with, the names of its cookies, and the public name records of its domain.
// One page is asked, the name service a few times, and nothing is tried out. Every finding says where it was seen. The signs stand in signs.ts; an engine of its own, sealed like the
// readers, looks for all of them in one walk over the page, there only in tags, comments, scripts and styles: an article about a service is no sign of it (engine/site).
import { select, speaker, type SiteEngine } from "./engine.ts";
import { decode, get, nameRecords, webAddress, type GetOptions, type Got } from "./net.ts";
import type { ReadOptions } from "./read.ts";
import { SIGNS } from "./signs.ts";

export type Finding = {
  /** framework, builder, server, hosting, network, analytics, payments, support, guard, mail, dns, account ... */ kind: string;
  name: string;
  /** The place and the words seen there. */ where: string;
};
export type Autopsy = { url: string; status: number; server: string | null; found: Finding[]; notes: string[] };

let table = 0n;
const engine = speaker<SiteEngine>(
  "site",
  () => 0,
  (e) => {
    const list = new TextEncoder().encode(SIGNS),
      at = e.blood_alloc(list.length, 16) >>> 0;
    new Uint8Array(e.memory.buffer, at, list.length).set(list);
    table = e.site_new(at, list.length);
    e.blood_free(at, list.length);
    if (!table) throw new Error("a line in the list of signs cannot be read"); // (and a sign that is never found would be worse)
  },
);
/** Each sign and each folder that stands in a page: the number of its line, the words seen, and its version or its own name. `made`: how far the page reaches to behind its last word about what made it. */
type Seen = { signs: [number, string, string][]; folders: [number, string, string][]; made: number };
const look = (text: string, plain = 0) => engine((e, at, room, bytes) => e.site_in(table, at, room, bytes, plain), text) as Seen;
const tell = (asked: object) =>
  engine(
    (e, at, room, bytes) => e.site_tell(table, at, room, bytes),
    JSON.stringify(asked, (_, x) => (typeof x === "string" ? x.toWellFormed() : x)),
  ) as Finding[];

/** What the signs of a page find in a text that is none, the script of a page for example. `place` stands in front of the words in `where`. */
export function signsOf(text: string, place: string): Finding[] {
  const { signs, folders } = look(text, 1);
  return tell({ place, signs, folders });
}

/** Pure: what one answer and the name records say. */
export function dissect(a: {
  headers: Record<string, string | string[] | undefined>;
  html: string;
  records: { type: string; name: string; data: string }[];
}): Finding[] {
  const html = a.html.slice(0, 3_000_000),
    { signs, folders, made } = html ? look(html) : { signs: [], folders: [], made: 0 },
    { "set-cookie": cookies, ...headers } = a.headers;
  let by: (string | null)[] = [];
  // what the page says made it stands in a tag, which the page engine reads: no more of the page than it needs for that
  if (made)
    try {
      by = select(html.slice(0, made + 20_000), { made: ['meta[name="generator" i] @content'] }).made.slice(0, 5);
    } catch {
      /* made to be slow */
    }
  return tell({
    headers: Object.entries(headers).map(([name, said]) => [name, String(said ?? "")]),
    cookies: [cookies ?? []].flat().map((c) => [c.slice(0, c.indexOf("=")).trim()]), // (of a cookie only its name)
    signs,
    folders,
    made: by.flatMap((x) => (x ? [[x]] : [])),
    records: a.records.map((r) => [r.type, r.name, r.data]),
  });
}

/** Looks a website over. Throws a `Problem` when it cannot be reached; one that turns us away still says a good deal. */
export async function autopsy(site: string, o: Pick<ReadOptions, "timeoutMs" | "private" | "signal"> = {}): Promise<Autopsy> {
  const { got: _got, html: _html, ...a } = await examine(site, o);
  return a;
}
/** The same, and the page itself for whoever cuts deeper. */
export async function examine(
  site: string,
  o: Pick<ReadOptions, "timeoutMs" | "private" | "signal"> & Pick<GetOptions, "heard" | "many"> = {},
): Promise<Autopsy & { got: Got; html: string }> {
  const u = webAddress(site),
    got: Got = await get(u, { timeoutMs: o.timeoutMs, private: o.private, signal: o.signal, heard: o.heard, many: o.many }),
    html = /html/i.test(got.type) ? decode(got.body, got.type) : "";
  const host = new URL(got.url).hostname,
    bare = /^(?:\[|[\d.]+$)/.test(host),
    labels = bare ? [] : host.split(".");
  const above = labels.map((_, i) => labels.slice(i).join(".")).filter((n) => n.includes(".")); // the domain is the first name from here up that has a name service of its own
  const [alias, ...zones] = await Promise.all([bare ? [] : nameRecords(host, "CNAME"), ...above.map((n) => nameRecords(n, "NS"))]),
    at = zones.findIndex((z) => z.length > 0),
    domain = above[at];
  const records = [
    ...alias,
    ...(zones[at] ?? []),
    ...(domain ? (await Promise.all([nameRecords(domain, "MX"), nameRecords(domain, "TXT")])).flat() : []),
  ];
  const notes = [
    ...(got.status >= 400 ? [`it answers HTTP ${got.status}: only its headers and name records speak`] : []),
    ...(domain ? [] : [bare ? "a bare address has no name records" : "its name records could not be read"]),
  ];
  let found: Finding[];
  try {
    found = dissect({ headers: got.headers, html, records });
  } catch (e) {
    notes.push(`its page could not be looked through (${(e as Error).message}): only its headers and name records speak`);
    found = dissect({ headers: got.headers, html: "", records });
  }
  return { url: got.url, status: got.status, server: String(got.headers.server ?? "") || null, found, notes, got, html };
}
