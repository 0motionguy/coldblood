// The engines are written in Blood and sealed: one WebAssembly file each, without a single import. Whatever a page or a PDF contains, they cannot
// reach your files, your network or the clock; the worst they can do is give a wrong answer or none. A counter built into each file stops it after a
// fixed amount of work, and its memory has a ceiling. Nothing in this file needs Node: it runs in a browser and in an edge worker as well.

export const ENGINES = ["page", "paper", "pdf", "eyes", "site", "places", "judge", "office", "mcp"] as const;
export type Which = (typeof ENGINES)[number];
export type Common = {
  memory: WebAssembly.Memory;
  work_left: WebAssembly.Global<"i64">;
  memory_pages: WebAssembly.Global<"i32">;
  __wasm_call_ctors?: () => void;
  blood_alloc(bytes: number, align: number): number;
  blood_free(at: number, bytes: number): void;
};
type PageEngine = Common & {
  page_read(buffer: number, bufferBytes: number, pageBytes: number, url: number, urlBytes: number, how: number): number;
  page_open(buffer: number, bufferBytes: number, pageBytes: number, asked: number): number;
  page_utf8(buffer: number, bufferBytes: number, from: number, letters: number): number;
  page_select(buffer: number, bufferBytes: number, pageBytes: number, question: number, questionBytes: number): number;
  page_look(buffer: number, bufferBytes: number, pageBytes: number, letters: number): number;
  page_check(buffer: number, bufferBytes: number, textBytes: number, title: number, titleBytes: number): number;
  page_shown(buffer: number, bufferBytes: number, pageBytes: number): number;
};
type PlacesEngine = Common & {
  places_tell(buffer: number, bufferBytes: number, bytes: number, name: number, nameBytes: number): number;
  places_page(buffer: number, bufferBytes: number, bytes: number): number;
  places_plain(buffer: number, bufferBytes: number, bytes: number): number;
};
export type PdfEngine = Common & {
  bpdf_begin(bytes: bigint): bigint;
  bpdf_feed(doc: bigint, at: number, bytes: number): bigint;
  bpdf_open(doc: bigint, password: number, bytes: number, id: bigint, maxStream: bigint, maxObjects: bigint): bigint;
  bpdf_pages(doc: bigint): bigint;
  bpdf_text(doc: bigint, page: number, mode: number): bigint;
  /** Every page as Markdown, a zero byte behind each; after `most` letters no further page is read. (Coldblood's own call, engine/pdf/paper.) */
  bpdf_markdown(doc: bigint, most: bigint): bigint;
  /** Of the pages that two readers told, a zero byte behind each, the better ones (engine/pdf/paper/choose.blood). `every`: each page that holds a large picture is marked. */
  bpdf_choose(theirs: number, theirBytes: number, mine: number, myBytes: number, out: number, outBytes: number, every: number): number;
  /** 1 when what was read off a scan is better than the letters that lie under it, 2 when it is not and says something else. */
  bpdf_better(seen: number, seenBytes: number, layer: number, layerBytes: number): number;
  bpdf_words(doc: bigint, page: number): bigint;
  bpdf_waiting(doc: bigint): bigint;
  bpdf_read(doc: bigint, from: bigint, at: number, bytes: number): bigint;
  bpdf_forget(doc: bigint): bigint;
};
export type SiteEngine = Common & {
  site_new(list: number, listBytes: number): bigint;
  site_in(table: bigint, buffer: number, bufferBytes: number, bytes: number, plain: number): number;
  site_tell(table: bigint, buffer: number, bufferBytes: number, bytes: number): number;
  site_contacts(buffer: number, bufferBytes: number, bytes: number, text: number, textBytes: number): number;
  site_foot(buffer: number, bufferBytes: number, bytes: number, known: number, knownBytes: number): number;
  site_robots(buffer: number, bufferBytes: number, bytes: number): number;
  site_sitemap(buffer: number, bufferBytes: number, bytes: number): number;
};

let find: (which: Which) => WebAssembly.Module = () => {
  throw new Error("no engine loaded: outside of Node call useEngines() with the compiled files first");
};
const modules = new Map<Which, WebAssembly.Module>();
let most = 512 * 1024 * 1024;
/** Where the engines come from. Node finds them in the package by itself; a browser or an edge worker hands over the compiled modules. `memoryMB`: what one engine may take at the most (512). */
export function useEngines(
  from: { [which in Which]?: WebAssembly.Module } | ((which: Which) => WebAssembly.Module),
  o: { memoryMB?: number } = {},
): void {
  if (o.memoryMB) most = o.memoryMB * 1024 * 1024;
  if (typeof from === "function") find = from;
  else for (const which of ENGINES) if (from[which]) modules.set(which, from[which]);
}
/** The compiled engine, for another thread to start its own from. */
export function compiled(which: Which): WebAssembly.Module {
  let mod = modules.get(which);
  if (!mod) modules.set(which, (mod = find(which)));
  return mod;
}
export function start<E extends Common>(which: Which, maxBytes: number, work: bigint): E {
  const e = new WebAssembly.Instance(compiled(which), {}).exports as unknown as E;
  e.memory_pages.value = Math.min(maxBytes, most) / 65_536;
  e.work_left.value = work;
  e.__wasm_call_ctors?.();
  return e;
}

