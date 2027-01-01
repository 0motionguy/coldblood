// Pages that are empty until their scripts ran are opened in the Chrome, Edge, Brave or Chromium that is already on this computer: without a window, with a
// profile of its own that is thrown away, spoken to over a pipe that no other program can reach. Nothing is downloaded or installed.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import type { Readable, Writable } from "node:stream";
import "./engines.ts";
import { openGate } from "./gate.ts";
import { isCheck } from "./look.ts";
import { mustBePublic, Problem, waitOf } from "./net.ts";
import { shapeOfText } from "./shape.ts";

/** They count visitors and bring no words: a page that still talks to them stands. */
export const DEAF =
  /(?:^|\.)(?:google-analytics\.com|analytics\.google\.com|googletagmanager\.com|doubleclick\.net|googleadservices\.com|googlesyndication\.com|facebook\.net|bat\.bing\.(?:com|net)|licdn\.com|analytics\.tiktok\.com|ct\.pinterest\.com|ads-twitter\.com|tr\.snapchat\.com|quantserve\.com|amazon-adsystem\.com|criteo\.com|adsrvr\.org|taboola\.com|outbrain\.com|hotjar\.(?:com|io)|clarity\.ms|fullstory\.com|contentsquare\.net|mouseflow\.com|segment\.(?:com|io)|amplitude\.com|mixpanel\.com|heapanalytics\.com|posthog\.com|hs-analytics\.net|demdex\.net|omtrdc\.net|cloudflareinsights\.com|go-mpulse\.net|akstat\.io|nr-data\.net|sentry\.io|bugsnag\.com|browser-intake-datadoghq\.(?:com|eu))$/;

/** The browser on this computer; COLDBLOOD_CHROME names another one. */
export function findChrome(): string | undefined {
  const own = process.env.COLDBLOOD_CHROME;
  if (own) return existsSync(own) ? own : undefined;
  const places =
    process.platform === "win32"
      ? ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"].flatMap((v) =>
          [
            "Google/Chrome/Application/chrome.exe",
            "Microsoft/Edge/Application/msedge.exe",
            "BraveSoftware/Brave-Browser/Application/brave.exe",
            "Chromium/Application/chrome.exe",
          ].map((p) => (process.env[v] ? join(process.env[v], p) : "")),
        )
      : process.platform === "darwin"
        ? ["Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium"].flatMap((n) =>
            ["", process.env.HOME ?? ""].map((h) => `${h}/Applications/${n}.app/Contents/MacOS/${n}`),
          )
        : (process.env.PATH ?? "")
            .split(delimiter)
            .flatMap((d) =>
              ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"].map((n) =>
                join(d, n),
              ),
            );
  return places.find((p) => p && existsSync(p));
}

