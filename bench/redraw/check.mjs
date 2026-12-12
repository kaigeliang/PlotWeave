// Browser-check every comparison pair. Run after compare.mjs.
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch(process.env.CHANNEL==='bundled'?{}:{channel:process.env.CHANNEL||'chrome'});
const p=await browser.newPage({offline:true});
const problems=[];
p.on('pageerror',e=>problems.push(e.message));
p.on('request',r=>{if(/^https?:/.test(r.url()))problems.push('network')});
try{
  await p.goto(pathToFileURL(resolve('dist/Accuracy.html')).href);
  for(const n of [1,2,3,4,5,6]){
    await p.selectOption('#sample',String(n));
    for(const mode of ['native','guess','diff','pair']){
      await p.click('[data-mode='+mode+']');
      assert(await p.evaluate(async()=>{
        const images=Array.from(document.images);
        await Promise.all(images.map(i=>i.decode()));
        return images.every(i=>i.naturalWidth===1200)&&images[0].src!==images[1].src
      }))
    }
  }
  await p.locator('#split').focus();await p.keyboard.press('Home');
  assert.match(await p.locator('#position').innerText(),/右侧 100%/);
  await p.click('#stage',{position:{x:200,y:100}});
  const x=Number(await p.inputValue('#split'));
  assert(x>0&&x<100);
  assert.equal(await p.locator('#pixelsOnly').innerText(),'0 / 145');
  await p.click('[data-case="1"]');
  assert.equal(await p.locator('#pixelsOnly').innerText(),'145 / 145');
  assert.equal(await p.locator('#dual').innerText(),'0 / 145');
  await p.click('[data-mode=diff]');
  assert(await p.isVisible('#gain'));
  const boosted=await p.locator('#stage').screenshot();
  await p.uncheck('#enhanceDiff');
  assert.notDeepEqual(await p.locator('#stage').screenshot(),boosted);
  await p.check('#enhanceDiff');
  await p.locator('#split').focus();await p.keyboard.press('End');
  await p.keyboard.press('ArrowLeft');
  assert.equal(await p.inputValue('#split'),'99');
  await p.click('#stage');
  for(const width of [1280,768,390,320]){
    await p.setViewportSize({width,height:880});
    await p.evaluate(async()=>{
      window.scrollTo(0,0);
      await document.fonts.ready;
      await Promise.all(Array.from(document.images,i=>i.decode()));
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    });
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for(const selector of ['main','header','h1','#stage','#example','footer']){
      assert.equal(await p.locator(selector).count(),1);
    }
    assert.deepEqual(await p.evaluate(()=>['header','#stage','#summary','#example','footer'].map(s=>document.querySelector(s).getBoundingClientRect().y).every((y,i,ys)=>i===0||y>ys[i-1])),true);
    if(width===1280||width===390)await p.screenshot({path:'dist/compare-'+width+'.png',fullPage:true})
  }
  assert.deepEqual(problems,[]);
  console.log('32 images, 24 pairs, both interference cases, pointer, keyboard and four widths passed.');
}finally{await browser.close()}
