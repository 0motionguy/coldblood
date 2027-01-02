// Public fields only. Keep the distinction between a search hit, a post, a reply and a timed transcript.
export type Source = "monid" | "treg";
export type Job = "web" | "reddit" | "community" | "post" | "comments" | "captions";
export type Subject = { via: Source; job: Job; subject: string };
export type Segment = { startMs: number; durationMs?: number; text: string };
export type Item = {
  id?: string; url?: string; title?: string; text?: string; snippet?: string;
  author?: string; community?: string; date?: string; score?: number; comments?: number;
  parent?: string; depth?: number; replies?: number; link?: string; thumbnail?: string;
  language?: string; automatic?: boolean; segments?: Segment[]; truncated?: true;
};
export type Data = {
  via: Source; job: Job; costUsd: number | null; items: Item[];
  thread?: string; notes?: string[]; saved?: true;
};

type Row = Record<string, unknown>;
export const row = (v: unknown): Row =>
  v && typeof v === "object" && !Array.isArray(v) ? v as Row : {};
const text = (v: unknown) => typeof v === "string" ? v.trim() || undefined : undefined;
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : undefined;
const url = (v: unknown) => {
  const s = text(v);
  if (!s) return;
  const u = URL.parse(s, s.startsWith("/r/") ? "https://www.reddit.com" : undefined);
  if (u && /^https?:$/.test(u.protocol) && !u.username && !u.password) return u.href;
};

function segments(raw: unknown, notes: Set<string>) {
  if (!Array.isArray(raw)) return;
  const result: Segment[] = [];
  for (const part of raw) {
    const s = row(part), words = text(s.text);
    const ms = (a: unknown, b: unknown) => {
      const n = num(a) ?? (num(b) === undefined ? -1 : Math.round(Number(b) * 1000));
      if (n >= 0 && Number.isSafeInteger(n)) return n;
    };
    const startMs = ms(s.startMs, s.start_s);
    if (words && startMs !== undefined) result.push({ startMs, durationMs: ms(s.durationMs, s.duration_s), text: words });
    else notes.add("Some captions had no text or time");
  }
  return result.length ? result : undefined;
}

function extract(q: Subject, r: Row, notes: Set<string>): Item | undefined {
  const title = text(r.title), at = url(r.permalink) ?? url(r.url);
  if (q.job === "web") {
    const snippet = text(r.snippet);
    if (at && (snippet || title)) return { url: at, title, snippet };
    return;
  }
  if (q.job === "captions") {
    const lines = segments(r.segments, notes), words = text(r.fullText) ?? text(r.text) ?? text(r.transcript);
    if (!lines && !words) return;
    const same = lines && words && lines.map((line) => line.text).join(" ").replace(/\s+/g, " ") === words.replace(/\s+/g, " ");
    if (!lines) notes.add("No caption times supplied");
    return {
      url: at ?? `https://www.youtube.com/watch?v=${q.subject}`, title,
      language: text(r.language), automatic: typeof r.is_auto_generated === "boolean" ? r.is_auto_generated : undefined,
      text: same ? undefined : words, segments: lines,
    };
  }
  const raw = text(r.text) ?? text(r.body) ?? text(r.selftext);
  const words = raw === "[removed]" || raw === "[deleted]" ? undefined : raw;
  if (!title && !words) return;
  const id = text(r.id), link = url(r.link), truncated = words?.endsWith("…") || r.truncated === true;
  return {
    id, url: at ?? (q.job === "post" ? q.subject : undefined), title, text: words,
    author: text(r.author) ?? text(row(r.author).handle), community: text(r.subreddit),
    date: text(r.postedAt) ?? text(r.created),
    score: num(r.score) ?? num(r.likes), comments: num(r.comments), replies: num(r.replies),
    parent: text(r.parentId) ?? text(r.parent), depth: num(r.depth),
    link: link !== at ? link : undefined, thumbnail: url(r.thumbnailUrl), truncated: truncated || undefined,
  };
}

/** Run envelopes have already been checked. No link in a result is fetched. */
export function records(q: Subject, output: unknown, costUsd: number | null, partial = false): Data {
  const data = row(output).data ?? output, r = row(data);
  const raw = Array.isArray(data) ? data : [r.items, r.posts, r.comments, r.results, r.rows].find(Array.isArray)
    ?? [r.post ?? data];
  const notes = new Set<string>(), items: Item[] = [], seen = new Map<string, Item>();
  let unavailable = 0;
  if (partial) notes.add("The provider reported a partial result");
  if (q.job === "comments") notes.add("One page of replies. The thread may continue");
  if (q.job === "community" || q.job === "reddit") notes.add("One page of posts");
  if (q.job === "web") notes.add("Search snippets only");
  for (const value of raw) {
    const excerpt = row(value).text ?? row(value).body;
    if (q.job === "comments" && (excerpt === "[deleted]" || excerpt === "[removed]")) {
      unavailable++;
      notes.add("Some replies were unavailable");
      continue;
    }
    const item = extract(q, row(value), notes);
    if (!item) {
      notes.add("Some entries had no usable content");
      continue;
    }
    const key = item.id ?? (q.job === "comments" ? undefined : item.url), before = key && seen.get(key);
    if (before) {
      for (const [field, value] of Object.entries(item))
        if (value !== undefined && before[field as keyof Item] === undefined && field !== "text" && field !== "truncated")
          Object.assign(before, { [field]: value });
      if ((item.text?.length ?? 0) > (before.text?.length ?? 0)) {
        before.text = item.text;
        before.truncated = item.truncated;
      }
      continue;
    }
    if (key) seen.set(key, item);
    items.push(item);
  }
  if (raw.length > unavailable && !items.length) throw new Error(`${q.via} returned an unrecognized answer`);
  if (!items.length) notes.add("The provider found nothing or could not see the requested content");
  if (items.some((i) => i.truncated)) notes.add(q.via === "monid" && (q.job === "post" || q.job === "community")
    ? "Some text may be cut short at Monid’s 1,000-character limit" : "Some text may be cut short");
  if (q.job !== "web" && q.job !== "captions" && items.some((i) => !i.text)) notes.add("Some entries have no body");
  return {
    via: q.via, job: q.job, costUsd, items,
    ...(q.job === "comments" && { thread: q.subject }),
    ...(notes.size && { notes: [...notes] }),
  };
}
