// A whole website, page by page, from its sitemap and links. Slow down when the site asks for it.
import { crew, pdfAside } from "./crew.ts";
import { decode, get, Problem, webAddress } from "./net.ts";
import { read, type ReadOptions, type Result } from "./read.ts";
import { delayOf, listed, mayRead, parseRobots, type Robots } from "./robots.ts";
import { NAME } from "./version.ts";

export type CrawlOptions = Omit<ReadOptions, "headers" | "see" | "pdf" | "heard" | "embed"> & {
  /** How many pages at most (200). */
  max?: number;
  /** How many links away from the first page (3). */
  depth?: number;
  /** Only addresses whose path holds one of these; none whose path holds one of those. */
  include?: string[];
  exclude?: string[];
  /** How many requests at once at the most (16). It begins with eight; one more goes with every answer that comes as quickly as the first ones did, and fewer when the site gets slow. */
  atOnce?: number;
  /** Follow robots.txt rules and delays (default false). Root crawls can still use sitemap hints. */
  robots?: boolean;
  /** Milliseconds between requests (0). With robots enabled, a longer crawl delay takes precedence. */
  delayMs?: number;
  /** Called with every page as it comes. */
  onPage?: (page: Result, count: number) => void;
};
export type Crawl = {
  pages: Result[];
  /** Addresses that were not read, and why. */ skipped: { url: string; why: string }[];
  /** Why it ended before its time. */ stopped?: string;
  /** With as many pages as were asked for: how many more addresses were known by then. */ left?: number;
};

const FILES = /\.(?:jpe?g|png|gif|webp|avif|svg|ico|zip|gz|mp4|webm|mp3|mov|avi|woff2?|ttf|css|js|xml|json|rss|atom)$/i;
/** A pause, over at once when all of it is called off. */
const sleep = (ms: number, off?: AbortSignal) =>
  new Promise<void>((done) => {
    const over = () => {
        clearTimeout(t);
        off?.removeEventListener("abort", over);
        done();
      },
      t = setTimeout(over, off?.aborted ? 0 : ms);
    off?.addEventListener("abort", over);
  });
const bare = (host: string) => host.replace(/^www\./, "");
/** One address for one page: without its fragment, campaign marks and closing slash. */
export function clean(url: string): string {
  return cleaned(new URL(url));
}

function cleaned(u: URL): string {
  if (!u.search) {
    const hash = u.href.indexOf("#"),
      path = hash < 0 ? u.href : u.href.slice(0, hash);
    return path.replace(/\?$/, "").replace(/\/$/, "");
  }
  const keep = [...u.searchParams].filter(([k]) => !/^(?:utm_|fbclid$|gclid$|msclkid$|mc_|ref$)/i.test(k));
  u.hash = "";
  u.search = keep.length ? String(new URLSearchParams(keep)) : "";
  return u.href.replace(/\/$/, "");
}

async function robotsOf(origin: string, o: ReadOptions): Promise<Robots> {
  try {
    const r = await get(`${origin}/robots.txt`, { timeoutMs: 8000, maxBytes: 600_000, private: o.private, signal: o.signal });
    if (r.status >= 500) return { groups: [], sitemaps: [], closed: true };
    return r.status === 200 && !/html/i.test(r.type) ? parseRobots(decode(r.body, r.type)) : parseRobots("");
  } catch {
    return parseRobots("");
  }
}
/** The addresses in a site's sitemaps; an index of them is followed one level down, 25 files at most. */
export async function sitemap(origin: string, named: string[] | undefined, most: number, o: ReadOptions = {}): Promise<string[]> {
  const files: string[] = [],
    out = new Set<string>();
  const include = (file: string) => {
    if (files.length < 25 && !files.includes(file)) files.push(file);
  };
  // Give a late hint a chance when the ordinary maps had no addresses.
  const hints = named ? undefined : new AbortController();
  let locations: Promise<void> | undefined;
  if (hints) {
    const signal = o.signal ? AbortSignal.any([o.signal, hints.signal]) : hints.signal;
    locations = robotsOf(origin, { private: o.private, signal }).then(({ sitemaps }) => {
      if (!signal.aborted) for (const file of sitemaps) include(file);
    });
  }
  for (const file of named ?? []) include(file);
  include(`${origin}/sitemap.xml`);
  include(`${origin}/sitemap_index.xml`);
  const ask = (file: string) =>
    get(file, { timeoutMs: 12_000, private: o.private, signal: o.signal })
      .then((r) => (r.status === 200 ? listed(decode(r.body, r.type)) : null))
      .catch(() => null);
  for (let i = 0; i < files.length && out.size < most && !o.signal?.aborted; ) {
    const some = files.slice(i, i + 4);
    i += some.length;
    for (const list of await Promise.all(some.map(ask))) {
      if (o.signal?.aborted || out.size >= most) break;
      if (!list) continue;
      for (const at of list.urls) {
        if (list.index) {
          if (files.length === 25) break;
          include(at);
        } else {
          out.add(at);
          if (out.size >= most) break;
        }
      }
    }
    if (!out.size && i === files.length && !o.signal?.aborted) await locations;
  }
  hints?.abort();
  return [...out];
}

