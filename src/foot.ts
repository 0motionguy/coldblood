// Addresses, phone numbers and opening hours often stand only at the head and foot of a page, and a reader that leaves out navigation loses them: on 17 of 40
// sites the hours or the phone stood nowhere else. The lines that carry one of them are kept; menus, slogans and the year are not.
import { compiled, pageTold, select, site } from "./engine.ts";

type Part = { at: number; inside: string; page?: string };
/**
 * The first <header> and the last <footer>, or what an older page names so in its second half: where its tag begins, and at most 120,000 characters of
 * what stands in it. And what stands between the end of the main part and the foot.
 */
function parts(html: string): Part[] {
  const find = (what: RegExp, from = 0) => {
    what.lastIndex = from;
    return what.exec(html)?.index ?? -1;
  };
  const cut = (at: number, end: RegExp) => {
    const open = at < 0 ? 0 : html.indexOf(">", at) + 1,
      to = find(end, open);
    return open ? [{ at, inside: html.slice(open, Math.min(to < 0 ? html.length : to, open + 120_000)) }] : [];
  };
  const named = () => {
    const name = find(
      /(?:id|class|role)=["'](?:[^"'<>]{0,60}\s)?(?:(?:site|page|main|global)[-_]?)?(?:footer|colophon|contentinfo)/gi,
      html.length >> 1,
    );
    return name < 0 ? name : html.lastIndexOf("<", name);
  };
  const feet = [...html.matchAll(/<footer[\s>]/gi)].map((m) => m.index);
  // A theme may write its foot in two or three, one right behind the other: the address in the first, the copyright line in the last
  let from = feet.length - 1;
  for (; from > 0 && feet.length - from < 3; from--) {
    const end = html.lastIndexOf("</footer", feet[from]);
    if (
      end < feet[from - 1] ||
      feet[from] - end > 400 ||
      html
        .slice(end, feet[from])
        .replace(/<!--[^]*?-->|<[^<>]*>/g, "")
        .trim()
    )
      break;
  }
  const foot = feet.length ? feet[from] : named();
  return [
    ...cut(find(/<header[\s>]/gi), /<\/header/gi),
    ...behindMain(html, foot),
    ...(feet.length ? feet.slice(from) : [foot]).flatMap((at) => cut(at, /<\/footer|<\/body/gi)),
  ];
}
/**
 * A page may have its hours or its address in a box of their own between the two. `page`: the page with a box of ours at that place, so that only what
 * stands around it can hide it, not the first of its neighbours.
 */
function behindMain(html: string, foot: number): Part[] {
  const main = [...html.matchAll(/<\/main\s*>/gi)].at(-1),
    at = main ? main.index + main[0].length : -1,
    to = foot < 0 ? html.search(/<\/body/i) : foot;
  return at < 0 || to < at + 20
    ? []
    : [{ at, inside: html.slice(at, Math.min(to, at + 120_000)), page: `${html.slice(0, at)}<div>${html.slice(at)}` }];
}
let mine: { OURS: string; own: string; SHUT: `${string}#`; REBORN: string } | undefined;
/** Our own mark and box: a page that knew the name could close the box, or carry the mark itself. (Drawn with the first page: an edge worker may not draw anything while it starts.) */
function ours() {
  const OURS = `x-${crypto.randomUUID().slice(0, 8)}`,
    own = `[data-${OURS}]`;
  return {
    OURS,
    own,
    /** What shows nothing of what stands in it, or only when asked. */
    SHUT: ("noscript,template,dialog:not([open]),canvas,audio,video,object,datalist,rp,select,progress,meter,svg,math,[popover]"
      .split(",")
      .map((s) => `${s} ${own}`)
      .join(",") + " #") as `${string}#`,
    /** Elements a browser opens anew in the next block when a page left them open, with what may hide them. */
    REBORN: "a,b,big,code,em,font,i,nobr,s,small,strike,strong,tt,u"
      .split(",")
      .flatMap((t) => ["hidden", "style", "class"].map((x) => `${own} ${t}[${x}]`))
      .join(","),
  };
}
const HIDES = { hidden: "@hidden", aria: "@aria-hidden", style: "@style", class: "@class" } as const;
/** All that stands in it, however long. */
const whole = (html: string, at: number): string => {
  const open = html.indexOf(">", at) + 1,
    end = /<\/(?:footer|header|body)/gi;
  end.lastIndex = open;
  return html.slice(open, end.exec(html)?.index);
};
/** The boxes around it with what may hide them, as tags; undefined when it stands in a comment, a template or the like and is no part of the page. */
function boxes(html: string, at: number): string | undefined {
  const name = /<[a-z][a-z0-9-]*/iy,
    { OURS, own, SHUT, REBORN } = (mine ??= ours());
  name.lastIndex = at;
  if (!name.test(html)) return undefined;
  const { around, off, reborn } = select(`${html.slice(0, name.lastIndex)} data-${OURS}${html.slice(name.lastIndex)}`, {
    around: [`*:has(${own}), ${own}`, HIDES],
    off: SHUT,
    reborn: [REBORN, HIDES],
  });
  if (!around.length || off) return undefined;
  const say = (n: string, v: string | null | undefined) => (v ? ` ${n}="${v.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"` : "");
  // (to the converter a name it does not know is a word in a line, and those it hides by all but `visibility`)
  const tag = (b: (typeof around)[number]) =>
    `<${OURS}${b.hidden === null && !/visibility\s*:\s*(?:hidden|collapse)/i.test(b.style ?? "") ? "" : " hidden"}${say("aria-hidden", b.aria)}${say("style", b.style)}${say("class", b.class)}>`;
  // what stands in the foot only because the page left it open before is one more box around it
  const its = new Map<string, number>();
  if (reborn.length)
    for (const b of select(`<footer data-${OURS}>${whole(html, at)}</footer>`, { reborn: [REBORN, HIDES] }).reborn)
      its.set(tag(b), (its.get(tag(b)) ?? 0) + 1);
  const back = reborn.map(tag).filter((t) => {
    const n = its.get(t) ?? 0;
    its.set(t, n - 1);
    return n <= 0;
  });
  return [...around.map(tag), ...new Set(back)].filter((b) => b !== `<${OURS}>`).join("");
}
/** Engine steps for one head or foot: about a twentieth of a second; what needs more was made to be slow. */
const LITTLE_WORK = 100_000_000n;
const BREAK = "\uE000",
  FILL = `<h1>x</h1><p>${"word ".repeat(60)}</p><p>${BREAK}</p>`;
/** Names by which the converter knows clutter: a box so called that also holds the menu goes as a whole, with the address in it. In here all is foot, and which lines stay is decided below. */
const CLUTTER = /foot(?:er)?|header|widget|sidebar|social|banner|copyright/gi;
const calm = (html: string) =>
  html.replace(/<[a-z][^<>]*>/gi, (tag) =>
    tag.replace(/(\s(?:class|id)=)("[^"]*"|'[^']*'|[^\s"'>]+)/gi, (_, name: string, value: string) => name + value.replace(CLUTTER, "x")),
  );
/** What stands there as Markdown, by the page's own converter: it leaves hidden words out and escapes what looks like markup. (Some words in front, so that it takes this for a page.) */
function markdown(inside: string, around = ""): string {
  const md = pageTold<{ markdown: string }>(`<body>${FILL}${calm(around)}<div>${calm(inside)}</div></body>`, "https://a.example/", {
      settled: true,
      rough: true,
      work: LITTLE_WORK,
    }).page.markdown,
    from = md.indexOf(BREAK);
  return from < 0 ? "" : md.slice(from + 1);
}
/** Its lines with hours, a phone, a mail address or a postcode that neither the page has nor what was told before: the sealed engine sorts them out (engine/site/foot.blood). */
const news = (md: string, text: string, told: string[]) =>
  md
    ? (site(
        (e, at, room, bytes, known, knownBytes) => e.site_foot(at, room, bytes, known, knownBytes),
        md,
        `${told.map((l) => `${l}\n`).join("")}\0${text}`,
      ) as string[])
    : [];

/** An article, by its date or its data block: the address at its foot is the publisher's. */
const isArticle = (p: AsRead) =>
  "article:published_time" in p.meta ||
  (p.data.flat() as any[])
    .flatMap((n) => [n, ...[n?.["@graph"] ?? []].flat()])
    .some((n) => /(?:Article|BlogPosting|Report|QAPage|DiscussionForumPosting)\b/.test(String(n?.["@type"])));

/** The lines at the head and foot of the page with hours, a phone, a mail or an address that the page as it was read does not have. None from an article, and none when anything goes wrong. */
type AsRead = { text: string; meta: Record<string, string>; data: unknown[] };
export function footLines(html: string, page: AsRead): string[] {
  compiled("site"); // (where nobody handed it over that is an error, and not a page without a foot)
  try {
    return isArticle(page) ? [] : missing(html, page.text);
  } catch {
    return []; // more than a page needs: it is complete without them, as before
  }
}
function missing(html: string, text: string): string[] {
  const out: string[] = [];
  for (const { at, inside, page = html } of parts(html)) {
    const found = news(markdown(inside), text, out);
    if (!found.length) continue;
    const around = boxes(page, at);
    if (around !== undefined) out.push(...(around ? news(markdown(inside, around), text, out) : found));
  }
  return out;
}
