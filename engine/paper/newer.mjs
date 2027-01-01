// What is written into bloodparse's own files.   node newer.mjs <src/>
// Two places that Blood 0.0.30 no longer takes as they stand: the document is asked for something while it is asked already. Here it is asked for one after the other, and says the same.
// And where it looks up the names of a font's glyphs it asks signs.blood first how that font names them.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const src = process.argv[2];
for (const [name, old, now] of [
  [
    "reader/color_functions.blood",
    `    let is_one = f.store.is_name(f.item(v, 0)?, b"Separation")\n`,
    `    let first = f.item(v, 0)?\n    let is_one = f.store.is_name(first, b"Separation")\n`,
  ],
  [
    "reader/mesh_shading.blood",
    `    if !space.is_list() || list_len(space) < 2 || !f.store.is_name(f.item(space, 0)?, b"ICCBased") { fail .Command }\n`,
    `    if !space.is_list() || list_len(space) < 2 { fail .Command }\n    let first = f.item(space, 0)?\n    if !f.store.is_name(first, b"ICCBased") { fail .Command }\n`,
  ],
  [
    "reader/own_letters.blood",
    `    let looked: Vec<bool> = Vec.filled(found.len(), false)\n`,
    `    let looked: Vec<bool> = Vec.filled(found.len(), false)\n    let ways: Vec<Naming> = Vec.filled(found.len(), Naming.Plain)\n`,
  ],
  [
    "reader/own_letters.blood",
    `        let f: view PdfFont = out.fonts[at]\n        if f.embedded && !f.buggy_name`,
    `        let f: view PdfFont = out.fonts[at]\n        let way = d.naming_of(f, drawn.runs[r].font, found[at].has_unicode)?\n        if way != Naming.Plain {\n            ways[at] = way\n            found[at].has_unicode = false\n            found[at].encoding = ""\n            trusted[at] = false\n        }\n        if f.embedded && !f.buggy_name`,
  ],
  [
    "reader/own_letters.blood",
    `is .Some(name) { found[at].names.insert(c.code, name) }\n`,
    `is .Some(name) { found[at].names.insert(c.code, true_name(ways[at], c.code, name)) }\n`,
  ],
]) {
  const path = join(src, name),
    text = readFileSync(path, "utf8");
  if (text.split(old).length !== 2) throw new Error(`${name} is another one than this was written for`);
  writeFileSync(
    path,
    text.replace(old, () => now),
  );
}
