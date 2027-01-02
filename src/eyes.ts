// What holds no letters because it is a picture: scanned and photographed pages of a PDF, pages whose letters are drawn as shapes, and picture files by themselves. The engine `eyes` (engine/eyes) paints
// the page, finds its lines and reads them with two small networks. That takes a second or two a page, so it is asked only where the readers of letters found none.
import { compiled, start, type Common } from "./engine.ts";

type EyesEngine = Common & {
  eyes_open(nets: number, netsBytes: number, file: number, fileBytes: number): bigint;
  eyes_page(reader: bigint, page: number, stamped: number, left: number, top: number, right: number, bottom: number): number;
  eyes_picture(reader: bigint, file: number, fileBytes: number): number;
  eyes_read(reader: bigint, from: number, step: number, out: number, outBytes: number): number;
  eyes_tell(reader: bigint, read: number, readBytes: number, out: number, outBytes: number): number;
  eyes_hand(reader: bigint, out: number, outBytes: number): number;
  eyes_take(reader: bigint, page: number, pageBytes: number): number;
};

const MB = 1_048_576,
  MEMORY = 512 * MB,
  ROOM = 4 * MB,
  UNREADABLE = 0xffff_ffff;
/** Engine steps for one page: an ordinary one takes 10 to 30 thousand million, a page of a dictionary 100, and a whole sheet of a newspaper may take twice that. */
const WORK = 300_000_000_000n;

/** Whether the engine is at hand: a browser or an edge worker may not have been given it. */
export function hasEyes(): boolean {
  try {
    return !!compiled("eyes");
  } catch {
    return false;
  }
}

/** JPEG, PNG, GIF, WebP, BMP and TIFF, by how they begin. */
export function isPicture(file: Uint8Array): boolean {
  const head = String.fromCharCode(...file.subarray(0, 16));
  return /^(?:\xff\xd8\xff|\x89PNG\r\n\x1a\n|GIF8[79]a|RIFF[^]{4}WEBP|BM[^]{4}\0\0\0\0|II\*\0|MM\0\*)/.test(head);
}

const no = (why: string): never => {
  throw new Error(why);
};

/** A page of a PDF that is to be looked at, the first one is 0. It holds no letters; or it is `stamped`: a line of them stands on it, and a picture large enough to be a sheet that somebody scanned. Or only a `part` of it is to be
 * read, a picture among its text: left, top, right and bottom, in points from the upper left corner. */
export type Bare = { page: number; stamped?: boolean; part?: number[] };
/** A reader of pictures with one document in it. A page is read in three steps: its lines are found, they are read, each for itself, and what they say becomes Markdown. */
export type Eyes = {
  /** Finds the lines of a page of the document, or of a picture; tells how many. */
  find(what: Bare | Uint8Array): number;
  /** Reads every `step`th of them, from the one with the number `from` on. */
  read(from: number, step: number): Uint8Array;
  /** The page as Markdown, out of all that was read of it. */
  tell(read: Uint8Array[]): string;
  /** The page with its lines, for the reader of another thread. */
  hand(): Uint8Array;
  take(page: Uint8Array): void;
};
function open(file: Uint8Array): Eyes {
  const e = start<EyesEngine>("eyes", MEMORY, WORK),
    room = (bytes: number): number => e.blood_alloc(bytes || 1, 16) >>> 0 || no("it needs too much memory");
  /** Puts bytes into the engine's memory for as long as `use` needs them. */
  const given = <A>(bytes: Uint8Array, use: (at: number) => A): A => {
    const at = room(bytes.length);
    new Uint8Array(e.memory.buffer, at, bytes.length).set(bytes);
    const said = use(at);
    e.blood_free(at, bytes.length || 1);
    return said;
  };
  const nets = new Uint8Array(WebAssembly.Module.customSections(compiled("eyes"), "eyes")[0] ?? no("the engine has lost its networks")),
    reader = given(nets, (net) => given(file, (doc) => e.eyes_open(net, nets.length, doc, file.length))),
    out = reader ? room(ROOM) : no("it is no PDF, damaged, or locked with a password");
  /** What the engine wrote, out of its memory. (A new view each time: it may have grown.) */
  const written = (n: number, at = out, size = ROOM) =>
    n > size ? no("it holds too much text") : new Uint8Array(e.memory.buffer, at, n).slice();
  const work = <A>(ask: () => A): A => ((e.work_left.value = WORK), ask());
  return {
    find(what) {
      const n =
        work(() =>
          "page" in what
            ? e.eyes_page(
                reader,
                what.page,
                Number(what.stamped ?? false),
                ...((what.part ?? [0, 0, 0, 0]) as [number, number, number, number]),
              )
            : given(what, (at) => e.eyes_picture(reader, at, what.length)),
        ) >>> 0;
      return n === UNREADABLE ? no("it is damaged, too large, or of a kind that is not known here") : n;
    },
    read: (from, step) => written(work(() => e.eyes_read(reader, from, step, out, ROOM)) >>> 0),
    tell(parts) {
      const read = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
      parts.reduce((at, part) => (read.set(part, at), at + part.length), 0);
      return new TextDecoder().decode(written(work(() => given(read, (at) => e.eyes_tell(reader, at, read.length, out, ROOM))) >>> 0));
    },
    hand() {
      const size = e.eyes_hand(reader, out, 0) >>> 0,
        at = room(size),
        shared = new Uint8Array(new SharedArrayBuffer(e.eyes_hand(reader, at, size) >>> 0)); // (the other threads look at the same one)
      shared.set(new Uint8Array(e.memory.buffer, at, size));
      e.blood_free(at, size);
      return shared;
    },
    take: (page) => void (given(page, (at) => e.eyes_take(reader, at, page.length)) === 1 || no("this is no page")),
  };
}
/** All of a page by one reader. */
const whole = (at: Eyes, lines: number): string => (lines ? at.tell([at.read(0, 1)]) : "");

