// PDF adapter. All layout merging and signal processing live in MoonBit.
export function pdfTools(m, core) {
  const unit=[0,0,1,1];
  const xy=core.page_point;
  const bounds=(im,ctm)=>m.Rect.transform(unit,ctm);
  function mark(rect,kind=0) {
    const [l,t,r,b]=rect;
    return {l,t,r,b,kind};
  }
  function rgb(cs,channels) {
    return core.device_color(channels,channels.length===3&&cs.getType()==='RGB');
  }
  // Callback wrappers hold retained WASM objects. None escape the callback.
  function deviceFor(callbacks) {
    return new m.Device(Object.fromEntries(Object.entries(callbacks).map(([name,fn])=>[name,(...args)=>{
      try {return fn(...args)} finally {for(const arg of args)arg?.destroy?.()}
    }])));
  }
  const viewSize=({l,t,r,b})=>JSON.parse(core.view_size(l,t,r,b));
  function inspect(page) {
    const [x0,y0,x1,y1]=page.getBounds(), w=x1-x0,h=y1-y0;
    if (!(w>1 && h>1 && w<=100000 && h<=100000)) throw Error('页面尺寸超限');
    const shift=[1,0,0,1,-x0,-y0];
    const marks=[],paths=[],captions=[],lines=[],rules=[];
    let remaining=350000, serial=0;
    const clips=[[0,0,w,h]];
    const clipped=box=>core.intersect(clips.at(-1),box);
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
        const kind=core.stroke_kind(r-l,b-top,color,alpha);
        if(!kind)return;
        add([l-.35,top-.35,r+.35,b+.35],0);
        if((kind&2)&&rules.length<40000)rules.push(box);
        if(!(kind&4)||remaining<=0||paths.length>=1500)return;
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
      let chars,baselines,sizes;
      text.walk({
        beginLine(){chars=[];baselines=[];sizes=[]},
        onChar(ch,origin,font,size){chars.push(ch);baselines.push(origin[1]);sizes.push(size);font.destroy()},
        endLine(){labels.push(core.tick_text(chars.join(''),baselines,sizes))}
      });
      let n=0;
      for(const block of JSON.parse(text.asJSON()).blocks)for(const line of block.lines||[]) {
        const {x,y,w:width,h:height}=line.bbox;
        const title=labels[n++]||(line.text||'').trim();
        const kind=core.caption_kind(title);
        const rect=[x-x0,y-y0,x+width-x0,y+height-y0];
        add(rect,kind);
        if(kind>2)captions.push({...mark(rect,kind),title:title.slice(0,110)});
        lines.push({...mark(rect,2),title});
      }
    } finally {text.destroy()}
    const found=JSON.parse(core.regions(JSON.stringify(marks),JSON.stringify(captions),w,h));
    const regions=Array.isArray(found)?found:[];
    return {w,h,x0,y0,regions,paths,lines,rules,marks,notice:found.error||((remaining<=0||paths.length===1500)?'路径数量超限，仅列出部分可选曲线':'')};
  }

  function render(page,meta,rect,scale) {
    const {l,t,r,b}=rect;
    const w=Math.ceil((r-l)*scale),h=Math.ceil((b-t)*scale);
    if(!core.image_fits(w,h,false))throw Error('渲染尺寸超限');
    const pix=new m.Pixmap(m.ColorSpace.DeviceRGB,[0,0,w,h],false);
    const dev=new m.DrawDevice(m.Matrix.identity,pix);
    try {
      pix.clear(255);
      page.runPageContents(dev,[scale,0,0,scale,-(meta.x0+l)*scale,-(meta.y0+t)*scale]);
      dev.close();
      const rgba=core.opaque_rgba(pix.getPixels(),w,h,3);
      if(!rgba.length)throw Error('无效的页面像素');
      const data=new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.length);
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
    function keep([x,y,u,v],kind) {
      const state=core.visibility(x,y,u,v,w,h,kind==='paths');
      if(!state){stats.skipped++;return false}
      if(state===2){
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
        else ok=keep(obj.getBounds(stroke,third),'paths');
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
    const index=new Map(meta.paths.map(p=>[p.id,p]));
    const summary=meta.paths.map(({id,box,segs})=>({id,box,count:segs.length}));
    const input=JSON.stringify({rect,rules:meta.rules,lines:meta.lines,paths:summary});
    const {frame,ids,error}=JSON.parse(core.select_region(input,scale,w,h));
    if(error)throw Error(error);
    const paths=ids.map(id=>{
      const p=index.get(id);
      return {...p,segs:p.segs.map(s=>core.project_segment(s,rect.l,rect.t,scale))};
    });
    return {frame,paths}
  }
  return {inspect,render,exportSVG,selection,viewSize};
}
