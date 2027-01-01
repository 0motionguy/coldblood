import {readdirSync,readFileSync} from "node:fs";
const [dir,mode]=process.argv.slice(2);
const total={},where={},detail={};
function add(group,key,n){group[key]=(group[key]||0)+n;}
function rank(group,n){return Object.entries(group).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>k+"="+v).join(" ");}
function kind(f,stack) {
  if(f.functionName==="(idle)"||f.functionName==="(root)")return "wait";
  if(f.functionName==="(garbage collector)")return "gc";
  if(f.functionName==="(program)")return "runtime";
  if(f.url?.startsWith("wasm:")||f.functionName.startsWith("wasm-function")) {
    if(stack.some(t=>t.functionName==="pageLook"||t.functionName==="look"))return "wasm-check";
    if(stack.some(t=>t.functionName==="pageTold"||t.functionName==="finished"||t.functionName==="readCounted"))return "wasm-read";
    return "wasm-other";
  }
  if(f.url?.includes("/dist/"))return f.url.split("/").at(-1);
  if(f.url?.includes("zlib"))return "decompress";
  if(f.url?.includes("url"))return "url";
  if(f.url?.includes("worker"))return "worker";
  if(f.url?.includes("http")||f.url?.includes("net:")||f.url?.includes(":net"))return "http";
  return f.url?.startsWith("node:")?"other-node":"other";
}
let files=0;
for(const path of readdirSync(dir).filter(p=>p.endsWith(".cpuprofile"))){
  const p=JSON.parse(readFileSync(dir+"/"+path,"utf8"));
  const nodes=new Map(p.nodes.map(n=>[n.id,n])),parents=new Map(),counts={};
  for(const n of p.nodes)for(const i of n.children||[])parents.set(i,n.id);
  for(const n of p.nodes){
    if(!n.hitCount)continue;
    const stack=[];for(let j=n.id;j;j=parents.get(j))stack.push(nodes.get(j).callFrame);
    const f=n.callFrame,key=kind(f,stack),hits=n.hitCount;
    add(counts,key,hits);add(total,key,hits);
    if(key!=="wait"){
      if(key.startsWith("wasm-")) add(where,key+"."+f.functionName,hits);
      else add(detail,(f.url?.split("/").at(-1)||"native")+"."+(f.functionName||f.lineNumber),hits);
    }
  }
  console.log("THREAD",mode,files++,rank(counts,10));
}
console.log("SAMPLES",mode,files,rank(total,35));
console.log("WASM",mode,rank(where,8));
console.log("HOST",mode,rank(detail,14));
if(!files)throw Error("no profiles");
