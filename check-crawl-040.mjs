import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
const mode = process.argv[2];
if (mode === "instrument") {
  const path = "links/dist/page.js", src = readFileSync(path, "utf8");
  const line = "if (left & LEFT.LINKS) {";
  assert.equal(src.split(line).length, 2);
  writeFileSync(path, 'import {appendFileSync} from "node:fs";\n' +
    src.replace(line, 'appendFileSync("/tmp/path", (left & LEFT.LINKS) ? "x" : ".");\n' + line));
} else if (mode === "summary") {
  const all = readFileSync("rows.jsonl","utf8").trim().split("\n").map(s=>JSON.parse(s));
  assert.equal(all.length, 36);
  assert.ok(all.every(r=>r.sentences==="515/518" && r.files===576));
  assert.equal(new Set(all.map(r=>r.digest)).size,1);
  assert.equal(new Set(all.map(r=>r.sentences)).size,1);
  const med = a => {
    const b = a.toSorted((a,b)=>a-b), i = Math.floor(b.length/2);
    return (b[i]+b[b.length-i-1])/2;
  };
  console.log("Median elapsed ms, CPU seconds, sampled peak anonymous MiB. Paired differences are against 0.4.0. All file contents matched.");
  for (const rows of [all.filter(r=>r.at===0),all.filter(r=>r.at===16),all]) {
    const base = rows.filter(r=>r.mode==="release");
    for (const name of ["release","links","combined"]) {
      const group = rows.filter(r=>r.mode===name);
      assert.equal(group.length,base.length);
      const elapsed = group.map(r=>r.ms);
      const paired = group.map((r,i)=>r.ms-base[i].ms);
      console.log("RESULT",JSON.stringify({setting: rows.length===36?"both":rows[0].at, name, n:group.length,
        ms:med(elapsed),range:[Math.min(...elapsed),Math.max(...elapsed)],cpu:med(group.map(r=>r.cpu)),
        memory:med(group.map(r=>r.memory)), pairedMs:med(paired), faster:paired.filter(d=>d<0).length,
        files:group[0].files,sentences:group[0].sentences}));
    }
  }
} else {
  const r = JSON.parse(readFileSync("/tmp/run","utf8"));
  assert.equal(r.code,0,r.said);
  assert.equal(r.files,576);
  assert.ok(r.at_once_seen<=16);
  const files = readdirSync("/tmp/out").map(f=>readFileSync("/tmp/out/"+f,"utf8")).sort();
  const hash = createHash("sha256");
  for(const f of files) hash.update(String(f.length)+":").update(f);
  const trace = existsSync("/tmp/path") ? readFileSync("/tmp/path","utf8") : "";
  if (existsSync("/tmp/path")) assert.ok(trace.length > 0);
  console.log(JSON.stringify({mode,at:r.at,ms:r.took_ms,cpu:r.processor_s,memory:r.memory_mb,
    files:r.files,sentences:r.right.join("/"),digest:hash.digest("hex"),requests:r.log.length,
    ...(trace && {calls:trace.length,hostLinkPasses:trace.split("x").length-1})}));
}
