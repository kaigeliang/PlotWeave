"""Confirm the frozen steep-stroke rule on new draws, separate from the six estimates."""
from pathlib import Path
from redraw.make import draw, plt, PdfPages
import json
from random import Random
root=Path('dist')
# Derived from the commit containing the frozen rule. 72 distinct curves.
seed=0xca4c29cf939959d7
rng=Random(seed)
records=[]
with PdfPages(root/'slopes.pdf',metadata={'CreationDate':None,'ModDate':None}) as pdf:
    for knots in [13,25,49]:
        for width in [1,1.8,2.7]:
            for k in range(8):
                series=[round(rng.uniform(20,94),4) for i in range(knots)]
                for challenge in [0,1+k%2]:
                    fig=draw(series,challenge)
                    color=['#205cde','#9e3412','#087568','#733ab2'][k%4]
                    for line in fig.axes[0].lines:
                        line.set_linewidth(width)
                        line.set_color(color)
                    pdf.savefig(fig)
                    plt.close(fig)
                    records.append(dict(knots=knots,width=width,color=color,challenge=challenge,y=series))
(root/'slopes.json').write_text(json.dumps(records))
