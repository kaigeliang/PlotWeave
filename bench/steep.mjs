import evaluation from '../dist/evaluation.cjs';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import assert from 'node:assert/strict';
import m from '../dist/runtime.mjs';
import core from '../dist/engine.cjs';
import {pdfTools} from '../web/pdf.mjs';
const meta=JSON.parse(read('dist/slopes.json'));
const api=pdfTools(m,core),doc=m.Document.openDocument('dist/slopes.pdf');
const rect={l:0,t:0,r:600,b:300},rows=[];
assert.equal(doc.countPages(),144);
for(const [i,test] of meta.entries()){
  const page=doc.loadPage(i),layout=api.inspect(page),v=api.render(page,layout,rect,2);
  const {frame,paths}=api.selection(layout,rect,v);
  const line=paths.find(p=>p.color===parseInt(test.color.slice(1),16)&&p.segs.length===test.knots-1);
  assert(line);
  assert.deepEqual(frame,{left:120,top:40,right:1080,bottom:540,x0:0,x1:12,y0:0,y1:100,log_x:false,log_y:false});
  const cfg=JSON.stringify({frame,color:line.color,tolerance:65,anchors:[],masks:[]});
  const {report}=JSON.parse(core.inspect_trace(v.data,v.w,v.h,cfg,JSON.stringify(line.segs)));
  const {knots,width,color,challenge}=test;
  assert.equal(test.y.length,knots);
  const score=JSON.parse(evaluation.slope_score(JSON.stringify(report.samples),JSON.stringify(test.y),!!challenge));
  assert(!score.error,score.error);
  const r={page:i+1,knots,width,color,challenge,...score};
  rows.push(r);page.destroy();
}
doc.destroy();
const stats=[0,1,2].map(challenge=>{
  const group=rows.filter(r=>r.challenge===challenge);
  const stats=JSON.parse(evaluation.slope_summary(JSON.stringify(group),challenge));
  assert(!stats.error,stats.error);
  return stats;
});
console.log(stats);
write('dist/steep-results.json',JSON.stringify({seed:'ca4c29cf939959d7',stats,rows},null,2)+'\n');
assert.equal(stats[1].accepted+stats[2].accepted,0,'unsupported points in occlusion interior');
assert(stats[0].max<.001&&stats[0].steep>0);
