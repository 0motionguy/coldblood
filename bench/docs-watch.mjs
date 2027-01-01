// try: counts what a crawl has on its way at once, its new lines, and how often it was told to wait. node --import ./bench/docs-watch.mjs bench/docs.mjs ...
import { subscribe } from "node:diagnostics_channel";
let now = 0, most = 0, asked = 0, told = 0, lines = 0, last = performance.now(), area = 0;
const step = (d) => { const t = performance.now(); area += now * (t - last); last = t; now += d; most = Math.max(most, now); };
const first = performance.now();
let begin = 0, end = 0;
subscribe("http.client.request.start", () => { begin ||= performance.now(); asked++; step(1); });
subscribe("http.client.response.finish", ({ response }) => { step(-1); end = performance.now(); if (response.statusCode === 429 || response.statusCode === 503) told++; });
subscribe("net.client.socket", () => lines++);
process.on("exit", () => console.log(`   asked ${asked}, at most ${most} at once, ${(area / (end - begin)).toFixed(1)} on the mean, ${lines} lines opened, told to wait ${told} times, first ask after ${Math.round(begin - first)} ms`));