/**
 * How many requests may be on their way at once. `heard`: how long the site took to begin an answer. `much`: it has said that this was too much. (A page that its network
 * has not stored yet takes several times as long as the others, and that is no sign of a tired site: only four times as long for most of twelve answers is one.)
 */
export function pace(most: number) {
  const least = Math.min(4, most);
  let room = Math.min(8, most),
    usual = Infinity;
  const late: number[] = [];
  return {
    get room() {
      return Math.floor(room);
    },
    heard(ms: number) {
      if (late.push(ms) > 12) late.shift();
      if (late.length < 4) return;
      const sorted = late.toSorted((a, b) => a - b),
        middle = sorted[sorted.length >> 1];
      usual = Math.min(usual, middle);
      if (middle <= usual * 2 + 50) room = Math.min(most, room + 1);
      else if (sorted.length === 12 && sorted[5] > usual * 4 + 200) {
        // Seven slow answers out of twelve. A 429 or 503 may already have put us below the usual floor.
        room = Math.min(room, Math.max(least, room * 0.7));
        late.length = 0; // what was asked before says nothing about the new number
      }
    },
    much() {
      room = Math.max(1, room / 2);
      late.length = 0;
    },
  };
}

export async function crawl(start: string, o: CrawlOptions = {}): Promise<Crawl> {
  const pages: Result[] = [],
    { count, ...summary } = await walk(start, {
      ...o,
      onPage(page, n) {
        pages.push(page);
        o.onPage?.(page, n);
      },
    });
  return { pages, ...summary };
}

