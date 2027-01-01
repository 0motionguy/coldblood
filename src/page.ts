// HTML in, clean Markdown out. All of that is the work of the sealed engine (engine/page). What stands here is what only its host can do: an address that is written in an unusual way goes
// through the platform's own URL parser, and of a page that was made to break the engine at least the bare words come back.
import { LARGE_WORK, LEFT, OPEN, opened, pageTold, TooMuchWork, WORK } from "./engine.ts";
import { discover } from "./attachments.ts";
import { footLines } from "./foot.ts";
import { contentOf, factsOf } from "./judge.ts";
import { shown } from "./look.ts";

export type Link = { url: string; text: string };
export type Page = {
  url: string;
  title: string;
  /** The content as Markdown. */
  markdown: string;
  links: Link[];
  /** Discovered files only. Each actual read has a result of its own. */
  attachments?: Link[];
  attachmentNote?: string;
  /** What the page says about itself: description, og:image, canonical, language and so on. */
  meta: Record<string, string>;
  /** The page's own data blocks (JSON-LD). */
  data: unknown[];
  /** article: it has one main text · page: its whole body without menus · whole: menus as well, because there was next to nothing else · words: only its bare words, nothing better could be made of it */
  kind: "article" | "page" | "whole" | "words";
};

export function absolute(href: string, base: string): string | null {
  const u = URL.parse(href, base);
  return u && /^https?:$/.test(u.protocol) ? u.href : null;
}
/** Images out, links to their text; an escaped bracket belongs to the text. */
export const unlinked = (md: string): string =>
  md.replace(/!\[(?:\\.|[^[\]\\])*\]\((?:\\.|[^)[\\])*\)/g, "").replace(/(?<!\\)\[((?:\\.|[^[\]\\])*)\]\((?:\\.|[^)[\\])*\)/g, "$1");
/** The words of a Markdown text, without its marks. */
export const plain = (md: string): string =>
  unlinked(md)
    .replace(/[#*_`>|-]{1,3}/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export type PageOptions = {
  /** List linked files, embedded documents and pictures in the content. */
  attachments?: boolean;
  /** Also the lines of the page's head and foot with hours, a phone, a mail or an address that stand nowhere else, at the end of the Markdown. Costs about as much again as the page itself. */
  foot?: boolean;
  /** Less clutter: a small model, taught on pages marked by hand, goes over the content once more. For articles, guides and threads: of a long list it takes entries for clutter. Telephones, mail addresses, hours and prices stay. */
  sharp?: boolean;
};
/** Turns a page into Markdown: its text, or its UTF-8 as it came from the site, which is quicker. Never throws: when nothing better can be made of it, its bare words come back. */
export const readPage = (html: string | Uint8Array, own = "https://page.invalid/", o: PageOptions = {}): Page =>
  readCounted(html, own, o, false).page;
/** The same, and how many letters a person would read there, before the model went over it: whether a page is empty or a wall shows in that. */
export function readCounted(html: string | Uint8Array, own: string, o: PageOptions, counted = true): { page: Page; letters: number } {
  const url = URL.parse(own)?.href ?? own,
    large = html.length > 4_000_000;
  let page: Page,
    letters = -1,
    size = 0;
  const how = { counted, sized: !!o.sharp, attachments: !!o.attachments };
  try {
    ({ page, letters, size } = finished(html, url, how, large ? LARGE_WORK : WORK));
  } catch (e) {
    try {
      if (!(e instanceof TooMuchWork) || large) throw e;
      ({ page, letters, size } = finished(html, url, how, LARGE_WORK));
    } catch {
      page = words(html, url);
    }
  }
  const before = page.markdown;
  if (o.attachments) discover(page);
  page.url = own;
  if (o.sharp && page.kind !== "words" && page.kind !== "whole")
    try {
      page.markdown = contentOf(page.markdown, page.title, factsOf(page, size));
    } catch {
      /* the judge gave up on it: everything stays */
    }
  const foot =
    !o.foot || page.kind === "words" ? [] : footLines(open(html), { text: plain(page.markdown), meta: page.meta, data: page.data });
  if (foot.length) page.markdown = `${page.markdown}\n\n${foot.join("\n")}`.trim();
  return { page, letters: counted && letters < 0 ? plain(before).length : letters };
}
const textOf = (html: string | Uint8Array): string => (typeof html === "string" ? html : new TextDecoder().decode(html));
/** The page's text with its mail addresses and headlines put right, as the engine reads it. */
function open(html: string | Uint8Array): string {
  const text = textOf(html);
  try {
    return opened(text, OPEN.ALL);
  } catch {
    return text;
  }
}
const words = (html: string | Uint8Array, url: string): Page => {
  const { title, text } = shown(open(html));
  return { url, title, markdown: text, links: [], meta: {}, data: [], kind: "words" };
};

const withoutFragment = (url: string) => {
  const hash = url.indexOf("#");
  return hash < 0 ? url : url.slice(0, hash);
};

function finished(
  html: string | Uint8Array,
  url: string,
  how: { counted: boolean; sized: boolean; attachments: boolean },
  work: bigint,
): { page: Page; letters: number; size: number } {
  let { page, left, hidden, letters, size, base } = pageTold<Page>(html, url, { ...how, work });
  if (left & LEFT.BASE)
    ({ page, left, hidden, letters, size } = pageTold<Page>(html, absolute(base, url) ?? url, { ...how, settled: true, work }));
  const from = page.url; // where its links start: at its own address, or at the one it names in <base>
  if (left & LEFT.LINKS) {
    let seen = new Set<string>(),
      byPage = false;
    page.links = page.links.filter((l) => {
      const to = l.url[0] === "\0" ? absolute(l.url.slice(1), from) : l.url;
      if (!to) return false;
      // After a thousand distinct links, we only need to know which pages they lead to.
      if (!byPage && seen.size === 1000) {
        const pages = new Set<string>();
        for (const url of seen) pages.add(withoutFragment(url));
        seen = pages;
        byPage = true;
      }
      const key = byPage ? withoutFragment(to) : to;
      if (seen.has(key)) return false;
      seen.add(key);
      l.url = to;
      return true;
    });
  }
  if (left & LEFT.CANONICAL) page.meta.canonical = absolute(page.meta.canonical, from) ?? page.meta.canonical;
  if (left & LEFT.FEW) {
    // nothing but menu, head and foot, and that does not say much either: then what a person would see, unless the page hides it
    const seen = shown(open(html)).text;
    if (seen.length - hidden >= 50 && hidden < seen.length / 2)
      return { page: { ...page, markdown: seen, kind: "whole" }, letters: -1, size };
  }
  return { page, letters, size };
}
