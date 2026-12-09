  function sourceTerms(masked,regions=[]){
 if(!masked)return [];
 const terms=new Map(),flags=contextFlags(masked),hot=new Set();
 for(const r of regions)for(let i=r.start-1;i<r.end;i++)hot.add(i);
 for(let i=0;i<masked.code.length;i++){if(flags[i].test)continue;for(const m of masked.code[i].matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)){
   const raw=m[0],label=conceptLabel(raw);if(raw.length>64||!usefulConcept(label))continue;
   const weight=flags[i].scaffold?.2:flags[i].operation?1.5:1,hotspot=hot.has(i)&&!flags[i].scaffold,existing=terms.get(label),witness=weight+(hotspot?2:0);
   if(existing){existing.count++;existing.weight+=weight;existing.windows.add(Math.floor(i/24));existing.hot+=Number(hotspot);if(witness>existing.witness){existing.raw=raw;existing.line=i+1;existing.witness=witness;}}
   else terms.set(label,{term:label,label,raw,count:1,line:i+1,weight,windows:new Set([Math.floor(i/24)]),hot:Number(hotspot),witness});
 }}
 const score=x=>Math.log1p(Math.min(x.weight,18))*(1+0.28*Math.min(3,x.label.split(' ').length-1))*(1+0.35*Math.log1p(Math.min(x.hot,5)))*Math.log1p(Math.min(8,x.windows.size)+1)*(x.label.length>42?.65:1);
 return [...terms.values()].sort((a,b)=>score(b)-score(a)||a.line-b.line).slice(0,80).map(({term,label,raw,count,line})=>({term,label,raw,count,line}));
}
  function orientationTerms(masked){
 if(!masked)return [];
 const {code,lines}=masked,n=lines.length,width=Math.max(12,Math.ceil(n/8)),bands=Math.ceil(n/width),flags=contextFlags(masked),terms=new Map();
 const generic=new Set("torch numpy np os time math std self this model data device type value values result results state context config cfg params args kwargs input output name names path file files size length index count item items list dict array tensor tensors object class string number bool int float true false none null undefined return import from public private static const let var auto function def class struct enum interface if else for while switch case break continue try catch except with as in is and or not print range len super new void using package use namespace include define endif ifdef defined uint32 uint64 int32 int64 dtype ptdtype ctx retval status error err src dst ptr ref impl main test debug logger logging init forward dim head step steps iter num old new cur res prev next func pointer cparams hparams mctx ubatch embd bias join view randint found assert item append clear size get set to format startswith endswith available cuda cpu".split(" "));
 const verbs=/^(get|set|build|make|configure|initialize|allow|has|is|can|should|num|n|m|p|prev|cur|new|old|estimate)$/;
 function label(raw){const p=raw.replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[._$]+/g,' ').trim().toLowerCase().split(/\s+/);
 while(p.length>1&&(verbs.test(p[0])||/^(torch|numpy|np|os|std|self|this|model)$/.test(p[0])))p.shift();while(p.length>1&&/^(t|ptr|impl)$/.test(p.at(-1)))p.pop();
 if(p.length===1&&(generic.has(p[0])||p[0].length<3&&!/^(kv|io|lr|gc)$/.test(p[0])))return '';
 if(p.every(x=>generic.has(x)||/^\d+$/.test(x))||p.length>6||/^(?:u?int\d+|ctx\d+)$/.test(p.join(''))||p.join(' ').length>48)return '';return p.join(' ');}
 function add(raw,i,boost){const k=label(raw);if(!k)return;const band=Math.min(bands-1,Math.floor(i/width));let t=terms.get(k);if(!t){t={term:k,label:k,raw,line:i+1,count:0,quality:0,bandWeights:Array(bands).fill(0),anchors:[],occurrences:new Map()};terms.set(k,t);}t.count++;if(!t.occurrences.has(raw))t.occurrences.set(raw,[]);const hits=t.occurrences.get(raw);if(hits.at(-1)!==i+1)hits.push(i+1);if(boost>t.bandWeights[band]){t.bandWeights[band]=boost;t.anchors[band]={raw,line:i+1};}if(boost>t.quality){t.raw=raw;t.line=i+1;t.quality=boost;}}
 let parens=0;for(let i=0;i<n;i++){const c=code[i],depth=parens;parens=Math.max(0,parens+(c.match(/\(/g)||[]).length-(c.match(/\)/g)||[]).length);if(flags[i].test)continue;const line=lines[i],base=flags[i].scaffold?.25:1;
 const h=line.match(/^\s*(?:#|\/\/)\s*([A-Za-z][A-Za-z0-9 -]{3,35})\s*$/);if(h&&!/^(?:if|ifdef|ifndef|include|define|endif|else|pragma|undef|todo|fixme|the|a|an|this|these|we|you|for|if|when|otherwise|note|return|use|now)\b/i.test(h[1])&&h[1].split(/\s+/).length<=4)add(h[1],i,4.1);
 for(const m of c.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*/g)){const raw=m[0];if(raw.length>100)continue;const before=c.slice(0,m.index),after=c.slice(m.index+raw.length),decl=/(?:\bdef|\bclass|\bstruct|\bfn|\bfunc|\bfunction|\binterface)\s+$/.test(before),call=/^\s*\(/.test(after),assign=/^\s*(?::[^=]+)?=(?!=)/.test(after),parts=raw.split('.'),last=parts.at(-1),compound=/[_$]|[a-z][A-Z]/.test(last);
 if(parts.length>1&&call&&!generic.has(last.toLowerCase())&&!/^(?:is_|has_|get_)(?:available|supported|enabled|size|length)/.test(last))add(parts.slice(-2).join('.'),i,base*3.6);
 if(parts.length>2&&call&&parts.at(-2).length>3)add(parts.at(-2),i,base*3.3);
 if(decl)add(last,i,4.4);else if(call)add(last,i,base*(compound?3.9:3.3));else if(assign){const localDepth=depth+(before.match(/\(/g)||[]).length-(before.match(/\)/g)||[]).length;add(last,i,base*(localDepth>0?1.6:compound?3.8:2.3));}else add(last,i,base*(compound?1.4:.55));
 }}
 const out=[],seen=new Set(),covered=Array(bands).fill(0),budget=Math.min(18,Math.max(14,Math.ceil(n/9)));
 const redundant=t=>out.some(x=>{const p=t.label.split(' '),q=(x.normalized||x.label).split(' '),same=p.filter(w=>q.includes(w)).length;return same===Math.min(p.length,q.length)&&Math.max(p.length,q.length)<=Math.min(p.length,q.length)+1||same>=2&&same/Math.max(p.length,q.length)>=.75;});
 const ranked=[...terms.values()];
 for(let round=0;round<3&&out.length<budget;round++)for(let j=0;j<bands&&out.length<budget;j++){
 let best=null,bestScore=0;for(const t of ranked){const w=t.bandWeights[j];if(w<1.5||seen.has(t.term)||redundant(t))continue;const spans=t.bandWeights.filter(x=>x>=1.5).length,words=t.label.split(' '),score=w*(1+.09*Math.min(3,words.length-1))*(1+.07*Math.log1p(Math.min(t.count,6)))/(1+.13*Math.max(0,spans-1));if(score>bestScore){best=t;bestScore=score;}}
 if(best){seen.add(best.term);const at=best.anchors[j];const comment=lines[at.line-1].match(/^\s*(#|\/\/)\s*(.*?)\s*$/);const isComment=comment&&comment[2]===at.raw;out.push({term:best.term,label:isComment?lines[at.line-1].trim():at.raw,normalized:best.label,raw:at.raw,line:at.line,occurrences:best.occurrences.get(at.raw)||[at.line],kind:isComment?'comment':'identifier',count:best.count,exact:true});}}
 return out.sort((a,b)=>a.line-b.line);
}
  function surfaceLift(masked,path){
 if(!masked)return [];
 const {code,lines}=masked,units=[],py=/\.py$/i.test(path),c=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh)$/i.test(path);
 if(py){
  const defs=[];for(let i=0;i<code.length;i++){const m=code[i].match(/^(\s*)(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/);if(m)defs.push({start:i,name:m[2],indent:m[1].replace(/\t/g,'    ').length});}
  for(const d of defs){let end=code.length;for(let j=d.start+1;j<code.length;j++){if(!code[j].trim())continue;const indent=code[j].match(/^\s*/)[0].replace(/\t/g,'    ').length;if(indent<=d.indent&&!/^\s*[\])]/.test(code[j])){end=j;break;}}if(end>d.start+1)units.push({name:d.name,start:d.start+1,end});}
 }else if(c){
  // Conservative top-level C/C++ definitions, not a parser. Do not guess
  // through namespaces, macros or unresolved braces.
  let depth=0,pending=null,active=null;
  for(let i=0;i<code.length;i++){
   const t=code[i];if(/^\s*#/.test(t))continue;
   if(depth===0&&!active){
    if(!pending&&(/^\s*[A-Za-z_][\w\s:*&<>]*\b[A-Za-z_]\w*\s*\(/.test(t)||(/^\s*[A-Za-z_]\w*\s*\(/.test(t)&&i>0&&/^\s*(?:[A-Za-z_]\w*[\s*]+)*[A-Za-z_]\w*\s*\**\s*$/.test(code[i-1])&&!/^\s*(?:return|else|do)\b/.test(code[i-1])))&&!/\b(?:if|while|switch|for|return)\s*\(/.test(t)&&!/\b(?:typedef|struct|enum|union)\s+\w+\s*\{/.test(t)){
     const m=t.match(/([A-Za-z_]\w*)\s*\(/);if(m)pending={name:m[1],start:i+1,text:t};
    }else if(pending&&i+1!==pending.start)pending.text+=' '+t;
    if(pending&&(/;/.test(pending.text.split('{')[0])||i-pending.start>10||/^\s*$/.test(t)))pending=null;
    if(pending&&t.includes('{')){if(!/\(\s*\*/.test(pending.text.split('{')[0])&&!/\)\s*=/.test(pending.text.split('{')[0]))active={name:pending.name,start:pending.start};pending=null;}
   }
   depth+= (t.match(/\{/g)||[]).length-(t.match(/\}/g)||[]).length;
   if(depth<0){depth=0;active=null;pending=null;}
   if(active&&depth===0){units.push({...active,end:i+1});active=null;}
  }
 }
 const ignore=/^(?:if|for|while|switch|return|sizeof|alignof|typeof|catch|match|assert|static_assert|BT_DBG|pr_debug)$/;
 return units.map(u=>{
  const counts={call:0,guard:0,loop:0,mutation:0,compute:0,return:0},calls=new Map(),witness={};
  const add=(key,i,n=1)=>{counts[key]+=n;if(!witness[key])witness[key]=i+1;};
  for(let i=u.start;i<u.end;i++){const t=code[i];if(!t||/^\s*#/.test(t))continue;
   if(/\b(?:if|switch|match|elif)\b/.test(t))add('guard',i);
   if(/\b(?:for|while|do)\b/.test(t))add('loop',i);
   if(/\breturn\b/.test(t))add('return',i);
   if(/(?:->|\.)\w+(?:\s*\[[^\]]+\])?\s*(?:=(?!=)|[+\-*/|&^]=|\+\+|--)/.test(t))add('mutation',i);
   if(/(?:<<|>>|[+*/%]|\b\w+\s*-\s*\w+|\s[&|^]\s)/.test(t.replace(/->/g,'')))add('compute',i);
   for(const m of t.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)){const name=m[1];if(ignore.test(name)||name===u.name)continue;add('call',i);if(!calls.has(name))calls.set(name,i+1);}
  }
  const k=counts,span=u.end-u.start+1;
  const role=k.call>=3&&calls.size>=3&&(k.guard||k.mutation)?'coordination':k.loop&&k.compute?'iteration / computation':k.guard&&!k.loop&&k.call<=1&&k.mutation===0?'guard':span<=9&&k.call<=1&&!k.loop&&!k.mutation?'short delegate':k.mutation?'state update':k.call?'call sequence':k.compute?'computation':'other';
  return {...u,role,counts,calls:[...calls].slice(0,12),witness};
 });
}
  function declarationTerms(masked,path,units){
 const {code}=masked,flags=contextFlags(masked),out=[],seen=new Set();
 const ignore=/^(?:__\w+__|constructor|forward|default|new|fmt|drop|clone|main|init|test\w*|debug)$/i;
 const add=(raw,i,kind,weight)=>{if(!raw||ignore.test(raw)||flags[i]?.test||seen.has(raw)||raw.length>75)return;seen.add(raw);out.push({raw,line:i+1,evidence:kind,weight});};
 for(let i=0;i<code.length;i++){const t=code[i].trim();if(flags[i].test||!t||t.startsWith('#'))continue;
 let m=t.match(/^(?:(?:export|default|abstract|pub(?:\([^)]*\))?|public|private|protected|static|final|sealed|open|unsafe)\s+)*(?:class|interface|enum(?:\s+class)?|struct|trait|union)\s+([A-Za-z_$][\w$]*)\s*(?:[<:{(;]|extends\b|implements\b|$)/);if(m)add(m[1],i,'object',4.8);
 if(/\.go$/i.test(path)){m=t.match(/^type\s+(\w+)\s+(?:struct|interface)\b/);if(m)add(m[1],i,'object',5);m=t.match(/^func\s+(?:\([^)]*\)\s*)?(\w+)\s*\(/);if(m)add(m[1],i,'function',4.4);}
 if(/\.(?:rs|[cm]?[jt]sx?)$/i.test(path)){m=t.match(/^(?:(?:pub(?:\([^)]*\))?|export|default|async|unsafe|const|declare|extern)\s+)*(?:fn|function)\s+([A-Za-z_$][\w$]*)\s*(?:[<(])/);if(m)add(m[1],i,'function',4.4);}
 if(/\.(?:hpp|hxx|cpp|cxx|cc|h)$/i.test(path)&&!/[;=]/.test(t)&&! /^(?:if|else|for|while|switch|return|catch|static_assert)\b/.test(t)){m=t.match(/^(?:[\w:<>*&]+\s+){1,7}([A-Za-z_]\w*)\s*\(/);if(m){const tail=code.slice(i,Math.min(i+10,code.length)).join(' '),brace=tail.indexOf('{');if(brace>=0&&!tail.slice(0,brace).includes(';'))add(m[1],i,'function',3.9);}}
 }
 for(const a of appleDeclarations(masked,path))add(a.name,a.start,a.kind==='type'?'object':a.kind==='function'?'function':'object',a.kind==='type'?5:4.5);
 for(const u of units)if(u.role!=='other')add(u.name,u.start-1,'function',u.role==='short delegate'?3.1:4.5);
 return out;
}
  function liftedOverview(base,units,masked,path){
 if(!masked)return [];
 const decl=declarationTerms(masked,path,units),flags=contextFlags(masked),n=masked.lines.length,limit=18,bands=Math.min(6,Math.max(1,Math.ceil(n/45))),width=Math.ceil(n/bands),candidates=new Map(),out=[],selected=new Set(),coverage=Array(bands).fill(0),roles={};
 const noise=/^(?:MODULE_(?:AUTHOR|DESCRIPTION|LICENSE)|[A-Z]+_HEDLEY_\w+|__\w+__|constructor|forward|fmt|assert_invariant|(?:get|set)_\w*size)$/i;
 const norm=x=>x.replace(/([a-z0-9])([A-Z])/g,'$1 $2').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const add=(t,kind,weight)=>{if(!t.raw||noise.test(t.raw)||flags[t.line-1]?.test||t.kind==='comment'&&/\b(?:clang-format|rustfmt|prettier|eslint|noinspection|formatter|copyright|license)\b/i.test(t.raw))return;const k=t.raw;const old=candidates.get(k);if(!old||weight>old.weight)candidates.set(k,{...t,kind:t.kind==='comment'?'comment':'identifier',evidence:kind,weight});};
 for(const t of base)add(t,t.kind==='comment'?'comment':'lexical',t.kind==='comment'?4:3.4);
 for(const t of decl)add({term:norm(t.raw),label:t.raw,raw:t.raw,line:t.line,exact:true},t.evidence,t.weight);
 const desc=masked.lines.slice(0,Math.min(20,units[0]?.start||20));
 for(let i=0;i<desc.length;i++){const raw=desc[i].trim(),m=raw.match(/^(?:\/\/|#|\*)\s*(.{12,100})$/);if(m&&m[1].split(/\s+/).length>=4&&/[a-zA-Z]{3}/.test(m[1])&&!/[_|]{2}|[|]/.test(m[1])&&!/copyright|licen[cs]e|spdx|author|acknowledg|permission|redistribut|warranty|governed by|all rights|^include\b|^define\b|^!|^[-=]+$/i.test(m[1])){add({raw,label:raw,term:norm(raw),line:i+1,occurrences:[i+1],kind:'comment',exact:true},'subject',5.5);break;}}
 function pick(t){out.push(t);selected.add(t.raw);coverage[Math.min(bands-1,Math.floor((t.line-1)/width))]++;roles[t.evidence]=(roles[t.evidence]||0)+1;}
 const ranked=[...candidates.values()];const subject=ranked.find(x=>x.evidence==='subject');if(subject)pick(subject);
 while(out.length<limit){let best=null,score=-1;const norms=new Set(out.map(x=>norm(x.raw)));for(const t of ranked){if(selected.has(t.raw)||norms.has(norm(t.raw)))continue;const band=Math.min(bands-1,Math.floor((t.line-1)/width));
 if(out.some(x=>x.raw.endsWith('.'+t.raw)||t.raw.endsWith('.'+x.raw)))continue;
 const kind=t.evidence,penalty=kind==='function'?Math.max(0,(roles.function||0)-6)*.22:kind==='object'?Math.max(0,(roles.object||0)-5)*.35:0;
 const v=t.weight*(1+1.2/(1+coverage[band]))/(1+penalty);if(v>score){score=v;best=t;}}
 if(!best)break;pick(best);}
 // Resolve occurrences for selected terms only, not every candidate definition.
 return out.sort((a,b)=>a.line-b.line).map(({weight,...t})=>{if(t.occurrences)return t;const re=new RegExp('(^|[^\\w$])'+t.raw.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=[^\\w$]|$)');return {...t,occurrences:masked.code.flatMap((l,i)=>re.test(l)?[i+1]:[])};});
}
  function documentOverview(text,path){
 const lines=text.split('\n'),out=[],seen=new Set(),md=/\.(?:md|markdown)$/i.test(path),json=/\.json$/i.test(path),yaml=/\.ya?ml$/i.test(path);if(!md&&!json&&!yaml)return [];
 const add=(raw,i,weight,kind,group='',root=false)=>{if(!raw||seen.has(raw)||raw.length>150)return;seen.add(raw);out.push({term:raw.toLowerCase(),raw,label:raw,line:i+1,occurrences:[i+1],kind,evidence:kind,weight,group,root,exact:true});};
 let fence='',depth=0,parent='';
 for(let i=0;i<lines.length;i++){const line=lines[i],t=line.trim();if(md){const f=t.match(/^(`{3,}|~{3,})/);if(f){if(!fence)fence=f[1][0];else if(fence===f[1][0])fence='';continue;}if(fence)continue;
 const h=t.match(/^(#{1,6})\s+(.+?)\s*$/);if(h){add(t,i,7-h[1].length,'heading');continue;}if(/^(?:=+|-+)$/.test(t)&&i>0&&lines[i-1].trim()&&!/^[#>*`-]/.test(lines[i-1].trim()))add(lines[i-1].trim(),i-1,5,'heading');
 }else if(json){const m=line.match(/^\s*"([^"\\]+)"\s*:/);if(m&&depth<=2){if(depth<=1)parent=m[1];add('"'+m[1]+'"',i,depth<=1?9:3,'key',parent,depth<=1);}const stripped=line.replace(/"(?:\\.|[^"\\])*"/g,'');depth=Math.max(0,depth+(stripped.match(/[{[]/g)||[]).length-(stripped.match(/[}\]]/g)||[]).length);
 }else{const m=line.match(/^(\s*)([\w.-]+)\s*:/);if(m&&m[1].length<=6){if(!m[1].length)parent=m[2];add(m[2],i,5-m[1].length*.35,'key',parent,!m[1].length);}const step=line.match(/^\s*-\s+name:\s*(\S.*?)\s*$/);if(step)add(t,i,4.8,'heading',parent);}
 }
 const n=lines.length,bands=Math.min(6,Math.max(1,Math.ceil(n/40))),coverage=Array(bands).fill(0),groups=new Map(),chosen=[];
 const band=t=>Math.min(bands-1,Math.floor((t.line-1)/Math.ceil(n/bands)));
 function choose(i){const t=out.splice(i,1)[0];coverage[band(t)]++;if(!t.root&&t.group)groups.set(t.group,(groups.get(t.group)||0)+1);chosen.push(t);}
 while(chosen.length<18&&out.some(t=>t.root))choose(out.findIndex(t=>t.root));
 while(out.length&&chosen.length<18){let best=0,score=-1;for(let i=0;i<out.length;i++){const t=out[i],v=t.weight/(1+coverage[band(t)]*.35)/(1+(groups.get(t.group)||0)*.45);if(v>score){best=i;score=v;}}choose(best);}
 return chosen.sort((a,b)=>a.line-b.line).map(({weight,group,root,...t})=>t);
}
  // Shared visual grammar: symbols label source witnesses, not inferred intent.
  const SYMBOLATURE={scope:['▣','Active structural scope'],parent:['⊂','Contained in'],child:['⊃','Contains'],member:['∈','Declared member of'],members:['∋','Declared members'],incoming:['↑','Incoming relationship'],outgoing:['↓','Outgoing relationship'],connection:['↔','Association / connection'],definition:['↗','Declaration / definition'],write:['←','Assignment / write witness'],condition:['◇','Explicit condition'],loop:['↻','Explicit repetition'],clock:['◷','Clock / event trigger'],uncertain:['?','Unresolved candidate']};
  function symbolText(kind,label){return SYMBOLATURE[kind]?SYMBOLATURE[kind][0]+' '+label:label;}
  function symbolButton(kind,label,action,detail){const b=button(symbolText(kind,label),action,(SYMBOLATURE[kind]?.[1]||'Source witness')+' · '+detail);if(kind)b.dataset.symbol=kind;return b;}
  function rtlSymbol(t){const l=t.label||'';
    if(/^(?:Variable )?← /.test(l))return ['write',l.replace(/^(?:Variable )?← /,'')];
    if(/^(?:Edge-triggered|Clocked) · /.test(l))return ['clock',l.replace(/^(?:Edge-triggered|Clocked) · /,'')];
    if(/^Guard · /.test(l))return ['condition',l.slice(8)];
    if(/^Loop · /.test(l))return ['loop',l.slice(7)];
    if(l.includes(' ↔ '))return ['connection',l];
    if(/^(?:module|entity|architecture|interface|package) /.test(l))return ['scope',l.replace(/^\w+ /,'')];
    if(t.key?.startsWith('rtl:')||t.key?.startsWith('vhdl:'))return ['child',l];
    return ['',l];
  }
  function buildSymbol(domain,t){const l=t.label||'';
    if(/^Needs · /.test(l))return ['incoming',l.slice(8)];
    if(/^Order-only · /.test(l))return ['incoming',l];
    if(/^Phony · /.test(l))return ['members',l];
    if(/^(?:if|elseif|else|ifeq|ifneq|ifdef|ifndef)\b/i.test(l))return ['condition',l];
    if(/^(?:foreach|while)\b/i.test(l))return ['loop',l];
    if(/^(?:PUBLIC|PRIVATE|INTERFACE|LINK_PUBLIC|LINK_PRIVATE) /.test(l)&&t.key)return ['incoming',l];
    if(/^target_\w+ → /.test(l))return ['connection',l.replace(' → ',' ')];
    if(/^add_(?:library|executable|custom_target)\b|^(?:Target|Pattern rule) · /.test(l))return ['scope',l];
    return ['',l];
  }
  function containmentWitnesses(containers,units,active){
    if(!active)return [];
    const same=x=>x.start===active.start&&x.end===active.end&&x.name===active.name,inside=(a,b)=>a.start<=b.start&&a.end>=b.end&&(a.start<b.start||a.end>b.end);
    const parent=containers.filter(x=>!same(x)&&inside(x,active)).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0],nested=units.filter(x=>!same(x)&&inside(active,x)),children=nested.filter(x=>!nested.some(y=>x!==y&&inside(y,x))).sort((a,b)=>a.start-b.start);
    return [...(parent?[{kind:'parent',name:parent.name,line:parent.start}]:[]),...children.map(x=>({kind:'child',name:x.name,line:x.start}))];
  }
  function declaredMembership(a,active){return !active?[]:(a?.tables||[]).flatMap(t=>t.entries.filter(e=>e.target===active.name).map(e=>({kind:'member',name:t.name,line:e.line,detail:'Declared function-pointer table entry · '+e.key})));}
  // Apple-language declarations: lexical witnesses, never inferred runtime dispatch.
  function appleDeclarations(masked,path){
    const swift=/\.swift$/i.test(path),objc=/\.(?:m|mm|h)$/i.test(path);
    if(!swift&&!objc)return [];
    const {code}=masked,n=code.length,out=[],stack=[],pairs=new Map(),opens=Array.from({length:n},()=>[]);
    for(let i=0;i<n;i++){
      if(/^\s*#/.test(code[i]))continue;
      for(let j=0;j<code[i].length;j++){const ch=code[i][j];if(ch==='{'){const p={line:i,col:j};stack.push(p);opens[i].push(p);}else if(ch==='}'&&stack.length)pairs.set(stack.pop(),i);}
    }
    const put=(kind,name,start,end,extra={})=>{if(name&&end>=start)out.push({kind,name,start,end,...extra});};
    const header=(i,stop)=>{let head='',parens=0;for(let j=i;j<Math.min(n,i+25);j++){
      const row=code[j];if(j>i&&stop.test(row.trim())&&parens===0)return null;
      const o=opens[j].find(x=>{const part=row.slice(0,x.col);return parens+(part.match(/\(/g)||[]).length-(part.match(/\)/g)||[]).length===0;});
      const part=o?row.slice(0,o.col):row;head+=' '+part.trim();
      if(/;/.test(part))return null;
      if(o)return pairs.has(o)?{head:head.trim(),end:pairs.get(o),bodyLine:j+1,bodyCol:o.col}:null;
      parens+=(part.match(/\(/g)||[]).length-(part.match(/\)/g)||[]).length;
    }return null;};
    if(swift){
      const mods=/^(?:(?:@[A-Za-z_]\w*(?:\([^)]*\))?|(?:public|private|fileprivate|internal|package|open|final|static|class(?=\s+(?:func|var|subscript)\b)|override|required|convenience|mutating|nonmutating|nonisolated|isolated|distributed|indirect|dynamic|optional|lazy|weak|unowned)(?:\(set\))?)\s+)*/;
      const decl=t=>t.trim().replace(mods,'');
      const stop=/^(?:@|(?:(?:public|private|fileprivate|internal|open|final|static|class|override|required|convenience|mutating|nonmutating)\s+)*(?:func|init|deinit|subscript|var|let|class|struct|enum|actor|protocol|extension)\b)/;
      for(let i=0;i<n;i++){
        const raw=code[i].trim();let t=decl(raw);
        let m=t.match(/^(class|struct|enum|actor|protocol|extension)\s+([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)/);
        if(m){const h=header(i,stop);if(h)put('type',m[2],i,h.end,{declaration:m[1]});continue;}
        m=t.match(/^func\s+([A-Za-z_]\w*)\s*(?:<|\()/)||t.match(/^(init|deinit|subscript)\b/);
        if(m){const h=header(i,stop);if(h)put('function',m[1],i,h.end,{bodyLine:h.bodyLine,bodyCol:h.bodyCol,declaration:'method'});else if(out.some(x=>x.kind==='type'&&x.declaration==='protocol'&&x.start<i&&x.end>=i))put('data',m[1],i,i,{declaration:'requirement'});continue;}
        m=t.match(/^(var|let)\s+([A-Za-z_]\w*)\b/);
        if(m&&!out.some(x=>x.kind==='function'&&x.start<i&&x.end>=i)){
          // Stored declarations are landmarks; only an explicit accessor body is a scope.
          const h=m[1]==='var'&&!/=/.test(t)&&/:/.test(t)?header(i,stop):null;
          if(h&&h.head.includes(':')&&!h.head.includes('='))put('function',m[2],i,h.end,{bodyLine:h.bodyLine,bodyCol:h.bodyCol,declaration:'property'});
          else put('data',m[2],i,i,{declaration:'property'});
        }
      }
    }else{
      let owner=null;
      for(let i=0;i<n;i++){
        const t=code[i].trim();
        const type=t.match(/^@(interface|implementation|protocol)\s+([A-Za-z_]\w*)/);
        if(type&&!t.includes(';')){
          owner=null;
          for(let j=i+1;j<n;j++){if(/^\s*@(?:interface|implementation|protocol)\b/.test(code[j])&&!code[j].includes(';'))break;if(/^\s*@end\b/.test(code[j])){owner={kind:'type',name:type[2],start:i,end:j,declaration:type[1]};out.push(owner);break;}}
          continue;
        }
        if(/^@end\b/.test(t)){owner=null;continue;}
        const prop=t.match(/^@property\b.*?\b([A-Za-z_]\w*)\s*;/);
        if(prop){put('data',prop[1],i,i,{declaration:'property'});continue;}
        const method=t.match(/^([+-])\s*\([^)]*\)\s*([A-Za-z_]\w*)/);
        if(method&&owner){
          const h=header(i,/^(?:@end|@property|[+-]\s*\()/);
          const signature=h?.head||t,labels=[...signature.matchAll(/\b([A-Za-z_]\w*)\s*:/g)].map(m=>m[1]+':');
          const name=labels.length?labels.join(''):method[2];
          if(h&&h.end<=owner.end)put('function',name,i,h.end,{bodyLine:h.bodyLine,bodyCol:h.bodyCol,declaration:method[1]==='+'?'class method':'instance method'});
          else if(t.includes(';'))put('data',name,i,i,{declaration:'method declaration'});
        }
      }
    }
    return out;
  }
  function sourceBlocks(masked,path,units=[],functions=null,containers=null){
 if(!masked)return [];
 const {lines,code}=masked,n=lines.length,py=/\.py$/i.test(path),swift=/\.swift$/i.test(path),c=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm)$/i.test(path);
 const spans=appleDeclarations(masked,path),special=Array(n).fill(''),add=(kind,start,end)=>{if(start>=0&&end>=start&&end<n&&!spans.some(x=>x.kind===kind&&x.start===start&&x.end===end))spans.push({kind,start,end});};
 // Comments and preprocessor runs are lexical evidence, not semantic roles.
 let comment=false,doc='',directive=false;
 for(let i=0;i<n;i++){
  const t=lines[i].trim(),m=code[i].trim();
  if(directive){special[i]='directive';directive=/\\\s*$/.test(t);continue;}
  if(comment){if(!m)special[i]='comment';if(t.includes('*/'))comment=false;continue;}
  if(doc){if(!m)special[i]='comment';if(t.includes(doc))doc='';continue;}
  if(!m&&/^\/\*/.test(t)&&!py){special[i]='comment';comment=!t.includes('*/');continue;}
  if(!m&&(py&&/^#/.test(t)||!py&&/^\/\//.test(t))){special[i]='comment';continue;}
  if(py&&!m&&/^(?:"""|''')/.test(t)){const q=t.slice(0,3);special[i]='comment';if(t.indexOf(q,3)<0)doc=q;continue;}
  if((c||swift)&&/^#\s*\w+/.test(m)){special[i]='directive';directive=/\\\s*$/.test(t);continue;}
  if(/^(?:import\b|from\s+\S+\s+import\b|using\s+namespace\b|(?:pub\s+)?use\s+[\w:{]|package\s+\w)/.test(m))special[i]='directive';
 }
 if(py){
  for(let i=0;i<n;i++){
   const m=code[i].match(/^(\s*)(?:async\s+)?(class|def)\s+[A-Za-z_]\w*/);if(!m)continue;
   const indent=m[1].replace(/\t/g,'    ').length;let header=i,balance=0,closed=false;
   for(;header<Math.min(n,i+40);header++){const t=code[header];balance+=(t.match(/[([{]/g)||[]).length-(t.match(/[)\]}]/g)||[]).length;if(balance===0&&/:\s*$/.test(t)){closed=true;break;}if(balance===0&&/:\s+\S/.test(t)&&!t.trim().endsWith(',')){closed=true;break;}}
   if(!closed)continue;let end=header;
   for(let j=header+1;j<n;j++){if(!code[j].trim())continue;const d=code[j].match(/^\s*/)[0].replace(/\t/g,'    ').length;if(d<=indent)break;end=j;}
   let start=i;while(start>0&&new RegExp('^\\s*@').test(code[start-1])&&code[start-1].match(/^\s*/)[0].replace(/\t/g,'    ').length===indent)start--;
   add(m[2]==='class'?'type':'function',start,end);
  }
 }else if(!swift){
  const stack=[],pairs=new Map(),opens=Array.from({length:n},()=>[]);const go=/\.go$/i.test(path),rust=/\.rs$/i.test(path);
  for(let i=0;i<n;i++){if(special[i]==='directive')continue;for(let j=0;j<code[i].length;j++){const ch=code[i][j];if(ch==='{'){const o={line:i,col:j};stack.push(o);opens[i].push(o);}else if(ch==='}'&&stack.length){const o=stack.pop();pairs.set(o,i);}}}
  const typeHead=/^(?:(?:export|default|abstract|pub(?:\([^)]*\))?|public|private|protected|static|final|sealed|open|unsafe|typedef|partial|internal)\s+)*(?:class|struct|interface|enum(?:\s+class)?|trait|union|record)\s+[A-Za-z_$][\w$]*/;
  function opening(i){
   let head='';
   for(let j=i;j<Math.min(n,i+20);j++){
    if(special[j])continue;
    const o=opens[j][0],part=o?code[j].slice(0,o.col):code[j];head+=' '+part.trim();
    if(/;/.test(part))return null;
    if(o)return pairs.has(o)?{end:pairs.get(o),head}:null;
   }return null;
  }
  for(let i=0;i<n;i++){
   const t=code[i].trim();if(!t||special[i]||spans.some(x=>x.name&&x.kind==='function'&&x.start<=i&&x.end>=i))continue;
   const type=typeHead.test(t)||/^type\s+\w+\s+(?:struct|interface)\b/.test(t)||/^impl(?:\s|<)/.test(t);
   const explicit=/^(?:(?:export|default|async|pub(?:\([^)]*\))?|unsafe|const|extern|static|public|private|protected|final|override|virtual|inline)\s+)*(?:fn|func|function)\s+(?:\([^)]*\)\s*)?[A-Za-z_$][\w$]*/.test(t);
   const cLike=(/^(?:(?:[\w:<>*&~]+\s+)+)?(?:[A-Za-z_]\w*::)*~?[A-Za-z_]\w*\s*\(/.test(t)||/\.mm$/i.test(path)&&/^[\w:<>]+(?:\s+[\w:<>]+)*\s*[*&]+\s*(?:[A-Za-z_]\w*::)*[A-Za-z_]\w*\s*\(/.test(t))&&! /^(?:if|else|for|while|switch|catch|return|throw|assert|sizeof|match|with|do|new)\b/.test(t);
   const arrow=/^(?:(?:export|default)\s+)*(?:const|let|var)\s+[\w$]+\s*=\s*(?:async\s+)?(?:\([^)]*\)|[\w$]+)\s*=>/.test(t);
   if(!type&&!explicit&&!arrow&&!cLike)continue;
   // Bare calls inside a body are not definitions: require a declaration-like header
   // and a closing parameter list before the body brace.
   const o=opening(i);if(!o)continue;
   if(type){if(!/\)\s*$/.test(o.head)&&!/=/.test(o.head))add('type',i,o.end);continue;}
   if(c&&/\(\s*\*\s*(?:(?:const|volatile)\s+)*[A-Za-z_]\w*\s*\[[^\]]*\]\s*\)/.test(o.head)&&/\)\s*=\s*$/.test(o.head)){add('data',i,o.end);continue;}
   if(c&&/\(\s*\*/.test(o.head)&&/\)\s*=\s*$/.test(o.head))continue;
   if(!arrow&&!/\)/.test(o.head))continue;
   if(!explicit&&!arrow){
    const h=o.head.trim();
    if(go||rust||spans.some(x=>x.kind==='function'&&x.start<i&&x.end>=i))continue;
    if(!c&&!spans.some(x=>x.kind==='type'&&x.start<i&&x.end>=i))continue;
    if(c&&!/^[\w:<>*&~]+\s+/.test(h)&&!h.includes('::')&&!spans.some(x=>x.kind==='type'&&x.start<i&&x.end>=i))continue;
    if(/^(?:return|throw|new)\b/.test(h)||/=>/.test(h)||/\b(?:if|for|while|switch)\s*\(/.test(h))continue;
    if(!/\)\s*(?:const|noexcept|override|final|volatile|mutable|requires\s+[\w:<>]+|&|\s)*$/.test(h)&&!/\)\s*:\s*[\w:<>[\], &*]+$/.test(h))continue;
    if(!c&&!/\b(?:public|private|protected|static|async|get|set)\b/.test(h)&&!/\)\s*:\s*[\w:<>[\], &*]+$/.test(h)&&!/^\w+\s*\(/.test(h))continue;
   }
   add('function',i,o.end);
  }
  // Reuse existing conservative C split-signature ranges as additional evidence.
  for(const u of units)if(!spans.some(x=>x.kind==='function'&&x.start<=u.start-1&&x.end>=u.end-1))add('function',u.start-1,u.end-1);
 }
 // Named aggregate initializers at file/type scope, never ordinary local assignments.
 // Only bracketed, multiline data with an explicit declaration or Python module binding.
 for(let i=0;i<n;i++){
  if(special[i]||spans.some(x=>x.kind==='function'&&x.start<=i&&x.end>=i))continue;
  const t=code[i],m=t.match(/^\s*(?:(?:static|const|constexpr|export|let|var|final|pub)\s+)+(?:[\w:<>*&]+\s+)*[\w$]+(?:\s*\[[^\]]*\])?\s*(?::[^=]+)?=\s*([\[{])/);
  const pm=py?t.match(/^([A-Za-z_]\w*)\s*(?::[^=]+)?=\s*([\[{])/):null;
  if(!m&&!pm)continue;
  const first=(m||pm)[pm?2:1],start=t.lastIndexOf(first,(m||pm)[0].length-1),close=first==='{'?'}':']';
  let depth=0,end=-1;
  outer:for(let j=i;j<n;j++){for(const ch of code[j].slice(j===i?start:0)){if(ch===first)depth++;else if(ch===close&&--depth===0){end=j;break outer;}}}
  if(end>i)add(/^\s*(?:export\s+)?type\s+[\w$]+\s*=/.test(t)?'type':'data',i,end);
 }
 if(functions)for(const span of spans.filter(x=>x.kind==='function')){
   if(span.name){functions.push({name:span.name,start:span.start+1,end:span.end+1,bodyLine:span.bodyLine,bodyCol:span.bodyCol,declaration:span.declaration});continue;}
   const head=code.slice(span.start,Math.min(span.end+1,span.start+12)).join(' ').split('{')[0];
   const explicit=head.match(/\b(?:def|fn|function)\s+([\w$]+)\s*[<(]/)||head.match(/\bfunc\s+(?:\([^)]*\)\s*)?([\w$]+)\s*\(/);
   const arrow=head.match(/\b(?:const|let|var)\s+([\w$]+)\s*=/);
   const regular=[...head.matchAll(/([\w$]+)\s*\(/g)].find(m=>! /^(?:if|for|while|switch|sizeof|decltype|alignas|__attribute__|noexcept)$/.test(m[1])&&!/^[A-Z][A-Z0-9_]{3,}$/.test(m[1]));
   const qualified=/\.mm$/i.test(path)?head.match(/\b\w+::(~?[A-Za-z_]\w*)\s*\(/):null;
   const name=(qualified||explicit||arrow||regular)?.[1];if(name)functions.push({name,start:span.start+1,end:span.end+1});
 }
 if(containers)for(const span of spans.filter(x=>x.kind==='type')){
   if(span.name){containers.push({name:span.name,start:span.start+1,end:span.end+1,declaration:span.declaration});continue;}
   const head=code.slice(span.start,Math.min(span.end+1,span.start+12)).join(' ').split('{')[0],m=head.match(/\b(?:class|struct|interface|enum(?:\s+class)?|trait|union|record)\s+([A-Za-z_$][\w$]*)/)||head.match(/\btype\s+([A-Za-z_$][\w$]*)\s+(?:struct|interface)\b/);
   if(m)containers.push({name:m[1],start:span.start+1,end:span.end+1});
 }
 // Outer ranges first, inner declarations override; comments and directives
 // remain distinct even inside a function. Preserve neighboring block boundaries.
 const owner=Array(n).fill(null);
 spans.sort((a,b)=>(b.end-b.start)-(a.end-a.start)||a.start-b.start);
 for(const span of spans)for(let i=span.start;i<=span.end;i++)owner[i]=span;
 let last=null,blocks=[];
 for(let i=0;i<n;i++){
  const kind=special[i]||owner[i]?.kind||'',identity=special[i]?kind:owner[i];
  if(kind&&last&&last.identity===identity&&last.end===i){last.end=i+1;continue;}
  if(kind){last={kind,start:i+1,end:i+1,identity};blocks.push(last);}else last=null;
 }
 return blocks.map(({identity,...b})=>b);
}
  function classifyFunctions(masked,functions){
 if(!masked)return [];
 const {code}=masked,roles=[];
 const rules={
 setup: {label:'Setup',name:/\b(?:init|initialize|setup|probe|constructor|open|create|configure|register|new)\b/,call:/\b(?:init|initialize|setup|configure|alloc|allocate|register|create|new|enable|attach)\b/},
 cleanup:{label:'Cleanup',name:/\b(?:destroy|deinit|cleanup|release|close|free|dispose|unregister|teardown|flush)\b/,call:/\b(?:free|release|destroy|close|unregister|cancel|dispose|dealloc|detach|purge|clear|flush)\b/},
 compute:{label:'Compute',name:/\b(?:compute|calculate|math|dot|mul|matmul|reduce|sum|softmax|soft max|gelu|silu|norm|fft|quantize|dequantize|transform|hash)\b/,call:/\b(?:sqrt|pow|exp|expf|log|logf|sin|cos|fma|mul|matmul|dot|sum|reduce|softmax|soft max|gelu|silu|add|sub|div|quantize|dequantize|norm|simd|avx|sve|fmul|vfmul|vmul|vadd|fmadd|madd)\b/},
 memory:{label:'Memory',name:/\b(?:alloc|allocate|allocator|kalloc|kfree|free|memcpy|memset|memory|buffer|page|mappages|uvmalloc|realloc|copy|copyin|copyout|memmove)\b/,call:/\b(?:malloc|calloc|realloc|kmalloc|kzalloc|kalloc|kfree|alloc|allocate|dealloc|memcpy|memset|memmove|mem|mmap|munmap|free|page|pte|map|unmap|reserve|resize|buffer|capacity|copy)\b/},
 parse:{label:'Parse',name:/\b(?:parse|parser|decode|tokenize|lex|lexer|scan|deserialize)\b/,call:/\b(?:parse|decode|token|lexer|lex|scan|strtol|strtoul|strcmp|strncmp|isdigit|isspace|consume|deserialize)\b/},
 validate:{label:'Validate',name:/\b(?:validate|check|verify|is|has|can|valid|assert|sanity)\b/,call:/\b(?:validate|check|verify|assert|valid|is|has|can|strcmp|strncmp)\b/},
 sync:{label:'Sync',name:/\b(?:lock|unlock|mutex|semaphore|barrier|wait|spin|atomic|signal|synchronize|sync|lock slow|unlock slow)\b/,call:/\b(?:lock|unlock|mutex|semaphore|barrier|wait|spin|atomic|signal|synchronize|sync|acquire|release|semacquire|semrelease|compare and swap|cas|fence)\b/},
 io:{label:'I/O',name:/\b(?:read|write|recv|receive|send|transmit|tx|rx|socket|connect|request|response|fetch|uart|packet|io|input|output)\b/,call:/\b(?:read|write|recv|receive|send|transmit|tx|rx|socket|connect|request|response|fetch|uart|packet|io|input|output|tty|serial|http)\b/},
 dispatch:{label:'Dispatch',name:/\b(?:dispatch|schedule|scheduler|enqueue|dequeue|register|notify|trigger|batch)\b/,call:/\b(?:dispatch|schedule|scheduler|enqueue|dequeue|queue|register|notify|trigger|submit|callback|work|wake|wakeup)\b/},
 recovery:{label:'Recovery',name:/\b(?:recover|retry|rollback|error|fail|abort|fallback|reset)\b/,call:/\b(?:recover|retry|rollback|abort|fallback|reset|retrying|backoff)\b/},
 };
 const norm=x=>x.replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_.$]+/g,' ').toLowerCase();
 const ignored=/^(?:if|for|while|switch|return|sizeof|alignof|typeof|catch|match|assert|static_assert|defined|print|println|printf|pr_err|pr_warn|pr_debug|BT_DBG|WARN_ON|unlikely|likely)$/;
 for(const u of functions){
   const lines=code.slice(u.start-1,u.end),name=norm(u.name),constructor=/^(?:__init__|constructor|kinit)$/.test(u.name),calls=new Map(),c={guard:0,loop:0,fieldWrite:0,assign:0,arith:0,index:0,early:0,return:0,lines:0};
   const hits=new Map(Object.keys(rules).map(k=>[k,new Set()]));
   for(let i=0;i<lines.length;i++){
     const l=lines[i];if(!l.trim()||/^\s*#/.test(l))continue;c.lines++;
     if(/\b(?:if|switch|match|elif|else if)\b/.test(l))c.guard++;
     if(/\b(?:for|while)\b/.test(l))c.loop++;
     if(/(?:->|\.)\w+(?:\s*\[[^\]]+\])?\s*(?:=(?!=)|[+\-*/|&^]=|\+\+|--)/.test(l))c.fieldWrite++;
     if(/(?:\w|\])\s*(?:=(?!=)|[+\-*/|&^]=)/.test(l))c.assign++;
     // Count operand/operator/operand, not pointer declarations or arrows.
     if(/(?:[\w)\]]|\d)\s*(?:[+/%]|\*|-(?!>)|<<|>>|\^)\s*(?:[\w(]|\d)/.test(l.replace(/->/g,'').replace(/^\s*(?:(?:const|unsigned|static|struct)\s+)*[\w:<>]+\s+\*+\s*\w+.*$/,'')))c.arith++;
     if(/\b\w+\s*\[[^\]]+\]|->\w+/.test(l))c.index++;
     if(/\breturn\b/.test(l)){c.return++;if(i<lines.length-2)c.early++;}
     // The declaration line is not a call; still count calls in one-line bodies.
     const scan=i===0?l.slice(l.includes('{')?l.indexOf('{')+1:l.length):l;
     for(const m of scan.matchAll(/\b([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\(/g)){
       const raw=m[1];if(ignored.test(raw)||raw===u.name)continue;
       if(!calls.has(raw))calls.set(raw,u.start+i);
       for(const [k,rule] of Object.entries(rules))if(rule.call.test(norm(raw)))hits.get(k).add(raw);
     }
   }
   const evidence=[],n=Math.max(1,c.lines),distinct=calls.size;
   function push(k,score,extra=[]){if(score<3.6)return;evidence.push({kind:k,score:Math.round(score*10)/10,witness:(k==='coordination'||k==='delegate'?[...calls.keys()]:[...hits.get(k)||[]]).slice(0,4).map(x=>[x,calls.get(x)]),signals:extra});}
   for(const [k,rule] of Object.entries(rules)){
     const named=rule.name.test(name)||(k==='setup'&&constructor)||(k==='memory'&&/^(?:kalloc|kfree|freerange)$/.test(u.name)),count=hits.get(k).size;
     let score=(named?1.6:0)+Math.min(3.5,count*1.35),extra=[];
     if(named)extra.push('name');
     if(k==='setup'){if(c.fieldWrite>=2||c.assign>=4){score+=1.4;extra.push('initializing writes');}if(named&&count>=1)score+=.8;if(constructor&&(c.fieldWrite>=1||distinct>=1)){score+=3;extra.push('constructor / initialization signature');}if(!named&&count<2)score=0;}
     if(k==='cleanup'){if(named&&count)score+=1.5;if(!named&&count<2)score=0;}
     if(k==='compute'){if(c.arith>=2){score+=Math.min(3,1+c.arith/n*5);extra.push(c.arith+' arithmetic lines');}if(c.loop&&c.arith)score+=.8;if(count>=2)score+=.5;if(!count&&c.arith<3)score=0;if(constructor)score*=.35;}
     if(k==='memory'){if(c.index>=2&&c.assign>=1){score+=.8;extra.push('indexed/pointer access');}if(named&&count){score+=1.8;if(/\b(?:kalloc|kfree|freerange|alloc|allocate|allocator|free|memcpy|memset|memmove|realloc)\b/.test(name))score+=1.1;}if(!count)score=0;}
     if(k==='parse'){if(c.guard>=2){score+=.8;extra.push('discrimination');}if(named&&count)score+=1.2;if(named&&c.guard>=3)score+=1.3;if(!named&&count<2)score=0;}
     if(k==='validate'){if(c.guard>=1&&c.return>=1){score+=1.5;extra.push('guard + return');}if(named&&c.guard>=2)score+=1.2;if(!named)score=0;}
     if(k==='sync'){if(named&&count)score+=1.5;if(count>=2)score+=.6;if(!count||!named&&count<2)score=0;}
     if(k==='io'){if(named&&count)score+=1.2;if(!count||!named&&count<2)score=0;}
     if(k==='dispatch'){if(named&&count)score+=1.3;if(!named&&count<2)score=0;}
     if(k==='recovery'){if(named&&count)score+=1.3;if(!count||!named&&count<2)score=0;}
     push(k,score,extra);
   }
   // Coordination is a residual structural description, not a synonym for many calls.
   if(distinct>=4&&(c.guard||c.fieldWrite)&&c.arith/n<.2&&!constructor)push('coordination',3.7+Math.min(1.6,distinct/8),[distinct+' distinct calls',c.guard+' guard lines']);
   if(!constructor&&distinct===1&&n<=8&&!c.loop&&c.guard===0&&c.fieldWrite===0&&c.arith===0)push('delegate',3.8,['one call, short body']);
   evidence.sort((a,b)=>b.score-a.score||a.kind.localeCompare(b.kind));
   if(evidence.length){const best=evidence[0],second=evidence[1];roles.push({...u,kind:best.kind,score:best.score,witness:best.witness,signals:best.signals,secondary:second&&second.score>=best.score-1&&second.kind!=='coordination'?second:null});}
 }
 return roles.sort((a,b)=>a.start-b.start);
}
  // Geometry, not the count of visible source lines, determines the reading locus.
  const SOURCE_FOCAL_FRACTION=1/3;
  function sourceFocalLine(layout,y){
    if(!layout.length)return null;
    let lo=0,hi=layout.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(layout[mid].y+layout[mid].h<=y)lo=mid+1;else hi=mid;}
    if(lo===layout.length)return layout.at(-1).b;
    const x=layout[lo];
    if(y<x.y){const p=layout[lo-1];return p&&y-(p.y+p.h)<x.y-y?p.b:x.a;}
    return Math.min(x.b,x.a+Math.max(0,Math.floor((y-x.y)/(x.h/Math.max(1,x.b-x.a+1)||1))));
  }
  function beaconScope(functions,visible,focal){
    if(!visible.length)return null;
    const overlap=f=>visible.reduce((n,[a,b])=>n+Math.max(0,Math.min(b,f.end)-Math.max(a,f.start)+1),0);
    const contains=f=>f.start<=focal&&f.end>=focal;
    return functions.filter(f=>overlap(f)>0).sort((a,b)=>Number(contains(b))-Number(contains(a))||((contains(a)&&contains(b))?(a.end-a.start)-(b.end-b.start):overlap(b)-overlap(a))||a.start-b.start)[0]||null;
  }
  function localBeaconIndex(masked,overview){
 if(!masked)return [];
 const {code,lines}=masked,n=lines.length,flags=contextFlags(masked),primary=new Set(overview.map(t=>t.raw)),windows=[],step=24;
 const stop=/^(?:[a-zA-Z]|\d+|u?int\d*_t|[us](?:8|16|32|64)|void|int|char|float|double|bool\d*|true|false|null|none|self|this|const|static|unsigned|signed|return|if|else|for|while|switch|case|break|continue|default|struct|enum|class|def|fn|func|function|import|from|include|define|endif|ifdef|ifndef|let|var|auto|public|private|protected|new|delete|sizeof|typedef|inline|extern|volatile|pass|in|is|not|and|or|as|try|except|catch|finally|throw|raise|yield|with|async|await|assert|std|torch|numpy|np|os|super|print|range|len|value|values|result|ret|tmp|temp|args|kwargs|idx|index|count|size|type|data|ptr|str|error|err|status|DEBUG|NULL|TRUE|FALSE)$/i;
 const terms=new Map(),byWindow=Array.from({length:Math.ceil(n/step)},()=>new Map());
 function add(raw,i,weight,kind='identifier',label=raw){
  if(primary.has(raw)||raw.length>85||kind==='identifier'&&(raw.length<3||stop.test(raw)))return;
  let t=terms.get(raw);if(!t){t={raw,label,kind,hits:[],windows:0};terms.set(raw,t);}
  if(t.hits.at(-1)!==i+1)t.hits.push(i+1);
  const w=byWindow[Math.floor(i/step)],prev=w.get(raw);if(!prev){w.set(raw,{weight,count:1,line:i+1});t.windows++;}else{prev.count++;if(weight>prev.weight){prev.weight=weight;prev.line=i+1;}}
 }
 for(let i=0;i<n;i++){
  if(flags[i]?.test)continue;const c=code[i],line=lines[i],base=flags[i]?.scaffold?.3:1;
  for(const m of c.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*/g)){
   const raw=m[0],parts=raw.split('.'),last=parts.at(-1),after=c.slice(m.index+raw.length),before=c.slice(0,m.index);
   const call=/^\s*\(/.test(after),decl=/(?:\bstruct|\bclass|\bdef|\bfn|\bfunc|\benum|\binterface)\s+$/.test(before),compound=/_|[a-z][A-Z]/.test(last),constant=/^[A-Z][A-Z0-9_]{4,}$/.test(last);
   const weight=base*(decl?4.5:call?4:constant?3.4:compound?2.8:1.1);
   add(parts.length>1&&call?parts.slice(-2).join('.'):last,i,weight);
  }
  // Short, explanatory comment headings are high-quality human-authored beacons.
  const h=line.trim().match(/^(?:\/\/|#|\*|\/\*)\s*([A-Za-z][^{};]{8,70}?)\s*(?:\*\/)?$/);
  if(h&&!c.trim()&&h[1].split(/\s+/).length>=3&&!/copyright|license|spdx|all rights|clang-format|^include\b|^define\b|^if\b|^endif\b|^pragma\b/i.test(h[1]))add(line.trim(),i,3.6,'comment');
 }
 // Store at most eight locally useful candidates per window, rather than a
 // complete identifier concordance. Exact witnesses in that window survive.
 for(let w=0;w<byWindow.length;w++){
  const ranked=[...byWindow[w]].map(([raw,x])=>{const t=terms.get(raw);return {raw,t,x,score:x.weight*(1+.13*Math.log1p(x.count))/(1+.16*Math.log1p(t.windows-1))};}).filter(x=>x.score>=1.5).sort((a,b)=>b.score-a.score||a.x.line-b.x.line||a.raw.localeCompare(b.raw)).slice(0,8);
  if(ranked.length)windows.push({start:w*step+1,end:Math.min(n,(w+1)*step),terms:ranked.map(({raw,t,x,score})=>({raw,label:t.label,kind:t.kind,line:x.line,occurrences:t.hits.filter(l=>l>=w*step+1&&l<=(w+1)*step),score:Math.round(score*100)/100}))});
 }
 const words=[],ids=new Map();
 return {words,windows:windows.map(w=>[w.start,w.end,w.terms.map(t=>{let id=ids.get(t.raw);if(id===undefined){id=words.length;ids.set(t.raw,id);words.push([t.raw,t.kind]);}return [id,t.line,t.score,t.occurrences];})])};
}
  function localBeacons(windows,visible,limit=12){
 if(!visible.length)return [];
 const near=Math.max(4,Math.ceil(visible.reduce((n,[a,b])=>n+b-a+1,0)/3)),found=new Map();
 const compact=!Array.isArray(windows),rows=compact?(windows?.windows||[]):windows;
 for(const w of rows){
  const start=compact?w[0]:w.start,end=compact?w[1]:w.end;
  if(!visible.some(([a,b])=>a-near<=end&&b+near>=start))continue;
  const terms=compact?w[2].map(([id,line,score,occurrences])=>{const [raw,kind]=windows.words[id];return {raw,label:raw,kind,line,score,occurrences};}):w.terms;
  for(const t of terms){const hits=t.occurrences||[t.line],active=hits.some(l=>visible.some(([a,b])=>l>=a&&l<=b)),nearby=active||hits.some(l=>visible.some(([a,b])=>l>=a-near&&l<=b+near));if(!nearby)continue;
   const score=t.score+(active?4:0),old=found.get(t.raw);if(!old||score>old.rank)found.set(t.raw,{...t,line:hits.find(l=>visible.some(([a,b])=>l>=a&&l<=b))||t.line,active,rank:score});
  }
 }
 return [...found.values()].sort((a,b)=>b.rank-a.rank||a.line-b.line).slice(0,limit).sort((a,b)=>a.line-b.line||a.raw.localeCompare(b.raw));
}
  function callReferences(masked,path,functions,cueMap=null){
 if(!masked)return;
 const code=masked.code,py=/\.py$/i.test(path),skip=/^(?:if|else|while|for|switch|match|return|sizeof|alignof|typeof|decltype|catch|assert|static_assert|defined|__attribute__|noexcept|with|raise|print)$/;
 const units=functions.slice().sort((a,b)=>a.start-b.start||b.end-a.end),owners=Array(code.length).fill(null);
 for(const u of units){u.refs=[];for(let i=u.start-1;i<u.end;i++)owners[i]=u;}
 for(const u of units){
  let header=false,paren=0,seen=false;const refs=new Map(),cues=cueMap?new Map():null;
   function cue(kind,raw,line,write=false){
     if(!cues||raw.length>100)return;
     const key=kind+'|'+raw;let x=cues.get(key);if(!x){x={kind,raw,hits:[],writes:[]};cues.set(key,x);}
     if(x.hits.at(-1)!==line)x.hits.push(line);
     if(write&&x.writes.at(-1)!==line)x.writes.push(line);
   }
  for(let i=u.start-1;i<u.end;i++){
   if(owners[i]!==u)continue;
   let t=code[i];if(/^\s*#/.test(t))continue;
   if(!header&&u.bodyLine){if(i+1<u.bodyLine)continue;header=true;t=t.slice(u.bodyCol+1);}
   if(!header){
    // Ignore decorators, multiline signatures, and parameter defaults.
    if(py&&/^\s*@/.test(t))continue;
    let cut=-1;
    for(let j=0;j<t.length;j++){
     const ch=t[j];if(ch==='('){paren++;seen=true;}else if(ch===')')paren=Math.max(0,paren-1);
     else if(seen&&paren===0&&(py?ch===':':ch==='{')){cut=j;break;}
    }
    if(cut<0)continue;header=true;t=t.slice(cut+1);
   }
   for(const m of t.matchAll(/\b([A-Za-z_$][\w$]*(?:\s*(?:\.|->|::)\s*[A-Za-z_$][\w$]*)*)\s*\(/g)){
    const raw=m[1].replace(/\s+/g,''),name=raw.split(/\.|->|::/).at(-1);
    if(skip.test(name))continue;
    cue('call',raw,i+1);
    if(/^[A-Z][A-Z0-9_]{3,}$/.test(name))continue;
    if(!refs.has(raw))refs.set(raw,[raw,i+1]);
   }
   if(/\.(?:m|mm|h)$/i.test(path)){
    // Direct bracket-message witnesses (same-line only); no receiver type inference.
    for(const m of t.matchAll(/\[\s*(?:[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|\])\s+([A-Za-z_]\w*)\s*([^\[\]]*)\]/g)){
     const labels=[...((m[1]+m[2]).matchAll(/\b([A-Za-z_]\w*)\s*:/g))].map(x=>x[1]+':');
     const name=labels.length?labels.join(''):m[1];
     if(!labels.length&&m[2].trim())continue;
     cue('call',name,i+1);if(!refs.has(name))refs.set(name,[name,i+1]);
    }
   }
   if(cues){
    // Qualified member syntax is access evidence, not resolved object identity.
    for(const m of t.matchAll(/\b[A-Za-z_$][\w$]*(?:\s*(?:->|\.)\s*[A-Za-z_$][\w$]*)+/g)){
     const tail=t.slice(m.index+m[0].length),before=t.slice(0,m.index);
     if(/^\s*\(/.test(tail))continue;
     const write=/^\s*(?:\[[^\]\n]*\]\s*)*(?:=(?!=|>)|(?:<<|>>|[+\-*/%&|^])=|\+\+|--)/.test(tail)||/(?:\+\+|--)\s*$/.test(before);
     cue('field',m[0].replace(/\s+/g,''),i+1,write);
    }
    for(const m of t.matchAll(/\bcase\s+([A-Za-z_$][\w$]*(?:(?:::|\.)[A-Za-z_$][\w$]*)*)\s*:/g))cue('case',m[1],i+1);
    const loop=t.match(/^\s*(?:for|while)\b[^{}:\n]*/);if(loop)cue('loop',loop[0].trim().slice(0,70),i+1);
   }
  }u.refs=[...refs.values()];if(cues)cueMap.set(u.start,[...cues.values()]);
 }
}
  // Source witnesses rather than inferred runtime edges.
  function structuralAssociations(masked,path,functions){
    const fields=[],tables=[],dispatch=[],bindings=[],guards=[];
    if(!masked)return {fields,tables,dispatch,bindings,guards};
    const code=masked.code,c=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh)$/i.test(path),py=/\.py$/i.test(path);
    const owners=Array(code.length).fill(null),names=new Set(functions.map(u=>u.name));
    for(const u of [...functions].sort((a,b)=>(b.end-b.start)-(a.end-a.start)))for(let i=u.start-1;i<u.end;i++)owners[i]=u;
    const member=/\b[A-Za-z_$][\w$]*(?:\s*(?:->|\.)\s*[A-Za-z_$][\w$]*)+/g,norm=x=>x.replace(/\s+/g,'');
    function closeAt(t,start,open,close){let d=0;for(let k=start;k<t.length;k++){if(t[k]===open)d++;else if(t[k]===close&&!--d)return k;}return -1;}
    // Pair braces once. A guard region is only claimed for an explicit multiline body.
    const braces=new Map(),stack=[];
    for(let i=0;i<code.length;i++){if(/^\s*#/.test(code[i]))continue;for(let j=0;j<code[i].length;j++){const ch=code[i][j];if(ch==='{')stack.push([i,j]);else if(ch==='}'&&stack.length){const [row,col]=stack.pop();braces.set(row+':'+col,i);}}}
    function guardBody(row,end,owner){
      let i=row,tail=code[i].slice(end+1),col=-1;
      if(!tail.trim()){do{i++;}while(i<owner.end&&!code[i].trim());if(i>=owner.end)return null;tail=code[i];}
      if(!/^\s*\{\s*$/.test(tail))return null;
      col=i===row?end+1+tail.indexOf('{'):tail.indexOf('{');
      const close=braces.get(i+':'+col);
      return close!=null&&close>i+1&&close<owner.end?[i+2,close]:null;
    }
    for(const u of functions){
      const body=code.slice(u.start-1,u.end).join('\n'),a=body.indexOf('{'),b=body.lastIndexOf('}');
      if(!py&&a>=0&&b>a&&!/^\s*#/m.test(body)){
        const t=body.slice(a+1,b).trim(),m=t.match(/^return\s+(-?(?:0[xX][0-9a-fA-F]+|[0-9]+)(?:[uUlL]+)?|true|false|null|nullptr|[A-Z][A-Z0-9_]*)\s*;?$/);
        if(!t&&c)u.effect='empty body';else if(m)u.effect='return '+m[1];
      }
    }
    for(let i=0;i<code.length;i++){
      const t=code[i],u=owners[i],line=i+1;if(/^\s*#/.test(t))continue;
      if(c&&!u&&/\(\s*\*/.test(t)){
        const head=code.slice(i,Math.min(i+8,code.length)).join('\n'),m=head.match(/^\s*[\w\s:*&]+\(\s*\*\s*(?:(?:const|volatile)\s+)*([A-Za-z_]\w*)\s*\[[^\]]*\]\s*\)\s*\([^{};]*\)\s*=\s*\{/);
        if(m){
          const bodyStart=i+head.slice(0,m[0].length).split('\n').length-1,entries=[];let depth=0,end=bodyStart;
          for(let j=bodyStart;j<Math.min(code.length,bodyStart+500);j++){
            const row=code[j],part=j===bodyStart?row.slice(row.indexOf('{')+1):row;
            const item=part.trim().match(/^(?:\[\s*([A-Za-z_]\w*|\d+)\s*\]\s*=\s*)?&?([A-Za-z_]\w*)\s*,?\s*(?:\}\s*;?)?$/);
            if(item&&!/^(?:NULL|nullptr|TRUE|FALSE)$/.test(item[2]))entries.push({key:item[1]??'entry',target:item[2],line:j+1});
            depth+=(row.match(/\{/g)||[]).length-(row.match(/\}/g)||[]).length;end=j;if(depth<=0)break;
          }
          if(entries.length)tables.push({name:m[1],line,end:end+1,entries});
        }
      }
      if(!u)continue;
      for(const m of t.matchAll(member)){
        const raw=norm(m[0]),tail=t.slice(m.index+m[0].length),before=t.slice(0,m.index);
        if(/^\s*\(/.test(tail)){fields.push([raw,line,'invoke',u.name,null]);continue;}
        const assign=tail.match(/^\s*(?:\[[^\]\n]*\]\s*)*(=(?!=|>)|(?:<<|>>|[+\-*/%&|^])=|\+\+|--)/),write=!!assign||/(?:\+\+|--)\s*$/.test(before);
        const value=assign?.[1]==='='?tail.slice(assign[0].length).match(/^\s*&?([A-Za-z_$][\w$]*|-?\d+)\s*(?:;|,|$)/)?.[1]:null;
        fields.push([raw,line,write?'write':'read',u.name,value||null]);
        if(write&&value&&names.has(value))bindings.push({raw,target:value,line,owner:u.name});
      }
      for(const m of t.matchAll(/\b([A-Za-z_$][\w$]*(?:\s*(?:->|\.)\s*[A-Za-z_$][\w$]*)*)\s*\[/g)){
        const start=m.index+m[0].lastIndexOf('['),end=closeAt(t,start,'[',']');
        if(end>=0&&/^\s*\(/.test(t.slice(end+1)))dispatch.push({table:norm(m[1]),selector:norm(t.slice(start+1,end)),line,owner:u.name});
      }
      for(const m of t.matchAll(/\b(?:if|switch|while)\s*\(/g)){
        const start=m.index+m[0].lastIndexOf('('),end=closeAt(t,start,'(',')');
        if(end>=0){const condition=t.slice(start+1,end).trim();if(condition)guards.push({line,owner:u.name,condition,body:guardBody(i,end,u)});}
      }
    }
    return {fields,tables,dispatch,bindings,guards};
  }
  function associationNeighbors(index,path,cue,sourceCues=[]){
    const out=[],seen=new Set(),add=(p,line,label,kind,term,detail)=>{const k=p+'|'+line+'|'+kind+'|'+label;if(seen.has(k))return;seen.add(k);out.push({path:p,line,label,kind,term,detail});};
    const name=cue.raw.split(/\.|->|::/).at(-1);
    if(cue.kind==='guard'){
      const a=index.get(path)?.associations,g=a?.guards.find(x=>x.line===cue.line&&x.condition===cue.raw);
      if(g){
        for(const c of sourceCues){
          if(c.kind==='call'&&c.hits.includes(g.line))add(path,g.line,symbolText('condition',c.raw+'()'),'predicate',c.raw,'Call on guard line; possible predicate');
          if(!g.body)continue;
          const hits=(c.kind==='field'?c.writes:c.kind==='call'||c.kind==='dispatch'?c.hits:[]).filter(l=>l>=g.body[0]&&l<=g.body[1]);
          if(hits.length)add(path,hits[0],(c.kind==='field'?'← ':c.kind==='dispatch'?'↪ ':'→ ')+c.raw+(c.kind==='call'?'()':''),'effect',c.raw,'Inside explicit guard body; further conditions may apply');
        }
      }
      return out.sort((a,b)=>a.line-b.line);
    }
    for(const [p,ix] of index){
      const a=ix.associations;
      if(cue.kind==='call'){
        for(const u of ix.functions||[])if(u.name===name)add(p,u.start,u.name+(u.effect?' · '+u.effect:''),'definition',u.name,'Detected definition; name match, not type resolution');
        if(a)for(const b of a.bindings)if(b.target===name)add(p,b.line,b.raw+' ← '+b.target,'binding',b.raw,'Assignment of locally defined function');
        if(a)for(const table of a.tables)for(const e of table.entries)if(e.target===name)add(p,e.line,symbolText('member',table.name+' ['+e.key+']'),'binding',e.target,'Function-pointer table entry');
      }
      if(!a)continue;
      if(cue.kind==='field'){
        const groups=new Map();
        for(const [raw,line,mode,owner,value] of a.fields)if(raw===cue.raw){
          const k=mode+'|'+owner+'|'+(value||'');if(!groups.has(k))groups.set(k,[line,mode,owner,value]);
        }
        for(const [line,mode,owner,value] of groups.values())add(p,line,(mode==='write'?'← ':mode==='invoke'?'↪ ':'→ ')+owner+(value?' · '+value:''),mode,cue.raw,'Exact member spelling, not resolved object identity');
        for(const d of a.dispatch)if(d.selector===cue.raw){
          add(p,d.line,'→ '+d.table,'dispatch',d.table,'Member selects indirect invocation');
          for(const table of a.tables.filter(x=>x.name===d.table))for(const e of table.entries)add(p,e.line,e.key+' → '+e.target,'binding',e.target,'Declared candidate dispatch target');
        }
        for(const b of a.bindings)if(b.raw===cue.raw)add(p,b.line,'← '+b.target,'binding',b.raw,'Assigned locally defined function');
      }
      if(cue.kind==='dispatch'&&p===path){
        for(const table of a.tables.filter(x=>x.name===cue.raw))for(const e of table.entries)add(p,e.line,e.key+' → '+e.target,'binding',e.target,'Function-pointer table entry');
        for(const d of a.dispatch)if(d.table===cue.raw)add(p,d.line,'→ '+d.owner,'dispatch',d.table,'Indirect invocation');
      }
    }
    const rank={definition:0,dispatch:1,binding:2,write:3,invoke:4,read:5};
    return out.sort((a,b)=>Number(a.path!==path)-Number(b.path!==path)||(rank[a.kind]??9)-(rank[b.kind]??9)||a.line-b.line||a.path.localeCompare(b.path));
  }
  // Scope-level navigation directions. Every destination carries a source witness;
  // no inferred curiosity score, semantic identity, runtime edge or new request.
  function scopeDirections(index,map,path,u,cues,sourceLines=[]){
    const ix=index.get(path),a=ix?.associations;if(!u||!ix)return [];
    const out=[],within=l=>l>=u.start&&l<=u.end;
    const make=(family,label,raw,destinations,line=u.start)=>{
      if(destinations.length)out.push({kind:'direction',family,raw,label,line,active:true,destinations});
    };
    const dest=(p,line,label,kind,term,detail)=>({path:p,line,label,kind,term,detail});
    const effects=[],seen=new Set();
    // Exact unqualified call spelling only. Prefer same-file definition if unique;
    // a cross-file name match remains a candidate, even if unique in our index.
    for(const c of cues||[]){
      if(c.kind!=='call'||!callableName(c.raw)||seen.has(c.raw))continue;seen.add(c.raw);
      const defs=map.defs.get(c.raw)||[],local=defs.filter(d=>d.path===path),pick=local.length===1?local[0]:!local.length&&defs.length===1?defs[0]:null;
      if(pick?.effect)effects.push(dest(pick.path,pick.start,c.raw+' · '+(pick.path===path?'':'? ')+pick.effect,'definition',c.raw,'Name-matched definition; observed body, not a proof of runtime behavior'));
    }
    make('effect',effects.length===1?effects[0].label:'↓ '+effects.length+' short bodies','Known callee bodies',effects);
    const alternatives=[];
    if(a){
      // Outgoing dispatch or membership in a declared function-pointer table.
      const called=new Set(a.dispatch.filter(d=>within(d.line)).map(d=>d.table));
      for(const table of a.tables){
        const member=table.entries.some(e=>e.target===u.name);
        if(!called.has(table.name)&&!member)continue;
        for(const e of table.entries){
          if(member&&e.target===u.name&&!called.has(table.name))continue;
          alternatives.push(dest(path,e.line,table.name+' · '+e.key+' → '+e.target,'binding',e.target,'Declared table entry, not proof of runtime selection'));
        }
      }
      make('alternative',symbolText('connection',alternatives.length+' table targets'),'Declared dispatch alternatives',alternatives);
      // Shared spelling inside the SAME file, with at least one write and
      // distinct enclosing functions. No claim about aliasing or actual identity.
      const touched=new Set(a.fields.filter(x=>within(x[1])&&x[2]!=='invoke').map(x=>x[0]));
      const fields=new Map();
      for(const x of a.fields){if(!touched.has(x[0]))continue;let list=fields.get(x[0]);if(!list)fields.set(x[0],list=[]);list.push(x);}
      const shared=[];
      for(const [raw,list] of fields){
        const others=list.filter(x=>!within(x[1]));
        if(!others.length||!list.some(x=>x[2]==='write'))continue;
        const grouped=new Map();
        for(const x of others){const k=x[3]+'|'+x[2];if(!grouped.has(k))grouped.set(k,x);}
        const currentWrites=list.some(x=>within(x[1])&&x[2]==='write');
        const selector=a.dispatch.some(d=>d.selector===raw);
        shared.push({raw,grouped,currentWrites,selector,line:list.find(x=>within(x[1]))[1]});
      }
      // Prefer explicit dispatch selectors, then the current function's writes.
      // Deterministic ordering is for visibility, not an estimate of curiosity.
      shared.sort((a,b)=>Number(b.selector)-Number(a.selector)||Number(b.currentWrites)-Number(a.currentWrites)||a.line-b.line);
      if(shared.length){
        const lead=shared[0],ds=[...lead.grouped.values()].map(x=>dest(path,x[1],(x[2]==='write'?'← ':x[2]==='invoke'?'↪ ':'→ ')+x[3]+(x[4]?' · '+x[4]:''),x[2],lead.raw,'Exact member spelling in another detected function; identity not resolved'));
        for(const d of a.dispatch.filter(d=>d.selector===lead.raw))ds.unshift(dest(path,d.line,'↪ '+d.table,'dispatch',d.table,'Member spelling used as dispatch selector'));
        make('state',symbolText('connection',lead.raw+' · '+lead.grouped.size),lead.raw,ds,lead.line);
      }
    }
    const callers=[],used=new Set();
    for(const hit of map.uses.get(u.name)||[]){
      const n=hit.node;if(n.path===path&&n.start===u.start)continue;
      const k=n.path+'|'+n.start;if(used.has(k))continue;used.add(k);
      callers.push(dest(n.path,hit.line,'↑ '+n.name+(n.path===path?'':' · '+n.path.split('/').pop()),'caller',hit.raw,'Call-name occurrence; not a resolved call graph'));
    }
    callers.sort((a,b)=>Number(a.path!==path)-Number(b.path!==path)||a.path.localeCompare(b.path)||a.line-b.line);
    make('caller','↑ '+callers.length+' callers?','Candidate callers',callers);
    // Only explicit markers in standalone comment syntax, including a directly
    // preceding comment. Display author evidence verbatim, not a derived story.
    const notes=[];
    for(let i=Math.max(0,u.start-3);i<Math.min(sourceLines.length,u.end);i++){
      const raw=sourceLines[i].trim(),m=raw.match(/^(?:\/\/|\/\*+)\s*(.*)$/);
      if(!m||!/^(?:TODO\b|FIXME\b|XXX\b|HACK\b|NOTE\b|Stubbed\b|Workaround\b|Unused\b|Leftover\b)/i.test(m[1]))continue;
      const label=m[1].replace(/\s*\*\/$/,'').trim();if(label)notes.push(dest(path,i+1,label.slice(0,110),'note',label,'Explicit source comment'));
    }
    make('note','✎ '+(notes.length===1?notes[0].label.slice(0,45):notes.length+' source notes'),'Source notes',notes,notes[0]?.line||u.start);
    return out;
  }
  function structuralCueMap(text,path,functions){
   const result=new Map();if(functions.length)callReferences(maskedSource(text,path),path,functions.map(u=>({...u})),result);return result;
  }
  // Recover the original predicate (including literals), independently of the
  // lossy lexical mask used by the existing C-family association index.
  function conditionSource(lines,line,ordinal=0,source=lines.join('\n'),offset=null){
    if(offset===null){offset=0;for(let i=0;i<line-1;i++)offset+=lines[i].length+1;}
    const firstEnd=offset+(lines[line-1]?.length||0);
    const re=/(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|[A-Za-z_$][\w$]*|[^\s]/g;
    re.lastIndex=offset;let previous=null,depth=0,start=-1,m;
    while((m=re.exec(source))){
      const token=m[0];if(/^\/[/*]/.test(token))continue;
      if(start<0){
        if(previous&&previous.index<firstEnd&&/^(?:if|switch|while)$/.test(previous[0])&&token==='('){
          if(ordinal--===0){start=re.lastIndex;depth=1;continue;}
        }
        if(m.index>=firstEnd)break;previous=m;continue;
      }
      if(token==='(')depth++;else if(token===')'&&--depth===0){
        const condition=source.slice(start,m.index).trim(),endLine=line+(source.slice(offset,m.index).match(/\n/g)||[]).length;
        const e=source.indexOf('\n',re.lastIndex),following=source.slice(re.lastIndex,e<0?source.length:e).trim();
        return {condition,endLine,following:following&&following!=='{'?following:''};
      }
    }
    return null;
  }
  function appendPredicate(local,condition,following=''){
    const p=el('div',undefined,'predicate-detail');p.append(el('div','◇ Condition','predicate-caption'),el('code',condition,'predicate-code'));
    if(following){p.append(el('div','Following source','predicate-caption'),el('code',following,'predicate-code'));}
    local.append(p);
  }

  function visibleStructuralCues(cues,visible,limit=12){
   if(!visible.length)return [];
   const near=Math.max(4,Math.ceil(visible.reduce((n,[a,b])=>n+b-a+1,0)/3)),inView=l=>visible.some(([a,b])=>l>=a&&l<=b),nearView=l=>visible.some(([a,b])=>l>=a-near&&l<=b+near),out=[];
   for(const x of cues||[]){
    const live=x.hits.filter(inView),nearby=live.length?live:x.hits.filter(nearView);if(!nearby.length)continue;
    const write=nearby.find(l=>x.writes.includes(l)),line=write||nearby[0],active=!!live.length;
    const symbol=x.kind==='call'?'outgoing':x.kind==='case'||x.kind==='guard'?'condition':x.kind==='dispatch'?'connection':x.kind==='loop'?'loop':write?'write':'';const label=symbolText(symbol,x.kind==='call'?x.raw+'()':x.kind==='case'?'case '+x.raw:x.kind==='guard'?(x.fullCondition||x.raw):x.raw);
    out.push({...x,line,active,label,symbol,rank:(active?10:0)+(write?3:x.kind==='guard'||x.kind==='dispatch'||x.kind==='loop'?3:x.kind==='case'?2:x.kind==='call'?1:0)});
   }
   return out.sort((a,b)=>b.rank-a.rank||a.line-b.line||a.raw.localeCompare(b.raw)).slice(0,limit).sort((a,b)=>a.line-b.line||a.raw.localeCompare(b.raw));
  }
  function referenceMap(index){
 const defs=new Map(),uses=new Map();let files=0;
 const add=(map,key,v)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(v);};
 for(const [path,ix] of index){
  if(!ix.functions?.every(u=>Array.isArray(u.refs))||!ix.functions.length)continue;files++;
  for(const u of ix.functions){if(!callableName(u.name)&&! /^(?:[A-Za-z_]\w*:)+$/.test(u.name))continue;const node={path,name:u.name,start:u.start,end:u.end,refs:u.refs,effect:u.effect};add(defs,u.name,node);
   for(const [raw,line] of u.refs){const name=raw.split(/\.|->|::/).at(-1);add(uses,name,{node,raw,line});}
  }
 }return {defs,uses,files};
}
  function functionNeighbors(map,path,u){
 const upstream=[],downstream=[],seen=new Set(),same=n=>n.path===path&&n.start===u.start;
 const add=(out,node,raw,line,ambiguity)=>{const k=(out===upstream?'up':'down')+'|'+node.path+'|'+node.start;if(seen.has(k))return;seen.add(k);out.push({...node,raw,line,ambiguity});};
 const ambiguous=(map.defs.get(u.name)||[]).length>1;
 for(const hit of map.uses.get(u.name)||[]){if(!same(hit.node))add(upstream,hit.node,hit.raw,hit.line,ambiguous||hit.raw!==u.name);}
 for(const [raw,line] of u.refs||[]){const name=raw.split(/\.|->|::/).at(-1),ds=map.defs.get(name)||[];for(const node of ds)if(!same(node))add(downstream,node,raw,line,ds.length>1||raw!==name);}
 const sort=(a,b)=>Number(a.ambiguity)-Number(b.ambiguity)||Number(a.path!==path)-Number(b.path!==path)||a.path.localeCompare(b.path)||a.start-b.start;
 return {upstream:upstream.sort(sort),downstream:downstream.sort(sort)};
}

  // Small domain adapters: source witnesses, not elaboration or build evaluation.

  // RTL source witnesses: no elaboration, macro evaluation, or inferred port direction.
  function rtlIndex(path,text){
    const vhdl=/\.vhdl?$/i.test(path),lines=text.split('\n'),scopes=[],blocks=[],defs=[],refs=[],cues=[],ports=[],bindings=[],signals=[],includes=[];
    const norm=n=>vhdl?n.toLowerCase():n,unitKey=n=>(vhdl?'vhdl:':'rtl:')+norm(n);
    const clean=(vhdl?text.replace(/"(?:[^"]|"")*"|'[^'\n]'|--[^\n]*/g,m=>m.replace(/[^\n]/g,' ')):text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"/g,m=>m.replace(/[^\n]/g,' '))).split('\n');
    if(!vhdl){let continuation=false;for(let i=0;i<clean.length;i++){const directive=continuation||/^\s*\x60(?:define|undef|ifdef|ifndef|elsif|else|endif|include|timescale|default_nettype|resetall|celldefine|endcelldefine|pragma|line)\b/.test(clean[i]);continuation=directive&&/\\\s*$/.test(clean[i]);if(directive)clean[i]=' '.repeat(clean[i].length);else clean[i]=clean[i].replace(/\x60[A-Za-z_]\w*/g,m=>'0'+' '.repeat(m.length-1));}}
    const source=clean.join('\n'),original=lines.join('\n'),tokens=[];let line=1,at=0;
    const tokenRe=vhdl?/[A-Za-z_]\w*|<=|:=|=>|\/=|>=|\d+|[^\s]/g:/\d*'[sS]?[bBoOdDhH][0-9a-fA-F_xXzZ?]+|'[01xXzZ]|[A-Za-z_$][\w$]*|<=|>=|==|!=|&&|\|\||\d+|[^\s]/g;
    for(const m of source.matchAll(tokenRe)){for(let j=at;j<m.index;j++)if(source[j]==='\n')line++;at=m.index+m[0].length;tokens.push({v:m[0],n:norm(m[0]),line,offset:m.index});}
    const id=t=>!!t&&/^[A-Za-z_$][\w$]*$/.test(t.v),n=i=>tokens[i]?.n||'',ln=i=>tokens[i]?.line||1;
    const pairs=new Map(),stack=[];for(let i=0;i<tokens.length;i++){if(['(','[','{'].includes(n(i)))stack.push(i);else if([')',']','}'].includes(n(i))&&stack.length){const j=stack.pop();if('([{'.indexOf(n(j))===')]}'.indexOf(n(i)))pairs.set(j,i);}}
    const split=(a,b,separator)=>{const out=[];let start=a;for(let i=a;i<b;i++){if(pairs.has(i)){i=pairs.get(i);continue;}if(n(i)===separator){out.push([start,i]);start=i+1;}}out.push([start,b]);return out;};
    const semi=(i,limit=tokens.length)=>{for(;i<limit;i++){if(pairs.has(i)){i=pairs.get(i);continue;}if(n(i)===';')return i;}return limit;};
    const addScope=(name,label,start,end,kind,key='',extra={})=>{const x={name,label,start,end,kind,key,...extra};scopes.push(x);blocks.push({kind,start,end});return x;};
    const cue=(label,line,key='',owner='',extra={})=>cues.push({label,line,key,owner,...extra});
    const units=[];
    if(vhdl){
      for(let i=0;i<tokens.length;i++){
        const k=n(i);if(k==='entity'&&id(tokens[i+1])&&n(i+2)==='is'&&n(i-1)!=='end')units.push({kind:'entity',name:tokens[i+1].v,entity:tokens[i+1].v,i});
        if(k==='architecture'&&id(tokens[i+1])&&n(i+2)==='of'&&id(tokens[i+3])&&n(i+4)==='is')units.push({kind:'architecture',name:tokens[i+1].v,entity:tokens[i+3].v,i});
        if(k==='package'&&id(tokens[i+1])&&n(i+2)==='is')units.push({kind:'package',name:tokens[i+1].v,entity:tokens[i+1].v,i});
      }
    }else{
      for(let i=0;i<tokens.length;i++)if(['module','interface','package'].includes(n(i))){const j=['automatic','static'].includes(n(i+1))?i+2:i+1;if(id(tokens[j]))units.push({kind:n(i),name:tokens[j].v,entity:tokens[j].v,i});}
    }
    if(!units.length)units.push({kind:'fragment',name:path.split('/').at(-1),entity:'',i:0});
    const keyword=new Set((vhdl?'signal variable constant shared in out inout buffer linkage std_logic std_ulogic std_logic_vector std_ulogic_vector integer natural positive boolean signed unsigned bit bit_vector real time string range downto to array record access file subtype type is of begin end port generic map entity architecture component process all others open work rising_edge falling_edge if then elsif else case when loop for generate not and or xor xnor nand nor mod rem abs true false function procedure return': 'input output inout wire reg logic bit tri tri0 tri1 integer int shortint longint byte time real realtime signed unsigned supply0 supply1 wand wor trireg parameter localparam genvar automatic static var assign always always_ff always_comb always_latch initial begin end if else case casex casez endcase for while repeat generate endgenerate function task module interface package posedge negedge or and not return typedef struct enum packed const assert cover property sequence').split(' '));
    for(let ui=0;ui<units.length;ui++){
      const u=units[ui],limit=units[ui+1]?.i??tokens.length;let stop=limit-1;
      for(let i=u.i+1;i<limit;i++){
        if(!vhdl&&n(i)==='end'+u.kind){stop=i;break;}
        if(vhdl&&n(i)==='end'&&(n(i+1)===u.kind||n(i+1)===norm(u.name)||n(i+1)===norm(u.entity))){stop=semi(i,limit);if(stop>=limit)stop=i;break;}
      }
      const start=ln(u.i),end=ln(stop),owner=u.entity||u.name,unit=unitKey(owner),localKey=name=>'signal:'+path+':'+norm(owner)+':'+norm(name),known=new Map(),declarationTokens=new Set(),instanceTokens=new Set(),writeTokens=new Set(),boundTokens=new Set();
      if(vhdl&&u.kind==='architecture')for(const t of signals)if(t.unit===unit&&t.mode)known.set(norm(t.name),{name:t.name,key:t.key,line:t.line,mode:t.mode,category:t.category,implicit:false,inherited:true});
      const register=(i,mode,category='signal',implicit=false)=>{const t=tokens[i];if(!id(t)||keyword.has(t.n))return;const key=localKey(t.v),old=known.get(t.n);if(!old||old.implicit&&!implicit||mode&&!old.mode)known.set(t.n,{name:t.v,key,line:t.line,mode,category,implicit});if(!implicit){declarationTokens.add(i);if(mode)ports.push({unit,name:t.v,n:t.n,mode,line:t.line,key});defs.push({key,name:t.v,line:t.line,direction:'definition'});}};
      if(u.kind!=='fragment'){addScope(u.name,u.kind,start,end,'type',unit,{container:true,entity:u.entity});if(u.kind!=='architecture')defs.push({key:unit,name:u.name,line:start});cue(u.kind+' '+u.name,start,unit,owner,{rank:10});}
      if(vhdl){
        for(let i=u.i;i<=stop;i++){
          if(n(i)==='port'&&n(i+1)==='('&&pairs.has(i+1)){
            const e=pairs.get(i+1);for(const [a,b] of split(i+2,e,';')){let c=a;while(c<b&&n(c)!==':')c++;if(c===b)continue;const mode=['in','out','inout','buffer','linkage'].includes(n(c+1))?n(c+1):'in';for(let j=a;j<c;j++)if(id(tokens[j]))register(j,mode,'port');}i=e;continue;
          }
          if(['signal','constant','variable'].includes(n(i))){let c=i+1;while(c<=stop&&n(c)!==':'&&n(c)!==';')c++;if(n(c)===':')for(let j=i+1;j<c;j++)if(id(tokens[j]))register(j,'',n(i));}
          if(n(i)==='process'&&n(i-1)!=='end'){let e=i+1;while(e<=stop&&!(n(e)==='end'&&n(e+1)==='process'))e++;if(e>stop)continue;const label=n(i-1)===':'?tokens[i-2]?.v:'process',clock=[];for(let j=i;j<e;j++)if(['rising_edge','falling_edge'].includes(n(j))&&n(j+1)==='('&&id(tokens[j+2]))clock.push(n(j)+' '+tokens[j+2].v);const l=n(i-1)===':'?ln(i-2):ln(i);addScope(label,(clock.length?'Clocked · '+[...new Set(clock)].join(' / '):'Process')+' · '+label,l,ln(semi(e,stop+1)),'function','',{process:true});cue((clock.length?'Clocked · '+[...new Set(clock)].join(' / '):'Process · '+label),l,'',owner,{rank:8});i=e+1;}
        }
      }else{
        // ANSI headers, non-ANSI declarations and comma-separated signal names.
        const declaration=/^(?:input|output|inout|wire|reg|logic|bit|tri|tri0|tri1|integer|int|parameter|localparam|genvar)$/;
        for(let i=u.i;i<=stop;i++)if(declaration.test(n(i))&&n(i-1)!=='.'){
          const kind=n(i),mode=['input','output','inout'].includes(kind)?kind:'';
          let a=i+1,depth=0,j=a,seg=a;
          const finish=(from,to)=>{let eq=to;for(let k=from;k<to;k++){if(pairs.has(k)){k=pairs.get(k);continue;}if(n(k)==='='){eq=k;break;}}for(let k=eq-1;k>=from;k--){if(n(k)===']'){while(k>=from&&n(k)!=='[')k--;continue;}if(id(tokens[k])&&!keyword.has(n(k))){register(k,mode,kind);break;}}};
          for(;j<=stop;j++){if(pairs.has(j)){j=pairs.get(j);continue;}if(n(j)===','||n(j)===';'||n(j)===')'||(j>a&&['input','output','inout','parameter','localparam'].includes(n(j)))){finish(seg,j);if(n(j)!==',')break;seg=j+1;if(declaration.test(n(seg)))break;}}
          if(j>stop)finish(seg,stop+1);i=Math.max(i,j-1);
        }
        for(let i=u.i;i<=stop;i++)if(/^(?:always(?:_ff|_comb|_latch)?|initial|final)$/.test(n(i))){
          let j=i+1;if(n(j)==='@'){j++;if(pairs.has(j))j=pairs.get(j)+1;else j++;}
          const edges=[];for(let k=i;k<j;k++)if(['posedge','negedge'].includes(n(k))&&id(tokens[k+1]))edges.push(n(k)+' '+tokens[k+1].v);
          let e=j,depth=0,started=false;for(;e<=stop;e++){if(n(e)==='begin'){depth++;started=true;}else if(n(e)==='end'&&started&&--depth===0)break;else if(n(e)===';'&&!started)break;}
          const label=edges.length?'Edge-triggered · '+edges.join(' / '):n(i)==='always_comb'||n(i)==='always'&&tokens.slice(i,j).some(t=>t.n==='*')?'Combinational process':n(i)==='always_latch'?'Latch process':n(i)==='initial'?'Initial process':'Process';
          addScope(label,label,ln(i),ln(Math.min(e,stop)),'function','',{process:true});cue(label,ln(i),'',owner,{rank:8});
        }
      }
      // Instantiations and named associations; retain actual expression witnesses.
      for(let i=u.i;i<=stop;i++){
        let target='',instance='',a=-1,b=-1;
        if(vhdl&&id(tokens[i])&&n(i+1)===':'&&n(i+2)==='entity'&&id(tokens[i+3])){
          instance=tokens[i].v;let j=i+3;if(n(j+1)==='.')j+=2;target=tokens[j].v;j++;if(pairs.has(j))j=pairs.get(j)+1;
          const e=semi(j,stop+1);for(;j<e;j++){if(n(j)==='port'&&n(j+1)==='map'&&pairs.has(j+2)){a=j+3;b=pairs.get(j+2);break;}if(pairs.has(j))j=pairs.get(j);}
        }else if(!vhdl&&id(tokens[i])&&!keyword.has(n(i))&&n(i-1)!=='.'&&(i===0||ln(i)!==ln(i-1)||[';','begin','end',':'].includes(n(i-1)))){
          let j=i+1;if(n(j)==='#'&&pairs.has(j+1))j=pairs.get(j+1)+1;if(id(tokens[j])&&!keyword.has(n(j))&&pairs.has(j+1)&&n(pairs.get(j+1)+1)===';'){target=tokens[i].v;instance=tokens[j].v;a=j+2;b=pairs.get(j+1);}
        }
        if(!target||a<0)continue;
        const key=unitKey(target);refs.push({key,line:ln(i),owner:instance});cue(target+' → '+instance,ln(i),key,owner,{rank:9});addScope(instance,'Instance',ln(i),ln(b),'data',key);
        for(let j=i;j<=b;j++)instanceTokens.add(j);
        for(const [[p,q],position] of split(a,b,',').map((pair,i)=>[pair,i])){
          let formal='',from=p,to=q;
          if(vhdl&&id(tokens[p])&&n(p+1)==='=>'){formal=tokens[p].v;from=p+2;}
          if(!vhdl&&n(p)==='.'&&id(tokens[p+1])&&pairs.has(p+2)){formal=tokens[p+1].v;from=p+3;to=pairs.get(p+2);}
          if(!formal&&!vhdl)continue;
          for(let j=from;j<to;j++)if(id(tokens[j])&&!keyword.has(n(j))){if(!known.has(n(j))&&!(n(j+1)==='('&&!vhdl))register(j,'','connection',true);if(!known.has(n(j)))continue;boundTokens.add(j);bindings.push({unit:key,formal:norm(formal),position:formal?null:position,actual:localKey(tokens[j].v),name:tokens[j].v,line:ln(j),instance,owner:unit});cue(instance+'.'+(formal||'port '+(position+1))+' ↔ '+tokens[j].v,ln(j),localKey(tokens[j].v),owner,{rank:7});}
        }
        i=b;
      }
      // Identify direct assignment targets, with array selectors kept out of the LHS set.
      for(let i=u.i;i<=stop;i++){
        if(instanceTokens.has(i)||!['<=','=',':='].includes(n(i))||(!vhdl&&n(i)===':='))continue;
        if(vhdl&&n(i)==='=')continue;
        let a=i-1;
        if(!vhdl&&n(a)==='>')continue;
        if([')',']'].includes(n(a))){let j=a-1;while(j>=Math.max(u.i,a-150)&&pairs.get(j)!==a)j--;if(j>=u.i)a=j-1;}
        if(n(a)==='}'&&!vhdl){let j=a-1;while(j>=Math.max(u.i,a-150)&&pairs.get(j)!==a)j--;if(j>=u.i){for(const [p,q] of split(j+1,a,','))if(id(tokens[p])){if(!known.has(n(p)))register(p,'','assignment',true);writeTokens.add(p);}blocks.push({kind:'data',start:ln(j),end:ln(semi(i,stop+1))});}continue;}
        // Reject comparisons in if/case/loop condition parentheses.
        let conditional=false;for(let j=Math.max(u.i,i-160);j<i;j++)if(pairs.get(j)>i&&['if','elsif','while','for','case','casex','casez','assert'].includes(n(j-1))){conditional=true;break;}if(vhdl)for(let j=i-1;j>=Math.max(u.i,i-200);j--){if([';','then','loop','begin','=>'].includes(n(j)))break;if(['if','elsif','while','when','assert'].includes(n(j))){conditional=true;break;}}if(conditional||!id(tokens[a])||keyword.has(n(a)))continue;
        if(vhdl&&n(a-1)==='.')a-=2; // record-field write refers to its declared base
        if(!id(tokens[a])||keyword.has(n(a)))continue;
        if(!known.has(n(a)))register(a,'','assignment',true);
        writeTokens.add(a);
        const t=known.get(n(a));if(t){cue((n(i)==='<='?'← ':n(i)===':='?'Variable ← ':'← ')+t.name,ln(a),t.key,owner,{rank:6});if(!scopes.some(x=>x.process&&x.start<=ln(a)&&x.end>=ln(a)))blocks.push({kind:'data',start:ln(a),end:ln(semi(i,stop+1))});}
      }
      const counts=new Map(),hits=new Map();
      for(let i=u.i;i<=stop;i++){
        const t=known.get(n(i));if(!t||instanceTokens.has(i)||declarationTokens.has(i))continue;
        if(n(i-1)==='.'&& !vhdl)continue;
        const direction=writeTokens.has(i)?'driver':'read',k=t.key+'|'+direction+'|'+ln(i);if(hits.has(k))continue;hits.set(k,true);refs.push({key:t.key,line:ln(i),owner:t.name,direction});counts.set(t.key,(counts.get(t.key)||0)+1);
      }
      for(const t of known.values()){
        const ownRefs=refs.filter(x=>x.key===t.key);
        const existing=signals.find(x=>x.key===t.key);const record={...t,unit,owner,count:(existing?.count||0)+(counts.get(t.key)||0),occurrences:[...new Set([t.line,...ownRefs.map(x=>x.line)])]};if(existing)Object.assign(existing,record);else signals.push(record);
        if(!t.implicit&&!t.inherited)cue((t.mode||t.category)+' '+t.name,t.line,t.key,owner,{rank:4});
        for(const x of ownRefs)if(x.direction==='read')cue(t.name,x.line,t.key,owner,{rank:2});
      }
      if(!vhdl)for(let i=start-1;i<end;i++){const m=lines[i]?.match(/^\s*\x60include\s+"([^"]+)"/);if(m)includes.push({path:m[1],unit,owner,line:i+1});}
    }
    for(let i=0;i<tokens.length;i++){
      const k=n(i);if(!['if','elsif','while','for','case','casex','casez'].includes(k)||n(i-1)==='end')continue;
      let from=i+1,to=-1;if(n(from)==='('&&pairs.has(from)){to=pairs.get(from);from++;}
      else if(vhdl){for(let j=from;j<Math.min(tokens.length,from+100);j++){if(['then','loop','generate','is'].includes(n(j))){to=j;break;}if(n(j)===';')break;}}
      if(to<from||to<0)continue;const prev=tokens[from-1],last=tokens[to];if(!prev||!last)continue;const fullCondition=original.slice(prev.offset+prev.v.length,last.offset).trim(),label=fullCondition.replace(/\s+/g,' ');const following=original.slice(last.offset+last.v.length).split('\n')[0].trim();if(label)cue((['for','while'].includes(k)?'Loop · ':'Guard · ')+label,ln(i),'','',{rank:7,fullCondition,following:/^(?:begin|generate|then|loop|is)$/i.test(following)?'':following.replace(/^then\s+/i,'')});
    }
    // File-wide fingerprints favor named design units, instantiated components, and recurrent nontrivial signals.
    const overview=[],seen=new Set();const add=(raw,label,line,occurrences,key,weight)=>{if(seen.has(key||raw))return;seen.add(key||raw);overview.push({raw,label,line,occurrences,key,term:raw.toLowerCase(),kind:'identifier',evidence:'object',exact:true,count:occurrences.length,weight});};
    const containers=scopes.filter(x=>x.container);
    for(const u of containers)add(u.name,u.name,u.start,[u.start],u.key,100);
    const instances=scopes.filter(x=>x.label==='Instance'),instanceLimit=Math.min(5,Math.max(2,Math.floor((18-containers.length)/3)));
    for(const u of instances.filter((x,i)=>i===0||instances[i-1].key!==x.key).slice(0,instanceLimit))add(u.name,u.name,u.start,[u.start],null,45);
    const score=t=>Math.min(t.count,24)+(t.implicit?0:7)+(t.mode?5:0)+(/(?:valid|ready|req|ack|state|enable|stall|busy|done|reset|rst|addr|data|ctrl)(?:_|$)/i.test(t.name)?6:0)-(/^(?:i|j|k|x|y|z|tmp|temp|clk|clock)$/i.test(t.name)?12:0);
    const ranked=signals.filter(x=>x.count>1||x.mode).sort((a,b)=>score(b)-score(a));
    const groups=new Map();for(const t of ranked){const stem=t.name.toLowerCase().split('_')[0],count=groups.get(stem)||0;if(count>=3)continue;groups.set(stem,count+1);add(t.name,t.name,t.line,t.occurrences,t.key,35+score(t));if(overview.length>=Math.max(15,containers.length+instanceLimit))break;}
    const processKinds=new Set();for(const u of scopes.filter(x=>x.process)){if(processKinds.has(u.label))continue;processKinds.add(u.label);add(u.name,u.label,u.start,[u.start],null,15);if(processKinds.size>=3)break;}
    const selected=overview.sort((a,b)=>b.weight-a.weight||a.line-b.line).slice(0,18).sort((a,b)=>a.line-b.line);
    scopes.sort((a,b)=>a.start-b.start||a.end-b.end);blocks.sort((a,b)=>a.start-b.start||a.end-b.end);
    return {domain:'rtl',vhdl,scopes,cues,defs,refs,ports,bindings,signals,includes,blocks,overview:selected,lines:lines.length,structureVersion:28,sourceScanned:true,regions:[],mechanisms:[],terms:selected,links:[],structure:[],functions:[],roles:[],heat:[],localBeacons:[]};
  }
  function rtlRelations(index,path,key){
    const file=index.get(path),out=[],seen=new Set(),add=(p,line,label,direction)=>{const k=[p,line,direction,label].join('|');if(!seen.has(k)){seen.add(k);out.push({path:p,line,label,direction});}};
    if(!file||!key)return out;
    if(!key.startsWith('signal:')){for(const [p,x] of index){if(x.domain!=='rtl')continue;for(const d of x.defs||[])if(d.key===key)add(p,d.line,d.name,'definition');for(const d of x.refs||[])if(d.key===key)add(p,d.line,d.owner,'use');}return out;}
    const signal=file.signals?.find(x=>x.key===key);if(!signal)return out;
    const portMatches=(unit,name)=>{const out=[];for(const [p,x] of index){if(x.domain!=='rtl')continue;for(const t of x.ports||[])if(t.unit===unit&&t.n===name)out.push({path:p,...t});for(const h of x.includes||[])if(h.unit===unit){const candidates=[h.path,p.split('/').slice(0,-1).concat(h.path).join('/')],inc=candidates.map(q=>[q,index.get(q)]).find(([,y])=>y?.ports?.some(t=>t.n===name));if(inc)for(const t of inc[1].ports.filter(t=>t.n===name))out.push({path:inc[0],...t,unit});}}return out;};
    const positional=b=>{if(b.position==null)return [];const candidates=[];for(const [p,x] of index){if(!x.vhdl)continue;const ports=(x.ports||[]).filter(t=>t.unit===b.unit);if(ports[b.position])candidates.push({path:p,...ports[b.position]});}return candidates;};
    const matchBinding=b=>b.formal?portMatches(b.unit,b.formal):positional(b);
    const ownNames=new Set([key]),units=new Set([signal.unit]);
    for(const [p,x] of index)for(const h of x.includes||[])if([h.path,p.split('/').slice(0,-1).concat(h.path).join('/')].includes(path))units.add(h.unit);
    for(const unit of units)for(const t of portMatches(unit,file.vhdl?signal.name.toLowerCase():signal.name)){add(t.path,t.line,t.mode+' '+t.name,'definition');ownNames.add(t.key);}
    for(const [p,x] of index)for(const t of x.signals||[])if(units.has(t.unit)&&t.name===signal.name&&t.implicit&&portMatches(t.unit,t.name).some(d=>ownNames.has(d.key)))ownNames.add(t.key);
    for(const [p,x] of index){if(x.domain!=='rtl')continue;for(const d of x.defs||[])if(ownNames.has(d.key))add(p,d.line,d.name,'definition');for(const d of x.refs||[])if(ownNames.has(d.key))add(p,d.line,d.owner,d.direction||'read');
      for(const b of x.bindings||[]){
        if(ownNames.has(b.actual)){const matches=matchBinding(b),modes=[...new Set(matches.map(t=>t.mode))],mode=modes.length===1?modes[0]:'';const direction=['output','out','buffer'].includes(mode)?'driver':['input','in'].includes(mode)?'read':'connection';add(p,b.line,b.instance+'.'+(b.formal||matches[0]?.name||'port '+(b.position+1)),direction);for(const t of matches)add(t.path,t.line,b.instance+'.'+t.name,'connection');}
        if(units.has(b.unit)&&(b.formal===(file.vhdl?signal.name.toLowerCase():signal.name)||!b.formal&&positional(b).some(t=>ownNames.has(t.key))))add(p,b.line,b.instance+'.'+(b.formal||signal.name)+' ↔ '+b.name,'connection');
      }
    }return out;
  }

  function expertDomain(path){const n=path.split('/').at(-1);return /\.(?:v|vh|sv|svh|vhd|vhdl)$/i.test(n)?'rtl':/^CMakeLists\.txt$/i.test(n)||/\.cmake$/i.test(n)?'cmake':/^(?:GNUmakefile|Makefile)$/i.test(n)||/\.mk$/i.test(n)?'make':'';}
  function indexVersion(path){return expertDomain(path)==='rtl'?28:expertDomain(path)?27:lexicalSource(path)?32:17;}
  function domainIndex(path,text,domain=expertDomain(path)){
    if(domain==='rtl')return rtlIndex(path,text);
    const lines=text.split('\n'),scopes=[],cues=[],defs=[],refs=[],blocks=[],overview=[],seen=new Set();
    const add=(name,label,line,end=line,kind='data',key='',definition=false)=>{
      if(!name||line<1||end<line||end>lines.length)return;
      const item={name,label,start:line,end,kind,key};scopes.push(item);blocks.push({kind,start:line,end});
      if(key&&definition)defs.push({key,name,line});
      if(!seen.has(name)){seen.add(name);overview.push({raw:name,label:name,term:name.toLowerCase(),line,occurrences:[line],kind:'identifier',evidence:'object',exact:true,count:1,priority:definition?3:kind==='function'?2:1});}
      return item;
    };
    const cue=(label,line,key='',owner='')=>{if(!label)return;cues.push({label,line,key,owner});if(key)refs.push({key,line,owner});};
    const literal=x=>x&&/^[\w./:+%-]+$/.test(x)?x:'';
    if(domain==='cmake'){
      // Tokenize balanced command invocations; keep quoted/bracket arguments intact.
      const tokens=[],bracketRe=/(#)?\[(=*)\[/y;let i=0,line=1;
      while(i<text.length){const c=text[i];if(c==='\n'){line++;i++;continue;}if(/\s/.test(c)){i++;continue;}
        bracketRe.lastIndex=i;const bracket=bracketRe.exec(text);
        if(bracket){const end=']'+bracket[2]+']',j=text.indexOf(end,i+bracket[0].length),stop=j<0?text.length:j+end.length,part=text.slice(i,stop);if(!bracket[1])tokens.push({v:part,line});line+=(part.match(/\n/g)||[]).length;i=stop;continue;}
        if(c==='#'){while(i<text.length&&text[i]!=='\n')i++;continue;}
        if(c==='"'){const start=i++,l=line;while(i<text.length){if(text[i]==='\\'){if(text[i+1]==='\n')line++;i+=2;continue;}if(text[i]==='\n')line++;if(text[i++]==='"')break;}tokens.push({v:text.slice(start+1,i-1),line:l,quoted:true});continue;}
        if(c==='('||c===')'){tokens.push({v:c,line});i++;continue;}
        const start=i++;while(i<text.length&&!/[\s()#"]/.test(text[i]))i++;tokens.push({v:text.slice(start,i),line});
      }
      const key=n=>'cmake:'+n,control=new Set(['if','elseif','else','endif','foreach','endforeach','while','endwhile','function','endfunction','macro','endmacro','block','endblock']);
      for(let j=0;j<tokens.length;j++){const a=tokens[j],op=a.v.toLowerCase();if(!/^[a-z_]\w*$/.test(op)||tokens[j+1]?.v!=='('||tokens[j+1].quoted)continue;let d=1,k=j+2,args=[];for(;k<tokens.length;k++){const t=tokens[k];if(!t.quoted&&t.v==='(')d++;if(!t.quoted&&t.v===')'&&--d===0)break;if(d===1&&t.v!=='('&&t.v!==')')args.push(t);}if(d!==0)break;j=k;const x=args[0]?.v||'',l=a.line,e=tokens[k].line,subject=literal(x),targetDef=/^(?:add_library|add_executable|add_custom_target)$/.test(op),targetUse=/^(?:target_\w+|add_dependencies|set_target_properties)$/.test(op);
        if(targetDef&&subject){add(subject,op,l,e,'type',key(subject),true);cue(op+' '+subject,l);}
        else if(targetUse&&subject){add(op+' '+subject,op,l,e,'function');cue(op+' → '+subject,l,key(subject));let visibility='';if(op==='target_link_libraries'||op==='add_dependencies')for(const t of args.slice(1)){if(/^(PUBLIC|PRIVATE|INTERFACE|LINK_PUBLIC|LINK_PRIVATE)$/.test(t.v)){visibility=t.v;cue(visibility,t.line);continue;}if(literal(t.v)&&! /^(debug|optimized|general)$/.test(t.v))cue((visibility?visibility+' ':'')+t.v,t.line,key(t.v),subject);}}
        else if(control.has(op)){cue(op+' '+args.map(t=>t.v).join(' '),l);if(!/^(?:end|else)/.test(op))add(op+' '+x,op,l,e,'directive');}
        else if(/^(?:find_package|add_subdirectory|include|option|set|configure_file|add_custom_command|project|cmake_minimum_required|install|file|execute_process)$/.test(op)){add(op+' '+x,op,l,e,/^(?:option|set|project|cmake_minimum_required)$/.test(op)?'directive':'function');cue(op+' '+x,l);if(op==='add_custom_command')for(const t of args)if(/^(OUTPUT|DEPENDS|COMMAND|BYPRODUCTS)$/.test(t.v))cue(t.v,t.line);}
        else if(subject)cue(op+' '+subject,l);
      }
    }else if(domain==='make'){
      const key=n=>'make:'+n;let active=null,define=false;
      for(let i=0;i<lines.length;i++){const l=i+1;let t=lines[i];if(/^\t/.test(t)){if(active){active.end=l;cue('Recipe · '+t.trim().slice(0,85),l);}continue;}
        while(/\\\s*$/.test(t)&&i+1<lines.length)t=t.replace(/\\\s*$/,' ')+lines[++i].trim();
        t=t.replace(/(^|[^\\])#.*/,'$1').trim();if(!t)continue;
        if(/^define\b/.test(t)){define=true;cue(t,l);continue;}if(/^endef\b/.test(t)){define=false;continue;}if(define)continue;
        if(/^(?:ifeq|ifneq|ifdef|ifndef|else|endif)\b/.test(t)){cue(t,l);continue;}
        if(/^(?:-?include|sinclude)\b/.test(t)){add(t.slice(0,90),'Include',l,i+1,'directive');cue(t.slice(0,90),l);continue;}
        if(/^(?:(?:override|export|private)\s+)*[\w.-]+\s*(?:::=|::=|:=|\+=|\?=|!=|=)/.test(t)){const n=t.match(/^(?:(?:override|export|private)\s+)*([\w.-]+)/)[1];add(n,'Variable',l,i+1,'directive');cue(t.slice(0,90),l);active=null;continue;}
        const m=t.match(/^([\w./%$(){}+ -]+)\s*:{1,2}(?![=])\s*(.*)$/);if(!m||/^\s*[\w.-]+\s*[:+?!]?=/.test(m[2])){active=null;continue;}
        const targets=m[1].trim().split(/\s+/),tail=m[2].split(';')[0],parts=tail.split('|'),kind=targets[0]==='.PHONY'?'Phony declarations':targets.some(x=>x.includes('%'))?'Pattern rule':'Target';
        active=add(targets.join(' '),kind,l,i+1,'function',kind!=='Phony declarations'&&literal(targets[0])?key(targets[0]):'');if(!active)continue;
        for(const n of targets)if(literal(n)&&!n.startsWith('.PHONY'))defs.push({key:key(n),name:n,line:l});
        cue(kind+' · '+targets.join(' '),l);
        for(let p=0;p<parts.length;p++)for(const dep of parts[p].trim().split(/\s+/))if(literal(dep))cue((p?'Order-only · ':kind==='Phony declarations'?'Phony · ':'Needs · ')+dep,l,key(dep),targets[0]);
        if(m[2].includes(';'))cue('Inline recipe · '+m[2].split(';').slice(1).join(';').trim().slice(0,70),l);
      }
      // Recipes extend their rule's scope and corresponding timeline range.
      for(const u of scopes)if(u.kind==='function'){const b=blocks.find(x=>x.start===u.start&&x.kind===u.kind);if(b)b.end=u.end;}
    }
    scopes.sort((a,b)=>a.start-b.start||a.end-b.end);blocks.sort((a,b)=>a.start-b.start||a.end-b.end);
    const chosen=overview.sort((a,b)=>b.priority-a.priority||a.line-b.line).slice(0,18).sort((a,b)=>a.line-b.line);
    return {domain,scopes,cues,defs,refs,blocks,overview:chosen,lines:lines.length,structureVersion:27,sourceScanned:true,regions:[],mechanisms:[],terms:chosen,links:[],structure:[],functions:[],roles:[],heat:[],localBeacons:[]};
  }
  function domainRelations(index,domain,key){const out=[];if(!key)return out;for(const [path,x] of index){if(x.domain!==domain)continue;for(const d of x.defs||[])if(d.key===key)out.push({path,line:d.line,label:d.name,direction:'definition'});for(const d of x.refs||[])if(d.key===key)out.push({path,line:d.line,label:d.owner||key.split(':').slice(1).join(':'),direction:domain==='make'&&d.owner==='.PHONY'?'member':'use'});}return out;}
  function domainLabels(domain){return domain==='rtl'?{type:'Design unit',function:'Process',data:'Assignment / instance',directive:'Directive',comment:'Comment'}:domain==='cmake'?{type:'Target declaration',function:'Build operation',data:'Data',directive:'Configuration',comment:'Comment'}:domain==='make'?{type:'Target declaration',function:'Rule / recipe',data:'Data',directive:'Variable / include',comment:'Comment'}:null;}

  // File-scope declaration witnesses. Complex or ambiguous syntax is omitted.
  function fileDeclarations(masked,path,functions,containers){
    if(!masked)return [];
    const c=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm)$/i.test(path),swift=/\.swift$/i.test(path),js=/\.[cm]?[jt]sx?$/i.test(path),py=/\.py$/i.test(path);
    if(!c&&!swift&&!js&&!py)return [];
    const {code,lines}=masked,out=[],n=code.length,covered=new Uint8Array(n);
    for(const u of [...functions,...containers])covered.fill(1,Math.max(0,u.start-1),Math.min(n,u.end));
    let depth=0,continuation=false;
    for(let i=0;i<n;i++){
      const t=code[i].trim(),before=depth;
      if(continuation||/^\s*#/.test(t)){continuation=/\\\s*$/.test(lines[i]);continue;}
      if(!py)depth=Math.max(0,depth+(t.match(/\{/g)||[]).length-(t.match(/\}/g)||[]).length);
      if(covered[i]||before||!t)continue;
      let m,detail='variable';
      if(c){
        if(/^(?:typedef|using|return|case|goto|namespace|static_assert|template|@|extern\s+"|[A-Z_]+_BEGIN\b|[A-Z_]+_END\b)/.test(t))continue;
        // Function-pointer variables are data, not prototypes named after a return type.
        const ptr=t.match(/^(?:[\w:<>]+\s+)+\(\s*\*\s*([A-Za-z_]\w*)\s*\)\s*\([^;{}]*\)\s*(?:;|=)/);
        if(ptr){out.push({name:ptr[1],start:i+1,end:i+1,kind:'global',detail:/^extern\b/.test(t)?'Extern function pointer':'Function pointer'});continue;}
        // Simple prototypes, distinct from executable function scopes.
        m=t.match(/^(?:(?:[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*|[*&]+)\s+)+[*&]*\s*([A-Za-z_]\w*)\s*\([^;{}]*\)\s*(?:const\s*)?(?:noexcept\s*)?;/);
        if(m&&callableName(m[1])&&!/\b(?:if|while|for|switch)\b/.test(t)){out.push({name:m[1],start:i+1,end:i+1,kind:'prototype',detail:'Function declaration'});continue;}
        m=t.match(/^((?:(?:[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*(?:<[^;{}()=]+>)?|[*&]+)\s+)+)([*&]*\s*[A-Za-z_]\w*)\s*(?:\[[^\]]*\]\s*)*(?=[;={])/);
        if(!m)continue;
        const name=m[2].trim().replace(/^[*&]+\s*/,'');
        if(!/^[A-Za-z_]\w*$/.test(name)||/^(?:class|struct|enum|union)\s*$/.test(m[1])||/^[A-Z_]+\s+$/.test(m[1])||/^(?:if|while|for|switch)\b/.test(m[1]))continue;
        detail=/\bextern\b/.test(m[1])&&!t.includes('=')?'Extern declaration':/\b(?:const|constexpr)\b/.test(m[1])?'Constant':'Variable';
        out.push({name,start:i+1,end:i+1,kind:'global',detail});continue;
      }
      if(swift)m=t.match(/^(?:(?:public|private|fileprivate|internal|package|nonisolated|static|lazy)\s+)*(let|var)\s+([A-Za-z_]\w*)\b/);
      else if(js)m=t.match(/^(?:(?:export|declare)\s+)*(const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?=[:=;])/);
      else if(py&&/^\S/.test(code[i])){const p=t.match(/^([A-Za-z_]\w*)\s*(?::[^=]+)?=(?!=)/);if(p)m=['','var',p[1]];}
      if(m)out.push({name:m[2],start:i+1,end:i+1,kind:'global',detail:m[1]==='const'||m[1]==='let'&&swift?'Constant':'Variable'});
    }
    return out;
  }
  function structuralInventory(ix){
    if(ix.domain)return [];
    const rows=[],seen=new Set();
    const add=(u,kind)=>{if(!u?.name||!Number.isInteger(u.start))return;const id=kind+'|'+u.name+'|'+u.start;if(seen.has(id))return;seen.add(id);rows.push({name:u.name,start:u.start,end:u.end||u.start,kind,detail:u.detail||u.declaration||kind});};
    for(const u of ix.functions||ix.structure||[])add(u,'function');
    for(const u of ix.containers||[])add(u,'type');
    for(const u of ix.fileDeclarations||[])add(u,u.kind);
    return rows.sort((a,b)=>a.start-b.start);
  }
  // Shared identifier segment, not semantic equivalence or a dependency.
  function structuralPrefix(name){
    const n=name.replace(/^(?:g_|s_|k_|m_)/,'').replace(/^_+/,'');
    const tokens=n.replace(/([A-Z]+)([A-Z][a-z])/g,'$1_$2').replace(/([a-z0-9])([A-Z])/g,'$1_$2').split(/_+/).filter(Boolean);
    const p=(tokens[0]||'').toLowerCase();
    return tokens.length>1&&p.length>=3&&!/^(?:get|set|init|is|has|can|new|old|tmp|test|read|write|create|update|free|load|save|static|const|public|private|internal|apply)$/.test(p)?p:'';
  }
  function structuralFamilies(index){
    const map=new Map();
    for(const [path,ix] of index)for(const u of structuralInventory(ix)){
      const prefix=structuralPrefix(u.name);if(!prefix)continue;
      let f=map.get(prefix);if(!f)map.set(prefix,f={prefix,paths:new Set(),names:new Set(),count:0});
      f.paths.add(path);f.names.add(u.name);f.count++;
    }
    return [...map.values()].filter(f=>f.paths.size>=2&&f.names.size>=3).sort((a,b)=>b.paths.size-a.paths.size||b.names.size-a.names.size||a.prefix.localeCompare(b.prefix));
  }
  function indexFile(entry,text){
  if(expertDomain(entry.path)){const ix=domainIndex(entry.path,text);ix.links=relatedPaths(entry,text);const paths=new Set(snapshot.entries.filter(e=>e.type==='blob').map(e=>e.path)),parent=entry.path.split('/').slice(0,-1);for(const [i,line] of text.split('\n').entries()){let m,tail;if(ix.domain==='cmake'){m=line.match(/^\s*add_subdirectory\s*\(\s*"?([\w./-]+)"?(?=[\s)])/i);if(m)tail=m[1]+'/CMakeLists.txt';else {m=line.match(/^\s*include\s*\(\s*"?([\w./-]+\.cmake)"?(?=[\s)])/i);if(m)tail=m[1];}}else if(ix.domain==='make'){m=line.match(/^\s*(?:-?include|sinclude)\s+([\w./-]+)(?:\s*#.*)?\s*$/);if(m)tail=m[1];}else {m=line.match(/^\s*\x60include\s+"([\w./-]+)"/);if(m)tail=m[1];}if(!tail||tail.startsWith('/'))continue;const parts=parent.slice();let valid=true;for(const p of tail.split('/')){if(p==='..'){if(!parts.length){valid=false;break;}parts.pop();}else if(p&&p!=='.')parts.push(p);}const dest=parts.join('/');if(valid&&dest!==entry.path&&paths.has(dest)&&!ix.links.some(x=>x.path===dest))ix.links.push({path:dest,line:i+1});if(ix.links.length>=20)break;}return ix;}
  const masked=maskedSource(text,entry.path),regions=vocabularyRegions(masked),mechanisms=sourceCandidate(text,entry.path,masked),links=relatedPaths(entry,text),terms=sourceTerms(masked,regions),lines=text.split('\n').length;
  const heat=masked?Array(12).fill(0):[];
  if(masked)for(const r of regions){const wanted=new Set(r.clues.map(t=>t.toLowerCase())),found=new Map();for(let i=r.start-1;i<r.end;i++)for(const m of masked.code[i].matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)){const k=m[0].toLowerCase();if(wanted.has(k)&&!found.has(k))found.set(k,i+1);}r.clueLines=Object.fromEntries(found);}
  for(const r of regions){const a=Math.min(11,Math.floor((r.start-1)*12/lines)),b=Math.min(11,Math.floor((r.end-1)*12/lines));for(let i=a;i<=b;i++)heat[i]=Math.max(heat[i],r.rank===1?3:r.rank<=3?2:1);}
  const structure=surfaceLift(masked,entry.path),overview=masked?liftedOverview(orientationTerms(masked),structure,masked,entry.path):documentOverview(text,entry.path);const functions=[],containers=[],blocks=sourceBlocks(masked,entry.path,structure,functions,containers),associations=structuralAssociations(masked,entry.path,functions),roles=classifyFunctions(masked,functions);callReferences(masked,entry.path,functions);return {structureVersion:indexVersion(entry.path),fileDeclarations:fileDeclarations(masked,entry.path,functions,containers),containers,associations,regions,mechanisms,links,terms,structure,blocks,functions,roles,overview,localBeacons:localBeaconIndex(masked,overview),lines,heat,sourceScanned:!!masked||overview.length>0};
}
  function getPathAtlas(){if(pathAtlas)return pathAtlas;const all=snapshot.entries,counts=roleInventory(all),selected=discoveryEntries(all),a=buildPathAtlas(selected);return pathAtlas={...a,totalFiles:Object.values(counts).reduce((n,c)=>n+c,0),roleCounts:counts,scope:counts.code?'likely first-party implementation':'all retrieved paths (no recognized implementation)'};}
  const ROLE_LABELS={"setup":"Setup","cleanup":"Cleanup","compute":"Compute","memory":"Memory","parse":"Parse","validate":"Validate","sync":"Sync","io":"I/O","dispatch":"Dispatch","recovery":"Recovery","coordination":"Coordinate","delegate":"Delegate"};
  let blockletsEnabled=false;try{blockletsEnabled=localStorage.getItem('github-pocket-blocklets-v1')==='on';}catch{}
  let discoveryVisible=true;try{discoveryVisible=localStorage.getItem('github-pocket-discovery-v1')!=='off';}catch(e){log('discovery-pref-read-error',{message:String(e)});}
  function timeline(ix,onJump,kind='compact'){
 const n=Math.max(1,ix.lines||1),regions=ix.regions||[],blocks=ix.blocks||[],roles=ix.roles||[],bar=button('',()=>{},'Source timeline: purple discovery, structure, functional-role candidates');
 const labels=domainLabels(ix.domain)||{comment:'Comment',directive:'Define / import',type:'Type declaration',function:'Function',data:'Data / initializer'};
 bar.className='source-timeline '+kind;bar.setAttribute('aria-label','Source timeline, '+n+' lines. Purple hotspots and structural blocks. Tap to jump; arrow keys navigate.');
 const track=el('span',undefined,'timeline-track');if(blocks.length)track.classList.add('has-blocks');if(roles.length)track.classList.add('has-roles');bar.append(track);
 function mark(r,layer){const m=el('span',undefined,'timeline-mark');m.dataset.layer=layer;m.dataset.start=String(r.start);m.dataset.end=String(r.end);m.style.left=(100*(r.start-1)/n)+'%';m.style.width=(100*(r.end-r.start+1)/n)+'%';track.append(m);return m;}
 for(const r of blocks){const m=mark(r,'structure');m.dataset.block=r.kind;m.title=labels[r.kind]+' · L'+r.start+'–'+r.end;}
 for(const r of regions){const m=mark(r,'lexical');m.dataset.level=String(r.rank===1?3:r.rank<=3?2:1);m.title='L'+r.start+'–'+r.end+' · '+r.clues.join(', ');}
 for(const r of roles){const m=mark(r,'role');m.dataset.role=r.kind;m.title=r.name+' · '+ROLE_LABELS[r.kind]+(r.secondary?' + '+ROLE_LABELS[r.secondary.kind]:'')+' · L'+r.start+'–'+r.end+' · '+r.signals.concat(r.witness.map(x=>x[0])).join(', ');}
 bar.setDiscovery=enabled=>{track.dataset.discovery=String(enabled);};bar.setDiscovery(discoveryVisible);
 bar.setFilter=keys=>{const set=new Set(keys||[]);for(const m of track.querySelectorAll('[data-layer]')){const layer=m.dataset.layer,r=layer==='role'?roles.find(x=>x.start===Number(m.dataset.start)&&x.end===Number(m.dataset.end)):null;const match=layer==='lexical'?set.has('lexical'):layer==='structure'?set.has('block:'+m.dataset.block):set.has('role:'+(r?.kind||m.dataset.role))||r?.secondary&&set.has('role:'+r.secondary.kind);m.dataset.dim=String(set.size>0&&!match);if(r){m.dataset.role=r.kind;if(set.has('role:'+r.secondary?.kind)&&!set.has('role:'+r.kind))m.dataset.role=r.secondary.kind;}}};
 const cursor=el('span',undefined,'timeline-cursor');cursor.hidden=true;track.append(cursor);
 let position=1;
 bar.setPosition=(line,visible=1)=>{position=Math.max(1,Math.min(n,line));cursor.hidden=false;cursor.style.left=(100*(position-1)/n)+'%';cursor.style.width=Math.min(100,Math.max(1,100*visible/n))+'%';};
 function choose(line){position=Math.max(1,Math.min(n,line));onJump({line:position,range:null});}
 bar.onclick=e=>{e.stopPropagation();const m=e.target.closest?.('[data-layer]');if(m&&track.contains(m)){const start=Number(m.dataset.start),end=Number(m.dataset.end);position=start;const r=regions.find(x=>x.start===start);onJump({line:start,range:[start,end],term:m.dataset.layer==='role'?ROLE_LABELS[m.dataset.role]:m.dataset.layer==='structure'?labels[m.dataset.block]:r?.clues[0]});return;}if(e.detail===0&&!e.clientX){choose(position);return;}const rect=track.getBoundingClientRect();if(rect.width)choose(1+Math.floor((e.clientX-rect.left)/rect.width*n));};
 bar.onkeydown=e=>{let line;if(e.key==='ArrowRight'||e.key==='ArrowLeft')line=position+(e.key==='ArrowRight'?1:-1)*Math.max(1,Math.round(n/12));else if(e.key==='Home')line=1;else if(e.key==='End')line=n;else return;e.preventDefault();e.stopPropagation();choose(line);};
 return bar;
}
  function selectTerm(kind,term){scanView=false;termFilter={kind,term};filter='';search.value='';renderNav();rows.scrollTop=0;say('Glossary · '+term+' · '+(kind==='path'?'path names':kind==='prefix'?'shared declaration prefix':'indexed source signatures'));}
  function scanCandidates(entries,scope,index,maxFiles=24,maxBytes=2000000){
 const prefix=scope?scope+'/':'',levels=new Map();let eligible=0;
 for(const e of entries){if(!isScannable(e)||!e.path.startsWith(prefix)||(index.get(e.path)?.sourceScanned&&index.get(e.path)?.structureVersion===indexVersion(e.path)))continue;eligible++;
  const parts=e.path.slice(prefix.length).split('/'),depth=parts.length-1,group=parts.slice(0,-1).join('/');
  if(!levels.has(depth))levels.set(depth,new Map());const groups=levels.get(depth);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(e);
 }
 const result=[];let bytes=0;
 const rank=e=>/\.(h|hpp|hxx|cuh|d\.ts)$/i.test(e.path)?1:0;
 outer:for(const depth of [...levels.keys()].sort((a,b)=>a-b)){
  const queues=[...levels.get(depth)].sort((a,b)=>a[0].localeCompare(b[0])).map(([,es])=>es.sort((a,b)=>rank(a)-rank(b)||Math.abs(a.size-30000)-Math.abs(b.size-30000)||a.path.localeCompare(b.path)));
  for(let round=0;;round++){let any=false;for(const q of queues){const e=q[round];if(!e)continue;any=true;if(bytes+e.size>maxBytes)continue;result.push(e);bytes+=e.size;if(result.length>=maxFiles)break outer;}if(!any)break;}
 }
 return {files:result,bytes,eligible};
}
  async function scanAtlas(){
 if(scanRun){scanRun.cancel=true;say('Stopping after active requests…');return;}
 if(!snapshot||busy)return;
 const snap=snapshot,scope=termFilter||filter?'':dir,selected=selectEntries(snap.entries,scope,roleFilter,extFilter,termFilter,filter,sourceIndex),plan=scanCandidates(roleFilter?selected:discoveryEntries(selected),scope,sourceIndex);
 scanView=false;renderNav();
 if(!plan.files.length){say('All eligible files in this scope have the current index.');return;}
 const run={cancel:false,paths:new Set(plan.files.map(e=>e.path)),active:new Set()};scanRun=run;
 const t=performance.now(),result={scope:scope||'/',planned:plan.files.length,eligible:plan.eligible,estimatedBytes:plan.bytes,done:0,failed:[],cacheHits:0,elapsedMs:0};
 scanSummary=result;say('Scanning '+result.scope+' · 0/'+result.planned+' · breadth first');renderNav();if(atlasMode)renderReader();
 let next=0;
 async function worker(){
  while(!run.cancel&&snapshot===snap&&next<plan.files.length){
   const e=plan.files[next++];run.active.add(e.path);if(snapshot===snap)renderNav();
   try{
    const {obj,source}=await loadBlob(snap,e);if(run.cancel||snapshot!==snap)return;
    if(source==='cache')result.cacheHits++;
    if(sourceIndex.get(e.path)?.structureVersion!==indexVersion(e.path)){sourceIndex.set(e.path,indexFile(e,obj.text));refEpoch++;}result.done++;
   }catch(err){result.failed.push({path:e.path,message:String(err?.message||err)});if(/HTTP (403|429)/.test(String(err?.message||err)))run.cancel=true;}
   run.active.delete(e.path);if(snapshot===snap){say('Scanning '+(result.done+result.failed.length)+'/'+result.planned+' · '+result.done+' indexed');renderNav();}
  }
 }
 try{await Promise.all([worker(),worker(),worker()]);}
 finally{result.elapsedMs=Math.round(performance.now()-t);result.cancelled=run.cancel;scanRun=null;log('atlas-scan',result);if(snapshot===snap){void persistIndex(snap);say('Scan '+(run.cancel?'stopped':'finished')+' · '+result.done+'/'+result.planned+' indexed · '+result.failed.length+' failed');renderNav();if(atlasMode)renderReader();}}
}
  function fileGlossary(ix,limit=18){
 if(ix.overview?.length)return ix.overview.slice(0,limit);
 const out=[],seen=new Set(),terms=ix.terms||[],byLabel=new Map(terms.map(t=>[t.label,t]));
 const add=t=>{if(!t?.label||seen.has(t.label))return;const q=t.label.split(' ');if(out.some(x=>{const w=x.label.split(' ');return q.every(p=>w.includes(p))&&w.length<=q.length+1||w.every(p=>q.includes(p))&&q.length<=w.length+1;}))return;seen.add(t.label);out.push(t);};
 const local=[];for(const r of ix.regions||[]){const cand=r.clues.map(raw=>({raw,label:conceptLabel(raw)})).filter(x=>usefulConcept(x.label));const t=cand.sort((a,b)=>Number(byLabel.has(b.label))-Number(byLabel.has(a.label))||b.label.split(' ').length-a.label.split(' ').length)[0];if(t){const line=r.clueLines?.[t.raw.toLowerCase()];local.push({...t,term:t.label,line:line||r.start,range:[r.start,r.end],exact:!!line});}}
 for(let i=0;i<Math.max(local.length,terms.length)&&out.length<limit;i++){add(terms[i]&&{...terms[i],exact:true});if(out.length<limit)add(local[i]);}
 return out.slice(0,limit).map(t=>({...t,label:t.raw,occurrences:[t.line]}));
}
  function renderAtlas(){
    title.textContent='Repository landscape';const pa=getPathAtlas(),doc=el('div',undefined,'content'),families=structuralFamilies(sourceIndex),familyMap=new Map(families.map(f=>[f.prefix,f]));
    const indexed=[...sourceIndex].filter(([p,x])=>x.sourceScanned),head=el('div',undefined,'atlas-head');
    head.append(el('strong','Landscape'),el('span',pa.totalFiles+' files · '+indexed.length+' indexed','small'));doc.append(head);
    if(scanSummary)doc.append(el('p','Last scan '+scanSummary.scope+' · '+scanSummary.done+'/'+scanSummary.planned+' indexed · '+scanSummary.failed.length+' failed','small'));
    if(families.length){
      doc.append(el('h3','Shared declaration prefixes'),el('p','Shared spelling across indexed files; not a dependency.','small'));
      const familyRow=el('div',undefined,'atlas-terms');for(const f of families.slice(0,24)){const b=button(f.prefix,()=>selectTerm('prefix',f.prefix),f.names.size+' distinct names across '+f.paths.size+' indexed files');b.dataset.family='true';b.append(el('sup',String(f.paths.size)));familyRow.append(b);}doc.append(familyRow);
    }
    const pathGroup=el('details');pathGroup.append(el('summary','Path glossary · '+pa.rows.length));const p=el('div',undefined,'atlas-terms');for(const x of pa.rows.slice(0,48))p.append(button(x.term+' · '+x.files,()=>selectTerm('path',x.term),x.examples.join('\n')));pathGroup.append(p);doc.append(pathGroup);
    doc.append(el('h3','Scanned files'));
    const entries=new Map(snapshot.entries.filter(e=>e.type==='blob').map(e=>[e.path,e]));
    function section(card,label,items,entry){
      if(!items.length)return;
      const title=el('div',label,'atlas-section-title');title.append(el('sup',String(items.length)));card.append(title);
      const terms=el('div',undefined,'atlas-terms'),limit=16;let expanded=false;
      function paint(){
        terms.replaceChildren();
        for(const u of (expanded?items:items.slice(0,limit))){
          const b=button(u.name,()=>openFile(entry,{line:u.start,range:[u.start,u.end],term:u.name}),u.detail+' · L'+u.start+(u.end!==u.start?'–'+u.end:''));
          const family=familyMap.get(structuralPrefix(u.name));
          if(family){b.dataset.family='true';b.title+=' · '+family.prefix+' prefix in '+family.paths.size+' indexed files';}
          terms.append(b);
        }
        if(items.length>limit){const more=button(expanded?'Show less':'+'+(items.length-limit)+' more',()=>{expanded=!expanded;paint();},'Expand or collapse declaration inventory');more.className='atlas-more';terms.append(more);}
      }
      paint();card.append(terms);
    }
    for(const [path,x] of indexed){
      const e=entries.get(path);if(!e)continue;
      const card=el('div',undefined,'atlas-card'),b=button(path,()=>openFile(e),path);b.className='atlas-file';card.append(b,timeline(x,jump=>openFile(e,jump),'wide'));
      const inv=structuralInventory(x);
      if(x.domain){
        const labels=domainLabels(x.domain)||{},items=(x.scopes||[]).filter(u=>u.name).map(u=>({...u,detail:u.label||u.kind||'Source declaration'}));
        for(const k of ['function','type','data','directive'])section(card,labels[k]||k,items.filter(u=>u.kind===k),e);
        if(!items.length)section(card,'Source witnesses',fileGlossary(x).map(t=>({name:t.label,start:t.line,end:t.line,detail:'Lexical witness'})),e);
      }else{
        section(card,'Functions',inv.filter(u=>u.kind==='function'),e);
        section(card,'Function declarations',inv.filter(u=>u.kind==='prototype'),e);
        section(card,'Types',inv.filter(u=>u.kind==='type'),e);
        section(card,'Global / file-scope data',inv.filter(u=>u.kind==='global'),e);
        if(x.fileDeclarations===undefined&&lexicalSource(path))card.append(el('div','Data inventory not yet indexed · open file or Scan to refresh','small'));
        if(!inv.length){
          const md=/\.(?:md|markdown)$/i.test(path);
          const fallback=fileGlossary(x).filter(t=>md||t.evidence==='subject'||t.kind==='comment');
          section(card,md?'Document headings':'Source notes',fallback.map(t=>({name:t.label,start:t.line,end:t.line,detail:md?'Heading':'Lexical witness'})),e);
          if(!fallback.length&&x.fileDeclarations!==undefined)card.append(el('div','No recognized declarations','small'));
        }
      }
      doc.append(card);
    }
    read.append(doc);
  }
  function lexicalSource(path){return /\.(?:[cm]?[jt]sx?|py|c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|rs|go|java|swift|m|mm|kt|cs)$/i.test(path||'');}
  function maskedSource(text,path){
  if(!lexicalSource(path))return null;
  const lines=text.split('\n'), code=[], python=/\.py$/i.test(path),swift=/\.swift$/i.test(path);
  // Cheap conservative lexical mask, not an AST. Preserve line identities.
  // Skip multiline comments/strings and quoted text; template interpolation
  // and unusual literal syntaxes may be missed rather than guessed.
  let state='',commentDepth=0;
  for(const line of lines){
    let out='';
    for(let i=0;i<line.length;i++){
      const c=line[i],n=line[i+1],tri=line.slice(i,i+3);
      if(state==='/*'){if(swift&&c==='/'&&n==='*'){commentDepth++;i++;}else if(c==='*'&&n==='/'){if(--commentDepth<=0)state='';i++;}continue;}
      if(state==='"""'||state==="'''"){if(tri===state){state='';i+=2;}continue;}
      if(state){if(c==='\\'){i++;continue;}if(c===state)state='';continue;}
      if(c==='/'&&n==='*'){state='/*';commentDepth=1;out+=' ';i++;continue;}
      if(c==='/'&&n==='/'&&!python||python&&c==='#')break;
      if((python||swift)&&(tri==='"""'||python&&tri==="'''")){state=tri;i+=2;out+=' ';continue;}
      if(c==='"'||c==="'"||c==='`'){state=c;out+=' ';continue;}
      out+=c;
    }
    if(state==="'"||state==='"')state='';
    code.push(out);
  }
  return {lines,code};
  }
  function sourceCandidate(text,path,masked=maskedSource(text,path)){
  if(!masked)return [];
  const {lines,code}=masked;
  const motifs=[
    ['Cache','lookup + update',/\b(?:cache(?:Get|Lookup|Read|Has)|\w*cache\w*\s*\.\s*(?:get|has|lookup))\s*\(/i,/\b(?:cache(?:Put|Set|Write|Evict|Delete|Invalidate)|\w*cache\w*\s*\.\s*(?:put|set|delete|evict|invalidate))\s*\(/i],
    ['Scheduling','queue + dispatch',/\b(?:enqueue\w*|dequeue\w*|\w*queue\w*\s*\.\s*(?:push|shift|pop|put|get))\s*\(/i,/\b(?:dispatch\w*|schedule\w*|preempt\w*|runNext\w*|dequeue\w*)\s*\(/i],
    ['Recovery','error handling + explicit retry/recovery',/\b(?:catch\s*[\({]|except\b|onerror\b)/i,/\b(?:retry\w*|recover\w*|backoff\w*|fallback\w*)\s*\(/i],
    ['Lifecycle','acquire + release',/\b(?:acquire\w*|allocate\w*|reserve\w*|register\w*)\s*\(/i,/\b(?:release\w*|deallocate\w*|unregister\w*|dispose\w*|free\w*)\s*\(/i],
    ['Synchronization','lock + coordination',/\b(?:lock\w*|mutex\w*|semaphore\w*|atomic\w*)\s*\(/i,/\b(?:wait\w*|signal\w*|unlock\w*|barrier\w*|notify\w*)\s*\(/i]
  ];
  return motifs.flatMap(([label,reason,a,b])=>{
    let lastA=-100,lastB=-100,best=null;
    for(let i=0;i<code.length;i++){
      if(a.test(code[i]))lastA=i;if(b.test(code[i]))lastB=i;
      const d=Math.abs(lastA-lastB);
      if(lastA>=0&&lastB>=0&&d<=20&&lastA!==lastB&&(!best||d<best.d))best={a:lastA,b:lastB,d};
    }
    return best?[{label,reason,lines:[best.a+1,best.b+1],witness:[lines[best.a].trim().slice(0,180),lines[best.b].trim().slice(0,180)]}]:[];
  });
}
  function contextFlags(masked){
  const out=[],stack=[];let importDepth=0,braceDepth=0,rustTestDepth=null,rustTestPending=false;
  for(const line of masked.code){
    const t=line.trim(),d=t.match(/^#\s*(if|ifdef|ifndef|elif|else|endif)\b(.*)/);
    if(d){const [,op,arg]=d;if(op==='endif')stack.pop();else if(op==='else'||op==='elif'){if(stack.length)stack[stack.length-1]=op==='elif'&&/\b(?:[A-Z0-9_]+_TEST(?:ING)?|UNIT_TESTS?)\b/.test(arg)&&!arg.includes('!');}else stack.push(op!=='ifndef'&&/\b(?:[A-Z0-9_]+_TEST(?:ING)?|UNIT_TESTS?)\b/.test(arg)&&!arg.includes('!'));}
    const imported=importDepth>0||/^(?:import\b|from\s+\S+\s+import\b|use\s+[\w:{]|#\s*include\b|package\s+\w|using\s+namespace\b)/.test(t);
    if(imported)importDepth=Math.max(0,importDepth+(t.match(/[({]/g)||[]).length-(t.match(/[)}]/g)||[]).length);
    const declaration=/^(?:(?:export|public|private|protected|static|readonly|declare|pub|async)\s+)*(?:interface|type|typedef|struct|enum|class|namespace)\b/.test(t)||/^[\w$]+\??:\s*[\w<>{[(]/.test(t)||/^(?:[\w:<>*]+\s+){1,5}[\w$]+\s*(?:;|=\s*(?:null(?:ptr)?|undefined|false|true|0|\{\})\s*;)/.test(t);
    const operation=!imported&&!d&&!declaration&&(/\b(?:if|else|for|while|switch|match|return|throw|await|yield|goto|break|continue)\b/.test(t)||/(?:[A-Za-z_$][\w$]*(?:::\w+|\.\w+|->\w+)*\s*\(|[+\-*/%&|^]=|[=!<>]=|(?:<<|>>)|\+\+|--)/.test(t));
    if(/^#\s*\[\s*(?:cfg\s*\(\s*test\s*\)|test)\s*\]/.test(t))rustTestPending=true;
    const braces=(t.match(/\{/g)||[]).length-(t.match(/\}/g)||[]).length;
    const rustTest=rustTestPending||rustTestDepth!==null;
    if(rustTestPending&&t.includes('{')){rustTestDepth=braceDepth;rustTestPending=false;}
    out.push({test:stack.some(Boolean)||rustTest,scaffold:!!(imported||d||declaration),operation});
    braceDepth+=braces;if(rustTestDepth!==null&&braceDepth<=rustTestDepth)rustTestDepth=null;
  }return out;
}
  function vocabularyRegions(masked){
  if(!masked)return [];
  const {code}=masked, width=24, flags=contextFlags(masked);
  const noise=new Set("function return const let var class this super new throw catch try finally typeof instanceof undefined null true false async await import export default from static public private protected extends implements interface void string number boolean object Array Object String Number Math Promise Map Set if else for while switch case break continue def self None True False elif except pass lambda with yield assert print range len int float str bool list dict tuple set get set has add value values data item items result results index length name type key keys text element node options props state event error message source target".toLowerCase().split(" "));
  const rows=[],df=new Map();
  for(let i=0;i<code.length;i+=width){
    const terms=new Map();let tokens=0,active=0;
    for(const line of code.slice(i,i+width)){
      if(!line.trim())continue;active++;
      for(const m of line.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)){
        const raw=m[0],n=raw.toLowerCase();tokens++;
        if(n.length<4||n.length>64||noise.has(n)||n.startsWith("__")||/^[A-Z0-9_]{12,}$/.test(raw)||!/[aeiouy]/.test(n))continue;
        const parts=raw.replace(/([a-z0-9])([A-Z])/g,"$1 $2").split(/[\s_$]+/).filter(Boolean);
        if(parts.every(p=>noise.has(p.toLowerCase())))continue;
        const existing=terms.get(n);
        if(existing)existing.count++;else terms.set(n,{raw,count:1});
      }
    }
    for(const n of terms.keys())df.set(n,(df.get(n)||0)+1);
    rows.push({start:i+1,end:Math.min(i+width,code.length),active,tokens,terms});
  }
  const eligible=rows.filter(r=>r.tokens>=20&&r.active>=4&&r.terms.size>=6);
  if(eligible.length<2)return [];
  const n=rows.length;
  for(const r of eligible){
    const weight=k=>Math.log((n+1)/((df.get(k)||1)+1))+0.5;
    const terms=[...r.terms].sort((a,b)=>weight(b[0])-weight(a[0])||b[1].raw.length-a[1].raw.length);
    const rarity=terms.reduce((v,[k])=>v+weight(k),0)/terms.length;
    const density=r.terms.size/r.tokens;
    // Unique terms matter more than repetition; shrink small samples.
    const shapes=new Map();let statements=0;
    for(const line of code.slice(r.start-1,r.end)){
      const t=line.trim();if(!t||/^[{}();,]+$/.test(t))continue;
      const shape=t.replace(/[A-Za-z_$][A-Za-z0-9_$]*/g,'i').replace(/\b\d+(?:\.\d+)?\b/g,'n').replace(/\s+/g,'');
      shapes.set(shape,(shapes.get(shape)||0)+1);statements++;
    }
    const repeated=statements?Math.max(...shapes.values())/statements:0;
    const structuralDiversity=statements?shapes.size/statements:0;
    r.score=rarity*density*Math.min(1,r.terms.size/14)*Math.min(1,r.tokens/45)*(0.25+0.75*structuralDiversity)*(1-0.55*repeated);
    const context=flags.slice(r.start-1,r.end).filter((_,i)=>code[r.start-1+i].trim());
    const frac=k=>context.filter(x=>x[k]).length/Math.max(1,context.length);
    r.score*= (1-0.72*frac('test'))*(1-0.65*frac('scaffold'))*(0.5+0.5*Math.min(1,frac('operation')*2));
    r.context=frac('test')>.5?'test':frac('scaffold')>.5?'declaration/import':'implementation candidate';
    r.repeatedShape=+repeated.toFixed(3);
    r.density=+density.toFixed(3);r.rarity=+rarity.toFixed(3);
    r.clues=terms.slice(0,5).map(x=>x[1].raw);
  }
  const ranked=eligible.sort((a,b)=>b.score-a.score||a.start-b.start);
  const selected=[],limit=Math.min(6,Math.max(1,Math.ceil(eligible.length/4)));
  while(ranked.length&&selected.length<limit){
    let best=0,bestScore=-1;
    for(let i=0;i<ranked.length;i++){
      const r=ranked[i],overlap=selected.reduce((max,x)=>{let shared=0;for(const k of r.terms.keys())if(x.terms.has(k))shared++;return Math.max(max,shared/Math.max(1,Math.min(r.terms.size,x.terms.size)));},0);
      const near=selected.some(x=>Math.abs(x.start-r.start)<=width);
      const score=r.score*(1-0.35*overlap)*(near?0.8:1);
      if(score>bestScore){bestScore=score;best=i;}
    }
    selected.push(ranked.splice(best,1)[0]);
  }
  return selected.map((r,i)=>({start:r.start,end:r.end,rank:i+1,score:+r.score.toFixed(3),density:r.density,rarity:r.rarity,repeatedShape:r.repeatedShape,context:r.context,clues:r.clues}));
}
  function relatedPaths(entry,text){
    const parent=entry.path.split('/').slice(0,-1), candidates=new Map(),paths=new Set(snapshot.entries.filter(x=>x.type==='blob').map(x=>x.path));
    function add(spec,line){if(!spec||/^(?:https?:|#|\/)/i.test(spec))return;let parts=spec.startsWith('.')?parent.slice():[];for(const p of spec.split('/')){if(p==='.'||!p)continue;if(p==='..'){if(!parts.length)return;parts.pop();}else parts.push(p);}let p=parts.join('/');for(const q of [p,p+'.py',p+'.js',p+'.ts',p+'.tsx',p+'/__init__.py',p+'/index.js',p+'/index.ts'])if(paths.has(q)&&q!==entry.path&&!candidates.has(q)){candidates.set(q,line);break;}}
    const lines=text.split('\n');for(let i=0;i<lines.length&&candidates.size<20;i++){const l=lines[i];const inc=l.match(/^\s*#\s*(?:import|include)\s*"([^"]+)"/);if(inc){add('./'+inc[1],i+1);if(![...candidates.values()].includes(i+1)){const matches=[...paths].filter(p=>p.endsWith('/'+inc[1])||p===inc[1]);if(matches.length===1&&matches[0]!==entry.path)candidates.set(matches[0],i+1);}}for(const m of l.matchAll(/(?:from\s+|import\s*|require\s*\(\s*)["']([^"']+)["']/g))if(m[1].startsWith('.'))add(m[1],i+1);const py=l.match(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/);if(py){const p=py[1]||py[2];if(!p.startsWith('.'))add(p.replace(/\./g,'/'),i+1);else{const leading=p.match(/^\.+/)[0].length;add('./'+'../'.repeat(leading-1)+p.slice(leading).replace(/\./g,'/'),i+1);}}
      if(/\.md$/i.test(entry.path))for(const m of l.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g))add('./'+m[1],i+1);
    }return [...candidates].map(([path,line])=>({path,line}));
  }
  async function openFile(entry,jump=null){
    if(!snapshot)return;const s=snapshot,g=generation,f=++fileGeneration,t=performance.now();current={entry,text:null,loading:true};atlasMode=false;raw=false;renderNav();renderReader();
    if(entry.size!==null&&entry.size>FILE_LIMIT){current={entry,error:'File exceeds '+FILE_LIMIT+' bytes. Open native GitHub.'};renderReader();return;}
    if(entry.mode==='120000'){current={entry,error:'Symlink; use native GitHub to inspect its target.'};renderReader();return;}
    try{const {obj,source}=await loadBlob(s,entry);
      if(g!==generation||f!==fileGeneration||snapshot?.commit!==s.commit)return;
      const previous=sourceIndex.get(entry.path);const ix=previous?.structureVersion===indexVersion(entry.path)?previous:indexFile(entry,obj.text);if(ix!==previous){sourceIndex.set(entry.path,ix);refEpoch++;if(ix.sourceScanned)void persistIndex(s);}
      if(jump?.nativeReference){const line=nativeReferenceLine(obj.text,jump.term,jump.nativeReference);log('native-ref-jump',{path:entry.path,term:jump.term,verifiedLine:line});jump=line?{line,term:jump.term}:null;}
      const {mechanisms,links,regions}=ix;
      current={entry,text:obj.text,...ix,source,jump};if(jump&&/\.(md|markdown)$/i.test(entry.path))raw=true;if(jump){const line=Math.max(1,Math.min(ix.lines,jump.line||1));current.activeRegion={start:jump.range?.[0]||Math.max(1,line-8),end:jump.range?.[1]||Math.min(ix.lines,line+15)};}renderReader();renderNav();
      log('file-open',{path:entry.path,source,elapsedMs:Math.round(performance.now()-t),characters:obj.text.length,candidates:mechanisms.length,links:links.length,vocabularyRegions:regions.length});
    }catch(e){if(g===generation&&f===fileGeneration){current={entry,error:String(e.message||e)};renderReader();log('file-error',{path:entry.path,message:current.error});}}
  }
  function githubURL(path=''){return 'https://github.com/'+pathURL(snapshot.repo)+(path?'/blob/'+snapshot.commit+'/'+pathURL(path):'/tree/'+snapshot.commit);}
  function inline(parent,s,base=null){
    let end=0;for(const m of s.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g)){
      parent.append(document.createTextNode(s.slice(end,m.index)));
      if(m[3]!==undefined)parent.append(el('code',m[3]));
      else if(m[4]!==undefined)parent.append(el('strong',m[4]));
      else{let url;try{url=new URL(m[2],base||githubURL(current?.entry.path||''));}catch{}if(url&&['http:','https:'].includes(url.protocol)){const a=el('a',m[1]);a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.onclick=e=>{if(url.origin!=='https://github.com'||!snapshot)return;const prefix='/' + snapshot.repo+'/blob/'+snapshot.commit+'/';if(!url.pathname.startsWith(prefix))return;let p;try{p=decodeURIComponent(url.pathname.slice(prefix.length));}catch{return;}const x=snapshot.entries.find(x=>x.path===p&&x.type==='blob');if(x){e.preventDefault();openFile(x);}};parent.append(a);}else parent.append(document.createTextNode(m[1]));}
      end=m.index+m[0].length;
    }parent.append(document.createTextNode(s.slice(end)));
  }
  // Shared lightweight, DOM-only Markdown renderer. Raw HTML remains text.
  function markdown(text,base=null){
    const doc=el('div',undefined,'content'),lines=text.split(/\r?\n/);let fence=null,buf=[],list=null,listKind='';
    const rich=(node,value)=>inline(node,value,base);
    const cells=line=>{
      const t=line.trim().replace(/^\|/,'').replace(/\|$/,'');const out=[];let cell='',ticks=0;
      for(let i=0;i<t.length;i++){const c=t[i];if(c==='\\'&&t[i+1]==='|'){cell+='|';i++;continue;}if(c==='\x60'){let j=i;while(t[j]==='\x60')j++;const n=j-i;if(!ticks)ticks=n;else if(ticks===n)ticks=0;cell+=t.slice(i,j);i=j-1;continue;}if(c==='|'&&!ticks){out.push(cell.trim());cell='';}else cell+=c;}out.push(cell.trim());return out;
    };
    const separator=l=>l.includes('|')&&cells(l).every(v=>/^:?-{3,}:?$/.test(v));
    for(let i=0;i<lines.length;i++){
      const l=lines[i];
      if(fence!==null){if(new RegExp('^\\s*'+fence[0]+'{'+fence.length+',}\\s*$').test(l)){doc.append(el('pre',buf.join('\n')));fence=null;buf=[];}else buf.push(l);continue;}
      const f=l.match(/^\s*(\x60{3,}|~{3,})/);if(f){fence=f[1];list=null;continue;}
      if(l.includes('|')&&i+1<lines.length&&separator(lines[i+1])){
        const headers=cells(l),align=cells(lines[i+1]);if(headers.length===align.length){
          const wrap=el('div',undefined,'md-table'),table=el('table'),head=el('thead'),row=el('tr'),body=el('tbody');
          const add=(tr,tag,values)=>{for(let j=0;j<headers.length;j++){const cell=el(tag);rich(cell,values[j]||'');cell.style.textAlign=align[j].endsWith(':')?(align[j].startsWith(':')?'center':'right'):'left';tr.append(cell);}};
          add(row,'th',headers);head.append(row);table.append(head,body);i++;
          while(i+1<lines.length&&lines[i+1].trim()&&lines[i+1].includes('|')){const tr=el('tr');add(tr,'td',cells(lines[++i]));body.append(tr);}
          wrap.append(table);doc.append(wrap);list=null;continue;
        }
      }
      const h=l.match(/^(#{1,6})\s+(.+)$/);if(h){const x=el('h'+Math.min(h[1].length,4));rich(x,h[2]);doc.append(x);list=null;continue;}
      const item=l.match(/^\s*(?:([-*+])|(\d+)[.)])\s+(.+)$/);
      if(item){const kind=item[2]?'ol':'ul';if(!list||listKind!==kind){list=el(kind);listKind=kind;if(item[2])list.start=Number(item[2]);doc.append(list);}const li=el('li');rich(li,item[3]);list.append(li);continue;}
      list=null;if(!l.trim())continue;
      if(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(l)){doc.append(el('hr'));continue;}
      if(/^\s*>/.test(l)){const q=el('blockquote');rich(q,l.replace(/^\s*>\s?/,''));doc.append(q);continue;}
      const p=el('p');rich(p,l);doc.append(p);
    }if(fence!==null)doc.append(el('pre',buf.join('\n')));return doc;
  }
  function glossaryMarks(parent,lines,a,b,glossary){
 const hits=new Map();
 for(const t of glossary)for(const line of t.occurrences||[t.line]){if(line<=a||line>b)continue;let x=hits.get(line);if(!x)hits.set(line,x=[]);x.push(t);}
 let buf='';const flush=()=>{if(buf){parent.append(document.createTextNode(buf));buf='';}};
 for(let i=a;i<b;i++){
  const line=lines[i],terms=hits.get(i+1)||[],ranges=[];
  for(const t of terms){const raw=t.kind==='comment'?t.label:t.raw;if(!raw)continue;let j=0;while((j=line.indexOf(raw,j))!==-1){const end=j+raw.length,word=c=>/[A-Za-z0-9_$]/.test(c||'');if(t.kind==='comment'||t.kind==='heading'||t.kind==='key'||(!word(line[j-1])&&!word(line[end])))ranges.push({start:j,end,t});j=end;}}
  ranges.sort((x,y)=>x.start-y.start||y.end-x.end);let at=0;
  for(const r of ranges){if(r.start<at)continue;buf+=line.slice(at,r.start);flush();const mark=el('span',line.slice(r.start,r.end),'source-term');mark.title=r.t.label;parent.append(mark);at=r.end;}
  buf+=line.slice(at)+(i<b-1?'\n':line===''?'\u200b':'');
 }flush();
}
  // Shared by legend counts and filter navigation: touching or overlapping
  // intervals form one contiguous source block, independent of rendering.
  function contiguousRanges(ranges){
    const sorted=ranges.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),merged=[];
    for(const r of sorted){const last=merged.at(-1);if(last&&r[0]<=last[1]+1)last[1]=Math.max(last[1],r[1]);else merged.push(r.slice());}
    return merged;
  }
  function focusRanges(f,keys){
 const selected=new Set(keys||[]),ranges=[];
 if(selected.has('lexical'))for(const r of f.regions||[])ranges.push([r.start,r.end]);
 for(const r of f.blocks||[])if(selected.has('block:'+r.kind))ranges.push([r.start,r.end]);
 for(const r of f.roles||[])if(selected.has('role:'+r.kind)||r.secondary&&selected.has('role:'+r.secondary.kind))ranges.push([r.start,r.end]);
 return contiguousRanges(ranges);
}
  // Conditional directive families are one investigation unit, even when
  // branch bodies are far apart. Nested conditions retain their own identity;
  // a header guard must not swallow every define/import inside the header.
  function directiveGroups(f){
    const ranges=focusRanges(f,['block:directive']),path=f.entry?.path||'';
    if(!/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm|swift)$/i.test(path))return ranges.map(r=>({start:r[0],end:r[1],parts:[r]}));
    const lines=f.text.split('\n'),stack=[],groups=[],ordinary=[];
    const group=parts=>({start:parts[0][0],end:parts.at(-1)[1],parts});
    for(const [a,b] of ranges){
      for(let i=a;i<=b;i++){
        const start=i,op=lines[i-1]?.match(/^\s*#\s*(if|ifdef|ifndef|elif|elseif|elifdef|elifndef|else|endif)\b/)?.[1];
        while(i<b&&/\\\s*$/.test(lines[i-1]||''))i++;
        const part=[start,i];
        if(/^(?:if|ifdef|ifndef)$/.test(op||'')){stack.push([part]);continue;}
        if(/^(?:elif|elseif|elifdef|elifndef|else|endif)$/.test(op||'')&&stack.length){
          stack.at(-1).push(part);if(op==='endif')groups.push(group(stack.pop()));continue;
        }
        ordinary.push(part);
      }
    }
    // A malformed/unclosed family is not a proven logical unit.
    for(const parts of stack)ordinary.push(...parts);
    for(const r of contiguousRanges(ordinary))groups.push(group([r]));
    return groups.sort((a,b)=>a.start-b.start||a.end-b.end);
  }
  function directiveStep(groups,anchor,direction){
    if(!groups.length)return null;
    const inside=groups.findIndex(g=>g.parts.some(([a,b])=>anchor>=a&&anchor<=b));
    if(inside>=0)return groups[(inside+direction+groups.length)%groups.length];
    return direction>0?(groups.find(g=>g.start>anchor)||groups[0]):([...groups].reverse().find(g=>g.start<anchor)||groups.at(-1));
  }
  function configurationSymbols(f,groups=directiveGroups(f)){
    if(!/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm)$/i.test(f.entry?.path||''))return [];
    const lines=f.text.split('\n'),map=new Map();
    for(const g of groups){
      const symbols=new Set();
      for(const [a,b] of g.parts){
        const head=lines[a-1]?.match(/^\s*#\s*(?:if|ifdef|ifndef|elif|elifdef|elifndef)\b(.*)/);
        if(!head)continue;
        const condition=[head[1],...lines.slice(a,b)].join(' ').replace(/\/\*.*?\*\//g,' ').replace(/\/\/.*$/,' ').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,' ').replace(/\b(?:0[xX][0-9a-fA-F]+|\d+)[uUlL]*\b/g,' ');
        for(const m of condition.matchAll(/\b[A-Za-z_]\w*\b/g))if(!/^(?:defined|true|false|and|or|not)$/.test(m[0]))symbols.add(m[0]);
      }
      for(const name of symbols){let row=map.get(name);if(!row)map.set(name,row={name,groups:[]});row.groups.push(g);}
    }
    return [...map.values()].sort((a,b)=>b.groups.length-a.groups.length||a.name.localeCompare(b.name));
  }
  // A file-wide index of the currently selected structural category.
  // Rank default scope landmarks by witnessed calls and source span, not rare nouns.
  function sourceIndexRows(f,keys,functions,containers,symbols,logicalDirectives){
    const roles=f.roles||[],selected=new Set(keys),out=[],seen=new Set(),roleByStart=new Map(roles.map(r=>[r.start,r])),uses=new Map();
    for(const u of functions)for(const [raw] of u.refs||[]){const name=raw.split(/\.|->|::/).at(-1);if(name===u.name)continue;if(!uses.has(name))uses.set(name,new Set());uses.get(name).add(u.start);}
    function add(row){const id=row.kind+'|'+row.start+'|'+row.name;if(!seen.has(id)){seen.add(id);out.push(row);}}
    function scope(u,kind='function'){
      const role=roleByStart.get(u.start),up=uses.get(u.name)?.size||0,down=u.refs?.length||0,span=u.end-u.start+1;
      const label=role?[role.kind,role.secondary?.kind].filter(Boolean).map(k=>ROLE_LABELS[k]||k).join(' / '):u.declaration||u.label||'';
      return {kind,name:u.name,start:u.start,end:u.end,detail:[label,span+' lines',down?down+' call names':'',up?up+' local caller-name matches':''].filter(Boolean).join(' · '),score:Math.log1p(span)+1.5*Math.log1p(down)+1.3*Math.log1p(up),role:role?.kind,terms:(u.refs||[]).map(x=>x[0]).join(' ')};
    }
    if(!selected.size){for(const u of functions)add(scope(u));for(const u of containers)add(scope(u,'type'));return out.sort((a,b)=>b.score-a.score||a.start-b.start);}
    if(selected.has('block:directive')){
      for(const t of symbols)add({kind:'config',name:t.name,start:t.groups[0].start,end:t.groups[0].parts[0][1],count:t.groups.length,detail:t.groups.length+' conditional families',groups:t.groups});
      // Include ordinary imports/defines and other nonconditional directives in the full index.
      for(const g of logicalDirectives){
        if(symbols.some(t=>t.groups.includes(g)))continue;
        const head=f.text.split('\n')[g.start-1]?.trim()||'Directive';
        add({kind:'directive',name:head.slice(0,110),start:g.start,end:g.parts[0][1],detail:g.parts.length+' directive spans'});
      }
    }
    for(const u of functions){
      const r=roleByStart.get(u.start);
      if(selected.has('block:function')||r&&(selected.has('role:'+r.kind)||r.secondary&&selected.has('role:'+r.secondary.kind)))add(scope(u));
    }
    if(selected.has('block:type'))for(const u of containers)add(scope(u,'type'));
    const sourceLines=f.text.split('\n');
    for(const b of f.blocks||[]){
      if(!selected.has('block:'+b.kind)||b.kind==='directive'||b.kind==='function'&&functions.length||b.kind==='type'&&containers.length)continue;
      const raw=sourceLines[b.start-1]?.trim()||b.kind;
      add({kind:b.kind,name:raw.slice(0,110),start:b.start,end:b.end,detail:(b.end-b.start+1)+' lines'});
    }
    return out.sort((a,b)=>Number(b.kind==='config')-Number(a.kind==='config')||(a.kind==='config'&&b.kind==='config'?b.count-a.count||a.name.localeCompare(b.name):a.start-b.start));
  }
  // Source containment projection, not a control-flow graph or runtime trace.
