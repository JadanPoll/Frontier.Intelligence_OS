// ==UserScript==
// @name         Intelligence OS — Patent Pocket
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.16
// @description  Search, read, annotate, compare and explore Google Patents without losing your place.
// @match        https://patents.google.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_addStyle
// @require      https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/21b2597d21841cf4e0eac0a7a25abf4ff0130218/Lexical/runtime.js
// @connect      raw.githubusercontent.com
// @run-at       document-idle
// ==/UserScript==
(function () {
'use strict';
const VERSION='0.1.16', KEY='patent-pocket-v1', ORIGIN=location.origin;
if (document.documentElement.dataset.ppActive) return;
document.documentElement.dataset.ppActive = VERSION;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const val=n=>n ? (n.getAttribute('content') || n.textContent || '').trim() : '';
const uniq=a=>[...new Set(a.filter(Boolean))];
const el=(tag,cls,txt)=>{const x=document.createElement(tag); if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x;};
const add=(parent,...children)=>{for(const c of children)if(c!=null)parent.append(c);return parent;};
const button=(txt,fn,title=txt)=>{const b=el('button','pp-btn',txt);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.onclick=e=>{e.stopPropagation();try{Promise.resolve(fn(e)).catch(report)}catch(err){report(err)}};return b;};
const verifiedUrl=(s)=>{if(!s)return "";try{const u=new URL(s,ORIGIN);return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}};
const link=(txt,url)=>{const a=el('a','pp-link',txt);const u=url&&verifiedUrl(url);if(u){a.href=u;a.target='_blank';a.rel='noopener noreferrer'}return a;};
function patent(s){try{const u=new URL(s,ORIGIN);if(u.origin!==ORIGIN)return null;const m=u.pathname.match(/^\/(?:patent\/)([A-Z]{2}[A-Z0-9]+)(?:\/([a-zA-Z-]+))?\/?$/i);if(!m)return null;return {id:m[1].toUpperCase(),path:'/patent/'+m[1].toUpperCase()+'/'+(m[2]||'en')};}catch{return null}}
function fromResult(s){return patent(s?.startsWith('patent/')?'/'+s:s)}
let state={lexicalDensity:10000,mode:'gallery',hideDownload:true,hideChart:true,saved:{},compare:[]};
let status='', statusError=false, toolbar, table, section, fingerprint='', rows=[], filter='', sort={key:'',dir:1}, overlay=null, viewToken=0;
const cache=new Map(), pending=new Map();
function loadState(raw){try{const d=typeof raw==='string'?JSON.parse(raw):raw;if(d&&typeof d==='object')return {...state,...d,saved:d.saved||{},compare:Array.isArray(d.compare)?d.compare.slice(0,4):[]}}catch{}return state}
function readStore(){try{return typeof GM_getValue==='function'?GM_getValue(KEY,'{}'):localStorage.getItem(KEY)}catch{return '{}'}}
state=loadState(readStore());
function persist(){try{const raw=JSON.stringify(state);if(typeof GM_setValue==='function')GM_setValue(KEY,raw);else localStorage.setItem(KEY,raw);return true}catch(e){report(e);return false}}
function setStatus(s,error=false){status=s;statusError=error;for(const node of $$('.pp-status')){node.textContent=s;node.classList.toggle('pp-error',error)}}
function report(e){const m=e?.message||String(e);console.warn('[Patent Pocket]',e);setStatus(m,true)}
function entry(r){return state.saved[r.id]||{id:r.id,path:r.path,title:r.title||r.id,star:false,notes:[]}}
function updateEntry(r,fn){const current=entry(r);const next={...current, title:r.title||current.title, notes:[...current.notes]};fn(next);if(next.star||next.notes.length)state.saved[r.id]=next;else delete state.saved[r.id];persist();refreshControls()}
function starred(r){return !!entry(r).star}
function selected(r){return state.compare.some(x=>x.id===r.id)}
function toggleStar(r){updateEntry(r,x=>x.star=!x.star)}
function toggleCompare(r){if(selected(r))state.compare=state.compare.filter(x=>x.id!==r.id);else {if(state.compare.length>=4){setStatus('Compare holds up to 4 patents. Remove one first.',true);return}state.compare.push({id:r.id,path:r.path,title:r.title||r.id})}persist();refreshControls()}
function refreshControls(){for(const b of $$('[data-pp-action]')){const r={id:b.dataset.ppId};let text;switch(b.dataset.ppAction){case 'star':text=starred(r)?'★':'☆';b.classList.toggle('pp-on',starred(r));b.setAttribute('aria-pressed',String(starred(r)));break;case 'notes':text='✎'+(entry(r).notes.length?' '+entry(r).notes.length:'');break;case 'compare':text=selected(r)?'✓':'⊞';b.classList.toggle('pp-on',selected(r));b.setAttribute('aria-pressed',String(selected(r)));break;case 'saved-count':text='Saved '+Object.keys(state.saved).length;break;case 'compare-count':text='Compare '+state.compare.length;break;}if(text!=null)b.textContent=text}}
function action(r,kind,fn,title){const b=button('',fn,title);b.dataset.ppId=r.id;b.dataset.ppAction=kind;return b}
function actions(r,read=true){const bar=el('div','pp-actions');if(read)add(bar,button('Read',()=>openReader(r),'Read patent in place'));add(bar,action(r,'star',()=>toggleStar(r),'Save patent'),action(r,'notes',()=>openNotes(r),'Open titled notes'),action(r,'compare',()=>toggleCompare(r),'Select for comparison'));return bar}
function copy(text){if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text).then(()=>setStatus('Copied')).catch(()=>copyFallback(text));return copyFallback(text)}
function copyFallback(text){const t=el('textarea');t.value=text;document.body.append(t);t.select();try{if(!document.execCommand('copy'))throw Error('Clipboard unavailable');setStatus('Copied')}finally{t.remove()}}
function exportSaved(){const data=Object.values(state.saved).map(r=>({...r,url:ORIGIN+r.path}));const blob=new Blob([JSON.stringify({version:VERSION,patents:data},null,2)],{type:'application/json'});const a=el('a');a.href=URL.createObjectURL(blob);a.download='patent-pocket-saved.json';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);setStatus('Exported '+data.length+' saved patents')}
const LEX_URL='https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/c378ae633a411fb2de48cf59fed9cbc5d0a9a6ee/Lexical/english.frequency.json';
const LEX_KEY='patent-pocket-lexical-opensubtitles-v3';
let lexicalRanks=null, lexicalPending=null;
function acceptLexicon(data,policy){
 if(data?.schema!=='lexical.frequency.v1'||!Array.isArray(data.words)||data.words.length!==20000||data.language!=='en'||data.sourceBlob!=='bbf5fa991058ff642732784b31af023f66462e1d')throw Error('Invalid lexical dataset');
 lexicalRanks=FKENLexical.createLexicon(data,policy);
}
async function loadLexicon(){
 if(lexicalRanks)return;
 if(lexicalPending)return lexicalPending;
 lexicalPending=(async()=>{
  const policyKey='patent-pocket-lexical-policy-v1';
  let old=null,cached=null;
  try{if(typeof GM_getValue==='function'){old=GM_getValue(policyKey,null);cached=GM_getValue(LEX_KEY,'');}}catch{}
  let policy=old?.policy;
  const read=async url=>{const r=await fetch(url,{credentials:'omit',cache:'no-cache'});if(!r.ok)throw Error('Lexical data HTTP '+r.status);return r.json()};
  if(!policy||Date.now()-old.at>300000){
   try{
    const base='https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Lexical/',stamp='?v='+Math.floor(Date.now()/300000);
    const [include,exclude]=await Promise.all([read(base+'inclusion.json'+stamp),read(base+'exclusion.json'+stamp)]);
    policy={include,exclude};FKENLexical.createLexicon({schema:'lexical.frequency.v1',words:[]},policy);
    try{if(typeof GM_setValue==='function')GM_setValue(policyKey,{at:Date.now(),policy});}catch{}
   }catch(e){if(!old?.policy)throw e;policy=old.policy;console.warn('[Patent Pocket lexical] Using cached lists',e);}
  }
  if(cached){try{acceptLexicon(JSON.parse(cached),policy);return;}catch{}}
  const data=await read(LEX_URL);acceptLexicon(data,policy);
  try{if(typeof GM_setValue==='function')GM_setValue(LEX_KEY,JSON.stringify(data))}catch{}
 })();
 try{await lexicalPending}finally{lexicalPending=null}
}
const lexicalSeen=new WeakMap();
function accentProse(root,allowLinks=false,enabled=true){
 const stamp=String(enabled&&lexicalRanks?state.lexicalDensity:0);
 if(root.dataset.ppLexStamp===stamp&&lexicalSeen.get(root)===root.textContent)return;
 root.dataset.ppLexStamp=stamp;lexicalSeen.set(root,root.textContent);
 for(const span of root.querySelectorAll('.pp-lex-word'))span.replaceWith(document.createTextNode(span.textContent));
 root.normalize();
 if(!enabled||!lexicalRanks||!state.lexicalDensity)return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
 while(walker.nextNode()){const n=walker.currentNode;if(!n.parentElement?.closest(allowLinks?'button,code,pre,sup,sub':'a,button,code,pre,sup,sub,h1,h2,h3,h4,h5,h6'))nodes.push(n)}
 for(const n of nodes){
  const text=n.nodeValue,frag=document.createDocumentFragment();let end=0,changed=false;
  for(const m of lexicalRanks.matches(text,state.lexicalDensity)){
   frag.append(document.createTextNode(text.slice(end,m.start)),el('span','pp-lex-word'+(m.override?' pp-lex-included':''),m.text));end=m.end;changed=true;
  }
  if(changed){frag.append(document.createTextNode(text.slice(end)));n.replaceWith(frag)}
 }
}
function refreshLexical(){
 for(const select of $$('[data-pp-lex-select]'))select.value=String(state.lexicalDensity);
 if(overlay)for(const root of $$('.pp-prose,.pp-lex-excerpt',overlay))accentProse(root);
 for(const root of $$('.pp-lex-text'))accentProse(root,true);
 // Only decorate Pocket-owned content; native results remain untouched.
}
function lexicalText(node){node.classList.add('pp-lex-text');accentProse(node,true);return node}
function lexicalControl(){
 const select=el('select','pp-input');select.dataset.ppLexSelect='1';select.title='Accent uncommon words';select.setAttribute('aria-label','Word accent density');
 for(const [v,label] of [[0,'Words: off'],[10000,'Words: sparse'],[3000,'Words: balanced'],[1000,'Words: dense']]){const o=el('option','',label);o.value=String(v);select.append(o)}
 select.value=String(state.lexicalDensity);
 const msg=el('span','pp-muted');const wrap=el('span','pp-row');add(wrap,select,msg);
 async function apply(){refreshLexical();if(!state.lexicalDensity){msg.textContent='';return}if(lexicalRanks){msg.textContent='';return}msg.textContent='Loading words…';try{await loadLexicon();msg.textContent='';refreshLexical()}catch(e){msg.textContent='Words unavailable';msg.title=e.message;console.warn('[Patent Pocket lexical]',e)}}
 select.onchange=()=>{state.lexicalDensity=Number(select.value);persist();apply()};
 apply();return wrap;
}
const CSS=`
.pp-lex-word{color:#8250b5}.pp-lex-word.pp-lex-included{color:#b85b0a}

.pp-ui,.pp-overlay,.pp-actions{font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#26333c;box-sizing:border-box}
.pp-ui *,.pp-overlay *,.pp-actions *{box-sizing:border-box}.pp-ui [hidden],.pp-overlay [hidden]{display:none!important}
.pp-btn{appearance:none;border:1px solid #cbd4d9;background:#fff;color:#26333c;border-radius:5px;padding:5px 9px;font:inherit;cursor:pointer;white-space:nowrap;min-height:30px;touch-action:manipulation}
.pp-btn:hover,.pp-btn:focus-visible{border-color:#13755b;color:#13755b}.pp-btn.pp-on,.pp-btn[aria-pressed=true]{color:#07624b;background:#e4f3eb;border-color:#a4cbbb}
.pp-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:8px 12px;background:#fff;border-bottom:1px solid #d9e0e3;margin-bottom:10px;width:100%;position:relative;z-index:1}
.pp-toolbar strong{margin-right:4px}.pp-actions{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:8px}.pp-actions .pp-btn{font-size:13px;min-height:32px;padding:4px 8px}
.pp-status{color:#57646d;font-size:12px;overflow-wrap:anywhere}.pp-status.pp-error{color:#a13c11;font-weight:600}
.pp-input{font:inherit;border:1px solid #bfc9ce;border-radius:4px;padding:7px 9px;background:#fff;min-width:0;color:#26333c}.pp-link{color:#1265a5;text-decoration:none}.pp-link:hover{text-decoration:underline}
html.pp-gallery #main,html.pp-table #main{flex:1 1 auto!important;width:auto!important}
html.pp-gallery #resultsLayout,html.pp-table #resultsLayout{width:100%!important;max-width:none!important}
html.pp-gallery #resultsContainer,html.pp-table #resultsContainer{max-width:1800px!important;margin:0 auto!important;flex:1 1 auto!important;width:auto!important;min-width:0!important}
html.pp-hide-chart #rightResult{display:none!important;flex:0 0 0!important;width:0!important}
html.pp-hide-download #count.search-results .headerButton{display:none!important}
html.pp-gallery section.style-scope.search-results{max-width:none!important}

html.pp-gallery search-result-item{display:block!important;padding:0!important;margin:0 0 16px!important;break-inside:avoid!important;-webkit-column-break-inside:avoid!important}
html.pp-gallery search-result-item article.result{height:auto!important;margin:0!important;background:#fff!important;border:1px solid #dce3e6!important;border-radius:8px!important;padding:14px!important}
html.pp-gallery search-result-item h3{font-size:16px!important;line-height:1.35!important}
html.pp-gallery search-result-item img.thumbnail{width:76px!important;height:76px!important;object-fit:contain!important}
html.pp-gallery search-result-item h4.metadata{display:flex!important;flex-wrap:wrap!important;gap:3px!important}
html.pp-table section.style-scope.search-results{max-width:none!important}
html.pp-gallery.pp-ready search-result-item[data-pp-valid="1"],html.pp-table.pp-ready search-result-item[data-pp-valid="1"]{display:none!important}
html:not(.pp-gallery) search-result-item .pp-actions{display:none!important}
#pp-database{overflow:auto;width:100%;background:#fff;margin-bottom:8px}
.pp-grid{border-collapse:collapse;width:100%;min-width:950px;table-layout:fixed;font-size:13px}
.pp-grid th,.pp-grid td{border-bottom:1px solid #dce3e6;text-align:left;vertical-align:top;padding:8px;overflow-wrap:break-word;word-break:normal}
.pp-grid th{background:#f2f5f6;color:#54616a;font-weight:600;position:sticky;top:0;z-index:1}.pp-grid th button{border:0;background:transparent;padding:0;cursor:pointer;font:inherit;color:inherit}
.pp-grid tr:nth-child(even){background:#f8fafb}.pp-grid td img{width:66px;height:66px;object-fit:contain;border:1px solid #e0e6e8;background:#fff;float:left;margin:0 8px 4px 0}
.pp-gallery-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:12px}.pp-gallery-grid>.pp-entry{border:1px solid #dce3e6;border-radius:8px;padding:12px;min-width:0}.pp-gallery-grid>.pp-entry>.pp-link{font-size:16px;line-height:1.35;font-weight:500}.pp-clamp{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pp-muted{color:#687680;font-size:12px}
.pp-overlay{position:fixed;inset:0;z-index:2147483100;background:#17293255;display:flex;align-items:center;justify-content:center;padding:clamp(4px,2vw,24px)}
.pp-dialog{background:#fff;border:1px solid #bcc9cf;box-shadow:0 10px 50px #17293233;border-radius:9px;display:flex;flex-direction:column;width:min(1200px,100%);height:min(88dvh,960px);min-height:0;overflow:hidden}
.pp-dialog.pp-wide{width:100%;height:95dvh}.pp-head{display:flex;flex-wrap:wrap;gap:8px;padding:10px 14px;border-bottom:1px solid #dce3e6;align-items:center}.pp-head h2{font-size:16px;line-height:1.3;margin:0;flex:1;min-width:150px;color:#1c2b34}.pp-tabs{display:flex;overflow-x:auto;gap:5px;padding:7px 12px;border-bottom:1px solid #dce3e6;flex-shrink:0}
.pp-content{flex:1;min-height:0;overflow:auto;padding:14px;overscroll-behavior:contain}.pp-content h3{font-size:16px;margin:16px 0 8px;color:#21353d}.pp-content h3:first-child{margin-top:0}.pp-content p{margin:0 0 10px;line-height:1.6}.pp-prose{max-width:100ch;margin:0;line-height:1.6}.pp-prose .description-paragraph,.pp-prose p{margin:0 0 10px}.pp-prose .pp-reference{font-size:.72em;vertical-align:super;line-height:0;color:inherit;font-weight:600;white-space:nowrap}.pp-prose span{display:inline}.pp-prose .claim-dependent{margin-left:15px}.pp-prose a{color:#1265a5}
.pp-fields{display:grid;grid-template-columns:minmax(110px,180px) minmax(0,1fr);gap:8px 14px;margin:12px 0}.pp-fields dt{color:#60717a}.pp-fields dd{margin:0;overflow-wrap:anywhere}
.pp-figure-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:7px;margin-bottom:12px}.pp-figure-grid button{white-space:normal}.pp-figure-grid img{display:block;width:100%;height:80px;object-fit:contain;background:#fff}.pp-big-image{display:block;max-width:100%;max-height:62vh;object-fit:contain;margin:12px auto;background:#fff}
.pp-callout{color:#13755b;text-decoration:underline dotted;cursor:pointer;background:none;border:0;padding:0;font:inherit}.pp-list{display:flex;flex-direction:column;gap:5px}.pp-entry{padding:9px 5px;border-bottom:1px solid #dce3e6;overflow-wrap:anywhere}.pp-row{display:flex;gap:7px;flex-wrap:wrap;align-items:center}.pp-entry h4{font-size:14px;margin:0 0 4px}
.pp-tree{padding-left:14px;border-left:1px solid #dce3e6;margin:5px 0}.pp-tree summary{cursor:pointer}.pp-note{width:100%;min-height:130px;resize:vertical}.pp-note-title{width:100%}
.pp-compare{display:flex;height:100%;overflow-x:auto;gap:10px}.pp-column{flex:1 0 350px;min-width:0;border:1px solid #dce3e6;border-radius:5px;display:flex;flex-direction:column;overflow:hidden}.pp-column>.pp-content{padding:10px}.pp-column h3{font-size:14px;margin:0}.pp-launch{position:fixed;left:12px;bottom:15px;z-index:2147483000;box-shadow:0 3px 12px #0002}
@media(max-width:600px){.pp-dialog{height:94dvh}.pp-head{padding:7px}.pp-content{padding:10px}.pp-fields{grid-template-columns:100px minmax(0,1fr)}.pp-column{flex-basis:85vw}.pp-toolbar{padding:6px}.pp-btn{min-height:36px}}
`;
if(typeof GM_addStyle==='function')GM_addStyle(CSS);else add(document.head, Object.assign(el('style'),{textContent:CSS}));
function setMode(mode){if(mode===state.mode)return;if(mode==='original'||state.mode==='original')resetPages();state.mode=mode;persist();fingerprint='';sync();}
function modeClasses(ready){const h=document.documentElement;h.classList.toggle('pp-gallery',state.mode==='gallery'&&ready);h.classList.toggle('pp-table',state.mode==='table'&&ready);h.classList.toggle('pp-ready',!!ready);h.classList.toggle('pp-hide-download',ready&&state.mode!=='original'&&state.hideDownload);h.classList.toggle('pp-hide-chart',ready&&state.mode!=='original'&&state.hideChart)}
function rowFromCard(card){
  const titleNode=$('.result-title',card), p=fromResult(titleNode?.getAttribute('data-result')||$('a[href^="/patent/"]',card)?.getAttribute('href'));
  if(!p)return null;
  const meta=$('h4.metadata',card), labels=meta?$$(':scope > span',meta).filter(n=>$('raw-html',n)).map(val):[];
  const dates=val($('h4.dates',card)), date=k=>dates.match(new RegExp(k+'\\s+(\\d{4}-\\d{2}-\\d{2})','i'))?.[1]||'';
  return {...p,title:val($('h3',titleNode||card))||p.id, inventor:labels[0]||'',assignee:labels[1]||'',priority:date('Priority'),filed:date('Filed'),published:date('Published')||date('Granted'),snippet:val($('div.flex > raw-html',card)),thumb:$('img.thumbnail',card)?.getAttribute('src')||'',card};
}
let pageKey='', pageRows=new Map(), pagePending=null, pageFooter=null, pageBlocked=false, lastNativeIds='', lastPageUrl='', lastSearchText='', pageTimer, pageMessage='', restoringScroll=false, pageCursor=null, nativePage=null, pagingEpoch=0, pageAbort=null, pageEnd=false;
function searchKey(){const u=new URL(location.href);for(const k of ['page','oq'])u.searchParams.delete(k);u.searchParams.sort();return u.pathname+u.search}
function searchText(){return ($('#searchInput')?.value||'').trim()}
function resetPages(){clearCheckpoint();pagingEpoch++;pageAbort?.abort();pageAbort=null;pageRows.clear();clearTimeout(pageTimer);pagePending=null;pageBlocked=false;pageEnd=false;pageCursor=nativePage=null;pageMessage='';lastNativeIds='';lastPageUrl='';lastSearchText='';pageKey='';fingerprint=''}
// Clear checkpoints left by older versions that navigated the whole document.
const CHECKPOINT='patent-pocket-paging.v1';
function clearCheckpoint(){try{sessionStorage.removeItem(CHECKPOINT)}catch{}}
// Bounded, local diagnostics. Avoid copying search terms or arbitrary page text.
const pagingTrace=[];let lastTraceState='';
function tracePage(event,detail={}){
 pagingTrace.push({at:new Date().toISOString(),event,...detail});
 if(pagingTrace.length>80)pagingTrace.shift();
}
function routeEvidence(){
 const u=new URL(location.href);
 return {path:u.pathname,page:u.searchParams.get('page'),parameterNames:[...new Set(u.searchParams.keys())].sort()};
}
function controlEvidence(n){
 if(!n)return null;
 const r=n.getBoundingClientRect(),icon=$('iron-icon',n);
 return {tag:n.tagName.toLowerCase(),role:n.getAttribute('role'),
  title:(n.title||n.getAttribute('aria-label')||'').slice(0,100),
  icon:String(n.getAttribute('icon')||n.icon||icon?.getAttribute('icon')||icon?.icon||'').slice(0,80),
  disabled:!!n.disabled||n.hasAttribute('disabled')||n.getAttribute('aria-disabled')==='true',
  visible:!!n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&!n.closest('[hidden]'),
  rect:[r.x,r.y,r.width,r.height].map(Math.round),
  wrapper:n.parentElement?.tagName.toLowerCase()||null};
}
function pagingEvidence(){
 const p=$('search-results search-paging')||$('search-paging');
 return {route:routeEvidence(),ready:document.readyState,visibility:document.visibilityState,
  searchInputPresent:!!$('#searchInput'),queryMatches:searchText()===lastSearchText,
  resultsRoot:!!$('search-results'),pagingRoot:!!p,
  cardCount:$$('search-results search-result-item').length,
  nativeCount:lastNativeIds.split('|').filter(Boolean).length,loaded:pageRows.size,
  pending:!!pagePending,blocked:pageBlocked,
  controls:p?$$('paper-icon-button,a,button,state-modifier',p).slice(0,16).map(controlEvidence):[]};
}
function traceState(){
 const state=pagingEvidence(),signature=JSON.stringify([state,lastNativeIds]);
 if(signature!==lastTraceState){lastTraceState=signature;tracePage('sync',{...state,ids:lastNativeIds.split('|').filter(Boolean)})}
}
function paginationDiagnostics(){
 return {version:VERSION,mode:state.mode,loaded:rows.length,nativeIds:lastNativeIds.split('|').filter(Boolean),
  pagination:{pending:!!pagePending,blocked:pageBlocked,message:pageMessage,cursor:pageCursor,end:pageEnd},
  snapshot:pagingEvidence(),trace:[...pagingTrace],cached:cache.size,pending:pending.size,status};
}
document.addEventListener('click',e=>{
 const p=$('search-paging');if(!p)return;
 const n=e.composedPath().find(x=>x?.nodeType===1&&p.contains(x)&&x.matches?.('paper-icon-button,a,button,state-modifier'));
 if(n)tracePage('native-click',{trusted:e.isTrusted,control:controlEvidence(n),route:routeEvidence()});
},true);
window.addEventListener('pagehide',()=>tracePage('pagehide',{route:routeEvidence()}));
window.addEventListener('pageshow',e=>tracePage('pageshow',{persisted:e.persisted,route:routeEvidence()}));
try{
 const resources=new PerformanceObserver(list=>{
  for(const e of list.getEntries()){
   let u;try{u=new URL(e.name)}catch{continue}
   if(u.origin!==location.origin||!u.pathname.startsWith('/xhr/'))continue;
   tracePage('resource',{path:u.pathname,initiator:e.initiatorType,durationMs:Math.round(e.duration),
    status:typeof e.responseStatus==='number'?e.responseStatus:null});
  }
 });
 resources.observe({type:'resource',buffered:true});
}catch{tracePage('resource-observer-unavailable')}
tracePage('startup',{route:routeEvidence()});
function nextButton(){
 const p=$('search-results search-paging');if(!p)return null;
 const visible=n=>n&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&!n.closest('[hidden]');
 const enabled=n=>visible(n)&&!n.disabled&&!n.hasAttribute('disabled')&&n.getAttribute('aria-disabled')!=='true'&&!n.closest('[disabled],[aria-disabled="true"]');
 const bs=$$('paper-icon-button',p).filter(visible);
 const icon=b=>String(b.getAttribute('icon')||b.icon||$('iron-icon',b)?.getAttribute('icon')||$('iron-icon',b)?.icon||'').split(':').pop();
 const explicit=bs.find(b=>/^(chevron-right|navigate-next|keyboard-arrow-right|arrow-forward)$/.test(icon(b))||/^next(?: page)?$/i.test(b.title||b.getAttribute('aria-label')||''));
 if(explicit)return enabled(explicit)?explicit:null;
 const named=$$('a,button,state-modifier',p).filter(visible).find(n=>/^next(?: page)?$/i.test((n.textContent||'').trim())||/^next(?: page)?$/i.test(n.title||n.getAttribute('aria-label')||''));
 if(named)return enabled(named)?named:null;
 // The AI Pill capture shows two visible paging arrows, with Next on the right.
 // Inspect both before filtering disabled controls; never mistake Previous for Next.
 if(bs.length===2){
  const right=[...bs].sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left)[1];
  return enabled(right)?right:null;
 }
 return null;
}
function scrollSnapshot(){
 const entries=[];for(let n=pageFooter?.parentElement;n;n=n.parentElement)if(n!==document.scrollingElement&&n.scrollHeight>n.clientHeight&&/auto|scroll/.test(getComputedStyle(n).overflowY))entries.push([n,n.scrollTop]);
 return {x:window.scrollX,y:window.scrollY,entries};
}
function restoreScroll(snapshot){
 restoringScroll=true;
 requestAnimationFrame(()=>{for(const [n,y] of snapshot.entries)if(n.isConnected)n.scrollTop=y;window.scrollTo(snapshot.x,snapshot.y);requestAnimationFrame(()=>{restoringScroll=false})});
}
function stopPaging(message,error=false){
 tracePage('stopped',{message,error,snapshot:pagingEvidence()});
 clearCheckpoint();clearTimeout(pageTimer);pagePending=null;pageBlocked=true;pageMessage=message;updatePager();if(error)setStatus(message,true);
}
function currentPage(){
 const n=Number(new URL(location.href).searchParams.get('page')||0);
 return Number.isSafeInteger(n)&&n>=0?n:0;
}
function queryUrl(page){
 const search=new URLSearchParams(location.search);
 search.delete('oq');search.set('page',String(page));
 const u=new URL('/xhr/query',location.origin);
 u.searchParams.set('url',search.toString());u.searchParams.set('exp','');return u;
}
function plainText(value){
 if(Array.isArray(value))return value.map(plainText).filter(Boolean).join(', ');
 if(value==null)return '';
 if(typeof value!=='string'&&typeof value!=='number')return '';
 const doc=new DOMParser().parseFromString(String(value),'text/html');
 return (doc.body.textContent||'').trim();
}
function rowFromHit(hit){
 const p=hit?.patent;if(!p)return null;
 const id=String(p.publication_number||String(hit.id||'').split('/').find(x=>/^[A-Z]{2}(?=[A-Z0-9]*[0-9])[A-Z0-9]+$/i.test(x))||'').toUpperCase();
 if(!/^[A-Z]{2}(?=[A-Z0-9]*[0-9])[A-Z0-9]+$/.test(id))return null;
 const thumb=typeof p.thumbnail==='string'?p.thumbnail:'';
 return {id,path:'/patent/'+id+'/'+(/^[a-z]{2}$/i.test(p.language||'')?p.language:'en'),
  title:plainText(p.title)||id,inventor:plainText(p.inventor),assignee:plainText(p.assignee),
  priority:plainText(p.priority_date),filed:plainText(p.filing_date),
  published:plainText(p.publication_date||p.grant_date),snippet:plainText(p.snippet),thumb};
}
async function loadNext(){
 if(pagePending||pageEnd||state.mode==='original'||overlay||!lastNativeIds)return;
 if(searchText()!==lastSearchText){stopPaging('Finish or clear the edited search before loading more');return}
 if(pageCursor===null){nativePage=pageCursor=currentPage()}
 if(pageCursor===nativePage&&!nextButton()){pageEnd=true;pageMessage='End of results';updatePager();return}
 const page=pageCursor+1,epoch=pagingEpoch,controller=new AbortController();
 pageAbort=controller;pagePending={page,key:pageKey,ids:lastNativeIds,query:searchText()};pageBlocked=false;pageMessage='';setStatus('');updatePager();
 tracePage('background-request',{page});
 const timeout=setTimeout(()=>controller.abort(),25000);
 try{
  const response=await fetch(queryUrl(page),{credentials:'same-origin',signal:controller.signal});
  if(!response.ok)throw Error('Google Patents HTTP '+response.status);
  const data=await response.json();
  if(!Array.isArray(data?.results?.cluster))throw Error('Unexpected search response');
  const hits=data.results.cluster.flatMap(c=>Array.isArray(c.result)?c.result:[]);
  const parsed=hits.map(rowFromHit).filter(Boolean);
  if(epoch!==pagingEpoch||pageKey!==searchKey()||state.mode==='original')return;
  const before=pageRows.size;
  for(const r of parsed)if(!pageRows.has(r.id))pageRows.set(r.id,r);
  pageCursor=page;
  const added=pageRows.size-before;
  tracePage('background-complete',{page,hits:hits.length,parsed:parsed.length,added});
  if(!added){
   pageEnd=true;pageMessage=hits.length&&!parsed.length?'Could not read the returned patents.':'End of results';
   if(hits.length&&!parsed.length){pageEnd=false;pageCursor=page-1;pageBlocked=true;}
  }
  const scroll=scrollSnapshot();rows=[...pageRows.values()];renderTable();fingerprint=state.mode+String.fromCharCode(10)+JSON.stringify(rows);restoreScroll(scroll);
  if(toolbar)$('.pp-loaded',toolbar).textContent=rows.length+' loaded';
 }catch(e){
  if(epoch!==pagingEpoch)return;
  pageBlocked=true;pageMessage=controller.signal.aborted?'Request timed out. Retry Next.':'Could not load next page. Retry Next.';
  setStatus(pageMessage,true);tracePage('background-failed',{page,error:String(e).slice(0,180)});
 }finally{
  clearTimeout(timeout);
  if(epoch===pagingEpoch){pagePending=null;pageAbort=null;updatePager();}
 }
}
function updatePager(){
 if(!pageFooter?.isConnected)return;
 const b=$('button',pageFooter),msg=$('.pp-pager-message',pageFooter);pageFooter.hidden=state.mode==='original';
 b.disabled=!!pagePending||!lastNativeIds||pageEnd;b.textContent=pagePending?'Loading more…':pageEnd?'End of results':pageBlocked?'Retry Next':'Load more';
 msg.textContent=pageMessage;
}
function maybeNext(event){
 if(event?.target!==document&&event?.target!==window&&event?.target?.nodeType===1&&pageFooter&&!event.target.contains(pageFooter))return;
 if(state.mode==='original'||pageBlocked||pagePending||overlay||filter||restoringScroll||!pageFooter?.isConnected)return;
 const rect=pageFooter.getBoundingClientRect();if(rect.top<innerHeight+250&&rect.bottom>=0)loadNext();
}
window.addEventListener('scroll',maybeNext,{passive:true,capture:true});
function sortedRows(){let data=rows.filter(r=>!filter||[r.id,r.title,r.inventor,r.assignee,r.snippet,r.priority,r.filed,r.published].join(' ').toLowerCase().includes(filter.toLowerCase()));if(sort.key)data=[...data].sort((a,b)=>String(a[sort.key]||'').localeCompare(String(b[sort.key]||''))*sort.dir);return data}
function renderTable(){if(!table)return;table.replaceChildren();table.hidden=state.mode==='original';table.style.display=state.mode==='original'?'none':'block';if(state.mode==='gallery'){
 const grid=el('div','pp-gallery-grid');
 for(const r of sortedRows()){const card=el('div','pp-entry');if(r.thumb&&verifiedUrl(r.thumb)){const im=el('img');im.src=verifiedUrl(r.thumb);im.loading='lazy';im.style.cssText='width:76px;height:76px;object-fit:contain;float:left;margin:0 10px 6px 0';card.append(im)}add(card,lexicalText(link(r.title,r.path)),el('div','pp-muted',r.id),el('div','pp-muted',[r.assignee,r.inventor,r.published].filter(Boolean).join(' · ')),lexicalText(el('div','pp-clamp',r.snippet)),actions(r));grid.append(card)}table.append(grid);if(!grid.children.length)table.append(el('p','pp-muted','No matching loaded patents.'));refreshControls();return}
 if(state.mode!=='table')return;
 const t=el('table','pp-grid'),cg=el('colgroup');for(const w of ['36%','18%','16%','30%']){const c=el('col');c.style.width=w;cg.append(c)}t.append(cg);
 const head=el('thead'),tr=el('tr');for(const [label,key] of [['Patent','title'],['Inventor / assignee','assignee'],['Dates','published'],['Snippet','snippet']]){const th=el('th');add(th,button(label+(sort.key===key?(sort.dir===1?' ↑':' ↓'):''),()=>{sort={key,dir:sort.key===key?-sort.dir:1};renderTable()}));tr.append(th)}head.append(tr);t.append(head);
 const body=el('tbody');for(const r of sortedRows()){const row=el('tr'),a=el('td'),b=el('td'),c=el('td'),d=el('td');if(r.thumb&&verifiedUrl(r.thumb)){const im=el('img');im.src=verifiedUrl(r.thumb);im.loading='lazy';im.alt='';a.append(im)}add(a,lexicalText(link(r.title,r.path)),el('div','pp-muted',r.id),actions(r));add(b,el('div','',r.inventor||'—'),el('div','pp-muted',r.assignee||'—'));add(c,el('div','',r.published||'—'),el('div','pp-muted',r.priority?'Priority '+r.priority:''),el('div','pp-muted',r.filed?'Filed '+r.filed:''));add(d,lexicalText(el('div','pp-clamp',r.snippet||'—')));if(r.snippet)d.title=r.snippet;add(row,a,b,c,d);body.append(row)}t.append(body);table.append(t);if(!body.children.length)table.append(el('p','pp-muted','No matching loaded patents.'));refreshControls();
}
function createToolbar(){toolbar=el('div','pp-ui pp-toolbar');toolbar.id='pp-toolbar';add(toolbar,el('strong','','Patent Pocket'),...['gallery','table','original'].map(m=>{const b=button(m==='table'?'Database':m[0].toUpperCase()+m.slice(1),()=>setMode(m));b.dataset.mode=m;return b}),action({id:''},'saved-count',openSaved,'Saved patents and notes'),action({id:''},'compare-count',openCompare,'Compare selected patents'));const input=el('input','pp-input');input.placeholder='Filter loaded patents';input.value=filter;input.oninput=()=>{filter=input.value;renderTable()};input.id='pp-local-filter';add(toolbar,input,button('Copy rows',()=>copy([['Patent','Title','Inventor','Assignee','Priority','Filed','Published','Snippet'].join('\t'),...sortedRows().map(r=>[r.id,r.title,r.inventor,r.assignee,r.priority,r.filed,r.published,r.snippet].map(x=>String(x||'').replace(/[\t\r\n]+/g,' ')).join('\t'))].join('\n'))),lexicalControl(),button('⋯',openSettings,'Settings and diagnostics'),el('span','pp-muted pp-loaded',''),el('span','pp-status',status));return toolbar}
function sync(){try{
 traceState();
 const cards=$$('search-results search-result-item').filter(c=>$('article.result',c));
 const nextSection=cards[0]?.parentElement, key=searchKey(), url=location.href;
 if(!nextSection){
  // Google briefly removes its result cards while replacing a page.
  if(pagePending&&key===pagePending.key&&(!searchText()||searchText()===pagePending.query))return;
  modeClasses(false);toolbar?.remove();table?.remove();pageFooter?.remove();resetPages();rows=[];toolbar=table=section=pageFooter=null;
  if(location.pathname.startsWith('/patent/'))mountLauncher();else $('#pp-launch')?.remove();return;
 }
 $('#pp-launch')?.remove();
 const next=cards.map(c=>{const r=rowFromCard(c);if(r)c.dataset.ppValid="1";else delete c.dataset.ppValid;return r}).filter(Boolean);
 if(!next.length){
  if(pagePending&&key===pagePending.key&&searchText()===pagePending.query)return;
  modeClasses(false);resetPages();rows=[];if(table)renderTable();if(toolbar){$('.pp-loaded',toolbar).textContent='0 loaded';updatePager()}return;
 }
 const ids=next.map(r=>r.id).join('|'), query=searchText()||(pagePending?.query??'');
 // Native navigation or a new search starts a fresh collection. Background
 // pages leave the native cards and URL unchanged.
 if(key!==pageKey||(lastNativeIds&&(url!==lastPageUrl||(ids!==lastNativeIds&&(query!==lastSearchText||!next.some(r=>lastNativeIds.split('|').includes(r.id)))))))resetPages();
 pageKey=key;
 if(ids!==lastNativeIds||url!==lastPageUrl)lastSearchText=query;
 lastNativeIds=ids;lastPageUrl=url;
 const before=pageRows.size;
 if(state.mode==='original')pageRows.clear();
 for(const r of next){const {card,...data}=r;pageRows.set(r.id,data)}

 const sig=state.mode+'\n'+JSON.stringify([...pageRows.values()]);
 if(section!==nextSection||!toolbar?.isConnected||!table?.isConnected||!pageFooter?.isConnected){
  $$('#pp-toolbar,#pp-database,#pp-pager').forEach(n=>n.remove());section=nextSection;
  table=el('div','pp-ui');table.id='pp-database';pageFooter=el('div','pp-ui pp-row');pageFooter.id='pp-pager';pageFooter.style.cssText='justify-content:center;padding:12px';
  add(pageFooter,button('Load more',loadNext),el('span','pp-muted pp-pager-message'));section.before(createToolbar(),table,pageFooter);fingerprint='';
 }
 rows=[...pageRows.values()];
 // Render successfully before hiding any native result.
 if(sig!==fingerprint){renderTable();fingerprint=sig}
 modeClasses(true);refreshLexical();
 for(const b of $$('[data-mode]',toolbar)){b.classList.toggle('pp-on',b.dataset.mode===state.mode);b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode))}
 $('#pp-local-filter',toolbar).hidden=state.mode==='original';$('.pp-loaded',toolbar).textContent=rows.length+' loaded'+(cards.length!==next.length?' · '+(cards.length-next.length)+' unparsed (native)':'');refreshControls();updatePager();

 }catch(e){modeClasses(false);if(table){table.hidden=true;table.style.display='none'}fingerprint='';pageBlocked=true;clearTimeout(pageTimer);pagePending=null;pageMessage='Result synchronization failed';updatePager();report(e)}}
