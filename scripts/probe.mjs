import m from '../dist/runtime.mjs'
import core from '../dist/engine.cjs'
import {pdfTools} from '../web/pdf.mjs'
import fs from 'node:fs'
const pdf=pdfTools(m,core)
const doc=m.Document.openDocument(process.argv[2]||'examples/TideLab.pdf')
for(let n=0;n<Math.min(4,doc.countPages());n++) {
  const p=doc.loadPage(n),meta=pdf.inspect(p)
  console.log(n+1,meta.regions,meta.paths.length,meta.lines.length)
  for(const [i,r] of meta.regions.entries()) {
    const view=pdf.render(p,meta,r,2)
    const e=pdf.exportSVG(p,meta,r)
    console.log(view.w,view.h,e.svg.length,JSON.stringify(e.stats))
    fs.writeFileSync('dist/page'+n+'-'+i+'.svg',e.svg)
  }
  p.destroy()
}
doc.destroy()
