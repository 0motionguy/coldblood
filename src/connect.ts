// One command that enters Coldblood into the AI agents on this computer, and takes it out again. It shows first what it would do. Claude Code and Codex are asked through their
// own commands, the others through their settings file: into its text only our own entry is written, every other byte stays as it is. An entry somebody made by hand is left alone.
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join, sep } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { NAME } from "./version.ts";

const WINDOWS = process.platform === "win32",
  COPY = `.before-${NAME}`;
type Start = { command: string; args: string[] };
type Agent = { name: string } & (
  | {
      program: string;
      add: string[];
      remove: string[];
      /** Asks whether it has one, where a second one would replace it without a word. */ has?: string[];
    }
  | { file: string; /** The names that lead to the place for such programs. */ key: string[]; entry: Record<string, unknown> }
);

/** How an agent starts this program: straight from where it is installed (a tenth of a second), or through npx when it was only borrowed for this one run (two seconds, and five times the memory). */
function start(): Start & { borrowed: boolean } {
  const own = fileURLToPath(new URL("./cli.js", import.meta.url)),
    borrowed = /[\\/](?:_npx|dlx-[^\\/]+|bunx-[^\\/]+|dlx)[\\/]/.test(own);
  return borrowed
    ? { command: "npx", args: ["-y", NAME, "mcp"], borrowed }
    : { command: lasting(process.execPath), args: [lasting(own), "mcp"], borrowed };
}
const VERSIONED = new RegExp(`${NAME}(?:@|[\\\\/])\\d`);
/**
 * A file under a name that outlives its next update: Homebrew, Scoop and pnpm give each version a folder of its own and keep a link in front of it. (What a version manager for
 * Node puts in front may live no longer than one window, so everything else stands where it really is.) `started`: how this program was called.
 */
