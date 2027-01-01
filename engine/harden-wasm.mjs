/**
 * Puts two hard limits into an engine's WebAssembly file, so that they hold whatever it is given to read:
 *
 * - Work. Every loop, every long function and every bulk copy takes from a counter. When it runs
 *   out, the engine stops with a trap. So no input can make a call run forever.
 * - Memory. Growing the memory past a ceiling is refused.
 *
 * The file gets three exported globals for this: `work_left`, `memory_pages` and `memory_refused`.
 *
 *     node harden-wasm.mjs in.wasm out.wasm
 *
 * This is one pass over the instructions. It adds code and never moves or removes any, apart from
 * `memory.grow`, `memory.copy` and `memory.fill`, which become calls to checked versions. An
 * instruction that is not in the tables below stops the build.
 *
 * From pdfsheaf (github.com/Hilani/pdfsheaf at 78be2f0, tools/harden-wasm.mjs), BSD 3-Clause, see
 * licenses/pdfsheaf-LICENSE.txt. Two things are ours. They make the limits cheaper and count the same, to the step:
 *
 * - A loop that calls nothing keeps the counter in a local while it runs. In a global, every round
 *   waited for the write of the round before.
 * - Copies and fills of up to 128 bytes are done in place. V8 makes a call into C of each one.
 */

import { readFileSync, writeFileSync } from "node:fs";

/** Straight-line instructions from which a function counts its own cost. */
const LONG_FUNCTION = 48;
/** What a call costs on top, for the short function it may lead to. */
const CALL_COST = 8;
/** The most that one round of a loop or one call costs. Long bodies are mostly branches not taken. */
const MAX_COST = 32;
/** Bytes that a bulk copy or fill moves for one unit of work. */
const BULK_SHIFT = 3;

const I32 = 0x7f;
const I64 = 0x7e;
const V128 = 0x7b;
const SECTION = { type: 1, function: 3, global: 6, export: 7, code: 10 };

class Reader {
  constructor(bytes, at = 0) {
    this.bytes = bytes;
    this.at = at;
  }
  byte() {
    if (this.at >= this.bytes.length) throw new Error("unexpected end of the file");
    return this.bytes[this.at++];
  }
  skip(n) {
    this.at += n;
    if (this.at > this.bytes.length) throw new Error("unexpected end of the file");
  }
  uint() {
    let value = 0;
    let scale = 1;
    for (;;) {
      const b = this.byte();
      value += (b & 127) * scale;
      if (b < 128) return value;
      scale *= 128;
    }
  }
  /** A LEB128 number whose value does not matter here. */
  leb() {
    while (this.byte() >= 128);
  }
}

function uint(value) {
  const out = [];
  do {
    const b = value % 128;
    value = Math.floor(value / 128);
    out.push(value ? b | 128 : b);
  } while (value);
  return out;
}

/** A signed LEB128 constant. */
function sint(value) {
  let v = BigInt(value);
  const out = [];
  for (;;) {
    const b = Number(v & 127n);
    v >>= 7n;
    if ((v === 0n && !(b & 64)) || (v === -1n && b & 64)) return [...out, b];
    out.push(b | 128);
  }
}

const vector = (items) => [...uint(items.length), ...items.flat()];
const text = (s) => vector([...new TextEncoder().encode(s)]);

function memarg(r) {
  const align = r.uint();
  if (align & 64) r.leb();
  r.leb();
}

/** Skips the operands of the instruction `op` and names it when it needs attention. */
function operands(r, op) {
  if (op >= 0x45 && op <= 0xc4) return;
  if (op >= 0x28 && op <= 0x3e) return memarg(r);
  if (op >= 0x20 && op <= 0x26) return r.leb();
  switch (op) {
    case 0x00:
    case 0x01:
    case 0x05:
    case 0x0b:
    case 0x0f:
    case 0x1a:
    case 0x1b:
    case 0xd1:
      return;
    case 0x02:
    case 0x03:
    case 0x04:
    case 0x0c:
    case 0x0d:
    case 0x10:
    case 0x12:
    case 0x41:
    case 0x42:
    case 0xd0:
    case 0xd2:
      return r.leb();
    case 0x11:
    case 0x13:
      r.leb();
      return r.leb();
    case 0x0e:
      for (let n = r.uint() + 1; n > 0; n--) r.leb();
      return;
    case 0x1c:
      return r.skip(r.uint());
    case 0x3f:
      return r.skip(1);
    case 0x40:
      r.skip(1);
      return "grow";
    case 0x43:
      return r.skip(4);
    case 0x44:
      return r.skip(8);
    case 0xfc: {
      const sub = r.uint();
      if (sub <= 7) return;
      if (sub === 10) {
        r.leb();
        r.leb();
        return "copy";
      }
      if (sub === 11) {
        r.leb();
        return "fill";
      }
      break;
    }
    case 0xfd: {
      const sub = r.uint();
      if (sub <= 11 || sub === 92 || sub === 93) return memarg(r);
      if (sub === 12 || sub === 13) return r.skip(16);
      if (sub >= 21 && sub <= 34) return r.skip(1);
      if (sub >= 84 && sub <= 91) {
        memarg(r);
        return r.skip(1);
      }
      if (sub <= 255) return;
      break;
    }
  }
  throw new Error(`unknown instruction 0x${op.toString(16)} at ${r.at}`);
}

