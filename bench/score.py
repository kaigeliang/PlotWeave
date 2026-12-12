"""One-to-one maximum-cardinality IoU scoring on all annotated pages."""
import json,sys
from pathlib import Path
from collections import Counter

def iou(a,b):
    x=max(0,min(a[2],b[2])-max(a[0],b[0]))
    y=max(0,min(a[3],b[3])-max(a[1],b[1]))
    area=lambda z:(z[2]-z[0])*(z[3]-z[1])
    return x*y/(area(a)+area(b)-x*y+1e-12)

def match(gold,pred,threshold):
    pairs={}
    def step(i,seen):
        for j in sorted(range(len(pred)),key=lambda k:-iou(gold[i]['region_bb'],pred[k])):
            if j in seen or iou(gold[i]['region_bb'],pred[j])<threshold:continue
            seen.add(j)
            if j not in pairs or step(pairs[j],seen):
                pairs[j]=i
                return True
        return False
    for i in range(len(gold)):step(i,set())
    return pairs

def score(raw,ann,key,threshold,verbose=False):
    s=Counter()
    for id,d in raw.items():
        assert set(map(int,d['pages']))==set(ann[id]['pages_annotated'])
        for n,page in d['pages'].items():
            g=[dict(v,region_bb=[c*72/v['dpi'] for c in v['region_bb']]) for v in ann[id]['figures'] if v['page']==int(n)]
            pred=page[key]
            pairs=match(g,pred,threshold)
            s.update(pages=1,gold=len(g),pred=len(pred),tp=len(pairs))
            s.update(v['figure_type'] for v in g)
            s.update('hit'+g[i]['figure_type'] for i in pairs.values())
            if verbose and (len(pairs)<max(len(g),len(pred))):
                print(id,n,'miss',[(v['figure_type'][0],list(map(round,v['region_bb']))) for i,v in enumerate(g) if i not in pairs.values()],'extra',[list(map(round,p)) for j,p in enumerate(pred) if j not in pairs])
    s['precision']=round(s['tp']/max(1,s['pred']),4)
    s['recall']=round(s['tp']/max(1,s['gold']),4)
    s['F1']=round(2*s['tp']/max(1,s['gold']+s['pred']),4)
    return dict(s)

if __name__=='__main__':
    root=Path(sys.argv[1])
    data=json.loads((root/'annotations.json').read_text())
    raw=json.loads(Path(sys.argv[2]).read_text())
    print(len(raw),'PDFs, errors',sum(len(x['errors']) for x in raw.values()))
    for key in ('before','after'):
        for t in (.5,.8):
            print(key,t,score(raw,data,key,t,len(sys.argv)>3 and key=='after' and t==.5))
