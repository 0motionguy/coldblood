// Puts Coldblood into one file that Claude Desktop installs with a double click (an MCP bundle: a zip archive with a manifest in it).
//   npm run build && node desktop/build.mjs [folder]      writes coldblood-<version>.mcpb there
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import "../dist/engines.js"; // (the list of the tools comes out of an engine as well)
import { answer } from "../dist/mcp.js";

const root = new URL("../", import.meta.url),
  file = (f) => readFileSync(new URL(f, root)),
  own = JSON.parse(file("package.json")),
  { tools } = (await answer({ jsonrpc: "2.0", id: 1, method: "tools/list" })).result;
const manifest = {
  manifest_version: "0.3",
  name: own.name,
  display_name: "Coldblood",
  version: own.version,
  description:
    "Web pages, PDFs, Office files and whole websites as clean Markdown, what a site is built with and who stands behind it. On your own computer, no key.",
  author: { name: "Coldblood", url: "https://github.com/0motionguy/coldblood" },
  repository: { type: "git", url: "https://github.com/0motionguy/coldblood.git" },
  homepage: "https://coldblood.dev",
  support: own.bugs,
  license: own.license,
  keywords: own.keywords,
  icon: "icon.png",
  server: { type: "node", entry_point: "dist/cli.js", mcp_config: { command: "node", args: ["${__dirname}/dist/cli.js", "mcp"] } },
  tools: tools.map(({ name, description }) => ({ name, description })),
  compatibility: { platforms: ["darwin", "win32", "linux"], runtimes: { node: own.engines.node } },
};
const all = (dir) =>
  readdirSync(new URL(`${dir}/`, root), { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? all(`${dir}/${f.name}`) : [`${dir}/${f.name}`],
  );
const parts = [
  ["manifest.json", Buffer.from(JSON.stringify(manifest, null, 2))],
  ["package.json", file("package.json")],
  ["icon.png", file(".claude-plugin/icon.png")],
  ...["LICENSE", "NOTICES.md", ...all("dist").filter((f) => f.endsWith(".js")), ...all("wasm"), ...all("engine/licenses")].map((f) => [
    f,
    file(f),
  ]),
];

// A zip archive: each file with a head of its own, then the list of them, then where that list begins. (The time is 1 January 1980, so that the same files always give the same archive.)
const heads = [],
  list = [];
let at = 0;
for (const [name, raw] of parts) {
  const packed = deflateRawSync(raw, { level: 9 }),
    n = Buffer.from(name),
    head = Buffer.alloc(26);
  [
    [20, 2],
    [0x0800, 2],
    [8, 2],
    [0, 2],
    [0x21, 2],
    [crc32(raw), 4],
    [packed.length, 4],
    [raw.length, 4],
    [n.length, 2],
    [0, 2],
  ].reduce((p, [x, bytes]) => head.writeUIntLE(x, p, bytes), 0);
  heads.push(Buffer.from("PK\x03\x04"), head, n, packed);
  const where = Buffer.alloc(14); // no remark, first volume, a plain file anybody may read
  where.writeUInt32LE((0o100644 << 16) >>> 0, 6);
  where.writeUInt32LE(at, 10);
  list.push(Buffer.from("PK\x01\x02"), Buffer.from([20, 3]), head, where, n);
  at += 30 + n.length + packed.length;
}
const table = Buffer.concat(list),
  end = Buffer.alloc(18);
end.writeUInt16LE(parts.length, 4);
end.writeUInt16LE(parts.length, 6);
end.writeUInt32LE(table.length, 8);
end.writeUInt32LE(at, 12);
const out = join(process.argv[2] ?? ".", `${own.name}-${own.version}.mcpb`),
  zip = Buffer.concat([...heads, table, Buffer.from("PK\x05\x06"), end]);
writeFileSync(out, zip);
console.log(`${out}: ${parts.length} files, ${Math.round(zip.length / 1024)} KB`);