export function lasting(path: string, started = process.argv[1] ?? ""): string {
  const own = existsSync(path) ? realpathSync(path) : path,
    others = [own.replace(/\/Cellar\/([^/]+)\/[^/]+\//, "/opt/$1/"), own.replace(/(\\scoop\\apps\\[^\\]+\\)[^\\]+\\/i, "$1current\\")];
  if (VERSIONED.test(own)) {
    const word = find(NAME),
      to = word && /(?:%~?dp0%?|\$basedir)[\\/]([^"\n]*?cli\.js)"/.exec(readFileSync(word, "latin1"))?.[1];
    others.push(started, to ? join(dirname(word), to) : "");
  }
  return (
    others.find((other) => other && other !== own && !VERSIONED.test(other) && existsSync(other) && realpathSync(other) === own) ?? own
  );
}

/** The agents that are on this computer. */
function agents({ command, args }: Start): Agent[] {
  const home = homedir(),
    config = process.env.XDG_CONFIG_HOME || join(home, ".config"),
    apps = WINDOWS
      ? process.env.APPDATA || join(home, "AppData", "Roaming")
      : process.platform === "darwin"
        ? join(home, "Library", "Application Support")
        : config;
  const own = (name: string, word: string, scope: string[], has?: string[]): Agent[] => {
    const program = find(word);
    return program
      ? [{ name, program, add: ["mcp", "add", ...scope, NAME, "--", command, ...args], remove: ["mcp", "remove", ...scope, NAME], has }]
      : [];
  };
  const file = (
    name: string,
    folder: string,
    rest: string,
    entry: Record<string, unknown> = { command, args },
    ...key: string[]
  ): Agent[] => {
    if (!uses(folder)) return [];
    const at = join(folder, rest);
    return [{ name, file: !existsSync(at) && existsSync(`${at}c`) ? `${at}c` : at, key: key.length ? key : ["mcpServers"], entry }]; // (some keep it as .jsonc)
  };
  const vscode = join(apps, "Code", "User"),
    whole = { type: "local", command: [command, ...args], enabled: true };
  return [
    ...own("Claude Code", "claude", ["--scope", "user"]),
    ...own("Codex", "codex", [], ["mcp", "get", NAME]),
    ...file("Cursor", join(home, ".cursor"), "mcp.json"),
    ...file("VS Code", vscode, "mcp.json", { type: "stdio", command, args }, "servers"),
    ...file("Claude Desktop", join(apps, "Claude"), "claude_desktop_config.json"),
    ...file("Gemini CLI", join(home, ".gemini"), "settings.json"),
    ...file("Antigravity", join(home, ".gemini", "config"), "mcp_config.json"),
    ...file("Windsurf", join(home, ".codeium", "windsurf"), "mcp_config.json"),
    ...file("Devin", join(WINDOWS ? apps : config, "devin"), "mcp_config.json", { command, args, transport: "stdio" }),
    ...file("Kiro", join(home, ".kiro"), join("settings", "mcp.json")),
    ...file("Zed", join(WINDOWS ? apps : config, WINDOWS ? "Zed" : "zed"), "settings.json", undefined, "context_servers"), // (hands it on to the agents that run inside it)
    ...file("Copilot CLI", join(home, ".copilot"), "mcp-config.json", { type: "local", command, args, tools: ["*"] }),
    ...file("OpenCode", join(config, "opencode"), "opencode.json", whole, "mcp"),
    ...file("Kilo Code", join(config, "kilo"), "kilo.json", whole, "mcp"),
    ...file("Cline", join(vscode, "globalStorage", "saoudrizwan.claude-dev", "settings"), "cline_mcp_settings.json"),
    ...file("Cline CLI", join(home, ".cline", "data", "settings"), "cline_mcp_settings.json"),
    ...file("Amp", join(config, "amp"), "settings.json", undefined, "amp.mcpServers"),
    ...file("Droid", join(home, ".factory"), "mcp.json", { type: "stdio", command, args }),
    ...file("Junie", join(home, ".junie"), join("mcp", "mcp.json")),
    ...file("Kimi Code", join(home, ".kimi-code"), "mcp.json"),
    ...file("Pi", join(home, ".pi", "agent"), "mcp.json"),
    ...file("OpenClaw", join(home, ".openclaw"), "openclaw.json", undefined, "mcp", "servers"),
    ...file("LM Studio", join(home, ".lmstudio"), "mcp.json"),
  ];
}
/** Whether an agent lives in this folder. One with nothing but skills in it was made by whoever installed those, for agents that are not there. */
const uses = (folder: string) =>
  existsSync(folder) &&
  readdirSync(folder)
    .filter((f) => f !== ".DS_Store")
    .join() !== "skills";
function find(word: string): string | undefined {
  for (const folder of (process.env.PATH ?? "").split(delimiter))
    for (const end of WINDOWS ? [".exe", ".cmd"] : [""]) {
      const at = join(folder, word + end);
      if (folder && existsSync(at) && statSync(at).isFile()) return at;
    }
}
const quoted = (s: string) => (/^[\w.:\\/@=-]+$/.test(s) ? s : `"${s}"`),
  line = (words: string[]) => words.map(quoted).join(" ");

/** Asks an agent's own command; its words when it says no. */
function ask(program: string, args: string[]): string | undefined {
  // (a .cmd runs only inside a command line; nothing in it comes from outside)
  const r = /\.cmd$/i.test(program)
    ? spawnSync(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", `"${line([program, ...args])}"`], {
        encoding: "utf8",
        windowsVerbatimArguments: true,
        windowsHide: true,
        timeout: 60_000,
      })
    : spawnSync(program, args, { encoding: "utf8", windowsHide: true, timeout: 60_000 });
  return r.status === 0
    ? undefined
    : (r.error?.message ?? (`${r.stderr}${r.stdout}`.trim().split("\n")[0] || `it ended with ${r.status ?? r.signal}`));
}

/** A value in the text of a settings file: where it stands and what it says; of an object also each member, with the place where its name begins. */
type Place = { from: number; to: number; is: any; members?: Map<string, Place & { name: number }> };
/** Reads JSON, with comments and with commas too many, and remembers the places. Throws at anything else. */
function placed(text: string, at = 0): Place {
  const blank = /(?:\s|\/\/[^\n]*|\/\*[^]*?\*\/)*/y,
    word = /"(?:[^"\\]|\\[^])*"|[^\s{}[\],:"/]+/y;
  const next = () => {
      blank.lastIndex = at;
      blank.exec(text);
      return text[(at = blank.lastIndex)];
    },
    need = (c: string) => {
      if (next() !== c) throw new Error(`${c} is missing`);
      at++;
    };
  const one = (): any => {
    word.lastIndex = at;
    const w = word.exec(text)?.[0];
    at += w?.length ?? 0;
    return JSON.parse(w ?? "");
  };
  const value = (): Place => {
    const c = next(),
      from = at;
    if (c !== "{" && c !== "[") return { is: one(), from, to: at };
    const members = c === "{" ? new Map<string, Place & { name: number }>() : undefined,
      is: any = members ? Object.create(null) : [],
      end = members ? "}" : "]";
    for (at++; next() !== end; ) {
      const name = at,
        key = members && one();
      if (members) need(":");
      const v = value();
      if (members) {
        members.set(key, { ...v, name });
        is[key] = v.is;
      } else is.push(v.is);
      if (next() !== end) need(",");
    }
    return { is, from, to: ++at, members };
  };
  const all = value();
  if (next() !== undefined) throw new Error("more than one value");
  return all;
}

