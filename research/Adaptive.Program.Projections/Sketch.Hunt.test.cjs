'use strict';
// Integration: real pinned oracle excerpts -> current parser -> IR -> DB -> CLI.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const ir=require('./Sketch.IR.cjs'),db=require('./Sketch.OracleDB.cjs'),hunter=require('./Sketch.Hunt.cjs');
const dir=__dirname,oracles=db.load(),root=path.resolve(dir,'../../GitHub-Pocket');
const syntaxText=fs.readFileSync(path.join(root,'20.Syntax.js'),'utf8');
const syntax=new Function('callableName',syntaxText+'\nreturn pocketSyntax;')(n=>/^[A-Za-z_$][\w$]*$/.test(n));
assert(oracles.length>=7,'Expected reviewed oracle and negative/partial examples');
for(const oracle of oracles){
 const s=oracle.examples[0].snippet,lines=('int probe(){\n'+s+'\n}').split('\n');
 const tree=syntax.parse(lines,{start:1,end:lines.length});
 assert(!tree.error,oracle.id+' unparseable '+tree.error);
 assert(ir.mine(ir.lift(tree.children)).some(x=>x.id===oracle.signature),oracle.id+' signature drift');
 const known=db.classify(oracle.signature,oracles);
 assert.equal(known.status,oracle.status);
 assert.equal(known.oracle,oracle.id);
}
// Generalized *shape* does not bind identifier names.
assert.equal(db.classify('guard:call>exit.return',oracles).status,'represented');
assert.equal(db.classify('guard:call>call>exit.return',oracles).status,'unreviewed');
assert(db.matches('guard:call>exit.*','guard:call>exit.throw'));
assert(!db.matches('guard:call>exit.*','guard:call>assign'));
// Use actual source fragments, plus one deliberately unmapped contrasting arm.
const early=oracles.find(x=>x.id==='guard-early-return').examples[0].snippet;
const cleanup=oracles.find(x=>x.id==='guard-call-write').examples[0].snippet;
const unknown='if (ok) { send(); flush(); return 0; }';
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'pocket-hunt-'));
try{
 const file=path.join(folder,'sample.c');
 fs.writeFileSync(file,'int process(void) {\n'+early+'\n'+cleanup+'\n'+unknown+'\nreturn 1;\n}\n');
 const proc=spawnSync(process.execPath,[path.join(dir,'Sketch.Hunt.cjs'),'--file='+file,'--all','--json'],{encoding:'utf8'});
 assert.equal(proc.status,0,proc.stderr);
 const data=JSON.parse(proc.stdout);
 assert.equal(data.mode,'local');
 assert.equal(data.totals.parsed,1);
 assert(data.patterns.some(x=>x.signature==='guard:exit.return'&&x.oracle==='guard-early-return'));
 assert(data.patterns.some(x=>x.signature==='guard:call>assign'&&x.oracle==='guard-call-write'));
 assert(data.patterns.some(x=>x.signature==='guard:call>call>exit.return'&&x.status==='unreviewed'));
 assert(data.structuralQueries.some(q=>q.oracle==='guard-early-return'&&q.occurrences>0),'ast-grep query missed early-return oracle');
 assert(data.structuralQueries.some(q=>q.oracle==='guard-call-write'&&q.occurrences>0),'ast-grep query missed call-write oracle');
 const witness=data.patterns.find(x=>x.signature==='guard:call>assign').examples[0];
 assert.equal(witness.blob,hunter.gitHash(fs.readFileSync(file,'utf8')));
 assert(witness.excerpt.includes('ZFREE')&&witness.span[0]>=1);
}finally{fs.rmSync(folder,{recursive:true,force:true});}
console.log('Verified 3 real oracle snippets, generalized matching, local-file CLI, new-pattern detection and pinned source excerpts');
