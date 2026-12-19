// ==UserScript==
// @name         AI Pill OS - YouTube Multiview
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.2.52
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.YouTube_Multiview.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.YouTube_Multiview.user.js
// @inject-into  auto
// @description  Independent YouTube streams in a movable canvas.
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @match        https://example.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==
/* Architecture reference: David Fliesen's MIT-licensed PodQuad
   https://github.com/DavidFliesen/podquad (independent implementation).
   Uses official YouTube IFrame API; no stream extraction.
   Maintenance / causal model / verified baseline / rejected mechanisms:
   https://github.com/JadanPoll/Frontier.Intelligence_OS/blob/main/multiview/Research.md
   Device evidence: multiview/evidence.json. Read before changing media behavior.
   v0.2.12: 9/9 live two-player integration cases, single audible focus.
   Do not treat parent ambient, frame readback, or dual-audio experiments as a
   substitute for verified mute-first admission and observed audio handoff. */
(() => {
  'use strict';
  const VERSION='0.2.52', KEY='aios.youtube.multiview.v1';
  // Optional frame-side evidence and document-local AudioSession configuration.
  // No native control interception, frame-side playback commands, or cross-origin DOM access.
  const FRAME_CHANNEL='aios.multiview.frame.v1';
  // Timestamped captions: independent implementation informed by
  // krkn-s/userscripts, BradGroux/youtube-transcript-minimal and
  // MorganOnCode/youtube-to-claude-transcriptiser. No token fabrication,
  // third-party proxy, microphone or audio extraction.
  function captionText(x){return typeof x==='string'?x.replace(/\s+/g,' ').trim().slice(0,1200):'';}
  function normalizeCues(rows){
    const out=[],seen=new Set();
    for(const r of rows.slice(0,16000)){
      const t=typeof r?.t==='number'?r.t:NaN,text=captionText(r?.text),d=Number(r?.d);
      if(!Number.isFinite(t)||t<0||t>86400*7||!text)continue;
      const k=t+'|'+text;if(seen.has(k))continue;seen.add(k);out.push({t,d:Number.isFinite(d)&&d>0?d:null,text});
    }
    out.sort((a,b)=>a.t-b.t);
    return out;
  }
  function jsonAt(source,start){
    if(start<0)return null;const open=source[start];if(open!=='{'&&open!=='[')return null;
    const close=open==='{'?'}':']';let depth=0,quoted=false,escape=false;
    for(let i=start;i<source.length;i++){
      const c=source[i];if(quoted){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quoted=false;continue;}
      if(c==='"'){quoted=true;continue;}if(c===open)depth++;else if(c===close&&!--depth){try{return JSON.parse(source.slice(start,i+1));}catch{return null;}}
    }return null;
  }
  function objectAfter(source,re){const m=re.exec(source);if(!m)return null;const start=m.index+m[0].length;return jsonAt(source,start);}
  function parseCaptionBody(raw){
    raw=String(raw||'').replace(/^\)\]\}'\s*/,'').trim();if(!raw)return [];
    if(raw[0]==='{'){const data=JSON.parse(raw);return normalizeCues((data.events||[]).filter(x=>Array.isArray(x.segs)).map(x=>({t:Number(x.tStartMs)/1000,d:Number(x.dDurationMs)/1000,text:x.segs.map(y=>y.utf8||'').join('')})));}
    if(raw[0]==='<'){
      const xml=new DOMParser().parseFromString(raw,'text/xml');if(xml.querySelector('parsererror'))return [];
      return normalizeCues([...xml.querySelectorAll('text,p')].map(x=>({t:x.hasAttribute('start')?Number(x.getAttribute('start')):Number(x.getAttribute('t'))/1000,d:x.hasAttribute('dur')?Number(x.getAttribute('dur')):Number(x.getAttribute('d'))/1000,text:x.textContent})));
    }return [];
  }
  // Display grouping only: the original cue times/text remain the sync source.
  const CAPTION_CHUNK={target:440,max:600,maxStartSpan:55,unknownGap:18,silence:6};
  function paragraphLimit(value){const n=Number(value);return Number.isFinite(n)&&n>=50&&n<=1000?Math.round(n/50)*50:600;}
  // A reading viewport is a line/column capacity, not just an area.
  // Bucket down, reserving a little room for word wrapping and context.
  function paragraphCapacity(w,h,glyph,line){
    const columns=Math.max(1,Math.floor(w/Math.max(1,glyph)));
    const lines=Math.max(1,Math.floor(h/Math.max(1,line)));
    const estimated=Math.floor(columns*lines*.95);
    const bucket=Math.max(50,Math.min(1000,Math.floor(estimated/50)*50));
    return {columns,lines,estimated,bucket};
  }
  function stableParagraphBucket(estimate,previous){
    if(previous&&estimate.estimated>=previous-15&&estimate.estimated<previous+75)return previous;
    return estimate.bucket;
  }
  function captionChunkPolicy(limit=CAPTION_CHUNK.max){const max=paragraphLimit(limit);return {...CAPTION_CHUNK,max,target:Math.round(CAPTION_CHUNK.target*max/CAPTION_CHUNK.max),maxStartSpan:Math.max(10,Math.round(CAPTION_CHUNK.maxStartSpan*max/CAPTION_CHUNK.max))};}
  function readableCues(cues,limit=CAPTION_CHUNK.max){
    const policy=captionChunkPolicy(limit);
    const out=[];let group=null,last=null;
    const stamp=c=>c.t+'|'+c.text;
    const words=t=>t.split(/\s+/);
    const key=w=>w.toLowerCase().replace(/^[\p{P}]+|[\p{P}]+$/gu,'');
    for(const c of cues){
      let rest=c.text,overlap=0;
      const gap=last?c.t-last.t:Infinity;
      // Start-to-start spacing is not silence: transcript-panel cues often
      // have no duration and already contain 8–12 seconds of speech.
      const continuous=!!last&&gap>=0&&(Number.isFinite(last.d)&&last.d>0?gap-last.d<=CAPTION_CHUNK.silence:gap<=CAPTION_CHUNK.unknownGap);
      if(group&&gap>=0&&gap<=5){
        const a=words(group.text),b=words(rest);
        for(let n=Math.min(a.length,b.length);n>=2;n--){
          if(b.slice(0,n).every((w,j)=>key(w)&&key(w)===key(a[a.length-n+j]))){overlap=n;break;}
        }
        if(rest===last?.text&&gap<=.65)overlap=b.length;
        if(overlap===b.length&&gap>.65)overlap=0;
        if(overlap)rest=b.slice(overlap).join(' ');
      }
      const join=group&&continuous&&c.t-group.t<=policy.maxStartSpan&&group.text.length+rest.length+1<=policy.max&&(group.text.length<policy.target||!/[.!?]["'”’)]?$/.test(group.text)||overlap>0);
      if(group&&!rest&&gap<=.65){group.stamps.push(stamp(c));group.members.push(c);group.cueParts.push(group.parts.length-1);last=c;continue;}
      if(join){const prefix=/^[,.;:!?]/.test(rest)?'':' ';group.text+=prefix+rest;group.parts.push({t:c.t,text:prefix+rest});group.cueParts.push(group.parts.length-1);group.stamps.push(stamp(c));group.members.push(c);}
      else{const text=rest||c.text;group={t:c.t,text,stamps:[stamp(c)],members:[c],parts:[{t:c.t,text}],cueParts:[0]};out.push(group);}
      last=c;
    }return out;
  }
  function captionChunkStats(rows){
    const lengths=rows.map(r=>r.text.length).sort((a,b)=>a-b);
    return {rows:rows.length,medianChars:lengths.length?lengths[Math.floor(lengths.length/2)]:0,meanChars:lengths.length?Math.round(lengths.reduce((a,b)=>a+b,0)/lengths.length):0,maxChars:lengths.at(-1)||0,mappedCues:rows.reduce((n,r)=>n+r.stamps.length,0)};
  }
  function cueIndex(cues,t){let lo=0,hi=cues.length;while(lo<hi){const mid=(lo+hi)>>1;if(cues[mid].t<=t)lo=mid+1;else hi=mid;}return lo-1;}
  function parsePanelCues(data){
    const rows=[],stack=[data];let continuation=null;
    const clock=t=>/^\d+(?::\d{1,2}){1,2}$/.test(String(t||''))?String(t).split(':').reduce((n,x)=>n*60+Number(x),0):NaN;
    const str=x=>typeof x==='string'?x:x?.content??x?.simpleText??x?.runs?.map(r=>r.text||'').join('')??'';
    while(stack.length&&rows.length<16000){
      const x=stack.pop();if(!x||typeof x!=='object')continue;
      const a=x.transcriptSegmentRenderer,b=x.transcriptSegmentViewModel;
      if(a){rows.push({t:Number(a.startMs)/1000,d:(Number(a.endMs)-Number(a.startMs))/1000,text:str(a.snippet)});continue;}
      if(b){rows.push({t:clock(str(b.timestamp)),d:null,text:str(b.simpleText||b.text||b.snippet)});continue;}
      if(x.continuationItemRenderer&&!continuation)continuation=x.continuationItemRenderer.continuationEndpoint?.continuationCommand?.token||null;
      for(const v of Object.values(x))if(v&&typeof v==='object')stack.push(v);
    }
    return {cues:normalizeCues(rows),continuation};
  }
  if(window.top!==window.self){
    if(window.parent!==window.top||!['www.youtube.com','m.youtube.com'].includes(location.hostname)||!location.pathname.startsWith('/embed/')||new URLSearchParams(location.search).get('origin')!=='https://example.com')return;
    try{if(new URL(document.referrer).origin!=='https://example.com')return;}catch{return;}
    const key=location.pathname.split('/')[2];if(!/^[\w-]{11}$/.test(key||''))return;
    let media=null,seq=0,frameSessionBefore=null,frameSessionOwned=false,mediaGeneration=0,sourceGeneration=0,lastSource=null;
    function evidence(){const v=media||document.querySelector('video');let a=null,buffered=null,seekable=null;try{a=navigator.audioSession;}catch{}
      if(v){const src=v.currentSrc||'';if(src!==lastSource){sourceGeneration++;lastSource=src;}const ranges=r=>Array.from({length:Math.min(r.length,12)},(_,i)=>[Math.round(r.start(i)*1000)/1000,Math.round(r.end(i)*1000)/1000]);try{buffered=ranges(v.buffered);seekable=ranges(v.seekable);}catch{}}
      return {sessionType:a?.type??null,sessionState:a?.state??null,paused:v?.paused??null,muted:v?.muted??null,time:Number.isFinite(v?.currentTime)?Math.round(v.currentTime*1000)/1000:null,seeking:v?.seeking??null,readyState:v?.readyState??null,networkState:v?.networkState??null,errorCode:v?.error?.code??null,buffered,seekable,mediaGeneration,sourceGeneration,online:navigator.onLine,volume:v?.volume??null,visibility:document.visibilityState,activation:navigator.userActivation?.isActive??null};}
    function send(kind,detail={}){window.parent.postMessage({channel:FRAME_CHANNEL,version:VERSION,id:key,seq:++seq,kind,at:Date.now(),...evidence(),...detail},'https://example.com');}
    const events=['play','playing','pause','seeking','seeked','waiting','volumechange','ended','error','emptied','loadstart','stalled','abort','suspend','loadedmetadata','canplay'];
    function onMedia(e){if(e.target===media)send('media.'+e.type);}
    function bind(){const v=document.querySelector('video.html5-main-video')||document.querySelector('video');if(v===media)return;if(media)for(const k of events)media.removeEventListener(k,onMedia);media=v;mediaGeneration++;if(v){for(const k of events)v.addEventListener(k,onMedia);send('media.bound');}else send('media.unbound');}
    function classify(t){if(!t?.closest)return 'other';if(t.closest('.ytp-progress-bar,.ytp-progress-bar-container,.ytp-scrubber-container'))return 'seek';if(t.closest('.ytp-mute-button,.ytp-volume-panel'))return 'audio';if(t.closest('.ytp-play-button,.ytp-large-play-button'))return 'transport';if(t.closest('.ytp-chrome-bottom,.ytp-chrome-top,.ytp-settings-menu'))return 'controls';if(t.closest('video,.html5-video-container,.html5-video-player'))return 'surface';return 'other';}
    for(const k of ['pointerdown','pointerup','pointercancel','click'])document.addEventListener(k,e=>{if(e.isTrusted)send('gesture.'+k,{target:classify(e.target),pointerType:e.pointerType||null});},true);
    try{navigator.audioSession?.addEventListener('statechange',()=>send('session.change'));}catch{}
    let captionEnabled=false,captionJob=0,captionTimer=null,captionLast='',captionController=null;
    const captionDeadline=async(url,options={},signal)=>{
      const u=new URL(url,location.origin);if(u.origin!==location.origin)throw Error('caption origin unavailable');
      const c=new AbortController(),timer=setTimeout(()=>c.abort(),7000);
      const abort=()=>c.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)c.abort();
      try{const res=await fetch(u.href,{credentials:'same-origin',...options,signal:c.signal});if(!res.ok)throw Error('HTTP '+res.status);const raw=await res.text();if(raw.length>12000000)throw Error('response too large');return raw;}
      finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
    };
    function currentTracks(){
      const p=document.querySelector('#movie_player');
      for(const get of [()=>p?.getPlayerResponse?.(),()=>window.ytInitialPlayerResponse,()=>document.querySelector('ytd-watch-flexy')?.playerResponse]){
        try{const v=get();if(v?.videoDetails?.videoId&&v.videoDetails.videoId!==key)continue;const tracks=v?.captions?.playerCaptionsTracklistRenderer?.captionTracks;if(Array.isArray(tracks)&&tracks.length)return tracks;}catch{}
      }
      for(const script of document.scripts){
        const raw=script.textContent||'';if(!raw.includes('captionTracks')||raw.length>12000000)continue;
        const tracks=objectAfter(raw,/"captionTracks"\s*:\s*/);if(Array.isArray(tracks)&&tracks.length)return tracks;
      }return [];
    }
    function chooseTrack(tracks){const lang=(navigator.language||'en').toLowerCase().split('-')[0],match=t=>String(t.languageCode||'').toLowerCase().split('-')[0]===lang;
      return tracks.find(t=>match(t)&&t.kind!=='asr')||tracks.find(match)||tracks.find(t=>t.kind!=='asr')||tracks[0];
    }
    function captionURL(value){try{const u=new URL(value,location.origin);if(u.origin!==location.origin||u.pathname!=='/api/timedtext'||u.searchParams.get('v')!==key)return null;return u;}catch{return null;}}
    function liveCaption(){
      if(!captionEnabled)return;const v=media||document.querySelector('video');if(!v||!Number.isFinite(v.currentTime))return;
      const nodes=[...document.querySelectorAll('.ytp-caption-window-container .ytp-caption-segment')];
      let text=captionText(nodes.map(n=>n.textContent).join(' '));
      if(!text){try{for(const track of v.textTracks||[]){if(track.mode==='showing'&&track.activeCues?.length){text=captionText([...track.activeCues].map(c=>c.text||'').join(' '));if(text)break;}}}catch{}}
      if(text===captionLast)return;captionLast=text;send('caption.live',{cue:text?{t:v.currentTime,d:null,text}:null});
    }
    async function fetchCaptions(request){
      captionController?.abort();const controller=new AbortController();captionController=controller;const signal=controller.signal;const job=++captionJob;
      const attempts=[];let track=null;const still=()=>captionEnabled&&job===captionJob&&!signal.aborted;
      const noteAttempt=(source,result)=>{attempts.push({source,result:String(result).slice(0,100)});};
      const deliver=(cues,source,partial=false)=>{if(still())send('caption.result',{request,cues,source,partial,language:track?.languageCode||null,attempts});};
      try{
        let tracks=currentTracks();track=chooseTrack(tracks);
        const urls=[];
        // Prefer actual caption requests made by the current player, without
        // extracting or replaying authentication fields separately.
        for(const entry of performance.getEntriesByType('resource').slice(-1500).reverse()){
          const u=captionURL(entry.name);if(u&&(!track||u.searchParams.get('lang')===track.languageCode))urls.push(u);
          if(urls.length>=1)break;
        }
        const trackUrl=captionURL(track?.baseUrl);
        if(trackUrl){const u=new URL(trackUrl);u.searchParams.set('fmt','json3');urls.push(u);}
        for(const u of [...new Map(urls.map(x=>[x.href,x])).values()]){
          if(!still())return;
          try{const cues=parseCaptionBody(await captionDeadline(u,{},signal));noteAttempt('player timedtext',cues.length+' cues');if(cues.length){deliver(cues,'timedtext');return;}}catch(e){noteAttempt('player timedtext',e?.name==='AbortError'?'timeout or cancelled':e.message);}
        }
        if(!still())return;
        // Fetch only the same-origin watch-page metadata. Use YouTube's actual
        // page context and transcript endpoint; no forged client or attestation.
        const html=await captionDeadline('/watch?v='+key,{},signal);
        if(!still())return;
        const response=objectAfter(html,/\bytInitialPlayerResponse\s*=\s*/);
        if(response?.videoDetails?.videoId===key){
          track=chooseTrack(response.captions?.playerCaptionsTracklistRenderer?.captionTracks||[])||track;
          const u=captionURL(track?.baseUrl);
          if(u&&!urls.some(x=>x.href===u.href)){u.searchParams.set('fmt','json3');try{const cues=parseCaptionBody(await captionDeadline(u,{},signal));noteAttempt('watch timedtext',cues.length+' cues');if(cues.length){deliver(cues,'timedtext');return;}}catch(e){noteAttempt('watch timedtext',e?.name==='AbortError'?'timeout or cancelled':e.message);}}
        }
        if(!still())return;
        const context=objectAfter(html,/"INNERTUBE_CONTEXT"\s*:\s*/);
        const apiKey=html.match(/"INNERTUBE_API_KEY"\s*:\s*"([A-Za-z0-9_-]+)"/)?.[1];
        if(!context?.client||!apiKey){noteAttempt('transcript panel','page context unavailable');deliver([],'live');return;}
        // Modern Show transcript panel: use its page-issued parameters if
        // available. Otherwise the documented-by-implementation panel format
        // contains only this video ID (field 149, nested id and mode 2).
        let params=html.match(/"tag":"PAmodern_transcript_view"\},"globalConfiguration":\{"params":"([^"]+)"/)?.[1];
        if(params){try{if(!atob(decodeURIComponent(params)).includes(key))params=null;}catch{params=null;}}
        if(!params)params=btoa(String.fromCharCode(0xaa,0x09,key.length+4,0x0a,key.length)+key+String.fromCharCode(0x18,0x02));
        let body={panelId:'PAmodern_transcript_view',params},rows=[],seen=new Set(),partial=false;
        for(let page=0;page<6&&body&&still();page++){
          try{const raw=await captionDeadline('/youtubei/v1/get_panel?key='+encodeURIComponent(apiKey)+'&prettyPrint=false',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({context,...body})},signal);
            const got=parsePanelCues(JSON.parse(raw.replace(/^\)\]\}'\s*/,'')));rows.push(...got.cues);noteAttempt('transcript panel',got.cues.length+' cues');
            const next=got.continuation;if(!next||seen.has(next)||!got.cues.length){partial=!!next;break;}seen.add(next);partial=true;body={panelId:'PAmodern_transcript_view',continuation:next};
          }catch(e){noteAttempt('transcript panel',e?.name==='AbortError'?'timeout or cancelled':e.message);partial=rows.length>0;break;}
        }
        deliver(normalizeCues(rows),rows.length?'panel':'live',partial);
      }catch(e){noteAttempt('caption lookup',e?.name==='AbortError'?'timeout or cancelled':e.message);deliver([],'live');}
    }
    window.addEventListener('message',e=>{
      if(e.origin!=='https://example.com'||e.source!==window.parent)return;
      const request=e.data;if(request?.channel===FRAME_CHANNEL&&request.version===VERSION&&request.id===key&&['caption.request','caption.observe'].includes(request.kind)&&Number.isSafeInteger(request.request)){
        captionEnabled=true;captionLast='';if(!captionTimer)captionTimer=setInterval(liveCaption,250);
        liveCaption();if(request.kind==='caption.request')void fetchCaptions(request.request);return;
      }
      if(request?.channel===FRAME_CHANNEL&&request.version===VERSION&&request.id===key&&request.kind==='caption.stop'){captionEnabled=false;captionJob++;captionController?.abort();clearInterval(captionTimer);captionTimer=null;return;}
      const v=e.data;if(!v||v.channel!==FRAME_CHANNEL||v.version!==VERSION||v.id!==key||v.kind!=='session.configure'||typeof v.ambient!=='boolean')return;
      let error=null;
      try{const a=navigator.audioSession;if(!a)error='unsupported';else if(v.ambient){
        if(a.type!=='ambient'){if(!frameSessionOwned)frameSessionBefore=a.type;a.type='ambient';frameSessionOwned=a.type==='ambient';}
        if(a.type!=='ambient')error='ambient not accepted';
      }else{if(frameSessionOwned&&a.type==='ambient')a.type=frameSessionBefore||'auto';frameSessionOwned=false;frameSessionBefore=null;}}
      catch(err){error=String(err?.message||err).slice(0,200);}
      send('session.configured',{requestedAmbient:v.ambient,error,owned:frameSessionOwned});
    });
    send('hello');bind();
    // Poll only while attached, once per second; avoid scanning YouTube on every DOM mutation.
    let last='',lastSampleAt=0;const pulse=setInterval(()=>{bind();const v=evidence(),sig=JSON.stringify([v.sessionType,v.sessionState,v.paused,v.muted,v.seeking,v.readyState,v.networkState,v.errorCode,v.mediaGeneration,v.sourceGeneration,v.online]);if(sig!==last){last=sig;send('state');}if(media&&!media.paused&&Date.now()-lastSampleAt>=15000){lastSampleAt=Date.now();send('media.sample');}},1000);
    window.addEventListener('pagehide',e=>{if(!e.persisted){clearInterval(pulse);clearInterval(captionTimer);captionController?.abort();}});
    return;
  }
  if(location.pathname.startsWith('/embed/')||document.getElementById('aios-multiview'))return;
  const isWorkspace=location.origin==='https://example.com'&&new URLSearchParams(location.hash.slice(1)).has('aios-multiview');
  const isYouTube=['www.youtube.com','m.youtube.com'].includes(location.hostname);
  if(!isWorkspace&&!isYouTube)return;
  const valid=id=>typeof id==='string'&&/^[\w-]{11}$/.test(id);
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
  let saved=[],lastSlotsRaw=null;try{lastSlotsRaw=localStorage.getItem(KEY);saved=JSON.parse(lastSlotsRaw||'[]');}catch{}
  if(!Array.isArray(saved)) saved=[];
  const MAX_STREAMS=16, LANE_BASE=1000, streamIndices=Array.from({length:MAX_STREAMS},(_,i)=>i);
  const WORKSPACE_NAME='aios_multiview_canvas',COLLECTOR_NAME='aios_multiview_collector',WORKSPACE_INBOX=KEY+'.workspace-inbox.v1',INCOMING_KEY=KEY+'.incoming.v1';
  const incoming=new URLSearchParams(location.hash.slice(1));
  if(isWorkspace&&incoming.has('v')&&!saved.some(valid))saved=incoming.get('v').split(',').slice(0,MAX_STREAMS).map(id=>valid(id)?id:null);
  if(isYouTube&&incoming.has('aios-multiview-return')){try{history.replaceState(null,'',location.pathname+location.search);}catch{}}
  const seenIds=new Set();
  const slots=Array.from({length:MAX_STREAMS},(_,i)=>{
    const id=valid(saved[i])&&!seenIds.has(saved[i])?saved[i]:null;if(id)seenIds.add(id);
    return {id,player:null,ready:false,state:'empty',token:0};
  });
  let opened=false,picking=false,expanded=-1,apiPromise,previousOverflow='',workspaceConflict=false;
  let singleAudio=true,audioOperation=null,handoffOperation=null,policyReconcile=null,operationSequence=0;
  let groupRun=null,groupPaused=[],pauseRun=null;
  try{singleAudio=localStorage.getItem(KEY+'.audio-policy')!=='independent';}catch{}
  // Pocket lifecycle journal + AI Pill evidence packet: bounded, local, versioned.
  const RUN=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const JOURNAL_KEY=KEY+'.journal.v1';
  const LIMITS={events:120,samples:45,priorRuns:2};
  const TEST_KEY=KEY+'.self-test.v1';let selfTest=null,testActive=null;
  try{selfTest=JSON.parse(sessionStorage.getItem(TEST_KEY)||'null');if(selfTest?.status==='running')selfTest.status='interrupted by navigation or refresh';}catch{}
  let priorRuns=[],storageError=null,checkpointTimer=null,copying=false;
  try{const old=JSON.parse(sessionStorage.getItem(JOURNAL_KEY)||'null');if(old?.current?.runId)priorRuns=[old.current,...(Array.isArray(old.priorRuns)?old.priorRuns:[])].slice(0,LIMITS.priorRuns);}catch(e){storageError=String(e?.name||'read failed');}
  const journal={runId:RUN,version:VERSION,mode:isWorkspace?'workspace':'collector',startedAt:new Date().toISOString(),events:[],samples:[],counts:{},examples:{},droppedEvents:0,droppedSamples:0,lastSample:null};
  let sequence=0,commandSequence=0,lastCommand=null,lastObservation=null,lastCanvasGesture=null;
  const STALL_MS=12000,stallWatch=new Map();let recoveryRun=null;
  journal.stallIncidents=[];
  function checkpoint(){try{sessionStorage.setItem(JOURNAL_KEY,JSON.stringify({current:journal,priorRuns}));storageError=null;}catch(e){storageError=String(e?.name||'write failed');}}
  let checkpointDue=0;
  function scheduleCheckpoint(delay=750){const due=Date.now()+delay;if(checkpointTimer!==null){if(checkpointDue<=due)return;clearTimeout(checkpointTimer);}checkpointDue=due;checkpointTimer=setTimeout(()=>{checkpointTimer=null;checkpointDue=0;checkpoint();},delay);}
  function trace(kind,detail={},classification='observed'){
    const e={...detail,...(detail.kind!==undefined?{detailKind:detail.kind}:{}),seq:++sequence,at:new Date().toISOString(),ms:Math.round(performance.now()),kind,classification,visibility:document.visibilityState};
    journal.counts[kind]=(journal.counts[kind]||0)+1;
    journal.events.push(e);if(journal.events.length>LIMITS.events){journal.events.shift();journal.droppedEvents++;}
    if(/error|blocked|timeout|interruption|stall|gap|session|command|copy|startup|handoff|pause-observed|transport.result|audio.result/i.test(kind)||classification!=='observed')journal.examples[kind]=e;
    if(/^frame\.(media\.(pause|volumechange|seeking|seeked)|gesture\.pointerdown|session\.change)$/.test(kind)||kind==='playback.pause-observed')journal.examples[kind+':'+detail.slot]=e;
    scheduleCheckpoint();return e;
  }
  function finite(x){return Number.isFinite(x)?Math.round(x*1000)/1000:null;}
  function rect(el){if(!el)return null;const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(finite);}
  function geometry(){return {viewport:[innerWidth,innerHeight],canvasBounds:{panel:rect(panel),grid:rect(grid),toolbar:rect(toolbar),scrollTop:panel.scrollTop,scrollHeight:panel.scrollHeight,clientHeight:panel.clientHeight,gridHeight:grid.clientHeight,text:rect(anchor),textOverlay:textOverlay(),textSnap:!canvas.float,inspector:rect(inspector)},visualViewport:window.visualViewport?{width:finite(visualViewport.width),height:finite(visualViewport.height),scale:finite(visualViewport.scale),offsetLeft:finite(visualViewport.offsetLeft),offsetTop:finite(visualViewport.offsetTop)}:null,tiles:slots.filter(s=>s.id).map(s=>({slot:slots.indexOf(s)+1,tile:rect(s.tile),frame:rect(s.frame),speaker:rect(s.audio),speakerGlyph:rect(s.audio?.querySelector('svg')),transport:rect(s.transport),seek:rect(s.seek),play:rect(s.play)}))};}
  // A stalled clock may be reported as PLAYING or BUFFERING. Measure actual
  // progress over contiguous visible samples; never infer intent from a pause.
  function stallStep(old,v,now,eligible){
    if(!eligible||!v.ready||!v.id||![1,3].includes(v.state)||!Number.isFinite(v.time))return null;
    if(!old||old.id!==v.id||old.token!==v.token||now-old.lastAt>3500||Math.abs(v.time-old.position)>.15)return {id:v.id,token:v.token,position:v.time,since:now,lastAt:now,reported:false};
    return {...old,lastAt:now};
  }
  function rememberStall(event){journal.stallIncidents.push(event);if(journal.stallIncidents.length>32)journal.stallIncidents.shift();scheduleCheckpoint();}
  function paintRecovery(){
    const b=$('recover-stalled');if(!b)return;
    const count=[...stallWatch.values()].filter(x=>x.reported).length;
    b.textContent=recoveryRun?'Recovering…':'Recover stalled'+(count?' ('+count+')':'');
    b.disabled=!count||!!testActive||mediaBusy();
  }
  function observeStalls(now,prev){
    const confirmed=[];
    for(const v of now.streams){
      const s=slots[v.slot-1],old=stallWatch.get(v.slot),command=s.lastDispatchedCommand;
      const recent=command&&['playVideo','pauseVideo','seekTo','cueVideoById','loadVideoById'].includes(command.method)&&now.ms-command.ms<2500;
      const eligible=now.visibility==='visible'&&!testActive&&!s.pending&&!s.dragging&&!recent;
      const next=stallStep(old,v,now.ms,eligible);
      if(next&&!next.clockReported&&now.ms-next.since>=3500){next.clockReported=true;trace('playback.clock-stall',{slot:v.slot,id:v.id,token:v.token,position:next.position,elapsedMs:now.ms-next.since,state:v.state,thresholdMs:3500},'inferred');}
      if(!next||old&&next.since!==old.since){
        if(old?.reported){const event={kind:'stall.exit',slot:v.slot,id:old.id,token:old.token,at:now.at,ms:now.ms,reason:!eligible?'observation interrupted':!next?'not playing/buffering':'clock moved',before:old.position,after:v};rememberStall(event);trace('playback.stall-exit',event);}if(old?.clockReported&&(!next||next.since!==old.since))trace('playback.clock-stall-ended',{slot:v.slot,id:v.id,token:v.token,state:v.state},'observed');
        stallWatch.delete(v.slot);
      }
      if(!next)continue;
      if(!old||next.since!==old.since){next.before=prev?.streams.find(p=>p.slot===v.slot&&p.token===v.token)||null;next.nativeAtStart=s.frameEvidence||null;}
      if(!next.reported&&now.ms-next.since>=STALL_MS){
        next.reported=true;confirmed.push(v.slot);
        const event={slot:v.slot,id:v.id,token:v.token,at:now.at,ms:now.ms,since:next.since,position:next.position,before:next.before,after:v,nativeAtStart:next.nativeAtStart,nativeNow:s.frameEvidence||null,nativeEvents:s.frameStallEvents?.slice(-6)||[],online:navigator.onLine,lastCommand:s.lastDispatchedCommand||null,session:now.session};
        rememberStall({...event,kind:'stall.detected'});trace('playback.stall-detected',event,'inferred');
      }
      stallWatch.set(v.slot,next);
    }
    if(confirmed.length){
      const active=[...stallWatch.entries()].filter(([,x])=>x.reported);
      const correlated=active.filter(([,x])=>confirmed.some(i=>Math.abs(x.since-stallWatch.get(i).since)<=2500)).map(([i])=>i);
      if(correlated.length>1){const e={slots:correlated,at:now.at,ms:now.ms,streams:now.streams};rememberStall({...e,kind:'stall.cluster'});trace('playback.stall-cluster',e,'inferred');}
      if(!recoveryRun)note((correlated.length>1?correlated.length+' videos stalled':'Video '+confirmed[0]+' stalled')+' · ⋯ → Recover stalled');
    }
    paintRecovery();
  }
  function observePlayback(reason='pulse'){
    if(!isWorkspace||!opened)return;
    const now={at:new Date().toISOString(),ms:Math.round(performance.now()),visibility:document.visibilityState,focused:document.hasFocus(),session:sessionInfo(),streams:sample()};
    const prev=lastObservation;lastObservation=now;journal.lastSample=now;if(singleAudio&&now.streams.filter(v=>v.ready&&v.muted===false).length>1)reconcileAudioPolicy('periodic observation');
    journal.samples.push(now);if(journal.samples.length>LIMITS.samples){journal.samples.shift();journal.droppedSamples++;}
    if(prev){
      const elapsed=now.ms-prev.ms;
      if(elapsed>3500)trace('lifecycle.sample-gap',{elapsedMs:elapsed,before:prev,after:now},'inferred');
      for(const v of now.streams){
        const p=prev.streams.find(x=>x.slot===v.slot&&x.token===v.token&&x.id===v.id);
        if(!v.id||!p||!v.ready||!p.ready)continue;
        const delta=Number.isFinite(v.time)&&Number.isFinite(p.time)?finite(v.time-p.time):null;
        const evidence={slot:v.slot,delta,elapsedMs:elapsed,before:p,after:v,otherStreams:now.streams.filter(x=>x.slot!==v.slot&&x.id),lastCommand,session:now.session};
        // Readback is evidence, not a user preference. In particular, admission,
        // scrubbing, policy reconciliation and tests temporarily mute players.
        if(v.muted!==p.muted)trace('audio.observed-change',evidence);
        if(delta!==null&&elapsed<3500&&(delta<-.5||delta>Math.max(4,elapsed/1000*(v.speed||1)+2)))trace('timeline.discontinuity',evidence,'inferred');
      }
    }
    observeStalls(now,prev);scheduleCheckpoint(5000);
  }
  // Pocket v0.7.75: explicitly choose a mixable session rather than rely on
  // HTMLMediaElement's default playback category. This does not change VideoAudio admission.
  // The optional frame probe observes category readback without modifying it.
  let mixRequested=true,sessionBefore=null,sessionOwned=false,sessionError=null,sessionObserved=null;
  try{mixRequested=localStorage.getItem(KEY+'.audio-session')!=='original';}catch{}
  function sessionInfo(){
    try{const a=navigator.audioSession;return {supported:!!a,requested:mixRequested?'ambient':'original',type:a?.type??null,state:a?.state??null,previousType:sessionBefore,owned:sessionOwned,error:sessionError};}
    catch(e){return {supported:false,requested:mixRequested?'ambient':'original',error:String(e?.message||e)};}
  }
  function paintSession(){const b=document.getElementById('aios-mv-mix');if(!b)return;const info=sessionInfo();b.disabled=!info.supported||!!testActive||mediaBusy();b.setAttribute('aria-pressed',String(info.type==='ambient'));b.classList.toggle('mv-active',info.type==='ambient');b.textContent=info.supported?(info.type==='ambient'?'Ambient: on':info.error?'Ambient: unavailable':'Ambient: off'):'Ambient: unsupported';}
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
    for(const s of slots)if(s.frameEvidence)configureFrameSession(s,reason);
  }
  function configureFrameSession(s,reason){
    if(!s.frame?.contentWindow||!s.id)return;
    try{s.frame.contentWindow.postMessage({channel:FRAME_CHANNEL,version:VERSION,id:s.id,kind:'session.configure',ambient:mixRequested},'https://www.youtube.com');trace('frame.session.request',{slot:slots.indexOf(s)+1,token:s.token,ambient:mixRequested,reason});}catch(e){trace('frame.session.error',{slot:slots.indexOf(s)+1,error:String(e?.name||e)});}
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
  style.textContent=`#aios-multiview{all:initial;font:14px system-ui;color:#172033;position:fixed;inset:0;width:0;height:0;overflow:visible;z-index:2147483000}#aios-multiview *{box-sizing:border-box}#aios-multiview button,#aios-multiview input,#aios-multiview select{font:inherit;color:inherit}#aios-multiview button{border:1px solid #d5d9e2;background:white;border-radius:8px;min-height:44px;min-width:44px;padding:0 10px;cursor:pointer}#aios-multiview button:disabled{opacity:.45}#aios-multiview button.mv-active{background:#eae1ff;border-color:#7654bd}#aios-multiview #aios-mv-pill{position:fixed;left:12px;bottom:calc(78px + env(safe-area-inset-bottom,0px));touch-action:none;z-index:2147483646;background:#fff;color:#503093;border:1px solid #7654bd;box-shadow:0 2px 12px #0003;border-radius:24px}#aios-multiview #aios-mv-panel{position:fixed;inset:0;z-index:2147483647;background:#f7f8fb;display:flex;flex-direction:column;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));gap:6px;overflow:auto}#aios-multiview #aios-mv-panel[hidden]{display:none!important}#aios-multiview .mv-bar,#aios-multiview .mv-controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap}#aios-multiview .mv-bar strong{margin-right:auto}#aios-multiview #aios-mv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(280px,1fr));flex:1 0 auto;gap:8px;min-height:0}#aios-multiview .mv-tile{background:white;border:1px solid #d5d9e2;border-radius:10px;display:flex;flex-direction:column;min-width:0;overflow:hidden}#aios-multiview .mv-tile.mv-active{border:2px solid #7654bd}#aios-multiview .mv-controls{padding:4px}#aios-multiview .mv-controls input{min-width:70px;flex:1;width:80px;height:44px;font-size:16px;border:1px solid #d5d9e2;border-radius:6px;padding:5px}#aios-multiview .mv-screen{position:relative;flex:1;min-height:200px;background:#111;display:grid;place-items:center;color:white}#aios-multiview .mv-screen iframe{display:block;position:absolute;inset:0;width:100%;height:100%;min-height:200px;border:0}#aios-multiview .mv-status{padding:3px 8px;font-size:12px;overflow-wrap:anywhere}#aios-multiview #aios-mv-grid.mv-expanded{grid-template-rows:minmax(260px,1fr) minmax(260px,1fr)}#aios-multiview .mv-tile.mv-large{grid-column:1/-1;grid-row:1}#aios-multiview .mv-tile.mv-small{grid-row:auto}#aios-multiview #aios-mv-grid.mv-expanded{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(280px,auto)}
  @media(max-width:480px){#aios-multiview #aios-mv-grid,#aios-multiview #aios-mv-grid.mv-expanded{grid-template-columns:minmax(200px,1fr);grid-template-rows:none;grid-auto-rows:minmax(290px,auto)}#aios-multiview .mv-tile.mv-large{grid-column:1;grid-row:auto}}#aios-multiview #aios-mv-hint{font-size:12px;color:#535b6b}
  `;
  style.textContent+=`
  #aios-multiview [hidden]{display:none!important}
  #aios-multiview .mv-bar{flex-wrap:wrap;flex-shrink:0}
  #aios-multiview .mv-bar strong{font-size:15px}
  #aios-multiview .mv-bar small{font-size:11px;color:#727888;font-weight:400}
  #aios-multiview .mv-bar .mv-limit-alert{color:#87500c;font-weight:650}
  #aios-multiview button.mv-primary{color:white;background:#6745aa;border-color:#6745aa;font-weight:650}
  #aios-multiview button.mv-icon{appearance:none;-webkit-appearance:none;display:inline-flex!important;align-items:center;justify-content:center;box-sizing:border-box;position:relative;padding:0!important;margin:0;width:44px;height:44px;min-width:44px;min-height:44px;max-width:44px;max-height:44px;flex:0 0 44px;line-height:1;vertical-align:middle;overflow:hidden}
  #aios-multiview button.mv-icon>svg{display:block!important;position:static!important;inset:auto!important;width:20px!important;height:20px!important;min-width:20px;min-height:20px;max-width:20px;max-height:20px;flex:none;margin:0!important;padding:0!important;transform:none!important;pointer-events:none}
  #aios-multiview .mv-tile{min-height:0}
  #aios-multiview .mv-controls{flex:0 0 auto}
  #aios-multiview .mv-tile.mv-active{border-color:#7654bd;box-shadow:inset 0 0 0 1px #7654bd;border-width:1px}
  #aios-multiview .mv-status{flex:0 0 auto}
  #aios-multiview .mv-transport{display:flex;align-items:center;gap:6px;padding:3px 6px;flex:0 0 auto;border-top:1px solid #e8e8ee;background:white}
  #aios-multiview .mv-transport[hidden]{display:none!important}
  #aios-multiview .mv-seek{position:relative;display:flex;align-items:center;flex:1;min-width:32px;height:44px;padding:0 9px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer;outline-offset:-2px}
  #aios-multiview .mv-seek[aria-disabled=true]{opacity:.4;cursor:default}
  #aios-multiview .mv-track{width:100%;height:4px;background:#d5d9e2;position:relative;border-radius:4px;pointer-events:none}
  #aios-multiview .mv-fill{position:absolute;inset:0 auto 0 0;background:#6745aa;border-radius:4px;width:0;pointer-events:none}
  #aios-multiview .mv-knob{position:absolute;left:0;top:50%;transform:translate(-50%,-50%);width:14px;height:14px;border-radius:50%;background:#6745aa;pointer-events:none}
  #aios-multiview .mv-pending{outline:1px dashed #6745aa;outline-offset:-2px}
  #aios-multiview .mv-clock{pointer-events:none}
  #aios-multiview .mv-lab{padding:8px;border:1px solid #d5d9e2;border-radius:8px;background:white;flex:0 0 auto}
  #aios-multiview .mv-lab-media{display:flex;gap:4px;flex-wrap:wrap}
  #aios-multiview .mv-lab-media video{width:96px;height:64px;object-fit:contain;background:#111}
  #aios-multiview .mv-lab-progress{font:12px system-ui;color:#535b6b;padding:4px 0}
  #aios-multiview .mv-transport button{touch-action:manipulation}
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
  style.textContent+=`
  #aios-multiview .mv-anchor{background:white;border:1px solid #d5d9e2;border-radius:10px;padding:6px;flex:0 0 auto;display:flex;flex-direction:column;gap:5px}
  #aios-multiview .mv-anchor-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:5px}
  #aios-multiview .mv-anchor-tab{min-width:0;border:1px solid #d5d9e2;border-radius:8px;padding:4px;display:flex;flex-direction:column;gap:2px}
  #aios-multiview .mv-anchor-tab.mv-selected{border-color:#7654bd;background:#f5f0ff}
  #aios-multiview .mv-anchor-tab button{width:100%;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;text-align:left;padding:4px 7px;border:0;background:transparent}
  #aios-multiview .mv-anchor-tab strong,#aios-multiview .mv-anchor-tab small{display:block;width:100%;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
  #aios-multiview .mv-anchor-tab small{color:#535b6b;font-size:11px;font-weight:400}
  #aios-multiview .mv-anchor-context{position:relative;padding:5px 50px 5px 10px;min-height:100px}
  #aios-multiview .mv-anchor-past,#aios-multiview .mv-anchor-next{color:#73798a;font-size:13px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
  #aios-multiview .mv-anchor-now{font-size:clamp(18px,2vw,24px);line-height:1.32;font-weight:650;overflow-wrap:anywhere;min-height:1.32em;max-height:5.28em;overflow:auto}
  #aios-multiview .mv-anchor-info{font-size:11px;color:#535b6b;margin-top:3px}
  #aios-multiview #aios-mv-caption-reload{position:absolute;top:4px;right:3px;padding:0}
  #aios-multiview .mv-volume{display:flex;align-items:center;gap:4px;min-width:0;flex:1}
  #aios-multiview .mv-volume input{width:100%;min-width:32px;height:34px;accent-color:#6745aa}
  #aios-multiview .mv-volume output{font-size:11px;color:#535b6b;min-width:34px;text-align:right;font-variant-numeric:tabular-nums}
  `;
  style.textContent+=`
  #aios-multiview .mv-anchor{gap:4px}
  #aios-multiview .mv-anchor-tabs{grid-template-columns:repeat(auto-fit,minmax(105px,1fr))}
  #aios-multiview .mv-anchor-tab{border-left:3px solid var(--mv-stream);padding:2px 4px}
  #aios-multiview .mv-anchor-tab.mv-selected{border-color:var(--mv-stream);background:var(--mv-stream-bg)}
  #aios-multiview .mv-anchor-tab strong{color:var(--mv-stream)}
  #aios-multiview .mv-anchor-tab button{min-height:44px;padding:3px 5px}
  #aios-multiview .mv-anchor-context{padding:0;min-height:0}
  #aios-multiview .mv-caption-feed{height:clamp(108px,17vh,174px);overflow-y:auto;overscroll-behavior:contain;overflow-anchor:none;border:1px solid #e1e3ea;border-radius:7px;padding:4px;display:flex;flex-direction:column;gap:3px;background:#fafbfe}
  #aios-multiview .mv-cue{border-left:3px solid var(--mv-stream);padding:4px 7px;display:flex;align-items:baseline;gap:7px;border-radius:4px;flex:0 0 auto;cursor:pointer;line-height:1.36;color:#424957;font-size:14px}
  #aios-multiview .mv-cue.mv-focused{background:var(--mv-stream-bg);color:#172033;font-weight:600;font-size:16px}
  #aios-multiview .mv-cue.mv-current{box-shadow:inset 0 0 0 1px var(--mv-stream)}
  #aios-multiview .mv-cue-label{color:var(--mv-stream);font-weight:700;font-size:11px;white-space:nowrap;flex:none}
  #aios-multiview .mv-cue-text{min-width:0;overflow-wrap:anywhere}
  #aios-multiview .mv-cue-placeholder{font-size:13px;color:#656b79;padding:12px}
  #aios-multiview .mv-caption-footer{display:flex;align-items:center;gap:6px;min-width:0;height:66px}
  #aios-multiview .mv-focus-text{flex:1;min-width:0;max-height:66px;overflow:hidden}
  #aios-multiview .mv-focus-now{font-weight:650;font-size:15px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
  #aios-multiview .mv-caption-footer .mv-anchor-next{line-height:1.3;max-height:1.3em;-webkit-line-clamp:1}
  #aios-multiview .mv-caption-footer #aios-mv-caption-reload{position:static;flex:0 0 44px;min-width:44px}
  #aios-multiview .mv-caption-footer .mv-anchor-info{max-width:30%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:11px}
  #aios-multiview .mv-tile .mv-title{border-left:3px solid var(--mv-stream,transparent);padding-left:5px}
  #aios-multiview .mv-options.mv-floating-options{position:fixed;z-index:2147483647;width:min(330px,calc(100vw - 16px));max-height:calc(100dvh - 16px);overflow:auto;display:flex;align-items:center;gap:8px;padding:10px;border:1px solid #cdd2df;border-radius:10px;background:white;box-shadow:0 5px 22px #0003;flex-wrap:wrap}
  #aios-multiview .mv-floating-options .mv-volume{flex:1 1 160px}
  #aios-multiview .mv-floating-options .mv-menu-title{width:100%;font-size:12px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--mv-stream)}
  `;
  style.textContent+=`
  #aios-multiview .mv-anchor{padding:4px;gap:3px}
  #aios-multiview .mv-anchor-tabs{display:flex;align-items:center;gap:4px;min-height:44px}
  #aios-multiview .mv-anchor-tab{display:flex;flex:1 1 0;flex-direction:row;align-items:center;min-width:0;padding:0 4px;gap:3px;border-radius:6px}
  #aios-multiview .mv-anchor-tab button{width:auto;flex:0 0 44px;min-width:44px;min-height:44px;padding:0;align-items:center;justify-content:center}
  #aios-multiview .mv-anchor-tab strong{width:auto;text-align:center;font-size:15px}
  #aios-multiview .mv-anchor-tab small{display:none}
  #aios-multiview .mv-anchor-tab .mv-volume{min-width:0}
  #aios-multiview .mv-anchor-tab .mv-volume input{min-width:16px;height:30px;accent-color:var(--mv-stream)}
  #aios-multiview .mv-anchor-tab .mv-volume output{min-width:28px;font-size:10px}
  #aios-multiview .mv-anchor-all{flex:0 0 44px;padding:0}
  #aios-multiview .mv-anchor-tabs #aios-mv-caption-reload{position:static;flex:0 0 44px;min-width:44px;padding:0;order:9}
  #aios-multiview .mv-caption-feed{height:clamp(96px,13vh,132px);padding:3px;gap:2px}
  #aios-multiview .mv-cue{padding:3px 6px;font-size:14px;line-height:1.3}
  #aios-multiview .mv-cue.mv-focused{font-size:14px;font-weight:650}
  #aios-multiview .mv-caption-footer{height:44px;min-height:44px;overflow:hidden}
  #aios-multiview .mv-focus-text{max-height:44px}
  #aios-multiview .mv-focus-now{font-size:13px;line-height:1.25;-webkit-line-clamp:1}
  #aios-multiview .mv-caption-footer .mv-anchor-next{font-size:12px}
  #aios-multiview .mv-caption-footer .mv-anchor-info{display:none}
  #aios-multiview .mv-anchor-tab .mv-caption-state{font-size:10px;color:#656b79;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #aios-multiview .mv-anchor-tab[data-state="loading"] strong::after{content:'…';font-size:10px}
  #aios-multiview .mv-anchor-tab[data-state="unavailable"] strong::after{content:'!';font-size:10px}
  #aios-multiview .mv-anchor-tab[data-state="live"] strong::after{content:'·';font-size:10px}
  #aios-multiview .mv-anchor-context{display:flex;flex-direction:column;min-height:0;gap:2px}
  @media(min-width:950px) and (min-height:480px){
    #aios-multiview #aios-mv-panel.mv-dense-text{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,30%);grid-template-rows:auto auto auto minmax(0,1fr);align-items:stretch}
    #aios-multiview #aios-mv-panel.mv-dense-text>.mv-bar{grid-column:1/-1;grid-row:1}
    #aios-multiview #aios-mv-panel.mv-dense-text>.mv-menu{grid-column:1/-1;grid-row:2}
    #aios-multiview #aios-mv-panel.mv-dense-text>#aios-mv-hint{grid-column:1/-1;grid-row:3}
    #aios-multiview #aios-mv-panel.mv-dense-text>#aios-mv-grid{grid-column:1;grid-row:4;grid-template-rows:repeat(2,minmax(280px,1fr));min-height:0}
    #aios-multiview #aios-mv-panel.mv-dense-text>.mv-anchor{grid-column:2;grid-row:4;min-height:0;overflow:hidden}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-anchor-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));flex:0 0 auto}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-anchor-all{grid-column:1;grid-row:1;min-height:34px}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-anchor-tabs #aios-mv-caption-reload{grid-column:2;grid-row:1;min-height:34px}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-anchor-context{flex:1}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-caption-feed{height:auto;min-height:96px;flex:1}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-caption-footer{height:66px;min-height:66px}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-focus-text{max-height:66px}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-focus-now{-webkit-line-clamp:2}
  }
  @media(max-width:650px){
    #aios-multiview .mv-anchor-tabs{flex-wrap:wrap}
    #aios-multiview .mv-anchor-tab{flex:1 1 34%}
  }
  `;
  style.textContent+=`
  /* Spatially stable transcript lanes: never move one stream's text into another lane. */
  #aios-multiview .mv-caption-feed{height:auto;min-height:0;overflow:visible;padding:0;display:flex;flex-direction:column;gap:3px;border:0;background:transparent}
  #aios-multiview .mv-caption-lane{display:flex;flex:0 0 auto;align-items:stretch;height:58px;min-height:0;min-width:0;border:1px solid #dce0e8;border-left:3px solid var(--mv-stream);border-radius:6px;background:white;overflow:hidden}
  #aios-multiview .mv-caption-lane.mv-selected{border-color:var(--mv-stream);background:var(--mv-stream-bg)}
  #aios-multiview .mv-lane-label{flex:0 0 44px;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;background:var(--mv-stream-bg);color:var(--mv-stream)}
  #aios-multiview .mv-lane-label button{border:0;background:transparent;padding:0;min-width:44px;width:44px;min-height:44px;color:var(--mv-stream);font-weight:700}
  #aios-multiview .mv-lane-scroll{flex:1;min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain;overflow-anchor:none;padding:2px 4px;display:flex;flex-direction:column;gap:1px;scrollbar-width:thin}
  #aios-multiview .mv-lane-scroll .mv-cue{border:0;border-radius:3px;box-shadow:none;padding:2px 4px;gap:5px;line-height:1.3;font-size:14px;color:#626977}
  #aios-multiview .mv-lane-scroll .mv-cue.mv-current{background:var(--mv-stream-bg);color:var(--mv-stream);font-weight:650;box-shadow:none}
  #aios-multiview .mv-lane-scroll .mv-cue.mv-next{color:#707886;font-size:13px;cursor:default}
  #aios-multiview .mv-lane-scroll .mv-cue-placeholder{padding:5px;font-size:12px}
  #aios-multiview .mv-caption-lane .mv-lane-live{width:100%;min-width:0;min-height:20px;flex:0 0 20px;border:0;border-radius:0;padding:0;color:var(--mv-stream);background:transparent;font-size:10px;font-weight:650}
  #aios-multiview .mv-lane-label.mv-review button:first-child{min-height:24px;flex:1 1 auto}
  #aios-multiview .mv-caption-feed[data-count="3"] .mv-caption-lane,#aios-multiview .mv-caption-feed[data-count="4"] .mv-caption-lane{height:48px}
  @media(min-width:950px) and (min-height:480px){
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-caption-feed{height:auto;min-height:0;flex:1;overflow:hidden}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-caption-lane{height:auto;flex:1 1 0;min-height:48px}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-lane-label{flex-basis:28px}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-lane-label button{min-width:28px;width:28px}
  }
  `;
  style.textContent+=`
  /* Reading corridor: constrain the text measure, not the font size.
     Keep the same left margin in all lanes; avoid full-width return sweeps. */
  #aios-multiview .mv-anchor{width:min(100%,calc(50ch + 100px));align-self:center}
  #aios-multiview .mv-anchor-tabs{flex-wrap:wrap}
  #aios-multiview .mv-anchor-tab{flex:1 1 100px}
  #aios-multiview .mv-caption-lane{height:80px}
  #aios-multiview .mv-caption-feed[data-count="3"] .mv-caption-lane,#aios-multiview .mv-caption-feed[data-count="4"] .mv-caption-lane{height:72px}
  #aios-multiview .mv-lane-scroll .mv-cue-text{max-width:50ch}
  @media(min-width:950px) and (min-height:480px){
    #aios-multiview #aios-mv-panel.mv-dense-text>.mv-anchor{width:100%;align-self:stretch}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-caption-lane{height:auto;min-height:48px;flex:1 1 0}
    #aios-multiview #aios-mv-panel.mv-dense-text .mv-anchor-tab{min-width:0}
  }
  `;
  style.textContent+=`
  #aios-multiview #aios-mv-panel.mv-canvas{display:flex;overflow:auto}
  #aios-multiview #aios-mv-panel.mv-canvas>#aios-mv-grid{display:block;position:relative;flex:1 0 auto;min-height:310px;min-width:0;isolation:isolate}
  #aios-multiview #aios-mv-panel.mv-canvas>#aios-mv-grid .mv-tile{position:absolute;display:flex;min-width:280px;min-height:0;max-width:none;overflow:hidden}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-screen{flex:0 0 auto;height:var(--mv-video-height,200px);min-height:200px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-title{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-title:active,#aios-multiview .mv-float-grip:active{cursor:grabbing}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-controls{gap:2px;padding:2px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-transport{gap:3px;padding:2px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-clock{font-size:10px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-title{font-size:12px}
  #aios-multiview .mv-anchor-head{display:flex;align-items:center;gap:4px;flex:0 0 auto}
  #aios-multiview .mv-float-grip{flex:1;min-width:0;min-height:34px;display:flex;align-items:center;color:#535b6b;font-size:12px;font-weight:650;padding:0 5px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
  #aios-multiview .mv-anchor-head button{min-height:34px;min-width:44px;padding:0 5px}
  #aios-multiview #aios-mv-panel.mv-text-float>.mv-anchor{position:fixed;z-index:100;display:flex;width:min(380px,calc(100vw - 16px));max-height:calc(100dvh - 20px);overflow:auto;align-self:auto;box-shadow:0 5px 20px #17203335;background:rgba(255,255,255,var(--mv-text-alpha,.88));border-color:#b8bfce}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-caption-lane{height:76px;flex:0 0 auto;background:rgba(255,255,255,var(--mv-text-alpha,.88))}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-caption-feed[data-count="3"] .mv-caption-lane,#aios-multiview #aios-mv-panel.mv-text-float .mv-caption-feed[data-count="4"] .mv-caption-lane{height:62px}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-caption-feed{height:auto;min-height:0;flex:0 0 auto;overflow:visible}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-anchor-tabs{display:flex;flex-wrap:wrap}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-anchor-tab{flex:1 1 110px;background:rgba(255,255,255,.7)}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-lane-scroll .mv-cue.mv-current{background:color-mix(in srgb,var(--mv-stream-bg) 80%,transparent)}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-anchor-context{flex:0 0 auto}
  #aios-multiview .mv-history{position:fixed;z-index:2147483647;inset:auto 8px 8px auto;width:min(520px,calc(100vw - 16px));max-height:calc(100dvh - 80px);overflow:auto;background:white;border:1px solid #cdd2df;border-radius:10px;box-shadow:0 6px 28px #0003;padding:8px}
  #aios-multiview .mv-history-head{display:flex;gap:6px;align-items:center;flex-wrap:wrap;position:sticky;top:0;background:white;z-index:1;padding-bottom:6px}
  #aios-multiview .mv-history-head strong{margin-right:auto}
  #aios-multiview .mv-history-list{display:flex;flex-direction:column;gap:5px}
  #aios-multiview .mv-history-row{display:flex;gap:8px;align-items:center;text-align:left;width:100%;min-height:64px;padding:4px!important}
  #aios-multiview .mv-history-row img{width:96px;aspect-ratio:16/9;object-fit:cover;border-radius:4px;flex:none;background:#e8ebf1}
  #aios-multiview .mv-history-row span{min-width:0;display:flex;flex-direction:column;gap:4px;overflow-wrap:anywhere}
  #aios-multiview .mv-history-row small{color:#656b79;font-size:11px}
  #aios-multiview .mv-history-head select{max-width:220px;height:40px}
  #aios-multiview.mv-workspace #aios-mv-capacity{font-size:12px;color:#535b6b;white-space:nowrap;padding:0 6px}
  #aios-multiview.mv-workspace #aios-mv-capacity.mv-capacity-alert{background:#fff0d5;color:#87500c;font-weight:650}
  #aios-multiview .mv-incoming-row{display:flex;align-items:center;gap:4px}
  #aios-multiview .mv-incoming-row>.mv-history-row{flex:1;min-width:0}
  #aios-multiview .mv-incoming-row>.mv-history-row small{color:#87500c}
  #aios-multiview .mv-incoming-heading{font-size:12px;font-weight:650;color:#87500c;padding:4px}
  `;
  style.textContent+=`
  #aios-multiview #aios-mv-panel.mv-canvas>#aios-mv-grid .mv-tile{min-width:200px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-screen{height:var(--mv-video-height,135px);min-height:0;overflow:hidden}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-screen iframe{inset:auto;left:50%;top:50%;width:var(--mv-frame-width,356px);height:var(--mv-frame-height,200px);min-height:0;transform:translate(-50%,-50%) scale(var(--mv-frame-scale,1));transform-origin:center}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-compact .mv-controls{flex-wrap:wrap;justify-content:space-between;gap:2px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-compact .mv-title{flex:1 0 100%;line-height:20px;min-height:20px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-compact .mv-transport{flex-wrap:wrap;gap:2px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-compact .mv-clock{flex:1 0 100%;text-align:center;line-height:12px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-mini .mv-screen{background:#171d28}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-mini .mv-title{color:var(--mv-stream)}
  `;
  style.textContent+=`
  #aios-multiview #aios-mv-panel.mv-canvas>#aios-mv-grid{isolation:auto;background-image:var(--mv-wallpaper,none);background-size:cover;background-position:center;border-radius:8px}
  #aios-multiview #aios-mv-panel.mv-canvas>#aios-mv-grid .mv-tile{min-width:112px;overflow:visible;transform:rotate(var(--mv-angle,0deg));transform-origin:center;background:transparent}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile .mv-controls{background:rgba(255,255,255,.85);border-radius:8px 8px 0 0}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile .mv-screen{opacity:var(--mv-object-alpha,1);border-radius:0 0 8px 8px}
  #aios-multiview #aios-mv-panel.mv-canvas.mv-desktop .mv-tile .mv-controls{display:flex;min-height:26px;padding:1px 4px;flex-wrap:nowrap}
  #aios-multiview #aios-mv-panel.mv-canvas.mv-desktop .mv-tile .mv-title{flex:1;line-height:22px;font-size:11px;color:var(--mv-stream)}
  #aios-multiview #aios-mv-panel.mv-canvas:not(.mv-desktop) .mv-tile.mv-compact .mv-controls{flex-wrap:wrap}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-object-selected,#aios-multiview .mv-anchor.mv-object-selected{outline:2px solid #4875dc;outline-offset:2px}
  #aios-multiview .mv-object-handle{display:none;position:absolute;z-index:3;width:40px;height:40px;touch-action:none;user-select:none;-webkit-user-select:none;align-items:center;justify-content:center;cursor:nwse-resize;background:transparent}
  #aios-multiview .mv-object-handle::after{content:'';display:block;width:12px;height:12px;border:2px solid #4875dc;background:white;border-radius:3px;box-shadow:0 1px 3px #0003}
  #aios-multiview .mv-object-selected>.mv-object-handle{display:flex}
  #aios-multiview .mv-handle-nw{left:-20px;top:-20px}
  #aios-multiview .mv-handle-ne{right:-20px;top:-20px;cursor:nesw-resize}
  #aios-multiview .mv-handle-sw{left:-20px;bottom:-20px;cursor:nesw-resize}
  #aios-multiview .mv-handle-se{right:-20px;bottom:-20px}
  #aios-multiview .mv-handle-rotate{left:calc(50% - 20px);top:-43px;cursor:grab}
  #aios-multiview .mv-handle-rotate::after{content:'↻';display:grid;place-items:center;width:25px;height:25px;border-radius:50%;color:#4875dc;font-size:20px;line-height:1}
  #aios-multiview #aios-mv-panel.mv-text-float>.mv-anchor{overflow:visible;width:var(--mv-text-width,min(380px,calc(100vw - 16px)));max-width:calc(100vw - 16px);background:rgba(255,255,255,var(--mv-text-alpha,.35))}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-caption-lane{background:transparent;height:var(--mv-lane-height,76px)}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-caption-feed[data-count="3"] .mv-caption-lane,#aios-multiview #aios-mv-panel.mv-text-float .mv-caption-feed[data-count="4"] .mv-caption-lane{height:var(--mv-lane-height,62px)}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-lane-label,#aios-multiview #aios-mv-panel.mv-text-float .mv-anchor-tab,#aios-multiview #aios-mv-panel.mv-text-float .mv-anchor-tab.mv-selected{background:rgba(255,255,255,var(--mv-text-alpha,.35))}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-lane-scroll .mv-cue.mv-current{background:color-mix(in srgb,var(--mv-stream-bg) var(--mv-text-highlight,35%),transparent)}

  #aios-multiview .mv-inspector{position:relative;z-index:10000;display:flex;gap:5px;align-items:center;flex-wrap:wrap;background:white;border:1px solid #d5d9e2;border-radius:8px;padding:3px 5px;flex:0 0 auto}
  #aios-multiview .mv-object-list,#aios-multiview .mv-object-controls{display:flex;gap:4px;align-items:center;flex-wrap:wrap}
  #aios-multiview .mv-object-controls{flex:1;min-width:0}
  #aios-multiview .mv-inspector button{padding:0 6px;min-width:40px}
  #aios-multiview .mv-object-list button{color:var(--mv-stream,#535b6b);font-weight:650}
  #aios-multiview .mv-object-player{display:flex;align-items:center;gap:3px;flex:1 1 260px;min-width:0;flex-wrap:wrap}
  #aios-multiview .mv-object-player .mv-transport{flex:1 1 180px;min-width:120px;border:0;padding:0}
  #aios-multiview .mv-object-name{max-width:130px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:#535b6b}
  #aios-multiview .mv-opacity-control{display:flex;align-items:center;gap:4px;font-size:12px}
  #aios-multiview .mv-opacity-control input{width:85px;height:38px;accent-color:#6745aa}
  #aios-multiview .mv-opacity-control output{width:34px;font-variant-numeric:tabular-nums}
  #aios-multiview .mv-bar,#aios-multiview .mv-menu{position:relative;z-index:10001}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile .mv-editor{position:absolute;left:0;top:100%;width:max(280px,100%);z-index:20;background:white;box-shadow:0 3px 15px #0003}
  `;
  style.textContent+=`
  #aios-multiview .mv-player-deck{display:grid;flex:1 1 340px;min-width:0;align-items:center}
  #aios-multiview .mv-player-deck .mv-object-player{grid-area:1/1;min-height:44px}
  #aios-multiview .mv-player-deck .mv-object-player:not(.mv-player-selected){visibility:hidden;pointer-events:none}
  #aios-multiview .mv-inspector .mv-object-name{width:110px;flex:0 0 110px}
  #aios-multiview .mv-inspector .mv-control-invisible{visibility:hidden;pointer-events:none}
  #aios-multiview .mv-inspector .mv-object-controls{min-height:44px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-object-selected{outline-offset:2px}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile.mv-compact .mv-editor{max-width:calc(100vw - 24px)}
  `;
  style.textContent+=`
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile .mv-controls{display:flex;min-height:26px;padding:1px 4px;flex-wrap:nowrap}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile .mv-title{flex:1;min-height:22px;line-height:22px;font-size:11px;color:var(--mv-stream)}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile .mv-status{position:absolute;top:100%;left:0;min-width:120px;max-width:280px;background:white;z-index:2}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile{border-width:1px}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-player-deck{position:fixed;width:min(390px,calc(100vw - 16px));background:white;border:1px solid #d5d9e2;border-radius:7px;box-shadow:0 3px 12px #0002;padding:4px;z-index:10002}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-player-deck.mv-no-player,#aios-multiview #aios-mv-panel.mv-manipulating.mv-ipad .mv-player-deck{visibility:hidden;pointer-events:none}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-player-deck .mv-object-player .mv-transport{flex:1 0 100%;min-width:0}
  #aios-multiview .mv-editor.mv-floating-editor{position:fixed;left:50%;top:20%;transform:translateX(-50%);width:min(440px,calc(100vw - 16px));z-index:2147483647;background:white;border:1px solid #cdd2df;border-radius:8px;padding:8px;box-shadow:0 5px 20px #0003}
  #aios-multiview #aios-mv-panel.mv-text-float>.mv-anchor{max-height:var(--mv-text-max-height,calc(100dvh - 20px))}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-anchor-context{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}
  #aios-multiview .mv-anchor-tabs{flex:0 0 auto}
  #aios-multiview .mv-inspector{gap:2px;padding:2px;border:0;border-bottom:1px solid #d5d9e2;border-radius:0;background:transparent}
  #aios-multiview .mv-inspector button,#aios-multiview .mv-bar button{border-color:transparent;border-radius:5px;background:transparent}
  #aios-multiview .mv-inspector button.mv-active,#aios-multiview .mv-bar button.mv-active{background:#eee8ff;border-color:#bca7e6}
  #aios-multiview .mv-inspector .mv-object-name{flex:0 1 100px;min-width:0}
  #aios-multiview .mv-inspector .mv-object-controls{min-height:44px}
  #aios-multiview .mv-object-list{flex:0 0 auto}
  #aios-multiview .mv-bar{gap:2px}
  #aios-multiview .mv-bar strong{font-size:13px}
  #aios-multiview .mv-caption-lane{border-radius:4px}
  #aios-multiview .mv-cue[role=button]{cursor:pointer}
  #aios-multiview .mv-cue[role=button]:focus-visible{outline:2px solid var(--mv-stream)}
  `;
  style.textContent+=`
  #aios-multiview.mv-workspace .mv-screen iframe{pointer-events:none}
  #aios-multiview.mv-workspace .mv-tile.mv-native .mv-screen iframe{pointer-events:auto}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile:not(.mv-native) .mv-screen{cursor:grab;touch-action:none}
  #aios-multiview .mv-tile.mv-native .mv-title{color:#b45c10!important}
  `;
  style.textContent+=`
  #aios-multiview .mv-lane-label .mv-lane-detach{min-height:24px;width:100%;min-width:0;padding:0;border:0;background:transparent;font-size:16px;flex:0 0 24px}
  #aios-multiview .mv-lane-label button:first-child{min-height:24px;flex:1 1 auto}
  #aios-multiview .mv-caption-lane.mv-detached-lane{position:fixed;display:flex;flex-direction:column;width:320px;height:120px;min-height:60px;max-width:calc(100vw - 8px);border:1px solid var(--mv-stream);border-radius:5px;background:rgba(255,255,255,var(--mv-lane-alpha,.35));overflow:visible;box-shadow:0 2px 10px #0002}
  #aios-multiview .mv-detached-lane>.mv-lane-label{flex:0 0 32px;flex-direction:row;justify-content:space-between;background:transparent;min-height:32px;gap:3px;padding:0 4px}
  #aios-multiview .mv-detached-lane>.mv-lane-label button{width:auto;flex:0 0 36px;min-height:32px;min-width:36px;padding:0}
  #aios-multiview .mv-lane-grip{display:none;flex:1;min-width:0;cursor:grab;touch-action:none;user-select:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:var(--mv-stream)}
  #aios-multiview .mv-detached-lane .mv-lane-grip{display:block}
  #aios-multiview .mv-detached-lane .mv-lane-scroll .mv-cue.mv-current{background:color-mix(in srgb,var(--mv-stream-bg) 35%,transparent)}
  #aios-multiview .mv-detached-lane.mv-object-selected{outline:2px solid #4875dc;outline-offset:2px}
  #aios-multiview .mv-object-list .mv-caption-object{font-size:11px;min-width:36px;padding:0 4px}
  `;
  style.textContent+=`
  #aios-multiview.mv-workspace .mv-bar{gap:2px;align-items:center;min-height:44px;padding:0;border:0}
  #aios-multiview.mv-workspace .mv-bar>strong{font-size:12px;margin-right:3px;white-space:nowrap}
  #aios-multiview.mv-workspace .mv-bar button,#aios-multiview.mv-workspace .mv-object-list button{min-width:40px;min-height:44px;padding:0 3px;border:0;border-radius:5px;background:transparent}
  #aios-multiview.mv-workspace .mv-bar button.mv-active,#aios-multiview.mv-workspace .mv-object-list button.mv-active{background:var(--mv-stream-bg,#eee8ff);color:var(--mv-stream,#6745aa)}
  #aios-multiview.mv-workspace .mv-object-list{gap:0;align-items:center;margin-left:auto}
  #aios-multiview.mv-workspace .mv-object-list button{min-width:34px;font-size:13px}
  #aios-multiview.mv-workspace .mv-menu{position:fixed;top:var(--mv-menu-top,52px);right:8px;width:min(320px,calc(100vw - 16px));max-height:calc(100dvh - 70px);overflow:auto;display:flex;flex-direction:column;align-items:stretch;gap:2px;padding:5px;background:white;box-shadow:0 4px 16px #0002;border-radius:7px;z-index:2147483647}
  #aios-multiview.mv-workspace .mv-menu button{justify-content:flex-start;text-align:left;border:0;background:transparent;min-height:40px}
  #aios-multiview.mv-workspace .mv-inspector{padding:0;gap:0;min-height:44px;border:0;background:transparent}
  #aios-multiview.mv-workspace .mv-object-controls{min-height:44px;gap:3px}
  #aios-multiview.mv-workspace .mv-inspector .mv-object-name{display:none}
  #aios-multiview.mv-workspace .mv-player-deck{flex:1 1 260px}
  #aios-multiview.mv-workspace .mv-object-player{gap:2px}
  #aios-multiview.mv-workspace .mv-object-player>.mv-volume{flex:0 1 96px;min-width:68px}
  #aios-multiview.mv-workspace .mv-object-player .mv-transport{flex:1 1 180px}
  #aios-multiview.mv-workspace .mv-object-player .mv-clock{font-size:11px}
  #aios-multiview.mv-workspace .mv-anchor{border-radius:5px;padding:3px;gap:2px}
  #aios-multiview.mv-workspace .mv-anchor-head{height:32px;min-height:32px;gap:1px}
  #aios-multiview.mv-workspace .mv-anchor-head button{min-height:32px;min-width:36px;border:0;background:transparent;padding:0 3px}
  #aios-multiview.mv-workspace .mv-anchor-head .mv-float-grip{min-height:32px}
  #aios-multiview.mv-workspace .mv-anchor-tabs{display:none!important}
  #aios-multiview.mv-workspace .mv-lane-label{flex-basis:34px}
  #aios-multiview.mv-workspace .mv-lane-label button{min-width:32px;width:32px;border:0;background:transparent}
  #aios-multiview.mv-workspace .mv-lane-label .mv-lane-detach{min-height:28px;flex-basis:28px}
  #aios-multiview.mv-workspace .mv-detached-lane .mv-lane-label{flex-basis:32px}
  #aios-multiview.mv-workspace .mv-object-properties{position:fixed;z-index:2147483647;right:8px;top:var(--mv-menu-top,52px);width:min(290px,calc(100vw - 16px));background:white;border:1px solid #d5d9e2;border-radius:7px;box-shadow:0 4px 16px #0002;padding:6px;display:flex;align-items:center;gap:5px;flex-wrap:wrap}
  #aios-multiview.mv-workspace .mv-object-properties .mv-opacity-control{flex:1 1 100%}
  #aios-multiview.mv-workspace .mv-object-properties .mv-opacity-control input{flex:1}
  #aios-multiview.mv-workspace #aios-mv-hint{position:fixed;z-index:2147483646;bottom:8px;left:50%;transform:translateX(-50%);max-width:calc(100vw - 24px);padding:5px 10px;background:#fff;border-radius:5px;box-shadow:0 2px 10px #0002;pointer-events:none}
  #aios-multiview.mv-workspace #aios-mv-hint:empty{display:none}
  #aios-multiview.mv-workspace .mv-tile.mv-active{box-shadow:none;border-color:var(--mv-stream)}
  #aios-multiview.mv-workspace .mv-tile.mv-object-selected{outline:1px solid #4875dc;outline-offset:1px}
  `;
  style.textContent+=`
  #aios-multiview .mv-lane-label{touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}
  #aios-multiview .mv-lane-label .mv-lane-live{cursor:pointer;touch-action:manipulation}
  #aios-multiview .mv-lane-grip{pointer-events:none}
  #aios-multiview .mv-caption-lane.mv-lane-ghost{position:fixed!important;z-index:2147483645!important;pointer-events:none!important;display:flex!important;margin:0!important;max-width:none!important;max-height:none!important;min-height:0!important;overflow:hidden!important;box-shadow:0 5px 18px #0003!important;outline:2px solid var(--mv-stream);outline-offset:1px;background:var(--mv-drag-bg,#fff)!important}
  #aios-multiview .mv-lane-ghost *{pointer-events:none!important}
  #aios-multiview .mv-lane-ghost .mv-lane-scroll{position:relative;overflow:hidden!important}
  #aios-multiview .mv-lane-ghost .mv-ghost-rows{position:absolute;left:4px;right:4px;display:flex;flex-direction:column;gap:1px}
  #aios-multiview .mv-lane-drag-source{opacity:.28}
  #aios-multiview .mv-anchor.mv-drop-target{outline:3px solid #4875dc;outline-offset:3px;box-shadow:0 0 0 6px #4875dc30}
  #aios-multiview .mv-insertion-marker{position:fixed;height:4px;border-radius:3px;background:#4875dc;box-shadow:0 0 0 2px white;pointer-events:none;z-index:2147483646}
  #aios-multiview .mv-insertion-marker::before{content:'';position:absolute;left:-2px;top:-3px;width:10px;height:10px;background:#4875dc;border-radius:50%}
  #aios-multiview .mv-insertion-marker::after{content:'Attach here';position:absolute;right:0;bottom:7px;padding:3px 7px;background:#4875dc;color:white;font:600 11px system-ui;border-radius:4px;white-space:nowrap}
  #aios-multiview .mv-background-row{display:flex;align-items:center;gap:4px}
  #aios-multiview .mv-background-row button:first-child{flex:1}
  #aios-multiview .mv-background-row button:last-child{flex:0 0 40px;justify-content:center}
  #aios-multiview .mv-layout-picker{min-height:40px;padding:4px 8px;width:100%;font:inherit}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-inspector{min-height:0;flex:0 0 0;padding:0;border:0}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-object-controls{min-height:0}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-object-controls>.mv-player-deck{position:fixed;width:min(430px,calc(100vw - 16px));padding:6px}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-object-controls>.mv-player-deck button{min-width:44px;min-height:44px}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-object-controls>.mv-player-deck .mv-seek{min-height:36px}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-object-handle::after{width:16px;height:16px;border-radius:50%}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-object-handle{width:44px;height:44px}
  #aios-multiview #aios-mv-panel.mv-ipad #aios-mv-properties{position:fixed;z-index:10003;background:white;border:1px solid #d5d9e2;border-radius:7px;min-width:44px;min-height:44px;box-shadow:0 2px 8px #0002}
  #aios-multiview .mv-screen{touch-action:manipulation}
  `;
  style.textContent+=`
  #aios-multiview .mv-anchor-head>#aios-mv-caption-reload,#aios-multiview .mv-anchor-head>#aios-mv-text-dock{position:static;inset:auto;flex:0 0 36px;width:36px;min-width:36px;margin:0}
  #aios-multiview .mv-anchor-head{gap:4px}
  #aios-multiview .mv-lane-scroll .mv-cue.mv-current{box-shadow:inset 3px 0 var(--mv-stream);font-weight:600}
  #aios-multiview .mv-local-widget{position:fixed;z-index:10003;width:min(430px,calc(100vw - 16px));padding:6px;background:white;border:1px solid #d5d9e2;border-radius:8px;box-shadow:0 3px 12px #0002;display:flex;flex-direction:column;gap:4px}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-local-widget>.mv-player-deck{position:static;width:100%;padding:0;border:0;box-shadow:none;flex:0 0 auto}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-local-widget .mv-object-player button{min-width:44px;min-height:44px}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-local-widget .mv-seek{min-height:36px}
  #aios-multiview .mv-local-widget .mv-opacity-control{display:flex;align-items:center;gap:8px;flex:1;min-width:0}
  #aios-multiview .mv-local-widget .mv-opacity-control input{flex:1;min-width:60px}
  #aios-multiview .mv-local-footer{display:flex;align-items:center;gap:8px;min-height:36px}
  #aios-multiview #aios-mv-panel.mv-ipad .mv-local-widget #aios-mv-properties{position:static;min-width:44px;min-height:36px;box-shadow:none;border:0}
  #aios-multiview #aios-mv-panel.mv-manipulating .mv-local-widget{visibility:hidden;pointer-events:none}
  #aios-multiview.mv-workspace .mv-object-list{flex:0 1 auto;min-width:0;max-width:55%;flex-wrap:nowrap;overflow-x:auto}
  #aios-multiview.mv-workspace .mv-object-list button{flex:0 0 auto}
  #aios-multiview .mv-caption-feed:not(:is([data-count="0"],[data-count="1"],[data-count="2"],[data-count="3"],[data-count="4"])) .mv-caption-lane{height:var(--mv-lane-height,76px);flex:0 0 auto}
  `;
  style.textContent+=`#aios-multiview:not(.mv-workspace) .mv-bar button.mv-primary{color:white;background:#6745aa;border-color:#6745aa;font-weight:650;padding:0 10px}`;
  style.textContent+=`
  #aios-multiview #aios-mv-panel.mv-canvas{overflow:hidden;overflow:clip;overscroll-behavior:none}
  #aios-multiview #aios-mv-panel.mv-canvas>#aios-mv-grid{position:absolute;inset:var(--mv-canvas-top,52px) 8px 8px;flex:none;min-height:0;min-width:0;overflow:visible}
  #aios-multiview #aios-mv-panel.mv-canvas>.mv-anchor{position:fixed;flex:none}
  #aios-multiview #aios-mv-panel.mv-canvas>.mv-inspector{position:absolute;top:var(--mv-canvas-top,52px);left:8px;right:8px;min-height:0;pointer-events:none}
  #aios-multiview #aios-mv-panel.mv-canvas>.mv-inspector button,#aios-multiview #aios-mv-panel.mv-canvas>.mv-inspector .mv-seek,#aios-multiview #aios-mv-panel.mv-canvas>.mv-inspector input{pointer-events:auto}
  #aios-multiview #aios-mv-panel.mv-canvas.mv-manipulating>.mv-inspector{visibility:hidden;pointer-events:none}
  #aios-multiview #aios-mv-panel.mv-canvas.mv-manipulating>.mv-inspector *{pointer-events:none}
  #aios-multiview #aios-mv-panel.mv-canvas.mv-desktop>.mv-inspector:has(.mv-player-selected){background:rgba(255,255,255,.94);border-radius:6px}
  #aios-multiview #aios-mv-panel.mv-canvas.mv-ipad>.mv-inspector{height:0;min-height:0}
  #aios-multiview #aios-mv-panel.mv-canvas>.mv-bar{position:relative;z-index:10001}
  #aios-multiview #aios-mv-panel.mv-canvas .mv-tile .mv-status{max-height:40px;overflow:hidden}
  #aios-multiview .mv-transport .mv-loop.mv-active{color:var(--mv-stream,#6745aa);background:var(--mv-stream-bg,#eee8ff)}
  `;
  style.textContent+=`
  #aios-multiview .mv-caption-lane,#aios-multiview .mv-caption-lane *{text-shadow:none}
  #aios-multiview .mv-lane-scroll .mv-cue{color:#374151}
  #aios-multiview .mv-lane-scroll .mv-cue.mv-current{color:var(--mv-stream)}
  #aios-multiview #aios-mv-panel.mv-touch-ui,#aios-multiview #aios-mv-panel.mv-touch-ui *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
  #aios-multiview #aios-mv-panel.mv-touch-ui input:not([type=range]),#aios-multiview #aios-mv-panel.mv-touch-ui textarea,#aios-multiview #aios-mv-panel.mv-touch-ui [contenteditable=true]{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}
  #aios-multiview #aios-mv-panel.mv-touch-ui .mv-lane-scroll{touch-action:pan-y}
  `;
  style.textContent+=`
  #aios-multiview .mv-lane-label .mv-lane-hide{min-height:24px!important;min-width:28px!important;width:28px!important;flex:0 0 24px!important;font-size:18px;line-height:1;opacity:.75;cursor:pointer;touch-action:manipulation}
  #aios-multiview .mv-detached-lane .mv-lane-label .mv-lane-hide{flex:0 0 28px!important}
  #aios-multiview .mv-object-list .mv-caption-object.mv-caption-hidden{opacity:.5;text-decoration:line-through}
  #aios-multiview .mv-caption-lane[hidden]{display:none!important}
  #aios-multiview .mv-lane-scroll .mv-cue-text{max-width:none}
  `;
  style.textContent+=`
  #aios-multiview .mv-cue-part{cursor:pointer}
  #aios-multiview .mv-cue.mv-current .mv-cue-part.mv-cue-cursor{background:color-mix(in srgb,var(--mv-stream) 7%,transparent);color:var(--mv-stream);text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--mv-stream) 42%,transparent);text-decoration-thickness:1px;text-underline-offset:3px;-webkit-box-decoration-break:clone;box-decoration-break:clone;border-radius:2px}
  #aios-multiview .mv-lane-label button:first-child{touch-action:none}
  `;
  style.textContent+=`
  #aios-multiview #aios-mv-panel .mv-caption-feed.mv-caption-mosaic{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));grid-auto-rows:max-content;align-items:stretch;gap:3px}
  #aios-multiview .mv-caption-mosaic>.mv-cue-placeholder{grid-column:1/-1}
  #aios-multiview #aios-mv-panel.mv-text-float .mv-caption-feed.mv-caption-mosaic>.mv-caption-lane{height:var(--mv-lane-height,110px);min-width:0}
  #aios-multiview .mv-magnet-target{outline:2px solid #4875dc80!important;outline-offset:1px}
  #aios-multiview .mv-magnet-guide{position:fixed;z-index:2147483646;pointer-events:none;background:#4875dc;border-radius:2px;box-shadow:0 0 0 1px #fff9}
  #aios-multiview .mv-insertion-marker.mv-insertion-vertical::after{content:'Attach beside';right:6px;bottom:50%}
  #aios-multiview .mv-insertion-marker.mv-insertion-vertical::before{left:-3px;top:-2px}
  `;
  style.textContent+=`
  #aios-multiview .mv-anchor-head .mv-paragraph-size{flex:0 0 78px;width:78px;min-width:0;height:32px;border:1px solid #d5d9e2;border-radius:5px;background:transparent;font-size:12px;padding:0 2px;color:#535b6b;touch-action:manipulation;cursor:pointer}
  `;
  style.textContent+=`
  #aios-multiview .mv-lane-label.mv-paragraph-arrival{animation:mv-paragraph-arrival 850ms ease-out both}
  @keyframes mv-paragraph-arrival{
    0%,20%{box-shadow:inset 0 0 0 3px var(--mv-stream),inset 0 0 0 999px color-mix(in srgb,var(--mv-stream) 32%,transparent)}
    100%{box-shadow:inset 0 0 0 3px transparent,inset 0 0 0 999px transparent}
  }
  `;
  style.textContent+=`
  #aios-multiview .mv-lane-label button.mv-lane-transport{display:flex;align-items:center;justify-content:center;min-width:24px!important;width:24px!important;min-height:24px!important;height:24px;flex:0 0 24px!important;padding:0;opacity:.85;touch-action:manipulation;cursor:pointer}
  #aios-multiview .mv-lane-label button.mv-lane-transport svg{width:13px!important;height:13px!important}
  #aios-multiview .mv-lane-label button.mv-lane-transport:disabled{opacity:.45;cursor:default}
  #aios-multiview .mv-lane-label button.mv-lane-transport[data-state="buffering"]{opacity:.6}
  `;
  root.append(style);
  const launcher=node('button',{id:'aios-mv-pill',type:'button',title:'YouTube multiview'},'▦ 0');
  const workspace=node('section',{id:'aios-mv-panel','aria-label':'YouTube multiview'});workspace.hidden=true;workspace.classList.toggle('mv-touch-ui',navigator.maxTouchPoints>0);
  const toolbar=node('div',{class:'mv-bar'});
  const heading=node('strong',{},'Multiview '),collectorFull=node('small',{class:'mv-limit-alert'},' · Selection full');collectorFull.hidden=true;heading.append(node('small',{},'v'+VERSION),collectorFull);toolbar.append(heading);
  function tool(id,label,title,primary=false){const b=node('button',{id:'aios-mv-'+id,type:'button',title,'aria-label':title},label);if(primary)b.classList.add('mv-primary');return b;}
  const mainAction=isWorkspace?tool('pick','← YouTube','Return to YouTube to browse or collect videos'):tool('pick','＋ Browse','Pick a video on YouTube');
  toolbar.append(mainAction);
  if(isYouTube)toolbar.append(tool('current','＋ Current','Add the current video'));
  if(isWorkspace)toolbar.append(tool('pause','Ⅱ All','Pause all videos'),tool('captions','Text','Show centralized transcript attention anchor'),tool('history','History','Recent watched videos with thumbnails'),tool('control-mode','Desktop','Switch desktop / iPad controls'));
  const capacityButton=isWorkspace?tool('capacity','0/'+MAX_STREAMS,'Canvas capacity and incoming videos'):null;if(capacityButton)toolbar.append(capacityButton);
  const paste=tool('paste','＋ Link','Add a video from a link');
  if(isWorkspace)toolbar.append(paste);else toolbar.append(tool('launch','Open canvas','Open or add collected videos to Multiview',true));
  const more=tool('more','⋯','More options');more.setAttribute('aria-expanded','false');toolbar.append(more);
  if(isYouTube)toolbar.append(tool('close','×','Close collection'));
  const menu=node('div',{class:'mv-menu'});menu.hidden=true;
  if(isWorkspace)menu.append(tool('canvas','Canvas','Toggle movable canvas / conventional grid'),tool('mix','Ambient: on','Request the ambient OS audio category'),tool('audio-policy','Audio: one at a time','Keep one audible video to reduce iOS playback interference'),tool('self-test','Self Test','Transport and seek comparisons. Changes positions and leaves players paused'),tool('loop-self-test','Loop Self Test','Controlled muted and audible native versus external loop comparison; leaves players paused'),tool('full-self-test','Local media lab','Historical native-media experiments, including mixer and MSE'));else menu.append(paste,tool('clear-collection','Clear selection','Clear the YouTube collection, not the canvas'));
  let paragraphPulse=true;try{paragraphPulse=localStorage.getItem(KEY+'.paragraph-pulse')!=='off';}catch{}
  if(isWorkspace){
    const pulseButton=tool('paragraph-pulse','Paragraph pulse: on','Briefly accent the numbered edge when a new paragraph arrives');
    const paint=()=>{pulseButton.textContent='Paragraph pulse: '+(paragraphPulse?'on':'off');pulseButton.setAttribute('aria-pressed',String(paragraphPulse));};
    paint();pulseButton.onclick=()=>{paragraphPulse=!paragraphPulse;try{localStorage.setItem(KEY+'.paragraph-pulse',paragraphPulse?'on':'off');}catch{}for(const s of slots){s.paragraphObservation=null;s.laneLabel?.classList.remove('mv-paragraph-arrival');}paint();};menu.append(pulseButton);
  }
  const layoutPicker=node('select',{class:'mv-layout-picker','aria-label':'Canvas layout',title:'Choose canvas layout'});
  for(const [value,label] of [['custom','Layout · Custom'],['grid','Layout · Grid'],['row','Layout · Side by side'],['focus','Layout · Focus + stack']])layoutPicker.append(node('option',{value},label));
  const backgroundRow=node('div',{class:'mv-background-row'}),wallpaperButton=tool('wallpaper','Background','Choose a background image'),wallpaperClear=tool('wallpaper-clear','×','Remove background image');
  backgroundRow.append(wallpaperButton,wallpaperClear);if(isWorkspace){menu.prepend(layoutPicker,backgroundRow);}
  (isWorkspace?menu:toolbar).append(tool('report','Report','Copy diagnostic report — includes recent playback history'));
  if(isWorkspace){const b=tool('recover-stalled','Recover stalled','Try one protected restart at the current position of each confirmed stalled video');b.disabled=true;b.onclick=()=>recoverStalled();menu.append(b);}
  const hint=node('div',{id:'aios-mv-hint',role:'status'},'');
  const gridNode=node('div',{id:'aios-mv-grid'});
  const empty=node('div',{class:'mv-empty'},isWorkspace?'Add a video to start watching.':'Add the current video, browse, or paste a link.');gridNode.append(empty);
  const anchor=node('section',{class:'mv-anchor','aria-label':'Transcript attention anchor'});anchor.hidden=true;
  const anchorTabs=node('div',{class:'mv-anchor-tabs'}),anchorContext=node('div',{class:'mv-anchor-context'}),anchorAll=node('button',{type:'button',class:'mv-anchor-all mv-active','aria-label':'Read all streams','aria-pressed':'true'},'All');anchorTabs.append(anchorAll);
  const anchorFeed=node('div',{class:'mv-caption-feed','aria-label':'Fixed transcript lanes'}),anchorPlaceholder=node('button',{type:'button',class:'mv-cue-placeholder','aria-label':'Restore hidden transcripts'},'Add a video to see its captions.');
  anchorPlaceholder.onclick=()=>{for(const [i,s] of slots.entries())if(s.id&&s.captionHidden)setCaptionHidden(s,i,false);};
  anchorPlaceholder.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();anchorPlaceholder.click();}};
  anchorFeed.append(anchorPlaceholder);
  const anchorRefresh=tool('caption-reload','↻','Retry caption acquisition for selected video');
  anchorTabs.append(anchorRefresh);anchorContext.append(anchorFeed);
  const anchorHead=node('div',{class:'mv-anchor-head'}),anchorGrip=node('div',{class:'mv-float-grip',title:'Drag to move captions'},'⠿ Text'),anchorDock=tool('text-dock','Dock','Dock or detach caption panel'),anchorAlpha=tool('text-alpha','88%','Change caption panel opacity');
  // First upgrade defaults to Auto; the old global setting is superseded.
  let paragraphMode='auto';try{const stored=localStorage.getItem(KEY+'.paragraph-mode');if(stored&&stored!=='auto')paragraphMode=String(paragraphLimit(stored));}catch{}
  const paragraphPicker=node('select',{class:'mv-paragraph-size','aria-label':'Paragraph size · automatic per pane or manual global limit',title:'Auto · fit each transcript to its own reading area'});
  paragraphPicker.append(node('option',{value:'auto'},'¶ Auto'));
  for(let n=50;n<=1000;n+=50)paragraphPicker.append(node('option',{value:String(n)},'¶ '+n));
  paragraphPicker.value=paragraphMode;
  paragraphPicker.onchange=()=>{if(testActive||laneDrag||canvasDrag){paragraphPicker.value=paragraphMode;return;}const value=paragraphPicker.value==='auto'?'auto':String(paragraphLimit(paragraphPicker.value));if(value===paragraphMode)return;paragraphMode=value;try{localStorage.setItem(KEY+'.paragraph-mode',value);}catch{}for(const s of slots){s.paragraphFit=null;s.paragraphCandidate=null;}renderAnchor();queueCanvas();trace('caption.paragraph-mode',{mode:value});};
  anchorHead.append(anchorGrip,paragraphPicker,anchorRefresh,anchorDock);anchor.append(anchorHead,anchorTabs,anchorContext);
  const historyPanel=node('section',{class:'mv-history','aria-label':'Viewing history'});historyPanel.hidden=true;
  const historyHead=node('div',{class:'mv-history-head'}),historyTarget=node('select',{'aria-label':'Choose destination slot'}),historyClose=tool('history-close','×','Close viewing history'),historyList=node('div',{class:'mv-history-list'});
  historyTarget.append(node('option',{value:'auto'},'Empty slot'));for(let i=0;i<MAX_STREAMS;i++)historyTarget.append(node('option',{value:String(i)},'Replace '+(i+1)));
  const historyTitle=node('strong',{},'Recently watched');historyHead.append(historyTitle,historyTarget,historyClose);historyPanel.append(historyHead,historyList);
  const inspector=node('div',{class:'mv-inspector','aria-label':'Selected object controls'});inspector.hidden=true;
  const objectList=node('div',{class:'mv-object-list'}),objectControls=node('div',{class:'mv-object-controls'}),objectName=node('span',{class:'mv-object-name'}),playerDeck=node('div',{class:'mv-player-deck'});playerDeck.hidden=true;
  const opacityWrap=node('label',{class:'mv-opacity-control'},'Opacity'),objectOpacity=node('input',{type:'range',min:'5',max:'100',step:'1',value:'100','aria-label':'Selected object opacity'}),opacityValue=node('output',{},'100%');opacityWrap.append(objectOpacity,opacityValue);
  const rotateReset=tool('rotate-reset','0°','Reset selected video rotation'),miniToggle=tool('mini-toggle','Mini','Toggle compact music view'),textObjectButton=node('button',{type:'button','aria-label':'Select text object'},'Text');
  const propertyButton=tool('properties','⋯','Selected object appearance'),properties=node('div',{class:'mv-object-properties','aria-label':'Object properties'});properties.hidden=true;propertyButton.setAttribute('aria-expanded','false');
  objectList.append(textObjectButton);objectControls.append(objectName,playerDeck,propertyButton);inspector.append(objectControls);properties.append(opacityWrap,rotateReset,miniToggle);if(isWorkspace)toolbar.append(objectList);
  const localWidget=node('div',{class:'mv-local-widget'}),localFooter=node('div',{class:'mv-local-footer'});localWidget.hidden=true;localWidget.append(localFooter);workspace.append(localWidget);
  const wallpaperInput=node('input',{type:'file',accept:'image/*','aria-label':'Choose canvas background image'});wallpaperInput.hidden=true;
  workspace.append(toolbar,menu,inspector,hint,anchor,gridNode,historyPanel,wallpaperInput,properties);
  more.onclick=()=>{const show=menu.hidden;closePopovers();closeOptions();menu.hidden=!show;more.setAttribute('aria-expanded',String(show));positionMenus();};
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
  let noticeTimer;function note(s){trace('ui.notice',{message:String(s).slice(0,300)});$('hint').textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{$('hint').textContent='';},5500);}
  // Pocket / AI Pill: captured pointer drag, threshold, clamp, persistence.
  const CANVAS_KEY=KEY+'.canvas.v1',HISTORY_KEY=KEY+'.watched.v1',PREF_KEY=KEY+'.video-prefs.v1',RESUME_KEY=KEY+'.resume.v1';
  const clamp=(n,a,b)=>Math.max(a,Math.min(Math.max(a,b),n));
  const readJSON=(store,key,fallback)=>{try{return JSON.parse(store.getItem(key)||'null')??fallback;}catch{return fallback;}};
  const defaultCanvas=()=>({enabled:true,float:true,alpha:.35,text:null,tiles:streamIndices.map(()=>null),order:[...streamIndices,-1,...streamIndices.map(i=>LANE_BASE+i)],selected:-2,controls:'desktop',lanes:streamIndices.map(()=>null),laneOrder:[...streamIndices],preset:'custom',objectSchema:2});
  const storedCanvas={...readJSON(sessionStorage,CANVAS_KEY,{}),...readJSON(localStorage,CANVAS_KEY,{})};
  const migrateObject=i=>Number.isInteger(i)&&i>=4&&i<8?LANE_BASE+i-4:i;
  if(storedCanvas.objectSchema!==2){
    for(const p of [storedCanvas,storedCanvas.custom])if(p&&typeof p==='object'&&!Array.isArray(p)){if(Array.isArray(p.order))p.order=p.order.map(migrateObject);if(Number.isInteger(p.selected))p.selected=migrateObject(p.selected);}
  }
  function normalizeLaneRows(rows,order){
    const seen=new Set(),out=[];
    for(const row of Array.isArray(rows)?rows:[]){if(!Array.isArray(row))continue;const clean=row.filter(i=>order.includes(i)&&!seen.has(i)&&seen.add(i));if(clean.length)out.push(clean);}
    for(const i of order)if(!seen.has(i)){out.push([i]);seen.add(i);}return out;
  }
  // Lane order is a permutation of every slot, including empty slots.
  function resetLane(i){
    for(const p of [canvas,canvas.custom].filter(Boolean)){
      p.lanes[i]=null;
      p.laneOrder=p.laneOrder.filter(n=>n!==i).concat(i);
      p.laneRows=normalizeLaneRows(p.laneRows.map(row=>row.filter(n=>n!==i)),p.laneOrder);
    }
  }
  function normalizeLayout(p){
    const entry=(a,i)=>Array.isArray(a)&&a[i]&&typeof a[i]==='object'&&!Array.isArray(a[i])?a[i]:null;
    p.tiles=streamIndices.map(i=>entry(p.tiles,i));p.lanes=streamIndices.map(i=>entry(p.lanes,i));
    const ids=[...streamIndices,-1,...streamIndices.map(i=>LANE_BASE+i)];
    p.order=[...new Set([...(Array.isArray(p.order)?p.order.filter(i=>ids.includes(i)):[]),...ids])];
    p.laneOrder=[...new Set([...(Array.isArray(p.laneOrder)?p.laneOrder.filter(i=>streamIndices.includes(i)):[]),...streamIndices])];
    p.laneRows=normalizeLaneRows(p.laneRows,p.laneOrder);p.objectSchema=2;return p;
  }
  let canvas=normalizeLayout({...defaultCanvas(),...storedCanvas});
  canvas.enabled=canvas.enabled!==false;canvas.float=canvas.float!==false;
  if(canvas.custom&&typeof canvas.custom==='object'&&!Array.isArray(canvas.custom))normalizeLayout(canvas.custom);else delete canvas.custom;
  canvas.alpha=Number.isFinite(canvas.alpha)?clamp(canvas.alpha,.05,1):.35;
  if(!['custom','grid','row','focus'].includes(canvas.preset))canvas.preset='custom';
  canvas.controls=canvas.controls==='ipad'?'ipad':'desktop';let selectedObject=-2;canvas.selected=-2;
  const WALLPAPER_KEY=KEY+'.wallpaper.v1';let wallpaper='';try{wallpaper=localStorage.getItem(WALLPAPER_KEY)||'';}catch{}
  let canvasDrag=null,canvasRAF=0,historyLastWrite=0,nativeSlot=-1;
  function videoPreference(id){const rows=readJSON(localStorage,PREF_KEY,[]);return Array.isArray(rows)?rows.find(x=>x?.id===id)||{}:{};}
  function rememberPreference(id,patch){if(!valid(id)||testActive||isWorkspace&&workspaceConflict)return;try{if(!checkWorkspaceStorage())return;const rows=readJSON(localStorage,PREF_KEY,[]),old=Array.isArray(rows)?rows:[],previous=old.find(x=>x?.id===id)||{};if(Object.keys(patch).every(k=>previous[k]===patch[k]))return;localStorage.setItem(PREF_KEY,JSON.stringify([{...previous,id,...patch},...old.filter(x=>x?.id!==id)].slice(0,50)));}catch(e){trace('preference.storage-error',{error:String(e?.message||e)});}}
  function layoutSnapshot(){return JSON.parse(JSON.stringify({enabled:canvas.enabled,float:canvas.float,text:canvas.text,tiles:canvas.tiles,lanes:canvas.lanes,laneOrder:canvas.laneOrder,laneRows:canvas.laneRows,order:canvas.order,objectSchema:2}));}
  let lastCanvasRaw=null;try{lastCanvasRaw=localStorage.getItem(CANVAS_KEY);}catch{}
  function saveCanvas(){if(canvas.preset==='custom')canvas.custom=layoutSnapshot();try{if(!checkWorkspaceStorage())return;const raw=JSON.stringify(canvas);sessionStorage.setItem(CANVAS_KEY,raw);localStorage.setItem(CANVAS_KEY,raw);lastCanvasRaw=raw;}catch(e){trace('canvas.storage-error',{error:String(e?.message||e)});}}
  function chooseLayout(preset){
    if(testActive||canvasDrag||laneDrag||slots.some(s=>s.dragging)||!['custom','grid','row','focus'].includes(preset)){layoutPicker.value=canvas.preset;return;}
    if(canvas.preset==='custom')canvas.custom=layoutSnapshot();
    if(preset==='custom'){if(canvas.custom)Object.assign(canvas,JSON.parse(JSON.stringify(canvas.custom)));}
    else{
      const ids=slots.map((s,i)=>s.id?i:-1).filter(i=>i>=0),n=Math.max(1,ids.length),W=Math.max(320,grid.clientWidth),H=Math.max(250,grid.clientHeight);
      canvas.enabled=true;canvas.float=false;canvas.text=null;canvas.laneOrder=[...streamIndices];canvas.laneRows=streamIndices.map(i=>[i]);canvas.lanes=canvas.lanes.map(p=>p?{...p,detached:false}:null);
      canvas.tiles=canvas.tiles.map(p=>p?{alpha:p.alpha}:null);
      const cols=preset==='row'?Math.min(n,Math.max(1,Math.floor(W/120))):Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols),w=clamp(Math.min((W-16)/cols-8,(H/rows-42)*16/9),112,600);
      ids.forEach((i,j)=>{const p=canvas.tiles[i]||{};if(preset==='focus'&&n>1){const main=clamp(Math.min(W*.62,H*1.35),112,600),side=clamp(Math.min(W*.31,(H/(n-1)-36)*16/9),112,400);canvas.tiles[i]={...p,w:j===0?main:side,x:j===0?0:1,y:j===0?.5:n===2?.5:(j-1)/(n-2)};}else canvas.tiles[i]={...p,w,x:cols===1?.5:(j%cols)/(cols-1),y:rows===1?.5:Math.floor(j/cols)/(rows-1)};});
    }
    canvas.preset=preset;layoutPicker.value=preset;expanded=-1;selectedObject=-2;canvas.selected=-2;saveCanvas();layout();menu.hidden=true;more.setAttribute('aria-expanded','false');
    trace('canvas.layout',{preset,slots:slots.map(s=>s.id)});
  }
  function markCustom(){if(canvas.preset!=='custom'){canvas.preset='custom';layoutPicker.value='custom';}}
  const CANVAS_WIDTHS=[120,160,200,240,280,320,400,480,600];
  const DEFAULT_VIDEO_WIDTH=240;
  function canvasSize(s,i,W){
    const p=canvas.tiles[i],limit=Math.max(112,Math.min(W-8,Math.max(112,(grid.clientHeight-42)*16/9+2))),mini=p?.mini===true;
    const width=clamp(mini?112:Number.isFinite(p?.w)?p.w:DEFAULT_VIDEO_WIDTH,112,limit);
    // Visual size and iframe layout size are separate. Keep a real, visible
    // player with a >=200px viewport, scaled uniformly when compact.
    const visibleWidth=width-2;
    const h=Math.round(visibleWidth*9/16),frameW=Math.max(356,visibleWidth),frameH=Math.round(frameW*9/16);
    return {w:width,h,frameW,frameH,scale:visibleWidth/frameW,mini};
  }
  function placeText(){
    if(!isWorkspace||!captionOpen||!textOverlay()||anchor.hidden)return;
    const v=window.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,W=v?.width||innerWidth,H=v?.height||innerHeight;
    anchor.style.setProperty('--mv-text-max-height',Math.max(100,H-Math.max(4,toolbar.getBoundingClientRect().bottom-y)-12)+'px');const p=canvas.text;anchor.style.setProperty('--mv-text-width',Number.isFinite(p?.w)?clamp(p.w,180,Math.max(180,W-16))+'px':'min(380px,calc(100vw - 16px))');
    if(Number.isFinite(p?.laneH))anchor.style.setProperty('--mv-lane-height',clamp(p.laneH,36,240)+'px');else anchor.style.removeProperty('--mv-lane-height');
    const r=anchor.getBoundingClientRect(),w=r.width,h=r.height;
    const g=grid.getBoundingClientRect();
    const snapped=canvasMode()&&!canvas.float;
    const left=!snapped&&Number.isFinite(p?.x)?x+clamp(p.x,0,1)*Math.max(0,W-w):g.left+(g.width-w)/2;
    const top=snapped?g.top+4:Number.isFinite(p?.y)?y+clamp(p.y,0,1)*Math.max(0,H-h):g.top+(g.height-h)/2;
    anchor.style.left=clamp(left,x+4,x+W-w-4)+'px';anchor.style.top=clamp(top,Math.max(y+4,toolbar.getBoundingClientRect().bottom+3),y+H-h-4)+'px';
  }
  // Canvas geometry is a bounded viewport, never a document-sized grid.
  // Existing custom positions win; new objects choose visible low-overlap space.
  function fitPosition(left,top,w,h,W,H){return {left:clamp(left,0,W-w),top:clamp(top,0,H-h)};}
  function freePosition(w,h,W,H,occupied){
    let best=null,bestScore=Infinity;
    for(let y=0;y<=6;y++)for(let x=0;x<=8;x++){
      const p=fitPosition((W-w)*x/8,(H-h)*y/6,w,h,W,H);
      const overlap=occupied.reduce((sum,r)=>sum+Math.max(0,Math.min(p.left+w,r.left+r.w)-Math.max(p.left,r.left))*Math.max(0,Math.min(p.top+h,r.top+r.h)-Math.max(p.top,r.top)),0);
      const score=overlap+Math.hypot(p.left+(w-W)/2,p.top+(h-H)/2)*.2;
      if(score<bestScore){bestScore=score;best=p;}
    }return best;
  }
  function placeCanvas(){
    canvasRAF=0;if(!isWorkspace||!opened||canvasDrag?.moved)return;
    grid.style.minHeight='';
    if(!canvas.enabled||expanded>=0){for(const s of slots){for(const k of ['left','top','width','zIndex'])s.tile.style[k]='';for(const k of ['--mv-video-height','--mv-frame-width','--mv-frame-height','--mv-frame-scale','--mv-angle','--mv-object-alpha'])s.tile.style.removeProperty(k);s.tile.classList.remove('mv-compact','mv-mini');}placeText();placeDetachedLanes();paintObjectSelection();return;}
    if(panel.scrollTop||panel.scrollLeft){panel.scrollTop=0;panel.scrollLeft=0;}
    workspace.style.setProperty('--mv-canvas-top',Math.max(0,toolbar.getBoundingClientRect().bottom-workspace.getBoundingClientRect().top+4)+'px');
    const W=grid.clientWidth,H=grid.clientHeight;if(!W||!H)return;
    const visible=slots.filter(s=>!s.tile.hidden),occupied=[],unplaced=[];
    for(const s of visible){
      const i=slots.indexOf(s),p=canvas.tiles[i],sz=canvasSize(s,i,W);paintTileSize(s,i,sz);
      const w=s.tile.offsetWidth||sz.w,h=s.tile.offsetHeight||sz.h+32;
      if(Number.isFinite(p?.x)&&Number.isFinite(p?.y)){
        const pos=fitPosition(p.x*Math.max(0,W-w),p.y*Math.max(0,H-h),w,h,W,H);s.tile.style.left=pos.left+'px';s.tile.style.top=pos.top+'px';occupied.push({...pos,w,h});
      }else unplaced.push({s,i,w,h});
    }
    placeText();placeDetachedLanes();
    const g=grid.getBoundingClientRect();
    for(const el of [textOverlay()&&captionOpen&&!anchor.hidden?anchor:null,...slots.filter((s,i)=>objectExists(i+LANE_BASE)).map(s=>s.captionLane)]){
      if(!el)continue;const r=el.getBoundingClientRect();occupied.push({left:r.left-g.left,top:r.top-g.top,w:r.width,h:r.height});
    }
    let changed=false;
    for(const {s,i,w,h} of unplaced){
      const pos=freePosition(w,h,W,H,occupied);s.tile.style.left=pos.left+'px';s.tile.style.top=pos.top+'px';occupied.push({...pos,w,h});
      // Do not move existing objects when an additional player initializes.
      if(s.id){canvas.tiles[i]={...(canvas.tiles[i]||{}),x:pos.left/Math.max(1,W-w),y:pos.top/Math.max(1,H-h)};changed=true;}
    }
    if(changed)saveCanvas();paintObjectSelection();
  }
  function queueCanvas(){if(!canvasRAF)canvasRAF=requestAnimationFrame(placeCanvas);}
  function applyCanvas(){
    if(!isWorkspace)return;
    const enabled=canvas.enabled&&expanded<0;layoutPicker.value=canvas.preset;if(enabled){panel.scrollTop=0;panel.scrollLeft=0;}
    workspace.classList.toggle('mv-canvas',enabled);workspace.classList.toggle('mv-text-float',textOverlay()&&captionOpen);
    workspace.classList.toggle('mv-dense-text',!enabled&&!canvas.float&&captionOpen&&slots.filter(s=>s.id).length>=3&&expanded<0);
    anchor.style.setProperty('--mv-text-alpha',String(canvas.alpha));anchor.style.setProperty('--mv-text-highlight',Math.round(canvas.alpha*100)+'%');setIcon(anchorDock,canvas.float?'attach':'detach');anchorDock.title=enabled?(canvas.float?'Snap Text to top (overlay)':'Free Text position'):(canvas.float?'Dock captions':'Float captions');anchorDock.setAttribute('aria-label',anchorDock.title);anchorAlpha.textContent=Math.round(canvas.alpha*100)+'%';anchorAlpha.hidden=!textOverlay();
    const b=$('canvas');if(b){b.textContent=canvas.enabled?'Canvas: on':'Canvas: off';b.classList.toggle('mv-active',canvas.enabled);}
    if(!textOverlay()){anchor.style.left='';anchor.style.top='';}syncCaptionLanes();syncInspector();paintObjectSelection();paintWallpaper();
    queueCanvas();
  }
  function canvasMode(){return isWorkspace&&canvas.enabled&&expanded<0;}
  function textOverlay(){return canvasMode()||canvas.float;}
  function isVideoObject(i){return Number.isInteger(i)&&i>=0&&i<MAX_STREAMS;}
  function isLaneObject(i){return Number.isInteger(i)&&i>=LANE_BASE&&i<LANE_BASE+MAX_STREAMS;}
  function objectExists(i){return i===-1?captionOpen&&textOverlay():isVideoObject(i)?!!slots[i]?.id:isLaneObject(i)?captionOpen&&!!slots[i-LANE_BASE]?.id&&!slots[i-LANE_BASE].captionHidden&&canvas.lanes[i-LANE_BASE]?.detached===true:false;}
  function objectAvailable(i){return objectExists(i)&&(isVideoObject(i)?canvasMode():isWorkspace);}
  function paintTileSize(s,i,sz=canvasSize(s,i,grid.clientWidth)){
    const p=canvas.tiles[i]||{},t=s.tile;t.style.width=sz.w+'px';t.style.setProperty('--mv-video-height',sz.h+'px');t.style.setProperty('--mv-frame-width',sz.frameW+'px');t.style.setProperty('--mv-frame-height',sz.frameH+'px');t.style.setProperty('--mv-frame-scale',String(sz.scale));t.style.setProperty('--mv-angle',(Number.isFinite(p.angle)?p.angle:0)+'deg');t.style.setProperty('--mv-object-alpha',String(Number.isFinite(p.alpha)?clamp(p.alpha,.05,1):1));t.classList.toggle('mv-compact',sz.w<280);t.classList.toggle('mv-mini',sz.mini);
  }
  function setNativeSlot(i){
    nativeSlot=isVideoObject(i)&&slots[i]?.id?i:-1;
    for(const [j,s] of slots.entries()){
      const active=j===nativeSlot;
      s.tile?.classList.toggle('mv-native',active);
      if(s.frame)s.frame.tabIndex=active?0:-1;
      if(s.nativeButton){s.nativeButton.textContent=active?'Lock native controls':'Native controls';s.nativeButton.setAttribute('aria-pressed',String(active));s.nativeButton.classList.toggle('mv-active',active);}
    }
  }
  function selectObject(i){
    if(testActive||slots.some(s=>s.dragging)||!objectAvailable(i))return;
    if(nativeSlot!==i)setNativeSlot(-1);
    if(selectedObject===i&&canvas.order.at(-1)===i)return;
    closePopovers();selectedObject=i;canvas.selected=i;canvas.order=canvas.order.filter(x=>x!==i).concat(i);saveCanvas();paintObjectSelection();
  }
  function deselectObject(){closePopovers();slots.forEach(s=>{if(s.dragging)s.cancelSeek?.('selection cleared');});setNativeSlot(-1);if(selectedObject===-2)return;selectedObject=-2;canvas.selected=-2;closeOptions();saveCanvas();paintObjectSelection();}
  function syncInspector(){
    if(!isWorkspace)return;
    const enabled=canvasMode(),desktop=enabled&&canvas.controls==='desktop';workspace.classList.toggle('mv-desktop',desktop);workspace.classList.toggle('mv-ipad',enabled&&!desktop);
    inspector.hidden=!enabled&&!objectAvailable(-1)&&!slots.some((s,i)=>objectAvailable(i+LANE_BASE));const mode=$('control-mode');setIcon(mode,canvas.controls==='desktop'?'desktop':'tablet');mode.setAttribute('aria-label',canvas.controls==='desktop'?'Desktop controls — switch to local controls':'Local controls — switch to desktop');mode.setAttribute('aria-pressed',String(canvas.controls==='desktop'));mode.title='Switch to '+(canvas.controls==='desktop'?'iPad local controls':'desktop shared controls');
    if(enabled&&!desktop){localWidget.insertBefore(playerDeck,localFooter);localFooter.append(opacityWrap,propertyButton);}else{objectControls.append(playerDeck,propertyButton);properties.prepend(opacityWrap);localWidget.hidden=true;}
    for(const s of slots){
      if(!s.objectPlayer)continue;
      if(enabled){if(s.audio.parentNode!==s.objectPlayer)s.objectPlayer.append(s.audio,s.expand,s.optionsButton,s.remove,s.transport,s.volumeUI);}
      else if(s.audio.parentNode!==s.bar){s.bar.append(s.audio,s.expand,s.optionsButton,s.remove);s.tile.insertBefore(s.transport,s.status);s.options.append(s.volumeUI);}
    }
  }
  let opacityDragging=false;
  function paintObjectSelection(){
    if(!isWorkspace)return;const enabled=canvasMode();
    if(selectedObject!==-2&&!objectExists(selectedObject)){selectedObject=-2;canvas.selected=-2;saveCanvas();}
    for(const [i,s] of slots.entries()){
      const active=enabled&&selectedObject===i&&!!s.id;
      s.tile.classList.toggle('mv-object-selected',active);if(enabled)s.tile.style.zIndex=String(10+canvas.order.indexOf(i));
      if(s.objectPlayer){s.objectPlayer.hidden=!enabled||!s.id;s.objectPlayer.classList.toggle('mv-player-selected',active);s.objectPlayer.inert=!active;s.objectPlayer.setAttribute('aria-hidden',String(!active));}
      if(s.objectButton){s.objectButton.hidden=!enabled||!s.id;s.objectButton.classList.toggle('mv-active',active);s.objectButton.setAttribute('aria-pressed',String(active));}
    }
    playerDeck.hidden=!enabled||!slots.some(s=>s.id);playerDeck.classList.toggle('mv-no-player',!isVideoObject(selectedObject));
    const text=selectedObject===-1&&objectExists(-1),lane=isLaneObject(selectedObject),valid=objectAvailable(selectedObject),p=(lane?canvas.lanes[selectedObject-LANE_BASE]:canvas.tiles[selectedObject])||{};
    anchor.classList.toggle('mv-object-selected',text);anchor.style.zIndex=textOverlay()?String(enabled?10+canvas.order.indexOf(-1):100):'';
    for(const [i,s] of slots.entries()){if(!s.captionLane)continue;const active=objectAvailable(i+LANE_BASE)&&selectedObject===i+LANE_BASE;s.captionLane.classList.toggle('mv-object-selected',active);if(canvas.lanes[i]?.detached)s.captionLane.style.zIndex=String((enabled?10:100)+canvas.order.indexOf(i+LANE_BASE));else s.captionLane.style.zIndex='';if(s.laneObjectButton){s.laneObjectButton.hidden=!captionOpen||!s.id||(!s.captionHidden&&!objectAvailable(i+LANE_BASE));s.laneObjectButton.classList.toggle('mv-caption-hidden',!!s.captionHidden);s.laneObjectButton.title=s.captionHidden?'Restore transcript '+(i+1):'Select caption '+(i+1);s.laneObjectButton.setAttribute('aria-label',s.laneObjectButton.title);s.laneObjectButton.classList.toggle('mv-active',active);s.laneObjectButton.setAttribute('aria-pressed',String(active));}}
    textObjectButton.hidden=!objectExists(-1);textObjectButton.classList.toggle('mv-active',text);textObjectButton.setAttribute('aria-pressed',String(text));
    objectName.textContent=valid?(text?'Text':lane?'Text '+(selectedObject-LANE_BASE+1):(selectedObject+1)+' · '+(slots[selectedObject].videoTitle||'Video')):'Select an object';
    const local=enabled&&canvas.controls==='ipad';localWidget.hidden=!local||!valid;playerDeck.hidden=!enabled||!slots.some(s=>s.id)||(local&&!isVideoObject(selectedObject));
    propertyButton.style.visibility=valid&&(!local||isVideoObject(selectedObject))?'visible':'hidden';propertyButton.disabled=!valid;propertyButton.hidden=local&&!isVideoObject(selectedObject);if(!valid)closeProperties();opacityWrap.hidden=!valid;for(const button of [rotateReset,miniToggle]){button.hidden=!valid||text||lane;button.disabled=!valid||text||lane;}
    if(!opacityDragging){const value=Math.round((text?canvas.alpha:Number.isFinite(p.alpha)?p.alpha:lane?canvas.alpha:1)*100);objectOpacity.value=String(value);opacityValue.textContent=value+'%';}
    miniToggle.textContent=p.mini?'Restore':'Mini';rotateReset.textContent=(Math.round(p.angle||0))+'°';positionLocalControls();
  }
  function positionLocalControls(){
    if(!canvasMode()||canvas.controls!=='ipad'||!objectAvailable(selectedObject)){localWidget.style.left='';localWidget.style.top='';return;}
    const target=isVideoObject(selectedObject)?slots[selectedObject].tile:isLaneObject(selectedObject)?slots[selectedObject-LANE_BASE].captionLane:anchor;
    const r=target.getBoundingClientRect(),v=window.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,W=v?.width||innerWidth,H=v?.height||innerHeight,topLimit=Math.max(y+4,toolbar.getBoundingClientRect().bottom+4);
    const w=localWidget.offsetWidth,h=localWidget.offsetHeight,below=r.bottom+8,above=r.top-h-8;
    const right=r.right+8,left=r.left-w-8,side=right+w<=x+W-4?right:left>=x+4?left:null;
    if(below+h>y+H-4&&above<topLimit&&side!==null){localWidget.style.left=side+'px';localWidget.style.top=clamp(r.top,topLimit,y+H-h-4)+'px';}else{localWidget.style.left=clamp(r.left,x+4,x+W-w-4)+'px';localWidget.style.top=clamp(below+h<=y+H?below:above,topLimit,y+H-h-4)+'px';}
  }
  function changeObjectOpacity(value,persist=false){
    if(!objectAvailable(selectedObject)||testActive)return;const alpha=clamp(value,.05,1);
    if(selectedObject===-1){canvas.alpha=alpha;anchor.style.setProperty('--mv-text-alpha',String(alpha));anchor.style.setProperty('--mv-text-highlight',Math.round(alpha*100)+'%');anchorAlpha.textContent=Math.round(alpha*100)+'%';}
    else if(isLaneObject(selectedObject)){const i=selectedObject-LANE_BASE;canvas.lanes[i]={...(canvas.lanes[i]||{}),alpha};slots[i].captionLane.style.setProperty('--mv-lane-alpha',String(alpha));}
    else{const i=selectedObject;canvas.tiles[i]={...(canvas.tiles[i]||{}),alpha};slots[i].tile.style.setProperty('--mv-object-alpha',String(alpha));}
    opacityValue.textContent=Math.round(alpha*100)+'%';if(persist)saveCanvas();
  }
  function paintWallpaper(){if(!isWorkspace)return;wallpaperClear.hidden=!wallpaper;grid.style.setProperty('--mv-wallpaper',/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(wallpaper)?'url("'+wallpaper+'")':'none');}
  async function setWallpaper(file){
    if(!file)return;const url=URL.createObjectURL(file);
    try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=c.getContext('2d');ctx.fillStyle='#f7f8fb';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);wallpaper=c.toDataURL('image/jpeg',.72);try{localStorage.setItem(WALLPAPER_KEY,wallpaper);}catch{note('Background loaded but storage unavailable');}paintWallpaper();}catch{note('Could not load background image');}finally{URL.revokeObjectURL(url);}
  }
  function objectBox(target,index){if(isVideoObject(index)){const g=grid.getBoundingClientRect();return {left:g.left+target.offsetLeft,top:g.top+target.offsetTop,w:target.offsetWidth,h:target.offsetHeight};}const r=target.getBoundingClientRect();return {left:r.left,top:r.top,w:r.width,h:r.height};}
  function storeObjectPosition(target,index){
    const r=objectBox(target,index);
    if(isVideoObject(index)){const g=grid.getBoundingClientRect(),old=canvas.tiles[index]||{};canvas.tiles[index]={...old,x:clamp((r.left-g.left)/Math.max(1,grid.clientWidth-r.w),0,1),y:clamp((r.top-g.top)/Math.max(1,grid.clientHeight-r.h),0,1),w:old.mini?(old.w||DEFAULT_VIDEO_WIDTH):r.w};}
    else{const v=window.visualViewport,p={x:clamp((r.left-(v?.offsetLeft||0))/Math.max(1,(v?.width||innerWidth)-r.w),0,1),y:clamp((r.top-(v?.offsetTop||0))/Math.max(1,(v?.height||innerHeight)-r.h),0,1)};if(isLaneObject(index))canvas.lanes[index-LANE_BASE]={...(canvas.lanes[index-LANE_BASE]||{}),...p,w:r.w,h:r.h};else canvas.text={...(canvas.text||{}),...p};}
  }
  function positionObject(target,index,left,top){
    const r=objectBox(target,index);
    if(isVideoObject(index)){const g=grid.getBoundingClientRect(),p=fitPosition(left-g.left,top-g.top,r.w,r.h,grid.clientWidth,grid.clientHeight);target.style.left=p.left+'px';target.style.top=p.top+'px';}
    else{const v=window.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,W=v?.width||innerWidth,H=v?.height||innerHeight;target.style.left=clamp(left,x+4,x+W-r.w-4)+'px';target.style.top=clamp(top,Math.max(y+4,toolbar.getBoundingClientRect().bottom+3),y+H-r.h-4)+'px';}
  }
  // Shared spatial snap: world-space rectangles, no persistent constraints.
  // A later move can always detach; no other object's geometry is mutated.
  function magneticPlan(r,targets,bounds,tolerance=15,gap=4){
    let best=null;
    const overlap=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c);
    const valid=(x,y)=>x>=bounds.left-.1&&y>=bounds.top-.1&&x+r.w<=bounds.right+.1&&y+r.h<=bounds.bottom+.1;
    for(const t of targets){
      const candidates=[
        {side:'left',x:t.left-r.w-gap,y:r.top,axis:'x',edge:t.left-gap/2},
        {side:'right',x:t.left+t.w+gap,y:r.top,axis:'x',edge:t.left+t.w+gap/2},
        {side:'top',x:r.left,y:t.top-r.h-gap,axis:'y',edge:t.top-gap/2},
        {side:'bottom',x:r.left,y:t.top+t.h+gap,axis:'y',edge:t.top+t.h+gap/2}
      ];
      for(const c of candidates){
        const horizontal=c.axis==='x',delta=horizontal?Math.abs(c.x-r.left):Math.abs(c.y-r.top);
        if(delta>tolerance)continue;
        const align=horizontal?[t.top,t.top+t.h-r.h,t.top+(t.h-r.h)/2]:[t.left,t.left+t.w-r.w,t.left+(t.w-r.w)/2];
        const raw=horizontal?r.top:r.left;
        const near=align.sort((a,b)=>Math.abs(a-raw)-Math.abs(b-raw))[0];
        if(Math.abs(near-raw)<=tolerance){if(horizontal)c.y=near;else c.x=near;}
        const common=horizontal?overlap(c.y,c.y+r.h,t.top,t.top+t.h):overlap(c.x,c.x+r.w,t.left,t.left+t.w);
        if(common<Math.min(18,(horizontal?Math.min(r.h,t.h):Math.min(r.w,t.w))*.25)||!valid(c.x,c.y))continue;
        const score=delta+Math.abs((horizontal?c.y:c.x)-raw)*.25;
        if(!best||score<best.score){const lo=horizontal?Math.max(c.y,t.top):Math.max(c.x,t.left);best={...c,id:t.id,score,guide:horizontal?{left:c.edge-1,top:lo,w:2,h:common}:{left:lo,top:c.edge-1,w:common,h:2}};}
      }
    }return best;
  }
  function magnetTarget(i){return i===-1?anchor:isVideoObject(i)?slots[i]?.tile:slots[i-LANE_BASE]?.captionLane;}
  function flatObject(i){return !isVideoObject(i)||Math.abs(Number(canvas.tiles[i]?.angle)||0)<.01;}
  function magneticObjectPlan(index,left,top,w,h){
    if(!canvasMode()||!flatObject(index))return null;
    const g=grid.getBoundingClientRect(),v=window.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0;
    const bounds=isVideoObject(index)?{left:g.left,top:g.top,right:g.left+grid.clientWidth,bottom:g.top+grid.clientHeight}:{left:x+4,top:Math.max(y+4,toolbar.getBoundingClientRect().bottom+3),right:x+(v?.width||innerWidth)-4,bottom:y+(v?.height||innerHeight)-4};
    const targets=canvas.order.slice().reverse().filter(i=>i!==index&&objectAvailable(i)&&flatObject(i)).map(i=>({id:i,...objectBox(magnetTarget(i),i)}));
    return magneticPlan({left,top,w,h},targets,bounds);
  }
  function clearMagnet(d){if(d.magnetTarget!==undefined)magnetTarget(d.magnetTarget)?.classList.remove('mv-magnet-target');d.magnetTarget=undefined;d.magnetGuide?.remove();d.magnetGuide=null;}
  function showMagnet(d,p){
    if(!p){clearMagnet(d);return;}
    if(d.magnetTarget!==p.id){if(d.magnetTarget!==undefined)magnetTarget(d.magnetTarget)?.classList.remove('mv-magnet-target');d.magnetTarget=p.id;magnetTarget(p.id)?.classList.add('mv-magnet-target');}
    if(!d.magnetGuide){d.magnetGuide=node('div',{class:'mv-magnet-guide','aria-hidden':'true'});workspace.append(d.magnetGuide);}
    Object.assign(d.magnetGuide.style,{left:p.guide.left+'px',top:p.guide.top+'px',width:p.guide.w+'px',height:p.guide.h+'px'});
  }
  function bindCanvasDrag(handle,target,index,mode='move'){
    handle.addEventListener('pointerdown',e=>{
      const dockedText=index===-1&&mode==='move'&&captionOpen&&!textOverlay();
      if(testActive||slots.some(s=>s.dragging)||canvasDrag||laneDrag||!e.isPrimary||e.button!==0||(!objectAvailable(index)&&!dockedText)||(isVideoObject(index)&&nativeSlot===index&&handle===slots[index].screen))return;
      selectObject(index);const r=objectBox(target,index),angle=isVideoObject(index)?Number(canvas.tiles[index]?.angle)||0:0;
      canvasDrag={id:e.pointerId,handle,target,index,mode,x:e.clientX,y:e.clientY,left:r.left,top:r.top,w:r.w,h:r.h,cx:r.left+r.w/2,cy:r.top+r.h/2,angle,initialLaneH:slots.find(s=>s.id)?.captionLane?.offsetHeight||76,moved:false};
      try{handle.setPointerCapture(e.pointerId);}catch{canvasDrag=null;}if(mode!=='move'||e.pointerType==='touch')e.preventDefault();if(canvasDrag)lastCanvasGesture={object:index,mode,phase:'down',pointerType:e.pointerType,ms:Math.round(performance.now())};
    });
    handle.addEventListener('pointermove',e=>{
      const d=canvasDrag;if(!d||d.handle!==handle||d.id!==e.pointerId)return;
      const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved&&Math.hypot(dx,dy)<4)return;
      if(!d.moved&&index===-1&&!canvas.float){markCustom();canvas.float=true;canvas.text={...(canvas.text||{}),w:d.w};d.moved=true;applyCanvas();positionObject(target,index,d.left,d.top);selectObject(-1);}
      if(!d.moved){for(const [i,s] of slots.entries()){if(canvasMode()&&s.id&&!s.tile.hidden)storeObjectPosition(s.tile,i);if(objectExists(i+LANE_BASE))storeObjectPosition(s.captionLane,i+LANE_BASE);}if(objectExists(-1))storeObjectPosition(anchor,-1);}
      d.moved=true;lastCanvasGesture={object:index,mode,phase:'move',pointerType:e.pointerType,ms:Math.round(performance.now())};workspace.classList.add('mv-manipulating');e.preventDefault();e.stopPropagation();
      if(mode==='move'){const left=d.left+dx,top=d.top+dy,p=magneticObjectPlan(index,left,top,d.w,d.h);showMagnet(d,p);positionObject(target,index,p?.x??left,p?.y??top);return;}
      if(mode==='rotate'&&isVideoObject(index)){const a=Math.atan2(e.clientY-d.cy,e.clientX-d.cx)-Math.atan2(d.y-d.cy,d.x-d.cx);const angle=Math.round(d.angle+a*180/Math.PI);canvas.tiles[index]={...(canvas.tiles[index]||{}),angle:((angle+180)%360+360)%360-180};target.style.setProperty('--mv-angle',canvas.tiles[index].angle+'deg');return;}
      const sx=mode.includes('w')?-1:1,sy=mode.includes('n')?-1:1,rad=d.angle*Math.PI/180,localDX=dx*Math.cos(rad)+dy*Math.sin(rad);
      if(isVideoObject(index)){const w=clamp(d.w+sx*localDX,112,Math.max(112,grid.clientWidth-8));canvas.tiles[index]={...(canvas.tiles[index]||{}),w,mini:false};paintTileSize(slots[index],index);const h=target.offsetHeight,ax=sx*(w-d.w)/2,ay=sy*(h-d.h)/2;positionObject(target,index,d.cx+ax*Math.cos(rad)-ay*Math.sin(rad)-w/2,d.cy+ax*Math.sin(rad)+ay*Math.cos(rad)-h/2);}
      else if(isLaneObject(index)){const v=window.visualViewport,W=v?.width||innerWidth,H=v?.height||innerHeight,w=clamp(d.w+sx*dx,140,W-8),h=clamp(d.h+sy*dy,60,H-80);target.style.width=w+'px';target.style.height=h+'px';positionObject(target,index,d.left+(sx<0?d.w-w:0),d.top+(sy<0?d.h-h:0));}
      else{const v=window.visualViewport,W=v?.width||innerWidth,count=Math.max(1,visibleLaneRows().length),w=clamp(d.w+sx*dx,180,Math.max(180,W-16)),laneH=clamp(d.initialLaneH+sy*dy/count,36,240);canvas.text={...(canvas.text||{}),w,laneH};target.style.setProperty('--mv-text-width',w+'px');target.style.setProperty('--mv-lane-height',laneH+'px');positionObject(target,index,d.left+(sx<0?d.w-w:0),d.top+(sy<0?d.h-target.offsetHeight:0));}
    });
    const finish=e=>{const d=canvasDrag;if(!d||d.handle!==handle||d.id!==e.pointerId)return;clearMagnet(d);canvasDrag=null;lastCanvasGesture={object:index,mode,phase:e.type,moved:d.moved,ms:Math.round(performance.now())};workspace.classList.remove('mv-manipulating');if(!d.moved)return;markCustom();storeObjectPosition(target,index);saveCanvas();paintObjectSelection();queueCanvas();trace('canvas.transform',{slot:index+1,mode,position:isVideoObject(index)?canvas.tiles[index]:isLaneObject(index)?canvas.lanes[index-LANE_BASE]:canvas.text});};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,finish);
  }
  function addObjectHandles(target,index){
    for(const mode of !isVideoObject(index)?['nw','ne','sw','se']:['nw','ne','sw','se','rotate']){
      const h=node('div',{class:'mv-object-handle mv-handle-'+mode,title:mode==='rotate'?'Drag to rotate':'Drag to resize'});target.append(h);bindCanvasDrag(h,target,index,mode);
    }
  }
  function readHistory(){const rows=readJSON(localStorage,HISTORY_KEY,[]);return Array.isArray(rows)?rows.filter(x=>valid(x?.id)&&Number.isFinite(x?.at)).slice(0,50):[];}
  function rememberWatched(force=false){
    if(!isWorkspace||testActive)return;
    const now=Date.now();if(!force&&now-historyLastWrite<1000)return;
    const updates=[];
    for(const s of slots){
      if(!s.ready||!s.id)continue;
      const state=call(s,'getPlayerState'),time=call(s,'getCurrentTime'),duration=call(s,'getDuration');
      if([1,2,0].includes(state)&&Number.isFinite(time)&&(state===1||time>0))s.historyPlayed=true;
      if(!s.historyPlayed||!Number.isFinite(time)||time<0)continue;
      if(!force&&![1,2,0].includes(state))continue;
      const previous=s.historyPosition;
      if(previous!==undefined&&Math.floor(time)===Math.floor(previous))continue;
      s.historyPosition=time;updates.push({id:s.id,title:s.videoTitle||s.id,time:Math.floor(time),duration:finite(duration),at:now});
    }
    if(!updates.length)return;historyLastWrite=now;
    try{const old=readJSON(sessionStorage,RESUME_KEY,[]),byId=new Map((Array.isArray(old)?old:[]).filter(x=>valid(x?.id)).map(x=>[x.id,x]));for(const u of updates){byId.delete(u.id);byId.set(u.id,u);}sessionStorage.setItem(RESUME_KEY,JSON.stringify([...byId.values()].slice(-50)));}catch{}
    try{const rows=readHistory(),ids=new Set(updates.map(x=>x.id));localStorage.setItem(HISTORY_KEY,JSON.stringify([...updates,...rows.filter(x=>!ids.has(x.id))].sort((a,b)=>b.at-a.at).slice(0,50)));}catch(e){trace('history.storage-error',{error:String(e?.message||e)});}
  }
  function resumeTime(item){
    const time=Number(item?.time);if(!Number.isFinite(time)||time<0)return 0;
    return Number.isFinite(item?.duration)&&time>=item.duration-2?0:time;
  }
  function incomingVideos(){
    if(!isWorkspace)return [];
    const ids=readJSON(localStorage,INCOMING_KEY,[]);
    return Array.isArray(ids)?[...new Set(ids.filter(valid))]:[];
  }
  function saveIncoming(ids){
    try{localStorage.setItem(INCOMING_KEY,JSON.stringify([...new Set(ids.filter(valid))]));return true;}
    catch(e){trace('handoff.queue-error',{error:String(e?.message||e)});note('Incoming videos could not be saved — retry Open canvas');return false;}
  }
  function waitingVideos(){const active=workspaceConflict?savedVideoIds():slots.map(s=>s.id);return incomingVideos().filter(id=>!active.includes(id));}
  function paintCapacity(){
    if(!capacityButton)return;
    const n=slots.filter(s=>s.id).length,waiting=waitingVideos().length,full=n>=MAX_STREAMS;
    capacityButton.textContent=n+'/'+MAX_STREAMS+(waiting?' · '+waiting+' waiting':full?' · Full':'');
    capacityButton.classList.toggle('mv-capacity-alert',full||waiting>0);
    capacityButton.title=waiting?'Incoming videos — choose an empty or replacement slot':full?'Canvas full — open history to replace a slot':'Videos on canvas — open history';
    capacityButton.setAttribute('aria-label',capacityButton.textContent+' videos. '+capacityButton.title);
  }
  function showHistory(){
    rememberWatched(true);historyList.replaceChildren();historyTarget.value='auto';
    const waiting=waitingVideos(),rows=readHistory(),full=slots.every(s=>s.id);
    historyTitle.textContent=waiting.length?'Incoming ('+waiting.length+')':'Recently watched';
    for(const [i,s] of slots.entries())historyTarget.options[i+1].textContent=s.id?'Replace '+(i+1)+' · '+(s.videoTitle||'Video '+(i+1)):'Empty '+(i+1);
    if(waiting.length)historyList.append(node('div',{class:'mv-incoming-heading'},full?'Canvas full. Choose a slot to replace, then tap a waiting video.':'Tap a waiting video to use an empty slot, or choose a replacement.'));
    function row(item,isIncoming){
      const b=node('button',{type:'button',class:'mv-history-row'}),img=node('img',{src:'https://i.ytimg.com/vi/'+item.id+'/mqdefault.jpg',loading:'lazy',decoding:'async',alt:''});img.onerror=()=>img.removeAttribute('src');
      const info=node('span');info.append(node('strong',{},item.title||(isIncoming?'Incoming video':item.id)),node('small',{},isIncoming?'Waiting to add':clock(item.time)+' / '+clock(item.duration)+' · '+new Date(item.at).toLocaleDateString()));b.append(img,info);
      b.onclick=()=>{
        if(testActive||mediaBusy()){note('Finish playback controls before loading a video');return;}
        if(!checkWorkspaceStorage())return;
        if(slots.some(s=>s.id===item.id)){note('Already on canvas');return;}
        const i=historyTarget.value==='auto'?slots.findIndex(s=>!s.id):Number(historyTarget.value);
        if(i<0||i>=MAX_STREAMS){historyTarget.focus();note('Choose a slot to replace');return;}
        void load(i,item.id,{start:resumeTime(item),title:item.title});
        if(isIncoming){
          // load assigns the slot and persists before awaiting the iframe API.
          if(savedVideoIds().includes(item.id))saveIncoming(incomingVideos().filter(id=>id!==item.id));
          paintCapacity();showHistory();if(!waitingVideos().length)historyPanel.hidden=true;
        }else historyPanel.hidden=true;
      };
      if(isIncoming){
        const wrap=node('div',{class:'mv-incoming-row'}),remove=btn('','Dismiss waiting video',()=>{if(saveIncoming(incomingVideos().filter(id=>id!==item.id))){paintCapacity();showHistory();}},'close');wrap.append(b,remove);historyList.append(wrap);
      }else historyList.append(b);
    }
    waiting.forEach(id=>row({id},true));
    if(waiting.length&&rows.length)historyList.append(node('div',{class:'mv-incoming-heading'},'Recently watched'));
    if(!waiting.length&&!rows.length)historyList.append(node('div',{class:'mv-empty'},'Videos appear here after playback.'));
    rows.filter(item=>!waiting.includes(item.id)).forEach(item=>row(item,false));historyPanel.hidden=false;
  }
  function savedVideoIds(){const ids=readJSON(localStorage,KEY,[]);return Array.isArray(ids)?ids.filter(valid):[];}
  function checkWorkspaceStorage(){
    if(!isWorkspace)return true;
    if(!workspaceConflict&&(localStorage.getItem(KEY)!==lastSlotsRaw||localStorage.getItem(CANVAS_KEY)!==lastCanvasRaw)){
      workspaceConflict=true;trace('workspace.storage-conflict',{key:'workspace'});
    }
    if(workspaceConflict)note('Workspace changed in another tab. Reload before saving.');
    return !workspaceConflict;
  }
  function persist(){
    let savedOK=false;
    try{
      if(checkWorkspaceStorage()){
        const raw=JSON.stringify(slots.map(s=>s.id));
        localStorage.setItem(KEY,raw);lastSlotsRaw=raw;savedOK=true;
        if(isWorkspace){
          const p=new URLSearchParams(location.hash.slice(1));
          p.set('v',slots.map(s=>s.id||'').join(','));
          history.replaceState(null,'','#'+p.toString());
        }
      }
    }catch(e){note('Storage unavailable: '+e.message);}
    // Rendering is independent of the durability of the last write.
    const count=slots.filter(s=>s.id).length;
    if(isWorkspace)document.title='▶ Multiview · '+count+' videos';
    pill.textContent='▦ '+count+' · '+VERSION;clampDock();refreshUI();
    return savedOK;
  }
  function api(){
    if(window.YT?.Player)return Promise.resolve(window.YT);
    if(apiPromise)return apiPromise;
    apiPromise=new Promise((resolve,reject)=>{
      let elapsed=0,ownedScript=null;const timer=setInterval(()=>{if(window.YT?.Player){clearInterval(timer);resolve(window.YT);}else if((elapsed+=200)>=15000){clearInterval(timer);ownedScript?.remove();reject(new Error('YouTube API unavailable (injection world, CSP, or network)'));}},200);
      if(typeof window.onYouTubeIframeAPIReady!=='function')window.onYouTubeIframeAPIReady=()=>{};
      if(!document.querySelector('script[src*="youtube.com/iframe_api"]')){try{const script=document.createElement('script');ownedScript=script;script.src='https://www.youtube.com/iframe_api';script.addEventListener('error',()=>{clearInterval(timer);script.remove();reject(new Error('YouTube API script failed to load'));},{once:true});document.head.append(script);}catch(e){clearInterval(timer);reject(new Error('YouTube API script blocked: '+e.message));}}
    }).catch(e=>{apiPromise=null;throw e;});
    return apiPromise;
  }
  const call=(s,m,...a)=>{
    const write=/^(mute|unMute|pauseVideo|playVideo|seekTo|setPlaybackRate|setVolume|cuePlaylist|setLoop|cueVideoById)$/.test(m);
    if(write){lastCommand={commandId:++commandSequence,slot:slots.indexOf(s)+1,token:s.token,method:m,args:a,ms:Math.round(performance.now()),ready:s.ready};trace('command.request',lastCommand);}
    if(s.ready&&typeof s.player?.[m]==='function'){try{const value=s.player[m](...a);if(write){s.lastDispatchedCommand={...lastCommand};trace('command.dispatched',{...lastCommand});}return value;}catch(e){if(write)trace('command.error',{...lastCommand,error:String(e?.message||e).slice(0,200)});else if(s.lastReadError!==m){s.lastReadError=m;trace('api.read-error',{slot:slots.indexOf(s)+1,method:m,error:String(e?.message||e).slice(0,200)});}}}
    else if(write)trace('command.skipped',{...lastCommand,reason:'not ready or method unavailable'});
  };
  function status(s,t){s.state=t;s.status.textContent=t;const error=/error|blocked|unavailable|disabled|failure|missing|no API/i.test(t);s.status.classList.toggle('mv-error',error);s.status.hidden=!isWorkspace||!error;}
  // Vidstack-inspired request / observed completion. No automatic play retries.
  function activeStreams(){return slots.filter(s=>s.id&&s.ready);}
  // One admission contract for media mutations. A batch owns its next
  // transport; a volume gesture may update its own pending volume only.
  // Pause all remains an out-of-band cancellation path.
  function mediaBusy(owner=null,volumeSlot=null){
    return !!(audioOperation||handoffOperation||policyReconcile||pauseRun||
      (groupRun&&groupRun!==owner)||(recoveryRun&&recoveryRun!==owner)||
      slots.some(s=>s.pending||s.ratePending||s.dragging||(s.volumePending&&s!==volumeSlot)));
  }
  function audioLabel(){const b=$('audio-policy');if(!b)return;b.textContent=singleAudio?'Audio: one at a time':'Audio: independent';b.setAttribute('aria-pressed',String(singleAudio));b.classList.toggle('mv-active',singleAudio);}
  function renderAudio(s){if(!isWorkspace||!s.audio)return;const muted=call(s,'isMuted'),known=typeof muted==='boolean',audible=known&&!muted;const mode=known?(audible?'volume':'mute'):'unknown';if(s.audioMode!==mode){s.audioMode=mode;setIcon(s.audio,audible?'volume':'mute');s.audio.classList.toggle('mv-active',audible);s.tile.classList.toggle('mv-active',audible);s.audio.setAttribute('aria-pressed',String(audible));}const label=known?(audible?'Mute this video':singleAudio?'Listen to this video (mute others)':'Unmute this video'):'Audio controls not ready';s.audio.title=label;s.audio.setAttribute('aria-label',label);s.audio.disabled=!s.ready||!known||!!testActive||mediaBusy();s.audio.classList.toggle('mv-pending',audioOperation?.target===s);}
  function refreshControls(){slots.forEach(s=>{renderAudio(s);renderTransport(s);renderVolumes(s);if(s.speedControl)s.speedControl.disabled=!s.ready||!!testActive||mediaBusy();});renderGlobalTransport();paintRecovery();const policy=$('audio-policy');if(policy)policy.disabled=!!testActive||mediaBusy();if(isWorkspace)paintSession();}
  // Plyr: input changes media volume immediately; change persists the settled
  // value. Keep explicit mute independent, because unMute can interrupt peers.
  function renderVolumes(s){
    if(!s.volumeControls?.length)return;
    const actual=call(s,'getVolume'),op=s.volumePending;
    const disabled=!s.ready||mediaBusy(null,s)||!!testActive||!Number.isFinite(actual);
    for(const v of s.volumeControls){
      v.input.disabled=disabled||!!op&&op.ui!==v;
      const value=op?.ui===v?op.wanted:actual;
      if(Number.isFinite(value))v.input.value=String(value);
      v.label.textContent=Number.isFinite(value)?Math.round(value)+'%':'—';
    }
  }
  function cancelVolume(s){
    if(!s.volumePending)return;
    clearTimeout(s.volumePending.timer);clearTimeout(s.volumePending.idleTimer);s.volumePending=null;refreshControls();
  }
  function makeVolume(s,i){
    const wrap=node('label',{class:'mv-volume'}),input=node('input',{type:'range',min:'0',max:'100',step:'1',value:'100','aria-label':'Video '+(i+1)+' volume'}),label=node('output',{},'—');
    const ui={input,label};(s.volumeControls??=[]).push(ui);wrap.append(input,label);
    const allowed=()=>s.ready&&!testActive&&!mediaBusy(null,s);
    const alive=op=>s.volumePending===op&&s.token===op.token&&s.id===op.id;
    function cancel(){if(s.volumePending?.ui===ui)cancelVolume(s);}
    function send(op){
      if(!alive(op)||!allowed())return false;
      clearTimeout(op.timer);op.timer=null;
      if(op.sent===op.wanted)return true;
      op.sent=op.wanted;op.sentAt=performance.now();op.count++;call(s,'setVolume',op.wanted);return true;
    }
    function begin(wanted){
      let op=s.volumePending;
      if(op&&op.ui!==ui)return null;
      if(!allowed()||!Number.isFinite(wanted))return null;
      if(op?.settling){clearTimeout(op.timer);clearTimeout(op.idleTimer);s.volumePending=null;op=null;}
      if(!op){op={ui,token:s.token,id:s.id,before:call(s,'getVolume'),wanted,sent:null,sentAt:-Infinity,count:0,settling:false,timer:null};s.volumePending=op;refreshControls();}
      op.wanted=wanted;return op;
    }
    function preview(){
      const wanted=Number(input.value),op=begin(wanted);if(!op){renderVolumes(s);return;}
      label.textContent=wanted+'%';clearTimeout(op.idleTimer);op.idleTimer=setTimeout(()=>{if(alive(op))commit();},1800);
      const delay=Math.max(0,75-(performance.now()-op.sentAt));
      if(!delay)send(op);
      else if(op.timer===null)op.timer=setTimeout(()=>{op.timer=null;if(alive(op)&&!send(op))cancel();},delay);
    }
    function commit(){
      let op=s.volumePending;
      if(!op||op.ui!==ui||op.settling)return;
      if(!allowed()){cancel();return;}
      op.settling=true;clearTimeout(op.timer);clearTimeout(op.idleTimer);op.timer=null;
      if(!send(op)){cancel();return;}
      const wanted=op.wanted;
      waitObserved(()=>!alive(op)||performance.now()-op.sentAt>=100&&Math.abs(call(s,'getVolume')-wanted)<1,ok=>{
        if(!alive(op))return;s.volumePending=null;
        const actual=call(s,'getVolume'),confirmed=ok&&Number.isFinite(actual)&&Math.abs(actual-wanted)<1;
        s.lastVolume={requested:wanted,actual:finite(actual),native:s.frameEvidence?.volume??null,confirmed,liveUpdates:op.count};
        if(confirmed)rememberPreference(op.id,{volume:Math.round(actual)});
        trace('volume.result',{slot:i+1,token:op.token,before:finite(op.before),...s.lastVolume,streams:sample()});refreshControls();
        if(!confirmed)note('Volume change not confirmed — see Report');
      },1800);
    }
    input.disabled=true;
    input.addEventListener('input',preview);
    input.addEventListener('change',()=>{const wanted=Number(input.value),op=s.volumePending;if(op?.settling&&op.wanted===wanted)return;if(!op||op.wanted!==wanted)preview();commit();});
    input.addEventListener('pointerup',()=>{const op=s.volumePending;setTimeout(()=>{if(s.volumePending===op)commit();},0);});
    input.addEventListener('pointercancel',commit);
    input.addEventListener('blur',commit);
    return wrap;
  }
  let captionFocus=-1,captionSerial=0,captionOpen=false;
  const streamColors=[['#6943b7','#f0eaff'],['#087e86','#e7f7f7'],['#a85b12','#fff2df'],['#28744a','#e6f5eb'],['#b13d69','#fce7f0'],['#285ca8','#e9f0ff'],['#76641a','#faf3d5'],['#a14336','#fcebe8'],['#4f647d','#e7eef5'],['#826313','#fff4cc'],['#98417e','#f8e6f3'],['#26724a','#e0f1e8'],['#4253a1','#e9ecfc'],['#9b4b23','#fceade'],['#3d747e','#e1f0f2'],['#85501d','#f6ecd9']];
  const colorStream=(el,i)=>{el.style.setProperty('--mv-stream',streamColors[i][0]);el.style.setProperty('--mv-stream-bg',streamColors[i][1]);};
  function clearFeedSlot(s){
    if(s.captionRows)for(const row of s.captionRows)row.el.remove();
    s.captionRows=[];s.captionExtra=[];s.captionGrouping=null;s.captionJump=null;s.laneTap=null;s.captionRowMap=new Map();s.captionSource=null;s.captionSize=null;s.paragraphObservation=null;s.paragraphPulseCount=0;s.laneLabel?.classList.remove('mv-paragraph-arrival');s.paragraphFit=null;s.paragraphCandidate=null;s.captionActive=null;s.laneProgrammaticTop=null;s.captionStamp=null;s.captionClock=null;s.captionObservedAt=null;
    if(s.laneNext){s.laneNext.hidden=true;s.laneNext.textContent='';}
    if(s.laneEmpty)s.laneEmpty.hidden=false;
    if(s.laneScroll)s.laneScroll.scrollTop=0;
    s.laneFollow=true;if(s.laneLive)s.laneLive.hidden=true;s.laneLabel?.classList.remove('mv-review');
  }
  function focusCaption(i,scroll=false){captionFocus=i;const s=slots[i];if(scroll&&s?.laneScroll)s.laneFollow=true;renderAnchor();if(scroll&&s?.laneScroll){focusCue(s);s.laneLive.hidden=true;s.laneLabel.classList.remove('mv-review');}}
  function visibleLaneRows(){
    return normalizeLaneRows(canvas.laneRows,canvas.laneOrder).map(row=>row.filter(i=>slots[i]?.id&&!slots[i].captionHidden&&!canvas.lanes[i]?.detached)).filter(row=>row.length);
  }
  let laneMosaicKey='';
  function safeLaneMosaicKey(){return JSON.stringify(visibleLaneRows());}
  function paintLaneMosaic(){
    laneMosaicKey=safeLaneMosaicKey();const rows=visibleLaneRows(),multi=rows.some(row=>row.length>1);
    anchorFeed.classList.toggle('mv-caption-mosaic',multi);
    for(const s of slots)if(s.captionLane){s.captionLane.style.gridColumn='';s.captionLane.style.gridRow='';}
    if(multi)rows.forEach((row,r)=>row.forEach((i,j)=>{const el=slots[i].captionLane;if(el){const from=Math.floor(24*j/row.length)+1,to=Math.floor(24*(j+1)/row.length)+1;el.style.gridColumn=from+' / '+to;el.style.gridRow=String(r+1);}}));
  }
  function insertLaneRows(rows,order,i,target,side){
    const next=normalizeLaneRows(rows,order).map(row=>row.filter(j=>j!==i)).filter(row=>row.length);
    const rowIndex=next.findIndex(row=>row.includes(target));
    if(rowIndex<0){next.push([i]);return next;}
    if(side==='left'||side==='right'){const row=next[rowIndex];row.splice(row.indexOf(target)+(side==='right'?1:0),0,i);}
    else next.splice(rowIndex+(side==='bottom'?1:0),0,[i]);
    return next;
  }
  function syncCaptionLanes(){
    if(!isWorkspace)return;
    for(const i of canvas.laneOrder){const s=slots[i];
      if(!s.captionLane)continue;
      const p=canvas.lanes[i]||{},detached=p.detached===true,el=s.captionLane;
      if(detached&&el.parentNode!==workspace)workspace.append(el);
      else if(!detached){const after=canvas.laneOrder.slice(canvas.laneOrder.indexOf(i)+1).map(j=>slots[j]).find(x=>x.captionLane?.parentNode===anchorFeed&&!canvas.lanes[slots.indexOf(x)]?.detached);if(el.parentNode!==anchorFeed)anchorFeed.insertBefore(el,after?.captionLane||null);}
      el.classList.toggle('mv-detached-lane',detached);el.hidden=!captionOpen||!s.id||!!s.captionHidden;

      s.laneGrip.textContent=s.videoTitle||'Text '+(i+1);
      if(!detached){for(const k of ['left','top','width','height','zIndex'])el.style[k]='';}
    }
    let cursor=anchorPlaceholder;for(const i of canvas.laneOrder){const el=slots[i]?.captionLane;if(el?.parentNode===anchorFeed){if(cursor.nextElementSibling!==el)anchorFeed.insertBefore(el,cursor.nextElementSibling);cursor=el;}}
    anchorFeed.dataset.count=String(slots.filter((s,i)=>s.id&&!s.captionHidden&&!canvas.lanes[i]?.detached).length);paintLaneMosaic();
  }
  function placeDetachedLanes(){
    if(!captionOpen)return;
    const v=window.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,W=v?.width||innerWidth,H=v?.height||innerHeight;
    for(const [i,s] of slots.entries()){
      if(!objectExists(i+LANE_BASE))continue;const p=canvas.lanes[i],el=s.captionLane;
      el.style.width=clamp(Number.isFinite(p.w)?p.w:300,140,W-8)+'px';el.style.height=clamp(Number.isFinite(p.h)?p.h:110,60,H-80)+'px';
      el.style.setProperty('--mv-lane-alpha',String(Number.isFinite(p.alpha)?p.alpha:canvas.alpha));
      const w=el.offsetWidth,h=el.offsetHeight,source=s.tile.getBoundingClientRect();
      positionObject(el,i+LANE_BASE,Number.isFinite(p.x)?x+p.x*Math.max(0,W-w):source.left,Number.isFinite(p.y)?y+p.y*Math.max(0,H-h):source.bottom+5);
    }
  }
  let laneDrag=null;
  // Copy only the visible transcript rows, keeping the original pane's exact
  // dimensions and scroll crop without cloning thousands of off-screen cues.
  function lanePreview(s,d){
    const original=s.captionLane,ghost=original.cloneNode(false),label=s.laneLabel.cloneNode(true),scroll=s.laneScroll.cloneNode(false),rows=node('div',{class:'mv-ghost-rows'});
    ghost.classList.remove('mv-object-selected');ghost.classList.add('mv-lane-ghost');ghost.hidden=false;ghost.setAttribute('aria-hidden','true');ghost.inert=true;
    ghost.style.width=d.w+'px';ghost.style.height=d.h+'px';
    const bg=getComputedStyle(original).backgroundColor;ghost.style.setProperty('--mv-drag-bg',bg==='rgba(0, 0, 0, 0)'?getComputedStyle(anchor).backgroundColor:bg);
    const r=s.laneScroll.getBoundingClientRect(),list=s.captionRows||[];let lo=0,hi=list.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(list[mid].el.getBoundingClientRect().bottom<=r.top)lo=mid+1;else hi=mid;}
    let first=null;
    for(let k=lo;k<list.length;k++){const el=list[k].el,b=el.getBoundingClientRect();if(b.top>=r.bottom)break;if(!first)first=b;rows.append(el.cloneNode(true));}
    if(!first&&!s.laneEmpty.hidden){first=s.laneEmpty.getBoundingClientRect();rows.append(s.laneEmpty.cloneNode(true));}
    rows.style.top=(first?first.top-r.top:0)+'px';scroll.append(rows);ghost.append(label,scroll);workspace.append(ghost);return ghost;
  }
  function laneDropPlan(i,x,y){
    const a=anchor.getBoundingClientRect(),pad=12;
    if(anchor.hidden||x<a.left-pad||x>a.right+pad||y<a.top-pad||y>a.bottom+pad)return null;
    const feed=anchorFeed.getBoundingClientRect();
    const candidates=visibleLaneRows().flat().filter(j=>j!==i).map(j=>({j,r:slots[j].captionLane.getBoundingClientRect()}));
    const distance=r=>Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));
    const hit=candidates.sort((a,b)=>distance(a.r)-distance(b.r))[0];
    let side='bottom',target=hit?.j,vertical=false,left=feed.left+3,top=feed.top+4,width=Math.max(12,feed.width-6),height=4;
    if(hit){const r=hit.r,ux=(x-r.left)/Math.max(1,r.width),uy=(y-r.top)/Math.max(1,r.height);
      if(y>=r.top-4&&y<=r.bottom+4&&(ux<.25||ux>.75)){side=ux<.25?'left':'right';vertical=true;left=side==='left'?r.left:r.right-3;top=r.top;width=4;height=r.height;}
      else{side=uy<.5?'top':'bottom';const row=visibleLaneRows().find(row=>row.includes(target))||[target];const boxes=row.filter(j=>j!==i).map(j=>slots[j].captionLane.getBoundingClientRect());top=(side==='top'?Math.min(...boxes.map(b=>b.top)):Math.max(...boxes.map(b=>b.bottom)))-2;}
    }
    return {target,side,vertical,left:clamp(left,a.left+3,a.right-5),top:clamp(top,a.top+4,a.bottom-5),width:Math.min(width,a.right-left),height:Math.min(height,a.bottom-top)};
  }
  function updateLaneDrop(d,x,y){
    d.plan=laneDropPlan(d.i,x,y);anchor.classList.toggle('mv-drop-target',!!d.plan);d.marker.hidden=!d.plan;
    if(d.plan){clearMagnet(d);d.marker.classList.toggle('mv-insertion-vertical',d.plan.vertical);Object.assign(d.marker.style,{left:d.plan.left+'px',width:d.plan.width+'px',top:d.plan.top+'px',height:d.plan.height+'px'});}
  }
  function numberedTap(s,i,d,e){
    if(!d.numbered){s.laneTap=null;focusCaption(i,true);return;}
    const now=performance.now(),last=s.laneTap;
    const double=last&&last.token===s.token&&last.id===s.id&&now-last.at<=350&&Math.hypot(last.x-e.clientX,last.y-e.clientY)<=28;
    if(double){s.laneTap=null;if(!testActive&&s.play&&!s.play.disabled){s.play.click();trace('caption.number-toggle',{slot:i+1,token:s.token});}else note('Video controls not ready');}
    else{s.laneTap={at:now,x:e.clientX,y:e.clientY,token:s.token,id:s.id};focusCaption(i,true);}
  }
  function bindLaneDrag(s,i){
    const label=s.laneLabel,lane=s.captionLane;
    label.addEventListener('pointerdown',e=>{
      if(testActive||canvasDrag||laneDrag||slots.some(s=>s.dragging)||!e.isPrimary||e.button!==0||e.target.closest('.mv-lane-live,.mv-lane-hide,.mv-lane-transport'))return;
      const r=lane.getBoundingClientRect(),numbered=e.target.closest('button')===s.laneSelect;laneDrag={i,id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,w:r.width,h:r.height,moved:false,numbered};if(!numbered)s.laneTap=null;try{label.setPointerCapture(e.pointerId);}catch{laneDrag=null;}
    });
    label.addEventListener('pointermove',e=>{
      const d=laneDrag;if(d?.i!==i||d.id!==e.pointerId)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(!d.moved&&Math.hypot(dx,dy)<7)return;
      if(!d.moved){d.moved=true;s.laneTap=null;d.ghost=lanePreview(s,d);d.marker=node('div',{class:'mv-insertion-marker','aria-hidden':'true'});d.marker.hidden=true;workspace.append(d.marker);lane.classList.add('mv-lane-drag-source');workspace.classList.add('mv-manipulating');}
      e.preventDefault();e.stopPropagation();d.leftNow=d.left+dx;d.topNow=d.top+dy;d.ghost.style.left=d.leftNow+'px';d.ghost.style.top=d.topNow+'px';
      updateLaneDrop(d,e.clientX,e.clientY);if(!d.plan){const p=magneticObjectPlan(i+LANE_BASE,d.leftNow,d.topNow,d.w,d.h);showMagnet(d,p);d.ghost.style.left=(p?.x??d.leftNow)+'px';d.ghost.style.top=(p?.y??d.topNow)+'px';}
    });
    const finish=e=>{
      const d=laneDrag;if(d?.i!==i||d.id!==e.pointerId)return;if(d.moved&&e.type==='pointerup'){d.leftNow=d.left+e.clientX-d.x;d.topNow=d.top+e.clientY-d.y;d.plan=laneDropPlan(i,e.clientX,e.clientY);if(!d.plan){const p=magneticObjectPlan(i+LANE_BASE,d.leftNow,d.topNow,d.w,d.h);if(p){d.leftNow=p.x;d.topNow=p.y;}}}clearMagnet(d);laneDrag=null;d.ghost?.remove();d.marker?.remove();lane.classList.remove('mv-lane-drag-source');workspace.classList.remove('mv-manipulating');anchor.classList.remove('mv-drop-target');
      if(!d.moved){if(e.type==='pointerup'&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<7){s.laneSuppressClick=performance.now()+400;numberedTap(s,i,d,e);}else s.laneTap=null;return;}s.laneSuppressClick=performance.now()+400;if(e.type!=='pointerup')return;
      markCustom();const p=canvas.lanes[i]||{};
      if(d.plan){
        canvas.lanes[i]={...p,detached:false};canvas.laneRows=insertLaneRows(canvas.laneRows,canvas.laneOrder,i,d.plan.target,d.plan.side);canvas.laneOrder=canvas.laneRows.flat();syncCaptionLanes();if(textOverlay())selectObject(-1);else if(selectedObject===i+LANE_BASE)deselectObject();
      }else{
        canvas.lanes[i]={...p,detached:true,w:Math.max(180,d.w),h:Math.max(90,d.h)};syncCaptionLanes();placeDetachedLanes();positionObject(lane,i+LANE_BASE,d.leftNow,d.topNow);storeObjectPosition(lane,i+LANE_BASE);selectObject(i+LANE_BASE);
      }
      saveCanvas();applyCanvas();trace('caption.lane-drop',{slot:i+1,detached:canvas.lanes[i].detached,order:canvas.laneOrder,rows:canvas.laneRows});
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'])label.addEventListener(type,finish);
    label.addEventListener('click',e=>{if(!e.target.closest('.mv-lane-transport')&&performance.now()<(s.laneSuppressClick||0)){e.preventDefault();e.stopImmediatePropagation();}},true);
  }
  function setCaptionHidden(s,i,hidden){
    if(!s.id||testActive)return;
    s.captionHidden=!!hidden;s.paragraphObservation=null;s.laneLabel?.classList.remove('mv-paragraph-arrival');rememberPreference(s.id,{captionHidden:s.captionHidden});
    if(hidden&&captionFocus===i)captionFocus=-1;
    if(hidden&&selectedObject===i+LANE_BASE)deselectObject();
    if(hidden)stopCaptions(s);else{s.laneFollow=true;requestCaptions(s);}
    syncCaptionLanes();renderAnchor();paintObjectSelection();queueCanvas();
    if(!hidden){if(canvas.lanes[i]?.detached)selectObject(i+LANE_BASE);else if(textOverlay())selectObject(-1);focusCaption(i,true);}
    trace('caption.visibility',{slot:i+1,hidden:s.captionHidden});
  }
  function createCaptionLane(s,i){
    const lane=node('section',{class:'mv-caption-lane','aria-label':'Video '+(i+1)+' transcript'});colorStream(lane,i);lane.hidden=true;
    const label=node('div',{class:'mv-lane-label'}),select=node('button',{type:'button','aria-label':'Focus transcript '+(i+1)},String(i+1));
    select.onclick=()=>{s.laneTap=null;focusCaption(i,true);};select.style.touchAction='none';label.append(select);
    const transport=btn('','Playback state unknown',()=>{s.laneTap=null;if(!testActive&&s.play&&!s.play.disabled)s.play.click();},'waiting');
    transport.classList.add('mv-lane-transport');transport.disabled=true;transport.addEventListener('pointerdown',()=>{s.laneTap=null;});s.laneTransport=transport;label.append(transport);
    const scroll=node('div',{class:'mv-lane-scroll',tabindex:'0','aria-label':'Scroll video '+(i+1)+' captions'});
    const empty=node('div',{class:'mv-cue-placeholder'},'Waiting for captions…'),next=node('div',{class:'mv-cue mv-next'});next.hidden=true;scroll.append(empty,next);
    const live=node('button',{type:'button',class:'mv-lane-live',title:'Return to current caption','aria-label':'Return video '+(i+1)+' captions to live'},'Live');live.hidden=true;
    s.captionLane=lane;s.laneScroll=scroll;s.laneEmpty=empty;s.laneNext=next;s.laneLive=live;s.laneSelect=select;s.captionRows=[];s.laneFollow=true;
    scroll.addEventListener('scroll',()=>{if(Math.abs(scroll.scrollTop-(s.laneProgrammaticTop??-100))<2)return;s.laneFollow=false;live.hidden=false;label.classList.add('mv-review');},{passive:true});
    live.onclick=()=>{s.laneFollow=true;focusCue(s);live.hidden=true;label.classList.remove('mv-review');};
    const grip=node('span',{class:'mv-lane-grip',title:'Drag caption'},'Text '+(i+1));s.laneGrip=grip;label.title='Drag the numbered handle to detach, reorder or reattach';
    const hide=btn('−','Hide transcript '+(i+1),()=>setCaptionHidden(s,i,true));hide.classList.add('mv-lane-hide');label.append(grip,live,hide);s.laneLabel=label;label.addEventListener('animationend',e=>{if(e.animationName==='mv-paragraph-arrival'&&e.target===label)label.classList.remove('mv-paragraph-arrival');});lane.append(label,scroll);anchorFeed.append(lane);bindLaneDrag(s,i);addObjectHandles(lane,i+LANE_BASE);lane.addEventListener('pointerdown',()=>{if(objectExists(i+LANE_BASE))selectObject(i+LANE_BASE);},true);
    s.laneObjectButton=node('button',{type:'button',class:'mv-caption-object','aria-label':'Select caption '+(i+1)},'T'+(i+1));colorStream(s.laneObjectButton,i);s.laneObjectButton.hidden=true;s.laneObjectButton.onclick=()=>s.captionHidden?setCaptionHidden(s,i,false):selectObject(i+LANE_BASE);objectList.append(s.laneObjectButton);
  }
  function stopCaptions(s){if(s.frame?.contentWindow&&s.id)try{s.frame.contentWindow.postMessage({channel:FRAME_CHANNEL,version:VERSION,id:s.id,kind:'caption.stop'},'https://www.youtube.com');}catch{}clearTimeout(s.captionDeadline);s.captionRequest=null;}
  function requestCaptions(s,force=false){
    if(!captionOpen||s.captionHidden||!s.id||!s.frame?.contentWindow)return;
    if(!force&&s.captionRequest)return;
    if(!force&&['full','partial','live'].includes(s.captionState)){if(s.captionState!=='full')try{s.frame.contentWindow.postMessage({channel:FRAME_CHANNEL,version:VERSION,id:s.id,kind:'caption.observe',request:++captionSerial},'https://www.youtube.com');}catch{}return;}
    clearTimeout(s.captionDeadline);const request=++captionSerial;s.captionRequest=request;s.captionState='loading';s.captionAttempts=[];s.liveCue=null;s.liveHistory=[];
    try{s.frame.contentWindow.postMessage({channel:FRAME_CHANNEL,version:VERSION,id:s.id,kind:'caption.request',request},'https://www.youtube.com');}
    catch{s.captionState='unavailable';s.captionRequest=null;return;}
    s.captionDeadline=setTimeout(()=>{if(s.captionRequest!==request)return;s.captionRequest=null;s.captionState=s.frameEvidence?'live':'unavailable';trace('caption.timeout',{slot:slots.indexOf(s)+1,token:s.token});renderAnchor();},55000);
    trace('caption.request',{slot:slots.indexOf(s)+1,token:s.token,request});
  }
  function captionView(s){
    const time=call(s,'getCurrentTime'),cues=s.cues||[];if(!Number.isFinite(time))return {past:'',now:'',next:'',info:'Player not ready'};
    if(cues.length){
      const n=cueIndex(cues,time),cue=cues[n],next=cues[n+1];
      const active=cue&&time<=cue.t+(cue.d??Math.min(12,Math.max(2,(next?.t??cue.t+5)-cue.t)));
      if(active||next||s.captionState==='full')return {past:active?cues[n-1]?.text||'':cue?.text||'',now:active?cue.text:'',cue:active?cue:null,time,next:next?.text||'',info:(s.captionState==='partial'?'Partial transcript':'Transcript')+' · '+clock(time)+(s.captionLanguage?' · '+s.captionLanguage:'')};
    }
    const live=s.liveCue&&Math.abs(time-s.liveCue.t)<8?s.liveCue:null;
    const previous=(s.liveHistory||[]).filter(x=>x.t<=time&&time-x.t<30&&x.text!==live?.text).at(-1);
    return {past:previous?.text||'',now:live?.text||'',cue:live,time,next:'',info:s.captionState==='loading'?'Loading transcript · live captions when available':s.captionState==='unavailable'?'Frame unavailable — retry':s.captionState==='live'?'Live captions only · enable CC on video if needed':s.captionState==='partial'?'Outside loaded transcript · live captions when available':'Between captions · '+clock(time)};
  }
  function focusCue(s,row=s.captionActive){
    if(!row&&s.captionRows?.length){const t=call(s,'getCurrentTime');if(Number.isFinite(t)){let lo=0,hi=s.captionRows.length;while(lo<hi){const mid=(lo+hi)>>1;if(s.captionRows[mid].t<=t)lo=mid+1;else hi=mid;}row=s.captionRows[Math.max(0,lo-1)];}}
    if(!row||!s.laneScroll)return;const scroll=s.laneScroll,r=row.el.getBoundingClientRect(),p=scroll.getBoundingClientRect();
    const wanted=scroll.scrollTop+r.top-p.top-Math.max(0,(scroll.clientHeight-r.height)/2);scroll.scrollTop=Math.max(0,wanted);s.laneProgrammaticTop=scroll.scrollTop;if(row.cursorEl)keepCaptionCursorVisible(s,row);
  }
  function cursorPart(row,time){
    if(!row||!Number.isFinite(time))return -1;
    const index=cueIndex(row.members,time);
    return index<0?-1:(row.cueParts[index]??index);
  }
  function paintCaptionCursor(row,time){
    if(!row)return false;const part=cursorPart(row,time),old=row.cursor;
    if(part===old&&row.cursorEl===row.partEls[part])return false;
    row.cursorEl?.classList.remove('mv-cue-cursor');row.cursor=part;row.cursorEl=row.partEls[part]||null;row.cursorEl?.classList.add('mv-cue-cursor');
    return true;
  }
  function renderCaptionParts(row,cue){
    row.text=cue.text;row.stamps=cue.stamps||[row.stamp];row.members=cue.members||[cue];row.cueParts=cue.cueParts||[0];
    row.parts=cue.parts||[{t:cue.t,text:cue.text}];row.cursorEl=null;row.cursor=-1;
    const body=row.el.querySelector('.mv-cue-text');row.partEls=row.parts.map(part=>node('span',{class:'mv-cue-part','data-t':String(part.t),title:'Seek to '+clock(part.t)},part.text));body.replaceChildren(...row.partEls);
  }
  function keepCaptionCursorVisible(s,row){
    const el=row?.cursorEl;if(!el||!s.laneScroll)return;
    const scroll=s.laneScroll,r=el.getBoundingClientRect(),p=scroll.getBoundingClientRect();
    if(r.top>=p.top&&r.bottom<=p.bottom)return;
    // Do not recenter at every cue: only move if the current phrase is clipped.
    const delta=r.height>=scroll.clientHeight?r.top-p.top:r.top<p.top?r.top-p.top:r.bottom-p.bottom;
    scroll.scrollTop+=delta;s.laneProgrammaticTop=scroll.scrollTop;
  }
  function addCaptionRow(s,i,cue){
    if(!cue?.text)return null;const stamp=cue.t+'|'+cue.text,map=s.captionRowMap??=new Map();if(map.has(stamp))return map.get(stamp);
    const el=node('div',{class:'mv-cue',role:'button',tabindex:'0',title:'Seek to '+clock(cue.t),'aria-label':'Seek video '+(i+1)+' to '+clock(cue.t)});
    el.append(node('span',{class:'mv-cue-label'},clock(cue.t)),node('span',{class:'mv-cue-text'}));
    const token=s.token,id=s.id,row={el,stamp,t:cue.t,liveOnly:!!cue.liveOnly};renderCaptionParts(row,cue);
    const jump=(time=row.t)=>{if(testActive||s.token!==token||s.id!==id)return;const duration=call(s,'getDuration');if(!seekable(s,call(s,'getPlayerState'),duration)){note('Video not ready to seek');return;}const wanted=clamp(time,0,duration);s.laneFollow=true;if(s.captionActive!==row){paintCaptionCursor(s.captionActive,NaN);s.captionActive?.el.classList.remove('mv-current');}s.captionActive=row;row.el.classList.add('mv-current');paintCaptionCursor(row,wanted);focusCue(s,row);s.captionJump={row,time:wanted};transportAction(s,'seek','seekTo',[wanted,true]);};
    el.onclick=e=>{const part=e.target.closest('.mv-cue-part');jump(part?Number(part.dataset.t):row.t);};el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();jump();}};
    let lo=0,hi=s.captionRows.length;while(lo<hi){const mid=(lo+hi)>>1;if(s.captionRows[mid].t<=cue.t)lo=mid+1;else hi=mid;}
    s.laneScroll.insertBefore(el,s.captionRows[lo]?.el||s.laneNext);s.captionRows.splice(lo,0,row);map.set(stamp,row);for(const key of row.stamps)map.set(key,row);return row;
  }
  let paragraphMeasureContext;
  const metricNumber=v=>Number.parseFloat(v)||0;
  function measureParagraphPane(s){
    const scroll=s.laneScroll,w=scroll.clientWidth,h=scroll.clientHeight;
    if(w<25||h<20||!scroll.getClientRects().length)return null;
    const cached=s.paragraphFit?.measurement;
    if(cached&&cached.w===w&&cached.h===h)return cached;
    // Use a real styled active row, independent of the current caption's
    // content. The probe has no layout footprint and is removed immediately.
    const probe=node('div',{class:'mv-cue mv-current'}),label=node('span',{class:'mv-cue-label'},'0:00:00'),body=node('span',{class:'mv-cue-text'},'The quick brown fox jumps over the lazy dog. A readable paragraph contains spaces and punctuation.');
    probe.style.cssText='position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;';probe.setAttribute('aria-hidden','true');probe.append(label,body);scroll.append(probe);
    let result;
    try{
      const sc=getComputedStyle(scroll),rc=getComputedStyle(probe),tc=getComputedStyle(body);
      const xInset=metricNumber(sc.paddingLeft)+metricNumber(sc.paddingRight)+metricNumber(rc.paddingLeft)+metricNumber(rc.paddingRight)+metricNumber(rc.borderLeftWidth)+metricNumber(rc.borderRightWidth)+metricNumber(rc.columnGap)+label.getBoundingClientRect().width;
      const yInset=metricNumber(sc.paddingTop)+metricNumber(sc.paddingBottom)+metricNumber(rc.paddingTop)+metricNumber(rc.paddingBottom)+metricNumber(rc.borderTopWidth)+metricNumber(rc.borderBottomWidth);
      const fontSize=metricNumber(tc.fontSize)||14,line=metricNumber(tc.lineHeight)||fontSize*1.3;
      let glyph=fontSize*.52;
      try{paragraphMeasureContext??=document.createElement('canvas').getContext('2d');if(paragraphMeasureContext){paragraphMeasureContext.font=[tc.fontStyle||'normal',tc.fontWeight||'600',tc.fontSize||'14px',tc.fontFamily||'system-ui'].join(' ');glyph=paragraphMeasureContext.measureText(body.textContent).width/body.textContent.length+metricNumber(tc.letterSpacing);}}catch{}
      const usableWidth=Math.max(1,w-xInset),usableHeight=Math.max(1,h-yInset);
      result={w,h,usableWidth:Math.round(usableWidth),usableHeight:Math.round(usableHeight),glyph:Math.round(glyph*100)/100,line:Math.round(line*100)/100,...paragraphCapacity(usableWidth,usableHeight,glyph,line)};
    }finally{probe.remove();}
    return result;
  }
  function laneParagraphLimit(s,now){
    if(paragraphMode!=='auto')return paragraphLimit(paragraphMode);
    const previous=s.paragraphFit?.limit;
    if(canvasDrag||laneDrag||testActive||s.pending?.method==='seekTo')return previous??s.captionSize??600;
    const measurement=measureParagraphPane(s);
    if(!measurement)return previous??s.captionSize??600;
    const candidate=stableParagraphBucket(measurement,previous);
    if(!previous||candidate===previous){s.paragraphFit={limit:candidate,measurement};s.paragraphCandidate=null;return candidate;}
    // Require the new bucket to remain stable across playback render ticks.
    // The old bucket remains in force while a resize or mosaic is settling.
    if(s.paragraphCandidate?.limit!==candidate)s.paragraphCandidate={limit:candidate,at:now};
    if(now-s.paragraphCandidate.at>=400){s.paragraphFit={limit:candidate,measurement};s.paragraphCandidate=null;return candidate;}
    s.paragraphFit={limit:previous,measurement};return previous;
  }
  function addLiveCaption(s,i,cue){
    const stamp=cue.t+'|'+cue.text;if(s.captionRowMap?.has(stamp))return false;
    const tail=s.captionRows.at(-1);
    if(tail?.liveOnly&&cue.t>=tail.members.at(-1).t){
      const groups=readableCues([...tail.members,cue],s.captionSize??600);
      if(groups.length===1){
        const g=groups[0];renderCaptionParts(tail,g);
        for(const key of g.stamps)s.captionRowMap.set(key,tail);
        return true;
      }
    }
    addCaptionRow(s,i,{...cue,liveOnly:true});return true;
  }
  // Reflowing chunks must preserve a reader's semantic location, not the
  // obsolete scrollTop from a different number of paragraphs.
  function captionReviewAnchor(s){
    const scroll=s.laneScroll,top=scroll.getBoundingClientRect().top,rows=s.captionRows||[];let lo=0,hi=rows.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].el.getBoundingClientRect().bottom<=top)lo=mid+1;else hi=mid;}
    const row=rows[lo];if(!row)return null;
    const part=Math.max(0,row.partEls.findIndex(el=>el.getBoundingClientRect().bottom>top)),index=Math.max(0,row.cueParts.indexOf(part)),el=row.partEls[part]||row.el;
    return {stamp:row.stamps[index],offset:el.getBoundingClientRect().top-top};
  }
  function restoreCaptionReview(s,anchor){
    const row=anchor&&s.captionRowMap.get(anchor.stamp);if(!row)return false;
    const part=row.cueParts[row.stamps.indexOf(anchor.stamp)]??0,el=row.partEls[part]||row.el,scroll=s.laneScroll;
    scroll.scrollTop+=el.getBoundingClientRect().top-scroll.getBoundingClientRect().top-anchor.offset;s.laneProgrammaticTop=scroll.scrollTop;return true;
  }
  // Distinguish a natural forward paragraph transition from a changed
  // cursor, reflow, seek, initialization, or return from a suspended tab.
  function paragraphArrival(previous,current){
    if(!current.eligible||!Number.isFinite(current.time))return {pulse:false,next:null};
    const elapsed=previous?(current.at-previous.at)/1000:Infinity,delta=previous?current.time-previous.time:Infinity;
    const continuous=previous&&elapsed>=0&&elapsed<=1.5&&delta>=0&&delta<=elapsed*Math.max(.25,current.rate||1)+.85;
    const pulse=!!(continuous&&current.row&&previous.row&&current.row!==previous.row&&current.row.t>previous.row.t&&delta>0);
    return {pulse,next:{at:current.at,time:current.time,row:current.row||(continuous?previous.row:null)}};
  }
  function observeParagraphArrival(s,i,row,time,now,regrouped){
    const last=s.lastDispatchedCommand,seekRecently=last?.method==='seekTo'&&now-last.ms<1000;
    const eligible=paragraphPulse&&!regrouped&&opened&&document.visibilityState==='visible'&&s.laneFollow&&!testActive&&!canvasDrag&&!laneDrag&&!s.dragging&&!s.pending&&!seekRecently&&s.lastReportedState===1;
    const rate=eligible&&s.paragraphObservation?.row&&row&&s.paragraphObservation.row!==row?call(s,'getPlaybackRate')||1:Number(s.speedControl?.value)||1;
    const result=paragraphArrival(s.paragraphObservation,{row,time,at:now,eligible,rate});
    s.paragraphObservation=result.next;
    if(!result.pulse)return;
    const label=s.laneLabel;label.classList.remove('mv-paragraph-arrival');void label.offsetWidth;label.classList.add('mv-paragraph-arrival');
    s.paragraphPulseCount=(s.paragraphPulseCount||0)+1;
    trace('caption.paragraph-arrival',{slot:i+1,paragraphTime:row.t,time,count:s.paragraphPulseCount});
  }
  function renderAnchor(){
    if(!captionOpen)return;
    const put=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
    if(captionFocus>=0&&!slots[captionFocus]?.id)captionFocus=-1;
    anchorAll.classList.toggle('mv-active',captionFocus<0);anchorAll.setAttribute('aria-pressed',String(captionFocus<0));
    const count=slots.filter(s=>s.id).length,hiddenCount=slots.filter(s=>s.id&&s.captionHidden).length,attached=slots.filter((s,i)=>s.id&&!s.captionHidden&&!canvas.lanes[i]?.detached).length;anchorFeed.dataset.count=String(attached);if(safeLaneMosaicKey()!==laneMosaicKey){paintLaneMosaic();queueCanvas();}anchorPlaceholder.hidden=attached>0;anchorPlaceholder.disabled=!hiddenCount;anchorPlaceholder.style.cursor=hiddenCount?'pointer':'default';put(anchorPlaceholder,hiddenCount?'Show hidden transcripts ('+hiddenCount+')':count?'No attached transcripts':'Add a video to see its captions.');
    workspace.classList.toggle('mv-dense-text',!canvas.enabled&&!canvas.float&&count>=3&&expanded<0);
    const now=performance.now();
    for(const [i,s] of slots.entries()){
      if(!s.anchorTab||!s.captionLane)continue;
      s.anchorTab.hidden=!s.id;s.captionLane.hidden=!s.id||!!s.captionHidden;
      const focused=captionFocus===i;
      s.anchorTab.classList.toggle('mv-selected',focused);s.captionLane.classList.toggle('mv-selected',focused);
      s.anchorSelect.setAttribute('aria-pressed',String(focused));s.laneSelect.setAttribute('aria-pressed',String(focused));
      put(s.anchorTitle,String(i+1));s.anchorTab.dataset.state=s.captionState||'';
      const title=(s.videoTitle||'Video '+(i+1));s.anchorSelect.title=title+' — '+(s.captionState||'waiting');s.anchorSelect.setAttribute('aria-label','Focus transcript '+(i+1)+': '+title);s.laneSelect.title='Tap to find current caption · double-tap to play/pause · drag to move · '+title;s.laneSelect.setAttribute('aria-label',s.laneSelect.title);
      if(!s.id||s.captionHidden)continue;
      const view=captionView(s),scroll=s.laneScroll;
      put(s.anchorPreview,s.captionState==='loading'?'Loading…':s.captionState==='live'?'Live CC':s.captionState==='unavailable'?'Unavailable':s.captionState==='partial'?'Partial transcript':s.captionState==='full'?'Transcript · '+clock(view.time):'Waiting for captions');
      const follow=s.laneFollow,oldTop=scroll.scrollTop;
      const paragraphSize=laneParagraphLimit(s,now);s.laneSelect.title+=' · ¶ '+paragraphSize+(paragraphMode==='auto'?' (Auto)':'');
      let changed=false;const sizeChanged=s.captionSize!==paragraphSize,review=sizeChanged&&!follow?captionReviewAnchor(s):null,regrouped=s.captionSource!==s.cues||sizeChanged;
      if(regrouped){const source=s.cues||[],extra=s.captionExtra||[];for(const row of s.captionRows)row.el.remove();s.captionRows=[];s.captionRowMap=new Map();s.captionActive=null;s.captionSize=paragraphSize;s.captionSource=s.cues;const lo=source[0]?.t??Infinity,hi=source.at(-1)?.t??-Infinity;const groups=readableCues(source,paragraphSize);s.captionGrouping={...captionChunkStats(groups),limit:paragraphSize};for(const cue of groups)addCaptionRow(s,i,cue);for(const cue of [...extra].sort((a,b)=>a.t-b.t))if(cue.t<lo||cue.t>hi)addLiveCaption(s,i,cue);trace('caption.grouping',{slot:i+1,rawCues:source.length,mode:paragraphMode,fit:s.paragraphFit?.measurement||null,...s.captionGrouping});changed=true;}
      if(s.captionState!=='full'&&view.cue&&view.now&&addLiveCaption(s,i,view.cue)){(s.captionExtra??=[]).push(view.cue);changed=true;}
      const stamp=view.cue&&view.now?view.cue.t+'|'+view.now:null;
      const target=s.pending?.method==='seekTo'?s.pending.args[0]:null;
      if(!Number.isFinite(target))s.captionJump=null;const jump=s.captionJump,requested=Number.isFinite(target)&&jump&&Math.abs(jump.time-target)<.5&&s.captionRows.includes(jump.row);
      let active=requested?jump.row:stamp?s.captionRowMap?.get(stamp):null;
      if(!active&&Number.isFinite(view.time)&&s.cues?.length){const n=cueIndex(s.cues,view.time),prev=s.cues[n],next=s.cues[n+1];if(prev&&next){const a=s.captionRowMap?.get(prev.t+'|'+prev.text),b=s.captionRowMap?.get(next.t+'|'+next.text);if(a&&a===b)active=a;}}
      const rowChanged=active!==s.captionActive;if(rowChanged){paintCaptionCursor(s.captionActive,NaN);s.captionActive?.el.classList.remove('mv-current');s.captionActive=active||null;active?.el.classList.add('mv-current');}
      const cursorChanged=paintCaptionCursor(active,requested?target:view.time);
      observeParagraphArrival(s,i,active,view.time,now,regrouped);
      s.captionStamp=stamp;s.laneEmpty.hidden=s.captionRows.length>0;put(s.laneEmpty,view.info||'Waiting for captions…');s.laneNext.hidden=true;
      if(follow&&active){if(rowChanged)focusCue(s,active);else if(cursorChanged||changed)keepCaptionCursorVisible(s,active);}else if(changed&&!follow&&!restoreCaptionReview(s,review)){scroll.scrollTop=oldTop;s.laneProgrammaticTop=scroll.scrollTop;}
      s.laneLive.hidden=s.laneFollow;s.laneLabel.classList.toggle('mv-review',!s.laneFollow);
    }
    paragraphPicker.title=paragraphMode==='auto'?'Auto · '+slots.map((s,i)=>s.id&&!s.captionHidden&&s.captionSize?String(i+1)+': ¶ '+s.captionSize:null).filter(Boolean).join(' · '):'Manual · ¶ '+paragraphMode+' for all transcripts';
    anchorRefresh.disabled=captionFocus<0?!slots.some(s=>s.id&&!s.captionRequest):!slots[captionFocus]?.id||!!slots[captionFocus].captionRequest;
    anchorRefresh.title=captionFocus<0?'Refresh captions for all videos':'Refresh selected transcript';
  }
  function toggleAnchor(){
    closePopovers();closeOptions();captionOpen=!captionOpen;for(const s of slots){s.paragraphObservation=null;s.laneLabel?.classList.remove('mv-paragraph-arrival');}anchor.hidden=!captionOpen;if(!captionOpen)workspace.classList.remove('mv-dense-text');applyCanvas();$('captions').classList.toggle('mv-active',captionOpen);$('captions').setAttribute('aria-pressed',String(captionOpen));
    try{localStorage.setItem(KEY+'.text-open',captionOpen?'yes':'no');}catch{}
    if(captionOpen){slots.forEach(s=>requestCaptions(s));renderAnchor();queueCanvas();}
    else slots.forEach(s=>stopCaptions(s));
  }
  if(isWorkspace){$('captions').onclick=toggleAnchor;anchorAll.onclick=()=>focusCaption(-1);anchorRefresh.onclick=()=>{const targets=captionFocus<0?slots.filter(s=>s.id&&!s.captionRequest):[slots[captionFocus]];for(const s of targets){if(s?.id&&!s.captionRequest){requestCaptions(s,true);}}renderAnchor();};}

  function validOperation(op){return op.target.ready&&op.target.token===op.token&&op.target.id===op.videoId;}
  function waitObserved(test,done,limit=1800){const start=performance.now();function check(){let ok=false;try{ok=!!test();}catch{}if(ok||performance.now()-start>=limit){done(ok);return;}setTimeout(check,100);}check();}
  function finishAudio(op,outcome){if(audioOperation!==op)return;audioOperation=null;if(outcome==='confirmed'&&!testActive)rememberPreference(op.videoId,{muted:op.muted});op.target.lastAudioOutcome={number:op.number,outcome};trace('audio.result',{operation:op.number,slot:slots.indexOf(op.target)+1,outcome,before:op.before,after:sample(),session:sessionInfo()});refreshControls();if(outcome!=='confirmed'&&outcome!=='cancelled')note('Audio change not confirmed — see Report');}
  function audio(i){
    const target=slots[i];if(!target.ready||mediaBusy())return;
    const actual=call(target,'isMuted');if(typeof actual!=='boolean'){note('Audio state unavailable — use native controls');return;}
    const op={number:++operationSequence,target,token:target.token,videoId:target.id,before:sample(),muted:!actual};audioOperation=op;
    trace('audio.intent',{operation:op.number,slot:i+1,muted:op.muted,singleAudio,before:op.before,session:sessionInfo()});refreshControls();
    function apply(){if(audioOperation!==op||!validOperation(op)){finishAudio(op,'cancelled');return;}call(target,op.muted?'mute':'unMute');waitObserved(()=>!validOperation(op)||call(target,'isMuted')===op.muted,ok=>finishAudio(op,validOperation(op)?ok?'confirmed':'timeout':'cancelled'));}
    // Mute previous sources and wait for observed acknowledgements BEFORE unmute.
    // A dispatched postMessage is not an acknowledgement. Do not replay media.
    if(!op.muted&&singleAudio){
      const others=activeStreams().filter(x=>x!==target&&call(x,'isMuted')!==true);
      if(others.length){others.forEach(x=>call(x,'mute'));waitObserved(()=>!validOperation(op)||activeStreams().filter(x=>x!==target).every(x=>call(x,'isMuted')===true),ok=>{if(ok)apply();else finishAudio(op,'mute-handoff-timeout');});return;}
    }
    apply();
  }
  function reconcileAudioPolicy(reason='observed state'){
    if(!isWorkspace||!singleAudio||mediaBusy()||testActive)return;
    const audible=activeStreams().filter(s=>call(s,'isMuted')===false);
    if(audible.length<=1)return;
    const keep=audible[0],mute=audible.slice(1),run={keep,targets:mute.map(s=>({s,token:s.token,id:s.id})),reason};
    policyReconcile=run;refreshControls();run.targets.forEach(({s})=>call(s,'mute'));
    waitObserved(()=>policyReconcile!==run||run.targets.every(({s,token,id})=>s.token!==token||s.id!==id||call(s,'isMuted')===true),ok=>{
      if(policyReconcile!==run)return;policyReconcile=null;
      const remaining=activeStreams().filter(s=>call(s,'isMuted')===false);
      trace('audio.policy-reconcile',{reason,keep:{slot:slots.indexOf(keep)+1,id:keep.id},muted:mute.map(s=>({slot:slots.indexOf(s)+1,id:s.id})),confirmed:ok,remaining:remaining.map(s=>slots.indexOf(s)+1)});
      if(!ok||remaining.length>1)note('One-at-a-time audio could not be fully enforced — see Report');
      refreshControls();
    },2500);
  }
  function clock(t){if(!Number.isFinite(t))return '–:––';t=Math.max(0,Math.floor(t));const h=Math.floor(t/3600),m=Math.floor(t/60)%60,ss=String(t%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+ss:m+':'+ss;}
  function seekable(s,state,duration){return s.ready&&[1,2,3].includes(state)&&Number.isFinite(duration)&&duration>0&&!testActive&&!mediaBusy();}
  function paintSeek(s,t,duration){const val=Number.isFinite(t)&&Number.isFinite(duration)&&duration>0?Math.max(0,Math.min(duration,t)):0;const p=duration>0?100*val/duration:0;s.fill.style.width=p+'%';s.knob.style.left=p+'%';s.seek.setAttribute('aria-valuemax',String(Number.isFinite(duration)?duration:0));s.seek.setAttribute('aria-valuenow',String(Math.round(val)));s.seek.setAttribute('aria-valuetext',clock(val));s.clock.textContent=clock(t)+' / '+clock(duration);}
  function captionTransportState(state,ready){
    if(!ready||typeof state!=='number')return {name:'unknown',icon:'waiting',title:'Playback state unknown'};
    if(state===1)return {name:'playing',icon:'pause',title:'Playing · tap to pause'};
    if(state===3)return {name:'buffering',icon:'buffering',title:'Buffering · tap to pause'};
    if(state===2)return {name:'paused',icon:'play',title:'Paused · tap to resume'};
    if(state===0)return {name:'ended',icon:'play',title:'Ended · tap to replay'};
    return {name:'ready',icon:'play',title:'Not playing · tap to play'};
  }
  function renderCaptionTransport(s,state){
    const b=s.laneTransport;if(!b)return;
    const info=captionTransportState(state,s.ready);
    if(b.dataset.state!==info.name){b.dataset.state=info.name;setIcon(b,info.icon);b.title=info.title;b.setAttribute('aria-label',info.title);}
    b.disabled=!!testActive||!s.play||s.play.disabled;
  }
  function renderTransport(s){if(!s.transport)return;const state=call(s,'getPlayerState'),duration=call(s,'getDuration'),time=call(s,'getCurrentTime'),playing=state===1||state===3;
    s.play.disabled=!s.ready||typeof state!=='number'||!!testActive||mediaBusy();s.seek.setAttribute('aria-disabled',String(!s.dragging&&!seekable(s,state,duration)));s.seek.tabIndex=seekable(s,state,duration)?0:-1;
    const mode=playing?'pause':'play';if(mode!==s.transportMode){s.transportMode=mode;setIcon(s.play,mode);s.play.title=playing?'Pause this video':'Play this video';s.play.setAttribute('aria-label',s.play.title);}
    renderCaptionTransport(s,state);s.play.classList.toggle('mv-pending',!!s.pending);s.seek.classList.toggle('mv-pending',s.pending?.kind==='seek');
    const preview=s.dragging?s.preview:s.pending?.kind==='seek'?s.pending.args[0]:time;paintSeek(s,preview,duration);
  }
  function finishTransport(s,op,outcome){if(s.pending!==op)return;op.outcome=outcome;s.pending=null;if(outcome==='confirmed'&&op.method==='playVideo')s.startupMuted=false;s.lastTransportOutcome={number:op.number,outcome};if(outcome==='confirmed'&&op.method==='seekTo')rememberWatched(true);if(handoffOperation===op)handoffOperation=null;trace('transport.result',{operation:op.number,slot:slots.indexOf(s)+1,kind:op.kind,outcome,before:op.before,after:sample(),session:sessionInfo()});refreshControls();if(outcome==='confirmed'&&op.method==='seekTo'&&op.keepMuted)note('End of video — audio remains muted');if(outcome!=='confirmed'&&outcome!=='cancelled')note(op.silentSeek&&call(s,'isMuted')===true?'Seek protection incomplete — video remains muted; use its speaker control or Report':outcome==='audio-restoration-unconfirmed'?'Resume or audio restoration not confirmed — see Report':outcome.startsWith('peer-interrupted')?'Browser interrupted another video — see Report':'Playback change not confirmed — use native controls or see Report');}
  function transportAction(s,kind,method,args=[],{silentSeek,scrub,wantAudio,recoveryAt=null,owner=null}={}){
    if(!s.ready||mediaBusy(owner))return null;
    const op={number:++operationSequence,target:s,token:s.token,videoId:s.id,kind,method,args,before:scrub?.before||sample(),started:performance.now(),startedSequence:sequence};s.pending=op;
    const initial=op.before.find(v=>v.slot===slots.indexOf(s)+1),slot=slots.indexOf(s)+1;
    trace('transport.intent',{operation:op.number,slot,token:s.token,kind,method,args,before:op.before,session:sessionInfo()});refreshControls();
    function dispatch(){
      if(!validOperation(op)||s.pending!==op){finishTransport(s,op,'cancelled');return;}
      if(handoffOperation===op&&!op.silentResume&&!op.silentSeek){handoffOperation=null;refreshControls();}
      op.dispatchedAt=performance.now();op.startTime=call(s,'getCurrentTime');if(kind==='loop')call(s,'seekTo',0,true);if(kind==='stall-recovery')call(s,'seekTo',recoveryAt,true);call(s,method,...args);
      waitObserved(()=>{
        if(!validOperation(op)||s.pending!==op)return true;
        const state=call(s,'getPlayerState'),t=call(s,'getCurrentTime');
        if(method==='playVideo'){if(state!==1||op.keepMuted&&call(s,'isMuted')!==true)return false;if(kind==='loop'&&(!Number.isFinite(t)||t>Math.min(5,Math.max(1,(initial?.duration||10)*.5))))return false;if(kind==='stall-recovery'&&(!Number.isFinite(t)||t<recoveryAt-2.5||t>recoveryAt+Math.max(6,(performance.now()-op.dispatchedAt)/1000*(initial?.speed||1)+2)))return false;if(!op.silentResume&&kind!=='stall-recovery')return true;if(!Number.isFinite(t))return false;if(!Number.isFinite(op.firstPlayingTime)||t<op.firstPlayingTime)op.firstPlayingTime=t;return t-op.firstPlayingTime>.15;}
        if(method==='pauseVideo')return state===2||state===0;
        if(method==='seekTo'){if(op.keepMuted&&call(s,'isMuted')!==true)return false;const d=call(s,'getDuration'),expected=Math.min(args[0],Number.isFinite(d)?d:args[0]);
          if(op.silentSeek){
            // Do not restore audio merely because the seek position changed.
            // Require two moving observations in the destination playing state.
            if(state!==1||!Number.isFinite(t)||Math.abs(t-expected)>=2.5){op.firstPlayingTime=null;return false;}
            if(!Number.isFinite(op.firstPlayingTime)||t<op.firstPlayingTime)op.firstPlayingTime=t;
            return performance.now()-op.dispatchedAt>=100&&t-op.firstPlayingTime>.15;
          }
          return performance.now()-op.dispatchedAt>=100&&Number.isFinite(t)&&Math.abs(t-expected)<2.5&&state!==3&&(initial?.state===2?state===2:initial?.state===1?state===1||state===0:[1,2,0].includes(state));}
        return false;
      },ok=>{if(!validOperation(op)||s.pending!==op){finishTransport(s,op,'cancelled');return;}if(!ok){finishTransport(s,op,'timeout');return;}if(!op.silentResume&&!op.silentSeek){finishTransport(s,op,'confirmed');return;}
        const current=sample(),strict=op.silentSeek||kind==='stall-recovery',lost=op.peers.filter(p=>!current.some(x=>x.slot===p.slot&&x.token===p.token&&(strict?x.state===1&&Number.isFinite(x.time)&&Number.isFinite(p.time)&&x.time-p.time>.15:[1,3].includes(x.state)))||strict&&(slots[p.slot-1].lastPauseSequence||0)>op.startedSequence);
        trace('transport.silent-admitted',{operation:op.number,streams:current,lostPeers:lost.map(x=>x.slot)});
        if(lost.length){finishTransport(s,op,'peer-interrupted-before-restore');return;}
        if((op.silentSeek||kind==='stall-recovery')&&call(s,'isMuted')!==true){finishTransport(s,op,'mute-state-lost-before-restore');return;}
        call(s,'unMute');waitObserved(()=>!validOperation(op)||s.pending!==op||call(s,'isMuted')===false,restored=>{
          if(!validOperation(op)||s.pending!==op)return;
          setTimeout(()=>{if(!validOperation(op)||s.pending!==op)return;const after=sample();const target=after.find(x=>x.slot===slot);const peerLost=op.peers.some(p=>!after.some(x=>x.slot===p.slot&&x.token===p.token&&[1,3].includes(x.state))||strict&&(slots[p.slot-1].lastPauseSequence||0)>op.startedSequence);const beforeRestore=current.find(x=>x.slot===slot);const targetAdvanced=Number.isFinite(target?.time)&&Number.isFinite(beforeRestore?.time)&&target.time-beforeRestore.time>.15;const peerProgress=op.peers.map(p=>{const a=current.find(x=>x.slot===p.slot&&x.token===p.token),b=after.find(x=>x.slot===p.slot&&x.token===p.token);return {slot:p.slot,before:a?.time??null,after:b?.time??null,state:b?.state??null,advanced:Number.isFinite(a?.time)&&Number.isFinite(b?.time)&&b.time-a.time>.15};});trace('transport.audio-restoration',{operation:op.number,restored,targetAdvanced,peerProgress,streams:after});const success=restored&&target?.muted===false&&target.state===1&&targetAdvanced&&!peerLost&&(!(op.silentSeek||kind==='stall-recovery')||peerProgress.every(p=>p.state===1&&p.advanced));finishTransport(s,op,success?'confirmed':peerLost?'peer-interrupted-on-restore':'audio-restoration-unconfirmed');},650);
        },1800);
      },kind==='stall-recovery'?12000:method==='seekTo'?6500:4500);
    }
    // Device v0.2.15: two protected seeks passed; direct audible seek
    // paused a peer. Keep the verified transaction unchanged. Only ordinary
    // running independent-audio seeks select it automatically. Explicit test
    // options preserve the direct negative control. End-of-video seeks cannot
    // satisfy the advancing-destination contract, so retain direct behavior.
    const concurrentAudibleSeek=kind==='seek'&&!singleAudio&&initial?.state===1&&initial?.muted===false&&initial.volume>0&&Number.isFinite(args[0])&&op.before.some(x=>x.slot!==slot&&x.ready&&x.state===1&&x.muted===false&&x.volume>0);
    const atEnd=Number.isFinite(initial?.duration)&&args[0]>=initial.duration-.5;
    const autoProtectSeek=concurrentAudibleSeek&&!atEnd;
    if(method==='seekTo'&&silentSeek===undefined&&concurrentAudibleSeek&&atEnd){
      // Same as the scrub-to-end path: an ended clock cannot confirm
      // safe audio restoration; do not unmute speculatively.
      handoffOperation=op;op.keepMuted=true;refreshControls();call(s,'mute');
      waitObserved(()=>!validOperation(op)||s.pending!==op||call(s,'isMuted')===true,ok=>ok?dispatch():finishTransport(s,op,'mute-handoff-timeout'));
      return op;
    }
    if(method==='seekTo'&&(silentSeek===true||(silentSeek===undefined&&autoProtectSeek))){
      op.peers=op.before.filter(x=>x.slot!==slot&&x.ready&&x.state===1);
      if(singleAudio||initial?.state!==1||initial?.muted!==false||!op.peers.some(x=>x.muted===false)){finishTransport(s,op,'silent-seek-precondition');return op;}
      op.silentSeek=true;handoffOperation=op;refreshControls();
      if(!scrub||call(s,'isMuted')!==true)call(s,'mute');trace('transport.admission-policy',{operation:op.number,silentSeek:true,scrub:!!scrub,mutedSlots:[slot],peers:op.peers.map(x=>x.slot)});
      waitObserved(()=>!validOperation(op)||s.pending!==op||call(s,'isMuted')===true,ok=>ok?dispatch():finishTransport(s,op,'mute-handoff-timeout'));return op;
    }
    // Explicit false means stay muted; undefined preserves the observed state
    // (used by the integration test and internal callers). Never promote a
    // policy-muted peer back to audible merely because it was audible earlier.
    if(method==='playVideo'){
      const actual=call(s,'isMuted'),audible=wantAudio===undefined?actual===false:wantAudio===true;
      if(wantAudio===undefined&&typeof actual!=='boolean'){
        finishTransport(s,op,'audio-state-unavailable');return op;
      }
      op.keepMuted=!audible;
      op.peers=kind==='stall-recovery'?recoveryPeers(op.before,slot):op.before.filter(x=>x.slot!==slot&&x.ready&&[1,3].includes(x.state));
      const others=audible&&singleAudio&&kind!=='stall-recovery'?activeStreams().filter(x=>x!==s&&call(x,'isMuted')!==true):[];
      op.silentResume=audible&&(kind==='stall-recovery'||op.peers.length>0||s.startupMuted||actual!==false);
      const muteTarget=op.silentResume||(!audible&&actual!==true);
      const toMute=[...others,...(muteTarget?[s]:[])];
      if(toMute.length){
        handoffOperation=op;refreshControls();toMute.forEach(x=>call(x,'mute'));
        trace('transport.admission-policy',{operation:op.number,silentResume:op.silentResume,stayMuted:op.keepMuted,mutedSlots:toMute.map(x=>slots.indexOf(x)+1),peers:op.peers.map(x=>x.slot)});
        waitObserved(()=>!validOperation(op)||s.pending!==op||toMute.every(x=>call(x,'isMuted')===true),ok=>ok?dispatch():finishTransport(s,op,'mute-handoff-timeout'));return op;
      }
    }
    dispatch();return op;
  }
  function recoveryPeers(before,slot){
    // A correlated stalled player is not a healthy-peer witness. It gets
    // its own sequential attempt rather than blocking every other recovery.
    return before.filter(x=>x.slot!==slot&&x.ready&&x.state===1&&!stallWatch.get(x.slot)?.reported&&!stallWatch.get(x.slot)?.clockReported);
  }
  function recoverStalled(){
    if(!opened||document.hidden||!navigator.onLine||testActive||mediaBusy()){note('Recovery unavailable while offline or another operation is active');return;}
    const targets=[...stallWatch.entries()].filter(([,x])=>x.reported).map(([i,x])=>({i,...x}));
    if(!targets.length){note('No confirmed stalled videos');return;}
    const run={targets,completed:[],started:performance.now()};recoveryRun=run;refreshControls();closePopovers();
    const finish=reason=>{if(recoveryRun!==run)return;recoveryRun=null;const e={at:new Date().toISOString(),ms:Math.round(performance.now()),reason,completed:run.completed,remaining:run.targets.map(x=>x.i)};rememberStall({...e,kind:'stall.recovery-summary'});trace('stall.recovery-summary',e);refreshControls();note('Recovery: '+reason+' · '+run.completed.length+' attempted · see Report');};
    const advance=()=>{
      if(recoveryRun!==run)return;
      if(!opened||document.hidden||!navigator.onLine||testActive||mediaBusy(run)){finish('interrupted');return;}
      const item=run.targets.shift();if(!item){finish('finished');return;}
      const s=slots[item.i-1],v=sample().find(x=>x.slot===item.i),current=stallWatch.get(item.i);
      if(!current?.reported||!v?.ready||v.id!==item.id||v.token!==item.token||![1,3].includes(v.state)||!Number.isFinite(v.time)||Math.abs(v.time-current.position)>.25){advance();return;}
      if(typeof v.muted!=='boolean'||!Number.isFinite(v.duration)||v.duration-v.time<1){finish('position or audio state unavailable');return;}
      if(singleAudio&&!v.muted&&sample().some(x=>x.slot!==item.i&&x.state===1&&x.muted===false)){finish('single-audio policy conflict');return;}
      const peers=recoveryPeers(sample(),item.i),eventStart=sequence;
      const before={slot:item.i,position:v.time,muted:v.muted,token:v.token,peers,native:s.frameEvidence||null};trace('stall.recovery-intent',before);
      const op=transportAction(s,'stall-recovery','playVideo',[],{wantAudio:!v.muted,recoveryAt:v.time,owner:run});
      if(!op){finish('restart not admitted');return;}
      waitObserved(()=>recoveryRun!==run||op.outcome!==undefined,ok=>{
        if(recoveryRun!==run)return;
        const after=sample(),target=after.find(x=>x.slot===item.i),peerLost=peers.some(p=>!after.some(x=>x.slot===p.slot&&x.token===p.token&&x.state===1&&Number.isFinite(x.time)&&Number.isFinite(p.time)&&x.time-p.time>.15)||(slots[p.slot-1].lastPauseSequence||0)>eventStart);
        const result={...before,after:target,peersAfter:after.filter(x=>peers.some(p=>p.slot===x.slot)),outcome:op.outcome??'unknown',peerLost};
        run.completed.push(result);rememberStall({...result,kind:'stall.recovery-result',at:new Date().toISOString()});trace('stall.recovery-result',result);
        if(!ok&&s.pending===op)finishTransport(s,op,'timeout');
        if(!ok||result.outcome!=='confirmed'||target?.token!==v.token||target?.muted!==v.muted||peerLost){finish('stopped at video '+item.i+' — recovery not verified');return;}
        advance();
      },17000);
    };advance();
  }
  function renderLoop(s){if(!s.loopButton)return;const on=!!s.loop;s.loopButton.classList.toggle('mv-active',on);s.loopButton.setAttribute('aria-pressed',String(on));s.loopButton.title=on?'Loop on — tap to stop repeating':'Loop video';s.loopButton.setAttribute('aria-label',s.loopButton.title);s.loopButton.disabled=!s.id||!!testActive;}
  function queueLoop(s,before){
    if(!s.loop||testActive||!opened||![1,3].includes(before)||!s.ready||s.pending)return;
    s.loopRequest={id:s.id,token:s.token,at:performance.now()};trace('loop.queued',{slot:slots.indexOf(s)+1,token:s.token});
  }
  function processLoops(){
    if(!isWorkspace||!opened||testActive||mediaBusy())return;
    for(const s of slots){
      const request=s.loopRequest;if(!request)continue;
      s.loopRequest=null;
      if(!s.loop||!s.ready||s.token!==request.token||s.id!==request.id||call(s,'getPlayerState')!==0)continue;
      if(performance.now()-request.at>15000){trace('loop.expired',{slot:slots.indexOf(s)+1});note('Loop stopped — restart delayed');continue;}
      // Preserve the observed mute state, not the default Play audio intent.
      const muted=call(s,'isMuted');if(typeof muted!=='boolean'){note('Loop stopped — audio state unavailable');continue;}
      trace('loop.restart',{slot:slots.indexOf(s)+1,muted});transportAction(s,'loop','playVideo',[],{wantAudio:!muted});return;
    }
  }
  function playFromUI(s,wantAudio=videoPreference(s.id).muted!==true,owner=null){
    if(testActive||mediaBusy(owner))return null;
    const st=call(s,'getPlayerState');if(typeof st!=='number'||st===1||st===3)return null;
    s.loopRequest=null;if(!owner)groupPaused=[];
    return transportAction(s,'toggle-play','playVideo',[],{wantAudio,owner});
  }
  // Plyr / YouTube seekTo contract: buffered preview during drag; fetch
  // on a deliberate dwell and release. Hold one mute interval for all previews.
  function createTransport(s,i){const row=node('div',{class:'mv-transport'});row.hidden=true;s.transport=row;
    s.play=btn('','Play this video',()=>{if(testActive||mediaBusy())return;const st=call(s,'getPlayerState');if(st===1||st===3){groupPaused=[];transportAction(s,'toggle-play','pauseVideo');}else playFromUI(s);},'play');s.play.disabled=true;
    s.loopButton=btn('','Loop video',()=>{if(!s.id||testActive)return;s.loop=!s.loop;s.loopRequest=null;rememberPreference(s.id,{loop:s.loop});renderLoop(s);},'repeat');s.loopButton.classList.add('mv-loop');renderLoop(s);
    s.seek=node('div',{class:'mv-seek',role:'slider',tabindex:'-1','aria-label':'Seek video '+(i+1),'aria-valuemin':'0','aria-valuemax':'0','aria-valuenow':'0','aria-disabled':'true'});
    const track=node('div',{class:'mv-track'});s.fill=node('div',{class:'mv-fill'});s.knob=node('div',{class:'mv-knob'});track.append(s.fill,s.knob);s.seek.append(track);s.clock=node('span',{class:'mv-clock'},'–:–– / –:––');
    let gesture=null;
    function alive(g){return gesture===g&&s.ready&&s.token===g.token&&s.id===g.videoId&&handoffOperation===g;}
    function preview(e){const r=track.getBoundingClientRect();if(!r.width||!gesture)return;s.preview=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*gesture.duration;paintSeek(s,s.preview,gesture.duration);gesture.value=s.preview;}
    function release(g){gesture=null;s.dragging=false;clearTimeout(g.timer);if(handoffOperation===g)handoffOperation=null;try{s.seek.releasePointerCapture(g.pointerId);}catch{}}
    function cancel(reason){if(!gesture)return;const g=gesture;release(g);trace('seek.cancel',{slot:i+1,token:g.token,reason,previews:g.count,protected:g.protect});refreshControls();if(g.protect&&s.ready&&call(s,'isMuted')===true&&reason!=='slot removed or replaced')note('Scrub interrupted — video remains muted');}
    s.cancelSeek=(reason='slot removed or replaced')=>cancel(reason);
    function peersMoving(g){return !g.protect||g.before.filter(p=>p.slot!==i+1&&p.ready&&p.state===1).every(p=>{const peer=slots[p.slot-1];return peer?.token===p.token&&[1,3].includes(call(peer,'getPlayerState'));});}
    function issuePreview(g,fetch=false){
      if(!alive(g)||!g.admitted||g.released||!Number.isFinite(g.value))return;
      if(!peersMoving(g)||g.protect&&call(s,'isMuted')!==true){cancel('peer or mute interrupted');return;}
      const now=performance.now(),value=Math.min(g.value,Math.max(0,g.duration-.75));
      if(!fetch&&(now-g.lastAt<80||Math.abs(value-g.lastValue)<.15||now-(g.lastFetchAt??-Infinity)<160))return;
      if(fetch&&(Math.abs(value-(g.lastFetch??Infinity))<.15||now-(g.lastFetchAt??-Infinity)<220))return;
      g.lastAt=now;g.lastValue=value;if(fetch){g.lastFetch=value;g.lastFetchAt=now;g.fetchCount=(g.fetchCount||0)+1;}g.count++;
      call(s,'seekTo',value,fetch);
    }
    function schedulePreview(g){if(!alive(g)||!g.admitted)return;const now=performance.now();if(now-(g.lastFetchAt??-Infinity)>=240&&Math.abs(g.value-(g.lastFetch??Infinity))>=1)issuePreview(g,true);else issuePreview(g,false);clearTimeout(g.timer);g.timer=setTimeout(()=>issuePreview(g,true),Math.max(120,220-(performance.now()-(g.lastFetchAt??-Infinity))));}
    function commit(g){
      if(!alive(g)||!g.admitted||!g.released)return;
      if(!peersMoving(g)||g.protect&&call(s,'isMuted')!==true){cancel('peer or mute interrupted');return;}
      const value=g.value;release(g);
      trace('seek.commit',{slot:i+1,token:g.token,value,previews:g.count,fetchPreviews:g.fetchCount||0,protected:g.protect});
      if(!Number.isFinite(value)){refreshControls();return;}
      // Ended playback cannot establish an advancing destination. Keep that
      // final direct seek muted, instead of restoring audio speculatively.
      if(g.protect&&value>=g.duration-.5){transportAction(s,'seek','seekTo',[value,true],{silentSeek:false});note('End of video — audio remains muted');}
      else transportAction(s,'seek','seekTo',[value,true],g.protect?{silentSeek:true,scrub:g}:{});
      refreshControls();
    }
    s.seek.addEventListener('pointerdown',e=>{
      const st=call(s,'getPlayerState'),d=call(s,'getDuration');
      if(gesture||testActive||!e.isPrimary||e.button!==0||!seekable(s,st,d))return;
      e.preventDefault();e.stopPropagation();
      const before=sample(),initial=before.find(x=>x.slot===i+1);
      const protect=!singleAudio&&initial?.state===1&&initial.muted===false&&initial.volume>0&&before.some(x=>x.slot!==i+1&&x.ready&&x.state===1&&x.muted===false&&x.volume>0);
      const g={pointerId:e.pointerId,token:s.token,videoId:s.id,duration:d,before,protect,admitted:!protect,released:false,lastAt:-Infinity,lastValue:Infinity,lastFetch:null,count:0,target:s};
      gesture=g;handoffOperation=g;s.dragging=true;
      try{s.seek.setPointerCapture(e.pointerId);}catch{cancel('capture failed');return;}
      preview(e);refreshControls();trace('seek.begin',{slot:i+1,token:g.token,before,pointerType:e.pointerType,protected:protect});
      if(protect){call(s,'mute');waitObserved(()=>!alive(g)||call(s,'isMuted')===true,ok=>{if(!alive(g))return;if(!ok){cancel('mute unconfirmed');return;}g.admitted=true;if(g.released)commit(g);else schedulePreview(g);});}
      else schedulePreview(g);
    });
    s.seek.addEventListener('pointermove',e=>{const g=gesture;if(g?.pointerId!==e.pointerId||g.released)return;e.preventDefault();preview(e);schedulePreview(g);});
    s.seek.addEventListener('pointerup',e=>{const g=gesture;if(g?.pointerId!==e.pointerId||g.released)return;e.preventDefault();preview(e);g.released=true;clearTimeout(g.timer);commit(g);});
    for(const k of ['pointercancel','lostpointercapture'])s.seek.addEventListener(k,e=>{if(gesture?.pointerId===e.pointerId&&!gesture.released)cancel(k);});
    s.seek.addEventListener('keydown',e=>{const t=call(s,'getCurrentTime'),d=call(s,'getDuration');if(!seekable(s,call(s,'getPlayerState'),d)||!Number.isFinite(t))return;const delta={ArrowLeft:-5,ArrowDown:-5,ArrowRight:5,ArrowUp:5,PageUp:d/10,PageDown:-d/10}[e.key];const next=e.key==='Home'?0:e.key==='End'?d:typeof delta==='number'?t+delta:null;if(next===null)return;e.preventDefault();e.stopPropagation();transportAction(s,'seek','seekTo',[Math.max(0,Math.min(d,next)),true]);});
    row.append(s.play,s.seek,s.clock,s.loopButton);return row;
  }
  function runningOrStarting(s){return s.ready&&([1,3].includes(call(s,'getPlayerState'))||s.pending?.method==='playVideo');}
  function renderGlobalTransport(){
    if(!isWorkspace)return;
    const b=$('pause');if(!b)return;
    const mode=slots.some(runningOrStarting)||groupRun||recoveryRun||pauseRun?'pause':'play';
    if(b.dataset.mode!==mode){b.dataset.mode=mode;setIcon(b,mode);b.title=mode==='pause'?'Pause all videos':'Play all videos';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(mode==='pause'));}
    b.disabled=!!testActive||!!pauseRun||!slots.some(s=>s.ready)||(mode==='play'&&mediaBusy());
  }
  function slotIdentity(s){return {s,id:s.id,token:s.token};}
  function sameSlot(x){return x.s.id===x.id&&x.s.token===x.token&&x.s.ready;}
  function toggleAll(){
    if(testActive||pauseRun)return;
    if(groupRun||recoveryRun||slots.some(runningOrStarting)){pauseAll({source:'user'});return;}
    if(mediaBusy())return;
    const ready=activeStreams(),previous=groupPaused.filter(sameSlot).map(x=>x.s),targets=previous.length?previous:ready;
    if(!targets.length)return;
    const run={targets:targets.map(slotIdentity)};groupRun=run;
    const preferred=targets.find(s=>call(s,'isMuted')===false&&videoPreference(s.id).muted!==true)||targets.find(s=>videoPreference(s.id).muted!==true);
    refreshControls();
    function finish(reason){
      if(groupRun!==run)return;groupRun=null;refreshControls();
      if(reason)note('Play all stopped: '+reason);else groupPaused=[];
    }
    function advance(){
      if(groupRun!==run)return;
      const next=run.targets.shift();if(!next){finish();return;}
      if(!sameSlot(next)){advance();return;}
      const {s,id}=next,want=videoPreference(id).muted!==true&&(!singleAudio||s===preferred);
      const op=playFromUI(s,want,run);
      if(!op){finish('playback not admitted');return;}
      waitObserved(()=>groupRun!==run||op.outcome!==undefined,ok=>{
        if(groupRun!==run)return;
        if(!ok&&s.pending===op)finishTransport(s,op,'timeout');
        if(!ok||op.outcome!=='confirmed'){finish('playback not confirmed');return;}
        advance();
      },11000);
    }
    advance();
  }
  function pauseAll({source='user'}={}){
    if(recoveryRun){rememberStall({kind:'stall.recovery-cancelled',at:new Date().toISOString(),reason:'pause all',completed:recoveryRun.completed,remaining:recoveryRun.targets.map(x=>x.i)});recoveryRun=null;}
    const previousRun=groupRun;groupRun=null;policyReconcile=null;pauseRun=null;
    const moving=slots.filter(runningOrStarting),affected=slots.filter(s=>s.ready&&(moving.includes(s)||s.pending||typeof call(s,'getPlayerState')!=='number'));
    if(source==='user'){
      const wanted=new Set([...moving,...(previousRun?.targets||[]).filter(sameSlot).map(x=>x.s)]);
      if(wanted.size)groupPaused=[...wanted].map(slotIdentity);
    }else groupPaused=[];
    slots.forEach(s=>s.loopRequest=null);
    if(audioOperation)finishAudio(audioOperation,'cancelled');setNativeSlot(-1);
    slots.forEach(s=>{cancelVolume(s);s.ratePending=null;s.cancelSeek?.('pause all');if(s.pending)finishTransport(s,s.pending,'cancelled');});
    const run={targets:affected.map(slotIdentity)};
    if(source==='user'&&affected.length)pauseRun=run;
    affected.forEach(s=>call(s,'pauseVideo'));refreshControls();
    if(pauseRun===run)waitObserved(()=>pauseRun!==run||run.targets.every(x=>!sameSlot(x)||[-1,0,2,5].includes(call(x.s,'getPlayerState'))),ok=>{
      if(pauseRun!==run)return;pauseRun=null;
      trace('transport.pause-all-result',{confirmed:ok,streams:sample()});refreshControls();
      if(!ok)note('Pause all not fully confirmed — see Report');
    },2500);
  }
  function destroy(s){s.loopRequest=null;s.ratePending=null;cancelVolume(s);if(nativeSlot===slots.indexOf(s))setNativeSlot(-1);rememberWatched(true);s.historyPlayed=false;s.historyPosition=undefined;clearFeedSlot(s);stopCaptions(s);s.cues=[];s.captionState=null;s.captionAttempts=[];s.captionLanguage=null;s.liveCue=null;s.liveHistory=[];s.volumePending=null;s.lastVolume=null;if(s.id)trace('slot.destroy',{slot:slots.indexOf(s)+1,id:s.id,token:s.token,ready:s.ready});stallWatch.delete(slots.indexOf(s)+1);s.lastReportedState=null;s.lastPauseSequence=0;s.lastReadError=null;s.lastDispatchedCommand=null;if(s.pending)finishTransport(s,s.pending,'cancelled');groupPaused=groupPaused.filter(x=>x.s!==s);s.token++;s.ready=false;if(audioOperation?.target===s)finishAudio(audioOperation,'cancelled');s.frame=null;s.frameEvidence=null;s.frameStallEvents=[];s.frameProgressSample=null;s.frameSessionResult=null;s.lastTransportOutcome=null;s.lastAudioOutcome=null;s.audioMode=null;s.cancelSeek?.();renderAudio(s);renderTransport(s);try{s.player?.destroy();}catch{}s.player=null;s.screen.replaceChildren();}
  function clear(i){
    if(testActive||mediaBusy()){note('Finish playback controls before removing a video');return;}if(isWorkspace&&!checkWorkspaceStorage())return;
    const s=slots[i];closeOptions();destroy(s);
    s.id=null;s.videoTitle=null;s.input.value='';s.editor.hidden=true;s.options.hidden=true;
    if(isWorkspace){canvas.tiles[i]=null;if(canvas.custom)canvas.custom.tiles[i]=null;resetLane(i);syncCaptionLanes();saveCanvas();}
    if(expanded===i){expanded=-1;layout();}
    status(s,'Empty');persist();refreshControls();
  }
  function clipDefaults(exclude=-1){
    const peers=slots.map((s,i)=>({s,i,p:canvas.tiles[i]})).filter(({s,i,p})=>i!==exclude&&s.id&&!p?.mini);
    const alphas=peers.map(({p})=>Number.isFinite(p?.alpha)?clamp(p.alpha,.05,1):1);
    const volumes=peers.map(({s})=>{const actual=s.ready?call(s,'getVolume'):null;const saved=videoPreference(s.id).volume;return Number.isFinite(actual)?clamp(actual,0,100):Number.isFinite(saved)?clamp(saved,0,100):100;});
    const average=a=>a.length?a.reduce((sum,v)=>sum+v,0)/a.length:null;
    return {alpha:average(alphas),volume:average(volumes),peers:peers.length};
  }
  function seedNewClip(i,id,defaults=clipDefaults(i)){
    const s=slots[i],savedVolume=videoPreference(id).volume;
    const alpha=defaults.alpha??1;
    // A video's own saved preference always outranks a slot's peer-derived
    // default. Seeding must never write a layout default into video prefs.
    const volume=Math.round(Number.isFinite(savedVolume)?savedVolume:(defaults.volume??100));
    canvas.tiles[i]={...(s.id?canvas.tiles[i]||{}:{}),alpha,mini:false};
    if(canvas.custom)canvas.custom.tiles[i]={...(s.id?canvas.custom.tiles[i]||{}:{}),alpha,mini:false};
    if(!s.id){
      resetLane(i);
    }
    s.seedVolume=clamp(volume,0,100);saveCanvas();
    trace('clip.defaults',{slot:i+1,id,alpha,volume:s.seedVolume,savedVolume:Number.isFinite(savedVolume),peers:defaults.peers});
  }
  async function load(i,id,{start=0,title=null,defaults=null}={}){
    const s=slots[i];if(!s||!valid(id)||testActive||mediaBusy()){note('Finish playback controls before loading a video');return false;}if(isWorkspace&&!checkWorkspaceStorage())return false;
    if(slots.some(x=>x!==s&&x.id===id)){note('Already in grid');return false;}
    if(isWorkspace&&s.id!==id)seedNewClip(i,id,defaults||clipDefaults(i));const seededVolume=s.seedVolume;s.seedVolume=null;closeOptions();destroy(s);s.id=id;s.captionHidden=videoPreference(id).captionHidden===true;s.loop=videoPreference(id).loop===true;renderLoop(s);s.videoTitle=title||null;s.input.value='https://youtu.be/'+id;s.editor.hidden=true;s.options.hidden=true;persist();if(!isWorkspace){status(s,'Collected');const img=node('img',{src:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',alt:'Selected video thumbnail'});img.style.cssText='width:100%;height:100%;object-fit:contain;position:absolute;inset:0';s.screen.append(img);return;}status(s,'Loading player…');const token=s.token;trace('player.load',{slot:i+1,id,token,session:sessionInfo()});
    try{
      // Load the native player immediately, independently of JS API availability.
      const frame=document.createElement('iframe');
      frame.id='aios-mv-player-'+i+'-'+token;s.frame=frame;
      frame.title='YouTube player '+(i+1);frame.tabIndex=-1;
      frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.src='https://www.youtube.com/embed/'+id+'?enablejsapi=1&playsinline=1&controls=1&autoplay=0&cc_load_policy=1&origin='+encodeURIComponent(location.origin)+(Number.isFinite(start)&&start>0?'&start='+Math.floor(start):'');
      frame.addEventListener('load',()=>{if(token===s.token){trace('iframe.load',{slot:i+1,token,rect:rect(frame)});configureFrameSession(s,'iframe load');if(captionOpen)requestCaptions(s);}});s.screen.append(frame);
      const YT=await api();if(token!==s.token)return;
      s.player=new YT.Player(frame.id,{events:{
        onReady:e=>{if(token!==s.token)return;s.player=e.target;s.ready=true;trace('player.ready',{slot:i+1,token,streams:sample(),session:sessionInfo()});s.startupMuted=true;call(s,'mute');const pref=videoPreference(id),initialVolume=Number.isFinite(seededVolume)?seededVolume:pref.volume;if(Number.isFinite(initialVolume)&&initialVolume>=0&&initialVolume<=100)call(s,'setVolume',initialVolume);if(Number.isFinite(pref.rate)&&call(s,'getAvailablePlaybackRates')?.includes(pref.rate))call(s,'setPlaybackRate',pref.rate);renderAudio(s);renderTransport(s);renderGlobalTransport();status(s,'Ready — tap play');const title=call(s,'getVideoData')?.title;if(title){s.videoTitle=title;s.title.textContent=title;}if(s.speedControl)s.speedControl.value=String(call(s,'getPlaybackRate')||1);refreshControls();renderAnchor();queueCanvas();},
        onStateChange:e=>{if(token!==s.token)return;status(s,({'-1':'Unstarted',0:'Ended',1:'Playing',2:'Paused',3:'Buffering',5:'Cued'})[e.data]||'State '+e.data);const before=s.lastReportedState??null;s.lastReportedState=e.data;if(e.data===0)queueLoop(s,before);else s.loopRequest=null;const streams=sample();trace('player.state',{slot:i+1,token,previous:before,state:e.data,streams,lastCommand,session:sessionInfo()});if([1,3].includes(before)&&e.data===2){const command=s.lastDispatchedCommand,age=command?Math.round(performance.now())-command.ms:null;trace('playback.pause-observed',{slot:i+1,token,previous:before,streams,lastCommand,slotCommand:command||null,slotCommandAgeMs:age,explicitPauseCandidate:command?.method==='pauseVideo'&&age>=0&&age<2000,gesture:lastCanvasGesture,activeDrag:canvasDrag?{object:canvasDrag.index,mode:canvasDrag.mode,moved:canvasDrag.moved}:null,loop:!!s.loop,nativeSlot,frameEvidence:s.frameEvidence||null,session:sessionInfo(),focused:document.hasFocus()});}renderAudio(s);renderTransport(s);renderGlobalTransport();if(e.data===1){s.startupMuted=false;if(!groupRun&&!pauseRun&&!s.pending&&!(s.lastDispatchedCommand?.method==='pauseVideo'&&performance.now()-s.lastDispatchedCommand.ms<2500))groupPaused=[];if(singleAudio)queueMicrotask(()=>reconcileAudioPolicy('native playback'));}if(e.data===2&&before!==2)s.lastPauseSequence=sequence;if(e.data===1||e.data===2||e.data===0)rememberWatched(true);if(e.data===0)queueMicrotask(processLoops);},
        onAutoplayBlocked:()=>{if(token===s.token){trace('player.autoplay-blocked',{slot:i+1,token,streams:sample(),session:sessionInfo()});if(s.pending?.method==='playVideo')finishTransport(s,s.pending,'autoplay-blocked');status(s,'Playback blocked — tap native player');}},
        onPlaybackRateChange:e=>{if(token===s.token){trace('player.rate',{slot:i+1,token,rate:e.data});if(s.speedControl&&!s.ratePending)s.speedControl.value=String(e.data);}},
        onError:e=>{if(token===s.token){if(s.pending)finishTransport(s,s.pending,'player-error');if(audioOperation?.target===s)finishAudio(audioOperation,'player-error');trace('player.error',{slot:i+1,token,code:e.data,streams:sample(),session:sessionInfo()});const why=({2:'Invalid video',5:'HTML5 playback failure',100:'Removed or private video',101:'Embedding disabled',150:'Embedding disabled',153:'Missing referrer/client identification'})[e.data]||'Playback error';status(s,'YouTube '+e.data+': '+why+' — use ↗ to open original');note('Slot '+(i+1)+' error '+e.data);}}
      }});
      setTimeout(()=>{if(token===s.token&&!s.ready&&s.state==='Loading player…'){trace('player.ready-timeout',{slot:i+1,token});status(s,'No API readiness — try native controls or reload slot');}},15000);
    }catch(e){if(token===s.token){trace('player.setup-error',{slot:i+1,token,error:String(e?.message||e).slice(0,300)});const msg=e.message+' — use native controls';status(s,msg);note('Slot '+(i+1)+': '+msg);}}
  }
  function add(id){if(testActive||mediaBusy()){note('Finish playback controls before adding a video');return false;}if(!valid(id)){note('No valid video ID found');return false;}if(slots.some(s=>s.id===id)){note('Already in grid');return false;}const i=slots.findIndex(s=>!s.id);if(i<0){note('Grid full — remove or replace a slot');return false;}load(i,id);return true;}
  const iconPaths={back:['M19 12H5','m12 5-7 7 7 7'],plus:['M12 5v14','M5 12h14'],captions:['M3 5h18v14H3z','M6 10h5','M14 10h4','M6 14h8','M17 14h1'],history:['M3 12a9 9 0 1 0 3-6.7L3 8','M3 3v5h5','M12 7v5l3 2'],desktop:['M3 4h18v13H3z','M8 21h8','M12 17v4'],tablet:['M5 2h14v20H5z','M11 19h2'],more:['M5 12h.1','M12 12h.1','M19 12h.1'],detach:['M13 3h8v8','M21 3l-9 9','M9 3H3v18h18v-6'],attach:['M3 3h18v18H3z','M9 8v7h7','m9 15 8-8'],refresh:['M20 7v5h-5','M4 17v-5h5','M5 8a8 8 0 0 1 13-3l2 7','M4 12l2 7a8 8 0 0 0 13-3'],sliders:['M4 7h16','M4 17h16','M8 4v6','M16 14v6'],play:['M8 5l12 7-12 7z'],pause:['M9 5v14','M15 5v14'],waiting:['M5 12h.1','M12 12h.1','M19 12h.1'],buffering:['M12 3a9 9 0 1 1-9 9','M9 8v8','M15 8v8'],volume:['M11 5 6 9H3v6h3l5 4z','M15 9a4 4 0 0 1 0 6','M18 6a8 8 0 0 1 0 12'],mute:['M11 5 6 9H3v6h3l5 4z','m16 9 6 6','m22 9-6 6'],expand:['M8 3H3v5','M16 3h5v5','M21 16v5h-5','M3 16v5h5'],restore:['M3 8h5V3','M21 8h-5V3','M16 21v-5h5','M8 21v-5H3'],repeat:['m17 2 4 4-4 4','M3 11V9a3 3 0 0 1 3-3h15','m7 22-4-4 4-4','M21 13v2a3 3 0 0 1-3 3H3'],close:['m6 6 12 12','M18 6 6 18']};
  function setIcon(button,name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({width:'20',height:'20',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);for(const d of iconPaths[name]){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);svg.append(p);}svg.style.cssText='display:block;position:static;width:20px;height:20px;flex:none;margin:0;padding:0;pointer-events:none';button.replaceChildren(svg);}
  function btn(text,title,fn,icon){const b=document.createElement('button');b.type='button';b.textContent=text;b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;if(icon){b.classList.add('mv-icon');setIcon(b,icon);}return b;}
  function layout(){slots.forEach(s=>{if(s.dragging)s.cancelSeek?.('layout changed');});closePopovers();closeOptions();setNativeSlot(-1);applyCanvas();grid.classList.toggle('mv-expanded',expanded>=0);slots.forEach((s,i)=>{s.tile.classList.toggle('mv-large',expanded===i);if(s.expand){setIcon(s.expand,expanded===i?'restore':'expand');s.expand.setAttribute('aria-pressed',String(expanded===i));}});}
  function refreshUI(){let visible=0,filled=0;slots.forEach((s,i)=>{if(!s.tile)return;const present=!!s.id,editing=!s.editor.hidden;filled+=Number(present);s.tile.hidden=!present&&!editing;s.tile.classList.toggle('mv-filled',present);s.tile.classList.toggle('mv-editing',editing);if(!s.tile.hidden)visible++;s.title.textContent=present?(s.videoTitle||'Video '+(i+1)):'Add video';s.remove.hidden=!present;s.optionsButton.hidden=!present;s.audio.hidden=!present;s.expand.hidden=!present;if(s.transport)s.transport.hidden=!present;renderAudio(s);renderTransport(s);renderLoop(s);});grid.dataset.count=String(visible);empty.hidden=visible!==0;paste.hidden=filled>=MAX_STREAMS;const launch=$('launch');collectorFull.hidden=!isYouTube||filled<MAX_STREAMS;if(launch){launch.disabled=false;launch.textContent=filled?'Open canvas ('+filled+'/'+MAX_STREAMS+')':'Open canvas';}const current=$('current');if(current){const id=parse(location.href);current.hidden=!id;current.disabled=filled>=MAX_STREAMS||slots.some(s=>s.id===id);}mainAction.disabled=isYouTube&&filled>=MAX_STREAMS;const pause=$('pause');if(pause)pause.hidden=filled===0;renderGlobalTransport();renderAnchor();paintObjectSelection();queueCanvas();paintCapacity();}
  function closeProperties(){properties.hidden=true;propertyButton.setAttribute('aria-expanded','false');}
  function closePopovers(){closeProperties();menu.hidden=true;more.setAttribute('aria-expanded','false');}
  function positionMenus(){workspace.style.setProperty('--mv-menu-top',Math.max(4,toolbar.getBoundingClientRect().bottom+4)+'px');}
  function closeOptions(){slots.forEach(s=>{if(s.options)s.options.hidden=true;s.optionsButton?.setAttribute('aria-expanded','false');});}
  function positionOptions(s){if(!isWorkspace||s.options.hidden)return;const r=s.optionsButton.getBoundingClientRect(),w=s.options.offsetWidth,h=s.options.offsetHeight,v=window.visualViewport,left=v?.offsetLeft||0,top=v?.offsetTop||0,right=left+(v?.width||innerWidth),bottom=top+(v?.height||innerHeight);s.options.style.left=Math.max(left+8,Math.min(r.right-w,right-w-8))+'px';s.options.style.top=Math.max(top+8,Math.min(r.bottom+5,bottom-h-8))+'px';}
  function toggleOptions(s,i){const show=s.options.hidden,before=isWorkspace?geometry():null,streams=isWorkspace?sample():null;closePopovers();closeOptions();if(show){s.options.hidden=false;s.optionsButton.setAttribute('aria-expanded','true');if(isWorkspace){s.optionsTitle.textContent=s.videoTitle||'Video '+(i+1);if(s.captionVisibilityButton)s.captionVisibilityButton.textContent=s.captionHidden?'Show transcript':'Hide transcript';if(s.sizeControl){const w=canvas.tiles[i]?.w||DEFAULT_VIDEO_WIDTH;s.sizeControl.value=canvas.tiles[i]?.mini?'mini':String(CANVAS_WIDTHS.reduce((a,b)=>Math.abs(b-w)<Math.abs(a-w)?b:a));s.sizeControl.disabled=!canvas.enabled||expanded>=0;}if(s.speedControl)s.speedControl.value=String(call(s,'getPlaybackRate')||1);positionOptions(s);renderVolumes(s);}}
    if(isWorkspace){trace('ui.options',{slot:i+1,open:show,before,streams});requestAnimationFrame(()=>trace('ui.options.layout',{slot:i+1,open:show,after:geometry(),streams:sample()}));}}
  function editSlot(i){closeOptions();if(isWorkspace&&slots[i].id)selectObject(i);slots.forEach((s,j)=>{s.editor.hidden=j!==i;});refreshUI();slots[i].input.focus();}
  slots.forEach((s,i)=>{
    const tile=document.createElement('div');tile.className='mv-tile';s.tile=tile;colorStream(tile,i);
    const bar=document.createElement('div');bar.className='mv-controls';s.bar=bar;
    s.title=node('span',{class:'mv-title'},'Video '+(i+1));bar.append(s.title);if(isWorkspace){s.title.title='Drag title to move video';bindCanvasDrag(s.title,tile,i);}
    s.input=node('input',{type:'text',placeholder:'Paste YouTube link','aria-label':'Video '+(i+1)+' URL',autocapitalize:'none',spellcheck:'false'});
    s.editor=node('div',{class:'mv-editor'+(isWorkspace?' mv-floating-editor':'')});s.editor.hidden=true;
    const go=()=>{const id=parse(s.input.value);if(id){load(i,id);}else note('Invalid YouTube URL');};
    s.input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();go();}});
    s.editor.append(s.input,btn('Load','Load or replace video',go),btn('Cancel','Cancel link entry',()=>{s.editor.hidden=true;refreshUI();}));
    s.audio=btn('','Mute or unmute this video',()=>audio(i),'mute');s.audio.setAttribute('aria-pressed','false');s.audio.disabled=true;
    s.expand=btn('','Expand or restore',()=>{expanded=expanded===i?-1:i;layout();},'expand');s.expand.setAttribute('aria-pressed','false');
    s.options=node('div',{class:'mv-options'+(isWorkspace?' mv-floating-options':''),'data-mv-slot':i+1});s.options.hidden=true;colorStream(s.options,i);if(isWorkspace){s.optionsTitle=node('div',{class:'mv-menu-title'});s.options.append(s.optionsTitle);}
    const speed=node('select',{'aria-label':'Playback speed',title:'Playback speed'});s.speedControl=speed;
    [0.25,0.5,0.75,1,1.25,1.5,2].forEach(n=>speed.append(node('option',{value:n},n+'×')));speed.value='1';speed.onchange=()=>{if(!s.ready||testActive||mediaBusy()){speed.value=String(call(s,'getPlaybackRate')||1);return;}const wanted=Number(speed.value),op={...slotIdentity(s),wanted};s.ratePending=op;refreshControls();call(s,'setPlaybackRate',wanted);waitObserved(()=>s.ratePending!==op||!sameSlot(op)||call(s,'getPlaybackRate')===wanted,ok=>{if(s.ratePending!==op)return;s.ratePending=null;const actual=call(s,'getPlaybackRate');if(sameSlot(op)&&ok&&actual===wanted)rememberPreference(op.id,{rate:wanted});else note('Playback speed not confirmed — see Report');trace('rate.result',{slot:i+1,requested:wanted,actual:finite(actual),confirmed:ok&&actual===wanted});speed.value=String(actual||1);refreshControls();});};
    s.options.append(btn('Replace link','Replace video',()=>editSlot(i)));
    if(isWorkspace){const speedLabel=node('label',{},'Speed ');speedLabel.append(speed);s.volumeUI=makeVolume(s,i);s.options.append(speedLabel,s.volumeUI);const size=node('select',{'aria-label':'Video size',title:'Canvas video width'});s.sizeControl=size;size.append(node('option',{value:'mini'},'Mini · music'));for(const w of CANVAS_WIDTHS)size.append(node('option',{value:String(w)},w+' px'));size.value=canvas.tiles[i]?.mini?'mini':String(canvas.tiles[i]?.w||DEFAULT_VIDEO_WIDTH);size.onchange=()=>{markCustom();const prior=canvas.tiles[i]||{};canvas.tiles[i]=size.value==='mini'?{...prior,mini:true}:{...prior,mini:false,w:Number(size.value)};saveCanvas();queueCanvas();};const sizeLabel=node('label',{},'Size ');sizeLabel.append(size);s.options.append(sizeLabel);}
    if(isWorkspace){s.nativeButton=btn('Native controls','Enable or lock direct YouTube interaction',()=>{setNativeSlot(nativeSlot===i?-1:i);closeOptions();note(nativeSlot===i?'Native controls enabled · tap outside to lock':'Native controls locked');});s.options.append(s.nativeButton);}
    if(isWorkspace){s.captionVisibilityButton=btn('Hide transcript','Toggle this video transcript',()=>{setCaptionHidden(s,i,!s.captionHidden);closeOptions();});s.options.append(s.captionVisibilityButton);}
    s.options.append(btn('Open YouTube ↗','Open original video',()=>{if(s.id)window.open('https://www.youtube.com/watch?v='+s.id,'_blank','noopener');}));
    s.optionsButton=btn('⋯','Video options',()=>toggleOptions(s,i));s.optionsButton.classList.add('mv-icon');s.optionsButton.setAttribute('aria-expanded','false');if(isWorkspace)s.optionsButton.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)e.preventDefault();});
    s.remove=btn('','Remove video',()=>clear(i),'close');
    if(isWorkspace)bar.append(s.audio,s.expand);
    bar.append(s.optionsButton,s.remove);
    s.screen=node('div',{class:'mv-screen'});s.status=node('div',{class:'mv-status'},'');s.status.hidden=true;
    tile.append(bar);if(isWorkspace)workspace.append(s.editor,s.options);else tile.append(s.editor,s.options);tile.append(s.screen);if(isWorkspace){tile.append(createTransport(s,i));s.anchorTab=node('div',{class:'mv-anchor-tab'});colorStream(s.anchorTab,i);s.anchorSelect=node('button',{type:'button','aria-label':'Focus transcript '+(i+1)});s.anchorTitle=node('strong');s.anchorPreview=node('small');s.anchorSelect.append(s.anchorTitle,s.anchorPreview);s.anchorSelect.onclick=()=>focusCaption(captionFocus===i?-1:i,true);s.anchorTab.append(s.anchorSelect);anchorTabs.append(s.anchorTab);createCaptionLane(s,i);}tile.append(s.status);grid.append(tile);if(isWorkspace){s.objectButton=node('button',{type:'button','aria-label':'Select video '+(i+1)},String(i+1));colorStream(s.objectButton,i);s.objectButton.onclick=()=>selectObject(i);objectList.insertBefore(s.objectButton,textObjectButton);s.objectPlayer=node('div',{class:'mv-object-player'});s.objectPlayer.hidden=true;playerDeck.append(s.objectPlayer);addObjectHandles(tile,i);bindCanvasDrag(s.screen,tile,i);
      let lastTap=null,tapStart=null;
      s.screen.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0&&nativeSlot!==i)tapStart={id:e.pointerId,x:e.clientX,y:e.clientY,token:s.token};});
      s.screen.addEventListener('pointerup',e=>{const p=tapStart;tapStart=null;if(!p||p.id!==e.pointerId||p.token!==s.token||Math.hypot(e.clientX-p.x,e.clientY-p.y)>7||nativeSlot===i||testActive){lastTap=null;return;}const now=performance.now();if(lastTap&&lastTap.token===s.token&&now-lastTap.at<350&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<25){lastTap=null;e.preventDefault();if(!s.play.disabled)s.play.click();}else lastTap={at:now,x:e.clientX,y:e.clientY,token:s.token};});
      s.screen.addEventListener('pointercancel',()=>{tapStart=null;lastTap=null;});
      tile.addEventListener('pointerdown',()=>selectObject(i),true);}
  });
  if(isWorkspace){propertyButton.onclick=()=>{const show=properties.hidden;closePopovers();closeOptions();if(show&&objectAvailable(selectedObject)){properties.hidden=false;propertyButton.setAttribute('aria-expanded','true');positionMenus();}};bindCanvasDrag(anchorGrip,anchor,-1);addObjectHandles(anchor,-1);anchor.addEventListener('pointerdown',()=>selectObject(-1),true);textObjectButton.onclick=()=>selectObject(-1);
    $('control-mode').onclick=()=>{if(testActive||canvasDrag||slots.some(s=>s.dragging))return;closeOptions();for(const [i,s] of slots.entries())if(canvasMode()&&s.id)storeObjectPosition(s.tile,i);canvas.controls=canvas.controls==='desktop'?'ipad':'desktop';saveCanvas();applyCanvas();note(canvas.controls==='ipad'?'iPad · touch controls beside selected object':'Desktop · shared toolbar');};
    objectOpacity.oninput=()=>{opacityDragging=true;changeObjectOpacity(Number(objectOpacity.value)/100);};objectOpacity.onchange=()=>{opacityDragging=false;changeObjectOpacity(Number(objectOpacity.value)/100,true);};objectOpacity.onblur=()=>{if(opacityDragging){opacityDragging=false;saveCanvas();}};
    rotateReset.onclick=()=>{if(!isVideoObject(selectedObject)||testActive)return;markCustom();const i=selectedObject;canvas.tiles[i]={...(canvas.tiles[i]||{}),angle:0};saveCanvas();queueCanvas();};
    miniToggle.onclick=()=>{if(!isVideoObject(selectedObject)||testActive)return;markCustom();const i=selectedObject;canvas.tiles[i]={...(canvas.tiles[i]||{}),mini:!canvas.tiles[i]?.mini};saveCanvas();queueCanvas();};
    $('wallpaper').onclick=()=>wallpaperInput.click();wallpaperInput.onchange=()=>{void setWallpaper(wallpaperInput.files?.[0]);wallpaperInput.value='';};$('wallpaper-clear').onclick=()=>{wallpaper='';try{localStorage.removeItem(WALLPAPER_KEY);}catch{}paintWallpaper();};
    anchorDock.onclick=()=>{markCustom();if(canvas.float&&textOverlay())storeObjectPosition(anchor,-1);canvas.float=!canvas.float;saveCanvas();applyCanvas();};anchorAlpha.onclick=()=>{const levels=[1,.65,.35,.15,.05];const nearest=levels.reduce((a,b)=>Math.abs(b-canvas.alpha)<Math.abs(a-canvas.alpha)?b:a);canvas.alpha=levels[(levels.indexOf(nearest)+1)%levels.length];saveCanvas();applyCanvas();};$('canvas').onclick=()=>{markCustom();canvas.enabled=!canvas.enabled;expanded=-1;saveCanvas();layout();menu.hidden=true;more.setAttribute('aria-expanded','false');};layoutPicker.onchange=()=>chooseLayout(layoutPicker.value);$('history').onclick=()=>{if(historyPanel.hidden){closeOptions();showHistory();}else historyPanel.hidden=true;};historyClose.onclick=()=>historyPanel.hidden=true;window.addEventListener('resize',()=>{positionMenus();queueCanvas();});window.visualViewport?.addEventListener('resize',queueCanvas);if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(queueCanvas);ro.observe(grid);ro.observe(anchor);}window.addEventListener('pagehide',()=>rememberWatched(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)rememberWatched(true);});host.addEventListener('pointerdown',e=>{if(!properties.contains(e.target)&&!propertyButton.contains(e.target)&&!menu.contains(e.target)&&!more.contains(e.target))closePopovers();if(nativeSlot>=0&&!slots[nativeSlot]?.tile.contains(e.target)&&!slots[nativeSlot]?.options.contains(e.target)&&!slots[nativeSlot]?.objectPlayer?.contains(e.target))setNativeSlot(-1);if(!canvasDrag&&!testActive&&(e.target===grid||e.target===panel||e.target===empty))deselectObject();if(slots.some(s=>!s.options.hidden)&&!slots.some(s=>s.options.contains(e.target)||s.optionsButton.contains(e.target)))closeOptions();},true);window.addEventListener('resize',()=>slots.forEach(positionOptions));window.visualViewport?.addEventListener('resize',()=>slots.forEach(positionOptions));panel.addEventListener('scroll',()=>{slots.forEach(positionOptions);positionLocalControls();},{passive:true});}
  paste.onclick=()=>{menu.hidden=true;more.setAttribute('aria-expanded','false');const i=slots.findIndex(s=>!s.id);if(i>=0)editSlot(i);else note('Remove or replace a video first');};
  function open(){if(opened)return;if(!host.isConnected)document.documentElement.append(host);opened=true;picking=false;panel.hidden=false;menu.hidden=true;more.setAttribute('aria-expanded','false');previousOverflow=document.body.style.overflow;if(isWorkspace)document.body.style.overflow='hidden';const resume=isWorkspace?readJSON(sessionStorage,RESUME_KEY,[]):[],recent=isWorkspace?readHistory():[];slots.forEach((s,i)=>{if(s.id&&(isWorkspace?!s.frame:!s.screen.firstChild)){const saved=Array.isArray(resume)?resume.find(x=>x?.id===s.id):null,previous=saved||recent.find(x=>x.id===s.id);load(i,s.id,{start:resumeTime(previous),title:previous?.title||null});}});refreshUI();}
  function close(browse=false){pauseAll({source:'cleanup'});opened=false;slots.forEach(s=>{if(s.frame&&!s.ready){destroy(s);status(s,'Reload on reopen');}});picking=browse;panel.hidden=true;document.body.style.overflow=previousOverflow;if(browse){pill.textContent='Tap a video · Cancel';clampDock();note('Tap a video thumbnail to add it');}else persist();}
  pill.onclick=()=>{if(Date.now()<suppressTapUntil)return;if(picking){picking=false;persist();}open();};
  function returnToYouTube(){rememberWatched(true);const back=new URLSearchParams(location.hash.slice(1)).get('back');let dest='https://www.youtube.com/';try{const u=new URL(back||dest);if(u.protocol==='https:'&&['www.youtube.com','m.youtube.com'].includes(u.hostname))dest=u.href;}catch{}const u=new URL(dest);u.hash=new URLSearchParams({'aios-multiview-return':'1'}).toString();trace('handoff.youtube',{ids:slots.map(s=>s.id)});checkpoint();const tab=window.open(u.href,COLLECTOR_NAME);if(!tab){pauseAll({source:'cleanup'});location.assign(u.href);}}
  if(capacityButton)capacityButton.onclick=()=>{if(historyPanel.hidden){closeOptions();showHistory();}else historyPanel.hidden=true;};
  if(isYouTube){$('close').onclick=()=>close();$('clear-collection').onclick=()=>{for(const [i,s] of slots.entries())if(s.id)clear(i);closePopovers();note('Selection cleared — canvas unchanged');};}$('pick').onclick=()=>isWorkspace?returnToYouTube():close(true);
  if(isYouTube){$('current').onclick=()=>add(parse(location.href));$('launch').onclick=()=>{const ids=slots.map(s=>s.id).filter(Boolean),back=new URL(location.href);back.hash='';const transfer=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);const p=new URLSearchParams({'aios-multiview':'1',add:ids.join(','),transfer,back:back.href});const url='https://example.com/#'+p.toString();trace('handoff.workspace',{ids,transfer});checkpoint();let tab=null;try{window.name=COLLECTOR_NAME;tab=window.open(url,WORKSPACE_NAME);tab?.focus();}catch{}if(!tab)location.assign(url);};}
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
  if(isWorkspace){audioLabel();$('self-test').onclick=()=>testActive?stopMediaTest('user cancelled'):runGridTest();$('loop-self-test').onclick=()=>testActive?stopMediaTest('user cancelled'):runGridTest(true);$('full-self-test').onclick=()=>{if(!testActive)runMediaTest(true);};$('audio-policy').onclick=()=>{if(testActive||mediaBusy())return;singleAudio=!singleAudio;try{localStorage.setItem(KEY+'.audio-policy',singleAudio?'single':'independent');}catch{}trace('audio.policy',{singleAudio,streams:sample()});audioLabel();if(singleAudio)reconcileAudioPolicy('policy changed');refreshControls();};$('pause').onclick=toggleAll;$('mix').onclick=()=>{if(testActive||mediaBusy())return;mixRequested=!mixRequested;try{localStorage.setItem(KEY+'.audio-session',mixRequested?'ambient':'original');}catch{}configureSession('user');};}

  // Local, authored H.264/AAC fixture. 4s, 16x16 blue, 1 kHz quiet tone.
  // zlib compressed bytes; decoded SHA-256:
  // 26385e85c4d85c621cd58c3e4aab2f0e45e0af64281ec57a2b1ea641121f6ea6
  // Generated with ffmpeg; not copied from a remote video.
  const TEST_MP4='eNrdVwtMU1cYPre3UMAHr7IBMlsMy8icKEgc6KStE4PxwXyA0blAsUU6W9q1BV9096LMscKkThcfgDgVn8nQ6DRMN8pkBDcj6Nx8TFFUhmaGFtiwUtqzc3tbua1IpkuWzZPz3fOfc/7z+P//u39vAQD8bO1qlUyjVADAAlSLECfOXxarUMXHAuD9kkKpzAcAyBX5ORLgVvB7APjvAhig6kDB3LU8+0IwZMHRPXK0avEKJC/VrnCciT+5GzoXDH3OoOcGOAFAlFSi1aA2QirXaAdWOPd1rMVuKSQyMRL4Comn7UKHTlqDozMuRyJXu2byZRIpUzMd9ZUp4lyJXErpYCUKWW42Erj5CsemzGtGSei5CIlams0wY3ieWs6nZWyWRpslR/JJjVYjYejsp4L2FFdQRgeAFNSmuDRCZiP9SbExsYkxsRNi+XJZ1qq4SfGMFaEQUqYhrbexaUY/2AZClqP22losgIqI48HvGvM+BrxyzuMVJHWISqxROY+nwM3Sql2+dbWhGq3D765rsp2R4SJzmOMUItDYMo8xF6LQ3BrGddnUHk74OsHXaJcpB+Y5HDQsAsCvCXl0DuLZ1SF4xhqEZxj27Pwegmds51rWvKfzjIe2KxyUZxplXi5TcwHqSxg863fyLECjcNv073DM6OTYhx4cy0VJQfyE2Rj9SvFoyydJNRJHIHGSJF9FfmSj9mVhCE3D2RS80IhXSHF6O/BGEsZypwqtQ4fvMVUoHT4d5ccJJ5pBD5YHPai+j1Pe5kGVSIR6hCKEcsoTCOMHwTgGYjwQz0DMM+AkQheCF03hx/REfe8ZiKKjEEXTEEUvoICko/FwzXKVhDJCrZTLXXY63swITdZy6mVzzWBOy6hWnCfRUnFarJBqXfGKZJIHEU4tVqnkTAK9IaMZGnVQq1Q6CCJ2LHb4GmWLbJQt3kTJYiLl2my1FGU5n8MKpNTKAm7JBLDiqyNntXlx5x86JkiCHSW16plBUVikW4mfl8wdsoJh5gM+u8cEJnNRb3rxbn00qs7mueumwY6ivBggLS6aHKgHLPyoEQiXJCRgSRVXEoK4Kaq7Yw1tTYsivzd8mQHPwPuEHcJ6aIX2k/Ch+ne2IW4IcPUG3o0OwanzxMqKt3au37SLs7lFHQ+614ycQaIhuynR1qpy9Eanippa8LP3EsNBQhu8zrlma8bJBHC7u6Q94GDawh8a03t2EnW90NTVseTSqVr1XTt42OJvFldd51ASpzHTdJoPRxSafIhb9Ul9wCJ/7aaQF7ZOZ2vCzCo0zakFo3xbcAimdAqz5egBvbEDIvtwDlrmPdL6nb8501SLmTOntnHQ2tYAYj3WicMRH+tQf8JKqs+2GgRnxEl3/bu2vQMisKS4ddNG+RaNjtQRsMYQ/ElLf+cqgN/+mQs49JxfEU9M7Ic1Fqx5QXv5KxeOAM7lG2S4ttpb6sdMqv9rdYo5oh18bo3fezfocuH6wBY6CJu78bDJY481A6DTXcFKt5S31zDfuYh/S9mClVaGXO0gQdK3D8BP1dETo9OY2gn/VW0raJyrf9BjBLyMfCCb2fdR1lZjuHifez1NJVDRDmFI9fMs/odrCFh2iX1bK5iyE4A+61HRotLKzT8eJp9i0gusTQch0y0IL7Rz5pNj1HMMmRAGv37o6OLtp1dZiRMZi9ZsVbef7QdEmb5KcK+grr7HXlQ1EbcV5xec8+/lV20vtF9m998J1Z0o3LNnbmWiORZnB1Vc5C3dFHXGUjBVbmn/ujHF2HLE0CbqhrzgPmHBu8TeMNiQen+bpZzYJ6lrWGjfQHSFCL6o6k9Ove9NdAX3oWmkFAQDF/SJxpsL4L5sSoF+uoaRuP+PXdS1K4+g37U5tqjj0wotBGy+8+vKLbCs13Kqzba6VZrYs/azxLx1KWEewFIuxusNXHIvAMOyrgAAe6AR+B/QCQEOz1H/A38hkNjHM6PPtEhD4PqNeA35gTHPnNn96YYTjm+Wqlbr+BIj9WVeOr3Bvx9upL9k7ESN1UIn00ew7BFstqVeNjp97EuG9vM67IKbUPCn4KCe9COJLngH1sEMW1kv7ITf2DN6j181mUyd3JkP6j7/auFvO2R79Ra3cgsLLTyu+gvPAjDV';
  const TEST_FMP4='eNrtVwtQE0cY3ssFIvggQDIFpQYcOnVqRUFKQSsJPjpxqtIq6vjoQDBJoSYkvRwRFXpBqaWRSqx2fABiVXzOFB2tDtWWUCmj1hG0tqJFFIWiUwcCWIxAst27HOOFAtVO39Nl975/d/9/H/+3u/kBAASpyVX6VIPuJQB4gEZUorT6yHAA+LVanc4IANBojSlK4JbwuwxgTH6cMHetvnUZGDTxkEEPSShWIHkZuYKZEx9k9KebV8gWgG3TKlMVSAjWKvvuy7XCBZUMjE9RaojeHmOqUsXVXIjqOrkiTalR0TrYdG1qmhoJIqOWGZS7hFClqy9ISajUnCUOSyc0wawbcQOZrEHySQNpUHJ09iuMy8MHdIAQ/ckRyns1xLORflR4WHhMWPjE8GBNanJGRFQkxyIAQnprSGs6Ns3qDRuA+C2E19dgQtrbzCe4bczbGPBIuYgXmuhJ9AqDnp2eLqJkkiDZ4Ui2CA0kaeAuDG1jOacuQvXVfRdvIJfrOKSVD8I9rz/Wsac+c9jSgbmXyAbi3qBLT+Nqzkd1JYd7T5Z7oUHrNugT8A7Os7y/24f3NHQJFb/aEuY6wq6lgiiVQck4HTeZTM8hH/ERPiMTu7w7my4eqMVDnLuwCXgiCeO50+fS+WPoA3KtUZVBu5YkGAScI8NN3H5eP/2KdCVJ73yxVkX2eiCESweikFDo9Rqu0YupGgO9qdCDpE7HuFzBGDODozuhRnfiZXQlJqGmOvSuMXRp1Slcl+vR+WPoIul2Hoh2tcsjaAe4DhsQkWol2WfF0SRBnw/cA8l8ZNLoOqwuO/YE9qLXY8QS+pmPxwwBQAV74PuZDwti56ObQ5DJ6F4bFnNYLGAxiMUJT4jjB8Cw38DIATDsT8KTLLaxNCP/DzmsRcTT3Kpycyb7mgEPP2oFsiXRtG+FcTuCRaXeb95wpUt1tE3cDpm4xCUkiUvqecDtAQW8yJKQ1xo8RPMOHZPGwuYNZcQsv1AsxC1FvjFTNGgGQ20Hhuwe4ztThGozcnebx6LMwu/Om/qbSo/FFtZG+4nk+sZxloazi0K+tnyaCM/Ae5QTwgrYDZ0n4UPiJ74lYpAiMlskN5qlpy5SKwtf2blu0y7B5hoiErSvHvGqCTU5W2Mc9XqmNjo+7mwNfu5uzEgQ3QDrBNcd1bgpGtxu39AkPLgg4XzVwo6dVHknbG1rXnLlVBnR6AQPa3xsiuI6AS0JqpJaTwfD4dmtQ6hbFbFdwK55/qZMErg2y3EWs+lRt6AMjPKqwSGY0iJTa9AHemIH4pzDBMjMc0T3Vz62pNYyzJY0tUGAbOuF1DqsBYfD389C9Ykr6Tq/2yI9o4ht9Gnb9joIwmIj1k4b5ZUzOiSLgqUW/w9qeloyAH77OxEQuPq8cyQKaj8stWPV85sKnr10BAiu3jCNJEs8Vd67OLfwP6KeBWF1Ox44edyxagCysmqxvC0FTaXc5ybor1K2Y3lF4mvNJhD75X3wbcnYSWMXuL2y/1TtblA113y/wwokiUaQOqvrveSt1pGKfe759N9gQ8H8K/zbpHTKTgC6uo/GLcor2vzNYdMAO/lf+1+vPc80hphjSYLQ/4VDRxdvP53RTZ1IXLR6K9F0rgdQ+eZi6d3M8ooOZ07xJNyRa8y84NMZXLw923mV33MnIOtE9p49c4tibOE436/wsmTZptAz9sypGnvT51Vya80RS0NcO5T4d8kyl1J7A2Fl/L1t9gJqn7K8MsG5nmoTSz8p7pkZf8+TavPvQt1IyQ/6zu+Km2DLhPvUtILr29uMxP0PdtHLLjqCfrHmOEKPT8u2U7D6zg8rt8D8TvupBseqelVMx5qPYtLXygP7FEx+OdJsEZn2AjA0uRYA2AGtwOdAlgzg8AL679TnewqJXRIbCjhDLL7rNuKlpnes6bak9g/Xn6CjKFhc3z1hg5WOxfJmVPr0wI1MK3RSpd121zP5COY/gtWO+KtW1sdepoAeSbNTehNKf5YeNJu8TVQbvAPLYaIjvxO2wC+ciZ3Hr7W2traIZt0v//izhB93pO41293SLSwg+7ieifDVBB2ijiMRYu6Rfp8Ik/8AY+JPripvcFUU3BK90XnaL40yOZ4=';
  let testFixture=null,testFixtureError=null,testFragment=null,testFragmentError=null;
  async function decodeTestFixture(encoded,length,digest){const compressed=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));const bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();if(bytes.byteLength!==length)throw Error('fixture size mismatch');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');if(hash!==digest)throw Error('fixture hash mismatch');return bytes;}
  async function prepareTestFixture(){try{testFixture=new Blob([await decodeTestFixture(TEST_MP4,3817,'26385e85c4d85c621cd58c3e4aab2f0e45e0af64281ec57a2b1ea641121f6ea6')],{type:'video/mp4'});}catch(e){testFixtureError=String(e?.message||e);}
    try{testFragment=await decodeTestFixture(TEST_FMP4,4073,'4ce51b011b59f1b8fa242106e0500eaaa0f85619b56cc1704787290655fb1586');}catch(e){testFragmentError=String(e?.message||e);}
    finally{const b=$('self-test'),full=$('full-self-test');if(full)full.disabled=false;}}
  if(isWorkspace){$('full-self-test').disabled=true;void prepareTestFixture();}
  function saveTest(){try{sessionStorage.setItem(TEST_KEY,JSON.stringify(selfTest));}catch(e){if(selfTest)selfTest.storageError=String(e?.name||e);}checkpoint();}
  function testSession(){try{return {type:navigator.audioSession?.type??null,state:navigator.audioSession?.state??null,activation:navigator.userActivation?.isActive??null,everActive:navigator.userActivation?.hasBeenActive??null,visibility:document.visibilityState};}catch{return {type:null,state:null};}}
  function testWav(seconds=17,frequency=220,amplitude=24){const rate=8000,n=rate*seconds,bytes=new ArrayBuffer(44+n*2),v=new DataView(bytes);const str=(off,t)=>{for(let i=0;i<t.length;i++)v.setUint8(off+i,t.charCodeAt(i));};str(0,'RIFF');v.setUint32(4,36+n*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(amplitude*Math.sin(2*Math.PI*frequency*i/rate)),true);return new Blob([bytes],{type:'audio/wav'});}
  function stopMediaTest(reason){const t=testActive;if(!t||t.cancelled)return;t.cancelled=reason||'cancelled';if(selfTest){selfTest.status='interrupted';selfTest.error=t.cancelled;saveTest();}if(t.live){if(audioOperation)finishAudio(audioOperation,'cancelled');pauseAll({source:'cleanup'});}for(const m of t.media)m.el.pause();if(t.ctx&&t.ctx.state!=='closed')void t.ctx.close().catch(()=>{});}
  // Integration test: use the existing player API and production control
  // transactions, not another local fixture. Explicit invocation only.
  async function runGridTest(loopOnly=false){
    if(testActive||!isWorkspace)return;
    const selected=activeStreams();if(selected.length<2||slots.some(s=>s.id&&!s.ready)){note('Self Test needs at least two ready YouTube videos');return;}
    if(document.hidden||mediaBusy()){note('Finish pending controls and keep this page visible');return;}
    const [a,b]=selected,priorPolicy=singleAudio,priorMix=mixRequested,priorSession=sessionInfo(),prior=selfTest,initial=sample();
    const baseline=prior?.suite==='live-youtube'?prior.baseline:prior?.status==='complete'?{version:prior.version,id:prior.id,counts:prior.counts,cases:prior.cases?.map(c=>({name:c.name,status:c.status,findings:c.findings??null}))}:prior?.baseline||null;
    rememberWatched(true);for(const s of selected)s.historyPlayed=false;const t={live:true,cancelled:null,media:[],ctx:null};testActive=t;
    selfTest={schema:'multiview.media-self-test.v1',version:VERSION,id:RUN+'-'+Date.now(),startedAt:new Date().toISOString(),status:'running',suite:'live-youtube',testPolicy:loopOnly?'controlled-independent':priorPolicy?'single':'independent',sessionBefore:priorSession,baseline,beforeGrid:initial,frameSessions:selected.map(s=>({slot:slots.indexOf(s)+1,configuration:s.frameSessionResult||null})),cases:[],limitations:['Uses actual selected YouTube embeds and production controls; clock and mute state, not physical speaker audio.','Playback positions change. Leaves players paused; restores requested initial mute states and audio policy.','No retries. Autoplay, ads, buffering, network and provider restrictions may block a stage.']};
    menu.hidden=true;more.setAttribute('aria-expanded','false');const strip=node('div',{class:'mv-lab-progress',role:'status'},'Self Test · YouTube');const cancel=tool('test-stop','Stop test','Stop live playback test');const bar=node('div',{class:'mv-lab'});bar.append(strip,cancel);panel.insertBefore(bar,grid);
    const buttons=[...toolbar.querySelectorAll('button')].filter(x=>x!==$('report')),disabled=buttons.map(x=>x.disabled);buttons.forEach(x=>x.disabled=true);
    const previousInert=grid.inert,previousInspectorInert=inspector.inert,previousAnchorInert=anchor.inert;grid.inert=true;inspector.inert=true;anchor.inert=true;for(const s of slots)if(s.captionLane)s.captionLane.inert=true;cancel.onclick=()=>stopMediaTest('user cancelled');
    const onHidden=()=>{if(document.hidden)stopMediaTest('page hidden');};const onLeave=()=>stopMediaTest('pagehide');document.addEventListener('visibilitychange',onHidden);window.addEventListener('pagehide',onLeave);
    function check(){if(t.cancelled||document.hidden||selected.some(s=>!s.ready||!initial.some(p=>p.slot===slots.indexOf(s)+1&&p.token===s.token&&p.id===s.id)))throw Error(t.cancelled||'player replaced or page hidden');}
    const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)).then(check);
    async function until(fn,ms=6000){const end=performance.now()+ms;do{check();if(fn())return true;await sleep(100);}while(performance.now()<end);return false;}
    const state=s=>call(s,'getPlayerState'),muted=s=>call(s,'isMuted'),slot=s=>slots.indexOf(s)+1;
    async function windowEvidence(c,expectedRunning,expectedPaused=[],ms=1200){
      const before=sample(),sessionBefore=sessionInfo();await sleep(ms);const after=sample(),sessionAfter=sessionInfo();
      const results=selected.map(s=>{const x=before.find(v=>v.slot===slot(s)),y=after.find(v=>v.slot===slot(s)),delta=Number.isFinite(x.time)&&Number.isFinite(y.time)?finite(y.time-x.time):null;const want=expectedRunning.includes(s)?'playing':expectedPaused.includes(s)?'paused':'unconstrained';return {slot:slot(s),want,state:y.state,muted:y.muted,delta,ok:want==='playing'?y.state===1&&delta!==null&&delta>.15:want==='paused'?y.state===2&&delta!==null&&Math.abs(delta)<.2:true};});
      c.windows.push({before,after,sessionBefore,sessionAfter,results,allAdvanced:results.every(x=>x.ok)});return results.every(x=>x.ok);
    }
    async function stage(name,fn){check();const c={name,status:'running',windows:[],startedAt:new Date().toISOString()};selfTest.cases.push(c);strip.textContent='Self Test · '+name;saveTest();try{await fn(c);}catch(e){c.status=t.cancelled?'interrupted':'error';c.reason=String(e?.message||e);throw e;}finally{c.endedAt=new Date().toISOString();saveTest();}return c.status==='pass';}
    async function tx(c,s,method,args=[],options={}){const seq=operationSequence;transportAction(s,'self-test',method,args,options);if(operationSequence===seq){c.reason='Production operation was not admitted';return false;}const n=operationSequence;const settled=await until(()=>!s.pending,12000);c.operation=s.lastTransportOutcome||null;return settled&&c.operation?.number===n&&c.operation.outcome==='confirmed';}
    async function focus(c,s){if(muted(s)===false&&selected.every(x=>x===s||muted(x)===true))return true;if(muted(s)!==true)return false;const seq=operationSequence;audio(slots.indexOf(s));if(operationSequence===seq)return false;const n=operationSequence;const settled=await until(()=>!audioOperation,5000);c.operation=s.lastAudioOutcome||null;return settled&&c.operation?.number===n&&c.operation.outcome==='confirmed'&&selected.every(x=>muted(x)===(x!==s));}
    async function seek(c,s){const now=call(s,'getCurrentTime'),duration=call(s,'getDuration');if(!Number.isFinite(now)||!Number.isFinite(duration)||duration<10){c.status='blocked';c.reason='Seek needs a finite video of at least 10 seconds';return;}const to=now+10<duration-3?now+10:Math.max(0,now-10);c.seekTo=to;const ok=await tx(c,s,'seekTo',[to,true]);const moved=await windowEvidence(c,selected);c.status=ok&&moved?'pass':'fail';}
    async function nativeLoopExperiment(){
      const capable=s=>Number.isFinite(call(s,'getDuration'))&&call(s,'getDuration')>=30&&['cuePlaylist','setLoop','getPlaylist','cueVideoById'].every(k=>typeof s.player?.[k]==='function');
      const target=selected.find(s=>s.loop&&capable(s))||selected.find(capable),peer=selected.find(s=>s!==target&&capable(s));
      if(!target||!peer){await stage('Loop preconditions',async c=>{c.status='blocked';c.reason='Need two ready finite videos of at least 30 seconds with playlist API';});return;}
      const pair=[target,peer],others=selected.filter(s=>!pair.includes(s)),originals=pair.map(s=>({s,old:initial.find(x=>x.slot===slot(s)),startupMuted:s.startupMuted}));
      const targetDuration=call(target,'getDuration'),start=Math.max(0,targetDuration-7),peerStart=0;
      const variants=[['external',true],['native',true],['native',false],['external',false]];
      selfTest.loopDesign={target:slot(target),peer:slot(peer),targetId:target.id,peerId:peer.id,start,peerStart,volume:30,rate:1,category:'ambient',order:variants.map(([method,muted])=>({method,muted})),notes:['Both players use the same mute condition, positive volume and rate. All other players paused and muted.','External control invokes the exact production loop transport after ENDED; native needs no boundary command.','Fresh cue and verified moving clocks for every trial; no automatic retries; audible means API unmuted, not measured speaker output.','Fixed order and reused iframes; buffering, provider state and carryover can still vary.']};
      const changed=new Set();singleAudio=false;mixRequested=true;configureSession('loop-test');audioLabel();
      function rowFor(rows,s){return rows.find(x=>x.slot===slot(s));}
      function expected(row,want){return row?.state===1&&row.muted===want&&row.volume===30&&row.speed===1&&Number.isFinite(row.time);}
      async function prepare(c,method,want){
        pauseAll({source:'cleanup'});
        if(!await until(()=>selected.every(s=>![1,3].includes(state(s))),3000))return 'Pause not confirmed';
        selected.forEach(s=>call(s,'mute'));
        if(!await until(()=>selected.every(s=>muted(s)===true),2500))return 'Mute reset not confirmed';
        if(sessionInfo().type!=='ambient')return 'Ambient category not established';
        for(const s of pair){
          changed.add(s);call(s,'setLoop',false);
          if(s===target&&method==='native')call(s,'cuePlaylist',{playlist:[s.id],index:0,startSeconds:start});
          else call(s,'cueVideoById',{videoId:s.id,startSeconds:s===target?start:peerStart});
          if(!await until(()=>state(s)===5,7000))return 'Cue not confirmed for slot '+slot(s);
          if(s===target&&method==='native'){const p=call(s,'getPlaylist');if(!Array.isArray(p)||p.length!==1||p[0]!==s.id)return 'Native playlist identity not confirmed';call(s,'setLoop',true);}
          call(s,'mute');call(s,'setVolume',30);call(s,'setPlaybackRate',1);
          if(!await until(()=>muted(s)===true&&call(s,'getVolume')===30&&call(s,'getPlaybackRate')===1,2500))return 'Volume/rate/mute reset not confirmed for slot '+slot(s);
        }
        // Start the peer first; the target has only seven seconds left.
        if(!await tx(c,peer,'playVideo',[],{wantAudio:!want}))return 'Peer playback admission failed';
        if(!await until(()=>state(peer)===1&&muted(peer)===want,2500))return 'Peer audio state not established';
        if(!await tx(c,target,'playVideo',[],{wantAudio:!want}))return 'Target playback admission failed';
        const before=sample();await sleep(650);const after=sample();c.preparation={before,after,session:sessionInfo()};
        const ready=pair.every(s=>expected(rowFor(before,s),want)&&expected(rowFor(after,s),want)&&rowFor(after,s).time-rowFor(before,s).time>.2);
        const x=rowFor(after,target);
        if(!ready||rowFor(after,peer).time>12||x.time<start-1||x.time>targetDuration-1.5||Math.abs(x.duration-targetDuration)>2||others.some(s=>[1,3].includes(state(s))||muted(s)!==true)||sessionInfo().type!=='ambient')return 'Matched moving clocks, near-end position, volume, rate, mute or category not established';
        return null;
      }
      try{
        for(const [method,want] of variants){
          await stage('Loop · '+method+' · '+(want?'muted':'audible'),async c=>{
            c.variant=method;c.expectedMuted=want;c.findings={samples:[],wrap:null};
            const blocked=await prepare(c,method,want);
            if(blocked){c.status='blocked';c.reason=blocked;c.findings.blockedSnapshot=sample();c.findings.session=sessionInfo();return;}
            const before=sample(),boundaryAt=performance.now(),commandAt=commandSequence,seqAt=sequence;let seenEnd=false,wrapped=false,first=null,peerInterrupted=false,conditionLost=false,restart=null,restartIssued=false;
            while(performance.now()-boundaryAt<18000){
              check();const rows=sample(),x=rowFor(rows,target),p=rowFor(rows,peer),now=x.time;
              c.findings.samples.push({ms:Math.round(performance.now()-boundaryAt),target:x,peer:p,category:sessionInfo().type});
              if(![1,3].includes(p.state))peerInterrupted=true;
              if(sessionInfo().type!=='ambient'||p.muted!==want||p.volume!==30||p.speed!==1||others.some(s=>[1,3].includes(state(s))||muted(s)!==true))conditionLost=true;
              if(Number.isFinite(now)&&now>=targetDuration-3)seenEnd=true;
              if(method==='external'&&seenEnd&&x.state===0&&!restartIssued){restartIssued=true;const previous=operationSequence;transportAction(target,'loop','playVideo',[],{wantAudio:!want});restart=operationSequence>previous?operationSequence:null;}
              if(seenEnd&&Number.isFinite(now)&&now<8){wrapped=true;if(x.state===1&&x.muted===want){if(first===null)first=now;else if(now-first>.5&&!target.pending)break;}}
              await sleep(200);
            }
            const after=sample(),x=rowFor(after,target),p=rowFor(after,peer),p0=rowFor(before,peer),advanced=first!==null&&x.state===1&&x.time-first>.5;
            const events=journal.events.filter(e=>e.seq>seqAt),complete=journal.events[0]?.seq<=seqAt+1;
            const peerPause=events.some(e=>e.slot===slot(peer)&&(e.kind==='frame.media.pause'||e.kind==='player.state'&&e.state===2));
            const peerAdvanced=Number.isFinite(p.time)&&Number.isFinite(p0.time)&&p.time-p0.time>Math.max(.5,(performance.now()-boundaryAt)/1000*.5);
            const commands=commandSequence-commandAt,confirmed=method==='native'?commands===0:restart!==null&&target.lastTransportOutcome?.number===restart&&target.lastTransportOutcome.outcome==='confirmed';
            const targetCondition= x.muted===want&&x.volume===30&&x.speed===1;
            const targetMuteStable=method==='external'||c.findings.samples.every(r=>r.target.muted===want);
            c.findings.wrap={seenEnd,wrapped,advanced,peerInterrupted:peerInterrupted||peerPause,peerAdvanced,targetCondition,targetMuteStable,conditionLost,commandsDuringBoundary:commands,operationConfirmed:confirmed,eventWindowComplete:complete,elapsedMs:Math.round(performance.now()-boundaryAt)};
            c.windows.push({before,after});
            c.status=!complete?'blocked':seenEnd&&wrapped&&advanced&&peerAdvanced&&!peerInterrupted&&!peerPause&&!conditionLost&&targetCondition&&targetMuteStable&&confirmed?'pass':'fail';
            c.reason=c.status==='pass'?'Verified wrap and advancement with peer continuity and matched audio conditions':c.status==='blocked'?'Boundary event evidence truncated':'See boundary findings; preparation was verified';
          });
        }
      }finally{
        // Cleanup does not use cancellation-sensitive until(). Verify the cue
        // restoration before the outer suite restores original mute states.
        pauseAll({source:'cleanup'});const restore=[];
        for(const {s,old,startupMuted} of originals){
          if(!changed.has(s)||!s.ready||!old||s.id!==old.id||s.token!==old.token)continue;
          call(s,'mute');call(s,'setLoop',false);call(s,'cueVideoById',{videoId:old.id,startSeconds:Math.max(0,old.time||0)});
          const cued=await new Promise(resolve=>waitObserved(()=>state(s)===5,resolve,5000));
          if(Number.isFinite(old.volume))call(s,'setVolume',old.volume);if(Number.isFinite(old.speed))call(s,'setPlaybackRate',old.speed);s.startupMuted=startupMuted;
          const restored=await new Promise(resolve=>waitObserved(()=>call(s,'getVolume')===old.volume&&call(s,'getPlaybackRate')===old.speed,resolve,2500));
          restore.push({slot:slot(s),cued,volumeRateRestored:restored,requestedTime:old.time,observedTime:call(s,'getCurrentTime')});
        }
        selfTest.loopRestore=restore;selfTest.loopComparison=variants.map(([method,muted])=>({method,muted,status:selfTest.cases.find(c=>c.variant===method&&c.expectedMuted===muted)?.status||'not-run'}));saveTest();
      }
    }
    async function independentComparison(){
      selfTest.experiment='live-seek-v2';
      const selectedRows=rows=>rows.filter(x=>selected.some(s=>slot(s)===x.slot));
      const category=sessionInfo().type;
      const stableCategory=()=>sessionInfo().type===category;
      const order=['silent','muted-control','silent','direct'];
      selfTest.design={category,target:slot(b),seekDistanceSeconds:15,order,notes:['Use moving players, no forced pause or rewind between trials.','Hold the user-selected page category; no ambient ablation.','Same target, signed seek distance and playback rates; positions, decoder buffers and prior history vary.','Candidate first; known disruptive direct control last to avoid contaminating candidate trials. Prior v0.2.13 direct controls and v0.2.14 muted control are historical evidence.']};
      const mutePattern=(targetMuted)=>selected.every(s=>muted(s)===(s===b&&targetMuted));
      const categoryObserved=c=>stableCategory()&&c.windows.every(w=>w.sessionBefore.type===category&&w.sessionAfter.type===category);
      const frameSnapshot=()=>selected.map(s=>({slot:slot(s),last:s.frameEvidence||null,configuration:s.frameSessionResult||null}));
      const checkMoving=async(c,ms=1200)=>await windowEvidence(c,selected,[],ms);
      selfTest.category=sessionInfo();saveTest();
      if(!['auto','ambient'].includes(category)||selected.some(s=>!Number.isFinite(call(s,'getDuration'))||call(s,'getDuration')<35)){
        await stage('Live seek preconditions',async c=>{c.status='blocked';c.reason='Requires a known auto/ambient category and seekable videos at least 35 seconds long';});return;
      }
      const signedDistance=call(b,'getCurrentTime')+80<call(b,'getDuration')?15:-15;
      selfTest.design.seekDistanceSeconds=signedDistance;
      async function setTestMute(c,s,want){
        if(muted(s)===want)return true;
        const seq=operationSequence;audio(slots.indexOf(s));const n=operationSequence;
        if(n===seq||!await until(()=>!audioOperation,5000)||s.lastAudioOutcome?.number!==n||s.lastAudioOutcome.outcome!=='confirmed')return false;
        // A mute ACK is not playback authorization. Observe actual clocks
        // after the transition, before changing another source.
        return await checkMoving(c,1000)&&stableCategory()&&muted(s)===want;
      }
      async function prepare(c,targetMuted,first){
        c.preparation={started:sample(),session:sessionInfo(),frames:frameSnapshot()};
        if(!stableCategory())return 'Page category changed';
        if(first&&!selected.every(s=>state(s)===1)){
          // Same muted-start sequence that passed v0.2.13, without rewinding
          // paused elements or unmuting immediately on a Playing report.
          // Do not command a stuck native-paused/API-buffering player.
          if(selected.some(s=>state(s)===3&&s.frameEvidence?.paused===true))return 'Player is already stuck: native paused / API buffering; seek once to recover';
          pauseAll({source:'cleanup'});if(!await until(()=>selected.every(s=>![1,3].includes(state(s))),2500))return 'Initial pause not confirmed';
          selected.forEach(s=>call(s,'mute'));if(!await until(()=>selected.every(s=>muted(s)===true),2500))return 'Initial mute not confirmed';
          for(const s of selected){call(s,'playVideo');if(!await until(()=>state(s)===1,7000))return 'Muted startup not admitted';}
        }
        if(!selected.every(s=>state(s)===1)||!await checkMoving(c,1200))return 'Moving clocks not established before audio changes';
        // Mute the positive-control target before any other unmute.
        if(targetMuted&&!await setTestMute(c,b,true))return 'Control target mute not confirmed with moving clocks';
        for(const s of [...selected].reverse()){
          if(s===b&&targetMuted)continue;
          if(!await setTestMute(c,s,false))return 'Unmute interrupted playback or was not confirmed';
        }
        const beforeMute=mutePattern(targetMuted);
        const moving=await checkMoving(c,1000);
        const w=c.windows.at(-1);
        const expected=rows=>selectedRows(rows).every(x=>x.muted===(x.slot===slot(b)&&targetMuted)&&Number.isFinite(x.volume)&&x.volume>0&&x.speed===initial.find(v=>v.slot===x.slot)?.speed);
        c.preparation.precondition={moving,mutedBefore:beforeMute,expectedBefore:expected(w.before),expectedAfter:expected(w.after),category:categoryObserved(c)};
        if(!moving||!beforeMute||!mutePattern(targetMuted)||!expected(w.before)||!expected(w.after)||!categoryObserved(c))return 'Matched moving/mute/category precondition missing';
        return null;
      }
      async function trial(c,variant,first){
        const targetMuted=variant==='muted-control';c.variant=variant;c.expectedMuted=targetMuted;
        const blocked=await prepare(c,targetMuted,first);
        if(blocked){c.status='blocked';c.reason=blocked;return;}
        const now=call(b,'getCurrentTime'),duration=call(b,'getDuration'),destination=now+signedDistance;
        if(!Number.isFinite(destination)||destination<1||destination>duration-5){c.status='blocked';c.reason='Insufficient remaining seek range';return;}
        c.destination=destination;c.beforeSeek=sample();c.beforeFrames=frameSnapshot();c.sessionAtSeek=sessionInfo();c.seekDistance=finite(destination-call(b,'getCurrentTime'));
        // One intervention. The candidate executes the exact bounded transport
        // branch intended for a future production change, not a mock.
        const seqStart=sequence;
        const ok=await tx(c,b,'seekTo',[destination,true],{silentSeek:variant==='silent'});
        const moving=await windowEvidence(c,selected,[],1800);
        c.afterFrames=frameSnapshot();c.sessionAtEnd=sessionInfo();
        const after=c.windows.at(-1);
        const oldEvents=journal.events.filter(e=>e.seq>seqStart);
        c.interventionEventsTruncated=journal.events[0]?.seq>seqStart+1;
        c.interventionEvents=oldEvents.filter(e=>/^(command\.dispatched|player\.state|frame\.media\.(pause|playing|seeking|seeked|volumechange)|transport\.|audio\.session\.)/.test(e.kind)).map(e=>({seq:e.seq,ms:e.ms,kind:e.kind,slot:e.slot??null,method:e.method??null,args:e.args??null,state:e.state??null,operation:e.operation??null,evidence:e.evidence??null,peerProgress:e.peerProgress??null,lostPeers:e.lostPeers??null,session:e.session??e.parentSession??null}));
        const expected=rows=>selectedRows(rows).every(x=>x.muted===(x.slot===slot(b)&&targetMuted)&&x.volume===c.beforeSeek.find(v=>v.slot===x.slot)?.volume);
        const targetAt=after.after.find(x=>x.slot===slot(b));
        const targetReached=Number.isFinite(targetAt?.time)&&targetAt.time>=destination-.75&&targetAt.time<=destination+8;
        const peers=selected.filter(s=>s!==b).map(s=>slot(s));
        const peerPause=c.interventionEvents.some(e=>peers.includes(e.slot)&&(e.kind==='frame.media.pause'||e.kind==='player.state'&&e.state===2));
        c.findings={operationConfirmed:ok,targetReached,allClocksAdvance:moving,muteStatesPreserved:expected(after.before)&&expected(after.after),noPeerPause:!peerPause,categoryStable:categoryObserved(c),eventWindowComplete:!c.interventionEventsTruncated};
        c.status=!c.findings.categoryStable||!c.findings.eventWindowComplete?'blocked':Object.values(c.findings).every(Boolean)?'pass':'fail';
        c.reason=c.status==='pass'?'Target reached destination; all peers advanced without a pause, expected mute states retained':c.status==='blocked'?'Category drift or incomplete intervention evidence':'See individual findings and native event timing';
      }
      for(let i=0;i<order.length;i++){
        const variant=order[i];await stage('Seek '+(i+1)+'/'+order.length+' · '+variant,c=>trial(c,variant,i===0));
        // Never repeat an invalid setup or attempt to restart a lost peer.
        if(selfTest.cases.at(-1).status!=='pass')break;
      }
      const rows=selfTest.cases;
      const positive=rows.find(c=>c.variant==='muted-control');
      const direct=rows.filter(c=>c.variant==='direct'),silent=rows.filter(c=>c.variant==='silent');
      selfTest.comparison={positiveControl:positive?.status??null,direct:direct.map(c=>c.status),silent:silent.map(c=>c.status),candidateSupported:positive?.status==='pass'&&direct.length===1&&silent.length===2&&direct.every(c=>c.status==='fail'&&c.findings?.noPeerPause===false&&c.findings?.targetReached)&&silent.every(c=>c.status==='pass'),interpretation:'Two passing silent seeks plus passing muted control and reproduced direct peer pause support the candidate. Direct is deliberately last; not a counterbalanced experiment. Prior matched category controls supplement this result.'};
    }
    try{
      if(loopOnly){selfTest.experiment='controlled-loop-v2';await nativeLoopExperiment();}
      else if(!priorPolicy){trace('self-test.live.start',{slots:selected.map(slot),before:initial,policy:'independent'});await independentComparison();}
      else{
      singleAudio=true;audioLabel();trace('self-test.live.start',{slots:selected.map(slot),before:initial});
      const start=await stage('Muted concurrent playback',async c=>{
        // If already muted, these play commands execute within the initiating click.
        if(selected.some(s=>muted(s)!==true)){selected.forEach(s=>call(s,'mute'));if(!await until(()=>selected.every(s=>muted(s)===true),2500)){c.status='blocked';c.reason='Mute acknowledgement missing';return;}}
        selected.forEach(s=>call(s,'playVideo'));
        if(!await until(()=>selected.every(s=>state(s)===1),10000)){c.status='blocked';c.reason='YouTube playback did not start in every selected iframe';return;}
        c.status=await windowEvidence(c,selected)?'pass':'fail';
      });
      if(start){
        const focused=await stage('Listen to A without stopping peers',async c=>{const ok=await focus(c,a);const moving=await windowEvidence(c,selected);c.status=ok&&moving?'pass':'fail';});
        if(focused){
          const paused=await stage('Pause B; A continues',async c=>{const ok=await tx(c,b,'pauseVideo');const moving=await windowEvidence(c,selected.filter(x=>x!==b),[b]);c.status=ok&&moving?'pass':'fail';});
          if(paused){
            const resumed=await stage('Resume muted B',async c=>{const ok=await tx(c,b,'playVideo');const moving=await windowEvidence(c,selected);c.status=ok&&moving?'pass':'fail';});
            if(resumed){await stage('Seek muted B',c=>seek(c,b));
              if(selected.every(s=>state(s)===1)){
                const switched=await stage('Switch audio focus to B',async c=>{const ok=await focus(c,b);const moving=await windowEvidence(c,selected);c.status=ok&&moving?'pass':'fail';});
                if(switched){
                  const p=await stage('Pause audible B; peers continue',async c=>{const ok=await tx(c,b,'pauseVideo');const moving=await windowEvidence(c,selected.filter(x=>x!==b),[b]);c.status=ok&&moving?'pass':'fail';});
                  if(p){const q=await stage('Resume audible B via silent admission',async c=>{const ok=await tx(c,b,'playVideo');const moving=await windowEvidence(c,selected);c.status=ok&&moving&&muted(b)===false?'pass':'fail';});if(q)await stage('Seek audible B',c=>seek(c,b));}
                }
              }
            }
          }
        }
      }
      }
      selfTest.status='complete';
    }catch(e){selfTest.status=t.cancelled?'interrupted':'error';selfTest.error=String(e?.message||e);}
    finally{
      document.removeEventListener('visibilitychange',onHidden);window.removeEventListener('pagehide',onLeave);
      if(audioOperation)finishAudio(audioOperation,'cancelled');pauseAll({source:'cleanup'});selfTest.final=sample();
      // Restore mute preferences only after requesting pause; never restart.
      const paused=await new Promise(resolve=>waitObserved(()=>selected.every(s=>![1,3].includes(state(s))),resolve,1800));
      if(paused)for(const s of selected){const old=initial.find(x=>x.slot===slot(s)&&x.token===s.token);if(typeof old?.muted==='boolean')call(s,old.muted?'mute':'unMute');}
      singleAudio=priorPolicy;if(mixRequested!==priorMix){mixRequested=priorMix;configureSession('self-test-restore');}audioLabel();selfTest.cleanup={pauseConfirmed:paused,muteRestoreRequested:paused,policyRestored:true,sessionRequestRestored:mixRequested===priorMix,sessionAfter:sessionInfo(),positionsChanged:true};
      selfTest.counts={};for(const c of selfTest.cases)selfTest.counts[c.status]=(selfTest.counts[c.status]||0)+1;
      selfTest.cleanup.muteRestoreConfirmed=paused&&await new Promise(resolve=>waitObserved(()=>selected.every(s=>{const old=initial.find(x=>x.slot===slot(s)&&x.token===s.token);return typeof old?.muted==='boolean'&&muted(s)===old.muted;}),resolve,2500));selfTest.cleanup.finalObserved=sample();selfTest.cleanup.apiBufferingNativePaused=selected.filter(s=>state(s)===3&&s.frameEvidence?.paused===true).map(slot);
      selfTest.endedAt=new Date().toISOString();testActive=null;bar.remove();grid.inert=previousInert;inspector.inert=previousInspectorInert;anchor.inert=previousAnchorInert;for(const s of slots)if(s.captionLane)s.captionLane.inert=false;buttons.forEach((x,i)=>x.disabled=disabled[i]);refreshUI();refreshControls();paintSession();saveTest();trace('self-test.live.end',{counts:selfTest.counts,status:selfTest.status});note('Self Test '+selfTest.status+' · '+Object.entries(selfTest.counts).map(([k,v])=>v+' '+k).join(' · ')+(selfTest.cleanup.apiBufferingNativePaused.length?' · Seek stuck video to recover':'')+' · Report');
    }
  }
  async function runMediaTest(full=false){
    if(testActive||!isWorkspace)return;
    if(!testFixture){selfTest={schema:'multiview.media-self-test.v1',version:VERSION,status:'blocked',error:testFixtureError||'fixture still loading'};saveTest();note('Self Test unavailable — see Report');return;}
    if(document.hidden||mediaBusy()){note('Finish pending controls and keep this page visible');return;}
    const previous=selfTest;const baseline=previous?.baseline||(previous?.status==='complete'&&previous?.cases?.some(c=>c.name==='Ambient plus 4 persistent Pocket audio outputs')?{version:previous.version,id:previous.id,endedAt:previous.endedAt,counts:previous.counts,cases:previous.cases.map(c=>({name:c.name,status:c.status,findings:c.findings??null}))}:null);const focused=!full;
    const beforeGrid=sample();pauseAll({source:'cleanup'});menu.hidden=true;more.setAttribute('aria-expanded','false');
    const lab=node('div',{class:'mv-lab'});const progress=node('div',{class:'mv-lab-progress',role:'status'},'Preparing local media…');const display=node('div',{class:'mv-lab-media'});const cancel=tool('test-stop','Stop test','Cancel and clean up test media');lab.append(progress,display,cancel);panel.insertBefore(lab,grid);grid.hidden=true;
    const t={cancelled:null,media:[],urls:[],ctx:null,lab,stage:'setup',events:[],originalType:testSession().type};
    testActive=t;cancel.onclick=()=>stopMediaTest('user cancelled');
    const guardedButtons=[...toolbar.querySelectorAll('button')].filter(b=>b!==$('report'));guardedButtons.forEach(b=>b.disabled=true);const localInspectorInert=inspector.inert,localAnchorInert=anchor.inert;inspector.inert=true;anchor.inert=true;for(const s of slots)if(s.captionLane)s.captionLane.inert=true;
    selfTest={schema:'multiview.media-self-test.v1',version:VERSION,id:RUN+'-'+Date.now(),startedAt:new Date().toISOString(),status:'running',suite:focused?'isolated-transport':'full',baseline,fixture:{bytes:3817,video:'H.264 16x16, 4s',audio:'AAC 1kHz; generated quiet tone',warm:'Pocket 17s WAV',fragmentedBytes:testFragment?.byteLength??null,fragmentError:testFragmentError},environment:{ua:navigator.userAgent,initial:testSession(),canPlay:document.createElement('video').canPlayType('video/mp4; codecs="avc1.42C00A, mp4a.40.2"')},beforeGrid,cases:[],events:t.events,limitations:['Native local media, not YouTube audio extraction.','A Web Audio source is measured at its analyser, not physical speaker output.','Autoplay or interruption can block a stage; blocked and failed are distinct.','Test pauses the grid and leaves it paused. No automatic restart.','The ordinary Report also contains separate live YouTube frame/command evidence.']};
    function evt(kind,detail={}){t.events.push({ms:Math.round(performance.now()),case:t.stage,kind,...detail});if(t.events.length>1000){t.events.shift();selfTest.droppedEvents=(selfTest.droppedEvents||0)+1;}}
    function assertRunning(){if(t.cancelled||document.hidden)throw Error(t.cancelled||'page hidden');}
    function sleep(ms){return new Promise(resolve=>setTimeout(resolve,ms)).then(assertRunning);}
    function mediaInfo(m){const e=m.el;return {name:m.name,paused:e.paused,muted:e.muted,volume:e.volume,time:finite(e.currentTime),duration:finite(e.duration),readyState:e.readyState,networkState:e.networkState,ended:e.ended,error:e.error?.code??null};}
    function snap(targets=t.media){return {at:Math.round(performance.now()),session:testSession(),context:t.ctx?{state:t.ctx.state,time:finite(t.ctx.currentTime)}:null,media:targets.map(mediaInfo)};}
    function newMedia(name,kind,url){const e=document.createElement(kind);if(url)e.src=url;e.loop=true;e.preload='auto';e.playsInline=true;e.setAttribute('playsinline','');e.muted=true;e.volume=1;e.controls=false;const m={name,el:e};t.media.push(m);for(const k of ['loadedmetadata','play','playing','pause','waiting','stalled','seeking','seeked','volumechange','error'])e.addEventListener(k,()=>{if(testActive===t)evt('media.'+k,{...mediaInfo(m),session:testSession()});});if(kind==='video')display.append(e);else {e.hidden=true;lab.append(e);}return m;}
    function requestPlay(m){const e=m.el;evt('play.request',{name:m.name,session:testSession()});let p;try{p=e.play();}catch(err){evt('play.rejected',{name:m.name,error:String(err?.name||err)});return Promise.resolve({name:m.name,ok:false,error:String(err?.name||err)});}return Promise.race([Promise.resolve(p).then(()=>({name:m.name,ok:true}),err=>({name:m.name,ok:false,error:String(err?.name||err)})),new Promise(resolve=>setTimeout(()=>resolve({name:m.name,ok:false,error:'play promise timeout'}),3500))]).then(res=>{evt('play.result',res);return res;});}
    function pause(m){evt('pause.request',{name:m.name});m.el.pause();}
    function mode(type){try{if(navigator.audioSession)navigator.audioSession.type=type;const effective=testSession();evt('session.request',{requested:type,effective});return effective.type===type;}catch(e){evt('session.error',{requested:type,error:String(e?.message||e)});return false;}}
    function setAudio(m,muted,volume=1){m.el.volume=volume;m.el.muted=muted;evt('audio.setting',{name:m.name,requested:{muted,volume},actual:mediaInfo(m)});}
    function delta(a,b){if(!Number.isFinite(a.time)||!Number.isFinite(b.time))return null;let d=b.time-a.time;if(d<-.5&&a.duration>0)d+=a.duration;return finite(d);}
    async function windowSample(label,targets,ms=900){const a=targets.map(mediaInfo),sa=snap(targets);await sleep(ms);const b=targets.map(mediaInfo),sb=snap(targets);const clocks=b.map((x,i)=>({name:x.name,delta:delta(a[i],x),paused:x.paused,muted:x.muted,advanced:delta(a[i],x)>.15}));return {label,elapsedMs:sb.at-sa.at,before:sa,after:sb,clocks,allAdvanced:clocks.length>0&&clocks.every(x=>x.advanced&&!x.paused)};}
    function allAdvance(w){return w.clocks.length>0&&w.clocks.every(x=>x.advanced&&!x.paused);}
    async function runCase(name,fn){assertRunning();t.stage=name;const c={name,status:'running',startedAt:new Date().toISOString(),windows:[],requests:[]};selfTest.cases.push(c);progress.textContent='Self Test '+selfTest.cases.length+'/'+(focused?5:16)+' · '+name;evt('case.start',{name});saveTest();try{await fn(c);if(c.status==='running')c.status='observed';}catch(e){c.status=t.cancelled||document.hidden?'interrupted':'error';c.error=String(e?.message||e);}finally{c.endedAt=new Date().toISOString();evt('case.end',{name,status:c.status});saveTest();}assertRunning();}
    const stopAll=()=>t.media.forEach(m=>{if(!m.el.paused)pause(m);else m.el.pause();});
    async function reset(type){stopAll();const accepted=mode(type);const c=selfTest.cases.at(-1);if(c){c.requestedSession=type;c.sessionAccepted=accepted;}await sleep(220);for(const m of t.media){try{m.el.currentTime=0;}catch{}if(!m.el.muted||m.el.volume!==1)setAudio(m,true);}}
    function verdict(c,windows,requests){if(requests.some(x=>!x.ok)){c.status='blocked';c.reason='One or more play requests rejected or timed out; see individual clock windows and error names';}else if(c.sessionAccepted===false){c.status='unsupported';c.reason='Requested AudioSession category was not confirmed; clock observations retained';}else{c.status=windows.every(allAdvance)?'pass':'fail';c.reason=c.status==='pass'?'All required clocks advanced':'One or more required media clocks stopped or paused';}}
    const vu=URL.createObjectURL(testFixture),au=URL.createObjectURL(testWav()),su=URL.createObjectURL(testWav(4,1000,400));t.urls.push(vu,au,su);
    const videos=focused?[]:[newMedia('video-A','video',vu),newMedia('video-B','video',vu),newMedia('video-C','video',vu),newMedia('video-D','video',vu)];
    const warm=focused?[]:Array.from({length:4},(_,i)=>newMedia('warm-'+(i+1),'audio',au));
    const split=focused?[]:[newMedia('separate-audio-A','audio',su),newMedia('separate-audio-B','audio',su)];
    const methods=['after-pause','zero-after-pause','before-pause','all-before-pause','single-focus'];
    const prepared=new Map(methods.map((method,i)=>[method,[newMedia('native-'+(i+1)+'A','video',vu),newMedia('native-'+(i+1)+'B','video',vu)]]));
    const primeResults={};
    for(const [method,ms] of prepared){for(const m of ms){setAudio(m,false);setAudio(m,true);}evt('gesture.mute-prime',{method,session:testSession()});}
    // Start the fresh audible pair during the initiating click, before warming
    // any auxiliary audio. This directly tests the initial-concurrency observation.
    // Subsequent play() calls use real APIs; gesture-policy blocks are evidence.
    const pair=videos.slice(0,2);t.stage=focused?'gesture priming of isolated muted pairs':'fresh audible startup';const initialAmbient=mode('ambient');if(!focused)pair.forEach(m=>setAudio(m,false));const initialGrid=sample();const priming=focused?[...prepared.entries()].flatMap(([method,ms])=>ms.map(m=>requestPlay(m).then(res=>{pause(m);(primeResults[method]??=[]).push(res);return res;}))):pair.map(requestPlay);let contextResume=null;
    try{const C=window.AudioContext||window.webkitAudioContext;if(!focused&&C){t.ctx=new C();contextResume=Promise.race([t.ctx.resume().then(()=>({ok:true}),e=>({ok:false,error:String(e?.name||e)})),new Promise(resolve=>setTimeout(()=>resolve({ok:false,error:'resume timeout'}),3500))]);}}catch(e){evt('context.error',{error:String(e?.message||e)});}
    let watchdog=setTimeout(()=>stopMediaTest('suite time limit'),full?180000:75000);
    const onHidden=()=>{if(document.hidden)stopMediaTest('page hidden');};const onLeave=()=>stopMediaTest('pagehide');document.addEventListener('visibilitychange',onHidden);window.addEventListener('pagehide',onLeave);
    try{
      selfTest.priming=await Promise.all(priming);selfTest.contextResume=contextResume?await contextResume:null;selfTest.isolation={gesturePrimed:focused,webAudioContextCreated:!!t.ctx,trialElementsPreviouslyRouted:false,trialMuteTransitionsDuringGesture:true};saveTest();assertRunning();
      selfTest.gridAfterPause=sample();if(selfTest.gridAfterPause.some(v=>v.id&&(v.state===1||v.state===3||!v.ready))){selfTest.isolationWarning='One or more YouTube embeds still playing or unavailable to the API. Local case outcomes may be contaminated.';}
      if(!focused){
      await runCase('Fresh audible startup → pause/resume',async c=>{c.requestedSession='ambient';c.sessionAccepted=initialAmbient;c.requests=[...selfTest.priming];c.gridAtStart=initialGrid;c.windows.push(await windowSample('fresh initial audible pair',pair));pause(pair[1]);c.windows.push(await windowSample('B paused; A continues',[pair[0]]));c.requests.push(await requestPlay(pair[1]));c.windows.push(await windowSample('B resumes',pair));verdict(c,c.windows,c.requests);if(initialGrid.some(v=>v.id&&(v.state===1||v.state===3||!v.ready))){c.isolation='Existing iframe pause was not confirmed before startup; initial comparison may be contaminated.';}});
      selfTest.gridAfterPause=sample();if(selfTest.gridAfterPause.some(v=>v.id&&(v.state===1||v.state===3||!v.ready))){selfTest.isolationWarning='One or more YouTube embeds still playing or unavailable to the API. Local case outcomes may be contaminated.';}
      await runCase('Muted concurrency: four videos, pause/resume and seek',async c=>{await reset('auto');c.requests=await Promise.all(videos.map(requestPlay));c.windows.push(await windowSample('four muted playing',videos));pause(videos[1]);c.windows.push(await windowSample('B paused; A/C/D continue',[videos[0],videos[2],videos[3]]));c.requests.push(await requestPlay(videos[1]));c.windows.push(await windowSample('B resumed',videos));const a=videos[0].el;const old=a.currentTime;a.currentTime=(old+1.25)%4;evt('seek.request',{name:videos[0].name,from:old,to:a.currentTime});c.windows.push(await windowSample('A seeks; all continue',videos));verdict(c,c.windows,c.requests);});
      async function audibleCase(c,type,k){await reset(type);const keep=warm.slice(0,k);for(const m of keep)setAudio(m,false);c.requests.push(...await Promise.all(keep.map(requestPlay)));if(k)c.windows.push(await windowSample('warm outputs active',keep));for(const m of pair)setAudio(m,false);c.requests.push(...await Promise.all(pair.map(requestPlay)));c.windows.push(await windowSample('initial simultaneous audible start',pair));pause(pair[1]);c.windows.push(await windowSample('B paused; A and warm outputs remain',[pair[0],...keep]));c.requests.push(await requestPlay(pair[1]));c.windows.push(await windowSample('B resumed with warm outputs',pair.concat(keep)));setAudio(pair[1],true);c.windows.push(await windowSample('B muted',pair.concat(keep)));setAudio(pair[1],false);c.windows.push(await windowSample('B unmuted',pair.concat(keep)));verdict(c,c.windows,c.requests);}
      await runCase('Original category: simultaneous audible video',c=>audibleCase(c,'auto',0));
      await runCase('Ambient category only',c=>audibleCase(c,'ambient',0));
      await runCase('Ambient plus 1 persistent Pocket audio output',c=>audibleCase(c,'ambient',1));
      await runCase('Ambient plus 4 persistent Pocket audio outputs',c=>audibleCase(c,'ambient',4));
      await runCase('Muted start → unmute vs zero volume',async c=>{await reset('ambient');c.requests=await Promise.all(pair.map(requestPlay));c.windows.push(await windowSample('initial muted',pair));setAudio(pair[0],false);setAudio(pair[1],false);c.windows.push(await windowSample('unmuted after start',pair));setAudio(pair[1],false,0);c.requests.push(await requestPlay(pair[1]));c.windows.push(await windowSample('B volume zero',pair));setAudio(pair[1],false,1);c.windows.push(await windowSample('B volume restored',pair));verdict(c,c.windows,c.requests);});
      await runCase('Split transport: muted videos + independent audio elements',async c=>{await reset('ambient');for(const m of split)setAudio(m,false);const all=pair.concat(split);c.requests=await Promise.all(all.map(requestPlay));c.windows.push(await windowSample('separate audio and video',all));pause(pair[1]);c.windows.push(await windowSample('B video paused; audio stays warm',[pair[0],...split]));c.requests.push(await requestPlay(pair[1]));c.windows.push(await windowSample('B video resumed',all));setAudio(split[1],true);c.windows.push(await windowSample('B audio muted; videos continue',all));setAudio(split[1],false);c.windows.push(await windowSample('B audio unmuted',all));for(const w of c.windows){const m=w.after.media;const a=m.find(x=>x.name==='video-B'),b=m.find(x=>x.name==='separate-audio-B');if(a&&b&&Number.isFinite(a.time)&&Number.isFinite(b.time))w.bClockSkewSeconds=finite(((b.time-a.time+6)%4)-2);}verdict(c,c.windows,c.requests);});
      await runCase('Persistent Web Audio mixer: local gain vs native mute',async c=>{await reset('ambient');if(!t.ctx||t.ctx.state!=='running'){c.status='blocked';c.reason='AudioContext did not start';return;}const ctx=t.ctx,master=ctx.createGain();master.gain.value=.02;master.connect(ctx.destination);const routed=pair.map(m=>{const src=ctx.createMediaElementSource(m.el),pre=ctx.createAnalyser(),gain=ctx.createGain(),post=ctx.createAnalyser();pre.fftSize=256;post.fftSize=256;src.connect(pre);pre.connect(gain);gain.connect(post);post.connect(master);return {m,src,pre,gain,post};});
        function rms(an){const b=new Float32Array(an.fftSize);an.getFloatTimeDomainData(b);return Math.round(Math.sqrt(b.reduce((s,v)=>s+v*v,0)/b.length)*1e7)/1e7;}
        async function mixerWindow(label){const w=await windowSample(label,pair);w.signal=routed.map(x=>({name:x.m.name,gain:x.gain.gain.value,preRms:rms(x.pre),postRms:rms(x.post)}));c.windows.push(w);return w;}
        try{for(const m of pair)setAudio(m,false);c.requests=await Promise.all(pair.map(requestPlay));await mixerWindow('both routed; local gains one');routed[1].gain.gain.value=0;await mixerWindow('B gain zero; native mute unchanged');routed[1].gain.gain.value=1;await mixerWindow('B gain restored');for(const m of pair)setAudio(m,true);c.requests.push(...await Promise.all(pair.map(requestPlay)));await mixerWindow('both native muted; check whether sample tap still outputs');routed[1].gain.gain.value=0;await mixerWindow('muted native; B gain zero');routed[1].gain.gain.value=1;const restored=await mixerWindow('muted native; B gain restored');setAudio(pair[1],false,0);await mixerWindow('B native volume zero');setAudio(pair[1],true,1);pause(pair[1]);const duringPause=await mixerWindow('B video paused; context and A continue');c.requests.push(await requestPlay(pair[1]));const afterResume=await mixerWindow('B resumed; same context');const muted=c.windows.find(w=>w.label==='both native muted; check whether sample tap still outputs'),zero=c.windows.find(w=>w.label==='muted native; B gain zero');const signal=x=>Number.isFinite(x)&&x>0.0001;const b0=muted?.signal?.[1],b1=zero?.signal?.[1],b2=restored?.signal?.[1];c.findings={nativeMutedTapHasSignal:muted?.after.media.every(x=>x.muted)&&muted.signal.every(x=>signal(x.preRms)),gainZeroSuppressesOutput:!!b0&&!!b1&&signal(b0.preRms)&&signal(b1.preRms)&&b1.postRms<Math.max(.00001,b1.preRms*.05),gainRestoreHasSignal:!!b2&&signal(b2.postRms),bothMutedVideosAdvance:allAdvance(muted)&&allAdvance(restored),contextAdvancesDuringPause:!!duringPause.before.context&&!!duringPause.after.context&&duringPause.after.context.time-duringPause.before.context.time>.15,otherVideoAdvancesDuringPause:duringPause.clocks[0]?.advanced??false,bothAdvanceAfterResume:allAdvance(afterResume)};c.status=c.requests.some(x=>!x.ok)?'blocked':Object.values(c.findings).every(Boolean)?'pass':'fail';c.reason='Pass requires both native-muted inputs, local gain gating, independent clock progression and persistent context; compare raw pre/post RMS and states.';}finally{for(const x of routed){x.src.disconnect();x.pre.disconnect();x.gain.disconnect();x.post.disconnect();}master.disconnect();}});
      }
      stopAll();
      // Follow-up: the prior run established muted-start concurrency, but did not
      // perform a genuine pause/restart of an audible player using that ordering.
      // Never reuse a media element after createMediaElementSource(): disconnect
      // does not restore its original audio routing. Fresh pair for every trial.
      async function resumeTrial(c,method){
        await reset('ambient');const native=prepared.get(method)||[newMedia('native-A','video',vu),newMedia('native-B','video',vu)];
        c.isolation={dedicatedMediaElements:true,attachedToWebAudio:false,webAudioContextPresent:!!t.ctx,gesturePriming:primeResults[method]??null,method};
        for(const m of native){m.el.currentTime=0;setAudio(m,true);}await sleep(250);
        const allMute=method==='all-before-pause',single=method==='single-focus';
        const silence=m=>setAudio(m,true);
        try{
          c.requests.push(...await Promise.all(native.map(requestPlay)));
          const admitted=await windowSample('initial muted admission',native,650);c.windows.push(admitted);
          if(!allAdvance(admitted)){c.status=c.requests.some(x=>!x.ok)?'blocked':'fail';c.reason='Fresh muted admission did not establish two moving clocks';return;}
          setAudio(native[0],false);if(!single)setAudio(native[1],false);
          const first=await windowSample('initial audio state',native,750);c.windows.push(first);
          if(!allAdvance(first)){c.status='blocked';c.reason='Initial audio state did not establish both clocks; resume mechanism not exercised';c.findings={initialConcurrent:false};return;}
          for(let n=0;n<3;n++){
            assertRunning();const target=native[(n+1)%2],other=native[n%2],e=target.el;
            const wanted=native.map(m=>({muted:m.el.muted,volume:m.el.volume}));
            if(allMute)native.forEach(silence);else if(method==='before-pause')silence(target);
            pause(target);
            const held=await windowSample('cycle '+(n+1)+' target paused',native,650);c.windows.push(held);
            const targetClock=held.clocks.find(x=>x.name===target.name),otherClock=held.clocks.find(x=>x.name===other.name);
            held.expected={target:target.name,paused:e.paused,stationary:Math.abs(targetClock?.delta??Infinity)<.1,otherContinues:otherClock?.advanced===true&&!other.el.paused};
            if(method==='zero-after-pause')setAudio(target,false,0);else silence(target);
            const p=await requestPlay(target);c.requests.push(p);
            const resumed=await windowSample('cycle '+(n+1)+' silent resume',native,650);c.windows.push(resumed);
            if(!p.ok||!allAdvance(resumed)){c.reason='Silent resume did not preserve both clocks';break;}
            native.forEach((m,i)=>setAudio(m,wanted[i].muted,wanted[i].volume));
            const restored=await windowSample('cycle '+(n+1)+' audio restored',native,850);c.windows.push(restored);
            restored.audioMatches=native.every((m,i)=>m.el.muted===wanted[i].muted&&m.el.volume===wanted[i].volume);
            if(!allAdvance(restored)||!restored.audioMatches)break;
            const duration=e.duration;if(Number.isFinite(duration)&&duration>1){const to=(e.currentTime+1.1)%duration;e.currentTime=to;evt('seek.request',{name:target.name,to});c.windows.push(await windowSample('cycle '+(n+1)+' seek',native,650));}
          }
          const pauses=c.windows.filter(w=>w.expected),resumes=c.windows.filter(w=>w.label.endsWith('silent resume')),restores=c.windows.filter(w=>w.label.endsWith('audio restored')),seeks=c.windows.filter(w=>w.label.endsWith(' seek'));
          c.findings={initialConcurrent:allAdvance(first),threeIndependentPauses:pauses.length===3&&pauses.every(w=>w.expected.paused&&w.expected.stationary&&w.expected.otherContinues),threeSilentResumes:resumes.length===3&&resumes.every(allAdvance),threeAudioRestorations:restores.length===3&&restores.every(w=>allAdvance(w)&&w.audioMatches),threeIndependentSeeks:seeks.length===3&&seeks.every(allAdvance)};
          c.status=c.requests.some(x=>!x.ok)?'blocked':c.sessionAccepted===false?'unsupported':Object.values(c.findings).every(Boolean)?'pass':'fail';c.reason=c.reason||'Three alternating pauses, resumes, restored audio states and seeks on previously unrouted native media; clock evidence, not speaker measurement.';
        }finally{for(const m of native){pause(m);m.el.removeAttribute('src');m.el.load();m.el.remove();const i=t.media.indexOf(m);if(i>=0)t.media.splice(i,1);}}
      }
      await runCase('Isolated: mute target after pause',c=>resumeTrial(c,'after-pause'));
      await runCase('Isolated: zero target volume after pause',c=>resumeTrial(c,'zero-after-pause'));
      await runCase('Isolated: mute target before pause',c=>resumeTrial(c,'before-pause'));
      await runCase('Isolated: mute all before pause, restore after resume',c=>resumeTrial(c,'all-before-pause'));
      await runCase('Isolated: single audible focus',c=>resumeTrial(c,'single-focus'));
      if(!focused){
      await runCase('Follow-up: sustained native-muted mixer signal',async c=>{
        await reset('ambient');if(!t.ctx||t.ctx.state!=='running'){c.status='blocked';c.reason='AudioContext unavailable';return;}
        // Use fresh elements: a media element can only be attached to one source node.
        const pair2=[newMedia('mixer-A','video',vu),newMedia('mixer-B','video',vu)];
        const ctx=t.ctx,master=ctx.createGain();master.gain.value=.02;master.connect(ctx.destination);
        const routed=pair2.map(m=>{const src=ctx.createMediaElementSource(m.el),pre=ctx.createAnalyser(),gain=ctx.createGain(),post=ctx.createAnalyser();pre.fftSize=256;post.fftSize=256;src.connect(pre);pre.connect(gain);gain.connect(post);post.connect(master);return {m,src,pre,gain,post};});
        function rms(an){const b=new Float32Array(an.fftSize);an.getFloatTimeDomainData(b);return Math.round(Math.sqrt(b.reduce((sum,v)=>sum+v*v,0)/b.length)*1e7)/1e7;}
        async function measure(label,ms=1200){
          const before=snap(pair2),readings=[];const until=performance.now()+ms;
          while(performance.now()<until){await sleep(100);readings.push({at:Math.round(performance.now()),streams:routed.map(x=>({name:x.m.name,time:finite(x.m.el.currentTime),paused:x.m.el.paused,muted:x.m.el.muted,gain:x.gain.gain.value,preRms:rms(x.pre),postRms:rms(x.post)}))});}
          const after=snap(pair2);const clocks=after.media.map((x,i)=>{const times=[before.media[i].time,...readings.map(q=>q.streams[i].time),x.time];let displacement=0,known=times.every(Number.isFinite);if(known)for(let j=1;j<times.length;j++){let step=times[j]-times[j-1];if(step<-.5&&x.duration>0)step+=x.duration;displacement+=Math.max(0,step);}return {name:x.name,delta:known?finite(displacement):null,paused:x.paused,muted:x.muted,advanced:known&&displacement>.15};});
          const signal=routed.map((x,i)=>{const a=readings.map(q=>q.streams[i]);const live=a.filter(q=>!q.paused);return {name:x.m.name,gain:x.gain.gain.value,observations:a.length,live:live.length,preNonzero:live.filter(q=>q.preRms>.0001).length,postNonzero:live.filter(q=>q.postRms>.0001).length,peakPre:Math.max(0,...a.map(q=>q.preRms)),peakPost:Math.max(0,...a.map(q=>q.postRms))};});
          const w={label,elapsedMs:after.at-before.at,before,after,clocks,allAdvanced:clocks.every(x=>x.advanced&&!x.paused),signal,readings};c.windows.push(w);return w;
        }
        try{c.requests.push(...await Promise.all(pair2.map(requestPlay)));const base=await measure('both native muted, gain one, across loop boundary',5200);
          routed[1].gain.gain.value=0;const gate=await measure('B downstream gain zero');routed[1].gain.gain.value=1;const restore=await measure('B downstream gain restored');
          pause(pair2[1]);const held=await measure('B paused, A and mixer continue');c.requests.push(await requestPlay(pair2[1]));const resumed=await measure('B resumed native-muted, same mixer',1500);
          const sustained=x=>x.live>0&&x.preNonzero/x.live>=.8&&x.postNonzero/x.live>=.8;
          c.findings={baselineBothSustained:base.signal.every(sustained),gainGateWhileInputLive:gate.signal[1].preNonzero>0&&gate.signal[1].peakPost<=.0001,gainRestoreSustained:sustained(restore.signal[1]),otherInputSurvivesPause:sustained(held.signal[0])&&held.after.media[1].paused,contextContinues:held.after.context.time-held.before.context.time>.5,bothSustainedAfterResume:resumed.signal.every(sustained),nativeMuteMaintained:c.windows.every(w=>w.after.media.every(m=>m.muted))};
          c.status=c.requests.some(x=>!x.ok)?'blocked':Object.values(c.findings).every(Boolean)?'pass':'fail';c.reason='Multiple RMS samples distinguish sustained decoded audio from transient samples or loop gaps; 80% active-window signal threshold.';
        }finally{for(const x of routed){x.src.disconnect();x.pre.disconnect();x.gain.disconnect();x.post.disconnect();pause(x.m);}master.disconnect();}
      });
      await runCase('MSE / ManagedMediaSource: can decoded audio reach Web Audio?',async c=>{
        await reset('ambient');if(!testFragment){c.status='blocked';c.reason=testFragmentError||'fragment fixture unavailable';return;}if(!t.ctx||t.ctx.state!=='running'){c.status='blocked';c.reason='AudioContext not running';return;}
        const mime='video/mp4; codecs="avc1.42C00A, mp4a.40.2"',engines=[['ManagedMediaSource',window.ManagedMediaSource],['MediaSource',window.MediaSource]];
        c.support=engines.map(([name,C])=>({name,present:!!C,codecSupported:!!C?.isTypeSupported?.(mime)}));
        const chosen=engines.find(([name,C])=>C?.isTypeSupported?.(mime));if(!chosen){c.status='unsupported';c.reason='Neither MSE implementation accepts the authored fixture codecs';return;}c.engine=chosen[0];
        const source=new chosen[1](),url=URL.createObjectURL(source);t.urls.push(url);
        const m=newMedia('mse-video','video','');m.el.disableRemotePlayback=true;m.el.setAttribute('disableremoteplayback','');
        const opened=await new Promise(resolve=>{const timer=setTimeout(()=>resolve({ok:false,error:'sourceopen timeout'}),3500);source.addEventListener('sourceopen',()=>{clearTimeout(timer);resolve({ok:true});},{once:true});m.el.src=url;});
        if(!opened.ok){c.status='blocked';c.reason=opened.error;return;}
        assertRunning();let sb;try{sb=source.addSourceBuffer(mime);}catch(e){c.status='blocked';c.reason=String(e?.name||e);return;}
        const appended=await new Promise(resolve=>{const timer=setTimeout(()=>resolve({ok:false,error:'append timeout'}),3500);sb.addEventListener('updateend',()=>{clearTimeout(timer);resolve({ok:true});},{once:true});sb.addEventListener('error',()=>{clearTimeout(timer);resolve({ok:false,error:'SourceBuffer error'});},{once:true});try{sb.appendBuffer(testFragment);}catch(e){clearTimeout(timer);resolve({ok:false,error:String(e?.name||e)});}});
        if(!appended.ok){c.status='blocked';c.reason=appended.error;return;}try{source.endOfStream();}catch(e){evt('mse.end-error',{error:String(e?.name||e)});}
        assertRunning();const ctx=t.ctx;let src,an,gain;
        try{src=ctx.createMediaElementSource(m.el);an=ctx.createAnalyser();an.fftSize=256;gain=ctx.createGain();gain.gain.value=.02;src.connect(an);an.connect(gain);gain.connect(ctx.destination);}catch(e){c.status='blocked';c.reason=String(e?.name||e);return;}
        async function measure(label){const w=await windowSample(label,[m]);const buf=new Float32Array(an.fftSize);an.getFloatTimeDomainData(buf);w.signal=[{name:m.name,preRms:Math.round(Math.sqrt(buf.reduce((s,v)=>s+v*v,0)/buf.length)*1e7)/1e7}];c.windows.push(w);return w;}
        try{setAudio(m,true);c.requests.push(await requestPlay(m));const initialMuted=await measure('MSE starts native muted');if(!allAdvance(initialMuted)){c.status='blocked';c.reason='Muted MSE playback not established; analyser result uninterpretable';return;}setAudio(m,false);const audible=await measure('MSE unmuted after playback');setAudio(m,true);if(m.el.paused)c.requests.push(await requestPlay(m));const muted=await measure('MSE native muted again');c.findings={initialMutedClockAdvances:allAdvance(initialMuted),initialMutedTapHasSignal:initialMuted.signal[0].preRms>.0001,unmutedClockAdvances:allAdvance(audible),unmutedTapHasSignal:audible.signal[0].preRms>.0001,mutedClockAdvances:allAdvance(muted),mutedTapHasSignal:muted.signal[0].preRms>.0001};c.status=c.requests.some(x=>!x.ok)?'blocked':Object.values(c.findings).every(Boolean)?'pass':'fail';c.reason='Controlled fragmented MP4 through the browser MSE backend; muted audio samples must remain nonzero to support the proposed mixer.';}finally{src.disconnect();an.disconnect();gain.disconnect();pause(m);}
      });
      }
      selfTest.status='complete';
    }catch(e){selfTest.status=t.cancelled||document.hidden?'interrupted':'error';selfTest.error=String(e?.message||e);}
    finally{clearTimeout(watchdog);document.removeEventListener('visibilitychange',onHidden);window.removeEventListener('pagehide',onLeave);t.stage='cleanup';stopAll();selfTest.final=snap();for(const m of t.media){m.el.removeAttribute('src');m.el.load();m.el.remove();}for(const url of t.urls)URL.revokeObjectURL(url);if(t.ctx&&t.ctx.state!=='closed')void t.ctx.close().catch(()=>{});mode(t.originalType||'auto');selfTest.endedAt=new Date().toISOString();selfTest.summary=selfTest.cases.map(c=>({name:c.name,status:c.status,reason:c.reason??c.error??null,sessionAccepted:c.sessionAccepted??null,windows:c.windows.map(w=>({label:w.label,allAdvanced:w.allAdvanced,clocks:w.clocks,signal:w.signal??null})),findings:c.findings??null}));selfTest.cleanup={mediaRemoved:t.media.every(m=>!m.el.isConnected),restoredSession:testSession(),gridLeftPaused:true};testActive=null;lab.remove();grid.hidden=false;inspector.inert=localInspectorInert;anchor.inert=localAnchorInert;for(const s of slots)if(s.captionLane)s.captionLane.inert=false;guardedButtons.forEach(b=>b.disabled=false);refreshUI();refreshControls();paintSession();saveTest();const counts={};for(const c of selfTest.cases)counts[c.status]=(counts[c.status]||0)+1;selfTest.counts=counts;saveTest();note('Self Test '+selfTest.status+' · '+Object.entries(counts).map(([k,v])=>v+' '+k).join(' · ')+' · copy Report');}
  }
  function buildReport(){return {selfTest,schema:'ai_pill_os.multiview_report.v1',version:VERSION,exportedAt:new Date().toISOString(),mode:isWorkspace?'workspace':'collector',origin:location.origin,runId:RUN,environment:{ua:navigator.userAgent,visibility:document.visibilityState,focused:document.hasFocus(),online:navigator.onLine,touchPoints:navigator.maxTouchPoints,pageAPI:typeof window.YT?.Player},audioSession:sessionInfo(),audioPolicy:singleAudio?'single':'independent',handoff:{capacity:MAX_STREAMS,occupied:slots.filter(s=>s.id).length,incoming:waitingVideos(),storageConflict:workspaceConflict,transferPending:!!transferFromHash()},pendingOperations:{batch:groupRun?'play-all':recoveryRun?'stall-recovery':pauseRun?'pause-all':null,policyReconcile:!!policyReconcile,scrubbing:slots.filter(s=>s.dragging).map(s=>slots.indexOf(s)+1),volume:slots.filter(s=>s.volumePending).map(s=>({slot:slots.indexOf(s)+1,wanted:s.volumePending.wanted})),rate:slots.filter(s=>s.ratePending).map(s=>({slot:slots.indexOf(s)+1,wanted:s.ratePending.wanted})),audio:audioOperation?{number:audioOperation.number,slot:slots.indexOf(audioOperation.target)+1,muted:audioOperation.muted}:null,transport:slots.filter(s=>s.pending).map(s=>({slot:slots.indexOf(s)+1,number:s.pending.number,kind:s.pending.kind,args:s.pending.args,ageMs:Math.round(performance.now()-s.pending.started)}))},frameProbe:slots.filter(s=>s.id).map(s=>({slot:slots.indexOf(s)+1,last:s.frameEvidence||null,stallEvents:s.frameStallEvents||[],sessionConfiguration:s.frameSessionResult||null})),geometry:geometry(),canvas:{enabled:canvas.enabled,float:canvas.float,alpha:canvas.alpha,controls:canvas.controls,selected:selectedObject,order:canvas.order,background:!!wallpaper,captionRect:rect(anchor),tiles:canvas.tiles,lanes:canvas.lanes,nativeSlot},recentProgress:recentProgress(),stallWatch:[...stallWatch.entries()].map(([slot,x])=>({slot,...x})),slots:sample(),captions:{open:captionOpen,paragraphPulse,paragraphMode,policy:paragraphMode==='auto'?null:captionChunkPolicy(paragraphLimit(paragraphMode)),focus:captionFocus<0?'all':captionFocus+1,slots:slots.filter(s=>s.id).map(s=>({slot:slots.indexOf(s)+1,state:s.captionState??null,cues:s.cues?.length||0,grouping:s.captionGrouping||null,paragraphLimit:s.captionSize??null,paragraphFit:s.paragraphFit||null,paragraphPulses:s.paragraphPulseCount||0,displayRows:s.captionRows?.length||0,language:s.captionLanguage??null,attempts:s.captionAttempts||[],liveAvailable:!!s.liveCue,lastVolume:s.lastVolume||null}))},lastCommand,journal,priorRuns,retention:{...LIMITS,scope:'same tab and origin; sessionStorage survives refresh, not guaranteed across tab close',storageError},limitations:['Player values are IFrame API observations. Optional frame probe separately reports native media/gesture evidence when the userscript manager permits frame injection; absence means unknown.','Temporal association is not proof of cause; unknown values are null.','Video IDs and user agent are included; no page contents, full URLs, cookies or credentials. Review before sharing.']};}
  $('report').onclick=async()=>{if(copying)return;copying=true;const button=$('report');button.disabled=true;trace('copy.request');checkpoint();const report=JSON.stringify(buildReport(),null,2);
    try{await navigator.clipboard.writeText(report);trace('copy.success',{characters:report.length});button.textContent='Copied';const t=$('copy');if(t)t.hidden=true;setTimeout(()=>{button.textContent='Report';},1800);}
    catch(e){trace('copy.error',{error:String(e?.message||e).slice(0,180),characters:report.length});let t=$('copy');if(!t){t=node('textarea',{id:'aios-mv-copy','aria-label':'Diagnostic report — select and copy'});t.readOnly=true;t.style.cssText='width:100%;min-height:110px;font:16px monospace';$('hint').after(t);}t.hidden=false;t.value=report;t.focus();t.select();t.setSelectionRange(0,t.value.length);note('Not copied — select and copy report manually');}
    finally{copying=false;button.disabled=false;checkpoint();}
  };
  // Parent-side controls plus strictly origin/source-checked frame evidence.
  if(isWorkspace)window.addEventListener('message',e=>{
    if(!['https://www.youtube.com','https://m.youtube.com'].includes(e.origin))return;
    const v=e.data;if(!v||v.channel!==FRAME_CHANNEL||v.version!==VERSION||typeof v.kind!=='string'||!/^(hello|state|media\.[a-z]+|gesture\.[a-z]+|session\.(change|configured)|caption\.(live|result))$/.test(v.kind))return;
    const s=slots.find(x=>x.frame?.contentWindow===e.source&&x.id===v.id);if(!s)return;if(v.kind==='gesture.pointerdown'&&nativeSlot===slots.indexOf(s))selectObject(slots.indexOf(s));
    if(v.kind==='caption.live'){if(!captionOpen||s.captionHidden)return;const cue=v.cue&&normalizeCues([v.cue])[0];if(s.liveCue&&s.liveCue.text!==cue?.text){(s.liveHistory??=[]).push(s.liveCue);s.liveHistory=s.liveHistory.slice(-12);}s.liveCue=cue||null;renderAnchor();return;}
    if(v.kind==='caption.result'){
      if(!captionOpen||s.captionHidden||s.captionRequest!==v.request||!Array.isArray(v.cues))return;
      clearTimeout(s.captionDeadline);s.captionRequest=null;s.cues=normalizeCues(v.cues);s.captionState=s.cues.length?v.partial?'partial':'full':'live';
      s.captionLanguage=typeof v.language==='string'?v.language.slice(0,20):null;s.captionAttempts=Array.isArray(v.attempts)?v.attempts.slice(0,12).map(x=>({source:String(x.source||'').slice(0,40),result:String(x.result||'').slice(0,100)})):[];
      trace('caption.result',{slot:slots.indexOf(s)+1,token:s.token,state:s.captionState,cues:s.cues.length,language:s.captionLanguage,attempts:s.captionAttempts});renderAnchor();return;
    }
    const ranges=x=>Array.isArray(x)?x.slice(0,12).filter(r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)).map(r=>r.map(finite)):null;
    const evidence={buffered:ranges(v.buffered),seekable:ranges(v.seekable),networkState:finite(v.networkState),errorCode:finite(v.errorCode),mediaGeneration:finite(v.mediaGeneration),sourceGeneration:finite(v.sourceGeneration),online:typeof v.online==='boolean'?v.online:null,frameVisibility:typeof v.visibility==='string'?v.visibility.slice(0,20):null,kind:v.kind,seq:Number.isFinite(v.seq)?v.seq:null,at:Number.isFinite(v.at)?v.at:null,sessionType:typeof v.sessionType==='string'?v.sessionType.slice(0,32):null,sessionState:typeof v.sessionState==='string'?v.sessionState.slice(0,32):null,paused:typeof v.paused==='boolean'?v.paused:null,muted:typeof v.muted==='boolean'?v.muted:null,time:finite(v.time),seeking:typeof v.seeking==='boolean'?v.seeking:null,readyState:finite(v.readyState),volume:finite(v.volume),target:['seek','audio','transport','controls','surface','other'].includes(v.target)?v.target:null,pointerType:['touch','mouse','pen'].includes(v.pointerType)?v.pointerType:null,activation:typeof v.activation==='boolean'?v.activation:null};
    if(v.kind==='media.sample'){s.frameEvidence=evidence;s.frameProgressSample=evidence;return;}if(v.kind==='media.pause')s.lastPauseSequence=sequence+1;s.frameEvidence=evidence;if(/^(media\.(waiting|emptied|loadstart|stalled|abort|bound|unbound|error))$/.test(v.kind)){(s.frameStallEvents??=[]).push({...evidence,previousSample:s.frameProgressSample||null});if(s.frameStallEvents.length>12)s.frameStallEvents.shift();}if(v.kind==='session.configured'){s.frameSessionResult={requestedAmbient:v.requestedAmbient===true,effective:evidence.sessionType,error:typeof v.error==='string'?v.error.slice(0,200):null,owned:v.owned===true,at:evidence.at};}trace('frame.'+v.kind,{slot:slots.indexOf(s)+1,token:s.token,evidence,sessionConfiguration:s.frameSessionResult||null,parentSession:sessionInfo(),streams:sample(),lastCommand});if(v.kind==='hello'){configureFrameSession(s,'frame hello');if(captionOpen&&(!s.captionRequest||s.captionState==='loading'))requestCaptions(s,true);}
  });
  if(isWorkspace)document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!testActive){deselectObject();closeOptions();historyPanel.hidden=true;menu.hidden=true;more.setAttribute('aria-expanded','false');slots.forEach(s=>s.editor.hidden=true);refreshUI();}},true);
  const editableTarget=el=>!!el?.closest?.('input:not([type=range]),textarea,[contenteditable=true]');
  workspace.addEventListener('selectstart',e=>{if(workspace.classList.contains('mv-touch-ui')&&!editableTarget(e.target))e.preventDefault();},true);
  workspace.addEventListener('contextmenu',e=>{if(workspace.classList.contains('mv-touch-ui')&&!editableTarget(e.target))e.preventDefault();},true);
  host.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b)trace('ui.action',{control:b.id||b.getAttribute('aria-label')||b.textContent,slot:slots.findIndex(s=>s.tile?.contains(b)||s.options?.contains(b)||s.anchorTab?.contains(b))+1,trusted:e.isTrusted});},true);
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
  if(isWorkspace){for(const [b,icon] of [[mainAction,'back'],[paste,'plus'],[$('pause'),'pause'],[$('captions'),'captions'],[$('history'),'history'],[more,'more'],[propertyButton,'sliders'],[anchorRefresh,'refresh']])setIcon(b,icon);}
  // The URL is the delivery request. The canvas that receives it is the
  // destination, not a relay to a potentially dead tab. Named-window reuse
  // is best effort; a fresh document loads the saved workspace instead.
  let incomingAuto=false,workspaceStarted=false;
  function transferFromHash(){
    const p=new URLSearchParams(location.hash.slice(1));
    return p.has('transfer')?{request:p.get('transfer'),ids:[...new Set((p.get('add')||'').split(',').filter(valid))].slice(0,MAX_STREAMS)}:null;
  }
  function stageTransfer(t){
    if(!t)return true;
    // The latest stored canvas is authoritative after a concurrent edit.
    // Reload only on an actual incoming navigation and at most once per request.
    try{
      if(!checkWorkspaceStorage()){
        const p=new URLSearchParams(location.hash.slice(1));
        if(p.get('handoff-reload')!==t.request){p.set('handoff-reload',t.request);history.replaceState(null,'','#'+p.toString());location.reload();}
        else note('Canvas changed in another tab — reload to receive videos');
        return false;
      }
      const existing=savedVideoIds(),missing=t.ids.filter(id=>!existing.includes(id));
      if(!saveIncoming([...incomingVideos(),...missing]))return false;
      const p=new URLSearchParams(location.hash.slice(1));for(const key of ['transfer','add','receipt','handoff-reload'])p.delete(key);
      history.replaceState(null,'','#'+p.toString());trace('handoff.staged',{request:t.request,ids:t.ids,existing:t.ids.length-missing.length,waiting:missing.length});incomingAuto=true;
      paintCapacity();return true;
    }catch(e){note('Transfer not saved — '+String(e?.message||e));return false;}
  }
  function importLegacyInbox(){
    const rows=readJSON(localStorage,WORKSPACE_INBOX,[]);
    if(!Array.isArray(rows)||!rows.length)return;
    const ids=rows.flatMap(x=>Array.isArray(x?.ids)&&Date.now()-x.at<86400000?x.ids:[]).filter(valid);
    if(saveIncoming([...incomingVideos(),...ids])){try{localStorage.removeItem(WORKSPACE_INBOX);}catch{}incomingAuto=true;}
  }
  function drainIncoming(){
    if(!incomingAuto||!workspaceStarted||!opened||testActive||mediaBusy()||workspaceConflict)return;
    try{if(!checkWorkspaceStorage())return;}catch{return;}
    const initial=waitingVideos(),defaults=clipDefaults();let added=0;
    for(const id of initial){
      const i=slots.findIndex(s=>!s.id);if(i<0)break;
      void load(i,id,{defaults});if(!savedVideoIds().includes(id))break;added++;
      if(mediaBusy())break;
    }
    const stored=savedVideoIds();
    if(!saveIncoming(incomingVideos().filter(id=>!stored.includes(id))))return;
    incomingAuto=false;const remaining=waitingVideos().length;
    trace('handoff.merge',{added,waiting:remaining,occupied:slots.filter(s=>s.id).length,capacity:MAX_STREAMS});paintCapacity();
    if(remaining){showHistory();note(remaining+' waiting · '+slots.filter(s=>s.id).length+'/'+MAX_STREAMS+' occupied');}
    else if(added)note(added+' added to canvas');
    else note('Canvas ready — selected videos already present');
  }
  function receiveTransfer(){
    const t=transferFromHash();if(!t)return;
    if(stageTransfer(t)){drainIncoming();if(incomingAuto)note('Videos saved — waiting for playback controls to finish');}
  }
  function startApplication(){
    if(workspaceStarted)return;workspaceStarted=true;
    if(isWorkspace){try{window.name=WORKSPACE_NAME;}catch{}importLegacyInbox();const t=transferFromHash();if(t)stageTransfer(t);else if(waitingVideos().length)incomingAuto=true;}
    trace('startup',{mode:isWorkspace?'workspace':'collector',ids:slots.map(s=>s.id),session:sessionInfo()});persist();
    if(isWorkspace){
      canvas.selected=-2;selectedObject=-2;initSession();applyCanvas();let showText=true;try{showText=localStorage.getItem(KEY+'.text-open')!=='no';}catch{}if(showText)toggleAnchor();open();drainIncoming();
      setInterval(()=>{if(opened&&document.visibilityState==='visible'&&!testActive){refreshControls();drainIncoming();processLoops();observeSession('sample');observePlayback();rememberWatched();}},1000);
      setInterval(()=>{if(opened&&captionOpen&&document.visibilityState==='visible')renderAnchor();},250);
    }
    checkpoint();
  }
  if(isWorkspace){
    window.addEventListener('hashchange',receiveTransfer);
    window.addEventListener('storage',e=>{
      if(e.key===INCOMING_KEY){paintCapacity();if(!historyPanel.hidden)showHistory();return;}
      if((e.key===KEY&&e.newValue!==lastSlotsRaw)||(e.key===CANVAS_KEY&&e.newValue!==lastCanvasRaw)){
        workspaceConflict=true;trace('workspace.storage-conflict',{key:e.key,externalValuePresent:e.newValue!==null});note('Another canvas changed saved state. Open canvas again or reload before saving.');
      }
    });
    window.addEventListener('pageshow',()=>{receiveTransfer();paintCapacity();});
  }
  startApplication();
  console.info('[YouTube Multiview v'+VERSION+'] launcher mounted', {viewport:[innerWidth,innerHeight],playerAPI:typeof window.YT?.Player});
})();
