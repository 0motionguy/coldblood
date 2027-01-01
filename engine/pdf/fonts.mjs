// Our repair of pdfsheaf's engine for older PDFs. Papers that TeX set with bitmap fonts, and journals that numbered the letters of their fonts, came out empty.   node fonts.mjs <folder core/>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const files = new Map();
function edit(name, old, now) {
  const s = files.get(name) ?? readFileSync(join(process.argv[2], name), "utf8");
  if (s.split(old).length !== 2) throw new Error(`${name} is not the file this was written for: ${old}`);
  files.set(
    name,
    s.replace(old, () => now),
  );
}

// 1. The names of letters.
edit(
  "font.blood",
  `priv fn put_glyph(mut m: CodeMap, code: u32, name: str) {
    let c = glyph_char(name)
`,
  `priv fn put_glyph(mut m: CodeMap, code: u32, name: str) {
    let tex = tex_char(name, code)
    if tex != 0 { m.put(code, tex); return }
    let c = glyph_char(name)
`,
);
edit(
  "font.blood",
  `    // Any other name we cannot read hides whatever the base encoding had there.
    m.put(code, 0)
}
`,
  `    // Any other name we cannot read hides whatever the base encoding had there, but for one that is only its own code: \`C65\` at 65, as journals had them for years.
    m.put(code, own_code(raw, code))
}

priv fn own_code(name: [u8], code: u32) -> u32 {
    if name.len() < 3 || name.len() > 4 || name[0] != 'C' || code < 33 || code > 126 { return 0 }
    let v: u32 = 0
    for x in name[1..] {
        if !is_digit(x) { return 0 }
        v = v * 10 + (x - '0').to_u32()
    }
    if v == code { code } else { 0 }
}

/// The bitmap fonts of TeX (dvips) call the glyph at a code by the number of that code and 360, in base 36: \`BT\` at 65. The letter is the one that TeX's text fonts have there; 0 for any other name.
priv fn tex_char(name: str, code: u32) -> u32 {
    let b: [u8] = name
    if b.len() != 2 || in_base_36(b[0]) * 36 + in_base_36(b[1]) != code + 360 { return 0 }
    match code {
        11 => 0xfb00
        12 => 0xfb01
        13 => 0xfb02
        14 => 0xfb03
        15 => 0xfb04
        25 => 0xdf
        26 => 0xe6
        27 => 0x153
        28 => 0xf8
        34 => 0x201d
        39 => 0x2019
        92 => 0x201c
        96 => 0x2018
        123 => 0x2013
        124 => 0x2014
        _ => if code > 32 && code < 127 { code } else { 0 }
    }
}

priv fn in_base_36(c: u8) -> u32 {
    if is_digit(c) { (c - '0').to_u32() } else if c >= 'A' && c <= 'Z' { (c - 'A').to_u32() + 10 } else { 1000 }
}
`,
);
// (a name that is only the number of a character, `65` for A)
edit(
  "font.blood",
  "            if from == 0 || from == b.len() || b.len() - from > 3 { return }\n",
  "            if from == 0 && hex || from == b.len() || b.len() - from > 3 { return }\n",
);
edit(
  "font.blood",
  "            if !ok || v > 255 { found.clear(); break }\n",
  "            if !ok || v > 255 || from == 0 && v < 32 { found.clear(); break }\n",
);

// 2. Their size. A bitmap font counts in dots: at size 1 its letters are some 80 units large, not one, and every gap between two of them looked like one between words.
edit(
  "font.blood",
  "    pub descent: f64\n    pub space: f64\n}\n",
  "    pub descent: f64\n    pub space: f64\n    /// How large the letters are at size 1.\n    pub em: f64\n}\n",
);
edit(
  "font.blood",
  "vertical: false, ascent: 0.75, descent: -0.25, space: 0.0,\n",
  "vertical: false, ascent: 0.75, descent: -0.25, space: 0.0, em: 1.0,\n",
);
edit(
  "font.blood",
  "    if f.space <= 0.0 || f.space > 2.0 { f.space = 0.25 }\n",
  "    if f.space <= 0.0 || f.space > 2.0 * f.em { f.space = 0.25 * f.em }\n",
);
edit(
  "font.blood",
  `        scale = d.read_mat(d.get(x, "FontMatrix")).a
        if scale < 0.0 { scale = 0.0 - scale }
`,
  `        let m = d.read_mat(d.get(x, "FontMatrix"))
        scale = if m.a < 0.0 { 0.0 - m.a } else { m.a }
        f.em = d.size_in_dots(x, scale, if m.d < 0.0 { 0.0 - m.d } else { m.d })
`,
);
edit(
  "font.blood",
  "(as_num(d.resolve(ws[i])) ?? 0.0) * scale, -20.0, 20.0) }\n",
  "(as_num(d.resolve(ws[i])) ?? 0.0) * scale, -20.0 * f.em, 20.0 * f.em) }\n",
);
edit(
  "font.blood",
  `/// Fills in the characters that \`/ToUnicode\` did not cover.
`,
  `/// How large the letters of a Type 3 font are at size 1, by their widths and by the box around them all; 1 when it is anywhere near that.
priv fn Doc.size_in_dots(d: Doc, x: Dict, wide: f64, high: f64) -> f64 {
    let sum: f64 = 0.0
    let n: f64 = 0.0
    if d.get(x, "Widths") is .Array(ws) {
        for i in 0..std.num.min(ws.len(), 256) {
            let w = (as_num(d.resolve(ws[i])) ?? 0.0) * wide
            if w > 0.0 { sum += w; n += 1.0 }
        }
    }
    let size = if n > 0.0 { sum / n * 1.85 } else { 0.0 }
    if d.get(x, "FontBBox") is .Array(b) {
        if b.len() == 4 { size = std.num.max(size, ((as_num(d.resolve(b[3])) ?? 0.0) - (as_num(d.resolve(b[1])) ?? 0.0)) * high) }
    }
    if size > 2.5 { std.num.min(size, 2000.0) } else { 1.0 }
}

/// Fills in the characters that \`/ToUnicode\` did not cover.
`,
);
edit(
  "text.blood",
  "    let height = std.f64.sqrt(m.c * m.c + m.d * m.d) * (if g.size < 0.0 { 0.0 - g.size } else { g.size })\n",
  "    let height = std.f64.sqrt(m.c * m.c + m.d * m.d) * (if g.size < 0.0 { 0.0 - g.size } else { g.size }) * f.em\n",
);

for (const [name, s] of files) writeFileSync(join(process.argv[2], name), s);
