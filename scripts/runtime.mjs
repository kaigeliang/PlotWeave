// PlotWeave modification, 2026-12-13. Do not edit the installed package.
// Retain the callback's borrowed shading reference before the JS wrapper
// registers a destructor, mirroring the neighboring text/path callbacks.
import {readFileSync,writeFileSync} from 'node:fs';
const root='node_modules/mupdf/dist/';
const src=readFileSync(root+'mupdf.js','utf8');
const original='new Shade(shade)';
if(src.split(original).length!==2)throw Error('Review shading ownership before updating MuPDF');
export const adapted='// PlotWeave, 2026-12-13: retain shade references in device callbacks.\n'+
  src.replace(original,'new Shade(libmupdf._wasm_keep_shade(shade))');
writeFileSync('dist/runtime.mjs',adapted.replace('"./mupdf-wasm.js"','"../'+root+'mupdf-wasm.js"'));