type Summary = Omit<Crawl, "pages"> & { count: number };
/** Files and agents take one page at a time. Keep its text for exact duplicate detection. */
export async function walk(start: string, o: CrawlOptions & { keepReaderMs?: number }): Promise<Summary> {
  const first = webAddress(start),
    max = o.max ?? 200,
    deep = o.depth ?? 3,
    out: Summary = { count: 0, skipped: [] };
  const off = () => void (out.stopped ??= typeof o.signal?.reason === "string" ? o.signal.reason : "it was called off");
  if (o.signal?.aborted) return (off(), out);
  let robots = o.robots ? await robotsOf(first.origin, o) : undefined,
    site = bare(first.hostname);
  if (o.signal?.aborted) return (off(), out);
  if (robots?.closed) return { ...out, stopped: "its robots.txt could not be served, and that means: not now" };
  const wait = Math.max(o.delayMs ?? 0, robots ? Math.min(delayOf(robots, NAME), 30) * 1000 : 0),
    seen = new Set<string>(),
    known = new Set<string>(),
    texts = new Set<string>(),
    byFiles = new Map<string, Set<string>>(),
    speed = pace(Math.max(1, o.atOnce ?? 16));
  const wanted = (u: URL, attachment: boolean) =>
    bare(u.hostname) === site &&
    (!FILES.test(u.pathname) || (attachment && /\.(?:jpe?g|png|gif|webp)$/i.test(u.pathname))) &&
    (!o.include?.length || o.include.some((x) => u.pathname.includes(x))) &&
    !o.exclude?.some((x) => u.pathname.includes(x));
  const line: { url: string; depth: number }[] = [];
  let root = first.origin,
    copies = 0,
    next = 0,
    asked = 0,
    paused = 0,
    mapped = Promise.resolve();
  const add = (url: string, depth: number, always = false, attachment = false) => {
    if (seen.size > 20_000) return;
    const u = URL.parse(url);
    if (!u || !/^https?:$/.test(u.protocol) || (!always && !wanted(u, attachment))) return;
    const href = u.href,
      path = robots ? u.pathname + u.search : "",
      c = cleaned(u);
    if (seen.has(c)) return;
    seen.add(c);
    if (robots && !mayRead(robots, NAME, path)) out.skipped.push({ url: c, why: "robots.txt says no" });
    else line.push({ url: href, depth });
  };
  add(first.href, 0, true);
  if (!line.length) return { ...out, stopped: "robots.txt does not allow this page" };
  o.signal?.addEventListener("abort", off, { once: true });
  const hands = crew(),
    maps = new AbortController();

  const pause = (ms = 15_000) => {
    if (paused < Date.now()) speed.much(); // replies already on the way can ask for the same pause
    paused = Math.max(paused, Date.now() + Math.min(ms, 60_000));
  };
  /** `come`: told when the site has answered and is waited for no more. */
  const one = async ({ url, depth }: { url: string; depth: number }, come: () => void) => {
    let page: Result | undefined;
    for (let again = 0; !page && !out.stopped; again++) {
      const at = Math.max(Date.now(), next, paused);
      next = at + wait;
      if (at > Date.now()) await sleep(at - Date.now(), o.signal);
      if (out.stopped) return;
      if (paused > Date.now()) {
        again--;
        continue;
      } // somebody was told to wait meanwhile
      try {
        page = await read(url, {
          browser: o.browser,
          embed: false,
          attachments: o.attachments,
          timeoutMs: o.timeoutMs,
          private: o.private,
          foot: o.foot,
          sharp: o.sharp,
          signal: o.signal,
          pdf: pdfAside,
          see: (...a) => (come(), hands.see(...a)),
          heard: speed.heard,
        });
        if (page.limited) pause(page.limited.waitMs);
      } catch (e) {
        const p = e as Problem;
        if (out.stopped) return; // it was on its way when all of it ended
        if (p.status !== 429 && p.status !== 503) return void out.skipped.push({ url, why: p.message });
        if (again) {
          out.skipped.push({ url, why: p.message });
          out.stopped = `the site asks for fewer requests (HTTP ${p.status})`;
          maps.abort();
          return;
        }
        pause(p.waitMs);
      }
    }
    if (!page || o.signal?.aborted || out.count >= max) return;
    const to = page.url !== url ? clean(page.url) : undefined;
    if (to !== undefined && to !== clean(url)) {
      const final = new URL(page.url),
        host = bare(final.hostname);
      if (seen.has(to)) return;
      seen.add(to);
      if (host !== site) {
        if (depth) return void out.skipped.push({ url, why: "leads to another site" });
        site = host; // the first address only leads there: that is the site
        if (robots) {
          robots = await robotsOf(final.origin, o);
          if (o.signal?.aborted) return;
          if (!mayRead(robots, NAME, final.pathname + final.search)) {
            out.stopped = "robots.txt does not allow this page";
            return;
          }
        }
      }
    }
    // Requested files are part of the answer. Two feeds can have the same text and different recordings.
    let matches = texts;
    if (page.attachments?.length || page.attachmentNote) {
      const files = JSON.stringify([page.attachments, page.attachmentNote]);
      matches = byFiles.get(files) ?? new Set<string>();
      byFiles.set(files, matches);
    }
    // Two copies of an article can have different links in their menus.
    if (page.markdown && matches.has(page.markdown)) {
      // A calendar may have endless copies. Stop expanding them, keeping other work in the queue.
      const limit = ++copies >= max && depth < deep;
      out.skipped.push({ url, why: limit ? "duplicate page, limit for following copies reached" : "the same text as another page" });
      if (limit) return;
    } else {
      // A browser can use the fragment to choose the view.
      if (depth && page.via === "plain") {
        const hash = page.url.indexOf("#");
        if (hash >= 0) page.url = page.url.slice(0, hash);
      }
      matches.add(page.markdown);
      if (!depth) root = new URL(page.url).origin;
      if (++out.count >= max) maps.abort();
      o.onPage?.(page, out.count);
    }
    if (depth < deep) {
      if (depth) await mapped; // (what the site lists itself comes before what is found two links away)
      for (const { url: to } of page.links) {
        if (seen.size > 20_000) break;
        const hash = to.indexOf("#"),
          key = hash < 0 ? to : to.slice(0, hash);
        if (known.has(key)) continue;
        if (known.size < 20_000) known.add(key);
        add(to, depth + 1);
      }
      // A feed links to articles above. Its enclosures may be entire audio or video files.
      if (page.kind !== "document" && page.attachments)
        for (const file of page.attachments) add(file.url, depth + 1, false, true);
    }
  };

  try {
    await one(line[asked++], () => {});
    let mapping = deep > 0 && first.pathname === "/" && out.count > 0 && out.count < max && !out.stopped;
    if (mapping) {
      if (paused > Date.now()) await sleep(paused - Date.now(), o.signal);
      if (out.stopped) return out;
      const signal = o.signal ? AbortSignal.any([o.signal, maps.signal]) : maps.signal;
      mapped = sitemap(root, robots?.sitemaps, max * 3, { private: o.private, signal }).then((urls) => {
        if (signal.aborted) return;
        for (const url of urls) add(url, 1);
      });
    }
    // Every answer makes room for the next question: one, two when the site is quick, none when it got slow. A page that has come is no burden for the site while it is read here,
    // but no more than six wait for that.
    await new Promise<void>((done, no) => {
      let busy = 0,
        open = 0;
      const go = () => {
        while (!out.stopped && busy < speed.room && open < speed.room + 6 && asked < line.length && out.count + open < max) {
          let waits = true;
          const come = () => {
            if (waits) {
              waits = false;
              busy--;
              go();
            }
          };
          busy++;
          open++;
          one(line[asked++], come).then(() => {
            open--;
            if (waits) {
              waits = false;
              busy--;
            }
            go();
          }, no);
        }
        if (!open && (!mapping || out.stopped)) done();
      };
      mapped.then(() => {
        mapping = false;
        go();
      }, no);
      go();
    });
  } finally {
    maps.abort();
    hands.close(o.signal?.aborted ? 0 : o.keepReaderMs);
    o.signal?.removeEventListener("abort", off); // what is over cannot be called off any more
  }
  if (!out.stopped && out.count >= max && asked < line.length) out.left = line.length - asked;
  return out;
}
