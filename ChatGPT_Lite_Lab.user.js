// ==UserScript==
// @name         ChatGPT Lite Lab
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.3.0
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @description  Native navigation benchmarks and literal-text document lower bound.
// @match        https://chatgpt.com/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  if (window.top !== window) return;
  const V='0.3.0', KEY='fios.chatgpt-lite.', MAX=200;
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
  let host,ui,button,panel,status,list,search,measure,ready,mode,report,style,refreshTimer=0,selfButton,abortButton,nextTimer=0;
  let test=read(sessionStorage,'test',null),lastTest=read(sessionStorage,'lastTest',null);
  let stableAt=0,stableKey='',lastScan=0;
  let textProbe=read(sessionStorage,'textProbe',null),textRunning=false,textUrl=null;
  // Mounted text only. No body persistence, private API, Markdown or math parser.
  function textSnapshot(){
    if(kind(route())!=='chat')throw Error('Open a conversation first');
    const t=turns(),parts=[],seen=new Set(),limit=500000;
    let chars=0,truncated=false;
    for(const turn of t.nodes){
      const sel=t.surface==='modern'?'[data-user-message-bubble],[data-response-body]':'[data-message-author-role]';
      const nodes=[...turn.querySelectorAll(sel)];
      if(turn.matches(sel))nodes.unshift(turn);
      for(const n of nodes){
        if(seen.has(n)||nodes.some(p=>p!==n&&p.contains(n)))continue;
        seen.add(n);
        const role=n.hasAttribute('data-user-message-bubble')?'user':n.hasAttribute('data-response-body')?'assistant':n.getAttribute('data-message-author-role');
        if(role!=='user'&&role!=='assistant')continue;
        const body=(n.innerText||n.textContent||'').trim();
        if(!body)continue;
        const content=body.slice(-(limit-32));
        if(content.length<body.length)truncated=true;
        const str=(role==='user'?'You':'Assistant')+'\n\n'+content;
        parts.push(str);chars+=str.length+2;
        while(chars>limit&&parts.length>1){chars-=parts.shift().length+2;truncated=true;}
      }
    }
    if(!parts.length)throw Error('No recognized mounted message text');
    return {text:parts.join('\n\n'),messages:parts.length,turns:t.nodes.length,surface:t.surface,truncated};
  }
  // A separate text/plain document, no ChatGPT runtime or viewer scripts.
  function openText(){
    try{
      const s=textSnapshot(),url=URL.createObjectURL(new Blob([s.text],{type:'text/plain;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';
      document.body.append(a);a.click();a.remove();
      if(textUrl)URL.revokeObjectURL(textUrl);
      textUrl=url;
      setStatus('Requested plain-text tab · '+s.messages+' mounted messages'+(s.truncated?' · size-limited':'')+'. History may be incomplete.');
    }catch(e){setStatus('Plain text: '+String(e.message||e));}
  }
  function textFrame(url,expected){
    return new Promise(resolve=>{
      const frame=document.createElement('iframe');
      frame.title='Literal text benchmark';
      frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;background:white;z-index:2147482999;pointer-events:none';
      const start=performance.now();let ended=false,timeout=0;
      const done=r=>{if(ended)return;ended=true;clearTimeout(timeout);frame.remove();resolve(r);};
      timeout=setTimeout(()=>done({status:'timeout'}),5000);
      frame.onerror=()=>done({status:'frame-error'});
      frame.onload=()=>{
        if(ended)return;
        const loadMs=performance.now()-start;
        let match=false;
        try{const doc=frame.contentDocument;match=(doc?.querySelector('pre')?.textContent??doc?.body?.textContent)===expected;}catch{}
        if(!match)return done({status:'text-not-verified',loadMs:round(loadMs)});
        requestAnimationFrame(()=>requestAnimationFrame(()=>done({status:document.hidden?'backgrounded':'ok',loadMs:round(loadMs),twoFrameMs:round(performance.now()-start),textVerified:true})));
      };
      frame.src=url;document.body.append(frame);
    });
  }
  async function runTextProbe(){
    if(textRunning)return;
    textRunning=true;let url=null;
    const report={version:V,status:'running',samples:[],limitations:['Mounted displayed text, not original Markdown or complete history. Native app remains active during iframe benchmark; not a measured isolated-tab navigation. Two frame callbacks indicate paint opportunities, not actual pixels. No conversation bodies or identifiers in report.']};
    try{
      const start=performance.now(),s=textSnapshot();
      report.captureMs=round(performance.now()-start);
      report.document={messages:s.messages,turns:s.turns,characters:s.text.length,surface:s.surface,truncated:s.truncated};
      const blob=new Blob([s.text],{type:'text/plain;charset=utf-8'});
      report.document.bytes=blob.size;url=URL.createObjectURL(blob);
      for(let i=0;i<3;i++){
        if(document.hidden){report.status='backgrounded';break;}
        const r=await textFrame(url,s.text);report.samples.push(r);
        if(r.status!=='ok'){report.status=r.status;break;}
      }
      if(report.status==='running')report.status='completed';
    }catch(e){report.status='error';report.error=String(e.message||e).slice(0,160);}
    finally{if(url)URL.revokeObjectURL(url);textRunning=false;textProbe=report;write(sessionStorage,'textProbe',report);if(selfButton)selfButton.disabled=!!test;setStatus('Text test '+report.status+'. See Report.');}
  }
  const supported=!!window.CSS?.supports('content-visibility','auto')&&CSS.supports('contain-intrinsic-block-size','auto 450px');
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
    if(test)stopTest('user-navigation');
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
    if(active||test){mode.checked=lite;return setStatus('Cancel the sample or self-test before changing rendering mode.');}
    changeLite(v);setStatus(lite?'Experimental rendering enabled. Turn off if scrolling breaks.':'Native rendering restored.');
  }
  function changeLite(v,persist=true){
    lite=v&&supported;if(persist)write(localStorage,'lite',lite);if(mode)mode.checked=lite;
    clearInterval(refreshTimer);applyLite();
    if(lite)refreshTimer=setInterval(()=>{if(!document.hidden)applyLite();},1500);
  }
  function begin(p,method,step=null){
    if(active||p===route())return;
    armed=false;
    const start=now(),before=snap();
    stableAt=0;stableKey='';lastScan=0;
    active={start,from:route(),target:p,method,lite,before,routeAt:null,editorAt:null,turnsAt:null,step,
      segments:[],storageOK:true};
    active.storageOK=saveActive();startSegment();update();
  }
  function startSegment(){
    if(!active)return;
    segment={timeOrigin:round(performance.timeOrigin),joinedAt:now()-active.start,
      ticks:0,lateTicks:0,maxTickGap:0,longTasks:0,longTaskMs:0,hidden:document.hidden,resources:[]};
    active.segments.push(segment);lastTick=performance.now();stableAt=0;stableKey='';lastScan=0;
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
    if(active.step){
      if(document.hidden)return;
      if(now()-active.start>30000)return stopTest('destination-timeout');
      if(route()===active.target&&t-lastScan>=300){lastScan=t;checkDestination();if(!active)return;}
    }else if(now()-active.start>120000)return finish('timeout');
    if(segment.ticks%7===0){captureResources();if(!saveActive()){active.storageOK=false;if(test)return stopTest('storage-failed');}}
    update();
  }
  function captureResources(){
    if(!segment||!active)return;
    const since=Math.max(0,active.start-performance.timeOrigin);
    const groups={};
    for(const e of performance.getEntriesByType('resource')){
      if(e.startTime<since)continue;
      let category='other';
      try{const u=new URL(e.name);category=u.origin!==location.origin?'cross-origin':u.pathname.startsWith('/backend-api/')?(/\/conversation(?:s)?(?:\/|$)/.test(u.pathname)?'backend-conversation':/\/gizmos?(?:\/|$)|\/projects?(?:\/|$)/.test(u.pathname)?'backend-project':'backend-other'):u.pathname.startsWith('/cdn/')?'asset':e.initiatorType||'other';}catch{}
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
    captureResources();if(!saveActive())active.storageOK=false;
  }
  function finish(reason){
    if(!active)return;
    captureResources();clearInterval(timer);timer=0;observer?.disconnect();observer=null;
    const elapsed=now()-active.start, reached=route()===active.target;
    if(reached&&active.routeAt===null)active.routeAt=elapsed;
    const result={version:V,reason,method:active.method,lite:active.lite,from:kind(active.from),to:kind(active.target),...(active.step?{testId:active.step.testId,step:active.step.index,edge:active.step.edge,phase:active.step.phase,readiness:active.readiness||null}:{}),
      elapsedMs:elapsed,reached,routeMs:active.routeAt,editorSeenMs:active.editorAt,differentLastTurnMs:active.turnsAt,
      before:publicSnap(active.before),after:publicSnap(snap()),segments:active.segments,storageOK:active.storageOK};
    history=[result,...history].slice(0,40);write(sessionStorage,'reports',history);
    active=null;segment=null;remove(sessionStorage,'active');armed=false;
    update();setStatus(reason==='ready'?(reached?'Ready: '+elapsed+' ms':'Marked ready before target reached'):'Sample '+reason);
    return result;
  }
  function update(){
    if(!button)return;
    button.textContent=active?'Lite · '+((now()-active.start)/1000).toFixed(1)+'s':armed?'Lite · armed':'Lite '+V;
    ready.hidden=!active;measure.textContent=active?'Cancel':armed?'Disarm':'Measure next click';
    mode.disabled=!!active||!!test||!supported;report.textContent='Report ('+history.length+')';
    selfButton.disabled=!!test||textRunning;abortButton.hidden=!test;ready.hidden=!active||!!test;
    if(test)button.textContent='Test '+Math.min(test.index+1,test.steps.length)+'/'+test.steps.length+' · '+(active?((now()-active.start)/1000).toFixed(1)+'s':'…');
  }
  function setStatus(s){if(status)status.textContent=s;}
  function copyReport(){
    const text=JSON.stringify({schema:'fios.chatgpt-lite.navigation.v1',version:V,
      limitations:['Manual Ready is user-marked; automatic readiness is a DOM proxy, not proof of sendability. Project readiness is weaker without project-specific evidence. Timing samples include probe overhead; warm cache/order and native versus document navigation can confound comparisons. Resource Timing does not expose complete backend work or guarantee cross-origin timing. Timer gaps are not CPU time; visibility and reloads affect them. CSS mode does not prevent JavaScript reconciliation.'],textProbe,selfTest:test?testSummary(test,'running'):lastTest,samples:history},null,2);
    navigator.clipboard?.writeText(text).then(()=>setStatus('Copied navigation report.'),()=>showReport(text))||showReport(text);
  }
  function showReport(text){const t=document.createElement('textarea');t.value=text;t.rows=8;panel.append(t);t.select();}

  // Real, bounded navigation benchmark. No prompts, no private API, no writes
  // to ChatGPT conversation state. Route identities stay in session storage.
  function busyReason(){
    if(document.hidden)return 'page-hidden';
    const ed=[...document.querySelectorAll(editorSel)];
    if(ed.some(e=>e.textContent?.trim()||e.querySelector('img,video,[data-attachment-id]')))return 'unsent-draft';
    if(document.querySelector('[data-chatgpt-composer] [data-composer-attachments] > *,[data-scroll-root][data-stream-active],button[data-testid="stop-button"],button[data-testid="composer-stop-button"],button[aria-label*="Stop generating"],[data-chatgpt-composer] button[aria-label="Stop"],[data-turn-key] [data-talvt-turn-state]:not([data-talvt-turn-state="complete"])'))return 'active-stream-or-attachment';
    if(document.querySelector('[role="dialog"][aria-modal="true"]'))return 'open-dialog';
    return null;
  }
  function saveTest(){return !!test&&write(sessionStorage,'test',test);}
  function startTest(){
    if(textRunning||test)return;
    if(active)finish('superseded');
    const busy=busyReason();if(busy)return setStatus('Not started: '+busy+'. Finish or save your work first.');
    collectIndex();
    const origin=route();
    if(!path(origin))return setStatus('Start from an existing project or conversation.');
    const steps=[],skipped=[],nativePaths=new Set([...document.querySelectorAll('a[href]')].map(a=>path(a.href)).filter(Boolean));
    for(const type of ['chat','project']){
      const pool=cache.filter(x=>kind(x.path)===type).sort((a,b)=>Number(nativePaths.has(b.path))-Number(nativePaths.has(a.path))||Number(!!b.pinned)-Number(!!a.pinned));
      const a=kind(origin)===type?origin:pool[0]?.path,b=pool.find(x=>x.path!==a)?.path;
      if(!a||!b){skipped.push({type,reason:'fewer-than-two-discovered-destinations'});continue;}
      // Warm the exact same destinations before measuring to reduce cold-cache bias.
      steps.push({target:a,lite:false,edge:type+':warm-A',phase:'warmup'},{target:b,lite:false,edge:type+':warm-B',phase:'warmup'});
      // Both modes repeat the same directed edges; initial approach is setup.
      // Alternate order between chats and projects; each pair still has order effects.
      for(const enabled of supported?(type==='chat'?[false,true]:[true,false]):[false]){
        steps.push({target:a,lite:enabled,edge:type+':setup',phase:'setup'});
        steps.push({target:b,lite:enabled,edge:type+':A-B',phase:'measure'});
        steps.push({target:a,lite:enabled,edge:type+':B-A',phase:'measure'});
      }
    }
    if(!supported)skipped.push({type:'lite-rendering',reason:'unsupported-css'});
    if(!steps.length)return setStatus('Need two discovered chats or projects. Open the sidebar and capture links.');
    steps.push({target:origin,lite,edge:'restore',phase:'restore'});
    test={id:globalThis.crypto?.randomUUID?.()||String(Date.now()),started:now(),index:0,steps,skipped,originalLite:lite,known:{},results:[],origin};
    const first=snap();if(first.last&&kind(origin)==='chat')test.known[origin]=first.last;
    if(!saveTest()){test=null;return setStatus('Self-test requires working session storage.');}
    update();setStatus('Self-test started. Leave this tab visible; no messages will be sent.');scheduleNext();
  }
  function testSummary(t,status){
    const rows=t.results.filter(r=>r.phase==='measure');
    const comparisons=[];
    for(const r of rows.filter(x=>!x.lite&&x.reason==='auto-ready')){
      const b=rows.find(x=>x.edge===r.edge&&x.lite&&x.reason==='auto-ready');
      if(!b)continue;
      const comparable=r.method===b.method&&r.readiness?.confidence===b.readiness?.confidence&&r.readiness?.confidence==='strong'&&(r.edge.startsWith('chat:')||r.readiness?.identity===b.readiness?.identity)&&!r.hidden&&!b.hidden;
      comparisons.push({edge:r.edge,baselineMs:r.elapsedMs,liteMs:b.elapsedMs,deltaMs:b.elapsedMs-r.elapsedMs,baselineCandidateMs:r.readiness?.firstStableCandidateMs,liteCandidateMs:b.readiness?.firstStableCandidateMs,comparable,reason:comparable?'matched transport and readiness proxy; order/cache still confound':'transport, visibility or readiness evidence differs'});
    }
    return {id:t.id,status,elapsedMs:now()-t.started,completed:t.index,total:t.steps.length,skipped:t.skipped,results:t.results,comparisons,originalModeRestored:status!=='running'&&lite===t.originalLite,returnedToOrigin:route()===t.origin};
  }
  function scheduleNext(){
    clearTimeout(nextTimer);nextTimer=setTimeout(nextStep,350);
  }
  function nextStep(){
    if(!test||active)return;
    if(now()-test.started>600000)return stopTest('suite-timeout');
    const busy=busyReason();if(busy)return stopTest(busy);
    if(test.index>=test.steps.length)return stopTest('completed');
    const s=test.steps[test.index];
    changeLite(s.lite,false);
    if(route()===s.target){
      test.results.push({edge:s.edge,phase:s.phase,lite:s.lite,reason:'already-at-destination'});
      test.index++;if(!saveTest())return stopTest('storage-failed');update();return scheduleNext();
    }
    const a=[...document.querySelectorAll('a[href]')].find(n=>path(n.href)===s.target&&(!n.target||n.target==='_self'));
    const method=a?'selftest-native-link':'selftest-document-navigation';
    begin(s.target,method,{testId:test.id,index:test.index,edge:s.edge,phase:s.phase});
    if(!active?.storageOK)return stopTest('storage-failed');
    setStatus('Testing '+s.edge+' · '+(lite?'Lite':'native'));
    try{if(a)a.click();else location.assign(s.target);}catch(e){stopTest('navigation-error');}
  }
  function checkDestination(){
    if(!test||!active?.step||active.step.testId!==test.id)return;
    const s=snap(),p=active.target,type=kind(p);
    const editor=document.querySelector(editorSel);
    const editorVisible=!!editor?.getClientRects().length;
    let identity='none',confidence='weak',key='';
    if(type==='chat'){
      if(!s.last||!editorVisible)return;
      const known=test.known[p];
      if(known&&known!==s.last)return;
      if(!known&&s.last===active.before.last)return;
      identity=known?'known-turn':'different-turn';
      confidence='strong';key=s.last;
    }else if(type==='project'){
      const prefix=p.slice(0,-'/project'.length);
      const title=cache.find(x=>x.path===p)?.title;
      const heading=!!title&&[...document.querySelectorAll('main h1,main h2,[role="main"] h1,[role="main"] h2')].some(n=>n.textContent?.trim()===title&&n.getClientRects().length);
      const scoped=[...document.querySelectorAll('main a[href],[role="main"] a[href]')].some(a=>path(a.href)?.startsWith(prefix+'/c/')&&a.getClientRects().length);
      if(!editorVisible&&!heading&&!scoped)return;
      identity=heading?'project-heading':scoped?'project-scoped-chat':'route-and-editor-only';
      confidence=heading||scoped?'strong':'weak';key=identity;
    }else return;
    const signature=key+':'+s.turns+':'+s.editor+':'+confidence;
    if(stableKey!==signature){stableKey=signature;stableAt=now();return;}
    if(now()-stableAt<(confidence==='strong'?600:1800))return;
    if(type==='chat')test.known[p]=s.last;
    active.readiness={confidence,identity,firstStableCandidateMs:stableAt-active.start,settleMs:now()-stableAt,editorVisible,turns:s.turns,marked:s.marked,
      nativeVirtualHints:!!document.querySelector('[data-talvt-turn-state]')};
    const r=finish('auto-ready');
    if(!r)return stopTest('missing-sample');
    test.results.push({edge:r.edge,phase:r.phase,lite:r.lite,reason:r.reason,method:r.method,elapsedMs:r.elapsedMs,readiness:r.readiness,hidden:r.segments.some(x=>x.hidden)});
    test.index++;if(!saveTest())return stopTest('storage-failed');
    update();scheduleNext();
  }
  function stopTest(reason){
    if(!test)return;
    clearTimeout(nextTimer);
    if(active?.step){const r=finish(reason);if(r)test.results.push({edge:r.edge,phase:r.phase,lite:r.lite,reason:r.reason,method:r.method,elapsedMs:r.elapsedMs,reached:r.reached});}
    const t=test;test=null;remove(sessionStorage,'test');changeLite(t.originalLite);
    lastTest=testSummary(t,reason);write(sessionStorage,'lastTest',lastTest);
    update();if(panel)panel.hidden=false;setStatus('Self-test '+reason+' · '+t.index+'/'+t.steps.length+' steps. Report contains evidence.');
  }

  function mount(){
    if(host||!document.body)return;
    host=document.createElement('div');host.id='fios-chatgpt-lite';host.style.cssText='position:fixed;top:52px;right:12px;z-index:2147483000';
    ui=host.attachShadow({mode:'open'});
    ui.innerHTML='<style>:host{font:13px system-ui;color:CanvasText}button,input{font:inherit;color:inherit;background:Canvas;border:1px solid GrayText;border-radius:7px;padding:7px}button{cursor:pointer}#panel{width:min(340px,85vw);max-height:68vh;overflow:auto;background:Canvas;color:CanvasText;padding:9px;border:1px solid GrayText;border-radius:10px;box-shadow:0 4px 20px #0003;margin-top:5px}#list{display:grid;gap:4px;max-height:35vh;overflow:auto;margin:6px 0}#list button{text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}button[aria-current]{border:2px solid #b58900}#tools{display:flex;flex-wrap:wrap;gap:5px;align-items:center}#search{width:95%}#status{font-size:12px;margin-top:6px} [hidden]{display:none!important}</style><button id="toggle"></button><button id="ready" hidden>Ready</button><button id="abort-test" hidden>Stop test</button><div id="panel" hidden><input id="search" placeholder="Find project or chat"><div id="list"></div><div id="tools"><button id="self-test">Self-test</button><button id="plain-text">Plain text</button><button id="refresh">Capture links</button><button id="pin">Pin current</button><button id="measure">Measure next click</button><button id="report">Report</button><label><input type="checkbox" id="mode"> Lite rendering</label><button id="clear">Clear index</button></div><div id="status"></div></div>';
    const $=id=>ui.getElementById(id);
    button=$('toggle');ready=$('ready');panel=$('panel');status=$('status');list=$('list');search=$('search');measure=$('measure');mode=$('mode');report=$('report');selfButton=$('self-test');abortButton=$('abort-test');selfButton.onclick=async()=>{if(textRunning||test)return;const busy=busyReason();if(busy)return setStatus('Not started: '+busy);if(active)finish('superseded');armed=false;const origin=route();selfButton.disabled=true;setStatus('Measuring plain-text document…');if(kind(origin)==='chat')await runTextProbe();else{textProbe={version:V,status:'skipped',reason:'start-from-chat-to-measure-text'};write(sessionStorage,'textProbe',textProbe);}selfButton.disabled=false;if(route()!==origin||document.hidden)return setStatus('Native test skipped: route or visibility changed.');startTest();};abortButton.onclick=()=>stopTest('user-cancelled');$('plain-text').onclick=openText;
    button.onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden){renderList();update();}};
    ready.onclick=()=>finish('ready');search.oninput=renderList;
    $('refresh').onclick=()=>{collectIndex();setStatus(cache.length+' cached links.');};
    $('pin').onclick=pin;
    measure.onclick=()=>{if(test)return stopTest('user-cancelled');if(active)finish('cancelled');else{armed=!armed;setStatus(armed?'Click a native project or conversation link.':'Measurement disarmed.');update();}};
    report.onclick=copyReport;mode.checked=lite;mode.onchange=()=>setLite(mode.checked);
    $('clear').onclick=()=>{cache=[];remove(localStorage,'index');renderList();setStatus('Cached index cleared.');};
    document.body.append(host);renderList();update();applyLite();
    if(lite&&supported)refreshTimer=setInterval(()=>{if(!document.hidden)applyLite();},1500);
    if(test){panel.hidden=false;setStatus('Self-test resumed');if(!active)scheduleNext();}
  }
  document.addEventListener('click',e=>{
    if(test&&e.isTrusted){const a=e.target instanceof Element?e.target.closest('a[href]'):null;if(a&&path(a.href)&&path(a.href)!==route())stopTest('user-navigation');}
    if(!armed||active||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const a=e.target instanceof Element?e.target.closest('a[href]'):null,p=a&&path(a.href);
    if(p&&p!==route()&&(!a.target||a.target==='_self'))begin(p,'native-click');
  },true);
  document.addEventListener('input',e=>{if(test&&e.isTrusted&&e.target instanceof Element&&e.target.closest(editorSel))stopTest('user-edit');},true);
  window.addEventListener('pagehide',checkpoint);
  document.addEventListener('visibilitychange',()=>{if(segment&&document.hidden)segment.hidden=true;checkpoint();});
  if(active&&(!active.target||!Array.isArray(active.segments)||now()-active.start>120000)){active=null;remove(sessionStorage,'active');if(test&&Array.isArray(test.results)&&Array.isArray(test.steps))stopTest('interrupted-sample');}
  if(test&&(!Array.isArray(test.steps)||!Array.isArray(test.results))){test=null;remove(sessionStorage,'test');}
  if(test&&(now()-test.started>600000||active&&active.step?.testId!==test.id)){stopTest('expired-or-inconsistent');}
  if(test&&active?.step)lite=active.lite&&supported;
  if(active?.step&&!test){active=null;remove(sessionStorage,'active');}
  function boot(){mount();if(active&&!segment)startSegment();}
  if(document.body&&document.readyState!=='loading')boot();else document.addEventListener('DOMContentLoaded',boot,{once:true});
})();