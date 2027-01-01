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
  for(const links of [false,true]){
    const lib=await read(base+'/0',{private:true,browser:'never'});
    const expect=links?lib.markdown:unlinked(lib.markdown);
    let all='',len=0,from=0,t=performance.now();
    for(let i=0;i<180;i++){
      const ans=await tool(0,from,links);
      len+=Buffer.byteLength(ans);
      const chunk=ans.slice(ans.indexOf('\n\n')+2);
      const match=chunk.match(/\n\n\[\d+ more letters: ask again with from=(\d+)\]$/);
      all+=match?chunk.slice(0,match.index):chunk;
      if(!match)break;
      from=Number(match[1]);
    }
    assert.equal(all===expect,true);
    console.log('CHUNKS',label,links,all.length,len,Math.round(performance.now()-t),createHash('sha256').update(all).digest('hex').slice(0,12));
  }
  for(let i=1;i<=40;i++){await tool(i);if([4,20,40].includes(i))sample(i);}
  await tool(40,9000);await tool(1,9000);
  assert.deepEqual([hits.get('/40'),hits.get('/1')],[1,2]);
}finally{await end();server.closeAllConnections();server.close();}
sample('end');
