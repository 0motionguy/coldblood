// The engines of Coldblood, off the page's own thread: one of these reads files, the others are the cores of the speed test.
import { isPdf, isPicture, officeKind, pdfWords, readOffice, readPage, readPdf, readPicture, useEngines } from "./lib/web.js";

const engines = {};
const engine = async (which) => (engines[which] ??= await WebAssembly.compileStreaming(fetch(new URL(`./${which}.wasm`, import.meta.url))));
useEngines((which) => engines[which]);
let pages = [],
  sizes = [];

self.onmessage = async ({ data: { id, bytes, name, url = "", load, module, run, seal } }) => {
  // (without an address the links of a file stay as they stand in it)
  try {
    if (seal) {
      // what an engine wants from this computer, and how big it is
      const wants = WebAssembly.Module.imports(await engine(seal)).map((i) => `${i.module}.${i.name}`);
      return self.postMessage({
        id,
        wants,
        size: performance.getEntriesByName(new URL(`./${seal}.wasm`, import.meta.url).href)[0]?.decodedBodySize ?? 0,
      });
    }
    if (load) {
      engines.page = module;
      const enc = new TextEncoder();
      pages = (await (await fetch(new URL(load, import.meta.url))).json()).map((p) => enc.encode(p)); // (as bytes, for that is how a page comes from its site; and each thread takes them out of the browser's own store: handed over they would hold up the picture)
      sizes = pages.map((p) => p.length);
      readPage(pages[0], "https://page.example/");
      return self.postMessage({ id, size: sizes.reduce((a, b) => a + b, 0) / sizes.length });
    }
    if (run) {
      // reads the pages in turn until the time is over
      let n = 0,
        size = 0,
        told = performance.now(),
        at = Math.floor(Math.random() * pages.length);
      for (const ends = told + run; performance.now() < ends; at = (at + 1) % pages.length) {
        readPage(pages[at], "https://page.example/");
        n++;
        size += sizes[at];
        if (performance.now() - told > 70) {
          told = performance.now();
          self.postMessage({ id, n, size });
          n = size = 0;
        }
      }
      return self.postMessage({ id, n, size, over: true });
    }
    if (!bytes) return self.postMessage({ id, module: await engine("page") });
    const file = new Uint8Array(bytes),
      pdf = isPdf(file),
      picture = !pdf && isPicture(file),
      office = pdf || picture ? undefined : officeKind(file, "", name),
      packed = pdf || picture || office === "office" || office === "epub";
    if (
      !packed &&
      !(file[0] === 0xff && file[1] === 0xfe) &&
      !(file[0] === 0xfe && file[1] === 0xff) &&
      file.subarray(0, 4000).some((b) => b < 9 || (b > 13 && b < 32 && b !== 27))
    )
      throw new Error("it is neither a document nor a web page");
    await Promise.all(
      (pdf ? ["paper", "pdf"] : picture ? ["eyes"] : office === "epub" ? ["office", "page"] : office ? ["office"] : ["page"]).map(engine),
    ); // (the chapters of a book are pages)
    const raw = new TextDecoder(packed ? "latin1" : "utf-8").decode(file);
    let ms = Infinity,
      read;
    for (let i = 0, t0 = performance.now(); i < 3 && (!i || performance.now() - t0 < 900); i++) {
      // the best of three: the first one still warms the engine up
      const t = performance.now();
      read = pdf
        ? readPdf(file)
        : { text: picture ? readPicture(file) : office ? readOffice(file, office).markdown : readPage(file, url).markdown };
      ms = Math.min(ms, performance.now() - t);
    }
    if (pdf && !read.text) {
      // a scan: the engine that looks at pictures is large and comes only when it is wanted
      await engine("eyes");
      const t = performance.now();
      read = readPdf(file);
      ms = performance.now() - t;
    }
    self.postMessage({
      id,
      name,
      ms,
      raw,
      text: read.text,
      pages: read.pages,
      pdf,
      packed,
      words: pdf ? pdfWords(file).length : undefined,
    });
  } catch (e) {
    self.postMessage({ id, error: String(e?.message ?? e) });
  }
};
