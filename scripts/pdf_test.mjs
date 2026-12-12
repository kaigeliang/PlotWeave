import assert from 'node:assert/strict';
import m from '../dist/runtime.mjs';
import core from '../dist/engine.cjs';
import {pdfTools} from '../web/pdf.mjs';
const pdf=pdfTools(m,core);
const doc=m.Document.openDocument('examples/TideLab.pdf');
const evidence=[];
for(let n=0;n<2;n++){
  const page=doc.loadPage(n), meta=pdf.inspect(page);
  assert.equal(meta.regions.length,n?2:3);
  for(const [i,r] of meta.regions.entries()){
    const {svg,stats}=pdf.exportSVG(page,meta,r);
    assert(svg.includes('<svg') && !svg.includes('data-text="T"'));
    assert.equal(svg.includes('<image'),i===1);
    if(i===1){
      const raster=pdf.render(page,meta,r,1);
      const traced=core.vectorize(raster.data,raster.w,raster.h,n?1:6,-1,true);
      assert(traced.includes('<path') && !traced.includes('<image'));
    }
    if(i!==0)continue;
    const v=pdf.render(page,meta,r,2),{frame,paths}=pdf.selection(meta,r,v);
    assert(frame && paths.length);
    assert.equal(frame.log_y,n===1);
    assert.equal(frame.y1,n===0?100:1000);
    assert.equal(frame.x1,12);
    const t=paths[0],cfg={frame,color:t.color,tolerance:65,anchors:[],masks:[]};
    const result=JSON.parse(core.inspect_trace(v.data,v.w,v.h,JSON.stringify(cfg),JSON.stringify(t.segs)));
    const {samples,accepted}=result.report;
    assert.equal(samples.length,993);
    const truth=x=>n?10**(.2+.2*x+.15*Math.sin(2*x)):47+16*Math.sin(1.35*x-.8)+10*Math.cos(2.55*x)+2.2*x;
    const err=samples.filter(s=>s.value!==undefined).map(s=>Math.abs(s.value-truth(s.x)));
    const occluded=samples.filter(s=>s.x>6.05 && s.x<6.95);
    const counts={};
    for(const s of samples)counts[s.status]=(counts[s.status]||0)+1;
    if(!n)assert(occluded.every(s=>s.status==='path_only' && s.value===undefined));
    assert(accepted>880 && err.length===accepted);
    const mae=err.reduce((a,b)=>a+b,0)/err.length;
    assert(mae<(n?0.08:0.03));
    assert.equal(result.csv.trim().split('\n').length,samples.length+1);
    evidence.push({page:n+1,counts,mae,max:Math.max(...err),checked_occluded:n?0:occluded.length,stats});
  }
  page.destroy()
}
doc.destroy();
console.log(JSON.stringify(evidence,null,2));
