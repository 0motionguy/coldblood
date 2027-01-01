// A PDF as Markdown, page by page. Two engines read it: `paper` (engine/paper) knows tables, columns, heads and feet best, but takes no page that it does not understand in full, and
// `pdf` (engine/pdf) reads nearly everything. So every page has a second reader, and its page is told where the first one left it, lost its letters, or tore its words or prices apart, and
// where it is a price list. A page on which both find no letter is a picture, or empty: that one is looked at (eyes.ts).
import { start, type Common, type PdfEngine } from "./engine.ts";
import { hasEyes, pictured } from "./eyes.ts";

type PaperEngine = Common & {
  paper_read(file: number, fileBytes: number, out: number, outBytes: number, first: number, most: number): number;
};

const MB = 1_048_576,
  MEMORY = 384 * MB,
  MAX_TEXT = 4 * MB;
/** Engine steps for opening a file, and again for its text: about two and a half seconds each. */
const WORK = 12_000_000_000n;

/** `read` is less than `pages` when the text or the work came to its limit; what was read by then is kept. */
export type Pdf = {
  text: string;
  pages: number;
  read: number;
  /** So many pages hold no letters and were read off their pictures. */
  seen?: number;
  /** So many more hold none, and there was no time to look at them. */
  unseen?: number;
};
/** A word: its box in points from the page's lower left corner, the line it is in, and the direction it runs. */
export type PdfWord = { text: string; x0: number; y0: number; x1: number; y1: number; size: number; line: number; ux: number };
export const isPdf = (file: Uint8Array): boolean => new TextDecoder("latin1").decode(file.subarray(0, 1024)).includes("%PDF-");

/** An engine with one file in it. Throws with the reason when the file cannot be read: no PDF, damaged, or locked with a password. */
function open(file: Uint8Array) {
  const e = start<PdfEngine>("pdf", MEMORY, WORK); // one instance a file: nothing stays behind
  const answer = (): string => {
    const size = Number(e.bpdf_waiting(doc));
    if (size <= 0) return "";
    const at = e.blood_alloc(size, 16) >>> 0;
    if (!at) throw new Error("this PDF needs too much memory");
    const n = Number(e.bpdf_read(doc, 0n, at, size)),
      text = new TextDecoder().decode(new Uint8Array(e.memory.buffer, at, n));
    e.blood_free(at, size);
    e.bpdf_forget(doc);
    return text;
  };
  const check = (code: bigint) => {
    if (code <= 0n) throw new Error(answer() || "this PDF cannot be read");
  };
  const doc = e.bpdf_begin(BigInt(file.length)),
    at = doc && e.blood_alloc(file.length || 1, 16) >>> 0;
  if (!at) throw new Error("this PDF needs too much memory");
  new Uint8Array(e.memory.buffer, at, file.length).set(file);
  check(e.bpdf_feed(doc, at, file.length));
  e.blood_free(at, file.length || 1);
  check(e.bpdf_open(doc, 0, 0, 1n, BigInt(64 * MB), 500_000n));
  check(e.bpdf_pages(doc));
  const pages = JSON.parse(answer()) as number[];
  e.work_left.value = WORK;
  return { e, doc, pages, answer, check };
}

/** Pages in one go: enough to see what the headings of a document look like and what stands at the head of every page, and few enough for the work of one go. */
const AT_ONCE = 250;
/** The pages by `paper`, undefined in the place of one that it leaves. `done`: nobody has to look for further ones. It ends early when it leaves the file, or when a page takes it too much work. */
function byPaper(file: Uint8Array, until: number): { out: (string | undefined)[]; pages: number; done: boolean } {
  const out: (string | undefined)[] = [];
  let pages = 0,
    size = 0,
    work = 3n * WORK;
  do {
    let e: PaperEngine,
      said = "-";
    try {
      e = start<PaperEngine>("paper", MEMORY, work < WORK ? work : WORK);
    } catch {
      return { out, pages, done: false }; // (a browser or an edge worker that was not given this one)
    }
    const given = e.work_left.value;
    try {
      const at = e.blood_alloc(file.length || 1, 16) >>> 0,
        answer = at && e.blood_alloc(2 * MAX_TEXT, 16) >>> 0;
      if (answer) {
        new Uint8Array(e.memory.buffer, at, file.length).set(file);
        const n = e.paper_read(at, file.length, answer, 2 * MAX_TEXT, out.length, AT_ONCE) >>> 0;
        if (n <= 2 * MAX_TEXT) said = new TextDecoder().decode(new Uint8Array(e.memory.buffer, answer, n));
      }
    } catch (reason) {
      if (!(reason instanceof WebAssembly.RuntimeError)) throw reason;
    }
    const [head, ...part] = said.split("\0");
    if (head === "-") return { out, pages, done: false };
    pages = Number(head);
    for (const page of part) out.push(page === "\x01" ? undefined : page.trim());
    size += said.length;
    work -= given - e.work_left.value;
  } while (out.length < pages && size < 1.1 * MAX_TEXT && work > 0n && performance.now() < until); // (its Markdown is a little longer than that of `pdf`, and `read` is not to be smaller for it)
  return { out, pages, done: out.length === pages || size >= 1.1 * MAX_TEXT };
}

