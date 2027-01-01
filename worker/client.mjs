import { createConnection } from "node:net";

const reader = createConnection("/tmp/reader.sock");
let pending = 0, tail = false;
function lines(chunk) {
  let n = 0;
  for (let at = chunk.indexOf(10); at >= 0; at = chunk.indexOf(10, at + 1)) n++;
  return n;
}
process.stdin.on("data", (chunk) => {
  pending += lines(chunk);
  tail = chunk.at(-1) !== 10;
});
reader.on("data", (chunk) => (pending -= lines(chunk)));
reader.on("error", () => { process.exitCode = 1; });
reader.on("close", () => {
  if (process.exitCode || !process.stdin.readableEnded || pending + Number(tail) !== 0) {
    console.error("Reader interrupted. Replay unanswered requests with their original IDs.");
    process.exitCode = 1;
    process.stdin.destroy();
  }
});
process.stdin.pipe(reader).pipe(process.stdout);