function mountLauncher(){if($('#pp-launch'))return;const p=patent(location.pathname);if(!p)return;const b=button('Patent Pocket',()=>{const title=val($('h1'))||document.title.replace(/\s*-\s*Google Patents$/,'')||p.id;openReader({...p,title})});b.id='pp-launch';b.classList.add('pp-launch','pp-ui');document.body.append(b)}
const prop=(p,r)=>$('[itemprop="'+p+'"]',r);
const props=(p,r)=>$$('[itemprop="'+p+'"]',r);
const rGroups={backwardReferencesOrig:'Cited patents',forwardReferencesOrig:'Citing patents',backwardReferencesFamily:'Family — cited patents',forwardReferencesFamily:'Family — citing patents',backwardReferences:'Cited references (other)',forwardReferences:'Citing references (other)',docdbFamily:'Also published as',similarDocuments:'Similar patents'};
function parseRecord(html,requested){
 const doc=new DOMParser().parseFromString(html,'text/html'),root=$('article.result',doc);if(!root)throw Error('Google did not return a patent record.');
 const boundary=prop('links',root), firstDL=$('dl',root);
 const own=n=>boundary?!!(boundary.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_PRECEDING):!!firstDL?.contains(n);
 const ownP=p=>props(p,root).filter(own);
 const id=val(ownP('publicationNumber')[0]||prop('publicationNumber',firstDL||root));
 if(!id||id.replace(/\s/g,'').toUpperCase()!==requested.id)throw Error('Record identity mismatch: expected '+requested.id+', received '+(id||'unknown'));
 const fields={};for(const [k,p] of [['Inventors','inventor'],['Current assignee','assigneeCurrent'],['Original assignee','assigneeOriginal'],['Application number','applicationNumber'],['Priority date','priorityDate'],['Filing date','filingDate'],['Publication date','publicationDate'],['Prior art keywords','priorArtKeywords']]){const v=uniq(ownP(p).map(val)).join(', ');if(v)fields[k]=v}
 const legal=ownP('legalStatusIfi')[0];if(legal){const s=val(prop('status',legal));if(s)fields['Legal status (Google)']=s}
 const events=ownP('events').map(n=>({date:val(prop('date',n)),title:val(prop('title',n))})).filter(x=>x.title);
 const content=p=>$('[itemprop="'+p+'"] [itemprop="content"]',root);
 const images=$$('li[itemprop="images"]',root).map((n,i)=>({i,thumb:prop('thumbnail',n)?.getAttribute('src')||'',full:val(prop('full',n)),calls:props('callouts',n).map(c=>({id:val(prop('id',c)),label:val(prop('label',c)),page:val(prop('figurePage',c))}))})).filter(x=>x.thumb||x.full);
 const chains=$$('ul[itemprop="classifications"]',root).map(n=>$$(':scope > li[itemprop="classifications"]',n).map(c=>({code:val(prop('Code',c)),description:val(prop('Description',c))})).filter(c=>c.code)).filter(x=>x.length);
 const definitions=$$('li[itemprop="definitions"]',root).map(n=>({subject:val(prop('subject',n)),definition:val(prop('definition',n))})).filter(x=>x.subject);
 const landscapes=uniq($$('li[itemprop="landscapes"]',root).map(n=>val(prop('name',n))));
 const relations={};for(const [key,label] of Object.entries(rGroups)){const seen=new Set();const list=[];for(const n of $$('tr[itemprop="'+key+'"]',root)){const a=$('a[href^="/patent/"]',n),p=patent(a?.getAttribute('href'));if(!p||seen.has(p.id))continue;seen.add(p.id);list.push({...p,title:val(prop('title',n))||p.id,date:val(prop('publicationDate',n)),assignee:val(prop('assigneeOriginal',n))})}if(list.length)relations[label]=list}
 const pdf=prop('pdfLink',root)?.getAttribute('href')||'';
 return {...requested,title:val(prop('title',root))||requested.title||requested.id,fields,events,pdf,images,chains,definitions,landscapes,relations,abstract:content('abstract'),description:content('description'),claims:content('claims'),infoWarning:!boundary?'Metadata boundary missing; information limited to first metadata list.':''};
}
async function fetchRecord(r){if(cache.has(r.id))return cache.get(r.id);if(pending.has(r.id))return pending.get(r.id);const job=(async()=>{const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),20000);try{const u=new URL('/xhr/result',ORIGIN);u.searchParams.set('id',r.path.slice(1));u.searchParams.set('qs','');u.searchParams.set('exp','');const response=await fetch(u,{credentials:'same-origin',signal:ac.signal});if(!response.ok)throw Error('Google Patents HTTP '+response.status);const data=parseRecord(await response.text(),r);cache.set(r.id,data);if(cache.size>20)cache.delete(cache.keys().next().value);return data}finally{clearTimeout(timer)}})();pending.set(r.id,job);try{return await job}finally{pending.delete(r.id)}}
function closeOverlay(){viewToken++;overlay?.remove();overlay=null}
function dialog(title,wide=false){closeOverlay();overlay=el('div','pp-overlay');const box=el('div','pp-dialog'+(wide?' pp-wide':''));box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);const head=el('div','pp-head'),h=el('h2','',title),tools=el('div','pp-row'),tabs=el('div','pp-tabs'),body=el('div','pp-content');add(head,h,tools,button('×',closeOverlay,'Close Patent Pocket'),el('span','pp-status',status));add(box,head,tabs,body);overlay.append(box);overlay.onclick=e=>{if(e.target===overlay)closeOverlay()};document.body.append(overlay);return {head,h,tools,tabs,body,token:viewToken}}
function empty(parent,msg='Not available in this record.'){parent.append(el('p','pp-muted',msg))}
function tabset(ui,tabs,active,render){ui.tabs.replaceChildren();for(const key of tabs){const b=button(key,()=>tabset(ui,tabs,key,render));b.classList.toggle('pp-on',active===key);b.setAttribute('aria-pressed',String(active===key));ui.tabs.append(b)}ui.body.replaceChildren();ui.body.scrollTop=0;render(active)}
function imageName(s){try{return decodeURIComponent(new URL(s,ORIGIN).pathname.split('/').pop())}catch{return ''}}
function matchingImages(r,n){const id=n.getAttribute('id')||'',label=n.getAttribute('label')||'',files=(n.getAttribute('filenames')||'').split(/[,\s]+/).map(imageName).filter(Boolean);
 const fileMatches=files.length?r.images.filter(im=>files.includes(imageName(im.full))||files.includes(imageName(im.thumb))):[];
 if(fileMatches.length)return fileMatches;return r.images.filter(im=>im.calls.some(c=>id&&c.id===id&&(!label||!c.label||c.label===label)))}
