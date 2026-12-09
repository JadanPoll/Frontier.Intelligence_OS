'use strict';
// Reviewed, source-pinned oracles. An absent signature is not a useful novelty.
const fs=require('node:fs'),path=require('node:path');
const statuses=new Set(['represented','structure','partial','known','declined','investigate']);
const escape=s=>s.replace(/[|\\{}()[\]^$+?.]/g,'\\$&');
function matches(pattern,signature){
 if(pattern===signature)return true;
 if(!pattern.includes('*'))return false;
 // "*" only matches within an operation token, not across a ">" edge.
 return new RegExp('^'+pattern.split('*').map(escape).join('[^>:]+')+'$').test(signature);
}
function load(dir=path.join(__dirname,'Oracles')){
 const files=fs.readdirSync(dir).filter(n=>/\.json$/.test(n)).sort(),records=[],names=new Set();
 for(const name of files){
  const data=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
  if(data.schema!==1||typeof data.id!=='string'||!data.id||names.has(data.id)||!statuses.has(data.status)||typeof data.signature!=='string'||!data.signature||!Array.isArray(data.examples)||!data.examples.length)throw Error('Invalid oracle '+name);
  names.add(data.id);
  for(const e of data.examples)if(!e.repository||!e.path||!/^[a-f0-9]{40}$/.test(e.blob||'')||!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start>e.end||!e.snippet)throw Error('Unpinned witness '+name);
  const templates=[data.signature,...(data.covers||[])];
  if(templates.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid matcher '+name);
  records.push({...data,templates});
 }
 return records;
}
function classify(signature,records){
 let best=null,rank=-1;
 for(const r of records)for(const template of r.templates)if(matches(template,signature)){
  const score=template===signature?10000:template.replace(/\*/g,'').length;
  if(score>rank){best=r;rank=score;}
  else if(score===rank&&best?.id!==r.id)throw Error('Ambiguous oracle coverage '+signature);
 }
 return best?{status:best.status,oracle:best.id,reason:best.generalization||''}:{status:'unreviewed',oracle:null,reason:null};
}
module.exports={load,classify,matches};
