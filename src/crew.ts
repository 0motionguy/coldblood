// Reading on other threads: a crawl that reads its pages itself cannot fetch meanwhile. The first pages are read at home, a short crawl is over before a thread has started.
// Crawls that run at the same time share the threads: each of them takes as much memory as a program of its own.
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { compiled } from "./engine.ts";
import { sheets, type Bare } from "./eyes.ts";
import type { PageOptions } from "./page.ts";
import type { Found, Question } from "./hand.ts";
import { bareOf, readLetters, together, type Pages, type Pdf } from "./pdf.ts";
import { seen, type Seen } from "./seen.ts";

const AT_HOME = 8,
  HAND = import.meta.url.endsWith(".ts") ? "./hand.ts" : "./hand.js";
type Hand = { w: Worker; has: Map<number, { done: (s: Seen) => void; no: (e: Error) => void }> };
const hands: Hand[] = [];
let crews = 0,
  last = 0;
function hire(): Hand {
  const w = new Worker(new URL(HAND, import.meta.url), {
      workerData: { coldblood: compiled("page"), judge: compiled("judge"), site: compiled("site") },
    }),
    hand: Hand = { w, has: new Map() };
  w.on("message", ({ id, said }: { id: number; said: Seen }) => {
    hand.has.get(id)?.done(said);
    hand.has.delete(id);
    if (!hand.has.size) w.unref(); // an idle one keeps no program from ending
  });
  const gone = (e: Error) => {
    const i = hands.indexOf(hand);
    if (i >= 0) hands.splice(i, 1);
    for (const x of hand.has.values()) x.no(e);
    hand.has.clear();
  };
  w.once("error", gone);
  w.once("exit", () => gone(new Error("the page reader ended")));
  w.unref(); // (until it has something to do)
  hands.push(hand);
  return hand;
}
const SHORT = 300_000,
  ASIDE = Math.max(1, Math.min(4, availableParallelism() - 1));
/** The next in line takes a place directly. A signal can call off the wait. */
export function places(most: number) {
  const waiting = new Set<() => void>();
  let taken = 0;
  const take = async <A>(work: () => Promise<A>, signal?: AbortSignal): Promise<A> => {
    signal?.throwIfAborted();
    if (taken < most) taken++;
    else
      await new Promise<void>((free, no) => {
        const next = () => {
          waiting.delete(next);
          signal?.removeEventListener("abort", stop);
          free();
        };
        const stop = () => {
          waiting.delete(next);
          no(signal!.reason);
        };
        waiting.add(next);
        signal?.addEventListener("abort", stop, { once: true });
      });
    try {
      signal?.throwIfAborted();
      return await work();
    } finally {
      const next = waiting.values().next().value;
      if (next) next();
      else taken--;
    }
  };
  return Object.assign(take, { free: () => most - taken });
}
const forLetters = places(ASIDE),
  forPictures = places(ASIDE); // (so a long scan does not keep the letters of others waiting)
class Late extends Error {}
type Ask = <B>(question?: unknown) => Promise<B>;
/** A thread with one file, that `use` puts questions to. `off` ends it at once, and so does the time, where there is a last moment for it. */
async function onThread(workerData: object, use: (ask: Ask) => Promise<void>, off?: AbortSignal, ends = Infinity): Promise<void> {
  const left = ends - performance.now();
  if (off?.aborted || left <= 0) throw off?.aborted ? new Error("it was called off") : new Late();
  const w = new Worker(new URL(HAND, import.meta.url), { workerData });
  let late: ReturnType<typeof setTimeout> | undefined,
    called = () => {};
  try {
    await new Promise<void>((done, no) => {
      called = () => no(new Error("it was called off"));
      off?.addEventListener("abort", called, { once: true });
      if (left < Infinity) late = setTimeout(() => no(new Late()), left);
      w.once("error", no);
      use(
        (question) =>
          new Promise((said, not) => {
            w.once("message", (m) => ("no" in m ? not(new Error(m.no)) : said(m.said)));
            if (question !== undefined) w.postMessage(question);
          }),
      ).then(done, no);
    });
  } finally {
    clearTimeout(late);
    off?.removeEventListener("abort", called);
    void w.terminate();
  }
}

/** So many threads for pictures, or as many of them as are free, but one at the least. */
const withEyes = (
  n: number,
  look: Uint8Array,
  use: (asks: Ask[]) => Promise<void>,
  off: AbortSignal | undefined,
  ends: number,
): Promise<void> =>
  forPictures(() => {
    const asks: Ask[] = [],
      next = (left: number): Promise<void> =>
        onThread(
          { look, eyes: compiled("eyes") },
          (ask) => (asks.push(ask), left ? forPictures(() => next(left - 1)) : use(asks)),
          off,
          ends,
        );
    return next(Math.min(n - 1, forPictures.free()));
  });
/** A page or a picture by one thread or by several: the first finds its lines, each reads its share of them, and the first tells what they say. */
async function told([first, ...others]: Ask[], find: Bare | Uint8Array): Promise<string> {
  const say = <B>(ask: Ask, question: Question) => ask<B>(question),
    { lines, page } = await say<Found>(first, { find, share: others.length > 0 }),
    all = page ? [first, ...others] : [first];
  if (!lines) return "";
  // (each is waited for, also when one of them breaks: else its answer would come to the next question)
  const read = await Promise.allSettled(all.map((ask, i) => say<Uint8Array>(ask, { read: [i, all.length], page: i ? page : undefined })));
  return say<string>(first, { tell: read.map((part) => (part.status === "fulfilled" ? part.value : ill(part.reason))) });
}

