// What the tools of an agent do. mcp.ts talks to the agent and brings this in with the first question that needs it, so that a server nobody asks anything stays small.
import { autopsy } from "./autopsy.ts";
import { closeChrome } from "./chrome.ts";
import { contacts } from "./contacts.ts";
import { drill, drillText } from "./drill.ts";
import { crawl, type Crawl } from "./crawl.ts";
import { pdfAside } from "./crew.ts";
import type { Args, Around, Here } from "./mcp.ts";
import { closeConnections } from "./net.ts";
import { unlinked } from "./page.ts";
import { read, type Result } from "./read.ts";

type Work = (a: Args, o: Around, here: Here) => Promise<string | object>;
export const WORK: Record<string, Work> = {
  async read_page(a, o, here) {
    const url = web(a.url),
      key = `${here.private} ${!!a.look} ${url}`,
      before = a.from > 0 ? pages.get(key) : undefined, // (the next part is one of the same text, and a scan is not read twice)
      r =
        before ??
        (await read(url, {
          ...reach(o, here),
          pdf: pdfAside,
          look: a.look,
          lookMs: here.soonMs,
          onLook: (done, of) => o.tell?.(done, of, `${done} of ${of} pictures are read, letter by letter`),
        }));
    if (!before && here.goesOn) keep(key, r, a.from + a.max_chars);
    return `${headOf(r)}\n\n${cut(a.links ? r.markdown : unlinked(r.markdown), a.from, a.max_chars, "ask again")}`;
  },
  crawl_site: crawled,
  inspect_site: (a, o, here) => autopsy(web(a.url), { signal: o.signal, private: here.private }),
  drill_site: async (a, o, here) =>
    drillText(await drill(web(a.url), { signal: o.signal, private: here.private, live: a.live === true }), 60),
  find_contacts: (a, o, here) => contacts(web(a.url), reach(o, here)),
};
/** What was read last and has more to tell than fitted into one answer, for whoever asks for the next part of it. */
const pages = new Map<string, Result>(),
  MOST_PAGES = 4;
function keep(key: string, r: Result, told: number): void {
  pages.delete(key);
  if (r.markdown.length <= told) return;
  pages.set(key, r);
  if (pages.size > MOST_PAGES) pages.delete(pages.keys().next().value!);
  setTimeout(() => pages.get(key) === r && pages.delete(key), KEPT_MS).unref();
}
const reach = (o: Around, here: Here) => ({ signal: o.signal, private: here.private, browser: here.browser ? "auto" : "never" }) as const;

/** An agent gets the public web and no file of this computer. */
function web(url: string | undefined): string {
  const u = url?.trim();
  if (!u) throw new Error("`url` is missing");
  if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^https?:\/\//i.test(u) && !/^[a-z0-9.-]+:\d/i.test(u))
    throw new Error("only http and https addresses are read");
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}
/** What a stranger's page calls a title can be as long as the page. */
const brief = (s: string, most: number) => (s.length > most ? `${s.slice(0, most)}…` : s);
const headOf = (r: Result) =>
  [
    ...(r.title && r.markdown.startsWith(`# ${r.title}\n`) ? [] : [`# ${brief(r.title || r.url, 300)}`]),
    `Source: ${r.url}${r.pages ? ` (PDF, ${r.pages} pages)` : ""}`,
    ...r.notes.map((n) => `Note: ${n}.`),
  ].join("\n");
/** A part of a text. (A letter beyond U+FFFF takes two places and stays whole.) */
function cut(md: string, from: number, most: number, how: string): string {
  const inside = (at: number) => at > 0 && /[\udc00-\udfff]/.test(md[at] ?? "") && /[\ud800-\udbff]/.test(md[at - 1]);
  if (inside(from)) from--;
  let to = Math.min(md.length, from + most);
  if (inside(to)) to += to - 1 > from ? -1 : 1;
  const part = md.slice(from, to),
    left = md.length - to;
  if (from <= 0 && !left) return md || "(no text)";
  return `${part || "(nothing here: the text is shorter)"}${left > 0 ? `\n\n[${left} more letters: ${how} with from=${to}]` : ""}`;
}

/** A crawl that goes on while the agent reads what came first: kept under a word of its own until all of it is told, or nobody asked for ten minutes. */
type Run = {
  /** Each page as the agent gets it. */
  texts: string[];
  told: number;
  max: number;
  at: string;
  over?: Crawl;
  broke?: Error;
  stop: AbortController;
  news: () => void;
  /** Several may ask with the same word at once: one after the other. */
  turn: Promise<void>;
  asking: number;
  forget?: ReturnType<typeof setTimeout>;
};
const runs = new Map<string, Run>(),
  KEPT = 8,
  KEPT_MS = 600_000;
