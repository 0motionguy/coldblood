import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import "../dist/engines.js";
import { seen } from "../dist/seen.js";
let container = "coldblood-reader-078a";
const docker = (...args) => execFileSync("docker",["exec",container,...args],{encoding:"utf8"}).trim();
const usage = () => Number(docker("cat","/sys/fs/cgroup/cpu.stat").match(/usage_usec (\d+)/)[1])/1000;
const dir=join("docs",readdirSync("docs")[0]);
const source=readdirSync(dir,{recursive:true}).filter(p=>p.endsWith(".html")).sort();
const pages=source.map((name,i)=>({id:"doc-"+i, url:"https://example.org/3/"+name,html:readFileSync(join(dir,name),"utf8")}));
const answers=pages.map(({id,url,html})=>JSON.stringify({id,...seen(html,url,200)}));
const lines = pages.map(p=>JSON.stringify(p)+"\n");
const acknowledgements=pages.map(p=>JSON.stringify({op:"ack",id:p.id})+"\n");
console.log("SIZE",pages.length,"pages",lines.reduce((n,x)=>n+Buffer.byteLength(x),0),"bytes in",answers.reduce((n,x)=>n+Buffer.byteLength(x),0),"out, largest input and output",Math.max(...lines.map(x=>Buffer.byteLength(x))),Math.max(...answers.map(x=>Buffer.byteLength(x))));
const direct=`
 import "./dist/engines.js";
 import {seen} from "./dist/seen.js";
 import {createInterface} from "node:readline";
 for await(const s of createInterface({input:process.stdin})){
   const {id,url,html}=JSON.parse(s);
   console.log(JSON.stringify({id,...seen(html,url,200)}));
 }`;
async function run(keep) {
  container=keep===1?"saved-before":"coldblood-reader-078a";
  const t=performance.now(), u=usage();
  const args=keep?["worker/client.mjs"]:["--input-type=module","-e",direct];
  const process=spawn("docker",["exec","-i",container,"node",...args],{stdio:["pipe","pipe","inherit"]});
  const done=once(process,"close");
  const iterator=createInterface({input:process.stdout})[Symbol.asyncIterator]();
  let refused=0, changed=0, ok=0, ack=0;
  for (let i=0;i<pages.length;i+=8){
    const end=Math.min(i+8,pages.length);
    process.stdin.write(lines.slice(i,end).join(""));
    for(let k=i;k<end;k++){
      const {value,done}=await iterator.next();
      assert(!done);
      if(value===answers[k])ok++;
      else {
        const result=JSON.parse(value);
        if(result.error) {
          refused++;
          console.log("CHECK",k,result.error,Buffer.byteLength(lines[k]));
        } else {
          changed++;
          const expected=JSON.parse(answers[k]).page;
          console.log("CHECK",k,"changed fields",Object.keys(expected).filter(key=>JSON.stringify(result.page[key])!==JSON.stringify(expected[key])));
        }
      }
    }
    if(keep){
      process.stdin.write(acknowledgements.slice(i,end).join(""));
      for(let k=i;k<end;k++) {
        const r=JSON.parse((await iterator.next()).value);
        assert.equal(r.id,pages[k].id);
        if (r.acknowledged) ack++;
      }
    }
  }
  process.stdin.end();
  assert.equal((await done)[0],0);
  const wall=performance.now()-t,cpu=usage()-u;
  console.log("OFFLINE",["direct","original","revised"][keep],"ok",ok,"refused",refused,"changed",changed,"ack",ack,"ms",wall.toFixed(1),"cpu",cpu.toFixed(1),"peak",docker("cat","/sys/fs/cgroup/memory.peak"),"storage",docker("du","-s","/jobs"));
  assert.equal(ok,595);
  if (keep) assert.equal(ack,595);
  return [wall,cpu];
}
const sets=[[],[],[]];
for(let i=0;i<6;i++){
  for(const mode of [[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]][i]){
    const sample=await run(mode);
    if(i)sets[mode].push(sample);
  }
}
const mid=(rows,col)=>rows.map(r=>r[col]).sort((a,b)=>a-b)[2].toFixed(2);
for(const [k,set] of sets.entries())
  console.log("SERIES",["direct","original","revised"][k],"wall / CPU ms",mid(set,0),mid(set,1));
const wins = col=>sets[2].filter((v,i)=>v[col]<sets[1][i][col]).length;
console.log("PARITY",pages.length,"all matches, revised wall and CPU wins",wins(0),wins(1));
