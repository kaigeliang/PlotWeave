// Only record structural counts and hashes. No PDF content is distributed.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import m from '../dist/runtime.mjs';
import core from '../dist/engine.cjs';
import {pdfTools} from '../web/pdf.mjs';
const api=pdfTools(m,core);
for(const f of process.argv.slice(2)){
  const data=fs.readFileSync(f);
  const doc=m.Document.openDocument(data,'application/pdf');
  const record={file:f.split('/').pop(),sha256:createHash('sha256').update(data).digest('hex'),pages:doc.countPages(),candidates:0,captionLinks:0,exported:0,images:0,withPaths:0,fallback:0,failures:[]};
  for(let i=0;i<doc.countPages();i++){
    const page=doc.loadPage(i);
    try {
      const meta=api.inspect(page);
      record.candidates+=meta.regions.length;
      if(meta.notice)record.fallback++;
      for(const r of meta.regions){
        if(r.title)record.captionLinks++;
        try{
          const {svg}=api.exportSVG(page,meta,r);
          if(svg.includes('<image'))record.images++;
          if(svg.includes('<path'))record.withPaths++;
          record.exported++;
        }catch(e){record.failures.push([i+1,String(e)])}
      }
    }catch(e){record.failures.push([i+1,String(e)])}
    finally{page.destroy()}
  }
  doc.destroy();console.log(JSON.stringify(record));
}
