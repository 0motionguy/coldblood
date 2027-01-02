// Word, Excel, PowerPoint, OpenDocument, RTF, the formats before 2007, books (EPUB) and tables as text, as Markdown. The engine (engine/office) is sealed like the others:
// whatever a file contains, it reaches nothing, and its work and its memory have a limit.
import { start, type Common } from "./engine.ts";
import { readPage } from "./page.ts";

type OfficeEngine = Common & {
  office_open(file: number, fileBytes: number, kind: number): bigint;
  office_size(text: bigint): number;
  office_write(text: bigint, out: number, outBytes: number): number;
};
const MB = 1_048_576,
  MEMORY = 512 * MB,
  MAX_TEXT = 64 * MB;
/** Engine steps for one file: some five seconds. */
const WORK = 20_000_000_000n;
const KINDS = ["office", "csv", "tsv", "epub"] as const;
export type OfficeKind = (typeof KINDS)[number];
const INPUTS = [...KINDS, "feed", "feed-files"] as const;
export type Office = { title: string; markdown: string; notes: string[] };

/** What such a file is, by its first bytes; undefined when it is none. A table as text has no such bytes: its type or its name says it. */
export function officeKind(file: Uint8Array, type = "", name = ""): OfficeKind | undefined {
  const kind = documentKind(file, type, name);
  return kind === "rss" || kind === "atom" ? undefined : kind;
}

export function documentKind(file: Uint8Array, type: string, name: string): OfficeKind | "rss" | "atom" | undefined {
  const text = (from: number, to?: number) => new TextDecoder("latin1").decode(file.subarray(from, to)),
    head = text(0, 4_096);
  if (head.startsWith("PK\x03\x04")) {
    if (head.includes("mimetypeapplication/epub+zip")) return "epub";
    // (the list of what lies in it stands at its end)
    const all = head + text(-65_536);
    if (/\[Content_Types\]\.xml|mimetypeapplication\/vnd\.oasis\.opendocument/.test(all)) return "office";
    return all.includes("META-INF/container.xml") ? "epub" : undefined; // (a book that was packed in another order than it should be)
  }
  if (head.startsWith("{\\rtf") || head.startsWith("\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")) return "office";
  // Look only at the root, never at XML examples or feed links inside an HTML page.
  let root = head.replace(/^\xef\xbb\xbf/, "").trimStart();
  while (root.startsWith("<?") || root.startsWith("<!--")) {
    const mark = root.startsWith("<?") ? "?>" : "-->",
      end = root.indexOf(mark);
    if (end < 0) break;
    root = root.slice(end + mark.length).trimStart();
  }
  if (/^<rss[\s>]/.test(root)) return "rss";
  if (/^<(?:[\w.-]+:)?feed[\s>]/.test(root)) return "atom";
  if (/html/i.test(type) || /^\s*</.test(head)) return undefined;
  return /^text\/csv\b/i.test(type)
    ? "csv"
    : /^text\/tab-separated-values\b/i.test(type)
      ? "tsv"
      : /\.csv$/i.test(name)
        ? "csv"
        : /\.tsv$/i.test(name)
          ? "tsv"
          : undefined;
}

/** Throws with the reason when the file cannot be read: damaged, under a password, too large. */
export function officeBytes(file: Uint8Array, kind: (typeof INPUTS)[number]): Uint8Array {
  const e = start<OfficeEngine>("office", MEMORY, WORK),
    hold = (bytes: number) => {
      const at = e.blood_alloc(bytes, 16) >>> 0;
      if (!at) throw new Error("this file needs too much memory");
      return at;
    }; // one instance a file: nothing stays behind
  const at = hold(file.length || 1);
  new Uint8Array(e.memory.buffer, at, file.length).set(file);
  const text = e.office_open(at, file.length, INPUTS.indexOf(kind)),
    n = e.office_size(text) >>> 0;
  if (n > MAX_TEXT) throw new Error("the text of this file is too long");
  let out = at;
  if (n > file.length) {
    e.blood_free(at, file.length || 1);
    out = hold(n);
  }
  if (e.office_write(text, out, n) !== n) throw new Error("the text of this file is incomplete");
  const bytes = new Uint8Array(e.memory.buffer, out, n),
    decode = new TextDecoder("utf-8", { ignoreBOM: true });
  if (bytes[0] !== "+".charCodeAt(0)) throw new Error(decode.decode(bytes.subarray(1)) || "this file cannot be read");
  return bytes;
}

export function readOffice(file: Uint8Array, kind: OfficeKind): Office {
  const bytes = officeBytes(file, kind),
    n = bytes.length,
    decode = new TextDecoder("utf-8", { ignoreBOM: true });
  const split = bytes.indexOf(0, 1);
  if (split < 0) throw new Error("the text of this file is incomplete");
  const first = decode.decode(bytes.subarray(1, split));
  if (kind === "epub") {
    // The two Blood engines already agree on UTF-8. Each chapter can stay in the first one's memory.
    const chapters: string[] = [];
    for (let i = split + 1; i < n; ) {
      const next = bytes.indexOf(0, i),
        text = chapter(bytes.subarray(i, next < 0 ? n : next));
      if (text) chapters.push(text);
      if (next < 0) break;
      i = next + 1;
    }
    return { title: first.replace(/\s+/g, " ").trim(), markdown: chapters.join("\n\n"), notes: [] };
  }
  const markdown = decode
    .decode(bytes.subarray(split + 1))
    .replaceAll("\0", "")
    .trim();
  return {
    title:
      /^#{1,2} (.+)$/m
        .exec(markdown.slice(0, 5_000))?.[1]
        .replace(/\\([^\w\s])/g, "$1")
        .trim() ?? "",
    markdown,
    notes: first ? first.split("\n") : [],
  };
}

const BOOK = "https://book.invalid/";
/** A chapter is a page; its addresses lead to other parts of the book and are only their words. */
const chapter = (html: Uint8Array): string =>
  readPage(html, BOOK)
    .markdown.replace(/!\[((?:\\.|[^[\]\\])*)\]\(https:\/\/book\.invalid\/[^)\s]*\)/g, (_, words: string) =>
      words.trim() ? `(picture: ${words.trim()})` : "",
    )
    .replace(/(?<!\\)\[((?:\\.|[^[\]\\])*)\]\(https:\/\/book\.invalid\/[^)\s]*\)/g, "$1")
    .trim();
