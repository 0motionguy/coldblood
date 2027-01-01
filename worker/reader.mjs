// A private reader for saved HTML. One process owns the journal and runs one Blood call at a time.
import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { DatabaseSync } from "node:sqlite";
import "../dist/engines.js";
import { useEngines } from "../dist/engine.js";
import { seen } from "../dist/seen.js";

process.umask(0o077);
useEngines({}, { memoryMB: 128 });
const maxLine = 2 * 1024 * 1024;
const db = new DatabaseSync("/jobs/reader.db");
db.exec(`
  PRAGMA journal_mode=WAL;
  PRAGMA synchronous=FULL;
  PRAGMA secure_delete=ON;
  CREATE TABLE IF NOT EXISTS jobs(
    id TEXT PRIMARY KEY, digest TEXT NOT NULL, input TEXT, answer TEXT,
    attempts INTEGER NOT NULL DEFAULT 0
  );
`);
const lookup = db.prepare("SELECT * FROM jobs WHERE id = ?");
const add = db.prepare("INSERT INTO jobs(id, digest, input) VALUES (?, ?, ?)");
const size = db.prepare("SELECT count(*) AS n FROM jobs");
const begin = db.prepare("UPDATE jobs SET attempts = attempts + 1 WHERE id = ?");
const save = db.prepare("UPDATE jobs SET input = NULL, answer = ? WHERE id = ?");
const ack = db.prepare("DELETE FROM jobs WHERE id = ? AND answer IS NOT NULL");

function finish({ id, input, answer, attempts }) {
  if (answer !== null) return answer;
  if (attempts < 2) {
    begin.run(id);
    try {
      const { html, url, status, sharp, foot } = JSON.parse(input);
      answer = JSON.stringify({ id, ...seen(html, url, status, { sharp, foot }) });
      if (Buffer.byteLength(answer) > 4 * 1024 * 1024) answer = JSON.stringify({ id, error: "answer too large" });
    } catch {
      answer = JSON.stringify({ id, error: "could not read page" });
    }
  } else answer = JSON.stringify({ id, error: "interrupted twice" });
  save.run(answer, id);
  return answer;
}

function handle(request) {
  const { id, op = "read" } = request ?? {};
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return '{"error":"invalid id"}';
  const error = (message) => JSON.stringify({ id, error: message });
  if (op === "ack") {
    ack.run(id);
    return JSON.stringify({ id, acknowledged: true });
  }
  const old = lookup.get(id);
  if (op === "get") return old ? finish(old) : error("unknown id");
  if (op !== "read") return error("unknown operation");
  const { url, html, status = 200, sharp = false, foot = false } = request;
  const base = typeof url === "string" && url.length <= 8192 && URL.parse(url);
  if (!base || !["http:", "https:"].includes(base.protocol) || base.username || base.password) return error("invalid base URL");
  if (typeof html !== "string" || typeof sharp !== "boolean" || typeof foot !== "boolean" ||
      !Number.isInteger(status) || status < 100 || status > 599) return error("invalid page");
  const input = JSON.stringify({ url, html, status, sharp, foot });
  const digest = createHash("sha256").update(input).digest("hex");
  if (old) return old.digest === digest ? finish(old) : error("id already used");
  if (size.get().n >= 32) return error("full");
  add.run(id, digest, input);
  return finish(lookup.get(id));
}

function reply(line) {
  let request;
  try {
    request = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(line));
  } catch {
    return '{"error":"invalid JSON"}';
  }
  try {
    return handle(request);
  } catch {
    return '{"error":"storage unavailable, retry with the same id"}';
  }
}

// Bound each frame before decoding. A slow consumer may hold up only its own connection.
async function serve(socket) {
  const frame = Buffer.allocUnsafe(maxLine);
  let used = 0;
  for await (const chunk of socket.iterator({ destroyOnReturn: false })) {
    let start = 0;
    while (start < chunk.length) {
      const end = chunk.indexOf(10, start);
      const length = (end < 0 ? chunk.length : end) - start;
      if (used + length <= maxLine) chunk.copy(frame, used, start, start + length);
      used += length;
      if (end < 0) break;
      const result = used > maxLine ? '{"error":"line too long"}' : reply(frame.subarray(0, used));
      if (!socket.write(result + "\n")) await once(socket, "drain");
      start = end + 1;
      used = 0;
    }
  }
  socket.end(used ? '{"error":"missing newline"}\n' : "");
}

for (const { id } of db.prepare("SELECT id FROM jobs WHERE answer IS NULL").all()) finish(lookup.get(id));
const server = createServer({ allowHalfOpen: true }, (socket) => {
  socket.on("error", () => socket.destroy());
  serve(socket).catch(() => socket.destroy());
});
server.maxConnections = 4;
server.listen("/tmp/reader.sock");
