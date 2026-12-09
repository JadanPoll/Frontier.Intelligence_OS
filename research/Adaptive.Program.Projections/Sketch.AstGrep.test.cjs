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
const db=require('./Sketch.OracleDB.cjs');
for(const oracle of db.load().filter(x=>x.astPatterns?.length)){
 const code='int oracle(){\n'+oracle.examples[0].snippet+'\nreturn 0;\n}';
 for(const pattern of oracle.astPatterns){
  const matches=ast.probe(code,oracle.examples[0].path,pattern);
  assert(matches.length>0,oracle.id+' ast-grep query did not match its real pinned source witness');
  assert(matches.some(m=>m.text.includes('if')),oracle.id+' lacks anchored conditional');
 }
}

const relaxed=db.load().find(o=>o.id==='guard-call-return').astPatterns[0];
assert.equal(ast.probe('void f(){if(ok){a(); b(); return;}}','test.c',relaxed).length,0,
 'relaxed oracle must not silently ignore a second real call');
console.log('Upstream Tree-sitter C/C++ parsing, normalized source witnesses, and structural metavariable query passed');
