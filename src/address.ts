// What asking an address needs and Node does not: the words for what can go wrong, the check of an address, the letters of an answer. Runs in a browser and in an edge worker as well.

/** What went wrong, in words for a person, and a short code for a program. */
export class Problem extends Error {
  readonly code:
    | "address"
    | "private"
    | "unknown-host"
    | "time"
    | "connection"
    | "certificate"
    | "refused"
    | "not-found"
    | "site-error"
    | "unreadable";
  readonly status: number;
  /** How long the site wants us to wait before we ask again, when it says so. */
  readonly waitMs: number | undefined;
  constructor(code: Problem["code"], message: string, status = 0, waitMs?: number) {
    super(message);
    this.code = code;
    this.status = status;
    this.waitMs = waitMs;
  }
}

export type Headers = Record<string, string | string[] | undefined>;
export type GetOptions = {
  timeoutMs?: number;
  /** One of many files of the same page: they share a line, as in a browser. */ many?: boolean;
  /** Give up sooner on a site that has not said a word by then. */ firstMs?: number;
  maxBytes?: number;
  headers?: Record<string, string>;
  /** Also read addresses inside a private network. */ private?: boolean;
  signal?: AbortSignal;
  /** Told how many milliseconds the site took to begin its answer. */ heard?: (ms: number) => void;
};
export type Got = {
  url: string;
  status: number;
  type: string;
  headers: Headers;
  body: Uint8Array;
  /** The answer was larger than the limit; this is its beginning. */ cut: boolean;
  /** Bytes on the way, packed as they came. */ wire: number;
};

/** Retry-After: seconds, or a date. */
export function waitOf(headers: Headers): number | undefined {
  const said = String(headers["retry-after"] ?? "").trim(),
    ms = /^\d+$/.test(said) ? Number(said) * 1000 : Date.parse(said) - Date.now();
  return ms >= 0 ? ms : undefined;
}

export function webAddress(raw: string): URL {
  const u = URL.parse(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (!u || !/^https?:$/.test(u.protocol) || !u.hostname) throw new Problem("address", `not a web address: ${raw.slice(0, 120)}`);
  if (u.username || u.password) throw new Problem("address", "an address with a name and password in it is not read");
  return u;
}
/** Where a site sends its visitor next. */
export function onward(to: string, from: URL): URL {
  const next = URL.parse(to, from);
  if (!next) throw new Problem("address", `the site leads on to something that is no web address: ${to.slice(0, 120)}`);
  return webAddress(next.href);
}

/** The letters that a site writes in: the header's word, then a byte order mark, then the page's own. */
function lettersOf(body: Uint8Array, type: string): string {
  const head = new TextDecoder("latin1").decode(body.subarray(0, 4096));
  return body[0] === 0xef && body[1] === 0xbb && body[2] === 0xbf
    ? "utf-8"
    : (type.match(/charset=["']?([\w:.-]+)/i)?.[1] ??
        head.match(/<meta[^>]{0,200}charset=["']?\s*([\w:.-]+)/i)?.[1] ??
        head.match(/^\s*<\?xml[^>]{0,200}encoding=["']([\w:.-]+)/i)?.[1] ??
        "utf-8");
}
/** Whether an answer can be read as it came. */
export const isUtf8 = (body: Uint8Array, type: string): boolean => /^utf-?8$/i.test(lettersOf(body, type));
/** The text of an answer. */
export function decode(body: Uint8Array, type: string): string {
  try {
    return new TextDecoder(lettersOf(body, type)).decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}

const NUMBER = { NS: 2, CNAME: 5, MX: 15, TXT: 16 } as const;
export type RecordType = keyof typeof NUMBER;
/** The public records of a name, out of what a name server said over HTTPS. CNAME: every name it leads on to, one after the other. */
export async function recordsFrom(
  ask: (name: string, type: string) => Promise<{ name: string; type: number; data: string }[]>,
  name: string,
  type: RecordType,
): Promise<{ type: string; name: string; data: string }[]> {
  const all = await ask(name, type === "CNAME" ? "A" : type);
  return all
    .filter((a) => a.type === NUMBER[type])
    .map((a) => ({
      type,
      name: a.name.replace(/\.$/, ""),
      data: type === "TXT" ? [...a.data.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]).join("") || a.data : a.data,
    }));
}
