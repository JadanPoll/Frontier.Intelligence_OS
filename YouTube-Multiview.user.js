// ==UserScript==
// @name         AI Pill OS - YouTube Multiview
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.2.6
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/YouTube-Multiview.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/YouTube-Multiview.user.js
// @inject-into  auto
// @description  Four independent YouTube streams in one tab.
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @match        https://example.com/*
// @exclude      https://www.youtube.com/embed/*
// @exclude      https://m.youtube.com/embed/*
// @noframes
// @grant        none
// @run-at       document-idle
// ==/UserScript==
/* Architecture reference: David Fliesen's MIT-licensed PodQuad
   https://github.com/DavidFliesen/podquad (independent implementation).
   Uses official YouTube IFrame API; no stream extraction. */
(() => {
  'use strict';
  if (window.top !== window.self || location.pathname.startsWith('/embed/') || document.getElementById('aios-multiview')) return;
  const VERSION='0.2.6', KEY='aios.youtube.multiview.v1';
  const isWorkspace=location.origin==='https://example.com'&&new URLSearchParams(location.hash.slice(1)).has('aios-multiview');
  const isYouTube=['www.youtube.com','m.youtube.com'].includes(location.hostname);
  if(!isWorkspace&&!isYouTube)return;
  const valid=id=>/^[\w-]{11}$/.test(id||'');
  function parse(raw) {
    raw=String(raw||'').trim();
    if(valid(raw)) return raw;
    try {
      const u=new URL(raw,location.origin), h=u.hostname;
      if(h==='youtu.be') return valid(u.pathname.split('/')[1])?u.pathname.split('/')[1]:null;
      if(!['www.youtube.com','m.youtube.com','youtube.com'].includes(h)) return null;
      const id=u.searchParams.get('v')||(/^\/(shorts|live|embed)\//.test(u.pathname)?u.pathname.split('/')[2]:null);
      return valid(id)?id:null;
    } catch {return null;}
  }
  let saved=[];try{saved=JSON.parse(localStorage.getItem(KEY)||'[]');}catch{}
  if(!Array.isArray(saved)) saved=[];
  const incoming=new URLSearchParams(location.hash.slice(1));
  if(isWorkspace&&incoming.has('v'))saved=incoming.get('v').split(',').slice(0,4).map(id=>valid(id)?id:null);
  if(isYouTube&&incoming.has('aios-multiview-return')){saved=(incoming.get('v')||'').split(',').slice(0,4).map(id=>valid(id)?id:null);try{history.replaceState(null,'',location.pathname+location.search);}catch{}}
  const slots=Array.from({length:4},(_,i)=>({id:valid(saved[i])?saved[i]:null,player:null,ready:false,state:'empty',token:0}));
  let opened=false,picking=false,focus=-1,expanded=-1,apiPromise,previousOverflow='';
  // Pocket lifecycle journal + AI Pill evidence packet: bounded, local, versioned.
  const RUN=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const JOURNAL_KEY=KEY+'.journal.v1';
  const LIMITS={events:120,samples:45,priorRuns:2};
  let priorRuns=[],storageError=null,checkpointTimer=null,copying=false;
  try{const old=JSON.parse(sessionStorage.getItem(JOURNAL_KEY)||'null');if(old?.current?.runId)priorRuns=[old.current,...(Array.isArray(old.priorRuns)?old.priorRuns:[])].slice(0,LIMITS.priorRuns);}catch(e){storageError=String(e?.name||'read failed');}
  const journal={runId:RUN,version:VERSION,mode:isWorkspace?'workspace':'collector',startedAt:new Date().toISOString(),events:[],samples:[],counts:{},examples:{},droppedEvents:0,droppedSamples:0,lastSample:null};
  let sequence=0,commandSequence=0,lastCommand=null,lastObservation=null,stallSlots=new Map();
  function checkpoint(){try{sessionStorage.setItem(JOURNAL_KEY,JSON.stringify({current:journal,priorRuns}));storageError=null;}catch(e){storageError=String(e?.name||'write failed');}}
  let checkpointDue=0;
  function scheduleCheckpoint(delay=750){const due=Date.now()+delay;if(checkpointTimer!==null){if(checkpointDue<=due)return;clearTimeout(checkpointTimer);}checkpointDue=due;checkpointTimer=setTimeout(()=>{checkpointTimer=null;checkpointDue=0;checkpoint();},delay);}
  function trace(kind,detail={},classification='observed'){
    const e={seq:++sequence,at:new Date().toISOString(),ms:Math.round(performance.now()),kind,classification,visibility:document.visibilityState,...detail};
    journal.counts[kind]=(journal.counts[kind]||0)+1;
    journal.events.push(e);if(journal.events.length>LIMITS.events){journal.events.shift();journal.droppedEvents++;}
    if(/error|blocked|timeout|interruption|stall|gap|session|command|copy|startup|handoff/i.test(kind)||classification!=='observed')journal.examples[kind]=e;
    scheduleCheckpoint();return e;
  }
  function finite(x){return Number.isFinite(x)?Math.round(x*1000)/1000:null;}
  function rect(el){if(!el)return null;const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(finite);}
  function geometry(){return {viewport:[innerWidth,innerHeight],visualViewport:window.visualViewport?{width:finite(visualViewport.width),height:finite(visualViewport.height),scale:finite(visualViewport.scale),offsetLeft:finite(visualViewport.offsetLeft),offsetTop:finite(visualViewport.offsetTop)}:null,tiles:slots.filter(s=>s.id).map(s=>({slot:slots.indexOf(s)+1,tile:rect(s.tile),frame:rect(s.frame),speaker:rect(s.audio),speakerGlyph:rect(s.audio?.querySelector('svg'))}))};}
  function observePlayback(reason='pulse'){
    if(!isWorkspace||!opened)return;
    const now={at:new Date().toISOString(),ms:Math.round(performance.now()),visibility:document.visibilityState,focused:document.hasFocus(),session:sessionInfo(),streams:sample()};
    const prev=lastObservation;lastObservation=now;journal.lastSample=now;
    journal.samples.push(now);if(journal.samples.length>LIMITS.samples){journal.samples.shift();journal.droppedSamples++;}
    if(prev){
      const elapsed=now.ms-prev.ms;
      if(elapsed>3500)trace('lifecycle.sample-gap',{elapsedMs:elapsed,before:prev,after:now},'inferred');
      for(const v of now.streams){
        const p=prev.streams.find(x=>x.slot===v.slot&&x.token===v.token&&x.id===v.id);
        if(!v.id||!p||!v.ready||!p.ready){stallSlots.delete(v.slot);continue;}
        const delta=Number.isFinite(v.time)&&Number.isFinite(p.time)?finite(v.time-p.time):null;
        const evidence={slot:v.slot,delta,elapsedMs:elapsed,before:p,after:v,otherStreams:now.streams.filter(x=>x.slot!==v.slot&&x.id),lastCommand,session:now.session};
        if(v.muted!==p.muted)trace('audio.observed-change',evidence);
        if(delta!==null&&elapsed<3500&&(delta<-.5||delta>Math.max(4,elapsed/1000*(v.speed||1)+2)))trace('timeline.discontinuity',evidence,'inferred');
        if(now.visibility==='visible'&&prev.visibility==='visible'&&v.state===1&&p.state===1&&delta!==null&&Math.abs(delta)<.03&&elapsed<3500){
          const start=stallSlots.has(v.slot)?stallSlots.get(v.slot):prev.ms;if(start!==-1){stallSlots.set(v.slot,start);if(now.ms-start>=3500){trace('playback.clock-stall',evidence,'inferred');stallSlots.set(v.slot,-1);}}
        }else{if(stallSlots.get(v.slot)===-1)trace('playback.clock-stall-ended',evidence);stallSlots.delete(v.slot);}
      }
    }
    scheduleCheckpoint(5000);
  }
  // Pocket v0.7.75: explicitly choose a mixable session rather than rely on
  // HTMLMediaElement's default playback category. No keep-awake media needed.
  // The top document owns this override; do not inject into YouTube frames.
  let mixRequested=true,sessionBefore=null,sessionOwned=false,sessionError=null,sessionObserved=null;
  try{mixRequested=localStorage.getItem(KEY+'.audio-session')!=='original';}catch{}
  function sessionInfo(){
    try{const a=navigator.audioSession;return {supported:!!a,requested:mixRequested?'ambient':'original',type:a?.type??null,state:a?.state??null,previousType:sessionBefore,owned:sessionOwned,error:sessionError};}
    catch(e){return {supported:false,requested:mixRequested?'ambient':'original',error:String(e?.message||e)};}
  }
  function paintSession(){const b=document.getElementById('aios-mv-mix');if(!b)return;const info=sessionInfo();b.disabled=!info.supported;b.setAttribute('aria-pressed',String(info.type==='ambient'));b.classList.toggle('mv-active',info.type==='ambient');b.textContent=info.supported?(info.type==='ambient'?'Mix audio: on':info.error?'Mix audio: unavailable':'Mix audio: off'):'Mix audio: unsupported';}
  function observeSession(reason){const now=sessionInfo(),key=JSON.stringify(now);if(key!==sessionObserved){sessionObserved=key;trace('audio.session.'+reason,now);}paintSession();}
  function configureSession(reason){
    if(!isWorkspace)return;
    sessionError=null;
    try{
      const a=navigator.audioSession;
      if(!a){observeSession(reason);return;}
      if(mixRequested){
        if(a.type!=='ambient'){if(!sessionOwned)sessionBefore=a.type;a.type='ambient';sessionOwned=a.type==='ambient';}
        if(a.type!=='ambient')sessionError='Ambient type not accepted';
      }else{
        // Restore only our own override, without clobbering Pocket's pre-existing ambient setting.
        if(sessionOwned&&a.type==='ambient')a.type=sessionBefore||'auto';
        sessionOwned=false;sessionBefore=null;
      }
    }catch(e){sessionError=String(e?.message||e);}
    observeSession(reason);
  }
  function initSession(){
    if(!isWorkspace)return;
    configureSession('startup');
    try{navigator.audioSession?.addEventListener('statechange',()=>observeSession('statechange'));}catch(e){trace('audio.session.observer',{error:String(e?.message||e)});}
    // BFCache return can change the system session. Reapply once at lifecycle boundaries,
    // not repeatedly during playback or scrubbing.
    window.addEventListener('pageshow',e=>{if(e.persisted)configureSession('bfcache');});
    document.addEventListener('visibilitychange',()=>observeSession('visibility'));
  }
  const host=document.createElement('div');host.id='aios-multiview';// Attach only after the complete launcher has been constructed.
  // Light DOM keeps iframe IDs discoverable by the official player API.
  const root=host;
  host.classList.add(isWorkspace?'mv-workspace':'mv-collector');
  // YouTube enforces Trusted Types in Safari. Use DOM nodes, never HTML parsing.
  function node(tag,attrs={},text){
    const n=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    if(text!==undefined)n.textContent=text;
    return n;
  }
  const style=node('style');
  style.textContent=`#aios-multiview{all:initial;font:14px system-ui;color:#172033;position:fixed;inset:0;width:0;height:0;overflow:visible;z-index:2147483647}#aios-multiview *{box-sizing:border-box}#aios-multiview button,#aios-multiview input,#aios-multiview select{font:inherit;color:inherit}#aios-multiview button{border:1px solid #d5d9e2;background:white;border-radius:8px;min-height:44px;min-width:44px;padding:0 10px;cursor:pointer}#aios-multiview button:disabled{opacity:.45}#aios-multiview button.mv-active{background:#eae1ff;border-color:#7654bd}#aios-multiview #aios-mv-pill{position:fixed;left:12px;bottom:calc(78px + env(safe-area-inset-bottom,0px));touch-action:none;z-index:2147483646;background:#fff;color:#503093;border:1px solid #7654bd;box-shadow:0 2px 12px #0003;border-radius:24px}#aios-multiview #aios-mv-panel{position:fixed;inset:0;z-index:2147483647;background:#f7f8fb;display:flex;flex-direction:column;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));gap:6px;overflow:auto}#aios-multiview #aios-mv-panel[hidden]{display:none!important}#aios-multiview .mv-bar,#aios-multiview .mv-controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap}#aios-multiview .mv-bar strong{margin-right:auto}#aios-multiview #aios-mv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(280px,1fr));flex:1 0 auto;gap:8px;min-height:0}#aios-multiview .mv-tile{background:white;border:1px solid #d5d9e2;border-radius:10px;display:flex;flex-direction:column;min-width:0;overflow:hidden}#aios-multiview .mv-tile.mv-active{border:2px solid #7654bd}#aios-multiview .mv-controls{padding:4px}#aios-multiview .mv-controls input{min-width:70px;flex:1;width:80px;height:44px;font-size:16px;border:1px solid #d5d9e2;border-radius:6px;padding:5px}#aios-multiview .mv-screen{position:relative;flex:1;min-height:200px;background:#111;display:grid;place-items:center;color:white}#aios-multiview .mv-screen iframe{display:block;position:absolute;inset:0;width:100%;height:100%;min-height:200px;border:0}#aios-multiview .mv-status{padding:3px 8px;font-size:12px;overflow-wrap:anywhere}#aios-multiview #aios-mv-grid.mv-expanded{grid-template-rows:minmax(260px,1fr) minmax(260px,1fr)}#aios-multiview .mv-tile.mv-large{grid-column:1/-1;grid-row:1}#aios-multiview .mv-tile.mv-small{grid-row:auto}#aios-multiview #aios-mv-grid.mv-expanded{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(280px,auto)}
  @media(max-width:480px){#aios-multiview #aios-mv-grid,#aios-multiview #aios-mv-grid.mv-expanded{grid-template-columns:minmax(200px,1fr);grid-template-rows:none;grid-auto-rows:minmax(290px,auto)}#aios-multiview .mv-tile.mv-large{grid-column:1;grid-row:auto}}#aios-multiview #aios-mv-hint{font-size:12px;color:#535b6b}
  `;
  style.textContent+=`
  #aios-multiview [hidden]{display:none!important}
  #aios-multiview .mv-bar{flex-wrap:wrap;flex-shrink:0}
  #aios-multiview .mv-bar strong{font-size:15px}
  #aios-multiview .mv-bar small{font-size:11px;color:#727888;font-weight:400}
  #aios-multiview button.mv-primary{color:white;background:#6745aa;border-color:#6745aa;font-weight:650}
  #aios-multiview button.mv-icon{appearance:none;-webkit-appearance:none;display:inline-flex!important;align-items:center;justify-content:center;box-sizing:border-box;position:relative;padding:0!important;margin:0;width:44px;height:44px;min-width:44px;min-height:44px;max-width:44px;max-height:44px;flex:0 0 44px;line-height:1;vertical-align:middle;overflow:hidden}
  #aios-multiview button.mv-icon>svg{display:block!important;position:static!important;inset:auto!important;width:20px!important;height:20px!important;min-width:20px;min-height:20px;max-width:20px;max-height:20px;flex:none;margin:0!important;padding:0!important;transform:none!important;pointer-events:none}
  #aios-multiview .mv-tile{min-height:0}
  #aios-multiview .mv-controls{flex:0 0 auto}
  #aios-multiview .mv-tile.mv-active{border-color:#7654bd;box-shadow:inset 0 0 0 1px #7654bd;border-width:1px}
  #aios-multiview .mv-status{flex:0 0 auto}
  #aios-multiview .mv-transport{display:flex;align-items:center;gap:6px;padding:3px 6px;flex:0 0 auto;border-top:1px solid #e8e8ee;background:white}
  #aios-multiview .mv-transport[hidden]{display:none!important}
  #aios-multiview .mv-transport input[type=range]{appearance:auto;-webkit-appearance:auto;flex:1;min-width:0;width:100%;height:44px;margin:0;padding:0;accent-color:#6745aa;touch-action:pan-y}
  #aios-multiview .mv-clock{font:11px system-ui;font-variant-numeric:tabular-nums;white-space:nowrap;color:#535b6b}
  #aios-multiview .mv-controls{flex-wrap:nowrap;gap:4px;padding:4px}
  #aios-multiview .mv-title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;padding-left:5px}
  #aios-multiview .mv-editor,#aios-multiview .mv-options{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:5px;border-top:1px solid #e8e8ee}
  #aios-multiview .mv-editor input{min-width:100px;flex:1;height:44px;font-size:16px;border:1px solid #d5d9e2;border-radius:8px;padding:6px}
  #aios-multiview .mv-options button{min-height:44px}
  #aios-multiview #aios-mv-hint:empty{display:none}
  #aios-multiview #aios-mv-hint:not(:empty){padding:3px 5px}
  #aios-multiview .mv-status{color:#656b79}
  #aios-multiview .mv-status.mv-error{color:#a62a32;background:#fff4f4}
  #aios-multiview .mv-screen{min-height:200px}
  #aios-multiview #aios-mv-grid[data-count="1"]{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(280px,1fr)}
  #aios-multiview #aios-mv-grid[data-count="2"]{grid-template-rows:minmax(280px,1fr)}
  #aios-multiview #aios-mv-grid[data-count="3"]:not(.mv-expanded){grid-template-rows:repeat(2,minmax(260px,1fr))}
  #aios-multiview #aios-mv-grid[data-count="0"]{display:flex;align-items:center;justify-content:center}
  #aios-multiview .mv-empty{color:#677085;text-align:center;padding:24px}
  #aios-multiview .mv-tile.mv-editing:not(.mv-filled) .mv-screen{display:none}
  #aios-multiview .mv-tile.mv-editing:not(.mv-filled){align-self:start}
  #aios-multiview .mv-menu{display:flex;align-items:center;gap:6px;flex-wrap:wrap;background:white;padding:5px;border:1px solid #d5d9e2;border-radius:8px}
  #aios-multiview.mv-collector #aios-mv-panel{inset:auto 12px 12px auto;width:min(480px,calc(100vw - 24px));max-height:calc(100dvh - 24px);border:1px solid #d5d9e2;border-radius:14px;box-shadow:0 5px 24px #0003;overflow:auto}
  #aios-multiview.mv-collector #aios-mv-grid{display:flex;flex-direction:column;gap:5px}
  #aios-multiview.mv-collector .mv-tile{display:grid;grid-template-columns:96px minmax(0,1fr);align-items:center;min-height:62px}
  #aios-multiview.mv-collector .mv-screen{grid-column:1;grid-row:1;min-height:60px;height:60px;margin:4px;border-radius:5px;overflow:hidden}
  #aios-multiview.mv-collector .mv-controls{grid-column:2;grid-row:1}
  #aios-multiview.mv-collector .mv-editor,#aios-multiview.mv-collector .mv-options,#aios-multiview.mv-collector .mv-status{grid-column:1/-1}
  #aios-multiview.mv-collector .mv-tile.mv-editing:not(.mv-filled) .mv-screen{display:none}
  #aios-multiview.mv-collector .mv-tile.mv-editing:not(.mv-filled) .mv-controls{grid-column:1/-1}
  @media(max-width:650px){#aios-multiview.mv-workspace #aios-mv-grid,#aios-multiview.mv-workspace #aios-mv-grid.mv-expanded{grid-template-columns:minmax(200px,1fr);grid-template-rows:none;grid-auto-rows:minmax(280px,auto)}#aios-multiview .mv-tile.mv-large{grid-column:1;grid-row:auto}}
  `;
  root.append(style);
  const launcher=node('button',{id:'aios-mv-pill',type:'button',title:'YouTube multiview'},'▦ 0/4');
  const workspace=node('section',{id:'aios-mv-panel','aria-label':'YouTube multiview'});workspace.hidden=true;
  const toolbar=node('div',{class:'mv-bar'});
  const heading=node('strong',{},'Multiview ');heading.append(node('small',{},'v'+VERSION));toolbar.append(heading);
  function tool(id,label,title,primary=false){const b=node('button',{id:'aios-mv-'+id,type:'button',title,'aria-label':title},label);if(primary)b.classList.add('mv-primary');return b;}
  const mainAction=isWorkspace?tool('pick','← YouTube','Return to YouTube to browse or collect videos'):tool('pick','＋ Browse','Pick a video on YouTube');
  toolbar.append(mainAction);
  if(isYouTube)toolbar.append(tool('current','＋ Current','Add the current video'));
  if(isWorkspace)toolbar.append(tool('pause','Ⅱ All','Pause all videos'));
  const paste=tool('paste','＋ Link','Add a video from a link');
  if(isWorkspace)toolbar.append(paste);else toolbar.append(tool('launch','Watch','Open selected videos in Multiview',true));
  const more=tool('more','⋯','More options');more.setAttribute('aria-expanded','false');toolbar.append(more);
  if(isYouTube)toolbar.append(tool('close','×','Close collection'));
  const menu=node('div',{class:'mv-menu'});menu.hidden=true;
  if(isWorkspace)menu.append(tool('mix','Mix audio: on','Use a mixable ambient audio session for concurrent playback'));else menu.append(paste);
  toolbar.append(tool('report','Report','Copy diagnostic report — includes recent playback history'));
  const hint=node('div',{id:'aios-mv-hint',role:'status'},'');
  const gridNode=node('div',{id:'aios-mv-grid'});
  const empty=node('div',{class:'mv-empty'},isWorkspace?'Add a video to start watching.':'Add the current video, browse, or paste a link.');gridNode.append(empty);
  workspace.append(toolbar,menu,hint,gridNode);
  more.onclick=()=>{menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden));};
  root.append(launcher,workspace);
  document.documentElement.append(host);
  const $=id=>root.querySelector('#aios-mv-'+id), grid=$('grid'), panel=$('panel'), pill=$('pill');
  // Pocket's successful touch model: stop site-level bubbling, keep browser defaults.
  for(const type of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','click','dblclick','contextmenu','keydown','keyup'])host.addEventListener(type,e=>e.stopPropagation());
  let dock=null,drag=null,suppressTapUntil=0;
  try{const d=JSON.parse(localStorage.getItem(KEY+'.dock')||'null');if(Number.isFinite(d?.x)&&Number.isFinite(d?.y))dock=d;}catch{}
  function clampDock(){const v=window.visualViewport, x=v?.offsetLeft||0,y=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight;const p=dock||{x:x+w-pill.offsetWidth-12,y:y+112};pill.style.left=Math.max(x+6,Math.min(p.x,x+w-pill.offsetWidth-6))+'px';pill.style.top=Math.max(y+6,Math.min(p.y,y+h-pill.offsetHeight-6))+'px';pill.style.right='auto';pill.style.bottom='auto';}
  pill.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;const b=pill.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:b.left,top:b.top,moved:false};});
  pill.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<8)return;if(!drag.moved){drag.moved=true;try{pill.setPointerCapture(e.pointerId);}catch{}}dock={x:drag.left+dx,y:drag.top+dy};clampDock();});
  function endDrag(e){if(drag?.id!==e.pointerId)return;if(drag.moved){suppressTapUntil=Date.now()+500;const b=pill.getBoundingClientRect();dock={x:b.left,y:b.top};try{localStorage.setItem(KEY+'.dock',JSON.stringify(dock));}catch{}}drag=null;}
  pill.addEventListener('pointerup',endDrag);pill.addEventListener('pointercancel',endDrag);
  window.addEventListener('resize',clampDock);window.visualViewport?.addEventListener('resize',clampDock);window.visualViewport?.addEventListener('scroll',clampDock);requestAnimationFrame(clampDock);
  function note(s){trace('ui.notice',{message:String(s).slice(0,300)});$('hint').textContent=s;}
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(slots.map(s=>s.id)));if(isWorkspace){const p=new URLSearchParams(location.hash.slice(1));p.set('v',slots.map(s=>s.id||'').join(','));history.replaceState(null,'','#'+p.toString());}}catch(e){note('Storage unavailable: '+e.message);}pill.textContent='▦ '+slots.filter(s=>s.id).length+'/4 · '+VERSION;clampDock();refreshUI();}
  function api(){
    if(window.YT?.Player)return Promise.resolve(window.YT);
    if(apiPromise)return apiPromise;
    apiPromise=new Promise((resolve,reject)=>{
      let elapsed=0;const timer=setInterval(()=>{if(window.YT?.Player){clearInterval(timer);resolve(window.YT);}else if((elapsed+=200)>=15000){clearInterval(timer);reject(new Error('YouTube API unavailable (injection world, CSP, or network)'));}},200);
      if(typeof window.onYouTubeIframeAPIReady!=='function')window.onYouTubeIframeAPIReady=()=>{};
      if(!document.querySelector('script[src*="youtube.com/iframe_api"]')){try{const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.addEventListener('error',()=>{clearInterval(timer);reject(new Error('YouTube API script failed to load'));},{once:true});document.head.append(script);}catch(e){clearInterval(timer);reject(new Error('YouTube API script blocked: '+e.message));}}
    }).catch(e=>{apiPromise=null;throw e;});
    return apiPromise;
  }
  const call=(s,m,...a)=>{
    const write=/^(mute|unMute|pauseVideo|playVideo|seekTo|setPlaybackRate)$/.test(m);
    if(write){lastCommand={commandId:++commandSequence,slot:slots.indexOf(s)+1,token:s.token,method:m,args:a,ms:Math.round(performance.now()),ready:s.ready};trace('command.request',lastCommand);}
    if(s.ready&&typeof s.player?.[m]==='function'){try{const value=s.player[m](...a);if(write)trace('command.dispatched',{...lastCommand});return value;}catch(e){if(write)trace('command.error',{...lastCommand,error:String(e?.message||e).slice(0,200)});else if(s.lastReadError!==m){s.lastReadError=m;trace('api.read-error',{slot:slots.indexOf(s)+1,method:m,error:String(e?.message||e).slice(0,200)});}}}
    else if(write)trace('command.skipped',{...lastCommand,reason:'not ready or method unavailable'});
  };
  function status(s,t){s.state=t;s.status.textContent=t;const error=/error|blocked|unavailable|disabled|failure|missing|no API/i.test(t);s.status.classList.toggle('mv-error',error);s.status.hidden=!isWorkspace||!error;}
  // Audio intent, actual mute state and transport are independent.
  function renderAudio(s){if(!isWorkspace||!s.audio)return;const muted=call(s,'isMuted'),known=typeof muted==='boolean',audible=known&&!muted;const mode=known?(audible?'volume':'mute'):'unknown';if(s.audioMode!==mode){s.audioMode=mode;setIcon(s.audio,audible?'volume':'mute');s.audio.classList.toggle('mv-active',audible);s.tile.classList.toggle('mv-active',audible);s.audio.setAttribute('aria-pressed',String(audible));const label=known?(audible?'Mute this video':'Unmute this video'):'Audio controls not ready';s.audio.title=label;s.audio.setAttribute('aria-label',label);}s.audio.disabled=!s.ready;}
  function audio(i){
    const target=slots[i];if(!target.ready){note('API not ready — use native controls');return;}
    const actual=call(target,'isMuted');if(typeof actual!=='boolean'){note('Audio state unavailable — use native controls');return;}const turnOff=!actual;
    trace('audio.request',{slot:i+1,turnOff,before:sample(),session:sessionInfo()});
    call(target,turnOff?'mute':'unMute');
    // No play/pause/seek calls or retries here. Observe the browser's actual response.
    slots.forEach(renderAudio);setTimeout(()=>{slots.forEach(renderAudio);trace('audio.result',{slot:i+1,after:sample(),session:sessionInfo()});},600);
    $('hint').textContent='';
  }
  function clock(t){if(!Number.isFinite(t))return '–:––';t=Math.max(0,Math.floor(t));const h=Math.floor(t/3600),m=Math.floor(t/60)%60,ss=String(t%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+ss:m+':'+ss;}
  function renderTransport(s){if(!s.transport)return;const state=call(s,'getPlayerState'),duration=call(s,'getDuration'),time=call(s,'getCurrentTime'),playing=state===1||state===3;
    s.play.disabled=!s.ready||typeof state!=='number';s.seek.disabled=!s.ready||![1,2,3].includes(state)||!Number.isFinite(duration)||duration<=0;
    const mode=playing?'pause':'play';if(mode!==s.transportMode){s.transportMode=mode;setIcon(s.play,mode);s.play.title=playing?'Pause this video':'Play this video';s.play.setAttribute('aria-label',s.play.title);}
    if(!s.dragging&&performance.now()>(s.seekHoldUntil||0)){if(Number.isFinite(duration)&&duration>0)s.seek.max=String(duration);s.seek.value=String(Number.isFinite(time)?time:0);}
    s.clock.textContent=clock(s.dragging||performance.now()<(s.seekHoldUntil||0)?Number(s.seek.value):time)+' / '+clock(duration);
  }
  function transportAction(s,kind,method,args=[]){const token=s.token,slot=slots.indexOf(s)+1;trace('transport.intent',{slot,token,kind,before:sample(),session:sessionInfo()});call(s,method,...args);
    setTimeout(()=>{if(token===s.token){renderTransport(s);trace('transport.result',{slot,token,kind,after:sample(),session:sessionInfo()});}},650);
  }
  function createTransport(s,i){const row=node('div',{class:'mv-transport'});row.hidden=true;s.transport=row;
    s.play=btn('','Play this video',()=>{const st=call(s,'getPlayerState');if(typeof st==='number')transportAction(s,'toggle-play',st===1||st===3?'pauseVideo':'playVideo');},'play');s.play.disabled=true;
    s.seek=node('input',{type:'range',min:'0',max:'1',step:'0.1',value:'0','aria-label':'Seek video '+(i+1)});s.seek.disabled=true;s.clock=node('span',{class:'mv-clock'},'–:–– / –:––');
    let gesture=null;
    const begin=()=>{if(!s.ready||s.seek.disabled)return;if(!gesture){gesture={token:s.token,before:sample()};s.dragging=true;trace('seek.begin',{slot:i+1,token:s.token,before:gesture.before});}};
    const cancel=()=>{if(gesture){trace('seek.cancel',{slot:i+1,token:gesture.token});gesture=null;}s.dragging=false;s.seekHoldUntil=0;renderTransport(s);};
    s.cancelSeek=cancel;
    s.seek.addEventListener('pointerdown',begin);
    s.seek.addEventListener('input',()=>{begin();renderTransport(s);});
    s.seek.addEventListener('change',()=>{if(!gesture)begin();if(!gesture)return;const g=gesture;gesture=null;s.dragging=false;if(g.token!==s.token||!s.ready){renderTransport(s);return;}const value=Number(s.seek.value);if(!Number.isFinite(value))return;s.seekHoldUntil=performance.now()+1500;transportAction(s,'seek','seekTo',[value,true]);renderTransport(s);});
    s.seek.addEventListener('pointercancel',cancel);
    s.seek.addEventListener('pointerup',()=>{const g=gesture;setTimeout(()=>{if(g&&gesture===g)cancel();},0);});
    s.seek.addEventListener('keydown',e=>e.stopPropagation());s.seek.addEventListener('blur',()=>{if(gesture)cancel();});
    row.append(s.play,s.seek,s.clock);return row;
  }
  function pauseAll(){slots.forEach(s=>call(s,'pauseVideo'));}
  function destroy(s){if(s.id)trace('slot.destroy',{slot:slots.indexOf(s)+1,id:s.id,token:s.token,ready:s.ready});stallSlots.delete(slots.indexOf(s)+1);s.lastReportedState=null;s.lastReadError=null;s.token++;s.ready=false;s.frame=null;s.audioMode=null;s.cancelSeek?.();renderAudio(s);renderTransport(s);try{s.player?.destroy();}catch{}s.player=null;s.screen.replaceChildren();}
  function clear(i){const s=slots[i];destroy(s);s.id=null;s.input.value='';s.editor.hidden=true;s.options.hidden=true;if(focus===i)focus=-1;renderAudio(s);if(expanded===i){expanded=-1;layout();}status(s,'Empty');persist();}
  async function load(i,id){
    const s=slots[i];destroy(s);s.id=id;s.input.value='https://youtu.be/'+id;s.editor.hidden=true;s.options.hidden=true;persist();if(!isWorkspace){status(s,'Collected');const img=node('img',{src:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',alt:'Selected video thumbnail'});img.style.cssText='width:100%;height:100%;object-fit:contain;position:absolute;inset:0';s.screen.append(img);return;}status(s,'Loading player…');const token=s.token;trace('player.load',{slot:i+1,id,token,session:sessionInfo()});
    try{
      // Load the native player immediately, independently of JS API availability.
      const frame=document.createElement('iframe');
      frame.id='aios-mv-player-'+i+'-'+token;s.frame=frame;
      frame.title='YouTube player '+(i+1);
      frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.src='https://www.youtube.com/embed/'+id+'?enablejsapi=1&playsinline=1&controls=1&autoplay=0&cc_load_policy=1&origin='+encodeURIComponent(location.origin);
      frame.addEventListener('load',()=>{if(token===s.token)trace('iframe.load',{slot:i+1,token,rect:rect(frame)});});s.screen.append(frame);
      const YT=await api();if(token!==s.token)return;
      s.player=new YT.Player(frame.id,{events:{
        onReady:e=>{if(token!==s.token)return;s.player=e.target;s.ready=true;trace('player.ready',{slot:i+1,token,streams:sample(),session:sessionInfo()});call(s,'mute');renderAudio(s);renderTransport(s);status(s,'Ready — tap play');const title=call(s,'getVideoData')?.title;if(title){s.videoTitle=title;s.title.textContent=title;}},
        onStateChange:e=>{if(token!==s.token)return;status(s,({'-1':'Unstarted',0:'Ended',1:'Playing',2:'Paused',3:'Buffering',5:'Cued'})[e.data]||'State '+e.data);const before=s.lastReportedState??null;s.lastReportedState=e.data;const streams=sample();trace('player.state',{slot:i+1,token,previous:before,state:e.data,streams,lastCommand,session:sessionInfo()});if(before===1&&e.data===2)trace('playback.pause-observed',{slot:i+1,token,streams,lastCommand,session:sessionInfo()});renderAudio(s);renderTransport(s);},
        onAutoplayBlocked:()=>{if(token===s.token){trace('player.autoplay-blocked',{slot:i+1,token,streams:sample(),session:sessionInfo()});status(s,'Playback blocked — tap native player');}},
        onPlaybackRateChange:e=>{if(token===s.token)trace('player.rate',{slot:i+1,token,rate:e.data});},
        onError:e=>{if(token===s.token){trace('player.error',{slot:i+1,token,code:e.data,streams:sample(),session:sessionInfo()});const why=({2:'Invalid video',5:'HTML5 playback failure',100:'Removed or private video',101:'Embedding disabled',150:'Embedding disabled',153:'Missing referrer/client identification'})[e.data]||'Playback error';status(s,'YouTube '+e.data+': '+why+' — use ↗ to open original');note('Slot '+(i+1)+' error '+e.data);}}
      }});
      setTimeout(()=>{if(token===s.token&&!s.ready&&s.state==='Loading player…'){trace('player.ready-timeout',{slot:i+1,token});status(s,'No API readiness — try native controls or reload slot');}},15000);
    }catch(e){if(token===s.token){trace('player.setup-error',{slot:i+1,token,error:String(e?.message||e).slice(0,300)});const msg=e.message+' — use native controls';status(s,msg);note('Slot '+(i+1)+': '+msg);}}
  }
  function add(id){if(!valid(id)){note('No valid video ID found');return false;}if(slots.some(s=>s.id===id)){note('Already in grid');return false;}const i=slots.findIndex(s=>!s.id);if(i<0){note('Grid full — remove or replace a slot');return false;}load(i,id);return true;}
  const iconPaths={play:['M8 5l12 7-12 7z'],pause:['M9 5v14','M15 5v14'],volume:['M11 5 6 9H3v6h3l5 4z','M15 9a4 4 0 0 1 0 6','M18 6a8 8 0 0 1 0 12'],mute:['M11 5 6 9H3v6h3l5 4z','m16 9 6 6','m22 9-6 6'],expand:['M8 3H3v5','M16 3h5v5','M21 16v5h-5','M3 16v5h5'],restore:['M3 8h5V3','M21 8h-5V3','M16 21v-5h5','M8 21v-5H3'],close:['m6 6 12 12','M18 6 6 18']};
  function setIcon(button,name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({width:'20',height:'20',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);for(const d of iconPaths[name]){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);svg.append(p);}svg.style.cssText='display:block;position:static;width:20px;height:20px;flex:none;margin:0;padding:0;pointer-events:none';button.replaceChildren(svg);}
  function btn(text,title,fn,icon){const b=document.createElement('button');b.type='button';b.textContent=text;b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;if(icon){b.classList.add('mv-icon');setIcon(b,icon);}return b;}
  function layout(){grid.classList.toggle('mv-expanded',expanded>=0);slots.forEach((s,i)=>{s.tile.classList.toggle('mv-large',expanded===i);if(s.expand){setIcon(s.expand,expanded===i?'restore':'expand');s.expand.setAttribute('aria-pressed',String(expanded===i));}});}
  function refreshUI(){let visible=0,filled=0;slots.forEach((s,i)=>{if(!s.tile)return;const present=!!s.id,editing=!s.editor.hidden;filled+=Number(present);s.tile.hidden=!present&&!editing;s.tile.classList.toggle('mv-filled',present);s.tile.classList.toggle('mv-editing',editing);if(!s.tile.hidden)visible++;s.title.textContent=present?(s.videoTitle||'Video '+(i+1)):'Add video';s.remove.hidden=!present;s.optionsButton.hidden=!present;s.audio.hidden=!present;s.expand.hidden=!present;if(s.transport)s.transport.hidden=!present;renderAudio(s);renderTransport(s);});grid.dataset.count=String(visible);empty.hidden=visible!==0;paste.hidden=filled>=4;const launch=$('launch');if(launch){launch.disabled=filled===0;launch.textContent='Watch'+(filled?' ('+filled+')':'');}const current=$('current');if(current){const id=parse(location.href);current.hidden=!id;current.disabled=filled>=4||slots.some(s=>s.id===id);}mainAction.disabled=isYouTube&&filled>=4;const pause=$('pause');if(pause)pause.hidden=filled===0;}
  function editSlot(i){slots.forEach((s,j)=>{s.options.hidden=true;s.editor.hidden=j!==i;});refreshUI();slots[i].input.focus();}
  slots.forEach((s,i)=>{
    const tile=document.createElement('div');tile.className='mv-tile';s.tile=tile;
    const bar=document.createElement('div');bar.className='mv-controls';
    s.title=node('span',{class:'mv-title'},'Video '+(i+1));bar.append(s.title);
    s.input=node('input',{type:'text',placeholder:'Paste YouTube link','aria-label':'Video '+(i+1)+' URL',autocapitalize:'none',spellcheck:'false'});
    s.editor=node('div',{class:'mv-editor'});s.editor.hidden=true;
    const go=()=>{const id=parse(s.input.value);if(id){s.videoTitle=null;load(i,id);}else note('Invalid YouTube URL');};
    s.input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();go();}});
    s.editor.append(s.input,btn('Load','Load or replace video',go),btn('Cancel','Cancel link entry',()=>{s.editor.hidden=true;refreshUI();}));
    s.audio=btn('','Mute or unmute this video',()=>audio(i),'mute');s.audio.setAttribute('aria-pressed','false');s.audio.disabled=true;
    s.expand=btn('','Expand or restore',()=>{expanded=expanded===i?-1:i;layout();},'expand');s.expand.setAttribute('aria-pressed','false');
    s.options=node('div',{class:'mv-options'});s.options.hidden=true;
    const speed=node('select',{'aria-label':'Playback speed',title:'Playback speed'});
    [0.75,1,1.25,1.5,2].forEach(n=>speed.append(node('option',{value:n},n+'×')));speed.value='1';speed.onchange=()=>{if(s.ready)call(s,'setPlaybackRate',Number(speed.value));else note('Use native video settings until the API is ready');};
    s.options.append(btn('Replace link','Replace video',()=>editSlot(i)));
    if(isWorkspace){const speedLabel=node('label',{},'Speed ');speedLabel.append(speed);s.options.append(speedLabel);}
    s.options.append(btn('Open YouTube ↗','Open original video',()=>{if(s.id)window.open('https://www.youtube.com/watch?v='+s.id,'_blank','noopener');}));
    s.optionsButton=btn('⋯','Video options',()=>{const next=s.options.hidden;slots.forEach(x=>x.options.hidden=true);s.options.hidden=!next;});s.optionsButton.classList.add('mv-icon');
    s.remove=btn('','Remove video',()=>{s.videoTitle=null;clear(i);},'close');
    if(isWorkspace)bar.append(s.audio,s.expand);
    bar.append(s.optionsButton,s.remove);
    s.screen=node('div',{class:'mv-screen'});s.status=node('div',{class:'mv-status'},'');s.status.hidden=true;
    tile.append(bar,s.editor,s.options,s.screen);if(isWorkspace)tile.append(createTransport(s,i));tile.append(s.status);grid.append(tile);
  });
  paste.onclick=()=>{menu.hidden=true;more.setAttribute('aria-expanded','false');const i=slots.findIndex(s=>!s.id);if(i>=0)editSlot(i);else note('Remove or replace a video first');};
  function open(){if(opened)return;if(!host.isConnected)document.documentElement.append(host);opened=true;picking=false;panel.hidden=false;menu.hidden=true;more.setAttribute('aria-expanded','false');previousOverflow=document.body.style.overflow;if(isWorkspace)document.body.style.overflow='hidden';slots.forEach((s,i)=>{if(s.id&&(isWorkspace?!s.frame:!s.screen.firstChild))load(i,s.id);});refreshUI();}
  function close(browse=false){pauseAll();opened=false;slots.forEach(s=>{if(s.frame&&!s.ready){destroy(s);status(s,'Reload on reopen');}});picking=browse;panel.hidden=true;document.body.style.overflow=previousOverflow;if(browse){pill.textContent='Tap a video · Cancel';clampDock();note('Tap a video thumbnail to add it');}else persist();}
  pill.onclick=()=>{if(Date.now()<suppressTapUntil)return;if(picking){picking=false;persist();}open();};
  function returnToYouTube(){pauseAll();const back=new URLSearchParams(location.hash.slice(1)).get('back');let dest='https://www.youtube.com/';try{const u=new URL(back||dest);if(u.protocol==='https:'&&['www.youtube.com','m.youtube.com'].includes(u.hostname))dest=u.href;}catch{}const u=new URL(dest);u.hash=new URLSearchParams({'aios-multiview-return':'1',v:slots.map(s=>s.id||'').join(',')}).toString();trace('handoff.youtube',{ids:slots.map(s=>s.id)});checkpoint();location.assign(u.href);}
  if(isYouTube)$('close').onclick=()=>close();$('pick').onclick=()=>isWorkspace?returnToYouTube():close(true);
  if(isYouTube){$('current').onclick=()=>add(parse(location.href));$('launch').onclick=()=>{const ids=slots.map(s=>s.id||'');if(!ids.some(Boolean)){note('Collect at least one video first');return;}const back=new URL(location.href);back.hash='';const p=new URLSearchParams({'aios-multiview':'1',v:ids.join(','),back:back.href});trace('handoff.workspace',{ids});checkpoint();location.assign('https://example.com/#'+p.toString());};}
  function sample(){return slots.map((s,i)=>({slot:i+1,id:s.id,token:s.token,ready:s.ready,time:finite(call(s,'getCurrentTime')),duration:finite(call(s,'getDuration')),state:call(s,'getPlayerState')??null,muted:call(s,'isMuted')??null,volume:finite(call(s,'getVolume')),speed:finite(call(s,'getPlaybackRate')),buffered:finite(call(s,'getVideoLoadedFraction'))}));}
  // Derive a progress window from the existing passive samples. No new timer,
  // user action, or playback command is needed to obtain this diagnostic.
  function recentProgress(){
    const rows=journal.samples,end=rows.at(-1);
    if(!end)return {status:'no samples'};
    const start=[...rows].reverse().find(r=>end.ms-r.ms>=2500);
    const elapsed=start?end.ms-start.ms:null;
    const ageMs=Math.max(0,Math.round(performance.now())-end.ms);
    if(!start||elapsed>4500)return {status:'insufficient contiguous samples',ageMs,elapsedMs:elapsed};
    const window=rows.filter(r=>r.ms>=start.ms&&r.ms<=end.ms);
    const contiguous=window.every((r,i)=>r.visibility==='visible'&&(!i||r.ms-window[i-1].ms<=2000));
    return {status:contiguous?'sampled':'sampling gap',from:start.at,to:end.at,elapsedMs:elapsed,ageMs,streams:end.streams.filter(v=>v.id).map(v=>{
      const before=start.streams.find(p=>p.slot===v.slot&&p.id===v.id&&p.token===v.token&&p.ready);
      const comparable=!!before&&v.ready&&contiguous&&window.every(r=>r.streams.some(p=>p.slot===v.slot&&p.id===v.id&&p.token===v.token&&p.ready));
      return {slot:v.slot,id:v.id,fromState:before?.state??null,toState:v.state,delta:comparable&&Number.isFinite(v.time)&&Number.isFinite(before.time)?finite(v.time-before.time):null,muted:v.muted};
    }),interpretation:'Net clock displacement, not proof of continuous playback; seeks may change position.'};
  }
  if(isWorkspace){$('pause').onclick=pauseAll;$('mix').onclick=()=>{mixRequested=!mixRequested;try{localStorage.setItem(KEY+'.audio-session',mixRequested?'ambient':'original');}catch{}configureSession('user');};}
  function buildReport(){return {schema:'ai_pill_os.multiview_report.v1',version:VERSION,exportedAt:new Date().toISOString(),mode:isWorkspace?'workspace':'collector',origin:location.origin,runId:RUN,environment:{ua:navigator.userAgent,visibility:document.visibilityState,focused:document.hasFocus(),online:navigator.onLine,touchPoints:navigator.maxTouchPoints,pageAPI:typeof window.YT?.Player},audioSession:sessionInfo(),geometry:geometry(),recentProgress:recentProgress(),slots:sample(),lastCommand,journal,priorRuns,retention:{...LIMITS,scope:'same tab and origin; sessionStorage survives refresh, not guaranteed across tab close',storageError},limitations:['Player values are IFrame API observations, not direct native media state. Cross-origin iframe gestures cannot be inspected.','Temporal association is not proof of cause; unknown values are null.','Video IDs and user agent are included; no page contents, full URLs, cookies or credentials. Review before sharing.']};}
  $('report').onclick=async()=>{if(copying)return;copying=true;const button=$('report');button.disabled=true;trace('copy.request');checkpoint();const report=JSON.stringify(buildReport(),null,2);
    try{await navigator.clipboard.writeText(report);trace('copy.success',{characters:report.length});button.textContent='Copied';const t=$('copy');if(t)t.hidden=true;setTimeout(()=>{button.textContent='Report';},1800);}
    catch(e){trace('copy.error',{error:String(e?.message||e).slice(0,180),characters:report.length});let t=$('copy');if(!t){t=node('textarea',{id:'aios-mv-copy','aria-label':'Diagnostic report — select and copy'});t.readOnly=true;t.style.cssText='width:100%;min-height:110px;font:16px monospace';$('hint').after(t);}t.hidden=false;t.value=report;t.focus();t.select();t.setSelectionRange(0,t.value.length);note('Not copied — select and copy report manually');}
    finally{copying=false;button.disabled=false;checkpoint();}
  };
  // Capture our controls only; native iframe gestures remain opaque.
  host.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b)trace('ui.action',{control:b.id||b.getAttribute('aria-label')||b.textContent,slot:slots.findIndex(s=>s.tile?.contains(b))+1,trusted:e.isTrusted});},true);
  for(const kind of ['visibilitychange','freeze','resume'])document.addEventListener(kind,()=>{trace('lifecycle.'+kind,{session:sessionInfo(),streams:sample()});checkpoint();});
  for(const kind of ['pagehide','pageshow','blur','focus'])window.addEventListener(kind,e=>{trace('lifecycle.'+kind,{persisted:e.persisted??null,activeFrame:slots.findIndex(s=>s.frame&&document.activeElement===s.frame)+1,session:sessionInfo(),streams:sample()});checkpoint();});
  document.addEventListener('securitypolicyviolation',e=>{if(!/youtube|trusted-types/i.test((e.blockedURI||'')+' '+e.effectiveDirective))return;trace('security.csp',{directive:e.effectiveDirective,blockedOrigin:(()=>{try{return new URL(e.blockedURI).origin;}catch{return String(e.blockedURI||'').slice(0,80);}})()});});
  document.addEventListener('click',e=>{
    if(!picking||e.composedPath().includes(host))return;
    const a=e.target.closest?.('a[href]');const id=parse(a?.href);if(!id)return;
    e.preventDefault();e.stopImmediatePropagation();picking=false;open();add(id);
  },true);
  // Keep the launcher alive across YouTube SPA navigation without continuous polling.
  document.addEventListener('yt-navigate-finish',()=>{if(!host.isConnected)document.documentElement.append(host);clampDock();refreshUI();});
  window.addEventListener('pageshow',()=>{if(!host.isConnected)document.documentElement.append(host);clampDock();});
  trace('startup',{mode:isWorkspace?'workspace':'collector',ids:slots.map(s=>s.id),session:sessionInfo()});persist();if(isWorkspace){initSession();open();setInterval(()=>{if(opened&&document.visibilityState==='visible'){slots.forEach(s=>{renderAudio(s);renderTransport(s);});observeSession('sample');observePlayback();}},1000);}checkpoint();
  console.info('[YouTube Multiview v'+VERSION+'] launcher mounted', {viewport:[innerWidth,innerHeight],playerAPI:typeof window.YT?.Player});
})();