/** A reader that is opened with the first question, and anew after one broke: nothing of that one is used again. Throws with the reason. */
export function eyesOn(file: Uint8Array = new Uint8Array()): <A>(ask: (at: Eyes) => A) => A {
  let at: Eyes | undefined, shut: unknown;
  return (ask) => {
    if (shut) throw shut;
    try {
      at ??= open(file);
    } catch (reason) {
      throw (shut = reason); // (a file that it cannot open once it cannot open again)
    }
    try {
      return ask(at);
    } catch (reason) {
      at = undefined;
      throw reason instanceof WebAssembly.RuntimeError ? new Error("it takes too much work") : reason;
    }
  };
}

/** A PDF whose pages can be asked for: each comes as Markdown, and empty when there is nothing on it, when it cannot be read, or when it was made to take for ever. */
export function pictured(file: Uint8Array): (page: Bare) => string {
  const eyes = eyesOn(file);
  return (page) => {
    try {
      return eyes((at) => whole(at, at.find(page)));
    } catch {
      return "";
    }
  };
}

/** The pages of a TIFF file, which may hold many: each as a file of its own, the same bytes with the head pointing at that page. Any other picture is one page. */
export function* sheets(file: Uint8Array): Generator<Uint8Array> {
  const kind = String.fromCharCode(...file.subarray(0, 4));
  if (kind !== "II*\0" && kind !== "MM\0*") return yield file;
  const v = new DataView(file.buffer, file.byteOffset, file.byteLength),
    little = kind[0] === "I",
    lists: number[] = [];
  let small = 0;
  for (
    let p = file.length > 8 ? v.getUint32(4, little) : 0;
    p >= 8 && p + 2 <= file.length && lists.length + small < 1000 && !lists.includes(p);
  ) {
    const end = p + 2 + v.getUint16(p, little) * 12;
    if (end + 4 > file.length) break;
    // (its first entry may say that this is only a smaller copy of the page before)
    if (v.getUint16(p + 2, little) === 254 && v.getUint32(p + 10, little) & 1) small++;
    else lists.push(p);
    p = v.getUint32(end, little);
  }
  if (lists.length < 2) return yield file;
  for (const p of lists) {
    const one = file.slice();
    new DataView(one.buffer).setUint32(4, p, little);
    yield one;
  }
}

/** What is written on a picture, as Markdown. Throws with the reason when it is none, damaged, or takes too much work. */
export function readPicture(file: Uint8Array): string {
  const eyes = eyesOn(),
    said: string[] = [];
  for (const page of sheets(file)) said.push(eyes((at) => whole(at, at.find(page))).trim());
  return said.filter(Boolean).join("\n\n");
}
