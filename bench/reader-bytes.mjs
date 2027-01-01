import { readdirSync,readFileSync } from "node:fs";
import { join } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import assert from "node:assert/strict";

const root=join("docs",readdirSync("docs")[0]);
const pages=readdirSync(root,{recursive:true}).filter(f=>f.endsWith(".html")).sort()
  .map(f=>({html:readFileSync(join(root,f)),url:Buffer.from("http://docs.race.test/3/"+f)}));
const cases=["base","text","links","direct","dense"].map(name=>{
  const packed=readFileSync(name+".br"),wasm=brotliDecompressSync(packed);
  const module=new WebAssembly.Module(wasm);
  assert.equal(WebAssembly.Module.imports(module).length,0);
  console.log("MODULE",name,packed.length,wasm.length);
  return {name,module,times:[]};
});
function make({module}){
  const e=new WebAssembly.Instance(module,{}).exports;
  e.work_left.value=12_000_000_000n;
  e.memory_pages.value=8192;
  e.__wasm_call_ctors?.();
  let size=0,at=0;
  return ({html,url},how=2)=>{
    const room=html.length+65536+(html.length>>3)+url.length;
    e.work_left.value=12_000_000_000n;
    for(let need=room;;){
      if(size<need){
        if(at)e.blood_free(at,size);
        at=e.blood_alloc(need,16)>>>0;
        assert.ok(at);size=need;
      }
      const view=new Uint8Array(e.memory.buffer,at,size);
      view.set(url);view.set(html,url.length);
      const n=e.page_read(at+url.length,size-url.length,html.length,at,url.length,how)>>>0;
      if(n>size-url.length){need=n+url.length;continue}
      return {bytes:Buffer.from(e.memory.buffer,at+url.length,n),work:Number(12_000_000_000n-e.work_left.value),mem:e.memory.buffer.byteLength};
    }
  };
}
const top=[...pages].sort((a,b)=>b.html.length-a.html.length).slice(0,40);
const repeated=(item,n)=>({url:pages[0].url,html:Buffer.from('<html><body>'+item.repeat(n)+'</body></html>')});
const control=[
  repeated('<span>abc</span>',40_000),
  repeated('<div hidden><p>Text</p></div>',25_000),
  repeated('<div> </div>',50_000),
  repeated('<script>let x=321;</script>',50_000),
];
const expected=[...top,...control].map(p=>Buffer.from(make(cases[0])(p).bytes));
for(const c of cases){
  const samples=[...top,...control].map((p,i)=>{
    const a=make(c)(p);assert(a.bytes.equals(expected[i]));return a;
  });
  const large=samples.slice(0,top.length);
  console.log("SPACE",c.name,"worst of 40",Math.max(...large.map(a=>a.mem)),"sum",large.reduce((s,t)=>s+t.mem,0),"controls",...samples.slice(top.length).map(a=>a.mem));
  c.read=make(c);
}
const checks=pages.map(p=>Buffer.from(cases[0].read(p).bytes));
for (const c of cases){
  let work=0,bytes=0;
  for(const [i,p] of pages.entries()){
    const a=c.read(p);work+=a.work;bytes+=a.bytes.length;
    assert(a.bytes.equals(checks[i]));
  }
  console.log("OUTPUT",c.name,pages.length,work,bytes);
}
for(let i=0;i<10;i++)for(let j=0;j<cases.length;j++){
  const c=cases[(j*3+i)%cases.length];
  global.gc();
  const start=process.cpuUsage(),t=performance.now();let n=0;
  for(const p of pages)n+=c.read(p).bytes.length;
  const ms=performance.now()-t,dt=process.cpuUsage(start);
  c.times.push([ms,(dt.user+dt.system)/1e3]);
}
const med=a=>{const b=a.toSorted((x,y)=>x-y);return (b[4]+b[5])/2};
for (const c of cases){
  console.log("TIME",c.name,...[0,1].map(i=>med(c.times.map(t=>t[i])).toFixed(2)),c.times.map(t=>Math.round(t[1])).join(","));
}
