// Black-box tests for the public, offline artifact. No test hooks in the app.
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync as read,writeFileSync as write,mkdirSync,mkdtempSync} from 'node:fs';
import {unzipSync,zipSync} from 'fflate';
import assert from 'node:assert/strict';
const dir='dist/checks/';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({...(process.env.CHANNEL==='bundled'?{}:{channel:process.env.CHANNEL||'chrome'}),headless:true});
const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1440,height:940}});
const errors=[],network=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
p.setDefaultTimeout(20000);
const ready=()=>p.waitForFunction(()=>document.querySelector('#busy').hidden);
async function click(id){await p.click(id);await ready()}
async function get(id,name){
  const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);
  await d.saveAs(dir+name);return read(dir+name);
}
const val=id=>p.inputValue('#'+id);
async function load(id,path){
  await p.setInputFiles(id,path);await ready();
}
async function drag(id,x,y,u,v){
  const a=await p.locator(id).boundingBox();
  await p.mouse.move(a.x+a.width*x,a.y+a.height*y);await p.mouse.down();
  await p.mouse.move(a.x+a.width*u,a.y+a.height*v,{steps:5});
  await p.mouse.up();await ready()
}
try{
  await p.goto(pathToFileURL(resolve('dist/PlotWeave.html')).href);
  await p.waitForSelector('#score b');await ready();
  assert.equal(await p.locator('#score b').innerText(),'91.3%');
  assert.equal(await p.locator('#list button').count(),3);
  assert.equal(await val('x1'),'12');
  await p.screenshot({path:dir+'studio.png',fullPage:true});
  const csv=await get('#csv','trace.csv');
  assert.equal(csv.toString().trim().split('\n').length,994);
  assert.equal(csv.toString().match(/,path_only,/g).length,86);
  const layer=await get('#curve','accepted.svg');
  assert.equal(layer.toString().match(/<path /g).length,2);
  const review=unzipSync(await get('#bundle','review.zip'));
  assert.equal(Buffer.from(review['samples.csv']).toString(),csv.toString());
  assert.deepEqual(Buffer.from(review['accepted.svg']),layer);
  write(dir+'figure.png',review['figure.png']);
  await click('[data-tool=point]');await p.click('#chart',{position:{x:160,y:95}});
  assert((await p.locator('#score').innerText()).includes('906'));
  await click('#undo');assert.equal(await p.locator('#score b').innerText(),'91.3%');
  await click('[data-tool=mask]');await drag('#chart',.25,.1,.35,.93);
  assert.notEqual(await p.locator('#score b').innerText(),'91.3%');await click('#undo');
  await click('#svgTab');await p.waitForSelector('#metrics b');
  await p.screenshot({path:dir+'svg.png',fullPage:true});
  const svg=(await get('#saveSvg','figure.svg')).toString();
  assert(svg.includes('stroke="#205cde"')&&!svg.includes('<image'));
  await click('[data-view=diff]');
  await p.screenshot({path:dir+'difference.png',fullPage:true});
  const verify=unzipSync(await get('#saveCheck','svg-check.zip'));
  assert.equal(Object.keys(verify).length,5);
  assert(JSON.parse(Buffer.from(verify['check.json'])).metrics.mae<4);
  await click('#list button:nth-child(2)');
  assert((await p.locator('#structure').innerText()).includes('位图'));
  await p.selectOption('#method','layers');await ready();
  const traced=(await get('#saveSvg','layered.svg')).toString();
  assert(traced.includes('<path')&&!traced.includes('<image'));
  await click('#next');assert(await p.isChecked('#log_y'));assert.equal(await val('y1'),'1000');
  await click('#list button:nth-child(2)');await p.selectOption('#method','mono');await ready();
  const mono=(await get('#saveSvg','mono.svg')).toString();
  assert(mono.includes('<path')&&!mono.includes('<image'));
  const batch=unzipSync(await get('#batch','all.zip'));
  assert.equal(Object.keys(batch).length,6);
  assert.deepEqual(JSON.parse(Buffer.from(batch['manifest.json'])).errors,[]);
  await click('#prev');await click('#auditTab');
  await load('#auditFile',dir+'review.zip');
  assert((await p.locator('#toast').innerText()).includes('一致'));
  assert.deepEqual(await get('#csv','restored.csv'),csv);
  const out=mkdtempSync(resolve(tmpdir(),'plotweave-cross-'))+'/handoff';
  const cmd=resolve('dist/plotweave/scripts/plotweave.mjs');
  execFileSync(process.execPath,[cmd,'audit','examples/TideLab.pdf','--page','1','--figure','1','--path','21','--out',out]);
  await load('#file',out+'/review.zip');
  assert((await p.locator('#toast').innerText()).includes('一致'));
  assert((await p.locator('#name').innerText()).includes('TideLab.pdf'));
  await click('[data-tool=point]');await p.click('#chart',{position:{x:160,y:95}});
  const edited=unzipSync(await get('#bundle','handed-back.zip'));
  assert.equal(JSON.parse(Buffer.from(edited['audit.json'])).settings.anchors.length,1);
  await load('#file',dir+'figure.png');
  assert(await p.isDisabled('#batch'));
  await click('[data-tool=frame]');await drag('#chart',.1,.1,.9,.9);
  assert(Number(await val('left'))>0);
  await click('#undo');assert.equal(await val('left'),'0');
  await load('#file','examples/TideLab.pdf');
  await drag('#page',.05,.19,.94,.49);
  assert.equal(await p.locator('#list button').count(),4);
  await click('#next');await click('#prev');
  assert.equal(await p.locator('#list button').count(),4);
  await click('#demo');
  for(const width of [1440,1024,820,390]){
    await p.setViewportSize({width,height:920});
    const over=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
    assert(over<=1,'overflow '+width+': '+over);
    if(width===390)await p.screenshot({path:dir+'mobile.png',fullPage:true});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS: offline workflow, path and bitmap SVG, metrics, log axes, crop, correction, CLI review handoff and ZIP replay, 4 widths, 0 network requests');
}finally{
  if(errors.length)console.log(errors.slice(0,3));await browser.close();
}