/** The page was made to be slow, or is far larger than any real one. */
export class TooMuchWork extends Error {}

const KEEP_BYTES = 64 * 1024 * 1024; // WebAssembly memory only grows: after a giant page the next one starts in a fresh one
/** Engine steps for one page: about half a second. A page of many megabytes gets twelve times that. */
export const WORK = 1_000_000_000n,
  LARGE_WORK = 12n * WORK;
const KEEP_BUFFER = 4 * 1024 * 1024;
const enc = new TextEncoder(),
  dec = new TextDecoder();
/** Node is slow at making UTF-8 of a text, 280 microseconds for a page of 150 KB, and quick at copying it as it is, 16: so where there is a `Buffer`, the engine makes the UTF-8 itself. */
const native = (
  globalThis as {
    Buffer?: { from(memory: ArrayBuffer, at: number, bytes: number): { write(text: string, at: number, how: "utf16le"): number } };
  }
).Buffer;

/** One question to an engine: `buffer` holds the text and takes the answer, whose length comes back; `about` is what else it has to know. */
type Call<E> = (e: E, buffer: number, bufferBytes: number, bytes: number, about: number, aboutBytes: number) => number;
const text = (answer: Uint8Array) => dec.decode(answer),
  json = (answer: Uint8Array): unknown => JSON.parse(dec.decode(answer));
/**
 * An engine that reads a text, or its UTF-8, and writes its answer over it. It stays for the next question, until a text breaks it or has made it large. `memory`: how much it will want
 * for a text of so many letters. `begin`: what a new one has to be told first.
 */
export function speaker<E extends Common & Partial<Pick<PageEngine, "page_utf8">>>(
  which: Which,
  memory: (letters: number) => number,
  begin?: (e: E) => void,
) {
  let live: E | undefined,
    at = 0,
    size = 0;
  /** `take` makes something of the answer, which is JSON where nobody says otherwise. Throws when a text breaks the engine; the broken instance is dropped and the next text gets a new one. */
  return <A = unknown>(call: Call<E>, asked: string | Uint8Array, about = "", work = WORK, take = json as (answer: Uint8Array) => A): A => {
    let e: E | undefined;
    try {
      if (!live) {
        live = start<E>(which, most, WORK);
        at = size = 0;
        begin?.(live);
      }
      e = live;
      e.work_left.value = work;
      const answer = take(convert(e, call, asked, about));
      if (size > KEEP_BUFFER) {
        e.blood_free(at, size);
        at = size = 0;
      }
      if (e.memory.buffer.byteLength > KEEP_BYTES) live = undefined;
      return answer;
    } catch (cause) {
      live = undefined;
      throw e && e.work_left.value < 0n ? new TooMuchWork("this page is too large or takes too much work to read") : cause;
    }
  };

  /** The answer where it stands, in the engine's memory. */
  function convert(e: E, call: Call<E>, asked: string | Uint8Array, about: string): Uint8Array {
    const letters = asked.length;
    // growing costs about half a millisecond whatever the step, so in one step; what isn't used takes no memory
    const lack = Math.min(most, memory(letters)) - e.memory.buffer.byteLength;
    if (lack > 0) e.memory.grow(Math.ceil(lack / 65_536));
    const copied = typeof asked === "string" && native && e.page_utf8;
    // UTF-8 takes up to three bytes a character, but rarely more than one
    for (let room = (copied ? letters * 3 : letters + (letters >> 3)) + about.length * 3 + 65_536; ; ) {
      if (size < room) {
        if (at) e.blood_free(at, size);
        at = e.blood_alloc(room, 16) >>> 0;
        size = room;
        if (!at) throw new Error("out of memory");
      }
      const buffer = new Uint8Array(e.memory.buffer, at, size),
        arg = enc.encodeInto(about, buffer).written;
      let bytes = letters;
      if (typeof asked !== "string") buffer.set(asked, arg);
      else if (copied) {
        const from = size - arg - letters * 2;
        native!.from(e.memory.buffer, at + arg, size - arg).write(asked, from, "utf16le");
        bytes = e.page_utf8!(at + arg, size - arg, from, letters) >>> 0;
      } else {
        const { read, written } = enc.encodeInto(asked, buffer.subarray(arg));
        if (read < letters) {
          room = (letters + about.length) * 3 + 65_536;
          continue;
        }
        bytes = written;
      }
      const n = call(e, at + arg, size - arg, bytes, at, arg) >>> 0; // the answer is written over the text
      if (n <= size - arg) return new Uint8Array(e.memory.buffer, at + arg, n); // (a new view: the memory may have grown)
      room = n + arg;
    }
  }
}

