#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Local agent contract. One JSON object on stdout; diagnostics go to stderr.
import fs from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {zipSync,unzipSync} from 'fflate';
import m from '../dist/runtime.mjs';
import core from '../dist/engine.cjs';
import {imageTools} from './pixels.mjs';
import {pdfTools} from '../web/pdf.mjs';

const contract={
  tool:'plotweave',version:'0.1.0',schema:'plotweave/1',
  commands:{
    inspect:'INPUT [--page N] [--panels] [--crop L,T,R,B]',
    extract:'INPUT --out NEW_DIR [--page N] [--figure N | --crop L,T,R,B] [--panels] [--format svg|png|mono|layers] [--colors 2..16] [--level -1..255] [--exact] [--check] [--max-mae 0..255] [--require-vector]',
    audit:'INPUT --out NEW_DIR --page N (--figure N | --crop L,T,R,B) [--path ID | --pixels] [--config SETTINGS.json] [--tolerance 4..180] [--color RRGGBB] [--at X] [--require-complete]',
    verify:'REVIEW.zip [--source ORIGINAL_PDF_OR_IMAGE] [--at X]',
    schema:'print the CLI contract, coordinate conventions and exit codes'
  },
  coordinates:'One-based pages and figures. Crops are PDF points (image pixels for PNG/JPEG), top-left origin, exclusive right/bottom. Calibration frame, masks and anchors use inclusive rendered pixel indices.',
  settings:{frame:{left:0,top:0,right:299,bottom:199,x0:0,x1:12,y0:0,y1:100,log_x:false,log_y:false},color:2120926,tolerance:65,anchors:[],masks:[]},
  svgCheck:'--check writes the reference, independent resvg render and absolute RGB difference heatmap. --max-mae implies --check. --require-vector flags SVG image elements; tracing is approximate.',
  lookup:'--at X returns query.status exact, between, unsupported or out_of_range. Only exact includes a value. Inspect the sample or its two immediate neighbors. No interpolation.',
  policy:'The CSV value is blank for unverified or manual samples. In raster mode stable means tolerance-stable only. Curves are drawn geometry, not raw experiments.',
  exit:{0:'completed; inspect coverage and warnings',1:'partial extraction or replay mismatch',2:'invalid input, selection or I/O',3:'manual review required by --require-complete or missing calibration / SVG check policy'}
};
const sha=data=>createHash('sha256').update(data).digest('hex');
const emit=(status,data={},code=0)=>{
  process.stdout.write(JSON.stringify({schema:contract.schema,status,...data})+'\n');
  process.exitCode=code
};
const fail=(message,exit=2)=>{throw Object.assign(new Error(message),{exit})};
const {decodeImage,pngBytes}=imageTools(m);
function analyze(v,cfg,path,at){
  const args=[v.data,v.w,v.h,JSON.stringify(cfg),JSON.stringify(path?.segs||[])];
  const ans=JSON.parse(at===undefined?core.inspect_trace(...args):core.inspect_at(...args,at));
  if(ans.error)fail(ans.error);
  return ans
}
function localFile(name,limit=100000000) {
  const stat=fs.statSync(name);
  if(!stat.isFile()||stat.size>limit)fail('expected a local file up to '+limit+' bytes');
  return fs.readFileSync(name)
}
function sourceEvidence(file,d,v){
  const data=localFile(file);
  const info={sha256:sha(data),hashMatch:false,pixelsMatch:false,pathMatch:false,ok:false};
  if(!d.sourceHash||d.sourceHash!==info.sha256)return info;
  info.hashMatch=true;
  const r=d.rect;
  if(!r||![r.l,r.t,r.r,r.b].every(Number.isFinite)||!Number.isInteger(d.page)||d.page<1)return info;
  const isPDF=data.subarray(0,1024).includes('%PDF-');
  const doc=isPDF?m.Document.openDocument(data,'application/pdf'):null;
  let page;
  try{
    if(d.page>(doc?.countPages()||1)||doc?.needsPassword())return info;
    page=doc?.loadPage(d.page-1);
    const api=pdfTools(m,core),meta=page?api.inspect(page):decodeImage(data);
    if(r.l<0||r.t<0||r.r>meta.w||r.b>meta.h||r.r-r.l<2||r.b-r.t<2)return info;
    const ref=page?api.render(page,meta,r,api.viewSize(r).scale):rasterCrop(meta,r);
    info.pixelsMatch=v.w===ref.w&&v.h===ref.h&&Buffer.from(v.data).equals(Buffer.from(ref.data));
    if(d.path==null)info.pathMatch=null;
    else if(page){
      const candidate=api.selection(meta,r,ref).paths.find(p=>p.id===d.path.id);
      info.pathMatch=!!candidate&&candidate.color===d.path.color&&candidate.dashed===d.path.dashed&&
        JSON.stringify(candidate.segs)===JSON.stringify(d.path.segs);
    }
    info.ok=info.pixelsMatch&&info.pathMatch!==false;
    return info
  }finally{page?.destroy();doc?.destroy()}
}
function verify(data,original,at) {
  if(data.length>30000000)fail('review package exceeds 30 MB');
  const files=unzipSync(data,{filter:f=>['figure.png','audit.json','samples.csv','accepted.svg'].includes(f.name)&&f.originalSize<=40000000});
  if(!files['figure.png']||!files['samples.csv']||!files['audit.json'])fail('incomplete review package');
  const d=JSON.parse(Buffer.from(files['audit.json']));
  if(d.version!==1)fail('unknown package version');
  const image=files['figure.png'],csv=files['samples.csv'];
  const filtered=files['accepted.svg'];
  const hashes=sha(image)===d.imageHash&&sha(csv)===d.csvHash&&(!filtered&&!d.svgHash||!!filtered&&sha(filtered)===d.svgHash);
  const v=decodeImage(image);
  const {report,csv:rerun,curve,query}=analyze(v,d.settings,d.path,at);
  const clean=d.report.samples.map(({edge,...s})=>s);
  const replay=hashes&&(!filtered||Buffer.from(filtered).equals(Buffer.from(curve)))&&d.width===v.w&&d.height===v.h&&JSON.stringify(report)===JSON.stringify({...d.report,samples:clean})&&Buffer.from(csv).equals(Buffer.from(rerun));
  const source=original?sourceEvidence(original,d,v):undefined;
  const same=replay&&(!source||source.ok);
  const scope=source?'Source bytes, crop pixels and selected geometry. Calibration and authenticity still need review.':'Package replay only. Add --source to compare the local original.';
  return emit(same?'verified':'mismatch',{hashes,replay,source,query:same&&at!==undefined?query:undefined,accepted:report.accepted,total:report.samples.length,scope},same?0:1)
}
const selection=['page','figure','crop','panels'];
const allowed={
  inspect:['page','panels','crop'],
  extract:[...selection,'out','format','colors','level','exact','check','max-mae','require-vector'],
  audit:[...selection,'out','path','config','tolerance','color','pixels','at','require-complete'],
  verify:['source','at']
};
function options(cmd,args) {
  const opts=Object.create(null);
  while(args.length){
    const k=args.shift();
    if(!k.startsWith('--')||!allowed[cmd].includes(k.slice(2))||k.slice(2) in opts)fail('unknown or duplicate option '+k);
    const name=k.slice(2);
    if(['panels','pixels','exact','require-complete','check','require-vector'].includes(name))opts[name]=true;
    else{
      if(!args.length||args[0].startsWith('--'))fail('missing value for '+k);
      const value=args.shift();
      if(['page','figure','path','level','colors','tolerance'].includes(name)){
        const n=Number(value);
        if(!Number.isSafeInteger(n)||(name!=='level'&&n<=0))fail('invalid '+k);
        opts[name]=n;
      }else if(name==='at'){
        if(!value.trim()||!Number.isFinite(Number(value)))fail('expected a finite --at coordinate');
        opts[name]=Number(value);
      }else if(name==='max-mae'){
        if(!value.trim()||!(Number(value)>=0&&Number(value)<=255))fail('invalid --max-mae');
        opts[name]=Number(value);
      }else {
        if(!value.trim())fail('empty '+k);
        opts[name]=value
      }
    }
  }
  if(opts.panels&&opts.crop)fail('--panels and --crop cannot be combined');
  if(!!opts.figure&&!!opts.crop)fail('choose either --figure or --crop');
  if((opts.figure||opts.crop)&&!opts.page)fail('please specify --page for this selection');
  if(cmd==='audit'&&(!opts.page||(!opts.figure&&!opts.crop)))fail('select a page and one figure or crop');
  if(opts.pixels&&opts.path)fail('choose --pixels or --path');
  if(['extract','audit'].includes(cmd)&&!opts.out)fail('--out NEW_DIR required');
  if(opts.out&&fs.existsSync(opts.out))fail('output exists; choose a new directory');
  if(opts.format&&!['svg','png','layers','mono'].includes(opts.format))fail('invalid format');
  if(opts.colors&&(opts.colors>16||opts.colors<2||opts.format!=='layers'))fail('--colors 2..16 requires layers');
  if(opts.level!==undefined&&(opts.level< -1||opts.level>255||opts.format!=='mono'))fail('--level -1..255 requires mono');
  if(opts.exact&&!['mono','layers'].includes(opts.format))fail('--exact applies only to tracing');
  if(opts.color&&!/^[0-9a-f]{6}$/i.test(opts.color))fail('expected six hex digits');
  if(opts['max-mae']!==undefined)opts.check=true;
  if((opts.check||opts['require-vector'])&&opts.format==='png')fail('SVG checks do not apply to PNG output');
  if(opts.tolerance&&(opts.tolerance<4||opts.tolerance>180))fail('expected --tolerance 4..180');
  return opts
}
function crop(str,w,h){
  const fields=str.split(','),[l,t,r,b]=fields.map(Number);
  if(fields.length!==4||fields.some(c=>!c.trim())||!(l>=0&&t>=0&&r<=w&&b<=h&&r-l>=2&&b-t>=2))fail('invalid crop');
  return {l,t,r,b}
}
function rasterCrop(v,r){
  const left=Math.floor(r.l),top=Math.floor(r.t),w=Math.ceil(r.r)-left,h=Math.ceil(r.b)-top;
  const data=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++){
    const i=((top+j)*v.w+left)*4;
    data.set(v.data.subarray(i,i+w*4),j*w*4);
  }
  return {w,h,data,scale:1}
}
async function main(args){
  const cmd=args.shift();
  if(cmd==='--version')return emit('ok',{version:contract.version});
  if(['schema','--help','-h'].includes(cmd)||!cmd)return emit('ok',contract);
  if(!Object.hasOwn(allowed,cmd))fail('unknown command; use plotweave schema');
  const input=args.shift();
  if(!input)fail('missing input file');
  const opts=options(cmd,args);
  const data=localFile(input,cmd==='verify'?30000000:100000000);
  if(cmd==='verify')return verify(data,opts.source,opts.at);
  const pdf=data.subarray(0,1024).includes('%PDF-');
  const doc=pdf?m.Document.openDocument(data,'application/pdf'):null;
  const raster=pdf?null:decodeImage(data);
  if(doc?.needsPassword())fail('encrypted document');
  const total=doc?.countPages()??1;
  if(!total||opts.page>total)fail('page out of range');
  const tools=pdfTools(m,core),report={sourceHash:sha(data),pageCount:total,items:[],emptyPages:[],notices:[],errors:[]};
  let created=false;
  const save=(name,raw)=>{
    if(!created){fs.mkdirSync(opts.out);created=true}
    fs.writeFileSync(join(opts.out,name),raw,{flag:'wx'});
  };
  const configuration=opts.config?JSON.parse(localFile(opts.config,500000)):null;
  const check=opts.check?(await import('./render-check.mjs')).renderCheck:null;
  let review=false;
  for(let n=opts.page||1;n<=(opts.page||total);n++){
    let p;
    try{
      p=doc?.loadPage(n-1);
      const layout=p?tools.inspect(p):{w:raster.w,h:raster.h,regions:[{l:0,t:0,r:raster.w,b:raster.h,kind:1}]};
      if(layout.notice)report.notices.push({page:n,message:layout.notice});
      const regions=opts.crop?[crop(opts.crop,layout.w,layout.h)]:opts.panels&&p?JSON.parse(core.basic(JSON.stringify(layout.marks),layout.w,layout.h)):layout.regions;
      if(regions.error)fail(regions.error);
      if(opts.figure>regions.length)fail('unknown figure; inspect first');
      if(!regions.length)report.emptyPages.push(n);
      for(const [i,r] of regions.entries()){
        if(opts.figure&&opts.figure!==i+1)continue;
        const name='p'+n+'-f'+(i+1),item={page:n,figure:i+1,region:r};
        const v=p?tools.viewSize(r):null;
        const {frame,paths}=p?tools.selection(layout,r,v):{frame:null,paths:[]};
        let cache;
        const view=()=>cache??=(p?tools.render(p,layout,r,v.scale):rasterCrop(raster,r));
        if(cmd==='inspect'){
          const {w,h}=v||{w:Math.ceil(r.r)-Math.floor(r.l),h:Math.ceil(r.b)-Math.floor(r.t)};
          Object.assign(item,{w,h,frame,pathCount:paths.length,paths:paths.slice(0,80).map(({id,color,segs,dashed})=>({id,color:color.toString(16).padStart(6,'0'),segments:segs.length,dashed}))});
        }else if(cmd==='extract'){
          const format=opts.format||(p?'svg':'layers');
          const file=name+(format==='png'?'.png':'.svg');
          if(format==='png')save(file,pngBytes(view()));
          else {
            let svg,stats;
            if(format==='svg'){
              if(!p)fail('for a bitmap choose mono, layers or png');
              ({svg,stats}=tools.exportSVG(p,layout,r));
            }else{
              const image=view();
              svg=core.vectorize(image.data,image.w,image.h,format==='mono'?1:opts.colors||8,opts.level??-1,!opts.exact);
              if(!svg.startsWith('<svg'))fail(JSON.parse(svg).error)
            }
            Object.assign(item,{stats,images:(svg.match(/<image\b/g)||[]).length,paths:(svg.match(/<path\b/g)||[]).length});
            item.flags=[];
            if(item.images)item.flags.push('embedded_images');
            if(stats?.partialImages||stats?.partialText)item.flags.push('cross_boundary_objects');
            if(format!=='svg'){
              item.flags.push('approximate_trace');
              const size=svg.match(/viewBox="0 0 (\d+) (\d+)"/);
              if(size)item.tracingGrid=[Number(size[1]),Number(size[2])];
            }
            item.sha256=sha(svg);
            if(opts['require-vector']&&item.images)review=true;
            if(check)try{
              const raw=view(),{metrics,rendered,difference}=check(svg,raw,core);
              item.check=metrics;
              if(metrics.fallbackReason)item.flags.push('alternate_renderer');
              if(!metrics.inputInk||!metrics.outputInk){
                item.flags.push('low_or_blank_ink');review=true;
              }
              if(metrics.mae>opts['max-mae']){
                item.flags.push('mae_exceeded');review=true;
              }
              item.evidence=[name+'-reference.png',name+'-render.png',name+'-diff.png'];
              save(item.evidence[0],pngBytes(raw));
              save(item.evidence[1],rendered);
              save(item.evidence[2],pngBytes({...raw,data:difference}));
            }catch(e){
              item.flags.push('render_failed');
              report.errors.push({page:n,figure:i+1,stage:'check',error:String(e.message||e)});
            }
            save(file,svg)
          }
          Object.assign(item,{file,format})
        }else{
          const path=opts.pixels?null:opts.path?paths.find(q=>q.id===opts.path):paths.length===1?paths[0]:null;
          if(opts.path&&!path)fail('unknown path ID; use inspect');
          if(paths.length>1&&!opts.path&&!opts.pixels)fail('multiple paths; select --path ID or --pixels');
          if(!configuration&&!frame)fail('calibration unavailable; provide --config using inspect w/h',3);
          const cfg=configuration||{frame,color:path?.color,tolerance:65,masks:[],anchors:[]};
          if(opts.color)cfg.color=parseInt(opts.color,16);
          if(opts.tolerance)cfg.tolerance=opts.tolerance;
          if(cfg.color==null)fail('pixel-only audit needs --color RRGGBB or a configured color');
          const image=view(),result=analyze(image,cfg,path,opts.at),png=pngBytes(image);
          const content={version:1,source:basename(input),sourceHash:report.sourceHash,page:n,rect:r,width:image.w,height:image.h,settings:cfg,path,history:[],report:result.report,imageHash:sha(png),csvHash:sha(result.csv),svgHash:sha(result.curve)};
          const json=JSON.stringify(content);
          const archive=zipSync({'accepted.svg':Buffer.from(result.curve),'audit.json':Buffer.from(json),'samples.csv':Buffer.from(result.csv),'figure.png':png});
          if(archive.length>30000000||Buffer.byteLength(json)>40000000||png.length>40000000)fail('review package too large; choose a smaller crop');
          save('samples.csv',result.csv);save('audit.json',json);save('figure.png',png);
          save('accepted.svg',result.curve);save('review.zip',archive);
          const {accepted,missing,mode,samples}=result.report;
          const counts={};for(const s of samples)counts[s.status]=(counts[s.status]||0)+1;
          item.reviewSpanCount=result.ranges.length;
          item.longestReviewSpans=result.ranges.slice(0,12).map(r=>({
            status:r.status,firstColumn:r.first_column,lastColumn:r.last_column,
            firstX:r.first_x,lastX:r.last_x,count:r.count
          }));
          if(opts.at!==undefined)item.query=result.query;
          review=accepted!==samples.length||(item.query&&item.query.status!=='exact');
          Object.assign(item,{mode,path:path?.id??null,accepted,total:samples.length,missing,counts,frame:cfg.frame,calibration:configuration?'provided':'inferred; check printed axes',files:['samples.csv','accepted.svg','audit.json','figure.png','review.zip']})
        }
        report.items.push(item)
      }
    }catch(e){
      if(opts.page||e.exit)throw e;
      report.errors.push({page:n,error:e.message})
    }finally{p?.destroy()}
  }
  doc?.destroy();
  if(opts.out){
    save('manifest.json',JSON.stringify(report,null,2)+'\n');
    report.directory=resolve(opts.out)
  }
  if(report.errors.length)return emit('partial',report,1);
  if((review||(cmd==='extract'&&!report.items.length))&&(opts['require-complete']||opts['require-vector']||opts['max-mae']!==undefined))return emit('review_required',report,3);
  emit(review?'review':report.items.length?'ok':'empty',report);
}
try{await main(process.argv.slice(2))}catch(e){emit('error',{message:e.message||String(e)},e.exit||2)}
