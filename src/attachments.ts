import { select } from "./engine.ts";
import type { Link, Page } from "./page.ts";

const document = /\.(?:pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|epub|csv|tsv)$/i,
  image = /\.(?:jpe?g|png|gif|webp|bmp|tiff?)$/i;
const most = 64;
const ask = {
  base: "base[href] @href",
  files: ["object[data],embed[src],iframe[src]", { data: "@data", src: "@src", type: "@type", name: "@title" }],
  pictures: [
    "main img, article img, figure img, [role=main] img",
    { src: "@src", lazy: "@data-src", alt: "@alt", width: "@width", height: "@height", role: "@role", hidden: "@aria-hidden" },
  ],
} as const;

/** Discover separately from reading. Only the crawl decides which of these addresses to follow. */
export function discover(html: string | Uint8Array, page: Page): void {
  const files: Link[] = (page.attachments = []),
    seen = new Set<string>();
  function add(raw: string | null, base: string, text: string | null, how: "link" | "file" | "pdf" | "picture") {
    if (!raw?.trim() || raw.length > 4096 || raw.startsWith("#")) return;
    const u = URL.parse(raw, base);
    if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password) return;
    if (how === "link" && !document.test(u.pathname) && !image.test(u.pathname)) return;
    if (how === "file" && !document.test(u.pathname)) return;
    if (how === "picture" && /\.(?:svg|avif|ico)$/i.test(u.pathname)) return;
    u.hash = "";
    if (seen.has(u.href)) return;
    if (files.length >= most) {
      page.attachmentNote = "only the first 64 attachments are listed";
      return;
    }
    seen.add(u.href);
    files.push({ url: u.href, text: (text || "").replace(/\s+/g, " ").trim().slice(0, 200) });
  }
  try {
    const { base, files, pictures } = select(html, ask),
      at = (base && URL.parse(base, page.url)?.href) || page.url;
    for (const f of files) add(f.data || f.src, at, f.name, f.type?.toLowerCase() === "application/pdf" ? "pdf" : "file");
    for (const f of pictures) {
      if (f.hidden === "true" || f.role === "presentation" || f.role === "none" || f.alt?.trim() === "") continue;
      if ([f.width, f.height].some((v) => v && parseFloat(v) < 24)) continue;
      add(f.lazy || f.src, at, f.alt, "picture");
    }
  } catch {
    page.attachmentNote = "could not inspect embedded files on this page";
  }
  for (const link of page.links) {
    if (files.length === most && page.attachmentNote) break;
    add(link.url, page.url, link.text, "link");
  }
}

/** Separate the source text and the addresses it refers to, also for a text-only client. */
export function withAttachments(page: Pick<Page, "markdown" | "attachments" | "attachmentNote">): string {
  if (!page.attachments?.length && !page.attachmentNote) return page.markdown;
  const lines = page.attachments?.map(({ url, text }) => `- [${(text || "File").replace(/[\\[\]]/g, "\\$&")}](${url.replaceAll("(", "%28").replaceAll(")", "%29")})`) ?? [];
  return [page.markdown, ["### Attachments found", ...lines, page.attachmentNote].filter(Boolean).join("\n")].filter(Boolean).join("\n\n");
}
