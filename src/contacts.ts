// Who stands behind a website: mail, phone, address, hours, profiles, and the people it names. Only what stands on its pages.
import { clean } from "./crawl.ts";
import { OPEN, opened, pageSelect, site } from "./engine.ts";
import { read, type ReadOptions, type Result } from "./read.ts";

type Found = { value: string; page: string };
export type Contacts = {
  url: string;
  name: string | null;
  emails: Found[];
  phones: Found[];
  /** Lines with an address or opening hours, as the site writes them. */
  lines: Found[];
  profiles: Record<string, string[]>;
  people: { name: string; role: string; page: string }[];
  pages: string[];
};
type Said = Omit<Contacts, "url" | "pages">;

const PATH =
  /(?:^|[/_-])(?:contact(?:-us)?|about(?:-us)?|team|staff|our-story|who-we-are|meet(?:-the-team)?|impressum|imprint|legal|kontakt|nosotros|equipo|contacto|mentions-legales|chi-siamo|contatti)(?:$|[/_.-])/i;
const TEXT =
  /^\s*(?:contact(?: us)?|about(?: us)?|our team|team|meet the team|our story|who we are|impressum|kontakt|über uns|contacto|nosotros|contactez-nous|à propos|contatti|chi siamo)\s*$/i;
const BUSINESS =
  /Organization|Business|Restaurant|Store|Service|Dentist|Attorney|Hotel|Cafe|Bar|Salon|Shop|Clinic|Plumber|Electrician|Bakery/i;
const LD = 'script[type^="application/ld+json" i]';
/** Two of three pages have no data block, and a look for the word is thirty times quicker than reading the whole page once more. (Some programs write the "+" as a number.) */
const HAS_LD = /ld(?:\+|&#x2b;|&#43;|&plus;)json/i;
const safe = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
const put = (list: Found[], value: string, page: string) =>
  void (value && list.length < 200 && !list.some((x) => x.value === value) && list.push({ value, page }));
function person(out: Said, name: string, role: string, page: string): void {
  if (out.people.length < 50 && !out.people.some((p) => p.name === name)) out.people.push({ name, role: role.toLowerCase(), page });
}

type Told = {
  mailto: string[];
  emails: string[];
  phones: string[];
  lines: string[];
  profiles: Record<string, string[]>;
  people: [name: string, role: string][];
};

/** Pure: what one page says. `markdown`: the same page as it was read. What its words say the sealed engine finds (engine/site/contacts.blood), its data blocks are read here. */
export function contactsIn(html: string, markdown: string, url: string): Said {
  html = opened(html, OPEN.MAILS);
  const told = site((e, at, room, bytes, text, textBytes) => e.site_contacts(at, room, bytes, text, textBytes), html, markdown) as Told,
    out: Said = { name: null, emails: [], phones: [], lines: [], profiles: told.profiles, people: [] };
  for (const m of told.mailto) put(out.emails, safe(m).toLowerCase(), url);
  for (const m of told.emails) put(out.emails, m, url);
  for (const n of told.phones) put(out.phones, n, url);
  for (const l of told.lines) put(out.lines, l, url);
  const blocks = (HAS_LD.test(html) ? (pageSelect(html, { ld: [LD] }) as { ld: (string | null)[] }).ld : []).flatMap((b) => {
    try {
      return [JSON.parse((b ?? "").replaceAll("&amp;", "&")) as any];
    } catch {
      return [];
    }
  });
  for (const n of blocks.flat().flatMap((x) => [x, ...[x?.["@graph"] ?? []].flat()])) {
    if (!n || typeof n !== "object" || !BUSINESS.test([n["@type"]].flat().join(","))) continue;
    if (typeof n.name === "string") out.name ??= n.name;
    if (typeof n.email === "string") put(out.emails, n.email.replace(/^mailto:/i, "").toLowerCase(), url);
    if (typeof n.telephone === "string") put(out.phones, n.telephone.trim(), url);
    const a = [n.address].flat()[0];
    if (a && typeof a === "object")
      put(
        out.lines,
        [a.streetAddress, [a.postalCode, a.addressLocality].filter(Boolean).join(" "), a.addressRegion]
          .filter((x) => typeof x === "string" && x.trim())
          .join(", "),
        url,
      );
    for (const role of ["founder", "owner", "employee"])
      for (const p of [n[role] ?? []].flat()) if (typeof p?.name === "string") person(out, p.name, role, url);
  }
  for (const [name, role] of told.people) person(out, name, role, url);
  return out;
}

/** Reads the front page of a website and up to five of its pages that sound like contact, about or legal notice. */
export async function contacts(start: string, o: Omit<ReadOptions, "embed"> & { max?: number } = {}): Promise<Contacts> {
  o = { ...o, html: true, foot: true, sharp: false }; // (a name in a corner of the page is what is looked for here)
  const home = await read(start, o),
    host = new URL(home.url).hostname.replace(/^www\./, ""),
    have = clean(home.url);
  const more = [
    ...new Set(
      home.links
        .filter((l) => {
          const u = URL.parse(l.url);
          return u && u.hostname.replace(/^www\./, "") === host && (PATH.test(u.pathname) || TEXT.test(l.text));
        })
        .map((l) => clean(l.url)),
    ),
  ]
    .filter((u) => u !== have)
    .slice(0, (o.max ?? 6) - 1);
  const others = await Promise.all(more.map((u) => read(u, o).catch(() => undefined)));
  const out: Contacts = { url: home.url, name: null, emails: [], phones: [], lines: [], profiles: {}, people: [], pages: [] },
    numbers = new Set<string>();
  for (const p of [home, ...others].filter((x): x is Result => x !== undefined && x.kind !== "pdf" && x.kind !== "document")) {
    const said = contactsIn(p.html ?? "", p.markdown, p.url);
    out.pages.push(p.url);
    out.name ??= said.name;
    for (const e of said.emails) put(out.emails, e.value, e.page);
    for (const l of said.lines) put(out.lines, l.value, l.page);
    for (const n of said.phones) {
      const end = n.value.replace(/\D/g, "").slice(-8); // one number, with and without its country
      if (!numbers.has(end)) put(out.phones, n.value, n.page);
      numbers.add(end);
    }
    for (const [k, v] of Object.entries(said.profiles)) out.profiles[k] = [...new Set([...(out.profiles[k] ?? []), ...v])];
    for (const x of said.people) person(out, x.name, x.role, x.page);
  }
  return out;
}
