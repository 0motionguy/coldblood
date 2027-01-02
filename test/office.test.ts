// Word, Excel, PowerPoint, OpenDocument, RTF, books and tables as text. Offline: small files made here, part by part, and a website of our own that hands them out.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { closeConnections, crawl, officeKind, read, readOffice } from "../src/index.ts";
import { useEngines } from "../src/web.ts";

const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = (b: Buffer) => {
  let c = 0xffffffff;
  for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
/** A zip file; a name that begins with "=" is stored as it is. */
function zip(parts: Record<string, string | Buffer>): Buffer {
  const out: Buffer[] = [],
    list: Buffer[] = [];
  let at = 0;
  for (const [key, text] of Object.entries(parts)) {
    const stored = key.startsWith("="),
      name = Buffer.from(stored ? key.slice(1) : key),
      raw = typeof text === "string" ? Buffer.from(text) : text,
      body = stored ? raw : deflateRawSync(raw),
      h = Buffer.alloc(30),
      c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50);
    h.writeUInt16LE(20, 4);
    h.writeUInt16LE(stored ? 0 : 8, 8);
    h.writeUInt32LE(crc(raw), 14);
    h.writeUInt32LE(body.length, 18);
    h.writeUInt32LE(raw.length, 22);
    h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    h.copy(c, 10, 8, 30);
    c.writeUInt32LE(at, 42);
    out.push(h, name, body);
    list.push(c, name);
    at += 30 + name.length + body.length;
  }
  const end = Buffer.alloc(22),
    dir = Buffer.concat(list),
    n = Object.keys(parts).length;
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(n, 8);
  end.writeUInt16LE(n, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...out, dir, end]);
}
const X = '<?xml version="1.0" encoding="UTF-8"?>',
  R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  TYPES = { "[Content_Types].xml": `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>` };
const ways = (...list: [id: string, kind: string, to: string, outside?: boolean][]) =>
  `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, kind, to, outside]) => `<Relationship Id="${id}" Type="${R}/${kind}" Target="${to}"${outside ? ' TargetMode="External"' : ""}/>`).join("")}</Relationships>`;