/** A settings file that holds this entry and nothing else. */
const alone = (key: string[], entry: unknown): string =>
  `${ascii(
    JSON.stringify(
      [...key, NAME].reduceRight((x, k) => ({ [k]: x }), entry),
      null,
      2,
    ),
  )}\n`;
const ascii = (s: string) => s.replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
/** `text`: what the file says then, where it changes; null for one that came with this entry and goes with it. `first`: until now it knew nothing of this program. */
type Plan = { says: string; at: string; text?: string | null; first?: boolean };
/** What becomes of a settings file. */
function planned(path: string, key: string[], entry: Record<string, unknown>, enter: boolean): Plan {
  const there = existsSync(path);
  if (!there && lstatSync(path, { throwIfNoEntry: false })) return { says: "a link that leads nowhere: it stays as it is", at: path };
  // (byte by byte, so that whatever else stands in it comes out as it went in)
  const at = there ? realpathSync(path) : path,
    before = there ? readFileSync(at, "latin1") : "",
    mark = before.startsWith("\u00ef\u00bb\u00bf") ? 3 : 0,
    by = (why: string) => ({
      at,
      says: `${why}: it stays as it is.${enter ? ` By hand, under ${key.map((k) => `"${k}"`).join(" and ")}: "${NAME}": ${JSON.stringify(entry)}` : ""}`,
    });
  let all: Place;
  try {
    all = before.slice(mark).trim() ? placed(before, mark) : { is: {}, from: 0, to: 0, members: new Map() };
  } catch {
    return by("not plain JSON");
  }
  // as far as the way there is made already
  const way: (Place & { name: number })[] = [];
  let group = all;
  for (const k of key) {
    const next = group.members?.get(k);
    if (!next) break;
    way.push(next);
    group = next;
  }
  if (!group.members) return by("not in the form that was expected");
  const depth = way.length,
    own = depth === key.length ? group.members.get(NAME) : undefined;
  if (!enter) {
    if (!own) return { at, says: "was not there" };
    const copy = existsSync(at + COPY) && readFileSync(at + COPY, "latin1"); // the place for such programs goes too when it came with this one
    if (copy === false && before === alone(key, own.is)) return { at, says: "done", text: null };
    return { at, says: "done", text: way.map((place) => without(before, place)).find((text) => text === copy) ?? without(before, own) };
  }
  if (own && isDeepStrictEqual({ ...own.is }, plain(entry))) return { at, says: "is there already" };
  if (own && !ours(own.is, entry)) return { at, says: `has one of its own: it stays as it is ("${NAME} disconnect" takes it out)` };
  // written the way the rest of the file is: its step to the right, its ends of lines, or all in one line
  const step = /\n([ \t]+)"/.exec(before)?.[1] ?? "  ",
    flat = all.to > all.from && !before.trim().includes("\n") && all.members!.size > 0,
    end = flat ? "" : before.includes("\r\n") ? "\r\n" : "\n";
  const words = (depth: number) =>
    ascii(flat ? JSON.stringify(entry) : JSON.stringify(entry, null, step).replaceAll("\n", end + step.repeat(depth)));
  const gap = (depth: number) => (flat ? "" : end + step.repeat(depth)),
    colon = flat ? ":" : ": ";
  if (own) return { at, says: "done", text: before.slice(0, own.from) + words(key.length + 1) + before.slice(own.to) };
  /** What is missing of the way there, and the entry at its end. */
  const rest = (d: number): string =>
    d === key.length ? `"${NAME}"${colon}${words(d + 1)}` : `"${key[d]}"${colon}{${gap(d + 2)}${rest(d + 1)}${gap(d + 1)}}`;
  if (!before.slice(mark).trim()) return { at, says: "done", first: true, text: before.slice(0, mark) + alone(key, entry) };
  return {
    at,
    says: "done",
    first: true,
    text: `${before.slice(0, group.from + 1)}${gap(depth + 1)}${rest(depth)}${group.members.size ? "," : gap(depth)}${before.slice(group.from + 1)}`,
  };
}
const plain = (x: object) => JSON.parse(JSON.stringify(x));
/** An entry this command wrote, or one that differs from it only in how the program is started. One with anything added by hand is somebody's own. */
const ours = (is: any, entry: Record<string, unknown>) => {
  const bare = (x: any) => ({ ...plain(x), command: 0, args: 0 });
  return !!is && typeof is === "object" && isDeepStrictEqual(bare(is), bare(entry)) && [is.command, is.args ?? []].flat().at(-1) === "mcp";
};
/** The text without this member, and with it one comma and the blanks in front. */
function without(text: string, own: Place & { name: number }): string {
  const from = text.slice(0, own.name).trimEnd().length,
    behind = /^\s*,/.exec(text.slice(own.to));
  if (behind) return text.slice(0, from) + text.slice(own.to + behind[0].length);
  const first = text[from - 1] !== ",",
    rest = text.slice(own.to);
  return text.slice(0, first ? from : from - 1) + (first ? rest.trimStart() : rest);
}
/** Whole or not at all, and as closed to others as it was. The file as it was before the first time stays beside it, until it is that way again. */
function write({ at, text, first }: Plan): void {
  if (text === undefined) return;
  if (text === null) return rmSync(at);
  const there = existsSync(at),
    copy = at + COPY,
    next = `${at}.${process.pid}.tmp`;
  mkdirSync(dirname(at), { recursive: true });
  if (first && there && !existsSync(copy)) copyFileSync(at, copy);
  try {
    writeFileSync(next, text, { encoding: "latin1", ...(there && { mode: statSync(at).mode }) });
    renameSync(next, at);
  } catch (e) {
    rmSync(next, { force: true });
    throw e;
  }
  if (existsSync(copy) && readFileSync(copy, "latin1") === text) rmSync(copy, { force: true });
}

