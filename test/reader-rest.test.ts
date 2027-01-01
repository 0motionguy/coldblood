import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import "../src/engines.ts";
import { crew, releaseReader } from "../src/crew.ts";

test("a burst of agent crawls reuses one reader, then gives it back", async () => {
  let started = 0;
  const count = () => started++;
  const read = async (team: ReturnType<typeof crew>, n = 9) => {
    for (let i = 0; i < n; i++) {
      const url = "https://example.org/" + i;
      const { page } = await team.see("<p>Observation " + i + " in a small forest.</p>", url, 200, {});
      assert.match(page.markdown, new RegExp("Observation " + i));
    }
  };
  process.on("worker", count);
  try {
    const first = crew(1);
    await read(first);
    first.close(30_000);
    assert.equal(started, 1);

    const small = crew(3);
    await Promise.all(Array.from({ length: 8 }, () => read(small, 1)));
    small.close(30_000);
    assert.equal(started, 1);

    const next = crew(1), other = crew(1);
    await read(next);
    next.close();
    releaseReader(); // the other crawl is still using it
    await read(other);
    assert.equal(started, 1);
    other.close(20);
    await wait(100);

    const after = crew(1);
    await read(after);
    after.close(30_000);
    assert.equal(started, 2);
    releaseReader();
    const last = crew(1);
    await read(last);
    last.close();
    assert.equal(started, 3);
    const short = crew(1);
    await read(short, 1);
    short.close();
    assert.equal(started, 3);
  } finally {
    process.off("worker", count);
    releaseReader();
  }
});