/** Every instruction of a function body: where it starts and ends, its opcode, and its loop. */
function decode(bytes, from, to) {
  const r = new Reader(bytes, from);
  const list = [];
  /** Cost of the straight-line code of each loop. Entry 0 is the code outside all loops. */
  const costs = [0];
  /** The loop around each loop, and whether anything is called in it or in a loop inside it. A call with a trap behind it does not count: it never comes back. */
  const around = [0];
  const calls = [true];
  const open = [];
  /** For each open block, whether a branch to it brings values along. */
  const bare = [];
  let loop = 0;
  while (r.at < to) {
    const start = r.at;
    const op = r.byte();
    const kind = operands(r, op);
    const item = { start, end: r.at, op, kind, loop: -1, inside: loop, depth: open.length };
    if (op === 0x0d) item.bare = bare[open.length - 1 - new Reader(bytes, start + 1).uint()] === true;
    if (op === 0x02 || op === 0x03 || op === 0x04) bare.push(bytes[start + 1] === 0x40);
    if (op === 0x0b) bare.pop();
    if (op === 0x02 || op === 0x04) open.push(loop);
    if (op === 0x03) {
      open.push(loop);
      around.push(loop);
      calls.push(false);
      loop = costs.push(0) - 1;
      item.loop = loop;
    }
    costs[loop] += op === 0x10 || op === 0x11 ? CALL_COST : 1;
    if (kind || op === 0x12 || op === 0x13 || ((op === 0x10 || op === 0x11) && bytes[r.at] !== 0x00))
      for (let l = loop; l > 0 && !calls[l]; l = around[l]) calls[l] = true;
    if (op === 0x0b) loop = open.pop() ?? loop;
    list.push(item);
  }
  if (r.at !== to || open.length) throw new Error("a function body does not end where it should");
  return { list, costs, around, calls };
}

/** Takes `cost` from the counter and traps when nothing is left. Leaves the stack as it was. */
const charge = (work, mine, cost) => [
  0x23,
  ...work,
  0x42,
  ...sint(Math.min(cost, MAX_COST)),
  0x7d,
  0x22,
  ...mine,
  0x24,
  ...work,
  0x20,
  ...mine,
  0x42,
  0x00,
  0x53,
  0x04,
  0x40,
  0x00,
  0x0b,
];

/** The same with the counter in the local `mine`. Only at the trap does it go back. */
const chargeLocal = (work, mine, cost) => [
  0x20,
  ...mine,
  0x42,
  ...sint(Math.min(cost, MAX_COST)),
  0x7d,
  0x22,
  ...mine,
  0x42,
  0x00,
  0x53,
  0x04,
  0x40,
  0x20,
  ...mine,
  0x24,
  ...work,
  0x00,
  0x0b,
];

/** How many parameters each type has. */
function parameters(rest, count) {
  const r = new Reader(rest);
  const out = [];
  for (let i = 0; i < count; i++) {
    if (r.byte() !== 0x60) throw new Error("a type that is no function");
    const n = r.uint();
    r.skip(n);
    r.skip(r.uint());
    out.push(n);
  }
  return out;
}

