// Two places in bloodparse that Blood 0.0.30 no longer takes as they stand: the document is asked for something while it is asked already. Here it is asked for one after the other,
// and says the same.   node newer.mjs <src/>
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
]) {
  const path = join(src, name),
    text = readFileSync(path, "utf8");
  if (text.split(old).length !== 2) throw new Error(`${name} is another one than this was written for`);
  writeFileSync(
    path,
    text.replace(old, () => now),
  );
}
