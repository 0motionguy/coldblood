// Entering Coldblood into the agents of a made-up computer and taking it out again: it says first what it would do, touches nothing else, and leaves the way back.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { lasting } from "../src/connect.ts";

const WINDOWS = process.platform === "win32",
  box = mkdtempSync(join(tmpdir(), "cold blood ")),
  COPY = ".before-coldblood";
let home = "",
  bin = "",
  apps = "",
  n = 0;
beforeEach(() => {
  home = join(box, `home ${++n}`);
  bin = join(home, "bin");
  apps = WINDOWS
    ? join(home, "roaming")
    : process.platform === "darwin"
      ? join(home, "Library", "Application Support")
      : join(home, ".config");
  mkdirSync(bin, { recursive: true });
});
after(() => rmSync(box, { recursive: true, force: true }));
const put = (path: string, text: string | Buffer) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const cursor = () => join(home, ".cursor", "mcp.json"),
  desktop = () => join(apps, "Claude", "claude_desktop_config.json"),
  code = () => join(apps, "Code", "User", "mcp.json"),
  gemini = () => join(home, ".gemini", "settings.json");
/** An agent's own command that writes down what it was asked, and says no to one kind of question. */
function program(name: string, no = "", to = "get") {
  if (WINDOWS)
    put(
      join(bin, `${name}.cmd`),
      `@echo off\r\necho %*>> "%~dp0${name}.log"\r\nif "%2"=="${to}" (\r\necho ${no} 1>&2\r\nexit /b 1\r\n)\r\n`,
    );
  else {
    put(join(bin, name), `#!/bin/sh\necho "$@" >> "\${0%/*}/${name}.log"\nif [ "$2" = "${to}" ]; then echo "${no}" >&2; exit 1; fi\n`);
    chmodSync(join(bin, name), 0o755);
  }
}
const asked = (name: string) =>
  readFileSync(join(bin, `${name}.log`), "utf8")
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim());
const run = (...args: string[]) => {
  const r = spawnSync(process.execPath, ["--no-warnings", "src/cli.ts", ...args], {
    encoding: "utf8",
    input: "",
    env: { ...process.env, HOME: home, USERPROFILE: home, APPDATA: apps, XDG_CONFIG_HOME: "", PATH: bin },
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};

test("no agent on the computer: it says how any other one starts it", () => {
  assert.match(run("connect", "--yes"), /No agent was found[^]*mcp/);
});

test("without a yes it only shows what it would do", () => {
  const before = `{ "mcpServers": {} }`;
  program("claude");
  mkdirSync(dirname(cursor()));
  put(desktop(), before);
  put(gemini(), "{ this is no JSON");
  const said = run("connect");
  for (const name of ["Claude Code", "Cursor", "Claude Desktop", "Gemini CLI"]) assert.ok(said.includes(name), name);
  assert.ok(
    /start it with .*cli\.js"? mcp\n/.test(said) &&
      said.includes("claude mcp add --scope user coldblood -- ...\n") &&
      said.includes(join("~", ".cursor", "mcp.json")) &&
      said.includes("Nothing was changed. With --yes"),
    said,
  );
  assert.match(said, /Gemini CLI .*\(not plain JSON: it stays as it is/, "what will not happen is said before the question");
  assert.ok(!said.includes("Codex") && !said.includes("Windsurf"), "what is not there is not named");
  assert.deepEqual([existsSync(cursor()), readFileSync(desktop(), "utf8"), existsSync(join(bin, "claude.log"))], [false, before, false]);
});

test("with a yes each agent has it, and out again without a trace: every other byte of a settings file stays", () => {
  const files: [string, () => string, Buffer][] = [
    [
      "the ends of its lines, a number too long for JavaScript, a letter in an old encoding, a name that stands twice",
      desktop,
      Buffer.from(
        '{\r\n    "number": 12345678901234567890,\r\n    "ratio": 1.0,\r\n    "mcpServers": {\r\n        "other": { "command": "x", "args": ["1", "2"], "env": { "WHO": "J\u00fcrgen" } },\r\n        "twice": { "command": "a" },\r\n        "twice": { "command": "b" }\r\n    }\r\n}\r\n',
        "latin1",
      ),
    ],
    [
      "comments and a comma too many",
      code,
      Buffer.from('{\n  // mine: "servers" {\n  "inputs": [],\n  "servers": {\n    "mine": { "command": "a" }, // the last one\n  },\n}\n'),
    ],
    ["all in one line", gemini, Buffer.from('{"theme":"dark","mcpServers":{"other":{"command":"x"}},"last":[1,2]}')],
  ];
  mkdirSync(dirname(cursor()));
  for (const [, path, text] of files) put(path(), text);
  if (!WINDOWS) chmodSync(gemini(), 0o600);
  const said = run("connect", "--yes"),
    entry = json(cursor()).mcpServers.coldblood;
  assert.ok(
    realpathSync(entry.command) === realpathSync(process.execPath) && entry.args[0].endsWith("cli.js") && entry.args[1] === "mcp",
    JSON.stringify(entry),
  );
  assert.deepEqual([json(desktop()).mcpServers.coldblood, json(gemini()).mcpServers.coldblood], [entry, entry]);
  assert.ok(readFileSync(code(), "utf8").includes('\n    "coldblood": {\n      "type": "stdio",\n'), readFileSync(code(), "utf8"));
  assert.ok(
    readFileSync(desktop(), "latin1").includes('\r\n        "coldblood": {\r\n            "command": '),
    "with the file's own step to the right",
  );
  assert.ok(
    !readFileSync(gemini(), "latin1").includes("\n") && !/[^\r]\n/.test(readFileSync(desktop(), "latin1")),
    "written the way the rest is",
  );
  if (!WINDOWS) assert.equal(statSync(gemini()).mode & 0o777, 0o600, "as closed to others as it was");
  for (const [what, path, text] of files) {
    const now = readFileSync(path()),
      own = /\s*"coldblood": ?\{[^]*?\}(?:,(?=\s*"|\s*\/\/)|)/.exec(now.toString("latin1"))![0];
    assert.equal(now.toString("latin1").replace(own, ""), text.toString("latin1"), what);
    assert.ok(readFileSync(path() + COPY).equals(text), "the copy beside it");
  }
  assert.match(run("connect", "--yes"), /Cursor +is there already/);
  assert.ok(/Claude Desktop +done/.test(said));
  const out = run("disconnect", "--yes");
  for (const [what, path, text] of files)
    assert.deepEqual([readFileSync(path()).equals(text), existsSync(path() + COPY)], [true, false], what);
  assert.ok(/Claude Desktop +done/.test(out) && !out.includes("New sessions"), out);
  assert.match(run("disconnect", "--yes"), /Cursor +was not there/);
});

test("a file that knew nothing of such programs is as it was, and Zed gets it where Zed looks for it", () => {
  const zed = join(WINDOWS ? apps : join(home, ".config"), WINDOWS ? "Zed" : "zed", "settings.json"),
    text = '// Zed settings\n{\n  "theme": "One Dark", // mine\n  "buffer_font_size": 15,\n}\n';
  put(zed, text);
  put(gemini(), "{}");
  run("connect", "--yes");
  assert.match(
    readFileSync(zed, "utf8"),
    /^\/\/ Zed settings\n\{\n  "context_servers": \{\n    "coldblood": \{\n      "command": .*\n      "args": \[\n[^]*?\n    \}\n  \},\n  "theme": "One Dark", \/\/ mine\n/,
  );
  run("disconnect", "--yes");
  assert.deepEqual(
    [readFileSync(zed, "utf8"), readFileSync(gemini(), "utf8"), existsSync(zed + COPY), existsSync(gemini() + COPY)],
    [text, "{}", false, false],
  );
});

test("each agent gets it where that agent looks for it and in the form it knows, and no trace is left afterwards", () => {
  const config = join(home, ".config"),
    user = join(apps, "Code", "User"),
    plain = (e: any) => [e.command, e.args],
    local = (e: any) => [e.command[0], e.command.slice(1), e.type, e.enabled];
  const places: [name: string, folder: string, file: string, key: string[], form?: (entry: any) => unknown, more?: unknown[]][] = [
    ["Cursor", join(home, ".cursor"), "mcp.json", ["mcpServers"]],
    ["VS Code", user, "mcp.json", ["servers"], (e) => [...plain(e), e.type], ["stdio"]],
    ["Claude Desktop", join(apps, "Claude"), "claude_desktop_config.json", ["mcpServers"]],
    ["Gemini CLI", join(home, ".gemini"), "settings.json", ["mcpServers"]],
    ["Antigravity", join(home, ".gemini", "config"), "mcp_config.json", ["mcpServers"]],
    ["Windsurf", join(home, ".codeium", "windsurf"), "mcp_config.json", ["mcpServers"]],
    ["Devin", join(WINDOWS ? apps : config, "devin"), "mcp_config.json", ["mcpServers"], (e) => [...plain(e), e.transport], ["stdio"]],
    ["Kiro", join(home, ".kiro"), join("settings", "mcp.json"), ["mcpServers"]],
    ["Copilot CLI", join(home, ".copilot"), "mcp-config.json", ["mcpServers"], (e) => [...plain(e), e.type, e.tools], ["local", ["*"]]],
    ["OpenCode", join(config, "opencode"), "opencode.json", ["mcp"], local, ["local", true]],
    ["Kilo Code", join(config, "kilo"), "kilo.json", ["mcp"], local, ["local", true]],
    ["Cline", join(user, "globalStorage", "saoudrizwan.claude-dev", "settings"), "cline_mcp_settings.json", ["mcpServers"]],
    ["Cline CLI", join(home, ".cline", "data", "settings"), "cline_mcp_settings.json", ["mcpServers"]],
    ["Amp", join(config, "amp"), "settings.json", ["amp.mcpServers"]],
    ["Droid", join(home, ".factory"), "mcp.json", ["mcpServers"], (e) => [...plain(e), e.type], ["stdio"]],
    ["Junie", join(home, ".junie"), join("mcp", "mcp.json"), ["mcpServers"]],
    ["Kimi Code", join(home, ".kimi-code"), "mcp.json", ["mcpServers"]],
    ["Pi", join(home, ".pi", "agent"), "mcp.json", ["mcpServers"]],
    ["OpenClaw", join(home, ".openclaw"), "openclaw.json", ["mcp", "servers"]],
    ["LM Studio", join(home, ".lmstudio"), "mcp.json", ["mcpServers"]],
  ];
  for (const [, folder] of places) put(join(folder, "log"), "");
  const said = run("connect", "--yes");
  for (const [name, folder, file, key, form = plain, more = []] of places) {
    assert.match(said, new RegExp(`\\n  ${name} +done\\n`), name);
    const entry = key.reduce((x, k) => x?.[k], json(join(folder, file)))?.coldblood,
      [command, args, ...rest] = form(entry) as [string, string[], ...unknown[]];
    assert.ok(
      realpathSync(command) === realpathSync(process.execPath) && args.length === 2 && args[0].endsWith("cli.js") && args[1] === "mcp",
      `${name}: ${JSON.stringify(entry)}`,
    );
    assert.deepEqual(rest, more, name);
  }
  run("disconnect", "--yes");
  for (const [name, folder, file] of places)
    assert.deepEqual([existsSync(join(folder, file)), existsSync(join(folder, file) + COPY)], [false, false], name);
});

test("a file that came with the entry stays when something else was written into it, and no copy of it is made", () => {
  mkdirSync(dirname(cursor()));
  run("connect", "--yes");
  put(cursor(), JSON.stringify({ ...json(cursor()), mine: 1 }, null, 2));
  assert.match(run("connect", "--yes"), /Cursor +is there already/);
  run("disconnect", "--yes");
  assert.deepEqual([json(cursor()), existsSync(cursor() + COPY)], [{ mcpServers: {}, mine: 1 }, false]);
});

test("a folder that holds nothing but skills is no agent, and a file with comments is taken where an agent has one", () => {
  put(join(home, ".kiro", "skills", "x", "SKILL.md"), "");
  put(join(home, ".codeium", "windsurf", "skills", "x", "SKILL.md"), "");
  const kilo = join(home, ".config", "kilo", "kilo.jsonc"),
    text = '{\n  // mine\n  "mcp": {}\n}\n';
  put(kilo, text);
  const said = run("connect", "--yes");
  assert.ok(/Kilo Code +done/.test(said) && !/Kiro|Windsurf/.test(said), said);
  assert.ok(readFileSync(kilo, "utf8").includes('// mine\n  "mcp": {\n    "coldblood": {') && !existsSync(kilo.slice(0, -1)));
  run("disconnect", "--yes");
  assert.equal(readFileSync(kilo, "utf8"), text);
});

test("a place two names deep: what is missing of the way there is made, and goes again", () => {
  const claw = join(home, ".openclaw", "openclaw.json");
  for (const text of [
    '{\n  "agents": { "list": [] }\n}\n',
    '{\n  "mcp": {\n    "timeout": 5\n  },\n  "agents": {}\n}\n',
    '{\n  "mcp": {\n    "servers": {\n      "mine": { "command": "a" }\n    }\n  }\n}\n',
    '{"mcp":{"servers":{}},"x":1}',
  ]) {
    put(claw, text);
    run("connect", "--yes");
    const now = json(claw),
      was = JSON.parse(text);
    assert.equal(now.mcp.servers.coldblood.args[1], "mcp", text);
    delete now.mcp.servers.coldblood;
    assert.deepEqual(now, { ...was, mcp: { ...was.mcp, servers: { ...was.mcp?.servers } } }, text);
    assert.ok(
      text.includes("\n")
        ? readFileSync(claw, "utf8").includes('\n      "coldblood": {\n        "command": ')
        : !readFileSync(claw, "utf8").includes("\n"),
      readFileSync(claw, "utf8"),
    );
    run("disconnect", "--yes");
    assert.deepEqual([readFileSync(claw, "utf8"), existsSync(claw + COPY)], [text, false]);
  }
});

test("the first copy is the one that stays, whatever happens afterwards", () => {
  put(desktop(), '{\n  "mcpServers": {\n    "a": { "command": "a" }\n  }\n}\n');
  const first = readFileSync(desktop(), "utf8");
  run("connect", "--yes");
  writeFileSync(desktop(), readFileSync(desktop(), "utf8").replace('"a": { "command": "a" }', '"a": { "command": "changed" }'));
  run("disconnect", "--yes");
  run("connect", "--yes");
  assert.equal(readFileSync(desktop() + COPY, "utf8"), first);
  assert.ok(json(desktop()).mcpServers.a.command === "changed" && json(desktop()).mcpServers.coldblood);
});

test("an entry somebody made by hand is left alone and named; one that only starts it another way is renewed", () => {
  const mine = { command: "npx", args: ["-y", "coldblood", "mcp", "--private"], env: { COLDBLOOD_CHROME: "x" }, disabled: true };
  put(cursor(), JSON.stringify({ mcpServers: { coldblood: mine } }, null, 2));
  put(desktop(), JSON.stringify({ mcpServers: { coldblood: { command: "npx", args: ["-y", "coldblood", "mcp"] } } }, null, 2));
  const shown = run("connect"),
    said = run("connect", "--yes");
  for (const text of [shown, said]) assert.match(text, /Cursor +.*has one of its own: it stays as it is/);
  assert.deepEqual(json(cursor()).mcpServers.coldblood, mine);
  assert.ok(json(desktop()).mcpServers.coldblood.args[0].endsWith("cli.js"));
  assert.equal(existsSync(desktop() + COPY), false, "what was there was this program's own");
});

test("the agents with a command of their own: nothing is taken out before something new is in", () => {
  program("claude", "MCP server coldblood already exists in user config", "add");
  program("codex");
  let said = run("connect", "--yes");
  assert.match(said, /Claude Code +has one already: it stays as it is/);
  assert.match(said, /Codex +done/);
  assert.ok(
    asked("claude").every((l) => l.startsWith("mcp add --scope user coldblood -- ")),
    asked("claude").join("\n"),
  );
  assert.ok(
    asked("codex")[0] === "mcp get coldblood" && /^mcp add coldblood -- .*cli\.js"? mcp$/.test(asked("codex")[1]),
    asked("codex").join("\n"),
  );
  program("codex", "", "nothing"); // it has one now, and `mcp add` would replace it without a word
  rmSync(join(bin, "codex.log"));
  assert.match(run("connect", "--yes"), /Codex +has one already/);
  assert.deepEqual(asked("codex"), ["mcp get coldblood"]);
  program("claude", "no such option", "add");
  mkdirSync(dirname(cursor()));
  said = run("connect", "--yes");
  assert.ok(/Claude Code +it says: no such option/.test(said) && /Cursor +done/.test(said), said);
  run("disconnect", "--yes");
  assert.ok(asked("claude").at(-1) === "mcp remove --scope user coldblood" && asked("codex").at(-1) === "mcp remove coldblood");
});

test("only the agents that are named, and a name that fits none is told", () => {
  mkdirSync(dirname(cursor()));
  put(gemini(), "{}");
  const said = run("connect", "cursor", "--yes");
  assert.ok(json(cursor()).mcpServers.coldblood && readFileSync(gemini(), "utf8") === "{}" && !said.includes("Gemini"), said);
  const r = spawnSync(process.execPath, ["--no-warnings", "src/cli.ts", "connect", "nobody", "--yes"], {
    encoding: "utf8",
    input: "",
    env: { ...process.env, HOME: home, USERPROFILE: home, APPDATA: apps, XDG_CONFIG_HOME: "", PATH: bin },
  });
  assert.ok(r.status === 1 && /no agent "nobody" was found on this computer; there is Cursor, Gemini CLI/.test(r.stderr), r.stderr);
});

test("a file that cannot be written leaves nothing behind, and a link that leads nowhere stays a link", (t) => {
  put(cursor(), '{ "mcpServers": { "other": { "command": "x", "env": { "API_KEY": "of another program" } } } }');
  chmodSync(cursor(), 0o444);
  const said = run("connect", "--yes");
  if (WINDOWS) assert.match(said, /Cursor +it could not be written/); // (elsewhere the folder decides)
  chmodSync(cursor(), 0o666);
  assert.deepEqual(
    readdirSync(dirname(cursor())).filter((f) => f.endsWith(".tmp")),
    [],
  );
  mkdirSync(dirname(gemini()));
  try {
    symlinkSync(join(home, "not there", "settings.json"), gemini(), "file");
  } catch {
    return t.diagnostic("no link could be made here");
  }
  assert.match(run("connect", "--yes"), /Gemini CLI +a link that leads nowhere: it stays as it is/);
  assert.ok(lstatSync(gemini()).isSymbolicLink());
});

test("the path that is entered outlives an update: pnpm gives every version a folder of its own", () => {
  const pnpm = join(home, "pnpm"),
    store = join(pnpm, "global", "5", ".pnpm", "coldblood@0.1.0", "node_modules", "coldblood"),
    stays = join(pnpm, "global", "5", "node_modules", "coldblood"),
    path = process.env.PATH;
  put(join(store, "dist", "cli.js"), "");
  mkdirSync(dirname(stays), { recursive: true });
  symlinkSync(store, stays, "junction");
  put(
    join(pnpm, WINDOWS ? "coldblood.cmd" : "coldblood"),
    WINDOWS
      ? '@SETLOCAL\r\n@node  "%~dp0\\global\\5\\node_modules\\coldblood\\dist\\cli.js" %*\r\n'
      : '#!/bin/sh\nexec node  "$basedir/global/5/node_modules/coldblood/dist/cli.js" "$@"\n',
  );
  const own = realpathSync(join(store, "dist", "cli.js"));
  process.env.PATH = pnpm;
  try {
    assert.equal(lasting(own, ""), join(stays, "dist", "cli.js"), "by the command in PATH");
    process.env.PATH = bin;
    assert.equal(lasting(own, join(stays, "dist", "cli.js")), join(stays, "dist", "cli.js"), "by the way it was called");
    assert.equal(lasting(own, own), own);
    // a link of a version manager is there for one window only
    const kept = join(home, "node", "node_modules", "coldblood", "dist", "cli.js"),
      window = join(home, "windows", "1234");
    put(kept, "");
    mkdirSync(dirname(window));
    symlinkSync(join(home, "node"), window, "junction");
    assert.equal(lasting(kept, join(window, "node_modules", "coldblood", "dist", "cli.js")), realpathSync(kept));
  } finally {
    process.env.PATH = path;
  }
});
