  // Source-witnessed recognizers: depends only on Syntax.face.
  const pocketSketches=(({face})=>{
    const blockletFace=face;
  function blockletWrite(n){
    if(n?.kind!=='state')return null;
    const m=n.label.match(/^([A-Za-z_$][\w$]*)\s*(\|=|&=|\^=|\+=|-=|=(?!=))\s*(.+)$/);
    if(!m||n.children.some(c=>c.kind!=='call'||c.children.length))return null;
    return {lhs:m[1],op:m[2],rhs:m[3],node:n};
  }
  function blockletSwitchTable(n){
    if(n.kind!=='switch'||n.children.length<2)return null;
    const rows=[];
    for(const c of n.children){
      if(c.kind!=='case'||c.children.length!==2||c.children[1].kind!=='exit'||c.children[1].label!=='break')return null;
      const w=blockletWrite(c.children[0]);if(!w||w.op!=='=')return null;
      rows.push({...w,branch:c,key:blockletFace(c).text});
    }
    if(!rows.every(r=>r.lhs===rows[0].lhs))return null;
    const members=rows.map(r=>r.rhs.match(/^([A-Za-z_$][\w$]*(?:->|\.))([A-Za-z_$][\w$]*)\(\)$/));
    const receiver=members.every(x=>x&&x[1]===members[0][1])?members[0][1]:'';
    return {lhs:rows[0].lhs,receiver,rows:rows.map((r,i)=>({...r,value:receiver?members[i][2]+'()':r.rhs}))};
  }
  function blockletGuardRun(ns,i){
    const rows=[];
    for(let j=i;j<ns.length;j++){
      const n=ns[j],b=n.kind==='choice'&&n.children.length===1?n.children[0]:null;
      if(!b||b.kind!=='branch'||!/^if\s+\(/.test(b.label)||b.children.length!==1)break;
      const w=blockletWrite(b.children[0]);if(!w||rows.length&&(w.lhs!==rows[0].lhs||w.op!==rows[0].op))break;
      rows.push({...w,branch:b,key:blockletFace(b).text});
    }
    return rows.length>=2?rows:null;
  }
  // A decision matrix is a projection of witnessed guarded writes, not an
  // evaluation of the program. Reject fall-through bodies and reordered axes.
  function blockletMatrix(n){
    if(n.kind!=='switch'||n.children.length<2)return null;
    const rows=[],columns=[],pending=[];
    let lhs='',op='';
    for(const c of n.children){
      if(c.kind!=='case')return null;
      pending.push(c);
      if(!c.children.length)continue;
      const body=c.children,tail=body.at(-1);
      if(tail.kind!=='exit'||tail.label!=='break')return null;
      const cells=new Map();
      for(const v of body.slice(0,-1)){
        const b=v.kind==='choice'&&v.children.length===1?v.children[0]:null;
        if(!b||b.kind!=='branch'||!/^if\s+\(/.test(b.label)||b.children.length!==1)return null;
        const w=blockletWrite(b.children[0]);if(!w||lhs&&(w.lhs!==lhs||w.op!==op))return null;
        lhs=w.lhs;op=w.op;const key=blockletFace(b).text;
        if(cells.has(key))return null;
        if(!columns.includes(key))columns.push(key);
        cells.set(key,{...w,branch:b});
      }
      rows.push({labels:pending.splice(0),cells,tail});
    }
    if(pending.length||columns.length<2||rows.length<2||rows.reduce((n,r)=>n+r.cells.size,0)<4)return null;
    // Do not silently discard ordering, even if the operator is commutative.
    for(const r of rows){const order=[...r.cells.keys()].map(k=>columns.indexOf(k));if(order.some((v,i)=>i&&v<order[i-1]))return null;}
    // A short cell key is backed by its exact observed expression. Normalize
    // matching numeric identifier/argument suffixes only if they equal the
    // guard's own numeric suffix. Keep all other characters unchanged.
    const templates=new Map(),byExact=new Map();
    for(const row of rows)for(const [key,w] of row.cells){
      const suffix=key.match(/^[A-Za-z_]+(\d+)$/)?.[1];
      let candidate=w.rhs;
      if(suffix!==undefined){
        candidate=candidate.replace(/\d+/g,(digits,offset,str)=>{
          if(digits!==suffix)return digits;
          const before=str[offset-1]||'',after=str[offset+digits.length]||'';
          return /[A-Za-z_]/.test(before)&&/[A-Za-z_]/.test(after)||before==='('&&after===')'?'§':digits;
        });
      }
      w.template=candidate;let g=templates.get(candidate);
      if(!g)templates.set(candidate,g={members:[],keys:new Set()});g.members.push(w);g.keys.add(key);
    }
    const legend=[];
    for(const row of rows)for(const [key,w] of row.cells){
      const group=templates.get(w.template);
      const pattern=group.keys.size>=2?w.template:w.rhs;
      if(!byExact.has(pattern)){const code=String.fromCharCode(65+legend.length);byExact.set(pattern,code);legend.push({code,pattern});}
      w.code=byExact.get(pattern);
    }
    if(legend.length>12)return null;
    return {lhs,op,columns,rows,legend};
  }
  // Each sketch is a source-backed projection. Preserve source order and
  // explicitly distinguish absent writes from false/zero assignments.
  function blockletCaseRows(n){
    if(n.kind!=='switch')return null;
    const rows=[],pending=[];
    for(let i=0;i<n.children.length;i++){
      const c=n.children[i];if(c.kind!=='case')return null;pending.push(c);
      if(!c.children.length)continue;
      const last=c.children.at(-1),ends=last.kind==='exit'&&last.label==='break';
      const next=n.children[i+1];
      const emptyDefault=next?.kind==='case'&&next.label==='default:'&&next.children.length===1&&next.children[0].kind==='exit'&&next.children[0].label==='break'&&i+1===n.children.length-1;
      if(!ends&&!emptyDefault)return null;
      rows.push({labels:pending.splice(0),body:ends?c.children.slice(0,-1):c.children,fallthrough:!ends});
    }
    return pending.length?null:rows;
  }
  function blockletAssignmentMatrix(n){
    const cases=blockletCaseRows(n);if(!cases||cases.length<2||cases.length>20)return null;
    const columns=[],rows=[];let total=0;
    for(const c of cases){
      const cells=new Map();
      for(const x of c.body){
        const w=blockletWrite(x);
        if(!w||w.op!=='='||x.children.length||cells.has(w.lhs))return null;
        if(!columns.includes(w.lhs))columns.push(w.lhs);
        cells.set(w.lhs,w);total++;
      }
      rows.push({...c,cells});
    }
    if(columns.length<2||columns.length>14||total<6)return null;
    if(rows.some(r=>[...r.cells.keys()].some((k,i,a)=>i&&columns.indexOf(k)<columns.indexOf(a[i-1]))))return null;
    if(total<rows.length*columns.length*.45)return null;
    return {columns,rows,total};
  }
  function blockletPriorityMatrix(n){
    const cases=blockletCaseRows(n);if(!cases||cases.length<3||cases.length>20)return null;
    let guards=null,lhs='';const rows=[];
    for(const c of cases){
      if(!c.body.length){rows.push({...c,cells:[]});continue;}
      if(c.body.length!==1||c.body[0].kind!=='choice'||c.body[0].label!=='Conditional')return null;
      const bs=c.body[0].children,labels=bs.map(b=>b.label),cells=[];
      if(bs.length<2||bs.length>8||bs[0].kind!=='branch'||!/^if\s+\(/.test(labels[0])||labels.at(-1)!=='else'||labels.slice(1,-1).some(x=>!/^else if\s+\(/.test(x)))return null;
      if(guards&&JSON.stringify(guards)!==JSON.stringify(labels))return null;guards=labels;
      for(const b of bs){if(b.kind!=='branch'||b.children.length!==1)return null;const w=blockletWrite(b.children[0]);if(!w||w.op!=='='||w.node.children.length||lhs&&lhs!==w.lhs)return null;lhs=w.lhs;cells.push(w);}
      rows.push({...c,cells});
    }
    if(!guards||rows.filter(r=>r.cells.length).length<2)return null;
    return {guards,lhs,rows};
  }
  function blockletCallRun(ns,i){
    const a=ns[i];if(a?.kind!=='call'||!a.args||!a.args.length)return null;
    const nodes=[];
    for(let j=i;j<ns.length&&nodes.length<32;j++){const b=ns[j];if(b.kind!=='call'||b.raw!==a.raw||b.args?.length!==a.args.length)break;nodes.push(b);}
    if(nodes.length<3)return null;
    const common=a.args.map((v,k)=>nodes.every(n=>n.args[k]===v)?v:null),vary=common.map((v,k)=>v===null?k:-1).filter(k=>k>=0);
    return {kind:'calls',nodes,common,vary,name:a.raw};
  }
  function blockletLiteralRun(ns,i){
    const a=blockletWrite(ns[i]);if(!a||a.op!=='='||!/^(?:true|false|nullptr|NULL|[-+]?(?:0[xX][\da-fA-F]+|\d+)[uUlL]*)$/.test(a.rhs))return null;
    const nodes=[],names=[],seen=new Set();
    for(let j=i;j<ns.length&&nodes.length<32;j++){const w=blockletWrite(ns[j]);if(!w||w.op!=='='||w.rhs!==a.rhs||seen.has(w.lhs))break;nodes.push(w.node);names.push(w.lhs);seen.add(w.lhs);}
    return nodes.length>=4?{kind:'literal',nodes,names,value:a.rhs}:null;
  }
  function blockletBitfield(ns,i){
    const first=ns[i],m=first?.label.match(/^uint(8|16|32)_t\s+([A-Za-z_]\w*)\s*=\s*(.+?)\s*&\s*(0[xX][\da-fA-F]+|\d+)[uUlL]*$/);
    if(first?.kind!=='state'||!m||first.children.length)return null;
    const width=+m[1],name=m[2],max=(1n<<BigInt(width))-1n,fields=[],nodes=[first];let used=0n;
    function add(mask,expr,node,condition=''){
      let bits;try{bits=BigInt(mask);}catch{return false;}
      if(!bits||bits>max||(used&bits)!==0n)return false;
      let lo=0,hi=0;while(((bits>>BigInt(lo))&1n)===0n)lo++;
      hi=lo;while(((bits>>BigInt(hi+1))&1n)!==0n)hi++;
      if((((1n<<BigInt(hi-lo+1))-1n)<<BigInt(lo))!==bits)return false;
      used|=bits;fields.push({lo,hi,expr,node,condition});return true;
    }
    if(!/^[\w.[\]]+$/.test(m[3].trim())||!add(m[4],m[3].trim(),first))return null;
    let j=i+1,guards=0;
    for(;j<ns.length;j++){
      const n=ns[j],b=n.kind==='choice'&&n.children.length===1?n.children[0]:null;
      if(!b||b.kind!=='branch'||!/^if\s+\(!?[A-Za-z_]\w*\)$/.test(b.label)||b.children.length!==1)break;
      const w=blockletWrite(b.children[0]);if(!w||w.lhs!==name||w.op!=='|='||! /^(?:0[xX][\da-fA-F]+|\d+)[uUlL]*$/.test(w.rhs))break;
      if(!add(w.rhs.replace(/[uUlL]+$/,''),'1',w.node,blockletFace(b).text))return null;
      nodes.push(n);guards++;
    }
    if(guards<3)return null;
    for(;j<ns.length;j++){
      const w=blockletWrite(ns[j]),p=w?.rhs.match(/^\(\s*([A-Za-z_]\w*)\s*&\s*(0[xX][\da-fA-F]+|\d+)[uUlL]*\s*\)$/);
      if(!w||w.lhs!==name||w.op!=='|='||!p)break;
      if(!add(p[2],p[1],w.node))return null;nodes.push(w.node);
    }
    // Require an explicit final copy out. Do not speculate about a later write.
    const tail=ns[j],out=tail?.label.match(/^([\w.[\]]+)\s*=\s*([A-Za-z_]\w*)$/);
    if(tail?.kind!=='state'||!out||out[2]!==name||out[1]===name)return null;nodes.push(tail);
    return {kind:'bits',nodes,width,name,fields:fields.sort((a,b)=>b.hi-a.hi),dest:out[1]};
  }
  function blockletCaseInventory(n){
    if(n.kind!=='switch'||n.children.length<12||n.children.some(x=>x.kind!=='case'))return null;
    const rows=[],labels=[];
    for(const c of n.children){
      labels.push(c);
      if(!c.children.length)continue;
      const body=c.children.flatMap(x=>x.kind==='scope'?x.children:[x]),names=[];
      for(const x of body){
        if(x.kind==='call'&&x.raw)names.push(x.raw+'()');
        else if(x.kind==='state'){const w=blockletWrite(x);if(w)names.push(w.lhs);}
      }
      rows.push({labels:labels.splice(0),names:[...new Set(names)],node:c});
    }
    if(labels.length)rows.push({labels:labels.splice(0),names:[],node:n.children.at(-1)});
    return rows;
  }
  // Ordered comparison-and-replacement, NOT a proof of mathematical min/max.
  function blockletConvergence(ns,i){
    const first=ns[i],m=first?.label.match(/^(?:int|unsigned(?: int)?|long|u?int(?:8|16|32|64)_t|size_t|auto)\s+([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)$/);
    if(first?.kind!=='state'||!m||first.children.length)return null;
    const name=m[1],rows=[],nodes=[first];let direction='';
    const esc=x=>x.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
    function parse(n,guards=[],setup=null){
      if(n.kind!=='choice'||n.children.length!==1)return null;
      const b=n.children[0];
      if(b.kind==='compile'){
        if(!/^#\s*(?:if|ifdef|ifndef)\b/.test(b.label)||b.children.length!==1)return null;
        return parse(b.children[0],[...guards,b],setup);
      }
      if(b.kind!=='branch'||!/^if\s+\(/.test(b.label))return null;
      const condition=blockletFace(b).text,body=b.children;
      if(body.length===1&&body[0].kind==='choice')return parse(body[0],[...guards,b],setup);
      if(body.length===2&&body[1].kind==='choice'&&!setup){
        const d=body[0],decl=d.label.match(/^(?:int|unsigned(?: int)?|long|u?int(?:8|16|32|64)_t|size_t|auto)\s+([A-Za-z_]\w*)\s*=\s*(.+)$/);
        if(d.kind!=='state'||!decl||decl[1]===name)return null;
        return parse(body[1],[...guards,b],{name:decl[1],expr:decl[2],node:d});
      }
      if(body.length!==1)return null;
      const w=blockletWrite(body[0]);if(!w||w.lhs!==name||w.op!=='='||!/^[A-Za-z_]\w*$/.test(w.rhs)||w.node.children.length||w.rhs===name||setup&&setup.name!==w.rhs)return null;
      // Only split off a final conjunction comparison; no reordering of guards,
      // no accepting an OR condition or a comparison buried in other syntax.
      const cmp=new RegExp('^'+esc(w.rhs)+'\\s*([<>])\\s*'+esc(name)+'$'),parts=condition.match(/^(.*)\s+&&\s+\(([^()]*)\)$/);
      let c=cmp.exec(condition),eligible='';
      if(!c&&parts){
        c=cmp.exec(parts[2]);eligible=parts[1].trim();
        // A top-level OR would make this decomposition invalid.
        let depth=0,quote='',escaped=false;
        for(let k=0;k<eligible.length;k++){const ch=eligible[k];if(quote){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch===quote)quote='';continue;}if(ch==='"'||ch==="'")quote=ch;else if(ch==='('||ch==='[')depth++;else if(ch===')'||ch===']')depth--;else if(depth===0&&(eligible.slice(k,k+2)==='||'||ch==='?'||ch===','))return null;}
        if(depth!==0||quote)return null;
      }
      if(!c)return null;
      return {candidate:w.rhs,op:c[1],guards,eligible,branch:b,write:w.node,setup};
    }
    let j=i+1;
    for(;j<ns.length;j++){const row=parse(ns[j]);if(!row||direction&&direction!==row.op)break;direction=row.op;rows.push(row);nodes.push(ns[j]);}
    if(rows.length<3)return null;
    const tail=ns[j];const returns=tail?.kind==='exit'&&tail.label==='return '+name;
    if(returns)nodes.push(tail);
    return {kind:'convergence',name,seed:m[2],direction,rows,nodes,returns};
  }
  // Explicit writes to the selected switch expression. Not a complete FSM:
  // calls, aliasing and earlier side effects can change state/eligibility.
  function blockletStateWrites(n){
    const cases=blockletCaseRows(n);if(!cases||cases.length<3||cases.length>24)return null;
    const selector=blockletFace(n).text;
    if(!/^[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[\s*[A-Za-z_0-9]+\s*\])*$/.test(selector))return null;
    const key=selector.replace(/\s/g,''),esc=key.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),assign=new RegExp('^'+esc+'=(?![=])([A-Za-z_]\\w*|(?:0[xX][\\da-fA-F]+|\\d+)[uUlL]*)$'),inc=new RegExp('^(?:'+esc+'(\\+\\+|--)|(\\+\\+|--)'+esc+')$');
    const rows=[];let total=0,active=0;
    for(const c of cases){
      if(c.fallthrough)return null;
      const writes=[];
      function scan(ns,guards=[]){
        for(const x of ns){
          if(x.kind==='choice'&&x.label==='Conditional'){
            const earlier=[];
            for(const b of x.children){
              if(b.kind!=='branch')return false;
              const raw=b.label,condition=blockletFace(b).text;
              if(!/^if\s+\(|^else if\s+\(|^else$/.test(raw))return false;
              const path=[...guards,...earlier.map(z=>({text:'¬('+z.text+')',node:z.node}))];
              if(raw!=='else')path.push({text:condition,node:b});
              if(!scan(b.children,path))return false;
              if(raw!=='else')earlier.push({text:condition,node:b});
            }
            continue;
          }
          if(x.kind==='scope'){if(!scan(x.children,guards))return false;continue;}
          const raw=x.label.replace(/\s/g,''),a=assign.exec(raw),b=inc.exec(raw);
          if((a||b)&&x.kind==='state'){writes.push({value:a?a[1]:(b[1]||b[2]),guards,node:x});continue;}
          // Do not hide complex explicit writes to the same selector, or
          // promote writes inside loops, nested switches or compile branches.
          if(x.children.length){const mentions=y=>y.label.replace(/\s/g,'').includes(key)||y.children.some(mentions);if(x.children.some(mentions))return false;}
          if(x.kind==='state'&&raw.includes(key)&&new RegExp(esc+'(?:[+\\-*/%&|^]?=(?!=)|\\+\\+|--)').test(raw))return false;
        }return true;
      }
      if(!scan(c.body))return null;
      if(writes.length){active++;total+=writes.length;}rows.push({...c,writes});
    }
    return active>=2&&total>=3&&total<=30?{selector,rows,total}:null;
  }
  // Numeric slots are a visual template only; exact per-cell witnesses survive.
  function blockletNumericParts(text){
    const parts=[],values=[];let p=0;
    const re=/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|0[xX][0-9a-fA-F]+|\d+/g;
    for(const m of text.matchAll(re)){
      if(/^["']/.test(m[0]))continue;
      parts.push(text.slice(p,m.index));values.push(m[0]);p=m.index+m[0].length;
    }
    parts.push(text.slice(p));return {parts,values,key:JSON.stringify(parts)};
  }
  function blockletAlignedRun(ns,i){
    function branch(n){const b=n?.kind==='choice'&&n.children.length===1?n.children[0]:null;return b?.kind==='branch'&&/^if\s+\(/.test(b.label)?b:null;}
    const a=branch(ns[i]);if(!a)return null;
    const head=blockletNumericParts(a.label);if(!head.values.length)return null;
    const groups=[];
    for(let j=i;j<ns.length&&groups.length<8;j++){
      const b=branch(ns[j]);if(!b)break;
      const p=blockletNumericParts(b.label);
      if(p.key!==head.key||groups.some(g=>g.b.label===b.label))break;
      groups.push({b,node:ns[j],head:p});
    }
    if(groups.length<3)return null;
    function flatten(b){
      const out=[];
      function walk(nodes,depth){
        for(const n of nodes){
          if(n.kind==='choice'){walk(n.children,depth);continue;}
          const text=n.witness||n.label,parts=blockletNumericParts(text);
          out.push({node:n,text,parts,depth,key:n.kind+'|'+depth+'|'+parts.key});
          // Calls inside expressions already appear in their exact witness.
          if(!/^(?:call|state|expression|statement|exit)$/.test(n.kind))walk(n.children,depth+1);
        }
      }
      walk(b.children,0);return out;
    }
    const seqs=groups.map(g=>flatten(g.b));if(seqs.some(x=>x.length<4||x.length>130))return null;
    let rows=seqs[0].map(x=>({key:x.key,cells:[x]})),matches=0;
    for(let k=1;k<seqs.length;k++){
      const seq=seqs[k],a=rows.length,b=seq.length;
      if(a>200)return null;
      const dp=Array.from({length:a+1},()=>new Uint16Array(b+1));
      for(let x=a-1;x>=0;x--)for(let y=b-1;y>=0;y--)dp[x][y]=rows[x].key===seq[y].key?1+dp[x+1][y+1]:Math.max(dp[x+1][y],dp[x][y+1]);
      if(dp[0][0]<Math.min(a,b)*.45)return null;
      matches+=dp[0][0];const next=[];let x=0,y=0;
      while(x<a||y<b){
        if(x<a&&y<b&&rows[x].key===seq[y].key){next.push({key:rows[x].key,cells:[...rows[x++].cells,seq[y++]]});}
        else if(y<b&&(x===a||dp[x][y+1]>dp[x+1][y])){next.push({key:seq[y].key,cells:[...Array(k).fill(null),seq[y++]]});}
        else next.push({key:rows[x].key,cells:[...rows[x++].cells,null]});
      }
      rows=next;
    }
    if(rows.length>160||matches<8)return null;
    const shared=rows.filter(r=>r.cells.every(Boolean)).length;
    if(shared<4)return null;
    for(const r of rows){
      const c=r.cells.find(Boolean),slots=c.parts.values.map((v,j)=>r.cells.some(x=>x&&x.parts.values[j]!==v)?j:-1).filter(j=>j>=0);
      const unique=[],slotMap=new Map();
      for(const j of slots){const vector=JSON.stringify(r.cells.map(x=>x?x.parts.values[j]:null));let k=unique.findIndex(v=>v.vector===vector);if(k<0){k=unique.length;unique.push({vector,j});}slotMap.set(j,k+1);}
      r.template=c.parts.parts.map((p,j)=>p+(j<c.parts.values.length?(slotMap.has(j)?'‹'+slotMap.get(j)+'›':c.parts.values[j]):'')).join('');
      r.slots=unique.map(x=>x.j);r.depth=c.depth;
    }
    return {kind:'aligned',nodes:groups.map(g=>g.node),groups,rows,shared};
  }
  function blockletPath(text){return /^[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[\s*(?:[A-Za-z_]\w*|0[xX][\da-fA-F]+|\d+)\s*\])*$/.test(text);}
  function blockletTransferMatrix(n){
    const cases=blockletCaseRows(n);if(!cases||cases.length<3||cases.length>16)return null;
    const columns=[],rows=[];let count=0;
    for(const c of cases){
      const cells=new Map(),prefix=[];let writing=false;
      for(const x of c.body){
        if(!writing&&x.kind==='call'&&x.witness){prefix.push(x);continue;}
        const m=x.kind==='state'&&!x.children.length&&x.label.match(/^(.+?)\s*=\s*([^=]+)$/);
        if(!m||!blockletPath(m[1].trim())||!blockletPath(m[2].trim())||!m[1].includes('[')&&!m[2].includes('['))return null;
        writing=true;const dst=m[1].trim(),src=m[2].trim();if(cells.has(src))return null;
        if(!columns.includes(src))columns.push(src);
        cells.set(src,{dst,node:x});count++;
      }
      rows.push({...c,cells,prefix});
    }
    if(columns.length<2||columns.length>12||count<6||rows.some(r=>[...r.cells.keys()].some((k,i,a)=>i&&columns.indexOf(k)<columns.indexOf(a[i-1]))))return null;
    if(count<rows.length*columns.length*.45||!columns.some(k=>rows.filter(r=>r.cells.has(k)).length>=3))return null;
    return {columns,rows};
  }
  // A set of explicit mask tests on one source. Unmentioned bits are unknown.
  function blockletBitDecode(ns,i){
    const nodes=[],fields=[],names=new Set();let source='',used=0n;
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],m=n?.kind==='state'&&!n.children.length&&n.label.match(/^(?:(?:const\s+)?bool\s+)?([A-Za-z_]\w*)\s*=\s*\(\s*([A-Za-z_]\w*)\s*&\s*(0[xX][\da-fA-F]+|\d+)[uUlL]*\s*\)\s*(?:(\?)\s*(true|false)\s*:\s*(true|false)|(!=|==)\s*0)$/);
      if(!m||source&&source!==m[2]||names.has(m[1])||m[1]===m[2]||m[3]&&m[4]&&m[5]===m[6])break;
      let bits;try{bits=BigInt(m[3]);}catch{break;}
      if(!bits||bits>0xffffffffn||(used&bits)!==0n||(bits&(bits-1n))!==0n)break;
      let bit=0;while((bits>>BigInt(bit))!==1n)bit++;
      source=m[2];used|=bits;names.add(m[1]);nodes.push(n);
      fields.push({name:m[1],bit,invert:m[4]?m[5]==='false':m[7]==='==',node:n});
    }
    return nodes.length>=3?{kind:'decode',nodes,source,fields}:null;
  }
  function blockletReadRun(ns,i){
    const nodes=[],rows=[];let call='';
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],c=n?.children?.[0],m=n?.kind==='state'&&n.children.length===1&&c.kind==='call'&&!c.children.length&&c.witness&&n.label.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
      if(!m||m[2]!==c.witness||call&&call!==c.witness)break;
      call=c.witness;nodes.push(n);rows.push({name:m[1],node:n});
    }
    return nodes.length>=3?{kind:'reads',nodes,rows,call}:null;
  }
  function blockletMaskRun(ns,i){
    const nodes=[],rows=[];let target='',op='';
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],m=n?.kind==='state'&&!n.children.length&&n.label.match(/^([A-Za-z_]\w*)\s*(\|=|&=|\^=)\s*(.+)$/);
      if(!m||target&&(target!==m[1]||op!==m[2]))break;
      const rhs=m[3],p=rhs.match(/^(~)?\(\s*1[uUlL]*\s*<<\s*([A-Za-z_]\w*|\d+)\s*\)$/);
      if(!p&&!/^(?:~)?(?:[A-Za-z_]\w*|0[xX][\da-fA-F]+|\d+)[uUlL]*$/.test(rhs))break;
      target=m[1];op=m[2];nodes.push(n);rows.push({value:rhs,node:n});
    }
    return nodes.length>=3?{kind:'masks',nodes,rows,target,op}:null;
  }
  function blockletTransformRun(ns,i){
    const nodes=[],rows=[];let name='',base='';
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],c=n?.children?.[0],m=n?.kind==='state'&&n.children.length===1&&c.kind==='call'&&c.args?.length===1&&!c.children.length&&n.label.match(/^(.+?)\s*=\s*(.+)$/);
      if(!m||m[2]!==c.witness||!blockletPath(m[1].trim()))break;
      const lhs=m[1].trim(),b=lhs.match(/^([A-Za-z_]\w*(?:(?:\.|->)[A-Za-z_]\w*)?)(?:\[[^\]]+\]|(?:\.|->)[A-Za-z_]\w*)$/);
      if(!b||name&&(name!==c.raw||base!==b[1]))break;
      name=c.raw;base=b[1];nodes.push(n);rows.push({dst:lhs,arg:c.args[0],node:n});
    }
    return nodes.length>=3?{kind:'transform',nodes,rows,name}:null;
  }
  // A literal pair of writes from the same expression, one shifted.
  // No assumption about address type, register width or physical layout.
  function blockletSplitWrites(ns,i){
    const nodes=[],rows=[];let shift='';
    for(let j=i;j+1<ns.length&&rows.length<16;j+=2){
      const a=ns[j],b=ns[j+1],pa=a.kind==='state'&&a.label.match(/^(.+?)\s*=\s*([^=]+)$/),pb=b.kind==='state'&&b.label.match(/^(.+?)\s*=\s*(.+?)\s*>>\s*(\d+)$/);
      if(!pa||!pb||pa[2]!==pb[2]||pa[1]===pb[1]||shift&&shift!==pb[3])break;
      if(!/^(?:\*\w+\([A-Za-z_]\w*\)|[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*)$/.test(pa[1])||!/^(?:\*\w+\([A-Za-z_]\w*\)|[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*)$/.test(pb[1]))break;
      if(!/^(?:\([A-Za-z_]\w*\)\s*)?[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*$/.test(pa[2]))break;
      shift=pb[3];nodes.push(a,b);rows.push({source:pa[2],direct:pa[1],shifted:pb[1],a,b});
    }
    return rows.length>=3?{kind:'split',nodes,rows,shift}:null;
  }
  function blockletProducerRun(ns,i){
    const nodes=[],rows=[];let name='',temp='',argIndex=-1,argForm='',argc=0;
    for(let j=i;j+1<ns.length&&rows.length<16;j+=2){
      const a=ns[j],b=ns[j+1],w=a.kind==='state'&&a.label.match(/^([A-Za-z_]\w*)\s*=\s*([^=]+)$/);
      if(!w||b.kind!=='call'||!b.args||!b.raw||a.children.length)break;
      const idx=b.args.map((v,k)=>v===w[1]||v==='&'+w[1]?k:-1).filter(k=>k>=0);
      if(idx.length!==1||name&&(name!==b.raw||temp!==w[1]||argIndex!==idx[0]||argForm!==b.args[idx[0]]||argc!==b.args.length))break;
      name=b.raw;temp=w[1];argIndex=idx[0];argForm=b.args[argIndex];argc=b.args.length;
      nodes.push(a,b);rows.push({expr:w[2],args:b.args,a,b});
    }
    if(rows.length<3)return null;
    const common=rows[0].args.map((v,k)=>rows.every(r=>r.args[k]===v)?v:null),vary=common.map((v,k)=>v===null?k:-1).filter(k=>k>=0);
    if(!vary.length)return null;
    return {kind:'producer',nodes,rows,name,temp,common,vary};
  }
  function blockletExitRun(ns,i){
    const nodes=[],rows=[];let mode='';
    for(let j=i;j<ns.length&&nodes.length<20;j++){
      const n=ns[j],b=n?.kind==='choice'&&n.children.length===1?n.children[0]:null;
      if(b?.kind!=='branch'||!/^if\s+\(/.test(b.label)||b.children.length!==1)break;
      const x=b.children[0],m=x.kind==='exit'&&x.label.match(/^(return|goto|throw|break|continue)(?:\s+(.+))?$/);
      if(!m||mode&&mode!==m[1])break;
      mode=m[1];nodes.push(n);rows.push({guard:blockletFace(b).text,branch:b,exit:x,value:m[2]||'—'});
    }
    return rows.length>=3?{kind:'exits',nodes,rows,mode}:null;
  }

  // Literal witnessed extraction inventory, not a proof of field widths.
  function blockletShiftExtract(ns,i){
    let source='',mask='',last=null,direction=0;const nodes=[],fields=[],dests=new Set();
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],m=n?.kind==='state'&&!n.children.length&&n.label.match(/^([A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*)\s*=\s*(?:\(\s*([A-Za-z_]\w*)\s*>>\s*(\d+)\s*\)|([A-Za-z_]\w*))\s*&\s*([A-Za-z_]\w*|0[xX][\da-fA-F]+|\d+)[uUlL]*$/);
      if(!m)break;
      const src=m[2]||m[4],shift=m[3]===undefined?0:Number(m[3]);
      if(!Number.isSafeInteger(shift)||shift>255||source&&source!==src||mask&&mask!==m[5]||dests.has(m[1]))break;
      if(last!==null){const sign=Math.sign(shift-last);if(!sign||direction&&sign!==direction)break;direction=sign;}
      source=src;mask=m[5];last=shift;dests.add(m[1]);nodes.push(n);fields.push({dst:m[1],shift,node:n});
    }
    return fields.length>=3&&direction?{kind:'extract',nodes,fields,source,mask}:null;
  }
  // OR-composed, explicitly shifted path expressions; no assumed byte order.
  function blockletPackedExpression(ns,i){
    const n=ns[i],m=n?.kind==='state'&&!n.children.length&&n.label.match(/^(?:(?:const\s+)?(?:u?int(?:8|16|32|64)_t|u(?:8|16|32|64)|unsigned(?:\s+int)?|int|long|auto)\s+)?([A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*)\s*=\s*(.+)$/);
    if(!m)return null;
    const rhs=m[2],terms=[];let start=0,depth=0;
    for(let k=0;k<rhs.length;k++){
      const c=rhs[k];if(c==='(')depth++;else if(c===')'){if(--depth<0)return null;}
      else if(c==='|'&&depth===0){if(rhs[k+1]==='|'||rhs[k-1]==='|')return null;terms.push(rhs.slice(start,k).trim());start=k+1;}
    }
    if(depth||!terms.length)return null;terms.push(rhs.slice(start).trim());if(terms.length>8)return null;
    const fields=[],seen=new Set(),shifts=new Set();
    for(const term of terms){
      const a=term.match(/^\(\s*(.+?)\s*<<\s*(\d+)\s*\)$/)||term.match(/^(.+?)\s*<<\s*(\d+)$/);
      const source=a?a[1].trim():term.replace(/^\(\s*([A-Za-z_][\w.[\]>-]*)\s*\)$/,'$1');
      const shift=a?Number(a[2]):0;
      if(!blockletPath(source)||!Number.isSafeInteger(shift)||shift>255||seen.has(source)||shifts.has(shift))return null;
      seen.add(source);shifts.add(shift);fields.push({source,shift,node:n});
    }
    return fields.some(x=>x.shift)?{kind:'pack',nodes:[n],dest:m[1],fields}:null;
  }
  const blockletSequenceMemo=new WeakMap();
  function blockletSequenceSketch(ns,i){
    let cache=blockletSequenceMemo.get(ns);if(!cache){cache=new Map();blockletSequenceMemo.set(ns,cache);}if(cache.has(i))return cache.get(i);
    const result=blockletBitfield(ns,i)||blockletBitDecode(ns,i)||blockletShiftExtract(ns,i)||blockletPackedExpression(ns,i)||blockletConvergence(ns,i)||blockletAlignedRun(ns,i)||blockletSplitWrites(ns,i)||blockletProducerRun(ns,i)||blockletMaskRun(ns,i)||blockletTransformRun(ns,i)||blockletReadRun(ns,i)||blockletCallRun(ns,i)||blockletLiteralRun(ns,i)||blockletExitRun(ns,i);
    cache.set(i,result);return result;
  }
  // A landmark is a witnessed, substantial table previously encountered in
  // this function, not an inferred data/control dependency.
  function blockletLandmark(roots,view,prior,dismissed){
    if(!view.length)return null;
    const lo=view[0][0],hi=view.at(-1)[1];
    const runs=[];
    for(let i=0;i<roots.length;i++){
      const m=blockletSequenceSketch(roots,i);
      if(!m)continue;
      if(m.kind==='calls'&&m.nodes.length>=4&&m.vary.length>=2){
        const start=m.nodes[0].start,end=m.nodes.at(-1).end;
        const id=m.nodes[0].id;
        if(!dismissed.has(id)&&m.nodes.some(n=>blockletIntersects(n,view)))runs.push({...m,start,end,id});
      }
      i+=m.nodes.length-1;
    }
    if(prior&&prior.start<=hi&&!dismissed.has(prior.id)){
      // Keep the existing spatial reference while it intersects the viewport.
      if(prior.end>=lo)return prior;
      // Replace only when another substantial table is actually encountered.
      return runs.find(m=>m.start>prior.end)||prior;
    }
    return runs[0]||null;
  }
  function blockletIntersects(node,ranges){return ranges.some(([a,b])=>node.start<=b&&node.end>=a);}
  // Compact ordered inventory of every recognized sketch inside a function's
  // top-level statements; strictly witnessed by existing recognizers.
  function blockletFunctionShapes(ns){
    const out=[];if(!Array.isArray(ns))return out;
    for(let i=0;i<ns.length;i++){
      const seq=blockletSequenceSketch(ns,i);
      if(seq){out.push({kind:seq.kind,count:seq.rows?.length||seq.fields?.length||seq.nodes.length,start:seq.nodes[0].start,end:seq.nodes.at(-1).end,node:seq.nodes[0]});i+=seq.nodes.length-1;continue;}
      const n=ns[i];
      if(n?.kind==='switch'){
        const sw=blockletAssignmentMatrix(n)?['assignment',blockletAssignmentMatrix(n)]:
          blockletPriorityMatrix(n)?['priority',blockletPriorityMatrix(n)]:
          blockletMatrix(n)?['matrix',blockletMatrix(n)]:
          blockletTransferMatrix(n)?['transfer',blockletTransferMatrix(n)]:
          blockletStateWrites(n)?['stateWrites',blockletStateWrites(n)]:
          blockletSwitchTable(n)?['switchTable',blockletSwitchTable(n)]:
          blockletCaseInventory(n)?['caseInventory',blockletCaseInventory(n)]:null;
        if(sw){const m=sw[1];out.push({kind:sw[0],count:m.rows?.length||m.total||m.groups?.length||n.children.length,start:n.start,end:n.end,node:n});continue;}
      }
      const g=blockletGuardRun(ns,i);
      if(g){out.push({kind:'guard',count:g.length,start:ns[i].start,end:ns[i+g.length-1].end,node:ns[i]});i+=g.length-1;}
    }
    return out;
  }

  // Strictly AST-witnessed structural counts for negative-fact badges.
  // Does not claim absence of macro side effects or aliased mutations.
  function blockletFacts(ns){
    let exits=0,loops=0,switches=0,branches=0,calls=0;
    const exitKinds=Object.create(null);
    function walk(list){
      if(!Array.isArray(list))return;
      for(const n of list){
        if(!n)continue;
        if(n.kind==='exit'){exits++;const m=(n.label||'').match(/^(return|goto|throw|break|continue)\b/);const k=m?m[1]:'exit';exitKinds[k]=(exitKinds[k]||0)+1;}
        else if(n.kind==='loop')loops++;
        else if(n.kind==='switch')switches++;
        else if(n.kind==='choice')branches++;
        else if(n.kind==='call')calls++;
        if(n.children?.length)walk(n.children);
      }
    }
    walk(ns);
    return {exits,exitKinds,loops,switches,branches,calls};
  }
  // Grouped exit-target map (goto <label>, return <val>, break, continue, throw)
  // preserving enclosing guard predicates and exact source line witnesses.
  function blockletBailouts(ns){
    const groups=new Map();let total=0;
    function walk(list,guard){
      if(!Array.isArray(list))return;
      for(const n of list){
        if(!n)continue;
        if(n.kind==='exit'){
          total++;
          const raw=(n.label||'exit').trim();
          const m=raw.match(/^(return|goto|throw|break|continue)(?:\s+(.+))?$/);
          const kind=m?m[1]:'exit';
          const key=m?(m[1]==='goto'?'goto '+(m[2]||'?'):m[1]==='return'?'return'+(m[2]?' '+m[2].slice(0,28):''):m[1]):raw.slice(0,32);
          let g=groups.get(key);if(!g){g={key,kind,count:0,items:[]};groups.set(key,g);}
          g.count++;g.items.push({line:n.start,end:n.end,guard:guard||'(unconditional)',raw,node:n});
        }else{
          let nextGuard=guard;
          if(n.kind==='branch')nextGuard=blockletFace(n).text||n.label||guard;
          else if(n.kind==='case')nextGuard=blockletFace(n).text||n.label||guard;
          if(n.children?.length)walk(n.children,nextGuard);
        }
      }
    }
    walk(ns,'');
    return {total,groups:[...groups.values()].sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key))};
  }

    return Object.freeze({switchTable:blockletSwitchTable,guards:blockletGuardRun,matrix:blockletMatrix,assignmentMatrix:blockletAssignmentMatrix,priorityMatrix:blockletPriorityMatrix,caseInventory:blockletCaseInventory,stateWrites:blockletStateWrites,transferMatrix:blockletTransferMatrix,sequence:blockletSequenceSketch,landmark:blockletLandmark,intersects:blockletIntersects,shapes:blockletFunctionShapes,facts:blockletFacts,bailouts:blockletBailouts});
  })({face:pocketSyntax.face});
