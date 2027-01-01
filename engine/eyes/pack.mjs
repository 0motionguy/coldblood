// The two networks of sumoOCR-tiny (Apache 2.0, itself made of PP-OCRv6 tiny) in the form that nets/net.blood reads: layers in order, activations and biases drawn into the layer before,
// weights in panels of eight channels, as bytes with a scale or as halves. They become a section of the engine's own file, "eyes", that only the host looks at.
//   node pack.mjs <det.onnx> <rec.onnx> <rec.classes.json> <engine.wasm> <out.wasm>
import { readFileSync, writeFileSync } from "node:fs";
import { load } from "./onnx.mjs";

const KIND = { DENSE: 1, DEEP: 2, POOL: 3, GAP: 4, ROWS: 5, ADD: 6, GATE: 7, UP: 8, CONCAT: 9, SPREAD: 10 }, ACT = { Relu: 1, Gelu: 2, HardSwish: 3, HardSigmoid: 4, Sigmoid: 5 };
const need = (ok, what) => { if (!ok) throw new Error(what); };

/** @returns {{layers: object[], slots: number, out: number}} */
function plan(file) {
  const m = load(file), same = new Map(), drawn = new Map(), fixed = new Map(), uses = new Map(), made = new Map(), swish = new Map(), gated = new Map(), layers = [];
  for (const [k, t] of m.weights) fixed.set(k, { dims: t.dims, data: t.data, kind: t.kind });
  const at = (n) => { while (same.has(n)) n = same.get(n); return n; };
  /** The layer's result that holds a value, also when an activation or a bias was drawn into that layer. */
  const real = (n) => { n = at(n); while (drawn.has(n)) n = at(drawn.get(n)); return n; };
  const nodes = [];
  for (const n of m.nodes) {
    if (n.op === "Constant") fixed.set(n.out[0], { dims: n.at.value.dims, data: n.at.value.data, kind: n.at.value.kind });
    else if (n.op === "DequantizeLinear" && fixed.has(n.in[0])) {
      const q = fixed.get(n.in[0]), scale = fixed.get(n.in[1]).data, zero = n.in[2] ? fixed.get(n.in[2]).data : [0]; need(Array.from(zero).every((z) => Number(z) === 0), "a zero point"); need((n.at.axis ?? 0) === 0 || scale.length === 1, "scales along another side");
      const per = q.data.length / (q.dims[0] || 1), s = (i) => scale[scale.length === 1 ? 0 : Math.floor(i / per)];
      fixed.set(n.out[0], q.kind === "i8" ? { dims: q.dims, kind: "i8", q: q.data, scale: Array.from({ length: q.dims[0] }, (_, i) => scale[scale.length === 1 ? 0 : i]) } : { dims: q.dims, kind: "f32", data: Float32Array.from(q.data, (v, i) => v * s(i)) });
    } else if (n.op === "QuantizeLinear" || n.op === "DequantizeLinear" || n.op === "Transpose" || n.op === "Softmax") same.set(n.out[0], n.in[0]);
    else nodes.push(n);
  }
  for (const n of nodes) for (const i of n.in) if (i && !fixed.has(at(i)) && !fixed.has(i)) uses.set(at(i), [...(uses.get(at(i)) ?? []), n]);
  const users = (x) => uses.get(at(x)) ?? [], fix = (x) => fixed.get(x) ?? fixed.get(at(x));
  const add = (l, out) => { layers.push(l); l.name = out; made.set(out, l); return l; };
  /** The layer whose result `x` is, when nobody else wants it and nothing has been done to it yet. */
  const open = (x, n, more = []) => { const l = made.get(real(x)); return l && (l.body ?? l).kind <= 2 && !(l.body ?? l).act && users(x).every((u) => u === n || more.includes(u)) ? l.body ?? l : null; };
  for (const n of nodes) {
    const [x, y, z] = n.in, out = n.out[0];
    if (n.op === "Conv") {
      const w = fix(y), b = z ? fix(z) : null, flat = w.dims.length === 3, [oc, per, kh, kw] = flat ? [w.dims[0], w.dims[1], 1, w.dims[2]] : w.dims, g = n.at.group ?? 1, s = n.at.strides, upper = n.at.auto_pad === "SAME_UPPER";
      need(n.at.dilations.every((d) => d === 1), "holes"); if (upper) need(s.every((v) => v === 1), "a stride with SAME_UPPER");
      const pads = upper ? [Math.floor((kh - 1) / 2), Math.floor((kw - 1) / 2), Math.ceil((kh - 1) / 2), Math.ceil((kw - 1) / 2)] : flat ? [0, n.at.pads[0], 0, n.at.pads[1]] : n.at.pads; need(g === 1 || (g === oc && per === 1), "groups");
      add({ kind: g === 1 ? KIND.DENSE : KIND.DEEP, in: [real(x)], kh, kw, sh: flat ? 1 : s[0], sw: flat ? s[0] : s[1], pads, ic: per * g, oc, w, order: (o, k, ky, kx) => ((o * per + k) * kh + ky) * kw + kx, bias: b ? Float32Array.from(b.data) : new Float32Array(oc) }, out);
    } else if (n.op === "ConvTranspose") {
      const w = fix(y), [ic, oc, kh, kw] = w.dims; need(kh === 2 && kw === 2 && n.at.strides.every((s) => s === 2) && n.at.pads.every((p) => p === 0) && w.kind === "f32" && (n.at.group ?? 1) === 1, "another kind of upward layer");
      const body = add({ kind: KIND.DENSE, in: [real(x)], kh: 1, kw: 1, sh: 1, sw: 1, pads: [0, 0, 0, 0], ic, oc: oc * 4, w, order: (o, k) => ((k * oc + (o % oc)) * 2 + ((o / oc) >> 1)) * 2 + (Math.floor(o / oc) & 1), bias: new Float32Array(oc * 4) }, `${out}#body`);
      const l = add({ kind: KIND.SPREAD, in: [`${out}#body`], ic: oc * 4, oc }, out); l.body = body;
    } else if (n.op === "MatMul") {
      const w = fix(y), [ic, oc] = w.dims; need(w.kind === "f32", "whole numbers in a product"); add({ kind: KIND.DENSE, in: [real(x)], kh: 1, kw: 1, sh: 1, sw: 1, pads: [0, 0, 0, 0], ic, oc, w, order: (o, k) => k * oc + o, bias: new Float32Array(oc) }, out);
    } else if (n.op === "Relu" || n.op === "Gelu" || n.op === "Sigmoid") {
      if (n.op === "Gelu") need(n.at.approximate === "tanh", "the other gelu"); const l = open(x, n); need(l, `${n.op} on its own`); l.act = ACT[n.op]; drawn.set(out, real(x));
    } else if (n.op === "HardSigmoid") {
      need(Math.abs(n.at.beta - 0.5) < 1e-6, "beta"); const u = users(out); if (u.length === 1 && u[0].op === "Mul" && u[0].in.some((i) => at(i) === at(x))) { need(Math.abs(n.at.alpha - 1 / 6) < 1e-6, "alpha"); swish.set(out, { x: at(x), n }); continue; }
      const l = open(x, n); need(l, "HardSigmoid on its own"); l.act = ACT.HardSigmoid; l.alpha = n.at.alpha; drawn.set(out, real(x));
    } else if (n.op === "Mul") {
      const h = swish.get(at(y)) ?? swish.get(at(x)); if (h) { const l = open(h.x, n, [h.n]); need(l, "HardSwish on its own"); l.act = ACT.HardSwish; drawn.set(out, real(h.x)); continue; }
      const u = users(out); if (u.length === 1 && u[0].op === "Add" && u[0].in.some((i) => at(i) === at(x))) { gated.set(out, [real(x), real(y)]); continue; }
      add({ kind: KIND.GATE, in: [real(x), real(y)], f: 0 }, out);
    } else if (n.op === "Add") {
      const c = fix(x) ? [y, fix(x)] : fix(y) ? [x, fix(y)] : null; if (c) { const l = open(c[0], n); need(l, "a sum with a constant on its own"); l.bias = l.bias.map((v, i) => v + c[1].data[i % c[1].data.length]); drawn.set(out, real(c[0])); continue; }
      const g = gated.get(at(y)) ?? gated.get(at(x)); if (g) add({ kind: KIND.GATE, in: g, f: 1 }, out); else add({ kind: KIND.ADD, in: [real(x), real(y)] }, out);
    } else if (n.op === "MaxPool") { need(n.at.auto_pad === "SAME_UPPER" && n.at.kernel_shape.join() === "2,2" && n.at.strides.join() === "1,1", "another pool"); add({ kind: KIND.POOL, in: [real(x)] }, out); }
    else if (n.op === "GlobalAveragePool") add({ kind: KIND.GAP, in: [real(x)] }, out);
    else if (n.op === "ReduceMean") { const axes = Array.from(fix(y).data, Number); if (axes.join() === "2,3") add({ kind: KIND.GAP, in: [real(x)] }, out); else { need(axes.join() === "2" && n.at.keepdims === 0, "another mean"); add({ kind: KIND.ROWS, in: [real(x)] }, out); } }
    else if (n.op === "Concat") { need(n.at.axis === 1 && n.in.length <= 4, "another chain"); add({ kind: KIND.CONCAT, in: n.in.map(real) }, out); }
    else if (n.op === "Resize") { const f = fix(z).data; need(n.at.mode === "nearest" && f[2] === f[3], "another resize"); add({ kind: KIND.UP, in: [real(x)], f: f[2] }, out); }
    else throw new Error(`no layer for ${n.op}`);
  }
  // places in memory: one is free again when the last layer that reads it is through
  const last = new Map(), end = real(m.outputs[0].name); layers.forEach((l, i) => l.in.forEach((v) => last.set(v, i))); last.set(end, layers.length); const place = new Map([[at(m.inputs[0].name), 0]]), free = []; let slots = 1;
  layers.forEach((l, i) => { l.from = l.in.map((v) => { need(place.has(v), `${v} is not made`); return place.get(v); }); l.to = free.length ? free.pop() : slots++; place.set(l.name, l.to); for (const v of new Set(l.in)) if (last.get(v) === i) free.push(place.get(v)); if (!last.has(l.name)) throw new Error(`nobody reads ${l.name}`); });
  return { layers, slots, out: place.get(end) };
}

