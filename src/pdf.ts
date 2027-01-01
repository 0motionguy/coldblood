// A PDF as Markdown, page by page. Two engines read it: `paper` (engine/paper) knows tables, columns, heads and feet best, but takes no page that it does not understand in full, and
// `pdf` (engine/pdf) reads nearly everything. So every page has a second reader, and its page is told where the first one left it, lost its letters, or tore its words or prices apart, and
// where it is a price list: that is decided inside of the engine as well (engine/pdf/paper/choose.blood). A page on which both find no letter is a picture, or empty: that one is looked at (eyes.ts),
// and so is a scanned sheet on which a court or a library has stamped a line of letters.
import { start, type Common, type PdfEngine } from "./engine.ts";
import { hasEyes, pictured, type Bare } from "./eyes.ts";

type PaperEngine = Common & {
  paper_read(file: number, fileBytes: number, out: number, outBytes: number, first: number, most: number, pictures: number): number;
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
  /** So many pages are pictures and were read off them. */
  seen?: number;
  /** So many more may be, and there was no time to look at them. */
  unseen?: number;
  /** So many pictures among the text held print, and it stands in their place. */
  pictures?: number;
  /** How long all of these took, in milliseconds. */
  lookedMs?: number;
};
/** A word: its box in points from the page's lower left corner, the line it is in, and the direction it runs. */
export type PdfWord = { text: string; x0: number; y0: number; x1: number; y1: number; size: number; line: number; ux: number };
export const isPdf = (file: Uint8Array): boolean => new TextDecoder("latin1").decode(file.subarray(0, 1024)).includes("%PDF-");

const dec = new TextDecoder(),
  tooLarge = (): never => {
    throw new Error("this PDF needs too much memory");
  },
  room = (e: Common, bytes: number): number => e.blood_alloc(bytes || 1, 16) >>> 0 || tooLarge();
/** Puts bytes into the memory of an engine. */
function put(e: Common, bytes: Uint8Array): number {
  const at = room(e, bytes.length);
  new Uint8Array(e.memory.buffer, at, bytes.length).set(bytes);
  return at;
}

/** An engine with one file in it. Throws with the reason when the file cannot be read: no PDF, damaged, or locked with a password. */
function open(file: Uint8Array) {
  const e = start<PdfEngine>("pdf", MEMORY, WORK); // one instance a file: nothing stays behind
  const answer = (): Uint8Array => {
    const size = Math.max(0, Number(e.bpdf_waiting(doc))),
      at = room(e, size),
      said = new Uint8Array(e.memory.buffer, at, Number(e.bpdf_read(doc, 0n, at, size))).slice();
    e.blood_free(at, size || 1);
    e.bpdf_forget(doc);
    return said;
  };
  const check = (code: bigint) => {
    if (code <= 0n) throw new Error(dec.decode(answer()) || "this PDF cannot be read");
  };
  const doc = e.bpdf_begin(BigInt(file.length)) || tooLarge(),
    at = put(e, file);
  check(e.bpdf_feed(doc, at, file.length));
  e.blood_free(at, file.length || 1);
  check(e.bpdf_open(doc, 0, 0, 1n, BigInt(64 * MB), 500_000n));
  check(e.bpdf_pages(doc));
  const pages = JSON.parse(dec.decode(answer())) as number[];
  e.work_left.value = WORK;
  return { e, doc, pages, answer, check };
}

/** What a reader says of a file: its pages, a zero byte behind each, a single byte 1 in the place of one that it leaves; whether there is such a one; and how many pages the file has. */
type Said = { text: Uint8Array; left: boolean; pages: number };
const NOTHING: Said = { text: new Uint8Array(), left: false, pages: 0 };
const joined = (a: Uint8Array, b: Uint8Array): Uint8Array => {
  const all = new Uint8Array(a.length + b.length + 1); // (and a zero byte)
  all.set(a);
  all.set(b, a.length);
  return all;
};

