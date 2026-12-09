'use strict';
// End-user reading behavior: collapsed condition -> direct action witnesses -> source jump.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../../GitHub-Pocket');
const syntaxSrc=fs.readFileSync(path.join(dir,'20.Syntax.js'),'utf8');
const sketchesSrc=fs.readFileSync(path.join(dir,'25.Sketches.js'),'utf8');
const reader=fs.readFileSync(path.join(dir,'30.Reader.js'),'utf8');
const syntax=new Function('callableName',syntaxSrc+'\nreturn pocketSyntax;')(n=>/^[A-Za-z_$][\w$]*$/.test(n));
const sketches=new Function('pocketSyntax',sketchesSrc+'\nreturn pocketSketches;')(syntax);
class Element {
 constructor(tag,text,cls){this.tag=tag;this.textContent=text||'';this.className=cls||'';this.children=[];this.dataset={};this.style={};this.attrs={};this.classList={add:s=>this.className+=' '+s};}
 append(...xs){this.children.push(...xs);}
 prepend(...xs){this.children.unshift(...xs);}
 setAttribute(k,v){this.attrs[k]=v;}
}
const el=(a,b,c)=>new Element(a,b,c);
const button=(t,action)=>{const node=new Element('button',t);node.onclick=action;return node;};
const jumps=[];
const begin=reader.indexOf('function buildBlockletView(');
const end=reader.indexOf('const refToggle=button(',begin);
assert(begin>=0&&end>begin,'Reader source renderer not found');
const helpers=reader.slice(0,reader.indexOf('function renderSource(){'));
const makeView=new Function('pocketSyntax','pocketSketches','el','button','jumpTo','paintPinned',
 helpers+reader.slice(begin,end)+'\nreturn buildBlockletView;')(
 syntax,sketches,el,button,(line)=>jumps.push(line),()=>{});
const flat=ns=>ns.flatMap(n=>[n,...flat(n.children)]);
function check(label,body,expected,{expand=false,structural=false}={}){
 const lines=('void f(){\n'+body+'\n}').split('\n');
 const ast=syntax.parse(lines,{start:1,end:lines.length});
 assert(!ast.error,label+': parse error '+ast.error);
 const expanded=new Map();
 if(expand){const visit=ns=>{for(const n of ns){if(n.kind==='branch')expanded.set(n.id,true);visit(n.children);}};visit(ast.children);}
 const view=makeView({start:1,end:lines.length},ast.children,[[1,lines.length]],expanded,true,()=>{},null,false,structural);
 const actions=flat([view]).filter(n=>n.tag==='button'&&/^[↩↓←] /.test(n.textContent));
 assert.deepEqual(actions.map(a=>a.textContent),expected,label);
 return actions;
}
const success=check('call then exit','if (!ready) { release(tmp); return ERR; }\nrun();',['↓ release(tmp)','↩ return ERR']);
success[1].onclick();assert.equal(jumps.at(-1),2,'Source jump must open the exact witnessed line');
check('single exit','if (!ready) return ERR;',['↩ return ERR']);
check('call then state','if (ok) { send(); state=1; }',['↓ send()','← state=1']);
check('realistic library failure arm','if (ret != Z_OK) { ZFREE(strm, state); strm->state = Z_NULL; }',
 ['↓ ZFREE(strm, state)','← strm->state = Z_NULL']);
check('long arm is not summarized','if (bad) { log(); release(tmp); return ERR; }',[]);
check('nested arm is not collapsed','if (bad) { if (x) log(); return ERR; }',['↓ log()']);
check('explicitly expanded','if (bad) { release(tmp); return ERR; }',[],{expand:true});
check('structure mode unchanged','if (bad) { release(tmp); return ERR; }',[],{structural:true});
console.log('8 whiteboard consequence rendering cases and source jump passed');
