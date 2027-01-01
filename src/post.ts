// A post's own public preview. Only a post address goes to its publisher, without query parameters or fragments.
import { select } from "./engine.ts";
import { get, Problem, waitOf, type Got } from "./net.ts";
import { readPage, type Page } from "./page.ts";
import type { Result } from "./read.ts";

type Post = { site: "X" | "Reddit"; id: string; url: string };

export function postAt(u: URL | null): Post | undefined {
  if (!u || u.port || u.username || u.password || (u.protocol !== "https:" && u.protocol !== "http:")) return;
  const host = u.hostname;
  if (host === "x.com" || host === "www.x.com" || host === "twitter.com" || host === "www.twitter.com") {
    const path = /^\/([a-z0-9_]{1,15}|i\/web)\/status\/(\d{1,20})\/?$/i.exec(u.pathname);
    if (path) return { site: "X", id: path[2], url: `https://x.com/${path[1]}/status/${path[2]}` };
  }
  if (host === "reddit.com" || host === "www.reddit.com") {
    const path = /^\/r\/\w+\/comments\/([a-z0-9]+)(?:\/[\w%-]+)?\/?$/i.exec(u.pathname);
    if (path) return { site: "Reddit", id: path[1], url: `https://www.reddit.com${u.pathname.replace(/\/?$/, "/")}` };
  }
}

function matches(post: Post, url: unknown): boolean {
  const found = typeof url === "string" && postAt(URL.parse(url));
  return !!found && found.site === post.site && found.id === post.id;
}

/** A login redirect, a missing post and a refusal are not previews. */
export function checkPost(post: Post, got: { url: string; status: number; headers?: Got["headers"]; waitMs?: number }, preview = false): void {
  const { status } = got;
  if (status === 404 || status === 410) throw new Problem("not-found", `no public ${post.site} post here (HTTP ${status})`, status);
  if (status !== 200) {
    const refused = [401, 403, 429, 451].includes(status);
    const hint = !preview && post.site === "Reddit" && status === 403
      ? ". The public preview can give the title, author and community (--embed or embed: true)"
      : "";
    throw new Problem(refused ? "refused" : "site-error", `${post.site} answers HTTP ${status}${hint}`, status,
      got.headers ? waitOf(got.headers) : got.waitMs);
  }
  if (!preview && !matches(post, got.url)) throw new Problem("unreadable", `${post.site} led away from this post`, status);
}

export function checkText(post: Post, page: Page, html: string | Uint8Array): void {
  if (!page.markdown.trim()) throw new Problem("unreadable", `${post.site} showed no public post text`, 200);
  if (page.markdown.length < 600 && /\b(?:log ?in|sign ?in)\b/i.test(page.title)) {
    const text = typeof html === "string" ? html : new TextDecoder().decode(html);
    const { form, article } = select(text, { form: "form input[type='password'] #", article: "article #" });
    if (form && !article) throw new Problem("refused", `${post.site} showed a sign-in form`, 200);
  }
}

export async function previewOf(post: Post, ms: number, signal?: AbortSignal): Promise<Omit<Result, "ms">> {
  if (ms <= 0) throw new Problem("time", "no time left to read the public preview");
  const x = post.site === "X",
    endpoint = new URL(x ? "https://publish.x.com/oembed" : "https://www.reddit.com/oembed");
  endpoint.searchParams.set("url", post.url);
  if (x) {
    endpoint.searchParams.set("omit_script", "true");
    endpoint.searchParams.set("dnt", "true");
  }
  const got = await get(endpoint, { signal, timeoutMs: Math.min(5_000, ms), maxBytes: 128_000 });
  checkPost(post, got, true);
  const missing = new Problem("unreadable", `${post.site} gave no usable public preview for this post`, got.status);
  if (got.cut || !/^application\/json\b/i.test(got.type) || new URL(got.url).origin !== endpoint.origin) throw missing;
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(got.body));
  } catch {
    throw missing;
  }
  if (data?.type !== "rich" || typeof data.html !== "string" || typeof data.author_name !== "string") throw missing;
  const quote = data.html.match(/^\s*<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/i)?.[0];
  if (!quote) throw missing;
  const page = readPage(quote, post.url);
  if (!page.markdown) throw missing;
  let note: string;
  if (x) {
    const { body, words } = select(quote, { body: "blockquote.twitter-tweet p", words: "blockquote.twitter-tweet p -a" });
    if (!["X", "Twitter"].includes(data.provider_name) || !matches(post, data.url) || !body?.trim()) throw missing;
    page.title = `X post by ${data.author_name}`;
    note = /(?:…|\.{3})$/.test(words?.trim() ?? "")
      ? "X public preview without replies. The post appears to be cut short"
      : "X public preview without replies. Long posts may be shortened";
  } else {
    const link = page.links[0];
    if (data.provider_name !== "reddit" || !link?.text || !matches(post, link.url)) throw missing;
    page.title = link.text;
    note = "Reddit public preview only. Title and attribution, without the post body or comments";
  }
  page.meta.author = data.author_name;
  return { ...page, status: got.status, via: "embed", notes: [note] };
}
