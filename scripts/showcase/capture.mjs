// Capture real public UI states from the built, disconnected studio.
// No application internals or fixture-specific hooks are used.
import {chromium} from 'playwright';
import {mkdirSync, readFileSync as read, writeFileSync as write} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';

const dir='dist/walk/';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch(process.env.CHANNEL==='bundled'?{}:{channel:process.env.CHANNEL||'chrome'});
const page=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1440,height:1040}});
const selectors={pdf:'#page',pick:'#list button:nth-child(1)',svg:'#svgTab',audit:'#auditTab',layers:'#method',bitmap:'#list button:nth-child(2)',compare:'[data-view=diff]',output:'[data-view=output]',source:'[data-view=source]',save:'#saveSvg',batch:'#batch',plain:'#plain',chart:'#chart',strip:'#stripe',curve:'#curve',bundle:'#bundle',csv:'#csv',roi:'#numbers'};
const boxes={}, errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Network access')});
const idle=()=>page.waitForFunction(()=>document.querySelector('#busy').hidden);
const click=async key=>{await page.locator(selectors[key]).click();await idle()};
async function snap(name){
  await idle();
  await page.mouse.move(5,5);
  await page.waitForFunction(()=>document.fonts.status==='loaded');
  await page.evaluate(()=>window.scrollTo(0,0));
  boxes[name]={};
  for(const [key,selector] of Object.entries(selectors)){
    const b=await page.locator(selector).boundingBox();
    if(b)boxes[name][key]=[b.x,b.y,b.width,b.height];
  }
  await page.screenshot({path:dir+name+'.png',animations:'disabled'});
  const bytes=await page.locator('#chart').evaluate(c=>c.toDataURL().split(',')[1]);
  write(dir+name+'-chart.png',Buffer.from(bytes,'base64'));
}
async function exportFile(key,name){
  const [download]=await Promise.all([page.waitForEvent('download'),click(key)]);
  await download.saveAs(dir+name);
  return read(dir+name)
}
try{
  await page.goto(pathToFileURL(resolve('dist/PlotWeave.html')).href);
  await page.waitForSelector('#score b');
  await page.setInputFiles('#file','examples/TideLab.pdf');
  await idle();
  await page.waitForSelector('#score b');
  await snap('focus');
  assert.equal(await page.locator('#score b').innerText(),'91.3%');
  assert((await page.locator('#numbers').innerText()).includes('6.49597'));
  await click('plain');await snap('plain');
  await click('svg');await page.waitForSelector('#metrics b');await snap('native');
  await click('source');await snap('source');
  await click('compare');await snap('diff');
  await click('output');
  const original=await exportFile('save','figure.svg');
  assert(original.toString().includes('stroke="#205cde"'));
  await click('bitmap');await snap('mixed');
  assert((await page.locator('#structure').innerText()).includes('位图'));
  await page.selectOption('#method','layers');await idle();await snap('layers');
  const layers=await exportFile('save','layers.svg');
  assert(!layers.toString().includes('<image'));
  await click('pick');await click('audit');
  if(await page.isChecked('#plain'))await click('plain');
  await snap('readout');
  const c=await page.locator('#chart').boundingBox();
  await page.mouse.click(c.x+674.5*c.width/1062,c.y+122*c.height/466);
  await page.locator('#chart').focus();
  for(let i=0;i<4;i++){
    const x=+await page.locator('#numbers b').first().innerText();
    if(x===7.5)break;
    await page.keyboard.press(x<7.5?'ArrowRight':'ArrowLeft');
  }
  const confirmed=await page.locator('#numbers').innerText();
  assert(confirmed.includes('7.5')&&confirmed.includes('74.7168')&&confirmed.includes('74.6394'),confirmed);
  await snap('supported');
  const curve=await exportFile('curve','accepted.svg');
  assert.equal(curve.toString().match(/<path /g).length,2);
  const csv=await exportFile('csv','samples.csv');
  assert(csv.toString().includes('6.495967741935484,,path_only'));
  const zip=unzipSync(await exportFile('bundle','review.zip'));
  assert.deepEqual(Buffer.from(zip['accepted.svg']),curve);
  assert.deepEqual(Buffer.from(zip['samples.csv']),csv);
  assert.deepEqual(read('dist/meeting/blue/samples.csv'),csv);
  const files=unzipSync(await exportFile('batch','figures.zip'));
  assert.equal(Object.keys(files).filter(f=>f.endsWith('.svg')).length,5);
  assert.deepEqual(errors,[]);
  write(dir+'boxes.json',JSON.stringify(boxes));
  console.log('Captured '+Object.keys(boxes).length+' studio states, downloads and matching CLI samples. No network.');
}finally{await browser.close()}
