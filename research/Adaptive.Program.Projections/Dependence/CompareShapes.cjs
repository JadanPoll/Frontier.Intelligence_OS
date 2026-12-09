'use strict';
// Stronger contrast: exactly the same mined structural signatures, different value provenance.
const fs=require('node:fs'),assert=require('node:assert/strict');
const path=require('node:path');
const ast=require('../Sketch.AstGrep.cjs'),ir=require('../Sketch.IR.cjs');
const source=fs.readFileSync(path.join(__dirname,'source.c'),'utf8');
const functions=ast.functions(source,'source.c').filter(f=>/\b(?:dependent|independent)\b/.test(f.name));
assert.equal(functions.length,2,'Expected exactly two C source definitions');
const motifs=functions.map(f=>ir.mine(ir.lift(f.children)).map(m=>m.id).sort());
assert.deepEqual(motifs[0],motifs[1],'Structural signatures differ; this is not a discriminating dataflow experiment');
assert(motifs[0].length>0,'Empty signature comparison proves nothing');
assert(source.includes('emit(sample)')&&source.includes('emit(literal)'),'Contrast is missing');
console.log('Equal coarse Sketch IR signatures:',JSON.stringify(motifs[0]));
