'use strict';
// A projection of native Joern DDG edges, not a new analyzer.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const dir=__dirname,read=n=>fs.readFileSync(path.join(dir,n),'utf8');
const blob=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const basename=s=>String(s||'').split(/[\\/]/).pop();
function project(graph,source,file){
  assert(Array.isArray(graph.nodes)&&Array.isArray(graph.edges),'Unexpected native slice');
  const lines=source.split(/\r?\n/), nodes=new Map();
  for(const n of graph.nodes){
    assert(Number.isSafeInteger(n.id)||typeof n.id==='string','Unsafe Joern node ID');
    assert(!nodes.has(n.id),'Duplicate Joern ID');
    nodes.set(n.id,n);
  }
  const located=n=>n&&basename(n.parentFile)===file&&Number.isInteger(n.lineNumber)&&n.lineNumber>0&&n.lineNumber<=lines.length&&typeof n.code==='string'&&n.code.trim();
  const groups=new Map(),labels={};
  for(const e of graph.edges){
    assert(nodes.has(e.src)&&nodes.has(e.dst),'Dangling native edge');
    labels[e.label]=(labels[e.label]||0)+1;
    if(e.label!=='REACHING_DEF')continue;
    const a=nodes.get(e.src),b=nodes.get(e.dst);
    // Do not collapse same-line or cross-method edges into invented arrows.
    if(!located(a)||!located(b)||a.lineNumber===b.lineNumber||!a.parentMethod||a.parentMethod!==b.parentMethod)continue;
    if(!groups.has(b.id))groups.set(b.id,{consumer:b,producers:[]});
    const g=groups.get(b.id);
    if(!g.producers.some(p=>p.id===a.id))g.producers.push(a);
  }
  const brief=n=>({id:n.id,code:n.code,line:n.lineNumber,method:n.parentMethod,label:n.label});
  const choices=[...groups.values()].map(g=>({consumer:brief(g.consumer),producers:g.producers.sort((a,b)=>a.lineNumber-b.lineNumber||String(a.id).localeCompare(String(b.id))).map(brief)}));
  // Rank only for presentation: distinct source lines, not semantic importance.
  choices.sort((a,b)=>Math.min(4,new Set(b.producers.map(p=>p.line)).size)-Math.min(4,new Set(a.producers.map(p=>p.line)).size)||a.consumer.line-b.consumer.line||String(a.consumer.id).localeCompare(String(b.consumer.id)));
  const native=new Set(graph.edges.filter(e=>e.label==='REACHING_DEF').map(e=>JSON.stringify([e.src,e.dst])));
  for(const g of choices)for(const p of g.producers)assert(native.has(JSON.stringify([p.id,g.consumer.id])),'Projection invented an edge');
  return {choices,labels,nodes:graph.nodes.length,edges:graph.edges.length};
}
function make(name,file,graphFile,expected){
  const source=read(file),sha=blob(source);
  if(expected)assert.equal(sha,expected,'Source snapshot mismatch');
  if(!fs.existsSync(path.join(dir,graphFile)))return {name,file,sha,source,choices:[],labels:{},nodes:0,edges:0,missing:true};
  return {name,file,sha,source,...project(JSON.parse(read(graphFile)),source,file)};
}
function build(){
  const cases=[make('Dependence contrast','source.c','data-flow.json'),make('zlib · inflate.c','zlib.inflate.c','zlib-data-flow.json','787810e5526418f135f3bc4c3edffea460347bb1')];
  // The contrast must yield at least one source-linked edge; do not silently
  // pass a viewer that only displays an empty state. zlib is observational.
  assert(cases[0].choices.length,'No source-backed cross-line REACHING_DEF in contrast; inspect native file paths and edge labels: '+JSON.stringify(cases[0].labels));
  const report=cases.map(({name,file,sha,nodes,edges,labels,choices,missing})=>({name,file,sha,nodes,edges,labels,consumerChoices:choices.length,missing:!!missing,example:choices[0]||null}));
  fs.writeFileSync(path.join(dir,'sketch-summary.json'),JSON.stringify(report,null,2)+'\n');
  // Escape HTML delimiters before embedding untrusted source/graph strings.
  const payload=JSON.stringify(cases).replace(/</g,'\\u003c');
  const html=read('Sketch.html').replace('/*__POCKET_DATA__*/null',()=>payload);
  fs.writeFileSync(path.join(dir,'dependency-sketch.html'),html);
  console.log('Native dependency sketch:',JSON.stringify(report));
}
if(require.main===module)build();
module.exports={project};
