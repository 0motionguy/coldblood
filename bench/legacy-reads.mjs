import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { once } from "node:events";
async function load(root) {
  const get = (name) => import(pathToFileURL(resolve(root, "dist/" + name + ".js")));
  await get("index");
  const {answer} = await get("mcp"), {WORK,end} = await get("work");
  const ask = async(method,params,here) => {
    const r = await answer({jsonrpc:"2.0",id:17,method,params},{here:{private:true,browser:false,...here}});
    assert.ok(!r.error && !r.result.isError, JSON.stringify(r).slice(0,200));
    return r.result;
  };
  return {WORK,end,list:async here=>(await ask("tools/list",{},here)).tools,call:(name,args)=>ask("tools/call",{name,arguments:args})};
}
const old=await load("../legacy"), current=await load(".");
const s=createServer((req,res)=>{
  if(req.url==="/robots.txt")return res.end("User-agent: *\nAllow: /");
  res.setHeader("Content-Type","text/html; charset=utf-8");
  res.end("<!doctype html><title>Gallery "+req.url+"</title><main><h1>Gallery "+req.url+"</h1><p>Opened in 1897. Admission is $14.50 on Tuesday. "+("Tea and coffee are served inside the gallery throughout the morning. ").repeat(5)+"</p><table><tr><th>Month</th><th>Guests</th></tr><tr><td>May</td><td>243</td></tr></table><p><a href='/second'>Volume one</a></p></main>");
});
s.listen(0,"127.0.0.1");await once(s,"listening");
const url="http://127.0.0.1:"+s.address().port+"/first";
try {
  for(const browser of [true,false]) for(const goesOn of [true,false]){
    const a=await old.list({browser,goesOn}),b=await current.list({browser,goesOn});
    assert.equal(a.length,5);
    let checked=0;
    for(const t of a) {
      const n=b.find(x=>x.name===t.name);
      assert.ok(n);
      assert.deepEqual(n.inputSchema.required,t.inputSchema.required);
      assert.deepEqual(n.outputSchema,t.outputSchema);
      for(const [k,v] of Object.entries(t.inputSchema.properties)){
        const strip=({description,...field})=>field;
        assert.deepEqual(strip(n.inputSchema.properties[k]),strip(v),t.name+"."+k);
        checked++;
      }
    }
    console.log("COMPAT schemas",browser,goesOn,a.length,checked);
  }
  const fixtures={
    inspect_site:{url,status:200,server:null,found:[{kind:"publishing",name:"Example",where:"Fixture"}],notes:["Museum 🧊"]},
    find_contacts:{url,name:"Museum",emails:[],phones:[],lines:[{value:"Hôtel des arts",page:url}],profiles:{},people:[],pages:[url]},
    drill_site:"Example report.\n\nTwo entries."
  };
  for(const [key,fixture] of Object.entries(fixtures)){
    old.WORK[key]=current.WORK[key]=async()=>fixture;
    const a=await old.call(key,{url}),b=await current.call(key,{url});
    assert.deepEqual(a.content,b.content);assert.deepEqual(a.structuredContent,b.structuredContent);
    assert.equal(b.content[0].text,typeof fixture==="string"?fixture:JSON.stringify(fixture));
    if(typeof fixture!=="string")assert.deepEqual(b.structuredContent,fixture);
    console.log("COMPAT text",key,"equal");
  }
  for(const [name,args] of [["read_page",{url}],["read_page",{url,links:false,max_chars:8000,from:0}],["crawl_site",{url,max_pages:2,max_chars_per_page:8000,include:["second"],exclude:["archive"]}]]){
    const a=await old.call(name,args),b=await current.call(name,args);
    const words=r=>r.content[0].text;
    for(const f of ["1897","$14.50","Tuesday","243","May","Volume one"]){
      assert.ok(words(a).includes(f));assert.ok(words(b).includes(f));
    }
    assert.equal((words(a).match(/^Source: /gm)||[]).length,(words(b).match(/^Source: /gm)||[]).length);
    console.log("COMPAT content",name,"6/6",words(a).length,words(b).length,words(a)===words(b));
  }
} finally {
  await old.end();await current.end();s.closeAllConnections();s.close();
}
