// SPDX-License-Identifier: AGPL-3.0-or-later
// Source and rerender use consistent white-composited RGBA bytes.
export function imageTools(m,core){
const fail=msg=>{throw Error(msg)};
const pngBytes=v=>{
  const pix=new m.Pixmap(m.ColorSpace.DeviceRGB,[0,0,v.w,v.h],false);
  try{
    const rgb=core.rgb_bytes(v.data,v.w,v.h);
    if(!rgb.length)fail('invalid RGBA image');
    pix.getPixels().set(rgb);
    return pix.asPNG().slice()
  }finally{pix.destroy()}
};
function decodeImage(data){
  const image=new m.Image(data);let p,rgb;
  try {
    const w=image.getWidth(),h=image.getHeight();
    if(!core.image_fits(w,h,true))fail('image exceeds 8192 per side or 12 MP');
    p=image.toPixmap();rgb=p.convertToColorSpace(m.ColorSpace.DeviceRGB,true);
    const a=rgb.getPixels(),channels=rgb.getNumberOfComponents();
    const rgba=core.opaque_rgba(a,w,h,channels);
    if(!rgba.length)fail('invalid RGB image');
    return {w,h,data:rgba,scale:1};
  }finally{rgb?.destroy();p?.destroy();image.destroy()}
}
return {decodeImage,pngBytes}
}
