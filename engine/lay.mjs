// Four of the nine engines build on other people's sources, which are fetched at one commit each and not kept here. This lays them out as the compiler wants them, for the Dockerfiles and for whoever looks.
//   node engine/lay.mjs check                  fetches them into a folder of its own and runs `blood check` and `blood test` over all nine; needs blood 0.0.30 and tar, no Docker
//   node engine/lay.mjs <paper|pdf|eyes|mcp> <folder>      one of them, into that folder
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)),
  BLOOD = "0.0.30";

async function fetched(url) {
  for (let again = 0; ; again++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (again === 2) throw new Error(`${url}: ${e.message}`);
    }
  }
}
/** What lies in a packed folder on GitHub, without its outermost folder; of a large one only the part named. */
async function unpacked(url, to, ...only) {
  mkdirSync(to, { recursive: true });
  execFileSync("tar", ["-xzf", "-", "--strip-components=1", ...only], { cwd: to, input: await fetched(url) });
}
/** Changes a text in a file, and says so when the file is not the one this was written for. */
function edit(file, old, now) {
  const s = readFileSync(file, "utf8"),
    t = s.replace(old, now);
  if (s === t) throw new Error(`${file} is not the file this was written for: ${old}`);
  writeFileSync(file, t);
}
const own = (path, to) => cpSync(join(HERE, path), to, { recursive: true });
const without = (folder, which) => {
  for (const f of readdirSync(folder, { recursive: true })) if (which.test(f)) rmSync(join(folder, f));
};
const node = (program, ...args) => execFileSync(process.execPath, [join(HERE, program), ...args], { stdio: "inherit" });

/** pdfsheaf (Hilani/pdfsheaf, BSD 3-Clause) at one commit: its engine, without its tests and the library they need. */
async function pdfsheaf(to) {
  const up = mkdtempSync(join(tmpdir(), "up-"));
  await unpacked("https://github.com/Hilani/pdfsheaf/archive/78be2f0821a94e44540a1360ab309648bed55a3c.tar.gz", up);
  cpSync(join(up, "engine/core"), join(to, "core"), { recursive: true });
  without(join(to, "core"), /^[^\\/]*_tests\.blood$/);
  edit(join(to, "core/package.blood"), /^.*test_deps.*\n/gm, "");
  return up;
}
/** The package `paper`, which makes Markdown of a page's words. The table of letters is that of the website engine, the judge of addresses that of the other reader. */
function paper(to) {
  own("pdf/paper", join(to, "paper"));
  own("site/letters.blood", join(to, "paper/letters.blood"));
  own("paper/address.blood", join(to, "paper/address.blood"));
  edit(join(to, "paper/letters.blood"), /^namespace site$/m, "namespace paper");
  edit(join(to, "paper/address.blood"), /^namespace bloodparse;$/m, "namespace paper");
}
const workspace = (to, members) =>
  writeFileSync(join(to, "workspace.blood"), `Workspace { members: [${members.map((m) => `"${m}"`).join(", ")}] }\n`);