const page = speaker<PageEngine>("page", (letters) => Math.max(24 * 1024 * 1024, letters * 32));
const READ = Array.from({ length: 32 }, (_, how) => how).map(
  (how): Call<PageEngine> =>
    (e, at, room, bytes, url, urlBytes) =>
      e.page_read(at, room, bytes, url, urlBytes, how),
);
const SELECT: Call<PageEngine> = (e, at, room, bytes, asked, askedBytes) => e.page_select(at, room, bytes, asked, askedBytes);

/** What the page engine leaves to its host (engine/page/extract/finish.blood). */
export const LEFT = {
  /** There is next to nothing in the page. */ FEW: 1,
  /** Addresses that begin with a zero are as the page writes them. */ LINKS: 2,
  /** So is `meta.canonical`. */ CANONICAL: 4,
  /** In place of the page stands the address in its <base>. */ BASE: 8,
  /** It is only menu, head and foot, and the place of the page itself is empty until its scripts have run. */ WAITS: 16,
} as const;
export type Told<P> = {
  page: P;
  left: number;
  /** Bytes of text that the page does not show. */ hidden: number;
  /** `plain(page.markdown).length`, when it was asked for. */ letters: number;
  /** The length of the page's own text, when that was. */ size: number;
  base: string;
};
/** An answer: five numbers, then JSON, then the Markdown. */
function told(answer: Uint8Array): Told<any> {
  const n = new DataView(answer.buffer, answer.byteOffset, 20),
    left = n.getUint32(4, true),
    end = 20 + n.getUint32(0, true),
    first = text(answer.subarray(20, end));
  if (left & LEFT.BASE) return { page: undefined, left, hidden: 0, letters: 0, size: 0, base: first };
  const page = JSON.parse(first);
  page.markdown = text(answer.subarray(end));
  return { page, left, hidden: n.getUint32(8, true), letters: n.getUint32(12, true), size: n.getUint32(16, true), base: "" };
}
/** The finished page. `url`: its address in full; `settled`: what its <base> says is in that already; `counted`: with the number of letters a reader sees; `sized`: and of those in the page itself; `rough`: with its Markdown as the writer leaves it, before the last touch. */
export const pageTold = <P>(
  html: string | Uint8Array,
  url: string,
  { settled = false, counted = false, sized = false, rough = false, attachments = false, work = WORK } = {},
): Told<P> => page(READ[+settled + 2 * +counted + 4 * +sized + 8 * +rough + 16 * +attachments], html, url, work, told);
/** What can be put right in a page's text before anybody reads it (engine/page/extract/open.blood). MAILS: the addresses that Cloudflare writes as hex. ALL: also the notice above American authorities, and headlines in pieces. */
export const OPEN = { MAILS: 1, ALL: 7 } as const;
export const opened = (html: string, what: number): string =>
  page((e, at, room, bytes) => e.page_open(at, room, bytes, what), html, "", WORK, text) || html;
/** A look at the raw page, beside reading it: 1, the site turned a reader away; 2, its scripts have to run before there is anything to read (engine/page/extract/look.blood). */
export const pageLook = (html: string | Uint8Array, letters: number): number =>
  page<number>((e, at, room, bytes) => e.page_look(at, room, bytes, letters), html, "", LARGE_WORK);
/** 1 when a page with this title and this text is a check that a browser passes by itself. */
export const pageCheck = (title: string, seen: string): number =>
  page<number>((e, at, room, bytes, name, nameBytes) => e.page_check(at, room, bytes, name, nameBytes), seen, title);
/** Its title, and roughly what a person sees of it. */
export const pageShown = (html: string): string[] =>
  page((e, at, room, bytes) => e.page_shown(at, room, bytes), html, "", LARGE_WORK, text).split("\0");
export function pageSelect(html: string, question: unknown): Record<string, unknown> {
  const answers = page(SELECT, html, JSON.stringify(question)) as Record<string, unknown> | null;
  if (!answers) throw new TooMuchWork("this page is too large or too deeply nested to answer all of it");
  return answers;
}
/** The third engine, which knows websites: who stands behind them, what their feet say, robots.txt and sitemaps. (autopsy.ts has one of its own, with the list of signs in it.) */
export const site = speaker<SiteEngine>("site", () => 0);
/** The one for the programs of a website: whom they talk to, and what they carry (engine/places). */
export const places = speaker<PlacesEngine>("places", (bytes) => bytes * 2);

/**
 * CSS selectors in, plain values out. "sel": the text of the first match, null without one. "sel @name": that attribute. "sel -a,b": the text without those
 * elements. "sel ~": <br> as a line break. "sel #": how many match. [ask]: one answer for every match; [sel, question]: one object for every match.
 */
export type Ask = string | readonly [string] | readonly [string, Question];
export type Question = { readonly [name: string]: Ask };
type Value<S> = S extends `${string}#` ? number : string | null;
type Answer<A> = A extends readonly [string, infer Q] ? Answers<Q>[] : A extends readonly [infer S] ? Value<S>[] : Value<A>;
export type Answers<Q> = { -readonly [K in keyof Q]: Answer<Q[K]> };
export const select = <const Q extends Question>(html: string, question: Q): Answers<Q> => pageSelect(html, question) as Answers<Q>;
