import { createServer } from 'node:http';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { availableParallelism } from 'node:os';
import { Worker, parentPort, isMainThread } from 'node:worker_threads';
import { readFileSync } from 'node:fs';

const [root,label,places] = process.argv.slice(2);
const kinds=['list','route','late','poll','waiting'];
const total=200;
if (!isMainThread) {
  let high=0,highLive=0;
  function sample(){
    const got=spawnSync('ps',['-e','-o','pid=,stat=,comm='],{encoding:'utf8'});
    const chrome=got.stdout.trim().split('\n').map(s=>s.trim().split(/\s+/)).filter(([,state,name])=>name && /^chrom(e|ium)/.test(name)&&!state.startsWith('Z'));
    let pss=0;
    for (const id of [process.pid,...chrome.map(p=>p[0])]) {
      try {pss+=Number(readFileSync('/proc/'+id+'/smaps_rollup','utf8').match(/^Pss:\s+(\d+)/m)?.[1]||0);}catch{}
    }
    high=Math.max(high,Math.round(pss/1024));
    highLive=Math.max(highLive,chrome.length);
    return chrome.length;
  }
  const pre=sample(),timer=setInterval(sample,1000);
  parentPort.postMessage('ready');
  parentPort.once('message',()=>{clearInterval(timer);parentPort.postMessage({pre,live:sample(),highLive,pssMiB:high});});
} else {
  const {read,closeChrome,closeConnections}=await import(pathToFileURL(resolve(root,'dist/index.js')));
  const marker=id=>'Library shelf '+id+' complete';
  const article=id=>'<article><h1>'+marker(id)+'</h1><p>'+('An illustrated catalogue of the books we found in the library this year. ').repeat(8)+'</p><ul><li>One book</li><li>Two maps</li></ul></article>';
  const site=createServer((req,res)=>{
    const [,kind,num] = req.url.split('/');
    const id=Number(num);
    res.setHeader('cache-control','no-store');
    if(kind==='app'){
      res.setHeader('content-type','text/javascript');
      const k=kinds[id%kinds.length];
      const show='document.title="Library";document.getElementById("root").innerHTML='+JSON.stringify(article(id))+';';
      const get='fetch("/data/'+id+'").then(r=>r.text()).then(t=>document.getElementById("root").innerHTML=t);';
      const code={
        list:get,
        route:'setTimeout(()=>{history.replaceState({}, "", "/books/'+id+'");'+show+'},300);',
        late:'document.getElementById("root").innerText="More to come";setTimeout(()=>{'+get+'},120);',
        poll:show+'setInterval(()=>fetch("/pulse/'+id+'"),150);',
        waiting:'document.title="Just a moment...";document.getElementById("root").innerText="Please wait";setTimeout(()=>{'+show+'},1200);'
      };
      return res.end(code[k]);
    }
    if(kind==='data'){
      const timer=setTimeout(()=>res.end(article(id)),kinds[id%5]==='late'?1250:150);
      res.once('close',()=>clearTimeout(timer));return;
    }
    if(kind==='pulse')return res.end('ok');
    if(kind!=='show')return res.writeHead(404).end();
    res.setHeader('content-type','text/html; charset=utf-8');
    res.end('<!doctype html><html><head><title>Library</title></head><body><div id="root"></div><script src="/app/'+id+'"></script></body></html>');
  });
  site.listen(0,'127.0.0.1');await once(site,'listening');
  const base='http://127.0.0.1:'+site.address().port;
  const sampler = new Worker(new URL(import.meta.url));
  await once(sampler,'message');
  const rows=[],queue=[];
  const limit = Number(process.argv[5]||places);
  let open=0;
  let next=0;
  const now=performance.now.bind(performance);
  async function visit(){
    while(next<total) {
      const id=next++,t=now();
      let ok=false,via='error';
      if (open>=limit) await new Promise(done=>queue.push(done));
      else open++;
      try{
        const p=await read(base+'/show/'+id,{private:true,timeoutMs:Math.max(1,Math.ceil(20000-(now()-t)))});
        via=p.via;
        ok=p.markdown.includes(marker(id)) && p.markdown.includes('Two maps') && (id%5!==1||p.url.endsWith('/books/'+id));
      }catch(e){via=e.code||'error';} finally {if(queue.length) queue.shift()(); else open--;}
      rows.push({id,kind:kinds[id%5],ms:Math.round(now()-t),ok,via});
    }
  }
  const t=now();
  try{
    await Promise.all(Array.from({length:Number(places)},visit));
    const elapsed=now()-t;
    const summarize=(a)=>{
      const times=a.map(x=>x.ms).sort((a,b)=>a-b);
      return {ok:a.filter(x=>x.ok).length,n:a.length,p50:times[Math.ceil(.5*times.length)-1],p95:times[Math.ceil(.95*times.length)-1],max:times.at(-1)};
    };
    console.log('AUTO',label,places,'all',JSON.stringify({...summarize(rows),elapsed:Math.round(elapsed),perSec:Number((total*1000/elapsed).toFixed(2))}));
    for(const k of kinds)console.log('AUTO',label,places,k,JSON.stringify(summarize(rows.filter(x=>x.kind===k))));
    console.log('AUTO',label,places,'via',JSON.stringify(Object.fromEntries([...new Set(rows.map(x=>x.via))].map(v=>[v,rows.filter(x=>x.via===v).length]))));
    if (!rows.some(x=>x.via==='browser')) throw new Error('No browser reads completed');
  } finally {
    await closeChrome();
    closeConnections();site.closeAllConnections();site.close();
    await sleep(1200);
    sampler.postMessage('end');
    console.log('AUTO',label,places,'memory',JSON.stringify((await once(sampler,'message'))[0]),'cpu',availableParallelism());
    await sampler.terminate();
  }
}
