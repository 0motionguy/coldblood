// Reading on other threads: a crawl that reads its pages itself cannot fetch meanwhile. The first pages are read at home, a short crawl is over before a thread has started.
// Crawls that run at the same time share the threads: each of them takes as much memory as a program of its own.
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { compiled } from "./engine.ts";
import type { PageOptions } from "./page.ts";
import { readPdf, type Pdf } from "./pdf.ts";
import { seen, type Seen } from "./seen.ts";

const AT_HOME = 8,
  HAND = import.meta.url.endsWith(".ts") ? "./hand.ts" : "./hand.js";
const FIRST = `<!doctype html><html lang="en"><head><title>A page</title><meta name="description" content="Words"><link rel="canonical" href="/a"></head><body><nav><ul><li><a href="/b">B</a></li><li><a href="/c">C</a></li></ul></nav><main><article><h1>A page</h1><p>${"It has <em>words</em> and <a href='/d?x=1&amp;y=2'>links</a>, and <code>a &lt; b</code>. ".repeat(6)}</p><h2 id="x">More</h2><ul><li>one</li><li>two</li></ul><pre><code class="language-js">let a = 1;</code></pre><table><tr><th>Name</th><th>Number</th></tr><tr><td>one</td><td>1</td></tr><tr><td>two</td><td>2</td></tr></table><p><img src="/e.png" alt="A picture">${" And a last line.".repeat(8)}</p></article></main><footer>© Somebody</footer></body></html>`;
type Hand = { w: Worker; has: Map<number, { done: (s: Seen) => void; no: (e: Error) => void }> };
const hands: Hand[] = [];
let crews = 0,
  last = 0;
function hire(): Hand {
  const w = new Worker(new URL(HAND, import.meta.url), { workerData: { coldblood: compiled("page"), judge: compiled("judge") } }),
    hand: Hand = { w, has: new Map() };
  w.on("message", ({ id, said }: { id: number; said: Seen }) => {
    hand.has.get(id)?.done(said);
    hand.has.delete(id);
    if (!hand.has.size) w.unref(); // an idle one keeps no program from ending
  });
  w.on("error", (e: Error) => {
    hands.splice(hands.indexOf(hand), 1);
    for (const x of hand.has.values()) x.no(e);
  });
  w.unref(); // (until it has something to do)
  hands.push(hand);
  return hand;
}
const SHORT = 300_000,
  ASIDE = Math.max(1, Math.min(4, availableParallelism() - 1)),
  waiting: (() => void)[] = [];
let aside = 0;
/** A PDF where others wait meanwhile: a long one takes seconds, and on a thread of its own an agent is heard and a crawl gets its other answers. `off` ends it at once. */
export async function pdfAside(file: Uint8Array, ms: number, off?: AbortSignal): Promise<Pdf> {
  if (file.length < SHORT) return readPdf(file, ms);
  while (aside >= ASIDE) await new Promise<void>((free) => waiting.push(free));
  aside++;
  const w = new Worker(new URL(HAND, import.meta.url), { workerData: { file, ms, paper: compiled("paper"), pdf: compiled("pdf") } });
  try {
    return await new Promise<Pdf>((done, no) => {
      const end = () => no(new Error("it was called off"));
      if (off?.aborted) return end();
      off?.addEventListener("abort", end, { once: true });
      w.once("message", (m: { said?: Pdf; no?: string }) => (m.said ? done(m.said) : no(new Error(m.no))));
      w.once("error", no);
    });
  } finally {
    void w.terminate();
    aside--;
    waiting.shift()?.();
  }
}
export function crew(most = Math.max(1, Math.min(8, availableParallelism() - 1))) {
  let pages = 0;
  crews++;
  return {
    /** Three threads start now, for a crawl that will need them, and read a page of ours: what an engine does for the first time it has to be compiled for, and that is over when the site's first page comes. */
    ready(): void {
      while (hands.length < Math.min(3, most))
        hire().w.postMessage({ id: 0, html: FIRST, url: "https://page.example/", status: 200, o: {} });
    },
    async see(html: string | Uint8Array, url: string, status: number, o: PageOptions): Promise<Seen> {
      if (++pages <= AT_HOME && !hands.length) return seen(html, url, status, o);
      const id = ++last,
        idle = hands.reduce<Hand | undefined>((a, b) => (a && a.has.size <= b.has.size ? a : b), undefined),
        hand = idle && (!idle.has.size || hands.length >= most) ? idle : hire();
      try {
        return await new Promise<Seen>((done, no) => {
          hand.has.set(id, { done, no });
          hand.w.ref();
          hand.w.postMessage({ id, html, url, status, o: { foot: o.foot, sharp: o.sharp } });
        });
      } catch {
        return seen(html, url, status, o); // that thread is gone
      }
    },
    close(): void {
      if (--crews === 0) for (const { w } of hands.splice(0)) void w.terminate();
    },
  };
}
