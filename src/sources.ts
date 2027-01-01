// Optional sources. No ordinary read or crawl imports this module.
import { setTimeout as wait } from "node:timers/promises";
import { postAt } from "./post.ts";
import { records, row, type Data, type Job, type Source, type Subject } from "./source-records.ts";

export type { Data, Item, Job, Segment, Source, Subject } from "./source-records.ts";

const monid = {
  reddit: "reddit/search", community: "reddit/subreddit-posts", post: "reddit/post",
  comments: "reddit/comments", captions: "youtube/transcript",
};
const treg = {
  web: "web.search", community: "reddit.subreddit.posts",
  comments: "reddit.post.comments", captions: "youtube.video.captions",
};
const keys = { monid: "COLDBLOOD_MONID_KEY", treg: "COLDBLOOD_TREG_TOKEN" };
const videoId = /^[\w-]{11}$/;
function video(s: string) {
  if (videoId.test(s)) return s;
  const u = URL.parse(s);
  if (!u || u.protocol !== "https:" || u.port || u.username || u.password) return;
  if (u.hostname === "youtu.be") return u.pathname.slice(1);
  if (["www.youtube.com", "youtube.com", "m.youtube.com"].includes(u.hostname))
    return u.pathname === "/watch" ? u.searchParams.get("v") : /^\/shorts\/([\w-]{11})\/?$/.exec(u.pathname)?.[1];
}

export function sourceNames(names: string[]): Source[] {
  return [...new Set(names.map((v) => {
    if (v !== "monid" && v !== "treg") throw new Error("Choose monid or treg");
    return v;
  }))];
}

/** Only the public subject of the question is sent, without referral codes or fragments. */
export function question(source: string, what: string, value: string): Subject {
  const [via] = sourceNames([source]), jobs = via === "monid" ? monid : treg;
  if (!Object.hasOwn(jobs, what)) throw new Error(`Choose one of ${Object.keys(jobs).join(", ")} for ${via}`);
  const job = what as Job;
  if (typeof value !== "string" || !value.trim() || value.length > 512 || /[\u0000-\u001f]/.test(value))
    throw new Error("Give one subject of up to 512 characters");
  let subject = value.trim();
  if (job === "post" || job === "comments") {
    const post = postAt(URL.parse(subject));
    if (post?.site !== "Reddit") throw new Error("Give a public Reddit post URL");
    subject = post.url;
  } else if (job === "community") {
    subject = subject.replace(/^\/?r\//i, "");
    if (!/^\w{2,21}$/.test(subject)) throw new Error("Give a subreddit name");
  } else if (job === "captions") {
    const id = video(subject);
    if (!id || !videoId.test(id)) throw new Error("Give a YouTube video ID or public video URL");
    subject = id;
  }
  return { via, job, subject };
}

function plan({ via, job, subject }: Subject) {
  if (via === "monid" && job !== "web") {
    const body = job === "reddit" ? { query: subject, limit: 25 }
      : job === "community" ? { subreddit: subject, limit: 25 }
      : job === "captions" ? { video: subject }
      : { post: subject, ...(job === "comments" && { limit: 25 }) };
    return { url: "https://api.monid.ai/v1/run",
      body: { provider: "sft", endpoint: "/free/" + monid[job], input: { body } } };
  }
  if (via === "treg" && job !== "reddit" && job !== "post") {
    const id = "crawl4ai." + treg[job];
    const body = job === "web" ? undefined
      : job === "captions" ? { video: subject }
      : job === "community" ? { subreddit: subject } : { url: subject };
    return { url: "https://treg.to/call/" + id, id, body };
  }
  throw new Error("Unsupported source question");
}

const most = 2 * 1024 * 1024;
async function json(response: Response, via: Source, credential?: string) {
  if (!response.body) throw new Error(`${via} returned no body`);
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let bytes = 0, body = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > most) throw new Error();
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    if (credential && body.includes(credential)) throw new Error();
    return JSON.parse(body) as unknown;
  } catch {
    await reader.cancel().catch(() => {});
    throw new Error(`${via} answer unreadable or over 2 MiB. Check the provider before repeating a request`);
  }
}

