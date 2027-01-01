// Crawlee as its documentation shows it for one website: CheerioCrawler with enqueueLinks, its storage in memory. It hands over the parsed page; title and HTML are written down here.
import { createWriteStream } from "node:fs";
import { CheerioCrawler, MemoryStorageBackend } from "/crawlee/node_modules/@crawlee/cheerio/index.js";

const [url, pages, at, out] = process.argv.slice(2),
  book = createWriteStream(`${out}/pages.jsonl`);
const crawler = new CheerioCrawler({
  ...(at !== "0" && { maxConcurrency: Number(at) }),
  maxRequestsPerCrawl: Number(pages),
  respectRobotsTxtFile: true,
  storageBackend: new MemoryStorageBackend(),
  async requestHandler({ request, $, enqueueLinks }) {
    book.write(`${JSON.stringify({ url: request.loadedUrl, title: $("title").text(), html: $.html() })}\n`);
    await enqueueLinks();
  },
});
await crawler.run([url]);
await new Promise((done) => book.end(done));
