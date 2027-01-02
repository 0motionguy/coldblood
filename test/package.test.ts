// What the package, the registry, the plugins and the README say about themselves: one version, one name, one way to start.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { NAME, VERSION } from "../src/version.ts";

const text = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8"),
  json = (path: string) => JSON.parse(text(path));
const START = { command: "npx", args: ["-y", NAME, "mcp"] };

test("one version everywhere, or an agent installs something else than it was told", () => {
  const server = json("server.json");
  for (const [where, version] of Object.entries({
    "package.json": json("package.json").version,
    "server.json": server.version,
    "its package": server.packages[0].version,
    "plugin.json": json("plugin.json").version,
    "Claude's plugin": json(".claude-plugin/plugin.json").version,
  }))
    assert.equal(version, VERSION, where);
  // (engine/paper is bloodparse's own manifest, which has no version of ours)
  const engines = readdirSync(new URL("../engine", import.meta.url), { recursive: true, encoding: "utf8" }).filter(
    (f) => /(^|[\\/])package\.blood$/.test(f) && !/^paper[\\/]/.test(f),
  );
  assert.ok(engines.length > 9);
  for (const f of engines) assert.equal(text(`engine/${f.replaceAll("\\", "/")}`).match(/version: "([^"]+)"/)?.[1], VERSION, f);
});

test("the registry of agent servers lets in only a package that names itself the way the registry does", () => {
  const own = json("package.json"),
    server = json("server.json"),
    [p] = server.packages;
  assert.equal(own.mcpName, server.name);
  assert.match(server.name, /^io\.github\.0motionguy\/[\w.-]+$/);
  assert.ok(server.description.length <= 100, `${server.description.length} letters, a hundred are let in`);
  assert.deepEqual(
    [p.identifier, p.runtimeHint, p.packageArguments.map((a: { value: string }) => a.value), p.transport.type],
    [own.name, START.command, START.args.slice(2), "stdio"],
  );
});

const built = existsSync(new URL("../dist/engines.js", import.meta.url));
test("the file for Claude Desktop is made, with its tools and the licences in it", { skip: !built && "nothing is built here" }, () => {
  const box = mkdtempSync(join(tmpdir(), "coldblood-desktop-"));
  try {
    const made = spawnSync(process.execPath, ["desktop/build.mjs", box], {
      encoding: "utf8",
      cwd: fileURLToPath(new URL("../", import.meta.url)),
    });
    assert.equal(made.status, 0, made.stderr);
    assert.deepEqual(readdirSync(box), [`${NAME}-${VERSION}.mcpb`]);
    const names = readFileSync(join(box, `${NAME}-${VERSION}.mcpb`), "latin1");
    for (const part of ["manifest.json", "dist/cli.js", "wasm/mcp.wasm.br", "engine/licenses/bloodparse-NOTICE.txt"])
      assert.ok(names.includes(part), part);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("what is sent along is there, and the plugin starts what is sent along", () => {
  const { files, bin } = json("package.json"),
    plugin = json(".claude-plugin/plugin.json");
  for (const f of files) if (f !== "dist") assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  // (the engines hold work of others, and their licences ask to travel with it)
  assert.ok(
    files.includes("engine/licenses") && text("desktop/build.mjs").includes('all("engine/licenses")'),
    "the licences of what is in the engines",
  );
  for (const [f] of text("NOTICES.md").matchAll(/engine\/licenses\/[\w.-]+\w/g))
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  assert.deepEqual(plugin.mcpServers[NAME], { command: "node", args: [`\${CLAUDE_PLUGIN_ROOT}/${bin[NAME]}`, "mcp"] });
  assert.deepEqual(json(".claude-plugin/marketplace.json").plugins[0].source, { source: "npm", package: NAME });
  // (started inside this very repository, where a bare name means the package that lies there and is not built)
  assert.deepEqual(json("mcp.json").mcpServers[NAME], { type: "stdio", command: "npx", args: ["-y", `${NAME}@latest`, "mcp"] });
  assert.ok(existsSync(new URL(`../${plugin.icon}`, import.meta.url)) && files.includes(plugin.icon.slice(2)), "its picture");
});

test("the skill keeps to the rules of the format", () => {
  const [, head, body] = /^---\n([^]*?)\n---\n([^]*)$/.exec(text(`skills/${NAME}/SKILL.md`).replaceAll("\r\n", "\n"))!,
    field = (name: string) => new RegExp(`^${name}: (.*)$`, "m").exec(head)?.[1] ?? "";
  assert.equal(field("name"), NAME);
  assert.ok(
    field("description").length > 100 && field("description").length <= 1024 && !/: /.test(field("description")),
    "the description, which decides whether an agent takes it up",
  );
  assert.ok(field("compatibility").length <= 500);
  assert.ok(body.split("\n").length < 100, "short enough to be read");
});

test("every link in the README that installs with one click starts the same thing", () => {
  const links = [...text("README.md").matchAll(/https:\/\/(?:cursor\.com|vscode\.dev|kiro\.dev|lmstudio\.ai)\/[^)\s]+/g)].map(
    (m) => new URL(m[0]),
  );
  assert.equal(links.length, 4);
  for (const u of links) {
    const config = u.searchParams.get("config")!;
    assert.deepEqual(
      [u.searchParams.get("name"), JSON.parse(config.startsWith("{") ? config : Buffer.from(config, "base64").toString())],
      [NAME, START],
      u.host,
    );
  }
});