type Message = { id?: number; method?: string; params?: any; result?: any; error?: { message: string }; sessionId?: string };
class Browser {
  private next = 1;
  private readonly waiting = new Map<number, { done: (v: any) => void; no: (e: Error) => void }>();
  readonly heard = new Map<string, (method: string, params: any) => void>();
  private readonly child: ChildProcess;
  private readonly folder: string;
  private readonly over: Promise<void>;
  gone = false;
  timedOut = false;
  constructor(child: ChildProcess, folder: string) {
    this.child = child;
    this.folder = folder;
    let rest = "";
    (child.stdio[4] as Readable)
      .setEncoding("utf8")
      .on("data", (data: string) => {
        const all = (rest + data).split("\0");
        rest = all.pop()!;
        for (const one of all) this.take(JSON.parse(one) as Message);
      })
      .on("error", () => this.end());
    (child.stdio[3] as Writable).on("error", () => this.end());
    this.over = new Promise((done) => {
      for (const how of ["exit", "error"])
        child.on(how, () => {
          this.end();
          done();
        });
    });
  }
  private take(m: Message): void {
    const w = m.id === undefined ? undefined : this.waiting.get(m.id);
    if (w) {
      this.waiting.delete(m.id!);
      if (m.error) w.no(new Problem("unreadable", `the browser says: ${m.error.message}`));
      else w.done(m.result);
    } else if (m.method && m.sessionId) this.heard.get(m.sessionId)?.(m.method, m.params);
  }
  private end(): void {
    this.gone = true;
    for (const w of this.waiting.values()) w.no(new Problem("unreadable", "the browser ended"));
    this.waiting.clear();
  }
  /** `mostMs`: a browser that leaves a question open for so long is broken; it is ended, and all that waits for it hears of it. 0 for what a page can hold up. */
  send(method: string, params: object = {}, sessionId?: string, mostMs = 10_000): Promise<any> {
    if (this.gone) return Promise.reject(new Problem("unreadable", "the browser ended"));
    const id = this.next++,
      late = mostMs
        ? setTimeout(() => {
            this.timedOut = true;
            this.kill();
          }, mostMs)
        : undefined;
    return new Promise((done, no) => {
      this.waiting.set(id, { done, no });
      (this.child.stdio[3] as Writable).write(JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) }) + "\0");
    }).finally(() => clearTimeout(late));
  }
  private kill(): void {
    this.child.kill("SIGKILL");
    this.end();
  }
  /** `now`: without asking it first. One that does not even end when it is killed (a busy Windows can hold it for a minute) keeps nobody waiting: what it leaves is swept away by a later start. */
  async close(now = false): Promise<void> {
    if (now) this.kill();
    else void this.send("Browser.close").catch(() => {});
    const late = setTimeout(() => this.kill(), 3000);
    let gone: NodeJS.Timeout | undefined;
    const ended = await Promise.race([
      this.over.then(() => true),
      new Promise<boolean>((done) => (gone = setTimeout(done, 5000, false))),
    ]);
    clearTimeout(late);
    clearTimeout(gone);
    this.child.unref();
    for (const line of this.child.stdio) line?.destroy();
    if (ended) await rm(this.folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}

/** `open`: from the moment it is started, so that it can be ended before it has answered. */
let running: Promise<Browser> | undefined, open: Browser | undefined, gate: ReturnType<typeof openGate> | undefined;
const MARK = "coldblood-",
  RESTS_MS = 300_000;
async function launch(waitMs: number, retryMs = 0): Promise<Browser> {
  const chrome = findChrome();
  if (!chrome)
    throw new Problem(
      "unreadable",
      "this page needs a browser, and no Chrome, Edge, Brave or Chromium was found (name one with COLDBLOOD_CHROME)",
    );
  if (retryMs) void sweep();
  const folder = await mkdtemp(join(tmpdir(), `${MARK}${process.pid}-`));
  const child = spawn(
    chrome,
    [
      "--headless=new",
      "--remote-debugging-pipe",
      "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
      "--webrtc-ip-handling-policy=disable_non_proxied_udp",
      `--user-data-dir=${folder}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--disable-background-networking",
      "--disable-component-update",
      "--mute-audio",
      "--hide-scrollbars",
      "--window-size=1366,2400",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"], windowsHide: true },
  );
  const b = (open = new Browser(child, folder));
  try {
    await b.send("Target.setDiscoverTargets", { discover: false }, undefined, waitMs);
  } catch {
    await b.close(true);
    // Only silence before the first page merits a second try.
    if (open === b) {
      open = undefined;
      if (retryMs && b.timedOut) return launch(retryMs);
    }
    throw new Problem("unreadable", "the browser on this computer does not start for this program");
  }
  return b;
}
/** Takes away the profiles of programs that were ended before they could do it themselves: the number in a folder's name is that of its program. */
async function sweep(): Promise<void> {
  for (const name of await readdir(tmpdir()).catch(() => [])) {
    const pid = Number(/^coldblood-(\d+)-/.exec(name)?.[1] ?? 0),
      at = join(tmpdir(), name);
    if (!pid || lives(pid) || ((await stat(at).catch(() => undefined))?.mtimeMs ?? Infinity) > Date.now() - 600_000) continue; // (a fresh one may belong to another box that shares this folder)
    await rm(at, { recursive: true, force: true }).catch(() => {});
  }
}
const lives = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
};
/** `now`: whoever started this program does not wait. */
export async function closeChrome(now = false): Promise<void> {
  const b = open;
  open = running = undefined;
  await b?.close(now);
}

/** What a page asked for by itself while it opened: data, a stream of events, a WebSocket with its messages. `gives`: the names of the fields that came, never what stood in them. */
export type Heard = {
  id: string;
  kind: "data" | "events" | "socket";
  method: string;
  url: string;
  status: number;
  type: string;
  messages: number;
  gives?: string;
  /** It was a page of the site, fetched ahead or in parts, and no data. */ page?: boolean;
};
/** How a page opened in the browser of this computer, over its line. Milliseconds until the first words stood there, the largest thing did, and everything was loaded; spent on running its programs and on laying it out. Memory and what travelled in bytes. */
export type Opened = {
  firstMs: number;
  largestMs: number;
  loadedMs: number;
  programsMs: number;
  layoutMs: number;
  memory: number;
  elements: number;
  requests: number;
  bytes: number;
  /** The same page a second time (`twice`): what the browser had kept is not asked for again. */ again?: Pick<
    Opened,
    "firstMs" | "largestMs" | "loadedMs" | "requests" | "bytes"
  >;
};
/** An open page in somebody else's hands (drive.ts): its line to the browser, what it says meanwhile, and its main frame. */
export type Tab = {
  /** `mostMs` 0: the page itself can hold the answer up, and whoever asks watches the time. */
  ask(method: string, params?: object, mostMs?: number): Promise<any>;
  hear?: (method: string, params: any) => void;
  readonly frame: string;
  /** What it has asked for and not yet got, by its number: the browser's own words about it. */ readonly flying: Map<string, any>;
};
const PAINTED = `new Promise((done) => { let largest = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) largest = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {}
  setTimeout(() => done([performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0, largest, performance.getEntriesByType("navigation")[0]?.loadEventEnd ?? 0, document.getElementsByTagName("*").length]), 60); })`;
/** What a browser shows at an address once its scripts are done, as HTML. `talk` is filled with what the page asked for meanwhile, `opened` with how it opened. */
export async function render(
  u: URL,
  o: {
    timeoutMs?: number;
    private?: boolean;
    signal?: AbortSignal;
    talk?: Heard[];
    opened?: Partial<Opened>;
    /** Open it a second time and measure that as well. */ twice?: boolean;
    /** From its first words on it is in these hands, and told as they leave it. They wait for it in their own way. */ act?: (
      page: Tab,
    ) => Promise<void>;
  } = {},
): Promise<{ url: string; status: number; html: string; waitMs?: number }> {
  const timeout = o.timeoutMs ?? 20_000,
    deadline = performance.now() + timeout;
  const check = () => {
    if (o.signal?.aborted) throw new Problem("unreadable", "the browser read was called off");
  };
  check();
  if (!o.private) await mustBePublic(u);
  // Loading Chrome from disk can take over ten seconds. The second start can use the disk cache.
  const start = () => (o.opened ? launch(20_000, 10_000) : launch(15_000, 5_000));
  let b: Browser;
  for (;;) {
    // (one that does not start is not tried again with every page)
    const mine: Promise<Browser> = (running ??= start().catch((e) => {
      setTimeout(() => {
        if (running === mine) running = undefined;
      }, RESTS_MS).unref();
      throw e;
    }));
    b = await mine;
    if (!b.gone) break;
    if (running === mine) {
      running = undefined;
      void b.close(true);
    }
    if (performance.now() > deadline) throw new Problem("unreadable", "the browser ended");
  }
  // everything it asks for goes through a gate that knows no address inside a private network; without "<-loopback>" it would go to this computer by itself
  check();
  const local = o.private ? undefined : await (gate ??= openGate()),
    { browserContextId } = await b.send("Target.createBrowserContext", local ? { proxyServer: local.at, proxyBypassList: "<-loopback>" } : {});
  let attached: string | undefined,
    wake: (() => void) | undefined,
    closing: Promise<unknown> | undefined;
  const dispose = () => (closing ??= b.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {}));
  const cancel = () => {
    wake?.();
    void dispose(); // only this visit, even when many pages share the browser
  };
  o.signal?.addEventListener("abort", cancel, { once: true });
  try {
    check();
    await b.send("Browser.setDownloadBehavior", { behavior: "deny", browserContextId }); // a page is looked at, and puts no file onto this computer
    const { targetId } = await b.send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await b.send("Target.attachToTarget", { targetId, flatten: true }),
      ask = (method: string, params?: object, mostMs?: number) => b.send(method, params, sessionId, mostMs),
      tab: Tab = { ask, frame: targetId, flying: new Map() };
    attached = sessionId;
    let status = 0,
      waitMs: number | undefined,
      fromGate = false,
      ready = false,
      loaded = 0,
      changes = 0,
      requests = 0,
      bytes = 0,
      second = false; // loaded: when
    const dataMs = 3_000,
      pending = new Set<string>(),
      answers: Promise<void>[] = [],
      told = (id: string) => o.talk?.find((x) => x.id === id);
    const listen = (kind: Heard["kind"], id: string, url: string, method = "GET", with_: Record<string, string> = {}) => {
      if (o.talk && !second && o.talk.length < 500 && !o.talk.some((x) => x.id === id))
        o.talk.push({
          id,
          kind,
          method,
          url,
          status: 0,
          type: "",
          messages: 0,
          ...(Object.keys(with_).some((h) => /^(?:rsc|next-router-prefetch|purpose|sec-purpose)$/i.test(h)) && { page: true }),
        });
    };
    b.heard.set(sessionId, (method, p) => {
      tab.hear?.(method, p);
      if (o.act && method === "Network.requestWillBeSent") tab.flying.set(p.requestId, p);
      else if (method === "Network.loadingFinished" || method === "Network.loadingFailed") tab.flying.delete(p.requestId);
      else if (method === "Page.domContentEventFired") ready = true;
      if (method === "Network.requestWillBeSent" && !/^(?:data|blob):/.test(p.request.url)) requests++;
      if (method === "Network.requestServedFromCache" || (method === "Network.responseReceived" && p.response.fromDiskCache)) requests--; // (nobody was asked)
      if (
        method === "Network.loadingFinished" ||
        method === "Network.loadingFailed" ||
        (method === "Network.responseReceived" && p.response.mimeType === "text/event-stream")
      ) {
        if (pending.delete(p.requestId)) changes++;
      }
      if (method === "Network.responseReceived" && p.type === "Document" && p.frameId === targetId) {
        status = p.response.status;
        const headers = p.response.headers ?? {};
        waitMs = undefined;
        fromGate = false;
        if (status >= 400) {
          for (const name in headers) {
            const key = name.toLowerCase();
            if (key === "retry-after") waitMs = waitOf({ [key]: headers[name] });
            if (key === "x-coldblood-gate" && local && headers[name] === local.mark) fromGate = true;
          }
        }
      } else if (method === "Page.loadEventFired") {
        loaded = performance.now();
        wake?.();
      } else if (method === "Page.frameNavigated" && p.frame.id === targetId && p.type !== "BackForwardCacheRestore") {
        loaded = 0;
        pending.clear();
        changes++;
      } else if (method === "Network.requestWillBeSent" && (p.type === "XHR" || p.type === "Fetch")) {
        if (
          !o.act &&
          p.frameId === targetId &&
          (!loaded || performance.now() - loaded < dataMs) &&
          (!DEAF.test(URL.parse(p.request.url)?.hostname ?? "") || DEAF.test(URL.parse(p.documentURL)?.hostname ?? ""))
        ) {
          pending.add(p.requestId);
          changes++;
        }
        listen("data", p.requestId, p.request.url, p.request.method, p.request.headers);
      } else if (method === "Network.requestWillBeSent" && p.type === "EventSource") listen("events", p.requestId, p.request.url);
      else if (method === "Network.webSocketCreated") listen("socket", p.requestId, p.url);
      else if (method === "Network.responseReceived") {
        const h = told(p.requestId);
        if (h) ((h.status = p.response.status), (h.type = String(p.response.mimeType ?? "")));
      } else if (method === "Network.webSocketFrameReceived" || method === "Network.eventSourceMessageReceived") {
        const h = told(p.requestId),
          said = p.data ?? (p.response?.opcode === 1 ? p.response.payloadData : undefined);
        if (h) (h.messages++, (h.gives ??= typeof said === "string" && said.length < 1_000_000 ? shapeOfText(said) : undefined));
      } else if (method === "Network.loadingFinished") {
        bytes += p.encodedDataLength;
        const h = told(p.requestId);
        if (h?.kind === "data" && /json|text\/plain/i.test(h.type) && p.encodedDataLength < 1_000_000)
          answers.push(
            ask("Network.getResponseBody", { requestId: p.requestId }, 0).then(
              (r) => void (h.gives = shapeOfText(r.base64Encoded ? Buffer.from(r.body, "base64").toString("utf8") : r.body)),
              () => {},
            ),
          );
      } else if (method === "Page.javascriptDialogOpening") void ask("Page.handleJavaScriptDialog", { accept: false }, 0).catch(() => {});
    });
    await Promise.all([
      ask("Page.enable"),
      ask("Network.enable"),
      ask("Network.setBlockedURLs", { urls: [...(o.opened ? [] : ["*.woff", "*.woff2", "*.ttf"]), "*.mp4", "*.webm", "*.mp3"] }),
      o.opened && ask("Performance.enable"),
    ]);
    // the same browser as with a window; "Headless" in its name alone makes some sites send an empty page
    const { userAgent } = await b.send("Browser.getVersion");
    await ask("Network.setUserAgentOverride", { userAgent: userAgent.replace("Headless", "") });
    // A measured visit starts at navigation. Ordinary reads keep their original deadline, including startup.
    const ends = o.opened ? performance.now() + timeout : deadline,
      went = await within(ask("Page.navigate", { url: u.href }, 0), ends);
    if (went?.errorText)
      throw new Problem(
        /NAME_NOT_RESOLVED/.test(went.errorText) ? "unknown-host" : /CERT/.test(went.errorText) ? "certificate" : "connection",
        `the browser could not open ${u.hostname} (${went.errorText})`,
      );
    // Two quiet intervals after load. A script may begin its work a little later. A poll that never ends gets three seconds.
    const settled = async (until: number) => {
      const expression = "[document.body?document.body.innerText.length:0,document.scripts.length]";
      for (let before = -1, last = -1, calm = 0; performance.now() < until; ) {
        check();
        if (fromGate) return;
        if (!loaded) {
          await within(new Promise<void>((done) => (wake = done)), Math.min(until, performance.now() + 250));
          wake = undefined;
          check();
          if (performance.now() >= until) return;
        }
        const reading = changes,
          result = await within(ask("Runtime.evaluate", { expression, returnByValue: true }, 0), until),
          [now, scripts] = result?.result?.value ?? [0, 0],
          since = performance.now() - loaded;
        const busy = changes !== reading || (pending.size > 0 && since < dataMs);
        calm = loaded && now === before && now > 0 && reading === last ? calm + 1 : 0;
        if (calm >= 2 && !busy && (!scripts || since >= 750)) return;
        if (loaded && now === 0 && since > 5_000) return;
        before = now;
        last = reading;
        await new Promise((r) => setTimeout(r, Math.min(250, until - performance.now())));
      }
    };
    if (o.act) while (!ready && !o.signal?.aborted && performance.now() < ends) await new Promise((r) => setTimeout(r, 25));
    else await settled(ends);
    check();
    // a check of the visitor that stands before the page goes away by itself or not at all
    for (const most = Math.min(ends, performance.now() + 10_000); performance.now() < most; ) {
      const [title, text] = ((
        await within(
          ask(
            "Runtime.evaluate",
            { expression: "[document.title,document.body?document.body.innerText.slice(0,3000):'']", returnByValue: true },
            0,
          ),
          most,
        )
      )?.result?.value ?? ["", ""]) as [string, string];
      if (fromGate || !isCheck(title, text)) break;
      await new Promise((r) => setTimeout(r, 500));
      await settled(most);
    }
    check();
    await o.act?.(tab);
    const seen = await within(
      ask(
        "Runtime.evaluate",
        { expression: "[location.href,document.documentElement?document.documentElement.outerHTML:'']", returnByValue: true },
        0,
      ),
      performance.now() + 5000,
    );
    const [url, html] = (seen?.result?.value ?? [u.href, ""]) as [string, string];
    const firstStatus = status || 200,
      firstWait = waitMs;
    if (fromGate) {
      if (status === 403) throw new Problem("private", "the local browser gate stopped a private address");
      throw new Problem("connection", "the local browser gate could not reach the address");
    }
    if (!html) throw new Problem("time", `${u.hostname} did not finish in the browser in time`);
    if (!o.private && url !== u.href && /^https?:/.test(url)) await mustBePublic(new URL(url));
    if (answers.length) await within(Promise.all(answers), performance.now() + 2_000);
    const measured = async (): Promise<Opened> => {
      const [painted, spent] = await Promise.all(
        [
          within(ask("Runtime.evaluate", { expression: PAINTED, awaitPromise: true, returnByValue: true }, 0), performance.now() + 2_000),
          within(ask("Performance.getMetrics", {}, 0), performance.now() + 2_000),
        ].map((x) => x.catch(() => undefined)),
      );
      const [first = 0, largest = 0, all = 0, elements = 0] = (painted?.result?.value ?? []) as number[],
        of = (name: string) => Number(spent?.metrics?.find((m: { name: string }) => m.name === name)?.value ?? 0),
        ms = (n: number) => Math.round(n);
      return {
        firstMs: ms(first),
        largestMs: ms(largest),
        loadedMs: ms(all),
        programsMs: ms(of("ScriptDuration") * 1000),
        layoutMs: ms((of("LayoutDuration") + of("RecalcStyleDuration")) * 1000),
        memory: of("JSHeapUsedSize"),
        elements,
        requests,
        bytes,
      };
    };
    if (o.opened) Object.assign(o.opened, await measured());
    if (o.opened && o.twice) {
      second = true;
      loaded = 0;
      await within(ask("Page.navigate", { url: "about:blank" }, 0), performance.now() + 5_000);
      for (let n = 0; !loaded && n < 40; n++) await new Promise((r) => setTimeout(r, 25));
      loaded = requests = bytes = 0;
      await within(ask("Page.navigate", { url: u.href }, 0), performance.now() + 5_000);
      await settled(performance.now() + 10_000);
      const { firstMs, largestMs, loadedMs, requests: again, bytes: more } = await measured();
      o.opened.again = { firstMs, largestMs, loadedMs, requests: again, bytes: more };
    }
    check();
    return { url, status: firstStatus, waitMs: firstWait, html: `<!doctype html>${html}` };
  } catch (e) {
    check();
    throw e;
  } finally {
    o.signal?.removeEventListener("abort", cancel);
    if (attached) b.heard.delete(attached);
    await dispose();
  }
}
/** The answer, or undefined when it is not there by `ends`. */
async function within<T>(run: Promise<T>, ends: number): Promise<T | undefined> {
  let timer: NodeJS.Timeout;
  return Promise.race([
    run,
    new Promise<undefined>((done) => (timer = setTimeout(done, Math.max(0, ends - performance.now()), undefined))),
  ]).finally(() => clearTimeout(timer));
}
