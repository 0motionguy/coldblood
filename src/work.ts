// What the tools of an agent do. mcp.ts talks to the agent and brings this in with the first question that needs it, so that a server nobody asks anything stays small.
import { createHash } from "node:crypto";
import { webAddress } from "./address.ts";
import { withAttachments } from "./attachments.ts";
import { autopsy } from "./autopsy.ts";
import { closeChrome, render, type Heard } from "./chrome.ts";
import { contacts } from "./contacts.ts";
import { drill, drillText } from "./drill.ts";
import { walk, type Crawl } from "./crawl.ts";
import { hands, part, type Hands, type View } from "./drive.ts";
import { pdfAside, releaseReader } from "./crew.ts";
import type { Args, Around, Here } from "./mcp.ts";
import { closeConnections } from "./net.ts";
import { unlinked } from "./page.ts";
import { read, type Result } from "./read.ts";
import { foundIn, rowsIn, stepOf } from "./task.ts";

type Work = (a: Args, o: Around, here: Here) => Promise<string | object>;
export const WORK: Record<string, Work> = {
  async read_page(a, o, here) {
    const url = web(a.url),
      key = pageKey(here, a, url, a.revision),
      cache = a.revision ? clips : pages,
      before = here.goesOn && a.from > 0 ? cache.get(key) : undefined;
    let page: Saved;
    if (before) page = before;
    else {
      const r = await read(url, {
        ...reach(o, here),
        sharp: a.sharp,
        foot: a.foot,
        look: a.look,
        attachments: a.attachments,
        embed: a.embed,
        pdf: pdfAside,
        lookMs: here.soonMs,
        onLook: (done, of) => o.tell?.(done, of, `${done} of ${of} pictures are read, letter by letter`),
      });
      page = { head: headOf(r), markdown: withAttachments(r) };
    }
    if (a.revision && a.revision !== revision(page, a.links))
      throw new Error("the page or its options changed: read_page again from the beginning without revision");
    const text = a.links ? page.markdown : (page.plain ??= unlinked(page.markdown));
    if (!before && here.goesOn) remember(cache, key, page, text.length > a.from + a.max_chars);
    const flags = a.revision ? ` revision="${a.revision}"` : "";
    return `${page.head}\n\n${cut(text, a.from, a.max_chars, "ask again", flags)}`;
  },
  crawl_site: crawled,
  inspect_site: (a, o, here) => autopsy(web(a.url), { signal: o.signal, private: here.private }),
  drill_site: async (a, o, here) =>
    drillText(await drill(web(a.url), { signal: o.signal, private: here.private, live: a.live === true }), 60),
  find_contacts: (a, o, here) => contacts(web(a.url), reach(o, here)),
  open_page: openedPage,
  use_page: usedPage,
  async query_source(a, o, here) {
    if (!here.sources?.includes(a.source)) throw new Error("Source not enabled");
    const { question, querySource } = await import("./sources.ts");
    const q = question(a.source, a.job, a.subject), key = JSON.stringify(q);
    if (a.from > 0) {
      const before = lastSource.get(here.sources);
      if (!before || before.key !== key || before.until < Date.now()) throw new Error("No matching continuation. No new request sent");
      return cut(before.text, a.from, here.letters, "continue with the same arguments");
    }
    const result = await querySource(q, { signal: o.signal }), text = JSON.stringify(result);
    if (text.length <= here.letters || !here.goesOn) return result;
    const owner = here.sources;
    clearTimeout(lastSource.get(owner)?.timer);
    const timer = setTimeout(() => lastSource.delete(owner), KEPT_MS).unref();
    lastSource.set(owner, { key, text, until: Date.now() + KEPT_MS, timer });
    return cut(text, 0, here.letters, "continue with the same arguments");
  },
};
const lastSource = new WeakMap<NonNullable<Here["sources"]>,
  { key: string; text: string; until: number; timer: ReturnType<typeof setTimeout> }>();
/** What was read last and has more to tell than fitted into one answer, for whoever asks for the next part of it. */
type Saved = { head: string; markdown: string; plain?: string; digest?: string; timer?: ReturnType<typeof setTimeout> };
const pages = new Map<string, Saved>(),
  clips = new Map<string, Saved>(),
  MOST_PAGES = 4,
  CLIP_CHARS = 250_000;
