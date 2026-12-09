'use strict';
// ast-grep/Tree-sitter frontend, for offline Sketch research only.
// Upstream: https://github.com/ast-grep/ast-grep (MIT).
// Grammar packages: https://github.com/ast-grep/langs (ISC).
const {parse,registerDynamicLanguage}=require('@ast-grep/napi');
const c=require('@ast-grep/lang-c'),cpp=require('@ast-grep/lang-cpp'),ir=require('./Sketch.IR.cjs');
registerDynamicLanguage({c:c.default||c,cpp:cpp.default||cpp});
function lang(filename){return /\.(?:c|h)$/i.test(filename)?'c':'cpp';}
function start(n){return n.range().start.line+1;}
function end(n){return n.range().end.line+1;}
function node(kind,n,children=[],label=n.text()){
 return {kind,label,witness:label,start:start(n),end:end(n),children};
}
function body(n){
 if(!n)return [];
 if(n.kind()==='compound_statement')return n.namedChildren().flatMap(statement);
 return statement(n);
}
function statement(n){
 const k=n.kind();
 if(k==='comment'||k.startsWith('preproc_')&&k!=='preproc_call')return [];
 if(k==='compound_statement')return body(n);
 if(k==='if_statement'){
  const yes=n.field('consequence'),alt=n.field('alternative');
  const guard=node('branch',n,[...body(yes)],'if ('+(n.field('condition')?.text()||'?')+')');
  const arms=[guard];
  if(alt){
   const inside=alt.kind()==='else_clause'?(alt.namedChildren()[0]||alt):alt;
   arms.push(node('branch',alt,body(inside),'else'));
  }
  return [node('choice',n,arms,'Conditional')];
 }
 if(['for_statement','while_statement','do_statement','for_range_loop'].includes(k)){
  const b=n.field('body');
  return [node('loop',n,body(b),n.text().slice(0,120))];
 }
 if(k==='switch_statement'){
  return [node('switch',n,body(n.field('body')),n.text().slice(0,110))];
 }
 if(['return_statement','break_statement','continue_statement','goto_statement','throw_statement'].includes(k))
  return [node('exit',n,[],n.text())];
 if(k==='declaration'||k==='field_declaration'){
  return [node('state',n,[],n.text())];
 }
 if(k==='expression_statement'){
  const expr=n.namedChildren()[0];
  if(!expr)return [];
  const ek=expr.kind();
  if(ek==='call_expression')return [node('call',n,[],n.text().replace(/;\s*$/,''))];
  if(['assignment_expression','update_expression'].includes(ek))return [node('state',n,[],n.text().replace(/;\s*$/,''))];
  return [node('statement',n,[],n.text())];
 }
 if(k==='call_expression')return [node('call',n,[],n.text())];
 if(k==='assignment_expression'||k==='init_declarator')return [node('state',n,[],n.text())];
 if(k==='case_statement')return [node('case',n,n.namedChildren().flatMap(statement),n.text().slice(0,100))];
 // Unknown syntax stays visible as a source-backed, opaque statement, not silently dropped.
 return [node('statement',n,[],n.text())];
}
function inspect(source,filename){
 const root=parse(lang(filename),source).root();
 const defs=root.findAll({rule:{kind:'function_definition'}});
 const funcs=defs.map(f=>({
  name:f.field('declarator')?.text().replace(/\s+/g,' ').slice(0,110)||'anonymous',
  start:start(f),end:end(f),children:body(f.field('body')),source:f
 }));
 const errorNodes=root.findAll({rule:{kind:'ERROR'}});
 return {functions:funcs,syntaxErrors:errorNodes.length,syntaxErrorSpans:errorNodes.map(n=>[start(n),end(n)]),
  query:pattern=>{
   const direct=pattern?.directActions;
   const matcher=direct?{rule:pattern.rule}:pattern;
   const hits=root.findAll(matcher).filter(n=>{
    if(!direct)return true;
    // A native ast-grep rule selects the candidate. Its direct named AST
    // children must exactly satisfy the source-backed oracle action order.
    const structure=statement(n)[0],first=structure?.kind==='choice'?structure.children[0]:null;
    const actual=first?.children.map(x=>ir.operation(x))||[];
    return actual.length===direct.length&&actual.every((op,i)=>op===direct[i]);
   });
   return hits.map(n=>({text:n.text(),start:start(n),end:end(n)}));
  }};
}
function functions(source,filename){return inspect(source,filename).functions;}
function probe(source,filename,pattern){return inspect(source,filename).query(pattern);}
module.exports={inspect,functions,probe,lang};
