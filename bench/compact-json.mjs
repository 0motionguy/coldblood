import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const [dir,label]=process.argv.slice(2),load=f=>import(pathToFileURL(resolve(dir,'dist/'+f+'.js')));
await load('index');
const {WORK,end}=await load('work');
const {answer}=await load('mcp');
const bin=readFileSync(resolve(dir,'wasm/mcp.wasm.br'));
const req=(method,params)=>answer({jsonrpc:'2.0',id:17,method,params});
const schemas=JSON.stringify((await req('tools/list')).result);
console.log('DOOR',label,'sizes',JSON.stringify({list:Buffer.byteLength(schemas),wasm:brotliDecompressSync(bin).length,br:bin.length}));
const sample={url:'https://example.org/',name:'Museum',emails:[],phones:[],profiles:{},people:[],pages:[],lines:[]};
const call=()=>req('tools/call',{name:'find_contacts',arguments:{url:'https://example.org/'}});
try {
  for(const n of [1,200,2500]){
    const result={...sample,lines:Array.from({length:n},(_,i)=>({value:'Number '+i+' 🪴 café Ｘ 中文 “quote”',page:sample.url}))};
    WORK.find_contacts=async()=>result;
    const a=await call(),words=JSON.stringify(result);
    assert.equal(a.result.content[0].text,words);assert.deepEqual(a.result.structuredContent,result);
    const times=[],cpu=[],steps=[];
    const iterations=n>1000?3:15;
    for(let j=0;j<6;j++){
      global.gc();
      const then=process.cpuUsage(),at=performance.now();
      for(let i=0;i<iterations;i++)await call();
      const ms=performance.now()-at,used=process.cpuUsage(then);
      times.push(+(ms/iterations).toFixed(3));cpu.push(+((used.user+used.system)/iterations/1000).toFixed(3));
    }
    console.log('DOOR',label,n,JSON.stringify({bytes:Buffer.byteLength(words),hash:createHash('sha256').update(JSON.stringify(a)).digest('hex').slice(0,10),times,cpu}));
  }
}finally{await end()}
