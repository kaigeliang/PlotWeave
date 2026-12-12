"""Check cross-file consistency and compute paired document-level bootstrap intervals."""
import json
import random
import statistics
import sys
from pathlib import Path

from score import score

root = Path(__file__).parent / 'results'
annotations = json.loads((Path(sys.argv[1]) / 'annotations.json').read_text())
out = {}
seen = set()

def f1(tp, denominator):
    return 2 * tp / max(denominator, 1)

def bounds(values):
    a = sorted(values)
    return [round(a[int(len(a) * p)], 4) for p in (.025, .975)]

def interval(raw, threshold):
    rng = random.Random(43169)
    counts = []
    for name, page in sorted(raw.items()):
        row = []
        for key in ('before', 'after'):
            s = score({name:page}, annotations, key, threshold)
            row += [s.get('tp', 0), s.get('gold', 0)+s.get('pred', 0)]
        counts.append(row)
    distribution, difference = [], []
    for _ in range(10000):
        bt, bd, at, ad = map(sum, zip(*rng.choices(counts, k=len(counts))))
        distribution.append(f1(at, ad))
        difference.append(f1(at, ad) - f1(bt, bd))
    return dict(afterF1=bounds(distribution), pairedGain=bounds(difference))

for split in ('dev', 'test'):
    raw = json.loads((root / (split + '.json')).read_text())
    assert len(raw) == 50 and all(not paper['errors'] for paper in raw.values())
    ids = {paper['sha256'] for paper in raw.values()}
    assert not ids & seen and len(ids) == len(raw)
    seen |= ids
    assert all((int(name.split('_')[-1]) <= 5) == (split == 'dev') for name in raw)
    region_keys = {(doc, int(page), i) for doc, p in raw.items() for page, items in p['pages'].items()
                   for i in range(len(items['after']))}
    data = out[split] = {'documents': len(raw)}
    for t in (.5, .8):
        measures = {k:score(raw, annotations, k, t) for k in ('before', 'after')}
        data[str(t)] = {**measures, 'bootstrap95': interval(raw, t)}
    for mode in ('render', 'agent'):
        rows = [json.loads(s) for s in (root / (split + '-' + mode + '.jsonl')).read_text().splitlines()]
        assert len(rows) == len(region_keys)
        assert {(r['id'],r['page'],r['index']) for r in rows} == region_keys
        assert all('error' not in r and r['inputInk'] > 0 and r['outputInk'] > 0 for r in rows)
        maes = [r['mae'] for r in rows]
        worst = rows[maes.index(max(maes))]
        data[mode] = {
            'count':len(rows), 'images':sum(r['images'] > 0 for r in rows),
            'partialImageOrText':sum(bool(r['stats']['partialImages'] or r['stats']['partialText']) for r in rows),
            'medianMAE':round(statistics.median(maes), 4),
            'worst':{key:worst[key] for key in ('id','page','index','mae')},
            'above10':sum(m>10 for m in maes), 'alternate':sum('fallbackReason' in r for r in rows)
        }
print(json.dumps(out, indent=2))