const W = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${R}" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"`;
const p = (text: string, props = "") => `<w:p>${props && `<w:pPr>${props}</w:pPr>`}${text}</w:p>`,
  r = (text: string, props = "") => `<w:r>${props && `<w:rPr>${props}</w:rPr>`}<w:t xml:space="preserve">${text}</w:t></w:r>`,
  point = (list: number, deep = 0) => `<w:numPr><w:ilvl w:val="${deep}"/><w:numId w:val="${list}"/></w:numPr>`;
const cell = (text: string, props = "") => `<w:tc>${props && `<w:tcPr>${props}</w:tcPr>`}${p(r(text))}</w:tc>`,
  box = `<w:txbxContent>${p(r("Words in a box"))}</w:txbxContent>`;
const DOCX = zip({
  ...TYPES,
  "_rels/.rels": ways(["a", "officeDocument", "word/document.xml"]),
  "word/_rels/document.xml.rels": ways(
    ["l", "hyperlink", "https://a.example/x?y=1", true],
    ["s", "styles", "styles.xml"],
    ["n", "numbering", "numbering.xml"],
  ),
  "word/styles.xml": `${X}<w:styles ${W}><w:style w:type="paragraph" w:styleId="berschrift1"><w:name w:val="heading 1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>`,
  "word/numbering.xml": `${X}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/><w:lvlText w:val="o"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`,
  "word/document.xml": `${X}<w:document ${W}><w:body>${p(r("The report"), '<w:pStyle w:val="berschrift1"/>')}${p(`${r("A wo", "<w:b/>")}${r("rd", "<w:b/>")}${r(" in bold, and ")}<w:hyperlink r:id="l">${r("a link")}</w:hyperlink>${r(".")}<w:del><w:r><w:delText>gone</w:delText></w:r></w:del>`)}${p(r("first"), point(1))}${p(r("second"), point(1))}${p(r("a point"), point(2))}${p(r("below it"), point(2, 1))}${p(`<w:r><mc:AlternateContent><mc:Choice Requires="wps"><wps:txbx>${box}</wps:txbx></mc:Choice><mc:Fallback>${box}</mc:Fallback></mc:AlternateContent></w:r>`)}<w:tbl><w:tr>${cell("Name")}${cell("Q1")}${cell("Q2")}</w:tr><w:tr>${cell("both", '<w:gridSpan w:val="2"/>')}${cell("7 | 8")}</w:tr></w:tbl></w:body></w:document>`,
});
const S = `xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"`;
const workbook = {
  ...TYPES,
  "_rels/.rels": ways(["a", "officeDocument", "xl/workbook.xml"]),
  "xl/_rels/workbook.xml.rels": ways(
    ["1", "worksheet", "worksheets/sheet1.xml"],
    ["2", "worksheet", "worksheets/sheet2.xml"],
    ["3", "worksheet", "worksheets/sheet3.xml"],
    ["s", "styles", "styles.xml"],
    ["t", "sharedStrings", "sharedStrings.xml"],
  ),
  "xl/workbook.xml": `${X}<workbook ${S}><sheets><sheet name="Sales" sheetId="1" r:id="1"/><sheet name="Notes" sheetId="2" r:id="2"/><sheet name="Secret" sheetId="3" state="hidden" r:id="3"/></sheets></workbook>`,
  "xl/styles.xml": `${X}<styleSheet ${S}><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><cellXfs count="4"><xf numFmtId="0"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="9" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/></cellXfs></styleSheet>`,
  "xl/sharedStrings.xml": `${X}<sst ${S}><si><t>Day</t></si><si><t>Share</t></si><si><r><t>Sum </t></r><r><t>in euros</t></r></si></sst>`,
  "xl/worksheets/sheet1.xml": `${X}<worksheet ${S}><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" s="1"><v>46387</v></c><c r="B2" s="2"><v>0.15</v></c><c r="C2" s="3"><v>1234.5</v></c></row><row r="3"><c r="C3" s="3"><v>0.30000000000000004</v></c></row></sheetData></worksheet>`,
  "xl/worksheets/sheet2.xml": `${X}<worksheet ${S}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>only a remark</t></is></c></row></sheetData></worksheet>`,
  "xl/worksheets/sheet3.xml": `${X}<worksheet ${S}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>nobody sees this</t></is></c></row></sheetData></worksheet>`,
};
const XLSX = zip(workbook);
const P = `xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${R}"`,
  shape = (kind: string, ...lines: string[]) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="2" name="x"/><p:cNvSpPr/><p:nvPr>${kind && `<p:ph type="${kind}"/>`}</p:nvPr></p:nvSpPr><p:txBody><a:bodyPr/>${lines.map((t) => `<a:p><a:r><a:t>${t}</a:t></a:r></a:p>`).join("")}</p:txBody></p:sp>`;
const slide = (...shapes: string[]) => `${X}<p:sld ${P}><p:cSld><p:spTree>${shapes.join("")}</p:spTree></p:cSld></p:sld>`;
const PPTX = zip({
  ...TYPES,
  "_rels/.rels": ways(["a", "officeDocument", "ppt/presentation.xml"]),
  "ppt/_rels/presentation.xml.rels": ways(["1", "slide", "slides/slide2.xml"], ["2", "slide", "slides/slide1.xml"]),
  "ppt/presentation.xml": `${X}<p:presentation ${P}><p:sldIdLst><p:sldId id="256" r:id="1"/><p:sldId id="257" r:id="2"/></p:sldIdLst></p:presentation>`,
  "ppt/slides/slide1.xml": slide(shape("title", "The end"), shape("sldNum", "2")),
  "ppt/slides/slide2.xml": slide(shape("body", "one thing", "another thing"), shape("title", "The beginning")),
});
const book = {
  "=mimetype": "application/epub+zip",
  "META-INF/container.xml": `${X}<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  "OEBPS/book.opf": `${X}<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Ice &amp; Blood</dc:title></metadata><manifest><item id="b" href="second.xhtml"/><item id="a" href="Kapitel%201.xhtml"/><item id="c" href="cover.xhtml"/></manifest><spine><itemref idref="c" linear="no"/><itemref idref="a"/><itemref idref="b"/></spine></package>`,
  "OEBPS/Kapitel 1.xhtml": `${X}<html xmlns="http://www.w3.org/1999/xhtml"><head><title>1</title></head><body><h1>The first chapter</h1><p>It begins in the ice, see <a href="second.xhtml#x">the second one</a> and <a href="https://a.example/map">a map</a>.</p><img src="ice.png" alt="a glacier"/></body></html>`,
  "OEBPS/second.xhtml": `${X}<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>The second chapter</h1><p>And ends in blood.</p></body></html>`,
  "OEBPS/cover.xhtml": "<html><body><p>only the cover</p></body></html>",
};
const EPUB = zip(book);
const ODT = zip({
  "=mimetype": "application/vnd.oasis.opendocument.text",
  "content.xml": `${X}<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.2"><office:body><office:text><text:h text:outline-level="1">An open text</text:h><text:p>With <text:a xlink:href="https://a.example/z">a link</text:a><text:s text:c="3"/>in it.</text:p></office:text></office:body></office:document-content>`,
  "META-INF/manifest.xml": `${X}<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>`,
});
const RTF = Buffer.from("{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Arial;}}{\\b Fat} words and \\'fcber\\par Second line\\par}", "latin1"),
  CSV = Buffer.from('name;price\r\nTea, green;3,50\r\n"a ""quoted"" one";4,00\r\n');
