// ==UserScript==
// @name         ChatGPT Lite Lab
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.1
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @description  Cached project/chat navigation and reversible rendering experiment.
// @match        https://chatgpt.com/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  if (window.top !== window) return;
  const V='0.1.1', KEY='fios.chatgpt-lite.', MAX=200;
  const read=(s,k,d)=>{try{return JSON.parse(s.getItem(KEY+k))??d;}catch{return d;}};
  const write=(s,k,v)=>{try{s.setItem(KEY+k,JSON.stringify(v));return true;}catch{return false;}};
  const remove=(s,k)=>{try{s.removeItem(KEY+k);}catch{}};
  const now=()=>Math.round(performance.timeOrigin+performance.now());
  const round=n=>Math.round(n);
  const path=v=>{try{const u=new URL(v,location.href);if(u.origin!==location.origin)return null;
    return /^\/(?:c\/[^/]+|g\/g-p-[^/]+\/(?:project|c\/[^/]+))\/?$/.test(u.pathname)?u.pathname.replace(/\/$/,''):null;
  }catch{return null;}};
  const kind=p=>!path(p)?'other':p.endsWith('/project')?'project':'chat';
  const route=()=>path(location.href)||location.pathname;
  const editorSel='[data-chatgpt-composer] [data-composer-markdown][contenteditable="true"],#prompt-textarea[contenteditable="true"]';
  const modernSel='[data-turn-key]';
  const legacySel='[data-testid^="conversation-turn-"],article[data-turn-id]';
  function turns(){
    const modern=[...document.querySelectorAll(modernSel)];
    if(modern.length)return {surface:'modern',nodes:modern};
    const legacy=[...document.querySelectorAll(legacySel)];
    return {surface:legacy.length?'legacy':'unknown',nodes:legacy.filter(n=>!n.parentElement?.closest(legacySel))};
  }
  function snap(){
    const t=turns(),last=t.nodes.at(-1);
    return {surface:t.surface,turns:t.nodes.length,editor:!!document.querySelector(editorSel),
      last:last?.getAttribute('data-turn-key')||last?.getAttribute('data-turn-id')||last?.getAttribute('data-testid')||null,
      marked:document.querySelectorAll('[data-fios-lite-old]').length};
  }
  function publicSnap(s){const {last,...rest}=s;return rest;}
  let cache=read(localStorage,'index',[]),history=read(sessionStorage,'reports',[]);
  let lite=read(localStorage,'lite',false)===true;
  if(!Array.isArray(cache))cache=[];if(!Array.isArray(history))history=[];
  let active=read(sessionStorage,'active',null),armed=false,timer=0,lastTick=0,segment=null,observer=null;
  let host,ui,button,panel,status,list,search,measure,ready,mode,report,style,refreshTimer=0;
  const supported=!!window.CSS?.supports('content-visibility','auto');
  const saveActive=()=>active&&write(sessionStorage,'active',active);
  function collectIndex(){
    const m=new Map(cache.filter(x=>path(x.path)).map(x=>[x.path,x]));
    for(const a of document.querySelectorAll('a[href]')){
      const p=path(a.href);if(!p)continue;
      const title=(a.innerText||a.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,160);
      if(!title||m.get(p)?.pinned)continue;
      // Preserve a useful cached title when native navigation renders an icon-only link.
      m.set(p,{path:p,title,seen:Date.now()});
    }
    cache=[...m.values()].sort((a,b)=>b.seen-a.seen).slice(0,MAX);
    write(localStorage,'index',cache);renderList();
  }
  function pin(){
    const p=path(location.href);if(!p){setStatus('Open a project or conversation first.');return;}
    const title=prompt('Name for this workspace',cache.find(x=>x.path===p)?.title||document.title.replace(/ - ChatGPT$/,''));
    if(!title?.trim())return;
    cache=[{path:p,title:title.trim().slice(0,160),seen:Date.now(),pinned:true},...cache.filter(x=>x.path!==p)].slice(0,MAX);
    write(localStorage,'index',cache);renderList();
  }
  function renderList(){
    if(!list)return;
    const q=search.value.trim().toLowerCase();list.replaceChildren();
    const rows=cache.filter(x=>!q||x.title.toLowerCase().includes(q)).sort((a,b)=>Number(kind(b.path)==='project')-Number(kind(a.path)==='project')||b.seen-a.seen);
    for(const x of rows.slice(0,80)){
      const b=document.createElement('button');b.type='button';
      b.textContent=(kind(x.path)==='project'?'▣ ':'◷ ')+x.title;
      if(x.path===route())b.setAttribute('aria-current','true');
      b.onclick=()=>jump(x.path);list.append(b);
    }
    if(!rows.length)list.textContent='No cached links. Open the native sidebar or pin the current page.';
  }
  function jump(p){
    if(p===route())return setStatus('Already here.');
    if(active)finish('superseded');
    const native=[...document.querySelectorAll('a[href]')].find(a=>path(a.href)===p&&(!a.target||a.target==='_self'));
    begin(p,native?'picker-native-link':'picker-document-navigation');
    panel.hidden=true;
    if(native)native.click();else location.assign(p);
  }
  // This is an experimental rendering hint, not actual React virtualization.
  // Never remove a message, alter application data, or override the network.
  function applyLite(){
    if(!style&&document.head){
      style=document.createElement('style');
      style.textContent='[data-fios-lite-old]:not(:focus-within):not(:has([role="dialog"],[role="menu"],[contenteditable="true"],[data-stream-active])){content-visibility:auto!important;contain-intrinsic-block-size:auto 450px!important}@media print{[data-fios-lite-old]{content-visibility:visible!important;contain-intrinsic-block-size:none!important}}';
      document.head.append(style);
    }
    const candidates=lite&&supported?turns().nodes.slice(0,-4):[];
    const keep=new Set(candidates.filter(n=>!n.querySelector('[data-chatgpt-composer],[data-talvt-turn-state]:not([data-talvt-turn-state="complete"]),[aria-busy="true"]')));
    for(const n of document.querySelectorAll('[data-fios-lite-old]'))if(!keep.has(n))n.removeAttribute('data-fios-lite-old');
    for(const n of keep)if(!n.hasAttribute('data-fios-lite-old'))n.setAttribute('data-fios-lite-old','');
  }
  function setLite(v){
    if(active){mode.checked=lite;return setStatus('Finish the sample before changing rendering mode.');}
    lite=v&&supported;write(localStorage,'lite',lite);mode.checked=lite;
    clearInterval(refreshTimer);applyLite();
    if(lite)refreshTimer=setInterval(()=>{if(!document.hidden)applyLite();},1500);
    setStatus(lite?'Experimental rendering enabled. Turn off if scrolling breaks.':'Native rendering restored.');
  }
  function begin(p,method){
    if(active||p===route())return;
    armed=false;
    const start=now(),before=snap();
    active={start,from:route(),target:p,method,lite,before,routeAt:null,editorAt:null,turnsAt:null,
      segments:[],storageOK:true};
    active.storageOK=saveActive();startSegment();update();
  }
  function startSegment(){
    if(!active)return;
    segment={timeOrigin:round(performance.timeOrigin),joinedAt:now()-active.start,
      ticks:0,lateTicks:0,maxTickGap:0,longTasks:0,longTaskMs:0,hidden:document.hidden,resources:[]};
    active.segments.push(segment);lastTick=performance.now();
    try{
      if(PerformanceObserver.supportedEntryTypes?.includes('longtask')){
        segment.longTaskSupported=true;
        observer=new PerformanceObserver(l=>{if(!segment)return;for(const e of l.getEntries()){segment.longTasks++;segment.longTaskMs+=round(e.duration);}});
        observer.observe({type:'longtask'});
      }else segment.longTaskSupported=false;
    }catch{segment.longTaskSupported=false;}
    clearInterval(timer);timer=setInterval(sample,150);saveActive();sample();
  }
  function sample(){
    if(!active||!segment)return;
    const t=performance.now(),gap=t-lastTick;lastTick=t;
    segment.ticks++;if(gap>250)segment.lateTicks++;
    segment.maxTickGap=Math.max(segment.maxTickGap,round(gap));segment.hidden||=document.hidden;
    if(route()===active.target){
      if(active.routeAt===null)active.routeAt=now()-active.start;
      if(active.editorAt===null&&document.querySelector(editorSel))active.editorAt=now()-active.start;
      if(active.turnsAt===null&&kind(active.target)==='chat'){
        const s=snap();if(s.last&&s.last!==active.before.last)active.turnsAt=now()-active.start;
      }
    }
    if(now()-active.start>120000)return finish('timeout');
    if(segment.ticks%7===0){captureResources();saveActive();}
    update();
  }
  function captureResources(){
    if(!segment||!active)return;
    const since=Math.max(0,active.start-performance.timeOrigin);
    const groups={};
    for(const e of performance.getEntriesByType('resource')){
      if(e.startTime<since)continue;
      let category='other';
      try{const u=new URL(e.name);category=u.origin!==location.origin?'cross-origin':u.pathname.startsWith('/backend-api/')?'backend-api':u.pathname.startsWith('/cdn/')?'asset':e.initiatorType||'other';}catch{}
      const g=groups[category]||(groups[category]={count:0,bytes:0,maxMs:0,lastEndMs:0,maxWaitMs:0,timingUnavailable:0});
      g.count++;g.bytes+=e.transferSize||0;g.maxMs=Math.max(g.maxMs,round(e.duration));
      g.lastEndMs=Math.max(g.lastEndMs,round(performance.timeOrigin+e.responseEnd-active.start));
      if(e.requestStart&&e.responseStart)g.maxWaitMs=Math.max(g.maxWaitMs,round(e.responseStart-e.requestStart));else g.timingUnavailable++;
    }
    segment.resources=groups;
    const n=performance.getEntriesByType('navigation')[0];
    if(n&&performance.timeOrigin>=active.start-10)segment.navigation={responseStartMs:round(n.responseStart),responseEndMs:round(n.responseEnd),domInteractiveMs:round(n.domInteractive),loadEndMs:round(n.loadEventEnd)};
  }
  function checkpoint(){
    if(!active)return;
    captureResources();saveActive();
  }
  function finish(reason){
    if(!active)return;
    captureResources();clearInterval(timer);timer=0;observer?.disconnect();observer=null;
    const elapsed=now()-active.start, reached=route()===active.target;
    if(reached&&active.routeAt===null)active.routeAt=elapsed;
    const result={version:V,reason,method:active.method,lite:active.lite,from:kind(active.from),to:kind(active.target),
      elapsedMs:elapsed,reached,routeMs:active.routeAt,editorSeenMs:active.editorAt,differentLastTurnMs:active.turnsAt,
      before:publicSnap(active.before),after:publicSnap(snap()),segments:active.segments,storageOK:active.storageOK};
    history=[result,...history].slice(0,16);write(sessionStorage,'reports',history);
    active=null;segment=null;remove(sessionStorage,'active');armed=false;
    update();setStatus(reason==='ready'?(reached?'Ready: '+elapsed+' ms':'Marked ready before target reached'):'Sample '+reason);
  }
  function update(){
    if(!button)return;
    button.textContent=active?'Lite · '+((now()-active.start)/1000).toFixed(1)+'s':armed?'Lite · armed':'Lite '+V;
    ready.hidden=!active;measure.textContent=active?'Cancel':armed?'Disarm':'Measure next click';
    mode.disabled=!!active||!supported;report.textContent='Report ('+history.length+')';
  }
  function setStatus(s){if(status)status.textContent=s;}
  function copyReport(){
    const text=JSON.stringify({schema:'fios.chatgpt-lite.navigation.v1',version:V,
      limitations:['Ready is user-marked; editor/turn observations can reflect stale UI. Resource Timing does not expose complete backend work or guarantee cross-origin timing. Timer gaps are not CPU time; visibility and reloads affect them. CSS mode does not prevent JavaScript reconciliation.'],samples:history},null,2);
    navigator.clipboard?.writeText(text).then(()=>setStatus('Copied navigation report.'),()=>showReport(text))||showReport(text);
  }
  function showReport(text){const t=document.createElement('textarea');t.value=text;t.rows=8;panel.append(t);t.select();}
  function mount(){
    if(host||!document.body)return;
    host=document.createElement('div');host.id='fios-chatgpt-lite';host.style.cssText='position:fixed;top:52px;right:12px;z-index:2147483000';
    ui=host.attachShadow({mode:'open'});
    ui.innerHTML='<style>:host{font:13px system-ui;color:CanvasText}button,input{font:inherit;color:inherit;background:Canvas;border:1px solid GrayText;border-radius:7px;padding:7px}button{cursor:pointer}#panel{width:min(340px,85vw);max-height:68vh;overflow:auto;background:Canvas;color:CanvasText;padding:9px;border:1px solid GrayText;border-radius:10px;box-shadow:0 4px 20px #0003;margin-top:5px}#list{display:grid;gap:4px;max-height:35vh;overflow:auto;margin:6px 0}#list button{text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}button[aria-current]{border:2px solid #b58900}#tools{display:flex;flex-wrap:wrap;gap:5px;align-items:center}#search{width:95%}#status{font-size:12px;margin-top:6px} [hidden]{display:none!important}</style><button id="toggle"></button><button id="ready" hidden>Ready</button><div id="panel" hidden><input id="search" placeholder="Find project or chat"><div id="list"></div><div id="tools"><button id="refresh">Capture links</button><button id="pin">Pin current</button><button id="measure">Measure next click</button><button id="report">Report</button><label><input type="checkbox" id="mode"> Lite rendering</label><button id="clear">Clear index</button></div><div id="status"></div></div>';
    const $=id=>ui.getElementById(id);
    button=$('toggle');ready=$('ready');panel=$('panel');status=$('status');list=$('list');search=$('search');measure=$('measure');mode=$('mode');report=$('report');
    button.onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden){renderList();update();}};
    ready.onclick=()=>finish('ready');search.oninput=renderList;
    $('refresh').onclick=()=>{collectIndex();setStatus(cache.length+' cached links.');};
    $('pin').onclick=pin;
    measure.onclick=()=>{if(active)finish('cancelled');else{armed=!armed;setStatus(armed?'Click a native project or conversation link.':'Measurement disarmed.');update();}};
    report.onclick=copyReport;mode.checked=lite;mode.onchange=()=>setLite(mode.checked);
    $('clear').onclick=()=>{cache=[];remove(localStorage,'index');renderList();setStatus('Cached index cleared.');};
    document.body.append(host);renderList();update();applyLite();
    if(lite&&supported)refreshTimer=setInterval(()=>{if(!document.hidden)applyLite();},1500);
  }
  document.addEventListener('click',e=>{
    if(!armed||active||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const a=e.target instanceof Element?e.target.closest('a[href]'):null,p=a&&path(a.href);
    if(p&&p!==route()&&(!a.target||a.target==='_self'))begin(p,'native-click');
  },true);
  window.addEventListener('pagehide',checkpoint);
  document.addEventListener('visibilitychange',()=>{if(segment&&document.hidden)segment.hidden=true;checkpoint();});
  if(active&&(!active.target||!Array.isArray(active.segments)||now()-active.start>120000)){active=null;remove(sessionStorage,'active');}
  if(active)startSegment();
  if(document.body)mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();