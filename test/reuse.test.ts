import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { test } from "node:test";
import { closeConnections, get } from "../src/net.ts";

test("a reused connection can end just as the next GET starts", async () => {
  const paths: string[] = [], stop = new AbortController();
  let first: Socket | undefined;
  const site = http.createServer((req, res) => {
    paths.push(req.url!);
    if (req.url === "/warm") first = req.socket;
    if (req.url === "/cancel") stop.abort();
    if (req.url === "/reset" || req.url === "/cancel" || (req.url === "/read" && first === req.socket)) {
      req.socket.destroy();
      return;
    }
    res.writeHead(req.url === "/busy" ? 503 : 200).end("The next page.");
  });
  await new Promise<void>((ready) => site.listen(0, "127.0.0.1", ready));
  const base = "http://127.0.0.1:" + (site.address() as AddressInfo).port;
  const read = (path: string, signal?: AbortSignal) => get(base + path, { private: true, signal });
  try {
    await read("/warm");
    const response = await read("/read");
    assert.equal(new TextDecoder().decode(response.body), "The next page.");
    assert.deepEqual(paths, ["/warm", "/read", "/read"]);
    await read("/warm");
    assert.equal((await read("/busy")).status, 503);
    await assert.rejects(read("/cancel", stop.signal));
    assert.deepEqual(paths.slice(3), ["/warm", "/busy", "/cancel"]);
    closeConnections();
    await assert.rejects(read("/reset"));
    assert.deepEqual(paths.slice(6), ["/reset"]);
    await read("/warm");
    await assert.rejects(read("/reset"));
    assert.deepEqual(paths.slice(7), ["/warm", "/reset", "/reset"]);
  } finally {
    closeConnections();
    site.closeAllConnections();
    site.close();
  }
});
