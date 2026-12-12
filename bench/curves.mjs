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
  const errors=[];let covered=0,leaked=0;
  for(const s of ans.report.samples){
    if(expected.style==='covered' && s.x>=3.05 && s.x<=3.95){
      covered++;
      if(s.value!==undefined)leaked++;
    }
    if(s.value!==undefined){
      const normalized=expected.log?Math.log10(s.value)/3:s.value/100;
      const y=.5+.19*Math.sin(s.x*1.4)+.08*Math.cos(s.x*2.1);
      errors.push(Math.abs(normalized-y))
    }
  }
  summary.push({...expected,calibrated,accepted:errors.length,columns:ans.report.samples.length,covered,leaked,
    max:Math.max(...errors),sumAbs:errors.reduce((a,b)=>a+b,0)});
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
