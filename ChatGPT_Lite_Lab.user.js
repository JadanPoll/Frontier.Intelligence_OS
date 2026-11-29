// ==UserScript==
// @name         ChatGPT Lite Lab
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.6.1
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @description  Interactive plaintext transcript with the actual native composer. No polling.
// @match        https://chatgpt.com/*
// @run-at       document-start
// @inject-into  content
// @grant        none
// @noframes
// ==/UserScript==
(()=>{
  'use strict';
  if(window.top!==window)return;
  const V='0.6.1',KEY='fios.chatgpt-lite.',docs=new Map(),directory=new Map();
  const editor='[data-chatgpt-composer] [data-composer-markdown][contenteditable="true"],#prompt-textarea[contenteditable="true"]';
  let host,ui,handle,panel,status,reader,select,text,note,open,refresh,report,drag=null,suppress=false;
  let liveObserver=null,liveFrame=0,livePath=null,liveEnabled=false,lastLiveSignature=null;
  const live={opens:0,updates:0,streamTransitions:0,geometryFailures:0,observerActive:false,last:null};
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
  function nativeComposer(){
    const editors=[...document.querySelectorAll(editor)].filter(n=>n.getClientRects().length&&!n.closest('[hidden],[aria-hidden="true"]'));
    if(editors.length!==1)return null;
    const e=editors[0];return e.closest('[data-chatgpt-composer]')||e.closest('form')||null;
  }
  function streaming(){
    const state=[...document.querySelectorAll('[data-turn-key] [data-talvt-turn-state]')].at(-1)?.getAttribute('data-talvt-turn-state');
    return !!state&&state!=='complete'||!!document.querySelector('[data-scroll-root][data-stream-active],button[data-testid="stop-button"],button[data-testid="composer-stop-button"],button[aria-label*="Stop generating"],[data-chatgpt-composer] button[aria-label="Stop"]');
  }
  function busy(){
    if(document.hidden)return 'page-hidden';
    if(document.querySelector('[role="dialog"][aria-modal="true"]'))return 'open-dialog';
    if([...document.querySelectorAll(editor)].some(e=>e.textContent?.trim()||e.querySelector('img,video,[data-attachment-id]')))return 'unsent-draft';
    if(streaming()||document.querySelector('[data-chatgpt-composer] [data-composer-attachments] > *'))return 'active-stream-or-attachment';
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
    const p=route(),reason=document.hidden?'page-hidden':streaming()?'generating':null;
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
    open.href=e.path;open.textContent=key(route())===k?'Native':kind(e.path)==='project'?'Open project':'Open chat';
    note.textContent=d?'Captured mounted text · '+d.messages+' messages · may be incomplete'+(d.truncated?' · size-limited':''):'Not cached · open natively (may reload tab)';
    text.textContent=d?.text||'';text.scrollTop=text.scrollHeight;
    if(liveEnabled){stopLive();if(kind(route())==='chat'&&key(route())===k)startLive();}
  }
  function close(){stopLive();reader?.remove();reader=null;select=text=note=open=refresh=null;liveEnabled=false;}
  // Leave the actual React-owned composer in its original location.
  // The overlay ends above it; no synthetic submit, mirrored editor or DOM move.
  function fitLive(){
    if(!reader||!livePath)return false;
    const composer=nativeComposer(),r=composer?.getBoundingClientRect();
    if(!r||r.height<=0||r.top<100||r.top>=innerHeight){
      live.geometryFailures++;live.last={status:'composer-geometry-unavailable',composerFound:!!composer,top:r?Math.round(r.top):null,height:r?Math.round(r.height):null};
      close();panel.hidden=false;handle.setAttribute('aria-expanded','true');status.textContent='Lite could not expose the native composer. Native view restored.';return false;
    }
    reader.style.bottom='auto';reader.style.height=Math.floor(r.top-8)+'px';
    live.last={status:'active',composerVisible:true,overlayHeight:Math.floor(r.top-8),composerHeight:Math.round(r.height)};
    return true;
  }
  const messageSelector='[data-turn-key],[data-response-body],[data-user-message-bubble],[data-message-author-role]';
  const lifecycleSelector=messageSelector+', [data-chatgpt-composer], #prompt-textarea, button[data-testid="stop-button"], button[data-testid="composer-stop-button"]';
  function lastSignature(){
    const nodes=[...document.querySelectorAll('[data-turn-key], [data-message-author-role]')],n=nodes.at(-1);
    return n?{count:nodes.length,node:n,id:n.getAttribute('data-turn-key')||n.getAttribute('data-message-id'),length:n.textContent?.length||0}:null;
  }
  let wasStreaming=false;
  function refreshLive(force=false){
    if(!reader||!livePath)return;
    if(route()!==livePath){close();return;}
    if(!fitLive())return;
    const active=streaming();
    if(active!==wasStreaming){live.streamTransitions++;wasStreaming=active;}
    if(active){note.textContent='Generating in ChatGPT · response appears here when complete';return;}
    const next=lastSignature(),old=lastLiveSignature;
    const changed=force||!old||!next||old.node!==next.node||old.id!==next.id||old.count!==next.count||old.length!==next.length;
    if(changed){
      const d=capture();
      if(d){const bottom=text.scrollHeight-text.scrollTop-text.clientHeight<80;text.textContent=d.text;if(bottom||force)text.scrollTop=text.scrollHeight;live.updates++;lastLiveSignature=next;}
    }
    const d=docs.get(key(livePath));
    note.textContent=d?'Live chat · '+d.messages+' mounted messages · use native composer below':'Live chat · waiting for mounted text · use native composer below';
  }
  function queueLive(){
    if(liveFrame||!livePath)return;
    liveFrame=requestAnimationFrame(()=>{liveFrame=0;refreshLive();});
  }
  function stopLive(){
    liveObserver?.disconnect();liveObserver=null;live.observerActive=false;
    if(liveFrame)cancelAnimationFrame(liveFrame);liveFrame=0;livePath=null;lastLiveSignature=null;wasStreaming=false;
    window.removeEventListener('resize',queueLive);window.visualViewport?.removeEventListener('resize',queueLive);
    document.removeEventListener('input',queueLive,true);
    if(reader){reader.style.height='';reader.style.bottom='0';}
  }
  function startLive(){
    if(!reader)return;livePath=route();live.opens++;
    if(!fitLive())return;
    lastLiveSignature=lastSignature();wasStreaming=streaming();
    note.textContent=wasStreaming?'Generating in ChatGPT · response appears here when complete':'Live chat · use native composer below';
    liveObserver=new MutationObserver(records=>{
      if(route()!==livePath){close();return;}
      const relevant=records.some(m=>{
        if(m.type==='attributes')return true;
        const n=m.target.nodeType===1?m.target:m.target.parentElement;
        if(n?.closest(lifecycleSelector))return true;
        return [...m.addedNodes,...m.removedNodes].some(x=>x.nodeType===1&&(x.matches(lifecycleSelector)||x.querySelector(lifecycleSelector)));
      });
      if(relevant)queueLive();
    });
    // Active Lite only. No observer or polling during ordinary browsing.
    liveObserver.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-talvt-turn-state','data-stream-active','aria-busy']});
    live.observerActive=true;
    window.addEventListener('resize',queueLive);window.visualViewport?.addEventListener('resize',queueLive);
    document.addEventListener('input',queueLive,true);
    refreshLive(true);
  }
  function visibleLink(a){
    if(a.target&&a.target!=='_self'||a.closest('[hidden],[aria-hidden="true"],[inert]'))return false;
    const r=a.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&getComputedStyle(a).visibility==='visible';
  }
  function makeReader(interactive=false){
    close();liveEnabled=interactive;const all=entries();if(!all.size)return false;
    panel.hidden=true;handle.setAttribute('aria-expanded','false');
    reader=document.createElement('div');reader.id='reader';
    reader.innerHTML='<div class="bar"><select aria-label="Conversation"></select><a class="button">Open chat</a><button id="refresh" aria-label="Refresh transcript">↻</button><button id="close">Close</button></div><div class="note"></div><pre></pre>';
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
    select.onchange=render;reader.querySelector('#close').onclick=close;
    refresh=reader.querySelector('#refresh');refresh.onclick=()=>{if(livePath)refreshLive(true);else note.textContent='Open this chat natively to refresh it.';};
    open.onclick=e=>{
      const p=entries().get(select.value)?.path;
      if(p&&key(route())===key(p)){e.preventDefault();close();return;}
      if(!p||!route()||busy()){e.preventDefault();note.textContent='Cannot navigate: '+(busy()||'invalid destination')+'.';return;}
      const a=[...document.querySelectorAll('a[href]')].find(a=>key(anchorPath(a))===key(p)&&visibleLink(a));
      if(a){e.preventDefault();close();a.click();}
      // Otherwise the user's own anchor click navigates normally.
    };
    ui.append(reader);render();return !!reader;
  }
  function showReader(){
    if(!route()){clear();status.textContent='Open a regular chat or project first.';return;}
    collect();capture();
    if(!makeReader(true)&&!status.textContent)status.textContent='No conversation links or mounted text yet.';
  }
  function runTest(){
    const origin=route(),start=performance.now(),observed=collect();capture();
    const all=entries(),r={schema:'fios.chatgpt-lite.reader.v2',version:V,status:'not-exercised',directory:{mountedUnique:observed.size,retained:all.size,cached:docs.size},samples:[],metrics:{...metrics},limitations:['Mounted text only; memory-only; no background polling. Native composer retained during live view. No send or native navigation exercised by this directory test.']};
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
    const payload=JSON.stringify({...report||{schema:'fios.chatgpt-lite.reader.v2',version:V,directory:directory.size,cached:docs.size},metrics,live:{...live}},null,2);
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
    ui.innerHTML='<style>:host{font:13px system-ui;color:CanvasText}section{background:Canvas;border:1px solid GrayText;border-radius:9px;padding:4px;max-width:min(310px,85vw)}button,.button{font:inherit;color:inherit;background:Canvas;border:1px solid GrayText;border-radius:6px;padding:7px;cursor:pointer;text-decoration:none;white-space:nowrap}#handle{touch-action:none;user-select:none;cursor:grab;border:0}#panel{padding:4px}#status{font-size:12px;overflow-wrap:anywhere}textarea{width:min(270px,75vw);height:100px}[hidden]{display:none!important}#reader{position:fixed;inset:0;background:Canvas;color:CanvasText;display:flex;flex-direction:column;z-index:1;padding:12px;box-sizing:border-box;font:16px system-ui}.bar{display:flex;gap:8px;align-items:center;flex:none}.bar select{flex:1;min-width:0;font:inherit;padding:8px}.note{font-size:12px;opacity:.75;padding:8px 0}pre{flex:1;min-height:0;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.5;margin:0;padding:8px 0;user-select:text;-webkit-user-select:text}</style><section><button id="handle" aria-expanded="false">Lite '+V+'</button><div id="panel" hidden><button id="read">Lite chat</button> <button id="test">Run test</button> <button id="copy">Copy report</button><div id="status" role="status"></div></div></section>';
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
  // Native browsing is untouched when Lite is closed. The only ongoing
  // observation is during an explicitly opened live chat.
  window.addEventListener('pagehide',()=>{clear();close();});
  // Retire obsolete lab metadata and stored screenshots. Keep only panel position.
  try{for(const k of Object.keys(sessionStorage))if(k.startsWith(KEY))sessionStorage.removeItem(k);}catch{}
  try{for(const k of Object.keys(localStorage))if(k.startsWith(KEY)&&k!==KEY+'position')localStorage.removeItem(k);}catch{}
  if(document.body&&document.readyState!=='loading')mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();
