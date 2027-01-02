// One address or file in, its text out: a web page, a PDF, an Office file or a picture, by a plain request first and through the browser on this computer only when that gives nothing.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { addFiles } from "./attachments.ts";
import { findChrome, render } from "./chrome.ts";
import { pdfAside, pictureAside, places, type Looking } from "./crew.ts";
import { isPicture } from "./eyes.ts";
import { readFeed } from "./feed.ts";
import { decode, get, isUtf8, Problem, waitOf, webAddress, type Got } from "./net.ts";
import { documentKind, readOffice, type OfficeKind } from "./office.ts";
import { readPage, type Page, type PageOptions } from "./page.ts";
import { isPdf, type Pdf } from "./pdf.ts";
import { checkPost, checkText, postAt, previewOf } from "./post.ts";
import { seen, type Seen } from "./seen.ts";

export type ReadOptions = {
  /** auto: only for pages that are empty without their scripts, and once for a page that turned the plain request away. */
  browser?: "auto" | "never" | "always";
  /** True requests a public X or Reddit post preview directly. False disables automatic previews of empty X pages. */
  embed?: boolean;
  /** How long all of it may take (20,000). */
  timeoutMs?: number;
  /** Also read addresses inside a private network. */
  private?: boolean;
  headers?: Record<string, string>;
  /** Hand over the page's HTML as well. */
  html?: boolean;
  /** List files. Crawls follow page attachments and only list feed enclosures. */
  attachments?: boolean;
  /** Also what stands only in the page's head and foot: hours, phone, mail, address. */
  foot?: boolean;
  /** Less clutter: goes over the content once more with a small model taught on pages marked by hand. */
  sharp?: boolean;
  /** Who looks at the page: this thread, unless a crawl brings others. */
  see?: (html: string | Uint8Array, url: string, status: number, o: PageOptions) => Seen | Promise<Seen>;
  /** The same for a PDF: a long one takes seconds, in which this thread hears nobody. */
  pdf?: (file: Uint8Array, ms: number, o: Looking) => Promise<Pdf>;
  /** Told how many milliseconds the site took to begin its answer. */
  heard?: (ms: number) => void;
  /** Calls it off: nothing more is asked. */
  signal?: AbortSignal;
  /** A page of a PDF that is a picture takes a second or two, one full of small print more. Told before the first of them and after each: how many are read, and of how many. */
  onLook?: (done: number, of: number) => void;
  /** Of a PDF also what is written in the pictures among its text, a table that somebody put in as a picture for one, and every scan anew, for the letters that lie under it may be bad. A second or more for each. */
  look?: boolean;
  /** How long such pages are looked at, when that is longer than what is left of `timeoutMs`. (A file on this computer gets two minutes when no time is given at all.) */
  lookMs?: number;
};
export type Result = Omit<Page, "kind"> & {
  /** pdf; document: Word, Excel, PowerPoint, OpenDocument, RTF, a book, a table as text; picture: what is written on a photograph or a scan. */
  kind: Page["kind"] | "pdf" | "document" | "picture";
  status: number;
  /** plain: a single request · browser: the page ran in Chrome · file: from disk · embed: a public preview with limits in notes */
  via: "plain" | "browser" | "file" | "embed";
  ms: number;
  /** Of a PDF: how many pages it has. */
  pages?: number;
  /** What a reader has to know: the text was cut, pages were read off their pictures, the site turned us away. */
  notes: string[];
  /** The plain page has text, but the browser was asked to slow down. */
  limited?: { status: 429 | 503; waitMs?: number };
  html?: string;
};

// Each new browser context has processes of its own. Plain requests can keep going while a visit waits.
const visits = places(20);
/** What can only be a file: it begins like a path, or it is a name without a folder that ends like one. */
const A_PATH =
  /^(?:~?[\\/]|\.{1,2}[\\/]|[a-z]:[\\/])|^[^\\/:]+\.(?:x?html?|pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|epub|csv|tsv|rss|atom|xml|jpe?g|png|gif|webp|bmp|tiff?)$/i;
