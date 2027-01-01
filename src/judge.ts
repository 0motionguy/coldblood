// Which blocks of a page are its content. The page engine leaves out what is clutter for sure and keeps the rest; this goes over that rest with a small model, taught on
// pages whose content people have marked by hand (engine/judge). It sees lengths, links, places and headings, never what is meant, and runs sealed like the other engines.
import { start, type Common } from "./engine.ts";
import type { Page } from "./page.ts";

type JudgeEngine = Common & {
  judge_traits(
    text: number,
    textBytes: number,
    title: number,
    titleBytes: number,
    facts: number,
    howMany: number,
    out: number,
    room: number,
  ): number;
  judge_keep(
    text: number,
    textBytes: number,
    title: number,
    titleBytes: number,
    facts: number,
    howMany: number,
    out: number,
    room: number,
  ): number;
};
const enc = new TextEncoder(),
  dec = new TextDecoder(),
  WORK = 2_000_000_000n,
  KEEP_BYTES = 64 * 1024 * 1024;
let live: JudgeEngine | undefined;

const KIND = (what: string) => new RegExp(`"@type":(?:\\[[^\\]]*)?"(?:News)?(?:${what})"`),
  ARTICLE = KIND("Article|BlogPosting|TechArticle|Report"),
  PRODUCT = KIND("Product|ProductGroup|Offer"),
  FIRM = KIND("Organization|Corporation"),
  CRUMBS = KIND("BreadcrumbList");
/** Whether the page's own data says that it is about one thing for sale. (An offer deeper down belongs to a menu, a list or a firm.) */
const sells = (data: unknown[]): boolean =>
  (data.flat() as any[])
    .flatMap((x) => [x, ...[x?.["@graph"] ?? []].flat(), x?.mainEntity])
    .some((x) => [x?.["@type"]].flat().some((t) => /^Product(?:Group)?$/.test(String(t))));
/** What a page says of itself where nobody sees it, and how large it is. The order of the first ten is the model's: a change there needs a new teaching. The last one decides whose prices stay. */
export function factsOf(page: Pick<Page, "url" | "meta" | "data">, letters: number): Float32Array {
  const ld = JSON.stringify(page.data),
    kind = page.meta["og:type"] ?? "",
    path = URL.parse(page.url)?.pathname ?? "/",
    told = (page.meta.description ?? page.meta["og:description"] ?? "").split(/\s+/).length;
  let long = 0;
  for (const m of ld.matchAll(/"(?:description|articleBody|text|reviewBody)":"((?:[^"\\]|\\.){20,})"/g)) long += m[1].length;
  return Float32Array.of(
    letters / 1000,
    told,
    long / 100,
    +ARTICLE.test(ld),
    +PRODUCT.test(ld),
    +FIRM.test(ld),
    +CRUMBS.test(ld),
    +/product/i.test(kind),
    +/\/(?:forum|t|threads?|topics?|community|questions|discussion|r)\//i.test(path),
    path.split("/").filter(Boolean).length,
    +sells(page.data),
  );
}

function ask<T>(
  what: "judge_traits" | "judge_keep",
  markdown: string,
  title: string,
  facts: Float32Array,
  floats: number,
  read: (n: number, bytes: Uint8Array) => T,
): T {
  try {
    const e = (live ??= start<JudgeEngine>("judge", 256 * 1024 * 1024, WORK)),
      text = enc.encode(markdown),
      head = enc.encode(title.slice(0, 500)),
      room = what === "judge_traits" ? floats * 4 : text.length + 16,
      all = room + facts.length * 4 + text.length + head.length + 16;
    e.work_left.value = WORK;
    const at = e.blood_alloc(all, 16) >>> 0;
    if (!at) throw new Error("out of memory");
    const out = at,
      f = at + Math.ceil(room / 4) * 4,
      t = f + facts.length * 4,
      h = t + text.length,
      b = e.memory.buffer;
    new Float32Array(b, f, facts.length).set(facts);
    new Uint8Array(b, t, text.length).set(text);
    new Uint8Array(b, h, head.length).set(head);
    const n = e[what](t, text.length, h, head.length, f, facts.length, out, floats || room) >>> 0;
    // The call may grow memory. Read the answer from the new buffer before freeing it.
    const answer = read(n, new Uint8Array(e.memory.buffer, out, room));
    e.blood_free(at, all);
    if (e.memory.buffer.byteLength > KEEP_BYTES) live = undefined;
    return answer;
  } catch (cause) {
    live = undefined;
    throw cause;
  }
}
/** For teaching: 70 numbers for each block, where it begins and ends in the text's bytes, and whether it holds a fact. */
export function traitsOf(markdown: string, title: string, facts: Float32Array, guess = 200): { rows: Float32Array; blocks: number } {
  const result = ask("judge_traits", markdown, title, facts, guess * 73, (n, bytes) =>
    n > guess ? n : { rows: new Float32Array(bytes.buffer, bytes.byteOffset, n * 73).slice(), blocks: n },
  );
  return typeof result === "number" ? traitsOf(markdown, title, facts, result) : result;
}
/** The blocks that are content, as Markdown. */
export function contentOf(markdown: string, title: string, facts: Float32Array): string {
  return ask("judge_keep", markdown, title, facts, 0, (n, bytes) => (n > bytes.byteLength ? markdown : dec.decode(bytes.subarray(0, n))));
}
