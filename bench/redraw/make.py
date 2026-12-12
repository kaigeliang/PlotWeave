"""Generate six original charts. Keep values hidden until the estimates are frozen."""
import json
import hashlib
from pathlib import Path
from random import Random
from secrets import token_bytes
import sys

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.patches import Rectangle

matplotlib.rcParams.update({'pdf.fonttype':42, 'svg.fonttype':'path', 'svg.hashsalt':'plotweave',
                             'path.simplify':False, 'font.family':'DejaVu Sans'})
tmp = Path('dist/redraw')
here = Path(__file__).parent
tmp.mkdir(exist_ok=True, parents=True)

def draw(series, challenge=0):
    # 600x300 pt, x=60..540 pt, y=270..20 pt (from top)
    fig=plt.figure(figsize=(600/72,300/72))
    ax=fig.add_axes([.10,.10,.80,250/300])
    ax.set(xlim=(0,12), ylim=(0,100), xticks=list(range(13)), yticks=list(range(0,101,10)))
    for spine in ax.spines.values():spine.set_color('#b4c6ca')
    ax.tick_params(labelsize=10, pad=5, length=0, colors='#2c434e')
    ax.grid(color='#cfdfe3',lw=.55)
    ax.set_axisbelow(True)
    ax.plot([12*i/(len(series)-1) for i in range(len(series))],series,color='#205cde',lw=2,
            solid_joinstyle='round',solid_capstyle='round')
    if challenge:
        ax.add_patch(Rectangle((5,1),2,98,facecolor='white',lw=0,zorder=5))
        if challenge==2:
            ax.plot([5,6,7],[8,13,9],color='#205cde',lw=2,zorder=6)
    return fig

def original(truth):
    with PdfPages(tmp/'source.pdf',metadata={'CreationDate':None,'ModDate':None}) as pdf:
        for values in truth:
            fig=draw(values)
            pdf.savefig(fig)
            plt.close(fig)
        for challenge in [1,2]:
            fig=draw(truth[0],challenge)
            pdf.savefig(fig)
            plt.close(fig)

def redraw(guesses):
    for i,values in enumerate(guesses):
        assert len(values)==(13 if i<3 else 25)
        fig=draw(values)
        fig.savefig(tmp/f'guess-{i+1}.svg',metadata={'Date':None})
        plt.close(fig)

if __name__=='__main__':
    if '--fresh' in sys.argv:
        path=tmp/'sealed.json'
        if path.exists(): raise SystemExit('Use a new directory for a new trial')
        rng=Random(token_bytes(32))
        truth=[]
        for i in range(6):
            # Unknown vertical ordinates, exactly specified horizontal coordinates.
            state=rng.uniform(30,70)
            series=[]
            for _ in range(13 if i<3 else 25):
                state=.6*state+.4*rng.uniform(15,90) if i%3==0 else rng.uniform(20,87)
                series.append(round(state,4))
            truth.append(series)
        encoded=(json.dumps(truth,indent=2)+'\n').encode()
        path.write_bytes(encoded)
        (tmp/'commitment.txt').write_text(hashlib.sha256(encoded).hexdigest()+'\n')
        original(truth)
    elif '--estimates' in sys.argv:
        redraw(json.loads((here/'estimates.json').read_text()))
    else:
        sealed=(here/'truth.json').read_bytes()
        assert hashlib.sha256(sealed).hexdigest()==(here/'commitment.txt').read_text().strip()
        original(json.loads(sealed))
        redraw(json.loads((here/'estimates.json').read_text()))
