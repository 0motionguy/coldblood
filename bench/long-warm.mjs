import { fork } from "node:child_process";
import { once } from "node:events";
import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";

if (process.send) {
  await import("../dist/engines.js");
  const { walk } = await import("../dist/crawl.js");
  const { releaseReader } = await import("../dist/crew.js");
  const { closeConnections } = await import("../dist/net.js");
  process.on("message", async go => {
    if (!go) {
      releaseReader();
      closeConnections();
      return process.disconnect();
    }
    const pages = [], before=process.cpuUsage(), start=performance.now();
    const result = await walk("http://127.0.0.1/3/", {
      private:true, browser:"never", atOnce:16, max:1200, depth:50, keepReaderMs:+process.argv[2],
      onPage({ms,...page}) {pages.push(page);}
    });
    const elapsed=performance.now()-start, cpu=process.cpuUsage(before);
    const rss=process.memoryUsage.rss();
    pages.sort((a,b)=>a.url.localeCompare(b.url));
    const hash = createHash("sha256");
    for(const page of pages) hash.update(JSON.stringify(page));
    const parts = Object.fromEntries(pages.map(p=>[p.url,Object.fromEntries(Object.entries(p).map(([k,v])=>[k,createHash("sha256").update(JSON.stringify(v)??"null").digest("hex")]))]));
    process.send({parts,skipped:result.skipped.filter(p=>p.why.includes("same text")).map(p=>p.url),n:pages.length,elapsed,cpu:(cpu.user+cpu.system)/1000,rss:rss/2**20,digest:hash.digest("hex"),stopped:result.stopped});
  });
} else {
  const query = async what => (await fetch("http://127.0.0.1:81/"+what)).json();
  for(let i=0; i<45; i++) {
    try {await query("log");break;} catch {await wait(1000);}
  }
  const servers=[0,15000].map(ms=>fork(new URL(import.meta.url),[String(ms)]));
  const times=[[],[]];
  let hash,reference,prior,changed=0;
  try {
    for(let i=0; i<10; i++) {
      for(const k of (i%2?[1,0]:[0,1])){
        await query("begin");
        const next=once(servers[k],"message");
        servers[k].send(true);
        const [row]=await next;
        const {log,closed,most}=await query("log");
        console.log("STEPS",i,k,row.n,row.elapsed.toFixed(1),row.cpu.toFixed(1),row.rss.toFixed(0),most,row.stopped);
        assert(!log.some(entry=>entry[1]===closed));
        assert.equal(row.n,575);
        hash??=row.digest;
        reference??=row.parts;
        prior??=row.skipped;
        if(hash!==row.digest) {
          const delta=[];
          for(const url of new Set([...Object.keys(reference),...Object.keys(row.parts)])){
            const before=reference[url], after=row.parts[url];
            if(!before || !after) delta.push([url,before?"not selected":"new"]);
            else {
              const fields=Object.keys({...before,...after}).filter(k=>before[k]!==after[k]);
              if(fields.length)delta.push([url,fields.join(",")]);
            }
          }
          console.log("CHECK",i,k,delta.length,JSON.stringify(delta.slice(0,12)),prior.length,row.skipped.length);
          changed++;
        }
        if(i) times[k].push(row);
      }
    }
    for(const [k,rows] of times.entries()) {
      const stats = field=>rows.map(x=>x[field]).sort((a,b)=>a-b)[4].toFixed(2);
      console.log("SERIES",k?"one spare":"none", stats("elapsed"),stats("cpu"),stats("rss"),hash);
    }
    console.log("PARITY",575,"runs differing",changed,"wall wins",times[1].filter((x,i)=>x.elapsed<times[0][i].elapsed).length,"CPU wins",times[1].filter((x,i)=>x.cpu<times[0][i].cpu).length);
    assert.equal(changed,0);
  } finally {
    for(const server of servers) server.send(false);
  }
}
