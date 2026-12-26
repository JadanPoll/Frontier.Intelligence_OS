  function blockletInlineCalls(n){
    return /^(?:state|statement|expression|exit)$/.test(n.kind)&&n.children.length>0&&n.children.every(c=>c.kind==='call'&&!c.children.length&&c.raw&&n.label.replace(/\s+/g,'').includes(c.raw+'('));
  }
  function blockletBrowseRange(scope,ranges,dir,gap){
    const a=ranges[0]?.[0]||scope.start,b=ranges.at(-1)?.[1]||a;
    const size=Math.max(8,Math.min(36,ranges.reduce((k,[x,y])=>k+y-x+1,0)||14));
    const start=gap?(gap[1]<a?Math.max(gap[0],gap[1]-size+1):gap[0]):dir<0?Math.max(scope.start,a-size):Math.min(Math.max(scope.start,scope.end-size+1),b+1);
    const lo=Math.max(scope.start,Math.min(scope.end,start));return [[lo,Math.min(scope.end,lo+size-1)]];
  }
  function blockletDragIntent(dx,dy){return Math.abs(dx)>=16&&Math.abs(dx)>1.45*Math.abs(dy);}
  function blockletDropInside(x,y,rect){return x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;}
  function renderSource(){
 const f=current,pre=el('pre',undefined,'source'),regions=f.regions||[],blocks=f.blocks||[],roles=f.roles||[],lines=f.text.split('\n'),jump=f.jump,allGlossary=fileGlossary(f),domain=f.domain||'',functions=domain?f.scopes||[]:f.functions||f.structure||[];
 const isLandmark=t=>t.evidence==='subject'||t.evidence==='object'||t.evidence==='function'||functions.some(u=>u.name===t.raw);
 const landmarks=allGlossary.filter(isLandmark),glossary=landmarks.length?landmarks:allGlossary,cueMap=domain?new Map():structuralCueMap(f.text,f.entry.path,functions);
 const associations=domain?{fields:[],dispatch:[],guards:[]}:f.associations||structuralAssociations(maskedSource(f.text,f.entry.path),f.entry.path,functions);
 const containers=domain==='rtl'?functions.filter(x=>x.container):domain?[]:f.containers||(()=>{const out=[];sourceBlocks(maskedSource(f.text,f.entry.path),f.entry.path,f.structure||[],null,out);f.containers=out;return out;})();
 const ownerByName=new Map(functions.map(u=>[u.name,u]));
 const assignments=new Map(associations.fields.filter(x=>x[2]==='write'&&x[4]).map(x=>[x[0]+'|'+x[1],x[4]]));
 for(const d of associations.dispatch){const u=ownerByName.get(d.owner);if(u&&d.line>=u.start&&d.line<=u.end)cueMap.get(u.start)?.push({kind:'dispatch',raw:d.table,hits:[d.line],writes:[]});}
 const guardOrdinals=new Map(),guardOffsets=[0];for(const line of lines)guardOffsets.push(guardOffsets.at(-1)+line.length+1);
 for(const g of associations.guards){const ordinal=guardOrdinals.get(g.line)||0;guardOrdinals.set(g.line,ordinal+1);const u=ownerByName.get(g.owner);if(u&&g.line>=u.start&&g.line<=u.end){const detail=conditionSource(lines,g.line,ordinal,f.text,guardOffsets[g.line-1]);cueMap.get(u.start)?.push({kind:'guard',raw:g.condition,fullCondition:detail?.condition||g.condition,following:detail?.following||'',hits:[g.line],writes:[]});}}
 const logicalDirectives=directiveGroups(f),configSymbols=configurationSymbols(f,logicalDirectives);
 const lexicalRows=()=>glossary.map(t=>({kind:'lexical',name:t.raw||t.label,start:t.line,end:t.line,detail:'Lexical witness',original:t}));
 let indexRowsKey=null,indexRowsCache=[];
 function sourceRows(){const key=keys.slice().sort().join('|');if(indexRowsKey!==key){indexRowsKey=key;indexRowsCache=domain&&!keys.length?lexicalRows():sourceIndexRows(f,keys,functions,containers,configSymbols,logicalDirectives);if(!indexRowsCache.length&&!keys.length)indexRowsCache=lexicalRows();}return indexRowsCache;}
 const boundaries=new Set([0,lines.length]),nodes=new Map(),chunks=[],termButtons=[],legendButtons=[],keys=f.focusKinds||(f.focusKinds=[]);
 if(f.focusFold===undefined)f.focusFold=true;
 const jumpLine=jump?Math.max(1,Math.min(lines.length,jump.line||1)):null;
 for(const r of [...regions,...blocks,...roles]){boundaries.add(r.start-1);boundaries.add(r.end);}for(const r of roles)boundaries.add(r.start);
 for(const g of logicalDirectives)for(const [a,b] of g.parts){boundaries.add(a-1);boundaries.add(b);}
 if(jumpLine){boundaries.add(jumpLine-1);boundaries.add(jumpLine);}
 const sorted=[...boundaries].sort((a,b)=>a-b);
 for(let i=0;i<sorted.length-1;i++){
   const a=sorted[i],b=sorted[i+1],r=regions.find(r=>a>=r.start-1&&a<r.end),isJump=jumpLine===a+1,chunk=el('span',undefined,'source-chunk'+(r?' vocab-region':'')+(isJump?' source-jump':''));
   const block=domain?blocks.filter(x=>a+1>=x.start&&a+1<=x.end).sort((x,y)=>(x.end-x.start)-(y.end-y.start))[0]:blocks.find(x=>a+1>=x.start&&a+1<=x.end);if(block){chunk.dataset.block=block.kind;chunk.dataset.blockStart=String(a+1===block.start);}
   const gutter=el('span',Array.from({length:b-a},(_,j)=>String(a+j+1)).join('\n'),'source-gutter');gutter.setAttribute('aria-hidden','true');
   const code=el('span',undefined,'source-code');glossaryMarks(code,lines,a,b,glossary.filter(isLandmark));
   const role=roles.find(x=>x.start===a+1);if(role){gutter.dataset.role=role.kind;const chip=el('span',undefined,'function-role');chip.dataset.role=role.kind;chip.dataset.label=ROLE_LABELS[role.kind]+(role.secondary?' · '+ROLE_LABELS[role.secondary.kind]:'');chip.title=role.name+' · heuristic: '+role.signals.concat(role.witness.map(x=>x[0])).join(', ');chip.setAttribute('aria-label',chip.dataset.label);code.append(chip);}
   chunk.append(gutter,code);nodes.set(a+1,chunk);chunks.push({a:a+1,b,node:chunk});pre.append(chunk);
 }
 const endSpace=el('span',undefined,'source-end-space');endSpace.setAttribute('aria-hidden','true');pre.append(endSpace);
 read.append(pre);vocabStrip.hidden=false;
 const overlaps=(a,b,r)=>a<=r[1]&&b>=r[0];
 function activeDirectiveGroups(){return configSymbols.find(x=>x.name===f.focusSymbol)?.groups||logicalDirectives;}
 function selectedRanges(){return f.focusSymbol&&keys.includes('block:directive')?contiguousRanges([...focusRanges(f,keys.filter(k=>k!=='block:directive')),...activeDirectiveGroups().flatMap(g=>g.parts)]):focusRanges(f,keys);}
 let ranges=selectedRanges(),gaps=[],layout=[],scheduled=false,lastVisible=[];
 const group=el('div',undefined,'overview-words beacon-map'),local=el('div',undefined,'local-beacons');let localSignature='';
 let activeScope=null,refSignature='',selectedCue=null,selectedRemote=null,directionEpoch=-1,directionScope=null,directions=[];
 const scope=button('File scope',()=>{if(activeScope)jumpTo(activeScope.start,activeScope.name,{start:activeScope.start,end:activeScope.end});},'Current detected function · tap to jump to its declaration');
 scope.className='beacon-scope';scope.disabled=true;
 const footerScope=button('',()=>{if(activeScope)jumpTo(activeScope.start,activeScope.name,{start:activeScope.start,end:activeScope.end});},'Current detected function · tap to jump to its declaration');footerScope.className='footer-scope';footerScope.hidden=true;
 let rtlSelected=null,expandedCondition=null;
 const canBlocklets=!domain&&pocketSyntax.supported(f.entry.path)&&functions.length>0,blockletCache=new Map(),blockletExpanded=new Map();
 let landmarkScope=null,landmark=null,landmarkDismissed=new Set();
 const blockToggle=button('▤',()=>{
   blockletsEnabled=!blockletsEnabled;
   try{localStorage.setItem('github-pocket-blocklets-v1',blockletsEnabled?'on':'off');}catch{}
   selectedCue=null;selectedRemote=null;expandedCondition=null;refLens=false;cancelNativeRef();refSignature='';refPaint=null;localSignature='';paintRefRows();update();measure();
 },'Toggle blocklets / flat glossary');
 blockToggle.className='blocklet-toggle';blockToggle.hidden=!canBlocklets;blockToggle.setAttribute('aria-label','Toggle blocklets / flat glossary');
 const blockWhole=button('Whole function',()=>{const u=activeScope,expanded=u&&blockletExpanded.get(u.start);if(!expanded)return;expanded.set('root:all',!expanded.get('root:all'));localSignature='';paintBlocklets(u);},'Toggle all top-level blocklets in this function');
 blockWhole.className='blocklet-whole';blockWhole.hidden=true;
 const blockPin=button('←',()=>{if(!activeScope)return;if(!blockletSide.hidden){closeBlockletSide();blockPin.setAttribute('aria-pressed','false');return;}paintPinned(activeScope);},'Send current function blocklets to directory pane');
 blockPin.className='blocklet-pin';blockPin.hidden=true;
 // Pointer capture starts only after a deliberate horizontal movement.
 // A completed drag must not also activate the button it started on.
 prepareBlockletSurface(local);prepareBlockletSurface(blockletSide);
 function wireBlockletDrag(tree,surface,onDrop,canStart){
   let drag=null;
   tree.addEventListener('pointerdown',e=>{
     if(!e.isPrimary||e.button!==0||!canStart())return;
     let top=e.target;while(top&&top!==tree&&!top._blockletRoot)top=top.parentElement;
     drag={id:e.pointerId,x:e.clientX,y:e.clientY,root:top?._blockletRoot,active:false};
   });
   tree.addEventListener('pointermove',e=>{
     if(!drag||e.pointerId!==drag.id)return;
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(!drag.active&&blockletDragIntent(dx,dy)){drag.active=true;try{tree.setPointerCapture(e.pointerId);}catch{}tree.dataset.dragging='true';}
     if(drag.active&&e.cancelable)e.preventDefault();
   });
   tree.addEventListener('pointercancel',()=>{drag=null;delete tree.dataset.dragging;});
   tree.addEventListener('pointerup',e=>{
     if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;delete tree.dataset.dragging;
     const dx=e.clientX-d.x,dy=e.clientY-d.y;
     if(!d.active&&!blockletDragIntent(dx,dy))return;
     dragSuppress.set(surface,{time:Date.now(),x:e.clientX,y:e.clientY});
     e.preventDefault();e.stopPropagation();onDrop(d,dx,dy,e);
   });
 }
 function paintPinned(u,subtree,gap){
   let tree=blockletCache.get(u.start);if(!tree){tree=pocketSyntax.parse(lines,u);blockletCache.set(u.start,tree);}if(tree.error)return;
   const nodes=Array.isArray(subtree)?subtree:subtree?[subtree]:tree.children,expanded=new Map();
   const scope={start:nodes[0]?.start||u.start,end:nodes.at(-1)?.end||u.end};
   let view=gap?blockletBrowseRange(scope,lastVisible,0,gap):lastVisible.filter(([a,b])=>a<=scope.end&&b>=scope.start).map(([a,b])=>[Math.max(a,scope.start),Math.min(b,scope.end)]);
   if(!view.length)view=[[scope.start,Math.min(scope.end,scope.start+19)]];
   const bar=el('div',undefined,'blocklet-side-bar'),name=el('strong',subtree?nodes.length===1?pocketSyntax.face(nodes[0]).text:u.name+'() · selection':u.name+'()'),target=el('div',undefined,'blocklet-side-scroll');
   const close=()=>{closeBlockletSide();blockPin.setAttribute('aria-pressed','false');};
   let structural=false;
   const mode=button('Sketch',()=>{structural=!structural;mode.textContent=structural?'Structure':'Sketch';mode.setAttribute('aria-pressed',String(structural));redraw();},'Switch between compressed sketches and original block structure without moving source');
   mode.className='blocklet-side-mode';mode.setAttribute('aria-pressed','false');
   bar.append(name,mode,button('×',close,'Restore directory pane'));blockletSide.replaceChildren(bar,target);blockletSide.hidden=false;nav.classList.add('blocklet-pinned');blockPin.setAttribute('aria-pressed','true');
   function browse(dir,gap){view=blockletBrowseRange(scope,view,dir,gap);expanded.clear();redraw();target.scrollTop=0;}
   function redraw(){const y=target.scrollTop,tree=buildBlockletView(u,nodes,view,expanded,true,redraw,browse,true,structural);
     wireBlockletDrag(tree,blockletSide,(d,dx)=>{if(Math.abs(dx)>45&&tree.querySelector('.blocklet-gap,.blocklet-fold[aria-expanded="false"]'))browse(dx<0?1:-1);},()=>!!tree.querySelector('.blocklet-gap,.blocklet-fold[aria-expanded="false"]'));
     target.replaceChildren(tree);target.scrollTop=y;}
   redraw();
 }
 function blockletMode(){return canBlocklets&&blockletsEnabled&&!refLens&&!selectedCue&&!expandedCondition;}
 function paintBlocklets(u){
   const enabled=blockletMode();beaconFooter.dataset.blocklets=String(enabled);blockToggle.setAttribute('aria-pressed',String(enabled));local.classList.toggle('blocklet-view',enabled);blockWhole.hidden=!enabled||!u;blockPin.hidden=!enabled||!u;
   if(!enabled){beaconFooter.dataset.empty='false';return false;}
   local.hidden=false;local.classList.remove('reference-beacons');
   if(!u){beaconFooter.dataset.empty='true';landmarkScope=null;landmark=null;landmarkDismissed.clear();const sig='blocklets:outside';if(localSignature!==sig){localSignature=sig;local.replaceChildren(el('span','Outside a detected function','ref-label'));}return true;}
   let tree=blockletCache.get(u.start);if(!tree){tree=pocketSyntax.parse(lines,u);blockletCache.set(u.start,tree);}
   if(tree.error){beaconFooter.dataset.empty='true';blockWhole.hidden=true;blockPin.hidden=true;const sig='blocklets:error:'+u.start;if(localSignature!==sig){localSignature=sig;local.replaceChildren(el('span',tree.error+' · use flat glossary','ref-label'));}return true;}
   beaconFooter.dataset.empty='false';
   let expanded=blockletExpanded.get(u.start);if(!expanded){expanded=new Map();blockletExpanded.set(u.start,expanded);}
   const view=lastVisible,all=!!expanded.get('root:all');
   if(landmarkScope!==u.start){landmarkScope=u.start;landmark=null;landmarkDismissed.clear();}
   if(!all)landmark=pocketSketches.landmark(tree.children,view,landmark,landmarkDismissed);
   const activeLandmark=all||landmark&&expanded.get('root:sketch:'+tree.children.indexOf(landmark.nodes[0]))?null:landmark;
   const sig='blocklets:'+u.start+'|'+view.map(r=>r.join(':')).join(',')+'|'+all+'|'+(activeLandmark?.id||'');if(sig===localSignature)return true;localSignature=sig;
   const redraw=()=>{localSignature='';paintBlocklets(u);};
   blockWhole.textContent=all?'Viewport':'Whole function';blockWhole.setAttribute('aria-pressed',String(all));
   const treeBox=buildBlockletView(u,tree.children,view,expanded,all,redraw,null,false,false,activeLandmark,()=>{
     if(landmark)landmarkDismissed.add(landmark.id);landmark=null;redraw();
   });
   wireBlockletDrag(treeBox,local,(d,dx,dy,e)=>{if(dx< -45&&blockletDropInside(e.clientX,e.clientY,nav.getBoundingClientRect()))paintPinned(u,d.root);},()=>true);
   const scroll=local.scrollTop;local.replaceChildren(treeBox);local.scrollTop=scroll;return true;
 }
 function buildBlockletView(u,roots,view,expanded,all,redraw,browse,pinned,structural=false,anchor=null,dismissAnchor=null){
   const hits=n=>pocketSketches.intersects(n,view),treeBox=el('div',undefined,'blocklet-tree');
   function jump(n){jumpTo(n.start,n.raw||n.label,{start:n.start,end:n.end});}
   function depthAccent(e,depth){e.dataset.depth=String(depth%5);}
   function chip(text,n,cls){const b=button(text,()=>jump(n),'Source · L'+n.start+'–'+n.end+' · '+(n.witness||n.label));b.className=cls;return b;}
   function sketchBox(depth){const b=el('div',undefined,'blocklet-node blocklet-factor blocklet-matrix');depthAccent(b,depth);return b;}
   function caseLabel(th,r){const labels=r.labels;if(labels.length>1)th.append(el('span','{'));for(let i=0;i<labels.length;i++){if(i)th.append(el('span',', '));th.append(chip(pocketSyntax.face(labels[i]).text,labels[i],'blocklet-label'));}if(labels.length>1)th.append(el('span','}'));}
   function tableGrid(box,headers){
     const sc=el('div',undefined,'blocklet-matrix-scroll'),t=el('table'),head=el('tr');for(const h of headers){const th=el('th',h);head.append(th);}t.append(head);sc.append(t);box.append(sc);return t;
   }
   function valueCell(tr,value,n){
     const td=el('td');if(n){const b=chip(value==='true'?'✓':value==='false'?'0':value,n,'blocklet-label blocklet-cell');if(value==='true'||value==='false')b.dataset.code=value==='true'?'A':'neutral';b.title=n.label+' · L'+n.start;td.append(b);}else td.textContent='—';tr.append(td);
   }
   function assignmentSketch(n,m,depth){
     const b=sketchBox(depth);b.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'));
     const t=tableGrid(b,['Case',...m.columns]);
     for(const r of m.rows){const tr=el('tr'),th=el('th');caseLabel(th,r);tr.append(th);for(const k of m.columns){const w=r.cells.get(k);valueCell(tr,w?.rhs,w?.node);}t.append(tr);}
     b.append(el('span','✓ true · 0 false · — no listed write · assignments in column order','blocklet-shared'));return b;
   }
   function prioritySketch(n,m,depth){
     const b=sketchBox(depth);b.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'),el('span',m.lhs+' = · first matching condition','blocklet-shared'));
     const t=tableGrid(b,['Case',...m.guards.map((_,i)=>String.fromCharCode(65+i))]);
     for(const r of m.rows){const tr=el('tr'),th=el('th');caseLabel(th,r);tr.append(th);for(let i=0;i<m.guards.length;i++)valueCell(tr,r.cells[i]?.rhs,r.cells[i]?.node);t.append(tr);}
     const legend=el('div',undefined,'blocklet-matrix-legend');for(let i=0;i<m.guards.length;i++)legend.append(el('div',String.fromCharCode(65+i)+' · '+m.guards[i]));b.append(legend);
     if(m.rows.some(r=>r.fallthrough))b.append(el('span','Last matching case falls through to break-only default','blocklet-shared'));return b;
   }
   function sequenceSketch(m,depth){
     const b=sketchBox(depth);
     if(m.kind==='literal'){
       b.append(el('span','← '+m.value+' · '+m.nodes.length+' consecutive writes','blocklet-shared'));
       const row=el('div',undefined,'blocklet-children');m.nodes.forEach((n,i)=>row.append(chip(m.names[i],n,'blocklet-label')));b.append(row);
     }else if(m.kind==='exits'){
       b.append(el('span','↩ '+m.mode+' · ordered exit guards','blocklet-shared'));
       const t=tableGrid(b,['Condition','Value / target']);for(const r of m.rows){const tr=el('tr');valueCell(tr,r.guard,r.branch);valueCell(tr,r.value,r.exit);t.append(tr);}
     }else if(m.kind==='extract'){
        b.append(el('span',m.source+' >> offset & '+m.mask+' → destinations','blocklet-shared'));
        const t=tableGrid(b,['>> offset','Destination']);
        for(const f of m.fields){const tr=el('tr');valueCell(tr,String(f.shift),f.node);valueCell(tr,f.dst,f.node);t.append(tr);}
        b.append(el('span','Exact shifts and mask · symbolic mask width unresolved · source order retained','blocklet-shared'));
      }else if(m.kind==='pack'){
        b.append(el('span',m.dest+' ← OR-composed source terms','blocklet-shared'));
        const t=tableGrid(b,['Source','<< offset']);
        for(const f of m.fields){const tr=el('tr');valueCell(tr,f.source,f.node);valueCell(tr,String(f.shift),f.node);t.append(tr);}
        b.append(el('span','Exact shifts · no assumed widths, disjointness or byte order','blocklet-shared'));
      }else if(m.kind==='masks'){
       b.append(el('span',m.target+' '+m.op+' · '+m.nodes.length+' ordered operations','blocklet-shared'));
       const row=el('div',undefined,'blocklet-children');for(const r of m.rows)row.append(chip(r.value,r.node,'blocklet-label'));b.append(row);
     }else if(m.kind==='transform'){
       b.append(el('span',m.name+'(input) → destination','blocklet-shared'));
       const t=tableGrid(b,['Input','Destination']);for(const r of m.rows){const tr=el('tr');valueCell(tr,r.arg,r.node);valueCell(tr,r.dst,r.node);t.append(tr);}
     }else if(m.kind==='split'){
       b.append(el('span','Repeated direct / shifted writes','blocklet-shared'));
       const t=tableGrid(b,['Expression','Direct destination','>> '+m.shift+' destination']);for(const r of m.rows){const tr=el('tr');valueCell(tr,r.source,r.a);valueCell(tr,r.direct,r.a);valueCell(tr,r.shifted,r.b);t.append(tr);}
       b.append(el('span','Exact expressions · no inferred register width','blocklet-shared'));
     }else if(m.kind==='producer'){
       b.append(el('span',m.temp+' ← expression → '+m.name+'('+m.common.map(x=>x===null?'·':x).join(', ')+')','blocklet-shared'));
       const t=tableGrid(b,['Expression',...m.vary.map(k=>'arg '+(k+1))]);for(const r of m.rows){const tr=el('tr');valueCell(tr,r.expr,r.a);for(const k of m.vary)valueCell(tr,r.args[k],r.b);t.append(tr);}
       b.append(el('span','Each row executes its assignment then call','blocklet-shared'));
     }else if(m.kind==='aligned'){
       b.append(el('span','Aligned variants · '+m.groups.length+' branches · '+m.shared+' shared-shape rows','blocklet-shared'));
       const t=tableGrid(b,['Operation / template',...m.groups.map((g,i)=>'V'+(i+1))]);
       const header=el('tr');header.append(el('th','Guard'));for(const g of m.groups)valueCell(header,pocketSyntax.face(g.b).text,g.b);t.append(header);
       for(const r of m.rows){
         const tr=el('tr'),th=el('th',r.template);th.className='blocklet-aligned-label';th.style.paddingLeft=(3+Math.min(r.depth,5)*5)+'px';tr.append(th);
         for(const c of r.cells){if(c){const v=r.slots.length?r.slots.map(k=>c.parts.values[k]).join(' · '):'✓';valueCell(tr,v,c.node);}else valueCell(tr,'',null);}t.append(tr);
       }
       b.append(el('span','‹n› = differing numeric slot · ✓ = same displayed operation · — = no aligned operation; alignment is syntactic, not equivalence','blocklet-shared'));
     }else if(m.kind==='decode'){
       b.append(el('span',m.source+' · explicit bit tests','blocklet-shared'));
       const row=el('div',undefined,'blocklet-bit-strip');
       for(const f of [...m.fields].sort((a,b)=>b.bit-a.bit)){const x=el('div',undefined,'blocklet-bit-field');x.append(el('span',String(f.bit),'small'),chip((f.invert?'¬':'')+f.name,f.node,'blocklet-label'));row.append(x);}
       b.append(row,el('span','Unlisted bits not shown · ¬ = true when bit clear','blocklet-shared'));
     }else if(m.kind==='reads'){
       b.append(el('span',m.call+' → · '+m.rows.length+' separate calls','blocklet-shared'));
       const row=el('div',undefined,'blocklet-children');for(const r of m.rows)row.append(chip(r.name,r.node,'blocklet-label'));b.append(row,el('span','Source order · not one shared returned value','blocklet-shared'));
     }else if(m.kind==='convergence'){
       b.append(el('span',m.name+' ← '+m.seed+' · ordered '+m.direction+' replacements','blocklet-shared'));
       const t=tableGrid(b,['Candidate','Enclosing conditions']);
       for(const r of m.rows){const tr=el('tr');valueCell(tr,r.setup?r.candidate+' = '+r.setup.expr:r.candidate,r.setup?.node||r.write);
         const td=el('td'),g=el('div',undefined,'blocklet-guard-list');for(const x of r.guards)g.append(chip(x.kind==='compile'?x.label:pocketSyntax.face(x).text,x,'blocklet-label'));if(r.eligible)g.append(chip(r.eligible,r.branch,'blocklet-label'));if(!r.guards.length&&!r.eligible)g.append(el('span','—'));td.append(g);tr.append(td);t.append(tr);}
       b.append(el('span',(m.returns?'↩ '+m.name+' · ':'')+'Replace only when candidate '+m.direction+' current value; source order retained','blocklet-shared'));
     }else if(m.kind==='calls'){
       b.append(el('span',m.name+'('+m.common.map(x=>x===null?'·':x).join(', ')+') · ×'+m.nodes.length,'blocklet-shared'));
       if(m.vary.length<=1){const row=el('div',undefined,'blocklet-children');for(const [i,n] of m.nodes.entries())row.append(chip(m.vary.length?n.args[m.vary[0]]:String(i+1),n,'blocklet-label'));b.append(row);}
       else{const t=tableGrid(b,['#',...m.vary.map(k=>'arg '+(k+1))]);for(const [i,n] of m.nodes.entries()){const tr=el('tr');tr.append(el('th',String(i+1)));for(const k of m.vary)valueCell(tr,n.args[k],n);t.append(tr);}}
       b.append(el('span','Source order · · = varying argument','blocklet-shared'));
     }else{
       b.append(el('span',m.name+' → '+m.dest+' · '+m.width+' bits','blocklet-shared'));
       const strip=el('div',undefined,'blocklet-bit-strip');let high=m.width-1;
       function field(lo,hi,text,n){const x=el('div',undefined,'blocklet-bit-field');x.style.flexGrow=String(hi-lo+1);x.append(el('span',hi===lo?String(hi):hi+'–'+lo,'small'));if(n)x.append(chip(text,n,'blocklet-label'));else{x.dataset.zero='true';x.append(el('span','0'));}strip.append(x);}
       for(const f of m.fields){if(high>f.hi)field(f.hi+1,high,'0');field(f.lo,f.hi,f.condition||f.expr,f.node);high=f.lo-1;}
       if(high>=0)field(0,high,'0');b.append(strip,el('span','Conditional fields set to 1 when label holds; masked fields retain listed bits','blocklet-shared'));
     }
     return b;
   }
   function transferSketch(n,m,depth){
     const b=sketchBox(depth);b.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'),el('span','Source → destination','blocklet-shared'));
     const prefix=m.rows.some(r=>r.prefix.length),t=tableGrid(b,['Case',...(prefix?['Preceding calls']:[]),...m.columns]);
     for(const r of m.rows){const tr=el('tr'),th=el('th');caseLabel(th,r);tr.append(th);
       if(prefix){const td=el('td'),g=el('div',undefined,'blocklet-guard-list');for(const x of r.prefix)g.append(chip(x.witness,x,'blocklet-label'));if(!r.prefix.length)g.append(el('span','—'));td.append(g);tr.append(td);}
       for(const k of m.columns){const w=r.cells.get(k);valueCell(tr,w?.dst,w?.node);}t.append(tr);}
     b.append(el('span','Columns are source expressions; cells are assignment destinations. Source order retained. — = no listed transfer','blocklet-shared'));return b;
   }
   function stateWriteSketch(n,m,depth){
     const b=sketchBox(depth);b.append(chip('◈ '+m.selector,n,'blocklet-label'),el('span','Explicit state updates','blocklet-shared'));
     const t=tableGrid(b,['Case','Enclosing guards','Write']);
     for(const r of m.rows){
       const items=r.writes.length?r.writes:[null];
       for(let i=0;i<items.length;i++){
         const w=items[i],tr=el('tr'),th=el('th');if(i===0)caseLabel(th,r);tr.append(th);
         const td=el('td'),g=el('div',undefined,'blocklet-guard-list');
         if(w)for(const p of w.guards)g.append(chip(p.text,p.node,'blocklet-label'));if(!w?.guards.length)g.append(el('span','—'));td.append(g);tr.append(td);
         valueCell(tr,w?w.value:'',w?.node);t.append(tr);
       }
     }
     b.append(el('span','Writes in source order · ++/-- relative update · — no listed write; other actions omitted, not a complete transition model','blocklet-shared'));return b;
   }
   function compactMatrix(n,m,depth){
     const box=el('div',undefined,'blocklet-node blocklet-factor blocklet-matrix');depthAccent(box,depth);
     box.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'),el('span',m.lhs+' '+m.op+' · when column condition holds','blocklet-shared'));
     const sc=el('div',undefined,'blocklet-matrix-scroll'),t=el('table'),head=el('tr');head.append(el('th','Case'));
     for(const k of m.columns)head.append(el('th',k));t.append(head);
     for(const r of m.rows){
       const tr=el('tr'),th=el('th'),labels=r.labels.map(x=>pocketSyntax.face(x).text);
       // A set is explicitly a set of consecutive labels sharing one body.
       if(labels.length>1){const set=el('span',undefined,'blocklet-set');set.append(el('span','{'));for(const [i,c] of r.labels.entries()){if(i)set.append(el('span',','));set.append(chip(labels[i],c,'blocklet-label'));}set.append(el('span','}'));th.append(set);}
       else th.append(chip(labels[0],r.labels[0],'blocklet-label'));tr.append(th);
       for(const key of m.columns){const td=el('td'),w=r.cells.get(key);if(w){const b=chip(w.code,w.node,'blocklet-label blocklet-cell');b.title=key+' → '+w.node.label+' · L'+w.node.start;b.dataset.code=w.code;td.append(b);}else td.textContent='—';tr.append(td);}t.append(tr);
     }
     sc.append(t);box.append(sc);
     const legend=el('div',undefined,'blocklet-matrix-legend');for(const x of m.legend){const item=el('div');const code=el('strong',x.code);code.dataset.code=x.code;item.append(code,el('span',x.pattern.replaceAll('§','N')));legend.append(item);}box.append(legend,el('span','N = numeric suffix of condition · — = no listed write · cases end in break','blocklet-shared'));return box;
   }
   function compactTable(n,table,depth){
     const box=el('div',undefined,'blocklet-node blocklet-factor');depthAccent(box,depth);
     box.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'),el('span',table.lhs+' = '+table.receiver,'blocklet-shared'));
     const row=el('div',undefined,'blocklet-children');
     for(const r of table.rows){const c=el('div',undefined,'blocklet-delta');depthAccent(c,depth+1);c.append(chip('◇ '+r.key,r.branch,'blocklet-label'),chip('→ '+r.value,r.node,'blocklet-label'));row.append(c);}
     box.append(row,el('span','↩ break · each case','blocklet-shared'));return box;
   }
   function compactGuards(run,depth){
     const box=el('div',undefined,'blocklet-node blocklet-factor');depthAccent(box,depth);box.append(el('span',run[0].lhs+' '+run[0].op,'blocklet-shared'));
     const row=el('div',undefined,'blocklet-children');
     for(const r of run){const c=el('div',undefined,'blocklet-delta');depthAccent(c,depth+1);c.append(chip('◇ '+r.key,r.branch,'blocklet-label'),chip(r.rhs,r.node,'blocklet-label'));row.append(c);}
     box.append(row);return box;
   }
   function node(n,depth,root=n){
     if(n.kind==='choice'){if(n.children.length===1)return node(n.children[0],depth,root);const box=el('div',undefined,'blocklet-choice');depthAccent(box,depth);for(const b of n.children)box.append(node(b,depth,root));return box;}
     if(!structural&&!expanded.get(n.id+':raw')){
       const direct=pocketSketches.assignmentMatrix(n),priority=direct?null:pocketSketches.priorityMatrix(n);
       if(direct||priority){const box=direct?assignmentSketch(n,direct,depth):prioritySketch(n,priority,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show original separate case blocklets');b.className='blocklet-more';box.append(b);return box;}
     }
     const matrix=structural?null:pocketSketches.matrix(n);if(matrix&&!expanded.get(n.id+':raw')){
       const box=compactMatrix(n,matrix,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show original separate case blocklets');b.className='blocklet-more';box.append(b);return box;
     }
     const transfers=structural?null:pocketSketches.transferMatrix(n);
     if(transfers&&!expanded.get(n.id+':raw')){
       const box=transferSketch(n,transfers,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show full case bodies');b.className='blocklet-more';box.append(b);return box;
     }
     const stateWrites=structural?null:pocketSketches.stateWrites(n);
     if(stateWrites&&!expanded.get(n.id+':raw')){
       const box=stateWriteSketch(n,stateWrites,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show full case bodies');b.className='blocklet-more';box.append(b);return box;
     }
     const table=structural?null:pocketSketches.switchTable(n);if(table&&!expanded.get(n.id+':raw')){
       const box=compactTable(n,table,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show original separate case blocklets');b.className='blocklet-more';box.append(b);return box;
     }
     const has=n.children.length>0&&(structural||!blockletInlineCalls(n)),container=el('div',undefined,has?'blocklet-node':'blocklet-leaf');container.dataset.kind=n.kind;depthAccent(container,depth);
     const h=el('div',undefined,'blocklet-head'),face=pocketSyntax.face(n),label=chip('',n,'blocklet-label');if(structural&&n.witness)face.text=n.witness;label.setAttribute('aria-label',(n.witness||n.label)+' · line '+n.start);if(n.witness)label.title=n.witness+' · L'+n.start;
     if(face.glyph)label.append(el('span',face.glyph,'blocklet-glyph'));label.append(el('span',face.text,'blocklet-text'));
     if(face.type){const badge=el('sup',face.type,'blocklet-type');badge.title=face.typeName;label.append(badge);}
     h.append(label);container.append(h);
     const inventory=structural?null:pocketSketches.caseInventory(n);
     if(inventory){
       const key=n.id+':inventory',show=expanded.get(key)??pinned;
       const b=button(show?'▤':'☷ '+n.children.length,()=>{expanded.set(key,!show);redraw();},show?'Show nested case bodies':'Show case-label inventory');b.className='blocklet-more';h.append(b);
       if(show){const list=el('div',undefined,'blocklet-case-index');
         for(const r of inventory){const item=el('div',undefined,'blocklet-case-entry');const labels=el('div',undefined,'blocklet-children');if(r.labels.length>1)labels.append(el('span','{'));for(const c of r.labels)labels.append(chip(pocketSyntax.face(c).text,c,'blocklet-label'));if(r.labels.length>1)labels.append(el('span','}'));item.append(labels);
           if(r.names.length)item.append(el('span',r.names.slice(0,3).join(' · ')+(r.names.length>3?' +'+(r.names.length-3):''),'blocklet-case-witness'));list.append(item);}
         container.append(list,el('span','Case labels · direct call/write names only; not a behavior summary','blocklet-shared'));return container;
       }
     }
     if(has){
       const state=expanded.get(n.id),outcomes=!structural&&n.kind==='branch'&&n.children.length<=2&&n.children.every(x=>/^(?:call|state|exit)$/.test(x.kind)&&!x.children.length)&&n.children.some(x=>x.kind==='exit'||x.kind==='call')?n.children:null;
       const open=state===undefined?(outcomes?false:(hits(n)||n.kind==='call')):state;
       const toggle=button(open?'▾':'▸ '+n.children.length,()=>{expanded.set(n.id,!open);redraw();},open?'Collapse nested blocklets':'Expand '+n.children.length+' nested blocklets');toggle.className='blocklet-fold';toggle.setAttribute('aria-expanded',String(open));h.prepend(toggle);
       // Whiteboard cue: summarize directly witnessed outcomes only. Preserve
       // source order; do not infer cleanup, ownership, or CFG edges.
       if(!open&&outcomes){
         const consequence=el('span',undefined,'blocklet-guard-list');
         for(const action of outcomes){
           const exact=action.witness||action.label;
           const glyph=action.kind==='exit'?'↩ ':action.kind==='call'?'↓ ':'← ';
           consequence.append(chip(glyph+(exact.length>64?exact.slice(0,61)+'…':exact),action,'blocklet-label'));
         }
         h.append(consequence);
       }
       if(open){const inner=el('div',undefined,'blocklet-children');container.append(inner);children(inner,n.children,state===true||n.kind==='call',n.id,depth+1,root);}
     }return container;
   }
   let rootLane=treeBox;
   function rootWitness(parent,element,witness){if(parent===rootLane)element._blockletRoot=witness;}
   function children(parent,ns,showAll,id,depth,root=null){
     const selected=showAll||expanded.get(id+':all')?ns:ns.filter(hits),set=new Set(selected);let skipped=[];
     function flush(){if(!skipped.length)return;const gap=[skipped[0].start,skipped.at(-1).end],count=skipped.length;const b=button('… +'+count,()=>{if(browse)browse(0,gap);else paintPinned(u,root,gap);},'Browse '+count+' operations at L'+gap[0]+'–'+gap[1]);b.className='blocklet-more blocklet-gap';rootWitness(parent,b,skipped.slice());parent.append(b);skipped=[];}
     for(let i=0;i<ns.length;i++){
       const n=ns[i];if(anchor&&parent===rootLane&&anchor.nodes.includes(n)){flush();continue;}
       const sketch=structural?null:pocketSketches.sequence(ns,i);
       // A complete sketch remains meaningful even when only part of its
       // source is visible. Large runs are bounded by the recognizers.
       if(sketch&&sketch.nodes.some(x=>set.has(x))){
         flush();
         const key=id+':sketch:'+i;
         if(expanded.get(key)){for(const x of sketch.nodes){const e=node(x,depth,root||x);rootWitness(parent,e,x);parent.append(e);}}
         else{const box=sequenceSketch(sketch,depth),b=button('⋯',()=>{expanded.set(key,true);redraw();},'Show original operations');b.className='blocklet-more';box.append(b);rootWitness(parent,box,sketch.nodes);parent.append(box);}
         i+=sketch.nodes.length-1;continue;
       }
       if(!set.has(n)){skipped.push(n);continue;}flush();
       const run=structural?null:pocketSketches.guards(ns,i);
       if(run&&run.every((_,j)=>set.has(ns[i+j]))&&!expanded.get(id+':raw:'+i)){
         const box=compactGuards(run,depth),start=i,b=button('⋯',()=>{expanded.set(id+':raw:'+start,true);redraw();},'Show separate conditional blocklets');b.className='blocklet-more';box.append(b);rootWitness(parent,box,ns.slice(i,i+run.length));parent.append(box);i+=run.length-1;
       }else{const rendered=node(n,depth,root||n);rootWitness(parent,rendered,n);parent.append(rendered);}
     }flush();
   }
   if(!structural&&roots.length){
     const shapes=pocketSketches.shapes?pocketSketches.shapes(roots):[];
     const facts=pocketSketches.facts?pocketSketches.facts(roots):null;
     const bailoutData=pocketSketches.bailouts?pocketSketches.bailouts(roots):null;
     const varCounts=new Map(),varStop=new Set(['if','else','for','while','switch','case','default','return','break','continue','goto','true','false','null','NULL','int','uint8_t','uint16_t','uint32_t','int32_t','size_t','const','static','void','bool','char','float','double','struct','class','auto']);
     const varLines=typeof lines!=='undefined'&&Array.isArray(lines)?lines.slice(Math.max(0,u.start-1),u.end):[];
     for(const line of varLines){for(const m of line.matchAll(/\b([A-Za-z_]\w{2,})\b/g)){const w=m[1];if(!varStop.has(w)&&!/^[A-Z0-9_]+$/.test(w))varCounts.set(w,(varCounts.get(w)||0)+1);}}
     const pulseVars=[...varCounts].filter(([,c])=>c>=2).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,4).map(([w])=>w);
     if(shapes.length||facts||pulseVars.length||!pinned){
       const ribbon=el('div',undefined,'blocklet-ribbon');
       if(facts){
         const badges=[];
         if(facts.loops===0)badges.push(['✓ no loops',true]);
         else badges.push(['↻ '+facts.loops+' loop'+(facts.loops===1?'':'s'),false]);
         if(facts.exits===0)badges.push(['✓ no exits',true]);
         if(facts.branches===0&&facts.switches===0&&facts.loops===0)badges.push(['✓ linear',true]);
         if(facts.calls===0)badges.push(['✓ no calls',true]);
         for(const [txt,safe] of badges){const b=el('span',txt,'blocklet-fact');if(safe)b.dataset.safe='true';b.title='AST-witnessed structural fact (does not exclude macro side effects)';ribbon.append(b);}
       }
       for(const s of shapes.slice(0,8)){
         const p=button('◈ '+s.kind+':'+s.count,()=>jump({start:s.start,end:s.end,label:s.kind,witness:s.kind+' L'+s.start+'–'+s.end}),'Jump to '+s.kind+' sketch at L'+s.start+'–'+s.end);
         p.className='blocklet-pill';ribbon.append(p);
       }
       const bailoutKey='root:bailouts',showBailouts=!!expanded.get(bailoutKey);
       if(bailoutData&&bailoutData.total>=2){
         const bb=button('↪ Exits:'+bailoutData.total,()=>{expanded.set(bailoutKey,!showBailouts);redraw();},'Toggle grouped Bailout Map by exit target (goto/return/break/continue)');
         bb.className='blocklet-bailout-btn';bb.setAttribute('aria-pressed',String(showBailouts));ribbon.append(bb);
       }
       const activePulseKey='root:pulse';let activePulse=expanded.get(activePulseKey)||'';
       function applyPulse(name){
         if(name){treeBox.dataset.pulse=name;const re=new RegExp('\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b'),writeRe=new RegExp('(?:^|[^=!<>])\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\s*(?:->|\\.)\\s*\\w+)*\\s*(?:[+\\-*/%&|^]|<<|>>)?=(?!=)');
           for(const btn of treeBox.querySelectorAll('button.blocklet-label')){const txt=btn.textContent||'';if(!re.test(txt)){delete btn.dataset.pulseRole;continue;}btn.dataset.pulseRole=/^(?:◇|if\b|else if\b|switch\b|while\b)/.test(txt.trim())?'branch':writeRe.test(txt)?'write':'read';}}
         else{delete treeBox.dataset.pulse;for(const btn of treeBox.querySelectorAll('button.blocklet-label'))delete btn.dataset.pulseRole;}
         for(const pb of ribbon.querySelectorAll('button.blocklet-pulse-btn'))pb.setAttribute('aria-pressed',String(pb.dataset.var===name));
       }
       for(const v of pulseVars){
         const pb=button('◉ '+v,()=>{activePulse=activePulse===v?'':v;expanded.set(activePulseKey,activePulse);applyPulse(activePulse);},'Variable Pulse (lexical): amber write · teal read · purple branch');
         pb.className='blocklet-pulse-btn';pb.dataset.var=v;pb.setAttribute('aria-pressed',String(activePulse===v));ribbon.append(pb);
       }
       const oracleBtn=button('⊕ Oracle',async()=>{
         const start=u.start,end=Math.min(u.end,u.start+80),snippet=(typeof lines!=='undefined'&&Array.isArray(lines)?lines.slice(start-1,end):[]).join('\n');
         const payload={schema:1,id:'candidate-'+u.name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),signature:'unreviewed',status:'investigate',generalization:'',shapes:shapes.map(x=>({kind:x.kind,count:x.count,start:x.start,end:x.end})),examples:[{repository:snapshot?.repo||'',path:current?.entry?.path||'',blob:current?.entry?.sha||snapshot?.commit||'',function:u.name,start,end,snippet}]};
         const json=JSON.stringify(payload,null,2);
         try{await navigator.clipboard.writeText(json);oracleBtn.textContent='Copied ✓';setTimeout(()=>{oracleBtn.textContent='⊕ Oracle';},1400);}catch{oracleBtn.textContent='Copy failed';}
       },'Copy pinned Oracle JSON candidate for Oracles/');
       oracleBtn.className='blocklet-oracle-btn';ribbon.append(oracleBtn);
       treeBox.append(ribbon);
       if(showBailouts&&bailoutData&&bailoutData.total>=2){
         const map=el('div',undefined,'blocklet-bailout-map');
         for(const g of bailoutData.groups){
           const row=el('div',undefined,'blocklet-bailout-row');
           row.append(el('span','↪ '+g.key+' ('+g.count+')','blocklet-bailout-target'));
           for(const item of g.items.slice(0,8)){
             const gText=item.guard.length>32?item.guard.slice(0,29)+'…':item.guard;
             row.append(chip(gText+' · L'+item.line,item.node,'blocklet-label'));
           }
           map.append(row);
         }
         treeBox.append(map);
       }
       if(activePulse)queueMicrotask(()=>applyPulse(activePulse));
     }
   }
   if(anchor){
     treeBox.classList.add('blocklet-anchored');
     const fixed=el('div',undefined,'blocklet-anchor'),bar=el('div',undefined,'blocklet-anchor-bar');
     const state=pocketSketches.intersects(anchor,view)?'In view':anchor.end<view[0][0]?'Earlier in function':'Later in function';
     bar.append(el('span','◆ '+state),button('×',dismissAnchor,'Dismiss this function landmark'));
     fixed.append(bar,sequenceSketch(anchor,0));fixed._blockletRoot=anchor.nodes;
     rootLane=el('div',undefined,'blocklet-current-lane');treeBox.append(fixed,rootLane);
   }
   children(rootLane,roots,all,'root',0);return treeBox;
 }

 const refToggle=button('↔',()=>{expandedCondition=null;if(domain==='rtl'){refLens=!refLens;rtlSelected=null;localSignature='';update();return;}selectedCue=null;selectedRemote=null;cancelNativeRef();refLens=!refLens;refSignature='';refreshRefs();update();measure();},'Toggle candidate caller/callee lens for current function');
 refToggle.className='reference-toggle';refToggle.disabled=true;refToggle.setAttribute('aria-label',domain==='rtl'?'RTL signal and design-unit references':'Function references');
 if(functions.length||domain==='rtl'){group.append(scope);if(!domain||domain==='rtl')group.append(refToggle);}if(domain){refLens=false;refPaint=null;paintRefRows();scope.title='Current source structure';}
 const topItems=el('div',undefined,'file-index-preview');
 const openIndex=button('☷',()=>showFileIndex(),'Browse all matching structures');openIndex.className='file-index-open';openIndex.setAttribute('aria-label','Browse all matching structures');
 function activateIndexRow(row){
   expandedCondition=null;selectedCue=null;selectedRemote=null;localSignature='';refSignature='';
   if(row.kind==='config'){
     const same=f.focusSymbol===row.name&&keys.includes('block:directive');
     f.focusSymbol=same?null:row.name;keys.splice(0,keys.length,'block:directive');f.focusFold=true;f.focusReveal=null;apply(false);
     if(!same)jumpTo(row.start,row.name,{start:row.start,end:row.end});
     return;
   }
   if(domain==='rtl'&&row.original?.key){rtlSelected=row.original;refLens=true;localSignature='';update();return;}
   jumpTo(row.start,row.name,{start:row.start,end:row.end});
 }
 function showFileIndex(){
   const overlay=el('div',undefined,'report file-index-dialog'),head=el('div',undefined,'note-header'),search=el('input',undefined,'saved-search'),list=el('div',undefined,'saved-list'),summary=el('div',undefined,'small'),items=sourceRows();
   const rows=items;
   search.type='search';search.placeholder='Find a function, condition, or structure';search.setAttribute('aria-label',search.placeholder);
   head.append(el('span','File index · '+f.entry.path.split('/').at(-1)),button('×',()=>overlay.remove(),'Close file index'));
   function render(){
     const q=search.value.trim().toLowerCase(),filtered=rows.filter(x=>!q||(x.name+' '+(x.detail||'')+' '+(x.terms||'')).toLowerCase().includes(q));
     summary.textContent=filtered.length+' / '+rows.length+' entries · '+(keys.length?'selected categories':'whole file')+' · source witnesses';
     list.replaceChildren();for(const row of filtered){
       const b=button('',()=>{overlay.remove();activateIndexRow(row);},row.name+' · L'+row.start+'–'+row.end);b.className='file-index-row';b.append(el('strong',row.name),el('span','L'+row.start+(row.end!==row.start?'–'+row.end:'')+' · '+(row.detail||row.kind),'small'));if(row.kind==='config')b.dataset.config='true';list.append(b);
     }
   }
   search.oninput=render;overlay.append(head,search,summary,list);panel.append(overlay);render();
 }
 function paintTop(){
   const items=sourceRows();topItems.replaceChildren();termButtons.length=0;
   const all=items;
   // Short preview; complete searchable index one tap away. Filtered items are
   // declaration witnesses in source order, not a global lexical ranking.
   const configs=all.filter(x=>x.kind==='config'),others=all.filter(x=>x.kind!=='config');const preview=configs.length?configs.slice(0,16).concat(keys.length>1?others.slice(0,4):[]):all.slice(0,domain&&!keys.length?18:8);
   openIndex.textContent='☷ '+all.length;openIndex.title='Browse all '+all.length+' matching entries';
   openIndex.hidden=!all.length;
   for(const row of preview){
     const b=button(row.name,()=>activateIndexRow(row),row.name+' · L'+row.start+' · '+(row.detail||row.kind));
     if(row.count)b.append(el('sup',String(row.count)));
     if(row.kind==='config'){b.dataset.config='true';b.setAttribute('aria-pressed',String(f.focusSymbol===row.name));}
     else {b.dataset.kind=row.kind;termButtons.push([row.original||{raw:row.name,line:row.start,occurrences:[row.start]},b]);}
     topItems.append(b);
   }
   if(keys.length&&!all.length)topItems.append(el('span','No named structures in selected categories','small'));
 }
 group.append(openIndex,topItems);
 if(glossary.length||functions.length||blocks.length)vocabStrip.append(group);const hasLocal=!!(domain||functions.length||f.localBeacons?.windows?.length||f.localBeacons?.length);if(hasLocal)beaconFooter.append(footerScope,blockPin,blockToggle,blockWhole,local);local.hidden=!discoveryVisible||!hasLocal;
 const rail=timeline(f,j=>jumpTo(j.line,j.term,j.range?{start:j.range[0],end:j.range[1]}:null),'wide');
 const railRow=el('div',undefined,'timeline-row');railRow.append(rail);
 const legend=el('div',undefined,'focus-legend'),legendList=el('div',undefined,'focus-list'),actions=el('div',undefined,'focus-actions');
 const available=[...((regions.length||glossary.length)?[['lexical','Discovery',regions]]:[]),...['comment','directive','type','function','data'].map((k,i)=>['block:'+k,(domainLabels(domain)?.[k]||['Comment','Define/import','Type','Function','Data'][i]),blocks.filter(x=>x.kind===k)]),...Object.keys(ROLE_LABELS).map(k=>['role:'+k,ROLE_LABELS[k],roles.filter(x=>x.kind===k||x.secondary?.kind===k)])].filter(x=>x[0]==='lexical'||x[2].length);
 for(const [key,label,rs] of available){const grouped=key==='block:directive',named=key==='block:function'&&functions.length&&!domain,blocksCount=grouped?logicalDirectives.length:named?functions.length:focusRanges(f,[key]).length,unit=grouped?' logical ':named?' detected function ':' contiguous ',description=label+' · '+blocksCount+unit+(named?(blocksCount===1?'scope':'scopes'):(blocksCount===1?'block':'blocks'))+' · tap to filter; tap again to remove';const b=button(label,()=>toggle(key),description);b.className='focus-key';if(key!=='block:comment'&&blocksCount){b.append(el('sup',String(blocksCount)));b.setAttribute('aria-label',label+' · '+blocksCount+unit+(named?(blocksCount===1?'scope':'scopes'):(blocksCount===1?'block':'blocks')));}if(key==='lexical')b.dataset.layer='lexical';else if(key.startsWith('block:'))b.dataset.block=key.slice(6);else b.dataset.role=key.slice(5);b.setAttribute('aria-pressed',String(key==='lexical'?discoveryVisible:keys.includes(key)));if(key==='lexical'){b.title='Show or hide purple discovery highlights; preference remembered'+(blocksCount?' · '+blocksCount+' contiguous discovery regions':'');b.dataset.discovery=String(discoveryVisible);}legendButtons.push({key,b,rs});legendList.append(b);}
 const count=el('span',undefined,'focus-count'),prev=button('‹',()=>step(-1),'Previous matching range'),next=button('›',()=>step(1),'Next matching range'),fold=button('Fold',()=>{f.focusFold=!f.focusFold;apply(true);},'Collapse unrelated ranges; tap again to restore'),clear=button('×',()=>{keys.splice(0);f.focusSymbol=null;f.focusFold=true;f.focusReveal=null;apply(true);},'Clear all source filters');
 fold.className='focus-action';clear.className='focus-action';prev.className=next.className='focus-action';prev.setAttribute('aria-label','Previous matching range');next.setAttribute('aria-label','Next matching range');
 if(regions.length){const sal=button('Salience',()=>{if(keys.length===1&&keys[0]==='lexical'&&f.focusFold){keys.splice(0);f.focusReveal=null;}else{keys.splice(0,keys.length,'lexical');f.focusSymbol=null;f.focusFold=true;f.focusReveal=null;}apply(true);},'Collapse low-salience boilerplate outside lexical hotspots in one tap');sal.className='focus-key';sal.dataset.salience='true';sal.setAttribute('aria-pressed',String(keys.length===1&&keys[0]==='lexical'&&f.focusFold));legendList.prepend(sal);}
 actions.append(count,prev,next,fold,clear);legend.append(legendList,actions);if(available.length)railRow.append(legend);vocabStrip.append(railRow);
 function sizeEndSpace(){const height=Math.ceil(read.clientHeight*(1-SOURCE_FOCAL_FRACTION));if(height>0&&endSpace.style.height!==height+'px')endSpace.style.height=height+'px';}
 function measure(){
   sizeEndSpace();
   // Geometry is rebuilt only when visibility/layout changes. Scroll uses the
   // original line ranges rather than an assumed uniform document height.
   const top=pre.getBoundingClientRect().top;
   layout=chunks.filter(x=>!x.node.hidden).map(x=>{const rect=x.node.getBoundingClientRect();return {...x,y:rect.top-top,h:rect.height};});
 }
 function visible(){
   const view=read.getBoundingClientRect(),top=pre.getBoundingClientRect().top,lo=view.top-top,hi=view.bottom-top,out=[];
   let left=0,right=layout.length;while(left<right){const mid=(left+right)>>1;if(layout[mid].y+layout[mid].h<=lo)left=mid+1;else right=mid;}
   for(let i=left;i<layout.length&&layout[i].y<hi;i++){const x=layout[i],lh=x.h/Math.max(1,x.b-x.a+1)||18.6;out.push([Math.max(x.a,x.a+Math.floor((lo-x.y)/lh)),Math.min(x.b,x.a+Math.ceil((hi-x.y)/lh)-1)]);}
   return out.filter(x=>x[0]<=x[1]);
 }
 function scrollTo(line,focus=false){const x=chunks.find(x=>line>=x.a&&line<=x.b&&!x.node.hidden);if(!x)return;sizeEndSpace();const rect=x.node.getBoundingClientRect(),lh=rect.height/Math.max(1,x.b-x.a+1);read.scrollTop+=rect.top+(line-x.a)*lh-read.getBoundingClientRect().top+(focus?lh/2-read.clientHeight*SOURCE_FOCAL_FRACTION:0);}
 function expandCondition(t,label){
   expandedCondition=t;localSignature='';local.replaceChildren();local.hidden=false;local.classList.remove('reference-beacons');
   local.append(button('‹ Back',()=>{expandedCondition=null;localSignature='';local.scrollTop=0;update();},'Return to local glossary'),button('L'+t.line,()=>{expandedCondition=null;localSignature='';jumpTo(t.line,label);},'Jump to condition'));
   appendPredicate(local,t.fullCondition||label,t.following||'');local.scrollTop=0;
 }
 function update(){
   if(!pre.isConnected)return;lastVisible=visible();if(!lastVisible.length)return;
   const lo=lastVisible[0][0],hi=lastVisible.at(-1)[1],near=Math.max(4,Math.ceil(lastVisible.reduce((n,x)=>n+x[1]-x[0]+1,0)/3));
   rail.setPosition(lo,hi-lo+1);
   const view=read.getBoundingClientRect(),focal=sourceFocalLine(layout,view.top-pre.getBoundingClientRect().top+read.clientHeight*SOURCE_FOCAL_FRACTION);
   const u=domain==='rtl'?beaconScope(functions.filter(x=>x.container),lastVisible,focal):beaconScope(functions,lastVisible,focal);f.visibleRange=[lo,hi];f.contextScope=u?[u.start,u.end]:null;
   const readingContainer=containers.filter(x=>x.start<=focal&&x.end>=focal).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0];
   const scopeSummary=x=>x?{name:x.name,start:x.start,end:x.end}:null;
   f.readingView={ranges:lastVisible.slice(0,64),scope:scopeSummary(u),container:scopeSummary(readingContainer)};publishReadingContext();if(u!==activeScope){activeScope=u;scope.textContent=u?symbolText('scope',domain==='rtl'&&u.label==='architecture'?u.entity+' · '+u.name:u.name+(domain?'':'()')):'File scope';scope.title=u?u.name+' · L'+u.start+'–'+u.end+' · tap to jump to declaration':'Outside detected function';scope.disabled=!u;scope.dataset.active=String(!!u);footerScope.hidden=!u;footerScope.textContent=u?symbolText('scope',domain==='rtl'&&u.label==='architecture'?u.entity+' · '+u.name:u.name+(domain?'':'()'))+(u.effect?' · '+u.effect:''):'';footerScope.title=scope.title;}
   for(const [t,b] of termButtons){const hits=t.occurrences||[t.line],inView=hits.some(l=>lastVisible.some(x=>l>=x[0]&&l<=x[1])),nearView=!inView&&hits.some(l=>lastVisible.some(x=>l>=x[0]-near&&l<=x[1]+near));b.dataset.inView=inView?'yes':nearView?'near':'no';b.dataset.scope=String(!!u&&u.name===t.raw);b.dataset.related=String(!!u&&!inView&&(u.refs||[]).some(([name])=>name===t.raw));}
   if(blockletMode()){refreshRefs();paintBlocklets(u);for(const {b,rs} of legendButtons)b.dataset.inView=String(rs.some(r=>lastVisible.some(x=>overlaps(r.start,r.end,x))));return;}
   paintBlocklets(u);
   if(expandedCondition){local.hidden=false;return;}
   if(domain==='rtl'){
     refToggle.disabled=false;refToggle.setAttribute('aria-pressed',String(refLens));
     const inView=l=>lastVisible.some(([a,b])=>l>=a&&l<=b),proc=functions.filter(x=>x.process&&x.start<=focal&&x.end>=focal).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0];
     const active=rtlSelected||u,sourceItems=(f.cues||[]).filter(t=>inView(t.line)&&(!u||t.line>=u.start&&t.line<=u.end));
     const uniq=new Map();for(const t of sourceItems.sort((a,b)=>(b.rank||0)-(a.rank||0)||a.line-b.line)){const key=t.key||t.label;if(!uniq.has(key))uniq.set(key,t);}
     const items=[...uniq.values()].slice(0,15),sig=refEpoch+'|'+(u?.start||0)+'|'+(proc?.start||0)+'|'+String(refLens)+'|'+(active?.key||'')+'|'+items.map(t=>t.label+':'+t.line).join('|');
     if(sig!==localSignature){
       localSignature=sig;local.replaceChildren();local.classList.add('reference-beacons');
       const jump=(p,l,label)=>{if(p===f.entry.path){jumpTo(l,label);}else{const e=snapshot.entries.find(x=>x.path===p&&x.type==='blob');if(e)openFile(e,{line:l,term:label});}};
       const search=name=>window.open('https://github.com/search?type=code&q='+encodeURIComponent('repo:'+snapshot.repo+' "'+name+'"'),'_blank','noopener,noreferrer');
       if(refLens&&active?.key){
         const related=rtlRelations(sourceIndex,f.entry.path,active.key),signal=active.key.startsWith('signal:');
         const picker=el('select');picker.setAttribute('aria-label','Inspect signal in current design unit');picker.title='Choose any indexed signal in this design unit';picker.append(new Option('Signal…',''));for(const t of (f.signals||[]).filter(t=>!u||t.unit===u.key).sort((a,b)=>a.name.localeCompare(b.name)))picker.append(new Option(t.name,t.key));picker.value=signal?active.key:'';picker.onchange=()=>{const t=f.signals.find(x=>x.key===picker.value);rtlSelected=t||null;localSignature='';update();};local.append(picker);
         local.append(el('span',signal?'Signal · '+(active.raw||active.name||active.key.split(':').at(-1)):'Design unit · '+(active.name||active.raw||active.key.split(':').at(-1)),'ref-label'));
         for(const [kind,label,prefix] of [['definition','Declaration','↗ '],['driver','Drivers','↑ '],['read','Reads','↓ '],['use','Instances','↑ '],['connection','Connections','↔ ']]){
           const hits=related.filter(d=>d.direction===kind);if(!hits.length)continue;local.append(el('span',label+' '+hits.length,'ref-label'));
           for(const d of hits.slice(0,8)){const b=button(prefix+(d.path===f.entry.path?'L'+d.line:d.path.split('/').pop()+':'+d.line)+' · '+d.label,()=>jump(d.path,d.line,d.label),'Static witness · '+d.path+':'+d.line);b.dataset.direction=kind==='driver'||kind==='use'?'up':kind==='read'?'down':'native';local.append(b);}
         }
         const name=active.key.startsWith('signal:')?active.key.split(':').at(-1):active.name||active.key.split(':').at(-1);
         local.append(button('Search '+name,()=>search(name),'GitHub text search; not scoped semantic resolution'));
         if(!related.length)local.append(el('span','No indexed witnesses yet','ref-label'));
       }else{
         if(proc){const [kind,label]=rtlSymbol(proc);local.append(symbolButton(kind,label,()=>jumpTo(proc.start,proc.name),'Current process'));}
         for(const t of items){const [kind,label]=rtlSymbol(t);const b=symbolButton(kind,label,()=>{if(kind==='condition'){expandCondition(t,label);return;}if(t.key){rtlSelected=t;refLens=true;localSignature='';update();}else jumpTo(t.line,t.label);},t.key?'Inspect declaration, drivers, reads or connections':'Source witness · L'+t.line);b.dataset.inView='yes';local.append(b);}
       }
     }
     local.hidden=!discoveryVisible&&!refLens;
     for(const {b,rs} of legendButtons)b.dataset.inView=String(rs.some(r=>lastVisible.some(x=>overlaps(r.start,r.end,x))));
     return;
   }
   if(domain){
     const inView=l=>lastVisible.some(([a,b])=>l>=a&&l<=b),nearView=l=>lastVisible.some(([a,b])=>l>=a-near&&l<=b+near);
     const items=(f.cues||[]).filter(t=>nearView(t.line)).sort((a,b)=>Number(inView(b.line))-Number(inView(a.line))||a.line-b.line).slice(0,14);
     const sig=refEpoch+'|'+(u?.start||0)+'|'+items.map(t=>t.label+':'+t.line+':'+inView(t.line)).join('|');
     if(sig!==localSignature){localSignature=sig;local.replaceChildren();const relationButton=(d,prefix)=>{const link=button(prefix+d.label,()=>{if(d.path===f.entry.path)jumpTo(d.line,d.label);else{const e=snapshot.entries.find(x=>x.path===d.path);if(e)openFile(e,{line:d.line,term:d.label});}},'Indexed name candidate · '+d.path+':'+d.line);link.dataset.direction=prefix==='↑ '?'up':prefix==='↓ '?'down':'native';local.append(link);};if(u?.key)for(const d of domainRelations(sourceIndex,domain,u.key).filter(d=>d.direction==='use'||d.direction==='member').slice(0,5))relationButton(d,d.direction==='member'?'∈ ':domain==='make'?'↓ ':'↔ ');for(const t of items){const [kind,label]=buildSymbol(domain,t);const b=symbolButton(kind,label,()=>{if(kind==='condition')expandCondition(t,label);else jumpTo(t.line,t.label);},'Source witness · L'+t.line);b.dataset.inView=inView(t.line)?'yes':'near';local.append(b);if(t.key){const matches=domainRelations(sourceIndex,domain,t.key).filter(d=>d.direction==='definition'&&(d.path!==f.entry.path||d.line!==t.line));for(const d of matches.slice(0,2))relationButton(d,'↗ ');}}}
     local.hidden=!discoveryVisible||!hasLocal;
     for(const {b,rs} of legendButtons)b.dataset.inView=String(rs.some(r=>lastVisible.some(x=>overlaps(r.start,r.end,x))));
     return;
   }
   refreshRefs();
   if(!refLens&&!selectedCue&&discoveryVisible&&u&&(directionEpoch!==refEpoch||directionScope!==u)){
     if(refCacheEpoch!==refEpoch){refCache=referenceMap(sourceIndex);refCacheEpoch=refEpoch;}
     directions=scopeDirections(sourceIndex,refCache,f.entry.path,u,cueMap.get(u.start)||[],lines);
     directionEpoch=refEpoch;directionScope=u;
   }
   const structural=!!u&&cueMap.has(u.start),locals=!refLens&&discoveryVisible?(structural?visibleStructuralCues(cueMap.get(u.start),lastVisible):localBeacons(f.localBeacons||[],lastVisible,13).filter(t=>t.raw!==u?.name).slice(0,12)):[],signature=(structural?'struct:':'lex:')+(u?.start||0)+'|'+locals.map(t=>{
     if(t.kind==='field'&&assignments.has(t.raw+'|'+t.line))t.label=symbolText('write',t.raw+' = '+assignments.get(t.raw+'|'+t.line));
     if(t.kind==='call'){const ds=refCache?.defs.get(t.raw.split(/\.|->|::/).at(-1))||[],here=ds.filter(d=>d.path===f.entry.path),pick=here.length===1?here[0]:!here.length&&ds.length===1?ds[0]:null;if(pick?.effect)t.label+=' · '+(pick.path===f.entry.path?'':'? ')+pick.effect;}
     return t.label+':'+t.active+':'+t.line;
   }).join('|')+'|'+(u&&discoveryVisible&&directionScope===u?directions.map(t=>t.label+':'+t.destinations.map(d=>d.path+':'+d.line).join(',')).join('|'):'');
   if(!refLens&&!selectedCue&&signature!==localSignature){localSignature=signature;local.replaceChildren();if(u&&discoveryVisible){for(const d of [...containmentWitnesses(containers,functions,u),...declaredMembership(associations,u)].slice(0,4))local.append(symbolButton(d.kind,d.name,()=>jumpTo(d.line,d.name),d.detail||'Lexical source range · L'+d.line));}if(u&&discoveryVisible&&directionScope===u)for(const t of directions){const b=button(t.label,()=>{selectedCue=t;selectedRemote=null;cancelNativeRef();refSignature='';refreshRefs();measure();},t.raw+' · '+t.destinations.length+' source-backed candidates');b.dataset.directionLead=t.family;local.append(b);}for(const t of locals){const b=button(t.label,()=>{if(structural&&['call','field','dispatch','guard'].includes(t.kind)){selectedCue=t;selectedRemote=t.kind==='call'?definitionProbeURL(snapshot,f,t):null;refSignature='';refreshRefs();measure();}else jumpTo(t.line,t.raw);},(structural?'Structural syntax candidate · tap call/member/dispatch to explore':'Local lexical witness')+' · L'+t.line);b.dataset.inView=t.active?'yes':'near';if(structural){b.dataset.cue=t.kind;if(t.symbol)b.dataset.symbol=t.symbol;if(t.kind==='guard')b.title='Tap to expand full condition and source relationships';}local.append(b);}if(structural&&!locals.length)local.append(el('span','No calls, member accesses or case labels in view','ref-label'));}if(!refLens&&!selectedCue)local.hidden=!discoveryVisible||!hasLocal;
   for(const {b,rs} of legendButtons)b.dataset.inView=String(rs.some(r=>lastVisible.some(x=>overlaps(r.start,r.end,x))));
 }
 function refreshRefs(){
   const u=activeScope;
   if(selectedCue){paintAssociation();return;}
   refToggle.disabled=!u&&!refLens;refToggle.setAttribute('aria-pressed',String(refLens));
   if(!refLens){cancelNativeRef();if(refSignature||refPaint){refSignature='';refPaint=null;localSignature='';local.replaceChildren();local.classList.remove('reference-beacons');paintRefRows();}return;}
   const remote=nativeRefState(snapshot,f,u,()=>{if(current!==f||!refLens||!shown||!local.isConnected)return;refSignature='';refreshRefs();});
   const sig=refEpoch+'|'+f.entry.path+'|'+(u?.start||0)+'|'+remote.status;if(sig===refSignature)return;refSignature=sig;
   if(refCacheEpoch!==refEpoch){refCache=referenceMap(sourceIndex);refCacheEpoch=refEpoch;}
   const v=u?functionNeighbors(refCache,f.entry.path,u):{upstream:[],downstream:[]};
   refPaint=new Map();
   for(const [direction,list] of [['up',v.upstream],['down',v.downstream]])for(const node of list){
     const parts=node.path.split('/');for(let i=1;i<=parts.length;i++){const p=parts.slice(0,i).join('/'),x=refPaint.get(p)||{up:0,down:0};x[direction]++;refPaint.set(p,x);}
   }
   for(const node of remote.groups||[]){const parts=node.path.split('/');for(let i=1;i<=parts.length;i++){const p=parts.slice(0,i).join('/'),x=refPaint.get(p)||{up:0,down:0};x.native=(x.native||0)+node.count;refPaint.set(p,x);}}
   paintRefRows();local.replaceChildren();local.classList.add('reference-beacons');local.hidden=false;
   const unmatched=u?(u.refs||[]).filter(([raw])=>!(refCache.defs.get(raw.split(/\.|->|::/).at(-1))||[]).length):[];
   const label=el('span',u?'↑ '+v.upstream.length+' · ↓ '+v.downstream.length+(unmatched.length?' · '+unmatched.length+' unresolved':'')+' · '+refCache.files+' indexed code files':'No detected function in view','ref-label');label.title='Name-only candidate references; not a resolved call graph. Unindexed source is unknown.';local.append(label);
   if(u){const remoteLabel=remote.status==='loading'?'GitHub…':remote.status==='ready'?'↗ '+remote.groups.length+' files · '+(remote.backend==='BLACKBIRD'?'search':remote.backend):remote.status==='error'?'GitHub unavailable · local map':'GitHub unsupported';const badge=el('span',remoteLabel,'ref-label');badge.title=remote.error||'GitHub repository-wide reference hits, not necessarily function calls';local.append(badge);}
   for(const node of (remote.groups||[]).slice(0,12)){const b=button('↗ '+node.path.split('/').pop()+(node.count>1?' ×'+node.count:''),()=>{const e=snapshot?.entries.find(x=>x.path===node.path&&x.type==='blob');if(e)openFile(e,{line:1,term:u.name,nativeReference:node.positions});},node.path+' · '+node.count+' GitHub reference hits · '+remote.backend);b.dataset.direction='native';local.append(b);}
   for(const [direction,list] of [['up',v.upstream],['down',v.downstream]])for(const node of list.slice(0,12)){
     const b=button((direction==='up'?'↑ ':'↓ ')+node.name+(node.ambiguity?' ?':''),()=>{const e=snapshot?.entries.find(x=>x.path===node.path&&x.type==='blob');if(!e)return;const l=direction==='up'?node.line:node.start;if(node.path===f.entry.path)jumpTo(l,node.name);else openFile(e,{line:l,term:node.name});},node.path+' · L'+(direction==='up'?node.line:node.start)+' · '+node.raw+' · candidate name match'+(node.ambiguity?' (ambiguous)':''));b.dataset.direction=direction;local.append(b);
   }
   for(const [raw,line] of unmatched.slice(0,12)){const b=button('↓ '+raw+' ?',()=>jumpTo(line,raw),'Unresolved call-name witness · L'+line+' · definition not found in indexed files');b.dataset.direction='unresolved';local.append(b);}
   if(v.upstream.length>12||v.downstream.length>12||unmatched.length>12||(remote.groups?.length||0)>12)local.append(el('span','More marked in tree','ref-label'));
 }
 function paintAssociation(){
   const t=selectedCue;if(!t)return;
   const sigBase='association|'+refEpoch+'|'+t.kind+'|'+t.raw+'|'+t.line;
   if(!t.neighbors||t.neighborEpoch!==refEpoch){const owner=functions.find(u=>u.start<=t.line&&u.end>=t.line);if(t.kind==='direction'){if(refCacheEpoch!==refEpoch){refCache=referenceMap(sourceIndex);refCacheEpoch=refEpoch;}t.neighbors=scopeDirections(sourceIndex,refCache,f.entry.path,owner,cueMap.get(owner?.start)||[],lines).find(d=>d.family===t.family&&d.raw===t.raw)?.destinations||[];}else t.neighbors=associationNeighbors(sourceIndex,f.entry.path,t,cueMap.get(owner?.start)||[]);t.neighborEpoch=refEpoch;}
   const candidates=t.neighbors,localDef=candidates.filter(x=>x.kind==='definition'&&x.path===f.entry.path);
   const remote=selectedRemote&&localDef.length!==1?nativeRefState(snapshot,f,t,()=>{if(current===f&&selectedCue===t&&shown&&local.isConnected){refSignature='';paintAssociation();}},selectedRemote):{status:'local'};
   const sig=sigBase+'|'+remote.status;if(sig===refSignature)return;refSignature=sig;
   refPaint=new Map();const mark=(p,n=1)=>{const parts=p.split('/');for(let i=1;i<=parts.length;i++){const k=parts.slice(0,i).join('/'),x=refPaint.get(k)||{association:0};x.association+=n;refPaint.set(k,x);}};
   for(const n of candidates)mark(n.path);for(const n of remote.groups||[])mark(n.path,n.count);paintRefRows();
   local.replaceChildren();local.hidden=false;local.classList.add('reference-beacons');
   const reset=()=>{selectedCue=null;selectedRemote=null;cancelNativeRef();refSignature='';localSignature='';refPaint=null;paintRefRows();local.classList.remove('reference-beacons');};
   local.append(button(t.kind==='guard'?'‹ Back':'‹ '+t.raw,()=>{reset();local.scrollTop=0;update();measure();},'Return to local cues'));
   local.append(button('L'+t.line,()=>jumpTo(t.line,t.raw),'Original evidence'));
   if(t.kind==='guard'){appendPredicate(local,t.fullCondition||t.raw,t.following||'');local.scrollTop=0;}
   const jump=n=>{reset();if(n.path===f.entry.path){jumpTo(n.line,n.term);return;}const e=snapshot.entries.find(x=>x.path===n.path&&x.type==='blob');if(e)openFile(e,{line:n.line,term:n.term});};
   for(const n of candidates.slice(0,32)){
     // A declared table/binding target with a unique same-file body can be followed
     // directly; keep the initializer available as a separate source witness.
     const defs=n.kind==='binding'?(sourceIndex.get(n.path)?.functions||[]).filter(u=>u.name===n.term):[];
     const b=button(n.label,()=>jump(defs.length===1?{...n,line:defs[0].start}:n),n.detail+' · '+n.path+':'+n.line+(defs.length===1?' · tap for definition':''));
     local.append(b);if(defs.length===1)local.append(button('L'+n.line,()=>jump(n),'Binding witness · '+n.path+':'+n.line));
   }
   for(const n of remote.groups||[]){if(candidates.some(x=>x.kind==='definition'&&x.path===n.path))continue;local.append(button('↓ '+n.path.split('/').pop(),()=>{const e=snapshot.entries.find(x=>x.path===n.path&&x.type==='blob');if(e)openFile(e,{line:1,term:selectedRemote.name,nativeReference:n.positions});},'GitHub definition candidate · '+remote.backend+' · '+n.path));if(local.children.length>24)break;}
   const n=candidates.length;if(n>32)local.append(el('span','Showing first 32 · more marked in tree','ref-label'));const coverage=t.kind==='field'?' · exact spelling / indexed files':t.kind==='dispatch'?' · declared candidates / current file':t.kind==='guard'?' · braced body / syntactic evidence':t.kind==='direction'?' · source witnesses':' · name candidates';
   local.append(el('span',n+' local'+coverage+(remote.status==='loading'?' · GitHub…':remote.status==='ready'?' · '+remote.groups.length+' GitHub files':remote.status==='error'?' · GitHub unavailable':''),'ref-label'));
 }
 refRefresh=domain?update:refreshRefs;
 function step(direction){if(!ranges.length)return;const anchor=lastVisible[0]?.[0]||1;if(keys.length===1&&keys[0]==='block:directive'){const g=directiveStep(activeDirectiveGroups(),anchor,direction);if(g)jumpTo(g.start,'Directive group',{start:g.start,end:g.parts[0][1]});return;}if(keys.length===1&&keys[0]==='block:function'&&!domain&&functions.length){const ordered=functions.slice().sort((a,b)=>a.start-b.start),line=f.readingView?.ranges?.[0]?.[0]||anchor,u=beaconScope(ordered,lastVisible,line),i=ordered.indexOf(u),next=i>=0?ordered[(i+direction+ordered.length)%ordered.length]:direction>0?(ordered.find(x=>x.start>line)||ordered[0]):([...ordered].reverse().find(x=>x.start<line)||ordered.at(-1));jumpTo(next.start,next.name,{start:next.start,end:next.end});return;}const inside=ranges.findIndex(r=>anchor>=r[0]&&anchor<=r[1]);let target;if(inside>=0)target=ranges[(inside+direction+ranges.length)%ranges.length];else target=direction>0?(ranges.find(r=>r[0]>anchor)||ranges[0]):([...ranges].reverse().find(r=>r[1]<anchor)||ranges.at(-1));jumpTo(target[0], 'Matching range', {start:target[0],end:target[1]});}
 function toggle(key){if(key==='lexical'){discoveryVisible=!discoveryVisible;try{localStorage.setItem('github-pocket-discovery-v1',discoveryVisible?'on':'off');}catch(e){log('discovery-pref-write-error',{message:String(e)});}paintDiscovery();if(!refLens&&!selectedCue)local.hidden=!discoveryVisible||!hasLocal;measure();update();renderNav();return;}const i=keys.indexOf(key);if(i>=0)keys.splice(i,1);else{if(!keys.length)f.focusFold=true;keys.push(key);}if(!keys.includes('block:directive'))f.focusSymbol=null;f.focusReveal=null;apply(true);}
 function paintDiscovery(){pre.dataset.discovery=String(discoveryVisible);group.dataset.discovery=String(discoveryVisible);rail.setDiscovery(discoveryVisible);for(const {key,b} of legendButtons)if(key==='lexical'){b.dataset.discovery=String(discoveryVisible);b.setAttribute('aria-pressed',String(discoveryVisible));}}
 function apply(move=false){
   const anchor=lastVisible[0]?.[0]||jumpLine||1;
   ranges=selectedRanges();paintTop();const active=keys.length>0,folded=active&&!!f.focusFold;
   for(const g of gaps)g.remove();gaps=[];
   for(const x of chunks){x.match=!active||ranges.some(r=>overlaps(x.a,x.b,r));x.node.dataset.dim=String(active&&!x.match);x.node.dataset.match=String(active&&x.match);x.node.hidden=false;}
   if(folded){
     for(let i=0;i<chunks.length;){if(chunks[i].match){i++;continue;}let j=i+1;while(j<chunks.length&&!chunks[j].match)j++;const xs=chunks.slice(i,j),lo=xs[0].a,hi=xs.at(-1).b,expanded=f.focusReveal!=null&&f.focusReveal>=lo&&f.focusReveal<=hi;
       const gap=button((expanded?'▾ ':'▸ ')+'L'+lo+'–'+hi+' · '+(hi-lo+1)+' unrelated lines',()=>{f.focusReveal=expanded?null:lo;apply(false);scrollTo(expanded?(ranges.find(r=>r[0]>hi)?.[0]||ranges.at(-1)?.[1]||1):lo);update();},'Expand or collapse this unrelated range');gap.className='source-gap';xs[0].node.before(gap);gaps.push(gap);for(const x of xs)x.node.hidden=!expanded;i=j;}
   }
   pre.dataset.filtered=String(active);rail.setFilter(keys);
   for(const {key,b} of legendButtons)b.setAttribute('aria-pressed',String(key==='lexical'?discoveryVisible:keys.includes(key)));paintDiscovery();
   actions.hidden=!active;prev.disabled=next.disabled=!ranges.length;fold.disabled=!ranges.length;fold.setAttribute('aria-pressed',String(folded));fold.textContent=folded?'Unfold':'Fold';count.textContent=(keys.length===1&&keys[0]==='block:directive'?activeDirectiveGroups().length+' groups'+(f.focusSymbol?' · '+f.focusSymbol:'')+' · ':keys.length===1&&keys[0]==='block:function'&&!domain&&functions.length?functions.length+' scopes · ':'')+ranges.length+' ranges · '+ranges.reduce((n,r)=>n+r[1]-r[0]+1,0)+'/'+lines.length+' lines';
   measure();
   if(move){
     let target=anchor;if(active&&!ranges.some(r=>anchor>=r[0]&&anchor<=r[1]))target=ranges.find(r=>r[0]>=anchor)?.[0]||ranges[0]?.[0]||anchor;
     scrollTo(target);measure();
   }update();
 }
 function jumpTo(line,term,range){
   f.jump={line,term};f.activeRegion=range||{start:Math.max(1,line-8),end:Math.min(lines.length,line+15)};
   if(f.focusFold&&keys.length&&!ranges.some(r=>line>=r[0]&&line<=r[1])){f.focusReveal=line;apply(false);}
   // Jump within existing chunks; avoid rebuilding the entire file per tap.
   for(const x of chunks)if(x.node.classList.contains('source-jump'))x.node.classList.remove('source-jump');scrollTo(line,true);for(const [t,b] of termButtons)b.setAttribute('aria-pressed',String(t.line===line&&t.raw===term));update();say('Source · L'+line+(term?' · '+term:''));log('source-focus',{path:f.entry.path,line,term});
 }
 let measuredWidth=read.clientWidth,measuredHeight=read.clientHeight;const scheduleUpdate=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;if(current!==f||!pre.isConnected)return;if(measuredWidth!==read.clientWidth||measuredHeight!==read.clientHeight){measuredWidth=read.clientWidth;measuredHeight=read.clientHeight;measure();}update();});}};read.onscroll=scheduleUpdate;
 if(typeof ResizeObserver==='function'){sourceResize=new ResizeObserver(scheduleUpdate);sourceResize.observe(read);}
 apply(false);
 requestAnimationFrame(()=>{if(current!==f||atlasMode||!pre.isConnected)return;measure();if(jumpLine){if(f.focusFold&&keys.length&&!ranges.some(r=>jumpLine>=r[0]&&jumpLine<=r[1])){f.focusReveal=jumpLine;apply(false);}scrollTo(jumpLine,true);say('Source · L'+jumpLine+(jump.term?' · '+jump.term:''));}update();});
}
  function renderReader(){
    if(current)current.readingView=null;publishReadingContext();
    paintSaved();
    closeBlockletSide();beaconFooter.dataset.blocklets='false';cancelNativeRef();sourceResize?.disconnect();sourceResize=null;refRefresh=null;refPaint=null;read.onscroll=null;read.replaceChildren();related.replaceChildren();vocabStrip.replaceChildren();beaconFooter.replaceChildren();vocabStrip.hidden=true;related.hidden=true;native.hidden=!snapshot;rawBtn.hidden=true;probeBtn.hidden=!(current?.text!=null&&!atlasMode)&&!/^\/[^/]+\/[^/]+\/blob\/.+/.test(location.pathname);atlasBtn.textContent=atlasMode?'File':'Explore';atlasBtn.setAttribute('aria-pressed',String(atlasMode));
    if(atlasMode&&snapshot){native.href=githubURL();renderAtlas();return;}
    if(snapshot)native.href=githubURL(current?.entry.path||'');
    if(!current){title.textContent=snapshot?(dir?dir+'/':'Repository overview'):'Select a file';read.append(el('div',snapshot?'Search every path, open a folder or select a file. Explore reveals the repository vocabulary.':'Open a repository to begin.','content'));return;}
    title.textContent=current.entry.path;if(current.loading){read.append(el('div','Loading…','content'));return;}if(current.error){read.append(el('div',current.error,'content'));return;}
    const isMD=/\.(md|markdown)$/i.test(current.entry.path);rawBtn.hidden=!isMD;rawBtn.textContent=raw?'Preview':'Raw';
    if(isMD&&!raw){read.append(markdown(current.text));const f=current,g=fileGlossary(f);if(g.length){vocabStrip.hidden=false;const group=el('div',undefined,'overview-words');for(const t of g)group.append(button(t.label,()=>{raw=true;f.jump={line:t.line,term:t.raw};f.activeRegion={start:t.line,end:Math.min(f.lines,t.line+15)};renderReader();},'Source heading · L'+t.line));vocabStrip.append(group);}}else renderSource();
    if(current.links.length||current.mechanisms.length){related.hidden=false;related.append(el('span','Static candidates:','small'));
      for(const m of current.mechanisms){const b=button(m.label+' · L'+m.lines.join('/'),()=>{const p=el('pre',m.witness.join('\n'));read.prepend(p);read.scrollTop=0;},m.reason+' · lexical, not verified');related.append(b);}
      for(const l of current.links){const x=snapshot.entries.find(x=>x.path===l.path);if(x)related.append(button('↗ '+l.path.split('/').pop(),()=>openFile(x),l.path+' · candidate reference at line '+l.line));}
    }
    read.scrollTop=0;
  }
  async function copy(text){
    try{await navigator.clipboard.writeText(text);return true;}catch(e){
      const box=el('textarea');box.value=text;box.setAttribute('aria-label','Copy text manually');const overlay=el('div',undefined,'report');overlay.append(el('div','Clipboard unavailable — select and copy the text.'),box,button('Close',()=>overlay.remove()));panel.append(overlay);box.focus();box.select();log('clipboard-fallback',{message:String(e)});return false;
    }
  }
  // User records are independent of the bounded source caches.
  const SAVED_KEY='github-pocket-saved-v1';let savedRaw=null,savedCache=[];
  function readSaved(){const raw=localStorage.getItem(SAVED_KEY);if(raw===savedRaw)return savedCache.slice();const list=raw?JSON.parse(raw):[];if(!Array.isArray(list))throw Error('Saved records are not an array');savedRaw=raw;savedCache=list;return list.slice();}
  function savedFor(repo,path){try{return readSaved().find(r=>r.repo.toLowerCase()===repo.toLowerCase()&&r.path===path)||null;}catch(e){return null;}}
  // Read legacy notes in place; migrate only on an explicit write to their scope.
  function notesFor(r){if(!r)return [];if(Array.isArray(r.notes))return r.notes.slice();if(typeof r.note!=='string'||!r.note)return [];return [{id:'legacy',text:r.note,created:r.updated||null,updated:r.updated||null,commit:r.noteCommit||r.commit,line:r.noteLine}];}
  function noteCount(r){return Array.isArray(r?.notes)?r.notes.length:r?.note?1:0;}
  function noteTitle(n){const first=n.text.split(/\r?\n/).find(x=>x.trim())||'Untitled';return first.trim().replace(/^#{1,6}\s+/,'').slice(0,140);}
  function scopeLabel(t){return t.repo+(t.path?' / '+t.path+(t.kind==='folder'?'/':''):' · Repository');}
  function repoTarget(){return snapshot?{repo:snapshot.repo,path:'',commit:snapshot.commit,kind:'repo'}:null;}
  function target(){if(!snapshot)return null;if(atlasMode)return repoTarget();if(current)return {repo:snapshot.repo,path:current.entry.path,commit:snapshot.commit,kind:'file'};return dir?folderTarget(dir):repoTarget();}
  function folderTarget(path){return snapshot?{repo:snapshot.repo,path,commit:snapshot.commit,kind:'folder'}:null;}
  function paintNoteButton(b,t,label){const count=t?noteCount(savedFor(t.repo,t.path)):0;b.disabled=!t;b.textContent='✎'+(count?' '+count:'');b.classList.toggle('saved-mark',count>0);b.title=label+(count?' ('+count+')':'');b.setAttribute('aria-label',b.title);}
  function folderActions(path){const t=folderTarget(path),r=savedFor(t.repo,t.path),wrap=el('div',undefined,'folder-actions'),star=button(r?.star?'★':'☆',()=>toggleBookmark(t),r?.star?'Remove folder bookmark':'Bookmark folder'),note=button('✎',()=>showNotes(t),'Folder notes');star.classList.toggle('saved-mark',!!r?.star);star.setAttribute('aria-pressed',String(!!r?.star));star.setAttribute('aria-label',(r?.star?'Remove bookmark: ':'Bookmark folder: ')+path);note.classList.add('note-count');paintNoteButton(note,t,'Folder notes: '+path);wrap.append(star,note);return wrap;}
  function writeSaved(t,patch){const list=readSaved(),i=list.findIndex(r=>r.repo.toLowerCase()===t.repo.toLowerCase()&&r.path===t.path),old=i<0?{}:list[i],next={...old,...t,...patch,notes:patch.notes??notesFor(old),updated:Date.now()};delete next.note;delete next.noteCommit;delete next.noteLine;if(i>=0)list.splice(i,1);if(next.star||next.notes.length)list.unshift(next);localStorage.setItem(SAVED_KEY,JSON.stringify(list));log('saved-write',{path:t.path,star:!!next.star,noteCount:next.notes.length});paintSaved();if(snapshot)renderNav();return next;}
  function changeNote(t,original,text,anchor){const old=savedFor(t.repo,t.path),notes=notesFor(old),i=original?notes.findIndex(n=>n.id===original.id):-1;if(original&&(i<0||notes[i].text!==original.text||notes[i].updated!==original.updated))throw Error('Note changed elsewhere; reopen before editing');if(!text.trim()&&!original)return;if(!text.trim())notes.splice(i,1);else if(original)notes[i]={...notes[i],text,updated:Date.now()};else notes.unshift({id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),text,created:Date.now(),updated:Date.now(),commit:anchor.commit,line:anchor.line});return writeSaved(t,{notes,commit:old?.star?old.commit:t.commit});}
  function paintSaved(){const t=target(),r=t?savedFor(t.repo,t.path):null;starBtn.disabled=!t;starBtn.hidden=t?.kind==='repo'&&!r?.star;noteBtn.hidden=t?.kind==='repo';copyBtn.disabled=!t||(!atlasMode&&!!current&&current.text==null);starBtn.textContent=r?.star?'★':'☆';starBtn.classList.toggle('saved-mark',!!r?.star);starBtn.setAttribute('aria-pressed',String(!!r?.star));starBtn.setAttribute('aria-label',r?.star?'Remove bookmark':'Bookmark');paintNoteButton(noteBtn,t,'Current scope notes');paintNoteButton(repoNoteBtn,repoTarget(),'Repository notes');}
  function toggleBookmark(t=target()){if(!t)return;try{const old=savedFor(t.repo,t.path),r=writeSaved(old?.star?old:t,{star:!old?.star,bookmarkLine:old?.star?old.bookmarkLine:t.kind==='file'?current?.visibleRange?.[0]||current?.jump?.line||1:undefined});say(r.star?'Bookmarked':'Bookmark removed');}catch(e){fail('Bookmark not saved',e);}}
  function noteSource(t,n){const kind=t.kind||(t.path?'file':'repo'),commit=n?.commit||t.commit,base='https://github.com/'+pathURL(t.repo)+'/'+(kind==='file'?'blob':'tree')+'/'+commit+(t.path?'/'+pathURL(t.path):'');return {base,url:base+(kind==='file'&&n?.line?'#L'+n.line:''),label:(commit?.slice(0,8)||'')+(kind==='file'&&n?.line?' · L'+n.line:'')};}
  function noteCard(t,n,action){const b=button('',action,'Open note: '+noteTitle(n));b.className='notes-item';b.append(el('strong',noteTitle(n)),el('span',scopeLabel(t),'small'),el('span',[n.updated?new Date(n.updated).toLocaleDateString():'',noteSource(t,n).label].filter(Boolean).join(' · '),'small'));return b;}
  function showNotes(t=target(),after=null){if(!t)return;const overlay=el('div',undefined,'report note-dialog'),header=el('div',undefined,'note-header'),list=el('div',undefined,'notes-list'),count=el('div',undefined,'small');const label=t.kind==='repo'?'Repository':t.kind==='folder'?'Folder':'File';const add=button('+',()=>editNote(t,null,refresh),'Add independent Markdown note');add.className='note-add';add.setAttribute('aria-label','Add note');header.append(el('span',label+' notes · '+scopeLabel(t)),add,noteIcon('close','Close notes',()=>overlay.remove()));function refresh(){render();after?.();}function render(){list.replaceChildren();const notes=notesFor(savedFor(t.repo,t.path)).sort((a,b)=>(b.updated||0)-(a.updated||0));count.textContent=notes.length+' note'+(notes.length===1?'':'s');if(!notes.length)list.append(el('div','No notes yet. Tap + to add one.','small'));for(const n of notes)list.append(noteCard(t,n,()=>editNote(t,n,refresh)));}overlay.append(header,count,list);panel.append(overlay);render();if(!noteCount(savedFor(t.repo,t.path)))editNote(t,null,refresh);}
  function findSavedNotes(records,query){const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);return records.flatMap(r=>notesFor(r).map(n=>({r,n}))).filter(({r,n})=>{const hay=(scopeLabel(r)+'\n'+noteTitle(n)+'\n'+n.text).toLowerCase();return terms.every(t=>hay.includes(t));}).sort((a,b)=>(b.n.updated||0)-(a.n.updated||0));}
  function noteIcon(kind,label,action){
    const b=button('',action,label);b.className='note-icon';b.setAttribute('aria-label',label);
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
    p.setAttribute('d',({save:'M4 12l5 5L20 6',close:'M6 6l12 12M18 6L6 18',delete:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7'})[kind]);svg.append(p);b.append(svg);return b;
  }
  function editNote(t,original=null,after=null){
    if(!t)return;
    const anchor=original||{commit:t.commit,line:t.kind==='file'&&snapshot?.repo.toLowerCase()===t.repo.toLowerCase()&&snapshot?.commit===t.commit&&current?.entry.path===t.path?current?.visibleRange?.[0]||current?.jump?.line||1:undefined};
    const source=noteSource(t,anchor),initial=original?.text||'',overlay=el('div',undefined,'report note-dialog'),header=el('div',undefined,'note-header'),box=el('textarea',undefined,'note-editor'),preview=el('div',undefined,'note-preview');
    box.value=initial;box.placeholder='What is worth remembering here?';box.setAttribute('aria-label','Edit note text');
    const save=()=>{try{changeNote(t,original,box.value,anchor);overlay.remove();say(box.value.trim()?'Note saved':'Note removed');after?.();}catch(e){fail('Note not saved',e);}};
    const close=()=>{if(box.value!==initial&&!window.confirm('Discard unsaved changes?'))return;overlay.remove();};
    const md=button('Markdown',()=>setMode(true),'Rendered Markdown'),txt=button('TXT',()=>setMode(false),'Edit original Markdown text'),saveBtn=noteIcon('save','Save note',save),deleteBtn=noteIcon('delete','Delete note',()=>{if(original&&window.confirm('Delete this note?')){box.value='';save();}}),closeBtn=noteIcon('close','Back / cancel',close);
    function setMode(rendered){md.setAttribute('aria-pressed',String(rendered));txt.setAttribute('aria-pressed',String(!rendered));box.hidden=rendered;preview.hidden=!rendered;if(rendered){preview.replaceChildren(box.value?markdown(box.value,source.base):el('p','No note yet. Tap TXT to write.'));preview.scrollTop=0;}else box.focus();}
    function changed(){saveBtn.disabled=box.value===initial||!box.value.trim();deleteBtn.hidden=!original;}
    box.addEventListener('input',changed);
    const link=el('a',scopeLabel(t)+' · '+source.label,'note-anchor');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';
    header.append(el('span',original?noteTitle(original):'New note'),md,txt,saveBtn,deleteBtn,closeBtn);
    overlay.append(header,link,preview,box);panel.append(overlay);changed();setMode(!!original);
  }
  function showSymbols(){const overlay=el('div',undefined,'report'),list=el('div',undefined,'saved-list');overlay.append(el('strong','Reading symbols'));for(const [glyph,meaning] of Object.values(SYMBOLATURE)){const row=el('div',undefined,'saved-row');const key=el('strong',glyph);key.style.cssText='width:32px;text-align:center;font-size:20px;flex:0 0 32px';row.append(key,el('span',meaning));list.append(row);}overlay.append(list,el('div','Arrows describe source-backed relationships, not verified execution. ? marks ambiguity. Containment is not proof of functional composition.','small'),button('Close',()=>overlay.remove()));panel.append(overlay);}
  async function openSavedLocation(r,n,overlay){overlay.remove();const commit=n?.commit||r.commit,input=r.repo+'@'+commit;if(snapshot?.repo.toLowerCase()!==r.repo.toLowerCase()||snapshot?.commit!==commit)await openRepo(input);if(snapshot?.repo.toLowerCase()!==r.repo.toLowerCase()||snapshot?.commit!==commit){say('Could not open saved revision');return;}if(r.kind==='folder'){if(!snapshot.entries.some(x=>x.path===r.path&&x.type==='tree'||x.path.startsWith(r.path+'/'))){say('Saved folder not present in revision');return;}++fileGeneration;current=null;atlasMode=false;raw=false;setDir(r.path);renderReader();say('Saved folder · '+r.path);return;}if(r.path){const e=snapshot.entries.find(x=>x.path===r.path&&x.type==='blob');if(e){setDir(e.path.split('/').slice(0,-1).join('/'));await openFile(e,{line:n?.line||(!n&&r.bookmarkLine)||1,term:'Saved location'});}else say('Saved path not present in revision');}else{atlasMode=true;renderReader();}}
  function showSaved(){const overlay=el('div',undefined,'report'),header=el('div',undefined,'note-header'),list=el('div',undefined,'saved-list'),search=el('input',undefined,'saved-search');search.type='search';search.placeholder='Search all notes and bookmarks';search.setAttribute('aria-label',search.placeholder);header.append(el('span','Saved · All repositories'),noteIcon('close','Close saved',()=>overlay.remove()));
    function render(){list.replaceChildren();let records;try{records=readSaved();}catch(e){list.append(el('div','Saved records unavailable: '+e.message));return;}const q=search.value,terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean),notes=findSavedNotes(records,q),bookmarks=records.filter(r=>r.star&&terms.every(t=>scopeLabel(r).toLowerCase().includes(t)));list.append(el('div','Notes · '+notes.length,'saved-section'));for(const {r,n} of notes){const row=el('div',undefined,'saved-note-row'),open=button('↗',()=>openSavedLocation(r,n,overlay),'Open original source');open.className='icon-btn';open.setAttribute('aria-label','Open original source: '+scopeLabel(r));row.append(noteCard(r,n,()=>editNote(r,n,render)),open);list.append(row);}if(!notes.length)list.append(el('div','No matching notes.','small'));list.append(el('div','Bookmarks · '+bookmarks.length,'saved-section'));for(const r of bookmarks){const row=el('div',undefined,'saved-row'),open=button(scopeLabel(r),()=>openSavedLocation(r,null,overlay),'Open bookmark');open.className='saved-open';row.append(open,button('★',()=>{try{writeSaved(r,{star:false});render();}catch(e){fail('Bookmark not saved',e);}},'Remove bookmark'));list.append(row);}if(!bookmarks.length)list.append(el('div','No matching bookmarks.','small'));}
    search.oninput=render;overlay.append(header,search,list);panel.append(overlay);render();}
  function selectedText(){if(!current||atlasMode)return null;try{const sel=root.getSelection?.()||window.getSelection();if(!sel||sel.isCollapsed)return null;const text=sel.toString();if(!text.trim())return null;let range=sel.getComposedRanges?.({shadowRoots:[root]})?.[0];if(!range&&sel.rangeCount)range=sel.getRangeAt(0);if(range&&read.contains(range.startContainer)&&read.contains(range.endContainer))return {file:current,text};}catch(e){log('selection-read-error',{message:String(e)});}return null;}
  function copyContext(){if(copyBtn.disabled)return;const s=snapshot,f=!atlasMode&&current?.text!=null?current:null,selection=pendingSelection||selectedText();pendingSelection=null;if(!s)return;const overlay=el('div',undefined,'report'),box=el('textarea'),options=el('div',undefined,'context-options'),mode=el('select'),lo=el('input'),hi=el('input'),lineCount=f?f.text.split('\n').length:0;
    if(f){if(selection?.file===f)mode.append(new Option('Selected text','selection'));if(f.contextScope)mode.append(new Option('Current function','function'));if(f.visibleRange)mode.append(new Option('Visible source','visible'));mode.append(new Option('Line range','range'),new Option('Entire file','file'));lo.type=hi.type='number';lo.min=hi.min='1';lo.max=hi.max=String(lineCount);lo.value=String(f.visibleRange?.[0]||f.activeRegion?.start||1);hi.value=String(f.visibleRange?.[1]||f.activeRegion?.end||Math.min(40,lineCount));lo.setAttribute('aria-label','First line');hi.setAttribute('aria-label','Last line');}else mode.append(new Option('Repository paths','paths'));
    function preview(){lo.hidden=hi.hidden=mode.value!=='range';let content='',url='https://github.com/'+pathURL(s.repo)+'/tree/'+s.commit,range='';if(f){url='https://github.com/'+pathURL(s.repo)+'/blob/'+s.commit+'/'+pathURL(f.entry.path);if(mode.value==='selection')content=selection.text;else if(mode.value==='file')content=f.text;else{const [a,b]=mode.value==='function'?f.contextScope:mode.value==='visible'?f.visibleRange:[Number(lo.value),Number(hi.value)];if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>lineCount){box.value='';return;}range='#L'+a+'-L'+b;content=f.text.split('\n').slice(a-1,b).join('\n');}}else content=(s.truncated?'[Incomplete repository tree]\n':'')+s.entries.map(e=>e.path).join('\n');box.value='Source: '+url+range+'\nRevision: '+s.commit+'\n\n'+content;}
    mode.onchange=lo.oninput=hi.oninput=preview;options.append(mode,lo,hi);box.setAttribute('aria-label','Context to copy');overlay.append(el('div','Copy context · '+(f?.entry.path||s.repo)),options,box,button('Copy',async()=>{if(!box.value)return;if(await copy(box.value)){log('context-copy',{characters:box.value.length,scope:mode.value});overlay.remove();say('Context copied');}}),button('Close',()=>overlay.remove()));panel.append(overlay);preview();}
  function showReport(){
    const overlay=el('div',undefined,'report'),box=el('textarea');box.readOnly=true;box.value=JSON.stringify({schema:'github-pocket.report.v1',version:V,at:new Date().toISOString(),repo:snapshot?{name:snapshot.repo,ref:snapshot.ref,commit:snapshot.commit,entries:snapshot.entries.length,truncated:snapshot.truncated,cached}:null,atlas:{indexedFiles:sourceIndex.size,scan:scanSummary},selected:current?.entry.path||null,nativeProbe,cache:{...cacheStats,referenceEntries:nativeRefCache.size,referenceInFlight:!!nativeRefJob,referencePending:!!nativeRefPending},storageWarning,events},null,2);
    overlay.append(el('div','GitHub Pocket · diagnostic report'),box,button('Copy',async()=>{if(await copy(box.value))say('Report copied.');}),button('Close',()=>overlay.remove()));panel.append(overlay);
  }
  paintSaved();
  log('ready',{nativeRepo:nativeRepo()||null,gm:typeof GM!=='undefined'&&typeof GM.xmlHttpRequest==='function',version:V});
})();
