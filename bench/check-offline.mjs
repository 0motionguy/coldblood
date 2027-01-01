import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import "../dist/engines.js";
import { seen } from "../dist/seen.js";
const container = "coldblood-reader-078a";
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
  console.log("OFFLINE",keep?"journal":"direct","ok",ok,"refused",refused,"changed",changed,"ack",ack,"ms",wall.toFixed(1),"cpu",cpu.toFixed(1),"peak",docker("cat","/sys/fs/cgroup/memory.peak"),"storage",docker("du","-s","/jobs"));
  assert.equal(ok,595);
  if (keep) assert.equal(ack,595);
  return [wall,cpu];
}
const saved=[],plain=[];
for(let i=0;i<4;i++){
  for(const keep of i%2?[true,false]:[false,true]){
    const sample=await run(keep);
    if(i)(keep?saved:plain).push(sample);
  }
}
const mid=(rows,col)=>rows.map(r=>r[col]).sort((a,b)=>a-b)[1].toFixed(2);
console.log("SERIES","direct and journal, wall / CPU ms",mid(plain,0),mid(plain,1),mid(saved,0),mid(saved,1));