function drop(word: string): void {
  const r = runs.get(word);
  clearTimeout(r?.forget);
  r?.stop.abort();
  runs.delete(word);
}
function begun(a: Args, o: Around, here: Here): Run {
  const run: Run = {
    texts: [],
    told: 0,
    max: a.max_pages,
    at: "",
    stop: new AbortController(),
    news() {},
    turn: Promise.resolve(),
    asking: 0,
  };
  crawl(web(a.url), {
    ...reach(o, here),
    max: a.max_pages,
    include: a.include,
    exclude: a.exclude,
    signal: run.stop.signal,
    onPage: (p) => {
      run.texts.push(`---\n${headOf(p)}\n\n${cut(p.markdown, 0, a.max_chars_per_page, "read_page")}`);
      run.at = p.url;
      run.news();
    },
  })
    .then(
      (c) => void (run.over = c),
      (e: Error) => void (run.broke = e),
    )
    .finally(() => run.news());
  return run;
}
async function crawled(a: Args, o: Around, here: Here): Promise<string> {
  const run = a.next ? runs.get(a.next) : begun(a, o, here),
    before = run?.turn;
  if (!run) throw new Error("this `next` is no longer known: call crawl_site again with the address alone");
  let through!: () => void;
  run.turn = new Promise((done) => (through = done));
  run.asking++;
  try {
    await before;
    return await told(run, a.next, o, here);
  } finally {
    run.asking--;
    through();
  }
}
async function told(run: Run, word: string | undefined, o: Around, here: Here): Promise<string> {
  const first = run.told,
    late = AbortSignal.timeout(here.soonMs),
    full = () => here.goesOn && (late.aborted || run.texts.slice(first).reduce((n, t) => n + t.length, 0) >= here.letters);
  // time is up: the rest comes with the next question, or, where none can follow, the crawl ends with what it has
  AbortSignal.any([late, ...(o.signal ? [o.signal] : [])]).addEventListener(
    "abort",
    () => {
      if (!here.goesOn) run.stop.abort("there is no more time for one question");
      run.news();
    },
    { once: true },
  );
  while (!run.over && !run.broke && !o.signal?.aborted && !full()) {
    o.tell?.(run.texts.length, run.max, run.at);
    await new Promise<void>((done) => (run.news = done));
  }
  if (o.signal?.aborted) {
    if (!word) run.stop.abort(); // nobody knows a word for it; one that has a word keeps what it has for the next question
    throw new Error("called off");
  }
  if (run.broke) throw run.broke;
  // as many pages as fit, one at the least
  for (
    let room = here.goesOn ? here.letters : Infinity;
    run.told < run.texts.length && (run.told === first || room >= run.texts[run.told].length);
    run.told++
  )
    room -= run.texts[run.told].length;
  const c = run.over,
    all = run.texts.length,
    part = run.texts.slice(first, run.told),
    last = c !== undefined && run.told === all;
  if (last) drop(word ?? "");
  else {
    if (!word) {
      runs.set((word = crypto.randomUUID().slice(0, 8)), run);
      const old = runs.size > KEPT ? [...runs].find(([, r]) => !r.asking) : undefined; // (not one that somebody waits for)
      if (old) drop(old[0]);
    }
    clearTimeout(run.forget);
    run.forget = setTimeout(drop, KEPT_MS, word);
    (run.forget as { unref?: () => void }).unref?.();
  }
  return [
    last && !first
      ? `${all} pages.`
      : part.length
        ? `Pages ${first + 1} to ${run.told}${c ? ` of ${all}` : ""}.`
        : last
          ? `Nothing more: ${all} pages in all.`
          : "No page has come yet.",
    ...(last && c.stopped ? [`Stopped: ${c.stopped}.`] : []),
    ...(last && c.skipped.length
      ? [
          `Not read (${c.skipped.length}): ${c.skipped
            .slice(0, 20)
            .map((x) => `${brief(x.url, 200)} (${x.why})`)
            .join("; ")}`,
        ]
      : []),
    ...part,
    ...(last && c.left
      ? [
          `[That is as many pages as were asked for. At least ${c.left} more are known: ${run.max < here.pages ? `call crawl_site again with a larger max_pages (up to ${here.pages})` : "start another crawl deeper in the site, or keep to one part of it with `include`"}.]`,
        ]
      : []),
    ...(last
      ? []
      : [
          `[There is more: call crawl_site again with the same url and next="${word}".${c ? "" : ` ${all} pages are read so far, and it goes on meanwhile.`}]`,
        ]),
  ].join("\n\n");
}

/** The agent is gone, and may not wait for this program to end: crawls that went on by themselves, the browser, open lines. */
export async function end(): Promise<void> {
  for (const word of [...runs.keys()]) drop(word);
  await closeChrome(true);
  closeConnections();
}
