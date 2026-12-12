// Browser-side editing timeline. Source images are the real offline outputs.
async function setup(input){
  const {assets,boxes,session}=input;
  const img={};
  await Promise.all(Object.entries(assets).map(async([name,src])=>{
    const item=new Image();item.src=src;await item.decode();img[name]=item;
  }));
  const canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=720;document.body.appendChild(canvas);
  const g=canvas.getContext('2d');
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
  // Clip the studio capture to the controls relevant to the current action.
  function studio(src,crop,key,t){
    const [l,top,w,h]=crop,x=40,y=136,W=1200,H=552;
    g.save();path(x,y,W,H,13);g.clip();rect(x,y,W,H,white);
    g.drawImage(img[src],l,top,w,h,x,y,W,H);g.restore();
    border(x,y,W,H,'#cadbd7',1.3,13);
    if(!key)return;
    const [a,b,u,v]=boxes[src][key],k=W/w,j=H/h;
    const px=x+(a+u*.63-l)*k,py=y+(b+v*.57-top)*j;
    const q=1-Math.pow(1-Math.min(1,t*1.7),3);
    const sign=px>800?-1:1;
    pointer(px+sign*165*(1-q),py+(py>500?-86:86)*(1-q),t);
  }
  const frames={
    open:['01   /   PDF','选中图一，切换到 SVG 转换','TideLab.pdf   ·   第 1 页','plain',[0,65,1440,662],'svg'],
    save:['02   /   SVG','保留曲线、标注和字形轮廓','87 个路径元素   ·   0 张位图','native',[264,76,1176,541],'save'],
    inspect:['03   /   CHECK','把导出的 SVG 重新渲染','与 PDF 原图逐像素比较','native',[268,127,1172,539],'compare'],
    mix:['04   /   BITMAP','图二含位图，保留原图或选择描摹','彩色分层描摹','mixed',[264,72,1176,541],'layers'],
    trace:['04   /   BITMAP','转换为可编辑的分色轮廓','色层上限 8   ·   细节会损失','layers',[264,169,1176,541],'save'],
    look:['05   /   AUDIT','原图的蓝线在这里中断','取消“只看原图”，检查底层路径','plain',[262,170,884,407],'plain'],
    read:['05   /   AUDIT','橙色虚线标出被遮挡的路径','只有路径的列，读数留空','readout',[262,215,884,407],null],
    export:['06   /   EXPORT','只导出通过核对的蓝线','907 / 993 列通过筛选','readout',[268,336,1172,539],'curve']
  };
  function hero(t){
    rect(0,0,1280,720,slate);brand();
    text('MoonBit    /    PDF → SVG',1224,51,22,550,teal,mono,'right');
    rect(47,109,414,543,white,14);
    picture('page',59,120,390,488);
    const left=59+53*390/640,top=120+154*390/640,w=531*390/640,h=233*390/640;
    rect(left,top,w,h,'#00957910',3);
    border(left,top,w,h,teal,3,3);
    for(const x of [left,left+w])for(const y of [top,top+h])rect(x-4,y-4,8,8,teal);
    label('TideLab.pdf',89,620,muted);
    text('01 / 02',413,620,20,600,muted,mono,'right');
    const e=1-.72*(1-t)**3;
    rule(left+w,top+h/2,423+72*e,top+h/2,teal,3);
    rule(423+72*e,top+h/2,411+72*e,top+h/2-9,teal,3);
    rule(423+72*e,top+h/2,411+72*e,top+h/2+9,teal,3);
    text('把论文里的图单独提出来',525,160,51,750);
    text('导出 SVG，逐点核对曲线读数。',527,226,30,500,muted);
    rect(524,279,708,373,white,14);
    g.save();g.beginPath();g.rect(526,281,701,363);g.clip();
    picture('figure',540+18*(1-e),302,674,296);
    g.restore();
    label('Figure 1.svg',554,618);
    text('矢量路径',1201,618,22,600,teal,sans,'right');
  }
  function gallery(){
    head('PDF  →  SVG','两页 PDF，提取五张 SVG','其中两张包含位图');
    const xy=[[40,136,693,262],[753,136,487,262],[40,418,370,265],[430,418,440,265],[890,418,350,265]];
    const list=session.trace[1].fields;
    xy.forEach(([x,y,w,h],i)=>{
      rect(x,y,w,h,white,12);picture('item'+i,x+16,y+12,w-32,h-65);
      label(list.svg[i],x+20,y+h-28,ink);
      const bitmap=list.withImages.includes(list.svg[i]);
      text(bitmap?'含位图':'矢量',x+w-20,y+h-28,20,600,bitmap?amber:teal,sans,'right')
    });
  }
  function gap(){
    head('06   /   EXPORT','导出的曲线保留这个缺口','accepted.svg   ·   两段独立路径');
    rect(40,136,1200,552,white,12);
    picture('accepted',65,143,1150,498);
    const x=640+(591-531)*498/466;
    rect(x-45,222,90,240,'#ed773413',6);
    border(x-45,222,90,240,'#d97238',2,6);
    rule(x,462,x,543,amber,2);
    text('无可见证据，留空',x,580,30,650,amber,sans,'center');
    text('TideLab.pdf    /    Figure 1',76,651,20,500,muted,mono);
  }
  function agentIntro(){
    rect(0,0,1280,720,night);brand(true);
    text('AGENT   /   CLI',1228,50,23,600,mint,mono,'right');
    text('$plotweave',56,141,26,650,mint,mono);
    text('把 PDF 里的图导出为 SVG。',54,205,46,700,white);
    text('图一蓝线在 6.5 小时附近是多少？',54,271,46,700,white);
    picture('plain-chart',55,337,733,323,12);
    const parts=['定位蓝线','批量提图','核对读数','复核原件'];
    parts.forEach((s,i)=>{
      text('0'+(i+1),849,378+78*i,22,600,mint,mono);
      text(s,913,378+78*i,29,550,white);
    });
  }
  function agent(i,t){
    const step=session.trace[i],a=step.fields;
    const titles=['锁定图一的蓝色路径','导出全部图形，标出嵌入位图','查询 6.5 小时，检查相邻采样列','用原始 PDF 复算并核对来源'];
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
      picture('accepted',61,287,705,302);
      label('accepted.svg',76,638,teal);
      text('遮挡区已断开',747,638,24,600,muted,sans,'right');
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
      title('复核通过',teal);
      ['重算结果','原文件摘要','裁剪像素','选中路径'].forEach((k,j)=>row(k,Object.values(a)[j],j,teal))
    }
  }
  function finish(){
    rect(0,0,1280,720,night);brand(true);
    text('AGENT   /   RESULT',1228,51,23,600,mint,mono,'right');
    text('6.5 小时附近，图上读不到蓝线。',54,180,54,700,white);
    text('两侧都只有被遮挡的路径，CSV 中的 value 留空。',57,259,32,520,mint);
    const [a,b]=session.evidence;
    const rows=[['X','路径 Y','可见 Y','value','状态'],...[a,b].map(r=>[(+r.x).toFixed(5),(+r.vector).toFixed(5),'—','—',r.status])];
    const cols=[78,311,552,782,973];
    rect(52,333,1176,230,'#193f48',12);
    rows.forEach((row,j)=>row.forEach((v,i)=>text(v,cols[i],377+70*j,j===0?22:29,j===0?500:600,j===0?mint:white,j===0?sans:mono)));
    text('5 张 SVG    /    samples.csv    /    accepted.svg    /    review.zip',55,646,26,550,white,mono);
  }
  window.paint=([id,t])=>{
    g.save();g.imageSmoothingQuality='high';
    if(id==='hero')hero(t);
    else if(id==='gallery')gallery();
    else if(id==='difference'){
      head('03   /   CHECK','回渲后，哪些像素变了？','亮处表示差异   ·   浏览器回渲');
      rect(40,136,1200,552,white,12);
      picture('diff-chart',55,150,1170,455,6,'#112437');
      g.save();
      path(788,275,385,210,9); g.clip();
      g.drawImage(img['diff-chart'],4,393,132,72,788,275,385,210);
      g.restore();
      border(788,275,385,210,'#a8dcd6',2,9);
      text('局部放大',1154,301,19,600,white,sans,'right');
      g.drawImage(img.diff,294,674,806,71,199,609,882,77);
    }
    else if(id==='gap')gap();
    else if(id==='task')agentIntro();
    else if(id==='answer')finish();
    else if(id.startsWith('cli'))agent(+id.slice(3),t);
    else{
      const [tag,title,detail,which,crop,key]=frames[id];
      head(tag,title,detail);
      studio(which,crop,key,t);
    }
    g.restore();
    return canvas.toDataURL('image/png').split(',')[1];
  };
}
