// An offline, replayable trace of a tool-using agent's decisions on one fixture.
// No model call. Select by metadata and check evidence before reporting a value.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';

const local=f=>fileURLToPath(new URL(f,import.meta.url));
const cli=process.env.PLOTWEAVE_CLI?resolve(process.env.PLOTWEAVE_CLI):local('../dist/plotweave/scripts/plotweave.mjs');
const folder=process.argv[2]?resolve(process.argv[2]):mkdtempSync(local('../dist/agent-'));
if(process.argv[2])mkdirSync(folder);
const pdf='TideLab.pdf';
copyFileSync(local(pdf),join(folder,pdf));
const trace=[];
const prompt='组会只有这份 PDF。把图提出来，核对图一蓝线在 6.5 和 7.5 小时是否都超过 70，附上复核材料。';
function run(args,select){
  const call=spawnSync(process.execPath,[cli,...args],{cwd:folder,encoding:'utf8'});
  if(call.status!==0)throw Error('CLI failed: '+(call.stdout||call.stderr).slice(0,250));
  const data=JSON.parse(call.stdout);
  assert.equal(data.schema,'plotweave/1');
  const step={command:'plotweave '+args.join(' '),status:data.status,fields:select(data)};
  trace.push(step);
  console.log(step.command+'\n'+JSON.stringify(step.fields,null,2));
  return data;
}
const listing=run(['inspect',pdf,'--page','1'],r=>({paths:r.items[0].paths,frame:r.items[0].frame}));
const fig=listing.items.find(x=>x.figure===1&&x.page===1);
assert.deepEqual([fig.frame.x0,fig.frame.x1,fig.frame.y0,fig.frame.y1,fig.frame.log_x,fig.frame.log_y],[0,12,0,100,false,false]);
const blue=fig.paths.filter(p=>p.color==='205cde');
assert.equal(blue.length,1);
const exported=run(['extract',pdf,'--check','--out','figures'],r=>({
  svg:r.items.map(x=>x.file),withImages:r.items.filter(x=>x.images>0).map(x=>x.file),
  passedRenders:r.items.filter(x=>x.check?.outputInk>0).length
}));
assert.equal(exported.items.length,5);
assert.equal(exported.items.filter(x=>x.images).length,2);
assert(exported.items.every(r=>r.check.outputInk>0&&r.check.inputInk>0));
const result=run(['audit',pdf,'--page','1','--figure','1','--path',String(blue[0].id),'--at','6.5','--out','blue'],r=>{
  const x=r.items[0];
  return {accepted:x.accepted,total:x.total,counts:x.counts,query:x.query,longest:x.longestReviewSpans[0]};
});
assert.equal(result.status,'review');
const csv=readFileSync(join(folder,'blue/samples.csv'),'utf8').trimEnd().split('\n');
const cols=csv.shift().split(',');
const readRow=line=>Object.fromEntries(line.split(',').map((v,i)=>[cols[i],v]));
const rows=csv.map(readRow);
const x=6.5;
const near=rows.findIndex(r=>Number(r.x)>=x);
const evidence=rows.slice(near-1,near+1).map(({x,visible,vector,value,status})=>({x,visible,vector,value,status}));
assert(evidence.length===2&&+evidence[0].x<x&&+evidence[1].x>x);
assert(evidence.every(r=>r.status==='path_only'&&r.visible===''&&r.value===''&&r.vector!==''));
const q=result.items[0].query;
assert.equal(q.status,'unsupported');
assert.equal(q.value,undefined);
assert.deepEqual(q.samples.map(s=>s.x),evidence.map(r=>+r.x));
assert(q.samples.every(s=>s.status==='path_only'&&s.value===undefined));
console.log('samples.csv\n'+JSON.stringify(evidence,null,2));
const verified=run(['verify','blue/review.zip','--source',pdf,'--at','7.5'],r=>({
  replay:r.replay,hashMatch:r.source.hashMatch,pixelsMatch:r.source.pixelsMatch,pathMatch:r.source.pathMatch,query:r.query
}));
assert.equal(verified.status,'verified');
assert(verified.source.ok&&verified.replay);
const confirmed=verified.query;
assert.equal(confirmed.status,'exact');
assert.equal(confirmed.samples[0].status,'matched');
assert(confirmed.value>70&&confirmed.samples[0].visible>70);
const row=rows.find(r=>+r.x===confirmed.requested);
assert.equal(+row.value,confirmed.value);
const answer='7.5 小时图上读数约为 '+confirmed.value.toFixed(1)+'，超过 70。6.5 小时两侧的蓝线被遮挡，无法从图中确认是否超过 70。已导出 5 张 SVG，其中 2 张含位图。复核包与原件一致。';
writeFileSync(join(folder,'trace.json'),JSON.stringify({prompt,trace,evidence,answer},null,2)+'\n');
console.log(answer+'\n'+folder);
