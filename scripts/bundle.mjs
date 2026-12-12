import {adapted} from './runtime.mjs';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
const file=p=>read(p,'utf8');
const b64=p=>read(p).toString('base64');
const wasm='node_modules/mupdf/dist/mupdf-wasm';
const intro=`
const decode64=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0));
const blobModule=src=>URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
const demo=decode64('${b64('examples/TideLab.pdf')}');
const core={};
((exports)=>{${file('dist/engine.cjs')}
})(core);
globalThis.$libmupdf_wasm_Module={wasmBinary:decode64('${b64(wasm+'.wasm')}'),locateFile:f=>f};
const loader=blobModule(decode64('${b64(wasm+'.js')}'));
const adapter=blobModule(new TextDecoder().decode(decode64('${Buffer.from(adapted).toString('base64')}')).replace('"./mupdf-wasm.js"',JSON.stringify(loader)));
const m=(await import(adapter)).default;
URL.revokeObjectURL(loader);URL.revokeObjectURL(adapter);
`;
const app=intro+file('web/pdf.mjs')+'\n'+file('web/app.js');
const html=file('web/index.html').replace('/*STYLE*/',()=>file('web/style.css')).replace('/*ZIP*/',()=>file('node_modules/fflate/umd/index.js')).replace('/*APP*/',()=>app.replace(/<\/script/gi,'<\\/script'));
write('dist/PlotWeave.html',html);
console.log('Offline app built:',Buffer.byteLength(html),'bytes');
