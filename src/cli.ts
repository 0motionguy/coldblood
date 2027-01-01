#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import node from "node:module";
import { constants } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Autopsy, Result } from "./index.ts";
import { NAME, VERSION } from "./version.ts";

// Node keeps what it has compiled, and each command brings in only what it needs: an agent waits for this program at every start
node.enableCompileCache?.();

const HELP = `${NAME} ${VERSION}: web pages, PDFs, Office files and whole websites as clean Markdown, on your own computer

  ${NAME} <address or file> ...        read a page, an RSS or Atom feed, a PDF, an Office file, a book, a scan or a saved page
  ${NAME} crawl <address>              read a website, page by page
  ${NAME} autopsy <address> ...        what a website is built with, and what its domain gives away
  ${NAME} drill <address> ...          deeper: its data doors, open lines (WebSockets), libraries, routes, how it loads and what is kept
  ${NAME} contacts <address>           who stands behind a website: mail, phone, address, profiles, people
  ${NAME} do <address> "<task>"        uses a website for you: presses, types, searches, goes from page to page, and brings back what you asked for as data
  ${NAME} connect [agent ...]          enter it into the AI agents on this computer, all or these; shows first what it would do (disconnect takes it out again)
  ${NAME} mcp                          the same for an AI agent (MCP over stdin and stdout)
  ${NAME} data <source> <job> <subject>  optional public data as JSON. See data --help
  ${NAME} proof                        what the engines in this package could reach: nothing

  --json                 everything that is known about a page, as JSON
  --embed                public X post preview or Reddit title and attribution, without replies
  --no-links             leave the addresses of links out
  --sharp                less clutter: a small model, taught on pages marked by hand, goes over the content once more
  --look                 of a PDF also what is written in its pictures (tables that are one), and scans anew; a second or more for each
  --foot                 also hours, phone, mail and address that stand only in a page's head or foot
  --no-browser           never open the browser on this computer
  --browser              open every page in it
  --timeout <seconds>    how long a page may take (20); a scan on this computer may take two minutes
  --private              also read addresses inside your own network
  --yes                  connect and disconnect without asking

  crawl: --max <pages> (200)  --depth <links> (3)  --include <part of a path>  --exclude <part of a path>  --out <folder> one file a page
         --at-once <requests> at the most (16; it begins with eight and goes up while the site stays quick)  --delay <ms> between two requests (0)
         --robots             follow robots.txt rules and delays (off by default)
         --attachments        list embedded documents and content images, follow them on a crawl
  drill: --live          also open the page in the browser on this computer and listen to what it asks for
         --twice         and open it a second time: what does the browser's cache save?   --files <programs> to read (200)
  do:    --want <shape>  how the data shall look: '[{ "plan": text, "price": number }]'   --turns <questions> to the model at the most (15)
         --recipe <file> the steps of a task that worked are written there; the next time it begins with them, and the model only reads the answer
         needs a model: COLDBLOOD_MODEL (its name), COLDBLOOD_MODEL_URL (http://127.0.0.1:11434/v1, Ollama on this computer), COLDBLOOD_MODEL_KEY,
         COLDBLOOD_MODEL_EFFORT (how long it thinks: none, low ...). An AI agent needs none: connected, it uses the page itself
`;