const safeTags=new Set(['DIV','P','SPAN','B','STRONG','I','EM','UL','OL','LI','TABLE','THEAD','TBODY','TR','TD','TH','SUP','SUB','BR','PRE','CODE','H1','H2','H3','H4','H5','H6','DL','DT','DD']);
// Keep unknown patent markup inline. Only structural elements create blocks.
function safeProse(node,r,onFigure){
 const frag=document.createDocumentFragment();if(!node)return frag;
 const referenceMode=node===r.description;
 function ordinaryWord(w){return /^(?:figs?|figures?|claims?|sections?|versions?|about|at|of|to|from|by|in|for|is|are|or|and|the|a|an|with|between|over|under|up|least|than|number|approximately)$/i.test(w)}
 function proseText(text){
  if(!referenceMode)return document.createTextNode(text);
  const out=document.createDocumentFragment();let end=0;
  const pattern=/\b([A-Za-z][A-Za-z0-9'’-]*)([ \t\u00a0]+)(\d{2,3}[A-Za-z]?)(?![\w]|\.\d)(?=$|[\s,.;:)])/g;
  const ordinary=/^(?:figs?|figures?|claims?|sections?|versions?|about|at|of|to|from|by|in|for|is|are|or|and|the|a|an|with|between|over|under|up|least|than|number|approximately)$/i;
  for(const m of text.matchAll(pattern)){
   if(ordinary.test(m[1]))continue;
   out.append(document.createTextNode(text.slice(end,m.index)+m[1]+m[2]));
   const sup=el('sup','pp-reference',m[3]);sup.title='Reference numeral '+m[3];out.append(sup);
   end=m.index+m[0].length;
  }
  out.append(document.createTextNode(text.slice(end)));return out;
 }
 function clone(n,inCode=false){
  if(n.nodeType===3)return inCode?document.createTextNode(n.nodeValue):proseText(n.nodeValue);
  if(n.nodeType!==1)return null;
  if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','NOSCRIPT','SVG','IMG','VIDEO','AUDIO','INPUT','BUTTON','FORM','META','LINK'].includes(n.tagName))return null;
  if(n.tagName==='FIGURE-CALLOUT'){const matches=matchingImages(r,n);if(matches.length&&onFigure){const b=el('button','pp-callout',val(n));b.type='button';b.title='See matching drawing';b.onclick=()=>onFigure(matches[0],n);return b}return document.createTextNode(val(n))}
  if(n.tagName==='A'){const h=n.getAttribute('href');if(h&&verifiedUrl(h))return link(val(n),h)}
  const tag=n.tagName==='HEADING'?'h3':safeTags.has(n.tagName)?n.tagName.toLowerCase():
    ['DESCRIPTION-PARAGRAPH','CLAIM'].includes(n.tagName)?'div':'span';
  const next=el(tag);
  if(n.classList.contains('claim-dependent'))next.classList.add('claim-dependent');
  if(n.classList.contains('description-paragraph'))next.classList.add('description-paragraph');
  const literal=inCode||['SUP','SUB','CODE','PRE','H1','H2','H3','H4','H5','H6'].includes(n.tagName);
  for(const c of n.childNodes){const q=clone(c,literal);if(q)next.append(q)}return next;
 }
 for(const c of node.childNodes){const q=clone(c);if(q)frag.append(q)}
 // References often follow an inline element in a separate text node.
 if(referenceMode){
  const walker=document.createTreeWalker(frag,NodeFilter.SHOW_TEXT), texts=[];
  while(walker.nextNode())texts.push(walker.currentNode);
  let previous='';
  for(const t of texts){
   const value=t.nodeValue, m=value.match(/^([ \t\u00a0]+)(\d{2,3}[A-Za-z]?)(?![\w]|\.\d)(?=$|[\s,.;:)])/);
   const word=previous.match(/([A-Za-z][A-Za-z0-9'’-]*)$/)?.[1];
   if(m&&word&&!ordinaryWord(word)&&!t.parentElement?.closest('sup,sub,code,pre,button,h1,h2,h3,h4,h5,h6')){
    const part=document.createDocumentFragment(),sup=el('sup','pp-reference',m[2]);
    sup.title='Reference numeral '+m[2];part.append(document.createTextNode(m[1]),sup,document.createTextNode(value.slice(m[0].length)));t.replaceWith(part);
   }
   if(value)previous=value;
  }
 }
 return frag;
}
function heading(p,t){p.append(el('h3','',t))}
function summary(p,r){if(r.infoWarning)p.append(el('p','pp-error',r.infoWarning));if(r.abstract){heading(p,'Abstract');const prose=el('div','pp-prose');prose.append(safeProse(r.abstract,r));accentProse(prose);p.append(prose)}
 const dl=el('dl','pp-fields');for(const [k,v] of Object.entries(r.fields))add(dl,el('dt','',k),el('dd','',v));p.append(dl);if(r.events.length){heading(p,'Timeline');for(const e of r.events)add(p,el('div','pp-entry',e.date+'  '+e.title))}if(r.landscapes.length){heading(p,'Landscapes');p.append(el('p','',r.landscapes.join(' · ')))}}
function renderProse(p,r,key,onFigure){const n=r[key];if(!n)return empty(p);const wrap=el('div','pp-prose');if(key==='description'){const hs=$$('heading',n);if(hs.length){const jump=el('select','pp-input');jump.setAttribute('aria-label','Jump to description section');const o=el('option','','Jump to section…');o.value='';jump.append(o);hs.forEach((h,i)=>{const x=el('option','',val(h));x.value=String(i);jump.append(x)});jump.onchange=()=>{if(jump.value!=='')$$('h3',wrap)[Number(jump.value)]?.scrollIntoView({block:'start'})};p.append(jump)}}wrap.append(safeProse(n,r,onFigure));accentProse(wrap);p.append(wrap)}
function renderFigures(p,r,chosen,call){
 if(!r.images.length)return empty(p,'No drawings returned.');const grid=el('div','pp-figure-grid'),detail=el('div');p.append(grid,detail);
 function choose(im,sourceCall){detail.replaceChildren();for(const b of grid.children)b.classList.toggle('pp-on',b.dataset.i===String(im.i));const img=el('img','pp-big-image');img.alt='Patent drawing '+(im.i+1);img.src=verifiedUrl(im.full||im.thumb);img.onerror=()=>{if(im.thumb&&img.src!==verifiedUrl(im.thumb))img.src=verifiedUrl(im.thumb)};add(detail,link('Open original drawing',im.full||im.thumb),img);const matching=[];for(const root of [r.description,r.claims])if(root)for(const n of $$('figure-callout',root)){if(matchingImages(r,n).some(x=>x.i===im.i))matching.push(n)}
 const bar=el('div','pp-row');const uniqueCalls=im.calls.filter((c,i,a)=>a.findIndex(x=>x.id===c.id&&x.label===c.label)===i);let chosenId=sourceCall?.getAttribute('id')||'';const excerpts=el('div');function show(id){chosenId=id;excerpts.replaceChildren();for(const b of bar.children)b.classList.toggle('pp-on',b.dataset.call===id);const found=matching.filter(n=>!id||n.getAttribute('id')===id);const paras=uniq(found.map(n=>n.closest('div.description-paragraph, div.claim, p')||n.parentElement));heading(excerpts,'Linked source passages'+(paras.length?' ('+paras.length+')':''));if(!paras.length)empty(excerpts,'No explicit figure-callout linkage in source text.');let shown=0;const appendMore=()=>{for(const n of paras.slice(shown,shown+20)){const x=el('div','pp-entry pp-lex-excerpt');x.append(safeProse(n,r));accentProse(x);excerpts.insertBefore(x,more)}shown+=20;more.hidden=shown>=paras.length};const more=button('Show more passages',appendMore);excerpts.append(more);appendMore()}
 const all=button('All labels',()=>show(''));all.dataset.call='';bar.append(all);for(const c of uniqueCalls){const b=button([c.id,c.label].filter(Boolean).join(' · ')||'Label',()=>show(c.id));b.dataset.call=c.id;bar.append(b)}add(detail,bar,excerpts);show(chosenId)}
 for(const im of r.images){const b=button('',()=>choose(im),'Drawing '+(im.i+1));b.dataset.i=String(im.i);const x=el('img');x.alt='';x.loading='lazy';x.src=verifiedUrl(im.thumb||im.full);add(b,x,el('span','','Drawing '+(im.i+1)));grid.append(b)}choose(chosen||r.images[0],call);
}
function renderClass(p,r){if(!r.chains.length)return empty(p);const tree=new Map();for(const chain of r.chains){let map=tree;for(const c of chain){if(!map.has(c.code))map.set(c.code,{...c,children:new Map()});map=map.get(c.code).children}}
 const cpcLink=c=>link(c,'/?q='+encodeURIComponent('CPC='+c));function render(parent,map,depth){for(const n of map.values()){const branch=el(n.children.size?'details':'div','pp-tree');const line=el(n.children.size?'summary':'div');add(line,cpcLink(n.code),document.createTextNode(' '+n.description));branch.append(line);if(n.children.size){branch.open=depth<2;render(branch,n.children,depth+1)}parent.append(branch)}}render(p,tree,0)}
function relations(p,r,open){const groups=Object.entries(r.relations);if(!groups.length)return empty(p,'No patent relationships returned.');const input=el('input','pp-input');input.placeholder='Filter relationships';const list=el('div','pp-list');p.append(input,list);
 function draw(){list.replaceChildren();const q=input.value.toLowerCase();for(const [name,data] of groups){const visible=data.filter(x=>[x.id,x.title,x.assignee,x.date].join(' ').toLowerCase().includes(q));if(!visible.length)continue;const box=el('details','pp-entry');box.open=!!q||name==='Cited patents';box.append(el('summary','',name+' ('+visible.length+')'));const content=el('div','pp-list');let offset=0;const more=button('Show 40 more',()=>page());function page(){for(const item of visible.slice(offset,offset+40)){const row=el('div','pp-entry');add(row,button(item.id,()=>open(item),'Read related patent '+item.id),document.createTextNode(' '+item.title),el('div','pp-muted',[item.date,item.assignee].filter(Boolean).join(' · ')),link('Original',item.path));content.insertBefore(row,more)}offset+=40;more.hidden=offset>=visible.length}content.append(more);box.append(content);box.addEventListener('toggle',()=>{if(box.open&&!offset)page()});if(box.open)page();list.append(box)}}input.oninput=draw;draw()}
function panels(r){return ['Summary','Description','Claims','Figures ('+r.images.length+')','Classification','Relationships','Definitions']}
function renderPanel(p,r,key,figure,related,chosen,call){if(key==='Summary')summary(p,r);else if(key==='Description'||key==='Claims')renderProse(p,r,key.toLowerCase(),figure);else if(key.startsWith('Figures'))renderFigures(p,r,chosen,call);else if(key==='Classification')renderClass(p,r);else if(key==='Relationships')relations(p,r,related);else if(key==='Definitions'){if(!r.definitions.length)empty(p);for(const d of r.definitions){const x=el('div','pp-entry');add(x,lexicalText(el('strong','',d.subject)),lexicalText(el('div','',d.definition)));p.append(x)}}}
async function openReader(record,history=[]){const ui=dialog(record.title||record.id);add(ui.tools,link('Original',record.path),actions(record,false));ui.tabs.hidden=true;ui.body.append(el('p','pp-muted','Loading '+record.id+'…'));refreshControls();try{const r=await fetchRecord(record);if(ui.token!==viewToken)return;ui.h.textContent=r.title+' · '+r.id;ui.tools.replaceChildren();if(history.length)ui.tools.append(button('← Back',()=>openReader(history.at(-1),history.slice(0,-1))));add(ui.tools,link('Original',r.path),r.pdf?link('PDF',r.pdf):null,actions(r,false),lexicalControl());ui.tabs.hidden=false;const all=panels(r);let chosen=null,call=null;const draw=k=>renderPanel(ui.body,r,k,(im,n)=>{chosen=im;call=n;tabset(ui,all,all[3],draw)},item=>openReader(item,[...history,record]),chosen,call);tabset(ui,all,'Summary',draw);refreshControls()}catch(e){if(ui.token!==viewToken)return;ui.body.replaceChildren(el('p','pp-error',e.message),button('Retry',()=>openReader(record,history)),link(' Open original',record.path));report(e)}}
function openNotes(r,back){const ui=dialog('Notes · '+(r.title||r.id));add(ui.tools,link('Original',r.path),button('Read',()=>openReader(r)),back?button('Back',back):null);ui.tabs.hidden=true;let editing=null;const list=el('div','pp-list'),title=el('input','pp-input pp-note-title'),body=el('textarea','pp-input pp-note');title.placeholder='Note title';body.placeholder='Write a note…';const save=button('Add note',()=>{const t=title.value.trim(),b=body.value.trim();if(!t||!b){msg.textContent='Enter a title and note.';return}updateEntry(r,x=>{const note={id:editing||Date.now().toString(36)+Math.random().toString(36).slice(2,7),title:t,text:b,updated:new Date().toISOString()};const i=x.notes.findIndex(n=>n.id===editing);if(i>=0)x.notes[i]=note;else x.notes.push(note)});reset();draw()});const msg=el('span','pp-status');const reset=()=>{editing=null;title.value='';body.value='';save.textContent='Add note';msg.textContent=''};function draw(){list.replaceChildren();const notes=entry(r).notes;if(!notes.length)empty(list,'No notes yet.');for(const n of notes){const x=el('div','pp-entry');const p=el('p','',n.text);p.style.whiteSpace='pre-wrap';add(x,el('h4','',n.title),p,button('Edit',()=>{editing=n.id;title.value=n.title;body.value=n.text;save.textContent='Save changes';title.focus()}),button('Delete',()=>{if(confirm('Delete note "'+n.title+'"?')){updateEntry(r,x=>x.notes=x.notes.filter(y=>y.id!==n.id));if(editing===n.id)reset();draw()}}),button('Copy',()=>copy(n.title+'\n'+n.text+'\n'+ORIGIN+r.path)));list.append(x)}}add(ui.body,list,headingNode('New / edit note'),title,body,el('div','pp-row'));add(ui.body.lastChild,save,button('Clear',reset),msg);draw()}
function headingNode(s){return el('h3','',s)}
function openSaved(){const ui=dialog('Saved patents');ui.tabs.hidden=true;add(ui.tools,button('Export JSON',exportSaved),button('Copy notes',()=>copy(Object.values(state.saved).map(r=>r.title+'\n'+ORIGIN+r.path+'\n'+r.notes.map(n=>'## '+n.title+'\n'+n.text).join('\n\n')).join('\n\n'))));const input=el('input','pp-input');input.placeholder='Filter saved titles and notes';const list=el('div','pp-list');add(ui.body,input,list);function draw(){list.replaceChildren();const q=input.value.toLowerCase();const data=Object.values(state.saved).filter(r=>[r.title,r.id,...r.notes.flatMap(n=>[n.title,n.text])].join(' ').toLowerCase().includes(q));if(!data.length)empty(list,'No matching saved patents.');for(const r of data){const item=el('div','pp-entry');add(item,lexicalText(link(r.title,r.path)),el('div','pp-muted',r.id+' · '+r.notes.length+' notes'),actions(r));for(const n of r.notes)item.append(button(n.title,()=>openNotes(r,openSaved),'Open notes: '+n.title));list.append(item)}refreshControls()}input.oninput=draw;draw()}
async function openCompare(){const selectedRecords=[...state.compare],ui=dialog('Compare patents',true);add(ui.tools,button('Clear selection',()=>{state.compare=[];persist();refreshControls();openCompare()}));if(selectedRecords.length<2){ui.tabs.hidden=true;empty(ui.body,'Select 2–4 patents using ⊞ on any result, reader or saved patent.');for(const r of selectedRecords)add(ui.body,el('div','pp-entry',r.title),button('Remove '+r.id,()=>{toggleCompare(r);openCompare()}));return}
 ui.tools.append(lexicalControl());const views=['Summary','Description','Claims','Figures','Classification','Relationships'];let results=selectedRecords.map(r=>({record:r,loading:true})),active='Summary';function draw(){const columns=el('div','pp-compare');for(const x of results){const col=el('div','pp-column'),head=el('div','pp-head'),content=el('div','pp-content');add(head,el('h3','',x.data?.title||x.record.title),link(x.record.id,x.record.path),button('×',()=>{toggleCompare(x.record);openCompare()},'Remove from comparison'));add(col,head,content);if(x.loading)empty(content,'Loading…');else if(x.error)add(content,el('p','pp-error',x.error),button('Retry',()=>load(x)));else renderPanel(content,x.data,active,im=>{content.replaceChildren();renderFigures(content,x.data,im)},r=>openReader(r));columns.append(col)}ui.body.replaceChildren(columns);ui.body.style.padding='8px';ui.body.style.overflow='hidden'}function select(k){active=k;draw()}tabset(ui,views,active,select);async function load(x){x.loading=true;x.error='';draw();try{x.data=await fetchRecord(x.record)}catch(e){x.error=e.message}finally{x.loading=false;if(ui.token===viewToken)draw()}}for(const x of results)load(x)}
function openSettings(){const ui=dialog('Patent Pocket · v'+VERSION);ui.tabs.hidden=true;for(const [key,label] of [['hideChart','Hide native summary chart'],['hideDownload','Hide native export control']]){const line=el('label','pp-row'),c=el('input');c.type='checkbox';c.checked=state[key];c.onchange=()=>{state[key]=c.checked;persist();sync()};add(line,c,document.createTextNode(label));ui.body.append(line)}add(ui.body,headingNode('Diagnostics'),el('p','pp-muted',status||'No reported errors.'),button('Copy diagnostics',()=>copy(JSON.stringify(paginationDiagnostics(),null,2))),headingNode('Data'),button('Export saved patents & notes',exportSaved))}
let debounce;const isOwn=n=>n.nodeType===1&&!!n.closest?.('.pp-ui,.pp-overlay,.pp-actions');
const observer=new MutationObserver(changes=>{if(changes.every(m=>isOwn(m.target)||([...m.addedNodes,...m.removedNodes].length&&[...m.addedNodes,...m.removedNodes].every(isOwn))))return;clearTimeout(debounce);debounce=setTimeout(sync,200)});
observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-result']});
window.addEventListener('popstate',()=>{fingerprint='';sync()});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay)closeOverlay()});
if(typeof GM_addValueChangeListener==='function')GM_addValueChangeListener(KEY,(_k,_old,v,remote)=>{if(remote){const previous=state.mode;state=loadState(v);if(previous!==state.mode&&(previous==='original'||state.mode==='original'))resetPages();fingerprint='';sync();refreshControls();refreshLexical()}});
$$('#pp-toolbar,#pp-database,#pp-pager').forEach(n=>n.remove());
clearCheckpoint();sync();
})();

