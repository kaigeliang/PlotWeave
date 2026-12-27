import evaluation from '../dist/evaluation.cjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import m from '../dist/runtime.mjs';
import core from '../dist/engine.cjs';
import {pdfTools} from '../web/pdf.mjs';
const api=pdfTools(m,core),doc=m.Document.openDocument('dist/matrix.pdf');
const truth=JSON.parse(fs.readFileSync('dist/matrix.json')),summary=[];
const crop={l:0,t:0,r:360,b:216};
for(const [n,expected] of truth.entries()){
  const page=doc.loadPage(n),meta=api.inspect(page),v=api.render(page,meta,crop,2);
  const {frame:guess,paths}=api.selection(meta,crop,v);
  const path=paths.find(p=>p.color===parseInt(expected.color.slice(1),16));
  const limits=expected.log?[1,1000]:[0,100];
  if(expected.reverse)limits.reverse();
  const frame={left:108,right:684,top:39,bottom:363,x0:0,x1:8,y0:limits[0],y1:limits[1],log_x:false,log_y:expected.log};
  const calibrated=!!guess&&Object.keys(frame).every(k=>guess[k]===frame[k]);
  assert(path,'expected color missing on page '+(n+1));
  // Isolation: evaluate numeric extraction on a known frame even when the
  // optional tick detector abstains, and record abstentions separately.
  const cfg={frame,color:path.color,tolerance:65,anchors:[],masks:[]};
  const ans=JSON.parse(core.inspect_trace(v.data,v.w,v.h,JSON.stringify(cfg),JSON.stringify(path.segs)));
  const score=JSON.parse(evaluation.matrix_score(JSON.stringify(ans.report.samples),expected.log,expected.style==='covered'));
  assert(!score.error,score.error);
  summary.push({...expected,calibrated,...score});
  page.destroy()
}
doc.destroy();
fs.writeFileSync('dist/curves.json',JSON.stringify(summary,null,2)+'\n');
const sum=k=>summary.reduce((a,b)=>a+Number(b[k]),0);
console.log({pages:summary.length,calibrated:sum('calibrated'),accepted:sum('accepted'),columns:sum('columns'),covered:sum('covered'),leaked:sum('leaked'),meanError:sum('sumAbs')/sum('accepted'),max:Math.max(...summary.map(x=>x.max))});
assert.equal(sum('leaked'),0);
assert(summary.every(r=>r.accepted>r.columns*.25 && r.max<.003));
assert.equal(sum('calibrated'),truth.length);
assert.equal(sum('covered'),1040);
assert(sum('accepted')/sum('columns')>.80);
