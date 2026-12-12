// Turn the pinned test outputs into a self-contained offline comparator.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import assert from 'node:assert/strict';
const dir='dist/redraw/';
const results=JSON.parse(read(dir+'results.json'));
assert.deepEqual(results,JSON.parse(read('bench/results/redraw.json')));
const names=Object.keys(results.charts).flatMap((_,i)=>['view-'+(i+1),...['guess','native'].flatMap(k=>['render','diff'].map(m=>k+'-'+(i+1)+'-'+m))]);
const images={};
for(const name of [...names,'view-7','view-8']){
  const raw=read(dir+name+'.png');
  assert.equal(raw.readUInt32BE(16),1200);
  assert.equal(raw.readUInt32BE(20),600);
  images[name]='data:image/png;base64,'+raw.toString('base64');
}
write('dist/Accuracy.html',read('bench/redraw/compare.html','utf8').replace('/*BUNDLE*/',
  ()=>JSON.stringify({results,images}).replaceAll('<','\\u003c')));
console.log('Offline comparison ready.',Object.keys(images).length,'rasters.');