const {
  values: v,
  positionals: [first, ...rest],
} = (() => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        json: { type: "boolean" },
        sources: { type: "string", multiple: true },
        saved: { type: "string" },
        paid: { type: "boolean" },
        "max-cost": { type: "string" },
        embed: { type: "boolean" },
        "no-links": { type: "boolean" },
        foot: { type: "boolean" },
        sharp: { type: "boolean" },
        look: { type: "boolean" },
        "no-browser": { type: "boolean" },
        browser: { type: "boolean" },
        private: { type: "boolean" },
        timeout: { type: "string" },
        max: { type: "string" },
        depth: { type: "string" },
        delay: { type: "string" },
        robots: { type: "boolean" },
        attachments: { type: "boolean" },
        "at-once": { type: "string" },
        live: { type: "boolean" },
        twice: { type: "boolean" },
        files: { type: "string" },
        want: { type: "string" },
        turns: { type: "string" },
        recipe: { type: "string" },
        out: { type: "string" },
        include: { type: "string", multiple: true },
        exclude: { type: "string", multiple: true },
        yes: { type: "boolean", short: "y" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (e) {
    return bad(`${(e as Error).message.split(". ")[0]} (--help lists all of them)`); // (what stands behind that is about writing programs)
  }
})();
const number = (s: string | undefined) => (s === undefined ? undefined : Number(s) >= 0 ? Number(s) : bad(`not a number: ${s}`));
function bad(why: string): never {
  console.error(`${NAME}: ${why}`);
  process.exit(2);
}
/** Git Bash on Windows turns "/docs" into a folder of its own before a program sees it, "C:/Program Files/Git/docs": no path of a website begins like that. */
function inPath(part: string): string {
  const meant = part.replace(/^[a-z]:\/(?:[^/]+\/)*?[^/]*(?:git|msys\d*|cygwin\d*)(?=\/)/i, "");
  return /^[a-z]:\//i.test(meant) ? bad(`your shell made "${part}" of a part of an address: write it without its first slash`) : meant;
}
const options = {
  browser: v.browser ? "always" : v["no-browser"] ? "never" : "auto",
  private: v.private,
  attachments: v.attachments,
  foot: v.foot,
  sharp: v.sharp,
  look: v.look,
  timeoutMs: v.timeout ? number(v.timeout)! * 1000 : undefined,
} as const;
/** Pages that are pictures take their time, and whoever waits sees how far it is: at a terminal in one line, in a pipe one word when it begins. */
const looking = (done: number, of: number) => {
  if (process.stderr.isTTY) process.stderr.write(`\r${NAME}: ${done} of ${of} pictures are read, letter by letter`);
  else if (!done) console.error(`${NAME}: ${of} pictures of print are read letter by letter, which takes a while`);
};
const json = (value: unknown) => JSON.stringify(value, null, process.stdout.isTTY ? 2 : undefined);
const report = (a: Autopsy) => {
  const wide = Math.max(4, ...a.found.map((f) => f.name.length)),
    kinds = [...new Set(a.found.map((f) => f.kind))];
  return [
    `${a.url}  HTTP ${a.status}`,
    ...kinds.flatMap((k) =>
      a.found.filter((f) => f.kind === k).map((f, i) => `  ${(i ? "" : k).padEnd(12)}${f.name.padEnd(wide + 2)}${f.where}`),
    ),
    ...a.notes.map((n) => `  (${n})`),
  ].join("\n");
};

/** Ended from outside (Ctrl+C, an agent that closes): the browser and its profile go first. */
function onEnd(clear: () => Promise<void>): void {
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
    process.once(s, () => void clear().finally(() => process.exit(128 + constants.signals[s])));
}

async function main(): Promise<void> {
  if (v.version) return console.log(VERSION);
  if (v.sources && first !== "mcp") bad("--sources belongs to mcp");
  if (first === "data") {
    const { dataCommand } = await import("./data-command.ts");
    return dataCommand(rest, v);
  }
  if (v.paid || v["max-cost"] !== undefined || v.saved !== undefined) bad("--paid, --max-cost and --saved belong to data");
  if (v.help || !first) return console.log(HELP);
  if (v.embed && ["mcp", "connect", "disconnect", "proof", "autopsy", "drill", "do", "contacts", "crawl"].includes(first))
    bad("--embed takes an X or Reddit post URL");
  if (first === "mcp") {
    const [{ serve, stop }] = await Promise.all([import("./mcp.ts"), import("./engines.ts")]);
    onEnd(stop);
    const sources = v.sources && (await import("./sources.ts")).sourceNames(v.sources.flatMap((s) => s.split(",")));
    return serve({ browser: !v["no-browser"], private: v.private === true, sources });
  }
  if (first === "connect" || first === "disconnect")
    return (await import("./connect.ts")).connect(first === "connect", v.yes === true, rest);
  if (first === "proof") return console.log((await import("./proof.ts")).proof());
  const lib = await import("./index.ts");
  onEnd(() => lib.closeChrome(true));
  try {
    await use(lib, first);
  } finally {
    await lib.closeChrome();
    lib.closeConnections();
  }
}

