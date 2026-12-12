// Bundled as a single file. No external URLs or web services are used.
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)];
const enc=new TextEncoder(), dec=new TextDecoder();
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const fmt=x=>x==null?'—':Number(x.toPrecision(6)).toString();
const clamp=(x,l,r)=>Math.min(r,Math.max(l,x));
const txt=(id,s)=>$(id).textContent=s;
const show=(id,visible)=>$(id).hidden=!visible;
const pause=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const ctx=c=>c.getContext('2d',{willReadFrequently:true});
const count=(s,regex)=>(s.match(regex)||[]).length;
const canvas=(w,h)=>{const c=make('canvas');c.width=w;c.height=h;return c};
const viewCanvas=v=>{const c=canvas(v.w,v.h);ctx(c).putImageData(new ImageData(v.data,v.w,v.h),0,0);return c};
const bytes=c=>ctx(c).getImageData(0,0,c.width,c.height).data;
const png=c=>new Promise((resolve,reject)=>c.toBlob(async blob=>blob?resolve(new Uint8Array(await blob.arrayBuffer())):reject(Error('PNG 生成失败'))));
function download(name,data,type='application/octet-stream') {
  const url=URL.createObjectURL(new Blob([data],{type})),a=make('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const zip=(name,files)=>download(name+'.zip',fflate.zipSync(files,{level:5}),'application/zip');
const pretty=obj=>enc.encode(JSON.stringify(obj,null,2));
let toastId;
function message(s) {
  txt('toast',s);show('toast',true);clearTimeout(toastId);
  toastId=setTimeout(()=>show('toast',false),4800);
}
let running=false;
async function task(label,fn) {
  if(running)return;
  running=true;document.body.classList.add('wait');txt('busy',label);show('busy',true);
  try {await pause();return await fn()} catch(err){message(err.message||String(err));console.error(err)}
  finally {running=false;document.body.classList.remove('wait');show('busy',false)}
}
const labels={matched:'双路吻合',matched_steep:'陡线双侧吻合',stable:'取色稳定',missing:'未见曲线',manual:'手动记录',multi_path:'多重路径',path_only:'仅见路径',pixel_only:'仅见像素',ambiguous:'多个候选 / 粗线',disagree:'位置不符',unstable:'取色不稳',excluded:'已排除'};
const reason=s=>s.status==='path_only'?(s.edge?'仅见路径 · 端点':'仅见路径'):labels[s.status];
const good=s=>s.value!==undefined;
const tone=s=>good(s)?'#138579':s.status==='missing'?'#bdc9cf':'#dc7336';
const pdf=pdfTools(m,core);
let sourceHash='',originRecord=null;
let doc,page,meta,regions=[],index=0,pageNo=0,filename='',source=null,thumb,current,raw,frame,paths=[],cfg,sel=-1;
let activeTab='audit',tool='look',result,focus=0,locked=false,runs=[],history=[],svgResult,comparison='output',drag,mode='pdf',saved=new Map(),auto=false;
const key=()=>pageNo+':'+index;
const base=()=>'PlotWeave-p'+(pageNo+1)+'-f'+(index+1);
const full=meta=>({l:0,t:0,r:meta.w,b:meta.h,kind:1});
const ratio=(r,target)=>Math.min(4,target/Math.max(r.r-r.l,r.b-r.t));
const fields=['left','top','right','bottom','x0','x1','y0','y1','log_x','log_y'];
const coords=(e,c,w,h)=>{const b=c.getBoundingClientRect();return [clamp(Math.floor((e.clientX-b.left)*w/b.width),0,w-1),clamp(Math.floor((e.clientY-b.top)*h/b.height),0,h-1)]};
const byPoint=(a,b)=>({left:Math.min(a[0],b[0]),right:Math.max(a[0],b[0]),top:Math.min(a[1],b[1]),bottom:Math.max(a[1],b[1])});
function drawPage(box) {
  const c=$('page'),p=ctx(c);c.width=thumb.width;c.height=thumb.height;p.drawImage(thumb,0,0);
  const sx=c.width/meta.w,sy=c.height/meta.h;
  for(const [i,r] of regions.entries()){
    p.strokeStyle=i===index?'#008673':'#8897a6';p.lineWidth=i===index?4:2;p.setLineDash(i===index?[]:[7,5]);
    p.strokeRect(r.l*sx,r.t*sy,(r.r-r.l)*sx,(r.b-r.t)*sy);
    if(i===index){p.fillStyle='#00a68c19';p.fillRect(r.l*sx,r.t*sy,(r.r-r.l)*sx,(r.b-r.t)*sy)}
  }
  if(box){p.strokeStyle='#ed7227';p.lineWidth=4;p.strokeRect(box.left*sx,box.top*sy,(box.right-box.left)*sx,(box.bottom-box.top)*sy)}
}
function listPage() {
  txt('count','本页图形 · '+regions.length);
  $('list').replaceChildren();
  for(const [i,r] of regions.entries()) {
    const item=make('button'),pic=canvas(106,82),g=ctx(pic),span=make('span');
    const sx=thumb.width/meta.w,sy=thumb.height/meta.h,k=Math.min(106/(r.r-r.l),82/(r.b-r.t));
    const w=(r.r-r.l)*k,h=(r.b-r.t)*k;
    g.drawImage(thumb,r.l*sx,r.t*sy,(r.r-r.l)*sx,(r.b-r.t)*sy,(106-w)/2,(82-h)/2,w,h);
    const title=r.title||'选区 '+(i+1);
    item.title=title;span.append(make('strong',title.split(/\.\s+/)[0]),make('small',r.custom?'手动选区':r.kind?'含位图 / 渐变':'矢量候选'));
    item.append(pic,span);item.onclick=()=>task('读取图形',()=>choose(i));$('list').append(item);
  }
}
async function asImage(blob) {
  const img=await createImageBitmap(blob);
  if(img.width<2||img.height<2||img.width>8192||img.height>8192||img.width*img.height>12000000){
    img.close();throw Error('图片需为 2–8192 像素每边，且不超过 1200 万像素')
  }
  const c=canvas(img.width,img.height);
  const g=ctx(c);g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);img.close();return c;
}
async function load(data,name,isPDF) {
  let next=null,img=null;
  if(isPDF) {
    next=m.Document.openDocument(data,'application/pdf');
    if(next.needsPassword()||!next.countPages()){next.destroy();throw Error('请使用已解密且包含页面的 PDF')}
  } else img=await asImage(new Blob([data]));
  sourceHash=await digest(data);originRecord=null;
  page?.destroy();doc?.destroy();doc=next;page=null;source=img;mode=isPDF?'pdf':'image';
  saved.clear();filename=name;txt('name',name);$('name').title=name;
  $('batch').disabled=!doc;await navigate(0);
}
async function navigate(n) {
  const total=doc?.countPages()||1;
  n=clamp(Math.round(n)||0,0,total-1);
  if(doc){
    const next=doc.loadPage(n);
    let data,preview;
    try {
      data=pdf.inspect(next);
      preview=viewCanvas(pdf.render(next,data,full(data),ratio(full(data),680)));
    } catch(err){next.destroy();throw err}
    page?.destroy();page=next;meta=data;thumb=preview;
  } else {
    meta={w:source.width,h:source.height,regions:[],paths:[],rules:[],lines:[]};thumb=source;
  }
  pageNo=n;regions=meta.regions.slice();
  for(const [id,s] of saved)if(id.startsWith(n+':')&&s.rect.custom)regions[Number(id.split(':')[1])]=s.rect;
  if(!regions.length)regions=[{...full(meta),title:doc?'整页 · 可手动框选':filename,custom:true}];
  $('prev').disabled=n===0;$('next').disabled=n===total-1;$('jump').value=n+1;$('jump').max=total;
  txt('pages',total+' 页');txt('notice',meta.notice||'点击图框选择，在页面预览上拖动可新建选区。');
  listPage();await choose(0);
}
function snapshot(){
  return structuredClone({cfg,sel,auto,replayPath:mode==='replay'?paths[0]:null,rect:current,tab:activeTab,history:history.slice(-30)});
}
function remember(){if(cfg)saved.set(key(),snapshot())}
function push(){history.push(structuredClone({cfg,sel,auto}));if(history.length>30)history.shift()}
async function choose(i,tab) {
  index=i;current=regions[i];history=[];locked=false;drag=null;
  drawPage();all('#list button').forEach((b,j)=>b.classList.toggle('active',i===j));
  result=null;svgResult=null;txt('title',current.title||'手动选区 '+(index+1));
  if(doc) {
    const k=pdf.viewSize(current).scale;
    const v=pdf.render(page,meta,current,k);raw=viewCanvas(v);
    ({frame,paths}=pdf.selection(meta,current,v));
  } else {
    raw=canvas(current.r-current.l,current.b-current.t);
    ctx(raw).drawImage(source,-current.l,-current.t);paths=[];frame=null;
  }
  txt('res',raw.width+' × '+raw.height+' px');
  $('paths').replaceChildren(new Option('仅使用可见像素','-1'));
  paths.forEach((p,i)=>$('paths').add(new Option('路径 '+p.id+' · '+hex(p.color)+(p.dashed?' · 虚线':''),String(i))));
  sel=paths.length?0:-1;auto=!!frame;
  cfg={frame:frame||{left:0,top:0,right:raw.width-1,bottom:raw.height-1,x0:0,x1:raw.width-1,y0:0,y1:raw.height-1,log_x:false,log_y:false},color:paths[0]?.color??0x205cde,tolerance:65,masks:[],anchors:[]};
  const prior=saved.get(key());
  if(prior){
    ({cfg,sel,auto,history}=structuredClone(prior));
    if(prior.replayPath&&!paths.length){paths=[prior.replayPath];$('paths').add(new Option('原始路径 '+paths[0].id,'0'))}
  }
  $('plain').checked=false;
  for(const c of ['l','t','r','b'])$('c'+c).value=Number(current[c].toFixed(3));
  $('method').options[0].disabled=!doc;$('method').value=doc?'native':'layers';
  $('applyCrop').disabled=!doc;
  $('trim').parentElement.hidden=!doc;
  setTool('look');sync();
  await switchTab(tab||prior?.tab||((frame||!doc)?'audit':'svg'));
}
function sync() {
  for(const f of fields)if(f.startsWith('log'))$(f).checked=cfg.frame[f];else $(f).value=cfg.frame[f];
  $('paths').value=sel;$('color').value=hex(cfg.color);txt('hex',hex(cfg.color));
  $('tolerance').value=cfg.tolerance;txt('tol',cfg.tolerance);
  txt('cal',auto?'自动推测 · 请核对':'手动 / 像素坐标');
  txt('mode',sel<0?'像素单路':'路径 + 像素');
  $('undo').disabled=!history.length;
}
async function switchTab(tab) {
  activeTab=tab;const a=tab==='audit';
  for(const id of ['tools','inspection','traceControls'])show(id,a);
  for(const id of ['svgControls','compare'])show(id,!a);
  $('auditTab').classList.toggle('active',a);$('svgTab').classList.toggle('active',!a);
  if(a){setTool('look');analyze()}else await convert();
  remember();
}
function setTool(name) {
  tool=name;drag=null;
  all('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===name));
  txt('hint',({look:'移动查看读数，点击锁定。橙色虚线仅表示待核对的路径。',color:'点击曲线内部取色，避开抗锯齿边缘。',frame:'拖动框出坐标轴内部区域，再核对右侧端点数值。',mask:'拖动排除同色图例。可多次添加，支持撤销。',point:'点击记录手动读数。同一列再次操作会更新该记录。'})[name]);
}
function analyze() {
  const input=core.inspect_trace(bytes(raw),raw.width,raw.height,JSON.stringify(cfg),JSON.stringify(paths[sel]?.segs||[]));
  const data=JSON.parse(input);
  if(data.error)throw Error(data.error);
  result=data;
  const {samples,accepted,review,missing}=result.report;
  runs=data.ranges.map(r=>({start:r.first_column-cfg.frame.left,end:r.last_column-cfg.frame.left,status:r.status}));
  for(const r of runs)if(r.start===0||r.end===samples.length-1)for(let i=r.start;i<=r.end;i++)samples[i].edge=true;
  focus=runs.length?Math.floor((runs[0].start+runs[0].end)/2):Math.floor(samples.length/2);
  locked=false;
  const score=$('score');
  score.replaceChildren(make('b',(accepted/samples.length*100).toFixed(1)+'%'),make('small','  列通过筛选'));
  const caption=make('div',accepted+' 通过 · '+review+' 待核对 · '+missing+' 缺失');score.append(caption);
  txt('meaning',(sel>=0?'通过列取路径值。遮挡、虚线、边缘和颜色偏差都可能导致不一致。':'仅检查三组取色容差，无法核实隐藏路径。')+' 未通过的 value 留空。');
  txt('issues','待核对与缺失区段 · '+runs.length);
  $('nextIssue').disabled=!runs.length;
  $('runs').replaceChildren();
  for(const r of runs.slice(0,100)) {
    const b=make('button'),a=samples[r.start],z=samples[r.end];
    b.append(make('span',reason(a)),make('code','X  '+fmt(a.x)+(r.start===r.end?'':' – '+fmt(z.x))),make('small',(r.end-r.start+1)+' 列  ›'));
    b.onclick=()=>selectRun(r);$('runs').append(b)
  }
  if(runs.length>100)$('runs').append(make('small','列出最长的 100 段，可在状态带或 CSV 中查看全部。'));
  if(!runs.length)$('runs').append(make('small','全部列通过当前筛选，请核对轴标定。'));
  sync();drawTrace();remember();
}
function selectRun(r) {focus=Math.floor((r.start+r.end)/2);locked=true;drawTrace()}
function cells(id,values) {
  $(id).replaceChildren(...values.map(([name,value,hot])=>{
    const box=make('div');box.append(make('small',name),make('b',value));if(hot)box.className='hot';return box;
  }));
}
function chartBase(c){
  const el=$('chart');if(el.width!==c.width||el.height!==c.height){el.width=c.width;el.height=c.height}
  el.classList.toggle('tall',c.height>c.width*.7);
  const g=ctx(el);g.clearRect(0,0,c.width,c.height);g.drawImage(c,0,0);return g;
}
function drawTrace(box) {
  if(activeTab!=='audit'||!result)return;
  const g=chartBase(raw),f=cfg.frame,a=result.report.samples,s=a[focus],u=Math.max(1,raw.width/780);
  g.save();g.lineWidth=u;
  g.strokeStyle='#08786a77';g.setLineDash([4*u,4*u]);g.strokeRect(f.left,f.top,f.right-f.left,f.bottom-f.top);
  for(const r of cfg.masks){g.fillStyle='#465b6950';g.fillRect(r.left,r.top,r.right-r.left+1,r.bottom-r.top+1)}
  for(const r of runs) {
    if(r.end-r.start<2||r.status==='missing')continue;
    g.fillStyle='#ed8a2819';g.fillRect(a[r.start].column,f.top,r.end-r.start+1,f.bottom-f.top);
  }
  g.beginPath();g.strokeStyle='#de6323';g.lineWidth=2.1*u;g.setLineDash([5*u,3*u]);
  for(let i=1;i<a.length;i++){
    const p=a[i-1],q=a[i];if(!good(q)&&q.path_y!=null&&p.path_y!=null){if(i===1||good(p)||a[i-2].path_y==null)g.moveTo(p.column,p.path_y);g.lineTo(q.column,q.path_y)}
  }
  g.stroke();g.setLineDash([]);
  g.strokeStyle='#2d435b88';g.lineWidth=u;g.beginPath();g.moveTo(s.column,f.top);g.lineTo(s.column,f.bottom);g.stroke();
  function dot(x,y,color){g.fillStyle=color;g.strokeStyle='#fff';g.lineWidth=1.5*u;g.beginPath();g.arc(x,y,4.5*u,0,Math.PI*2);g.fill();g.stroke()}
  if(s.path_y!=null)dot(s.column,s.path_y,tone(s));
  if(s.pixel_y!=null&&(!good(s)||s.path_y==null))dot(s.column,s.pixel_y,'#1988bb');
  for(const p of cfg.anchors)dot(p.x,p.y,'#933ac0');
  if(box){g.strokeStyle='#f17121';g.strokeRect(box.left,box.top,box.right-box.left,box.bottom-box.top)}
  g.restore();
  if($('plain').checked)chartBase(raw);
  const bar=$('stripe');bar.width=a.length;const bg=ctx(bar);
  a.forEach((s,i)=>{bg.fillStyle=tone(s);bg.fillRect(i,0,1,20)});
  bg.fillStyle='#122932';bg.fillRect(focus,0,Math.max(1,a.length/350),20);
  cells('numbers',[['横轴 X',fmt(s.x)],['路径 Y',fmt(s.vector)],[s.aligned_visible==null?'像素 Y':'对齐后像素 Y',fmt(s.aligned_visible??s.visible)],[s.manual!=null?'手动 Y':'当前判定',s.manual!=null?fmt(s.manual):reason(s),!good(s)]]);
  all('#runs button').forEach((b,i)=>b.classList.toggle('active',runs[i].start<=focus&&focus<=runs[i].end));
}
function methodInfo() {
  const method=$('method').value;
  show('traceOpts',method!=='native');show('monoLevel',method==='mono');show('palette',method==='layers');
  txt('levelText',$('level').value==='-1'?'自动':$('level').value);
  txt('methodNote',({native:'保留矢量路径、字形轮廓和原有位图。文本无法直接作为字体编辑。',mono:'以亮度分离前景与背景，生成带孔洞的黑色轮廓。适合扫描线稿。',layers:'按颜色聚类描摹，每种颜色单独成层。细节与渐变会有损失。'})[method]);
  return method;
}
async function rerender(svg,c) {
  const image=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  try {
    image.src=url;await image.decode();
    const out=canvas(c.width,c.height),g=ctx(out);
    g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(image,0,0,c.width,c.height);
    const a=bytes(c),b=bytes(out),metrics=JSON.parse(core.metrics(a,b));
    const diff=canvas(c.width,c.height),d=ctx(diff).createImageData(c.width,c.height);
    d.data.set(core.heatmap(a,b));
    ctx(diff).putImageData(d,0,0);
    return {out,diff,metrics};
  }finally{URL.revokeObjectURL(url)}
}
function viewMode(v) {
  comparison=v;all('[data-view]').forEach(b=>b.classList.toggle('active',v===b.dataset.view));
  chartBase(v==='source'?raw:v==='diff'?svgResult.diff:svgResult.out);
  txt('hint',({source:'当前选区的原始渲染。',output:'当前 SVG 在浏览器中的实际回渲结果。',diff:'深蓝表示相同，橙色越亮表示差异越大。'})[v]);
}
function describe(svg) {
  return {paths:count(svg,/<path\b/g),images:count(svg,/<image\b/g),uses:count(svg,/<use\b/g),bytes:enc.encode(svg).length}
}
async function convert(){
  const method=methodInfo();
  svgResult=null;
  for(const id of ['saveSvg','saveCheck'])$(id).disabled=true;
  chartBase(raw);$('metrics').replaceChildren();$('structure').replaceChildren();txt('svgNote','');txt('diffNote','');
  let svg,stats={};
  if(method==='native')({svg,stats}=pdf.exportSVG(page,meta,current));
  else {
    svg=core.vectorize(bytes(raw),raw.width,raw.height,method==='mono'?1:Number($('colors').value),Number($('level').value),$('smooth').checked);
    if(!svg.startsWith('<svg'))throw Error(JSON.parse(svg).error);
  }
  const info=describe(svg);
  const type=method!=='native'?'描摹矢量':info.images?(stats.paths>1||stats.texts?'混合 SVG':'含位图 SVG'):'矢量 SVG';
  for(const [a,b] of [['类型',type],['路径元素',info.paths],['图像元素',info.images],['复用元素',info.uses],['文件大小',(info.bytes/1024).toFixed(1)+' KB']]){
    const line=make('div');line.className='between';line.append(make('small',a),make('strong',b));$('structure').append(line);
  }
  txt('svgNote',stats.partialImages||stats.partialText?'存在跨边界图像或文字，对象可能保留框外信息。':info.images?'仍含位图。若需要纯路径，请选择描摹。':'路径数包括字形和裁剪定义。');
  const check=await rerender(svg,raw);
  const v=check.metrics;
  svgResult={...check,svg,stats,info,method};
  cells('metrics',[['平均通道差',v.mae.toFixed(2)],['变化像素',v.changed.toLocaleString()],['全图变化率',(100*v.changed/v.pixels).toFixed(2)+'%'],['着墨区变化率',v.ink?(100*v.changed/v.ink).toFixed(2)+'%':'—']]);
  txt('diffNote','按 0–255 比较 RGB。任一通道差值超过 32 计作变化。着墨区指任一图任一通道低于 240 的像素。抗锯齿也会导致差异。');
  viewMode('output');
  for(const id of ['saveSvg','saveCheck'])$(id).disabled=false;
}
async function batch(){
  if(!doc)return;
  const files={},report={source:filename,sourceHash,items:[],errors:[],emptyPages:[]};
  let length=0;
  for(let i=0;i<doc.countPages();i++){
    txt('busy','导出自动选区 · '+(i+1)+' / '+doc.countPages());await pause();
    let p;
    try{
      p=doc.loadPage(i);const layout=pdf.inspect(p);
      if(!layout.regions.length)report.emptyPages.push(i+1);
      for(const [j,r] of layout.regions.entries()){
        try{
          const {svg,stats}=pdf.exportSVG(p,layout,r),name='p'+(i+1)+'-f'+(j+1)+'.svg';
          const data=enc.encode(svg);
          if(length+data.length>100000000)throw Error('超出 100 MB 批次上限');
          length+=data.length;files[name]=data;
          report.items.push({page:i+1,name,rect:r,stats,...describe(svg)});
        } catch(e){report.errors.push({page:i+1,figure:j+1,reason:e.message})}
      }
    }catch(e){report.errors.push({page:i+1,reason:e.message})}
    finally{p?.destroy()}
  }
  files['manifest.json']=pretty(report);
  zip('PlotWeave-figures',files);
  message('导出 '+report.items.length+' 个候选，'+report.errors.length+' 个错误，'+report.emptyPages.length+' 页未识别。详见清单。');
}
async function digest(data){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')}
async function bundle() {
  const image=await png(raw);
  const original=mode==='replay'&&index===0?originRecord:{source:filename,sourceHash,page:pageNo+1,rect:current};
  const payload={svgHash:await digest(enc.encode(result.curve)),imageHash:await digest(image),csvHash:await digest(enc.encode(result.csv)),version:1,...original,width:raw.width,height:raw.height,
    settings:cfg,path:paths[sel]||null,history:history.map(h=>({settings:h.cfg,pathId:paths[h.sel]?.id??null})),report:result.report};
  const record=pretty(payload);
  if(image.length>40000000||record.length>40000000)throw Error('复核包过大，请缩小选区');
  const packageBytes=fflate.zipSync({'accepted.svg':enc.encode(result.curve),'figure.png':image,'audit.json':record,'samples.csv':enc.encode(result.csv),
    'README.txt':enc.encode('PlotWeave 0.1\nOpen the ZIP using 从复核包恢复. Pixel and path positions are in figure.png coordinates. value is withheld for every row requiring review. Numeric sampling of a drawn curve is not original experimental data.\n')},{level:5});
  if(packageBytes.length>30000000)throw Error('复核包过大，请缩小选区');
  download(base()+'-audit.zip',packageBytes,'application/zip')
}
async function restore(file) {
  if(file.size>30000000)throw Error('复核包过大');
  const archive=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>['figure.png','audit.json','samples.csv','accepted.svg'].includes(f.name)&&f.originalSize<40000000});
  const d=JSON.parse(dec.decode(archive['audit.json']));
  if(d.version!==1||!archive['figure.png'])throw Error('无法识别的复核包');
  if(!Array.isArray(d.report?.samples)||d.report.samples.length>8192||!archive['samples.csv'])throw Error('复核包内容不完整');
  if(d.imageHash!==await digest(archive['figure.png']) || d.csvHash!==await digest(archive['samples.csv']))throw Error('图像或 CSV 与导出时的校验值不同');
  const c=await asImage(new Blob([archive['figure.png']]));
  if(c.width!==d.width||c.height!==d.height)throw Error('图像尺寸不匹配');
  const replay=JSON.parse(core.inspect_trace(bytes(c),c.width,c.height,JSON.stringify(d.settings),JSON.stringify(d.path?.segs||[])));
  if(replay.error)throw Error(replay.error);
  const filtered=archive['accepted.svg'];
  if((filtered||d.svgHash)&&(!filtered||d.svgHash!==await digest(filtered)||replay.curve!==dec.decode(filtered)))throw Error('核对曲线 SVG 与重算结果不同');
  if(d.path && (!Number.isInteger(d.path.id)||!Array.isArray(d.path.segs)||!Number.isInteger(d.path.color)))throw Error('路径字段不完整');
  const sourceName=typeof d.source==='string'?d.source.slice(0,120):'figure.png';
  await load(archive['figure.png'],'复核 · '+sourceName,false);
  originRecord={source:sourceName,sourceHash:d.sourceHash,page:d.page,rect:d.rect};
  paths=d.path?[d.path]:[];cfg=d.settings;sel=d.path?0:-1;auto=false;mode='replay';
  if(d.path)$('paths').add(new Option('原始路径 '+d.path.id,'0'));
  analyze();
  const stripped=d.report.samples.map(({edge,...s})=>s);
  const same=JSON.stringify(replay.report)===JSON.stringify({...d.report,samples:stripped}) && replay.csv===dec.decode(archive['samples.csv']);
  message(same?'重算完成，判定和值与包内记录一致':'重算结果与包内记录不同，请核对。');
}
function update(fn) {
  push();
  try {fn();analyze()} catch(e){({cfg,sel,auto}=history.pop());sync();message(e.message)}
}
$('page').onpointerdown=e=>{
  if(running||!meta)return;
  $('page').setPointerCapture(e.pointerId);
  drag=coords(e,$('page'),Math.ceil(meta.w),Math.ceil(meta.h));
};
$('page').onpointermove=e=>{if(drag&&$('page').hasPointerCapture(e.pointerId))drawPage(byPoint(drag,coords(e,$('page'),Math.ceil(meta.w),Math.ceil(meta.h))))};
$('page').onpointerup=e=>{
  if(!drag)return;
  const [x,y]=coords(e,$('page'),Math.ceil(meta.w),Math.ceil(meta.h)),b=byPoint(drag,[x,y]);drag=null;
  let i=regions.findIndex(r=>x>=r.l&&x<=r.r&&y>=r.t&&y<=r.b);
  if(b.right-b.left>5&&b.bottom-b.top>5){
    const r={l:b.left,t:b.top,r:b.right,b:b.bottom,kind:0,custom:true,title:'手动选区 '+(regions.length+1)};
    i=regions.push(r)-1;listPage();
  }
  if(i>=0)task('读取区域',()=>choose(i));else drawPage();
};
$('chart').onpointerdown=e=>{
  if(running||activeTab!=='audit'||!result)return;
  $('chart').setPointerCapture(e.pointerId);drag=coords(e,$('chart'),raw.width,raw.height);
};
$('chart').onpointermove=e=>{
  if(running||activeTab!=='audit'||!result)return;
  const [x,y]=coords(e,$('chart'),raw.width,raw.height);
  if(drag&&['mask','frame'].includes(tool))drawTrace(byPoint(drag,[x,y]));
  else if(!locked&&tool==='look'){focus=clamp(x-cfg.frame.left,0,result.report.samples.length-1);drawTrace()}
};
$('chart').onpointerup=e=>{
  if(!drag||activeTab!=='audit')return;
  const [x,y]=coords(e,$('chart'),raw.width,raw.height),b=byPoint(drag,[x,y]);drag=null;
  if(tool==='look'){focus=clamp(x-cfg.frame.left,0,result.report.samples.length-1);locked=!locked;drawTrace();return}
  update(()=>{
    if(tool==='color'){const [r,g,b]=ctx(raw).getImageData(x,y,1,1).data;cfg.color=r*65536+g*256+b}
    if(tool==='mask')cfg.masks.push(b);
    if(tool==='point'){cfg.anchors=cfg.anchors.filter(p=>p.x!==x);cfg.anchors.push({x,y})}
    if(tool==='frame'){Object.assign(cfg.frame,b);auto=false}
  });
  setTool('look');
};
for(const c of [$('page'),$('chart')])c.onpointercancel=()=>{drag=null;drawPage();drawTrace()};
$('chart').onkeydown=e=>{
  if(activeTab==='audit'&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();focus=clamp(focus+(e.key==='ArrowRight'?1:-1),0,result.report.samples.length-1);locked=true;drawTrace()
  }
};
$('plain').onchange=()=>drawTrace();
$('stripe').onclick=e=>{focus=coords(e,$('stripe'),result.report.samples.length,1)[0];locked=true;drawTrace()};
$('nextIssue').onclick=()=>selectRun(runs[(runs.findIndex(r=>focus>=r.start&&focus<=r.end)+1)%runs.length]);
all('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
all('[data-view]').forEach(b=>b.onclick=()=>{if(svgResult)viewMode(b.dataset.view)});
$('paths').onchange=()=>update(()=>{sel=Number($('paths').value);if(sel>=0)cfg.color=paths[sel].color});
$('tolerance').oninput=()=>txt('tol',$('tolerance').value);
$('tolerance').onchange=()=>update(()=>cfg.tolerance=Number($('tolerance').value));
$('color').onchange=()=>update(()=>cfg.color=parseInt($('color').value.slice(1),16));
for(const f of fields)$(f).onchange=()=>update(()=>{cfg.frame[f]=f.startsWith('log')?$(f).checked:$(f).valueAsNumber;auto=false});
$('undo').onclick=()=>{if(history.length){({cfg,sel,auto}=history.pop());analyze()}};
$('reset').onclick=()=>task('重置选区',async()=>{saved.delete(key());await choose(index,activeTab)});
$('applyCrop').onclick=()=>task('调整选区',async()=>{
  const [l,t,r,b]=['cl','ct','cr','cb'].map(id=>$(id).valueAsNumber);
  if(!(l>=0&&t>=0&&r<=meta.w&&b<=meta.h&&r-l>=3&&b-t>=3))throw Error('请检查选区边界');
  const i=regions.push({l,t,r,b,custom:true,kind:0,title:'手动选区 '+(regions.length+1)})-1;
  listPage();await choose(i,'svg');
});
$('prev').onclick=()=>task('读取上一页',()=>navigate(pageNo-1));
$('next').onclick=()=>task('读取下一页',()=>navigate(pageNo+1));
$('jump').onchange=()=>task('切换页面',()=>navigate(Number($('jump').value)-1));
$('crop').onclick=()=>{message('在左侧页面预览上按住并拖出矩形');$('page').focus();$('page').scrollIntoView({block:'nearest'})};
$('auditTab').onclick=()=>task('核对曲线',()=>switchTab('audit'));
$('svgTab').onclick=()=>task('生成 SVG 并回渲',()=>switchTab('svg'));
for(const id of ['method','colors','level','smooth'])$(id).onchange=()=>task('重新描摹',convert);
$('level').oninput=()=>methodInfo();
$('saveSvg').onclick=()=>download(base()+'.svg',svgResult.svg,'image/svg+xml');
$('savePng').onclick=()=>task('生成 PNG',async()=>download(base()+'.png',await png(raw),'image/png'));
$('saveCheck').onclick=()=>task('打包回渲证据',async()=>{
  const {svg,stats,info,metrics,method,out,diff}=svgResult;
  zip(base()+'-svg',{'figure.svg':enc.encode(svg),'reference.png':await png(raw),'render.png':await png(out),'diff.png':await png(diff),
    'check.json':pretty({filename,page:pageNo+1,rect:current,method,stats,info,metrics})});
});
$('batch').onclick=()=>task('批量提取',batch);
$('curve').onclick=()=>download(base()+'-accepted.svg',result.curve,'image/svg+xml');
$('csv').onclick=()=>download(base()+'.csv',result.csv,'text/csv');
$('bundle').onclick=()=>task('打包复核材料',bundle);
$('restore').onclick=()=>$('auditFile').click();
$('auditFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)task('复核中',()=>restore(f))};
$('guide').onclick=()=>$('help').showModal();$('closeHelp').onclick=()=>$('help').close();
$('open').onclick=()=>$('file').click();
function opened(f){
  if(!f)return;
  if(f.size>100000000)return message('请使用小于 100 MB 的文件');
  task('解析本地文件',async()=>{
    const data=new Uint8Array(await f.arrayBuffer());
    if(/\.zip$/i.test(f.name))return restore(f);
    await load(data,f.name,/\.pdf$/i.test(f.name)||f.type==='application/pdf')
  })
}
$('file').onchange=e=>{opened(e.target.files[0]);e.target.value=''};
window.ondragover=e=>{e.preventDefault();document.body.classList.add('drop')};
window.ondragleave=()=>document.body.classList.remove('drop');
window.ondrop=e=>{e.preventDefault();document.body.classList.remove('drop');opened(e.dataTransfer.files[0])};
$('demo').onclick=()=>task('读取示例',()=>load(demo,'TideLab.pdf',true));
$('demo').click();
