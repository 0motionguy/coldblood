import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync,readFileSync,writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
const [fork,shape,limit]=process.argv.slice(2);
if(fork) {
  const {crawl,closeConnections}=await import('../'+fork+'/index.js');
  const many=shape==='short'?6:shape==='chain'?100:220;
  const paragraph='On this day we took the train from Paris along the river, one of the last to run on the old line. '.repeat(15);
  const link=i=>'<a href="/item/'+i+'">Chapter '+i+'</a>';
  const links=Array.from({length:many-1},(_,i)=>link(i+1)).join(' ');
  const site=createServer((req,res)=>{
    if(req.url==='/robots.txt')return res.end('User-agent: *\nAllow: /');
    const i=Number(req.url.split('/').pop());
    const next=shape==='chain'?(i+1<many?link(i+1):''):i===0?links:'';
    const body='<!doctype html><title>Chapter '+i+'</title><main><h1>Chapter '+i+'</h1>'+('<p>'+paragraph+'</p>').repeat(6)+next+'</main>';
    res.setHeader('content-type','text/html');
    res.end(body);
  });
  site.listen(0,'127.0.0.1'); await once(site,'listening');
  const url='http://127.0.0.1:'+site.address().port+'/item/0';
  let workers=0;
  process.on('worker',()=>workers++);
  const cpu=process.cpuUsage(),start=performance.now();
  const c=await crawl(url,{private:true,browser:'never',max:300,depth:120,atOnce:Number(limit)});
  const ms=Math.round(performance.now()-start),time=process.cpuUsage(cpu);
  const origin=new URL(url).origin;
  const contents=c.pages.map(p=>p.markdown.replaceAll(origin,'http://fixture.example')).sort().join('\n');
  if(c.pages.length!==many)throw new Error('read '+c.pages.length+' of '+many);
  console.log(JSON.stringify({ms,cpu:Math.round((time.user+time.system)/1000),mb:Math.round(process.resourceUsage().maxRSS/1024),workers,hash:createHash('sha256').update(contents).digest('hex').slice(0,10)}));
  site.closeAllConnections();site.close();closeConnections();
} else {
  const code=readFileSync('dist/crew.js','utf8');
  if(!code.includes('Math.min(3, most)'))throw new Error('Check prewarm expression');
  cpSync('dist','dist-one',{recursive:true});
  writeFileSync('dist-one/crew.js',code.replace('Math.min(3, most)','Math.min(1, most)'));
  cpSync('dist','dist-cold',{recursive:true});
  writeFileSync('dist-cold/crew.js',code.replace('Math.min(3, most)','0'));
  for(const [kind,limit] of [['short',16],['chain',1],['fan',4],['fan',16]]){
    const results={'dist':[],'dist-one':[],'dist-cold':[]};
    for(let i=0;i<4;i++) for(const d of i%2?['dist-cold','dist-one','dist']:['dist','dist-one','dist-cold']){
      const r=spawnSync(process.execPath,[process.argv[1],d,kind,String(limit)],{encoding:'utf8',timeout:30000});
      if(r.status)throw new Error(r.stderr);
      results[d].push(JSON.parse(r.stdout));
    }
    if(new Set(Object.values(results).flat().map(row=>row.hash)).size!==1) throw new Error('different answers');
    for(const [variant,values] of Object.entries(results)){
      const summary={};
      for(const key of ['ms','cpu','mb','workers']) summary[key]=values.map(v=>v[key]);
      console.log('POOL',kind,limit,variant,JSON.stringify(summary));
    }
  }
}
