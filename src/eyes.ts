// What holds no letters because it is a picture: scanned and photographed pages of a PDF, pages whose letters are drawn as shapes, and picture files by themselves. The engine `eyes` (engine/eyes) paints
// the page, finds its lines and reads them with two small networks. That takes a second or two a page, so it is asked only where the readers of letters found none.
import { compiled, start, type Common } from "./engine.ts";

type EyesEngine = Common & {
  eyes_open(nets: number, netsBytes: number, file: number, fileBytes: number): bigint;
  eyes_page(reader: bigint, page: number, out: number, outBytes: number): number;
  eyes_picture(reader: bigint, file: number, fileBytes: number, out: number, outBytes: number): number;
};

const MB = 1_048_576,
  MEMORY = 512 * MB,
  MOST_TEXT = MB;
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

/** An engine with its networks and one document in it; `ask` puts one question to it. Nothing of an engine that broke is used again. */
function open(file: Uint8Array) {
  const e = start<EyesEngine>("eyes", MEMORY, WORK),
    room = (bytes: number): number => e.blood_alloc(bytes || 1, 16) >>> 0 || no("it needs too much memory"),
    put = (bytes: Uint8Array): number => {
      const at = room(bytes.length);
      new Uint8Array(e.memory.buffer, at, bytes.length).set(bytes);
      return at;
    };
  const nets = new Uint8Array(WebAssembly.Module.customSections(compiled("eyes"), "eyes")[0] ?? no("the engine has lost its networks")),
    [net, doc] = [put(nets), put(file)],
    reader = e.eyes_open(net, nets.length, doc, file.length) || no("it is no PDF, damaged, or locked with a password");
  e.blood_free(net, nets.length);
  e.blood_free(doc, file.length || 1);
  const out = room(MOST_TEXT);
  return {
    put,
    ask(question: (e: EyesEngine, reader: bigint, out: number, room: number) => number): string | undefined {
      e.work_left.value = WORK;
      const n = question(e, reader, out, MOST_TEXT) >>> 0;
      return n > MOST_TEXT ? undefined : new TextDecoder().decode(new Uint8Array(e.memory.buffer, out, n)); // (a new view: the memory may have grown)
    },
  };
}
const no = (why: string): never => {
  throw new Error(why);
};

/** A PDF whose pages can be asked for, the first one is 0: each comes as Markdown, and empty when there is nothing on it, when it cannot be read, or when it was made to take for ever. */
export function pictured(file: Uint8Array): (page: number) => string {
  let at: ReturnType<typeof open> | undefined,
    shut = false;
  return (page) => {
    try {
      if (!at && !shut) {
        shut = true; // (a file that it cannot open once it cannot open again)
        at = open(file);
        shut = false;
      }
      return at?.ask((e, reader, out, room) => e.eyes_page(reader, page, out, room)) ?? "";
    } catch {
      at = undefined;
      return "";
    }
  };
}

/** What is written on a picture, as Markdown. Throws with the reason when it is none, damaged, or takes too much work. */
export function readPicture(file: Uint8Array): string {
  try {
    const at = open(new Uint8Array()),
      put = at.put(file);
    return (
      at.ask((e, reader, out, room) => e.eyes_picture(reader, put, file.length, out, room)) ??
      no("it is damaged, too large, or of a kind that is not known here")
    );
  } catch (reason) {
    throw reason instanceof WebAssembly.RuntimeError ? new Error("it takes too much work") : reason;
  }
}