const said = (file: Uint8Array) => readOffice(file, officeKind(file)!);

test("a Word document: headings in any language, marks that flow together, links, lists with their order and depth, joined cells; nothing twice and nothing deleted", () => {
  const { markdown: md, title } = said(DOCX);
  assert.equal(title, "The report");
  assert.match(md, /^# The report\n\n\*\*A word\*\* in bold, and \[a link\]\(https:\/\/a\.example\/x\?y=1\)\.\n/);
  assert.match(md, /\n1\. first\n2\. second\n/);
  assert.match(md, /\n[-*] a point\n {2,4}[-*] below it\n/);
  assert.equal(md.split("Words in a box").length, 2, "a box stands in the file twice, for new and for old readers");
  assert.ok(!md.includes("gone"), md);
  const rows = md.split("\n").filter((l) => l.startsWith("|"));
  assert.equal(rows.length, 3, md);
  assert.deepEqual(
    [rows[0], rows[2]].map((l) =>
      l
        .slice(1, -1)
        .split(/(?<!\\)\|/)
        .map((c) => c.trim())
        .filter((c, i) => i !== 1 || c),
    ),
    [
      ["Name", "Q1", "Q2"],
      ["both", "7 \\| 8"],
    ],
    "a joined cell leaves the others in their column",
  );
});

test("a workbook: days, shares and sums as its cells show them, sheets by name, a hidden one left out", () => {
  const { markdown: md, notes } = said(XLSX);
  assert.match(
    md,
    /## Sales\n\n\| Day \| Share \| Sum in euros \|\n\|(?: ?:?-+:? ?\|){3}\n\| 2026-12-31 \| 15% \| 1,234\.50 \|\n\| +\| +\| 0\.30 \|/,
  );
  assert.match(md, /## Notes\n\n(?:\| )?only a remark/);
  assert.deepEqual(md.match(/^## .*$/gm), ["## Sales", "## Notes"], "each name once");
  assert.ok(!md.includes("nobody sees this"));
  assert.deepEqual(notes, ["1 hidden sheet was left out"]);
});

test("a tiny workbook can yield over a megabyte of shared text with every sheet and note intact", () => {
  const label = "Ä".repeat(10_000),
    rows = Array.from({ length: 60 }, (_, i) => `<row><c t="s"><v>0</v></c><c><v>${i + 1}</v></c></row>`).join(""),
    file = zip({
      ...workbook,
      "xl/sharedStrings.xml": `${X}<sst ${S}><si><t>${label}</t></si></sst>`,
      "xl/worksheets/sheet1.xml": `${X}<worksheet ${S}><sheetData>${rows}</sheetData></worksheet>`,
    });
  const { markdown, notes } = said(file);
  assert.ok(file.length < 8_192 && Buffer.byteLength(markdown) > 1_048_576);
  assert.equal(markdown.split(label).length - 1, 60);
  assert.ok(markdown.endsWith("| 60 |\n\n## Notes\n\nonly a remark"));
  assert.deepEqual(notes, ["1 hidden sheet was left out"]);
});

test("slides in the order of the talk, their title first, without their numbers", () => {
  const { markdown: md } = said(PPTX);
  assert.ok(
    md.indexOf("The beginning") < md.indexOf("one thing") &&
      md.indexOf("one thing") < md.indexOf("another thing") &&
      md.indexOf("another thing") < md.indexOf("The end"),
    md,
  );
  assert.ok(/^#{1,2} The beginning$/m.test(md) && !/^2$/m.test(md), md);
});

test("a book is its chapters in their order, read as pages; what leads to another part of it is only its words", () => {
  const { markdown: md, title } = said(EPUB);
  assert.equal(title, "Ice & Blood");
  assert.equal(
    md,
    "# The first chapter\n\nIt begins in the ice, see the second one and [a map](https://a.example/map).\n\n(picture: a glacier)\n\n# The second chapter\n\nAnd ends in blood.",
  );
});

test("a book is known in whatever order its parts were packed", () => {
  const { "=mimetype": kind, ...parts } = book;
  assert.equal(said(zip({ ...parts, mimetype: kind })).markdown, said(EPUB).markdown);
});

test("a book can mix UTF-8 with UTF-16 chapters in either byte order", () => {
  const chapter = '<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>海と氷</h1><p>Glaciers à vélo 🧊.</p></body></html>',
    expected = said(zip({ ...book, "OEBPS/second.xhtml": chapter }));
  assert.match(expected.markdown, /# 海と氷\n\nGlaciers à vélo 🧊\.$/);
  const utf16 = Buffer.from("\ufeff" + chapter, "utf16le");
  for (const text of [utf16, Buffer.from(utf16).swap16()]) {
    assert.deepEqual(said(zip({ ...book, "OEBPS/second.xhtml": text })), expected);
  }
});

test("an open text, RTF and tables as text", () => {
  assert.match(said(ODT).markdown, /^# An open text\n\nWith \[a link\]\(https:\/\/a\.example\/z\) +in it\./);
  assert.match(said(RTF).markdown, /^\*\*Fat\*\* words and über\n+Second line$/);
  assert.equal(officeKind(CSV), undefined, "its bytes do not say what it is");
  const md = readOffice(CSV, officeKind(CSV, "text/csv; charset=utf-8")!).markdown;
  assert.match(md, /^\| name \| price \|\n\|[^\n]+\|\n\| Tea, green \| 3,50 \|\n\| a "quoted" one \| 4,00 \|$/);
});

test("a 50,000-row table fits in six MiB of engine memory", () => {
  const file = Buffer.from("code,price\n" + "AT2,1337.45\n".repeat(50_000));
  useEngines({}, { memoryMB: 6 });
  try {
    const { markdown } = readOffice(file, "csv");
    assert.equal(markdown.split("\n").length, 50_002);
    assert.ok(markdown.endsWith("| AT2 | 1337.45 |"));
  } finally {
    useEngines({}, { memoryMB: 512 });
  }
});

test("what is none of these is left to the others; a damaged file says so, and none of two thousand broken ones hangs", () => {
  assert.deepEqual(
    [Buffer.from("PK\x03\x04 just a zip"), Buffer.from("<html>"), Buffer.from(""), Buffer.from("%PDF-1.7")].map((b) => officeKind(b)),
    [undefined, undefined, undefined, undefined],
  );
  assert.equal(officeKind(Buffer.from("<!doctype html><p>no table</p>"), "text/html", "/export.csv"), undefined);
  assert.throws(() => readOffice(DOCX.subarray(0, 900), "office"), /./);
  assert.throws(() => readOffice(Buffer.concat([Buffer.from("d0cf11e0a1b11ae1", "hex"), Buffer.alloc(600)]), "office"), /./);
  let seed = 7,
    texts = 0;
  const dice = (n: number) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), Math.floor((seed / 4294967296) * n));
  const files = [DOCX, XLSX, PPTX, ODT, EPUB, RTF],
    t = performance.now();
  for (let i = 0; i < 2_000 && performance.now() - t < 20_000; i++) {
    const b = Buffer.from(files[i % files.length]);
    for (let k = dice(6); k >= 0; k--) b[dice(b.length)] = dice(256);
    try {
      texts +=
        readOffice(dice(5) ? b : b.subarray(0, dice(b.length)), i % files.length === 4 ? "epub" : "office").markdown.length > 0 ? 1 : 0;
    } catch (e) {
      assert.ok(e instanceof Error && e.message.length > 3);
    }
  }
  assert.ok(texts > 50, `${texts} still gave a text`);
});

test("a single wide spreadsheet row fills the document budget without splitting a character", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "coldblood-wide-")),
    file = join(dir, "wide.xlsx"),
    label = "🧊".repeat(5_000),
    row = '<c t="s"><v>0</v></c>'.repeat(402);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(
    file,
    zip({
      ...workbook,
      "xl/sharedStrings.xml": `${X}<sst ${S}><si><t>${label}</t></si></sst>`,
      "xl/worksheets/sheet1.xml": `${X}<worksheet ${S}><sheetData><row>${row}</row></sheetData></worksheet>`,
    }),
  );
  const { markdown, notes } = await read(file);
  assert.ok(markdown.length === 3_999_999 || markdown.length === 4_000_000, String(markdown.length));
  assert.ok(markdown.isWellFormed());
  assert.ok(notes.some((note) => note.includes(`first ${markdown.length.toLocaleString("en-US")} of`)));
});

test("from the disk, from a website and on a crawl it is read like a page", async () => {
  const dir = mkdtempSync(join(tmpdir(), "coldblood-office-")),
    file = join(dir, "report.docx");
  writeFileSync(file, DOCX);
  const own = await read(file);
  assert.deepEqual([own.kind, own.via, own.title], ["document", "file", "The report"]);
  const program = join(dir, "program.exe"),
    wide = join(dir, "wide.txt");
  writeFileSync(program, Buffer.from("MZ\x90\0\x03\0\0\0This program cannot be run in DOS mode.", "latin1"));
  await assert.rejects(read(program), /neither a page nor a document/);
  writeFileSync(wide, Buffer.from("\ufeffTwo bytes make a letter.", "utf16le"));
  assert.match((await read(wide)).markdown, /Two bytes make a letter\./);
  const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    site = http.createServer((q, s) => {
      if (q.url === "/robots.txt") return void s.writeHead(404).end();
      if (q.url === "/files/report.docx") return void s.writeHead(200, { "content-type": TYPE }).end(DOCX);
      if (q.url === "/files/list.csv") return void s.writeHead(200, { "content-type": "application/octet-stream" }).end(CSV);
      if (q.url === "/files/broken.xlsx")
        return void s.writeHead(200, { "content-type": "application/octet-stream" }).end(XLSX.subarray(0, 1_000));
      s.writeHead(200, { "content-type": "text/html" }).end(
        `<!doctype html><title>Files</title><h1>Files</h1><p>${"All of our files are here. ".repeat(8)}</p><a href="/files/report.docx">The report</a> <a href="/files/list.csv">Prices</a>`,
      );
    });
  await new Promise<void>((ok) => site.listen(0, "127.0.0.1", ok));
  after(() => {
    closeConnections();
    site.close();
    site.closeAllConnections();
  });
  const at = `http://127.0.0.1:${(site.address() as AddressInfo).port}`,
    o = { private: true, browser: "never" } as const;
  const over = await read(`${at}/files/report.docx`, o);
  assert.deepEqual([over.kind, over.status, over.markdown], ["document", 200, own.markdown]);
  assert.match((await read(`${at}/files/list.csv`, o)).markdown, /\| Tea, green \| 3,50 \|/);
  await assert.rejects(() => read(`${at}/files/broken.xlsx`, o), /^\w*:? ?this document cannot be read: ./);
  const all = await crawl(`${at}/`, { ...o, delayMs: 0 });
  assert.deepEqual(all.pages.map((x) => (x.kind === "document" ? new URL(x.url).pathname : "page")).sort(), [
    "/files/list.csv",
    "/files/report.docx",
    "page",
  ]);
});
