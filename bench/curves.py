"""A controlled calibration matrix. This is not real experimental evidence."""
from pathlib import Path
import json
import math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.patches import Rectangle
from itertools import product

root=Path('dist')
truth=[]
with PdfPages(root/'matrix.pdf',metadata={'CreationDate':None,'ModDate':None}) as pdf:
    for log,reverse,style,width,color in product([False,True],[False,True],['plain','covered','dashed'],[.8,2.5],['#1466bd','#ce4e24']):
        fig=plt.figure(figsize=(5,3))
        ax=fig.add_axes([.15,.16,.8,.75])
        ax.set(xlim=(0,8),ylim=(1,1000) if log else (0,100),xticks=list(range(9)))
        if log:ax.set_yscale('log')
        if reverse:ax.invert_yaxis()
        ax.grid(color='#dadde0',lw=.4)
        xs=[i/16 for i in range(129)]
        ys=[.5+.19*math.sin(x*1.4)+.08*math.cos(2.1*x) for x in xs]
        ax.plot(xs,[10**(3*y) if log else 100*y for y in ys],ls='--' if style=='dashed' else '-',lw=width,color=color)
        if style=='covered':
            ax.add_patch(Rectangle((3,0),1,1,transform=ax.get_xaxis_transform(),color='white',lw=0,zorder=6))
        pdf.savefig(fig)
        truth.append(dict(log=log,reverse=reverse,style=style,width=width,color=color))
        plt.close(fig)
(root/'matrix.json').write_text(json.dumps(truth))
