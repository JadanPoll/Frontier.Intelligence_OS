// ==UserScript==
// @name         ChatGPT Lite Lab
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.6.0
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @description  On-demand native directory and literal-text reader. No polling.
// @match        https://chatgpt.com/*
// @run-at       document-start
// @inject-into  content
// @grant        none
// @noframes
// ==/UserScript==
(()=>{
  'use strict';
  if(window.top!==window)return;
  const V='0.6.0',KEY='fios.chatgpt-lite.',docs=new Map(),directory=new Map();
  const editor='[data-chatgpt-composer] [data-composer-markdown][contenteditable="true"],#prompt-textarea[contenteditable="true"]';
  let host,ui,handle,panel,status,reader,select,text,note,open,report,drag=null,suppress=false;
  const metrics={collections:0,captures:0,skippedCaptures:0,lastCapture:null};
  function route(v=location.href){
    try{
      const u=new URL(v,location.href);
      if(u.origin!==location.origin||u.searchParams.get('temporary-chat')==='true')return null;
      return /^\/(?:c\/[^/]+|g\/g-p-[^/]+\/(?:project|c\/[^/]+))\/?$/.test(u.pathname)?u.pathname.replace(/\/$/,''):null;
    }catch{return null;}
  }
  const kind=p=>!p?'other':p.endsWith('/project')?'project':'chat';
  const key=p=>kind(p)==='chat'?'chat:'+p.split('/').at(-1):p;
  const project=p=>p?.match(/^\/g\/([^/]+)\/(?:c\/|project)/)?.[1]||'';
  const anchorPath=a=>{const h=a?.getAttribute('href');return h&&!/^[#?]/.test(h)?route(a.href):null;};
  const clear=()=>{docs.clear();directory.clear();report=null;};
  function busy(){
    if(document.hidden)return 'page-hidden';
    if(document.querySelector('[role="dialog"][aria-modal="true"]'))return 'open-dialog';
    if([...document.querySelectorAll(editor)].some(e=>e.textContent?.trim()||e.querySelector('img,video,[data-attachment-id]')))return 'unsent-draft';
    if(document.querySelector('[data-chatgpt-composer] [data-composer-attachments] > *,[data-scroll-root][data-stream-active],button[data-testid="stop-button"],button[data-testid="composer-stop-button"],button[aria-label*="Stop generating"],[data-chatgpt-composer] button[aria-label="Stop"],[data-turn-key] [data-talvt-turn-state]:not([data-talvt-turn-state="complete"])'))return 'active-stream-or-attachment';
    return null;
  }
  function collect(){
    if(!route()){clear();return new Set();}
    metrics.collections++;
    const observed=new Set();
    for(const a of document.querySelectorAll('a[href]')){
      const p=anchorPath(a);
      if(!p||a.target&&a.target!=='_self')continue;
      const title=(a.textContent||a.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,160);
      if(!title||/^skip to (?:main )?content$/i.test(title))continue;
      const k=key(p),old=directory.get(k);observed.add(k);
      if(old?.path.startsWith('/g/')&&!p.startsWith('/g/'))continue;
      directory.set(k,{path:p,title});
    }
    const p=route(),k=key(p);
    if(kind(p)==='chat'&&!directory.has(k))directory.set(k,{path:p,title:document.title.replace(/ - ChatGPT$/,'').slice(0,160)||'Conversation'});
    while(directory.size>300)directory.delete(directory.keys().next().value);
    return observed;
  }
  // Explicit capture of mounted, visible content; no private API or background work.
  function capture(){
    const p=route(),reason=busy();
    if(kind(p)!=='chat'||reason||!document.querySelector(editor)){
      metrics.skippedCaptures++;metrics.lastCapture={status:reason||'not-ready'};return null;
    }
    const start=performance.now(),modern=[...document.querySelectorAll('[data-turn-key]')];
    const legacy='[data-testid^="conversation-turn-"],article[data-turn-id]';
    const turns=modern.length?modern:[...document.querySelectorAll(legacy)].filter(n=>!n.parentElement?.closest(legacy));
    const selector=modern.length?'[data-user-message-bubble],[data-response-body]':'[data-message-author-role]';
    const parts=[],seen=new Set(),roles={user:0,assistant:0};let chars=0,truncated=false;
    for(const turn of turns){
      const nodes=[...turn.querySelectorAll(selector)];if(turn.matches(selector))nodes.unshift(turn);
      for(const n of nodes){
        if(seen.has(n)||nodes.some(a=>a!==n&&a.contains(n)))continue;seen.add(n);
        const role=n.hasAttribute('data-user-message-bubble')?'user':n.hasAttribute('data-response-body')?'assistant':n.getAttribute('data-message-author-role');
        if(role!=='user'&&role!=='assistant'||n.closest('[hidden],[aria-hidden="true"]')||getComputedStyle(n).visibility==='hidden')continue;
        if(!n.getClientRects().length&&![...n.children].some(c=>c.getClientRects().length))continue;
        const body=(n.innerText||'').trim();if(!body)continue;
        roles[role]++;
        const content=body.slice(-499968);if(content.length<body.length)truncated=true;
        const part=(role==='user'?'You':'Assistant')+'\n\n'+content;
        parts.push(part);chars+=part.length+2;
        while(chars>500000&&parts.length>1){chars-=parts.shift().length+2;truncated=true;}
      }
    }
    if(!parts.length||route()!==p){metrics.skippedCaptures++;metrics.lastCapture={status:'no-mounted-text'};return null;}
    const k=key(p),meta=directory.get(k),d={path:meta?.path||p,title:meta?.title||document.title,text:parts.join('\n\n'),messages:parts.length,roles,truncated};
    docs.delete(k);docs.set(k,d);
    let total=[...docs.values()].reduce((sum,d)=>sum+d.text.length,0);
    while(docs.size>8||total>1200000){const oldest=docs.keys().next().value;total-=docs.get(oldest).text.length;docs.delete(oldest);}
    metrics.captures++;metrics.lastCapture={status:'captured',characters:d.text.length,messages:d.messages,roles,truncated,elapsedMs:Math.round(performance.now()-start)};
    return d;
  }
  function entries(){
    const all=new Map(directory);for(const [k,d] of docs)if(!all.has(k))all.set(k,d);return all;
  }
  function render(){
    const k=select.value,e=entries().get(k),d=docs.get(k);
    if(!e)return;
    open.href=e.path;open.textContent=kind(e.path)==='project'?'Open project':'Open chat';
    note.textContent=d?'Captured mounted text · '+d.messages+' messages · may be incomplete'+(d.truncated?' · size-limited':''):'Not cached · open natively (may reload tab)';
    text.textContent=d?.text||'';text.scrollTop=text.scrollHeight;
  }
  function close(){reader?.remove();reader=null;select=text=note=open=null;}
  function visibleLink(a){
    if(a.target&&a.target!=='_self'||a.closest('[hidden],[aria-hidden="true"],[inert]'))return false;
    const r=a.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&getComputedStyle(a).visibility==='visible';
  }
  function makeReader(){
    close();const all=entries();if(!all.size)return false;
    panel.hidden=true;handle.setAttribute('aria-expanded','false');
    reader=document.createElement('div');reader.id='reader';
    reader.innerHTML='<div class="bar"><select aria-label="Conversation"></select><a class="button">Open chat</a><button>Close</button></div><div class="note"></div><pre></pre>';
    select=reader.querySelector('select');open=reader.querySelector('a');note=reader.querySelector('.note');text=reader.querySelector('pre');
    const groups=new Map();
    for(const [k,e] of all){
      const p=project(e.path);
      if(!groups.has(p)){
        const g=document.createElement('optgroup');g.label=p?(directory.get('/g/'+p+'/project')?.title||'Project'):'Conversations';
        groups.set(p,g);select.append(g);
      }
      const o=document.createElement('option');o.value=k;o.textContent=(kind(e.path)==='project'?'Project: ':docs.has(k)?'':'Not cached: ')+e.title;groups.get(p).append(o);
    }
    select.value=all.has(key(route()))?key(route()):select.options[0].value;
    select.onchange=render;reader.querySelector('button').onclick=close;
    open.onclick=e=>{
      const p=entries().get(select.value)?.path;
      if(!p||!route()||busy()){e.preventDefault();note.textContent='Finish the current native interaction first.';return;}
      if(key(route())===key(p)){e.preventDefault();close();return;}
      const a=[...document.querySelectorAll('a[href]')].find(a=>key(anchorPath(a))===key(p)&&visibleLink(a));
      if(a){e.preventDefault();close();a.click();}
      // Otherwise the user's own anchor click navigates normally.
    };
    ui.append(reader);render();return true;
  }
  function showReader(){
    if(!route()){clear();status.textContent='Open a regular chat or project first.';return;}
    collect();capture();
    if(!makeReader())status.textContent='No conversation links or mounted text yet.';
  }
  function runTest(){
    const origin=route(),start=performance.now(),observed=collect();capture();
    const all=entries(),r={schema:'fios.chatgpt-lite.reader.v2',version:V,status:'not-exercised',directory:{mountedUnique:observed.size,retained:all.size,cached:docs.size},samples:[],metrics:{...metrics},limitations:['Mounted text only; memory-only; no background polling. No native navigation tested.']};
    try{
      if(makeReader()){
        const values=[...select.options].map(o=>o.value),unique=new Set(values);
        r.directory.selectorOptions=values.length;r.directory.missing=[...all.keys()].filter(k=>!unique.has(k)).length;r.directory.duplicates=values.length-unique.size;
        const cases=[...docs.keys()].slice(-2);
        const uncached=values.find(k=>!docs.has(k)&&kind(all.get(k)?.path)==='chat'),p=values.find(k=>kind(all.get(k)?.path)==='project');
        if(uncached)cases.push(uncached);if(p)cases.push(p);
        for(const k of cases){
          const t=performance.now();select.value=k;select.dispatchEvent(new Event('change'));
          r.samples.push({kind:kind(all.get(k)?.path),cached:docs.has(k),commitMs:Math.round(performance.now()-t),verified:select.value===k&&text.textContent===(docs.get(k)?.text||'')&&route(open.href)===all.get(k)?.path});
        }
        r.status=r.samples.length&&!r.directory.missing&&!r.directory.duplicates&&r.samples.every(s=>s.verified)&&origin===route()?'completed':'verification-failed';
      }
    }catch{r.status='error';}
    finally{close();r.unchangedNativeRoute=origin===route();r.elapsedMs=Math.round(performance.now()-start);report=r;panel.hidden=false;handle.setAttribute('aria-expanded','true');status.textContent='Test '+r.status+' · '+docs.size+' cached · Copy report';}
  }
  async function copyReport(){
    const payload=JSON.stringify(report||{schema:'fios.chatgpt-lite.reader.v2',version:V,directory:directory.size,cached:docs.size,metrics},null,2);
    try{await navigator.clipboard.writeText(payload);status.textContent='Report copied.';}
    catch{let a=panel.querySelector('textarea');if(!a){a=document.createElement('textarea');a.readOnly=true;panel.append(a);}a.value=payload;a.focus();a.select();}
  }
  function place(x,y){
    const r=host.getBoundingClientRect();host.style.right='auto';host.style.left=Math.max(4,Math.min(x,innerWidth-r.width-4))+'px';host.style.top=Math.max(4,Math.min(y,innerHeight-r.height-4))+'px';
  }
  function mount(){
    if(!document.body||document.getElementById('fios-chatgpt-lite'))return;
    host=document.createElement('div');host.id='fios-chatgpt-lite';host.style.cssText='position:fixed;top:52px;right:12px;z-index:2147483000';
    ui=host.attachShadow({mode:'open'});
    ui.innerHTML='<style>:host{font:13px system-ui;color:CanvasText}section{background:Canvas;border:1px solid GrayText;border-radius:9px;padding:4px;max-width:min(310px,85vw)}button,.button{font:inherit;color:inherit;background:Canvas;border:1px solid GrayText;border-radius:6px;padding:7px;cursor:pointer;text-decoration:none;white-space:nowrap}#handle{touch-action:none;user-select:none;cursor:grab;border:0}#panel{padding:4px}#status{font-size:12px;overflow-wrap:anywhere}textarea{width:min(270px,75vw);height:100px}[hidden]{display:none!important}#reader{position:fixed;inset:0;background:Canvas;color:CanvasText;display:flex;flex-direction:column;z-index:1;padding:12px;box-sizing:border-box;font:16px system-ui}.bar{display:flex;gap:8px;align-items:center;flex:none}.bar select{flex:1;min-width:0;font:inherit;padding:8px}.note{font-size:12px;opacity:.75;padding:8px 0}pre{flex:1;min-height:0;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.5;margin:0;padding:8px 0;user-select:text;-webkit-user-select:text}</style><section><button id="handle" aria-expanded="false">Lite '+V+'</button><div id="panel" hidden><button id="read">Reader</button> <button id="test">Run test</button> <button id="copy">Copy report</button><div id="status" role="status"></div></div></section>';
    handle=ui.getElementById('handle');panel=ui.getElementById('panel');status=ui.getElementById('status');
    ui.getElementById('read').onclick=showReader;ui.getElementById('test').onclick=runTest;ui.getElementById('copy').onclick=copyReport;
    document.body.append(host);
    try{const p=JSON.parse(localStorage.getItem(KEY+'position'));if(Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))place(...p);}catch{}
    handle.onpointerdown=e=>{if(e.button!==0)return;const r=host.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};suppress=false;handle.setPointerCapture?.(e.pointerId);};
    handle.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<6)return;drag.moved=true;place(drag.left+dx,drag.top+dy);};
    handle.onpointerup=handle.onpointercancel=e=>{if(!drag||drag.id!==e.pointerId)return;suppress=drag.moved;drag=null;if(suppress){const r=host.getBoundingClientRect();try{localStorage.setItem(KEY+'position',JSON.stringify([r.left,r.top]));}catch{}}};
    handle.onclick=()=>{if(suppress){suppress=false;return;}panel.hidden=!panel.hidden;handle.setAttribute('aria-expanded',String(!panel.hidden));};
    window.addEventListener('resize',()=>{const r=host.getBoundingClientRect();place(r.left,r.top);});
  }
  // Capture only on explicit Reader/Test actions. Native browsing is untouched.
  // Clear memory when this document is left. No global click listener or timer.
  window.addEventListener('pagehide',()=>{clear();close();});
  // Retire obsolete lab metadata and stored screenshots. Keep only panel position.
  try{for(const k of Object.keys(sessionStorage))if(k.startsWith(KEY))sessionStorage.removeItem(k);}catch{}
  try{for(const k of Object.keys(localStorage))if(k.startsWith(KEY)&&k!==KEY+'position')localStorage.removeItem(k);}catch{}
  if(document.body&&document.readyState!=='loading')mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();
