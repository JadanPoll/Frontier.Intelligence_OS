// ==UserScript==
// @name         AI Pill OS - YouTube Multiview
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.1
// @inject-into  page
// @description  Four independent YouTube streams in one tab.
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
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
  const VERSION='0.1.1', KEY='aios.youtube.multiview.v1';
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
  const slots=Array.from({length:4},(_,i)=>({id:valid(saved[i])?saved[i]:null,player:null,ready:false,state:'empty',token:0}));
  let opened=false,picking=false,focus=-1,expanded=-1,apiPromise,previousOverflow='',log=[],lastCheck=null;
  const host=document.createElement('div');host.id='aios-multiview';document.body.append(host);
  // Light DOM keeps iframe IDs discoverable by the official player API.
  const root=host;
  root.innerHTML=`<style>
  #aios-multiview{all:initial;font:14px system-ui;color:#172033;position:relative;z-index:2147483647}
  *{box-sizing:border-box}button,input,select{font:inherit;color:inherit}
  button{border:1px solid #d5d9e2;background:white;border-radius:8px;min-height:44px;padding:0 10px;cursor:pointer}
  button:disabled{opacity:.45}button.active{background:#eae1ff;border-color:#7654bd}
  #aios-mv-pill{position:fixed;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:2147483646;background:#fff;color:#503093;border:1px solid #7654bd;box-shadow:0 2px 12px #0003;border-radius:24px}
  #aios-mv-panel{position:fixed;inset:0;z-index:2147483647;background:#f7f8fb;display:flex;flex-direction:column;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));gap:6px;overflow:auto}
  #aios-mv-panel[hidden]{display:none}.bar,.controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.bar strong{margin-right:auto}
  #aios-mv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(280px,1fr));flex:1 0 auto;gap:8px;min-height:0}
  .tile{background:white;border:1px solid #d5d9e2;border-radius:10px;display:flex;flex-direction:column;min-width:0;overflow:hidden}
  .tile.active{border:2px solid #7654bd}.controls{padding:4px}.controls input{min-width:70px;flex:1;width:80px;height:44px;border:1px solid #d5d9e2;border-radius:6px;padding:5px}
  .screen{position:relative;flex:1;min-height:200px;background:#111;display:grid;place-items:center;color:white}
  .screen iframe{display:block;position:absolute;inset:0;width:100%;height:100%;min-height:200px;border:0}
  .status{padding:3px 8px;font-size:12px;overflow-wrap:anywhere}
  #aios-mv-grid.expanded{grid-template-rows:minmax(260px,1fr) minmax(260px,1fr)}
  .tile.large{grid-column:1/-1;grid-row:1}.tile.small{grid-row:auto}
  #aios-mv-grid.expanded{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(280px,auto)}
  @media(max-width:480px){#aios-mv-grid,#aios-mv-grid.expanded{grid-template-columns:minmax(200px,1fr);grid-template-rows:none;grid-auto-rows:minmax(290px,auto)}.tile.large{grid-column:1;grid-row:auto}}
  #aios-mv-hint{font-size:12px;color:#535b6b}
  </style><button id="aios-mv-pill" title="YouTube multiview">▦ 0/4</button>
  <section id="aios-mv-panel" hidden><div class="bar"><strong>Multiview <small>v${VERSION}</small></strong><button id="aios-mv-pick">＋ Browse</button><button id="aios-mv-current">＋ Current</button><button id="aios-mv-check">Check streams</button><button id="aios-mv-pause">Ⅱ All</button><button id="aios-mv-report">Report</button><button id="aios-mv-close" title="Pause and return to YouTube">×</button></div><div id="aios-mv-hint" role="status">Add videos, then tap play in each native player. ♪ selects audio.</div><div id="aios-mv-grid"></div></section>`;
  // Scope every style rule to this workspace, without touching native YouTube.
  const style=root.querySelector('style');
  style.textContent=style.textContent.replace(/([^{}]+)\{/g,(whole,selectors)=>{const trimmed=selectors.trim();if(trimmed.startsWith('@'))return whole;return selectors.split(',').map(x=>{x=x.trim();return x.startsWith('#aios-multiview')?x:'#aios-multiview '+x;}).join(',')+'{';});
  const $=id=>root.querySelector('#aios-mv-'+id), grid=$('grid'), panel=$('panel'), pill=$('pill');
  function note(s){log.push(new Date().toISOString()+' '+s);if(log.length>80)log.shift();$('hint').textContent=s;}
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(slots.map(s=>s.id)));}catch(e){note('Storage unavailable: '+e.message);}pill.textContent='▦ '+slots.filter(s=>s.id).length+'/4';}
  function api(){
    if(window.YT?.Player)return Promise.resolve(window.YT);
    if(apiPromise)return apiPromise;
    apiPromise=new Promise((resolve,reject)=>{
      let elapsed=0;const timer=setInterval(()=>{if(window.YT?.Player){clearInterval(timer);resolve(window.YT);}else if((elapsed+=200)>=15000){clearInterval(timer);reject(new Error('YouTube API unavailable after 15s'));}},200);
      if(typeof window.onYouTubeIframeAPIReady!=='function')window.onYouTubeIframeAPIReady=()=>{};
      if(!document.querySelector('script[src*="youtube.com/iframe_api"]')){const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.head.append(s);}
    }).catch(e=>{apiPromise=null;throw e;});
    return apiPromise;
  }
  const call=(s,m,...a)=>{if(s.ready&&typeof s.player?.[m]==='function'){try{return s.player[m](...a);}catch(e){note(m+': '+e.message);}}};
  function status(s,t){s.state=t;s.status.textContent=t;}
  function audio(i){if(!slots[i].ready){note('API not ready — use native volume controls');return;}focus=focus===i?-1:i;slots.forEach((s,j)=>{call(s,j===focus?'unMute':'mute');s.audio.classList.toggle('active',j===focus);s.tile.classList.toggle('active',j===focus);});note('Audio focus '+(focus<0?'off':focus+1)+' — if Safari pauses, tap native play.');}
  function pauseAll(){slots.forEach(s=>call(s,'pauseVideo'));}
  function destroy(s){s.token++;s.ready=false;s.frame=null;try{s.player?.destroy();}catch{}s.player=null;s.screen.replaceChildren();}
  function clear(i){const s=slots[i];destroy(s);s.id=null;s.input.value='';if(focus===i){focus=-1;s.audio.classList.remove('active');s.tile.classList.remove('active');}status(s,'Empty');persist();}
  async function load(i,id){
    const s=slots[i];destroy(s);s.id=id;s.input.value='https://youtu.be/'+id;persist();status(s,'Loading player…');const token=s.token;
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
    }catch(e){if(token===s.token)status(s,e.message+' — native controls still available');}
  }
  function add(id){if(!valid(id)){note('No valid video ID found');return false;}if(slots.some(s=>s.id===id)){note('Already in grid');return false;}const i=slots.findIndex(s=>!s.id);if(i<0){note('Grid full — remove or replace a slot');return false;}load(i,id);return true;}
  function btn(text,title,fn){const b=document.createElement('button');b.textContent=text;b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b;}
  function layout(){grid.classList.toggle('expanded',expanded>=0);slots.forEach((s,i)=>s.tile.classList.toggle('large',expanded===i));}
  slots.forEach((s,i)=>{
    const tile=document.createElement('div');tile.className='tile';s.tile=tile;
    const bar=document.createElement('div');bar.className='controls';
    s.input=document.createElement('input');s.input.placeholder='Video '+(i+1)+' URL';s.input.setAttribute('aria-label','Video '+(i+1)+' URL');s.input.type='text';
    const go=()=>{const id=parse(s.input.value);if(id)load(i,id);else note('Invalid YouTube URL');};
    s.input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();go();}});
    s.audio=btn('♪','Toggle audio focus',()=>audio(i));
    const speed=document.createElement('select');speed.title='Playback speed';speed.setAttribute('aria-label','Playback speed');
    [0.75,1,1.25,1.5,2].forEach(n=>{const o=document.createElement('option');o.value=n;o.textContent=n+'×';speed.append(o);});speed.value='1';speed.onchange=()=>{call(s,'setPlaybackRate',Number(speed.value));};
    bar.append(s.input,btn('＋','Load or replace video',go),s.audio,speed,btn('⤢','Expand or restore',()=>{expanded=expanded===i?-1:i;layout();}),btn('↗','Open original video',()=>{if(s.id)window.open('https://www.youtube.com/watch?v='+s.id,'_blank','noopener');}),btn('×','Remove video',()=>clear(i)));
    s.screen=document.createElement('div');s.screen.className='screen';s.status=document.createElement('div');s.status.className='status';s.status.textContent='Empty';tile.append(bar,s.screen,s.status);grid.append(tile);
  });
  function open(){if(opened)return;opened=true;picking=false;panel.hidden=false;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.querySelectorAll('video').forEach(v=>v.pause());slots.forEach((s,i)=>{if(s.id&&!s.frame)load(i,s.id);});}
  function close(browse=false){pauseAll();opened=false;slots.forEach(s=>{if(s.frame&&!s.ready){destroy(s);status(s,'Reload on reopen');}});picking=browse;panel.hidden=true;document.body.style.overflow=previousOverflow;if(browse){pill.textContent='＋ Tap video • cancel';note('Tap a video thumbnail to add it');}else persist();}
  pill.onclick=()=>{if(picking){picking=false;persist();}open();};
  $('close').onclick=()=>close();$('pick').onclick=()=>close(true);
  $('current').onclick=()=>add(parse(location.href));
  function sample(){return slots.map((s,i)=>({slot:i+1,id:s.id,token:s.token,ready:s.ready,time:call(s,'getCurrentTime'),state:call(s,'getPlayerState'),muted:call(s,'isMuted')}));}
  $('check').onclick=()=>{const b=$('check');b.disabled=true;const start=performance.now(),before=sample();note('Measuring playback for 3 seconds…');setTimeout(()=>{const after=sample();lastCheck={seconds:(performance.now()-start)/1000,visible:document.visibilityState,streams:after.map((v,i)=>({...v,delta:v.id&&v.token===before[i].token&&Number.isFinite(v.time)&&Number.isFinite(before[i].time)?+(v.time-before[i].time).toFixed(2):null}))};b.disabled=false;const active=lastCheck.streams.filter(v=>v.id);note(active.length?'Progress: '+active.map(v=>v.slot+': '+(v.delta===null?'unknown':v.delta+'s')).join(' · '):'No videos loaded');},3000);};
  $('pause').onclick=pauseAll;
  $('report').onclick=async()=>{const report=JSON.stringify({version:VERSION,ua:navigator.userAgent,viewport:[innerWidth,innerHeight],pageAPI:typeof window.YT?.Player,lastCheck,slots:slots.map(s=>({id:s.id,state:s.state,ready:s.ready,frameSize:s.frame?[s.frame.clientWidth,s.frame.clientHeight]:null,actualState:call(s,'getPlayerState'),time:call(s,'getCurrentTime'),muted:call(s,'isMuted'),speed:call(s,'getPlaybackRate')})),log},null,2);try{await navigator.clipboard.writeText(report);note('Report copied');}catch{window.prompt('Copy report',report);}};
  document.addEventListener('click',e=>{
    if(!picking||e.composedPath().includes(host))return;
    const a=e.target.closest?.('a[href]');const id=parse(a?.href);if(!id)return;
    e.preventDefault();e.stopImmediatePropagation();picking=false;open();add(id);
  },true);
  persist();
})();
