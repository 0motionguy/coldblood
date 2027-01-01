// The limits on work and memory that engine/harden-wasm.mjs puts into every engine, on a small file made here by hand. Offline.
import assert from "node:assert/strict";
import { test } from "node:test";

const { harden } = await import(String(new URL("../engine/harden-wasm.mjs", import.meta.url)));
const uint = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...uint(n >>> 7)]);
const list = (items: number[][]) => [...uint(items.length), ...items.flat()];
const section = (id: number, body: number[]) => [id, ...uint(body.length), ...body];

const less = [0x20, 0, 0x41, 1, 0x6b]; // the first parameter less one
/** Each counts its first parameter down to nothing in a loop, and each leaves the loop in another way. Behind it: how many instructions a round has. */
const loops: Record<string, [code: number[], round: number, more: number]> = {
  "at its end": [[0x03, 0x40, ...less, 0x22, 0, 0x0d, 0, 0x0b], 7, 0],
  "by a branch on a condition": [[0x02, 0x40, 0x03, 0x40, 0x20, 0, 0x45, 0x0d, 1, ...less, 0x21, 0, 0x0c, 0, 0x0b, 0x0b], 10, 1],
  "by a return": [[0x03, 0x40, 0x20, 0, 0x45, 0x04, 0x40, 0x0f, 0x0b, ...less, 0x21, 0, 0x0c, 0, 0x0b], 12, 1],
  "by a table of branches": [[0x02, 0x40, 0x03, 0x40, ...less, 0x22, 0, 0x45, 0x0e, 1, 0, 1, 0x0b, 0x0b], 8, 0],
};
const three = [0x20, 0, 0x20, 1, 0x20, 2],
  nine = [0x20, 1, 0x41, 1, 0x6b, 0x22, 1, 0x0d, 0],
  call = [0x41, 0, 0x41, 0, 0x41, 0xa0, 6, 0x10, 0];
const functions: [name: string, type: number, code: number[]][] = [
  ["copy", 0, [...three, 0xfc, 0x0a, 0, 0]],
  ["fill", 0, [...three, 0xfc, 0x0b, 0]],
  ["grow", 1, [0x20, 0, 0x40, 0]],
  ["forever", 0, [0x03, 0x40, 0x0c, 0, 0x0b]],
  // Rounds with nine of a loop in them that calls nothing, and with a call; and rounds with nine of a loop that calls. A call copies 800 bytes.
  ["both", 0, [0x03, 0x40, 0x41, 9, 0x21, 1, 0x03, 0x40, ...nine, 0x0b, ...call, ...less, 0x22, 0, 0x0d, 0, 0x0b]],
  ["deep", 0, [0x03, 0x40, 0x41, 9, 0x21, 1, 0x03, 0x40, ...call, ...nine, 0x0b, ...less, 0x22, 0, 0x0d, 0, 0x0b]],
  // Behind each loop a 7 is written to the beginning of the memory: only the return does not come there.
  ...Object.entries(loops).map(([name, [code]]): [string, number, number[]] => [name, 0, [...code, 0x41, 0, 0x41, 7, 0x3a, 0, 0]]),
];
const plain = Uint8Array.from([
  0,
  0x61,
  0x73,
  0x6d,
  1,
  0,
  0,
  0,
  ...section(
    1,
    list([
      [0x60, 3, 0x7f, 0x7f, 0x7f, 0],
      [0x60, 1, 0x7f, 1, 0x7f],
    ]),
  ),
  ...section(3, list(functions.map(([, type]) => [type]))),
  ...section(5, [1, 0, 1]),
  ...section(6, list([[0x7f, 0, 0x41, 0, 0x0b]])),
  ...section(
    7,
    list(
      [["memory", 2, 0] as const, ...functions.map(([name], i) => [name, 0, i] as const)].map(([name, kind, i]) => [
        name.length,
        ...Buffer.from(name),
        kind,
        i,
      ]),
    ),
  ),
  ...section(10, list(functions.map(([, , code]) => [...uint(code.length + 2), 0, ...code, 0x0b]))),
]);
type Engine = Record<string, (...n: number[]) => number> & {
  memory: WebAssembly.Memory;
  work_left: WebAssembly.Global<"i64">;
  memory_pages: WebAssembly.Global;
  memory_refused: WebAssembly.Global;
};
const engine = () => new WebAssembly.Instance(new WebAssembly.Module(harden(plain).bytes)).exports as Engine;
/** What a call takes from the counter. */
const work = (e: Engine, call: () => void) => {
  e.work_left.value = 1_000_000n;
  call();
  return 1_000_000 - Number(e.work_left.value);
};

test("a loop is counted in every round, whichever way it is left, and none runs forever", () => {
  const e = engine(),
    here = new Uint8Array(e.memory.buffer);
  for (const [name, [, round, more]] of Object.entries(loops)) {
    here[0] = 0;
    assert.equal(
      work(e, () => e[name](1000, 0, 0)),
      round * (1000 + more),
      name,
    );
    assert.equal(here[0], name === "by a return" ? 0 : 7, `${name}: it goes on where it should`);
    e.work_left.value = 500n;
    assert.throws(() => e[name](1000, 0, 0), WebAssembly.RuntimeError, name);
    assert.ok(e.work_left.value < 0n, `${name}: the counter says why`);
  }
  assert.deepEqual(
    [work(e, () => e.both(10, 0, 0)), work(e, () => e.deep(10, 0, 0))],
    [10 * (9 * 7 + 20 + 100), 10 * (9 * (18 + 100) + 9)],
  );
  e.work_left.value = 1_000_000n;
  assert.throws(() => e.forever(0, 0, 0), WebAssembly.RuntimeError);
  assert.ok(e.work_left.value < 0n);
});

test("copies and fills of every length do what the machine's own do, also onto themselves, and are paid for", () => {
  const e = engine(),
    here = new Uint8Array(e.memory.buffer),
    other = Uint8Array.from({ length: here.length }, (_, i) => (Math.imul(i, 2654435761) >>> 13) & 255);
  here.set(other);
  let seed = 7;
  const any = (n: number) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), Math.floor((seed / 2 ** 32) * n));
  for (let n = 0; n <= 300; n++)
    for (let k = 0; k < 40; k++) {
      const to = any(700),
        from = k % 3 ? Math.max(0, to + any(2 * n + 3) - n - 1) : any(700),
        value = any(1000);
      assert.equal(
        work(e, () => (k % 4 ? e.copy(to, from, n) : e.fill(to, value, n))),
        n >> 3,
      );
      if (k % 4) other.copyWithin(to, from, from + n);
      else other.fill(value & 255, to, to + n);
      assert.equal(
        Buffer.compare(here.subarray(0, 2048), other.subarray(0, 2048)),
        0,
        `${k % 4 ? "copy" : "fill"} of ${n} from ${from} to ${to}`,
      );
    }
  const end = here.length;
  e.work_left.value = 1_000_000n;
  for (const n of [1, 3, 7, 15, 30, 60, 120, 200])
    for (const call of [() => e.copy(end - n + 1, 0, n), () => e.copy(0, end - n + 1, n), () => e.fill(end - n + 1, 0, n)])
      assert.throws(call, WebAssembly.RuntimeError, `${n} bytes over the end of the memory`);
});

test("the memory grows as far as it is allowed to, and says when it was refused", () => {
  const e = engine();
  e.memory_pages.value = 3;
  assert.deepEqual(
    [e.grow(1), e.memory_refused.value, e.grow(5), e.memory_refused.value, e.memory.buffer.byteLength >> 16],
    [1, 0, -1, 1, 2],
  );
});
