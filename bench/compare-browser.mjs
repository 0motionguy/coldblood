import { createServer } from 'node:http';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { availableParallelism } from 'node:os';
import { isDeepStrictEqual } from 'node:util';

const body = 'Written high above the town while the snow was falling over the lake. '.repeat(22);
const html = (name, more='') => '<!doctype html><html><head><title>'+name+'</title></head><body><main><h1>'+name+'</h1><p>'+body+'</p>'+more+'</main><footer>Send mail to station@example.org</footer></body></html>';
let mode, maps, visits, base;
const site = createServer((req,res) => {
  const path = req.url;
  if (path === '/robots.txt') return res.end('User-agent: *\nAllow: /');
  if (path.endsWith('.xml')) {
    maps++;
    const part = path === '/part.xml', index = path === '/sitemap.xml' && mode === 'repeat';
    const contents = index ? '<sitemapindex>'+['/sitemap.xml','/part.xml','/part.xml'].map(file=>'<sitemap><loc>'+base+file+'</loc></sitemap>').join('')+'</sitemapindex>'
      : part || path === '/sitemap.xml' ? '<urlset><url><loc>'+base+'/listed</loc></url></urlset>' : '';
    const t = setTimeout(()=>res.end(contents), mode === 'limit' ? 1500 : 10);
    res.on('close',()=>clearTimeout(t));
    return;
  }
  if (path === '/article' || path === '/never' || path === '/early') {
    const t=setTimeout(()=>res.end('News arrived'), path === '/article' ? 1150 : path === '/early' ? 40 : 15000);
    res.on('close',()=>clearTimeout(t));
    return;
  }
  if (path === '/twice') res.statusCode = ++visits === 1 ? 200 : 503;
  res.setHeader('Content-Type','text/html');
  if (path === '/') return res.end(html('Home','<a href="/child">Child</a>'));
  if (path === '/slow' || path === '/stalled' || path === '/fast') {
    const data = path === '/slow' ? '/article' : path === '/fast' ? '/early' : '/never';
    return res.end(html('Feed','<p id="news">More to come</p><script>fetch("'+data+'").then(r=>r.text()).then(t=>setTimeout(()=>document.querySelector("#news").innerText=t,120))</script>'));
  }
  if(path==='/sparse') return res.end('<!doctype html><main>Waiting</main><script>setTimeout(()=>document.querySelector("main").innerText=["News","arrived"].join(" "),640)</script>');
  res.end(html(path));
});
site.listen(0,'127.0.0.1');
await once(site,'listening');
base='http://127.0.0.1:'+site.address().port;
console.log('BENCH',process.version,'processors',availableParallelism());
const at=performance.now.bind(performance);
async function run(dir,label){
  const module = path=>import(pathToFileURL(resolve(dir,'dist/'+path+'.js')));
  const {crawl,closeConnections,closeChrome,read} = await module('index');
  const {render,findChrome} = await module('chrome');
  const {crew} = await module('crew');
  const {seen} = await module('seen');
  const show = (name,r)=>console.log('BENCH',label,name,JSON.stringify(r));
  let starts=0,errors=0;
  const listen=w=>{starts++;w.on('error',()=>errors++);};
  process.on('worker',listen);
  try {
    for(mode of ['zero','limit','repeat']){
      starts=maps=0;
      const t=at();
      const result=await crawl(base+'/',{depth:mode==='zero'?0:2,max:mode==='limit'?2:20,private:true,browser:'never'});
      show(mode,{ms:Math.round(at()-t),paths:result.pages.map(x=>new URL(x.url).pathname),maps,starts,stopped:result.stopped});
    }
    const doc=html('Profile'), options={foot:true,sharp:true};
    const expected=seen(doc,base+'/',200,options);
    starts=errors=0;
    const c=crew(1), start=at();
    let same=0;
    try {
      c.ready?.();
      for(let i=0;i<25;i++) if(isDeepStrictEqual(await c.see(doc,base+'/',200,options),expected)) same++;
      show('foot',{ms:Math.round(at()-start),same,starts,errors,contact:expected.page.markdown.includes('station@example.org')});
    } finally { c.close(); }
    if(!findChrome()) throw new Error('No Chrome');
    await render(new URL(base+'/warmup'),{private:true});
    const times=[];
    for(let i=0;i<5;i++){
      const t=at();
      const page=await read(base+'/static',{private:true,browser:'always'});
      if(!page.markdown.includes('above the town')) throw new Error('missing body');
      times.push(Math.round(at()-t));
    }
    show('complete',{times,median:times.toSorted((a,b)=>a-b)[2]});
    for(const path of ['/slow','/fast','/sparse','/stalled']){
      const t=at();
      const page=await read(base+path,{private:true,browser:'always',timeoutMs:6500});
      show(path,{ms:Math.round(at()-t),news:page.markdown.includes('News arrived'),via:page.via});
    }
    visits=0;
    const opened={};
    const first=await render(new URL(base+'/twice'),{private:true,twice:true,opened});
    show('twice',{visits,status:first.status,requests:[opened.requests,opened.again.requests]});
  } finally {
    process.off('worker',listen);
    await closeChrome(true);
    closeConnections();
  }
}
try {
  await run(process.argv[2],'before');
  await run('.','after');
} finally {
  site.closeAllConnections();
  site.close();
}
