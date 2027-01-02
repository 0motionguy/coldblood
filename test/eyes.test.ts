// What is written on a picture: pages of a PDF without a letter in them, and picture files. The words here are drawn out of plain bars, so nobody else's picture is needed.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { crc32, deflateSync } from "node:zlib";
import { crawl, isPicture, Problem, read, readPage, readPdf, readPicture } from "../src/index.ts";
import { answer } from "../src/mcp.ts";
import { WORK } from "../src/work.ts";

type Bar = [number, number, number, number];
/** Letters as bars on a field 10 wide and 14 high, measured from the top left: x, y, width, height. */
const LETTERS: Record<string, Bar[]> = {
  T: [
    [0, 0, 10, 2],
    [4, 0, 2, 14],
  ],
  H: [
    [0, 0, 2, 14],
    [8, 0, 2, 14],
    [0, 6, 10, 2],
  ],
  E: [
    [0, 0, 2, 14],
    [0, 0, 9, 2],
    [0, 6, 8, 2],
    [0, 12, 9, 2],
  ],
  F: [
    [0, 0, 2, 14],
    [0, 0, 9, 2],
    [0, 6, 8, 2],
  ],
  L: [
    [0, 0, 2, 14],
    [0, 12, 9, 2],
  ],
  I: [[4, 0, 2, 14]],
  " ": [],
};
/** The bars of a line of text whose upper left corner is (x, y), `size` high. */
const bars = (text: string, x: number, y: number, size: number): Bar[] =>
  [...text].flatMap((c, i) =>
    LETTERS[c].map(([a, b, w, h]): Bar => [x + (i * 13 + a) * (size / 14), y + b * (size / 14), w * (size / 14), h * (size / 14)]),
  );
const LINES: [string, number, number][] = [
  ["THE LIFE", 60, 28],
  ["TILE THE HILL", 130, 18],
  ["LET IT FILL THE FILE", 170, 18],
];
const ALL = LINES.map(([t]) => t).join(" ");

/** A page with so many lines that it is worth more than one thread. */
const MANY = Array.from({ length: 18 }, (_, i): [string, number, number] => [LINES[i % 3][0], 50 + i * 38, 16]);
type Kind = "text" | "shapes" | "many" | "nothing" | "stamped" | "titled" | "twice" | "figure";
/** A page as one picture, two points wide and high for one of the page: the lines above, black on `paper`. */
function photograph(paper: number): string {
  const [w, h] = [1224, 1584],
    dots = Buffer.alloc(w * h, paper);
  for (const [x, y, bw, bh] of LINES.flatMap(([t, y, s]) => bars(t, 120, y * 2 + 200, s * 2)))
    for (let r = Math.round(y); r < Math.round(y + bh); r++) dots.fill(0, r * w + Math.round(x), r * w + Math.round(x + bw));
  const data = deflateSync(dots).toString("latin1");
  return `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceGray/BitsPerComponent 8/Filter/FlateDecode/Length ${data.length}>>stream\n${data}\nendstream`;
}
/** A PDF whose pages hold text, or the lines above as shapes, or nothing; or a line of letters on a sheet that was scanned, or on a dark photograph. */
function pdf(...pages: Kind[]): Buffer {
  const shapes = (lines: [string, number, number][]) =>
    lines
      .flatMap(([t, y, s]) => bars(t, 60, y, s))
      .map(([x, y, w, h]) => `${x.toFixed(2)} ${(792 - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`)
      .join("\n");
  const draw: Record<Kind, string> = {
    text: "BT /F 12 Tf 60 700 Td (Every word of this page is set in a font.) Tj ET",
    shapes: shapes(LINES),
    many: shapes(MANY),
    nothing: "",
    stamped: "q 612 0 0 792 0 0 cm /Paper Do Q BT /F 9 Tf 60 775 Td (Case 12, page 3 of 10) Tj ET",
    titled: "q 612 0 0 792 0 0 cm /Dark Do Q BT /F 30 Tf 60 400 Td (The North) Tj ET",
    figure: "BT /F 12 Tf 60 700 Td (Above it, and a little more.) Tj ET q 306 0 0 396 0 0 cm /Paper Do Q",
    twice: "q 612 0 0 792 0 0 cm /Paper Do Q BT /F 9 Tf 60 500 Td (TILE THE HILL) Tj ET",
  };
  const held = `/Font<</F 3 0 R>>/XObject<</Paper ${4 + pages.length * 2} 0 R/Dark ${5 + pages.length * 2} 0 R>>`;
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}]>>`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>",
    ...pages.flatMap((p, i) => [
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<<${held}>>/Contents ${5 + i * 2} 0 R>>`,
      `<</Length ${draw[p].length}>>stream\n${draw[p]}\nendstream`,
    ]),
    ...(pages.some((p) => p === "stamped" || p === "titled" || p === "twice" || p === "figure") ? [photograph(255), photograph(60)] : []),
  ];
  let out = "%PDF-1.4\n";
  const at = objects.map((o, i) => {
    const from = out.length;
    out += `${i + 1} 0 obj${o}endobj\n`;
    return from;
  });
  return Buffer.from(
    `${out}xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size ${at.length + 1}/Root 1 0 R>>\nstartxref\n${out.length}\n%%EOF`,
    "latin1",
  );
}

