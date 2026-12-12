"""Generate an original, labeled PDF fixture. All data are synthetic."""
import math
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.patches import Rectangle, Circle
from matplotlib.colors import LinearSegmentedColormap

ROOT = Path(__file__).resolve().parents[1]
matplotlib.rcParams.update({'font.family':'DejaVu Sans','pdf.fonttype':42,
                             'path.simplify':False,'pdf.compression':6})
ink='#162944'
blue='#205cde'
teal='#008d84'
coral='#e5673e'
W,H=640,800

def page(no,title):
    f=plt.figure(figsize=(W/72,H/72))
    def txt(x,y,s,size=10,color=ink,bold=False):
        f.text(x/W,1-y/H,s,fontsize=size,color=color,fontweight='bold' if bold else 'normal')
    txt(48,40,'T I D E L I N E     /     O B S E R V A T O R Y',9,teal,True)
    txt(494,40,'FIELD NOTES    /    0'+str(no),9)
    txt(48,88,title,25,ink,True)
    txt(48,114,'Visual calibration series     •     Synthetic observations     /     12-hour window',11,'#627185')
    txt(48,768,'PLOTWEAVE    /    DEMONSTRATION DATA',8,'#627185',True)
    txt(526,768,'0'+str(no)+'     /     02',9)
    return f,txt

def axes(f,l,t,r,b):
    return f.add_axes([l/W,1-b/H,(r-l)/W,(b-t)/H])

def style(a):
    a.set_facecolor('#f7f9fd')
    for spine in a.spines.values():spine.set_color('#ccd6e3')
    a.tick_params(labelsize=9,colors='#53667e',length=0,pad=6)
    a.grid(color='#dce5ef',linewidth=.6)
    a.set_axisbelow(True)

def signal(x):
    return 47+16*np.sin(1.35*x-.8)+10*np.cos(2.55*x)+2.2*x

def make():
    with PdfPages(ROOT/'examples'/'TideLab.pdf',metadata={'CreationDate':None,'ModDate':None}) as pdf:
        f,txt=page(1,'Signals along the continental shelf')
        a=axes(f,80,162,576,370)
        style(a)
        x=np.linspace(0,12,241)
        a.set(xlim=(0,12),ylim=(0,100),xticks=np.arange(13),yticks=np.arange(0,101,20))
        a.plot(x,33+11*np.sin(x*1.84+1.55)+1.4*x,color=coral,linewidth=2.0)
        a.plot(x,signal(x),color=blue,linewidth=2.7)
        # Geometry is intact. The white annotation covers only the blue stroke.
        a.add_patch(Rectangle((6.0,51),1.0,39,color='white',zorder=5,lw=0))
        a.text(6.5,72,'N/A',ha='center',fontsize=8,color='#7c8899',zorder=6)
        txt(49,417,'Figure 1.   Sensor response across a tidal cycle',12,ink,True)
        txt(49,440,'Blue: offshore station.   Orange: inner shelf.   Time (hours) vs response (0–100).',10)
        txt(49,458,'The white annotation masks part of the signal. Compare geometry with the visible page.',10)
        a=axes(f,48,504,300,669)
        a.set_axis_off()
        yy,xx=np.mgrid[-1:1:280j,-1.5:1.5:430j]
        z=np.sin(6*xx+2*np.sin(5*yy))+np.cos(6*yy-xx*3)+np.sin(5*(xx*xx+yy*yy))
        cm=LinearSegmentedColormap.from_list('sea',['#101e49','#2868bc','#1eb6b1','#ffda87','#f36d4d'])
        a.imshow(z,cmap=cm,aspect='auto',interpolation='bilinear')
        txt(48,697,'Figure 2.   Raster intensity field',11,ink,True)
        txt(48,715,'Continuous color sampled on a grid.',9)
        a=axes(f,338,504,590,669)
        a.set(xlim=(0,10),ylim=(0,6))
        a.set_axis_off()
        a.add_patch(Rectangle((0,0),10,6,color='#edf4fa',lw=0))
        for i in range(19):
            u=np.linspace(0,10,130)
            v=.45+i*.28+.53*np.sin(u*.8+i*.12)+.31*np.sin(u*1.6-.3*i)
            a.plot(u,v,color=cm(.10+i*.044),lw=1.8)
        for p in [(2.6,3.3),(6,4.2),(8.7,2.3)]:
            a.add_patch(Circle(p,.21,color=ink,ec='white',lw=1))
        txt(338,697,'Figure 3.   Vector streamlines',11,ink,True)
        txt(338,715,'Three observation stations.',9)
        pdf.savefig(f,dpi=144);plt.close(f)
        f,txt=page(2,'Response under changing scale')
        a=axes(f,80,164,576,380)
        style(a)
        a.set_yscale('log')
        a.set(xlim=(0,12),ylim=(1,1000),xticks=np.arange(13))
        a.plot(x,10**(.2+.2*x+.15*np.sin(2*x)),lw=2.6,color=teal)
        txt(48,423,'Figure 4.   Logarithmic response',12,ink,True)
        txt(48,444,'The y axis spans three decades. The x axis is linear and covers 12 hours.',10)
        a=axes(f,64,506,576,676)
        a.set_axis_off()
        img=np.ones((180,540))
        for i in range(7):
            x0=39+i*77
            rows,cols=np.ogrid[:180,:540]
            d=(cols-x0)**2+(rows-90)**2
            img[(d<=32**2)&(d>=26**2)]=0
            img[(d<20**2)&(cols<x0+i*6-18)]=0
        a.imshow(img,cmap='gray',aspect='auto',interpolation='nearest')
        txt(48,708,'Figure 5.   Bitmap line art with interior holes',11,ink,True)
        pdf.savefig(f,dpi=144);plt.close(f)

if __name__=='__main__':make()