/** The letters and numbers a reader sees. */
const letters = (page: string): number => (page.replace(/<\/?[a-z]+(?: [^<>]*)?>/g, "").match(/[\p{L}\p{N}]/gu) ?? []).length;
/** How much of a page is prices in a row, three or more outside of a table: they were torn from what they are the price of. */
const PRICES =
  /(?<![\w.,])(?:(?:[€$£]\s?\d{1,4}(?:[.,]\d\d?)?|\d{1,4}[.,]\d\d(?:\s?(?:€|EUR|CHF|\$|£))?|\d{1,4}(?:[.,]\d\d?)?\s?(?:€|EUR|CHF|£))(?:[\s*]+|$)){3,}/g;
const torn = (page: string): number => (page.replace(/^\|.*$/gm, "|").match(PRICES) ?? []).join("").length;
/** A line of a price list: words, one to three prices, and hardly another number. */
const PRICE =
  /(?<![\w.,/])(?:[€$£]\s?\d{1,4}(?:[.,]\d\d?)?|\d{1,3}[.,]\d\d(?:\s?(?:€|EUR|CHF|\$|£))?|\d{1,4}(?:[.,]\d\d?)?\s?(?:€|EUR|CHF|£)|\d{1,4},-)(?![\w%]|[.,]\d)/g;
