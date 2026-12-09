  // C/C++ syntax and source faces: one explicit input dependency.
  const pocketSyntax=(({callableName})=>{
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

    return Object.freeze({supported:blockletSupported,parse:blockletTree,face:blockletFace});
  })({callableName});