async function use({ autopsy, contacts, crawl, drill, read, task }: typeof import("./index.ts"), what: string): Promise<void> {
  const { unlinked } = await import("./page.ts"),
    { withAttachments } = await import("./attachments.ts"),
    text = (r: Result) => (v["no-links"] ? unlinked(withAttachments(r)) : withAttachments(r));
  if (what === "autopsy") {
    if (!rest.length) bad("which website?");
    const all = await Promise.all(
        rest.map((site) =>
          autopsy(site, options).catch((e: Error) => {
            console.error(`${NAME}: ${e.message}`);
            process.exitCode = 1;
            return undefined;
          }),
        ),
      ),
      found = all.filter((a) => a !== undefined);
    return console.log(v.json ? json(rest.length > 1 ? found : (found[0] ?? null)) : found.map(report).join("\n\n"));
  }
  if (what === "drill") {
    if (!rest.length) bad("which website?");
    const { drillText } = await import("./drill.ts");
    for (const [i, site] of rest.entries())
      try {
        const d = await drill(site, { ...options, live: v.live, twice: v.twice, files: number(v.files) });
        console.log(`${i ? "\n" : ""}${v.json ? json(d) : drillText(d)}`);
      } catch (e) {
        console.error(`${NAME}: ${(e as Error).message}`);
        process.exitCode = 1;
      }
    return;
  }
  if (what === "do") {
    const [site, ...words] = rest,
      {
        COLDBLOOD_MODEL: name,
        COLDBLOOD_MODEL_URL: url = "http://127.0.0.1:11434/v1",
        COLDBLOOD_MODEL_KEY: key,
        COLDBLOOD_MODEL_EFFORT: effort,
      } = process.env;
    if (!site || !words.length)
      bad(`where, and what? For example: ${NAME} do quotes.toscrape.com "How many quotes by Albert Einstein are there?"`);
    if (!name)
      bad(
        "this needs a model: COLDBLOOD_MODEL=<its name>, and COLDBLOOD_MODEL_URL and COLDBLOOD_MODEL_KEY unless it is Ollama on this computer",
      );
    const t = await task(site, words.join(" "), {
      model: { url, name, key, effort },
      want: v.want,
      turns: number(v.turns),
      timeoutMs: options.timeoutMs,
      private: v.private,
      recipe: v.recipe && existsSync(v.recipe) ? JSON.parse(readFileSync(v.recipe, "utf8")) : undefined,
      onStep: (s) => console.error(`${((s.at + s.ms) / 1000).toFixed(1).padStart(6)} s  ${s.ok ? "" : "not done: "}${s.said}`),
    });
    if (v.recipe && t.recipe) writeFileSync(v.recipe, `${JSON.stringify(t.recipe, null, 2)}\n`);
    console.log(
      v.json
        ? JSON.stringify(t, null, 2)
        : [t.answer, t.data !== null && typeof t.data !== "string" ? JSON.stringify(t.data, null, 2) : t.data].filter(Boolean).join("\n\n"),
    );
    if (t.notSeen.length) console.error(`${NAME}: on none of the pages it has seen: ${t.notSeen.slice(0, 10).join(", ")}`);
    if (!t.done) {
      console.error(`${NAME}: not done: ${t.why}`);
      process.exitCode = 1;
    }
    return;
  }
  if (what === "contacts") return console.log(json(await contacts(rest[0] ?? bad("which website?"), options)));
  if (what === "crawl") {
    if (v.out) mkdirSync(v.out, { recursive: true });
    // (written beside the crawl: one after the other, they held up what the site had answered meanwhile)
    const files: Promise<void>[] = [];
    let broke: Error | undefined;
    const run = v.out ? (await import("./crawl.ts")).walk : crawl;
    const c = await run(rest[0] ?? bad("which website?"), {
      ...options,
      max: number(v.max),
      depth: number(v.depth),
      delayMs: number(v.delay),
      robots: v.robots,
      atOnce: number(v["at-once"]),
      include: v.include?.map(inPath),
      exclude: v.exclude?.map(inPath),
      onPage(page, n) {
        if (broke) throw broke; // (a full disk: not one page more)
        console.error(`${String(n).padStart(4)}  ${page.url}  (${page.markdown.length} letters)`);
        if (v.out)
          files.push(
            writeFile(
              join(v.out, `${String(n).padStart(4, "0")}-${fileName(page.url)}.md`),
              `---\nurl: ${page.url}\ntitle: ${JSON.stringify(page.title)}\n---\n\n${text(page)}\n`,
            ).catch((e: Error) => void (broke ??= e)),
          );
      },
    });
    await Promise.all(files);
    if (broke) throw broke;
    const total = "pages" in c ? c.pages.length : c.count;
    if ("pages" in c) console.log(v.json ? json(c) : c.pages.map((p) => `<!-- ${p.url} -->\n\n${text(p)}`).join("\n\n---\n\n"));
    console.error(
      `${total} pages read${c.skipped.length ? `, ${c.skipped.length} not (${count(c.skipped.map((s) => s.why))})` : ""}${c.stopped ? `; stopped: ${c.stopped}` : ""}${c.left ? `; ${c.left} more addresses are known (--max)` : ""}`,
    );
    if (!total) process.exitCode = 1;
    return;
  }
  for (const [i, target] of [what, ...rest].entries()) {
    try {
      let looked = false;
      const r = await read(target, { ...options, embed: v.embed, onLook: (done, of) => ((looked = true), looking(done, of)) }).finally(
        () => looked && process.stderr.isTTY && process.stderr.write("\n"),
      );
      if (i) console.log("\n---\n");
      console.log(v.json ? json(r) : text(r));
      for (const n of r.notes) console.error(`${NAME}: ${n}`);
    } catch (e) {
      console.error(`${NAME}: ${(e as Error).message}`);
      process.exitCode = 1;
    }
  }
}
const fileName = (url: string) => {
  const u = new URL(url);
  return (
    (u.pathname + u.search)
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "index"
  );
};
const count = (all: string[]) =>
  [...Map.groupBy(all, (x) => x)]
    .map(([k, l]) => `${l.length} ${k}`)
    .slice(0, 4)
    .join(", ");

main().catch((e: Error) => {
  console.error(`${NAME}: ${e.message}`);
  process.exitCode = 1;
});
