import evaluation from '../../dist/evaluation.cjs';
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
const api=pdfTools(m,core),{decodeImage,pngBytes}=imageTools(m,core);
const doc=m.Document.openDocument(dir+'source.pdf');
const area={l:0,t:0,r:600,b:300};
function score(method,input){
  const value=JSON.parse(evaluation[method](JSON.stringify(input)));
  assert(!value.error,value.error);
  return value
}
const mean=a=>a.reduce((p,q)=>p+q,0)/a.length;
function visual(svg,ref,name){
  const {rendered,metrics,difference}=renderCheck(svg,ref,core);
  write(dir+name+'-render.png',rendered);
  write(dir+name+'-diff.png',pngBytes({...ref,data:difference}));
  const candidate=decodeImage(rendered);
  const blueIoU=evaluation.blue_iou(ref.data,candidate.data);
  assert(blueIoU>=0);
  return {mae:metrics.mae,blueIoU,renderer:metrics.renderer}
}
const summarize=rows=>score('summarize',rows);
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
  const rows=score('compare_samples',{truth:truth[i>=6?0:i],estimate:i<6?guesses[i]:[],dual,pixel});
  if(i<6){
    const {svg}=api.exportSVG(page,meta,area);
    write(dir+'native-'+(i+1)+'.svg',svg);
    const native=visual(svg,v,'native-'+(i+1));
    const redraw=visual(read(dir+'guess-'+(i+1)+'.svg','utf8'),v,'guess-'+(i+1));
    charts.push({page:i+1,points:truth[i].length,values:summarize(rows),native,redraw});
    all.push(...rows);
  }else{
    occlusions.push({page:i+1,case:i===6?'occlusion':'same-color distractor',...score('occlusion',rows)});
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
