// The test split stays unopened until the detector has been frozen.
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import m from '../dist/runtime.mjs';
import {pdfTools} from '../web/pdf.mjs';
import core from '../dist/engine.cjs';
const [root,split,out,original]=process.argv.slice(2);
if(!['dev','test'].includes(split))throw Error('usage: node bench/scan.mjs DIR dev|test OUT.json [BASELINE.cjs]');
const baseline=original?(await import(original)).default:{detect:core.basic};
const data=JSON.parse(read(join(root,'annotations.json')));
const pdf=pdfTools(m,core), results={};
mkdirSync(join(root,'cache'),{recursive:true});
for(const id of Object.keys(data).sort()){
  if((Number(id.split('_')[1])<=5)!==(split==='dev'))continue;
  const path=join(root,id+'.pdf');
  if(!existsSync(path))continue;
  const file=read(path),hash=createHash('sha256').update(file).digest('hex');
  let doc;
  const record=results[id]={sha256:hash,source:read(join(root,id+'.url'),'utf8').trim(),pages:{},errors:[]};
  try {
    doc=m.Document.openDocument(file,'application/pdf');
    record.count=doc.countPages();
    for(const n of data[id].pages_annotated){
      const empty={before:[],after:[]};record.pages[n]=empty;
      let page;
      try {
        const cache=join(root,'cache',hash+'-v2-'+n+'.gz');
        let features;
        if(existsSync(cache))features=JSON.parse(gunzipSync(read(cache)));
        else{
          page=doc.loadPage(n-1);
          const {marks,w,h}=pdf.inspect(page);
          features={marks,w,h};
          write(cache,gzipSync(JSON.stringify(features)));
        }
        const {marks,w,h}=features;
        for(const [name,engine] of [['before',baseline],['after',core]]){
          const groups=JSON.parse(engine.detect(JSON.stringify(marks),w,h));
          if(groups.error){record.errors.push([n,name,groups.error]);continue}
          empty[name]=groups.map(r=>[r.l,r.t,r.r,r.b]);
        }
      }catch(e){record.errors.push([n,String(e)])}
      finally{page?.destroy()}
    }
  }catch(e){record.errors.push([0,String(e)])}
  finally{doc?.destroy()}
  write(out,JSON.stringify(results));
}
console.log(split,Object.keys(results).length,'documents');
