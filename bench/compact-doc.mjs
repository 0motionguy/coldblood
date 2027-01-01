import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [root,label]=process.argv.slice(2);
const {readOffice}=await import(pathToFileURL(resolve(root,'dist/index.js')));
const book=execFileSync('python3',['-c',`
import zipfile,sys,io
data=io.BytesIO()
with zipfile.ZipFile(data,"w") as z:
    z.writestr('mimetype','application/epub+zip')
    z.writestr('META-INF/container.xml','<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>')
    ids=range(22)
    body='<p>'+'The ice and the sea. 水と氷 Records of an expedition from München via 제주 🧊. '*14+'</p>'
    manifest=''.join(f'<item id="x{i}" href="x{i}.xhtml"/>' for i in ids)
    spine=''.join(f'<itemref idref="x{i}"/>' for i in ids)
    z.writestr("book.opf",f'<package><metadata><title>水と氷 Observations</title></metadata><manifest>{manifest}</manifest><spine>{spine}</spine></package>')
    for i in ids:
        z.writestr(f"x{i}.xhtml",f'<html><body><h1>Section {i}</h1>{body*72}</body></html>',compress_type=8)
sys.stdout.buffer.write(data.getvalue())
`]);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
for (const [kind,file] of [['epub',book],['csv',Buffer.from('Name,City,Month\n'+('Claire,München,April\n').repeat(12500))]]) {
 const expected=readOffice(file,kind),digest=hash(expected);
 if(kind==='epub')assert.ok(expected.markdown.includes("Section 21"));
 if(label==='old')writeFileSync('/tmp/'+kind+'.txt',digest);
 else assert.equal(digest,readFileSync('/tmp/'+kind+'.txt','utf8'));
 const samples=[];
 for(let i=0;i<9;i++){
   global.gc();const before=process.memoryUsage().heapUsed,start=performance.now(),cpu=process.cpuUsage(),result=readOffice(file,kind),duration=performance.now()-start,spent=process.cpuUsage(cpu),heap=process.memoryUsage().heapUsed-before;
   assert.equal(hash(result),digest);
   samples.push([duration,(spent.user+spent.system)/1e3,heap/1048576]);
 }
 console.log("DOCS",label,kind,expected.markdown.length,digest.slice(0,12),[0,1,2].map(k=>samples.map(r=>r[k]).sort((a,b)=>a-b)[4].toFixed(2)).join(" "));
}
