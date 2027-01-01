// The sealed XML reader separates entries. Only their HTML fields go through the page reader.
import { officeBytes } from "./office.ts";
import { absolute, readPage, type Link } from "./page.ts";
import type { Result } from "./read.ts";

const line = (s: string) => s.replace(/\s+/g, " ").trim();
const label = (s: string) => line(s).replace(/[\\[\]]/g, "\\$&");

export function readFeed(body: Uint8Array, format: "rss" | "atom", url: string, status: number): Omit<Result, "via" | "ms"> {
  const bytes = officeBytes(body, "feed"),
    decode = new TextDecoder(),
    notes = ["the feed may contain only the newest entries"],
    entries: string[] = [],
    links: Link[] = [];
  let title = "",
    entry: Record<string, string> | undefined;
  const finish = () => {
    if (!entry) return;
    const e = entry,
      to = (e.l && absolute(e.l, url)) || (e.g && /^https?:\/\//i.test(e.g) && absolute(e.g, url)),
      name = line(e.t || "Untitled"),
      heading = to ? `[${label(name)}](${to.replaceAll("(", "%28").replaceAll(")", "%29")})` : label(name),
      source = [e.a, e.d || e.u, !e.h && !e.p && (e.s || e.b ? "summary only" : "no body")].filter(Boolean).join(" · "),
      html = e.h || (!e.p && e.s),
      text = html ? readPage(html, to || url).markdown : e.p || e.b;
    if (to) links.push({ url: to, text: name });
    entries.push([`## ${heading}`, line(source), text].filter(Boolean).join("\n\n"));
  };

  for (let at = 1; at < bytes.length; ) {
    const key = String.fromCharCode(bytes[at]),
      end = bytes.indexOf(0, at + 1);
    if (end < 0) throw new Error("incomplete feed entry");
    const value = decode.decode(bytes.subarray(at + 1, end)).trim();
    at = end + 1;
    if (key === "T") title = line(value);
    else if (key === "!") notes.push("only the first 500 entries were read");
    else if (key === "i") {
      finish();
      entry = {};
    } else if (entry && value && !entry[key]) entry[key] = value;
  }
  finish();
  if (!entries.length) notes.push("the feed has no entries");
  return { url, status, title, kind: "document", meta: { format }, markdown: entries.join("\n\n"), links, data: [], notes };
}
