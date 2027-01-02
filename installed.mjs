import assert from "node:assert/strict";
import { spawn, execFile } from "node:child_process";
import { once } from "node:events";
import http from "node:http";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { crawl, closeConnections } from "coldblood";

const hits = [];
const index = '<a href="https://münchen.example/">Index</a>' +
  Array.from({length: 1050}, (_,i) => '<a href="/skip/'+i+'#first">Entry '+i+'</a>').join(" ") +
  '<a href="/east">East</a> <a href="/west">West</a> <a href="/copy">Copy</a>';
const server = http.createServer((req,res) => {
  hits.push(req.url);
  res.setHeader("content-type", "text/html");
  if (req.url === "/index") return res.end(index);
  if (req.url === "/report") return res.end('<main><p>'+ "The snow measured at noon was 42 cm deep. ".repeat(80) + 'End of forecast.</p></main>');
  if (["/east","/west","/copy"].includes(req.url)) {
    const area = req.url === "/east" ? "east" : "west";
    res.setHeader("content-type","application/atom+xml");
    return res.end('<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Forecast</title>' +
      '<link href="report"/><link rel="alternate" xml:base="/papers/" href="report.pdf"/>' +
      '<link rel="enclosure" href="/'+area+'.mp3"/></entry></feed>');
  }
  res.writeHead(404).end();
});
server.listen(0, "127.0.0.1");
await once(server,"listening");
const root = "http://127.0.0.1:"+server.address().port, url = root+"/index";
const include = ["/east","/west","/copy","/report"];
const cli = "./node_modules/coldblood/dist/cli.js";
const check = (client, pages, files) => {
  assert.equal(pages,4);
  assert.deepEqual(files.sort(), [root+"/east.mp3",root+"/west.mp3"]);
  assert.deepEqual(hits.sort(), ["/copy","/east","/index","/report","/west"]);
  console.log(client, {pages, files:files.length, requests:hits.length, downloads:0});
  hits.length = 0;
};
const checkPages = (client,c) => check(client,c.pages.length,c.pages.flatMap(p=>p.attachments?.map(f=>f.url)??[]));
let mcp;
try {
  checkPages("library",await crawl(url,{include,private:true,browser:"never",attachments:true}));
  const cmd = await promisify(execFile)(process.execPath,[cli,"crawl",url,"--attachments","--private","--no-browser","--json",
      ...include.flatMap(x=>["--include",x])]);
  checkPages("cli",JSON.parse(cmd.stdout));
  mcp = spawn(process.execPath,["--import","./mock.mjs",cli,"mcp","--sources","monid","--private","--no-browser"],{
    env:{ ...process.env, COLDBLOOD_MONID_KEY:"local-example-value" },stdio:["pipe","pipe","inherit"]});
  const lines = createInterface({input:mcp.stdout})[Symbol.asyncIterator]();
  let id=0;
  async function call(name,args) {
    mcp.stdin.write(JSON.stringify({jsonrpc:"2.0",id:++id,method:"tools/call",params:{name,arguments:args}})+"\n");
    const reply = JSON.parse((await lines.next()).value);
    assert.ok(reply.result && !reply.result.isError,JSON.stringify(reply).slice(0,250));
    return reply.result.content[0].text;
  }
  const first = await call("crawl_site",{url,include,attachments:true,max_chars_per_page:320});
  const report = first.split("Source: "+root+"/report").at(1);
  assert.ok(report);
  const [,offset,revision] = /read_page with from=(\d+) attachments=true revision="(\w+)"/.exec(report);
  const data = JSON.parse(await call("query_source",{source:"monid",job:"comments",subject:"https://www.reddit.com/r/example/comments/abc123/"}));
  assert.equal(data.items.length,25);
  assert.equal(data.items.filter(r=>r.author).length,17);
  assert.equal(data.items[0].score,0);
  console.log("In the same session, read 25 fixture replies with 17 handles and eight unknowns.");
  const last = await call("read_page",{url:root+"/report",from:Number(offset),revision,attachments:true});
  assert.match(last,/End of forecast/);
  check("mcp",Number(/^(\d+) pages/.exec(first)[1]),first.match(/http:\/\/127\.0\.0\.1:\d+\/(?:east|west)\.mp3/g));
  const exited = once(mcp,"exit");
  mcp.stdin.end();
  assert.equal((await exited)[0],0);
  console.log("Continued the same text without a sixth request and shut down normally.");
} finally {
  if (mcp?.exitCode === null) mcp.kill();
  closeConnections();
  server.closeAllConnections();
  server.close();
}
