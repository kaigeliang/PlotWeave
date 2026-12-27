import core from '../../dist/engine.cjs';
import {writeFileSync} from 'node:fs';
import m from '../../dist/runtime.mjs';
import {pdfTools} from '../../web/pdf.mjs';
import {imageTools} from '../../scripts/pixels.mjs';
const {pngBytes}=imageTools(m,core);
const pdf=pdfTools(m,core), doc=m.Document.openDocument('dist/redraw/source.pdf');
for(let i=0;i<6;i++){
  const page=doc.loadPage(i);
  const v=pdf.render(page,{x0:0,y0:0},{l:0,t:0,r:600,b:300},2);
  writeFileSync('dist/redraw/view-'+(i+1)+'.png',pngBytes(v));
  page.destroy();
}
doc.destroy();
