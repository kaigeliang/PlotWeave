// SPDX-License-Identifier: AGPL-3.0-or-later
// Source and rerender use consistent white-composited RGBA bytes.
export function imageTools(m){
const fail=msg=>{throw Error(msg)};
const pngBytes=v=>{
  const pix=new m.Pixmap(m.ColorSpace.DeviceRGB,[0,0,v.w,v.h],false);
  try{
    const b=pix.getPixels();
    for(let i=0,j=0;i<v.data.length;i+=4){b[j++]=v.data[i];b[j++]=v.data[i+1];b[j++]=v.data[i+2]}
    return pix.asPNG().slice()
  }finally{pix.destroy()}
};
function decodeImage(data){
  const image=new m.Image(data);let p,rgb;
  try {
    const w=image.getWidth(),h=image.getHeight();
    if(w<2||h<2||w>8192||h>8192||w*h>12000000)fail('image exceeds 8192 per side or 12 MP');
    p=image.toPixmap();rgb=p.convertToColorSpace(m.ColorSpace.DeviceRGB,true);
    const a=rgb.getPixels(),channels=rgb.getNumberOfComponents();
    const rgba=new Uint8Array(w*h*4);
    for(let i=0,j=0;i<a.length;i+=channels,j+=4){
      const white=channels===4?255-a[i+3]:0;
      for(let k=0;k<3;k++)rgba[j+k]=Math.min(255,a[i+k]+white);
      rgba[j+3]=255;
    }
    return {w,h,data:rgba,scale:1};
  }finally{rgb?.destroy();p?.destroy();image.destroy()}
}
return {decodeImage,pngBytes}
}
