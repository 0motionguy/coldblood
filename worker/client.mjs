import { createConnection } from "node:net";

const reader = createConnection("/tmp/reader.sock");
reader.on("error", () => {
  console.error("Reader unavailable. Replay any unanswered requests with their original IDs.");
  process.exitCode = 1;
  process.stdin.destroy();
});
process.stdin.pipe(reader).pipe(process.stdout);
