'use strict';
// Exercise upstream parser, C/C++ registration, oracle-compatible normalized shapes.
const assert=require('node:assert/strict');
const ast=require('./Sketch.AstGrep.cjs'),ir=require('./Sketch.IR.cjs');
const c='int run(void) { if (!ready) { release(buffer); return ERR; } return 0; }';
const cpp='struct Box { int run() { if (!ready) { release(buffer); return ERR; } return 0; } };';
for(const [filename,source] of [['sample.c',c],['sample.cpp',cpp]]){
 const functions=ast.functions(source,filename);
 assert.equal(functions.length,1,filename+': function not discovered');
 const matches=ir.mine(ir.lift(functions[0].children));
 const hit=matches.find(x=>x.id==='guard:call>exit.return');
 assert(hit,filename+': missing source-backed guard relationship');
 assert(hit.span[0]===1&&hit.span[1]===1,filename+': wrong source line');
 assert(hit.witness.some(x=>x.includes('release(buffer)')),filename+': witness lost');
}
const query=ast.probe(c,'sample.c','if ($COND) { $FUNC($$$ARGS); return $RESULT; }');
assert.equal(query.length,1,'ast-grep metavariable pattern search failed');
assert(query[0].text.includes('release(buffer)'));
assert.equal(ast.lang('file.cc'),'cpp');
assert.equal(ast.lang('file.c'),'c');
console.log('Upstream Tree-sitter C/C++ parsing, normalized source witnesses, and structural metavariable query passed');
