// ==UserScript==
// @name         FKEN Neural Coactivation
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.1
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
 const V='0.1.1',OWNER='JadanPoll',HOME='Frontier.Intelligence_OS',RAW='https://raw.githubusercontent.com/'+OWNER+'/',KEY='fken.coactivation.v1.',TTL=86400000;
 if(window.top!==window||document.getElementById('fken-coactivation'))return;
 const get=async(k,d)=>{if(typeof GM!=='undefined'&&GM.getValue)return GM.getValue(KEY+k,d);if(typeof GM_getValue==='function')return GM_getValue(KEY+k,d);throw Error('GM storage unavailable');};
 const set=async(k,v)=>{if(typeof GM!=='undefined'&&GM.setValue)return GM.setValue(KEY+k,v);if(typeof GM_setValue==='function')return GM_setValue(KEY+k,v);throw Error('GM storage unavailable');};
 let storageError='',network=0,cacheHits=0,errors=[],counts={},manifest=null,records=[],index=null,result=null,ctx=null,loading=false,ready=false,opened=false,mode='Contextual',tab='Glossary',freeze=false,signature='',timer=null,ambientTimer=null,ambientAt=0,detail=null,detailEpoch=0,draftOpen=false,questionLoaded=new Set(),questionBusy=false;
 let personal={favorites:{},notes:{},captures:{}};
 const safeGet=async(k,d)=>{try{return await get(k,d)}catch(e){storageError=String(e);return d}};
 const safeSet=async(k,v)=>{try{await set(k,v);return true}catch(e){storageError=String(e);return false}};
 function request(url){return new Promise((resolve,reject)=>{
  const fn=typeof GM!=='undefined'&&GM.xmlHttpRequest?GM.xmlHttpRequest.bind(GM):typeof GM_xmlhttpRequest==='function'?GM_xmlhttpRequest:null;
  if(!fn){fetch(url,{credentials:'omit'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(resolve,reject);return;}
  try{fn({method:'GET',url,anonymous:true,timeout:15000,onload:r=>{try{if(r.status<200||r.status>=300)throw Error('HTTP '+r.status);resolve(JSON.parse(r.responseText))}catch(e){reject(e)}},onerror:()=>reject(Error('Network error')),ontimeout:()=>reject(Error('Timeout'))});}catch(e){reject(e);}
 });}
 async function json(repo,path,force=false){
  const k='json:'+repo+':'+path,old=await safeGet(k,null);
  if(!force&&old?.data&&Date.now()-old.at<TTL){cacheHits++;return old.data;}
  try{const data=await request(RAW+repo+'/main/'+path.split('/').map(encodeURIComponent).join('/'));network++;await safeSet(k,{at:Date.now(),data});return data;}
  catch(e){errors.push(repo+'/'+path+': '+String(e));if(old?.data){cacheHits++;return old.data;}throw e;}
 }
 async function pool(items,fn){let i=0;await Promise.all(Array.from({length:Math.min(4,items.length)},async()=>{while(i<items.length){const x=items[i++];try{await fn(x)}catch(e){errors.push(String(e));}}}));}
 async function refreshPersonal(){const p=await safeGet('personal',null);if(p)personal={favorites:p.favorites||{},notes:p.notes||{},captures:p.captures||{}};}
 let writes=Promise.resolve();
 function change(fn){writes=writes.catch(()=>{}).then(async()=>{await refreshPersonal();const next=JSON.parse(JSON.stringify(personal));fn(next);if(await safeSet('personal',next)){personal=next;signature='';if(index)rebuild();return true;}status('Save failed · '+storageError);return false;});return writes;}
 const snapshot=r=>({id:r.id,label:r.label,domain:r.domain,kind:r.kind,url:r.url||'',repo:r.repo||'',path:r.path||'',termId:r.termId||''});
 function rebuild(){index=E.build([...records,...Object.values(personal.captures).map(r=>({...r,kind:'Glossary',aliases:[],related:[],context:''}))]);signature='';}
 async function load(force=false){
  if(loading)return;loading=true;errors=[];network=cacheHits=0;status('Loading source catalog…');
  try{
   const m=await json(HOME,'research/coactivation-sources.json',force);if(m.schema!==1||!Array.isArray(m.sources))throw Error('Invalid source catalog');
   const next=[],jobs=[];
   for(const s of m.sources){for(const p of s.glossaries||[])jobs.push([s.repo,p]);for(const p of s.equations||[])next.push(E.pathRecord(s.repo,p,'Equations'));for(const p of s.resources||[])next.push(E.pathRecord(s.repo,p,p.startsWith('Projects/')?'Projects':'Resources'));}
   let done=0;await pool(jobs,async ([repo,p])=>{try{next.push(...E.glossary(repo,p,await json(repo,p,force)));}finally{status('Loading vocabulary '+(++done)+'/'+jobs.length);}});
   if(!next.some(r=>r.kind==='Glossary'))throw Error('No glossary available');
   records=next;manifest=m;questionLoaded.clear();rebuild();ready=true;
   counts={glossaryFiles:jobs.length,terms:records.filter(r=>r.kind==='Glossary').length,equations:records.filter(r=>r.kind==='Equations').length,resources:records.filter(r=>['Projects','Resources'].includes(r.kind)).length};
  }catch(e){errors.push(String(e));status('Load failed · open report');}
  finally{loading=false;if(ready&&opened)scan(true);else render();}
 }
 async function loadQuestions(){
  if(questionBusy||!manifest)return;
  const jobs=manifest.sources.flatMap(s=>(s.questions||[]).map(p=>[s.repo,p])).filter(([r,p])=>!questionLoaded.has(r+':'+p));
  if(!jobs.length)return;questionBusy=true;status('Loading question corpus…');
  await pool(jobs,async ([r,p])=>{const data=await json(r,p);records.push(...E.questions(r,p,data,index.byId));questionLoaded.add(r+':'+p);});
  questionBusy=false;rebuild();counts.questions=records.filter(r=>r.kind==='Questions').length;if(opened)scan(true);
 }
 const host=document.createElement('div');host.id='fken-coactivation';const root=host.attachShadow({mode:'open'});
 const el=(tag,text,cl)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cl)e.className=cl;return e;};
 const button=(text,fn,title)=>{const b=el('button',text);b.type='button';b.title=title||text;b.setAttribute('aria-label',title||text);b.onclick=fn;return b;};
 const style=el('style');style.textContent=`
 :host{all:initial;color:#2b2533;font:14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif}*{box-sizing:border-box}[hidden]{display:none!important}
 button,input,textarea{font:inherit;color:inherit}button{cursor:pointer;border:1px solid #e3dcea;border-radius:8px;background:white;padding:7px 9px;min-height:36px}button[aria-pressed=true]{background:#eee6fa;color:#7149ad;border-color:#c7b3e6}button:focus-visible,a:focus-visible{outline:2px solid #9870ce}a{color:#7450aa;overflow-wrap:anywhere}
 #launch{position:fixed;right:12px;bottom:108px;z-index:2147483603;border-radius:24px;color:#7650b6;font-weight:650;box-shadow:0 3px 12px #0002;touch-action:none;background:#fff}
 #panel{position:fixed;right:12px;bottom:152px;width:min(390px,calc(100vw - 24px));max-height:min(74vh,680px);display:flex;flex-direction:column;overflow:hidden;background:#fff;border:1px solid #e2d9ec;border-radius:15px;box-shadow:0 6px 30px #0003;z-index:2147483604}
 #panel.ambient{background:#ffffffdf;backdrop-filter:blur(10px);max-height:min(54vh,440px)}
 .head,.modes,.tabs,.foot{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:7px 10px}.head,.tabs{border-bottom:1px solid #eee9f4}.head strong{color:#7650b6;flex:1}.modes button{flex:1;font-size:12px}.tabs button{min-height:32px;font-size:12px;padding:5px 7px}.body{overflow:auto;overscroll-behavior:contain;min-height:90px;padding:10px}.foot{border-top:1px solid #eee9f4;font-size:11px;color:#726b80}.foot span{flex:1}.label{font-size:10px;letter-spacing:.07em;color:#766d82;font-weight:700;margin:12px 0 6px}.chips{display:flex;flex-wrap:wrap;gap:5px}.chip{background:#f1ebfa;border:1px solid #e4d8f3;color:#6843a8;min-height:32px;font-size:13px;text-align:left}.chip.related{background:white;color:#514761}.chip.weak{background:#faf9fc;color:#777}.meta{font-size:11px;color:#776f83;overflow-wrap:anywhere}.item{padding:8px 0;border-bottom:1px solid #f0ecf5}.item button{width:100%;text-align:left;border:none;padding:5px;background:none}.row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.grow{flex:1;min-width:60px}.detail{border:1px solid #e7dff0;background:#faf7ff;border-radius:10px;padding:10px;margin-bottom:10px}.detail strong{overflow-wrap:anywhere}textarea,input{width:100%;border:1px solid #ddd4e9;border-radius:7px;background:white;padding:8px;resize:vertical}textarea{min-height:90px}.note{white-space:pre-wrap;overflow-wrap:anywhere;padding:7px 0;border-bottom:1px solid #e9e1f0}.formula{font:16px Georgia,serif;white-space:pre-wrap;overflow-wrap:anywhere;background:white;padding:12px;border-radius:8px}.empty{padding:12px 0;color:#786e83}.warn{color:#986019}.star{color:#9b6a14}.icon{font-size:16px;min-width:36px}.small{font-size:12px}.ambient-card{padding:14px 5px;text-align:center;font-size:20px;color:#6945a8;overflow-wrap:anywhere}
 `;
 const launch=button('◈ FKEN '+V,()=>toggle(),'Open neural coactivation '+V);launch.id='launch';
 const panel=el('div');panel.id='panel';panel.hidden=true;
 const head=el('div',undefined,'head'),title=el('strong','◈ Neural Coactivation '+V);
 const freezeBtn=button('Ⅱ',()=>{freeze=!freeze;freezeBtn.textContent=freeze?'▶':'Ⅱ';freezeBtn.setAttribute('aria-pressed',String(freeze));if(!freeze)scan(true);},'Freeze or resume viewport');
 head.append(title,freezeBtn,button('×',()=>toggle(false),'Close'));
 const modes=el('div',undefined,'modes'),tabs=el('div',undefined,'tabs'),body=el('div',undefined,'body'),foot=el('div',undefined,'foot'),statusText=el('span','Not loaded');
 foot.append(statusText,button('↻',()=>{if(!draftOpen&&!questionBusy)load(true);},'Refresh source cache'),button('⋯',()=>report(),'Diagnostics and export'));
 panel.append(head,modes,tabs,body,foot);root.append(style,launch,panel);(document.body||document.documentElement).append(host);
 const labels={Glossary:'T',Equations:'Σ',Questions:'?',Projects:'⌘',Resources:'◎',Favorites:'★',Notes:'▤'};
 function status(s){statusText.textContent=s;}
 function allowLeave(){return !draftOpen||window.confirm('Discard unsaved note?');}
 function controls(){
  modes.replaceChildren();for(const m of ['Contextual','Ambient','Exploratory']){let b=button(m,()=>{if(!allowLeave())return;mode=m;ambientAt=0;detail=null;draftOpen=false;signature='';controls();scan(true);startAmbient();});b.setAttribute('aria-pressed',String(mode===m));modes.append(b);}
  tabs.replaceChildren();for(const t of Object.keys(labels)){let b=button(labels[t]+' '+t,()=>{if(!allowLeave())return;tab=t;detail=null;draftOpen=false;ambientAt=0;controls();render();if(t==='Questions')loadQuestions();});b.setAttribute('aria-pressed',String(tab===t));tabs.append(b);}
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
  if(!opened||!ready||freeze&&!force)return;
  if(draftOpen)return;
  const next=reading(),sig=location.href+'\n'+next.local+'\n'+next.heading;
  if(!force&&sig===signature)return;
  ctx=next;signature=sig;result=E.rank(index,ctx,personal.favorites,mode==='Exploratory');
  if(!detail)render();
  status(counts.terms+' terms · '+(result.domains[0]?.[0]||'no strong domain')+(errors.length?' · '+errors.length+' warnings':'')+(storageError?' · storage warning':''));
 }
 function label(s){body.append(el('div',s,'label'));}
 function empty(s){body.append(el('div',s,'empty'));}
 function chip(r,cls=''){
  const b=button((personal.favorites[r.id]?'★ ':'')+r.label,()=>showDetail(r),E.qualified(r)+' · '+(r.evidence||r.kind));b.className='chip '+cls;
  const same=index?.phrases.get(E.norm(r.label));if(same&&new Set(same.map(m=>index.byId.get(m.id).domain)).size>1){b.append(el('div',r.domain,'meta'));}
  return b;
 }
 function chips(items,cls=''){const wrap=el('div',undefined,'chips'),seen=new Set();for(const r of items){const k=E.norm(r.domain)+'|'+E.norm(r.label);if(seen.has(k))continue;seen.add(k);wrap.append(chip(r,cls));}body.append(wrap);}
 function rows(items){for(const r of items){const row=el('div',undefined,'item'),b=button((personal.favorites[r.id]?'★ ':'')+r.label,()=>showDetail(r));b.append(el('div',r.domain+' · '+(r.evidence||r.kind),'meta'));row.append(b);body.append(row);}}
 function listForTab(){
  if(tab==='Favorites')return Object.values(personal.favorites).map(r=>index?.byId.get(r.id)||r);
  if(tab==='Notes')return Object.values(personal.notes).filter(r=>r.items?.length).map(r=>index?.byId.get(r.record.id)||r.record);
  if(tab==='Glossary')return [...(result?.direct||[]),...(result?.related||[])];
  return (result?.other||[]).filter(r=>r.kind===tab);
 }
 function render(){
  if(!opened||detail?.id==='__report')return;body.replaceChildren();
  if(detail){renderDetail(detail);return;}
  if(tab==='Favorites'||tab==='Notes'){
   const items=listForTab();label(tab.toUpperCase()+' · '+items.length);if(items.length&&tab==='Notes'){for(const r of items){const group=personal.notes[r.id];for(const n of group?.items||[]){const item=el('div',undefined,'item'),b=button(n.title||'Untitled note',()=>showDetail(r));b.append(el('div',E.qualified(r)+' · '+r.kind,'meta'));item.append(b);body.append(item);}}}else if(items.length)rows(items);else empty(tab==='Favorites'?'Star an item to keep it here and modestly boost its relevant matches.':'Open an item to add independent notes.');
   if(tab==='Notes'){label('LOCAL CAPTURES');const caps=Object.values(personal.captures);if(caps.length)rows(caps);else empty('No captured terms yet.');body.append(button('+ Capture selected text',()=>captureTerm(window.getSelection()?.toString()||'')));}
   return;
  }
  if(!ready){empty(loading?'Loading the existing FKEN vocabularies…':'No index loaded. Open again or refresh.');return;}
  if(!result){empty('Reading the page…');return;}
  if(mode==='Ambient'){
   const list=listForTab().slice(0,30);if(!list.length){empty('No relevant '+tab.toLowerCase()+' in this context.');return;}
   const r=list[ambientAt%list.length];const card=el('div',undefined,'ambient-card');card.append(el('div',r.label),el('div',r.domain,'meta'));body.append(card);
   const controls=el('div',undefined,'row');controls.append(button('‹',()=>{ambientAt=(ambientAt+list.length-1)%list.length;render();},'Previous'),button('Open',()=>showDetail(r)),button('›',()=>{ambientAt++;render();},'Next'));body.append(controls);
   if(r.kind==='Equations'){const at=ambientAt;json(r.repo,r.path).then(d=>{if(opened&&mode==='Ambient'&&!detail&&ambientAt===at&&card.isConnected)card.append(el('div',d.latex||d.name,'formula'));}).catch(()=>{});}
   return;
  }
  if(tab==='Glossary'){
   label('DIRECT ACTIVATION');if(result.direct.length)chips(result.direct.slice(0,22));else empty('No strong vocabulary matches in this context.');
   if(result.related.length){label('ASSOCIATIVE ACTIVATION');chips(result.related.slice(0,18),'related');}
   if(result.ambiguous.length){label('OTHER POSSIBLE SENSES');chips(result.ambiguous.slice(0,12),'weak');}
   const unknown=(ctx?.anchors||[]).filter(s=>!index.phrases.has(E.norm(s))&&!index.phrases.has(E.norm(s).replace(/s$/,''))).slice(0,8);
   if(unknown.length){label('UNINDEXED LINK TERMS · CANDIDATES');const wrap=el('div',undefined,'chips');for(const s of unknown)wrap.append(button('+ '+s,()=>captureTerm(s)));body.append(wrap);}
   body.append(button('+ Capture term',()=>captureTerm(window.getSelection()?.toString()||'')));
  }else{
   const items=listForTab();label(tab.toUpperCase());if(items.length)rows(items.slice(0,35));else empty(questionBusy?'Loading question corpus…':'No relevant indexed items.');
  }
 }
 async function showDetail(r){if(!allowLeave())return;detail=r;draftOpen=false;render();const epoch=++detailEpoch;
  if(r.path&&(r.kind==='Equations'||r.kind==='Resources'||r.kind==='Projects')){
   try{const data=await json(r.repo,r.path);if(detail?.id===r.id&&epoch===detailEpoch&&!draftOpen){detail={...r,loaded:data};render();}}catch(e){if(detail?.id===r.id&&epoch===detailEpoch&&!draftOpen){detail={...r,loadError:String(e)};render();}}
  }
 }
 function renderDetail(r){
  const box=el('div',undefined,'detail'),row=el('div',undefined,'row');
  const back=button('‹',()=>{if(!allowLeave())return;detail=null;draftOpen=false;detailEpoch++;scan(true);render();},'Back');
  const fav=button(personal.favorites[r.id]?'★':'☆',async()=>{const ok=await change(p=>{if(p.favorites[r.id])delete p.favorites[r.id];else p.favorites[r.id]=snapshot(r);});if(ok&&!draftOpen)render();},'Toggle favorite');fav.className='star icon';fav.setAttribute('aria-pressed',String(!!personal.favorites[r.id]));
  row.append(back,el('strong',r.label,'grow'),fav);box.append(row,el('div',E.qualified(r),'meta'));
  if(r.evidence)box.append(el('div',r.evidence+(r.contextHits?.length?' · '+r.contextHits.slice(0,8).join(', '):''),'meta'));
  if(r.aliases?.length)box.append(el('div','Aliases: '+r.aliases.join(', '),'meta'));
  if(r.loaded?.latex)box.append(el('div',r.loaded.latex,'formula'));
  if(typeof r.loaded?.description==='string')box.append(el('p',r.loaded.description.slice(0,1700)));
  if(r.loadError)box.append(el('div',r.loadError,'warn'));
  if(r.url){let a=el('a','Open canonical source');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';box.append(a);}
  if(r.related?.length){const related=r.related.map(id=>index?.byId.get(id)).filter(Boolean).slice(0,12);if(related.length){box.append(el('div','STORED RELATIONS','label'));const wrap=el('div',undefined,'chips');for(const x of related)wrap.append(chip(x,'related'));box.append(wrap);}}
  body.append(box);
  const notes=personal.notes[r.id]?.items||[];label('NOTES · '+notes.length);
  for(const n of notes){
   const card=el('div',undefined,'note');card.append(el('strong',n.title||'Untitled'),el('div',n.text),el('div',new Date(n.updated||n.created).toLocaleDateString(),'meta'));
   const tools=el('div',undefined,'row');tools.append(button('Edit',()=>noteEditor(r,n)),button('Delete',async()=>{if(!window.confirm('Delete this note?'))return;if(await change(p=>{const a=p.notes[r.id];if(a)a.items=a.items.filter(x=>x.id!==n.id);}))render();}));card.append(tools);body.append(card);
  }
  body.append(button('+ New note',()=>noteEditor(r)));
 }
 function noteEditor(r,n=null){
  if(draftOpen)return;draftOpen=true;const wrap=el('div',undefined,'detail'),title=el('input'),text=el('textarea');title.placeholder='Note title';title.value=n?.title||'';text.placeholder='Markdown / thoughts';text.value=n?.text||'';
  const row=el('div',undefined,'row');row.append(button('Save',async()=>{if(!text.value.trim()&&!title.value.trim())return;const id=n?.id||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),now=Date.now();const note={id,title:title.value.trim(),text:text.value,created:n?.created||now,updated:now,page:n?.page||location.href};
   if(await change(p=>{const group=p.notes[r.id]||(p.notes[r.id]={record:snapshot(r),items:[]});group.items=group.items.filter(x=>x.id!==id);group.items.push(note);})) {draftOpen=false;render();}
  }),button('Cancel',()=>{draftOpen=false;render();}));wrap.append(title,text,row);body.append(wrap);title.focus();
 }
 function captureTerm(value){
  if(draftOpen)return;const name=window.prompt('Vocabulary term to capture locally',String(value).trim().slice(0,100));if(!name?.trim())return;
  const d=window.prompt('Domain (dot notation)',result?.domains[0]?.[0]||'Unsorted');if(d===null)return;
  const label=name.trim(),domain=d.trim()||'Unsorted',r={id:'local:'+E.norm(domain)+':'+E.norm(label),label,domain,kind:'Glossary',url:location.href};
  change(p=>{p.captures[r.id]=r;}).then(ok=>{if(ok){showDetail(r);status('Captured locally · not committed');}});
 }
 function report(){
  if(draftOpen)return;detail={id:'__report'};body.replaceChildren();label('DIAGNOSTICS');
  const data={version:V,ready,loading,counts,network,cacheHits,errors:errors.slice(-40),storageError,domains:result?.domains||[],sourceCatalog:manifest?.sources.map(s=>({repo:s.repo,revision:s.revision})),favorites:Object.keys(personal.favorites).length,notes:Object.values(personal.notes).reduce((s,g)=>s+g.items.length,0),captures:Object.keys(personal.captures).length};
  const pre=el('textarea');pre.readOnly=true;pre.value=JSON.stringify(data,null,2);pre.style.minHeight='200px';body.append(pre);
  const copy=async value=>{try{await navigator.clipboard.writeText(value);status('Copied');}catch(e){const t=el('textarea');t.value=value;body.append(t);t.select();status('Select and copy manually');}};
  body.append(button('Copy report',()=>copy(pre.value)),button('Export favorites / notes / captures',()=>copy(JSON.stringify(personal,null,2))),button('Back',()=>{detail=null;render();}));
 }
 function startAmbient(){clearInterval(ambientTimer);ambientTimer=null;if(opened&&mode==='Ambient')ambientTimer=setInterval(()=>{if(!detail&&!draftOpen&&document.visibilityState==='visible'){ambientAt++;render();}},6500);}
 async function toggle(next=!opened){
  if(!next&&draftOpen&&!window.confirm('Discard unsaved note?'))return;
  opened=next;panel.hidden=!opened;draftOpen=false;if(!opened){detail=null;clearInterval(ambientTimer);clearTimeout(timer);return;}
  await refreshPersonal();if(index)rebuild();controls();render();if(!ready)await load();else scan(true);startAmbient();if(tab==='Questions')loadQuestions();
 }
 function schedule(){if(!opened||freeze||draftOpen)return;clearTimeout(timer);timer=setTimeout(()=>scan(),300);}
 window.addEventListener('scroll',schedule,{capture:true,passive:true});window.addEventListener('resize',schedule,{passive:true});document.addEventListener('selectionchange',schedule);
 window.addEventListener('focus',async()=>{if(opened&&!draftOpen){await refreshPersonal();if(index)rebuild();signature='';scan(true);render();}});
 // Move launcher and panel together; do not intercept normal page scrolling.
 let drag=null,suppress=false;
 launch.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,left:launch.getBoundingClientRect().left,top:launch.getBoundingClientRect().top,moved:false};});
 launch.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>8)drag.moved=true;if(!drag.moved)return;try{launch.setPointerCapture(e.pointerId)}catch(_){}const left=Math.max(4,Math.min(innerWidth-launch.offsetWidth-4,drag.left+dx)),top=Math.max(4,Math.min(innerHeight-launch.offsetHeight-4,drag.top+dy));launch.style.left=left+'px';launch.style.top=top+'px';launch.style.right='auto';launch.style.bottom='auto';panel.style.right=Math.max(4,innerWidth-left-launch.offsetWidth)+'px';panel.style.bottom=Math.min(innerHeight*.25,Math.max(8,innerHeight-top+5))+'px';});
 launch.addEventListener('pointerup',()=>{if(drag?.moved){suppress=true;setTimeout(()=>suppress=false,400);}drag=null;});launch.addEventListener('pointercancel',()=>{drag=null;});
 launch.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
 controls();
})(E);
})();
