// ==UserScript==
// @name         AI Pill OS - YouTube Multiview
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.2.0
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
  const VERSION='0.2.0', KEY='aios.youtube.multiview.v1';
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
  let opened=false,picking=false,focus=-1,expanded=-1,apiPromise,previousOverflow='',log=[],lastCheck=null;
  const host=document.createElement('div');host.id='aios-multiview';// Attach only after the complete launcher has been constructed.
  // Light DOM keeps iframe IDs discoverable by the official player API.
  const root=host;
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
  root.append(style);
  const launcher=node('button',{id:'aios-mv-pill',type:'button',title:'YouTube multiview'},'▦ 0/4');
  const workspace=node('section',{id:'aios-mv-panel','aria-label':'YouTube multiview'});workspace.hidden=true;
  const toolbar=node('div',{class:'mv-bar'});
  const heading=node('strong',{},'Multiview ');heading.append(node('small',{},'v'+VERSION));toolbar.append(heading);
  for(const [id,label,title] of [
    ...(isWorkspace?[
      ['pick','YouTube ↗','Return to YouTube'],
      ['check','Check streams','Measure playback progress'],
      ['pause','Ⅱ All','Pause all videos']
    ]:[
      ['pick','＋ Browse','Choose a YouTube video'],
      ['current','＋ Current','Add current video'],
      ['launch','Open Multiview','Open the independent playback workspace in this tab']
    ]),
    ['report','Report','Copy diagnostic report'],
    ['close','×','Pause and return to YouTube']
  ])toolbar.append(node('button',{id:'aios-mv-'+id,type:'button',title},label));
  workspace.append(toolbar,node('div',{id:'aios-mv-hint',role:'status'},isWorkspace?'Tap play in each native player. ♪ selects audio.':'Collect up to four videos, then tap Open Multiview. Playback runs on example.com.'),node('div',{id:'aios-mv-grid'}));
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
  function note(s){log.push(new Date().toISOString()+' '+s);if(log.length>80)log.shift();$('hint').textContent=s;}
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(slots.map(s=>s.id)));if(isWorkspace){const p=new URLSearchParams(location.hash.slice(1));p.set('v',slots.map(s=>s.id||'').join(','));history.replaceState(null,'','#'+p.toString());}}catch(e){note('Storage unavailable: '+e.message);}pill.textContent='▦ '+slots.filter(s=>s.id).length+'/4 · '+VERSION;clampDock();}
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
  const call=(s,m,...a)=>{if(s.ready&&typeof s.player?.[m]==='function'){try{return s.player[m](...a);}catch(e){note(m+': '+e.message);}}};
  function status(s,t){s.state=t;s.status.textContent=t;}
  function audio(i){if(!slots[i].ready){note('API not ready — use native volume controls');return;}focus=focus===i?-1:i;slots.forEach((s,j)=>{call(s,j===focus?'unMute':'mute');s.audio.classList.toggle('mv-active',j===focus);s.tile.classList.toggle('mv-active',j===focus);});note('Audio focus '+(focus<0?'off':focus+1)+' — if Safari pauses, tap native play.');}
  function pauseAll(){slots.forEach(s=>call(s,'pauseVideo'));}
  function destroy(s){s.token++;s.ready=false;s.frame=null;try{s.player?.destroy();}catch{}s.player=null;s.screen.replaceChildren();}
  function clear(i){const s=slots[i];destroy(s);s.id=null;s.input.value='';if(focus===i){focus=-1;s.audio.classList.remove('mv-active');s.tile.classList.remove('mv-active');}status(s,'Empty');persist();}
  async function load(i,id){
    const s=slots[i];destroy(s);s.id=id;s.input.value='https://youtu.be/'+id;persist();if(!isWorkspace){status(s,'Collected — ready to open Multiview');const img=node('img',{src:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',alt:'Selected video thumbnail'});img.style.cssText='width:100%;height:100%;object-fit:contain;position:absolute;inset:0';s.screen.append(img);return;}status(s,'Loading player…');const token=s.token;
    try{
      // Load the native player immediately, independently of JS API availability.
      const frame=document.createElement('iframe');
      frame.id='aios-mv-player-'+i+'-'+token;s.frame=frame;
      frame.title='YouTube player '+(i+1);
      frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.src='https://www.youtube.com/embed/'+id+'?enablejsapi=1&playsinline=1&controls=1&autoplay=0&cc_load_policy=1&origin='+encodeURIComponent(location.origin);
      s.screen.append(frame);
      const YT=await api();if(token!==s.token)return;
      s.player=new YT.Player(frame.id,{events:{
        onReady:e=>{if(token!==s.token)return;s.player=e.target;s.ready=true;call(s,i===focus?'unMute':'mute');status(s,'Ready — tap play');},
        onStateChange:e=>{if(token!==s.token)return;status(s,({'-1':'Unstarted',0:'Ended',1:'Playing',2:'Paused',3:'Buffering',5:'Cued'})[e.data]||'State '+e.data);if(e.data===1){if(!opened)call(s,'pauseVideo');else if(i!==focus)call(s,'mute');}},
        onAutoplayBlocked:()=>{if(token===s.token)status(s,'Playback blocked — tap native player');},
        onError:e=>{if(token===s.token){const why=({2:'Invalid video',5:'HTML5 playback failure',100:'Removed or private video',101:'Embedding disabled',150:'Embedding disabled',153:'Missing referrer/client identification'})[e.data]||'Playback error';status(s,'YouTube '+e.data+': '+why+' — use ↗ to open original');note('Slot '+(i+1)+' error '+e.data);}}
      }});
      setTimeout(()=>{if(token===s.token&&!s.ready&&s.state==='Loading player…')status(s,'No API readiness — try native controls or reload slot');},15000);
    }catch(e){if(token===s.token){const msg=e.message+' — use native controls';status(s,msg);note('Slot '+(i+1)+': '+msg);}}
  }
  function add(id){if(!valid(id)){note('No valid video ID found');return false;}if(slots.some(s=>s.id===id)){note('Already in grid');return false;}const i=slots.findIndex(s=>!s.id);if(i<0){note('Grid full — remove or replace a slot');return false;}load(i,id);return true;}
  function btn(text,title,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b;}
  function layout(){grid.classList.toggle('mv-expanded',expanded>=0);slots.forEach((s,i)=>s.tile.classList.toggle('mv-large',expanded===i));}
  slots.forEach((s,i)=>{
    const tile=document.createElement('div');tile.className='mv-tile';s.tile=tile;
    const bar=document.createElement('div');bar.className='mv-controls';
    s.input=document.createElement('input');s.input.placeholder='Video '+(i+1)+' URL';s.input.setAttribute('aria-label','Video '+(i+1)+' URL');s.input.type='text';
    const go=()=>{const id=parse(s.input.value);if(id)load(i,id);else note('Invalid YouTube URL');};
    s.input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();go();}});
    s.audio=btn('♪','Toggle audio focus',()=>audio(i));
    const speed=document.createElement('select');speed.title='Playback speed';speed.setAttribute('aria-label','Playback speed');
    [0.75,1,1.25,1.5,2].forEach(n=>{const o=document.createElement('option');o.value=n;o.textContent=n+'×';speed.append(o);});speed.value='1';speed.onchange=()=>{call(s,'setPlaybackRate',Number(speed.value));};
    bar.append(s.input,btn('＋','Load or replace video',go));if(isWorkspace)bar.append(s.audio,speed,btn('⤢','Expand or restore',()=>{expanded=expanded===i?-1:i;layout();}));bar.append(btn('↗','Open original video',()=>{if(s.id)window.open('https://www.youtube.com/watch?v='+s.id,'_blank','noopener');}),btn('×','Remove video',()=>clear(i)));
    s.screen=document.createElement('div');s.screen.className='mv-screen';s.status=document.createElement('div');s.status.className='mv-status';s.status.textContent='Empty';tile.append(bar,s.screen,s.status);grid.append(tile);
  });
  function open(){if(opened)return;if(!host.isConnected)document.documentElement.append(host);opened=true;picking=false;panel.hidden=false;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';if(isYouTube)document.querySelectorAll('video').forEach(v=>v.pause());slots.forEach((s,i)=>{if(s.id&&(isWorkspace?!s.frame:!s.screen.firstChild))load(i,s.id);});}
  function close(browse=false){pauseAll();opened=false;slots.forEach(s=>{if(s.frame&&!s.ready){destroy(s);status(s,'Reload on reopen');}});picking=browse;panel.hidden=true;document.body.style.overflow=previousOverflow;if(browse){pill.textContent='＋ Tap video • cancel';clampDock();note('Tap a video thumbnail to add it');}else persist();}
  pill.onclick=()=>{if(Date.now()<suppressTapUntil)return;if(picking){picking=false;persist();}open();};
  function returnToYouTube(){pauseAll();const back=new URLSearchParams(location.hash.slice(1)).get('back');let dest='https://www.youtube.com/';try{const u=new URL(back||dest);if(u.protocol==='https:'&&['www.youtube.com','m.youtube.com'].includes(u.hostname))dest=u.href;}catch{}const u=new URL(dest);u.hash=new URLSearchParams({'aios-multiview-return':'1',v:slots.map(s=>s.id||'').join(',')}).toString();location.assign(u.href);}
  $('close').onclick=()=>isWorkspace?returnToYouTube():close();$('pick').onclick=()=>isWorkspace?returnToYouTube():close(true);
  if(isYouTube){$('current').onclick=()=>add(parse(location.href));$('launch').onclick=()=>{const ids=slots.map(s=>s.id||'');if(!ids.some(Boolean)){note('Collect at least one video first');return;}const back=new URL(location.href);back.hash='';const p=new URLSearchParams({'aios-multiview':'1',v:ids.join(','),back:back.href});location.assign('https://example.com/#'+p.toString());};}
  function sample(){return slots.map((s,i)=>({slot:i+1,id:s.id,token:s.token,ready:s.ready,time:call(s,'getCurrentTime'),state:call(s,'getPlayerState'),muted:call(s,'isMuted')}));}
  if(isWorkspace)$('check').onclick=()=>{const b=$('check');b.disabled=true;const start=performance.now(),before=sample();note('Measuring playback for 3 seconds…');setTimeout(()=>{const after=sample();lastCheck={seconds:(performance.now()-start)/1000,visible:document.visibilityState,streams:after.map((v,i)=>({...v,delta:v.id&&v.token===before[i].token&&Number.isFinite(v.time)&&Number.isFinite(before[i].time)?+(v.time-before[i].time).toFixed(2):null}))};b.disabled=false;const active=lastCheck.streams.filter(v=>v.id);note(active.length?'Progress: '+active.map(v=>v.slot+': '+(v.delta===null?'unknown':v.delta+'s')).join(' · '):'No videos loaded');},3000);};
  if(isWorkspace)$('pause').onclick=pauseAll;
  $('report').onclick=async()=>{const report=JSON.stringify({version:VERSION,mode:isWorkspace?'workspace':'collector',origin:location.origin,ua:navigator.userAgent,viewport:[innerWidth,innerHeight],pageAPI:typeof window.YT?.Player,visualViewport:window.visualViewport?{width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale,offsetLeft:visualViewport.offsetLeft,offsetTop:visualViewport.offsetTop}:null,lastCheck,slots:slots.map(s=>({id:s.id,state:s.state,ready:s.ready,frameSize:s.frame?[s.frame.clientWidth,s.frame.clientHeight]:null,actualState:call(s,'getPlayerState'),time:call(s,'getCurrentTime'),muted:call(s,'isMuted'),speed:call(s,'getPlaybackRate')})),log},null,2);try{await navigator.clipboard.writeText(report);note('Report copied');}catch{let t=root.querySelector('#aios-mv-copy');if(!t){t=document.createElement('textarea');t.id='aios-mv-copy';t.readOnly=true;t.style.cssText='width:100%;min-height:110px;font:16px monospace';$('hint').after(t);}t.value=report;t.focus();t.select();t.setSelectionRange(0,t.value.length);note('Clipboard unavailable — select and copy report manually');}};
  document.addEventListener('click',e=>{
    if(!picking||e.composedPath().includes(host))return;
    const a=e.target.closest?.('a[href]');const id=parse(a?.href);if(!id)return;
    e.preventDefault();e.stopImmediatePropagation();picking=false;open();add(id);
  },true);
  // Keep the launcher alive across YouTube SPA navigation without continuous polling.
  document.addEventListener('yt-navigate-finish',()=>{if(!host.isConnected)document.documentElement.append(host);clampDock();});
  window.addEventListener('pageshow',()=>{if(!host.isConnected)document.documentElement.append(host);clampDock();});
  persist();if(isWorkspace)open();
  console.info('[YouTube Multiview v'+VERSION+'] launcher mounted', {viewport:[innerWidth,innerHeight],playerAPI:typeof window.YT?.Player});
})();
