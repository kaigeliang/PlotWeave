// PDF adapter. All layout merging and signal processing live in MoonBit.
export function pdfTools(m, core) {
  const unit=[0,0,1,1];
  const xy=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
  const bounds=(im,ctm)=>m.Rect.transform(unit,ctm);
  function mark(rect,kind=0) {
    const [l,t,r,b]=rect;
    return {l,t,r,b,kind};
  }
  function rgb(cs,channels) {
    const v=channels.map(x=>Math.min(255,Math.max(0,Math.round(255*x))));
    if (v.length===1) return v[0]*65793;
    if (v.length===3 && cs.getType()==='RGB') return v[0]*65536+v[1]*256+v[2];
    return null;
  }
  // Callback wrappers hold retained WASM objects. None escape the callback.
  function deviceFor(callbacks) {
    return new m.Device(Object.fromEntries(Object.entries(callbacks).map(([name,fn])=>[name,(...args)=>{
      try {return fn(...args)} finally {for(const arg of args)arg?.destroy?.()}
    }])));
  }
  // Only the display and export surface is snapped outwards. Detector
  // scoring and user-requested crops stay in their original coordinates.
  function align(rect,w,h){
    return {...rect,l:Math.floor(rect.l),t:Math.floor(rect.t),r:Math.min(w,Math.ceil(rect.r)),b:Math.min(h,Math.ceil(rect.b))}
  }
  function viewSize(r) {
    const cap=Math.min(4,1540/Math.max(r.r-r.l,r.b-r.t));
    const scale=cap>=2?Math.floor(cap):cap;
    return {w:Math.ceil((r.r-r.l)*scale),h:Math.ceil((r.b-r.t)*scale),scale}
  }
  function inspect(page) {
    const [x0,y0,x1,y1]=page.getBounds(), w=x1-x0,h=y1-y0;
    if (!(w>1 && h>1 && w<=100000 && h<=100000)) throw Error('页面尺寸超限');
    const shift=[1,0,0,1,-x0,-y0];
    const marks=[],paths=[],captions=[],lines=[],rules=[];
    let remaining=350000, serial=0;
    const clips=[[0,0,w,h]];
    function clipped([l,t,r,b]){
      const [x,y,u,v]=clips.at(-1);
      return [Math.max(x,l),Math.max(y,t),Math.min(r,u),Math.min(b,v)];
    }
    const add=(rect,kind)=>{
      const box=kind<2?clipped(rect):rect;
      if(marks.length<100001&&box[0]<=box[2]&&box[1]<=box[3])marks.push(mark(box,kind))
    };
    const device=deviceFor({
      clipPath(p,odd,t){clips.push(clipped(p.getBounds(null,t)))},
      clipStrokePath(p,s,t){clips.push(clipped(p.getBounds(s,t)))},
      clipText(o,t){clips.push(clipped(o.getBounds(null,t)))},
      clipStrokeText(o,s,t){clips.push(clipped(o.getBounds(s,t)))},
      clipImageMask(im,t){clips.push(clipped(bounds(im,t)))},
      beginMask(area){clips.push(clipped(area))},
      popClip(){if(clips.length>1)clips.pop()},
      fillPath(p,odd,t,cs,col,alpha) {
        if(alpha>0 && rgb(cs,col)!==0xffffff) add(p.getBounds(null,t),0);
      },
      strokePath(p,stroke,t,cs,col,alpha) {
        const id=++serial, box=p.getBounds(null,t), color=rgb(cs,col);
        const [l,top,r,b]=box;
        if(alpha<=0 || color===0xffffff)return;
        add([l-.35,top-.35,r+.35,b+.35],0);
        if((r-l<.25 || b-top<.25) && rules.length<40000)rules.push(box);
        if(color===null || r-l<12 || (b-top<.2 && color===0) || remaining<=0 || paths.length>=1500)return;
        const segs=[];
        let last,first,overflow=false;
        const push=arr=>{if(remaining-- >0 && segs.length<100000)segs.push(arr);else overflow=true};
        p.walk({
          moveTo(x,y){last=first=xy(t,x,y)},
          lineTo(x,y){const pt=xy(t,x,y);if(last)push([...last,...pt]);last=pt},
          curveTo(a,b,c,d,x,y){const pt=xy(t,x,y);if(last)push([...last,...xy(t,a,b),...xy(t,c,d),...pt]);last=pt},
          closePath(){if(first&&last)push([...last,...first]);last=first}
        });
        if(!overflow && segs.length)paths.push({id,box,color,segs,dashed:!!stroke.getDashes()?.length});
      },
      fillImage(im,t){add(bounds(im,t),1)},
      fillImageMask(im,t){add(bounds(im,t),1)},
      fillShade(sh,t){add(m.Rect.transform(sh.getBounds(),t),1)}
    });
    try {page.runPageContents(device,shift);device.close()} finally {device.destroy()}
    const text=page.toStructuredText('preserve-images');
    try {
      const labels=[];
      let span=[];
      text.walk({
        beginLine(){span=[]},
        onChar(ch,origin,font,size){span.push([ch,origin[1],size]);font.destroy()},
        endLine(){
          let i=span.findIndex(([,y,s])=>s<span[0][2]*.89 && y<span[0][1]-.5);
          const value=span.map(c=>c[0]).join('').trim().replaceAll('−','-');
          labels.push(i===2 && /^10-?\d+$/.test(value)?String(10**Number(value.slice(2))):value);
        }
      });
      let n=0;
      for(const block of JSON.parse(text.asJSON()).blocks)for(const line of block.lines||[]) {
        const {x,y,w:width,h:height}=line.bbox;
        const title=labels[n++]||(line.text||'').trim();
        const caption=/^(fig(?:ure)?\.?|table|图|表)\s*[\d一二三四五六七八九十]/i.test(title);
        const rect=[x-x0,y-y0,x+width-x0,y+height-y0];
        add(rect,caption?(/^(table|表)/i.test(title)?4:3):2);
        if(caption)captions.push({...mark(rect,3),title});
        lines.push({...mark(rect,2),title});
      }
    } finally {text.destroy()}
    const found=JSON.parse(core.detect(JSON.stringify(marks),w,h));
    const regions=Array.isArray(found)?found.map(r=>align(r,w,h)):[];
    for(const region of regions) {
      const candidate=captions.filter(c=>c.l<region.r && c.l>=region.l-38 && ((c.t>=region.b-6 && c.t<=region.b+44)||(/^(table|表)/i.test(c.title)&&c.b>=region.t-45&&c.b<=region.t+7)))
        .sort((a,b)=>a.t-b.t)[0];
      if(candidate)region.title=candidate.title.slice(0,110);
    }
    regions.sort((a,b)=>Math.abs(a.t-b.t)<14?a.l-b.l:a.t-b.t);
    return {w,h,x0,y0,regions,paths,lines,rules,marks,notice:found.error||((remaining<=0||paths.length===1500)?'路径数量超限，仅列出部分可选曲线':'')};
  }

  function render(page,meta,rect,scale) {
    const {l,t,r,b}=rect;
    const w=Math.ceil((r-l)*scale),h=Math.ceil((b-t)*scale);
    if(w<1||h<1||w*h>12000000||w>8192||h>8192)throw Error('渲染尺寸超限');
    const pix=new m.Pixmap(m.ColorSpace.DeviceRGB,[0,0,w,h],false);
    const dev=new m.DrawDevice(m.Matrix.identity,pix);
    try {
      pix.clear(255);
      page.runPageContents(dev,[scale,0,0,scale,-(meta.x0+l)*scale,-(meta.y0+t)*scale]);
      dev.close();
      const src=pix.getPixels(),data=new Uint8ClampedArray(w*h*4);
      for(let i=0,j=0;i<data.length;i+=4,j+=3) {
        data[i]=src[j];data[i+1]=src[j+1];data[i+2]=src[j+2];data[i+3]=255;
      }
      return {data,w,h,scale};
    } finally {dev.destroy();pix.destroy()}
  }

  // A viewBox alone does not remove off-page objects. Filter painting
  // operations before they enter the SVG writer, forwarding the clip stack.
  function exportSVG(page,meta,rect) {
    const {l,t,r,b}=rect, w=r-l,h=b-t;
    const out=new m.Buffer(),writer=new m.DocumentWriter(out,'svg','text=path');
    const sink=writer.beginPage([0,0,w,h]);
    const stats={images:0,converted:0,paths:0,texts:0,shades:0,skipped:0,partialImages:0,partialText:0};
    const callbacks={};
    for(const name of ['clipPath','clipStrokePath','clipText','clipStrokeText','clipImageMask','popClip',
        'beginMask','endMask','beginGroup','endGroup','beginTile','endTile','beginLayer','endLayer']) {
      callbacks[name]=(...args)=>sink[name](...args);
    }
    function keep([x,y,u,v],kind,pad=0) {
      if(x>w+pad||y>h+pad||u< -pad||v< -pad){stats.skipped++;return false}
      if(x< -1||y< -1||u>w+1||v>h+1){
        if(kind==='images')stats.partialImages++;
        if(kind==='texts')stats.partialText++;
      }
      stats[kind]++;
      return true;
    }
    for(const name of ['fillPath','strokePath','fillText','strokeText','fillImage','fillImageMask','fillShade']){
      callbacks[name]=(...args)=>{
        const [obj,second,third]=args;
        const stroke=name.startsWith('stroke')?second:null;
        let ok;
        if(name.includes('Image'))ok=keep(bounds(obj,second),'images');
        else if(name==='fillShade')ok=keep(m.Rect.transform(obj.getBounds(),second),'shades');
        else if(name.includes('Text'))ok=keep(obj.getBounds(stroke,stroke?third:second),'texts');
        else ok=keep(obj.getBounds(stroke,third),'paths',0.25);
        if(!ok)return;
        // A PDF ICC profile does not always travel inside its JPEG. For
        // bounded, unmasked images, convert samples to the preview RGB space.
        if(name==='fillImage' && obj.getWidth()*obj.getHeight()<=12000000) {
          const cs=obj.getColorSpace(),mask=obj.getMask();
          const convert=!mask && (cs?.getName().startsWith('ICCBased') || cs?.getType()==='CMYK');
          cs?.destroy();mask?.destroy();
          if(convert) {
            const pix=obj.toPixmap();
            let converted,image;
            try {
              converted=pix.convertToColorSpace(m.ColorSpace.DeviceRGB);
              image=new m.Image(converted);
              sink.fillImage(image,second,third);
              stats.converted++;
            }finally{image?.destroy();converted?.destroy();pix.destroy()}
            return;
          }
        }
        sink[name](...args);
      };
    }
    const device=deviceFor(callbacks);
    try {
      page.runPageContents(device,[1,0,0,1,-l-meta.x0,-t-meta.y0]);
      device.close();
      writer.endPage();
      writer.close();
      const svg=out.asString();
      if(!svg.includes('<svg') || !svg.includes('</svg>'))throw Error('没有生成完整的 SVG');
      return {svg,stats};
    } finally {device.destroy();sink.destroy();writer.destroy();out.destroy()}
  }
  function selection(meta,rect,view){
    const {scale,w,h}=view;
    const inside=([l,t,r,b])=>r>=rect.l && l<=rect.r && b>=rect.t && t<=rect.b;
    const shift=arr=>arr.map((v,i)=>(v-(i%2?rect.t:rect.l))*scale);
    const rules=meta.rules.filter(inside).map(shift);
    const ticks=meta.lines.filter(v=>v.title && Number.isFinite(Number(v.title)) && inside([v.l,v.t,v.r,v.b]))
      .map(v=>[...shift([v.l,v.t,v.r,v.b]),Number(v.title)]);
    const frame=JSON.parse(core.suggest(JSON.stringify(rules),JSON.stringify(ticks),w,h));
    const paths=meta.paths.filter(p=>inside(p.box) && (p.box[2]-p.box[0])>(rect.r-rect.l)*.18 && (p.segs.length>1 || p.box[3]-p.box[1]>.5))
      .sort((a,b)=>b.segs.length-a.segs.length || b.id-a.id)
      .map(p=>({...p,segs:p.segs.map(shift)}));
    return {frame,paths}
  }
  return {inspect,render,exportSVG,selection,align,viewSize};
}