const get = (local) => [0x20, local];
const set = (local) => [0x21, local];
const i32 = (value) => [0x41, ...sint(value)];
/** `if (test) { ... }` */
const when = (test, ...then) => [...test, 0x04, 0x40, ...then.flat(), 0x0b];
/** Both helpers get a place, a place or a value, and a length. */
const [TO, FROM, LENGTH] = [0, 1, 2];
const atLeast = (n) => [...get(LENGTH), ...i32(n), 0x4f];
const atMost = (n) => [...get(LENGTH), ...i32(n), 0x4d];
/** `place + LENGTH - n` */
const fromEnd = (place, n) => [...get(place), ...get(LENGTH), 0x6a, ...i32(n), 0x6b];
/** `place + (LENGTH >> 1)` */
const middle = (place) => [...get(place), ...get(LENGTH), ...i32(1), 0x76, 0x6a];
const at = (op, offset = 0) => [...op, 0x00, ...uint(offset)];
const [LOAD_16, STORE_16] = [
  [0xfd, 0x00],
  [0xfd, 0x0b],
];
/** The length is paid for first. */
const pay = (work) => [
  0x23,
  ...work,
  ...get(LENGTH),
  0xad,
  0x42,
  BULK_SHIFT,
  0x88,
  0x7d,
  0x24,
  ...work,
  0x23,
  ...work,
  0x42,
  0x00,
  0x53,
  0x04,
  0x40,
  0x00,
  0x0b,
];

/** `n` pieces of `size` bytes from the front and `n` from the back: every length from half of that up. All are read before one is written, so the two places may overlap. */
function copyPieces(n, size, first, load, store) {
  const code = [...fromEnd(FROM, n * size), ...set(3), ...fromEnd(TO, n * size), ...set(4)];
  for (let i = 0; i < n; i++)
    code.push(...get(FROM), ...at(load, i * size), ...set(first + i), ...get(3), ...at(load, i * size), ...set(first + n + i));
  for (let i = 0; i < n; i++)
    code.push(...get(TO), ...get(first + i), ...at(store, i * size), ...get(4), ...get(first + n + i), ...at(store, i * size));
  return [...code, 0x0f];
}

const copyBody = (work) => [
  // two places, eight pieces of 16 bytes, two of 8, three smaller ones
  4,
  2,
  I32,
  8,
  V128,
  2,
  I64,
  3,
  I32,
  ...pay(work),
  ...when(
    atMost(128),
    when(
      atLeast(16),
      when(atMost(32), copyPieces(1, 16, 5, LOAD_16, STORE_16)),
      when(atMost(64), copyPieces(2, 16, 5, LOAD_16, STORE_16)),
      copyPieces(4, 16, 5, LOAD_16, STORE_16),
    ),
    when(atLeast(8), copyPieces(1, 8, 13, [0x29], [0x37])),
    when(atLeast(4), copyPieces(1, 4, 15, [0x28], [0x36])),
    // One to three bytes: the first, the middle one and the last.
    when(
      get(LENGTH),
      get(FROM),
      at([0x2d]),
      set(15),
      middle(FROM),
      at([0x2d]),
      set(16),
      fromEnd(FROM, 1),
      at([0x2d]),
      set(17),
      get(TO),
      get(15),
      at([0x3a]),
      middle(TO),
      get(16),
      at([0x3a]),
      fromEnd(TO, 1),
      get(17),
      at([0x3a]),
    ),
    [0x0f],
  ),
  ...get(TO),
  ...get(FROM),
  ...get(LENGTH),
  0xfc,
  0x0a,
  0x00,
  0x00,
  0x0b,
];

function fillPieces(n, size, value, store) {
  const code = [...fromEnd(TO, n * size), ...set(3)];
  for (let i = 0; i < n; i++)
    code.push(...get(TO), ...get(value), ...at(store, i * size), ...get(3), ...get(value), ...at(store, i * size));
  return [...code, 0x0f];
}

const fillBody = (work) => [
  // a place, the value four times and sixteen times
  2,
  2,
  I32,
  1,
  V128,
  ...pay(work),
  ...when(
    atMost(128),
    when(
      atLeast(16),
      get(FROM),
      [0xfd, 0x0f],
      set(5),
      when(atMost(32), fillPieces(1, 16, 5, STORE_16)),
      when(atMost(64), fillPieces(2, 16, 5, STORE_16)),
      fillPieces(4, 16, 5, STORE_16),
    ),
    get(FROM),
    i32(255),
    [0x71],
    i32(0x01010101),
    [0x6c],
    set(4),
    when(atLeast(8), fillPieces(2, 4, 4, [0x36])),
    when(atLeast(4), fillPieces(1, 4, 4, [0x36])),
    when(get(LENGTH), get(TO), get(4), at([0x3a]), middle(TO), get(4), at([0x3a]), fromEnd(TO, 1), get(4), at([0x3a])),
    [0x0f],
  ),
  ...get(TO),
  ...get(FROM),
  ...get(LENGTH),
  0xfc,
  0x0b,
  0x00,
  0x0b,
];

