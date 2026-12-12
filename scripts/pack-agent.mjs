import {copyFileSync as cp,readFileSync as read,writeFileSync as write,mkdirSync,chmodSync} from 'node:fs';
const target='dist/plotweave';
for(const sub of ['scripts','agents','licenses'])mkdirSync(target+'/'+sub,{recursive:true});
for(const f of ['SKILL.md','agents/openai.yaml'])cp('skills/plotweave/'+f,target+'/'+f);
for(const f of ['AGPL-3.0.txt','MoonBit-core-LICENSE','MoonBit-core-NOTICE','fflate.txt'])cp('licenses/'+f,target+'/licenses/'+f);
cp('LICENSE',target+'/licenses/core-MIT.txt');
const base=target+'/scripts/';
cp('dist/engine.cjs',base+'engine.cjs');
cp('web/pdf.mjs',base+'pdf.mjs');
cp('node_modules/mupdf/dist/mupdf-wasm.js',base+'mupdf-wasm.mjs');
cp('node_modules/mupdf/dist/mupdf-wasm.wasm',base+'mupdf-wasm.wasm');
cp('node_modules/fflate/esm/browser.js',base+'fflate.mjs');
write(base+'runtime.mjs',read('dist/runtime.mjs','utf8').replace('../node_modules/mupdf/dist/mupdf-wasm.js','./mupdf-wasm.mjs'));
write(base+'plotweave.mjs',read('scripts/plotweave.mjs','utf8').replace("'fflate'","'./fflate.mjs'").replaceAll('../dist/','./').replace('../web/pdf.mjs','./pdf.mjs'));
chmodSync(base+'plotweave.mjs',0o755);
cp('licenses/MPL-2.0.txt',target+'/licenses/MPL-2.0.txt');
const resvg='node_modules/@resvg/resvg-wasm/';
cp(resvg+'index.mjs',base+'resvg.mjs');
cp(resvg+'index_bg.wasm',base+'resvg.wasm');
write(base+'render-check.mjs',read('scripts/render-check.mjs','utf8')
  .replace("'@resvg/resvg-wasm'","'./resvg.mjs'")
  .replace("'@resvg/resvg-wasm/index_bg.wasm'","'./resvg.wasm'"));
