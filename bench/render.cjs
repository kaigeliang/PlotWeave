// Runs without a network connection. Keep only metrics, never source pixels.
const {chromium}=require('playwright');
const {readFileSync:read,appendFileSync:append,writeFileSync:write}=require('node:fs');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const core=require('../dist/engine.cjs');
(async()=>{
  const m=(await import('../dist/runtime.mjs')).default;
  const pdf=(await import('../web/pdf.mjs')).pdfTools(m,core);
  const [root,split,output,mode]=process.argv.slice(2);
  if(!root||!output||!['dev','test'].includes(split)||(mode&&mode!=='resvg'))throw Error('Usage: node bench/render.cjs DATA dev|test NEWFILE.jsonl [resvg]');
  const checker=mode==='resvg'?(await import('../scripts/render-check.mjs')).renderCheck:null;
  const entries=JSON.parse(read('bench/results/'+split+'.json'));
  const browser=checker?null:await chromium.launch({...(process.env.CHANNEL==='bundled'?{}:{channel:process.env.CHANNEL||'chrome'}),headless:true});
  const page=await browser?.newPage({offline:true});
  write(output,'');
  await page?.addScriptTag({content:'var exports={};'+read('dist/engine.cjs','utf8')});
  try {
    for(const [id,rec] of Object.entries(entries)){
      const file=read(join(root,id+'.pdf'));
      if(createHash('sha256').update(file).digest('hex')!==rec.sha256)throw Error('source mismatch '+id);
      const doc=m.Document.openDocument(file,'application/pdf');
      for(const [n,p] of Object.entries(rec.pages)) {
        if(!p.after.length)continue;
        const source=doc.loadPage(+n-1);
        const [x0,y0,x1,y1]=source.getBounds();
        for(const [i,rect] of p.after.entries()){
          const evidence={id,page:+n,index:i};
          try {
            const region=pdf.align({l:rect[0],t:rect[1],r:rect[2],b:rect[3]},x1-x0,y1-y0);
            const {l,t,r,b}=region;
            const {svg,stats}=pdf.exportSVG(source,{x0,y0},region);
            const v=pdf.render(source,{x0,y0},region,Math.min(2,1400/Math.max(r-l,b-t)));
            const diff=checker?checker(svg,v,core).metrics:await page.evaluate(async({svg,w,h,ref})=>{
              const image=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
              try {
                image.src=url;await image.decode();
                const c=document.createElement('canvas');c.width=w;c.height=h;
                const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,w,h);g.drawImage(image,0,0,w,h);
                const a=Uint8Array.fromBase64?Uint8Array.fromBase64(ref):Uint8Array.from(atob(ref),v=>v.charCodeAt(0));
                const b=g.getImageData(0,0,w,h).data;
                return JSON.parse(exports.metrics(a,b))
              }finally{URL.revokeObjectURL(url)}
            },{svg,w:v.w,h:v.h,ref:Buffer.from(v.data).toString('base64')});
            Object.assign(evidence,{stats,images:(svg.match(/<image\b/g)||[]).length,...diff});
          }catch(e){evidence.error=String(e).slice(0,160)}
          append(output,JSON.stringify(evidence)+'\n')
        }
        source.destroy();
      }
      doc.destroy()
    }
    console.log('rendered',split,browser?.version()||'resvg (see row renderer)')
  }finally{await browser?.close()}
})().catch(err=>{console.error(String(err));process.exitCode=1})
