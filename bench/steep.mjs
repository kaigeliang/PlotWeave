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
  const r={page:i+1,knots,width,color,challenge,total:0,matched:0,steep:0,accepted:0,errorSum:0,max:0};
  for(const s of report.samples){
    if(challenge && (s.x<5.1||s.x>6.9))continue;
    r.total++;
    if(s.value===undefined)continue;
    const t=s.x*(knots-1)/12,k=Math.min(knots-2,Math.floor(t));
    const error=Math.abs(test.y[k]+(test.y[k+1]-test.y[k])*(t-k)-s.value);
    r.errorSum+=error;r.max=Math.max(r.max,error);
    r.accepted++;
    if(s.status==='matched')r.matched++;
    if(s.status==='matched_steep')r.steep++;
  }
  rows.push(r);page.destroy();
}
doc.destroy();
const stats=[0,1,2].map(challenge=>{
  const group=rows.filter(r=>r.challenge===challenge),sum=k=>group.reduce((a,r)=>a+r[k],0);
  return {challenge,pages:group.length,columns:sum('total'),accepted:sum('accepted'),firstPass:sum('matched'),steep:sum('steep'),
    coverage:sum('accepted')/sum('total'),mae:sum('accepted')?sum('errorSum')/sum('accepted'):null,max:Math.max(...group.map(r=>r.max))};
});
console.log(stats);
write('dist/steep-results.json',JSON.stringify({seed:'ca4c29cf939959d7',stats,rows},null,2)+'\n');
assert.equal(stats[1].accepted+stats[2].accepted,0,'unsupported points in occlusion interior');
assert(stats[0].max<.001&&stats[0].steep>0);