/** `only`: these agents alone, by their names. */
export async function connect(enter: boolean, yes: boolean, only: string[] = []): Promise<void> {
  const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, ""),
    from = start(),
    known = agents(from),
    all = known.filter((a) => !only.length || only.some((w) => letters(a.name).startsWith(letters(w))));
  const odd = only.find((w) => !letters(w) || !known.some((a) => letters(a.name).startsWith(letters(w))));
  if (odd !== undefined)
    throw new Error(
      `no agent "${odd}" was found on this computer${known.length ? `; there is ${known.map((a) => a.name).join(", ")}` : ""}`,
    );
  const wide = Math.max(12, ...all.map((a) => a.name.length)) + 2,
    near = (path: string) => (path.startsWith(homedir() + sep) ? `~${path.slice(homedir().length)}` : path);
  const show = (a: Agent, what: string) => console.log(`  ${a.name.padEnd(wide)}${what}`);
  if (!all.length)
    return console.log(
      `No agent was found that ${NAME} knows. Any program that speaks MCP starts it with:  ${line([from.command, ...from.args])}`,
    );
  const own = line([from.command, ...from.args]),
    word = (a: { program: string }) => /([\w-]+)(?:\.\w+)?$/.exec(a.program)![1],
    HAS = `has one already: it stays as it is ("${NAME} disconnect" takes it out)`;
  console.log(enter ? `These agents would get ${NAME}, and start it with  ${own}\n` : `${NAME} would be taken out of these agents\n`);
  const plans = all.map((a) => {
    if ("file" in a) return planned(a.file, a.key, a.entry, enter);
    return enter && a.has && ask(a.program, a.has) === undefined ? { says: HAS } : undefined;
  });
  all.forEach((a, i) => {
    const plan = plans[i],
      stays = plan && !("text" in plan) ? `  (${plan.says})` : "";
    show(a, "file" in a ? near(a.file) + stays : `${word(a)} ${line(enter ? a.add : a.remove).replace(own, "...")}${stays}`);
  });
  if (all.some((a) => "file" in a))
    console.log(`\nIn a settings file only its own entry is touched${enter ? `; the file as it was stays beside it, as ...${COPY}` : ""}.`);
  if (from.borrowed && enter)
    console.log(
      `\nInstalled, it answers many times sooner and takes a fifth of the memory:  npm install -g ${NAME}  and then  ${NAME} connect`,
    );
  if (!yes) {
    if (!process.stdin.isTTY) return console.log(`\nNothing was changed. With --yes it goes ahead.`);
    const talk = createInterface({ input: process.stdin, output: process.stdout }),
      said = await talk.question("\nGo ahead? [y/N] ");
    talk.close();
    if (!/^y(?:es)?$/i.test(said.trim())) return console.log("Nothing was changed.");
  }
  console.log("");
  all.forEach((a, i) => {
    const plan = plans[i];
    let what: string;
    try {
      if (plan) {
        if ("at" in plan) write(plan);
        what = plan.says;
      } else {
        const no = "program" in a ? ask(a.program, enter ? a.add : a.remove) : undefined;
        what = !no ? "done" : enter && /already exists/i.test(no) ? HAS : `it says: ${no}`;
      }
    } catch (e) {
      what = `it could not be written: ${(e as Error).message}`;
    }
    show(a, what);
  });
  console.log(
    enter
      ? `\nNew sessions of these agents have read_page, crawl_site, inspect_site, drill_site and find_contacts. Out again with:  ${from.borrowed ? "npx " : ""}${NAME} disconnect`
      : "",
  );
}
