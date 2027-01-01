import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import assert from "node:assert/strict";

let count = 32;
const visits = [], large = process.argv[2] === "large";
const extra = large ? Array.from({length:480},(_,k)=>'<p>Observation '+k+'. A flock of starlings gathered in the alder trees near the river. We counted their nests just after sunrise and marked the location.</p>').join('') : "";
console.log("SIZE",extra.length);
const server = createServer((req, res) => {
  if (req.url === "/robots.txt") return res.end("User-agent: *\nDisallow: /closed\n");
  visits.push(req.url);
  const i = Number(req.url.slice(1));
  const links = !i ? Array.from({length:count-1}, (_,n)=>'<a href="/'+(n+1)+'">Entry '+(n+1)+'</a>').join(" ") + '<a href="/closed">no</a>' : "";
  const text = '<html><title>Field notes '+i+'</title><main><h1>Field notes '+i+'</h1><p>Specimen '+i+' from our saved collection. '+ 'This is a short description of a bird, its colours and its feeding behaviour. '.repeat(6)+'</p>'+extra+links+'</main></html>';
  res.writeHead(200, {"content-type":"text/html; charset=utf-8"}).end(text);
});
server.listen(0,"127.0.0.1");
await once(server,"listening");
const url = "http://127.0.0.1:"+server.address().port+"/0";
const median = a => a.toSorted((x,y)=>x-y)[a.length>>1];
const cpu = ()=>+readFileSync("/sys/fs/cgroup/cpu.stat","utf8").match(/usage_usec (\d+)/)[1]/1000;
const usage = pid => {
  const s=readFileSync("/proc/"+pid+"/status","utf8");
  return [Math.round(+s.match(/VmRSS:\s*(\d+)/)[1]/1024),+s.match(/Threads:\s*(\d+)/)[1]];
};
let id=0;
async function launch(dir){
  const t=performance.now();
  // Only the loopback fixture in this networkless benchmark uses the private option.
  const child=spawn(process.execPath,[dir+"/dist/cli.js","mcp","--no-browser","--private"],{stdio:["pipe","pipe","inherit"]});
  const done=once(child,"close");
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  async function ask(method,params){
    const n=++id;
    child.stdin.write(JSON.stringify({jsonrpc:"2.0",id:n,method,params})+"\n");
    for(;;){
      const result=await lines.next();
      assert(!result.done);
      const r=JSON.parse(result.value);
      if (r.id!==n)continue;
      assert(!r.error && !r.result?.isError,JSON.stringify(r).slice(0,300));
      return r.result;
    }
  }
  const list=await ask("tools/list",{});
  assert(list.tools.find(x=>x.name==="crawl_site"));
  const startup=performance.now()-t;
  const mem=()=>usage(child.pid);
  return {startup,mem,idle:mem(),ask,close:async()=>{child.stdin.end();assert.equal((await done)[0],0)}};
}
const reference=new Map();
const request=async(c,op)=>{
  const page=op==="read";
  count=op==="short"?6:32;
  visits.length=0;
  const got=await c.ask("tools/call",{name:page?"read_page":"crawl_site",arguments:page?{url}:{url,max_pages:count,depth:1,max_chars_per_page:900}});
  const text=got.content[0].text;
  assert.equal(visits.length,page?1:count);
  assert.equal(new Set(visits).size,visits.length);
  assert(!visits.includes("/closed"));
  if (!page) assert.equal((text.match(/Source: /g)||[]).length,count);
  const canonical=page?text:[...text.matchAll(/---\n[^]*?(?=\n\n---\n|$)/g)].map(m=>m[0]).sort().join("\n");
  assert(canonical.length>400);
  if(!reference.has(op))reference.set(op,canonical);
  assert(canonical===reference.get(op),"A reply changed");
  return text.length;
};
for(const op of ["read","crawl"]){
  const servers={stock:await launch("/stock"),kept:await launch("/kept")};
  for (const [label,c] of Object.entries(servers)){
    const t=performance.now();
    await request(c,op);
    console.log("FIRST",op,label,c.startup.toFixed(1),c.idle,(performance.now()-t).toFixed(1),c.mem());
  }
  const answers={cold:[],stock:[],kept:[]},short={stock:[],kept:[]};
  for(let i=0;i<11;i++){
    for(const label of i%2?["kept","stock","cold"]:["cold","stock","kept"]){
      const t=performance.now(),p=cpu(),own=process.cpuUsage(),c=servers[label]??await launch("/stock");
      const size=await request(c,op);
      const elapsed=performance.now()-t,used=process.cpuUsage(own),spent=cpu()-p-(used.user+used.system)/1000;
      answers[label].push([elapsed,spent,c.startup,size]);
      if(label==="cold")await c.close();
      else if(op==="crawl"){
        const start=performance.now();
        await request(c,"short");
        short[label].push(performance.now()-start);
      }
    }
  }
  for(const [label,rows] of Object.entries(answers)){
    console.log("SERIES",op,label, ...[0,1,2,3].map(i=>median(rows.map(x=>x[i])).toFixed(2)),rows.length,servers[label]?.mem());
  }
  if(op==="crawl"){
    console.log("SERIES six pages, installed then kept",median(short.stock),median(short.kept));
    await new Promise(r=>setTimeout(r,16500));
    console.log("REST",servers.stock.mem(),servers.kept.mem());
    await request(servers.kept,op);
  }
  for(const c of Object.values(servers))await c.close();
}
server.close();
