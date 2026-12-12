// Browser-side editing timeline. Source images are the real offline outputs.
async function setup(input){
  const {assets,boxes,session,geometry,story}=input;
  const img={};
  await Promise.all(Object.entries(assets).map(async([name,src])=>{
    const item=new Image();item.src=src;await item.decode();img[name]=item;
  }));
  const canvas=document.createElement('canvas');
  canvas.width=1600;canvas.height=900;document.body.appendChild(canvas);
  const g=canvas.getContext('2d');g.scale(1.25,1.25);
  const ink='#112f39',muted='#4b656e',teal='#007765',mint='#96f4ce',amber='#bb4a1e',white='#fff',night='#0e3039',slate='#f0f6f5',blue='#205cde';
  const sans='"Helvetica Neue", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif';
  const mono='"SF Mono", Menlo, "DejaVu Sans Mono", monospace';
  const text=(t,x,y,size=28,weight=500,color=ink,face=sans,align='left')=>{
    g.fillStyle=color;g.font=weight+' '+size+'px '+face;g.textAlign=align;g.textBaseline='middle';g.fillText(t,x,y);
  };
  const path=(x,y,w,h,r=0)=>{g.beginPath();g.roundRect(x,y,w,h,r)};
  const rect=(x,y,w,h,c,r=0)=>{path(x,y,w,h,r);g.fillStyle=c;g.fill()};
  const border=(x,y,w,h,c,l=1,r=0)=>{path(x,y,w,h,r);g.strokeStyle=c;g.lineWidth=l;g.stroke()};
  const rule=(x,y,u,v,c,w=1)=>{
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  };
  const circle=(x,y,r,c)=>{
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();
  };
  function picture(src,x,y,w,h,r=0,bg=white){
    g.save();path(x,y,w,h,r);g.clip();rect(x,y,w,h,bg);
    const k=Math.min(w/img[src].width,h/img[src].height);
    const iw=img[src].width*k,ih=img[src].height*k;
    g.drawImage(img[src],x+(w-iw)/2,y+(h-ih)/2,iw,ih);g.restore();
  }
  function label(t,x,y,c=teal){text(t,x,y,21,600,c,mono)}
  function brand(dark=false){
    g.drawImage(img.focus,24,16,34,34,50,31,39,39);
    text('PlotWeave',101,52,32,720,dark?white:ink);
  }
  function head(tag,title,detail){
    rect(0,0,1280,720,slate);
    text(tag,42,42,21,650,teal,mono);
    text(title,40,92,40,700,ink);
    text(detail,1238,92,23,500,muted,sans,'right');
    text('PlotWeave',1238,40,25,720,teal,sans,'right');
  }
  function pointer(x,y,t){
    g.save();g.translate(x,y);
    if(t>.55){
      const p=(t-.55)/.45;
      circle(0,0,10+18*p,'rgba(10,134,111,.20)');
      g.beginPath();g.arc(0,0,10+18*p,0,Math.PI*2);g.strokeStyle=teal;g.lineWidth=2.5;g.stroke();
    }
    g.scale(t>.6&&t<.85?.86:1,t>.6&&t<.85?.86:1);
    g.lineJoin='round';g.beginPath();g.moveTo(0,0);
    for(const a of [[2,30],[10,22],[17,36],[24,33],[17,19],[29,18]])g.lineTo(...a);
    g.closePath();g.strokeStyle=white;g.lineWidth=4;g.stroke();g.fillStyle=ink;g.fill();g.restore()
  }
  function gallery(t){
    head('02   /   提取原图','两页 PDF 里找到了五张图','先检查第 1 页的图 1');
    const xy=[[40,136,693,226],[753,136,487,226],[40,380,370,225],[430,380,440,225],[890,380,350,225]];
    const list=session.trace[1].fields;
    xy.forEach(([x,y,w,h],i)=>{
      rect(x,y,w,h,white,12);picture('item'+i,x+16,y+12,w-32,h-65);
      label(list.svg[i],x+20,y+h-28,ink);
      const bitmap=list.withImages.includes(list.svg[i]);
      text(bitmap?'含位图':'矢量',x+w-20,y+h-28,20,600,bitmap?amber:teal,sans,'right')
    });
    border(40,136,693,226,teal,2+2*t,12);
    pointer(584+37*(1-t),302+15*(1-t),t);
  }
  function agent(i,t){
    const step=session.trace[i],a=step.fields;
    const titles=['锁定图一的蓝色路径','导出全部图形，标出嵌入位图','查询 6.5 小时，检查相邻采样列','在同一个复核包里查询 7.5 小时'];
    head('AGENT   /   0'+(i+1)+'  OF  04',titles[i],'真实 CLI 输出节选');
    rect(40,138,1200,104,night,12);
    const cmd=step.command,chars=Math.round(cmd.length*(.36+.64*t));
    text('$',65,190,26,680,mint,mono);
    const c=cmd.slice(0,chars),sz=cmd.length>64?22:26;
    text(c,103,190,sz,540,white,mono);
    if(chars<cmd.length)rect(107+g.measureText(c).width,174,3,30,mint);
    rect(40,263,748,423,white,12);
    rect(808,263,432,423,white,12);
    if(i===1){
      const pos=[[65,283,388,152],[471,283,289,152],[65,456,218,198],[301,456,226,198],[545,456,215,198]];
      pos.forEach(([x,y,w,h],k)=>{picture('item'+k,x,y,w,h-35);text(a.svg[k],x+w/2,y+h-10,18,500,muted,mono,'center')});
    }else if(i===3){
      picture('supported-chart',61,287,705,302);
      label('review.zip',76,638,teal);
      text('原件与复核结果一致',747,638,24,600,muted,sans,'right');
    }else{
      picture(i===0?'plain-chart':'focus-chart',54,286,719,316);
      label('TideLab.pdf',76,644,teal);
      text('Figure 1',750,644,21,600,muted,mono,'right');
    }
    const row=(key,val,idx,color=ink)=>{
      const y=394+73*idx;
      text(key,836,y,22,500,muted);
      text(String(val),1211,y,23,650,color,mono,'right');
      if(idx<3)rule(838,y+36,1208,y+36,'#e0e9e8');
    };
    const title=(str,c=ink)=>text(str,836,321,30,700,c);
    if(i===0){
      title('找到两条描边路径');
      row('蓝色 #205cde','ID '+a.paths[0].id,0,blue);
      row('橙色 #e5673e','ID '+a.paths[1].id,1,amber);
      row('横轴',a.frame.x0+' – '+a.frame.x1,2);
      row('纵轴',a.frame.y0+' – '+a.frame.y1,3);
    }else if(i===1){
      title(a.svg.length+' 张 SVG',teal);
      row('回渲非空',a.passedRenders+' / '+a.svg.length,0);
      row('含位图',a.withImages.length,1,amber);
      row('第 1 页',a.withImages[0],2);
      row('第 2 页',a.withImages[1],3);
    }else if(i===2){
      title('读数留空',amber);
      row('查询结果',a.query.status,0,amber);
      a.query.samples.forEach((s,k)=>row('x = '+s.x.toFixed(5),s.status,k+1,amber));
      row('通过列',a.accepted+' / '+a.total,3);
    }else{
      title('超过 70',teal);
      row('原件复核',step.status,0,teal);row('横坐标',a.query.requested+' h',1);
      row('路径读数',a.query.value.toFixed(2),2);row('像素估读',a.query.samples[0].visible.toFixed(2),3)
    }
  }
  const proof=session.trace[3].fields;
  const q=proof.query, hidden=session.trace[2].fields.query;
  const ease=t=>t*t*(3-2*t);
  const captions=Object.fromEntries(story.map(([id,_,line])=>[id,line]));
  const range=t=>Math.min(1,Math.max(0,t));
  const pop=(t,i=0)=>ease(range((t-i)*2.8));
  const paper='#faf8f0';
  function highlight(x,y,r,c){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.strokeStyle=c;g.lineWidth=3.2;g.stroke()}
  function caption(id){
    rect(0,638,1280,82,night);
    text(captions[id],640,678,30,560,white,sans,'center');
    const k=story.findIndex(s=>s[0]===id);
    rect(0,715,1280*(k+1)/story.length,5,mint);
  }
  function brief(t){
    rect(0,0,1280,720,night);brand(true);
    text('合成案例    /    组会前一晚',1228,51,22,560,mint,sans,'right');
    text('明早 9 点，轮到我讲这篇论文。',56,150,49,710,white);
    const y=215+14*(1-t);
    rect(55,y,1170,352,white,12);
    text('海上站在两个时刻的响应',86,y+55,30,700,ink);
    g.setLineDash([9,8]);border(85,y+101,478,213,'#a6bdbb',2,4);g.setLineDash([]);
    text('等一张清晰的原图',324,y+208,24,500,muted,sans,'center');
    text('6.5 小时',638,y+149,30,550);
    text('7.5 小时',638,y+253,30,550);
    text('待确认',1137,y+149,28,610,muted,sans,'right');
    text('待确认',1137,y+253,28,610,muted,sans,'right');
    rule(634,y+203,1147,y+203,'#deebe9',2);
  }
  function question(id,t){
    rect(0,0,1280,720,slate);brand();
    text('组会前一晚   /   合成案例',1226,51,23,550,muted,sans,'right');
    const y=92;
    rect(45,y,414,518,white,9);
    picture('page',54,y+10,396,495,2);
    const l=54+53*396/640,top=y+10+154*396/640,w=531*396/640,h=233*396/640;
    g.save();rect(l,top,w,h,'#0195730c',2);
    border(l,top,w,h,teal,3,2);
    for(const x of [l,l+w])for(const a of [top,top+h])rect(x-4,a-4,8,8,teal);
    rule(l+w,top+h/2,l+w+76,top+h/2,teal,2);
    circle(l+w+76,top+h/2,4,teal);g.restore();
    text('明早组会，只收到一份 PDF',533,155,46,730);
    text('导师想确认图一里的蓝线',535,243,30,510,muted);
    text('两个时刻都超过 70 了吗？',532,305,49,740,teal);
    const k=t;
    for(const [i,time] of [hidden.requested,q.requested].entries()){
      const x=535+i*354;
      rule(x,383,x+302,383,'#b8d4cd',2);
      text(time+' 小时',x,436,33,650);
      text('?',x+256,437,44,740,k>.2+i*.4?blue:muted,mono);
    }
    text('交付一页汇报图，附上读数依据。',535,554,26,500,muted);
  }
  function delegate(t){
    rect(0,0,1280,720,night);brand(true);
    text('01   /   给 Agent 的任务',1229,52,23,550,mint,sans,'right');
    text('TideLab.pdf',70,152,27,600,mint,mono);
    text('$plotweave',70,231,44,650,white,mono);
    const words=['把原图导成 SVG。','查图一蓝线在 6.5 和 7.5 小时是否都超过 70。','把原图、表格和复核包一起留下。'];
    words.forEach((line,i)=>{
      const shown=Math.round(range(.12+t*3.1-i)*line.length);
      text(line.slice(0,shown),68,305+70*i,36,550,white);
    });
    const cmd=session.trace[0].command;
    rect(65,517,1144,74,'#1b4550',12);
    text('$ '+cmd,90,555,24,600,mint,mono)
  }
  function vector(t){
    head('02   /   提取原图','图一可以直接放进幻灯片','p1-f1.svg   /   87 个路径元素');
    rect(40,135,1200,471,white,12);
    const x=65,y=203,w=753,h=w*466/1062;
    picture('figure',x,y,w,h);
    // The SVG is independently rendered at 4x. Crop the same tick marks.
    const p=pop(t,.09),x0=460,y0=408,ww=262,hh=57;
    const a=x+x0*w/1062,b=y+y0*w/1062;
    border(a,b,ww*w/1062,hh*w/1062,teal,2,3);
    rule(a+ww*w/1062,b+hh*w/2124,848,381,teal,2);
    rect(848,202,367,330,slate,10);
    text('刻度局部放大',1031,250,25,600,teal,sans,'center');
    g.save();path(866,307,331,145,6);g.clip();
    const k=1+.35*p;
    g.drawImage(img.figureHi,2*(x0+ww/2-ww/(2*k)),2*(442-58/k),2*ww/k,232/k,866,307,331,145);
    g.restore();
    text('保留原始字形轮廓',1031,488,21,500,muted,sans,'center')
  }
  function select(t){
    head('03   /   选定曲线','图注中的海上站，对应这条蓝线','TideLab.pdf   /   第 1 页');
    rect(40,135,1200,470,white,12);
    g.drawImage(img.page,66,220,831,455,66,159,767,420);
    rect(846,154,370,429,slate,12);
    text('确认读取对象',879,214,29,660);
    const paths=session.trace[0].fields.paths;
    for(let i=0;i<2;i++){
      const yy=291+i*68;
      if(i===0)rect(864,yy-27,332,54,'#deebff',7);
      rule(888,yy,944,yy,'#'+paths[i].color,6);
      text('路径 '+paths[i].id,975,yy,23,610,i===0?blue:muted);
      text(i===0?'海上站':'近岸站',1167,yy,21,500,ink,sans,'right');
    }
    text('横轴     0 – 12 小时',879,448,24,560);
    text('纵轴     0 – 100',879,511,24,560);
    pointer(1124+62*(1-t),299+79*(1-t),t);
  }
  // All three views share the very same 1062 x 466 frame. A swipe reveals
  // the *rendered original* over the path-only crop. Never repair the gap.
  function comparison(id,t){
    const only=id==='geometry',actual=id==='reveal';
    const title=only?'只读路径，会得到两个大于 70 的数':actual?'白块下面有路径，页面上没有蓝线':'先别填，回到论文原图';
    head('04   /   6.5 小时',title,only?'仅看底层几何':'同一位置，原图放大');
    rect(40,136,1200,470,white,12);
    const x=68,y=200,w=707,h=344,top=29,left=423,span=342,scale=w/span;
    const xx=p=>x+(p-left)*scale,yy=p=>y+(p-top)*scale;
    const column=54+6.5*992/12;
    const target=432-.7*416;
    g.save();path(x,y,w,h,6);g.clip();
    rect(x,y,w,h,'#f7f9fd');
    for(let i=0;i<=12;i++)rule(xx(54+992*i/12),y,xx(54+992*i/12),y+h,'#dce5ef',2);
    for(let i=0;i<=5;i++)rule(x,yy(16+416*i/5),x+w,yy(16+416*i/5),'#dce5ef',2);
    g.strokeStyle=blue;g.lineWidth=8*scale;g.lineJoin='round';g.beginPath();
    for(const [i,line] of geometry.entries()){
      if(!i)g.moveTo(xx(line[0]),yy(line[1]));
      g.lineTo(xx(line[2]),yy(line[3]));
    }
    g.stroke();
    const fraction=only?0:actual?1:ease(range((t-.18)/.65));
    if(fraction>0){
      g.save();g.beginPath();g.rect(x,y,w*fraction,h);g.clip();
      g.drawImage(img['plain-chart'],left,top,span,h/scale,x,y,w,h);g.restore();
      if(fraction<1)rule(x+w*fraction,y,x+w*fraction,y+h,teal,4);
    }
    if(only){
      g.setLineDash([9,7]);rule(x,yy(target),x+w,yy(target),muted,2);g.setLineDash([]);
      rule(xx(column),y,xx(column),y+h,teal,2);
      circle(xx(column),yy(hidden.samples[0].path_y),8,teal);
      rect(x+8,yy(target)-37,67,32,ink,4);text('70',x+41,yy(target)-20,22,650,white,mono,'center');
    }
    if(actual)highlight(xx(column),yy(132),48+4*(1-t),teal);
    g.restore();
    text(only?'文件中保存的蓝线片段':'论文原图的同一局部',420,574,22,540,muted,sans,'center');
    if(only){
      text('相邻采样点',822,215,30,650);
      text('时间 / 小时',823,277,21,500,muted);
      text('路径 Y',1205,277,21,500,muted,sans,'right');
      hidden.samples.forEach((s,i)=>{
        text(s.x.toFixed(5),820,340+i*68,28,570,ink,mono);
        text(s.vector.toFixed(2),1205,340+i*68,33,650,blue,mono,'right');
      });
      text('还需要核对原图',820,519,27,650,amber);
    }else{
      text('6.5 小时',824,246,33,660);
      text(actual?'无法确认':'能写进结论吗？',822,328,48,710,actual?teal:ink);
      text(actual?'原图标注为 N/A。':'路径读数高于 70，',824,423,26,540,muted);
      text(actual?'这段数据先留空。':'图上也能读到吗？',824,472,26,540,muted);
    }
  }
  function audit(t){
    head('04   /   6.5 小时','切换核对层，找到路径与原图的分歧','路径 21   /   仅见路径');
    const show=t>.52;
    const left=278,top=169,sw=845,sh=426;
    const x=169,y=133,w=942,h=475;
    rect(40,133,1200,h,white,10);
    g.drawImage(show?img.readout:img.plain,left,top,sw,sh,x,y,w,h);
    if(!show){
      const [px,py,pw,ph]=boxes.plain.plain;
      const tx=x+(px+pw/2-left)*w/sw,ty=y+(py+ph/2-top)*h/sh;
      pointer(tx-90*(1-2*t),ty+82*(1-2*t),Math.min(1,t*2));
    }
  }
  function gap(t){
    head('04   /   导出证据','原图缺失的地方，曲线不补线','accepted.svg   +   samples.csv');
    rect(40,136,1200,470,white,12);
    picture('accepted',56,171,694,305);
    const p=56+694*591/1062;
    rect(p-27,221,54,142,'#0055410c',6);border(p-27,221,54,142,teal,2,6);
    rule(p,364,p,463,teal,2);
    text('两段独立的路径',p,495,25,630,teal,sans,'center');
    text('核对后的蓝线',68,571,20,520,muted);
    text('相邻两行 CSV',795,214,30,650);
    for(const [k,v] of ['时间','读数','原因'].entries())text(v,[795,949,1067][k],284,21,520,muted);
    hidden.samples.forEach((r,i)=>{
      const b=351+i*69;
      text(r.x.toFixed(5),795,b,24,550,ink,mono);rect(948,b-22,69,44,paper,4);border(948,b-22,69,44,'#dfd6a7',1,4);
      text(r.status,1067,b,23,580,amber,mono);
    });
    text('留空，不当成零。',795,521,25,610,teal);
  }
  function handoff(t){
    head('05   /   同学复核','用原文核对复核包，再查 7.5 小时','在本机重算');
    rect(40,138,1200,471,night,14);
    const cmd=session.trace[3].command;
    text('$ '+cmd.slice(0,Math.round(cmd.length*pop(t))),80,202,25,550,mint,mono);
    rule(82,260,1192,260,'#33616b',1);
    for(const [i,[name,value]] of Object.entries(proof).filter(([name])=>name!=='query').entries()){
      const y=315+66*i;
      const label=['复算 CSV 与曲线','原文件摘要','裁剪像素','选中的蓝线'][i];
      text(label,86,y,25,580,white);
      text(name,418,y,24,550,'#c4dee3',mono);
      if(t>=.32+i*.15&&value){
        circle(1021,y,6,mint);text('一致',1044,y,25,700,mint);
      }
    }
  }
  function supported(t){
    head('06   /   7.5 小时','这里能看见蓝线，两种读法都超过 70','路径 21   /   双路吻合');
    rect(40,135,1200,470,white,12);
    picture('supported-chart',56,177,743,327);
    const s=q.samples[0],cx=56+743*s.column/1062,cy=177+743*s.path_y/1062;
    highlight(cx,cy,17+10*(1-t),teal);
    text('7.5 小时',cx,552,25,630,teal,sans,'center');
    rule(cx,502,cx,524,teal,2);
    text('路径读数',852,233,24,540,muted);
    text(s.vector.toFixed(2),843,305,64,670,ink,mono);
    text('可见像素估读',852,401,24,540,muted);
    if(t>.29)text(s.visible.toFixed(2),843,474,64,670,teal,mono);
    text('同一列  /  '+s.column,854,558,21,540,muted);
  }
  function decision(t,cli=false){
    rect(0,0,1280,720,slate);brand();
    text(cli?'AGENT   /   结果':'组会前一晚    /    核对完毕',1228,51,22,560,muted,sans,'right');
    text('两个时刻都超过 70 了吗？',49,150,47,730);
    const top=224;
    rect(44,top,1191,337,white,13);
    for(const [i,h] of ['时间','能否确认超过 70','依据'].entries())text(h,[78,341,758][i],top+52,22,570,muted);
    rule(78,top+92,1200,top+92,'#dbe5e3',2);
    const out=[[hidden.requested,'无法确认','蓝线被注释遮挡',muted],[q.requested,'可以，约 '+q.value.toFixed(1),'路径和可见像素相符',teal]];
    out.forEach(([hour,v,why,c],i)=>{
      const b=top+150+i*104;
      text(hour+' 小时',78,b,30,610,ink);
      g.save();g.globalAlpha=i===0?1:pop(t,.22);text(v,341,b,35,700,c);text(why,758,b,27,510,ink);g.restore();
    });
    if(cli)text('TideLab.pptx    /    figures    /    samples.csv    /    review.zip',54,631,23,530,teal,mono);
  }
  function report(t){
    rect(0,0,1280,720,'#dcebe8');
    const w=1048+38*t,h=w*9/16;
    picture('presentation',(1280-w)/2,319-h/2,w,h,5);
  }
  function outro(){
    rect(0,0,1280,720,night);brand(true);
    text('合成案例   /   本地运行',1229,51,22,550,mint,sans,'right');
    text('原图和读数，一起交给下一位同学。',54,161,51,710,white);
    text('从同一份示例开始',57,267,26,540,'#cfe5e3');
    text('node examples/agent.mjs',54,336,34,650,mint,mono);
    text('github.com/kaigeliang/PlotWeave',56,480,23,590,white,mono);
    text('MoonBit   /   CLI   /   Agent Skill',56,539,21,550,mint,mono);
    picture('presentation',694,252,531,299,8);
  }
  window.paint=([id,t])=>{
    g.save();g.imageSmoothingQuality='high';
    const showCaption=!id.startsWith('cli');
    if(id==='brief')brief(t);
    else if(id==='question')question(id,t);
    else if(id==='delegate')delegate(t);
    else if(id==='gallery')gallery(t);
    else if(id==='vector')vector(t);
    else if(id==='select')select(t);
    else if(['geometry','cover','reveal'].includes(id))comparison(id,t);
    else if(id==='audit')audit(t);
    else if(id==='gap')gap(t);
    else if(id==='handoff')handoff(t);
    else if(id==='supported')supported(t);
    else if(id==='decision'||id==='cliEnd')decision(t,id==='cliEnd');
    else if(id==='report')report(t);
    else if(id==='outro')outro();
    else if(id==='cliTask')delegate(t);
    else if(/^cli[0-3]$/.test(id))agent(+id.slice(3),t);
    else throw Error('No scene '+id);
    if(showCaption)caption(id);
    if(id==='cliTask')caption('delegate');
    g.restore();
    return canvas.toDataURL('image/png').split(',')[1];
  };
}
