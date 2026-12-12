// Build the *specific* TideLab lab-meeting slide using real verified outputs.
// Requires devDependencies. The installed CLI itself does not require PPTX tools.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {zipSync,unzipSync} from 'fflate';
import PptxGenJS from 'pptxgenjs';

const dir=resolve(process.argv[2]||'dist/meeting');
const file=name=>join(dir,name);
assert.deepEqual(read(file('TideLab.pdf')),read('examples/TideLab.pdf'));
const trace=JSON.parse(read(file('trace.json')));
const {query:clear,...proof}=trace.trace[3].fields;
const covered=trace.trace[2].fields.query;
assert(covered.status==='unsupported'&&covered.samples.every(s=>s.status==='path_only'));
assert(clear.status==='exact'&&clear.value>70&&clear.samples[0].visible>70);
assert(Object.values(proof).every(Boolean));
for(const q of [covered,clear]){
  const verified=JSON.parse(execFileSync(process.execPath,[resolve('dist/plotweave/scripts/plotweave.mjs'),
    'verify',file('blue/review.zip'),'--source',file('TideLab.pdf'),'--at',String(q.requested)]));
  assert.equal(verified.status,'verified');assert.deepEqual(verified.query,q);
}
const chart=read(file('figures/p1-f1.svg'));
const fallback=read(file('figures/p1-f1-render.png'));
const presentation=new PptxGenJS();
presentation.layout='LAYOUT_WIDE';
presentation.author='PlotWeave';
presentation.subject='TideLab / Figure 1 / Synthetic lab meeting';
presentation.title='海上站在两个时刻的读数';
presentation.company='PlotWeave';
const font='PingFang SC';
presentation.theme={headFontFace:font,bodyFontFace:font,lang:'zh-CN'};
const slide=presentation.addSlide();
slide.background={color:'FFFFFF'};
const ink='102D39',stone='47636E',teal='037866',neutral='465360';
function txt(name,value,x,y,w,h,size,fill=ink,bold=false,face=font,align='left'){
  slide.addText(value,{objectName:name,x,y,w,h,charSpacing:0,margin:0,fontFace:face,
    fontSize:size,color:fill,bold,align,valign:'middle',paraSpaceBefore:0,paraSpaceAfter:0,
    breakLine:false,lang:'zh-CN',wrap:false});
}
txt('Context','潮汐观测组会    /    海上站传感器响应',.55,.39,8,.34,15,teal,true);
txt('Data source','TideLab    /    合成案例',9.35,.39,3.39,.34,14,stone,false,font,'right');
txt('Claim','7.5 小时处读数超过 70，6.5 小时处无法确认',.52,.89,12.45,.7,37,ink,true);
txt('Axes','横轴为时间（小时），纵轴为响应值（0–100）。蓝线代表海上站，橙线代表近岸站。',.57,1.78,12.0,.38,16,stone);
const ox=.54,oy=2.52,w=8.35,h=w*233/531;
slide.addImage({objectName:'Figure 1 · source SVG',altText:'原图中蓝线在 6 到 7 小时之间被 N/A 白块遮挡，7.5 小时读数高于 70。',data:'data:image/svg+xml;base64,'+chart.toString('base64'),x:ox,y:oy,w,h});
const x=px=>ox+px*w/1062;
const y=px=>oy+px*h/466;
const px=(u)=>54+992*u/12;
const ring=(name,x0,y0,r,c)=>slide.addShape(presentation.ShapeType.ellipse,{objectName:name,x:x0-r,y:y0-r,w:r*2,h:r*2,fill:{color:'FFFFFF',transparency:100},line:{color:c,width:1.8}});
ring('Hidden annotation',x(px(covered.requested)),y(132),.225,neutral);
ring('Confirmed point',x(px(clear.requested)),y(clear.samples[0].path_y),.13,teal);
txt('Hidden hour','6.5 小时',9.29,2.51,3.31,.33,17,neutral,true);
txt('Hidden outcome','无法确认',9.27,2.93,3.47,.6,30,ink,true);
txt('Hidden explanation','注释遮住蓝线，读数留空。',9.29,3.62,3.65,.4,14,stone);
txt('Supported hour','7.5 小时',9.29,4.37,3.31,.33,17,teal,true);
txt('Supported value','约 '+clear.value.toFixed(1),9.27,4.76,3.47,.62,32,ink,true);
txt('Geometry reading','按曲线路径读出 '+clear.value.toFixed(2),9.29,5.48,3.48,.36,14,stone);
txt('Pixel reading','按可见像素估读 '+clear.samples[0].visible.toFixed(2),9.29,5.86,3.48,.36,14,stone);
txt('Source footer','图源  TideLab.pdf  第 1 页图 1     /     圆圈为组会标注。数值来自图形，原始测量数据未提供。',.57,6.68,12.2,.36,13,stone);
slide.addNotes('问题是第 6.5 和 7.5 小时是否都超过 70。文件只提供绘制结果。6.5 小时的两侧采样点均为 path_only，不从被遮挡的几何推断。7.5 小时的读数有可见支持。' +
  '复核时运行 plotweave verify blue/review.zip --source TideLab.pdf --at 7.5，再把末尾换成 6.5。');
const data=await presentation.write({outputType:'nodebuffer'});
const parts=unzipSync(new Uint8Array(data));
const asset=suffix=>Object.keys(parts).find(k=>k.startsWith('ppt/media/')&&k.endsWith(suffix));
assert(asset('.png')&&asset('.svg'));
assert.deepEqual(Buffer.from(parts[asset('.svg')]),chart);
// PptxGenJS does not rasterize SVG under Node. Populate the Office fallback
// from the CLI's independent render for readers that lack SVG support.
parts[asset('.png')]=fallback;
write(file('TideLab.pptx'),zipSync(parts,{level:8}));
console.log('Written one editable slide. Original SVG and checked PNG preview embedded.');
