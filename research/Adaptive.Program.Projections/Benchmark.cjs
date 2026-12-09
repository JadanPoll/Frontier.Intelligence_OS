'use strict';
// No dependencies. Run from repository root:
// node research/Adaptive.Program.Projections/Benchmark.cjs [--json] [--limit=30] [--all]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=__dirname,manifest=require('./Benchmark.sources.json');
const lim=process.argv.find(x=>x.startsWith('--limit='));
const limit=lim?Number(lim.split('=')[1]):30;
if(!Number.isSafeInteger(limit)||limit<=0)throw Error('--limit must be positive');
const all=process.argv.includes('--all'),json=process.argv.includes('--json');
function section(s,a,b){const p=s.indexOf('function '+a+'('),q=s.indexOf('function '+b+'(',p);if(p<0||q<0)throw Error('Pocket boundary missing: '+a);return s.slice(p,q);}
function engine(s){
 const source=[section(s,'surfaceLift','declarationTerms'),section(s,'appleDeclarations','sourceBlocks'),section(s,'sourceBlocks','classifyFunctions'),section(s,'maskedSource','contextFlags')].join('\n');
 const callableName=name=>/^[A-Za-z_$][\w$]*$/.test(name)&&!/^(?:void|bool|char|short|int|long|float|double|signed|unsigned|size_t|u(?:8|16|32|64)|s(?:8|16|32|64)|bool(?:8|16|32)|uint(?:8|16|32|64|_t)|int(?:8|16|32|64|_t))$/.test(name);
 const engineDir=path.resolve(root,'../../GitHub-Pocket');
 const syntaxSrc=fs.readFileSync(path.join(engineDir,'20.Syntax.js'),'utf8');
 const sketchSrc=fs.readFileSync(path.join(engineDir,'25.Sketches.js'),'utf8');
 const syntax=new Function('callableName',syntaxSrc+'\nreturn pocketSyntax;')(callableName);
 const sketches=new Function('pocketSyntax',sketchSrc+'\nreturn pocketSketches;')(syntax);
 const index=new Function('callableName','lexicalSource',source+'\nreturn {maskedSource,surfaceLift,sourceBlocks};')(callableName,()=>true);
 return {...index,blockletTree:syntax.parse,blockletSequenceSketch:sketches.sequence,blockletAssignmentMatrix:sketches.assignmentMatrix,blockletPriorityMatrix:sketches.priorityMatrix,blockletTransferMatrix:sketches.transferMatrix,blockletStateWrites:sketches.stateWrites,blockletMatrix:sketches.matrix,blockletSwitchTable:sketches.switchTable,blockletCaseInventory:sketches.caseInventory};
}
function hash(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
async function readBlob(e){
 const cache=path.join(root,'.cache');fs.mkdirSync(cache,{recursive:true});
 const file=path.join(cache,e.blob+'.src');if(fs.existsSync(file))return fs.readFileSync(file,'utf8');
 const headers={Accept:'application/vnd.github+json','User-Agent':'github-pocket-benchmark'};
 if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
 const response=await fetch('https://api.github.com/repos/'+e.repository+'/git/blobs/'+e.blob,{headers});
 if(!response.ok)throw Error(e.repository+': GitHub HTTP '+response.status);
 const body=await response.json();if(body.encoding!=='base64')throw Error('Unexpected blob encoding');
 const bytes=Buffer.from(body.content.replace(/\s/g,''),'base64');
 const digest=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(digest!==e.blob)throw Error('Blob mismatch: '+e.repository);
 const content=bytes.toString('utf8');fs.writeFileSync(file,content);return content;
}
function motifs(nodes){
 const types={choice:'conditional',loop:'loop',switch:'switch',state:'assignment',call:'call',exit:'exit',compile:'preprocessor'};
 const seen=new Set();function visit(xs){for(const n of xs){if(types[n.kind])seen.add(types[n.kind]);visit(n.children);}}visit(nodes);
 return [...seen].sort();
}
function sketches(nodes,e){
 const out=[];function visit(ns){for(let i=0;i<ns.length;i++){
  const n=ns[i];
  if(n.kind==='switch')for(const [kind,fn] of [['assignment',e.blockletAssignmentMatrix],['priority',e.blockletPriorityMatrix],['transfer',e.blockletTransferMatrix],['stateWrites',e.blockletStateWrites],['matrix',e.blockletMatrix],['switchTable',e.blockletSwitchTable],['caseInventory',e.blockletCaseInventory]]){if(fn(n)){out.push({kind,line:n.start});break;}}
  const m=e.blockletSequenceSketch(ns,i);
  if(m){out.push({kind:m.kind,line:m.nodes[0].start});i+=m.nodes.length-1;continue;}visit(n.children);
 }}visit(nodes);return out;
}
function tally(rows,key){const counts={};for(const r of rows)for(const item of r[key]||[]){const k=typeof item==='string'?item:item.kind;counts[k]=(counts[k]||0)+1;}return counts;}
async function run(){
 const pocket=fs.readFileSync(path.resolve(root,'../../GitHub-Pocket.user.js'),'utf8'),e=engine(pocket);
 const version=pocket.match(/\/\/ @version\s+(\S+)/)?.[1]||'unknown';
 const reports=[],records=[];
 for(const spec of manifest.entries){
  const txt=await readBlob(spec),lines=txt.split('\n'),masked=e.maskedSource(txt,spec.path);
  const units=e.surfaceLift(masked,spec.path),functions=[];
  e.sourceBlocks(masked,spec.path,units,functions,[]);
  const sample=functions.slice().sort((a,b)=>hash(spec.blob+':'+a.name+':'+a.start)-hash(spec.blob+':'+b.name+':'+b.start)).slice(0,all?functions.length:limit).sort((a,b)=>a.start-b.start);
  const local=[];
  for(const fn of sample){
   const tree=e.blockletTree(lines,fn);
   const r={repository:spec.repository,path:spec.path,language:spec.language,domain:spec.domain,
    name:fn.name,start:fn.start,end:fn.end,error:tree.error||null,motifs:[],sketches:[]};
   if(!r.error)try{r.motifs=motifs(tree.children);r.sketches=sketches(tree.children,e);}catch(error){r.error='Recognizer: '+String(error);}
   local.push(r);records.push(r);
  }
  reports.push({repository:spec.repository,path:spec.path,language:spec.language,
   detected:functions.length,sampled:local.length,parsed:local.filter(x=>!x.error).length,
   withSketch:local.filter(x=>x.sketches.length).length,
   failures:local.filter(x=>x.error).map(x=>({name:x.name,line:x.start,error:x.error})),
   sketches:tally(local,'sketches')});
 }
 const good=records.filter(x=>!x.error);
 const result={version,method:'Immutable Git blobs, equal per-file deterministic function sample; recognition is not comprehension.',totals:{
  files:reports.length,detected:reports.reduce((s,r)=>s+r.detected,0),sampled:records.length,
  parsed:good.length,withSketch:good.filter(x=>x.sketches.length).length
 },motifs:tally(good,'motifs'),sketches:tally(good,'sketches'),reports,records};
 if(json){console.log(JSON.stringify(result,null,2));return;}
 console.log('GitHub Pocket '+version,JSON.stringify(result.totals));
 console.log('Common structural motifs:',JSON.stringify(result.motifs));
 console.log('Specialized sketches:',JSON.stringify(result.sketches));
 for(const r of reports){console.log(r.language.padEnd(3),r.repository.padEnd(26),'parsed '+r.parsed+'/'+r.sampled,'sketched '+r.withSketch);for(const f of r.failures.slice(0,2))console.log('  PARSE '+f.name+':'+f.line+' '+f.error);}
 console.log('Run --json for all named source witnesses and parser failures.');
}
module.exports={engine,readBlob,manifest};
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
