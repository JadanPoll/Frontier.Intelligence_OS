'use strict';
// Consume the actual output schema of the upstream Joern slicers; do not re-derive flow.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const flow=JSON.parse(fs.readFileSync(path.join(__dirname,'data-flow.json'),'utf8'));
const usages=JSON.parse(fs.readFileSync(path.join(__dirname,'usages.json'),'utf8'));
assert(Array.isArray(flow.nodes)&&flow.nodes.length>0,'No Joern data-flow slice nodes');
assert(Array.isArray(flow.edges)&&flow.edges.length>0,'No Joern data-flow slice edges');
assert(flow.nodes.some(n=>n.code&&Number.isInteger(n.lineNumber)),'Missing source-located data-flow witnesses');
for(const e of flow.edges)assert(flow.nodes.some(n=>n.id===e.src)&&flow.nodes.some(n=>n.id===e.dst),'Dangling Joern data-flow edge');
assert(Array.isArray(usages.objectSlices)&&usages.objectSlices.length>0,'No Joern variable-usage slices');
console.log('Verified Joern native JSON slices:',flow.nodes.length,'nodes,',flow.edges.length,'edges,',usages.objectSlices.length,'method usage groups');