export function harden(input) {
  const r = new Reader(input);
  if (new DataView(input.buffer, input.byteOffset, 8).getBigUint64(0, true) !== 0x16d736100n) throw new Error("not a WebAssembly 1.0 file");
  r.at = 8;
  const sections = [];
  while (r.at < input.length) {
    const id = r.byte();
    const size = r.uint();
    sections.push({ id, from: r.at, to: r.at + size });
    r.skip(size);
  }
  const find = (id) => sections.find((s) => s.id === id) ?? fail(`section ${id} is missing`);
  if (sections.some((s) => s.id === 2)) throw new Error("the file has imports; the engine must have none");
  const head = (id) => {
    const s = find(id);
    const h = new Reader(input, s.from);
    const count = h.uint();
    return { count, rest: input.subarray(h.at, s.to), at: h.at, to: s.to };
  };

  const types = head(SECTION.type);
  const functions = head(SECTION.function);
  const globals = head(SECTION.global);
  const exports = head(SECTION.export);
  const code = head(SECTION.code);
  if (code.count !== functions.count) throw new Error("functions and bodies do not match");

  const work = uint(globals.count);
  const pages = uint(globals.count + 1);
  const refused = uint(globals.count + 2);
  const helper = { grow: uint(functions.count), copy: uint(functions.count + 1), fill: uint(functions.count + 2) };
  const replaced = { grow: 0, copy: 0, fill: 0 };
  let loops = 0;

  const takes = parameters(types.rest, types.count);
  const kinds = new Reader(functions.rest);
  let local = 0;

  const bodies = [];
  const b = new Reader(input, code.at);
  for (let i = 0; i < code.count; i++) {
    const size = b.uint();
    const start = b.at;
    b.skip(size);
    const locals = new Reader(input, start);
    const groups = locals.uint();
    const first = locals.at;
    let mine = takes[kinds.uint()];
    for (let n = groups; n > 0; n--) {
      mine += locals.uint();
      locals.byte();
    }
    const { list, costs, around, calls } = decode(input, locals.at, start + size);
    const own = uint(mine);
    const back = [0x20, ...own, 0x24, ...work];
    const parts =
      costs.length > 1 || costs[0] >= LONG_FUNCTION
        ? [uint(groups + 1), input.subarray(first, locals.at), [1, I64]]
        : [input.subarray(start, locals.at)];
    if (costs[0] >= LONG_FUNCTION) parts.push(charge(work, own, costs[0]));
    let from = locals.at;
    /** Where the outermost loop begins that calls nothing, while we are in one. */
    let floor = -1;
    for (const item of list) {
      if (item.loop > 0) {
        loops++;
        const quiet = !calls[item.loop];
        if (quiet) local++;
        if (quiet && floor < 0) {
          floor = item.depth;
          parts.push(input.subarray(from, item.start), [0x23, ...work, 0x21, ...own]);
          from = item.start;
        }
        parts.push(input.subarray(from, item.end), quiet ? chargeLocal(work, own, costs[item.loop]) : charge(work, own, costs[item.loop]));
        from = item.end;
      } else if (floor >= 0 && item.op === 0x0b && item.depth === floor + 1) {
        parts.push(input.subarray(from, item.end), back);
        from = item.end;
        floor = -1;
      } else if (floor >= 0 && leaves(input, item, floor)) {
        parts.push(input.subarray(from, item.start));
        if (item.bare) {
          // Most rounds do not leave, and those should not pay for it.
          parts.push([0x04, 0x40, ...back, 0x0c, ...uint(new Reader(input, item.start + 1).uint() + 1), 0x0b]);
          from = item.end;
        } else {
          parts.push(back);
          from = item.start;
        }
      } else if (item.kind) {
        replaced[item.kind]++;
        parts.push(input.subarray(from, item.start), [0x10, ...helper[item.kind]]);
        from = item.end;
      }
    }
    parts.push(input.subarray(from, start + size));
    bodies.push(join(parts));
  }
  if (b.at !== code.to) throw new Error("the code section does not end where it should");
  if (replaced.grow === 0) throw new Error("the engine never grows its memory, so it is not the file this tool is made for");

  // grow(delta): refuses when the size would pass the ceiling, and remembers that it did. The engine
  // asks for one page at a time, and each request is slow for the host. So the memory grows by an
  // eighth at least, or by what was asked for when that is too much.
  const size = [0x3f, 0x00];
  const growBody = [
    0x01,
    0x01,
    I32, // more
    0x20,
    0x00,
    0xad,
    ...size,
    0xad,
    0x7c,
    0x23,
    ...pages,
    0xad,
    0x56, // u64(delta) + u64(size) > u64(pages)
    0x04,
    0x40,
    0x41,
    0x01,
    0x24,
    ...refused,
    0x41,
    0x7f,
    0x0f,
    0x0b,
    ...size,
    0x41,
    0x03,
    0x76,
    0x22,
    0x01,
    0x20,
    0x00,
    0x20,
    0x01,
    0x20,
    0x00,
    0x4b,
    0x1b,
    0x21,
    0x01, // more = max(size >> 3, delta)
    0x23,
    ...pages,
    ...size,
    0x6b,
    0x20,
    0x01,
    0x23,
    ...pages,
    ...size,
    0x6b,
    0x20,
    0x01,
    0x49,
    0x1b,
    0x21,
    0x01, // more = min(pages - size, more)
    0x20,
    0x01,
    0x40,
    0x00,
    0x22,
    0x01,
    0x41,
    0x7f,
    0x47, // the old size, or -1 when the host refuses
    0x04,
    0x40,
    0x20,
    0x01,
    0x0f,
    0x0b,
    0x20,
    0x00,
    0x40,
    0x00,
    0x0b,
  ];
  for (const body of [growBody, copyBody(work), fillBody(work)]) bodies.push(Uint8Array.from(body));

  const patched = new Map([
    [SECTION.type, [uint(types.count + 2), types.rest, [0x60, 1, I32, 1, I32], [0x60, 3, I32, I32, I32, 0]]],
    [SECTION.function, [uint(functions.count + 3), functions.rest, uint(types.count), uint(types.count + 1), uint(types.count + 1)]],
    // Nothing may run before the caller has set the counter.
    [SECTION.global, [uint(globals.count + 3), globals.rest, [I64, 1, 0x42, 0, 0x0b], [I32, 1, 0x41, 0, 0x0b], [I32, 1, 0x41, 0, 0x0b]]],
    [
      SECTION.export,
      [
        uint(exports.count + 3),
        exports.rest,
        [...text("work_left"), 3, ...work],
        [...text("memory_pages"), 3, ...pages],
        [...text("memory_refused"), 3, ...refused],
      ],
    ],
    [SECTION.code, [uint(bodies.length), ...bodies.flatMap((x) => [uint(x.length), x])]],
  ]);
  const out = [input.subarray(0, 8)];
  for (const s of sections) {
    if (s.id === 0) continue; // Names and tool versions: nothing needs them.
    const content = patched.has(s.id) ? join(patched.get(s.id)) : input.subarray(s.from, s.to);
    out.push([s.id], uint(content.length), content);
  }
  const bytes = join(out);
  if (!WebAssembly.validate(bytes)) throw new Error("the result is not valid WebAssembly");
  return { bytes, loops, local, replaced };
}

/** Whether a branch or a return may lead out of the loop that begins at the depth `floor`. */
function leaves(bytes, { op, start, depth }, floor) {
  if (op === 0x0f) return true;
  if (op !== 0x0c && op !== 0x0d && op !== 0x0e) return false;
  const r = new Reader(bytes, start + 1);
  for (let n = op === 0x0e ? r.uint() + 1 : 1; n > 0; n--) if (depth - 1 - r.uint() < floor) return true;
  return false;
}

function fail(message) {
  throw new Error(message);
}

function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

if (import.meta.filename === process.argv[1]) {
  const [from, to] = process.argv.slice(2);
  if (!from || !to) fail("usage: node harden-wasm.mjs in.wasm out.wasm");
  const { bytes, loops, local, replaced } = harden(readFileSync(from));
  writeFileSync(to, bytes);
  console.log(`${to}: ${bytes.length} bytes, ${loops} loops counted, ${local} of them in a local, ${JSON.stringify(replaced)} replaced`);
}
