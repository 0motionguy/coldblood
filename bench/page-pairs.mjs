import {readdirSync,readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {join} from "node:path";
import {isDeepStrictEqual} from "node:util";
import {availableParallelism} from "node:os";
import "../before/dist/index.js";
import "../dist/index.js";
import {readCounted as old} from "../before/dist/page.js";
import {readCounted as now} from "../dist/page.js";
const asPage=(html,id)=>({html:Buffer.from(html),url:"https://docs.example.net/"+id+".html"});
const local=JSON.parse(readFileSync("site/sample/pages.json")).map(asPage);
const big=["grids","kev","arxiv","gpus"].map(id=>asPage(readFileSync("site/sample/"+id+".html"),id));
const docPath=join("docs",readdirSync("docs")[0]);
const docs=readdirSync(docPath,{recursive:true}).filter(x=>x.endsWith(".html")).sort().map(f=>({html:readFileSync(join(docPath,f)),url:"http://docs.race.test/3/"+f}));
const devFiles=readdirSync("wcxb/dev/html").filter(f=>f.endsWith(".html.gz")).sort();
function load(f){
 const d=JSON.parse(readFileSync("wcxb/dev/ground-truth/"+f.replace(".html.gz",".json")));
 return {html:gunzipSync(readFileSync("wcxb/dev/html/"+f)),url:d.url||"https://example.org/"};
}
const dev=devFiles.map(load);
const readers=[old,now];
function same(set,label,o,count=true){
 let changed=0,md=0,n=0,w=0,b=0,t=0,l=0,tot=0,diffKeys=new Set();
 for (const {html,url} of set){
   const a=old(html,url,o,count),b1=now(html,url,o,count);
   if(!isDeepStrictEqual(a,b1)){
     changed++;
     if(a.page.markdown!==b1.page.markdown)md++;
     for(const k in a.page)if(!isDeepStrictEqual(a.page[k],b1.page[k]))diffKeys.add(k);
     if(a.letters!==b1.letters)diffKeys.add("letters");
   }
   n++;w+=+(b1.page.kind==="words");b+=html.length;t+=b1.page.markdown.length;l+=b1.page.links.length;tot+=b1.letters;
 }
 console.log("PAGE",label,JSON.stringify(o),n,changed,md,w,b,t,l,tot,[...diffKeys].join(","));
 if(changed)process.exitCode=1;
}
function bench(input,name,options,loops=1,rounds=7,count=true){
 let samples=[[],[]];
 for(let r=-2;r<rounds;r++)for(const i of r%2?[1,0]:[0,1]){
   global.gc();
   const read=readers[i],c=process.cpuUsage(),t=performance.now();let size=0;
   for(let j=0;j<loops;j++)for(const {html,url} of input)size+=read(html,url,options,count).page.markdown.length;
   const elapsed=performance.now()-t,usage=process.cpuUsage(c);
   if(r>=0)samples[i].push([elapsed/loops,(usage.user+usage.system)/1e3/loops,size]);
 }
 for(let k=0;k<2;k++){
   const med=samples.map(rows=>rows.map(r=>r[k]).sort((a,b)=>a-b)[rounds>>1]);
   console.log(k?"CPU":"WALL",name,...med.map(v=>v.toFixed(2)),(100*(med[1]/med[0]-1)).toFixed(2)+"%",samples[1].filter((v,i)=>v[k]<samples[0][i][k]).length+"/"+rounds);
 }
}
for(const o of [{},{sharp:true},{foot:true}]){
  same([...local,...big],"sample",o);
  same(dev,"dev",o);
}
same(docs,"docs",{});
same(docs,"plain",{},false);
console.log("PAGES",process.version,availableParallelism());
bench(docs,"docs",{},1,7);
bench(local,"sample",{},9,9);
bench(big,"large",{},2,7);
bench(dev.filter((_,i)=>i%5===0),"dev",{},1,7);
bench(dev.filter((_,i)=>i%5===0),"uncounted",{},1,7,false);