async function send(via: Source, url: string, signal: AbortSignal, headers: Record<string, string>, body?: object) {
  let response: Response;
  try {
    response = await fetch(url, {
      method: body ? "POST" : "GET", signal, redirect: "error", credentials: "omit",
      headers: { ...headers, ...(body && { "content-type": "application/json" }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error(`${via} request ${signal.aborted ? "stopped" : "failed"}. Its cost is unknown`);
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    const after = response.headers.get("retry-after"), cost = response.headers.get("x-treg-cost-micro");
    const delay = after && (/^\d+$/.test(after) ? Number(after) : Math.max(0, Math.ceil((Date.parse(after) - Date.now()) / 1000)));
    const seconds = Number.isSafeInteger(delay) ? `. Retry after ${delay} seconds`
      : via === "monid" && response.status === 429 ? ". The free limit may apply to this hour or day. Check the quota before asking again" : "";
    const charge = via === "treg" && cost && /^\d+$/.test(cost) ? `. Charged $${Number(cost) / 1e6}` : "";
    throw new Error(`${via} HTTP ${response.status}${seconds}${charge}`);
  }
  return response;
}

function money(amount: unknown) {
  if (typeof amount === "number" && Number.isFinite(amount) && amount >= 0) return amount;
  throw new Error("The provider returned an unknown price");
}

function completed(q: Subject, raw: unknown, paid = false, costUsd: number | null = null) {
  const r = row(raw);
  if (q.via === "monid") {
    const dollars = row(r.cost).value, micro = row(row(r.billing).actualCost).value;
    costUsd = dollars !== undefined ? money(dollars) : micro !== undefined ? money(micro) / 1e6 : null;
    if (costUsd) throw new Error(`monid reported $${costUsd} for a free request`);
    const status = row(r.providerResponse).httpStatus;
    if (status === 404) return records(q, [], costUsd);
    if (status === 429) throw new Error("monid provider HTTP 429. Check the hourly or daily free limit before asking again");
    if (typeof status === "number" && status >= 400) throw new Error(`monid provider HTTP ${status}`);
    if (r.status !== "COMPLETED" || r.outcome === "FAILED" || r.output == null)
      throw new Error("monid did not complete the request successfully");
    return records(q, r.output, costUsd);
  }
  if (!paid && costUsd) throw new Error(`treg reported $${costUsd} for a free request`);
  const meta = row(row(r.data).meta);
  if (r.error || !Array.isArray(r.rows)) throw new Error("treg did not return a result list");
  const blocked = Array.isArray(meta.blocked) && meta.blocked.length > 0;
  if (meta.blocked === true || (blocked && !r.rows.length))
    throw new Error("treg reported a refusal");
  return records(q, r.rows, costUsd, blocked || !!meta.partial || (Array.isArray(meta.warnings) && !!meta.warnings.length));
}

/** Re-read a saved provider JSON response offline. No credentials or network. */
export function savedSource(query: Subject, raw: string): Data {
  if (Buffer.byteLength(raw) > most) throw new Error("Saved response over 2 MiB");
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("Expected a saved JSON response"); }
  return { ...completed(question(query.via, query.job, query.subject), value), saved: true };
}

export type SourceOptions = {
  signal?: AbortSignal;
  /** Only an explicit paid request reads the public tariff. The caller must accept the quote before dispatch. */
  paid?: { maxCostUsd: number; accept: (usd: number) => boolean };
};

async function quote(id: string, method: string, signal: AbortSignal) {
  const response = await send("treg", "https://treg.to/catalog/endpoints/" + id, signal, {});
  const catalog = row(await json(response, "treg")), e = row(catalog.endpoint), cost = row(e.cost);
  if (e.id !== id || e.method !== method || cost.unit !== "call" || cost.per !== 1 ||
      (cost.type !== "per_call" && cost.type !== "per_success") || catalog.price_varies || e.price_varies || e.platform_blocked)
    throw new Error("No fixed price for this request");
  const price = money(cost.usd), micro = Math.round(price * 1e6);
  if (micro < 1 || !Number.isSafeInteger(micro) || micro / 1e6 !== price)
    throw new Error("No exact price in millionths of a dollar");
  return price;
}

/** One named question. No fallback, automatic retries, or paid requests from agent tools. */
export async function querySource(query: Subject, options: SourceOptions = {}): Promise<Data> {
  const q = question(query.via, query.job, query.subject), { via } = q, request = plan(q);
  const deadline = (ms: number) => AbortSignal.any([AbortSignal.timeout(ms), ...(options.signal ? [options.signal] : [])]);
  const signal = deadline(via === "monid" ? 90_000 : 30_000);
  signal.throwIfAborted();
  const key = process.env[keys[via]]?.trim();
  if (!key) throw new Error(`Set ${keys[via]} to use ${via}`);
  if (q.subject.includes(key)) throw new Error("Do not include a credential in a public question");
  if (via === "monid") {
    if (options.paid) throw new Error("Only free Monid routes are available");
    const headers = { authorization: "Bearer " + key };
    const first = await send(via, request.url, signal, headers, request.body);
    let result = row(await json(first, via, key));
    if (first.status === 202 && !result.status) result.status = "PENDING";
    const id = result.runId, polling = deadline(24_000);
    for (let i = 0; ["PENDING", "RUNNING", "QUEUED"].includes(String(result.status)); i++) {
      if (i >= 12 || typeof id !== "string" || !/^[\w-]{1,128}$/.test(id) ||
          (result.runId !== undefined && result.runId !== id) || result.outcome === "FAILED" ||
          row(result.cost).value || row(row(result.billing).actualCost).value || Number(row(result.providerResponse).httpStatus) >= 400)
        throw new Error("monid did not finish. Check the original run before asking again");
      await wait(2000, undefined, { signal: polling }).catch(() => {
        throw new Error("monid status check stopped. Check the original run before asking again");
      });
      result = row(await json(await send(via, "https://api.monid.ai/v1/runs/" + id, polling, headers), via, key));
      if (result.runId !== undefined && result.runId !== id) throw new Error("monid returned a different run");
    }
    return completed(q, result);
  }

  const headers: Record<string, string> = { "x-treg-token": key };
  const { paid } = options;
  let price = 0;
  if (paid) {
    if (!(money(paid.maxCostUsd) > 0) || !request.id) throw new Error("Set a positive dollar limit for a paid call");
    price = await quote(request.id, request.body ? "POST" : "GET", signal);
    if (price > paid.maxCostUsd || paid.accept(price) !== true)
      throw new Error(`The $${price} quote was not approved. No data request sent`);
    headers["x-treg-route-max-cost"] = String(price);
    headers["x-treg-route-waterfall"] = "0";
  }
  const url = new URL(request.url + (paid ? "" : ":free"));
  if (q.job === "web") url.searchParams.set("q", q.subject);
  const res = await send(via, url.href, signal, headers, request.body);
  const charge = res.headers.get("x-treg-cost-micro");
  const cost = charge !== null && /^\d+$/.test(charge) && Number.isSafeInteger(Number(charge)) ? Number(charge) / 1e6 : null;
  if ((paid && cost === null) || (charge !== null && cost === null) || (cost !== null && cost > price)) {
    await res.body?.cancel().catch(() => {});
    throw new Error(cost === null ? "treg did not report a valid charge. Check the original call" : `treg reported $${cost} above the $${price} quote`);
  }
  try {
    return completed(q, await json(res, via, key), !!paid, cost);
  } catch (err) {
    if (cost) throw new Error(`${(err as Error).message}. Charged $${cost}`);
    throw err;
  }
}
