'use strict';
// Reviewable source-shape discovery, not semantic equivalence or live runtime inference.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const bench=require('./Benchmark.cjs'),ir=require('./Sketch.IR.cjs'),db=require('./Sketch.OracleDB.cjs');
const root=__dirname,inventoryPath=path.join(root,'Sketch.Inventory.json');
const EXT=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh)$/i;
function arg(name){const v=process.argv.find(x=>x.startsWith('--'+name+'='));return v?v.slice(name.length+3):null;}
function positive(s,label){const n=Number(s);if(!Number.isSafeInteger(n)||n<1)throw Error('Invalid '+label);return n;}
function hash(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function gitHash(source){const b=Buffer.from(source,'utf8');return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');}
function language(pathname){return /\.(?:c|h)$/i.test(pathname)?'C':'C++';}
async function githubJSON(url){
 const headers={Accept:'application/vnd.github+json','User-Agent':'github-pocket-pattern-hunter'};
 if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
 const r=await fetch(url,{headers});if(!r.ok)throw Error('GitHub HTTP '+r.status+' for '+url);
 return r.json();
}
async function inputs(){
 const local=arg('file'),repo=arg('github'),filename=arg('path'),rev=arg('ref')||'HEAD';
 if(local&&repo||filename&&!repo)throw Error('Specify --file OR --github; --path requires --github');
 if(local){
  if(!EXT.test(local))throw Error('Expected C/C++ file');
  const content=fs.readFileSync(local,'utf8');
  const e={repository:'local',path:local,blob:gitHash(content),language:language(local)};
  return {entries:[e],load:async()=>content,mode:'local'};
 }
 if(repo){
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo))throw Error('Invalid --github owner/repo');
  const base='https://api.github.com/repos/'+repo;
  let entries;
  if(filename){
   if(!EXT.test(filename)||filename.includes('..')||filename.startsWith('/'))throw Error('Invalid C/C++ --path');
   const info=await githubJSON(base+'/contents/'+filename.split('/').map(encodeURIComponent).join('/')+'?ref='+encodeURIComponent(rev));
   if(info.type!=='file'||!/^[a-f0-9]{40}$/.test(info.sha))throw Error('Not a Git blob');
   entries=[{repository:repo,path:filename,blob:info.sha,language:language(filename)}];
  }else{
   const tree=await githubJSON(base+'/git/trees/'+encodeURIComponent(rev)+'?recursive=1');
   if(tree.truncated)throw Error('GitHub tree truncated; specify --path or narrower repository');
   const max=positive(arg('max-files')||'12','--max-files');
   entries=(tree.tree||[]).filter(x=>x.type==='blob'&&EXT.test(x.path)&&x.size<=300000&&/^[a-f0-9]{40}$/.test(x.sha))
    .sort((a,b)=>hash(a.path)-hash(b.path)||a.path.localeCompare(b.path)).slice(0,max)
    .map(x=>({repository:repo,path:x.path,blob:x.sha,language:language(x.path)}));
   if(!entries.length)throw Error('No suitable C/C++ source files in repository tree');
  }
  return {entries,load:bench.readBlob,mode:'github'};
 }
 return {entries:bench.manifest.entries,load:bench.readBlob,mode:'corpus'};
}
async function scan({entries=bench.manifest.entries,load=bench.readBlob,limit=30,oracles=db.load(),mode='corpus',frontend='ast-grep'}={}){
 if(!(limit===Infinity||Number.isSafeInteger(limit)&&limit>=1))throw Error('Invalid scan limit');
 if(!['ast-grep','pocket'].includes(frontend))throw Error('Unknown frontend '+frontend);
 const engine=frontend==='pocket'?bench.engine(fs.readFileSync(path.resolve(root,'../../GitHub-Pocket.user.js'),'utf8')):null;
 const treeSitter=frontend==='ast-grep'?require('./Sketch.AstGrep.cjs'):null;
 const groups=new Map(),queryGroups=new Map(),stats={files:0,detected:0,scanned:0,parsed:0,failures:0,occurrences:0,syntaxErrorNodes:0,recoveryAffectedFunctions:0,recoveryAffectedObservations:0,recoveryAffectedQueries:0,queryOccurrences:0};
 const failures=[];
 for(const spec of entries){
  const content=await load(spec),lines=content.split('\n'),functions=[];
  const inspection=treeSitter?treeSitter.inspect(content,spec.path):null;
  if(inspection){
   functions.push(...inspection.functions);
   stats.syntaxErrorNodes+=inspection.syntaxErrors;
  }
  else {
   const masked=engine.maskedSource(content,spec.path);
   engine.sourceBlocks(masked,spec.path,engine.surfaceLift(masked,spec.path),functions,[]);
  }
  const recovery=inspection?.syntaxErrorSpans||[];
  const intersectsRecovery=(a,b)=>recovery.some(([lo,hi])=>lo<=b&&a<=hi);
  stats.files++;stats.detected+=functions.length;
  const selected=limit===Infinity?functions:functions.slice().sort((a,b)=>hash(spec.blob+':'+a.name+':'+a.start)-hash(spec.blob+':'+b.name+':'+b.start)).slice(0,limit);
  stats.scanned+=selected.length;
  for(const fn of selected){
   const tree=treeSitter?{children:fn.children}:engine.blockletTree(lines,fn);
   if(tree.error){stats.failures++;if(failures.length<12)failures.push({repository:spec.repository,path:spec.path,function:fn.name,line:fn.start,error:tree.error});continue;}
   stats.parsed++;
   if(intersectsRecovery(fn.start,fn.end))stats.recoveryAffectedFunctions++;
   for(const m of ir.mine(ir.lift(tree.children))){
    stats.occurrences++;
    const recoveryOverlap=intersectsRecovery(m.span[0],m.span[1]);
    if(recoveryOverlap)stats.recoveryAffectedObservations++;
    let g=groups.get(m.id);
    if(!g){g={id:m.id,type:m.type,count:0,repos:new Set(),files:new Set(),langs:new Set(),examples:[]};groups.set(m.id,g);}
    g.count++;g.repos.add(spec.repository);g.files.add(spec.repository+':'+spec.path);g.langs.add(spec.language);
    if(g.examples.length<5&&!g.examples.some(x=>x.repository===spec.repository&&x.path===spec.path)){
     const excerpt=lines.slice(m.span[0]-1,Math.min(m.span[1],m.span[0]+6)).join('\n').slice(0,500);
     g.examples.push({repository:spec.repository,path:spec.path,blob:spec.blob,function:fn.name,
      span:m.span,excerpt,recoveryOverlap,witness:m.witness.slice(0,4).map(x=>x.replace(/\s+/g,' ').trim().slice(0,110))});
    }
   }
  }
  // Oracle queries are run by upstream ast-grep on the same parsed tree.
  // They are independent evidence from our shallow operation signatures.
  if(inspection)for(const oracle of oracles)for(const rule of oracle.astPatterns||[]){
   const hits=inspection.query(rule);
   if(!hits.length)continue;
   let q=queryGroups.get(oracle.id);
   if(!q){q={oracle:oracle.id,status:oracle.status,occurrences:0,repositories:new Set(),examples:[]};queryGroups.set(oracle.id,q);}
   q.occurrences+=hits.length;q.repositories.add(spec.repository);
   stats.queryOccurrences+=hits.length;
   for(const hit of hits){
    const recoveryOverlap=intersectsRecovery(hit.start,hit.end);
    if(recoveryOverlap)stats.recoveryAffectedQueries++;
    if(q.examples.length<4&&!q.examples.some(x=>x.repository===spec.repository&&x.path===spec.path))
     q.examples.push({repository:spec.repository,path:spec.path,blob:spec.blob,span:[hit.start,hit.end],recoveryOverlap,excerpt:hit.text.slice(0,500)});
   }
  }
 }
 const patterns=[...groups.values()].map(g=>{
  const review=db.classify(g.id,oracles);
  return {signature:g.id,type:g.type,occurrences:g.count,repositories:g.repos.size,files:g.files.size,
   languages:[...g.langs].sort(),status:review.status,oracle:review.oracle,
   examples:g.examples.sort((a,b)=>a.repository.localeCompare(b.repository)||a.path.localeCompare(b.path)||a.span[0]-b.span[0]).slice(0,4)};
 }).sort((a,b)=>(a.status==='unreviewed'?0:1)-(b.status==='unreviewed'?0:1)||b.repositories-a.repositories||b.occurrences-a.occurrences||a.signature.localeCompare(b.signature));
 const structuralQueries=[...queryGroups.values()].map(x=>({...x,repositories:x.repositories.size}))
  .sort((a,b)=>b.repositories-a.repositories||b.occurrences-a.occurrences||a.oracle.localeCompare(b.oracle));
 return {schema:1,irSchema:ir.schema,frontend,mode,corpus:mode==='corpus'?'Pinned Benchmark.sources.json':null,
  warning:'Structural observation only. Unreviewed means absent from the oracle database, not necessarily new, useful, or semantically equivalent.',
  totals:{...stats,signatures:patterns.length,unreviewed:patterns.filter(x=>x.status==='unreviewed').length,oracleRecords:oracles.length,queryOraclesMatched:structuralQueries.length},
  structuralQueries,failures,patterns};
}
async function run(){
 const source=await inputs(),limit=process.argv.includes('--all')?Infinity:positive(arg('limit')||'30','--limit');
 const report=await scan({...source,limit,frontend:arg('frontend')||'ast-grep'});
 const json=JSON.stringify(report,null,2)+'\n',writing=process.argv.includes('--write'),checking=process.argv.includes('--check');
 if(writing||checking){
  if(source.mode!=='corpus'||limit!==Infinity)throw Error('--write/--check only valid on full pinned corpus');
  if(checking){
   if(!fs.existsSync(inventoryPath)||fs.readFileSync(inventoryPath,'utf8')!==json)throw Error('Sketch.Inventory.json is stale: run Sketch.Hunt.cjs --all --write');
   console.log('Oracle inventory matches full pinned corpus');return;
  }
  fs.writeFileSync(inventoryPath,json);console.log('Wrote '+report.totals.signatures+' source-backed signatures');return;
 }
 if(arg('output')){fs.writeFileSync(arg('output'),json);console.log('Wrote '+arg('output'));return;}
 if(process.argv.includes('--json')){console.log(json);return;}
 console.log('Sketch IR '+ir.schema,JSON.stringify(report.totals));
 const unknown=report.patterns.filter(x=>x.status==='unreviewed');
 for(const p of unknown.slice(0,18))console.log(p.repositories+' repos · '+p.occurrences+' sightings · '+p.signature+' · '+p.examples.map(e=>e.repository+':'+e.path+':'+e.span[0]).join(' | '));
 console.log(unknown.length+' unreviewed signatures; inspect --json and update Oracles/ after source review');
}
module.exports={scan,inputs,gitHash};
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