const isPriced = (line: string): boolean => {
  const n = line.match(PRICE)?.length ?? 0;
  return n > 0 && n <= 3 && /\p{L}{3}/u.test(line) && (line.replace(PRICE, " ").match(/\d+/g) ?? []).length <= 2;
};
/** Such lines make a price list. There `paper` takes headings that come back on every page for heads of the sheet, and puts two offers into one line. */
const isPriceList = (page: string): boolean => {
  const lines = page.split("\n").filter((l) => /[\p{L}\p{N}]/u.test(l)),
    priced = lines.filter(isPriced).length;
  return priced >= 4 && priced >= lines.length * 0.15;
};
/** The words between the blanks of a page, and how often each of them stands there. (Italics may end in the middle of one: "*nif*-like".) */
const wordsOf = (page: string): Map<string, number> => {
  const all = new Map<string, number>();
  for (const w of page
    .replace(/(?<=[^\s|])[*_`~]+(?=[^\s|])/g, "")
    .replace(/<\/?[a-z]+(?: [^<>]*)?>|[*_`#~\\|]+/g, " ")
    .replace(/[–—]/g, "-")
    .split(/\s+/)) {
    const bare = w.length > 60 ? "" : w.replace(/^[.,:;()[\]"']+|[.,:;()[\]"']+$/g, "");
    if (bare) all.set(bare, (all.get(bare) ?? 0) + 1);
  }
  return all;
};
/** Whether a word of the other's page stands here in two pieces, "W" and "-9": its large letters and its small ones were taken for two lines. */
const tears = (page: string, other: string): boolean => {
  const mine = wordsOf(page),
    pieces = [...mine].filter(([w]) => /^-[\p{L}\p{N}]/u.test(w)).slice(0, 50),
    theirs = pieces.length ? wordsOf(other) : mine;
  return pieces.some(
    ([piece, n]) =>
      n > (theirs.get(piece) ?? 0) &&
      [...theirs].some(
        ([w, k]) =>
          w.length > piece.length && w.endsWith(piece) && /[\p{L}\p{N}]/u.test(w.at(-piece.length - 1)!) && k > (mine.get(w) ?? 0),
      ),
  );
};
/** `paper` left the page, or lost most of its letters (a font that it takes for another one), or tore its prices off or its words apart; or the page is a price list. */
const worse = (page: string | undefined, other: string): boolean => {
  if (page === undefined) return true;
  const n = letters(other);
  return (n >= 200 && letters(page) < n / 2) || torn(page) > torn(other) || isPriceList(other) || tears(page, other);
};

/** What a font without a map of its letters leaves behind: signs that no reader sees. */
const UNSEEN = /[\0-\x08\x0b-\x1f\x7f-\x9f]/g;
/** How long the pages of a scan are looked at when nobody says for how long. */
const PATIENCE = 20_000;
/** Throws with the reason when the file cannot be read. `ms`: about how long it may take. A page with letters takes a few thousandths of a second; one that is a picture a second or two, and of those as many are read as the time allows, 20 seconds when none is given. */
export function readPdf(file: Uint8Array, ms?: number): Pdf {
  const ends = performance.now() + (ms ?? PATIENCE),
    letters = readLetters(file, ms),
    bare = bareOf(letters),
    seen: string[] = [];
  const look = bare.length ? pictured(file) : () => "";
  while (seen.length < bare.length && performance.now() < ends) seen.push(look(bare[seen.length]));
  return together(letters, bare, seen);
}

/** The pages by their letters, undefined in the place of one that nobody came to. */
export type Pages = { out: (string | undefined)[]; pages: number };
/** Which pages hold no letter, when there is somebody to look at them. */
export function bareOf({ out }: Pages): number[] {
  const bare = out.flatMap((page, i) => (page === undefined || /[\p{L}\p{N}]/u.test(page) ? [] : [i]));
  return bare.length && hasEyes() ? bare : [];
}
/** The whole of it. `seen`: what stands on the pages `bare`, one after the other, undefined where nobody looked. */
export function together({ out, pages }: Pages, bare: number[], seen: (string | undefined)[]): Pdf {
  const all = [...out];
  for (const [k, i] of bare.entries()) all[i] = seen[k] || all[i];
  const read = all.filter((page) => page !== undefined),
    found = seen.filter(Boolean).length,
    left = bare.length - seen.filter((page) => page !== undefined).length;
  return {
    text: read.filter(Boolean).join("\n\n"),
    pages,
    read: read.length,
    ...(found && { seen: found }),
    ...(left && { unseen: left }),
  };
}

/** Throws with the reason when the file cannot be read. The slower of the two readers leaves off after half of the time. */
export function readLetters(file: Uint8Array, ms = Infinity): Pages {
  let { out, pages, done } = byPaper(file, performance.now() + ms / 2);
  try {
    const other = byPdf(file);
    if (other.pages === pages) {
      for (const [i, page] of other.out.entries()) if (worse(out[i], page)) out[i] = page;
    } else if (!done || out.includes(undefined)) ({ out, pages } = other); // (nothing by `paper`, or the two count the pages of a damaged file in two ways)
  } catch (reason) {
    if (!out.some(Boolean)) throw reason;
  }
  return { out: out.map((page) => page?.replace(UNSEEN, "")), pages };
}

/** The pages by `pdf`, as many as its work and the limit for the text allow. */
function byPdf(file: Uint8Array): { out: string[]; pages: number } {
  const { e, doc, pages, answer, check } = open(file);
  let out: string[];
  try {
    e.work_left.value = 2n * WORK;
    check(e.bpdf_markdown(doc, BigInt(MAX_TEXT)));
    out = answer().split("\0").slice(0, -1);
  } catch (reason) {
    if (!(reason instanceof WebAssembly.RuntimeError)) throw reason;
    out = plainly(file); // too much work: so without a look at where its words stand
  }
  return { out, pages: pages.length };
}

/** Page by page as the engine reads them, as many as its work allows. */
function plainly(file: Uint8Array): string[] {
  const { e, doc, pages, answer, check } = open(file),
    out: string[] = [];
  let size = 0;
  try {
    for (const page of pages) {
      check(e.bpdf_text(doc, page, 0));
      const text = answer().trim();
      out.push(text);
      if ((size += text.length) > MAX_TEXT) break;
    }
  } catch (reason) {
    if (!out.some(Boolean)) throw reason instanceof WebAssembly.RuntimeError ? new Error("this PDF takes too much work") : reason;
  }
  return out;
}

/** The words of one page (the first is 1) and where they stand, in points from the lower left corner. */
export function pdfWords(file: Uint8Array, page = 1): PdfWord[] {
  const { e, doc, pages, answer, check } = open(file);
  check(e.bpdf_words(doc, pages[page - 1] ?? pages[0]));
  return (JSON.parse(answer()) as { words: PdfWord[] }).words;
}
