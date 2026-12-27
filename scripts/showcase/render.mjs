import core from '../../dist/engine.cjs';
// Render the walkthrough from actual application screenshots and CLI output.
import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import m from '../../dist/runtime.mjs';
import {imageTools} from '../pixels.mjs';
import {pdfTools} from '../../web/pdf.mjs';

const dir='dist/walk/',stage=dir+'story/';
mkdirSync(stage,{recursive:true});mkdirSync('docs/images',{recursive:true});
const json=f=>JSON.parse(read(f));
const boxes=json(dir+'boxes.json'),session=json('dist/meeting/trace.json');
assert.deepEqual(session,json('examples/trace.json'));
const assets={};
const url=(b,t='png')=>'data:image/'+t+';base64,'+b.toString('base64');
for(const key of [...Object.keys(boxes),'focus-chart','plain-chart','supported-chart','presentation']){
  assets[key]=url(read(dir+key+'.png'));
}
for(const key of ['figure','accepted'])assets[key]=url(read(dir+key+'.svg'),'svg+xml');
session.trace[1].fields.svg.forEach((f,i)=>{
  assets['item'+i]=url(read('dist/meeting/figures/'+f.replace('.svg','-render.png')));
});
const api=pdfTools(m,core),doc=m.Document.openDocument('examples/TideLab.pdf'),page=doc.loadPage(0);
const image=api.render(page,{x0:0,y0:0},{l:0,t:0,r:640,b:800},1.5);
assets.page=url(Buffer.from(imageTools(m,core).pngBytes(image)));
page.destroy();doc.destroy();
const story=json('scripts/showcase/story.json');
const geometry=json('dist/meeting/blue/audit.json').path.segs;
assert(geometry.every(s=>s.length===4));
assets.figureHi=url(Buffer.from(read(dir+'figure.svg','utf8').replace('width="531" height="233"','width="2124" height="932"')),'svg+xml');
const tempo=1.09;
const film=json(dir+'narration/timing.json').map(([id,frames])=>[id,frames/25/tempo]);
const stamp=ms=>new Date(Math.round(ms)).toISOString().slice(11,23).replace('.',',');
let time=0;
write('dist/PlotWeave-demo.zh.srt',film.map(([id,len],i)=>{
  const start=time;time+=len*1000;
  return [i+1,stamp(start)+' --> '+stamp(time-60),story[i][2],''].join('\n');
}).join('\n'));
assert.deepEqual(film.map(r=>r[0]),story.map(r=>r[0]));
const small=[['question',3.2],['delegate',2.9],['gallery',2.1],['geometry',2.75],['cover',2.65],['audit',2.5],['gap',2.4],['supported',2.9],['decision',3.1],['report',3.5]];
const agent=[['cliTask',3.5],['cli0',2.8],['cli1',2.8],['cli2',3.4],['cli3',3.6],['cliEnd',3.4]];
const still=new Set(['gap','geometry','outro','reveal']);
const framesFor=(id)=>still.has(id)?1:['cover','vector','delegate','cliTask','handoff'].includes(id)?27:15;
const file=(id,i)=>id+'-'+String(i).padStart(2,'0')+'.png';
const posters=process.argv.includes('--posters');
if(!process.argv.includes('--encode-only')){
  const browser=await chromium.launch(process.env.CHANNEL==='bundled'?{}:{channel:process.env.CHANNEL||'chrome'});
  try{
    const tab=await browser.newPage({offline:true});
    await tab.addScriptTag({path:resolve('scripts/showcase/stage.js')});
    await tab.evaluate(data=>setup(data),{assets,session,boxes,story,geometry});
    for(const [id] of [...film,...agent]){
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
    const tick=name==='movie'?.08:.04;
    const move=(n-1)*tick;
    const hold=Math.max(0,len-move);
    const before=id.startsWith('cli')||['report','delegate','brief','handoff'].includes(id)?0:Math.max(0,hold*(id==='audit'?.33:.22));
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
ff('-f','concat','-safe','0','-i',movie,'-i',dir+'narration/story.wav','-vf','fps=25,format=yuv420p','-c:v','libx264','-preset','medium','-crf','15','-movflags','+faststart','-t',duration(film),'-af','atempo='+tempo+',loudnorm=I=-16:TP=-1.5:LRA=9,apad','-ar','48000','-c:a','aac','-b:a','128k','dist/PlotWeave-demo.mp4');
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
