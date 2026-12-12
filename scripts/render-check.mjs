// SPDX-License-Identifier: AGPL-3.0-or-later
// Independent, offline renderer. No resolution of external image references.
import {readFileSync} from 'node:fs';
import {Resvg,initWasm} from '@resvg/resvg-wasm';
await initWasm(readFileSync(new URL(import.meta.resolve('@resvg/resvg-wasm/index_bg.wasm'))));

export function renderCheck(svg,reference,core){
  const {w,h,data}=reference;
  // Set the viewport on an in-memory copy, keeping the exported viewBox.
  const sized=svg.replace(/<svg\b[^>]+>/,tag=>tag.replace(/ (width|height)="[^"]*"/g,(_,key)=>' '+key+'="'+(key==='width'?w:h)+'"'));
  const renderer=new Resvg(sized,{background:'white',font:{loadSystemFonts:false}});
  let image;
  try{
    if(renderer.width!==w||renderer.height!==h)throw Error('SVG viewport mismatch');
    image=renderer.render();
    const rgba=image.pixels;
    const measures=JSON.parse(core.metrics(data,rgba));
    if(measures.error)throw Error(measures.error);
    return {
      metrics:{renderer:'resvg-wasm 2.6.2',w,h,...measures},
      rendered:image.asPng(),difference:core.heatmap(data,rgba)
    };
  }finally{image?.free();renderer.free()}
}
