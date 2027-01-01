import {createServer} from 'node:http';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [folder,label]=process.argv.slice(2);
const load=f=>import(pathToFileURL(resolve(folder,'dist/'+f+'.js')));
const {read}=await load('index');
const {WORK,end}=await load('work');
const {unlinked}=await load('page');
const here={browser:false,private:true,goesOn:true,soonMs:40000,letters:44000,pages:10};
const hits=new Map();
const server=createServer((req,res)=>{
  const name=req.url;
  hits.set(name,(hits.get(name)||0)+1);
  const para='<p>On day '+name+' at the northern edge of the lake, '+('we recorded the colours of the trees, hills and gardens in detail. ').repeat(8)+' <a href="https://books.example/info">Get the reference book</a>.</p>';
  res.setHeader('content-type','text/html');
  res.end('<!doctype html><title>Report</title><main><h1>Report</h1>'+para.repeat(1100)+'</main>');
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const tool=(num,from=0,links=false,max_chars=9000)=>WORK.read_page({url:base+'/'+num,from,links,max_chars},{},here);
function sample(count){
  global.gc();global.gc();
  console.log('AGENT',label,count,JSON.stringify(Object.fromEntries(Object.entries(process.memoryUsage()).map(([k,v])=>[k,Math.round(v/1048576*10)/10]))));
}
try{
  const repeats=11;
  for(let round=0;round<=repeats;round++) {
    for(const links of (round%2?[true,false]:[false,true])){
      const lib=await read(base+'/0',{private:true,browser:'never'}), want=links?lib.markdown:unlinked(lib.markdown);
      global.gc();
      const cpu=process.cpuUsage(), start=performance.now();
      const parts=[];
      let from=0,first;
      for(let i=0;i<180;i++){
        const ans=await tool(0,from,links);
        if(!i)first=performance.now();
        const chunk=ans.slice(ans.indexOf('\n\n')+2);
        const match=chunk.match(/\n\n\[\d+ more letters: ask again with from=(\d+)\]$/);
        parts.push(match?chunk.slice(0,match.index):chunk);
        if(!match)break;
        from=Number(match[1]);
      }
      const now=performance.now(),usage=process.cpuUsage(cpu);
      assert.equal(parts.join('')===want,true);
      if(round) console.log("PARTS",label,links,round,parts.length,(now-start).toFixed(3),(now-first).toFixed(3),((usage.user+usage.system)/1000).toFixed(3));
    }
  }
}finally{await end();server.closeAllConnections();server.close();}