/** Pages in one go: enough to see what the headings of a document look like and what stands at the head of every page, and few enough for the work of one go. */
const AT_ONCE = 250;
/** The pages by `paper`. `done`: nobody has to look for further ones. It ends early when it leaves the file, or when a page takes it too much work. */
function byPaper(file: Uint8Array, until: number, look: boolean): Said & { done: boolean } {
  let { text, left, pages } = NOTHING,
    read = 0,
    work = 3n * WORK;
  const full = () => text.length >= 1.1 * MAX_TEXT; // (its Markdown is a little longer than that of `pdf`, and `read` is not to be smaller for it)
  do {
    let e: PaperEngine;
    try {
      e = start<PaperEngine>("paper", MEMORY, work < WORK ? work : WORK);
    } catch {
      break; // (a browser or an edge worker that was not given this one)
    }
    const given = e.work_left.value;
    let said = NOTHING.text;
    try {
      const at = put(e, file),
        answer = room(e, 2 * MAX_TEXT),
        n = e.paper_read(at, file.length, answer, 2 * MAX_TEXT, read, AT_ONCE, Number(look)) >>> 0;
      if (n <= 2 * MAX_TEXT) said = new Uint8Array(e.memory.buffer, answer, n);
    } catch (reason) {
      if (reason instanceof WebAssembly.CompileError) throw reason;
    }
    const head = said.indexOf(0); // "+12" and the pages, a zero byte before each; or a lone "-"
    if (head < 0) break;
    pages = Number(dec.decode(said.subarray(0, head)));
    for (let i = head; i < said.length; i++)
      if (said[i] === 0) {
        read++;
        left ||= said[i + 1] === 1 && !said[i + 2];
      }
    text = joined(text, said.subarray(head + 1));
    work -= given - e.work_left.value;
  } while (read < pages && !full() && work > 0n && performance.now() < until);
  return { text, left, pages, done: pages > 0 && (read === pages || full()) };
}

/** How long the pages of a scan are looked at when nobody says for how long. */
const PATIENCE = 20_000;
/** Throws with the reason when the file cannot be read. `ms`: about how long it may take. A page with letters takes a few thousandths of a second; one that is a picture a second or two, and of those as many are read as the time allows, 20 seconds when none is given. `look`: also what is written in the pictures among the text, and every scan anew, for the letters that somebody has laid under it may be bad. */
export function readPdf(file: Uint8Array, ms?: number, look = false): Pdf {
  const ends = performance.now() + (ms ?? PATIENCE),
    letters = readLetters(file, ms, look),
    bare = bareOf(letters),
    seen: string[] = [];
  const at = bare.length ? pictured(file) : () => "",
    began = performance.now();
  while (seen.length < bare.length && performance.now() < ends) seen.push(at(bare[seen.length]));
  return together(letters, bare, seen, performance.now() - began);
}

/** The pages by their letters, undefined in the place of one that nobody came to; and those that are to be looked at. */
export type Pages = { out: (string | undefined)[]; bare: Bare[]; pages: number };
/** Which pages are to be looked at, when there is somebody to do it. */
export const bareOf = ({ bare }: Pages): Bare[] => (bare.length && hasEyes() ? bare : []);
/** The whole of it. `seen`: what stands on the pages `bare`, one after the other, undefined where nobody looked; `ms`: how long that took. */
export function together({ out, pages }: Pages, bare: Bare[], seen: (string | undefined)[], ms = 0): Pdf {
  const all = [...out];
  let found = 0,
    pictures = 0;
  for (const [k, { page, stamped, part }] of bare.entries()) {
    const text = seen[k],
      was = all[page]!;
    if (!text) continue;
    if (part) {
      const line = `\uE000${part.join(" ")}`;
      if (!was.includes(line)) continue; // (the whole page was read)
      all[page] = was.replace(line, () => text);
      pictures++;
    } else {
      const now = stamped ? withScan(was, text) : text;
      if (now !== was && hasText(was) && now.startsWith(was)) pictures++;
      else if (now !== was) found++;
      all[page] = now;
    }
  }
  const read = all.filter((page) => page !== undefined).map((page) => page.replace(PICTURE, "").trim()),
    left = bare.length - seen.filter((page) => page !== undefined).length;
  return {
    text: read.filter(Boolean).join("\n\n"),
    pages,
    read: read.length,
    ...(found && { seen: found }),
    ...(left && { unseen: left }),
    ...(pictures && { pictures }),
    ...((found || pictures) && { lookedMs: Math.round(ms) }),
  };
}
/** The line that stands for a picture (engine/paper/pictures.blood). */
const PICTURE = /^\uE000(\d+) (\d+) (\d+) (\d+)$/gm;

