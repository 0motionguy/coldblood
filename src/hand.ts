// What runs on each of the other threads (crew.ts): it is handed the compiled engine and then one page after the other, or one PDF and its engines.
import { parentPort, workerData } from "node:worker_threads";
import { useEngines } from "./engine.ts";
import { readPdf } from "./pdf.ts";
import { seen } from "./seen.ts";

if (workerData?.file) {
  useEngines({ paper: workerData.paper, pdf: workerData.pdf });
  try {
    parentPort!.postMessage({ said: readPdf(workerData.file, workerData.ms) });
  } catch (e) {
    parentPort!.postMessage({ no: (e as Error).message });
  }
} else if (workerData?.coldblood) {
  useEngines({ page: workerData.coldblood, judge: workerData.judge });
  parentPort?.on("message", ({ id, html, url, status, o }) => parentPort!.postMessage({ id, said: seen(html, url, status, o) }));
}
