import fs from "node:fs";
const mod=new WebAssembly.Module(fs.readFileSync("/tmp/plain.wasm"));
const [section]=WebAssembly.Module.customSections(mod,"name");
if(!section)throw Error("no symbol names");
const buf=Buffer.from(section);let i=0;
function u(){let x=0,a=0,b;do{b=buf[i++];x|=(b&127)<<a;a+=7;}while(b&128);return x;}
const indexes=new Set([127,164,124,92,96,80,105,826,125,162,122,90,94,103,78,313]);
while(i<buf.length){
 const which=buf[i++],size=u(),end=i+size;
 if(which===1){
   const n=u(); console.log("SYMBOLS",n);
   for(let j=0;j<n;j++){
     const id=u(),len=u(),name=buf.toString("utf8",i,i+len);i+=len;
     if(indexes.has(id)||id%100===0)console.log("FUNC",id,name.slice(0,180));
   }
 }
 i=end;
}