/** Reads an address, or a file on this computer. Throws a `Problem` when there is nothing to read. */
export async function read(target: string, o: ReadOptions = {}): Promise<Result> {
  const t0 = performance.now(),
    took = () => Math.round(performance.now() - t0);
  if (!o.embed && !/^https?:\/\//i.test(target) && existsSync(target)) {
    const body = readFileSync(target),
      url = pathToFileURL(resolve(target)).href;
    if (isPdf(body)) return { ...(await pdf(body, url, 200, false, o, o.timeoutMs)), via: "file", ms: took() };
    const what = documentKind(body, "", target);
    if (what) return { ...office(body, what, url, 200, false, o.attachments), via: "file", ms: took() };
    if (isPicture(body)) return { ...(await picture(body, url, 200, false, o, o.timeoutMs)), via: "file", ms: took() };
    // (a zero byte stands in no text, but for the kinds that say by their first two bytes that two make a letter)
    if (body.subarray(0, 4_096).includes(0) && !/^(?:fffe|feff)/.test(body.toString("hex", 0, 2)))
      throw new Problem("unreadable", "this file is neither a page nor a document of a kind that is known here");
    const text = decode(body, ""),
      as = readPage(text, url, o),
      own = as.meta.canonical ?? as.meta["og:url"] ?? "";
    // a saved page tells its own address: there its links start, and what the folders on this computer are called says nothing about it
    return {
      ...(/^https?:\/\//i.test(own) ? { ...readPage(text, own, o), url } : as),
      status: 200,
      via: "file",
      ms: took(),
      notes: [],
      ...(o.html && { html: text }),
    };
  }
  if (A_PATH.test(target)) throw new Problem("address", `there is no file ${target}`);
  const u = webAddress(target),
    post = postAt(u),
    way = o.browser ?? "auto",
    most = o.timeoutMs ?? 20_000,
    left = () => most - (performance.now() - t0);
  if (o.embed) {
    if (!post) throw new Problem("address", "a public preview needs an X or Reddit post URL");
    if (o.html || o.headers || way === "always") throw new Problem("address", "a public preview takes no HTML, custom headers or browser");
    return { ...(await previewOf(post, left(), o.signal)), ms: took() };
  }
  const chrome = way === "auto" && findChrome() !== undefined;
  let got: Got | undefined,
    s: Seen | undefined,
    html: string | Uint8Array = "",
    limited: Result["limited"],
    why: Problem | undefined,
    tried = "no browser was used";
  if (way !== "always") {
    try {
      got = await get(u, { ...o, timeoutMs: most, firstMs: chrome ? Math.min(8_000, most / 2) : undefined }); // some sites only ever answer a browser
      // A throttle applies even when the body is empty or has a file's content type.
      if (got.status === 429 || got.status === 503) {
        const wait = waitOf(got.headers);
        if (
          wait !== undefined ||
          !chrome ||
          !/html/i.test(got.type) ||
          (got.status === 429 && got.headers["x-vercel-mitigated"] !== "challenge")
        )
          throw refused(got.url, got.status, wait);
      }
      if (post) checkPost(post, got);
      if (isPdf(got.body)) return { ...(await pdf(got.body, got.url, got.status, got.cut, o, left())), via: "plain", ms: took() };
      const what = documentKind(got.body, got.type, new URL(got.url).pathname);
      if ((what === "rss" || what === "atom") && got.status >= 400) {
        if (got.status === 403 || got.status === 401) throw refused(got.url, got.status);
        throw new Problem(
          got.status === 404 || got.status === 410 ? "not-found" : "site-error",
          `${u.hostname} answers HTTP ${got.status}`,
          got.status,
        );
      }
      if (what) return { ...office(got.body, what, got.url, got.status, got.cut, o.attachments, got.type), via: "plain", ms: took() };
      if (isPicture(got.body)) return { ...(await picture(got.body, got.url, got.status, got.cut, o, left())), via: "plain", ms: took() };
      html = pageOf(got);
      s = await (o.see ?? seen)(html, got.url, got.status, o);
    } catch (e) {
      why = e as Problem;
      if (way === "never" || o.signal?.aborted || !["connection", "time"].includes(why.code)) throw e;
    }
  }
  // A short post can be the whole text. Only a genuinely empty X page calls for its preview.
  if (post?.site === "X" && s?.empty && !s.wall && s.letters === 0 && !got?.cut && o.embed !== false && !o.html && !o.headers)
    return { ...(await previewOf(post, left(), o.signal)), ms: took() };
  const enough = post && s && (s.wall || s.letters > 0);
  if (way === "always" || (chrome && !enough && (!s || s.wall || s.empty) && left() > 2_000)) {
    const clock = visits.free() ? undefined : AbortSignal.timeout(Math.max(0, Math.ceil(left()))),
      wait = clock && o.signal ? AbortSignal.any([clock, o.signal]) : clock;
    let r;
    try {
      r = await visits(() => render(got ? new URL(got.url) : u, { ...o, timeoutMs: left() }), wait);
    } catch (e) {
      if (o.signal?.aborted) throw new Problem("unreadable", "the browser read was called off");
      if (clock?.aborted && e === clock.reason) e = new Problem("time", "there was no time left to open the page in the browser");
      if (e instanceof Problem && (e.code === "private" || (e.code === "connection" && !got))) throw e;
      if (!s) throw why ?? e;
      tried = `the browser could not show them: ${(e as Error).message}`;
    }
    if (r) {
      if (post) checkPost(post, r);
      const shown = seen(r.html, r.url, r.status, o),
        issue = pageIssue(r.url, r.status, shown, r.waitMs);
      if (issue) {
        if (!s?.letters || s.wall) throw issue;
        if (r.status === 429 || r.status === 503) limited = { status: r.status, waitMs: r.waitMs };
        tried = `the browser could not show them: ${issue.message}`;
      } else if (
        !s ||
        s.wall ||
        shown.letters > s.letters ||
        (!s.letters && shown.page.attachments?.length && !s.page.attachments?.length)
      ) {
        if (post && !o.html) checkText(post, shown.page, r.html);
        const notes = r.status >= 400 ? [`the site answers HTTP ${r.status} and shows this page`] : [];
        return { ...shown.page, status: r.status, via: "browser", ms: took(), notes, ...(o.html && { html: r.html }) };
      } else {
        if (shown.page.attachments?.length && r.url === s.page.url) addFiles(s.page, shown.page);
        tried = "the browser showed no more of it";
      }
    }
  }
  if (!got || !s) throw why ?? new Problem("unreadable", `${u.hostname} gave nothing to read`);
  const issue = pageIssue(got.url, got.status, s, got.status >= 400 ? waitOf(got.headers) : undefined);
  if (issue) throw issue;
  if (post && !o.html) checkText(post, s.page, html);
  const notes = [
    ...(got.status >= 400 ? [`the site answers HTTP ${got.status} and shows this page`] : []),
    ...(got.cut ? ["the page is larger than 25 MB and was cut"] : []),
    ...(s.empty && !(post && s.letters > 0) ? [`most of this page is made by its scripts, and ${tried}`] : []),
  ];
  return {
    ...s.page,
    status: got.status,
    via: "plain",
    ms: took(),
    notes,
    ...(limited && { limited }),
    ...(o.html && { html: typeof html === "string" ? html : decode(html, got.type) }),
  };
}

/** What came back: HTML in UTF-8 as its bytes, for the engine reads those and no letter has to be turned over on the way; in other letters as text; anything else in a page of its own. */
function pageOf(got: Got): string | Uint8Array {
  const html = /html|xml/i.test(got.type);
  if (html && isUtf8(got.body, got.type)) return got.body;
  const text = decode(got.body, got.type);
  if (html || /^\s*(?:<!doctype|<html|<\?xml|<!--)/i.test(text.slice(0, 200))) return text;
  if (/^(?:text\/|application\/(?:json|javascript|x-ndjson|yaml))/i.test(got.type) || !got.type)
    return `<title>${got.url.replace(/[<>&]/g, "")}</title><pre>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>`;
  throw new Problem("unreadable", `this is neither a page nor a document (${got.type.slice(0, 60)})`);
}

function refused(url: string, status: number, waitMs?: number): Problem {
  const pause = waitMs ? `, retry after ${Math.ceil(waitMs / 1000)} s` : "";
  return new Problem("refused", `${new URL(url).hostname} turned this reader away (HTTP ${status})${pause}`, status, waitMs);
}

function pageIssue(url: string, status: number, s: Seen, waitMs?: number): Problem | undefined {
  if (s.wall) return refused(url, status, waitMs);
  if (status >= 400 && s.letters < 200)
    return new Problem(
      status === 404 || status === 410 ? "not-found" : "site-error",
      `${new URL(url).hostname} answers HTTP ${status}`,
      status,
    );
}

async function pdf(
  body: Uint8Array,
  url: string,
  status: number,
  cut: boolean,
  o: ReadOptions,
  ms?: number,
): Promise<Omit<Result, "via" | "ms">> {
  let got;
  try {
    got = await (o.pdf ?? pdfHere)(body, ms ?? Infinity, o);
  } catch (e) {
    throw new Problem("unreadable", `this PDF cannot be read: ${(e as Error).message}`);
  }
  const notes = [
    ...(cut ? ["the file is larger than 25 MB and was cut"] : []),
    ...(got.read < got.pages ? [`only ${got.read} of ${got.pages} pages were read`] : []),
    ...(got.seen
      ? [
          `${got.seen} of ${got.pages} pages ${got.seen === 1 ? "is a picture and was" : "are pictures and were"} read off it${took(got)}, ${MAY_BE_WRONG}`,
        ]
      : []),
    ...(got.pictures
      ? [
          `${got.pictures} ${got.pictures === 1 ? "picture among its text was" : "pictures among its text were"} read as well${took(got)}, ${MAY_BE_WRONG}`,
        ]
      : []),
    ...(got.unseen
      ? [
          `${got.unseen} ${got.unseen === 1 ? "page that may be a picture was" : "pages that may be pictures were"} not looked at in time: more time reads more of them (--timeout, lookMs)`,
        ]
      : []),
    ...(got.text || got.unseen ? [] : ["this PDF holds no letters, and no print was found on its pictures"]),
  ];
  return { ...bare(url, got.text, status, notes), kind: "pdf", pages: got.pages };
}
/** The letters of a PDF are read on this thread, its pictures on others. */
const pdfHere = (file: Uint8Array, ms: number, o: Looking) => pdfAside(file, ms, o, true);
const took = ({ lookedMs = 0 }: Pdf) => `, in ${(lookedMs / 1000).toFixed(1)} s`;
const MAY_BE_WRONG = "so a letter or a figure here and there may be wrong";
async function picture(
  body: Uint8Array,
  url: string,
  status: number,
  cut: boolean,
  o: ReadOptions,
  ms = Infinity,
): Promise<Omit<Result, "via" | "ms">> {
  try {
    if (cut) throw new Error("it is larger than 25 MB");
    const { text, pages, late } = await pictureAside(body, ms, o),
      notes = [text ? `this was read off a picture, ${MAY_BE_WRONG}` : "no print was found on this picture"];
    if (late) notes.push(`the time was over after ${pages} ${pages === 1 ? "page" : "pages"}, the rest of them is missing`);
    return { ...bare(url, text, status, notes), kind: "picture", ...(pages > 1 && { pages }) };
  } catch (e) {
    throw new Problem("unreadable", `this picture cannot be read: ${(e as Error).message}`);
  }
}
/** What a file gives that has no title, no links and no data of its own. */
const bare = (url: string, markdown: string, status: number, notes: string[]) => ({
  url,
  title: decodeURIComponentSafe(new URL(url).pathname.split("/").at(-1) ?? ""),
  markdown,
  links: [],
  meta: {},
  data: [],
  status,
  notes,
});
const MOST_LETTERS = 4_000_000;
function office(
  body: Uint8Array,
  what: OfficeKind | "rss" | "atom",
  url: string,
  status: number,
  cut: boolean,
  attachments = false,
  type = "",
): Omit<Result, "via" | "ms"> {
  let got;
  try {
    if (cut && what !== "csv" && what !== "tsv") throw new Error("it is larger than 25 MB");
    if (what === "rss" || what === "atom") {
      const xml = isUtf8(body, type) ? body : new TextEncoder().encode(decode(body, type));
      return readFeed(xml, what, url, status, attachments);
    }
    got = readOffice(body, what);
  } catch (e) {
    throw new Problem("unreadable", `this document cannot be read: ${(e as Error).message}`);
  }
  const text = got.markdown;
  let keep = text.length;
  if (keep > MOST_LETTERS) {
    const line = text.lastIndexOf("\n", MOST_LETTERS);
    keep = line >= MOST_LETTERS - 4096 ? line : MOST_LETTERS;
    if (/[\ud800-\udbff]/.test(text[keep - 1])) keep--;
  }
  const long = keep < text.length,
    notes = [
      ...got.notes,
      ...(cut ? ["the file is larger than 25 MB and was cut"] : []),
      ...(long ? [`only the first ${keep.toLocaleString("en-US")} of ${text.length.toLocaleString("en-US")} letters are here`] : []),
      ...(got.markdown ? [] : ["this document holds no text"]),
    ];
  return {
    url,
    title: got.title || decodeURIComponentSafe(new URL(url).pathname.split("/").at(-1) ?? ""),
    markdown: text.slice(0, keep),
    links: [],
    meta: {},
    data: [],
    kind: "document",
    status,
    notes,
  };
}
const decodeURIComponentSafe = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
