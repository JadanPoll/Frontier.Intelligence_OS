#!/usr/bin/env node
'use strict';
// Four source parts; one installable root userscript; no runtime loaders.
// Edit the parts, then run node GitHub-Pocket/Build.cjs and commit both.
const fs=require('node:fs'),path=require('node:path');
const order=['00.Shell.js','10.Intelligence.js','20.Syntax.js','25.Sketches.js','30.Reader.js'];
const file=path.resolve(__dirname,'../Userscript.GitHub_Pocket.user.js');
const combined=order.map(name=>fs.readFileSync(path.join(__dirname,name),'utf8')).join('');
const old=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
new Function(combined); // Compile-check the installable artifact.
if(process.argv.includes('--check')){
  if(old!==combined){console.error('Pocket build stale: run node GitHub-Pocket/Build.cjs');process.exitCode=1;}
  else console.log('Pocket source and userscript identical');
}else{
  if(old!==combined)fs.writeFileSync(file,combined);
  console.log(old===combined?'Already synchronized':'Regenerated Userscript.GitHub_Pocket.user.js');
}
