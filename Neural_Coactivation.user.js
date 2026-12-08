// ==UserScript==
// @name         FKEN Neural Coactivation
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.6
// @description  Contextual, ambient and exploratory knowledge activation.
// @match        https://*/*
// @run-at       document-idle
// @inject-into  content
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.xmlHttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// @connect      api.github.com
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Neural_Coactivation.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Neural_Coactivation.user.js
// @noframes
// ==/UserScript==
(function(){'use strict';
const makeEngine=function engine(){
 const stop=new Set('a an and are as at be been by can for from has have if in into is it its may of on or that the their these this those to was were which with not also one two such use used using called known other more all some any both each same first new given find what how when where why who we you they then than through between many most article page edit search home references contents read navigation section information example'.split(' '));
 const tokens=s=>String(s||'').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 const norm=s=>tokens(s).join(' '), bag=s=>new Set(tokens(s).filter(w=>w.length>2&&!stop.has(w)));
 const pretty=s=>String(s||'').replace(/\.json$/,'').replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2');
 const url=(repo,p)=>'https://github.com/JadanPoll/'+repo+'/blob/main/'+p.split('/').map(encodeURIComponent).join('/');
 const qualified=r=>r.domain+'.'+r.label.replace(/\s+/g,'_');
 function glossary(repo,p,data){
  const domain=repo==='FKEN.Ecosystem'?p.split('/').pop().replace('.glossary.json',''):p.split('/')[1].split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join('.');
  const base={kind:'Glossary',domain,url:url(repo,p),repo,path:p};
  if(Array.isArray(data)){
   let out=[];for(const group of data){const labels=(Array.isArray(group)?group:[group]).filter(x=>typeof x==='string'&&x.trim());
    for(const label of labels)out.push({...base,id:repo+':'+p+':'+norm(label),label,aliases:[],related:labels.filter(x=>x!==label).map(x=>repo+':'+p+':'+norm(x)),context:labels.filter(x=>x!==label).join(' ')});
   }return out;
  }
  return (data.terms||[]).filter(t=>t.id&&t.label).map(t=>({...base,id:repo+':'+t.id,label:t.label,aliases:(t.aliases||[]).filter(a=>typeof a==='string'),related:(t.related_ids||[]).map(id=>repo+':'+(data.redirects?.[id]||id)),context:t.category||'',termId:t.id}));
 }
 function pathRecord(repo,p,kind){
  const file=p.split('/').pop().replace(/\.json$/,''), parts=file.split('.');
  const domain=kind==='Equations'?pretty(p.split('/').slice(1,-1).join('.')):parts.length>1?parts.shift():pretty(p.split('/')[1]);
  return {id:repo+':'+p,kind,label:pretty(parts.join('.')||file),domain,context:pretty(p.replace(/\//g,' ')),aliases:[],related:[],url:url(repo,p),repo,path:p};
 }
 function questions(repo,p,data,byId){
  const domain=p.split('/').slice(1,-1).join('.').replace(/-/g,'.');
  return [...(data.nodes||[]),...(data.question_nodes||[]),...(data.fieldwork_nodes||[])].filter(n=>n.id&&typeof n.question==='string').map(n=>{
   const ids=(n.term_ids||[]).map(id=>repo+':'+id);
   return {id:repo+':'+n.id,kind:'Questions',label:n.question,domain,context:ids.map(id=>byId.get(id)?.label||'').join(' '),aliases:[],related:[],termIds:ids,repo,path:p,url:url(repo,p)};
  });
 }
 function build(records){
  const byId=new Map(),phrases=new Map(),inverted=new Map(),domains=new Map(),df=new Map();
  for(const r of records)if(r.label&&!byId.has(r.id))byId.set(r.id,r);
  for(const r of byId.values()){
   r.words=bag([r.label,r.domain,r.context,...(r.aliases||[])].join(' '));
   if(r.kind==='Glossary'){
    if(!domains.has(r.domain))domains.set(r.domain,new Set());for(const w of r.words)domains.get(r.domain).add(w);
    for(const a of new Set([r.label,...(r.aliases||[])])){const key=norm(a);if(key.length<2||stop.has(key)||tokens(key).length>10)continue;if(!phrases.has(key))phrases.set(key,[]);phrases.get(key).push({id:r.id,alias:a});}
   }
   for(const w of r.words){if(!inverted.has(w))inverted.set(w,[]);inverted.get(w).push(r.id);}
  }
  for(const ws of domains.values())for(const w of ws)df.set(w,(df.get(w)||0)+1);
  return {byId,phrases,inverted,domains,df};
 }
 function rank(idx,ctx,favorites={},explore=false){
  const local=bag(ctx.local), heading=bag(ctx.heading), broad=bag(ctx.broad), all=new Set([...local,...heading,...broad]);
  const weight=w=>Math.log(1+(idx.domains.size+1)/(1+(idx.df.get(w)||0)));
  const direct=new Map(), candidates=new Set(), support=new Map(), explicit=new Map();
  for(const w of all)for(const id of idx.inverted.get(w)||[])candidates.add(id);
  function scan(text,zone){
   const ws=tokens(text);
   for(let i=0;i<ws.length;i++)for(let n=1;n<=Math.min(10,ws.length-i);n++){
    let key=ws.slice(i,i+n).join(' '), ms=idx.phrases.get(key);
    if(!ms&&key.length>4&&key.endsWith('s'))ms=idx.phrases.get(key.slice(0,-1));
    if(!ms)continue;
    for(const m of ms){const strength=(zone===2?6:2)+Math.min(5,n*1.5),old=direct.get(m.id);
     if(!old||strength>old.strength)direct.set(m.id,{...m,zone,strength,n,key:norm(m.alias)});candidates.add(m.id);}
   }
  }
  scan(ctx.local,2);scan(ctx.heading,2);scan(ctx.broad,1);
  for(const [id,h] of direct){const r=idx.byId.get(id),amb=new Set((idx.phrases.get(h.key)||[]).map(m=>idx.byId.get(m.id).domain)).size>1;
   if(!amb) support.set(r.domain,(support.get(r.domain)||0)+(h.n>1?1.8:.65)*(h.zone===2?1:.25));
  }
  const domainScores=new Map();
  for(const [d,ws] of idx.domains){let s=0;for(const w of all)if(ws.has(w))s+=weight(w)*(local.has(w)?1:heading.has(w)?.9:.22);
   domainScores.set(d,s/Math.sqrt(Math.max(12,ws.size))+(support.get(d)||0)*.9);
  }
  const ds=[...domainScores].sort((a,b)=>b[1]-a[1]), top=ds[0]?.[1]||0;
  function overlap(r,excluded=new Set()){let score=0,matched=[];for(const w of r.words)if(all.has(w)&&!excluded.has(w)){score+=weight(w)*(local.has(w)?1:heading.has(w)?.9:.25);matched.push(w);}return {score,matched};}
  const hits=[],related=[],other=[],ambiguous=[];
  const favorite=r=>favorites[r.id]?2:0;
  for(const [id,h] of direct){
   const r=idx.byId.get(id),o=overlap(r,bag(h.alias)),d=domainScores.get(r.domain)||0;
   const amb=new Set((idx.phrases.get(h.key)||[]).map(m=>idx.byId.get(m.id).domain)).size>1;
   const independent=o.matched.filter(w=>local.has(w)||heading.has(w)).length;
   const domainEvidence=d>0&&d>=top*.5&&(support.get(r.domain)||0)>=1.5;
   const weak=(amb||h.key.length<4)&&!independent&&!domainEvidence;
   const entry={...r,score:h.strength+Math.min(8,o.score)+Math.min(5,d)+favorite(r),evidence:h.zone===2?'Visible phrase':'Page phrase',matched:h.alias,contextHits:o.matched,weak};
   if(weak){ambiguous.push(entry);continue;}hits.push(entry);
   if(h.zone===2)for(const rid of r.related||[])explicit.set(rid,Math.max(explicit.get(rid)||0,entry.score*.42));
  }
  for(const id of explicit.keys())candidates.add(id);
  const hitIds=new Set(hits.map(r=>r.id));
  for(const id of candidates){
   if(direct.has(id))continue;const r=idx.byId.get(id);if(!r)continue;
   const o=overlap(r),rel=explicit.get(id)||0,d=domainScores.get(r.domain)||0, lw=[...bag(r.label)],labelHits=lw.filter(w=>all.has(w)),labelLocal=labelHits.filter(w=>local.has(w)||heading.has(w)).length;
   const linked=(r.termIds||[]).filter(t=>hitIds.has(t)).length;
   if(r.kind==='Glossary'){
    if(!rel&&(o.matched.length<2||!labelLocal))continue;
    related.push({...r,score:rel+Math.min(8,o.score)+Math.min(3,d)+favorite(r)+(explore&&r.domain!==ds[0]?.[0]?2:0),evidence:rel?'Stored relation':'Word overlap',contextHits:o.matched});
   }else{
    if(!linked&&!labelLocal&&!(o.matched.length>=2&&d))continue;
    if(!linked&&!labelHits.length&&o.matched.length<2)continue;
    other.push({...r,score:Math.min(12,o.score)+labelLocal*2+Math.min(3,d)+Math.min(8,linked*3)+favorite(r),evidence:linked?'Linked glossary concept':'Word overlap',contextHits:o.matched});
   }
  }
  const sort=(a,b)=>b.score-a.score||a.label.localeCompare(b.label)||a.domain.localeCompare(b.domain);
  return {direct:hits.sort(sort),related:related.sort(sort),ambiguous:ambiguous.sort(sort),other:other.sort(sort),domains:ds.filter(x=>x[1]>0).slice(0,5)};
 }
 return {tokens,norm,bag,pretty,url,qualified,glossary,pathRecord,questions,build,rank};
};
const E=makeEngine();
if(typeof module==='object'&&module.exports){module.exports=E;return;}
(function app(E){
 'use strict';
 const V='0.1.6',OWNER='JadanPoll',HOME='Frontier.Intelligence_OS',RAW='https://raw.githubusercontent.com/'+OWNER+'/',KEY='fken.coactivation.v1.',TTL=86400000;
 if(window.top!==window||document.getElementById('fken-coactivation'))return;
 const get=async(k,d)=>{if(typeof GM!=='undefined'&&GM.getValue)return GM.getValue(KEY+k,d);if(typeof GM_getValue==='function')return GM_getValue(KEY+k,d);throw Error('GM storage unavailable');};
 const set=async(k,v)=>{if(typeof GM!=='undefined'&&GM.setValue)return GM.setValue(KEY+k,v);if(typeof GM_setValue==='function')return GM_setValue(KEY+k,v);throw Error('GM storage unavailable');};
 let storageError='',network=0,cacheHits=0,errors=[],counts={},manifest=null,records=[],index=null,result=null,ctx=null,loading=false,ready=false,opened=false,mode='Contextual',tab='Glossary',signature='',timer=null,ambientTimer=null,ambientAt=0,detail=null,detailEpoch=0,draftOpen=false,questionLoaded=new Set(),questionBusy=false;
 let personal={favorites:{},notes:{},captures:{}};
 let inlineAnchor=null,inlineHost=null,renderedIds=new Set(),otherSensesOpen=false;
 const safeGet=async(k,d)=>{try{return await get(k,d)}catch(e){storageError=String(e);return d}};
 const safeSet=async(k,v)=>{try{await set(k,v);return true}catch(e){storageError=String(e);return false}};
 let auth=null,privateState='Locked',privateCount=0;
 const PRIVATE='FKEN.Ecosystem',WEEK=7*86400000;
 const validAuth=()=>auth&&typeof auth.token==='string'&&auth.expires>Date.now();
 async function readAuth(){auth=await safeGet('githubReadAuth',null);if(!validAuth()){if(auth){await safeSet('githubReadAuth',null);privateState='Expired';}else privateState='Locked';auth=null;}return auth;}
 function request(url,token=null,accept='application/vnd.github+json'){return new Promise((resolve,reject)=>{
  const fn=typeof GM!=='undefined'&&GM.xmlHttpRequest?GM.xmlHttpRequest.bind(GM):typeof GM_xmlhttpRequest==='function'?GM_xmlhttpRequest:null;
  if(!fn){if(token){reject(Error('Authenticated access requires GM.xmlHttpRequest'));return;}fetch(url,{credentials:'omit'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(resolve,reject);return;}
  try{fn({method:'GET',url,anonymous:true,timeout:15000,headers:token?{'Authorization':'Bearer '+token,'Accept':accept,'X-GitHub-Api-Version':'2022-11-28'}:{},onload:r=>{try{if(r.status<200||r.status>=300)throw Error('HTTP '+r.status);resolve(JSON.parse(r.responseText))}catch(e){reject(e)}},onerror:()=>reject(Error('Network error')),ontimeout:()=>reject(Error('Timeout'))});}catch(e){reject(e);}
 });}
 async function json(repo,path,force=false){
  if(repo===PRIVATE){if(!validAuth())throw Error('Private FKEN locked');const token=auth.token;const data=await request('https://api.github.com/repos/'+OWNER+'/'+PRIVATE+'/contents/'+path.split('/').map(encodeURIComponent).join('/')+'?ref=main',token,'application/vnd.github.raw+json');network++;return data;}
  const k='json:'+repo+':'+path,old=await safeGet(k,null);
  if(!force&&old?.data&&Date.now()-old.at<TTL){cacheHits++;return old.data;}
  try{const data=await request(RAW+repo+'/main/'+path.split('/').map(encodeURIComponent).join('/'));network++;await safeSet(k,{at:Date.now(),data});return data;}
  catch(e){errors.push(repo+'/'+path+': '+String(e));if(old?.data){cacheHits++;return old.data;}throw e;}
 }
 async function privateSource(){
  if(!validAuth())return null;
  const data=await request('https://api.github.com/repos/'+OWNER+'/'+PRIVATE+'/git/trees/main?recursive=1',auth.token);network++;
  if(data.truncated||!Array.isArray(data.tree))throw Error('Private source tree incomplete');
  const paths=data.tree.filter(x=>x.type==='blob').map(x=>x.path);
  return {repo:PRIVATE,revision:data.sha,glossaries:paths.filter(p=>/^Domains\/.*\.glossary\.json$/.test(p)),resources:paths.filter(p=>/^(Resources|Projects)\/.*\.json$/.test(p)&&!/(legacy|seed|index\.json|rsm\.json|\.Survey\.json)/i.test(p)),equations:[],questions:[]};
 }
 let authBusy=false;
 async function unlockToken(value){
  const token=String(value||'').trim();
  if(!/^github_pat_[A-Za-z0-9_]{20,}$/.test(token)){status('Clipboard must contain a fine-grained GitHub token');return;}
  if(authBusy||loading||questionBusy)return;
  authBusy=true;const previous=auth;auth={token,expires:Date.now()+WEEK};
  try{privateState='Checking';status('Checking GitHub access…');await privateSource();if(!await safeSet('githubReadAuth',auth))throw Error('Could not save credential');privateState='Connected';detail=null;await load(true);}
  catch(e){auth=previous;privateState=validAuth()?'Connected':'Locked';if(!validAuth())await safeSet('githubReadAuth',null);status('GitHub access failed · '+String(e));if(opened&&detail?.id==='__report')report();}
  finally{authBusy=false;}
 }
 async function connect(){
  if(authBusy||loading||questionBusy||draftOpen)return;
  try{if(!navigator.clipboard?.readText)throw Error('Clipboard unavailable');const token=await navigator.clipboard.readText();await unlockToken(token);}
  catch(e){status('Clipboard denied · manual paste on GitHub');if(opened&&detail?.id==='__report')manualToken();}
 }
 function manualToken(){
  if(location.hostname!=='github.com'){
   const a=el('a','Open GitHub for manual paste');a.href='https://github.com/JadanPoll/Frontier.Intelligence_OS';a.target='_blank';a.rel='noopener noreferrer';body.append(a);return;
  }
  if(body.querySelector('input[type=password]'))return;
  const field=el('input');field.type='password';field.autocomplete='off';field.spellcheck=false;field.placeholder='Paste fine-grained token';body.append(field);
  body.append(button('Unlock',()=>{const token=field.value;field.value='';unlockToken(token);}));field.focus();
 }
 async function disconnect(){if(loading||questionBusy||authBusy)return;auth=null;privateState='Locked';await safeSet('githubReadAuth',null);records=records.filter(r=>r.repo!==PRIVATE);privateCount=0;if(index)rebuild();detail=null;await load();}
 function expire(){if(auth&&!validAuth()){auth=null;privateState='Expired';records=records.filter(r=>r.repo!==PRIVATE);privateCount=0;if(detail?.repo===PRIVATE){detail=null;inlineAnchor=null;draftOpen=false;}if(index)rebuild();safeSet('githubReadAuth',null);return true;}return false;}
 async function pool(items,fn){let i=0;await Promise.all(Array.from({length:Math.min(4,items.length)},async()=>{while(i<items.length){const x=items[i++];try{await fn(x)}catch(e){errors.push(String(e));}}}));}
 async function refreshPersonal(){const p=await safeGet('personal',null);if(p)personal={favorites:p.favorites||{},notes:p.notes||{},captures:p.captures||{}};}
 let writes=Promise.resolve();
 function change(fn){writes=writes.catch(()=>{}).then(async()=>{await refreshPersonal();const next=JSON.parse(JSON.stringify(personal));fn(next);if(await safeSet('personal',next)){personal=next;signature='';if(index)rebuild();return true;}status('Save failed · '+storageError);return false;});return writes;}
 const snapshot=r=>({id:r.id,label:r.label,domain:r.domain,kind:r.kind,url:r.url||'',repo:r.repo||'',path:r.path||'',termId:r.termId||''});
 function rebuild(){index=E.build(records);signature='';}
 async function load(force=false){
  if(loading)return;loading=true;errors=[];network=cacheHits=0;status('Loading source catalog…');
  try{
   const m=await json(HOME,'research/coactivation-sources.json',force);if(m.schema!==1||!Array.isArray(m.sources))throw Error('Invalid source catalog');
   m.sources=m.sources.filter(s=>s.repo!==PRIVATE);await readAuth();privateCount=0;
   if(validAuth()){try{const source=await privateSource();if(source){m.sources.push(source);privateState='Connected';}}catch(e){privateState='Access failed';errors.push('Private FKEN: '+String(e));}}
   const next=[],jobs=[];
   for(const s of m.sources){for(const p of s.glossaries||[])jobs.push([s.repo,p]);for(const p of s.equations||[])next.push(E.pathRecord(s.repo,p,'Equations'));for(const p of s.resources||[])next.push(E.pathRecord(s.repo,p,p.startsWith('Projects/')?'Projects':'Resources'));}
   let done=0;await pool(jobs,async ([repo,p])=>{try{next.push(...E.glossary(repo,p,await json(repo,p,force)));}finally{status('Loading vocabulary '+(++done)+'/'+jobs.length);}});
   if(!validAuth())for(let i=next.length-1;i>=0;i--)if(next[i].repo===PRIVATE)next.splice(i,1);
   if(!next.some(r=>r.kind==='Glossary'))throw Error('No glossary available');
   records=next;manifest=m;questionLoaded.clear();privateCount=next.filter(r=>r.repo===PRIVATE).length;rebuild();ready=true;
   counts={glossaryFiles:jobs.length,terms:records.filter(r=>r.kind==='Glossary').length,equations:records.filter(r=>r.kind==='Equations').length,resources:records.filter(r=>['Projects','Resources'].includes(r.kind)).length};
  }catch(e){if(!validAuth()){records=records.filter(r=>r.repo!==PRIVATE);privateCount=0;if(index)rebuild();}errors.push(String(e));status('Load failed · open report');}
  finally{loading=false;if(ready&&opened)scan(true);else render();}
 }
 async function loadQuestions(){
  if(questionBusy||!manifest)return;
  const jobs=manifest.sources.flatMap(s=>(s.questions||[]).map(p=>[s.repo,p])).filter(([r,p])=>!questionLoaded.has(r+':'+p));
  if(!jobs.length)return;questionBusy=true;status('Loading question corpus…');
  await pool(jobs,async ([r,p])=>{const data=await json(r,p);records.push(...E.questions(r,p,data,index.byId));questionLoaded.add(r+':'+p);});
  questionBusy=false;rebuild();counts.questions=records.filter(r=>r.kind==='Questions').length;if(opened)scan(true);
 }
 const host=document.createElement('div');host.id='fken-coactivation';const root=host.attachShadow({mode:'closed'});
 const el=(tag,text,cl)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cl)e.className=cl;return e;};
 const button=(text,fn,title)=>{const b=el('button',text);b.type='button';b.title=title||text;b.setAttribute('aria-label',title||text);b.onclick=fn;return b;};
 const style=el('style');style.textContent=`
 :host{all:initial;color:#2b2533;font:14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif}*{box-sizing:border-box}[hidden]{display:none!important}
 button,input,textarea{font:inherit;color:inherit}button{cursor:pointer;border:1px solid #e3dcea;border-radius:8px;background:white;padding:7px 9px;min-height:36px}button[aria-pressed=true]{background:#eee6fa;color:#7149ad;border-color:#c7b3e6}button:focus-visible,a:focus-visible{outline:2px solid #9870ce}a{color:#7450aa;overflow-wrap:anywhere}
 #launch{position:fixed;right:12px;bottom:108px;z-index:2147483603;border-radius:24px;color:#7650b6;font-weight:650;box-shadow:0 3px 12px #0002;touch-action:none;background:#fff}
 #panel{position:fixed;right:12px;bottom:152px;width:min(390px,calc(100vw - 24px));max-height:min(74vh,680px);display:flex;flex-direction:column;overflow:hidden;background:#fff;border:1px solid #e2d9ec;border-radius:15px;box-shadow:0 6px 30px #0003;z-index:2147483604}
 #panel.ambient{background:#ffffffdf;backdrop-filter:blur(10px);max-height:min(54vh,440px)}
 .head,.modes,.tabs,.foot{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:7px 10px}.head,.tabs{border-bottom:1px solid #eee9f4}.head strong{color:#7650b6;flex:1;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}.head{touch-action:none}.body details{margin:10px 0}.body summary{cursor:pointer;padding:6px 0}.modes button{flex:1;font-size:12px}.tabs{flex-wrap:nowrap;overflow-x:auto;gap:3px;flex-shrink:0;padding:6px 7px}.tabs button{flex:0 0 auto;min-height:34px;font-size:11px;padding:5px 6px}.tabs button.personal-tab{font-size:16px;min-width:28px;padding:4px}.head,.foot{flex-shrink:0}.body{overflow:auto;overscroll-behavior:contain;min-height:0;padding:10px;flex:1 1 auto}.foot{border-top:1px solid #eee9f4;font-size:11px;color:#726b80}.foot span{flex:1}.label{font-size:10px;letter-spacing:.07em;color:#766d82;font-weight:700;margin:12px 0 6px}.chips{display:flex;flex-wrap:wrap;gap:5px}.chip{background:#f1ebfa;border:1px solid #e4d8f3;color:#6843a8;min-height:32px;font-size:13px;text-align:left}.chip.related{background:white;color:#514761}.chip.weak{background:#faf9fc;color:#777}.chip.selected,.item button.selected{outline:1px solid #9870ce;background:#e9ddfa}.provenance{display:block;font-size:10px;line-height:1.2;color:#776f83;margin-top:2px;max-width:100%;overflow-wrap:anywhere}.chip{max-width:100%;overflow-wrap:anywhere}.inline-detail{flex:0 0 100%;width:100%;min-width:0;padding:3px 0 6px;border-left:2px solid #c9b3e7;padding-left:7px}.inline-detail .detail{margin:0 0 4px}.source-link{display:block;font-size:11px;overflow-wrap:anywhere}.inline-detail .detail button,.inline-detail .note button{width:auto;min-height:32px;padding:3px 7px;border:1px solid #e3dcea;background:white}.inline-detail .chip{width:auto}.inline-detail .note{font-size:13px}.meta{font-size:11px;color:#776f83;overflow-wrap:anywhere}.item{padding:8px 0;border-bottom:1px solid #f0ecf5}.item button{width:100%;text-align:left;border:none;padding:5px;background:none}.row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.grow{flex:1;min-width:60px}.detail{border:1px solid #e7dff0;background:#faf7ff;border-radius:10px;padding:10px;margin-bottom:10px}.detail strong{overflow-wrap:anywhere}textarea,input{width:100%;border:1px solid #ddd4e9;border-radius:7px;background:white;padding:8px;resize:vertical}textarea{min-height:90px}.note{white-space:pre-wrap;overflow-wrap:anywhere;padding:7px 0;border-bottom:1px solid #e9e1f0}.formula{font:16px Georgia,serif;white-space:pre-wrap;overflow-wrap:anywhere;background:white;padding:12px;border-radius:8px}.empty{padding:12px 0;color:#786e83}.warn{color:#986019}.star{color:#9b6a14}.icon{font-size:16px;min-width:36px}.small{font-size:12px}.ambient-card{padding:14px 5px;text-align:center;font-size:20px;color:#6945a8;overflow-wrap:anywhere}
 `;
 const launch=button('◈ FKEN '+V,()=>toggle(),'Open neural coactivation '+V);launch.id='launch';
 const panel=el('div');panel.id='panel';panel.hidden=true;
 const head=el('div',undefined,'head'),title=el('strong','◈ Neural Coactivation '+V);
 const menuBtn=button('⋯',()=>{if(!allowLeave())return;draftOpen=false;if(detail?.id==='__report'){detail=null;controls();render();}else report();},'Settings');
 head.append(title,menuBtn,button('×',()=>toggle(false),'Close'));
 const tabs=el('div',undefined,'tabs'),body=el('div',undefined,'body'),foot=el('div',undefined,'foot'),statusText=el('span','Not loaded');
 foot.append(statusText);
 panel.append(head,tabs,body,foot);root.append(style,launch,panel);(document.body||document.documentElement).append(host);
 const labels={Glossary:'Glossary',Equations:'Equations',Questions:'Questions',Resources:'Resources',Favorites:'★',Notes:'▤'};
 function status(s){statusText.textContent=s;}
 function allowLeave(){return !draftOpen||window.confirm('Discard unsaved note?');}
 function controls(){
  menuBtn.setAttribute('aria-pressed',String(detail?.id==='__report'));
  tabs.replaceChildren();for(const t of Object.keys(labels)){let b=button(labels[t],()=>{if(!allowLeave())return;tab=t;detail=null;inlineAnchor=null;draftOpen=false;ambientAt=0;controls();body.scrollTop=0;scan(true);render();if(t==='Questions')loadQuestions();},t);b.setAttribute('aria-pressed',String(tab===t&&detail?.id!=='__report'));if(t==='Favorites'||t==='Notes')b.classList.add('personal-tab');tabs.append(b);}
  panel.classList.toggle('ambient',mode==='Ambient');
 }
 function main(){return document.querySelector('article .mw-parser-output, #mw-content-text .mw-parser-output, article, main, [role=main]')||document.body;}
 function reading(){
  const base=main(),blocks=base.querySelectorAll('p,h1,h2,h3,h4,li,blockquote,pre,figcaption'),visible=[],all=[],anchors=[];
  let size=0,heading='',best=-Infinity;
  for(const x of blocks){
   if(x.closest('nav,header,footer,aside,form,[contenteditable=true],[role=navigation],.navbox,.reflist,.toc,.mw-editsection')||x.closest('li')&&x.tagName!=='LI')continue;
   const text=(x.innerText||x.textContent||'').trim();if(text.length<12)continue;
   if(size<16000){all.push(text.slice(0,2000));size+=text.length;}
   const r=x.getBoundingClientRect();if(!r.width||!r.height||r.bottom<0||r.top>innerHeight)continue;
   if(/^H[1-4]$/.test(x.tagName)&&r.top>best&&r.top<innerHeight*.65){heading=text;best=r.top;}
   visible.push({text:text.slice(0,2500),distance:Math.abs((Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2-innerHeight*.45)});
   for(const a of x.querySelectorAll('a[href]')){const t=(a.innerText||'').trim();if(t.length>=4&&t.length<=65&&/[\p{L}]/u.test(t))anchors.push(t);}
  }
  const selection=window.getSelection()?.toString().trim()||'';
  const local=visible.sort((a,b)=>a.distance-b.distance).slice(0,12).map(x=>x.text).join('\n').slice(0,10000)||((base.innerText||'').slice(0,3500));
  return {local:selection?selection.slice(0,4000)+'\n'+local:local,broad:all.join('\n').slice(0,14000),heading:document.title+' '+heading,anchors:[...new Set(anchors)].slice(0,50)};
 }
 function scan(force=false){
  if(expire()&&opened){counts.terms=records.filter(r=>r.kind==='Glossary').length;status('Private FKEN access expired');}
  if(!opened||!ready)return;
  if(draftOpen||detail&&detail.id!=='__report')return;
  const next=reading(),sig=location.href+'\n'+next.local+'\n'+next.heading;
  if(!force&&sig===signature)return;
  ctx=next;signature=sig;result=E.rank(index,ctx,personal.favorites,false);
  if(!detail)render();
  status(counts.terms+' terms · '+(result.domains[0]?.[0]||'no strong domain')+(privateState==='Connected'&&privateCount?'':' · FKEN '+privateState.toLowerCase())+(errors.length?' · '+errors.length+' warnings':'')+(storageError?' · storage warning':''));
 }
 function label(s){body.append(el('div',s,'label'));}
 function empty(s){body.append(el('div',s,'empty'));}
 function sourceLabel(r){
  const p=String(r.path||''),parts=p.split('/'),file=parts.pop()||'',dir=parts.join('/');
  if(r.repo==='FKEN.Kami_Library')return 'Kami · '+(dir.replace(/^Investigations\//,'')||r.domain);
  if(r.repo==='FKEN.Ecosystem')return 'FKEN · '+(p.startsWith('Domains/')?file.replace(/\.glossary\.json$/,''):p.replace(/\.json$/,''));
  if(r.repo==='Study.Symbolic_Fast')return 'Symbolic · '+(dir.replace(/^taxonomy\//,'')||r.domain);
  return r.domain||'Saved item';
 }
 function fullSource(r){return r.repo&&r.path?r.repo+'/'+r.path:r.domain||'';}
 function chip(r,cls='',nested=false){
  const active=detail?.id===r.id, b=button((personal.favorites[r.id]?'★ ':'')+r.label,()=>showDetail(r,nested?inlineAnchor:r.id),E.qualified(r)+' · '+fullSource(r));
  b.className='chip '+cls;if(!nested)b.dataset.anchor=r.id;b.setAttribute('aria-expanded',String(active));if(active)b.classList.add('selected');
  b.append(el('span',sourceLabel(r),'provenance'));
  return b;
 }
 function mountInline(parent,key){
  if(!detail||detail.id==='__report'||inlineHost||inlineAnchor!==key)return;
  inlineHost=el('div',undefined,'inline-detail');parent.append(inlineHost);renderDetail(detail,inlineHost);
 }
 function chips(items,cls='',parent=body){
  const wrap=el('div',undefined,'chips');
  for(const r of items){if(renderedIds.has(r.id))continue;renderedIds.add(r.id);wrap.append(chip(r,cls));mountInline(wrap,r.id);}
  if(wrap.childElementCount)parent.append(wrap);
 }
 function rows(items){
  for(const r of items){if(renderedIds.has(r.id))continue;renderedIds.add(r.id);const row=el('div',undefined,'item'),b=button((personal.favorites[r.id]?'★ ':'')+r.label,()=>showDetail(r,r.id));b.dataset.anchor=r.id;b.append(el('div',sourceLabel(r),'provenance'));b.setAttribute('aria-expanded',String(detail?.id===r.id));if(detail?.id===r.id)b.classList.add('selected');row.append(b);mountInline(row,r.id);body.append(row);}
 }
 function listForTab(){
  if(tab==='Favorites')return Object.values(personal.favorites).map(r=>index?.byId.get(r.id)||r);
  if(tab==='Notes')return Object.values(personal.notes).filter(r=>r.items?.length).map(r=>index?.byId.get(r.record.id)||r.record);
  if(tab==='Glossary')return [...(result?.direct||[]),...(result?.related||[])];
  return (result?.other||[]).filter(r=>r.kind===tab||tab==='Resources'&&r.kind==='Projects');
 }
 function render(){
  if(!opened||detail?.id==='__report'||draftOpen)return;const top=body.scrollTop;body.replaceChildren();inlineHost=null;renderedIds=new Set();
  renderList();
  if(detail&&!inlineHost){detail=null;inlineAnchor=null;detailEpoch++;}
  body.scrollTop=top;
 }
 function renderList(){
  if(tab==='Favorites'||tab==='Notes'){
   const items=listForTab();label(tab.toUpperCase()+' · '+items.length);if(items.length&&tab==='Notes'){for(const r of items){const group=personal.notes[r.id];for(const n of group?.items||[]){const item=el('div',undefined,'item'),b=button(n.title||'Untitled note',()=>showDetail(r,'note:'+n.id));b.dataset.anchor='note:'+n.id;b.append(el('div',r.label+' · '+sourceLabel(r),'provenance'));b.setAttribute('aria-expanded',String(inlineAnchor==='note:'+n.id));item.append(b);mountInline(item,'note:'+n.id);body.append(item);}}}else if(items.length)rows(items);else empty(tab==='Favorites'?'Star an item to keep it here and modestly boost its relevant matches.':'Open an item to add independent notes.');
   return;
  }
  if(!ready){empty(loading?'Loading the existing FKEN vocabularies…':'No index loaded. Open again or refresh.');return;}
  if(!result){empty('Reading the page…');return;}
  if(mode==='Ambient'){
   const list=listForTab().slice(0,30);if(!list.length){empty('No relevant '+tab.toLowerCase()+' in this context.');return;}
   const r=list[ambientAt%list.length];const card=el('div',undefined,'ambient-card');card.append(el('div',r.label),el('div',r.domain,'meta'));body.append(card);
   const controls=el('div',undefined,'row');controls.append(button('‹',()=>{if(!allowLeave())return;detail=null;inlineAnchor=null;ambientAt=(ambientAt+list.length-1)%list.length;render();},'Previous'),button(detail?.id===r.id?'Close':'Open',()=>showDetail(r,r.id)),button('›',()=>{if(!allowLeave())return;detail=null;inlineAnchor=null;ambientAt++;render();},'Next'));body.append(controls);mountInline(body,r.id);
   if(r.kind==='Equations'){const at=ambientAt;json(r.repo,r.path).then(d=>{if(opened&&mode==='Ambient'&&!detail&&ambientAt===at&&card.isConnected)card.append(el('div',d.latex||d.name,'formula'));}).catch(()=>{});}
   return;
  }
  if(tab==='Glossary'){
   label('DIRECT ACTIVATION');if(result.direct.length)chips(result.direct.slice(0,22));else empty('No strong vocabulary matches in this context.');
   if(result.related.length){label('ASSOCIATIVE ACTIVATION');chips(result.related.slice(0,18),'related');}
   if(result.ambiguous.length){const d=el('details'),summary=el('summary','Other senses · '+result.ambiguous.length,'meta');d.open=otherSensesOpen||result.ambiguous.some(r=>r.id===inlineAnchor);d.ontoggle=()=>{otherSensesOpen=d.open;};d.append(summary);chips(result.ambiguous.slice(0,12),'weak',d);body.append(d);}
  }else{
   const items=listForTab();label(tab.toUpperCase());if(items.length)rows(items.slice(0,35));else empty(questionBusy?'Loading question corpus…':'No relevant indexed items.');
  }
 }
 async function showDetail(r,anchor=r.id){
  if(!allowLeave())return;
  const same=detail?.id===r.id&&inlineAnchor===anchor;
  const anchorButton=()=>[...body.querySelectorAll('[data-anchor]')].find(x=>x.dataset.anchor===anchor);
  const previousTop=anchorButton()?.getBoundingClientRect().top;
  draftOpen=false;const epoch=++detailEpoch;
  if(same){detail=null;inlineAnchor=null;render();if(previousTop!==undefined&&anchorButton())body.scrollTop+=anchorButton().getBoundingClientRect().top-previousTop;return;}
  detail=r;inlineAnchor=anchor;render();
  if(previousTop!==undefined&&anchorButton())body.scrollTop+=anchorButton().getBoundingClientRect().top-previousTop;
  if(inlineHost&&inlineHost.getBoundingClientRect().top>body.getBoundingClientRect().bottom-36)body.scrollTop+=inlineHost.getBoundingClientRect().top-body.getBoundingClientRect().top-36;
  if(r.path&&(r.kind==='Equations'||r.kind==='Resources'||r.kind==='Projects')){
   try{const data=await json(r.repo,r.path);if(detail?.id===r.id&&epoch===detailEpoch&&!draftOpen){detail={...r,loaded:data};render();}}
   catch(e){if(detail?.id===r.id&&epoch===detailEpoch&&!draftOpen){detail={...r,loadError:String(e)};render();}}
  }
 }
 function renderDetail(r,slot){
  const box=el('div',undefined,'detail'),row=el('div',undefined,'row');
  const fav=button(personal.favorites[r.id]?'★':'☆',async()=>{const ok=await change(p=>{if(p.favorites[r.id])delete p.favorites[r.id];else p.favorites[r.id]=snapshot(r);});if(ok&&!draftOpen)render();},'Toggle favorite');fav.className='star icon';fav.setAttribute('aria-pressed',String(!!personal.favorites[r.id]));
  const addNote=button('▤+',()=>noteEditor(r),'New note');addNote.className='icon';
  row.append(el('strong',r.label,'grow'),fav,addNote);box.append(row);
  if(r.url){const a=el('a',fullSource(r)||'Source','source-link');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';box.append(a);}
  else box.append(el('div',fullSource(r),'meta'));
  if(r.evidence)box.append(el('div',r.evidence+(r.contextHits?.length?' · '+r.contextHits.slice(0,6).join(', '):''),'meta'));
  if(r.aliases?.length)box.append(el('div','Aliases: '+r.aliases.join(', '),'meta'));
  if(r.loaded?.latex)box.append(el('div',r.loaded.latex,'formula'));
  if(typeof r.loaded?.description==='string')box.append(el('p',r.loaded.description.slice(0,1700)));
  if(r.loadError)box.append(el('div',r.loadError,'warn'));
  if(r.related?.length){const related=r.related.map(id=>index?.byId.get(id)).filter(Boolean).slice(0,8);if(related.length){const wrap=el('div',undefined,'chips');for(const x of related)wrap.append(chip(x,'related',true));box.append(el('div','Related','label'),wrap);}}
  slot.append(box);
  const notes=personal.notes[r.id]?.items||[];
  if(notes.length)slot.append(el('div','NOTES · '+notes.length,'label'));
  for(const n of notes){
   const card=el('div',undefined,'note'),tools=el('div',undefined,'row');
   tools.append(el('strong',n.title||'Untitled','grow'),button('✎',()=>noteEditor(r,n),'Edit note'),button('×',async()=>{if(!window.confirm('Delete this note?'))return;if(await change(p=>{const a=p.notes[r.id];if(a)a.items=a.items.filter(x=>x.id!==n.id);}))render();},'Delete note'));
   card.append(tools,el('div',n.text));slot.append(card);
  }
 }
 function noteEditor(r,n=null){
  if(draftOpen||!inlineHost)return;draftOpen=true;const wrap=el('div',undefined,'detail'),title=el('input'),text=el('textarea');title.placeholder='Note title';title.value=n?.title||'';text.placeholder='Markdown / thoughts';text.value=n?.text||'';
  const row=el('div',undefined,'row');row.append(button('✓',async()=>{if(!text.value.trim()&&!title.value.trim())return;const id=n?.id||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),now=Date.now();const note={id,title:title.value.trim(),text:text.value,created:n?.created||now,updated:now,page:n?.page||location.href};
   if(await change(p=>{const group=p.notes[r.id]||(p.notes[r.id]={record:snapshot(r),items:[]});group.items=group.items.filter(x=>x.id!==id);group.items.push(note);})) {draftOpen=false;render();}
  },'Save note'),button('×',()=>{draftOpen=false;render();},'Cancel note'));wrap.append(title,text,row);inlineHost.append(wrap);title.focus();wrap.scrollIntoView({block:'nearest'});
 }
 function report(){
  if(!opened||draftOpen)return;inlineAnchor=null;detail={id:'__report'};controls();body.replaceChildren();body.scrollTop=0;
  const access=el('div',privateState==='Connected'?'Private FKEN · '+privateCount+' records':'Private FKEN · '+privateState,'meta');body.append(access);
  const accessRow=el('div',undefined,'row');
  if(validAuth())accessRow.append(button('Disconnect',()=>disconnect()));else accessRow.append(button('Paste token & unlock',()=>connect()));
  accessRow.append(button('Refresh',()=>{if(loading||questionBusy||authBusy)return;detail=null;controls();load(true);},'Refresh sources'));body.append(accessRow);
  if(validAuth())body.append(el('div','Access retained until '+new Date(auth.expires).toLocaleString(),'meta'));
  const playback=button(mode==='Ambient'?'Stop autoplay':'Autoplay',()=>{mode=mode==='Ambient'?'Contextual':'Ambient';ambientAt=0;detail=null;controls();scan(true);render();startAmbient();},'Automatically cycle through relevant items');
  playback.setAttribute('aria-pressed',String(mode==='Ambient'));body.append(playback);
  const data=()=>({version:V,ready,loading,counts,privateState,privateCount,network,cacheHits,errors:errors.slice(-40).map(e=>e.startsWith(PRIVATE+'/')?'Private FKEN file request failed':e),storageError,domains:result?.domains||[],sourceCatalog:manifest?.sources.map(s=>({repo:s.repo,revision:s.repo===PRIVATE?undefined:s.revision})),favorites:Object.keys(personal.favorites).length,notes:Object.values(personal.notes).reduce((s,g)=>s+g.items.length,0)});
  const copy=async value=>{try{await navigator.clipboard.writeText(value);status('Copied');}catch(e){const t=el('textarea');t.value=value;t.readOnly=true;body.append(t);t.select();status('Select and copy manually');}};
  const tools=el('div',undefined,'row');tools.append(button('Copy diagnostics',()=>copy(JSON.stringify(data(),null,2))),button('Export notes & favorites',()=>copy(JSON.stringify(personal,null,2))));body.append(tools);
  if(errors.length||storageError)body.append(el('div',(errors.length?errors.length+' source warnings. ':'')+(storageError?'Storage warning.':'')+'Copy diagnostics for details.','warn'));
 }
 function startAmbient(){clearInterval(ambientTimer);ambientTimer=null;if(opened&&mode==='Ambient')ambientTimer=setInterval(()=>{if(expire()){scan(true);render();}if(!detail&&!draftOpen&&document.visibilityState==='visible'){ambientAt++;render();}},6500);}
 async function toggle(next=!opened){
  if(!next&&draftOpen&&!window.confirm('Discard unsaved note?'))return;
  opened=next;panel.hidden=!opened;launch.hidden=opened;draftOpen=false;restorePosition();if(!opened){detail=null;inlineAnchor=null;clearInterval(ambientTimer);clearTimeout(timer);return;}
  await refreshPersonal();const wasConnected=validAuth();await readAuth();if(index)rebuild();controls();render();if(!ready||wasConnected!==!!validAuth()||validAuth()&&!privateCount||!validAuth()&&privateCount)await load();else scan(true);startAmbient();if(tab==='Questions')loadQuestions();
 }
 function schedule(){if(!opened||draftOpen)return;clearTimeout(timer);timer=setTimeout(()=>scan(),300);}
 window.addEventListener('scroll',schedule,{capture:true,passive:true});window.addEventListener('resize',schedule,{passive:true});document.addEventListener('selectionchange',schedule);
 window.addEventListener('focus',async()=>{if(opened&&!draftOpen&&!authBusy){const before=validAuth()?auth.token:null;await readAuth();await refreshPersonal();if(authBusy)return;if(before!==(validAuth()?auth.token:null)||(!validAuth()&&privateCount)){records=records.filter(r=>r.repo!==PRIVATE);privateCount=0;await load();}if(index)rebuild();signature='';scan(true);if(detail?.id!=='__report')render();}});
 // Drag the compact launcher or the expanded title. Keep the panel inside the viewport.
 let drag=null,suppress=false,position=null;
 const clamp=(n,min,max)=>Math.max(min,Math.min(Math.max(min,max),n));
 function place(target,x,y){const w=target.offsetWidth,h=target.offsetHeight;target.style.left=clamp(x,4,innerWidth-w-4)+'px';target.style.top=clamp(y,4,innerHeight-h-4)+'px';target.style.right='auto';target.style.bottom='auto';}
 function attachDrag(handle,target){
  handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;const b=target.getBoundingClientRect();drag={handle,target,id:e.pointerId,x:e.clientX,y:e.clientY,left:b.left,top:b.top,moved:false};try{handle.setPointerCapture(e.pointerId)}catch(_){}});
  handle.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||drag.handle!==handle)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)<7&&!drag.moved)return;drag.moved=true;place(target,drag.left+dx,drag.top+dy);});
  const finish=e=>{if(!drag||drag.id!==e.pointerId)return;if(drag.moved){const b=target.getBoundingClientRect();position={x:b.left,y:b.top};safeSet('position',position);suppress=target===launch;setTimeout(()=>suppress=false,400);}drag=null;};
  handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',finish);
 }
 attachDrag(launch,launch);attachDrag(title,panel);
 launch.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
 function restorePosition(){if(position)place(opened?panel:launch,position.x,position.y);}
 safeGet('position',null).then(p=>{if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)){position=p;restorePosition();}});
 window.addEventListener('resize',restorePosition,{passive:true});
 setInterval(()=>{if(opened&&expire()){scan(true);render();}},60000);

 controls();
})(E);
})();
