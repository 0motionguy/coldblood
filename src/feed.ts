// The sealed XML reader separates entries. Only their HTML fields go through the page reader.
import { attachmentList } from "./attachments.ts";
import { officeBytes } from "./office.ts";
import { absolute, readPage, type Link } from "./page.ts";
import type { Result } from "./read.ts";

const line = (s: string) => s.replace(/\s+/g, " ").trim();
const label = (s: string) => line(s).replace(/[\\[\]]/g, "\\$&");

export function readFeed(body: Uint8Array, format: "rss" | "atom", url: string, status: number, attachments = false): Omit<Result, "via" | "ms"> {
  const bytes = officeBytes(body, attachments ? "feed-files" : "feed"),
    found: Pick<Result, "attachments" | "attachmentNote"> = {},
    add = attachments ? attachmentList(found) : undefined,
    enclosures: [string, string][] = [],
    decode = new TextDecoder(),
    notes = ["the feed may contain only the newest entries"],
    entries: string[] = [],
    links: Link[] = [];
  let base = url,
    fileBase = "",
    title = "",
    entry: Record<string, string> | undefined;
  const finish = () => {
    if (!entry) return;
    const e = entry,
      at = e.i,
      to = e.l || (e.g && /^https?:\/\//i.test(e.g) && absolute(e.g, at)),
      name = line(e.t || "Untitled"),
      heading = to ? `[${label(name)}](${to.replaceAll("(", "%28").replaceAll(")", "%29")})` : label(name),
      bodyBase = format === "atom" ? at : to || at,
      render = (html: string, own: string) => html && readPage(html, (own && absolute(own, bodyBase)) || bodyBase).markdown.trim(),
      full = render(e.h, e.H) || e.p,
      text = full || render(e.s, e.S) || e.b,
      source = [e.a, e.d || e.u, !full && (text ? "summary only" : "no body")].filter(Boolean).join(" · ");
    if (to) links.push({ url: to, text: name });
    // A podcast may give the enclosure before it gives the title.
    if (add && enclosures.length) {
      const title = name.slice(0, 200);
      for (const [own, href] of enclosures) {
        const from = own ? absolute(own, at) : at;
        if (from) add(href, title, from);
      }
      enclosures.length = 0;
    }
    entries.push([`## ${heading}`, line(source), text].filter(Boolean).join("\n\n"));
  };

  for (let at = 1; at < bytes.length; ) {
    const key = String.fromCharCode(bytes[at]),
      end = bytes.indexOf(0, at + 1);
    if (end < 0) throw new Error("incomplete feed entry");
    const value = decode.decode(bytes.subarray(at + 1, end)).trim();
    at = end + 1;
    if (key === "B") base = absolute(value, url) || url;
    else if (key === "T") title = line(value);
    else if (key === "!") notes.push("only the first 500 entries were read");
    else if (key === "?") found.attachmentNote ??= "checked the first 256 feed enclosures";
    else if (key === "E") fileBase = value;
    else if (key === "e" && entry) enclosures.push([fileBase, value]);
    else if (key === "i") {
      finish();
      entry = { i: (value && absolute(value, base)) || base };
    } else if (entry && key === "L") {
      // Every Atom alternate gives a base, even an empty one, immediately before its href.
      entry.L = value;
    } else if (entry && key === "l") {
      if (!entry.l && value) {
        const from = (entry.L && absolute(entry.L, entry.i)) || entry.i;
        entry.l = absolute(value, from) ?? "";
      }
    } else if (entry && value && !entry[key]) entry[key] = value;
  }
  finish();
  if (!entries.length) notes.push("the feed has no entries");
  return { url, status, title, kind: "document", meta: { format }, markdown: entries.join("\n\n"), links, data: [], notes, ...found };
}