const wordsOf = (page: string): string[] => page.replace(PICTURE, "").match(/[\p{L}\p{N}]{3,}/gu) ?? [];
/** More than a stamp, a title or a page number. */
const hasText = (page: string): boolean => wordsOf(page).length > 60;
/** A page that holds letters, and what was read off the scan on it. A stamp stays above that, unless it was read off the sheet as well. Many letters are those that somebody has read in the scan before: then the better of the two is told. Or they are the text, and the picture has print of its own: that comes behind it, unless it has a place among the text already. */
function withScan(page: string, seen: string): string {
  const both = `${page}\n\n${seen}`;
  if (!hasText(page)) return wordsOf(page).filter((word) => seen.includes(word)).length > wordsOf(page).length * 0.6 ? seen : both;
  const e = start<PdfEngine>("pdf", MEMORY, WORK),
    [a, b] = [new TextEncoder().encode(seen), new TextEncoder().encode(page)],
    told = e.bpdf_better(put(e, a), a.length, put(e, b), b.length);
  return told === 1 ? seen : told === 2 && !page.includes("\uE000") ? both : page;
}

/** Throws with the reason when the file cannot be read. The slower of the two readers leaves off after half of the time. */
export function readLetters(file: Uint8Array, ms = Infinity, look = false): Pages {
  const theirs = byPaper(file, performance.now() + ms / 2, look);
  let mine = NOTHING;
  try {
    mine = byPdf(file);
  } catch (reason) {
    if (!theirs.text.some((byte) => byte > 1)) throw reason;
  }
  // (nothing by one of them, or the two count the pages of a damaged file in two ways)
  const one = mine.pages && (!theirs.done || theirs.left) ? mine : theirs,
    alike = theirs.pages === mine.pages,
    out = alike ? chosen(theirs.text, mine.text, look) : chosen(NOTHING.text, one.text, look),
    bare = out.flatMap((text, page): Bare[] => [
      ...(/^[\x02\x03]/.test(text) ? [{ page, stamped: text[0] === "\x03" }] : []),
      ...(look ? [...text.matchAll(PICTURE)].map(([, ...part]) => ({ page, part: part.map(Number) })) : []),
    ]);
  return { out: out.map((page) => (page === "\x01" ? undefined : page.replace(/^[\x02\x03]/, ""))), bare, pages: one.pages };
}

/** Of each page what the better of the two says, in the form in which the engine tells it: "\x01" for one that nobody read, "\x02" before one that holds no letter, "\x03" before one that holds few and a large picture. */
function chosen(theirs: Uint8Array, mine: Uint8Array, every: boolean): string[] {
  const e = start<PdfEngine>("pdf", MEMORY, WORK),
    size = theirs.length + mine.length + 65_536,
    [a, b, out] = [put(e, theirs), put(e, mine), room(e, size)],
    n = e.bpdf_choose(a, theirs.length, b, mine.length, out, size, Number(every)) >>> 0;
  return dec
    .decode(new Uint8Array(e.memory.buffer, out, n))
    .split("\0")
    .slice(0, -1);
}

/** The pages by `pdf`, as many as its work and the limit for the text allow. */
function byPdf(file: Uint8Array): Said {
  const { e, doc, pages, answer, check } = open(file);
  let text: Uint8Array;
  try {
    e.work_left.value = 2n * WORK;
    check(e.bpdf_markdown(doc, BigInt(MAX_TEXT)));
    text = answer();
  } catch (reason) {
    if (!(reason instanceof WebAssembly.RuntimeError)) throw reason;
    text = plainly(file); // too much work: so without a look at where its words stand
  }
  return { text, left: false, pages: pages.length };
}

/** Page by page as the engine reads them, as many as its work allows. */
function plainly(file: Uint8Array): Uint8Array {
  const { e, doc, pages, answer, check } = open(file);
  let text = NOTHING.text;
  try {
    for (const page of pages) {
      check(e.bpdf_text(doc, page, 0));
      text = joined(text, answer());
      if (text.length > MAX_TEXT) break;
    }
  } catch (reason) {
    if (!text.length) throw reason instanceof WebAssembly.RuntimeError ? new Error("this PDF takes too much work") : reason;
  }
  return text;
}

/** The words of one page (the first is 1) and where they stand, in points from the lower left corner. */
export function pdfWords(file: Uint8Array, page = 1): PdfWord[] {
  const { e, doc, pages, answer, check } = open(file);
  check(e.bpdf_words(doc, pages[page - 1] ?? pages[0]));
  return (JSON.parse(dec.decode(answer())) as { words: PdfWord[] }).words;
}
