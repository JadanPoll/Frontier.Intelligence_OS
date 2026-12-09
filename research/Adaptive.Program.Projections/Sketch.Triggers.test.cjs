'use strict';
// Test the recognizer and selection logic from GitHub-Pocket.user.js, not a
// copied recognizer implementation. Run: node research/Adaptive.Program.Projections/Sketch.Triggers.test.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=__dirname,data=require('./Sketch.Triggers.json');
const syntaxSrc=fs.readFileSync(path.resolve(root,'../../GitHub-Pocket/20.Syntax.js'),'utf8');
const sketchSrc=fs.readFileSync(path.resolve(root,'../../GitHub-Pocket/25.Sketches.js'),'utf8');
const callableName=name=>/^[A-Za-z_$][\w$]*$/.test(name)&&!/^(?:void|bool|char|short|int|long|float|double|signed|unsigned|size_t|u(?:8|16|32|64)|s(?:8|16|32|64)|bool(?:8|16|32)|uint(?:8|16|32|64|_t)|int(?:8|16|32|64|_t))$/.test(name);
const syntax=new Function('callableName',syntaxSrc+'\nreturn pocketSyntax;')(callableName);
const sketches=new Function('pocketSyntax',sketchSrc+'\nreturn pocketSketches;')(syntax);
const engine={blockletTree:syntax.parse,blockletSequenceSketch:sketches.sequence,blockletGuardRun:sketches.guards,blockletAssignmentMatrix:sketches.assignmentMatrix,blockletPriorityMatrix:sketches.priorityMatrix,blockletMatrix:sketches.matrix,blockletTransferMatrix:sketches.transferMatrix,blockletStateWrites:sketches.stateWrites,blockletSwitchTable:sketches.switchTable,blockletCaseInventory:sketches.caseInventory};
const switchChecks=[['assignment',engine.blockletAssignmentMatrix],['priority',engine.blockletPriorityMatrix],['matrix',engine.blockletMatrix],['transfer',engine.blockletTransferMatrix],['stateWrites',engine.blockletStateWrites],['switchTable',engine.blockletSwitchTable],['caseInventory',engine.blockletCaseInventory]];
function chosen(tree) {
 const out=[];
 function walk(ns) {
  for(let i=0;i<ns.length;i++){
   const n=ns[i];
   if(n.kind==='switch'){const sw=switchChecks.find(([,f])=>f(n));if(sw){out.push(sw[0]);continue;}}
   const m=engine.blockletSequenceSketch(ns,i);
   if(m){out.push(m.kind);i+=m.nodes.length-1;continue;}
   const guarded=engine.blockletGuardRun(ns,i);
   if(guarded){out.push('guard');i+=guarded.length-1;continue;}
   walk(n.children);
  }
 }
 walk(tree.children);return out;
}
function parse(body){const lines=('void sample(){\n'+body+'\n}').split('\n');return engine.blockletTree(lines,{start:1,end:lines.length});}
for(const c of data.cases){
 const t=parse(c.body);assert(!t.error,c.id+': '+t.error);
 assert.deepEqual(chosen(t),[c.id],c.id+' does not select exactly the intended sketch');
}
for(const c of data.negativeTests){
 const t=parse(c.body);
 if(c.error){assert.equal(t.error,c.error,c.id);continue;}
 assert(!t.error,c.id+': '+t.error);
 if(c.not)assert(!chosen(t).includes(c.not),c.id+' incorrectly matched '+c.not);
}
console.log(data.cases.length+' positive trigger cases and '+data.negativeTests.length+' negative/boundary cases passed');
