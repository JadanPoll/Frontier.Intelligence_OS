'use strict';
// Validate real Joern output; rejecting the negative case matters more than matching a print.
const fs=require('node:fs'),assert=require('node:assert/strict');
const path=process.argv[2]||__dirname+'/observed.tsv';
const outputPath=process.argv[3]||__dirname+'/observed.json';
const content=fs.readFileSync(path,'utf8').trim().split(/\r?\n/).map(x=>x.split('\t'));
assert.deepEqual(content[0],['schema','1']);
assert.deepEqual(content[1],['engine','joern']);
const results=new Map();
const paths={dependent:[],independent:[]};
for(const parts of content.slice(2)){
 if(parts[0]==='method'){
  assert(parts.length===3,'Method row contract');
  assert(!results.has(parts[1]),'Duplicate method row');
  results.set(parts[1],Number(parts[2]));
 }else if(parts[0]==='flow'){
  assert(parts.length===3,'Flow row contract');
  assert(Object.hasOwn(paths,parts[1]),'Unexpected method '+parts[1]);
  paths[parts[1]].push(parts[2]);
 }else throw Error('Unexpected Joern record '+parts.join('|'));
}
assert(results.get('dependent')>=1,'Joern did not find dependence from input to emit(sample)');
assert.equal(results.get('independent'),0,'Joern falsely claimed value flow from input to emit(literal)');
assert(paths.dependent.some(x=>x.includes('sample')&&x.includes('input')),'Expected concrete data-flow witnesses');
assert.equal(paths.independent.length,0,'Negative must not have flow witnesses');
const report={schema:1,engine:'joern',source:'source.c',positive:{name:'dependent',paths:results.get('dependent'),witnesses:paths.dependent},negative:{name:'independent',paths:0},meaning:'Value dependence of emit argument, not control dependence or executable behavior'};
fs.writeFileSync(outputPath,JSON.stringify(report,null,2)+'\n');
console.log('Confirmed source-to-emit dependence only in dependent; wrote '+outputPath);
