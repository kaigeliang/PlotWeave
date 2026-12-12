"""Download public research fixtures outside the repository. Never redistribute PDFs."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import time

ROOT=Path(sys.argv[1]).resolve()
ROOT.mkdir(exist_ok=True,parents=True)
URL='https://raw.githubusercontent.com/allenai/pdffigures2/3d7ad46753d4a315cccd1c2bcab398380e88c534/evaluation/datasets/conference/'
def fetch(url):
    result=subprocess.run(['curl','-fsSL','--proto','=https','--max-time','28','--max-filesize','30000000',url],capture_output=True)
    return result.stdout if not result.returncode else b''

for filename in ['doc_ids.txt','annotations.json']:
    f=ROOT/filename
    if not f.exists():
        data=fetch(URL+filename)
        assert data,filename
        f.write_bytes(data)

def download(row):
    name,url=row.split()
    assert re.fullmatch(r'[a-z]+\d+_\d+',name)
    path=ROOT/(name+'.pdf')
    if path.exists() and path.read_bytes().startswith(b'%PDF-'):return (name,'cached')
    url=url.replace('http:','https:')
    urls=[url]
    if 'jmlr.' in url:
        vol,fn=url.split('/')[-2:]
        urls.insert(0,'https://proceedings.mlr.press/'+vol+'/'+fn)
    if 'icml-2011' in url:
        urls.insert(0,url.replace('www.icml-2011.org','icml.cc/2011'))
    if 'papers.nips.cc' in url:
        urls.append(url.replace('papers.nips.cc','papers.neurips.cc'))
    for link in urls:
        data=fetch(link)
        if data[:5]==b'%PDF-':
            path.write_bytes(data)
            (ROOT/(name+'.url')).write_text(link+'\n')
            return name,'ok'
    return name,'unavailable'

from collections import Counter
rows=sorted((ROOT/'doc_ids.txt').read_text().splitlines(),key=lambda s:hashlib.sha256(s.encode()).hexdigest())
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    jobs=[pool.submit(download,r) for r in rows if len(sys.argv)<3 or re.match(sys.argv[2],r)]
    counts=Counter()
    for job in concurrent.futures.as_completed(jobs):
        name,state=job.result()
        counts[state]+=1
        if sum(counts.values())%10==0: print(counts,flush=True)
print(counts)
