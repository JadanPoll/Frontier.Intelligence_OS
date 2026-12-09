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
const inspected=ast.inspect(c,'sample.c');
assert.equal(inspected.syntaxErrorSpans.length,inspected.syntaxErrors);
assert.equal(inspected.functions.length,1);
const db=require('./Sketch.OracleDB.cjs');
for(const oracle of db.load().filter(x=>x.astPatterns?.length)){
 const code='int oracle(){\n'+oracle.examples[0].snippet+'\nreturn 0;\n}';
 for(const pattern of oracle.astPatterns){
  const matches=ast.probe(code,oracle.examples[0].path,pattern);
  if(!matches.length){
   const variants=[
    'if ($COND) { $OBJECT->$MEMBER($$ARGS); return; }',
    'if ($COND) { $CALL($$ARGS); return; }',
    'if ($COND) { $$STATEMENTS }',
    'if ($COND) return;',
    'stream->read_cb($$ARGS)',
    'return;'
   ];
   console.log('Oracle query debug',oracle.id,
    variants.map(p=>({pattern:p,matches:ast.probe(code,oracle.examples[0].path,p).length})));
   const api=require('@ast-grep/napi'),tree=api.parse(ast.lang(oracle.examples[0].path),code).root();
   console.log('AST branches',tree.findAll({rule:{kind:'if_statement'}})
    .map(n=>({text:n.text(),children:n.namedChildren().map(c=>({kind:c.kind(),text:c.text().slice(0,110)}))})));
  }
  assert(matches.length>0,oracle.id+' ast-grep query did not match its real pinned source witness');
  assert(matches.some(m=>m.text.includes('if')),oracle.id+' lacks anchored conditional');
 }
}

const precise=db.load().find(o=>o.id==='guard-call-return').astPatterns[0];
assert.equal(ast.probe('void f(){if(ok){a(); b(); return;}}','test.c',precise).length,0,
 'ordered AST oracle must reject an extra real call');
console.log('Upstream Tree-sitter C/C++ parsing, normalized source witnesses, and structural metavariable query passed');
