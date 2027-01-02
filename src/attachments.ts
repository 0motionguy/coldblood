import type { Link, Page } from "./page.ts";

const document = /\.(?:pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|epub|csv|tsv)$/i,
  image = /\.(?:jpe?g|png|gif|webp|bmp|tiff?)$/i;
/** A PDF whose address has no ending, as at arXiv and many journals: /pdf/1706.03762, ?format=pdf, or a link that says "View PDF" or "Report (PDF, 2 MB)". */
const pdfAt = /^[^?#]*\/pdf(?:[/?#]|$)|[?&][\w-]+=pdf(?:[&#]|$)/,
  pdfSaid = /[([]\s*pdf\b|^(?:download|view|open|read|full[- ]?text)(?: the)? pdf$/i;
const most = 64;
type Embedded = ["picture" | "pdf" | "file", string, string];
type Found = Pick<Page, "attachments" | "attachmentNote">;

/** HTML pages and feeds share the same address checks, deduplication and limit. */
export function attachmentList(page: Found) {
  const files: Link[] = (page.attachments = []),
    seen = new Set<string>();
  return (raw: string, text: string, base: string, how: "link" | Embedded[0] = "link") => {
    if (!raw.trim() || raw.length > 4096 || raw.startsWith("#")) return;
    const u = URL.parse(raw, base);
    if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password) return;
    if (how === "file" && !document.test(u.pathname)) return;
    if (how === "picture" && /\.(?:svg|avif|ico)$/i.test(u.pathname)) return;
    u.hash = "";
    if (seen.has(u.href)) return;
    if (files.length === most) {
      page.attachmentNote = "only the first 64 attachments are listed";
      return;
    }
    seen.add(u.href);
    files.push({ url: u.href, text: text.replace(/\s+/g, " ").trim().slice(0, 200) });
  };
}

/** Before page.url is restored to the address of the page it holds the resolved HTML base. */
export function discover(page: Page & { embedded?: Embedded[] }): void {
  const add = attachmentList(page);
  if (page.embedded) {
    for (const [kind, raw, text] of page.embedded) add(raw, text, page.url, kind);
    if (page.embedded.length === 256) page.attachmentNote ??= "checked the first 256 embedded references";
    delete page.embedded;
  }
  for (const link of page.links) {
    if (page.attachments?.length === most && page.attachmentNote) break;
    const path = link.url.split(/[?#]/, 1)[0];
    if (document.test(path) || image.test(path) || pdfAt.test(link.url) || pdfSaid.test(link.text.trim())) add(link.url, link.text, page.url);
  }
}

/** A script can add a file without adding any letters. */
export function addFiles(target: Found, other: Found): void {
  const files = target.attachments ??= [],
    seen = new Set(files.map((file) => file.url));
  for (const file of other.attachments ?? []) {
    if (seen.has(file.url)) continue;
    if (files.length >= most) {
      target.attachmentNote = "only the first 64 attachments are listed";
      break;
    }
    files.push(file);
    seen.add(file.url);
  }
  if (other.attachmentNote) target.attachmentNote ??= other.attachmentNote;
}

/** Separate the source text and the addresses it refers to, also for a text-only client. */
export function withAttachments(page: Pick<Page, "markdown"> & Found): string {
  if (!page.attachments?.length && !page.attachmentNote) return page.markdown;
  const lines = page.attachments?.map(({ url, text }) => {
    const title = (text || "File").replace(/[\\[\]]/g, "\\$&");
    return `- [${title}](${url.replaceAll("(", "%28").replaceAll(")", "%29")})`;
  }) ?? [];
  return [page.markdown, ["### Attachments found", ...lines, page.attachmentNote].filter(Boolean).join("\n")].filter(Boolean).join("\n\n");
}
