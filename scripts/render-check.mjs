// SPDX-License-Identifier: AGPL-3.0-or-later
// Offline SVG rendering. Neither adapter resolves external image references.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {Resvg,initWasm} from '@resvg/resvg-wasm';
import m from '../dist/runtime.mjs';
import {imageTools} from './pixels.mjs';
await initWasm(readFileSync(new URL(import.meta.resolve('@resvg/resvg-wasm/index_bg.wasm'))));
import engine from '../dist/engine.cjs';
const {decodeImage,pngBytes}=imageTools(m,engine);

function primary(svg,w,h){
  const ctx=new Resvg(svg,{background:'white',font:{loadSystemFonts:false}});
  let image;
  try{
    if(ctx.width!==w||ctx.height!==h)throw Error('SVG viewport mismatch');
    image=ctx.render();
    return {w,h,data:image.pixels.slice(),renderer:'@resvg/resvg-wasm 2.6.2'};
  }finally{
    // A WASM trap may also invalidate free(). Preserve the original error.
    image?.free();
    try{ctx.free()}catch(error){if(image)throw error}
  }
}
function alternate(svg,error){
  // The smaller Rust build handles nested clipped groups that trap on the
  // main renderer. It omits embedded images, so never use it on mixed SVGs.
  if(/<image\b/i.test(svg))throw error;
  const {newContext}=createRequire(import.meta.url)('resvg-wasm/core/resvg_wasm');
  const ctx=newContext();
  try{
    const png=ctx.render(svg,1);
    if(!png?.length)throw Error('SVG renderer did not return pixels');
    return {...decodeImage(png),renderer:'resvg-wasm 0.5.0',fallbackReason:String(error).slice(0,140)};
  }finally{ctx.free()}
}
export function renderCheck(svg,reference,core){
  const {w,h,data}=reference;
  // Set the viewport on an in-memory copy, keeping the exported viewBox.
  const sized=svg.replace(/<svg\b[^>]+>/,tag=>tag.replace(/ (width|height)="[^"]*"/g,(_,key)=>' '+key+'="'+(key==='width'?w:h)+'"'));
  let raster;
  try{raster=primary(sized,w,h)}catch(error){raster=alternate(sized,error)}
  if(raster.w!==w||raster.h!==h)throw Error('SVG viewport mismatch');
  const measures=JSON.parse(core.metrics(data,raster.data));
  if(measures.error)throw Error(measures.error);
  return {
    metrics:{renderer:raster.renderer,fallbackReason:raster.fallbackReason,w,h,...measures},
    rendered:pngBytes(raster),difference:core.heatmap(data,raster.data)
  };
}
