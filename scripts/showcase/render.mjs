// Render the walkthrough from actual application screenshots and CLI output.
import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import m from '../../dist/runtime.mjs';
import {imageTools} from '../pixels.mjs';
import {pdfTools} from '../../web/pdf.mjs';

const dir='dist/walk/',stage=dir+'stage/';
mkdirSync(stage,{recursive:true});mkdirSync('docs/images',{recursive:true});
const json=f=>JSON.parse(read(f));
const boxes=json(dir+'boxes.json'),session=json('dist/scene/trace.json');
assert.deepEqual(session,json('examples/trace.json'));
const assets={};
const url=(b,t='png')=>'data:image/'+t+';base64,'+b.toString('base64');
for(const key of [...Object.keys(boxes),'focus-chart','plain-chart','diff-chart']){
  assets[key]=url(read(dir+key+'.png'));
}
for(const key of ['figure','accepted'])assets[key]=url(read(dir+key+'.svg'),'svg+xml');
session.trace[1].fields.svg.forEach((f,i)=>{
  assets['item'+i]=url(read('dist/scene/figures/'+f.replace('.svg','-render.png')));
});
const api=pdfTools(m,{}),doc=m.Document.openDocument('examples/TideLab.pdf'),page=doc.loadPage(0);
const image=api.render(page,{x0:0,y0:0},{l:0,t:0,r:640,b:800},1.5);
assets.page=url(Buffer.from(imageTools(m).pngBytes(image)));
page.destroy();doc.destroy();
const film=[
  ['hero',3.4],['open',3.2],['save',3.6],['inspect',3.2],['difference',3.4],
  ['mix',3.5],['trace',3.7],['gallery',3.8],['look',3.8],['read',4.0],
  ['export',3.6],['gap',3.6],
  ['task',4.4],['cli0',4.0],['cli1',4.0],['cli2',5.1],['cli3',4.1],['answer',5.3]
];
const small=[['hero',2.4],['open',1.9],['save',2.0],['difference',1.7],['gallery',2.4],['look',1.8],['read',2.2],['export',1.9],['gap',2.5]];
const agent=[['task',3],['cli0',2.6],['cli1',2.6],['cli2',3.6],['cli3',2.7],['answer',4]];
const still=new Set(['gallery','gap','read','difference','task','answer']);
const framesFor=(id)=>still.has(id)?1:13;
const file=(id,i)=>id+'-'+String(i).padStart(2,'0')+'.png';
const posters=process.argv.includes('--posters');
if(!process.argv.includes('--encode-only')){
  const browser=await chromium.launch(process.env.CHANNEL==='bundled'?{}:{channel:process.env.CHANNEL||'chrome'});
  try{
    const tab=await browser.newPage({offline:true});
    await tab.addScriptTag({path:resolve('scripts/showcase/stage.js')});
    await tab.evaluate(data=>setup(data),{assets,session,boxes});
    for(const [id] of film){
      const n=framesFor(id);
      for(let i=posters?n-1:0;i<n;i++){
        const data=await tab.evaluate(args=>paint(args),[id,n>1?i/(n-1):1]);
        write(stage+file(id,i),Buffer.from(data,'base64'));
      }
      copyFileSync(stage+file(id,n-1),dir+id+'-shot.png');
    }
  }finally{await browser.close()}
}
if(posters)process.exit(0);
function ff(...args){
  const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
  if(r.status!==0)throw Error('ffmpeg failed')
}
function timeline(shots,name){
  const lines=['ffconcat version 1.0'];
  let last;
  for(const [id,len] of shots){
    const n=framesFor(id);
    const tick=.08;
    const move=(n-1)*tick;
    const hold=Math.max(0,len-move);
    const before=id.startsWith('cli')||id==='hero'?0:Math.max(0,hold-.23);
    for(let i=0;i<n;i++){
      last=file(id,i);
      lines.push('file '+last,'duration '+(n===1?len:i===0?before+tick:i===n-1?hold-before:tick).toFixed(3));
    }
  }
  lines.push('file '+last);
  const path=stage+name+'.ffconcat';
  write(path,lines.join('\n')+'\n');
  return path;
}
const duration=shots=>shots.reduce((sum,shot)=>sum+shot[1],0).toFixed(3);
const movie=timeline(film,'movie');
ff('-f','concat','-safe','0','-i',movie,'-vf','fps=25,format=yuv420p','-c:v','libx264','-preset','medium','-crf','15','-movflags','+faststart','-t',duration(film),'-an','dist/PlotWeave-demo.mp4');
for(const [shots,name] of [[small,'studio'],[agent,'agent']]){
  const source=timeline(shots,name);
  const filter='fps=12.5,scale=960:-1:flags=lanczos';
  const input=['-f','concat','-safe','0','-i',source];
  ff(...input,'-vf',filter+',palettegen=stats_mode=full:reserve_transparent=1','-frames:v','1','-update','1',dir+name+'-palette.png');
  ff(...input,'-i',dir+name+'-palette.png','-lavfi','[0:v]'+filter+'[s];[s][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-t',duration(shots),'-loop','0',dir+name+'.gif');
  const out='docs/images/'+name+'.gif';
  const opt=spawnSync('gifsicle',['-O3',dir+name+'.gif','-o',out]);
  if(opt.status!==0)copyFileSync(dir+name+'.gif',out);
  console.log(out,read(out).length,'bytes');
}
console.log('Movie target duration',duration(film));
