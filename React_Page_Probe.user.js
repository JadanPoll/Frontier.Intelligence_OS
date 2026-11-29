// ==UserScript==
// @name         Frontier React Page Probe
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.0
// @match        https://chatgpt.com/*
// @match        https://example.com/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// @noframes
// ==/UserScript==
(()=>{
  'use strict';
  if(window.top!==window)return;
  const started=performance.now();
  const own=(o,k)=>{try{return Object.getOwnPropertyDescriptor(o,k)?.value;}catch{return undefined;}};
  const keys=o=>{try{return Object.getOwnPropertyNames(o);}catch{return [];}};
  function probe(){
    const t=performance.now(),out={schema:'fios.react-page-probe.v1',version:'0.1.0',origin:location.origin,requestedWorld:'page',scriptExecuted:true,startedMs:Math.round(started),readyState:document.readyState,seedCount:0,fiberNodes:0,propsNodes:0,containerNodes:0,existingHook:false,rendererCount:0,rendererLookupAvailable:0,rendererLookupHits:0,visited:0,turnArrayCandidates:0,scopeShapeCandidates:0};
    const seeds=new Set(),visited=new Set(),fibers=new Set();
    for(const n of document.querySelectorAll('main,[role="main"],[data-turn-key],[data-response-body],[data-user-message-bubble],[data-chatgpt-composer],#prompt-textarea,#root,#__next')){
      for(let p=n,i=0;p&&i<10&&seeds.size<160;i++,p=p.parentElement)seeds.add(p);
      if(seeds.size>=120)break;
    }
    if(document.body)seeds.add(document.body);seeds.add(document.documentElement);
    for(const n of [...seeds].slice(0,24))for(const child of [...n.children].slice(0,3))if(seeds.size<160)seeds.add(child);
    out.seedCount=seeds.size;
    for(const n of seeds){
      const ks=keys(n),f=ks.find(k=>k.startsWith('__reactFiber$')||k.startsWith('__reactInternalInstance$'));
      if(f){out.fiberNodes++;const v=own(n,f);if(v)fibers.add(v);}
      if(ks.some(k=>k.startsWith('__reactProps$')))out.propsNodes++;
      if(ks.some(k=>k.startsWith('__reactContainer$')||k==='_reactRootContainer'))out.containerNodes++;
    }
    // Existing standard DevTools hook only. Do not install/modify a hook.
    const hook=window.__REACT_DEVTOOLS_GLOBAL_HOOK__;
    out.existingHook=!!hook;
    if(hook?.renderers instanceof Map){
      out.rendererCount=hook.renderers.size;
      for(const renderer of [...hook.renderers.values()].slice(0,8)){
        if(typeof renderer?.findFiberByHostInstance!=='function')continue;
        out.rendererLookupAvailable++;
        for(const n of [...seeds].slice(0,12)){
          try{const f=renderer.findFiberByHostInstance(n);if(f){out.rendererLookupHits++;fibers.add(f);}}catch{}
        }
      }
    }
    for(const f of fibers)for(let p=f,i=0;p&&i<80&&visited.size<320;i++,p=own(p,'return')){
      if(visited.has(p))break;visited.add(p);
      const props=own(p,'memoizedProps');if(!props||typeof props!=='object')continue;
      if(Array.isArray(own(props,'renderedTurns'))||Array.isArray(own(props,'turns')))out.turnArrayCandidates++;
      for(const k of ['scope','value']){
        const v=own(props,k);if(!v||typeof v!=='object')continue;
        try{const proto=Object.getPrototypeOf(v),has=k=>typeof own(v,k)==='function'||typeof own(proto,k)==='function';if(has('get')&&has('watch'))out.scopeShapeCandidates++;}catch{}
      }
    }
    out.visited=visited.size;out.elapsedMs=Math.round(performance.now()-t);
    return out;
  }
  function mount(){
    if(!document.body||document.getElementById('fios-react-page-probe'))return;
    const host=document.createElement('div');host.id='fios-react-page-probe';
    host.style.cssText='position:fixed;bottom:90px;right:12px;z-index:2147483001';
    const root=host.attachShadow({mode:'open'});
    const button=document.createElement('button');button.textContent='React probe 0.1 · Copy';
    button.style.cssText='font:13px system-ui;padding:8px;background:Canvas;color:CanvasText;border:1px solid GrayText;border-radius:8px';
    button.onclick=async()=>{
      let out;try{out=probe();}catch{out={schema:'fios.react-page-probe.v1',version:'0.1.0',origin:location.origin,requestedWorld:'page',scriptExecuted:true,status:'probe-error'};}
      const text=JSON.stringify(out,null,2);
      try{await navigator.clipboard.writeText(text);button.textContent='React probe · Copied';}
      catch{let area=root.querySelector('textarea');if(!area){area=document.createElement('textarea');area.readOnly=true;area.rows=8;area.style.cssText='display:block;width:min(300px,80vw)';root.append(area);}area.value=text;area.focus();area.select();}
    };
    root.append(button);document.body.append(host);
  }
  if(document.body)mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();
