// Re-score the committed single visual attempt. Never modify estimates here.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import m from '../../dist/runtime.mjs';
import core from '../../dist/engine.cjs';
import {pdfTools} from '../../web/pdf.mjs';
import {imageTools} from '../../scripts/pixels.mjs';
import {renderCheck} from '../../scripts/render-check.mjs';
const dir='dist/redraw/';
const truthFile=read('bench/redraw/truth.json');
assert.equal(createHash('sha256').update(truthFile).digest('hex'),read('bench/redraw/commitment.txt','utf8').trim());
const truth=JSON.parse(truthFile),guesses=JSON.parse(read('bench/redraw/estimates.json'));
const api=pdfTools(m,core),{decodeImage,pngBytes}=imageTools(m);
const doc=m.Document.openDocument(dir+'source.pdf');
const area={l:0,t:0,r:600,b:300};
const chart=(ys,x)=>{
  const index=x*(ys.length-1)/12,k=Math.min(ys.length-2,Math.floor(index));
  return ys[k]+(ys[k+1]-ys[k])*(index-k);
};
const mean=a=>a.reduce((p,q)=>p+q,0)/a.length;
const isBlue=(bytes,i)=>(bytes[i]-32)**2+(bytes[i+1]-92)**2+(bytes[i+2]-222)**2<=65**2;
function visual(svg,ref,name){
  const {rendered,metrics,difference}=renderCheck(svg,ref,core);
  write(dir+name+'-render.png',rendered);
  write(dir+name+'-diff.png',pngBytes({...ref,data:difference}));
  const candidate=decodeImage(rendered);
  let overlap=0,union=0;
  for(let i=0;i<ref.data.length;i+=4){
    const a=isBlue(ref.data,i),b=isBlue(candidate.data,i);
    if(a&&b)overlap++;
    if(a||b)union++;
  }
  assert(union>0);
  return {mae:metrics.mae,blueIoU:overlap/union,renderer:metrics.renderer}
}
const keys=['visualRedraw','pathOnly','pixelsOnly','dual'];
function summarize(rows){
  const shared=rows.filter(row=>keys.every(k=>Number.isFinite(row[k])));
  const out={total:rows.length,common:shared.length};
  for(const k of keys){
    const valid=rows.filter(r=>Number.isFinite(r[k]));
    const abs=r=>Math.abs(r[k]-r.gold);
    out[k]={coverage:valid.length/rows.length,accepted:valid.length,mae:mean(valid.map(abs)),commonMAE:mean(shared.map(abs))};
  }
  return out;
}
assert.equal(doc.countPages(),8);
const charts=[],all=[],occlusions=[];
for(let i=0;i<8;i++){
  const page=doc.loadPage(i),meta=api.inspect(page);
  const v=api.render(page,meta,area,2), {frame,paths}=api.selection(meta,area,v);
  assert.deepEqual(frame,{left:120,top:40,right:1080,bottom:540,x0:0,x1:12,y0:0,y1:100,log_x:false,log_y:false});
  const line=paths.find(p=>p.color===0x205cde&&p.segs.length>=12);
  assert(line);
  const cfg=JSON.stringify({frame,color:line.color,tolerance:65,anchors:[],masks:[]});
  const run=segs=>JSON.parse(core.inspect_trace(v.data,v.w,v.h,cfg,JSON.stringify(segs))).report.samples;
  const dual=run(line.segs),pixel=run([]);
  assert.equal(dual.length,961);
  const rows=dual.map((s,j)=>({x:s.x,gold:chart(truth[i>=6?0:i],s.x),visualRedraw:i<6?chart(guesses[i],s.x):undefined,
    pathOnly:s.vector,pixelsOnly:pixel[j].value,dual:s.value,reason:s.status}));
  if(i<6){
    const {svg}=api.exportSVG(page,meta,area);
    write(dir+'native-'+(i+1)+'.svg',svg);
    const native=visual(svg,v,'native-'+(i+1));
    const redraw=visual(read(dir+'guess-'+(i+1)+'.svg','utf8'),v,'guess-'+(i+1));
    charts.push({page:i+1,points:truth[i].length,values:summarize(rows),native,redraw});
    all.push(...rows);
  }else{
    const block=rows.filter(r=>r.x>=5.1&&r.x<=6.9);
    const labels=Object.fromEntries(keys.slice(1).map(k=>[k,block.filter(r=>Number.isFinite(r[k])).length]));
    const statuses={};for(const s of block)statuses[s.reason]=(statuses[s.reason]||0)+1;
    occlusions.push({page:i+1,case:i===6?'occlusion':'same-color distractor',columns:block.length,...labels,statuses});
    write(dir+'view-'+(i+1)+'.png',pngBytes(v));
  }
  page.destroy()
}
doc.destroy();
function imageSummary(which){
  return {meanMAE:mean(charts.map(r=>r[which].mae)),meanBlueIoU:mean(charts.map(r=>r[which].blueIoU))};
}
const summary={values:summarize(all),native:imageSummary('native'),redraw:imageSummary('redraw'),occlusions};
write(dir+'results.json',JSON.stringify({...summary,charts},null,2)+'\n');
console.log(summary);
assert(occlusions.every(x=>x.dual===0));
