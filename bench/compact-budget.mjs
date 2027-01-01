import {createServer} from 'node:http';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync,spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const [root,label]=process.argv.slice(2);
const load=f=>import(pathToFileURL(resolve(root,'dist/'+f+'.js')));
const {read}=await load('index'), {WORK,end}=await load('work'), {answer}=await load('mcp');
const server=createServer((req,res)=>{
  if(req.url==='/robots.txt')return res.end('User-agent: *\nAllow: /');
  const id=req.url.slice(1);
  res.setHeader('Content-Type','text/html');
  res.end('<!doctype html><title>Records '+id+'</title><main><h1>Records '+id+'</h1><p>Opened 1897. The museum opens Tuesday. Tickets cost $14.50. '+('The journals and measurements are available to all readers. ').repeat(5)+'</p><table><tr><th>Month</th><th>Guests</th></tr><tr><td>May</td><td>243</td></tr></table><pre><code>let n = 17</code></pre><p>'+[1,2,3].map(n=>'<a href="/'+n+'">Volume '+n+'</a>').join(' ')+'</p></main><footer><p>Email museum@example.org</p></footer>');
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port, url=base+'/0';
const sample={}, q=(method,params)=>answer({jsonrpc:'2.0',id:4,method,params},{here:{private:true}});
const tool=async(name,args={url})=>{
  const r=await q('tools/call',{name,arguments:args});
  assert.ok(!r.error&&!r.result.isError,JSON.stringify(r).slice(0,180));
  return r.result;
};
async function cli(args){
  const c=spawn(process.execPath,[resolve(root,'dist/cli.js'),...args,'--no-browser','--private']);
  let s='';c.stdout.setEncoding('utf8');c.stdout.on('data',t=>s+=t);c.stderr.resume();
  assert.equal((await once(c,'exit'))[0],0);return s.trimEnd();
}
try{
 const text=await read(url,{private:true,browser:'never'}),content=text.markdown;
 const options=(await q('tools/list')).result;
 sample.list=JSON.stringify(options);
 sample.intro=(await q('initialize',{protocolVersion:'2025-11-25'})).result.instructions;
 sample.read=(await tool('read_page')).content[0].text;
 assert.equal(sample.read.slice(sample.read.indexOf('\n\n')+2),content);
 sample.crawl=(await tool('crawl_site',{url,max_pages:4})).content[0].text;
 assert.equal((sample.crawl.match(/^Source: /gm)||[]).length,4);
 const example={url,status:200,server:null,found:[{name:'Example',kind:'publisher',where:'Fixture'}],notes:['Demo only']};
 WORK.inspect_site=async()=>example;
 const a=await tool('inspect_site');assert.deepEqual(a.structuredContent,example);assert.deepEqual(JSON.parse(a.content[0].text),example);
 sample.inspection=JSON.stringify(a);
 sample.pageJson=await cli([url,'--json']);
 assert.equal(JSON.parse(sample.pageJson).markdown,content);
 sample.crawlJson=await cli(['crawl',url,'--max','4','--json']);
 assert.equal(JSON.parse(sample.crawlJson).pages.length,4);
 const facts=['1897','Tuesday','$14.50','May','243','let n = 17','Volume 1'];
 for(const key of ['read','crawl','pageJson','crawlJson']){
   const hits=facts.filter(f=>sample[key].includes(f)).length;
   console.log('CAP',label,key,hits,'of',facts.length);
   assert.equal(hits,facts.length);
 }
 for(const name of Object.keys(sample))sample[name]=sample[name].replaceAll(base,'http://127.0.0.1:12345');
 const stats=spawnSync('python3',['-c','import sys,json,tiktoken\nenc=tiktoken.get_encoding("o200k_base")\nfor k,v in json.load(sys.stdin).items(): print(k,len(v.encode()),len(enc.encode_ordinary(v)))'],{input:JSON.stringify(sample),encoding:'utf8'});
 if(stats.status!==0)throw new Error(stats.stderr);
 for(const line of stats.stdout.trim().split('\n'))console.log('TOKENS',label,line);
}finally{await end();server.closeAllConnections();server.close();}
