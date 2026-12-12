#!/usr/bin/env node
// Local, no network. Never overwrite an existing output directory.
import fs from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import m from '../dist/runtime.mjs';
import core from '../dist/engine.cjs';
import {pdfTools} from '../web/pdf.mjs';
const args=process.argv.slice(2);
function usage(){
  console.log('node scripts/plotweave.mjs INPUT.pdf NEW_DIR [--page N] [--crop L,T,R,B] [--audit] [--panels]\nCrop coordinates are PDF points from the top-left. --crop requires --page.');
}
if(args[0]==='--help'){usage();process.exit(0)}
const input=args.shift(),out=args.shift();
let num=null,rect=null,audit=false,panels=false;
try{
  while(args.length){
    const opt=args.shift();
    if(opt==='--page')num=Number(args.shift());
    else if(opt==='--crop'){
      const coords=args.shift().split(',').map(Number);
      if(coords.length!==4||!coords.every(Number.isFinite))throw Error('invalid coordinates');
      const [l,t,r,b]=coords;rect={l,t,r,b}
    }else if(opt==='--audit')audit=true;
    else if(opt==='--panels')panels=true;
    else throw Error('unknown option '+opt)
  }
  if(!input||!out||rect&&!num)throw Error('missing argument');
  if(fs.statSync(input).size>100000000)throw Error('100 MB maximum');
  const data=fs.readFileSync(input);
  const doc=m.Document.openDocument(data,'application/pdf');
  if(doc.needsPassword())throw Error('encrypted PDF');
  if(num!==null&&(!Number.isInteger(num)||num<1||num>doc.countPages()))throw Error('page out of range');
  fs.mkdirSync(out);
  const save=(name,content)=>fs.writeFileSync(join(out,name),content,{flag:'wx'});
  const tools=pdfTools(m,core);
  const report={sha256:createHash('sha256').update(data).digest('hex'),items:[],empty:[],failures:[]};
  for(let n=num||1;n<=(num||doc.countPages());n++){
    let p;
    try {
      p=doc.loadPage(n-1);
      const layout=tools.inspect(p);
      const boxes=rect?[rect]:panels?JSON.parse(core.basic(JSON.stringify(layout.marks),layout.w,layout.h)):layout.regions;
      if(boxes.error)throw Error(boxes.error);
      if(!boxes.length)report.empty.push(n);
      for(const [i,r] of boxes.entries()){
        try {
          if(!(0<=r.l&&r.l<r.r&&r.r<=layout.w&&0<=r.t&&r.t<r.b&&r.b<=layout.h))throw Error('crop out of bounds');
          const name='p'+n+'-f'+(i+1);
          const {svg,stats}=tools.exportSVG(p,layout,r);
          save(name+'.svg',svg);
          const item={name,page:n,region:r,stats,images:(svg.match(/<image\b/g)||[]).length,paths:(svg.match(/<path\b/g)||[]).length};
          report.items.push(item);
          if(audit){
            const v=tools.render(p,layout,r,Math.min(2,1540/Math.max(r.r-r.l,r.b-r.t)));
            const {frame,paths}=tools.selection(layout,r,v);
            if(!frame||!paths.length){item.audit='needs manual calibration or path selection';continue}
            item.series=[];
            for(const path of paths.slice(0,12)){
              const cfg={frame,color:path.color,tolerance:65,anchors:[],masks:[]};
              const ans=JSON.parse(core.inspect_trace(v.data,v.w,v.h,JSON.stringify(cfg),JSON.stringify(path.segs)));
              if(ans.error)throw Error(ans.error);
              const file=name+'-path'+path.id;
              save(file+'.csv',ans.csv);
              save(file+'.json',JSON.stringify({cfg,path,report:ans.report}));
              item.series.push({file,accepted:ans.report.accepted,total:ans.report.samples.length});
            }
          }
        }catch(err){report.failures.push({page:n,index:i+1,error:err.message})}
      }
    }catch(err){report.failures.push({page:n,error:err.message})}
    finally{p?.destroy()}
  }
  doc.destroy();
  save('manifest.json',JSON.stringify(report,null,2)+'\n');
  console.log(report.items.length+' regions, '+report.empty.length+' empty pages, '+report.failures.length+' failures');
  if(report.failures.length)process.exitCode=1;
}catch(e){console.error(e.message);usage();process.exitCode=2}