const bytes = [], u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); bytes.push(b); }, f32 = (v) => { const b = Buffer.alloc(4); b.writeFloatLE(v); bytes.push(b); };
/** A number as a half, to the nearest. */
function half(v) { const f = new Float32Array([v]), b = new Uint32Array(f.buffer)[0], s = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112; if (e <= 0) return s; need(e < 31, "too large for a half"); const r = ((e << 10) | ((b >>> 13) & 1023)) + ((b >>> 12) & 1); return s | r; }
bytes.push(Buffer.from("EYES")); u32(1);
const [, , det, rec, classes, engine, out] = process.argv; let whole = 0, halves = 0;
for (const p of [plan(det), plan(rec)]) {
  u32(p.layers.length); u32(p.slots); u32(p.out);
  for (const l of p.layers) {
    const [top, left, bottom, right] = l.pads ?? [0, 0, 0, 0], per = l.kind === KIND.DENSE ? l.kh * l.kw * l.ic : l.kind === KIND.DEEP ? l.kh * l.kw : 0, panels = per ? Math.ceil(l.oc / 8) : 0, form = !per ? 0 : l.w.kind === "i8" ? 1 : 2;
    for (const v of [l.kind, l.act ?? 0]) u32(v); f32(l.alpha ?? 0); for (const v of [...l.from, 0, 0, 0].slice(0, 4)) u32(v); for (const v of [l.in.length, l.to, l.kh ?? 0, l.kw ?? 0, l.sh ?? 0, l.sw ?? 0, top, left, bottom, right, l.ic ?? 0, l.oc ?? 0, l.f ?? 0, form, panels, per]) u32(v);
    for (let p8 = 0; p8 < panels; p8++) {
      for (let j = 0; j < 8; j++) f32(l.bias[p8 * 8 + j] ?? 0); if (form === 1) for (let j = 0; j < 8; j++) f32(l.w.scale[p8 * 8 + j] ?? 0);
      const b = Buffer.alloc(per * 8 * form); let i = 0;
      for (let ky = 0; ky < l.kh; ky++) for (let kx = 0; kx < l.kw; kx++) for (let k = 0; k < (l.kind === KIND.DENSE ? l.ic : 1); k++) for (let j = 0; j < 8; j++) { const o = p8 * 8 + j; if (form === 1) b.writeInt8(o < l.oc ? l.w.q[l.order(o, k, ky, kx)] : 0, i++); else { b.writeUInt16LE(o < l.oc ? half(l.w.data[l.order(o, k, ky, kx)]) : 0, i); i += 2; } }
      if (form === 1) whole += b.length; else halves += b.length / 2; bytes.push(b);
    }
  }
}
const letters = JSON.parse(readFileSync(classes, "utf8")); need(letters[0] === "blank" && letters.at(-1) === " ", "the letters"); u32(letters.length); for (const [i, c] of letters.entries()) { const b = Buffer.from(i ? c : "", "utf8"); bytes.push(Buffer.from([b.length]), b); }
const nets = Buffer.concat(bytes), leb = (n) => { const b = []; do b.push((n & 127) | (n > 127 ? 128 : 0)); while ((n >>>= 7)); return Buffer.from(b); }, name = Buffer.from("\x04eyes");
writeFileSync(out, Buffer.concat([readFileSync(engine), Buffer.from([0]), leb(name.length + nets.length), name, nets])); console.log(`the networks: ${nets.length} bytes, ${whole} weights as bytes, ${halves} as halves`);