const pageKey = (here: Here, a: Args, url: string, edition = "") =>
  `${here.private} ${here.browser} ${!!a.sharp} ${!!a.foot} ${!!a.look} ${!!a.attachments} ${a.embed} ${edition} ${url}`;
/** A crawl may have more clipped pages than we can keep. Check the text before resuming a fresh reading. */
function revision(page: Saved, links: boolean): string {
  page.digest ??= createHash("sha256").update(page.head).update("\0").update(page.markdown).digest("hex").slice(0, 16);
  return (links ? "l" : "p") + page.digest;
}
/** A large crawl must not push ordinary reads out of memory. Keep at most a million extra characters. */
function remember(cache: Map<string, Saved>, key: string, page: Saved, more: boolean): void {
  forget(cache, key);
  if (!more || (cache === clips && page.head.length + page.markdown.length + (page.plain?.length ?? 0) > CLIP_CHARS)) return;
  if (cache.size >= MOST_PAGES) forget(cache, cache.keys().next().value!);
  page.timer = setTimeout(forget, KEPT_MS, cache, key).unref();
  cache.set(key, page);
}
function forget(cache: Map<string, Saved>, key: string): void {
  clearTimeout(cache.get(key)?.timer);
  cache.delete(key);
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
function cut(md: string, from: number, most: number, how: string, flags = ""): string {
  const inside = (at: number) => at > 0 && /[\udc00-\udfff]/.test(md[at] ?? "") && /[\ud800-\udbff]/.test(md[at - 1]);
  if (inside(from)) from--;
  let to = Math.min(md.length, from + most);
  if (inside(to)) to += to - 1 > from ? -1 : 1;
  const part = md.slice(from, to),
    left = md.length - to;
  if (from <= 0 && !left) return md || "(no text)";
  return `${part || "(nothing here: the text is shorter)"}${left > 0 ? `\n\n[${left} more letters: ${how} with from=${to}${flags}]` : ""}`;
}

/** A crawl that goes on while the agent reads what came first: kept under a word of its own until all of it is told, or nobody asked for ten minutes. */
type Run = {
  /** Each page as the agent gets it. */
  texts: string[];
  unread: number;
  told: number;
  max: number;
  at: string;
  over?: Pick<Crawl, "left" | "skipped" | "stopped">;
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
  const flags = `${a.links === false ? " links=false" : ""}${a.sharp ? " sharp=true" : ""}${a.foot ? " foot=true" : ""}${a.attachments ? " attachments=true" : ""}`;
  const run: Run = {
    texts: [],
    unread: 0,
    told: 0,
    max: a.max_pages,
    at: "",
    stop: new AbortController(),
    news() {},
    turn: Promise.resolve(),
    asking: 0,
  };
  walk(web(a.url), {
    ...reach(o, here),
    keepReaderMs: here.goesOn ? 15_000 : 0,
    max: a.max_pages,
    depth: a.depth,
    robots: a.robots,
    attachments: a.attachments,
    sharp: a.sharp,
    foot: a.foot,
    include: a.include,
    exclude: a.exclude,
    signal: run.stop.signal,
    onPage: (p) => {
      const page: Saved = { head: headOf(p), markdown: withAttachments(p) },
        head = `---\n${page.head}\n\n`,
        body = a.links === false ? (page.plain = unlinked(page.markdown)) : page.markdown,
        room = here.goesOn ? Math.max(1, here.letters - head.length - 256) : Infinity,
        most = Math.min(room, a.max_chars_per_page);
      let resume = flags;
      if (body.length > most) {
        const edition = revision(page, a.links !== false);
        resume += ` revision="${edition}"`;
        if (here.goesOn) remember(clips, pageKey(here, a, p.url, edition), page, true);
      }
      const text = head + cut(body, 0, most, "read_page", resume);
      run.texts.push(text);
      run.unread += text.length;
      run.at = p.url;
      run.news();
    },
  })
    .then(
      ({ left, skipped, stopped }) => void (run.over = { left, skipped, stopped }),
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
    full = () => here.goesOn && (late.aborted || run.unread >= here.letters);
  // time is up: the rest comes with the next question, or, where none can follow, the crawl ends with what it has
  const until = o.signal ? AbortSignal.any([late, o.signal]) : late;
  const wake = () => {
    if (!here.goesOn) run.stop.abort("there is no more time for one question");
    run.news();
  };
  until.addEventListener("abort", wake, { once: true });
  try {
    while (!run.over && !run.broke && !o.signal?.aborted && !full()) {
      o.tell?.(run.texts.length, run.max, run.at);
      await new Promise<void>((done) => (run.news = done));
    }
  } finally {
    until.removeEventListener("abort", wake);
  }
  if (o.signal?.aborted) {
    if (!word) run.stop.abort(); // nobody knows a word for it; one that has a word keeps what it has for the next question
    throw new Error("called off");
  }
  if (run.broke) throw run.broke;
  // as many pages as fit, one at the least
  for (
    let room = here.goesOn ? here.letters - 256 : Infinity;
    run.told < run.texts.length && (run.told === first || room >= run.texts[run.told].length);
    run.told++
  ) {
    room -= run.texts[run.told].length + 2; // blank line between pages
    run.unread -= run.texts[run.told].length;
  }
  const c = run.over,
    all = run.texts.length,
    part = run.texts.slice(first, run.told),
    last = c !== undefined && run.told === all;
  run.texts.fill("", first, run.told);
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

/** A page that an agent has in hand: open under a word of its own until nobody has asked for it for two minutes. (Several may be open, for agents that share this program.) */
type Held = {
  page: Hands;
  /** As the agent was last shown it. */ view: View;
  /** What the page asked for by itself. */ talk: Heard[];
  /** When the one who asks now wants an answer. */ until: number;
  close(): void;
  turn: Promise<void>;
  asking: number;
  forget?: ReturnType<typeof setTimeout>;
};
const held = new Map<string, Held>(),
  PAGES = 4,
  PAGE_MS = 120_000,
  SHOWN = 9_000;
const shown = (v: View, from: number): string => {
  const p = part(v, from, SHOWN);
  return `Lines ${p.first} to ${p.last} of ${v.lines.length}${p.last < v.lines.length ? ` (\`read ${p.last + 1}\` shows the next ones)` : ""}:\n${p.text || "(no text)"}`;
};
const headed = (word: string, v: View) => `page="${word}": ${brief(v.title || "(no title)", 200)}, ${brief(v.url, 500)}`;
/** Until the next question, or for good. */
function rested(h: Held): void {
  clearTimeout(h.forget);
  h.forget = setTimeout(h.close, PAGE_MS);
  (h.forget as { unref?: () => void }).unref?.();
}
async function openedPage(a: Args, o: Around, here: Here): Promise<string> {
  const first = webAddress(web(a.url)),
    word = crypto.randomUUID().slice(0, 8);
  let over!: () => void;
  const closed = new Promise<void>((done) => (over = done)),
    close = () => {
      clearTimeout(h.forget);
      held.delete(word);
      over();
    },
    h = { until: performance.now() + here.soonMs, close, turn: Promise.resolve(), asking: 0, talk: [] as Heard[] } as unknown as Held;
  await new Promise<void>((done, no) => {
    render(first, {
      private: here.private,
      timeoutMs: Math.min(25_000, here.soonMs),
      talk: h.talk,
      act: async (tab) => {
        h.page = await hands(tab, { sites: [first.hostname], left: () => h.until - performance.now() });
        h.view = await h.page.view();
        done();
        o.signal?.addEventListener("abort", close, { once: true }); // (nobody will ask for it)
        await closed;
      },
    })
      .then(() => no(new Error("closed")), no)
      .finally(close);
  });
  held.set(word, h);
  const old = held.size > PAGES ? [...held.values()].find((x) => !x.asking && x !== h) : undefined;
  old?.close();
  rested(h);
  return `${headed(word, h.view)}\n${shown(h.view, 1)}`;
}
async function usedPage(a: Args, o: Around, here: Here): Promise<string> {
  const word = /[0-9a-f]{8}/.exec(a.page)?.[0] ?? "", // (some write it with what stood around it)
    h = held.get(word);
  if (!h) throw new Error("this `page` is not open any more: call open_page again");
  clearTimeout(h.forget);
  const before = h.turn;
  let through!: () => void;
  h.turn = new Promise((done) => (through = done));
  h.asking++;
  try {
    await before;
    h.until = performance.now() + here.soonMs;
    return await done(h, word, a.steps, o);
  } catch (e) {
    if (!o.signal?.aborted) h.close(); // (it crashed, or its browser did)
    throw e;
  } finally {
    h.asking--;
    through();
    // (the one that was asked for longest ago stands first)
    if (held.delete(word)) {
      held.set(word, h);
      rested(h);
    }
  }
}
/** Up to five steps, and what an agent that knows the page as it was needs to be told of it now. */
async function done(h: Held, word: string, steps: string[], o: Around): Promise<string> {
  const was = h.view,
    talked = h.talk.length,
    told: string[] = [];
  let all: string | undefined;
  for (const raw of steps.slice(0, 5)) {
    if (o.signal?.aborted) throw new Error("called off");
    const s = stepOf(raw);
    if (!s) {
      told.push(`\`${brief(raw, 100)}\` is no step: the rest was not done`);
      break;
    }
    if (s.do === "read") all = shown(h.view, s.on ?? 1);
    else if (s.do === "find") told.push(`Found:\n${foundIn(h.view, s.text).found}`);
    else if (s.do === "rows") told.push(rowsIn(h.view, s));
    else {
      if (h.until - performance.now() < 5_000) {
        told.push(`there was no time left for \`${brief(raw, 100)}\`: ask again`);
        break;
      }
      const { ok, said } = await h.page.step(s, was),
        next = await h.page.view(),
        other = next.doc !== h.view.doc;
      h.view = next;
      all = undefined;
      told.push(`- ${ok ? "" : "NOT DONE: "}${said}`);
      if (!ok || other) break;
    }
  }
  if (steps.length > 5) told.push("(five steps at the most in one go: the others were not done)");
  const now = h.view,
    same = new Set(now.lines),
    had = new Set(was.lines),
    fresh = now.lines.flatMap((l, i) => (had.has(l) ? [] : [i])),
    gone = was.lines.filter((l) => !same.has(l)).length;
  const news = () => {
    if (now.doc !== was.doc) return shown(now, 1);
    if (!fresh.length) return gone ? `${gone} lines are gone from the page, nothing new is on it.` : "";
    const lines: string[] = [];
    for (let n = 0; lines.length < fresh.length && (n += now.lines[fresh[lines.length]].length + 1) <= SHOWN; )
      lines.push(now.lines[fresh[lines.length]]);
    const more = fresh.length - lines.length;
    return `New on the page, from line ${fresh[0] + 1} on${gone ? ` (${gone} lines are gone)` : ""}:\n${lines.join("\n")}${more ? `\n(and ${more} more: \`read ${fresh[lines.length] + 1}\`)` : ""}`;
  };
  const doors = h.talk
    .slice(talked)
    .filter((d) => d.kind === "data" && !d.page && d.status === 200 && /json/i.test(d.type))
    .slice(-3)
    .map((d) => `- ${d.method} ${brief(d.url, 300)}${d.gives ? `, gives ${brief(d.gives, 300)}` : ""}`);
  return [
    told.join("\n"),
    all ?? news(),
    doors.length ? `For this the page asked for data at:\n${doors.join("\n")}` : "",
    `[${headed(word, now)}: ${now.lines.length} lines]`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** The agent is gone, and may not wait for this program to end: crawls that went on by themselves, pages it had open, the browser, open lines. */
export async function end(): Promise<void> {
  releaseReader();
  for (const cache of [pages, clips]) for (const key of cache.keys()) forget(cache, key);
  for (const word of [...runs.keys()]) drop(word);
  for (const h of held.values()) h.close();
  await closeChrome(true);
  closeConnections();
}
