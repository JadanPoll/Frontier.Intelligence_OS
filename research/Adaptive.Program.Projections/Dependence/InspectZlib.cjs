'use strict';
// A real-library result may legitimately have no Joern data-flow slice.
// Persist the absence instead of inventing relationships or failing on ENOENT.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=__dirname,read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const uses=read('zlib-usages.json');
assert(uses&&Array.isArray(uses.objectSlices),'Unexpected Joern variable-usage JSON schema');
const ddgPath=path.join(dir,'zlib-data-flow.json');
const hasDdg=fs.existsSync(ddgPath);
const ddg=hasDdg?read('zlib-data-flow.json'):null;
if(hasDdg){
 assert(ddg&&Array.isArray(ddg.nodes)&&Array.isArray(ddg.edges),'Unexpected Joern data-flow JSON schema');
}
const name=x=>x.fullName||x.methodFullName||x.methodName||x.name||null;
const samples=uses.objectSlices.slice(0,5).map(m=>({
 method:name(m),
 location:{file:m.fileName||null,line:Number.isInteger(m.lineNumber)?m.lineNumber:null},
 snippet:typeof m.code==='string'?m.code.slice(0,160):null,
 groups:Array.isArray(m.slices)?m.slices.length:null
}));
const nodes=ddg?.nodes.length||0,edges=ddg?.edges.length||0;
const summary={
 schema:1,
 engine:'joern',
 fixture:{repository:'madler/zlib',path:'inflate.c',blob:'787810e5526418f135f3bc4c3edffea460347bb1',requestedFunction:'inflateInit2_'},
 experiment:'Unfiltered data-flow slice of standalone, pinned source file versus method-filtered variable usages.',
 dataFlow:{status:hasDdg?(nodes&&edges?'present':'empty'):'empty',nodes,edges},
 variableUsages:{status:uses.objectSlices.length?'present':'empty',methodGroups:uses.objectSlices.length,examples:samples},
 qualification:'A missing slice is an observed absence under this Joern invocation, not proof that the source lacks data dependencies. Pinned source is parsed without the full zlib include/build context.'
};
fs.writeFileSync(path.join(dir,'zlib-summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log('Pinned zlib Joern:',summary.dataFlow.status,nodes,'nodes',edges,'edges;',summary.variableUsages.methodGroups,'variable-usage groups');
console.log('Method witnesses:',JSON.stringify(samples.map(x=>x.method)));