const ill = (reason: Error): never => {
  throw reason;
};

/** How a file is read that may take its time. */
export type Looking = {
  /** Calls it off. */
  signal?: AbortSignal;
  /** Also what is written in the pictures among the text, and every scan anew. */
  look?: boolean;
  /** How long its pictures are looked at, when that is longer than the time for all of it. */
  lookMs?: number;
  /** Told before the first of its pictures and after each: how many are read, and of how many. */
  onLook?: (done: number, of: number) => void;
};
/** How long pictures are looked at when nobody gives a time for anything. */
const TWO_MINUTES = 120_000;
/**
 * A PDF, where others wait meanwhile: a long one takes seconds, and on a thread of its own an agent is heard and a crawl gets its other answers. Pages that are pictures are looked at on several
 * threads, for as long as the time allows: each takes one page after the other, or, where there are fewer pages than threads, several read one page. `home`: its letters are read on this thread,
 * however many there are.
 */
export async function pdfAside(
  file: Uint8Array,
  ms: number,
  { signal: off, look: every = false, lookMs, onLook }: Looking = {},
  home = file.length < SHORT,
): Promise<Pdf> {
  const ends = performance.now() + Math.max(ms < Infinity ? ms : 0, lookMs ?? (ms < Infinity ? 0 : TWO_MINUTES));
  let letters: Pages;
  if (home) letters = readLetters(file, ms, every);
  else
    await forLetters(() =>
      onThread(
        { file, ms, every, paper: compiled("paper"), pdf: compiled("pdf") },
        async (ask) => void (letters = await ask<Pages>()),
        off,
      ),
    );
  const bare = bareOf(letters!),
    seen: (string | undefined)[] = bare.map(() => undefined);
  if (!bare.length) return together(letters!, bare, seen);
  const shared = new Uint8Array(new SharedArrayBuffer(file.length)); // one copy for all of them
  shared.set(file);
  const began = performance.now();
  let next = 0,
    done = 0;
  onLook?.(0, bare.length);
  const look = async (asks: Ask[]) => {
    for (let k = next++; k < bare.length; k = next++) {
      seen[k] = await told(asks, bare[k]).catch(() => ""); // (a page that breaks the engine costs only itself)
      onLook?.(++done, bare.length);
    }
  };
  const each = Math.max(1, Math.floor(ASIDE / bare.length));
  await Promise.all(
    Array.from({ length: Math.min(ASIDE, bare.length) }, () =>
      withEyes(each, shared, look, off, ends).catch((e: Error) => {
        if (off?.aborted) throw e; // (else what was read by then is kept, and the letters are)
      }),
    ),
  );
  return together(letters!, bare, seen, performance.now() - began);
}
/** What is written on a picture, as Markdown; of a TIFF file with many pages on each of them. `late`: the time was over before the last one. */
export async function pictureAside(
  picture: Uint8Array,
  ms: number,
  { signal, lookMs = 0 }: Looking = {},
): Promise<{ text: string; pages: number; late: boolean }> {
  const ends = performance.now() + Math.max(ms, lookMs),
    said: string[] = [];
  let late = false;
  try {
    const look = async (asks: Ask[]) => {
      for (const page of sheets(picture)) said.push((await told(asks, page)).trim());
    };
    await withEyes(ASIDE, new Uint8Array(), look, signal, ends);
  } catch (e) {
    if (!(e instanceof Late)) throw e;
    if (!said.length) throw new Error("there was no time to read it");
    late = true;
  }
  return { text: said.filter(Boolean).join("\n\n"), pages: said.length, late };
}
let resting: ReturnType<typeof setTimeout> | undefined;
/** Let go of the last reader between crawls. Another crawl may already have taken it. */
export function releaseReader(): void {
  if (crews && !resting) return;
  clearTimeout(resting);
  resting = undefined;
  for (const { w } of hands.splice(0)) void w.terminate();
}
export function crew(most = Math.max(1, Math.min(8, availableParallelism() - 1))) {
  let pages = 0;
  crews++;
  return {
    async see(html: string | Uint8Array, url: string, status: number, o: PageOptions): Promise<Seen> {
      if (++pages <= AT_HOME && (!hands.length || resting)) return seen(html, url, status, o);
      if (resting) {
        clearTimeout(resting);
        resting = undefined;
      }
      const id = ++last,
        idle = hands.reduce<Hand | undefined>((a, b) => (a && a.has.size <= b.has.size ? a : b), undefined),
        hand = idle && (!idle.has.size || hands.length >= most) ? idle : hire();
      try {
        return await new Promise<Seen>((done, no) => {
          hand.has.set(id, { done, no });
          hand.w.ref();
          hand.w.postMessage({ id, html, url, status, o: { foot: o.foot, sharp: o.sharp, attachments: o.attachments } });
        });
      } catch {
        return seen(html, url, status, o); // that thread is gone
      }
    },
    close(keepMs = 0): void {
      if (--crews || !hands.length) return;
      if (keepMs <= 0) return releaseReader();
      for (const { w } of hands.splice(1)) void w.terminate();
      resting ??= setTimeout(releaseReader, keepMs).unref();
    },
  };
}
