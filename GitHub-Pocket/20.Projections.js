  function blockletSupported(path){return /\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm)$/i.test(path||'');}
  function blockletTree(lines,scope){
    const src=lines.slice(scope.start-1,scope.end).join('\n'),tokens=[],pairs=new Map(),stack=[];
    if(src.length>180000)return {error:'Scope too large for blocklet preview'};
    const re=/^[ \t]*#[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?:u8|u|U|L)?R"([^\s()\\]{0,16})\([\s\S]*?\)\1"|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[A-Za-z_$][\w$]*|(?:0[xX][\da-fA-F]+|\d+)(?:[uUlLfF]+)?|::|->|\+\+|--|<<=|>>=|[+\-*/%&|^]=|==|!=|<=|>=|&&|\|\||<<|>>|[^\s]/gm;
    let line=scope.start,offset=0,m;
    const newlines=x=>(x.match(/\n/g)||[]).length,fail=msg=>{throw new Error(msg);};
    try{
      while((m=re.exec(src))){
        line+=newlines(src.slice(offset,m.index));let v=m[0],start=m.index,end=re.lastIndex,at=line;
        if(/^\s*#/.test(v)){while(/\\\s*$/.test(v)&&end<src.length){const e=src.indexOf('\n',end+1);end=e<0?src.length:e;v=src.slice(start,end);}re.lastIndex=end;}
        line+=newlines(v);offset=end;if(/^\/[/*]/.test(v))continue;
        const directive=/^\s*#/.test(v),t={v:v.trim(),start,end,line:at,last:line,directive},i=tokens.length;tokens.push(t);
        if(!directive&&/^[({\[]$/.test(v))stack.push(i);
        else if(!directive&&/^[)}\]]$/.test(v)){const open=stack.pop();if(open===undefined||'({['.indexOf(tokens[open].v)!==')}]'.indexOf(v))fail('Unbalanced delimiters');pairs.set(open,i);}
        if(tokens.length>36000)fail('Scope too large for blocklet preview');
      }
      if(stack.length)fail('Unbalanced delimiters');
      const n=tokens.length,at=i=>tokens[i]?.v,op=i=>tokens[i]?.directive?tokens[i].v.match(/^#\s*(\w+)/)?.[1]:'',source=(a,b)=>{
        let out='',last=tokens[a].start;
        for(let k=a;k<=b;k++){const t=tokens[k];out+=src.slice(last,t.start).replace(/\s+/g,' ')+src.slice(t.start,t.end);last=t.end;}
        return out.trim();
      };
      const make=(kind,label,a,b,children=[])=>({kind,label,start:tokens[a].line,end:tokens[b].last,children,id:kind+':'+tokens[a].start});
      const close=i=>{const j=pairs.get(i);if(j===undefined)fail('Unresolved delimiter');return j;};
      function callsIn(a,b){
        const found=[],parents=[];
        for(let j=a;j<=b;j++){
          if(at(j)!=='('||j===a)continue;
          const end=close(j);if(end>b)continue;
          let k=j-1;if(!/^[A-Za-z_$][\w$]*$/.test(at(k)||'')||/^(?:if|for|while|switch|sizeof|alignof|decltype|typeof|return|throw|new|delete|static_cast|dynamic_cast|reinterpret_cast|const_cast|noexcept|__attribute__)$/.test(at(k))||!callableName(at(k)))continue;
          while(k>=a+2&&/^(?:\.|->|::)$/.test(at(k-1))&&/^[A-Za-z_$][\w$]*$/.test(at(k-2)))k-=2;
          const name=source(k,j-1).replace(/\s+/g,''),node=make('call',name+'()',k,end);node.raw=name;node.tokenEnd=end;
          // Keep exact argument witnesses, splitting only at top-level commas.
          // Angle brackets may be templates; do not split ambiguous calls.
          const args=[];let begin=j+1,valid=true;
          for(let q=j+1;q<end;q++){
            if(/^[({\[]$/.test(at(q))){q=close(q);continue;}
            if(at(q)==='<'||at(q)==='>'||tokens[q].directive){valid=false;break;}
            if(at(q)===','){if(q===begin){valid=false;break;}args.push(src.slice(tokens[begin].start,tokens[q-1].end).trim());begin=q+1;}
          }
          if(valid&&begin<end)args.push(src.slice(tokens[begin].start,tokens[end-1].end).trim());else if(begin===end&&args.length)valid=false;
          if(valid)node.args=args;
          node.witness=src.slice(tokens[k].start,tokens[end].end);
          while(parents.length&&parents.at(-1).end<j)parents.pop();
          if(parents.length&&end<=parents.at(-1).end)parents.at(-1).node.children.push(node);else found.push(node);
          parents.push({end,node});
        }return found;
      }
      function leaf(a,b){
        const raw=source(a,b).replace(/;\s*$/,''),calls=callsIn(a,b),exit=/^(?:return|break|continue|goto|throw|co_return)\b/.test(raw);
        if(!exit&&calls.length===1&&calls[0].id==='call:'+tokens[a].start&&calls[0].tokenEnd===b-1)return calls[0];
        const state=/(?:^|[^=!<>])=(?!=)|\+\+|--|[+\-*/%&|^]=|<<=|>>=/.test(raw);
        return make(exit?'exit':state?'state':calls.length?'expression':'statement',raw||';',a,b,calls);
      }
      let i=0,depth=0;
      function sequence(stop){const out=[];while(i<n&&!stop()){const before=i;out.push(statement());if(i<=before)fail('No statement progress');}return out;}
      function body(){
        if(at(i)==='{'){const a=i++,end=close(a),children=sequence(()=>i===end);if(i!==end)fail('Scope boundary mismatch');i++;return children;}
        if(i>=n||at(i)==='}')fail('Conditional body crosses an unsupported boundary');
         if(tokens[i].directive){
           // A preprocessor selection may supply exactly one statement for
           // an if body. Reject empty/multistatement arms: scope is ambiguous.
           if(!/^#\s*(?:if|ifdef|ifndef)\b/.test(at(i)))fail('Conditional body crosses an unsupported boundary');
           const selected=statement();
           if(selected.kind!=='choice'||selected.children.some(b=>b.kind!=='compile'||b.children.length!==1))fail('Ambiguous conditional preprocessor body');
           return [selected];
         }
         return [statement()];
      }
      function header(){const a=i;if(at(i)!=='(')fail('Unsupported control header');const end=close(i);i=end+1;return source(a,end);}
      function branch(a,label,kind='branch'){const children=body();return make(kind,label,a,i-1,children);}
      function statement(){
        if(++depth>90)fail('Nesting limit');
        try{
          const a=i,t=at(i);if(t===undefined||t==='}')fail('Unexpected scope end');
          if(tokens[i].directive){
            const first=op(i);
            if(/^(?:if|ifdef|ifndef)$/.test(first)){
              const branches=[];
              for(;;){const start=i++,label=at(start),children=sequence(()=>/^(?:elif|elifdef|elifndef|else|endif)$/.test(op(i)||''));
                branches.push(make('compile',label,start,Math.max(start,i-1),children));
                if(op(i)==='endif'){i++;break;}if(!/^(?:elif|elifdef|elifndef|else)$/.test(op(i)||''))fail('Unclosed compile-time branch');
              }return make('choice','Compile-time alternatives',a,i-1,branches);
            }
            if(/^(?:else|elif|elifdef|elifndef|endif)$/.test(first))fail('Unmatched compile-time branch');
            i++;return make('compile',t,a,a);
          }
          if(t==='if'){
            const branches=[];
            for(;;){const start=i++;let label=branches.length?'else if':'if';
              if(at(i)==='constexpr'||at(i)==='consteval')label+=' '+at(i++);
              label+=' '+header();branches.push(branch(start,label));
              if(at(i)!=='else')break;
              const e=i++;if(at(i)==='if')continue;branches.push(branch(e,'else'));break;
            }return make('choice','Conditional',a,i-1,branches);
          }
          if(/^(?:for|while|switch)$/.test(t)){i++;const label=t+' '+header();return branch(a,label,t==='switch'?'switch':'loop');}
          if(t==='do'){i++;const children=body();if(at(i++)!=='while')fail('Unclosed do/while');const label='do · while '+header();if(at(i++)!==';')fail('Unclosed do/while');return make('loop',label,a,i-1,children);}
          if(t==='case'||t==='default'){
            i++;let ternary=0;while(i<n){if(at(i)==='?')ternary++;else if(at(i)===':'){if(!ternary)break;ternary--;}if(/^[({\[]$/.test(at(i)))i=close(i);i++;}
            if(at(i)!==':')fail('Unclosed case label');const label=source(a,i++);
            const children=sequence(()=>i>=n||at(i)==='}'||at(i)==='case'||at(i)==='default'||/^(?:else|elif|elifdef|elifndef|endif)$/.test(op(i)||''));
            return make('case',label,a,i-1,children);
          }
          if(t==='{'){const children=body();return make('scope','Scope',a,i-1,children);}
          if(t==='try'){i++;const branches=[branch(a,'try')];while(at(i)==='catch'){const b=i++;branches.push(branch(b,'catch '+header()));}return make('choice','Exception handlers',a,i-1,branches);}
          if(/^[A-Za-z_$][\w$]*$/.test(t)&&at(i+1)===':'){i+=2;return make('statement',t+':',a,i-1);}
          while(i<n){
            if(at(i)===';'){i++;return leaf(a,i-1);}
            if(tokens[i].directive||at(i)==='}')fail('Statement crosses an unsupported boundary near L'+tokens[i].line);
            if(/^[({\[]$/.test(at(i)))i=close(i);i++;
          }fail('Unterminated statement');
        }finally{depth--;}
      }
      while(i<n&&at(i)!=='{'){if(/^[([]$/.test(at(i)))i=close(i);i++;}
      if(i>=n)fail('No braced function body');
      const root=i,end=close(root),children=body();
      if(i!==n&&!(i===n-1&&at(i)===';'))fail('Unsupported trailing source after body');
      return {children,start:tokens[root].line,end:tokens[end].last};
    }catch(e){return {error:String(e.message||e)};}
  }
  // Compact presentation only. Never rewrite the stored source witness.
  function blockletFace(n){
    const raw=n.label,face={text:raw,glyph:'',type:'',typeName:''};
    const parens=t=>t.startsWith('(')&&t.endsWith(')')?t.slice(1,-1).trim():t;
    if(n.kind==='branch'){
      face.glyph='◇';
      if(/^else\s+if\b/.test(raw)){face.glyph='◇↳';face.text=parens(raw.replace(/^else\s+if\s+/,'').trim());}
      else if(/^if\b/.test(raw)){face.text=parens(raw.replace(/^if\s+/, '').trim());}
      return face;
    }
    if(n.kind==='switch'){face.glyph='◈';face.text=parens(raw.replace(/^switch\s+/,''));return face;}
    if(n.kind==='case'){face.glyph='◇';face.text=raw.replace(/^case\s+/,'').replace(/:\s*$/,'');return face;}
    if(n.kind==='loop'){face.glyph=raw.startsWith('do ·')?'↻↩':'↻';face.text=parens(raw.replace(/^(?:do · while|for|while)\s+/,''));return face;}
    if(n.kind==='call'){face.glyph='↓';return face;}
    if(n.kind==='scope'){face.glyph='▣';return face;}
    if(n.kind==='exit'){face.glyph='↩';return face;}
    if(n.kind==='compile'){face.glyph='';return face;}
    // Only strip a recognized declaration prefix. The variable, initializer,
    // pointer/array shape and source jump survive; ambiguous types stay verbatim.
    if(n.kind==='state'||n.kind==='statement'||n.kind==='expression'){
      const m=raw.match(/^((?:(?:static|extern|register|thread_local|constexpr|consteval|constinit|const|volatile|mutable|inline)\s+)*)(?:(unsigned|signed)\s+)?(bool|_Bool|char(?:8_t|16_t|32_t)?|wchar_t|short(?:\s+int)?|long(?:\s+long)?(?:\s+int|\s+double)?|int|float|double|u?int(?:8|16|32|64)_t|size_t|ptrdiff_t|auto)(?=\s|[*&])((?:\s*(?:const|volatile)\b|\s*[*&])*)\s*([A-Za-z_$][\w$]*)(?=\s*(?:$|=|\[|\{|,))/);
      if(m){
        const base=m[3],shape=m[4].replace(/\b(?:const|volatile)\b|\s/g,''),rest=raw.slice(m[0].length),name=m[5];
        const width=base.match(/^(u?)int(8|16|32|64)_t$/);
        face.type=(width?(width[1]?'u':'i')+width[2]:/^(?:bool|_Bool)$/.test(base)?'T/F':/char/.test(base)?'A–Z':/float|double/.test(base)?'0.0':base==='auto'?'?':m[2]==='unsigned'?'u#':'#')+shape;
        face.typeName=[m[1].trim(),m[2],base,m[4].trim()].filter(Boolean).join(' ');
        face.text=name+rest;
        // Initializers remain visible; an uninitialized declaration needs no write glyph.
        face.glyph='';return face;
      }
    }
    if(n.kind==='state')face.glyph='↔';
    return face;
  }
  // Lossless source-witness compression; no inferred equivalence or ranking.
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
  function blockletInlineCalls(n){
    return /^(?:state|statement|expression|exit)$/.test(n.kind)&&n.children.length>0&&n.children.every(c=>c.kind==='call'&&!c.children.length&&c.raw&&n.label.replace(/\s+/g,'').includes(c.raw+'('));
  }
  function blockletBrowseRange(scope,ranges,dir,gap){
    const a=ranges[0]?.[0]||scope.start,b=ranges.at(-1)?.[1]||a;
    const size=Math.max(8,Math.min(36,ranges.reduce((k,[x,y])=>k+y-x+1,0)||14));
    const start=gap?(gap[1]<a?Math.max(gap[0],gap[1]-size+1):gap[0]):dir<0?Math.max(scope.start,a-size):Math.min(Math.max(scope.start,scope.end-size+1),b+1);
    const lo=Math.max(scope.start,Math.min(scope.end,start));return [[lo,Math.min(scope.end,lo+size-1)]];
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
  function blockletDragIntent(dx,dy){return Math.abs(dx)>=16&&Math.abs(dx)>1.45*Math.abs(dy);}
  function blockletDropInside(x,y,rect){return x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;}
  function blockletIntersects(node,ranges){return ranges.some(([a,b])=>node.start<=b&&node.end>=a);}