/** The same lines as a PNG, black on white. */
function png(w = 700, h = 260): Buffer {
  const rows = Buffer.alloc((w + 1) * h, 255);
  for (let y = 0; y < h; y++) rows[y * (w + 1)] = 0;
  for (const [x, y, bw, bh] of LINES.flatMap(([t, y, s]) => bars(t, 40, y - 30, s * 1.4)))
    for (let r = Math.round(y); r < Math.round(y + bh); r++)
      rows.fill(0, r * (w + 1) + 1 + Math.round(x), r * (w + 1) + 1 + Math.round(x + bw));
  const part = (kind: string, data: Buffer) => {
    const b = Buffer.concat([Buffer.from(kind, "latin1"), data]),
      out = Buffer.alloc(b.length + 8);
    out.writeUInt32BE(data.length, 0);
    b.copy(out, 4);
    out.writeUInt32BE(crc32(b), b.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  return Buffer.concat([
    Buffer.from([0x89, 80, 78, 71, 13, 10, 26, 10]),
    part("IHDR", head),
    part("IDAT", deflateSync(rows)),
    part("IEND", Buffer.alloc(0)),
  ]);
}
/** A scan as office scanners write it: a TIFF of one bit a point, a page for each of these lists of lines. `copies`: behind every page stands a smaller copy of it, which says so. */
function tiff(pages: [string, number, number][][], copies = false, w = 700, h = 260): Buffer {
  const parts = [Buffer.from("II*\0\0\0\0\0", "latin1")];
  let size = 8,
    link = 4;
  const links: [number, number][] = [];
  for (const [n, lines] of pages.flatMap((p) => (copies ? [p, []] : [p])).entries()) {
    const small = copies && n % 2 === 1,
      wide = Math.ceil(w / 8),
      dots = Buffer.alloc(wide * h);
    for (const [x, y, bw, bh] of lines.flatMap(([t, y, s]) => bars(t, 40, y - 30, s * 1.4)))
      for (let r = Math.round(y); r < Math.round(y + bh); r++)
        for (let c = Math.round(x); c < Math.round(x + bw); c++) dots[r * wide + (c >> 3)] |= 128 >> (c & 7);
    const tags = [
        [254, small ? 1 : 0],
        [256, w],
        [257, h],
        [258, 1],
        [259, 1],
        [262, 0],
        [273, size],
        [277, 1],
        [278, h],
        [279, dots.length],
      ],
      list = Buffer.alloc(2 + tags.length * 12 + 4);
    list.writeUInt16LE(tags.length, 0);
    for (const [i, [tag, value]] of tags.entries()) {
      list.writeUInt16LE(tag, 2 + i * 12);
      list.writeUInt16LE(4, 4 + i * 12);
      list.writeUInt32LE(1, 6 + i * 12);
      list.writeUInt32LE(value, 10 + i * 12);
    }
    parts.push(dots, list);
    links.push([link, size + dots.length]);
    size += dots.length + list.length;
    link = size - 4;
  }
  const out = Buffer.concat(parts);
  for (const [at, to] of links) out.writeUInt32LE(to, at);
  return out;
}
const words = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

test("letters drawn as shapes are read off the page; one that holds text is read as before, and one that holds nothing stays empty", () => {
  const got = readPdf(pdf("text", "shapes", "nothing"));
  assert.equal(got.text.split("\n")[0], "Every word of this page is set in a font.");
  assert.equal(words(got.text.slice(got.text.indexOf("\n"))), ALL);
  assert.ok(got.lookedMs! > 0);
  assert.deepEqual({ ...got, text: "", lookedMs: 1 }, { text: "", pages: 3, read: 3, seen: 1, lookedMs: 1 });
  assert.deepEqual(readPdf(pdf("text")), { text: "Every word of this page is set in a font.", pages: 1, read: 1 });
});

test("a scanned sheet with a line of letters stamped on it is read as well; a title on a photograph stays a title", () => {
  const got = readPdf(pdf("stamped", "titled", "text"));
  assert.equal(words(got.text), `CASE PAGE OF ${ALL} THE NORTH EVERY WORD OF THIS PAGE IS SET IN A FONT`);
  assert.deepEqual([got.seen, got.unseen], [1, undefined]);
  assert.match(got.text, /^(?:# )?Case 12, page 3 of 10\n\n/);
  assert.equal(words(readPdf(pdf("twice")).text), ALL, "what a program wrote over the scan, out of the scan, is told once");
});

test("a picture among the text is read when somebody asks for it, and what it says stands in its place", () => {
  const Real = WebAssembly.Instance;
  try {
    // (the first reader says where the picture is when it is asked for that, and else nothing of it)
    (WebAssembly as { Instance: unknown }).Instance = function (mod: WebAssembly.Module, given: WebAssembly.Imports) {
      const { exports } = new Real(mod, given) as { exports: Record<string, any> };
      const paper_read = (_file: number, _bytes: number, out: number, _room: number, _first: number, _most: number, pictures: number) => {
        const said = Buffer.from(`+1\0Above it, and a little more.\n\n${pictures ? "\uE0000 396 306 792\n\n" : ""}Below it.`);
        new Uint8Array(exports.memory.buffer, out, said.length).set(said);
        return said.length;
      };
      return { exports: "paper_read" in exports ? { ...exports, paper_read } : exports };
    };
    const file = pdf("figure");
    assert.deepEqual(readPdf(file), { text: "Above it, and a little more.\n\nBelow it.", pages: 1, read: 1 });
    const looked = readPdf(file, undefined, true);
    assert.equal(words(looked.text), `ABOVE IT AND A LITTLE MORE ${ALL} BELOW IT`);
    assert.deepEqual([looked.pictures, looked.seen, looked.unseen], [1, undefined, undefined]);
    assert.equal(
      readPdf(file, 0, true).text,
      "Above it, and a little more.\n\n\n\nBelow it.",
      "no time: the line that stood for it is gone",
    );
  } finally {
    WebAssembly.Instance = Real;
  }
});

test("what is written on a picture file; one that is damaged, or none at all, says so", () => {
  const file = png();
  assert.equal(words(readPicture(file)), ALL);
  assert.throws(() => readPicture(file.subarray(0, 200)), /damaged/);
  assert.throws(() => readPicture(Buffer.from("GIF89a and then nothing of the kind")), /damaged/);
  const begins = {
    "\xff\xd8\xff\xe0": true,
    "\x89PNG\r\n\x1a\n": true,
    GIF89a: true,
    "RIFF\x10\0\0\0WEBPVP8 ": true,
    "II*\0": true,
    "MM\0*": true,
  };
  for (const [head, is] of Object.entries({ ...begins, "BM and other words": false, "%PDF-1.4": false, "<!doctype": false, "": false }))
    assert.equal(isPicture(Buffer.from(head, "latin1")), is, head);
});

test("a scan in black and white is read, and of a file with many pages every one, without the smaller copies between them", () => {
  assert.equal(words(readPicture(tiff([LINES]))), ALL);
  assert.equal(words(readPicture(tiff([LINES, [LINES[1]], [], LINES], true))), `${ALL} ${LINES[1][0]} ${ALL}`);
  const endless = tiff([LINES, LINES]);
  endless.writeUInt32LE(endless.readUInt32LE(4), endless.length - 4); // (the last page says that the first one follows)
  assert.equal(words(readPicture(endless)), `${ALL} ${ALL}`);
  assert.throws(() => readPicture(tiff([LINES]).subarray(0, 400)), /damaged/);
});

let site: http.Server,
  at = "";
const asked: string[] = [];
const box = mkdtempSync(join(tmpdir(), "coldblood-eyes-"));
before(async () => {
  const files: Record<string, [string, Buffer]> = {
    "/article": [
      "text/html",
      Buffer.from(`<base href="/files/"><header><img src="/logo.png"></header>
      <main><p>The field report and a photograph of the printed results.</p>
      <object data="report.pdf#page=1" type="application/pdf"></object><iframe src="report.pdf"></iframe>
      <iframe src="/signup"></iframe><img alt="Tracker" width="1" src="/pixel.png"><img src="/decor.png" alt="">
      <figure><img alt="Sheet" src="../sheet.png"></figure><a href="/sheet.png">Full size</a>
      <embed src="https://other.example/elsewhere.pdf"></main>`),
    ],
    "/files/report.pdf": ["application/pdf", pdf("text")],
    "/robots.txt": ["text/plain", Buffer.from("User-agent: *\nDisallow: /sheet.png\n")],
    "/both.pdf": ["application/pdf", pdf("text", "shapes")],
    "/sheet.png": ["image/png", png()],
    "/broken.png": ["image/png", png().subarray(0, 300)],
    "/scan.tif": ["image/tiff", tiff([LINES, [LINES[1]]])],
    "/blank.pdf": ["application/pdf", pdf("nothing")],
    "/three.pdf": ["application/pdf", pdf("shapes", "shapes", "shapes")],
  };
  site = http
    .createServer((req, res) => {
      asked.push(req.url!);
      if (!files[req.url!]) return void res.writeHead(404).end();
      const [type, body] = files[req.url!];
      res.writeHead(200, { "content-type": type }).end(body);
    })
    .listen(0, "127.0.0.1");
  await new Promise((go) => site.once("listening", go));
  at = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});
after(() => {
  site.close();
  rmSync(box, { recursive: true });
});
const open = { private: true, browser: "never" } as const;

test("a crawl can read an embedded PDF and the print on a content image once each", async () => {
  const url = at + "/article",
    start = asked.length,
    plain = await crawl(url, open);
  assert.equal(plain.pages[0].attachments, undefined);
  assert.deepEqual(asked.slice(start), ["/article"]);
  const options = { ...open, attachments: true },
    found = await crawl(url, { ...options, depth: 0 });
  assert.deepEqual(asked.slice(start + 1), ["/article"]);
  assert.deepEqual(
    found.pages[0].attachments?.map((f) => f.url).sort(),
    [at + "/files/report.pdf", at + "/sheet.png", "https://other.example/elsewhere.pdf"].sort(),
  );
  assert.equal(found.pages[0].markdown, plain.pages[0].markdown);
  const r = await crawl(url, options);
  assert.deepEqual(asked.slice(start + 2).sort(), ["/article", "/files/report.pdf", "/sheet.png"]);
  assert.equal(r.pages.find((p) => p.kind === "pdf")?.markdown, "Every word of this page is set in a font.");
  assert.equal(words(r.pages.find((p) => p.kind === "picture")?.markdown ?? ""), ALL);
  const limited = await crawl(url, { ...options, robots: true, exclude: ["report"] });
  assert.deepEqual(
    limited.pages.map((p) => p.url),
    [url],
  );
  assert.deepEqual(
    limited.skipped.map((p) => p.url),
    [at + "/sheet.png"],
  );
  assert.deepEqual(asked.slice(start + 5).sort(), ["/article", "/robots.txt"]);
});

test("attachment discovery stays separate from reading in the CLI and both agent tools", async () => {
  const url = at + "/article",
    start = asked.length;
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ["src/cli.ts", "crawl", url, "--attachments", "--private", "--no-browser", "--max", "1", "--json"],
    { timeout: 30_000 },
  );
  const data = JSON.parse(stdout);
  assert.equal(data.pages.length, 1);
  assert.equal(data.pages[0].attachments.length, 3);
  assert.equal(data.left, 2);
  for (const name of ["read_page", "crawl_site"]) {
    const args = { url, attachments: true, ...(name === "crawl_site" && { max_pages: 1 }) };
    const reply = (await answer(
      { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
      { here: { browser: false, private: true } },
    )) as any;
    const said = reply.result.content[0].text;
    assert.match(said, /Attachments found/);
    assert.ok(said.includes(at + "/files/report.pdf"), said);
    assert.doesNotMatch(said, /Every word of this page is set/);
  }
  assert.deepEqual(asked.slice(start), ["/article", "/article", "/article"]);
});

test("the page reader chooses one source per image, including lazy and responsive pictures", () => {
  const page = readPage(
    `<article>
    <img src="/real.png" data-src="data:," alt="First">
    <img data-original="/lazy.jpg" alt="Second">
    <img srcset="/small.jpg 200w, /big.jpg 800w" alt="Third">
    <picture><source srcset="/one.png 1x, /two.png 2x"><img alt="Fourth"></picture>
    <div hidden><img src="/invisible.jpg"></div></article>`,
    at,
    { attachments: true },
  );
  assert.deepEqual(
    page.attachments?.map((f) => f.url),
    ["/real.png", "/lazy.jpg", "/big.jpg", "/two.png"].map((p) => at + p),
  );
  assert.ok(!("embedded" in page));
});

test("a PDF is found although its address has no ending, by its address or by what the link says", () => {
  const files = [
      "/pdf/1706.03762",
      "/article/12/pdf",
      "/show?id=3&format=pdf",
      "/get/4|View PDF",
      "/get/5|Annual report (PDF, 2 MB)",
      "/get/6|Full-text PDF",
    ],
    pages = [
      "/wiki/PDF|PDF",
      "/tool?title=Special:DownloadAsPdf|Download as PDF",
      "/pdfs-explained|How a PDF is built",
      "/view?next=pdf-tools|Tools",
    ],
    html = [...files, ...pages].map((f) => `<li><a href="${f.split("|")[0]}">${f.split("|")[1] ?? "The paper"}</a></li>`).join("");
  const page = readPage(`<article><p>Papers and pages.</p><ul>${html}</ul></article>`, at, { attachments: true });
  assert.deepEqual(
    page.attachments?.map((f) => f.url),
    files.map((f) => at + f.split("|")[0]),
  );
});

test("the attachment list is bounded even on long galleries", () => {
  const html = "<main>" + Array.from({ length: 80 }, (_, i) => `<img alt="Print" data-src="/${i}.png" src="data:,">`).join("") + "</main>";
  const page = readPage(html, at, { attachments: true });
  assert.equal(page.attachments?.length, 64);
  assert.match(page.attachmentNote ?? "", /first 64/);
});

test("a PDF of which one page is a picture comes whole and says what was read off it; so does a picture, and one that cannot be read says why", async () => {
  const both = await read(`${at}/both.pdf`, open);
  assert.equal(words(both.markdown), `EVERY WORD OF THIS PAGE IS SET IN A FONT ${ALL}`);
  assert.deepEqual([both.kind, both.pages, both.notes.length], ["pdf", 2, 1]);
  assert.match(
    both.notes[0],
    /^1 of 2 pages is a picture and was read off it, in \d+\.\d s, so a letter or a figure here and there may be wrong$/,
  );
  const sheet = await read(`${at}/sheet.png`, open);
  assert.deepEqual([words(sheet.markdown), sheet.kind, sheet.title, sheet.notes.length], [ALL, "picture", "sheet.png", 1]);
  const scan = await read(`${at}/scan.tif`, open);
  assert.deepEqual([words(scan.markdown), scan.pages, scan.notes.length], [`${ALL} ${LINES[1][0]}`, 2, 1]);
  await assert.rejects(
    read(`${at}/broken.png`, open),
    (e: Problem) => e.code === "unreadable" && /^this picture cannot be read: it is damaged/.test(e.message),
  );
  assert.deepEqual((await read(`${at}/blank.pdf`, open)).notes, ["this PDF holds no letters, and no print was found on its pictures"]);
});

test("pages that are pictures are read side by side and come in their order; when the time is over the letters are there and the rest is named; called off, it ends", async () => {
  const file = join(box, "scan.pdf");
  writeFileSync(file, pdf("shapes", "text", "shapes", "shapes"));
  const all = await read(file);
  assert.equal(words(all.markdown), `${ALL} EVERY WORD OF THIS PAGE IS SET IN A FONT ${ALL} ${ALL}`);
  const short = await read(file, { timeoutMs: 1 });
  assert.equal(short.markdown, "Every word of this page is set in a font.");
  assert.deepEqual(short.notes, [
    "3 pages that may be pictures were not looked at in time: more time reads more of them (--timeout, lookMs)",
  ]);
  assert.equal(readPdf(pdf("shapes"), 0).unseen, 1);
  const off = new AbortController(),
    going = read(file, { signal: off.signal });
  setTimeout(() => off.abort(), 30);
  await assert.rejects(going, /called off/);
});

test("a page of many lines is read by several threads, and says what one alone says", async () => {
  const file = pdf("many"),
    alone = readPdf(file);
  assert.equal(words(alone.text), MANY.map(([t]) => t).join(" "));
  writeFileSync(join(box, "many.pdf"), file);
  const all = await read(join(box, "many.pdf"));
  assert.deepEqual([all.markdown, all.notes.length], [alone.text, 1]);
});

test("whoever waits is told how far it is, and the next part of a long text comes out of the same reading", async () => {
  const told: [number, number, string][] = [],
    here = { browser: false, pages: 10, goesOn: true, soonMs: 60_000, letters: 1_000, private: true },
    ask = (from: number) =>
      WORK.read_page(
        { url: `${at}/three.pdf`, from, max_chars: 40, links: true },
        { tell: (...n) => told.push(n) },
        here,
      ) as Promise<string>;
  const first = await ask(0);
  assert.deepEqual(
    told.map(([done, of]) => [done, of]),
    [
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
    ],
  );
  assert.match(told[1][2], /^1 of 3 pictures are read/);
  assert.match(first, /\[\d+ more letters: ask again with from=40\]$/);
  await ask(40);
  assert.deepEqual([asked.filter((u) => u === "/three.pdf").length, told.length], [1, 4]);
  await ask(0);
  assert.equal(asked.filter((u) => u === "/three.pdf").length, 2, "from the beginning it is read anew");
});

test("a page that breaks the engine costs only itself", () => {
  const Real = WebAssembly.Instance;
  let asked = 0;
  try {
    (WebAssembly as { Instance: unknown }).Instance = function (mod: WebAssembly.Module, given: WebAssembly.Imports) {
      const { exports } = new Real(mod, given) as { exports: Record<string, (...a: unknown[]) => number> };
      const eyes_page = (...a: unknown[]) => {
        if (asked++ === 0) throw new WebAssembly.RuntimeError("unreachable");
        return exports.eyes_page(...a);
      };
      return { exports: "eyes_page" in exports ? { ...exports, eyes_page } : exports };
    };
    const got = readPdf(pdf("shapes", "text", "shapes"));
    assert.deepEqual([words(got.text), got.seen, got.unseen], [`EVERY WORD OF THIS PAGE IS SET IN A FONT ${ALL}`, 1, undefined]);
  } finally {
    WebAssembly.Instance = Real;
  }
});
