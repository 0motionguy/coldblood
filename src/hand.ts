// What runs on each of the other threads (crew.ts): it is handed the compiled engine and then one page after the other, or one file and its engines.
import { parentPort, workerData } from "node:worker_threads";
import { useEngines } from "./engine.ts";
import { pictured, readPicture } from "./eyes.ts";
import { readLetters } from "./pdf.ts";
import { seen } from "./seen.ts";

const { file, ms, look, picture, coldblood } = workerData ?? {};
/** Answers, or says why not. */
const say = (answer: () => unknown) => {
  try {
    parentPort!.postMessage({ said: answer() });
  } catch (e) {
    parentPort!.postMessage({ no: (e as Error).message });
  }
};
if (coldblood) {
  useEngines({ page: coldblood, judge: workerData.judge });
  parentPort?.on("message", ({ id, html, url, status, o }) => parentPort!.postMessage({ id, said: seen(html, url, status, o) }));
} else if (workerData) {
  useEngines({ paper: workerData.paper, pdf: workerData.pdf, eyes: workerData.eyes });
  if (file) say(() => readLetters(file, ms));
  if (picture) say(() => readPicture(picture));
  if (look) {
    const at = pictured(look);
    parentPort!.on("message", (page: number) => say(() => at(page)));
  }
}
