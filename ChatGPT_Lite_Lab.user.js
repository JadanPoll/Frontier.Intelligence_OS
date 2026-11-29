// ==UserScript==
// @name         ChatGPT Lite Lab
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.5.1
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/ChatGPT_Lite_Lab.user.js
// @description  Tab-local literal-text workspace and switching self-test.
// @match        https://chatgpt.com/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  if (window.top !== window) return;
  const V='0.5.1', KEY='fios.chatgpt-lite.';
  const read=(s,k,d)=>{try{return JSON.parse(s.getItem(KEY+k))??d;}catch{return d;}};
  const write=(s,k,v)=>{try{s.setItem(KEY+k,JSON.stringify(v));return true;}catch{return false;}};
  const remove=(s,k)=>{try{s.removeItem(KEY+k);}catch{}};
  const now=()=>Math.round(performance.timeOrigin+performance.now());
  const round=n=>Math.round(n);
  const path=v=>{try{if(typeof v!=='string'||!v)return null;const u=new URL(v,location.href);if(u.origin!==location.origin||u.searchParams.get('temporary-chat')==='true')return null;
    return /^\/(?:c\/[^/]+|g\/g-p-[^/]+\/(?:project|c\/[^/]+))\/?$/.test(u.pathname)?u.pathname.replace(/\/$/,''):null;
  }catch{return null;}};
  const kind=p=>!path(p)?'other':p.endsWith('/project')?'project':'chat';
  const route=()=>path(location.href)||location.pathname+location.search;
  const chatId=p=>kind(p)==='chat'?p.split('/').at(-1):null;
  const sameChat=(a,b)=>!!chatId(a)&&chatId(a)===chatId(b);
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
  let cache=[],history=read(sessionStorage,'reports',[]);
  let lite=false;
  if(!Array.isArray(cache))cache=[];if(!Array.isArray(history))history=[];
  let active=read(sessionStorage,'active',null),timer=0,lastTick=0,segment=null,observer=null;
  let host,ui,status,report,style,refreshTimer=0,selfButton,plainButton,nextTimer=0,preparing=false,cancelled=false,cancelFrame=null;
  let test=read(sessionStorage,'test',null),lastTest=read(sessionStorage,'lastTest',null);
  if(test&&Array.isArray(test.links))cache=test.links;
  remove(localStorage,'index');remove(localStorage,'lite');
  let stableAt=0,stableKey='',lastScan=0;
  // Visual evidence is local-only, bounded and optional. Do not load a
  // renderer until a test requests it. SnapDOM reconstructs the DOM, not
  // browser/compositor pixels. A geometry record survives capture failure.
  let visual=read(sessionStorage,'visual',[]),visualJob=null,visualEpoch=0,renderer=null,rendererDisabled=false;
  if(!Array.isArray(visual))visual=[];
  rendererDisabled=visual.some(x=>x.status==='failed');
  const RENDERER_URL='https://cdn.jsdelivr.net/npm/@zumer/snapdom@3.8.3/dist/snapdom.mjs';
  function geometry(){
    const rect=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(round);};
    const selectorMap={main:'main,[role="main"]',composer:editorSel,heading:'main h1,main h2,[role="main"] h1,[role="main"] h2',sidebar:'nav,aside,[data-testid="sidebar"]',busy:'[aria-busy="true"],[data-stream-active],[role="progressbar"]',turn:'[data-turn-key],[data-testid^="conversation-turn-"]'};
    return {viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],dpr:devicePixelRatio,visibility:document.visibilityState,regions:Object.fromEntries(Object.entries(selectorMap).map(([k,s])=>[k,[...document.querySelectorAll(s)].slice(0,12).map(n=>rect(n))]))};
  }
  function persistVisual(){return write(sessionStorage,'visual',visual);}
  async function captureVisual(label){
    if(visual.length>=6)return;
    const epoch=visualEpoch,started=performance.now(),origin=route();
    const item={label,kind:kind(origin),method:'snapdom-dom-reconstruction',status:'attempted',geometry:geometry()};
    visual.push(item);persistVisual();
    if(document.hidden||rendererDisabled||visualJob){item.status=document.hidden?'hidden':visualJob?'renderer-still-running':'renderer-disabled-after-failure';persistVisual();return;}
    let timeout=0;
    const work=(async()=>{
      const lib=renderer||(typeof window.snapdom==='function'?window.snapdom:(await import(RENDERER_URL)).snapdom);
      if(typeof lib!=='function')throw Error('Renderer unavailable');
      renderer=lib;
      if(epoch!==visualEpoch||origin!==route()||document.hidden)throw Error('Capture context changed');
      const w=innerWidth,h=innerHeight;
      const result=await lib(document.documentElement,{clip:{x:scrollX,y:scrollY,width:w,height:h},scale:Math.min(1,640/Math.max(w,h)),dpr:1,cache:'disabled',embedFonts:false,exclude:['#fios-chatgpt-lite','#ai-pill-pocket','#ai-pill-os','#eruda','#ai-pocket-snip-overlay']});
      const canvas=await result.toCanvas();
      if(!canvas.width||!canvas.height)throw Error('Empty canvas');
      const ctx=canvas.getContext('2d');
      // Sample pixels to flag obvious blank images, not prove screenshot fidelity.
      const pixels=[];for(const x of [.1,.5,.9])for(const y of [.1,.5,.9])pixels.push(Array.from(ctx.getImageData(Math.floor((canvas.width-1)*x),Math.floor((canvas.height-1)*y),1,1).data));
      const jpeg=canvas.toDataURL('image/jpeg',.55);
      if(jpeg.length>120000)throw Error('Thumbnail exceeds local evidence budget');
      return {image:jpeg,dimensions:[canvas.width,canvas.height],uniformSample:pixels.every(p=>p.join()===pixels[0].join())};
    })();
    visualJob=work;
    work.then(()=>{if(visualJob===work)visualJob=null;},()=>{if(visualJob===work)visualJob=null;});
    try{
      const r=await Promise.race([work,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Capture deadline; renderer may still be running')),2500);})]);
      if(epoch!==visualEpoch)return;
      if(origin!==route()||document.hidden){item.status='context-changed';return;}
      Object.assign(item,r,{status:r.uniformSample?'captured-uniform-sample':'captured'});
    }catch(e){if(epoch!==visualEpoch)return;item.status='failed';item.error=String(e.message||e).replace(/https?:\/\/\S+/g,'[url]').slice(0,160);rendererDisabled=true;}
    finally{
      clearTimeout(timeout);
      if(epoch===visualEpoch){
        item.captureMs=round(performance.now()-started);
        if(!persistVisual()){delete item.image;item.storageFailed=true;persistVisual();}
      }
    }
  }
  function publicVisual(){return visual.map(({image,...x})=>({...x,imageAvailable:!!image}));}
  // One clipboard image for all captures. Promise-valued ClipboardItem is
  // intentional: Safari requires initiating write within the tap handler.
  let imageButton,handle,body,collapsed=true,copyingImages=false,fallbackUrl=null;
  function clearFallback(){
    ui?.querySelector('#image-fallback')?.remove();
    if(fallbackUrl){URL.revokeObjectURL(fallbackUrl);fallbackUrl=null;}
  }
  function collapse(v){
    collapsed=v;if(!body)return;
    body.hidden=v;handle.setAttribute('aria-expanded',String(!v));
    if(v){clearFallback();ui.querySelector('textarea')?.remove();}
    clampPosition();
  }
  function showVisual(){update();}
  async function contactSheet(items){
    const images=await Promise.all(items.map(v=>new Promise((resolve,reject)=>{
      const img=new Image();img.onload=()=>resolve({img,label:v.label});img.onerror=()=>reject(Error('Stored image could not be decoded'));img.src=v.image;
    })));
    const width=640,pad=8,labelHeight=24;
    const heights=images.map(({img})=>Math.round(img.height*width/img.width));
    const canvas=document.createElement('canvas');
    canvas.width=width+2*pad;canvas.height=heights.reduce((a,b)=>a+b+labelHeight+pad,2*pad);
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#111';ctx.font='14px system-ui';
    let y=pad;for(let i=0;i<images.length;i++){
      ctx.fillText(images[i].label,pad,y+17);y+=labelHeight;
      ctx.drawImage(images[i].img,pad,y,width,heights[i]);y+=heights[i]+pad;
    }
    return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG encoding failed')),'image/png'));
  }
  function imageFallback(blob){
    clearFallback();collapse(false);
    const wrap=document.createElement('div');wrap.id='image-fallback';
    const note=document.createElement('div');note.textContent='Long-press this single image and copy it.';wrap.append(note);
    fallbackUrl=URL.createObjectURL(blob);
    const img=document.createElement('img');img.src=fallbackUrl;img.alt='Combined visual evidence';img.style.cssText='display:block;max-width:100%;max-height:35vh;object-fit:contain;touch-action:auto;user-select:auto;-webkit-touch-callout:default';wrap.append(img);body.append(wrap);clampPosition();
  }
  function copyImages(){
    if(copyingImages)return;
    const items=visual.filter(v=>v.image);if(!items.length)return;
    copyingImages=true;update();setStatus('Combining '+items.length+' images…');
    const png=contactSheet(items);
    let writePromise;
    try{
      if(!navigator.clipboard?.write||typeof ClipboardItem!=='function')throw Error('Image clipboard unavailable');
      writePromise=navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
    }catch(e){writePromise=Promise.reject(e);}
    writePromise.then(()=>{
      setStatus('All '+items.length+' images copied. Paste once.');collapse(true);
    },async()=>{
      try{imageFallback(await png);setStatus('Image clipboard blocked; copy the combined image.');}
      catch(e){setStatus('Image export failed: '+String(e.message||e).slice(0,100));}
    }).finally(()=>{copyingImages=false;update();});
  }

  let textProbe=read(sessionStorage,'textProbe',null),textRunning=false,textUrl=null;
  let readerTest=read(sessionStorage,'readerTest',null),readerTesting=false;
  if(readerTest?.version!==V)readerTest=null;
  history=[];lastTest=null;visual=[];textProbe=null;remove(sessionStorage,'reports');remove(sessionStorage,'lastTest');remove(sessionStorage,'visual');remove(sessionStorage,'textProbe');
  if(readerTest?.status==='running'){readerTest={...readerTest,status:'document-reloaded',reason:'Native navigation replaced the document; memory-only cache lost.'};write(sessionStorage,'readerTest',readerTest);}
  if(readerTest?.restoration?.status==='pending'){readerTest.restoration={status:'document-reloaded-during-restoration'};write(sessionStorage,'readerTest',readerTest);}
  // Mounted text only. No body persistence, private API, Markdown or math parser.
  function textSnapshot(){
    if(kind(route())!=='chat')throw Error('Open a conversation first');
    const t=turns(),parts=[],seen=new Set(),limit=500000;
    let chars=0,truncated=false;const roles={user:0,assistant:0},skipped={user:0,assistant:0};
    for(const turn of t.nodes){
      const sel=t.surface==='modern'?'[data-user-message-bubble],[data-response-body]':'[data-message-author-role]';
      const nodes=[...turn.querySelectorAll(sel)];
      if(turn.matches(sel))nodes.unshift(turn);
      for(const n of nodes){
        if(seen.has(n)||nodes.some(p=>p!==n&&p.contains(n)))continue;
        seen.add(n);
        const role=n.hasAttribute('data-user-message-bubble')?'user':n.hasAttribute('data-response-body')?'assistant':n.getAttribute('data-message-author-role');
        if(role!=='user'&&role!=='assistant')continue;
        const visible=n.getClientRects().length||[...n.children].some(ch=>ch.getClientRects().length);
        if(!visible||n.closest('[hidden],[aria-hidden="true"]')||getComputedStyle(n).visibility==='hidden'){skipped[role]++;continue;}
        const body=(n.innerText||'').trim();
        if(!body){skipped[role]++;continue;}
        roles[role]++;
        const content=body.slice(-(limit-32));
        if(content.length<body.length)truncated=true;
        const str=(role==='user'?'You':'Assistant')+'\n\n'+content;
        parts.push(str);chars+=str.length+2;
        while(chars>limit&&parts.length>1){chars-=parts.shift().length+2;truncated=true;}
      }
    }
    if(!parts.length)throw Error('No recognized mounted message text');
    return {text:parts.join('\n\n'),messages:parts.length,turns:t.nodes.length,surface:t.surface,truncated,roles,skipped};
  }
  // Cache only text from mounted, user-visible native messages. Never persist
  // transcript bodies or inspect authentication state. Document reload clears it.
  const docs=new Map(),MAX_DOCS=8,MAX_CHARS=1200000;
  let reader=null,readerSelect=null,readerText=null,readerNote=null,readerSelected=null,readerNative=null;
  const directory=new Map();
  let runtimeProbe=null;
  function rememberDirectory(){
    for(const a of document.querySelectorAll('a[href]')){
      const p=linkPath(a);if(!p||!usableLink(a))continue;
      const title=(a.innerText||a.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,160);
      if(!title)continue;
      directory.set(p,{path:p,title});
    }
    while(directory.size>300)directory.delete(directory.keys().next().value);
  }
  // Same bounded, read-only observation in each accessible execution world.
  // Only structural counts leave the probe. No getters, module factories,
  // context contents, credentials, transcripts or network requests.
  function structuralProbe(){
    const started=performance.now(),r={seedCount:0,fiberFound:false,fiberNodes:0,reactPropsNodes:0,rootContainerNodes:0,visited:0,renderedTurnsCandidates:0,turnArrayCandidates:0,scopeShapeCandidates:0,queryClientShapeCandidates:0};
    const own=(o,k)=>{try{return Object.getOwnPropertyDescriptor(o,k)?.value;}catch{return undefined;}};
    const names=o=>{try{return Object.getOwnPropertyNames(o);}catch{return [];}};
    const nodes=new Set(),seen=new Set();
    const add=n=>{for(let i=0;n&&i<12&&nodes.size<180;i++,n=n.parentElement)nodes.add(n);};
    for(const n of document.querySelectorAll('main,[role="main"],[data-turn-key],[data-response-body],[data-user-message-bubble],[data-chatgpt-composer],#prompt-textarea,#root,#__next')){add(n);if(nodes.size>=100)break;}
    for(const n of [...nodes].slice(0,24))for(const child of [...n.children].slice(0,3))if(nodes.size<180)nodes.add(child);
    add(document.body);add(document.documentElement);
    r.seedCount=nodes.size;
    for(const n of nodes){
      const ks=names(n);
      if(ks.some(k=>k.startsWith('__reactProps$')))r.reactPropsNodes++;
      if(ks.some(k=>k.startsWith('__reactContainer$')||k==='_reactRootContainer'))r.rootContainerNodes++;
      const key=ks.find(k=>k.startsWith('__reactFiber$')||k.startsWith('__reactInternalInstance$'));
      if(!key)continue;r.fiberFound=true;r.fiberNodes++;
      for(let p=own(n,key),i=0;p&&i<80&&r.visited<320;i++,p=own(p,'return')){
        if(seen.has(p))break;seen.add(p);r.visited++;
        const props=own(p,'memoizedProps');if(!props||typeof props!=='object')continue;
        if(Array.isArray(own(props,'renderedTurns')))r.renderedTurnsCandidates++;
        if(Array.isArray(own(props,'turns')))r.turnArrayCandidates++;
        for(const k of ['scope','value','queryClient']){
          const v=own(props,k);if(!v||typeof v!=='object')continue;
          let proto;try{proto=Object.getPrototypeOf(v);}catch{continue;}
          const has=k=>typeof own(v,k)==='function'||typeof own(proto,k)==='function';
          if(has('get')&&has('watch'))r.scopeShapeCandidates++;
          if(has('getQueryData')&&has('getQueryCache'))r.queryClientShapeCandidates++;
        }
      }
    }
    r.elapsedMs=Math.round(performance.now()-started);return r;
  }
  function probeRuntime(){
    const userscript=structuralProbe();
    // Use the normal inline-script mechanism only. If CSP or the browser
    // prevents it, report that limitation and do not attempt a workaround.
    let node=null,page=null,pageStatus='not-executed';
    try{
      node=document.createElement('script');
      node.textContent='(()=>{try{const s=document.currentScript;if(s)s.setAttribute("data-lite-probe",JSON.stringify(('+structuralProbe.toString()+')()));}catch{}})();';
      (document.head||document.documentElement).append(node);
      const raw=node.getAttribute('data-lite-probe');
      if(raw){const v=JSON.parse(raw);if(v&&typeof v.fiberFound==='boolean'&&Number.isFinite(v.seedCount)){page=v;pageStatus='observed';}}
    }catch{pageStatus='unavailable';}finally{node?.remove();}
    return {userscript,page,pageStatus};
  }
  let captureCandidate='',captureSince=0,capturedKey='',observedRoute=null,previousLast=null,observedLast=null;
  function captureMounted(){
    if(document.hidden||kind(route())!=='chat'||busyReason()||reader?.isConnected)return null;
    const p=route(),s=textSnapshot(),last=snap().last;
    if(!last||!document.querySelector(editorSel)||route()!==p)return null;
    const a=[...document.querySelectorAll('a[href]')].find(a=>linkPath(a)===p);
    const title=(a?.textContent?.trim()||document.title.replace(/ - ChatGPT$/,'')||'Conversation').slice(0,160);
    const entry={...s,title,path:p,last,capturedAt:Date.now()};
    for(const k of docs.keys())if(sameChat(k,p))docs.delete(k);docs.set(p,entry);
    let chars=[...docs.values()].reduce((n,d)=>n+d.text.length,0);
    while(docs.size>MAX_DOCS||chars>MAX_CHARS){const k=docs.keys().next().value;chars-=docs.get(k).text.length;docs.delete(k);}
    return entry;
  }
  function observeReader(){
    if(document.hidden||reader?.isConnected)return;
    const p=route();
    if(p!==observedRoute){previousLast=observedLast;observedRoute=p;captureCandidate='';capturedKey='';}
    if(kind(p)==='other'){docs.clear();directory.clear();observedLast=null;previousLast=null;return;}
    rememberDirectory();
    if(kind(p)!=='chat'||busyReason()){captureCandidate='';capturedKey='';return;}
    const s=snap();
    if(!s.last||!s.editor||s.last===previousLast){captureCandidate='';return;}
    observedLast=s.last;
    const key=p+'|'+s.last+'|'+s.turns;
    if(captureCandidate!==key){captureCandidate=key;captureSince=performance.now();return;}
    if(performance.now()-captureSince<900||capturedKey===key)return;
    try{if(captureMounted())capturedKey=key;}catch{}
  }
  function renderReader(p){
    const d=docs.get(p);if(!reader)return false;
    readerSelected=p;readerSelect.value=p;
    if(readerNative)readerNative.textContent=kind(p)==='project'?'Open project':'Open chat';
    if(!d){readerText.textContent='';readerNote.textContent=kind(p)==='project'?'Project directory · open natively to discover chats':'Not captured yet · Open chat to load it natively';return false;}
    readerText.textContent=d.text;readerNote.textContent='Captured text · '+d.messages+' mounted messages · history may be incomplete'+(d.truncated?' · size-limited':'');
    readerText.scrollTop=readerText.scrollHeight;
    return true;
  }
  function closeReader(){reader?.remove();reader=null;readerSelect=null;readerText=null;readerNote=null;readerSelected=null;}
  function openReader(p){
    if(!docs.has(p)&&!directory.has(p))p=docs.keys().next().value||directory.keys().next().value;
    if(!p)return false;
    if(reader)closeReader();
    collapse(true);
    reader=document.createElement('div');reader.id='reader';
    reader.style.cssText='position:fixed;inset:0;background:Canvas;color:CanvasText;display:flex;flex-direction:column;z-index:1;padding:12px;box-sizing:border-box;font:16px system-ui;overscroll-behavior:contain';
    const bar=document.createElement('div');bar.style.cssText='display:flex;gap:8px;align-items:center;flex:none';
    readerSelect=document.createElement('select');readerSelect.setAttribute('aria-label','Captured conversation');readerSelect.style.cssText='flex:1;min-width:0;font:inherit;padding:8px';
    const groups=new Map();
    const entries=new Map(directory);for(const d of docs.values()){for(const k of entries.keys())if(sameChat(k,d.path))entries.delete(k);entries.set(d.path,d);}
    for(const d of [...entries.values()].reverse()){
      if(readerTesting&&!docs.has(d.path))continue;
      const project=d.path.match(/^\/g\/([^/]+)\/(?:c\/|project)/)?.[1]||'';
      if(!groups.has(project)){
        const g=document.createElement('optgroup');
        const projectPath='/g/'+project+'/project';
        g.label=project?(directory.get(projectPath)?.title||cache.find(x=>x.path===projectPath)?.title||'Project'):'Conversations';groups.set(project,g);readerSelect.append(g);
      }
      const o=document.createElement('option');o.value=d.path;o.textContent=(kind(d.path)==='project'?'Project: ':docs.has(d.path)?'':'Not cached: ')+d.title;groups.get(project).append(o);
    }
    const native=document.createElement('button');native.textContent='Close';native.onclick=closeReader;
    readerNative=document.createElement('button');readerNative.textContent='Open chat';readerNative.hidden=readerTesting;readerNative.onclick=()=>{const target=readerSelected;if(!target||busyReason())return;closeReader();if(route()===target||sameChat(route(),target))return;const link=[...document.querySelectorAll('a[href]')].find(a=>{const p=linkPath(a);return p&&(p===target||sameChat(p,target))&&usableLink(a);});if(link){link.click();return;}const a=document.createElement('a');a.href=target;a.target='_self';a.textContent='Open selected conversation';a.style.cssText='display:block;padding:8px';body.append(a);collapse(false);setStatus('Native link unavailable. Tap Open selected conversation to continue; this may reload the page.');};
    bar.append(readerSelect,readerNative,native);
    readerNote=document.createElement('div');readerNote.style.cssText='font-size:12px;opacity:.72;padding:8px 0';
    readerText=document.createElement('pre');readerText.style.cssText='flex:1;min-height:0;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.5;margin:0;padding:8px 0;user-select:text;-webkit-user-select:text';
    readerSelect.onchange=()=>renderReader(readerSelect.value);
    reader.append(bar,readerNote,readerText);ui.append(reader);
    renderReader(p);return true;
  }
  function openText(){
    if(busyReason()){setStatus('Finish the current native interaction first.');return;}
    observeReader();
    collectIndex();rememberDirectory();runtimeProbe=probeRuntime();
    if(!openReader(route()))setStatus('No stable captured conversation yet. Open a chat and try again.');
  }
  function readerFrame(){
    return new Promise(resolve=>{let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);resolve(ok);};const timer=setTimeout(()=>finish(false),1500);requestAnimationFrame(()=>requestAnimationFrame(()=>finish(!document.hidden)));});
  }
  // Discover actual native destinations, not labels that merely look like chats.
  function usableLink(a){
    if(a.target&&a.target!=='_self'||a.closest('[hidden],[aria-hidden="true"],[inert]'))return false;
    const r=a.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&getComputedStyle(a).visibility==='visible';
  }
  function availableLinks(type,origin){
    return [...document.querySelectorAll('a[href]')].filter(a=>{
      const p=linkPath(a);return p&&kind(p)===type&&p!==route()&&!sameChat(p,origin)&&usableLink(a);
    });
  }
  function discoverySummary(){
    const counts={chat:0,project:0,visibleChat:0,visibleProject:0,other:0};
    for(const a of document.querySelectorAll('a[href]')){
      const p=linkPath(a),k=kind(p);
      counts[k]++;if(k!=='other'&&usableLink(a))counts[k==='chat'?'visibleChat':'visibleProject']++;
    }
    // Only structural metadata; never export URLs, conversation titles or bodies.
    const controls=[...document.querySelectorAll('nav button,aside button,header button,main button,main [role="link"]')].filter(n=>n.getClientRects().length);
    const hints=controls.flatMap(n=>{
      const id=n.getAttribute('data-testid')||'',label=n.getAttribute('aria-label')||'';
      return /sidebar|project|conversation|chat|history|navigation/i.test(id+' '+label)?[{tag:n.tagName,role:n.getAttribute('role'),testId:/^[a-z][a-z-]{1,70}$/.test(id)?id:null,sidebarHint:/sidebar|navigation/i.test(label),projectHint:/project/i.test(label),chatHint:/chat|conversation|history/i.test(label)}]:[];
    }).slice(0,24);
    return {kind:kind(route()),counts,controls:hints};
  }
  let readerJourney=null;
  async function acquireSecond(origin,r){
    rememberDirectory();r.discovery=[discoverySummary()];
    const good=()=>!cancelled&&!document.hidden;
    const find=()=>availableLinks('chat',origin)[0];
    let link=find();
    if(!link){
      const d=await discover();r.sidebar=d;r.discovery.push(discoverySummary());link=find();
    }
    if(!good()||route()!==origin)return 'interrupted';
    if(!link){
      // The current project's native link worked in the earlier benchmark.
      const prefix=origin.match(/^\/g\/([^/]+)\/c\//)?.[1];
      const projects=availableLinks('project',origin);
      const project=projects.find(a=>prefix&&linkPath(a).startsWith('/g/'+prefix+'/'))||projects[0];
      if(project&&!busyReason()){
        const target=linkPath(project);readerJourney.project=target;readerJourney.expected=target;r.acquisition='via-project';write(sessionStorage,'readerTest',r);
        setStatus('Opening project to discover another conversation…');project.click();
        for(let i=0;i<48&&good();i++){
          await wait(250);
          if(route()!==origin&&route()!==target)return 'unexpected-route';
          if(route()===target){collectIndex();rememberDirectory();link=find();if(link&&!busyReason())break;}
        }
        r.discovery.push(discoverySummary());
        if(!good())return 'interrupted';
        if(route()!==target)return 'project-navigation-not-reached';
        if(!link)return 'project-has-no-recognized-chat-link';
      }
    }
    if(!link)return 'no-second-native-link';
    if(!good()||busyReason()||!link.isConnected||!usableLink(link))return 'navigation-not-safe';
    const from=route(),target=linkPath(link),oldLast=docs.get(origin)?.last;
    readerJourney.expected=target;
    r.acquisition=r.acquisition==='via-project'?'project-then-chat':'native-chat-link';write(sessionStorage,'readerTest',r);
    setStatus('Collecting a second real conversation…');link.click();
    for(let i=0;i<60&&good();i++){
      await wait(250);observeReader();
      if(sameChat(route(),target)&&[...docs.values()].some(d=>sameChat(d.path,target)&&d.last!==oldLast))return 'captured';
      if(route()!==from&&!sameChat(route(),target))return 'unexpected-route';
    }
    r.discovery.push(discoverySummary());
    return good()?'second-conversation-not-captured':'interrupted';
  }
  // Return only from a destination selected by this test. Never force a
  // document reload, override a draft, or follow a user's unrelated navigation.
  async function restoreReaderOrigin(origin){
    const start=performance.now(),result={status:'not-needed',steps:0};
    const at=p=>route()===p||sameChat(route(),p);
    const safe=()=>!cancelled&&!document.hidden&&!busyReason();
    if(at(origin))return result;
    if(!readerJourney?.expected||!at(readerJourney.expected))return {...result,status:'different-native-route'};
    if(!safe())return {...result,status:'unsafe-or-cancelled'};
    const find=p=>[...document.querySelectorAll('a[href]')].find(a=>{const q=linkPath(a);return q&&(q===p||sameChat(q,p))&&usableLink(a);});
    const go=async(link,target)=>{
      const from=route();if(!safe()||!link?.isConnected||!usableLink(link))return false;
      result.steps++;link.click();
      for(let i=0;i<48&&!cancelled&&!document.hidden;i++){
        await wait(250);
        if(at(target))return true;
        if(route()!==from)return false;
      }
      return false;
    };
    setStatus('Returning to starting conversation…');
    let link=find(origin);
    if(!link){
      const prefix=origin.match(/^\/g\/([^/]+)\/c\//)?.[1];
      const project=readerJourney.project||(prefix?'/g/'+prefix+'/project':null);
      if(project&&!at(project)){
        const p=find(project);
        if(!p||!await go(p,project))return {...result,status:'project-return-unavailable',elapsedMs:round(performance.now()-start)};
      }
      if(project&&at(project)){
        for(let i=0;i<48&&safe();i++){link=find(origin);if(link)break;await wait(250);if(!at(project))break;}
      }
    }
    if(!link||!safe()||!await go(link,origin))return {...result,status:'original-link-unavailable',elapsedMs:round(performance.now()-start)};
    const original=readerJourney.originalLast;let candidate=null,stableSince=0;
    for(let i=0;i<16&&!cancelled&&!document.hidden&&at(origin);i++){
      const s=snap(),ed=document.querySelector(editorSel),ready=!!(s.last&&ed?.getClientRects().length&&!busyReason());
      if(ready&&original&&s.last===original)return {...result,status:'restored',elapsedMs:round(performance.now()-start),originalTurnVerified:true};
      if(ready){if(candidate!==s.last){candidate=s.last;stableSince=performance.now();}else if(performance.now()-stableSince>=750)return {...result,status:'route-restored-stable-editor-and-turn',elapsedMs:round(performance.now()-start),originalTurnVerified:false};}else candidate=null;
      await wait(250);
    }
    return {...result,status:at(origin)?'route-restored-readiness-unverified':'interrupted',elapsedMs:round(performance.now()-start),originalTurnVerified:false};
  }
  async function runReader(){
    if(test)return stopTest('user-cancelled');
    if(readerTesting){cancelled=true;return;}
    if(preparing||copyingImages)return;
    readerTesting=true;cancelled=false;history=[];textProbe=null;lastTest=null;visual=[];visualEpoch++;persistVisual();remove(sessionStorage,'reports');remove(sessionStorage,'textProbe');remove(sessionStorage,'lastTest');update();closeReader();
    const origin=route(),r={version:V,status:'running',samples:[],limitations:['Real mounted text, not raw Markdown or complete history. Tab-memory only; a document reload clears the cache. Native application remains active behind the reader. Frame callbacks indicate paint opportunities, not actual pixels. No text, titles or conversation IDs in this report.']};
    readerJourney={expected:null,project:null,originalLast:snap().last};
    readerTest=r;write(sessionStorage,'readerTest',r);
    try{
      const busy=busyReason();if(busy)throw Error(busy);
      setStatus('Checking native runtime access…');r.initialRuntimeProbe=probeRuntime();
      setStatus('Collecting current conversation…');
      observeReader();await wait(1000);observeReader();
      if(cancelled||route()!==origin||document.hidden)throw Error('interrupted');
      if(docs.size<2)r.acquisitionResult=await acquireSecond(origin,r);
      if(cancelled||document.hidden)throw Error('interrupted');
      runtimeProbe=probeRuntime();r.runtimeProbe=runtimeProbe;r.directory={projects:[...directory.keys()].filter(p=>kind(p)==='project').length,chats:[...directory.keys()].filter(p=>kind(p)==='chat').length,cached:docs.size};
      const pair=[...docs.values()].slice(-2);r.documents=pair.map(d=>({characters:d.text.length,messages:d.messages,turns:d.turns,truncated:d.truncated,roles:d.roles,skipped:d.skipped}));
      if(pair.length<2){r.status='insufficient-real-conversations';return;}
      if(pair[0].text===pair[1].text){r.status='identical-captured-text';return;}
      if(!openReader(pair[0].path))throw Error('reader unavailable');
      const nativeRoute=route(),timeOrigin=performance.timeOrigin;
      for(let i=0;i<6&&!cancelled;i++){
        const d=pair[(i+1)%2],start=performance.now();
        readerSelect.value=d.path;readerSelect.dispatchEvent(new Event('change'));
        const commitMs=performance.now()-start,verified=readerSelected===d.path&&readerText.textContent===d.text;
        const frame=await readerFrame();
        const row={commitMs:round(commitMs),twoFrameMs:round(performance.now()-start),verified,frame,unchangedNativeRoute:route()===nativeRoute&&performance.timeOrigin===timeOrigin};r.samples.push(row);
        if(!verified||!frame||!row.unchangedNativeRoute){r.status='verification-failed';break;}
      }
      if(r.status==='running')r.status=cancelled?'cancelled':r.samples.length===6?'completed':'incomplete';
    }catch(e){r.status=cancelled?'cancelled':'interrupted';r.reason=String(e.message||e).slice(0,120);}
    finally{
      closeReader();
      // Persist measurement before restoration so a native document reload cannot erase it.
      r.restoration={status:'pending'};readerTest=r;write(sessionStorage,'readerTest',r);
      try{r.restoration=await restoreReaderOrigin(origin);}catch(e){r.restoration={status:'error'};}
      readerJourney=null;readerTesting=false;readerTest=r;write(sessionStorage,'readerTest',r);update();collapse(false);
      const returned=route()===origin||sameChat(route(),origin);
      setStatus((r.status==='insufficient-real-conversations'?'No second captured chat. '+(r.acquisitionResult||'')+'. Open another chat in this tab, then Run test.':'Reader test '+r.status+' · '+r.samples.length+' switches.')+(returned?' · Back at start.':' · Could not return automatically; use native navigation.')+' Copy report.');
    }
  }
  function textFrame(url,expected){
    return new Promise(resolve=>{
      const frame=document.createElement('iframe');
      frame.title='Literal text benchmark';
      frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;background:white;z-index:2147482999;pointer-events:none';
      const start=performance.now();let ended=false,timeout=0;
      const done=r=>{if(ended)return;ended=true;cancelFrame=null;clearTimeout(timeout);frame.remove();resolve(r);};
      cancelFrame=()=>done({status:'cancelled'});timeout=setTimeout(()=>done({status:'timeout'}),5000);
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
    finally{if(url)URL.revokeObjectURL(url);textRunning=false;textProbe=report;write(sessionStorage,'textProbe',report);update();setStatus('Text test '+report.status+'.');}
  }
  const supported=!!window.CSS?.supports('content-visibility','auto')&&CSS.supports('contain-intrinsic-block-size','auto 450px');
  const saveActive=()=>active&&write(sessionStorage,'active',active);
  function linkPath(a){
    const raw=a.getAttribute('href')||'';
    return !raw||/^[#?]/.test(raw)?null:path(a.href);
  }
  function collectIndex(){
    const m=new Map(cache.map(x=>[x.path,x]));
    for(const a of document.querySelectorAll('a[href]')){
      const p=linkPath(a);if(!p)continue;
      const title=(a.textContent||a.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,160);
      if(!title||/^skip to (?:main )?content$/i.test(title))continue;
      m.set(p,{path:p,title});
    }
    const p=path(location.href);
    if(p&&!m.has(p))m.set(p,{path:p,title:document.title.replace(/ - ChatGPT$/,'')});
    cache=[...m.values()];
  }
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  async function discover(){
    cache=[];collectIndex();
    const result={initial:cache.length,sidebar:'not-needed'};
    const hasPair=()=>['chat','project'].some(k=>cache.filter(x=>kind(x.path)===k).length>=2);
    if(!hasPair()){
      const open=[...document.querySelectorAll('button,[role="button"]')].find(n=>{
        const name=(n.getAttribute('aria-label')||n.getAttribute('title')||'').trim();
        return (/^(open|expand|show) (?:the )?sidebar$/i.test(name)||n.getAttribute('data-testid')==='open-sidebar-button')&&n.getClientRects().length&&!n.disabled;
      });
      if(open){result.sidebar='open-requested';open.click();}
      else result.sidebar='no-recognized-open-control';
      for(let i=0;i<12&&!cancelled&&!hasPair();i++){await wait(250);collectIndex();}
    }
    result.final=cache.length;result.chat=cache.filter(x=>kind(x.path)==='chat').length;result.project=cache.filter(x=>kind(x.path)==='project').length;
    return result;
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
  function changeLite(v){
    lite=v&&supported;
    clearInterval(refreshTimer);applyLite();
    if(lite)refreshTimer=setInterval(()=>{if(!document.hidden)applyLite();},1500);
  }
  function begin(p,method,step=null){
    if(active||p===route())return;
    const start=now(),before=snap();
    stableAt=0;stableKey='';lastScan=0;
    active={start,from:route(),target:p,method,lite,before,routeAt:null,editorAt:null,turnsAt:null,step,
      segments:[],storageOK:true};
    active.storageOK=saveActive();startSegment();update();
  }
  function startSegment(){
    if(!active)return;
    segment={timeOrigin:round(performance.timeOrigin),joinedAt:now()-active.start,
      ticks:0,lateTicks:0,maxTickGap:0,longTasks:0,longTaskMs:0,hidden:document.hidden,visualCaptureOverlap:!!visualJob,resources:[]};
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
    segment.maxTickGap=Math.max(segment.maxTickGap,round(gap));segment.hidden||=document.hidden;segment.visualCaptureOverlap||=!!visualJob;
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
    active=null;segment=null;remove(sessionStorage,'active');
    update();setStatus(reason==='ready'?(reached?'Ready: '+elapsed+' ms':'Marked ready before target reached'):'Sample '+reason);
    return result;
  }
  function update(){
    if(!selfButton)return;
    selfButton.textContent=preparing||test||readerTesting?'Stop test':'Run test';
    plainButton.hidden=!!test||preparing||readerTesting;
    report.hidden=!!test||preparing||readerTesting||!readerTest&&!lastTest&&!textProbe&&!history.length;
    imageButton.hidden=!!test||preparing||readerTesting||!!readerTest||!visual.some(v=>v.image);
    imageButton.disabled=copyingImages;
    imageButton.textContent=copyingImages?'Copying…':'Copy images ('+visual.filter(v=>v.image).length+')';
    if(test)status.textContent='Testing '+Math.min(test.index+1,test.steps.length)+'/'+test.steps.length+(active?' · '+((now()-active.start)/1000).toFixed(1)+'s':'');
    handle.textContent='Lite '+V+(test||preparing||readerTesting?' · testing':copyingImages?' · copying':readerTest||lastTest?' · report ready':'');

  }
  function setStatus(s){if(status)status.textContent=s;}
  function copyReport(){
    const text=JSON.stringify(readerTest?.version===V?{schema:'fios.chatgpt-lite.reader.v1',version:V,readerTest}:{schema:'fios.chatgpt-lite.navigation.v1',version:V,
      limitations:['Automatic readiness is a DOM proxy, not proof of sendability. Project readiness is weaker without project-specific evidence. Timing samples include probe overhead; warm cache/order and native versus document navigation can confound comparisons. Resource Timing does not expose complete backend work or guarantee cross-origin timing. Timer gaps are not CPU time; visibility and reloads affect them. CSS mode does not prevent JavaScript reconciliation. Visual evidence is a best-effort DOM reconstruction, not a true browser screenshot. Images are session-local and omitted from copied JSON; capture overlap is flagged.'],readerTest,textProbe,visualEvidence:publicVisual(),selfTest:test?testSummary(test,'running'):lastTest,samples:history},null,2);
    if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>{setStatus('Report copied.');if(!visual.some(v=>v.image))collapse(true);},()=>showReport(text));else showReport(text);
    showVisual();
  }
  function showReport(text){collapse(false);let t=ui.querySelector('textarea');if(!t){t=document.createElement('textarea');t.readOnly=true;t.rows=4;body.append(t);}t.value=text;t.focus();t.select();setStatus('Select and copy report.');clampPosition();}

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
  function startTest(discovery){
    if(textRunning||test)return;
    if(active)finish('superseded');
    const busy=busyReason();if(busy)return endPreparation(busy,discovery);
    const origin=route();
    if(!path(origin))return endPreparation('no-current-conversation-or-project',discovery);
    const steps=[],skipped=[],nativePaths=new Set([...document.querySelectorAll('a[href]')].map(linkPath).filter(Boolean));
    for(const type of ['chat','project']){
      const pool=cache.filter(x=>kind(x.path)===type).sort((a,b)=>Number(nativePaths.has(b.path))-Number(nativePaths.has(a.path))||0);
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
    if(!steps.length){
      const other=cache.find(x=>x.path!==origin&&kind(x.path)!=='other');
      if(other){
        const a=origin,b=other.path;
        steps.push({target:b,lite:false,edge:'mixed:warm-B',phase:'warmup'},{target:a,lite:false,edge:'mixed:warm-A',phase:'warmup'});
        for(const enabled of supported?[false,true]:[false]){
          steps.push({target:b,lite:enabled,edge:'mixed:A-B',phase:'measure'},{target:a,lite:enabled,edge:'mixed:B-A',phase:'measure'});
        }
      }
    }
    if(!steps.length)return endPreparation('no-other-native-destination-discovered',discovery);
    steps.push({target:origin,lite:false,edge:'restore',phase:'restore'});
    test={id:globalThis.crypto?.randomUUID?.()||String(Date.now()),started:now(),index:0,steps,skipped,originalLite:false,known:{},results:[],origin,links:cache,discovery};
    const first=snap();if(first.last&&kind(origin)==='chat')test.known[origin]=first.last;
    if(!saveTest()){test=null;return endPreparation('session-storage-failed',discovery);}
    update();setStatus('Self-test started. Leave this tab visible; no messages will be sent.');scheduleNext();
  }
  function testSummary(t,status){
    const rows=t.results.filter(r=>r.phase==='measure');
    const comparisons=[];
    for(const r of rows.filter(x=>!x.lite&&x.reason==='auto-ready')){
      const b=rows.find(x=>x.edge===r.edge&&x.lite&&x.reason==='auto-ready');
      if(!b)continue;
      const applied=(b.readiness?.marked||0)>0||(history.find(x=>x.testId===t.id&&x.edge===b.edge&&x.lite)?.before?.marked||0)>0;
      const overlap=history.some(x=>x.testId===t.id&&x.edge===r.edge&&x.phase==='measure'&&x.segments?.some(s=>s.visualCaptureOverlap));
      const comparable=applied&&!overlap&&r.method===b.method&&r.readiness?.confidence===b.readiness?.confidence&&r.readiness?.confidence==='strong'&&(r.edge.startsWith('chat:')||r.readiness?.identity===b.readiness?.identity)&&!r.hidden&&!b.hidden;
      comparisons.push({edge:r.edge,baselineMs:r.elapsedMs,liteMs:b.elapsedMs,deltaMs:b.elapsedMs-r.elapsedMs,baselineCandidateMs:r.readiness?.firstStableCandidateMs,liteCandidateMs:b.readiness?.firstStableCandidateMs,comparable,treatmentApplied:applied,visualCaptureOverlap:overlap,reason:!applied?'no historical turns marked; CSS treatment not demonstrated':overlap?'visual reconstruction overlapped sample':comparable?'matched transport and readiness proxy; order/cache still confound':'transport, visibility or readiness evidence differs'});
    }
    return {id:t.id,status,elapsedMs:now()-t.started,completed:t.index,total:t.steps.length,skipped:t.skipped,discovery:t.discovery,results:t.results,comparisons,originalModeRestored:status!=='running'&&lite===t.originalLite,returnedToOrigin:route()===t.origin};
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
    changeLite(s.lite);
    if(route()===s.target){
      test.results.push({edge:s.edge,phase:s.phase,lite:s.lite,reason:'already-at-destination'});
      test.index++;if(!saveTest())return stopTest('storage-failed');update();return scheduleNext();
    }
    const a=[...document.querySelectorAll('a[href]')].find(n=>linkPath(n)===s.target&&(!n.target||n.target==='_self'));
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
    update();
    // Timing is finalized and persisted before visual reconstruction starts.
    // Only the first measured native arrival of each destination kind needs
    // a thumbnail; failures have their own checkpoint.
    const id=test.id,label='arrival-'+kind(route());
    if(r.phase==='measure'&&!r.lite&&!visual.some(x=>x.label===label)){
      setStatus('Capturing visual evidence…');
      captureVisual(label).then(()=>{
        if(test?.id!==id)return;
        // A timed-out renderer is not a prerequisite for navigation. Mark
        // overlapping samples and do not launch another reconstruction.
        scheduleNext();
      },()=>{if(test?.id===id)scheduleNext();});
    }else scheduleNext();
  }
  function stopTest(reason){
    if(!test)return;
    clearTimeout(nextTimer);
    if(active?.step){const r=finish(reason);if(r)test.results.push({edge:r.edge,phase:r.phase,lite:r.lite,reason:r.reason,method:r.method,elapsedMs:r.elapsedMs,reached:r.reached});}
    const t=test;test=null;remove(sessionStorage,'test');changeLite(t.originalLite);
    lastTest=testSummary(t,reason);write(sessionStorage,'lastTest',lastTest);
    update();setStatus('Test '+reason+' · '+t.index+'/'+t.steps.length+' steps. Copy report.');
    if(ui&&reason!=='completed'&&!/^user-|unsent-draft|active-stream/.test(reason)&&!busyReason()&&!visualJob){captureVisual('failure').then(()=>{if(!test&&!preparing)showVisual();});}
    else if(ui)showVisual();
  }

  function endPreparation(reason,discovery){
    lastTest={status:reason,discovery,results:[],comparisons:[]};
    write(sessionStorage,'lastTest',lastTest);
    preparing=false;update();setStatus('Test '+reason+'. Copy report.');if(ui)showVisual();
  }
  async function run(){
    if(copyingImages)return;
    if(test)return stopTest('user-cancelled');
    if(preparing){cancelled=true;cancelFrame?.();setStatus('Stopping…');return;}
    if(active)finish('superseded');
    preparing=true;cancelled=false;history=[];textProbe=null;lastTest=null;visualEpoch++;visual=[];rendererDisabled=!!visualJob;persistVisual();clearFallback();
    write(sessionStorage,'reports',history);remove(sessionStorage,'textProbe');remove(sessionStorage,'lastTest');
    update();const origin=route();let discovery=null;
    try{
      const busy=busyReason();if(busy)return endPreparation(busy,null);
      setStatus('Measuring plain text…');
      if(kind(origin)==='chat')await runTextProbe();
      else{textProbe={version:V,status:'skipped',reason:'not-a-conversation'};write(sessionStorage,'textProbe',textProbe);}
      if(cancelled||route()!==origin||document.hidden)return endPreparation(cancelled?'cancelled':'page-changed',discovery);
      setStatus('Discovering conversations…');discovery=await discover();
      if(cancelled||route()!==origin||document.hidden)return endPreparation(cancelled?'cancelled':'page-changed',discovery);
      setStatus('Capturing initial visual evidence…');await captureVisual('initial');
      if(cancelled||route()!==origin||document.hidden)return endPreparation(cancelled?'cancelled':'page-changed',discovery);
      preparing=false;startTest(discovery);update();
    }catch(e){endPreparation('preparation-error: '+String(e.message||e).slice(0,100),discovery);}
  }
  function viewport(){
    const v=window.visualViewport;return {x:v?.offsetLeft||0,y:v?.offsetTop||0,w:v?.width||innerWidth,h:v?.height||innerHeight};
  }
  function place(x,y){
    const v=viewport(),r=host.getBoundingClientRect();
    host.style.right='auto';host.style.left=Math.round(Math.max(v.x+4,Math.min(x,v.x+v.w-r.width-4)))+'px';
    host.style.top=Math.round(Math.max(v.y+4,Math.min(y,v.y+v.h-r.height-4)))+'px';
  }
  function clampPosition(){if(host){const r=host.getBoundingClientRect();place(r.left,r.top);}}
  function installDrag(){
    let drag=null,suppress=false;
    handle.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      const r=host.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};
      suppress=false;handle.setPointerCapture?.(e.pointerId);
    });
    handle.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<6)return;
      drag.moved=true;place(drag.left+dx,drag.top+dy);
    });
    function end(e){
      if(!drag||drag.id!==e.pointerId)return;
      suppress=drag.moved;drag=null;
      if(suppress){const r=host.getBoundingClientRect();write(localStorage,'position',[r.left,r.top]);}
    }
    handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);
    handle.onclick=()=>{if(suppress){suppress=false;return;}collapse(!collapsed);};
    window.addEventListener('resize',clampPosition);
    window.visualViewport?.addEventListener('resize',clampPosition);
    window.visualViewport?.addEventListener('scroll',clampPosition);
  }
  function mount(){
    if(host||!document.body)return;
    host=document.createElement('div');host.id='fios-chatgpt-lite';host.style.cssText='position:fixed;top:52px;right:12px;z-index:2147483000';
    ui=host.attachShadow({mode:'open'});
    ui.innerHTML='<style>:host{font:13px system-ui;color:CanvasText}section{background:Canvas;border:1px solid GrayText;border-radius:9px;padding:4px;max-width:min(320px,85vw);max-height:55vh;overflow:auto}button{font:inherit;color:inherit;background:Canvas;border:1px solid GrayText;border-radius:6px;padding:7px;cursor:pointer}#handle{touch-action:none;user-select:none;cursor:grab;border:0;padding:4px 7px}#body{padding:4px;max-width:280px}#actions{display:flex;flex-wrap:wrap;gap:4px}#status{font-size:12px;overflow-wrap:anywhere;margin-top:4px}#status:empty{display:none}textarea{display:block;width:min(270px,75vw);font:11px monospace}[hidden]{display:none!important}</style><section><button id="handle" aria-label="Toggle Lite panel; drag to move" aria-expanded="false"></button><div id="body" hidden><div id="actions"><button id="run">Run test</button><button id="text">Reader</button><button id="report" hidden>Copy report</button><button id="images" hidden>Copy images</button></div><div id="status" role="status"></div></div></section>';
    selfButton=ui.getElementById('run');plainButton=ui.getElementById('text');report=ui.getElementById('report');status=ui.getElementById('status');imageButton=ui.getElementById('images');handle=ui.getElementById('handle');body=ui.getElementById('body');
    selfButton.onclick=runReader;plainButton.onclick=openText;report.onclick=copyReport;imageButton.onclick=copyImages;
    document.body.append(host);update();applyLite();
    const pos=read(localStorage,'position',null);if(Array.isArray(pos)&&pos.length===2&&pos.every(Number.isFinite))place(...pos);
    installDrag();collapse(!test);
    if(lite&&supported)refreshTimer=setInterval(()=>{if(!document.hidden)applyLite();},1500);
    if(test){setStatus('Test resumed');if(!active)scheduleNext();}
  }
  document.addEventListener('click',e=>{
    if(test&&e.isTrusted){const a=e.target instanceof Element?e.target.closest('a[href]'):null;if(a&&linkPath(a)&&linkPath(a)!==route())stopTest('user-navigation');}
  },true);
  document.addEventListener('input',e=>{if(test&&e.isTrusted&&e.target instanceof Element&&e.target.closest(editorSel))stopTest('user-edit');},true);
  window.addEventListener('pagehide',checkpoint);
  document.addEventListener('visibilitychange',()=>{if(segment&&document.hidden)segment.hidden=true;checkpoint();});
  if(active&&(!active.target||!Array.isArray(active.segments)||now()-active.start>120000)){active=null;remove(sessionStorage,'active');if(test&&Array.isArray(test.results)&&Array.isArray(test.steps))stopTest('interrupted-sample');}
  if(test&&(!Array.isArray(test.links)||!Array.isArray(test.steps)||!Array.isArray(test.results))){test=null;remove(sessionStorage,'test');}
  if(test&&(now()-test.started>600000||active&&active.step?.testId!==test.id)){stopTest('expired-or-inconsistent');}
  if(test&&active?.step)lite=active.lite&&supported;
  if(active&&!test){active=null;remove(sessionStorage,'active');}
  function boot(){mount();if(active&&!segment)startSegment();observeReader();setInterval(observeReader,1500);}
  window.addEventListener('pagehide',()=>{docs.clear();directory.clear();closeReader();});
  document.addEventListener('click',e=>{if(readerTesting&&e.isTrusted&&!e.composedPath().includes(host))cancelled=true;},true);
  document.addEventListener('input',e=>{if(readerTesting&&e.isTrusted&&!e.composedPath().includes(host))cancelled=true;},true);
  if(document.body&&document.readyState!=='loading')boot();else document.addEventListener('DOMContentLoaded',boot,{once:true});
})();