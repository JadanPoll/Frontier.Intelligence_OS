// ==UserScript==
// @name         GitHub Pocket - Repository Atlas
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.4.70
// @description  Fast public repository viewer, static navigation, bookmarks, notes and revision-pinned context copying.
// @match        https://github.com/*
// @run-at       document-idle
// @inject-into  content
// @grant        GM.xmlHttpRequest
// @grant        GM_xmlhttpRequest
// @connect      api.github.com
// @connect      raw.githubusercontent.com
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.GitHub_Pocket.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.GitHub_Pocket.user.js
// @noframes
// ==/UserScript==

(function githubPocket(){
  'use strict';
  if(window.top!==window || document.getElementById('github-pocket-atlas'))return;
  const V='0.4.70', API='https://api.github.com/repos/', RAW='https://raw.githubusercontent.com/';
  const FILE_LIMIT=750000, MAX_ROWS=400, shaRe=/^[a-f0-9]{40,64}$/i;
  const events=[], started=performance.now();
  let snapshot=null, current=null, dir='', filter='', raw=false, generation=0, fileGeneration=0, busy=false, cached=false, storageWarning='', shown=false, recent=[], sourceIndex=new Map();
  let sourceResize=null;
  let refEpoch=0,refCache=null,refCacheEpoch=-1,refLens=false,refPaint=null,refRefresh=null;
  let atlasMode=false,pathAtlas=null,scanRun=null,scanSummary=null,termFilter=null,roleFilter='',extFilter='',facetCache=null,scanView=false,folderSummaries=null;
  const host=document.createElement('div');host.id='github-pocket-atlas';
  const root=host.attachShadow({mode:'open'});
  const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
  const button=(text,fn,title)=>{const b=el('button',text);b.type='button';if(title)b.title=title;b.onclick=fn;return b;};
  const ROLES={code:['‹›','Code','#2463a0','#e9f2fc'],tests:['✓','Tests','#19764e','#e3f5e9'],docs:['▤','Docs','#966410','#fff2d5'],deps:['▣','Deps','#687280','#eef0f3'],tools:['›_','Tools','#087c83','#e2f5f4'],config:['⚙','Config','#a15b25','#faeee3'],other:['·','Other','#69717c','#f1f3f5'],folder:['▸','Folder','#687280','#eef0f3'],security:['◆','Security','#a23f50','#fae8ed']};
  const LANG={swift:['Swift','#a14e30','#fae9e1'],m:['ObjC','#2563a5','#e9f2fc'],mm:['ObjC++','#2563a5','#e9f2fc'],c:['C','#2563a5','#e9f2fc'],h:['.h','#607b9b','#edf2f7'],cpp:['C++','#2563a5','#e9f2fc'],cc:['.cc','#2563a5','#e9f2fc'],hpp:['.hpp','#607b9b','#edf2f7'],py:['Py','#936b12','#fff3d2'],js:['JS','#936b12','#fff3d2'],ts:['TS','#2563a5','#e9f2fc'],tsx:['TSX','#2563a5','#e9f2fc'],jsx:['JSX','#936b12','#fff3d2'],rs:['Rs','#a14e30','#fae9e1'],go:['Go','#087c83','#e2f5f4'],cu:['CUDA','#42751f','#ebf4dc'],cuh:['.cuh','#42751f','#ebf4dc'],md:['MD','#976613','#fff2d9'],json:['JSON','#687280','#eef0f3'],yaml:['YAML','#687280','#eef0f3'],yml:['YML','#687280','#eef0f3'],sh:['SH','#087c83','#e2f5f4'],vhd:['VHD','#a14e30','#fae9e1'],vhdl:['VHD','#a14e30','#fae9e1'],sv:['SV','#a14e30','#fae9e1'],v:['V','#a14e30','#fae9e1']};
  const css=el('style');css.textContent=`
  :host{all:initial;color:#20252b;font:14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif}
  *{box-sizing:border-box} [hidden]{display:none!important}
  button,input,select,textarea{font:inherit;color:inherit}button,a,input,select,textarea{-webkit-tap-highlight-color:transparent}
  button{cursor:pointer;border:1px solid #d5dbe2;background:#fff;border-radius:7px;padding:8px 10px;min-height:37px}
  button:hover,button:focus-visible{background:#eff5fb}button:disabled{opacity:.5;cursor:default}
  a{color:#0757a5} input,select,textarea{min-width:0;border:1px solid #ccd3db;border-radius:7px;padding:8px;background:white}
  #launcher{position:fixed;right:12px;top:76px;z-index:2147483600;box-shadow:0 2px 8px #0002;font-weight:600}
  #panel{position:fixed;inset:0;z-index:2147483601;background:#f8fafc;display:flex;flex-direction:column;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));overflow:hidden}
  .bar{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:4px}.grow{flex:1;min-width:100px}.icon-btn{min-width:37px;padding:5px 8px;font-size:18px;line-height:1.15}.status-row{display:flex;align-items:center;gap:8px;border-bottom:1px solid #d5dbe2}.status-row .status{flex:1;min-width:0;border:0}.version{padding:0 8px;white-space:nowrap;color:#64748b;font-size:11px}.overflow-menu{position:relative;flex:0 0 auto}.overflow-menu summary{list-style:none;cursor:pointer;min-width:37px;min-height:37px;border:1px solid #d5dbe2;border-radius:7px;background:white;display:grid;place-items:center;font-size:20px}.overflow-menu summary::-webkit-details-marker{display:none}.menu-content{position:absolute;right:0;top:42px;z-index:5;display:flex;flex-direction:column;gap:5px;padding:7px;background:white;border:1px solid #d5dbe2;border-radius:8px;box-shadow:0 6px 22px #0002;min-width:210px}.menu-content button{text-align:left}.menu-content select{width:100%}.native-icon{font-size:19px;text-decoration:none;padding:5px 8px;line-height:1.4}.file-words{max-width:100%}
  .facets{display:flex;flex:0 0 39px;align-items:center;gap:4px;padding:3px 5px;overflow-x:auto;overflow-y:hidden;min-width:0;border-bottom:1px solid #edf0f3}.facets>*{flex:0 0 auto;white-space:nowrap}.facets button{min-height:30px;padding:4px 7px;font-size:12px;border-color:transparent;color:var(--ink,#586675);background:var(--tint,#f1f3f5)}.facets button[aria-pressed="true"]{border-color:var(--ink,#46576a);box-shadow:inset 0 -2px var(--ink,#46576a);font-weight:700}.facets select{font-size:12px;max-width:92px;padding:4px}.facets .role-picker{max-width:96px;flex:0 0 auto}.facet-divider{width:1px;height:23px;background:#d7dce2}.kind-tag{flex:0 0 35px;text-align:center;border-radius:5px;padding:4px 1px;font-size:11px;font-weight:650;color:var(--ink);background:var(--tint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row[data-role="tests"] .file-label{color:#19764e}.row[data-role="docs"] .file-label{color:#966410}.row[data-role="deps"] .file-label{color:#687280}.row[data-role="config"] .file-label{color:#a15b25}.row[data-role="tools"] .file-label{color:#087c83}.row[data-role="security"] .file-label{color:#a23f50}.row.active .file-label{font-weight:650}.nav .file-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nav .file-summary{gap:2px}.nav .file-words{white-space:nowrap}.nav .row{padding:5px 7px;min-height:36px}.nav .row .file-heat{flex:0 0 48px;min-width:48px}.nav .file-words.path-hint{color:#8a939d}.small{font-size:12px;color:#586675;overflow-wrap:anywhere}.status{min-height:24px;padding:4px 8px;border-bottom:1px solid #d5dbe2}
  .body{display:grid;grid-template-columns:minmax(230px,32%) minmax(0,1fr);flex:1;min-height:0;gap:8px}
  .nav,.reader{display:flex;flex-direction:column;min-height:0;min-width:0;border:1px solid #d5dbe2;background:white;border-radius:9px;overflow:hidden}
  .scroll{overflow:auto;overscroll-behavior:contain;flex:1;min-height:0}
  .row{width:100%;border:0;border-bottom:1px solid #edf0f3;border-radius:0;text-align:left;display:flex;gap:7px;align-items:center;padding:8px;overflow-wrap:anywhere}
   .row.active{background:#e9f2ff;color:#084b94}.row.focus{box-shadow:inset 4px 0 #c88b19;background:#fff5d9}
  .file-label{flex:1;min-width:0}.file-heat{display:flex;gap:2px;height:8px;margin-top:4px;max-width:110px;min-width:70px}.file-heat i{flex:1;background:#e9e7ee;border-radius:1px}.file-heat i[data-level='1']{background:#dcd1ef}.file-heat i[data-level='2']{background:#b9a2df}.file-heat i[data-level='3']{background:#8e6cbf}.row .file-heat{flex:0 0 74px;margin-top:0}.atlas-terms{display:flex;gap:5px;flex-wrap:wrap}.atlas-terms button{min-height:32px;font-size:12px;padding:5px 8px}.atlas-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.atlas-file{display:flex;align-items:center;gap:8px;width:100%;text-align:left;margin:4px 0}.atlas-file .file-heat{flex:0 0 90px}.file-summary{display:flex;flex-direction:column;min-width:0;flex:1;gap:3px}.file-words{font-size:11px;color:#655d79;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.atlas-card{padding:8px 10px;border:1px solid #e0dce7;border-radius:8px;margin:7px 0;background:white}.atlas-card .atlas-file{border:0;padding:2px 0;min-height:30px;margin:0;font-weight:600}.atlas-card .atlas-terms{margin-top:3px}.atlas-section-title{font-size:12px;font-weight:650;color:#647080;margin-top:8px}.atlas-section-title sup,.atlas-terms sup{font-size:10px;line-height:0;margin-left:3px;color:#7656a6}.atlas-terms button[data-family=true]{box-shadow:inset 2px 0 #9c7bc9;color:#62458c}.atlas-terms .atlas-more{background:white!important;border-style:dashed;color:#647080}.atlas-card .atlas-terms button{background:#f7f4fb}.atlas-heat{display:flex;gap:3px;margin-top:5px}.atlas-heat button{flex:1;min-width:0;min-height:24px;padding:0;border:0;background:#e9e7ee;border-radius:3px}.atlas-heat button[data-level='1']{background:#dcd1ef}.atlas-heat button[data-level='2']{background:#b9a2df}.atlas-heat button[data-level='3']{background:#8e6cbf}
  .coverage{font-size:10px;color:#87919d;white-space:nowrap;line-height:1.2}.coverage[data-indexed='true']{color:#6a469c;font-weight:650}.nav-entry[data-indexed='1']{box-shadow:inset 3px 0 #b49bd9}.nav-entry{display:flex;align-items:center;border-bottom:1px solid #edf0f3}.nav-entry>.row{flex:1;min-width:0;border-bottom:0}.nav-entry:has(.row.active){background:#e9f2ff}.nav-entry:has(.row.focus){background:#fff5d9}.source-timeline{display:flex;align-items:center;min-height:30px;border:0;background:transparent;padding:5px 7px;touch-action:manipulation;cursor:crosshair}.source-timeline.compact{flex:0 0 82px;min-width:0;padding:6px 5px}.source-timeline.wide{width:100%;min-height:25px;padding:4px 0}.timeline-track{position:relative;display:block;width:100%;height:10px;background:#e9e7ee;border-radius:3px;overflow:hidden}.wide .timeline-track{height:15px}.timeline-mark{position:absolute;top:0;height:100%;min-width:2px;background:#dcd1ef}.timeline-mark[data-level="2"]{background:#b9a2df}.timeline-mark[data-level="3"]{background:#8e6cbf}.timeline-cursor{position:absolute;top:0;height:100%;border:1.5px solid #334155;background:#ffffff20;min-width:3px;pointer-events:none}.source-timeline:focus-visible{outline:2px solid #2563a5}.vocab-strip .source-timeline.wide{max-width:none!important;min-height:25px!important;padding:4px 0!important}.path{font-weight:600;overflow-wrap:anywhere}.content{padding:14px;line-height:1.55;overflow-wrap:anywhere}
  pre{margin:8px 0;white-space:pre;overflow:auto;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;background:#f5f7fa;padding:10px;border-radius:5px;tab-size:4}
   .source-end-space{display:block;background:#f0f2f5;user-select:none;-webkit-user-select:none;pointer-events:none;overflow-anchor:none}.source-end-space:before{content:'End of file';display:block;padding:8px 12px;color:#87919d;font:11px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;white-space:normal}pre.source{margin:0;padding:8px 0 18px;background:white;min-height:100%;min-width:100%;width:max-content;overflow:visible;border-radius:0;line-height:1.55}.source-chunk{display:flex;align-items:stretch;min-width:100%;line-height:inherit;white-space:pre}.source-gutter{flex:0 0 6ch;text-align:right;padding-right:1.2ch;color:#8a939d;user-select:none;-webkit-user-select:none;background:#f6f8fa}.source-code{flex:1;padding:0 12px;white-space:pre;min-width:0}.source[data-discovery="false"] .source-term{background:transparent!important;text-decoration:none!important}.overview-words[data-discovery="false"] button{background:#f3f5f7!important;color:#34465b!important;box-shadow:none!important}.timeline-track[data-discovery="false"] .timeline-mark[data-layer="lexical"]{visibility:hidden;pointer-events:none}.vocab-strip .focus-key[data-discovery="false"]{opacity:.55;border-color:transparent!important;background:white!important}.vocab-strip .focus-key[data-discovery="true"]{border-color:#ac8bd7!important;background:#f5effb!important;color:#584078!important;box-shadow:none!important}.source-term{background:#d7c6ef;color:inherit;border-radius:2px;text-decoration:underline;text-decoration-color:#9979c7;text-underline-offset:2px}.source-jump .source-code{outline:1px solid #bd9b56;outline-offset:-1px}
  .vocab-region{box-shadow:none}.vocab-region[data-selected='1']{box-shadow:none}
  [data-block="comment"]{--block-bg:#f7f8f7;--block-ink:#a1ada2}[data-block="directive"]{--block-bg:#fffbf0;--block-ink:#e0ba67}[data-block="type"]{--block-bg:#f4f8fd;--block-ink:#91b4df}[data-block="function"]{--block-bg:#f5faf9;--block-ink:#86bfb5}[data-block="data"]{--block-bg:#fdf7f3;--block-ink:#d0a089}
  .source-chunk[data-block]{background:var(--block-bg)}.source-chunk[data-block-start="true"] .source-code{box-shadow:inset 0 1px #73849b15}.source-chunk[data-block] .source-gutter{background:var(--block-bg);box-shadow:inset 3px 0 var(--block-ink)}
  [data-role="setup"]{--role-ink:#4186b4}[data-role="cleanup"]{--role-ink:#927b5c}[data-role="compute"]{--role-ink:#d16d3c}[data-role="memory"]{--role-ink:#158f8b}[data-role="parse"]{--role-ink:#c39328}[data-role="validate"]{--role-ink:#65964d}[data-role="sync"]{--role-ink:#3e65b5}[data-role="io"]{--role-ink:#39869c}[data-role="dispatch"]{--role-ink:#aa6f4b}[data-role="recovery"]{--role-ink:#be5369}[data-role="coordination"]{--role-ink:#697e96}[data-role="delegate"]{--role-ink:#9aa3ac}
  .timeline-track.has-roles{height:18px}.wide .timeline-track.has-roles{height:27px}.has-roles .timeline-mark[data-layer="lexical"]{top:0;height:25%}.has-roles .timeline-mark[data-layer="structure"]{top:32%;height:30%}.timeline-mark[data-layer="role"]{top:70%;height:30%;min-width:0;background:var(--role-ink);border-radius:1px;box-shadow:inset -1px 0 #ffffff65}.timeline-track.has-roles{background:linear-gradient(to bottom,#f3eff8 0 25%,white 25% 32%,#f2f4f6 32% 62%,white 62% 70%,#f2f4f6 70%)}.timeline-cursor{z-index:5;background:transparent} .source-gutter[data-role]{position:relative}.source-gutter[data-role]:after{content:"";position:absolute;right:0;top:3px;width:3px;height:12px;border-radius:1px;background:var(--role-ink)}.function-role{display:inline-block;margin-left:1.6ch;vertical-align:baseline;line-height:1;font-size:10px;color:var(--role-ink);font-weight:600;user-select:none}.function-role:before{content:attr(data-label);border:1px solid currentColor;border-radius:3px;padding:1px 4px}.role-legend{display:flex;gap:7px;flex-wrap:wrap;font-size:10px;color:#66717e}.role-key:before{content:"";display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:3px;background:var(--role-ink)}.timeline-track.has-blocks{height:14px}.wide .timeline-track.has-blocks{height:20px}.timeline-track.has-blocks.has-roles{height:18px}.wide .timeline-track.has-blocks.has-roles{height:27px}.has-blocks .timeline-mark[data-layer="lexical"]{top:0;height:34%;min-width:2px}.timeline-mark[data-layer="structure"]{top:34%;height:66%;min-width:0;background:var(--block-ink);box-shadow:inset -1px 0 #ffffff75}.has-blocks.has-roles .timeline-mark[data-layer="lexical"]{top:0;height:25%}.has-blocks.has-roles .timeline-mark[data-layer="structure"]{top:32%;height:30%}.source-chunk[hidden],.focus-actions[hidden]{display:none!important}.source-chunk[data-dim="true"]{background:white!important}.source-chunk[data-dim="true"] .source-code{color:#9199a1;box-shadow:none}.source-chunk[data-dim="true"] .source-gutter{color:#aab0b6;background:#fafafa;box-shadow:none}.source-chunk[data-dim="true"] .source-term{background:transparent;color:inherit;text-decoration:none}.source-chunk[data-dim="true"] .function-role,.source-chunk[data-dim="true"] .source-gutter:after{opacity:.2}.source-chunk[data-match="true"] .source-gutter{color:#4b5866}.source-gap{display:block!important;width:100%;min-height:25px;text-align:left;font:11px system-ui;color:#677582;background:#f2f4f6;border:0;border-top:1px solid #e4e8ec;border-bottom:1px solid #e4e8ec;border-radius:0;padding:4px 12px;cursor:pointer}.timeline-mark[data-dim="true"]{opacity:.12}.focus-legend{display:flex;align-items:center;gap:5px;min-width:0;flex-wrap:wrap}.focus-list{display:flex;align-items:center;gap:3px;flex:1 1 100%;overflow-x:auto;scrollbar-width:none;padding:1px 0}.focus-list>*{flex-shrink:0}.vocab-strip .focus-key,.vocab-strip .focus-action{font-size:11px;min-height:26px!important;max-height:none;padding:3px 6px!important;background:white;border:1px solid transparent;border-radius:4px;color:#677582;max-width:none}.vocab-strip .focus-key sup{font-size:9px;line-height:0;vertical-align:super;margin-left:2px;font-weight:600;color:var(--role-ink,var(--block-ink,#7656a6))}.focus-key:before{content:"";display:inline-block;width:8px;height:8px;border-radius:2px;background:var(--role-ink,var(--block-ink,#ac8bd7));margin-right:4px}.vocab-strip .focus-key[data-in-view="true"]{border-color:var(--role-ink,var(--block-ink,#ac8bd7));color:#27384a}.vocab-strip .focus-key[aria-pressed="true"]{background:#e7edf4!important;border-color:#526a83;color:#263e58;font-weight:650;box-shadow:inset 0 -2px var(--role-ink,var(--block-ink,#ac8bd7))}.focus-actions{display:flex;align-items:center;gap:5px;flex:1;justify-content:flex-end}.focus-count{font-size:11px;color:#687482;margin-right:auto}.vocab-strip .focus-action{border-color:#d4dce4}.vocab-strip .focus-action[aria-pressed="true"]{background:#e7edf4}.vocab-strip{max-height:184px}.timeline-row{display:flex;flex-direction:column;align-items:stretch;gap:2px;min-width:0}.timeline-row>.source-timeline.wide{flex:0 0 auto;width:100%;min-width:0;padding:2px 0!important}.timeline-legend{display:flex;align-items:center;gap:7px;white-space:nowrap;overflow-x:auto;flex-wrap:nowrap;font-size:10px;color:#586675;scrollbar-width:none}.timeline-legend>*{flex-shrink:0}.timeline-legend .role-legend{flex-wrap:nowrap;border-left:1px solid #dbe0e4;padding-left:7px}.legend-item{white-space:nowrap}.legend-item:before{content:"";display:inline-block;width:7px;height:7px;border-radius:2px;background:var(--block-ink);margin-right:3px}.vocab-strip{display:flex;flex:0 0 auto;flex-direction:column;min-width:0;max-height:none;gap:3px;overflow:hidden;padding:4px 6px;border-bottom:1px solid #e3e1eb;background:white}.overview-words{display:flex;flex-wrap:wrap;gap:3px}.overview-words button{background:#f3f5f7!important;color:#34465b;min-height:25px!important;padding:3px 6px!important;max-width:100%!important} .overview-words button[data-in-view='near']{background:#e9e2f5!important;color:#584078}.overview-words button[data-in-view='yes']{background:#d7c6ef!important;color:#3e2860;box-shadow:inset 0 -2px #8e6cbf}.overview-words button[aria-pressed=true]{outline:1px solid #bb8b30;outline-offset:-1px}.overview-words button[data-kind='comment']{font-style:italic}.vocab-strip{overflow:hidden;max-height:none;flex-shrink:0}.beacon-map{align-items:center;column-gap:4px;row-gap:2px;max-height:82px;overflow:auto;flex:0 1 auto;scrollbar-width:thin}.beacon-cluster{display:contents}.vocab-strip .beacon-map button{font-weight:400!important;font-style:normal;font-size:12px!important;min-height:18px!important;max-height:24px!important;padding:1px 4px!important;line-height:1.25;border:0!important;border-radius:3px;box-shadow:none!important;background:#f2f3f5!important}.vocab-strip .beacon-map button[data-in-view="yes"],.vocab-strip .beacon-map button[data-scope="true"]{background:#d9c7ef!important;color:#422b65}.vocab-strip .beacon-map button[data-in-view="near"]{background:#eee6f8!important;color:#584078}.vocab-strip .beacon-map[data-discovery="true"] button[data-related="true"]{text-decoration:underline dotted;text-underline-offset:2px}.vocab-strip .beacon-map .beacon-scope{flex:0 0 184px;width:184px;max-width:184px!important;font-size:12px!important;text-align:left;background:#f2f3f5!important}.vocab-strip .beacon-map .beacon-scope[data-active="true"]{background:#d9c7ef!important;color:#422b65}.vocab-strip .beacon-map[data-discovery="false"] button{background:#f2f3f5!important;color:#34465b!important}.beacon-footer{flex:0 0 auto;min-width:0;background:white}.beacon-footer:has(.local-beacons:not([hidden])){border-top:1px solid #e3e1eb;padding:3px 6px}.beacon-footer .local-beacons{height:38px;box-sizing:border-box}.local-beacons{display:flex;align-content:flex-start;align-items:center;flex-wrap:wrap;gap:2px;flex:0 0 38px;min-width:0;overflow-x:hidden;overflow-y:auto;scrollbar-width:thin}.local-beacons[hidden]{display:none!important}.beacon-footer .local-beacons button{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px!important;font-weight:400!important;line-height:1.2;min-height:18px!important;max-height:18px!important;max-width:220px;flex:0 0 auto;padding:1px 3px!important;border:0!important;border-radius:2px;background:#f0eaf8!important;color:#654c84}.beacon-footer .local-beacons button[data-in-view="yes"]{background:#d9c7ef!important;color:#422b65}.vocab-strip .beacon-map .reference-toggle{flex:0 0 24px;min-height:18px!important;text-align:center;font-size:12px!important;color:#52768b;background:#eef3f5!important}.vocab-strip .beacon-map .reference-toggle[aria-pressed="true"]{background:#d9e9ee!important;color:#27596e!important;outline:1px solid #6590a3}.local-beacons .ref-label{font-size:11px;color:#647481;white-space:nowrap;flex:0 0 auto}.beacon-footer .reference-beacons button[data-direction="up"]{background:#e3eef9!important;color:#335d83}.beacon-footer .reference-beacons button[data-direction="down"]{background:#e3f1e9!important;color:#376c58}.beacon-footer .reference-beacons button[data-direction="unresolved"]{background:#f3f5f6!important;color:#63727d}.nav-entry[data-reference="up"]{background:#edf4fb}.nav-entry[data-reference="down"]{background:#edf7f1}.nav-entry[data-reference="both"]{background:#e7f0f3}.nav-entry[data-reference="native"]{background:#f0e8f8}.beacon-footer .reference-beacons button[data-direction="native"]{background:#eee5f7!important;color:#654787}.ref-count{font-size:10px;color:#42697b;flex:0 0 auto;padding:2px 4px;white-space:nowrap}.timeline-row{flex-shrink:0}.overview-heat{display:flex;align-items:center;gap:4px;overflow-x:auto;flex:0 0 auto}.overview-heat>*{flex:0 0 auto}.overview-heat button{min-height:24px!important;padding:2px 6px!important}.source-gutter,.source-code{line-height:inherit;white-space:pre;font:inherit;line-height:inherit}.vocab-strip button{white-space:nowrap;font-size:12px;min-height:30px;max-height:34px;max-width:230px;overflow:hidden;text-overflow:ellipsis;padding:5px 8px;background:#f5f0fc}.vocab-strip button[aria-pressed='true']{background:#e0d7f6}
.file-index-preview{display:flex;flex-wrap:wrap;gap:3px;flex:1 1 260px;min-width:0;align-items:center}.file-index-preview sup{font-size:10px;line-height:0;margin-left:2px;color:#7656a6}.file-index-preview button[data-config=true][aria-pressed=true]{background:#e8d9f8!important;color:#422b65!important}.file-index-open{white-space:nowrap}.file-index-dialog .file-index-row{display:flex;flex-direction:column;align-items:flex-start;text-align:left;width:100%;gap:3px;padding:7px 9px;border:0;border-bottom:1px solid #e4e8ec;border-radius:0;background:white;overflow-wrap:anywhere;white-space:normal}.file-index-dialog .file-index-row[data-config=true]{color:#6843a8}.vocab-strip .beacon-map button:not(.reference-toggle){font-size:15px!important;min-height:25px!important;max-height:29px!important;line-height:1.25;padding:2px 5px!important}.vocab-strip .beacon-map .beacon-scope{flex-basis:210px;width:210px;max-width:210px!important;height:25px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vocab-strip .beacon-map .reference-toggle{min-height:25px!important;font-size:15px!important}.beacon-footer .local-beacons{height:100%;min-height:0;max-height:100%;flex-basis:auto;align-content:flex-start}.beacon-footer .local-beacons button{font-size:15px!important;min-height:25px!important;max-height:25px!important;max-width:280px;padding:2px 5px!important} .predicate-detail{flex:1 0 100%;min-width:0;box-sizing:border-box;padding:4px 6px;background:#f5f0fa;border-radius:3px;color:#422b65}.predicate-caption{font-size:11px;font-weight:600;color:#685481;margin:2px 0}.predicate-code{display:block;font:13px/1.4 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}.local-beacons .ref-label{font-size:13px}.beacon-footer .local-beacons button[data-direction-lead]{background:#fff!important;border:1px solid #9674c8!important;color:#654787!important;font-weight:600}
  /* Scroll-derived glossary content must not resize the source viewport that selects it. */
  .beacon-footer:has(.local-beacons:not([hidden])){display:flex;align-items:stretch;gap:6px;flex:0 0 min(113px,22vh);height:min(113px,22vh);overflow:hidden}.beacon-footer .local-beacons{flex:1 1 0;min-width:0}.beacon-footer .footer-scope{flex:0 1 auto;align-self:flex-start;max-height:100%;max-width:38%;min-width:0;min-height:25px;font-size:15px;line-height:1.2;font-weight:600;text-align:left;overflow-wrap:anywhere;overflow:hidden;padding:3px 6px;background:#d9c7ef;color:#422b65;border:0;border-radius:4px}.beacon-footer:has(.local-beacons[hidden]) .footer-scope{display:none!important}.beacon-footer:has(.blocklet-toggle:not([hidden])){display:flex;gap:5px;align-items:flex-start}.beacon-footer .blocklet-pin[hidden],.beacon-footer .blocklet-toggle[hidden],.beacon-footer .blocklet-whole[hidden]{display:none!important}.beacon-footer .blocklet-toggle{flex:0 0 auto;min-height:25px;padding:3px 6px;color:#7353a3}.beacon-footer .blocklet-toggle[aria-pressed=true]{background:#e7dcf6;border-color:#a58bc9}.beacon-footer[data-blocklets=true]:has(.local-beacons:not([hidden])){display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;grid-template-rows:auto minmax(0,1fr);align-items:start;gap:3px 5px;flex-basis:min(235px,32vh);height:min(235px,32vh)}.beacon-footer[data-blocklets=true] .footer-scope{grid-column:1;grid-row:1;max-width:100%;width:fit-content;font-size:12px;min-height:23px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;align-self:center}.beacon-footer[data-blocklets=true] .blocklet-toggle{grid-column:3;grid-row:1}.beacon-footer .blocklet-whole{grid-column:4;grid-row:1;min-height:23px;padding:2px 6px;font-size:11px;color:#657288;white-space:nowrap}.beacon-footer[data-blocklets=true] .local-beacons{grid-column:1/-1;grid-row:2;width:100%;height:100%;min-height:0}.beacon-footer .local-beacons.blocklet-view{display:block;overflow:auto;overscroll-behavior:contain}.blocklet-tree,.blocklet-choice,.blocklet-children{display:flex;flex-wrap:wrap;align-items:flex-start;align-content:flex-start;gap:4px;min-width:0;max-width:100%;box-sizing:border-box}
.blocklet-tree{padding:3px 2px 8px;--depth-ink:#637eaa;--depth-tint:#edf2f9;--depth-edge:#c6d3e6}
.blocklet-tree [data-depth="0"]{--depth-ink:#637eaa;--depth-tint:#edf2f9;--depth-edge:#c6d3e6}
.blocklet-tree [data-depth="1"]{--depth-ink:#8966b5;--depth-tint:#f0eaf8;--depth-edge:#d7c7e9}
.blocklet-tree [data-depth="2"]{--depth-ink:#3b8d87;--depth-tint:#e6f3f0;--depth-edge:#bdded8}
.blocklet-tree [data-depth="3"]{--depth-ink:#b17b3d;--depth-tint:#faf1e2;--depth-edge:#e9d4b4}
.blocklet-tree [data-depth="4"]{--depth-ink:#ae677d;--depth-tint:#f9eaf0;--depth-edge:#ebcbd7}
.blocklet-choice{border:1px dashed var(--depth-edge);border-radius:6px;padding:3px;flex:0 1 auto}
.blocklet-node{display:flex;flex-direction:column;align-items:flex-start;gap:3px;border:1px solid var(--depth-edge);border-radius:6px;background:var(--depth-tint);padding:4px;min-width:0;max-width:100%;box-sizing:border-box;flex:0 1 auto}
.blocklet-children{padding:1px 0 0 3px;border-left:1px solid var(--depth-edge);margin-left:2px}
.blocklet-head{display:flex;gap:2px;align-items:flex-start;min-width:0;max-width:100%}
.blocklet-leaf{max-width:100%;min-width:0;flex:0 1 auto}
.beacon-footer .blocklet-tree button.blocklet-label{display:inline-flex;align-items:flex-start;gap:4px;font-size:12px!important;min-height:22px!important;max-height:none!important;max-width:100%!important;white-space:normal!important;text-align:left;background:#fff!important;color:#344359;border:1px solid var(--depth-edge)!important;border-radius:5px;box-shadow:inset 2px 0 var(--depth-ink);padding:3px 6px!important;line-height:1.22}
.beacon-footer .blocklet-tree .blocklet-node>.blocklet-head .blocklet-label{background:transparent!important;border-color:transparent!important;box-shadow:none;padding-left:2px!important;font-weight:600!important}
.blocklet-text{min-width:0;overflow-wrap:anywhere}.blocklet-glyph{color:var(--depth-ink);font-weight:700;flex:none}
.blocklet-tree [data-kind="call"]>.blocklet-head .blocklet-glyph{color:#38815b}
.blocklet-tree [data-kind="exit"]>.blocklet-head .blocklet-glyph{color:#a65d70}
.blocklet-tree [data-kind="compile"]>.blocklet-head .blocklet-text{color:#997331}
.blocklet-type{flex:none;font:700 9px/1.1 ui-monospace,monospace;color:#63728a;background:#eef1f5;border-radius:3px;padding:1px 3px;margin-left:1px}
.beacon-footer .blocklet-tree .blocklet-fold,.beacon-footer .blocklet-tree .blocklet-more{font-size:11px!important;min-height:21px!important;max-height:23px!important;padding:2px 4px!important;background:transparent!important;color:#657288}
.beacon-footer .blocklet-tree .blocklet-more{align-self:flex-start;background:#f3f5f7!important;border-radius:4px}

.blocklet-tree,.blocklet-choice,.blocklet-children{align-items:center}
.beacon-footer .blocklet-tree .blocklet-more.blocklet-gap,.blocklet-side .blocklet-gap{align-self:center}
.beacon-footer .blocklet-pin{grid-column:2;grid-row:1;min-height:23px;padding:2px 6px;font-size:13px;color:#657288}
.blocklet-side[hidden]{display:none!important}.nav.blocklet-pinned>:not(.blocklet-side){display:none!important}.blocklet-side{display:flex;flex:1;min-height:0;flex-direction:column;padding:5px;gap:4px}.blocklet-side-bar{display:flex;align-items:center;justify-content:space-between;gap:5px;font-size:12px}.blocklet-side-bar strong{overflow-wrap:anywhere;min-width:0;flex:1}.blocklet-side-mode{font-size:11px;flex:none;min-height:25px;padding:3px 6px}.blocklet-side-mode[aria-pressed=true]{background:#eee6f7;color:#6843a8}.blocklet-side-scroll{flex:1;overflow:auto;min-height:0;overscroll-behavior:contain}
.blocklet-tree .blocklet-send{font-size:10px;min-height:19px!important;padding:0 3px!important;background:transparent!important;color:#8995a8;border:0}
.blocklet-tree .blocklet-browse{display:flex;align-items:center;gap:5px;width:100%;font-size:11px;color:#677582}.blocklet-browse button{min-height:21px;padding:1px 6px}
.blocklet-shared{font-size:11px;color:#657288;font-weight:600;padding:0 3px}
.blocklet-delta{display:flex;flex-wrap:wrap;align-items:center;gap:3px;border-left:2px solid var(--depth-ink);border-radius:4px;background:var(--depth-tint);padding:3px;min-width:0;max-width:100%}
.blocklet-tree .blocklet-factor{gap:3px;padding:3px}.blocklet-factor .blocklet-children{border:0;margin:0;padding:0}
.blocklet-side .blocklet-label{font-size:12px;min-height:22px;padding:3px 5px;white-space:normal;text-align:left;overflow-wrap:anywhere;max-width:100%;display:inline-flex;gap:4px;border:1px solid var(--depth-edge);border-radius:5px;background:white;color:#344359}
.blocklet-side .blocklet-fold,.blocklet-side .blocklet-more{font-size:11px;min-height:20px;padding:2px 4px;color:#657288}

.blocklet-tree{touch-action:pan-y}.blocklet-tree[data-dragging=true]{opacity:.72;cursor:grabbing;user-select:none}
.blocklet-matrix{max-width:100%;gap:3px}.blocklet-matrix-scroll{max-width:100%;overflow-x:auto;touch-action:pan-x pan-y}.blocklet-matrix table{border-collapse:collapse;font-size:11px;width:auto}.blocklet-matrix th,.blocklet-matrix td{padding:2px 3px;text-align:center;border:1px solid var(--depth-edge);white-space:nowrap}.blocklet-matrix th{font-weight:600}.blocklet-matrix td{color:#9ba5b0}.blocklet-matrix-legend{display:flex;flex-direction:column;gap:2px;max-width:100%;font-size:11px}.blocklet-matrix-legend>div{display:flex;gap:4px;align-items:flex-start;overflow-wrap:anywhere}.blocklet-matrix-legend strong{min-width:17px;text-align:center;border-radius:3px;background:#e6f3f0;padding:1px;color:#346e69}.blocklet-matrix [data-code="A"]{background:#e6f3f0!important;color:#346e69!important}.blocklet-matrix [data-code="B"]{background:#eee6f7!important;color:#6843a8!important}.blocklet-matrix [data-code="C"]{background:#faeedc!important;color:#98702f!important}.blocklet-matrix [data-code="D"]{background:#e3eaf5!important;color:#46638b!important}.blocklet-matrix .blocklet-cell{min-width:23px;justify-content:center}.blocklet-set{display:inline-flex;align-items:center;gap:1px}.blocklet-set button.blocklet-label{padding:2px 3px!important;min-height:18px!important}
.blocklet-ribbon{display:flex;flex-wrap:wrap;align-items:center;gap:3px;width:100%;padding:2px 0 3px;border-bottom:1px dashed var(--depth-edge)}
.blocklet-pill,.blocklet-oracle-btn,.blocklet-pulse-btn{font-size:10px!important;min-height:20px!important;padding:1px 5px!important;border-radius:999px!important;border:1px solid #c6d3e6!important;background:#f4f7fc!important;color:#46638b!important;white-space:nowrap}
.blocklet-pulse-btn[aria-pressed="true"]{background:#fef3c7!important;border-color:#d97706!important;color:#92400e!important}
.blocklet-oracle-btn{margin-left:auto;border-color:#d7c7e9!important;background:#f6f1fc!important;color:#6843a8!important}
/* Single-row scrollable function strip reclaims ~55px of code height on iPad */
.vocab-strip .beacon-map{flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;max-height:32px!important;gap:3px!important;padding-bottom:2px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.vocab-strip .beacon-map>*{flex-shrink:0}
.vocab-strip .beacon-map button:not(.reference-toggle){font-size:12px!important;min-height:22px!important;max-height:24px!important;padding:1px 6px!important}
.vocab-strip .beacon-map .beacon-scope{flex:0 0 auto!important;width:auto!important;max-width:190px!important;height:24px!important}
.vocab-strip .beacon-map .reference-toggle{min-height:22px!important;font-size:12px!important}
/* Auto-shrink empty footer and keep Whole function clear of floating corner pills */
.beacon-footer[data-blocklets=true]:has(.local-beacons:not([hidden])){padding-right:48px!important;flex-basis:min(200px,28vh)!important;height:min(200px,28vh)!important}
.beacon-footer[data-empty="true"]:has(.local-beacons:not([hidden])){flex-basis:34px!important;height:34px!important;min-height:34px!important;overflow:hidden!important;padding-top:4px!important;padding-bottom:4px!important}
.beacon-footer[data-empty="true"] .local-beacons{display:flex!important;align-items:center!important}
/* Variable Pulse (lexical intra-function x-ray) */
.blocklet-tree[data-pulse] button.blocklet-label{opacity:.38;transition:opacity .12s ease}
.blocklet-tree[data-pulse] button.blocklet-label[data-pulse-role]{opacity:1!important;font-weight:600!important}
.blocklet-tree[data-pulse] button.blocklet-label[data-pulse-role="write"]{background:#fef3c7!important;border-color:#d97706!important;color:#78350f!important;box-shadow:inset 3px 0 #d97706!important}
.blocklet-tree[data-pulse] button.blocklet-label[data-pulse-role="read"]{background:#ccfbf1!important;border-color:#0f766e!important;color:#115e59!important;box-shadow:inset 3px 0 #0f766e!important}
.blocklet-tree[data-pulse] button.blocklet-label[data-pulse-role="branch"]{background:#ede9fe!important;border-color:#7c3aed!important;color:#4c1d95!important;box-shadow:inset 3px 0 #7c3aed!important}
/* Negative-Fact badges (fatigue killers) & Bailout Map */
.blocklet-fact{display:inline-flex;align-items:center;font-size:10px;line-height:1.2;padding:1px 5px;border-radius:999px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;white-space:nowrap}
.blocklet-fact[data-safe="true"]{background:#ecfdf5;color:#065f46;border-color:#a7f3d0}
.blocklet-bailout-btn{font-size:10px!important;min-height:20px!important;padding:1px 5px!important;border-radius:999px!important;border:1px solid #fecdd3!important;background:#fff1f2!important;color:#9f1239!important;white-space:nowrap}
.blocklet-bailout-btn[aria-pressed="true"]{background:#ffe4e6!important;border-color:#e11d48!important;font-weight:600}
.blocklet-bailout-map{display:flex;flex-direction:column;gap:3px;width:100%;padding:4px 6px;margin:2px 0;border:1px solid #fecdd3;border-radius:6px;background:#fff7f8;font-size:11px;box-sizing:border-box}
.blocklet-bailout-row{display:flex;flex-wrap:wrap;align-items:center;gap:3px}
.blocklet-bailout-target{font-weight:650;color:#9f1239;font-family:ui-monospace,monospace;font-size:11px;margin-right:3px}
.focus-key[data-salience="true"]{border-color:#8e6cbf!important;color:#584078!important;background:#f5effb!important}

.blocklet-bit-strip{display:flex;flex-wrap:wrap;gap:2px;max-width:100%;align-items:stretch}.blocklet-bit-field{display:flex;flex-direction:column;min-width:25px;gap:2px;padding:3px;border:1px solid var(--depth-edge);border-radius:4px;background:#fff;text-align:center;font-size:11px}.blocklet-bit-field[data-zero=true]{background:#edf0f4;color:#84909d}.blocklet-matrix [data-code=neutral]{background:#f0f2f5!important;color:#77818e!important}.blocklet-matrix th{max-width:150px;overflow-wrap:anywhere;white-space:normal}

.blocklet-case-index{display:flex;flex-wrap:wrap;gap:4px;max-width:100%;align-items:center}.blocklet-case-entry{display:flex;flex-direction:column;gap:2px;border-left:2px solid var(--depth-ink);padding:2px 3px;background:#fff;border-radius:4px;max-width:100%}.blocklet-case-entry .blocklet-children{padding:0;margin:0;border:0}.blocklet-case-witness{font-size:10px;color:#667487;overflow-wrap:anywhere}

.beacon-footer .blocklet-tree.blocklet-anchored{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr);align-items:start;gap:6px;height:100%;max-height:100%;overflow:hidden;padding-bottom:2px}
.blocklet-anchor{min-width:0;max-width:min(46vw,340px);max-height:100%;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:2px}
.blocklet-anchor-bar{display:flex;align-items:center;justify-content:space-between;font-size:10px;color:#637eaa;padding:0 2px}
.beacon-footer .blocklet-anchor-bar button{font-size:12px!important;min-height:18px!important;padding:0 4px!important;line-height:1}
.blocklet-current-lane{min-width:0;max-height:100%;overflow:auto;overscroll-behavior:contain;display:flex;flex-wrap:wrap;gap:4px;align-content:flex-start;align-items:center;padding:2px}

.blocklet-guard-list{display:flex;flex-wrap:wrap;gap:2px;max-width:100%;justify-content:flex-start}.blocklet-guard-list button.blocklet-label{white-space:normal!important;text-align:left;max-width:100%;font-size:11px!important}.blocklet-matrix td:has(.blocklet-guard-list){white-space:normal;min-width:90px}

.blocklet-matrix th.blocklet-aligned-label{text-align:left;max-width:280px;min-width:100px;font-weight:400;font-family:ui-monospace,monospace;font-size:10px}.blocklet-matrix td .blocklet-cell{max-width:200px;white-space:normal!important;overflow-wrap:anywhere}

  .content h1,.content h2,.content h3,.content h4{line-height:1.25;margin:18px 0 8px}.content p{margin:8px 0;white-space:pre-wrap}.content ul{padding-left:22px}
  .related{display:flex;flex:0 0 auto;gap:5px;flex-wrap:wrap;padding:5px;border-top:1px solid #edf0f3;max-height:76px;overflow:auto}
  .related button{font-size:12px;min-height:32px;max-width:100%;overflow-wrap:anywhere}
  .report{position:absolute;inset:10% 5%;display:flex;flex-direction:column;gap:7px;background:#fff;border:1px solid #aab5c1;border-radius:10px;padding:10px;box-shadow:0 8px 50px #0003;z-index:20;isolation:isolate}
  .local-beacons select{max-width:150px;height:25px;padding:1px 4px;font-size:13px;flex:0 0 auto}.folder-actions{display:flex;flex:0 0 auto;align-items:center;gap:2px;padding-right:4px}.folder-actions button{width:32px;min-width:32px;min-height:34px;padding:0;border:0;background:transparent;font-size:18px;color:#687482;line-height:1}.folder-actions button:focus-visible{outline:2px solid #2563a5}.folder-path-label{flex:1;min-width:0;overflow-wrap:anywhere}.folder-actions button.saved-mark{border-radius:5px}.saved-list{overflow:auto;flex:1;min-height:0}.saved-row{display:flex;gap:5px;align-items:center;border-bottom:1px solid #edf0f3;padding:6px 0}.saved-row .saved-open{flex:1;min-width:0;text-align:left;overflow-wrap:anywhere}.saved-preview{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;color:#586675}.saved-mark{color:#a66c00!important;background:#fff5d9!important}.context-options{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.context-options input{width:7em}.report textarea{flex:1;min-height:0;font:12px monospace;white-space:pre}.note-header{display:flex;align-items:center;gap:5px;flex-wrap:wrap;flex:0 0 auto}.note-header>span{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:600}.note-header button[aria-pressed="true"]{background:#e0d7f6;color:#422b65;border-color:#ac8bd7}.note-header .note-icon{width:40px;min-width:40px;height:40px;padding:7px;display:grid;place-items:center}.note-header .note-icon svg{width:20px;height:20px;pointer-events:none}.note-preview{flex:1;min-height:0;overflow:auto;border:1px solid #d8dfe6;border-radius:6px;padding:0 10px;user-select:text;-webkit-user-select:text}.note-preview[hidden],.note-editor[hidden],.note-header button[hidden]{display:none!important}.report textarea.note-editor{font:14px/1.45 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}.note-preview .content{font:15px/1.55 system-ui,sans-serif;padding:8px 6px}.content .md-table{overflow-x:auto;margin:10px 0}.content table{border-collapse:collapse;font-size:14px;min-width:50%}.content th,.content td{border:1px solid #d8dfe6;padding:6px 10px;text-align:left;vertical-align:top}.content th{background:#eef2f6}.content pre{background:#f1f4f7;border-radius:5px;padding:10px;overflow:auto;font:13px/1.5 ui-monospace,monospace;white-space:pre}.content :not(pre)>code{background:#edf0f4;border-radius:3px;padding:1px 3px;font-size:.9em}.content blockquote{margin:8px 0;border-left:3px solid #bcc7d1;padding:2px 12px;color:#536170}.content ol{padding-left:25px}.content a{color:#245eaa}
  .note-count{white-space:nowrap;width:auto!important;min-width:36px!important;padding:4px 6px!important}.note-count[hidden],#panel .bar button[hidden]{display:none!important}.notes-list{flex:1;min-height:0;overflow:auto}.notes-item{display:block;width:100%;text-align:left;margin:0 0 6px;padding:9px;white-space:normal;overflow-wrap:anywhere}.notes-item strong{display:block;font-size:14px}.notes-item .small{display:block;margin-top:3px}.note-anchor{font-size:12px;color:#536170;overflow-wrap:anywhere;flex:0 0 auto}.note-add{min-height:40px;min-width:40px;font-size:21px}.saved-note-row{display:flex;gap:4px;align-items:center}.saved-note-row .notes-item{flex:1;min-width:0}.saved-note-row .icon-btn{flex:0 0 auto}.saved-search{width:100%;min-width:0;box-sizing:border-box}.saved-section{font-weight:600;margin:8px 0 4px}
  @media(max-width:650px){.body{grid-template-columns:1fr;grid-template-rows:minmax(100px,35%) minmax(0,1fr)}.bar{gap:4px}button{padding:7px}.content{padding:10px}}
  `;
  root.append(css);
  const launcher=button('Repo · '+V,()=>openPanel(),'Open GitHub Pocket');launcher.id='launcher';
  const panel=el('section');panel.id='panel';panel.hidden=true;
  const top=el('div',undefined,'bar'), repoInput=el('input');repoInput.className='grow';repoInput.placeholder='owner/repo or owner/repo@branch';repoInput.autocapitalize='off';repoInput.spellcheck=false;
  const rec=el('select');rec.title='Recent repositories';rec.setAttribute('aria-label','Recent repositories');rec.onchange=()=>{if(rec.value){repoInput.value=rec.value;openRepo(rec.value);}};
  const openBtn=button('→',()=>openRepo(repoInput.value),'Open repository');openBtn.className='icon-btn';openBtn.setAttribute('aria-label','Open repository');const refresh=button('↻',()=>openRepo(repoInput.value,true),'Refresh revision from GitHub');refresh.className='icon-btn';refresh.setAttribute('aria-label','Refresh repository');
  const status=el('div','Open a public repository.','small status');status.setAttribute('role','status');
  const menu=el('details',undefined,'overflow-menu'),menuLabel=el('summary','⋯'),menuContent=el('div',undefined,'menu-content');menuLabel.title='More actions';menuLabel.setAttribute('aria-label','More actions');menu.append(menuLabel,menuContent);const menuAction=(label,fn)=>button(label,()=>{menu.open=false;return fn();});menuContent.append(rec,menuAction('Saved',showSaved),menuAction('Symbols',showSymbols),menuAction('Copy diagnostics',showReport));rec.addEventListener('change',()=>{menu.open=false;});const close=button('×',closePanel,'Close; return to GitHub');close.className='icon-btn';close.setAttribute('aria-label','Close viewer');const repoNoteBtn=button('✎',()=>showNotes(repoTarget()),'Repository notes');repoNoteBtn.className='icon-btn note-count';repoNoteBtn.setAttribute('aria-label','Repository notes');top.append(repoInput,openBtn,refresh,repoNoteBtn,menu,close);const statusRow=el('div',undefined,'status-row');statusRow.append(status,el('span','v'+V,'version'));
  repoInput.onkeydown=e=>{if(e.key==='Enter')openRepo(repoInput.value);};
  const body=el('div',undefined,'body'),nav=el('section',undefined,'nav'),reader=el('section',undefined,'reader');
  const navBar=el('div',undefined,'bar'), up=button('↑',()=>setDir(termFilter||filter||roleFilter||extFilter||scanView?dir:dir.split('/').slice(0,-1).join('/')),'Parent directory or clear search');
  const search=el('input');search.className='grow';search.placeholder='Find a file';search.autocapitalize='off';search.spellcheck=false;
  search.oninput=()=>{scanView=false;termFilter=null;filter=search.value.trim();renderNav();};
  up.className='icon-btn';up.setAttribute('aria-label','Parent directory');const scanBtn=button('⌗ Scan',scanAtlas,'Scan current folder recursively');scanBtn.setAttribute('aria-label','Scan current folder recursively');navBar.append(up,search,scanBtn);
  const navPath=el('div','','small bar'), rows=el('div',undefined,'scroll');const facets=el('div',undefined,'facets');facets.hidden=true;nav.append(navBar,facets,navPath,rows);const blockletSide=el('div',undefined,'blocklet-side');blockletSide.hidden=true;nav.append(blockletSide);
  // One suppression listener per surface; the directory pane outlives readers.
  const dragSuppress=new WeakMap(),dragSurfaces=new WeakSet();
  function prepareBlockletSurface(surface){
    if(dragSurfaces.has(surface))return;dragSurfaces.add(surface);
    surface.addEventListener('click',e=>{
      const p=dragSuppress.get(surface);if(!p)return;dragSuppress.delete(surface);
      if(e.detail!==0&&Date.now()-p.time<500&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<35){e.preventDefault();e.stopImmediatePropagation();}
    },true);
  }
  function closeBlockletSide(){blockletSide.hidden=true;blockletSide.replaceChildren();nav.classList.remove('blocklet-pinned');}
  const readerBar=el('div',undefined,'bar'), title=el('div','Select a file','grow path');
  const native=el('a','↗','native-icon');native.title='Open on GitHub';native.setAttribute('aria-label','Open on GitHub');native.target='_blank';native.rel='noopener noreferrer';native.hidden=true;
  const rawBtn=button('Raw',()=>{raw=!raw;renderReader();});rawBtn.hidden=true;
  const starBtn=button('☆',()=>toggleBookmark(),'Bookmark current file or repository');starBtn.className='icon-btn';
  const noteBtn=button('✎',()=>showNotes(target()),'Current scope notes');noteBtn.className='icon-btn note-count';noteBtn.setAttribute('aria-label','Current scope notes');
  const copyBtn=button('Copy context',copyContext,'Select source text or choose exact lines to copy');
  let pendingSelection=null;
  copyBtn.addEventListener('pointerdown',()=>{pendingSelection=selectedText();});
  const atlasBtn=button('Explore',()=>{atlasMode=!atlasMode;renderReader();},'Explore repository vocabulary and source landmarks');
  const probeBtn=button('Probe symbols',probeNativeSymbols,'Test GitHub native symbol data for this file');probeBtn.hidden=!/^\/[^/]+\/[^/]+\/blob\/.+/.test(location.pathname);
  readerBar.append(title,rawBtn,native,probeBtn,atlasBtn,starBtn,noteBtn,copyBtn);
  const read=el('div',undefined,'scroll'),related=el('div',undefined,'related'),vocabStrip=el('div',undefined,'vocab-strip'),beaconFooter=el('div',undefined,'beacon-footer');related.hidden=true;vocabStrip.hidden=true;
  reader.append(readerBar,vocabStrip,read,beaconFooter,related);body.append(nav,reader);panel.append(top,statusRow,body);root.append(launcher,panel);
  (document.body||document.documentElement).append(host);
  // Explicit local reading context for Neural Coactivation. DOM strings cross userscript worlds.
  const READING_META='data-fken-reading',READING_SOURCE='data-fken-source',READING_EVENT='fken:pocket-reading';
  let readingSourceKey='',readingMeta='';
  function publishReadingContext(){
    if(!shown||!snapshot){
      if(!readingMeta)return;
      host.removeAttribute(READING_META);host.removeAttribute(READING_SOURCE);
      readingSourceKey='';readingMeta='';host.dispatchEvent(new Event(READING_EVENT,{bubbles:true}));return;
    }
    const f=!atlasMode?current:null,hasSource=typeof f?.text==='string';
    const path=f?.entry.path||dir||'',kind=f?(hasSource?'file':f.loading?'loading':'unavailable'):'directory';
    const key=snapshot.repo+'@'+snapshot.commit+':'+kind+':'+path;
    if(readingSourceKey!==key){
      if(hasSource)host.setAttribute(READING_SOURCE,f.text);else host.removeAttribute(READING_SOURCE);
      readingSourceKey=key;
    }
    const view=hasSource?f.readingView:null;
    const meta=JSON.stringify({schema:1,key,repo:snapshot.repo,commit:snapshot.commit,path,kind,lines:hasSource?f.lines||1:0,
      ranges:view?.ranges||[],scope:view?.scope||null,container:view?.container||null});
    if(meta===readingMeta)return;
    readingMeta=meta;host.setAttribute(READING_META,meta);host.dispatchEvent(new Event(READING_EVENT,{bubbles:true}));
  }
  function log(event,detail={}){events.push({ms:Math.round(performance.now()-started),event,...detail});if(events.length>100)events.shift();}
  function say(s){status.textContent=s+(storageWarning?' · cache: '+storageWarning:'');}
  function fail(where,e){const message=String(e?.message||e);log('error',{where,message});say(where+': '+message);}
  function repoSpec(input){
    let s=String(input).trim();if(/^https:\/\/github\.com\//i.test(s)){const u=new URL(s);const p=u.pathname.split('/').filter(Boolean);if(p.length!==2)throw Error('Paste a repository root URL, or enter owner/repo@ref.');s=p.join('/');}
    const m=s.match(/^([A-Za-z0-9-]+\/[A-Za-z0-9_.-]+)(?:@(.+))?$/);
    if(!m||m[1].split('/').some(p=>p==='.'||p==='..'))throw Error('Use owner/repo or owner/repo@ref.');
    return {repo:m[1].replace(/\.git$/,''),ref:m[2]||'',key:m[1].replace(/\.git$/,'').toLowerCase()+'@'+(m[2]||'')};
  }
  function nativeRepo(){const m=location.pathname.match(/^\/([A-Za-z0-9-]+\/[A-Za-z0-9_.-]+)(?:\/|$)/);const meta=document.querySelector('meta[name="current-repo-nwo"]')?.content;return m&&meta&&meta.toLowerCase()===m[1].toLowerCase()?meta:'';}
  function openPanel(){if(shown)return;shown=true;panel.hidden=false;launcher.hidden=true;publishReadingContext();refRefresh?.();if(!snapshot&&!busy){const p=nativeRepo();if(p){repoInput.value=p;openRepo(p);}else if(!repoInput.value&&recent.length){repoInput.value=recent[0].input;openRepo(repoInput.value);}}}
  function closePanel(){shown=false;cancelNativeRef();menu.open=false;panel.hidden=true;launcher.hidden=false;publishReadingContext();}
  window.addEventListener('keydown',e=>{if(shown&&e.key==='Escape')closePanel();});
  const dbPromise=new Promise(resolve=>{
    try{const req=indexedDB.open('github-pocket-v1',2);req.onupgradeneeded=()=>{const db=req.result;for(const n of ['repos','blobs','indexes'])if(!db.objectStoreNames.contains(n))db.createObjectStore(n,{keyPath:'key'});};req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};req.onerror=()=>{storageWarning='unavailable';log('cache-error',{message:String(req.error)});resolve(null);};req.onblocked=()=>{storageWarning='blocked';resolve(null);};}
    catch(e){storageWarning='unavailable';log('cache-error',{message:String(e)});resolve(null);}
  });
  const memory={repos:new Map(),blobs:new Map(),indexes:new Map()};
  const cacheStats={memoryHits:0,diskHits:0,blobShared:0,blobNetwork:0,refHits:0,refRestored:0,refNetwork:0,refSuperseded:0,repoShared:0,treeReused:0,readerPreserved:0};
  function rememberCache(store,record){const m=memory[store],max=store==='repos'?12:store==='indexes'?18:60;m.delete(record.key);m.set(record.key,record);while(m.size>max)m.delete(m.keys().next().value);return record;}
  async function cacheGet(store,key){if(memory[store].has(key)){cacheStats.memoryHits++;return rememberCache(store,memory[store].get(key));}const db=await dbPromise;if(!db)return null;return new Promise(resolve=>{try{const r=db.transaction(store).objectStore(store).get(key);r.onsuccess=()=>{if(r.result)cacheStats.diskHits++;resolve(r.result?rememberCache(store,r.result):null);};r.onerror=()=>{log('cache-read-error',{store});resolve(null);};}catch(e){log('cache-read-error',{store,message:String(e)});resolve(null);}});}
  async function cachePut(store,record){
    const max=store==='repos'?12:store==='indexes'?18:240;rememberCache(store,record);
    const db=await dbPromise;if(!db)return;
    try{await new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite'),os=tx.objectStore(store);os.put(record);const r=os.getAllKeys();r.onsuccess=()=>{if(r.result.length<=max)return;const old=os.openCursor();const list=[];old.onsuccess=()=>{const c=old.result;if(c){list.push([c.primaryKey,c.value.saved||0]);c.continue();}else{list.sort((a,b)=>a[1]-b[1]);for(const [k] of list.slice(0,Math.max(0,list.length-max)))os.delete(k);}};};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('cache aborted'));});}
    catch(e){storageWarning='write failed; memory only';log('cache-write-error',{store,message:String(e)});}
  }
  async function request(url){
    const t=performance.now();let result,method='fetch';
    try{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(url,{credentials:'omit',signal:controller.signal});result={status:r.status,text:await r.text(),rate:r.headers.get('x-ratelimit-remaining')};}finally{clearTimeout(timer);}}
    catch(e){
      log('fallback',{from:'fetch',to:'GM.xmlHttpRequest',message:String(e),url});
      const gm=typeof GM!=='undefined'&&typeof GM.xmlHttpRequest==='function'?GM.xmlHttpRequest.bind(GM):typeof GM_xmlhttpRequest==='function'?GM_xmlhttpRequest:null;
      if(!gm)throw Error('Network request failed; GM.xmlHttpRequest unavailable: '+e.message);
      method='GM.xmlHttpRequest';result=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('GM request timed out')),21000);const finish=(fn,v)=>{clearTimeout(timer);fn(v);};const done=r=>finish(resolve,{status:r.status,text:r.responseText??r.response??'',rate:(r.responseHeaders||'').match(/x-ratelimit-remaining:\s*(\d+)/i)?.[1]||null});try{const p=gm({method:'GET',url,anonymous:true,timeout:20000,onload:done,onerror:()=>finish(reject,Error('GM network error')),ontimeout:()=>finish(reject,Error('GM timeout'))});if(p&&typeof p.then==='function')p.then(r=>{if(r&&typeof r.status==='number')done(r);},e=>finish(reject,e));}catch(e){finish(reject,e);}});
    }
    log('request',{method,url,status:result.status,characters:String(result.text).length,elapsedMs:Math.round(performance.now()-t),rateRemaining:result.rate});
    if(result.status<200||result.status>=300)throw Error('HTTP '+result.status+(result.rate==='0'?' · GitHub API rate limit exhausted':'')+(result.status===404?' · public repository/ref/file not found':''));
    return String(result.text);
  }
  const jsonJobs=new Map();
  function json(url){
    if(jsonJobs.has(url)){cacheStats.repoShared++;return jsonJobs.get(url);}
    const job=request(url).then(JSON.parse);jsonJobs.set(url,job);
    job.then(()=>jsonJobs.delete(url),()=>jsonJobs.delete(url));return job;
  }
  function reusableTree(old,repo,tree){return validSnapshot(old)&&old.repo.toLowerCase()===repo.toLowerCase()&&old.tree===tree&&!old.truncated;}
  const blobJobs=new Map();
  function loadBlob(s,e){
    const key=s.repo.toLowerCase()+'/'+e.sha;
    if(blobJobs.has(key)){cacheStats.blobShared++;return blobJobs.get(key);}
    const job=(async()=>{
      const old=await cacheGet('blobs',key);if(old)return {obj:old,source:'cache'};
      cacheStats.blobNetwork++;const text=await request(RAW+pathURL(s.repo)+'/'+s.commit+'/'+pathURL(e.path));
      if(text.length>FILE_LIMIT||text.includes('\0')||text.includes('\ufffd')||text.startsWith('version https://git-lfs.github.com/spec/v1'))throw Error('Binary, LFS pointer, or oversized content; open native GitHub.');
      const obj={key,text,saved:Date.now()};void cachePut('blobs',obj);return {obj,source:'network'};
    })();blobJobs.set(key,job);job.then(()=>blobJobs.delete(key),()=>blobJobs.delete(key));return job;
  }
  const pathURL=p=>p.split('/').map(encodeURIComponent).join('/');
  // Explicit experiment, not a supported API contract or a resolved graph.
  function nativeSymbolShape(root){
    const found=[],stack=[{value:root,path:'$'}];let visited=0;
    while(stack.length&&visited++<10000){
      const {value,path}=stack.pop();if(!value||typeof value!=='object')continue;
      if(Array.isArray(value)){if(value.length<=20)for(let i=value.length-1;i>=0;i--)stack.push({value:value[i],path:path+'['+i+']'});continue;}
      for(const [key,v] of Object.entries(value)){
        const p=path+'.'+key;
        if(/^(?:symbols|symbolsStatus|symbolStatus|symbolInfo|codeNav|codeNavigation|definitions|references)$/i.test(key)){
          const sample=Array.isArray(v)?v.slice(0,3).map(x=>{if(!x||typeof x!=='object')return typeof x;const o={};for(const [k,y] of Object.entries(x))if(/^(?:name|symbol|kind|type|line|lineNumber|start|end|startLine|endLine|startByte|endByte|identStart|identEnd)$/i.test(k)&&(typeof y==='string'||typeof y==='number'))o[k]=typeof y==='string'?y.slice(0,120):y;return {keys:Object.keys(x).slice(0,25),fields:o};}):undefined;
          found.push({path:p,type:Array.isArray(v)?'array':typeof v,count:Array.isArray(v)?v.length:undefined,status:typeof v==='string'?v.slice(0,120):undefined,keys:v&&!Array.isArray(v)&&typeof v==='object'?Object.keys(v).slice(0,30):undefined,sample});
        }
        if(v&&typeof v==='object'&&!/^(?:rawLines|richText|text|content)$/i.test(key))stack.push({value:v,path:p});
      }
    }
    return found.slice(0,30);
  }
  function compareNativeSymbols(root,file){
    const group=root?.payload?.codeViewBlobRoute?.symbols;
    if(!group||!Array.isArray(group.symbols))return null;
    const lines=file?.text?.split('\n')||[],local=file?.functions||[];
    const point=p=>p&&Number.isInteger(p.line_number)&&Number.isInteger(p.utf16_col)&&p.line_number>=0&&p.utf16_col>=0?[p.line_number,p.utf16_col]:null;
    const match=(x,base)=>{
      const a=point(x.ident_utf16?.start),b=point(x.ident_utf16?.end);
      return a&&b&&a[0]===b[0]&&!!lines[a[0]-base]&&lines[a[0]-base].slice(a[1],b[1])===x.name;
    };
    const votes=[0,1].map(base=>group.symbols.filter(x=>match(x,base)).length);
    const base=votes[0]===votes[1]?null:votes[0]>votes[1]?0:1;
    const rows=group.symbols.slice(0,150).map(x=>{
      const a=point(x.ident_utf16?.start),b=point(x.ident_utf16?.end),c=point(x.extent_utf16?.start),d=point(x.extent_utf16?.end),verified=base!==null&&match(x,base);
      const start=base!==null&&c?c[0]+1-base:null,end=base!==null&&d?d[0]+1-base-(d[1]===0&&c&&d[0]>c[0]?1:0):null;
      const same=verified&&x.kind==='function'&&start!==null&&end!==null?local.filter(u=>u.name===x.name&&u.start<=end&&u.end>=start):[];
      return {name:x.name,qualified:x.fully_qualified_name,kind:x.kind,ident:[a,b],extent:[c,d],identifierVerified:verified,start,end,localMatches:same.map(u=>[u.name,u.start,u.end]),witness:verified&&a?lines[a[0]-base]?.trim().slice(0,160):undefined};
    });
    const matched=new Set(rows.flatMap(x=>x.localMatches.map(u=>u[0]+'|'+u[1])));
    return {timedOut:group.timed_out,notAnalyzed:group.not_analyzed,total:group.symbols.length,reported:rows.length,lineBase:base,coordinateVotes:votes,verified:rows.filter(x=>x.identifierVerified).length,matchedLocalFunctions:matched.size,localOnly:local.filter(u=>!matched.has(u.name+'|'+u.start)).map(u=>[u.name,u.start,u.end]).slice(0,150),rows};
  }
  function nativeResourcePaths(){
    return performance.getEntriesByType('resource').flatMap(e=>{try{const u=new URL(e.name);if(u.origin!==location.origin||!(/(?:symbol|code.?nav|reference|definition|blackbird|find.?usage)/i.test(u.pathname)||['fetch','xmlhttprequest'].includes(e.initiatorType)))return [];return [{path:u.pathname,queryKeys:[...u.searchParams.keys()],initiator:e.initiatorType,status:e.responseStatus||null,ms:Math.round(e.duration)}];}catch{return [];}}).slice(-30);
  }
  // Explicit read-only experiment using the normal signed-in GitHub session.
  function callableName(name){return /^[A-Za-z_$][\w$]*$/.test(name)&&!/^(?:void|bool|char|short|int|long|float|double|signed|unsigned|size_t|u(?:8|16|32|64)|s(?:8|16|32|64)|bool(?:8|16|32)|uint(?:8|16|32|64|_t)|int(?:8|16|32|64|_t))$/.test(name);}
  function referenceProbeURL(s,f,u){
    const language={c:'C',h:'C',cpp:'C++',cc:'C++',cxx:'C++',hpp:'C++',py:'Python',js:'JavaScript',jsx:'JavaScript',ts:'TypeScript',tsx:'TSX',rs:'Rust',go:'Go',java:'Java'}[f.entry.path.split('.').at(-1).toLowerCase()];
    if(!language)return null;
    const lines=f.text.split('\n'),name=u.name;if(!callableName(name))return null;
    for(let i=u.start-1;i<Math.min(u.end,u.start+12,lines.length);i++){
      for(const m of lines[i].matchAll(/[A-Za-z_$][\w$]*/g)){
        if(m[0]!==name||!/^\s*\(/.test(lines[i].slice(m.index+name.length)))continue;
        const column=m.index,query=Object.entries({q:name,language,row:i,col:column,ref:s.commit,blob_path:f.entry.path,code_nav_context:'BLOB_VIEW',symbol_kind:'SYMBOL_KIND_UNKNOWN'}).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
        return {url:'https://github.com/'+pathURL(s.repo)+'/find-react-references?'+query,name,row:i,column,source:lines[i].trim().slice(0,180)};
      }
    }
    return null;
  }
  function definitionProbeURL(s,f,cue){
    const name=cue.raw.split(/\.|->|::/).at(-1);if(!callableName(name))return null;
    const req=referenceProbeURL(s,f,{name,start:cue.line,end:cue.line});
    return req?{...req,url:req.url.replace('/find-react-references?','/find-react-definition?'),operation:'definition'}:null;
  }
  async function probeCrossReferences(s,f){
    if(!s||f?.text==null||!f.functions?.length)return {skipped:'Open an indexed source file with detected functions'};
    const focal=f.activeRegion?.start,fixture=s.repo.toLowerCase()==='pret/pokefirered'&&f.entry.path==='src/agb_flash.c';
    const u=(fixture&&f.functions.find(x=>x.name==='ReadFlash'))||(focal&&f.functions.find(x=>x.start<=focal&&x.end>=focal))||f.functions.find(x=>!/^static\b/.test(f.text.split('\n')[x.start-1]?.trim()||''))||f.functions[0];
    const request=referenceProbeURL(s,f,u);if(!request)return {skipped:'No supported language or declaration witness'};
    const result={...request,fixture:!!fixture},ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000),started=performance.now();
    try{
      const res=await fetch(request.url,{headers:{Accept:'application/json'},credentials:'same-origin',signal:ctl.signal});
      result.status=res.status;result.contentType=res.headers.get('content-type');result.redirected=res.redirected;
      if(!res.ok||new URL(res.url).origin!==location.origin)return result;
      const body=await res.text();result.characters=body.length;
      let obj;try{obj=JSON.parse(body)}catch{result.error='Not JSON (sign-in or request contract may be required)';return result;}
      result.keys=Object.keys(obj);result.backend=obj.backend??null;
      if(!Array.isArray(obj.payload)){result.error='Unrecognized payload shape';return result;}
      const rows=obj.payload.flat(1).filter(x=>x&&typeof x==='object'),paths=[...new Set(rows.map(x=>x.path).filter(x=>typeof x==='string'))];
      const known=new Set(s.entries.filter(x=>x.type==='blob').map(x=>x.path));
      result.totalRows=rows.length;result.distinctPaths=paths.length;result.knownCrossFilePaths=paths.filter(p=>p!==f.entry.path&&known.has(p));result.unindexedCrossFilePaths=snapshot===s?result.knownCrossFilePaths.filter(p=>!sourceIndex.has(p)):null;
      result.sample=rows.slice(0,8).map(x=>{const fields={};for(const [k,v] of Object.entries(x)){if(/^(?:path|name|kind|line|line_number|row|column|start|end|ident_start|ident_end|ident_utf16|extent_utf16|symbol|fully_qualified_name|firstLine|ident|uri|commitOid|symbolKind)$/i.test(k))fields[k]=v;}return {keys:Object.keys(x).slice(0,40),fields};});
      return result;
    }catch(e){result.error=String(e.message||e);return result;}
    finally{clearTimeout(timer);result.ms=Math.round(performance.now()-started);}
  }
  const nativeRefCache=new Map();let nativeRefJob=null,nativeRefPending=null,nativeRefWake=null,nativeRefBackoff=0;
  const nativeRefViewer=document.querySelector('meta[name="user-login"]')?.content||'',nativeRefStorage='github-pocket-native-refs-v1:'+nativeRefViewer;
  function rememberNativeRef(key,result,persist=true){
    nativeRefCache.delete(key);nativeRefCache.set(key,result);while(nativeRefCache.size>128)nativeRefCache.delete(nativeRefCache.keys().next().value);
    if(persist&&nativeRefViewer&&result.status==='ready')try{sessionStorage.setItem(nativeRefStorage,JSON.stringify([...nativeRefCache].filter(([,v])=>v.status==='ready'&&v.expires>Date.now())));}catch(e){log('native-ref-cache-write-error',{message:String(e)});}
  }
  if(nativeRefViewer)try{const rows=JSON.parse(sessionStorage.getItem(nativeRefStorage)||'[]');if(Array.isArray(rows))for(const [key,v] of rows.slice(-128))if(typeof key==='string'&&key.startsWith('https://github.com/')&&v?.status==='ready'&&Array.isArray(v.groups)&&v.expires>Date.now()){rememberNativeRef(key,v,false);cacheStats.refRestored++;}}catch(e){log('native-ref-cache-read-error',{message:String(e)});}
  function cancelNativeRef(){if(nativeRefPending){clearTimeout(nativeRefPending.timer);nativeRefPending=null;cacheStats.refSuperseded++;}nativeRefWake=null;}
  function nativeRefGroups(rows,s,path,includeSame=false){
    const known=new Set(s.entries.filter(x=>x.type==='blob').map(x=>x.path)),groups=new Map();
    for(const x of rows){
      if(!x||typeof x.path!=='string'||(!includeSame&&x.path===path)||!known.has(x.path))continue;
      if(x.commitOid&&x.commitOid!==s.commit)continue;
      const g=groups.get(x.path)||{path:x.path,count:0,positions:[]};g.count++;
      if(g.positions.length<10)g.positions.push({firstLine:x.firstLine,ident:x.ident,uri:typeof x.uri==='string'?x.uri.slice(0,1500):null});groups.set(x.path,g);
    }
    return [...groups.values()].sort((a,b)=>a.path.localeCompare(b.path));
  }
  function nativeReferenceLine(text,name,positions){
    const lines=text.split('\n'),has=l=>Number.isInteger(l)&&l>0&&l<=lines.length&&[...lines[l-1].matchAll(/[A-Za-z_$][\w$]*/g)].some(m=>m[0]===name);
    for(const p of positions||[]){
      const uri=typeof p.uri==='string'?p.uri.match(/#L(\d+)(?:-L?\d+)?$/):null;
      if(uri&&has(Number(uri[1])))return Number(uri[1]);
      const n=p.ident?.start?.line??p.ident?.start?.line_number;
      if(Number.isInteger(n)&&has(n+1)){const col=p.ident?.start?.character??p.ident?.start?.utf16_col;if(!Number.isInteger(col)||lines[n].slice(col,col+name.length)===name)return n+1;}
      if(Number.isInteger(p.firstLine)&&has(p.firstLine))return p.firstLine;
    }
    const hits=[];for(let i=1;i<=lines.length;i++)if(has(i)){hits.push(i);if(hits.length>1)return null;}return hits[0]||null;
  }
  let nativeRefFocus=null;
  function nativeRefState(s,f,u,notify,explicitRequest=null){
    if(!u||!s||!shown){cancelNativeRef();return {status:'unsupported'};}
    if(nativeRefFocus?.s!==s||nativeRefFocus.f!==f||nativeRefFocus.u!==u)nativeRefFocus={s,f,u,request:explicitRequest||(/\.c$/i.test(f.entry.path)&&/^\s*static\b/.test(f.text.split('\n')[u.start-1]||'')?null:referenceProbeURL(s,f,u))};
    const request=nativeRefFocus.request;if(!request){cancelNativeRef();return {status:'unsupported'};}
    const key=request.url,cached=nativeRefCache.get(key);
    if(cached&&cached.expires>Date.now()){cancelNativeRef();if(nativeRefFocus.hit!==cached){nativeRefFocus.hit=cached;rememberNativeRef(key,cached,false);cacheStats.refHits++;}return cached;}
    if(cached)nativeRefCache.delete(key);
    if(nativeRefBackoff>Date.now()){cancelNativeRef();return {status:'error',error:'GitHub rate limited; automatic lookups temporarily paused'};}
    nativeRefWake=notify;
    if(nativeRefJob?.key===key){if(nativeRefPending){clearTimeout(nativeRefPending.timer);nativeRefPending=null;}return {status:'loading'};}
    if(nativeRefPending?.key===key)return {status:'loading'};
    if(nativeRefPending){clearTimeout(nativeRefPending.timer);cacheStats.refSuperseded++;}
    const pending={key,timer:null,run:null};nativeRefPending=pending;
    pending.run=async()=>{
      if(nativeRefPending!==pending||nativeRefJob)return;
      nativeRefPending=null;const ctl=new AbortController(),job={key};nativeRefJob=job;
      const t=performance.now(),timeout=setTimeout(()=>ctl.abort(),12000);let result;
      cacheStats.refNetwork++;
      try{
        const response=await fetch(key,{headers:{Accept:'application/json'},credentials:'same-origin',signal:ctl.signal});
        if(!response.ok){if([403,429].includes(response.status))nativeRefBackoff=Date.now()+60000;throw Error('HTTP '+response.status);}
        if(new URL(response.url).origin!==location.origin)throw Error('Unexpected response origin');
        const data=await response.json();if(!Array.isArray(data.payload))throw Error('Unrecognized reference payload');
        const groups=nativeRefGroups(data.payload.flat(1),s,f.entry.path,request.operation==='definition'),backend=data.backend||'unknown';
        result={status:'ready',backend,groups,expires:Date.now()+(groups.length?(backend.startsWith('ALEPH_PRECISE')?86400000:1800000):300000)};
      }catch(e){result={status:'error',error:String(e.message||e),expires:Date.now()+60000};}
      finally{clearTimeout(timeout);}
      nativeRefJob=null;rememberNativeRef(key,result);
      log('native-ref-lookup',{path:f.entry.path,name:request.name,operation:request.operation||'reference',status:result.status,backend:result.backend,files:result.groups?.length,unindexed:result.groups?.filter(x=>!sourceIndex.has(x.path)).length,error:result.error,durationMs:Math.round(performance.now()-t)});
      const wake=nativeRefWake;if(wake)wake();
      // A pending focus may have completed its debounce while the active request ran.
      if(nativeRefPending?.due<=Date.now()&&!nativeRefJob)nativeRefPending.run();
    };
    pending.due=Date.now()+450;pending.timer=setTimeout(pending.run,450);
    return {status:'loading'};
  }
  let nativeProbe=null,probeRunning=false;
  async function probeNativeSymbols(){
    if(probeRunning)return;
    const f=current,s=snapshot,resources=nativeResourcePaths();
    const onBlob=/^\/[^/]+\/[^/]+\/blob\/.+/.test(location.pathname);
    const url=f?.text!=null&&s?githubURL(f.entry.path):onBlob?location.origin+location.pathname:null;
    if(!url){say('Open a source file, or use this on a native GitHub blob page.');return;}
    probeRunning=true;probeBtn.disabled=true;probeBtn.textContent='Probing…';const t=performance.now();nativeProbe={url,localFunctions:f?.functions?.length??null,resources,attempts:[]};say('Probing native GitHub symbols…');
    try{
      if(onBlob&&location.origin+location.pathname===url){
        for(const tag of document.querySelectorAll('script[type="application/json"][data-target*="embeddedData"]')){
          try{const shapes=nativeSymbolShape(JSON.parse(tag.textContent));if(shapes.length)nativeProbe.attempts.push({method:'existing DOM',shapes});}catch{}
        }
      }
      for(const accept of ['application/json','text/html']){
        const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000),a={method:accept};nativeProbe.attempts.push(a);const start=performance.now();
        try{
          const res=await fetch(url,{headers:{Accept:accept},credentials:'omit',signal:ctl.signal});a.status=res.status;a.contentType=res.headers.get('content-type');a.redirected=res.redirected;
          if(!res.ok)continue;
          if(new URL(res.url).origin!==location.origin){a.error='Unexpected response origin';continue;}
          const body=await res.text();a.characters=body.length;a.shapes=[];
          try{const payload=JSON.parse(body);a.shapes=nativeSymbolShape(payload);a.comparison=compareNativeSymbols(payload,f?.text!=null&&s&&url===githubURL(f.entry.path)?f:null);}
          catch{const doc=new DOMParser().parseFromString(body,'text/html');for(const tag of doc.querySelectorAll('script[type="application/json"][data-target*="embeddedData"]'))try{a.shapes.push(...nativeSymbolShape(JSON.parse(tag.textContent)));}catch{}}
          if(a.shapes.some(x=>/\.symbols$/i.test(x.path)&&x.count>0))break;
        }catch(e){a.error=String(e.message||e);}finally{clearTimeout(timer);a.ms=Math.round(performance.now()-start);}
      }
      say('Probing GitHub cross-file references…');nativeProbe.crossReferences=await probeCrossReferences(s,f);
    }finally{
      nativeProbe.elapsedMs=Math.round(performance.now()-t);nativeProbe.resourcesAfter=nativeResourcePaths();const arrays=nativeProbe.attempts.flatMap(a=>a.shapes||[]).filter(x=>/\.symbols$/i.test(x.path)&&x.type==='array');nativeProbe.symbolCounts=arrays.map(x=>x.count);
      probeRunning=false;probeBtn.disabled=false;probeBtn.textContent='Probe symbols';log('native-symbol-probe',{counts:nativeProbe.symbolCounts,durationMs:nativeProbe.elapsedMs});say(arrays.length?'GitHub symbol arrays: '+nativeProbe.symbolCounts.join(', ')+' · local functions '+(nativeProbe.localFunctions??'?'):'No native symbol array found · see report');showReport();
    }
  }
  function validSnapshot(s){return s&&shaRe.test(s.commit)&&Array.isArray(s.entries)&&s.entries.every(x=>typeof x.path==='string'&&shaRe.test(x.sha));}
  function remember(s,input){recent=[{input,key:s.key},...recent.filter(x=>x.key!==s.key)].slice(0,12);try{localStorage.setItem('github-pocket-recent-v1',JSON.stringify(recent));}catch(e){log('recent-write-error',{message:String(e)});}paintRecent();}
  function paintRecent(){rec.replaceChildren(new Option('Recent…',''));for(const x of recent)rec.append(new Option(x.input,x.input));rec.value='';}
  try{const r=JSON.parse(localStorage.getItem('github-pocket-recent-v1')||'[]');if(Array.isArray(r))recent=r.filter(x=>typeof x.input==='string'&&typeof x.key==='string').slice(0,12);}catch(e){log('recent-read-error',{message:String(e)});}paintRecent();
  async function openRepo(input,force=false){
    let spec;try{spec=repoSpec(input);}catch(e){fail('Repository',e);return;}
    if(scanRun)scanRun.cancel=true;
    const g=++generation;++fileGeneration;busy=true;openBtn.disabled=true;const t=performance.now();say('Opening '+spec.repo+'…');
    try{
      const old=await cacheGet('repos',spec.key);if(g!==generation)return;
      if(!force&&validSnapshot(old)){install(old,true,input);log('repo-open',{repo:old.repo,source:'cache',elapsedMs:Math.round(performance.now()-t),entries:old.entries.length});return;}
      if(force&&validSnapshot(old)&&(!snapshot||snapshot.key!==spec.key))install(old,true,input);
      const base=API+pathURL(spec.repo);
      const ref=spec.ref||(await json(base)).default_branch;if(g!==generation)return;
      if(typeof ref!=='string'||!ref)throw Error('No default branch; repository may be empty.');
      const commit=await json(base+'/commits/'+encodeURIComponent(ref));if(g!==generation)return;
      if(!shaRe.test(commit.sha)||!shaRe.test(commit.commit?.tree?.sha))throw Error('Commit response lacked revision/tree identity.');
      if(validSnapshot(old)&&old.commit===commit.sha&&!old.truncated){const s={...old,saved:Date.now()};install(s,false,input);void cachePut('repos',s);log('repo-open',{repo:s.repo,source:'unchanged',elapsedMs:Math.round(performance.now()-t),entries:s.entries.length});return;}
      const prior=[snapshot,old].find(x=>reusableTree(x,spec.repo,commit.commit.tree.sha));
      let entries,truncated;
      if(prior){entries=prior.entries;truncated=false;cacheStats.treeReused++;}
      else{
        const tree=await json(base+'/git/trees/'+commit.commit.tree.sha+'?recursive=1');if(g!==generation)return;
        if(!Array.isArray(tree.tree))throw Error('Tree response lacked entries.');
        entries=tree.tree.filter(x=>typeof x.path==='string'&&shaRe.test(x.sha)&&['tree','blob','commit'].includes(x.type)).map(x=>({path:x.path,type:x.type,sha:x.sha,size:x.size??null,mode:x.mode||''}));
        truncated=!!tree.truncated||entries.length!==tree.tree.length;
      }
      const s={key:spec.key,repo:spec.repo,ref,commit:commit.sha,tree:commit.commit.tree.sha,entries,truncated,saved:Date.now()};
      install(s,false,input,prior);void cachePut('repos',s);
      log('repo-open',{repo:s.repo,source:prior?'tree-cache':'network',elapsedMs:Math.round(performance.now()-t),entries:entries.length,truncated});
    }catch(e){if(g===generation){if(snapshot){say('Open failed; still showing '+snapshot.repo+' · '+String(e.message||e));if(current?.loading)openFile(current.entry);}else fail('Open',e);log('open-failed',{repo:spec.repo,message:String(e.message||e)});}}
    finally{if(g===generation){busy=false;openBtn.disabled=false;scanBtn.disabled=!snapshot;}}
  }
  function indexKey(s){return s.repo.toLowerCase()+'@'+s.commit+'@orientation-3';}
  async function restoreIndex(s,prior){
    const key=indexKey(s),record=await cacheGet('indexes',key),previous=prior&&reusableTree(prior,s.repo,s.tree)&&prior.commit!==s.commit?await cacheGet('indexes',indexKey(prior)):null;if(snapshot!==s)return;
    const paths=new Map(s.entries.filter(e=>e.type==='blob').map(e=>[e.path,e.sha]));
    let count=0,reused=0;for(const row of [...(record?.files||[]),...(previous?.files||[])]){if(paths.get(row.path)!==row.sha||!row.index?.sourceScanned||sourceIndex.has(row.path))continue;sourceIndex.set(row.path,row.index);refEpoch++;count++;if(previous?.files?.includes(row))reused++;}
    if(count){log('index-restored',{count,reused,commit:s.commit});renderNav();if(atlasMode)renderReader();if(reused)void persistIndex(s);}
  }
  async function persistIndex(s){
    if(snapshot!==s)return;const paths=new Map(s.entries.filter(e=>e.type==='blob').map(e=>[e.path,e.sha]));
    const files=[...sourceIndex].filter(([p,x])=>x.sourceScanned&&paths.has(p)).slice(-1200).map(([path,index])=>({path,sha:paths.get(path),index}));
    // Merge rather than overwrite a restore or concurrent tab's existing witnesses.
    const key=indexKey(s),old=await cacheGet('indexes',key);if(snapshot!==s)return;
    const merged=new Map((old?.files||[]).filter(x=>paths.get(x.path)===x.sha).map(x=>[x.path,x]));for(const f of files)merged.set(f.path,f);
    await cachePut('indexes',{key,saved:Date.now(),files:[...merged.values()].slice(-1200)});
  }
  function install(s,isCache,input,prior=null){
    const same=snapshot?.repo.toLowerCase()===s.repo.toLowerCase()&&snapshot?.commit===s.commit,unchanged=same&&!snapshot.truncated&&!s.truncated&&snapshot.tree===s.tree; snapshot=s;cached=isCache;repoInput.value=s.repo+(repoSpec(input).ref?'@'+s.ref:'');remember(s,repoInput.value);
    if(!same){current=null;dir='';filter='';search.value='';sourceIndex.clear();refEpoch++;refLens=false;refPaint=null;refRefresh=null;pathAtlas=null;facetCache=null;termFilter=null;roleFilter='';extFilter='';scanView=false;folderSummaries=null;atlasMode=false;scanSummary=null;raw=false;}
    renderNav();if(!unchanged||current?.loading)renderReader();else cacheStats.readerPreserved++;if(!same)void restoreIndex(s,prior);
    say(`${s.repo} · ${s.ref} · ${s.commit.slice(0,8)} · ${s.entries.length} entries · ${isCache?'cached, not checked for updates':'revision checked'}${s.truncated?' · INCOMPLETE tree':''}`);
    if(same&&current?.loading){openFile(current.entry);}else if(!same){const readme=s.entries.find(x=>x.type==='blob'&&/^readme(\.md|\.markdown|\.txt)?$/i.test(x.path));if(readme)openFile(readme);}
  }
  function setDir(d){dir=d;scanView=false;termFilter=null;roleFilter='';extFilter='';filter='';search.value='';renderNav();rows.scrollTop=0;publishReadingContext();}
  function children(){const prefix=dir?dir+'/':'';const out=new Map();for(const x of snapshot.entries){if(!x.path.startsWith(prefix)||x.path===dir)continue;const rest=x.path.slice(prefix.length),name=rest.split('/')[0];if(!name)continue;const p=prefix+name;const existing=out.get(p);if(existing){existing.count++;if(x.path===p)Object.assign(existing,x);continue;}out.set(p,{...(rest.includes('/')?{path:p,type:'tree',sha:null}:x),count:1});}return [...out.values()].sort((a,b)=>Number(b.type==='tree')-Number(a.type==='tree')||a.path.localeCompare(b.path));}
  function fileKind(path){
  const parts=path.toLowerCase().split('/'),n=parts.at(-1);
  if(parts.some(x=>/^(deps|vendor|third_party|third-party|external|node_modules|submodules)$/.test(x)))return 'deps';
  if(parts.some(x=>/^(tests?|__tests__|__mocks__|testdata|fixtures|benchmarks?|__snapshots__|testing|dts-test)$/.test(x))||/^(test|bench|benchmark)[_.-]/.test(n)||/(?:_test|\.test|\.spec)(?:\.|$)/.test(n))return 'tests';
  if(parts.some(x=>/^(docs?|documentation|manual|examples?|tutorials?)$/.test(x))||/\.(md|markdown|rst|adoc)$/.test(n))return 'docs';
  if(parts.some(x=>/^(scripts?|tools|utils|\.github|\.buildkite|\.ci)$/.test(x)))return 'tools';
  if(/^(cmakelists\.txt|makefile|dockerfile|cargo\.toml|package\.json|pyproject\.toml|.*\.lock)$/.test(n)||/\.(json|ya?ml|toml|ini|cfg|cmake)$/.test(n))return 'config';
  if(/\.(?:[cm]?[jt]sx?|py|[ch](?:pp|xx)?|cc|cu|cuh|rs|go|java|swift|m|mm|kt|cs|s|asm|sv|svh|v|vh|vhd|vhdl|wgsl|metal|vue|svelte|sh|lua|rb|zig)$/i.test(n))return 'code';
  return 'other';
}
  function fileExt(path){return path.split('/').at(-1).toLowerCase().match(/\.([a-z0-9_+-]{1,12})$/)?.[1]||'';}
  function folderKind(path){
  const n=path.split('/').at(-1).toLowerCase();
  if(/^(src|source|sources|lib|libs|include|kernel|core|packages)$/.test(n))return 'code';
  if(/^(sec|security|auth)$/.test(n))return 'security';
  if(/^(config|configs|settings|cmake|build)$/.test(n))return 'config';
  const k=fileKind(path+'/__folder__');return k==='other'?'folder':k;
}
  function roleInventory(entries){const counts={};for(const e of entries)if(e.type==='blob'){const k=fileKind(e.path);counts[k]=(counts[k]||0)+1;}return counts;}
  function selectEntries(entries,dir,role,ext,term,query,index){
  const prefix=dir&&!query&&!term?dir+'/':'',terms=query.toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter(e=>e.type==='blob'&&e.path.startsWith(prefix)&&(!role||fileKind(e.path)===role)&&(!ext||fileExt(e.path)===ext)&&terms.every(t=>e.path.toLowerCase().includes(t))&&(!term||(term.kind==='path'?pathWords(e.path).includes(term.term):term.kind==='prefix'?structuralInventory(index.get(e.path)||{}).some(u=>structuralPrefix(u.name)===term.term):(index.get(e.path)?.overview||index.get(e.path)?.terms||[]).some(t=>t.term===term.term))));
}
  function discoveryEntries(entries){const own=entries.filter(e=>e.type==='blob'&&(fileKind(e.path)==='code'||expertDomain(e.path)));return own.length?own:entries;}
  function folderPreview(path){
 if(!folderSummaries){folderSummaries=new Map();for(const e of discoveryEntries(snapshot.entries)){if(e.type!=='blob')continue;const parts=e.path.split('/');const base=parts.pop(),terms=pathWords(base).filter(t=>t.length>3);let p='';for(const part of parts){p=p?p+'/'+part:part;let m=folderSummaries.get(p);if(!m)folderSummaries.set(p,m=new Map());for(const t of terms)m.set(t,(m.get(t)||0)+1);}}}
 const prefix=path+'/',counts=new Map();let n=0;
 for(const [p,x] of sourceIndex)if(p.startsWith(prefix)&&x.sourceScanned){n++;for(const t of fileGlossary(x,4)){const k=t.label||t.raw;counts.set(k,(counts.get(k)||0)+1);}}
 const total=(roleFilter?selectEntries(snapshot.entries,path,roleFilter,extFilter,null,'',sourceIndex):discoveryEntries(snapshot.entries.filter(e=>e.path.startsWith(prefix)))).filter(isScannable).length;
 const best=[...(n?counts:folderSummaries.get(path)||new Map())].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,3).map(x=>x[0]);
 return {label:[...best].join(' · '),indexed:n,total};
}
  function isScannable(e){return e.type==='blob'&&e.mode!=='120000'&&Number.isFinite(e.size)&&e.size>0&&e.size<=750000&&(expertDomain(e.path)||lexicalSource(e.path)||/\.(?:md|markdown|json|ya?ml)$/i.test(e.path))&&!/\.min\.[jt]s$/i.test(e.path);}
  function paintFacets(){
  const prior=facets.scrollLeft;facets.replaceChildren();facets.hidden=!snapshot;if(!snapshot)return;
  const key=filter||termFilter?'':dir;
  if(!facetCache||facetCache.key!==key){
    const prefix=key?key+'/':'',counts={},exts={};
    for(const e of snapshot.entries){if(e.type!=='blob'||!e.path.startsWith(prefix))continue;const k=fileKind(e.path),x=fileExt(e.path);counts[k]=(counts[k]||0)+1;if(x)exts[x]=(exts[x]||0)+1;}
    facetCache={key,counts,exts};
  }
  const {counts,exts}=facetCache;
  const toggle=(label,title,ink,tint,active,fn)=>{const b=button(label,()=>{fn();renderNav();rows.scrollTop=0;},title);b.setAttribute('aria-label',title);b.setAttribute('aria-pressed',String(active));b.style.setProperty('--ink',ink);b.style.setProperty('--tint',tint);facets.append(b);};
  if(roleFilter||extFilter||termFilter||filter||scanView)toggle('×','Clear all filters','#586675','#f1f3f5',false,()=>{roleFilter='';extFilter='';termFilter=null;scanView=false;filter='';search.value='';});
  const roles=el('select');roles.className='role-picker';roles.setAttribute('aria-label','Filter file roles');roles.title='Filter code, tests, docs, dependencies and other files';roles.append(new Option('All files',''));
  for(const k of ['code','tests','docs','deps','tools','config','other'])if(counts[k]||roleFilter===k){const v=ROLES[k];roles.append(new Option(v[0]+' '+v[1],k));}
  roles.value=roleFilter;if(roleFilter){const v=ROLES[roleFilter];roles.style.color=v[2];roles.style.background=v[3];}
  roles.onchange=()=>{roleFilter=roles.value;renderNav();rows.scrollTop=0;};facets.append(roles);
  const extsSorted=Object.keys(exts).sort((a,b)=>exts[b]-exts[a]||a.localeCompare(b));
  if(extsSorted.length)facets.append(el('span',undefined,'facet-divider'));
  const shown=extsSorted.slice(0,3);if(extFilter&&!shown.includes(extFilter))shown.push(extFilter);
  for(const x of shown){const v=LANG[x]||['.'+x,'#586675','#eef0f3'];toggle(v[0],'.'+x+' · '+(exts[x]||0)+' files',v[1],v[2],extFilter===x,()=>{extFilter=extFilter===x?'':x;});}
  if(extsSorted.length>3){const more=el('select');more.title='All file extensions';more.setAttribute('aria-label','All file extensions');more.append(new Option('Types…',''));for(const x of extsSorted)more.append(new Option('.'+x+' · '+exts[x],x));more.onchange=()=>{if(more.value){extFilter=more.value;renderNav();rows.scrollTop=0;}};facets.insertBefore(more,roles.nextSibling);}
  facets.scrollLeft=prior;
}
  function paintRefRows(){
    for(const row of rows.querySelectorAll('.nav-entry[data-path]')){
      const x=refPaint?.get(row.dataset.path);row.dataset.reference=x?x.up&&x.down?'both':x.up?'up':x.down?'down':x.native||x.association?'native':'':'';
      row.querySelector('.ref-count')?.remove();
      if(x){const b=el('span',[x.up?'↑'+x.up:'',x.down?'↓'+x.down:'',x.native?'↗'+x.native:'',x.association?'◇'+x.association:''].filter(Boolean).join(' '),'ref-count');b.title='↑↓ local candidate callers/callees · ↗ GitHub reference hits (not necessarily calls) · ◇ selected structural candidates';row.append(b);}
    }
  }
  function renderNav(){
  const previousScroll=rows.scrollTop;rows.replaceChildren();up.disabled=!dir&&!termFilter&&!filter&&!roleFilter&&!extFilter&&!scanView;paintFacets();scanBtn.disabled=!snapshot||busy&&!scanRun;scanBtn.textContent=scanRun?'■ '+(scanSummary?.done||0)+'/'+(scanSummary?.planned||0):'⌗ Scan';scanBtn.title=scanRun?'Stop after current requests':'Scan recursively: up to 24 new files / 2 MB per batch; tap again for more';scanBtn.setAttribute('aria-label',scanBtn.title);
  if(!snapshot){navPath.textContent='No repository';return;}
  const filtered=!!(termFilter||filter||roleFilter||extFilter||scanView);
  let items=filtered?selectEntries(snapshot.entries,dir,roleFilter,extFilter,termFilter,filter,sourceIndex):children();
  const scoped=selectEntries(snapshot.entries,dir,roleFilter,extFilter,termFilter,filter,sourceIndex),eligibleCount=(roleFilter?scoped:discoveryEntries(scoped)).filter(isScannable).length,visibleIndexed=scoped.filter(e=>sourceIndex.get(e.path)?.sourceScanned).length,staleIndexed=scoped.filter(e=>sourceIndex.get(e.path)?.sourceScanned&&sourceIndex.get(e.path)?.structureVersion!==indexVersion(e.path)&&isScannable(e)).length;
  if(scanView)items=items.filter(e=>sourceIndex.get(e.path)?.sourceScanned).sort((a,b)=>Number(!!sourceIndex.get(b.path).regions.length)-Number(!!sourceIndex.get(a.path).regions.length)||a.path.localeCompare(b.path));
  navPath.textContent=(scanView?'Scan results · '+(filter||termFilter?'/':dir||'/'):termFilter?'Glossary · '+termFilter.term:filter?'Repository search':dir||'/')+(roleFilter?' · '+ROLES[roleFilter][1]:'')+(extFilter?' · .'+extFilter:'')+' · '+items.length+' · '+visibleIndexed+' indexed'+(eligibleCount?' / '+eligibleCount+' eligible':'')+(staleIndexed?' · '+staleIndexed+' older index'+(staleIndexed===1?'':'es'):'')+(scanRun?' · scanning…':'')+(items.length>MAX_ROWS?' · first '+MAX_ROWS:'');
  if(dir&&!termFilter&&!filter){const label=el('span',navPath.textContent,'folder-path-label');navPath.replaceChildren(label,folderActions(dir));}
  const container=el('div');
  for(const x of items.slice(0,MAX_ROWS)){
    const name=x.path.split('/').pop(),role=x.type==='tree'?folderKind(x.path):fileKind(x.path),v=ROLES[role],ext=fileExt(x.path),lang=LANG[ext];
    const b=button('',()=>x.type==='tree'?setDir(x.path):x.type==='blob'?openFile(x):window.open('https://github.com/'+pathURL(snapshot.repo)+'/tree/'+snapshot.commit+'/'+pathURL(x.path),'_blank','noopener,noreferrer'),x.path);
    b.className='row'+(current?.entry.path===x.path?' active':'')+(savedFor(snapshot.repo,x.path)?.star?' focus':'');b.dataset.role=role;b.setAttribute('aria-label',x.path);
    const tag=el('span',x.type==='tree'?v[0]:x.type==='commit'?'↗':lang?.[0]||(ext?'.'+ext:'·'),'kind-tag');
    tag.style.setProperty('--ink',x.type==='blob'&&lang?lang[1]:v[2]);tag.style.setProperty('--tint',x.type==='blob'&&lang?lang[2]:v[3]);tag.title=x.type==='tree'?v[1]:v[1]+' · '+ext;
    const ix=sourceIndex.get(x.path),summary=el('span',undefined,'file-summary');summary.append(el('span',(savedFor(snapshot.repo,x.path)?.star?'★ ':'')+(noteCount(savedFor(snapshot.repo,x.path))?'✎'+noteCount(savedFor(snapshot.repo,x.path))+' ':'')+(x.type==='blob'&&lang?name.slice(0,-ext.length-1)||name:name)+(x.type==='tree'?' · '+Math.max(0,(x.count||1)-1):''),'file-label'));
    if(filtered&&x.path.includes('/'))summary.append(el('span',x.path.split('/').slice(0,-1).join('/'),'file-words path-hint'));
    if(ix?.sourceScanned){const terms=fileGlossary(ix,4);if(terms.length)summary.append(el('span',terms.map(t=>t.label||t.raw).join(' · '),'file-words'));else summary.append(el('span','Indexed · no glossary candidates','file-words'));}else if(scanRun?.paths.has(x.path)){summary.append(el('span',scanRun.active.has(x.path)?'Indexing…':'Queued','file-words'));}
    if(x.type==='tree'){const preview=folderPreview(x.path);if(preview.label)summary.append(el('span',preview.label,'file-words'));if(preview.total||preview.indexed){const coverage=el('span',preview.indexed+'/'+Math.max(preview.total,preview.indexed),'coverage');coverage.title='Indexed source descendants / default eligible source files';coverage.dataset.indexed=String(preview.indexed>0);summary.append(coverage);}}
    b.replaceChildren(tag,summary);const row=el('div',undefined,'nav-entry');row.dataset.path=x.path;row.append(b);if(x.type==='tree')row.append(folderActions(x.path));if(ix?.sourceScanned)row.dataset.indexed='1';if(ix?.heat?.length)row.append(timeline(ix,jump=>openFile(x,jump)));container.append(row);
  }rows.append(container);rows.scrollTop=previousScroll;refRefresh?.();paintRefRows();
}
  function pathWords(path){
  const noise=new Set("src source lib libs include internal external third_party third party vendor test tests testing docs doc examples example readme index init main utils util common base module modules config configs setup build dist assets static public private file files data code scripts script default version license github git py js ts cpp java json yaml md txt png jpg svg html css lock".split(" "));
  const out=new Set();
  for(const part of path.split('/')){
    const clean=part.replace(/\.[a-z0-9]{1,10}$/i,'').replace(/([a-z0-9])([A-Z])/g,'$1_$2').toLowerCase();
    const words=clean.split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!noise.has(w)&&/[a-z]/.test(w)&&!/^v\d+$/.test(w));
    for(const w of words)out.add(w);
    if(words.length>=2&&words.length<=5)out.add(words.join('_'));
  }
  return [...out];
}
  function buildPathAtlas(entries){
  const counts=new Map(),groups=new Map();let files=0;
  for(const e of entries){if(e.type!=='blob')continue;files++;
    const parts=e.path.split('/'),group=parts.length>2?parts.slice(0,2).join('/'):parts.length>1?parts[0]:'(root)';
    groups.set(group,(groups.get(group)||0)+1);
    for(const term of pathWords(e.path)){
      let v=counts.get(term);if(!v)counts.set(term,v={term,files:0,examples:[],groups:new Set()});
      v.files++;v.groups.add(group);
      if(v.examples.length<3&&e.path.length<160)v.examples.push(e.path);
    }
  }
  const rows=[...counts.values()].map(x=>({term:x.term,files:x.files,groups:x.groups.size,examples:x.examples}));
  const rank=x=>Math.log1p(x.files)*Math.log1p(files/(x.files||1))*(x.term.includes('_')?1.15:1);
  rows.sort((a,b)=>rank(b)-rank(a)||a.term.localeCompare(b.term));
  return {files,distinct:rows.length,rows,groups:[...groups].sort((a,b)=>b[1]-a[1])};
}
  function conceptLabel(raw){
 const stop=conceptLabel.stop||(conceptLabel.stop=new Set("get set is has have can should will must do make create build init initialize reset clear free release allocate alloc update compute calc calculate apply add remove delete insert find lookup fetch load save read write check validate ensure handle process run execute call try use using test assert return new old prev next cur current tmp temp total num n p m t s self this std auto const static inline class struct enum type typedef unsigned signed int long short float double bool void size len length index idx value val data result ret rc status error err args arg param params config cfg options opt in out src dst ptr ref impl internal external default nullptr null true false undefined if else for while switch case break continue public private protected export import from include define endif ifdef defined namespace package function func async await let var interface match mut pub fn unsafe where with as of and or not to by at on a an the".split(" ")));
 if(/^(?:u?int(?:8|16|32|64|128)_t|u?int(?:8|16|32|64|128)|ctx\d+|__.*|[A-Z0-9_]{12,})$/.test(raw))return '';
 const parts=raw.replace(/([A-Z]+)([A-Z][a-z])/g,'$1_$2').replace(/([a-z0-9])([A-Z])/g,'$1_$2').split(/[^A-Za-z0-9]+/).filter(Boolean);
 const words=parts.map(p=>p.toLowerCase()).filter(p=>!stop.has(p)&&p.length>1&&!/^\d+$/.test(p));
 const label=words.join(' ');return label.length>=4||/^(kv|gpu|cpu|simd|avx|sve|moe|tlb|pte|ipc|dma|rpc|jit|ast|gc|io)$/.test(label)?label:'';
}
  function usefulConcept(label){return label&&!/^(?:state|tokens?|link|scope|context|buffer|scale|size|offset|flags|position|object|node|entry|array|vector|values?|items?|name|input|output|memory|index|count|undefined|true|false|func|void|ctx|cparams|mctx|hparams|embd|ubatch|found|detailed|property|debug|constructor|readonly|override|typename)$/.test(label);}