const LAY = {
  async paper(to) {
    // bloodparse behind 0.2.0 (doug-andrade/bloodparse, Apache-2.0) at one commit, and out of it the part that reads PDFs by itself
    const up = mkdtempSync(join(tmpdir(), "up-"));
    await unpacked("https://github.com/doug-andrade/bloodparse/archive/1cbd64ea04b57181631032b16be496620920cdfb.tar.gz", up);
    node("paper/lay.mjs", join(up, "src"), join(to, "src"), join(HERE, "paper/keep.txt"));
    node("paper/newer.mjs", join(to, "src"));
    own("paper/package.blood", join(to, "package.blood"));
    for (const f of readdirSync(join(HERE, "paper")))
      if (f.endsWith(".blood") && f !== "package.blood") own(`paper/${f}`, join(to, "src", f));
    rmSync(up, { recursive: true });
  },
  async pdf(to) {
    const up = await pdfsheaf(to);
    cpSync(join(up, "engine/cabi"), join(to, "cabi"), { recursive: true });
    rmSync(up, { recursive: true });
    // pdfsheaf also writes PDFs, fills in forms and draws on pages. Of its ways in only a reader's stay, and with the others goes all that only they lead to
    const abi = join(to, "cabi/abi.blood");
    edit(abi, /^@export(?!.*"bpdf_(?:begin|feed|open|pages|text|words|waiting|read|forget)").*\n/gm, "");
    if (readFileSync(abi, "utf8").match(/^@export/gm)?.length !== 9)
      throw new Error("pdfsheaf's ways in are not those this was written for");
    node("pdf/fonts.mjs", join(to, "core")); // (ours: a repair for older PDFs)
    paper(to);
    own("pdf/call.blood", join(to, "cabi/call.blood"));
    edit(
      join(to, "cabi/package.blood"),
      'Dep { name: "bpypdf", caps: [] }',
      'Dep { name: "bpypdf", caps: [] }, Dep { name: "paper", caps: [] }',
    );
    workspace(to, ["core", "paper", "cabi"]);
  },
  async eyes(to) {
    rmSync(await pdfsheaf(to), { recursive: true });
    // Blood's own package for pictures at the version above (MIT), without its tests: JPEG, PNG, GIF, WebP, BMP, TIFF, and how to make them smaller
    const up = mkdtempSync(join(tmpdir(), "up-"));
    await unpacked(`https://github.com/anomalyco/blood/archive/refs/tags/v${BLOOD}.tar.gz`, up, `blood-${BLOOD}/pkg/image`);
    cpSync(join(up, "pkg/image"), join(to, "image"), { recursive: true });
    rmSync(up, { recursive: true });
    without(join(to, "image"), /_tests\.blood$/);
    for (const f of ["fixtures", "cabi"]) rmSync(join(to, "image", f), { recursive: true, force: true });
    edit(join(to, "image/package.blood"), /^.*(?:test_caps|test_deps).*\n/gm, "");
    // Ours: how a page is painted, how the networks reckon, the judge of running heads (that of engine/paper), and the ways in
    paper(to);
    own("eyes/nets", join(to, "nets"));
    own("eyes/sheet", join(to, "sheet"));
    own("paper/band.blood", join(to, "sheet/band.blood"));
    edit(join(to, "sheet/band.blood"), /^namespace bloodparse;$/m, "namespace sheet");
    for (const f of ["main.blood", "package.blood"]) own(`eyes/${f}`, join(to, "doors", f));
    workspace(to, ["core", "paper", "image", "nets", "sheet", "doors"]);
  },
  async mcp(to) {
    // Blood's own core for this protocol, two packages of its repository at the commit of that release, without their tests, their client and what needs a network
    const files =
      "mcp/catalog mcp/error mcp/frame mcp/input mcp/package mcp/schema mcp/session mcp/subscriptions mcp/types mcp/version jsonrpc/client jsonrpc/encode jsonrpc/package jsonrpc/parse jsonrpc/server jsonrpc/types";
    for (const d of ["mcp", "jsonrpc"]) mkdirSync(join(to, d), { recursive: true });
    await Promise.all(
      files
        .split(" ")
        .map(async (f) =>
          writeFileSync(
            join(to, `${f}.blood`),
            await fetched(`https://raw.githubusercontent.com/anomalyco/blood/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/${f}.blood`),
          ),
        ),
    );
    own("mcp/workspace.blood", join(to, "workspace.blood"));
    for (const f of ["package.blood", "door.blood", "arguments.blood"]) own(`mcp/${f}`, join(to, "door", f));
  },
};
/** What is tested of each: our own packages, and of other people's those that come with us changed. */
const TESTS = { paper: [], pdf: ["paper"], eyes: ["paper", "eyes", "sheet"], mcp: [] };

async function check() {
  const said = spawnSync("blood", ["--version"], { encoding: "utf8" });
  if (said.error)
    throw new Error(`There is no blood on this computer. ${BLOOD} is at https://github.com/anomalyco/blood/releases/tag/v${BLOOD}`);
  if (!said.stdout.includes(BLOOD)) console.log(`(the engines are made with ${BLOOD}, this is ${said.stdout.trim()})`);
  const all = mkdtempSync(join(tmpdir(), "coldblood-engines-"));
  let wrong = 0;
  const run = (name, cwd, ...args) => {
    const r = spawnSync("blood", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 }),
      out = `${r.stdout}${r.stderr}`.trim();
    if (r.status !== 0) wrong++;
    console.log(
      `${r.status === 0 ? "right" : "WRONG"}  ${name}: blood ${args.join(" ")}${r.status === 0 ? `  ${out.split("\n").at(-1)}` : `\n${out}`}`,
    );
  };
  for (const c of ["check", "test"]) run("page, judge, site, places, office", dirname(HERE), c);
  for (const name of Object.keys(LAY)) {
    const to = join(all, name);
    mkdirSync(to);
    await LAY[name](to);
    const at = name === "mcp" ? join(to, "door") : to;
    run(name, at, "check");
    run(name, at, "test", ...TESTS[name]);
  }
  rmSync(all, { recursive: true });
  console.log(wrong ? `${wrong} went wrong` : "All nine engines pass.");
  process.exitCode = wrong ? 1 : 0;
}

const [what, to] = process.argv.slice(2);
if (what === "check") await check();
else if (LAY[what] && to) {
  mkdirSync(to, { recursive: true });
  await LAY[what](to);
} else {
  console.error("node engine/lay.mjs check   or   node engine/lay.mjs <paper|pdf|eyes|mcp> <folder>");
  process.exitCode = 2;
}
