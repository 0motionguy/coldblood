// What runs on each of the other threads (crew.ts): it is handed the compiled engine and then one page after the other, or one file and its engines.
import { parentPort, workerData } from "node:worker_threads";
import { useEngines } from "./engine.ts";
import { eyesOn, type Bare, type Eyes } from "./eyes.ts";
import { readLetters } from "./pdf.ts";
import { seen } from "./seen.ts";

const { file, ms, every, look, coldblood } = workerData ?? {};
/** What a thread is asked that reads pictures: `find` the lines of a page, and hand it over when there are so many that it is worth the trouble; `read` some of them, on a page that another one handed over, if there is one; `tell` what all of them say. */
export type Question = {
  find?: Bare | Uint8Array;
  share?: boolean;
  page?: Uint8Array;
  read?: [from: number, step: number];
  tell?: Uint8Array[];
};
export type Found = { lines: number; page?: Uint8Array };
const WORTH = 12;
function pictures(at: Eyes, { find, share, page, read, tell }: Question): Found | Uint8Array | string {
  if (tell) return at.tell(tell);
  if (page) at.take(page);
  if (read) return at.read(...read);
  const lines = at.find(find!);
  return { lines, page: share && lines >= WORTH ? at.hand() : undefined };
}
/** Answers, or says why not. */
const say = (answer: () => unknown) => {
  try {
    parentPort!.postMessage({ said: answer() });
  } catch (e) {
    parentPort!.postMessage({ no: (e as Error).message });
  }
};
if (coldblood) {
  useEngines({ page: coldblood, judge: workerData.judge, site: workerData.site });
  parentPort?.on("message", ({ id, html, url, status, o }) => parentPort!.postMessage({ id, said: seen(html, url, status, o) }));
} else if (workerData) {
  useEngines({ paper: workerData.paper, pdf: workerData.pdf, eyes: workerData.eyes });
  if (file) say(() => readLetters(file, ms, every));
  if (look) {
    const eyes = eyesOn(look);
    parentPort!.on("message", (question: Question) => say(() => eyes((at) => pictures(at, question))));
  }
}
