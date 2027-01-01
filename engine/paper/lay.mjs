// Out of bloodparse's sources the part that reads a PDF by itself: without PDFium, OCR, Office and the packages they need.   node lay.mjs <its src/> <src/ to make> <keep.txt>
// Nothing is changed. keep.txt says what goes: a file or a folder ("ocr/nano/"); every declaration that says a word ("~http.Client"); a declaration by its name ("-ocr_server");
// and what is called in the files that go and stays after all ("+padded"): that comes together in borrowed.blood, each under the name of its file.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const [from, to, list] = process.argv.slice(2),
  out = readFileSync(list, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
const files = out.filter((l) => /\.blood$|\/$/.test(l)),
  of = (sign) => out.filter((l) => l[0] === sign).map((l) => l.slice(1)),
  words = of("~"),
  names = new Set(of("-")),
  wanted = new Set(of("+")),
  borrowed = new Map();
const bare = (line) =>
  line
    .replace(/'(?:\\.|[^'\\])'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/\/\/.*/, "");
/** The declarations of a file, each with the remarks and attributes above it. */
function declarations(text) {
  const all = [];
  let one = [],
    open = false,
    depth = 0;
  for (const line of text.split("\n")) {
    one.push(line);
    if (!open && /^(?:\/\/|@|\s*$)/.test(line)) continue;
    open = true;
    for (const c of bare(line)) depth += "{([".includes(c) ? 1 : "})]".includes(c) ? -1 : 0;
    if (depth <= 0) (all.push(one.join("\n")), (one = []), (open = false), (depth = 0));
  }
  if (one.length) all.push(one.join("\n"));
  return all;
}
const nameOf = (text) =>
  /^(?:(?:pub|priv|shareable|extern|linear|copy) )*(?:fn|struct|enum|const|type|service|layer|trait|impl)\s+([A-Za-z_.]+)/m.exec(text)?.[1];
const write = (name, text) => {
  const p = join(to, name);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
};
let kept = 0;
for (const path of readdirSync(from, { recursive: true })
  .map((p) => p.replaceAll("\\", "/"))
  .filter((p) => p.endsWith(".blood") && !p.endsWith("_tests.blood"))
  .sort()) {
  const text = readFileSync(join(from, path), "utf8");
  if (files.some((f) => (f.endsWith("/") ? path.startsWith(f) : path === f))) {
    for (const d of declarations(text)) {
      const n = nameOf(d);
      if (wanted.has(n) && !borrowed.has(n)) borrowed.set(n, `// ${path}\n${d.trim()}\n`);
    }
    continue;
  }
  write(
    path,
    declarations(text)
      .filter((d) => {
        const n = nameOf(d);
        return !(n && (names.has(n) || words.some((w) => d.includes(w))));
      })
      .join("\n"),
  );
  kept++;
}
const missing = [...wanted].filter((n) => !borrowed.has(n));
if (missing.length) throw new Error(`not found: ${missing.join(", ")}`);
write(
  "borrowed.blood",
  `/// What bloodparse's own PDF reader calls in the files that are left out, unchanged, each under the name of its file.\nnamespace bloodparse;\n\n${[...borrowed.values()].join("\n")}`,
);
console.log(`${kept} files`);
