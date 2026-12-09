'use strict';
// Source-backed structural IR. Not execution semantics, SSA, CFG, or p-code.
const schema=1;
function operation(n){
 const label=String(n.label||'').trim();
 switch(n.kind){
  case 'call':return 'call';
  case 'state':return /(?:\|=|&=|\^=|\+=|-=|(?<![=!<>])=(?!=))/.test(label)?'assign':'state';
  case 'exit':return 'exit.'+(/^(return|throw|goto|break|continue)\b/.exec(label)?.[1]||'other');
  case 'branch':return /^else\b/.test(label)&&!/^else\s+if\b/.test(label)?'else':'guard';
  case 'choice':return 'choice';
  case 'loop':return 'loop';
  case 'switch':return 'switch';
  case 'case':return 'case';
  case 'compile':return 'compile';
  case 'scope':return 'scope';
  case 'expression':return 'expression';
  case 'statement':return 'statement';
  default:return 'other';
 }
}
function lift(nodes){
 if(!Array.isArray(nodes))throw Error('Frontend must supply an array of nodes');
 return nodes.map(n=>{
  if(!n||typeof n.kind!=='string'||!Array.isArray(n.children)||!Number.isInteger(n.start)||!Number.isInteger(n.end))throw Error('Missing source witness/children');
  return {op:operation(n),label:String(n.witness||n.label||''),span:[n.start,n.end],children:lift(n.children)};
 });
}
function mine(nodes){
 const out=[];
 function visit(ns){
  for(const n of ns){
   if(n.op==='guard'||n.op==='loop'){
    const ops=n.children.map(x=>x.op);
    if(ops.length&&ops.length<=4)out.push({id:n.op+':'+ops.join('>'),type:n.op,span:n.span,witness:[n.label,...n.children.map(x=>x.label)]});
   }
   if(n.op==='choice'){
    const ops=n.children.map(x=>x.op);
    if(ops.length>=2&&ops.length<=5)out.push({id:'choice:'+ops.join('>'),type:'choice',span:n.span,witness:[n.label,...n.children.map(x=>x.label)]});
   }
   visit(n.children);
  }
  for(let i=0;i+2<ns.length;i++){
   const triple=ns.slice(i,i+3),ops=triple.map(x=>x.op);
   if(ops.every(x=>x==='call'||x==='assign'||x.startsWith('exit.')||x==='choice'))
    out.push({id:'run:'+ops.join('>'),type:'run',span:[triple[0].span[0],triple[2].span[1]],witness:triple.map(x=>x.label)});
  }
 }
 visit(nodes);return out;
}
module.exports={schema,operation,lift,mine};
