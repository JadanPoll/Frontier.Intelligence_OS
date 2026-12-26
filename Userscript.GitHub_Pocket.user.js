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
  function sourceTerms(masked,regions=[]){
 if(!masked)return [];
 const terms=new Map(),flags=contextFlags(masked),hot=new Set();
 for(const r of regions)for(let i=r.start-1;i<r.end;i++)hot.add(i);
 for(let i=0;i<masked.code.length;i++){if(flags[i].test)continue;for(const m of masked.code[i].matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)){
   const raw=m[0],label=conceptLabel(raw);if(raw.length>64||!usefulConcept(label))continue;
   const weight=flags[i].scaffold?.2:flags[i].operation?1.5:1,hotspot=hot.has(i)&&!flags[i].scaffold,existing=terms.get(label),witness=weight+(hotspot?2:0);
   if(existing){existing.count++;existing.weight+=weight;existing.windows.add(Math.floor(i/24));existing.hot+=Number(hotspot);if(witness>existing.witness){existing.raw=raw;existing.line=i+1;existing.witness=witness;}}
   else terms.set(label,{term:label,label,raw,count:1,line:i+1,weight,windows:new Set([Math.floor(i/24)]),hot:Number(hotspot),witness});
 }}
 const score=x=>Math.log1p(Math.min(x.weight,18))*(1+0.28*Math.min(3,x.label.split(' ').length-1))*(1+0.35*Math.log1p(Math.min(x.hot,5)))*Math.log1p(Math.min(8,x.windows.size)+1)*(x.label.length>42?.65:1);
 return [...terms.values()].sort((a,b)=>score(b)-score(a)||a.line-b.line).slice(0,80).map(({term,label,raw,count,line})=>({term,label,raw,count,line}));
}
  function orientationTerms(masked){
 if(!masked)return [];
 const {code,lines}=masked,n=lines.length,width=Math.max(12,Math.ceil(n/8)),bands=Math.ceil(n/width),flags=contextFlags(masked),terms=new Map();
 const generic=new Set("torch numpy np os time math std self this model data device type value values result results state context config cfg params args kwargs input output name names path file files size length index count item items list dict array tensor tensors object class string number bool int float true false none null undefined return import from public private static const let var auto function def class struct enum interface if else for while switch case break continue try catch except with as in is and or not print range len super new void using package use namespace include define endif ifdef defined uint32 uint64 int32 int64 dtype ptdtype ctx retval status error err src dst ptr ref impl main test debug logger logging init forward dim head step steps iter num old new cur res prev next func pointer cparams hparams mctx ubatch embd bias join view randint found assert item append clear size get set to format startswith endswith available cuda cpu".split(" "));
 const verbs=/^(get|set|build|make|configure|initialize|allow|has|is|can|should|num|n|m|p|prev|cur|new|old|estimate)$/;
 function label(raw){const p=raw.replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[._$]+/g,' ').trim().toLowerCase().split(/\s+/);
 while(p.length>1&&(verbs.test(p[0])||/^(torch|numpy|np|os|std|self|this|model)$/.test(p[0])))p.shift();while(p.length>1&&/^(t|ptr|impl)$/.test(p.at(-1)))p.pop();
 if(p.length===1&&(generic.has(p[0])||p[0].length<3&&!/^(kv|io|lr|gc)$/.test(p[0])))return '';
 if(p.every(x=>generic.has(x)||/^\d+$/.test(x))||p.length>6||/^(?:u?int\d+|ctx\d+)$/.test(p.join(''))||p.join(' ').length>48)return '';return p.join(' ');}
 function add(raw,i,boost){const k=label(raw);if(!k)return;const band=Math.min(bands-1,Math.floor(i/width));let t=terms.get(k);if(!t){t={term:k,label:k,raw,line:i+1,count:0,quality:0,bandWeights:Array(bands).fill(0),anchors:[],occurrences:new Map()};terms.set(k,t);}t.count++;if(!t.occurrences.has(raw))t.occurrences.set(raw,[]);const hits=t.occurrences.get(raw);if(hits.at(-1)!==i+1)hits.push(i+1);if(boost>t.bandWeights[band]){t.bandWeights[band]=boost;t.anchors[band]={raw,line:i+1};}if(boost>t.quality){t.raw=raw;t.line=i+1;t.quality=boost;}}
 let parens=0;for(let i=0;i<n;i++){const c=code[i],depth=parens;parens=Math.max(0,parens+(c.match(/\(/g)||[]).length-(c.match(/\)/g)||[]).length);if(flags[i].test)continue;const line=lines[i],base=flags[i].scaffold?.25:1;
 const h=line.match(/^\s*(?:#|\/\/)\s*([A-Za-z][A-Za-z0-9 -]{3,35})\s*$/);if(h&&!/^(?:if|ifdef|ifndef|include|define|endif|else|pragma|undef|todo|fixme|the|a|an|this|these|we|you|for|if|when|otherwise|note|return|use|now)\b/i.test(h[1])&&h[1].split(/\s+/).length<=4)add(h[1],i,4.1);
 for(const m of c.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*/g)){const raw=m[0];if(raw.length>100)continue;const before=c.slice(0,m.index),after=c.slice(m.index+raw.length),decl=/(?:\bdef|\bclass|\bstruct|\bfn|\bfunc|\bfunction|\binterface)\s+$/.test(before),call=/^\s*\(/.test(after),assign=/^\s*(?::[^=]+)?=(?!=)/.test(after),parts=raw.split('.'),last=parts.at(-1),compound=/[_$]|[a-z][A-Z]/.test(last);
 if(parts.length>1&&call&&!generic.has(last.toLowerCase())&&!/^(?:is_|has_|get_)(?:available|supported|enabled|size|length)/.test(last))add(parts.slice(-2).join('.'),i,base*3.6);
 if(parts.length>2&&call&&parts.at(-2).length>3)add(parts.at(-2),i,base*3.3);
 if(decl)add(last,i,4.4);else if(call)add(last,i,base*(compound?3.9:3.3));else if(assign){const localDepth=depth+(before.match(/\(/g)||[]).length-(before.match(/\)/g)||[]).length;add(last,i,base*(localDepth>0?1.6:compound?3.8:2.3));}else add(last,i,base*(compound?1.4:.55));
 }}
 const out=[],seen=new Set(),covered=Array(bands).fill(0),budget=Math.min(18,Math.max(14,Math.ceil(n/9)));
 const redundant=t=>out.some(x=>{const p=t.label.split(' '),q=(x.normalized||x.label).split(' '),same=p.filter(w=>q.includes(w)).length;return same===Math.min(p.length,q.length)&&Math.max(p.length,q.length)<=Math.min(p.length,q.length)+1||same>=2&&same/Math.max(p.length,q.length)>=.75;});
 const ranked=[...terms.values()];
 for(let round=0;round<3&&out.length<budget;round++)for(let j=0;j<bands&&out.length<budget;j++){
 let best=null,bestScore=0;for(const t of ranked){const w=t.bandWeights[j];if(w<1.5||seen.has(t.term)||redundant(t))continue;const spans=t.bandWeights.filter(x=>x>=1.5).length,words=t.label.split(' '),score=w*(1+.09*Math.min(3,words.length-1))*(1+.07*Math.log1p(Math.min(t.count,6)))/(1+.13*Math.max(0,spans-1));if(score>bestScore){best=t;bestScore=score;}}
 if(best){seen.add(best.term);const at=best.anchors[j];const comment=lines[at.line-1].match(/^\s*(#|\/\/)\s*(.*?)\s*$/);const isComment=comment&&comment[2]===at.raw;out.push({term:best.term,label:isComment?lines[at.line-1].trim():at.raw,normalized:best.label,raw:at.raw,line:at.line,occurrences:best.occurrences.get(at.raw)||[at.line],kind:isComment?'comment':'identifier',count:best.count,exact:true});}}
 return out.sort((a,b)=>a.line-b.line);
}
  function surfaceLift(masked,path){
 if(!masked)return [];
 const {code,lines}=masked,units=[],py=/\.py$/i.test(path),c=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh)$/i.test(path);
 if(py){
  const defs=[];for(let i=0;i<code.length;i++){const m=code[i].match(/^(\s*)(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/);if(m)defs.push({start:i,name:m[2],indent:m[1].replace(/\t/g,'    ').length});}
  for(const d of defs){let end=code.length;for(let j=d.start+1;j<code.length;j++){if(!code[j].trim())continue;const indent=code[j].match(/^\s*/)[0].replace(/\t/g,'    ').length;if(indent<=d.indent&&!/^\s*[\])]/.test(code[j])){end=j;break;}}if(end>d.start+1)units.push({name:d.name,start:d.start+1,end});}
 }else if(c){
  // Conservative top-level C/C++ definitions, not a parser. Do not guess
  // through namespaces, macros or unresolved braces.
  let depth=0,pending=null,active=null;
  for(let i=0;i<code.length;i++){
   const t=code[i];if(/^\s*#/.test(t))continue;
   if(depth===0&&!active){
    if(!pending&&(/^\s*[A-Za-z_][\w\s:*&<>]*\b[A-Za-z_]\w*\s*\(/.test(t)||(/^\s*[A-Za-z_]\w*\s*\(/.test(t)&&i>0&&/^\s*(?:[A-Za-z_]\w*[\s*]+)*[A-Za-z_]\w*\s*\**\s*$/.test(code[i-1])&&!/^\s*(?:return|else|do)\b/.test(code[i-1])))&&!/\b(?:if|while|switch|for|return)\s*\(/.test(t)&&!/\b(?:typedef|struct|enum|union)\s+\w+\s*\{/.test(t)){
     const m=t.match(/([A-Za-z_]\w*)\s*\(/);if(m)pending={name:m[1],start:i+1,text:t};
    }else if(pending&&i+1!==pending.start)pending.text+=' '+t;
    if(pending&&(/;/.test(pending.text.split('{')[0])||i-pending.start>10||/^\s*$/.test(t)))pending=null;
    if(pending&&t.includes('{')){if(!/\(\s*\*/.test(pending.text.split('{')[0])&&!/\)\s*=/.test(pending.text.split('{')[0]))active={name:pending.name,start:pending.start};pending=null;}
   }
   depth+= (t.match(/\{/g)||[]).length-(t.match(/\}/g)||[]).length;
   if(depth<0){depth=0;active=null;pending=null;}
   if(active&&depth===0){units.push({...active,end:i+1});active=null;}
  }
 }
 const ignore=/^(?:if|for|while|switch|return|sizeof|alignof|typeof|catch|match|assert|static_assert|BT_DBG|pr_debug)$/;
 return units.map(u=>{
  const counts={call:0,guard:0,loop:0,mutation:0,compute:0,return:0},calls=new Map(),witness={};
  const add=(key,i,n=1)=>{counts[key]+=n;if(!witness[key])witness[key]=i+1;};
  for(let i=u.start;i<u.end;i++){const t=code[i];if(!t||/^\s*#/.test(t))continue;
   if(/\b(?:if|switch|match|elif)\b/.test(t))add('guard',i);
   if(/\b(?:for|while|do)\b/.test(t))add('loop',i);
   if(/\breturn\b/.test(t))add('return',i);
   if(/(?:->|\.)\w+(?:\s*\[[^\]]+\])?\s*(?:=(?!=)|[+\-*/|&^]=|\+\+|--)/.test(t))add('mutation',i);
   if(/(?:<<|>>|[+*/%]|\b\w+\s*-\s*\w+|\s[&|^]\s)/.test(t.replace(/->/g,'')))add('compute',i);
   for(const m of t.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)){const name=m[1];if(ignore.test(name)||name===u.name)continue;add('call',i);if(!calls.has(name))calls.set(name,i+1);}
  }
  const k=counts,span=u.end-u.start+1;
  const role=k.call>=3&&calls.size>=3&&(k.guard||k.mutation)?'coordination':k.loop&&k.compute?'iteration / computation':k.guard&&!k.loop&&k.call<=1&&k.mutation===0?'guard':span<=9&&k.call<=1&&!k.loop&&!k.mutation?'short delegate':k.mutation?'state update':k.call?'call sequence':k.compute?'computation':'other';
  return {...u,role,counts,calls:[...calls].slice(0,12),witness};
 });
}
  function declarationTerms(masked,path,units){
 const {code}=masked,flags=contextFlags(masked),out=[],seen=new Set();
 const ignore=/^(?:__\w+__|constructor|forward|default|new|fmt|drop|clone|main|init|test\w*|debug)$/i;
 const add=(raw,i,kind,weight)=>{if(!raw||ignore.test(raw)||flags[i]?.test||seen.has(raw)||raw.length>75)return;seen.add(raw);out.push({raw,line:i+1,evidence:kind,weight});};
 for(let i=0;i<code.length;i++){const t=code[i].trim();if(flags[i].test||!t||t.startsWith('#'))continue;
 let m=t.match(/^(?:(?:export|default|abstract|pub(?:\([^)]*\))?|public|private|protected|static|final|sealed|open|unsafe)\s+)*(?:class|interface|enum(?:\s+class)?|struct|trait|union)\s+([A-Za-z_$][\w$]*)\s*(?:[<:{(;]|extends\b|implements\b|$)/);if(m)add(m[1],i,'object',4.8);
 if(/\.go$/i.test(path)){m=t.match(/^type\s+(\w+)\s+(?:struct|interface)\b/);if(m)add(m[1],i,'object',5);m=t.match(/^func\s+(?:\([^)]*\)\s*)?(\w+)\s*\(/);if(m)add(m[1],i,'function',4.4);}
 if(/\.(?:rs|[cm]?[jt]sx?)$/i.test(path)){m=t.match(/^(?:(?:pub(?:\([^)]*\))?|export|default|async|unsafe|const|declare|extern)\s+)*(?:fn|function)\s+([A-Za-z_$][\w$]*)\s*(?:[<(])/);if(m)add(m[1],i,'function',4.4);}
 if(/\.(?:hpp|hxx|cpp|cxx|cc|h)$/i.test(path)&&!/[;=]/.test(t)&&! /^(?:if|else|for|while|switch|return|catch|static_assert)\b/.test(t)){m=t.match(/^(?:[\w:<>*&]+\s+){1,7}([A-Za-z_]\w*)\s*\(/);if(m){const tail=code.slice(i,Math.min(i+10,code.length)).join(' '),brace=tail.indexOf('{');if(brace>=0&&!tail.slice(0,brace).includes(';'))add(m[1],i,'function',3.9);}}
 }
 for(const a of appleDeclarations(masked,path))add(a.name,a.start,a.kind==='type'?'object':a.kind==='function'?'function':'object',a.kind==='type'?5:4.5);
 for(const u of units)if(u.role!=='other')add(u.name,u.start-1,'function',u.role==='short delegate'?3.1:4.5);
 return out;
}
  function liftedOverview(base,units,masked,path){
 if(!masked)return [];
 const decl=declarationTerms(masked,path,units),flags=contextFlags(masked),n=masked.lines.length,limit=18,bands=Math.min(6,Math.max(1,Math.ceil(n/45))),width=Math.ceil(n/bands),candidates=new Map(),out=[],selected=new Set(),coverage=Array(bands).fill(0),roles={};
 const noise=/^(?:MODULE_(?:AUTHOR|DESCRIPTION|LICENSE)|[A-Z]+_HEDLEY_\w+|__\w+__|constructor|forward|fmt|assert_invariant|(?:get|set)_\w*size)$/i;
 const norm=x=>x.replace(/([a-z0-9])([A-Z])/g,'$1 $2').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const add=(t,kind,weight)=>{if(!t.raw||noise.test(t.raw)||flags[t.line-1]?.test||t.kind==='comment'&&/\b(?:clang-format|rustfmt|prettier|eslint|noinspection|formatter|copyright|license)\b/i.test(t.raw))return;const k=t.raw;const old=candidates.get(k);if(!old||weight>old.weight)candidates.set(k,{...t,kind:t.kind==='comment'?'comment':'identifier',evidence:kind,weight});};
 for(const t of base)add(t,t.kind==='comment'?'comment':'lexical',t.kind==='comment'?4:3.4);
 for(const t of decl)add({term:norm(t.raw),label:t.raw,raw:t.raw,line:t.line,exact:true},t.evidence,t.weight);
 const desc=masked.lines.slice(0,Math.min(20,units[0]?.start||20));
 for(let i=0;i<desc.length;i++){const raw=desc[i].trim(),m=raw.match(/^(?:\/\/|#|\*)\s*(.{12,100})$/);if(m&&m[1].split(/\s+/).length>=4&&/[a-zA-Z]{3}/.test(m[1])&&!/[_|]{2}|[|]/.test(m[1])&&!/copyright|licen[cs]e|spdx|author|acknowledg|permission|redistribut|warranty|governed by|all rights|^include\b|^define\b|^!|^[-=]+$/i.test(m[1])){add({raw,label:raw,term:norm(raw),line:i+1,occurrences:[i+1],kind:'comment',exact:true},'subject',5.5);break;}}
 function pick(t){out.push(t);selected.add(t.raw);coverage[Math.min(bands-1,Math.floor((t.line-1)/width))]++;roles[t.evidence]=(roles[t.evidence]||0)+1;}
 const ranked=[...candidates.values()];const subject=ranked.find(x=>x.evidence==='subject');if(subject)pick(subject);
 while(out.length<limit){let best=null,score=-1;const norms=new Set(out.map(x=>norm(x.raw)));for(const t of ranked){if(selected.has(t.raw)||norms.has(norm(t.raw)))continue;const band=Math.min(bands-1,Math.floor((t.line-1)/width));
 if(out.some(x=>x.raw.endsWith('.'+t.raw)||t.raw.endsWith('.'+x.raw)))continue;
 const kind=t.evidence,penalty=kind==='function'?Math.max(0,(roles.function||0)-6)*.22:kind==='object'?Math.max(0,(roles.object||0)-5)*.35:0;
 const v=t.weight*(1+1.2/(1+coverage[band]))/(1+penalty);if(v>score){score=v;best=t;}}
 if(!best)break;pick(best);}
 // Resolve occurrences for selected terms only, not every candidate definition.
 return out.sort((a,b)=>a.line-b.line).map(({weight,...t})=>{if(t.occurrences)return t;const re=new RegExp('(^|[^\\w$])'+t.raw.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=[^\\w$]|$)');return {...t,occurrences:masked.code.flatMap((l,i)=>re.test(l)?[i+1]:[])};});
}
  function documentOverview(text,path){
 const lines=text.split('\n'),out=[],seen=new Set(),md=/\.(?:md|markdown)$/i.test(path),json=/\.json$/i.test(path),yaml=/\.ya?ml$/i.test(path);if(!md&&!json&&!yaml)return [];
 const add=(raw,i,weight,kind,group='',root=false)=>{if(!raw||seen.has(raw)||raw.length>150)return;seen.add(raw);out.push({term:raw.toLowerCase(),raw,label:raw,line:i+1,occurrences:[i+1],kind,evidence:kind,weight,group,root,exact:true});};
 let fence='',depth=0,parent='';
 for(let i=0;i<lines.length;i++){const line=lines[i],t=line.trim();if(md){const f=t.match(/^(`{3,}|~{3,})/);if(f){if(!fence)fence=f[1][0];else if(fence===f[1][0])fence='';continue;}if(fence)continue;
 const h=t.match(/^(#{1,6})\s+(.+?)\s*$/);if(h){add(t,i,7-h[1].length,'heading');continue;}if(/^(?:=+|-+)$/.test(t)&&i>0&&lines[i-1].trim()&&!/^[#>*`-]/.test(lines[i-1].trim()))add(lines[i-1].trim(),i-1,5,'heading');
 }else if(json){const m=line.match(/^\s*"([^"\\]+)"\s*:/);if(m&&depth<=2){if(depth<=1)parent=m[1];add('"'+m[1]+'"',i,depth<=1?9:3,'key',parent,depth<=1);}const stripped=line.replace(/"(?:\\.|[^"\\])*"/g,'');depth=Math.max(0,depth+(stripped.match(/[{[]/g)||[]).length-(stripped.match(/[}\]]/g)||[]).length);
 }else{const m=line.match(/^(\s*)([\w.-]+)\s*:/);if(m&&m[1].length<=6){if(!m[1].length)parent=m[2];add(m[2],i,5-m[1].length*.35,'key',parent,!m[1].length);}const step=line.match(/^\s*-\s+name:\s*(\S.*?)\s*$/);if(step)add(t,i,4.8,'heading',parent);}
 }
 const n=lines.length,bands=Math.min(6,Math.max(1,Math.ceil(n/40))),coverage=Array(bands).fill(0),groups=new Map(),chosen=[];
 const band=t=>Math.min(bands-1,Math.floor((t.line-1)/Math.ceil(n/bands)));
 function choose(i){const t=out.splice(i,1)[0];coverage[band(t)]++;if(!t.root&&t.group)groups.set(t.group,(groups.get(t.group)||0)+1);chosen.push(t);}
 while(chosen.length<18&&out.some(t=>t.root))choose(out.findIndex(t=>t.root));
 while(out.length&&chosen.length<18){let best=0,score=-1;for(let i=0;i<out.length;i++){const t=out[i],v=t.weight/(1+coverage[band(t)]*.35)/(1+(groups.get(t.group)||0)*.45);if(v>score){best=i;score=v;}}choose(best);}
 return chosen.sort((a,b)=>a.line-b.line).map(({weight,group,root,...t})=>t);
}
  // Shared visual grammar: symbols label source witnesses, not inferred intent.
  const SYMBOLATURE={scope:['▣','Active structural scope'],parent:['⊂','Contained in'],child:['⊃','Contains'],member:['∈','Declared member of'],members:['∋','Declared members'],incoming:['↑','Incoming relationship'],outgoing:['↓','Outgoing relationship'],connection:['↔','Association / connection'],definition:['↗','Declaration / definition'],write:['←','Assignment / write witness'],condition:['◇','Explicit condition'],loop:['↻','Explicit repetition'],clock:['◷','Clock / event trigger'],uncertain:['?','Unresolved candidate']};
  function symbolText(kind,label){return SYMBOLATURE[kind]?SYMBOLATURE[kind][0]+' '+label:label;}
  function symbolButton(kind,label,action,detail){const b=button(symbolText(kind,label),action,(SYMBOLATURE[kind]?.[1]||'Source witness')+' · '+detail);if(kind)b.dataset.symbol=kind;return b;}
  function rtlSymbol(t){const l=t.label||'';
    if(/^(?:Variable )?← /.test(l))return ['write',l.replace(/^(?:Variable )?← /,'')];
    if(/^(?:Edge-triggered|Clocked) · /.test(l))return ['clock',l.replace(/^(?:Edge-triggered|Clocked) · /,'')];
    if(/^Guard · /.test(l))return ['condition',l.slice(8)];
    if(/^Loop · /.test(l))return ['loop',l.slice(7)];
    if(l.includes(' ↔ '))return ['connection',l];
    if(/^(?:module|entity|architecture|interface|package) /.test(l))return ['scope',l.replace(/^\w+ /,'')];
    if(t.key?.startsWith('rtl:')||t.key?.startsWith('vhdl:'))return ['child',l];
    return ['',l];
  }
  function buildSymbol(domain,t){const l=t.label||'';
    if(/^Needs · /.test(l))return ['incoming',l.slice(8)];
    if(/^Order-only · /.test(l))return ['incoming',l];
    if(/^Phony · /.test(l))return ['members',l];
    if(/^(?:if|elseif|else|ifeq|ifneq|ifdef|ifndef)\b/i.test(l))return ['condition',l];
    if(/^(?:foreach|while)\b/i.test(l))return ['loop',l];
    if(/^(?:PUBLIC|PRIVATE|INTERFACE|LINK_PUBLIC|LINK_PRIVATE) /.test(l)&&t.key)return ['incoming',l];
    if(/^target_\w+ → /.test(l))return ['connection',l.replace(' → ',' ')];
    if(/^add_(?:library|executable|custom_target)\b|^(?:Target|Pattern rule) · /.test(l))return ['scope',l];
    return ['',l];
  }
  function containmentWitnesses(containers,units,active){
    if(!active)return [];
    const same=x=>x.start===active.start&&x.end===active.end&&x.name===active.name,inside=(a,b)=>a.start<=b.start&&a.end>=b.end&&(a.start<b.start||a.end>b.end);
    const parent=containers.filter(x=>!same(x)&&inside(x,active)).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0],nested=units.filter(x=>!same(x)&&inside(active,x)),children=nested.filter(x=>!nested.some(y=>x!==y&&inside(y,x))).sort((a,b)=>a.start-b.start);
    return [...(parent?[{kind:'parent',name:parent.name,line:parent.start}]:[]),...children.map(x=>({kind:'child',name:x.name,line:x.start}))];
  }
  function declaredMembership(a,active){return !active?[]:(a?.tables||[]).flatMap(t=>t.entries.filter(e=>e.target===active.name).map(e=>({kind:'member',name:t.name,line:e.line,detail:'Declared function-pointer table entry · '+e.key})));}
  // Apple-language declarations: lexical witnesses, never inferred runtime dispatch.
  function appleDeclarations(masked,path){
    const swift=/\.swift$/i.test(path),objc=/\.(?:m|mm|h)$/i.test(path);
    if(!swift&&!objc)return [];
    const {code}=masked,n=code.length,out=[],stack=[],pairs=new Map(),opens=Array.from({length:n},()=>[]);
    for(let i=0;i<n;i++){
      if(/^\s*#/.test(code[i]))continue;
      for(let j=0;j<code[i].length;j++){const ch=code[i][j];if(ch==='{'){const p={line:i,col:j};stack.push(p);opens[i].push(p);}else if(ch==='}'&&stack.length)pairs.set(stack.pop(),i);}
    }
    const put=(kind,name,start,end,extra={})=>{if(name&&end>=start)out.push({kind,name,start,end,...extra});};
    const header=(i,stop)=>{let head='',parens=0;for(let j=i;j<Math.min(n,i+25);j++){
      const row=code[j];if(j>i&&stop.test(row.trim())&&parens===0)return null;
      const o=opens[j].find(x=>{const part=row.slice(0,x.col);return parens+(part.match(/\(/g)||[]).length-(part.match(/\)/g)||[]).length===0;});
      const part=o?row.slice(0,o.col):row;head+=' '+part.trim();
      if(/;/.test(part))return null;
      if(o)return pairs.has(o)?{head:head.trim(),end:pairs.get(o),bodyLine:j+1,bodyCol:o.col}:null;
      parens+=(part.match(/\(/g)||[]).length-(part.match(/\)/g)||[]).length;
    }return null;};
    if(swift){
      const mods=/^(?:(?:@[A-Za-z_]\w*(?:\([^)]*\))?|(?:public|private|fileprivate|internal|package|open|final|static|class(?=\s+(?:func|var|subscript)\b)|override|required|convenience|mutating|nonmutating|nonisolated|isolated|distributed|indirect|dynamic|optional|lazy|weak|unowned)(?:\(set\))?)\s+)*/;
      const decl=t=>t.trim().replace(mods,'');
      const stop=/^(?:@|(?:(?:public|private|fileprivate|internal|open|final|static|class|override|required|convenience|mutating|nonmutating)\s+)*(?:func|init|deinit|subscript|var|let|class|struct|enum|actor|protocol|extension)\b)/;
      for(let i=0;i<n;i++){
        const raw=code[i].trim();let t=decl(raw);
        let m=t.match(/^(class|struct|enum|actor|protocol|extension)\s+([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)/);
        if(m){const h=header(i,stop);if(h)put('type',m[2],i,h.end,{declaration:m[1]});continue;}
        m=t.match(/^func\s+([A-Za-z_]\w*)\s*(?:<|\()/)||t.match(/^(init|deinit|subscript)\b/);
        if(m){const h=header(i,stop);if(h)put('function',m[1],i,h.end,{bodyLine:h.bodyLine,bodyCol:h.bodyCol,declaration:'method'});else if(out.some(x=>x.kind==='type'&&x.declaration==='protocol'&&x.start<i&&x.end>=i))put('data',m[1],i,i,{declaration:'requirement'});continue;}
        m=t.match(/^(var|let)\s+([A-Za-z_]\w*)\b/);
        if(m&&!out.some(x=>x.kind==='function'&&x.start<i&&x.end>=i)){
          // Stored declarations are landmarks; only an explicit accessor body is a scope.
          const h=m[1]==='var'&&!/=/.test(t)&&/:/.test(t)?header(i,stop):null;
          if(h&&h.head.includes(':')&&!h.head.includes('='))put('function',m[2],i,h.end,{bodyLine:h.bodyLine,bodyCol:h.bodyCol,declaration:'property'});
          else put('data',m[2],i,i,{declaration:'property'});
        }
      }
    }else{
      let owner=null;
      for(let i=0;i<n;i++){
        const t=code[i].trim();
        const type=t.match(/^@(interface|implementation|protocol)\s+([A-Za-z_]\w*)/);
        if(type&&!t.includes(';')){
          owner=null;
          for(let j=i+1;j<n;j++){if(/^\s*@(?:interface|implementation|protocol)\b/.test(code[j])&&!code[j].includes(';'))break;if(/^\s*@end\b/.test(code[j])){owner={kind:'type',name:type[2],start:i,end:j,declaration:type[1]};out.push(owner);break;}}
          continue;
        }
        if(/^@end\b/.test(t)){owner=null;continue;}
        const prop=t.match(/^@property\b.*?\b([A-Za-z_]\w*)\s*;/);
        if(prop){put('data',prop[1],i,i,{declaration:'property'});continue;}
        const method=t.match(/^([+-])\s*\([^)]*\)\s*([A-Za-z_]\w*)/);
        if(method&&owner){
          const h=header(i,/^(?:@end|@property|[+-]\s*\()/);
          const signature=h?.head||t,labels=[...signature.matchAll(/\b([A-Za-z_]\w*)\s*:/g)].map(m=>m[1]+':');
          const name=labels.length?labels.join(''):method[2];
          if(h&&h.end<=owner.end)put('function',name,i,h.end,{bodyLine:h.bodyLine,bodyCol:h.bodyCol,declaration:method[1]==='+'?'class method':'instance method'});
          else if(t.includes(';'))put('data',name,i,i,{declaration:'method declaration'});
        }
      }
    }
    return out;
  }
  function sourceBlocks(masked,path,units=[],functions=null,containers=null){
 if(!masked)return [];
 const {lines,code}=masked,n=lines.length,py=/\.py$/i.test(path),swift=/\.swift$/i.test(path),c=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm)$/i.test(path);
 const spans=appleDeclarations(masked,path),special=Array(n).fill(''),add=(kind,start,end)=>{if(start>=0&&end>=start&&end<n&&!spans.some(x=>x.kind===kind&&x.start===start&&x.end===end))spans.push({kind,start,end});};
 // Comments and preprocessor runs are lexical evidence, not semantic roles.
 let comment=false,doc='',directive=false;
 for(let i=0;i<n;i++){
  const t=lines[i].trim(),m=code[i].trim();
  if(directive){special[i]='directive';directive=/\\\s*$/.test(t);continue;}
  if(comment){if(!m)special[i]='comment';if(t.includes('*/'))comment=false;continue;}
  if(doc){if(!m)special[i]='comment';if(t.includes(doc))doc='';continue;}
  if(!m&&/^\/\*/.test(t)&&!py){special[i]='comment';comment=!t.includes('*/');continue;}
  if(!m&&(py&&/^#/.test(t)||!py&&/^\/\//.test(t))){special[i]='comment';continue;}
  if(py&&!m&&/^(?:"""|''')/.test(t)){const q=t.slice(0,3);special[i]='comment';if(t.indexOf(q,3)<0)doc=q;continue;}
  if((c||swift)&&/^#\s*\w+/.test(m)){special[i]='directive';directive=/\\\s*$/.test(t);continue;}
  if(/^(?:import\b|from\s+\S+\s+import\b|using\s+namespace\b|(?:pub\s+)?use\s+[\w:{]|package\s+\w)/.test(m))special[i]='directive';
 }
 if(py){
  for(let i=0;i<n;i++){
   const m=code[i].match(/^(\s*)(?:async\s+)?(class|def)\s+[A-Za-z_]\w*/);if(!m)continue;
   const indent=m[1].replace(/\t/g,'    ').length;let header=i,balance=0,closed=false;
   for(;header<Math.min(n,i+40);header++){const t=code[header];balance+=(t.match(/[([{]/g)||[]).length-(t.match(/[)\]}]/g)||[]).length;if(balance===0&&/:\s*$/.test(t)){closed=true;break;}if(balance===0&&/:\s+\S/.test(t)&&!t.trim().endsWith(',')){closed=true;break;}}
   if(!closed)continue;let end=header;
   for(let j=header+1;j<n;j++){if(!code[j].trim())continue;const d=code[j].match(/^\s*/)[0].replace(/\t/g,'    ').length;if(d<=indent)break;end=j;}
   let start=i;while(start>0&&new RegExp('^\\s*@').test(code[start-1])&&code[start-1].match(/^\s*/)[0].replace(/\t/g,'    ').length===indent)start--;
   add(m[2]==='class'?'type':'function',start,end);
  }
 }else if(!swift){
  const stack=[],pairs=new Map(),opens=Array.from({length:n},()=>[]);const go=/\.go$/i.test(path),rust=/\.rs$/i.test(path);
  for(let i=0;i<n;i++){if(special[i]==='directive')continue;for(let j=0;j<code[i].length;j++){const ch=code[i][j];if(ch==='{'){const o={line:i,col:j};stack.push(o);opens[i].push(o);}else if(ch==='}'&&stack.length){const o=stack.pop();pairs.set(o,i);}}}
  const typeHead=/^(?:(?:export|default|abstract|pub(?:\([^)]*\))?|public|private|protected|static|final|sealed|open|unsafe|typedef|partial|internal)\s+)*(?:class|struct|interface|enum(?:\s+class)?|trait|union|record)\s+[A-Za-z_$][\w$]*/;
  function opening(i){
   let head='';
   for(let j=i;j<Math.min(n,i+20);j++){
    if(special[j])continue;
    const o=opens[j][0],part=o?code[j].slice(0,o.col):code[j];head+=' '+part.trim();
    if(/;/.test(part))return null;
    if(o)return pairs.has(o)?{end:pairs.get(o),head}:null;
   }return null;
  }
  for(let i=0;i<n;i++){
   const t=code[i].trim();if(!t||special[i]||spans.some(x=>x.name&&x.kind==='function'&&x.start<=i&&x.end>=i))continue;
   const type=typeHead.test(t)||/^type\s+\w+\s+(?:struct|interface)\b/.test(t)||/^impl(?:\s|<)/.test(t);
   const explicit=/^(?:(?:export|default|async|pub(?:\([^)]*\))?|unsafe|const|extern|static|public|private|protected|final|override|virtual|inline)\s+)*(?:fn|func|function)\s+(?:\([^)]*\)\s*)?[A-Za-z_$][\w$]*/.test(t);
   const cLike=(/^(?:(?:[\w:<>*&~]+\s+)+)?(?:[A-Za-z_]\w*::)*~?[A-Za-z_]\w*\s*\(/.test(t)||/\.mm$/i.test(path)&&/^[\w:<>]+(?:\s+[\w:<>]+)*\s*[*&]+\s*(?:[A-Za-z_]\w*::)*[A-Za-z_]\w*\s*\(/.test(t))&&! /^(?:if|else|for|while|switch|catch|return|throw|assert|sizeof|match|with|do|new)\b/.test(t);
   const arrow=/^(?:(?:export|default)\s+)*(?:const|let|var)\s+[\w$]+\s*=\s*(?:async\s+)?(?:\([^)]*\)|[\w$]+)\s*=>/.test(t);
   if(!type&&!explicit&&!arrow&&!cLike)continue;
   // Bare calls inside a body are not definitions: require a declaration-like header
   // and a closing parameter list before the body brace.
   const o=opening(i);if(!o)continue;
   if(type){if(!/\)\s*$/.test(o.head)&&!/=/.test(o.head))add('type',i,o.end);continue;}
   if(c&&/\(\s*\*\s*(?:(?:const|volatile)\s+)*[A-Za-z_]\w*\s*\[[^\]]*\]\s*\)/.test(o.head)&&/\)\s*=\s*$/.test(o.head)){add('data',i,o.end);continue;}
   if(c&&/\(\s*\*/.test(o.head)&&/\)\s*=\s*$/.test(o.head))continue;
   if(!arrow&&!/\)/.test(o.head))continue;
   if(!explicit&&!arrow){
    const h=o.head.trim();
    if(go||rust||spans.some(x=>x.kind==='function'&&x.start<i&&x.end>=i))continue;
    if(!c&&!spans.some(x=>x.kind==='type'&&x.start<i&&x.end>=i))continue;
    if(c&&!/^[\w:<>*&~]+\s+/.test(h)&&!h.includes('::')&&!spans.some(x=>x.kind==='type'&&x.start<i&&x.end>=i))continue;
    if(/^(?:return|throw|new)\b/.test(h)||/=>/.test(h)||/\b(?:if|for|while|switch)\s*\(/.test(h))continue;
    if(!/\)\s*(?:const|noexcept|override|final|volatile|mutable|requires\s+[\w:<>]+|&|\s)*$/.test(h)&&!/\)\s*:\s*[\w:<>[\], &*]+$/.test(h))continue;
    if(!c&&!/\b(?:public|private|protected|static|async|get|set)\b/.test(h)&&!/\)\s*:\s*[\w:<>[\], &*]+$/.test(h)&&!/^\w+\s*\(/.test(h))continue;
   }
   add('function',i,o.end);
  }
  // Reuse existing conservative C split-signature ranges as additional evidence.
  for(const u of units)if(!spans.some(x=>x.kind==='function'&&x.start<=u.start-1&&x.end>=u.end-1))add('function',u.start-1,u.end-1);
 }
 // Named aggregate initializers at file/type scope, never ordinary local assignments.
 // Only bracketed, multiline data with an explicit declaration or Python module binding.
 for(let i=0;i<n;i++){
  if(special[i]||spans.some(x=>x.kind==='function'&&x.start<=i&&x.end>=i))continue;
  const t=code[i],m=t.match(/^\s*(?:(?:static|const|constexpr|export|let|var|final|pub)\s+)+(?:[\w:<>*&]+\s+)*[\w$]+(?:\s*\[[^\]]*\])?\s*(?::[^=]+)?=\s*([\[{])/);
  const pm=py?t.match(/^([A-Za-z_]\w*)\s*(?::[^=]+)?=\s*([\[{])/):null;
  if(!m&&!pm)continue;
  const first=(m||pm)[pm?2:1],start=t.lastIndexOf(first,(m||pm)[0].length-1),close=first==='{'?'}':']';
  let depth=0,end=-1;
  outer:for(let j=i;j<n;j++){for(const ch of code[j].slice(j===i?start:0)){if(ch===first)depth++;else if(ch===close&&--depth===0){end=j;break outer;}}}
  if(end>i)add(/^\s*(?:export\s+)?type\s+[\w$]+\s*=/.test(t)?'type':'data',i,end);
 }
 if(functions)for(const span of spans.filter(x=>x.kind==='function')){
   if(span.name){functions.push({name:span.name,start:span.start+1,end:span.end+1,bodyLine:span.bodyLine,bodyCol:span.bodyCol,declaration:span.declaration});continue;}
   const head=code.slice(span.start,Math.min(span.end+1,span.start+12)).join(' ').split('{')[0];
   const explicit=head.match(/\b(?:def|fn|function)\s+([\w$]+)\s*[<(]/)||head.match(/\bfunc\s+(?:\([^)]*\)\s*)?([\w$]+)\s*\(/);
   const arrow=head.match(/\b(?:const|let|var)\s+([\w$]+)\s*=/);
   const regular=[...head.matchAll(/([\w$]+)\s*\(/g)].find(m=>! /^(?:if|for|while|switch|sizeof|decltype|alignas|__attribute__|noexcept)$/.test(m[1])&&!/^[A-Z][A-Z0-9_]{3,}$/.test(m[1]));
   const qualified=/\.mm$/i.test(path)?head.match(/\b\w+::(~?[A-Za-z_]\w*)\s*\(/):null;
   const name=(qualified||explicit||arrow||regular)?.[1];if(name)functions.push({name,start:span.start+1,end:span.end+1});
 }
 if(containers)for(const span of spans.filter(x=>x.kind==='type')){
   if(span.name){containers.push({name:span.name,start:span.start+1,end:span.end+1,declaration:span.declaration});continue;}
   const head=code.slice(span.start,Math.min(span.end+1,span.start+12)).join(' ').split('{')[0],m=head.match(/\b(?:class|struct|interface|enum(?:\s+class)?|trait|union|record)\s+([A-Za-z_$][\w$]*)/)||head.match(/\btype\s+([A-Za-z_$][\w$]*)\s+(?:struct|interface)\b/);
   if(m)containers.push({name:m[1],start:span.start+1,end:span.end+1});
 }
 // Outer ranges first, inner declarations override; comments and directives
 // remain distinct even inside a function. Preserve neighboring block boundaries.
 const owner=Array(n).fill(null);
 spans.sort((a,b)=>(b.end-b.start)-(a.end-a.start)||a.start-b.start);
 for(const span of spans)for(let i=span.start;i<=span.end;i++)owner[i]=span;
 let last=null,blocks=[];
 for(let i=0;i<n;i++){
  const kind=special[i]||owner[i]?.kind||'',identity=special[i]?kind:owner[i];
  if(kind&&last&&last.identity===identity&&last.end===i){last.end=i+1;continue;}
  if(kind){last={kind,start:i+1,end:i+1,identity};blocks.push(last);}else last=null;
 }
 return blocks.map(({identity,...b})=>b);
}
  function classifyFunctions(masked,functions){
 if(!masked)return [];
 const {code}=masked,roles=[];
 const rules={
 setup: {label:'Setup',name:/\b(?:init|initialize|setup|probe|constructor|open|create|configure|register|new)\b/,call:/\b(?:init|initialize|setup|configure|alloc|allocate|register|create|new|enable|attach)\b/},
 cleanup:{label:'Cleanup',name:/\b(?:destroy|deinit|cleanup|release|close|free|dispose|unregister|teardown|flush)\b/,call:/\b(?:free|release|destroy|close|unregister|cancel|dispose|dealloc|detach|purge|clear|flush)\b/},
 compute:{label:'Compute',name:/\b(?:compute|calculate|math|dot|mul|matmul|reduce|sum|softmax|soft max|gelu|silu|norm|fft|quantize|dequantize|transform|hash)\b/,call:/\b(?:sqrt|pow|exp|expf|log|logf|sin|cos|fma|mul|matmul|dot|sum|reduce|softmax|soft max|gelu|silu|add|sub|div|quantize|dequantize|norm|simd|avx|sve|fmul|vfmul|vmul|vadd|fmadd|madd)\b/},
 memory:{label:'Memory',name:/\b(?:alloc|allocate|allocator|kalloc|kfree|free|memcpy|memset|memory|buffer|page|mappages|uvmalloc|realloc|copy|copyin|copyout|memmove)\b/,call:/\b(?:malloc|calloc|realloc|kmalloc|kzalloc|kalloc|kfree|alloc|allocate|dealloc|memcpy|memset|memmove|mem|mmap|munmap|free|page|pte|map|unmap|reserve|resize|buffer|capacity|copy)\b/},
 parse:{label:'Parse',name:/\b(?:parse|parser|decode|tokenize|lex|lexer|scan|deserialize)\b/,call:/\b(?:parse|decode|token|lexer|lex|scan|strtol|strtoul|strcmp|strncmp|isdigit|isspace|consume|deserialize)\b/},
 validate:{label:'Validate',name:/\b(?:validate|check|verify|is|has|can|valid|assert|sanity)\b/,call:/\b(?:validate|check|verify|assert|valid|is|has|can|strcmp|strncmp)\b/},
 sync:{label:'Sync',name:/\b(?:lock|unlock|mutex|semaphore|barrier|wait|spin|atomic|signal|synchronize|sync|lock slow|unlock slow)\b/,call:/\b(?:lock|unlock|mutex|semaphore|barrier|wait|spin|atomic|signal|synchronize|sync|acquire|release|semacquire|semrelease|compare and swap|cas|fence)\b/},
 io:{label:'I/O',name:/\b(?:read|write|recv|receive|send|transmit|tx|rx|socket|connect|request|response|fetch|uart|packet|io|input|output)\b/,call:/\b(?:read|write|recv|receive|send|transmit|tx|rx|socket|connect|request|response|fetch|uart|packet|io|input|output|tty|serial|http)\b/},
 dispatch:{label:'Dispatch',name:/\b(?:dispatch|schedule|scheduler|enqueue|dequeue|register|notify|trigger|batch)\b/,call:/\b(?:dispatch|schedule|scheduler|enqueue|dequeue|queue|register|notify|trigger|submit|callback|work|wake|wakeup)\b/},
 recovery:{label:'Recovery',name:/\b(?:recover|retry|rollback|error|fail|abort|fallback|reset)\b/,call:/\b(?:recover|retry|rollback|abort|fallback|reset|retrying|backoff)\b/},
 };
 const norm=x=>x.replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_.$]+/g,' ').toLowerCase();
 const ignored=/^(?:if|for|while|switch|return|sizeof|alignof|typeof|catch|match|assert|static_assert|defined|print|println|printf|pr_err|pr_warn|pr_debug|BT_DBG|WARN_ON|unlikely|likely)$/;
 for(const u of functions){
   const lines=code.slice(u.start-1,u.end),name=norm(u.name),constructor=/^(?:__init__|constructor|kinit)$/.test(u.name),calls=new Map(),c={guard:0,loop:0,fieldWrite:0,assign:0,arith:0,index:0,early:0,return:0,lines:0};
   const hits=new Map(Object.keys(rules).map(k=>[k,new Set()]));
   for(let i=0;i<lines.length;i++){
     const l=lines[i];if(!l.trim()||/^\s*#/.test(l))continue;c.lines++;
     if(/\b(?:if|switch|match|elif|else if)\b/.test(l))c.guard++;
     if(/\b(?:for|while)\b/.test(l))c.loop++;
     if(/(?:->|\.)\w+(?:\s*\[[^\]]+\])?\s*(?:=(?!=)|[+\-*/|&^]=|\+\+|--)/.test(l))c.fieldWrite++;
     if(/(?:\w|\])\s*(?:=(?!=)|[+\-*/|&^]=)/.test(l))c.assign++;
     // Count operand/operator/operand, not pointer declarations or arrows.
     if(/(?:[\w)\]]|\d)\s*(?:[+/%]|\*|-(?!>)|<<|>>|\^)\s*(?:[\w(]|\d)/.test(l.replace(/->/g,'').replace(/^\s*(?:(?:const|unsigned|static|struct)\s+)*[\w:<>]+\s+\*+\s*\w+.*$/,'')))c.arith++;
     if(/\b\w+\s*\[[^\]]+\]|->\w+/.test(l))c.index++;
     if(/\breturn\b/.test(l)){c.return++;if(i<lines.length-2)c.early++;}
     // The declaration line is not a call; still count calls in one-line bodies.
     const scan=i===0?l.slice(l.includes('{')?l.indexOf('{')+1:l.length):l;
     for(const m of scan.matchAll(/\b([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\(/g)){
       const raw=m[1];if(ignored.test(raw)||raw===u.name)continue;
       if(!calls.has(raw))calls.set(raw,u.start+i);
       for(const [k,rule] of Object.entries(rules))if(rule.call.test(norm(raw)))hits.get(k).add(raw);
     }
   }
   const evidence=[],n=Math.max(1,c.lines),distinct=calls.size;
   function push(k,score,extra=[]){if(score<3.6)return;evidence.push({kind:k,score:Math.round(score*10)/10,witness:(k==='coordination'||k==='delegate'?[...calls.keys()]:[...hits.get(k)||[]]).slice(0,4).map(x=>[x,calls.get(x)]),signals:extra});}
   for(const [k,rule] of Object.entries(rules)){
     const named=rule.name.test(name)||(k==='setup'&&constructor)||(k==='memory'&&/^(?:kalloc|kfree|freerange)$/.test(u.name)),count=hits.get(k).size;
     let score=(named?1.6:0)+Math.min(3.5,count*1.35),extra=[];
     if(named)extra.push('name');
     if(k==='setup'){if(c.fieldWrite>=2||c.assign>=4){score+=1.4;extra.push('initializing writes');}if(named&&count>=1)score+=.8;if(constructor&&(c.fieldWrite>=1||distinct>=1)){score+=3;extra.push('constructor / initialization signature');}if(!named&&count<2)score=0;}
     if(k==='cleanup'){if(named&&count)score+=1.5;if(!named&&count<2)score=0;}
     if(k==='compute'){if(c.arith>=2){score+=Math.min(3,1+c.arith/n*5);extra.push(c.arith+' arithmetic lines');}if(c.loop&&c.arith)score+=.8;if(count>=2)score+=.5;if(!count&&c.arith<3)score=0;if(constructor)score*=.35;}
     if(k==='memory'){if(c.index>=2&&c.assign>=1){score+=.8;extra.push('indexed/pointer access');}if(named&&count){score+=1.8;if(/\b(?:kalloc|kfree|freerange|alloc|allocate|allocator|free|memcpy|memset|memmove|realloc)\b/.test(name))score+=1.1;}if(!count)score=0;}
     if(k==='parse'){if(c.guard>=2){score+=.8;extra.push('discrimination');}if(named&&count)score+=1.2;if(named&&c.guard>=3)score+=1.3;if(!named&&count<2)score=0;}
     if(k==='validate'){if(c.guard>=1&&c.return>=1){score+=1.5;extra.push('guard + return');}if(named&&c.guard>=2)score+=1.2;if(!named)score=0;}
     if(k==='sync'){if(named&&count)score+=1.5;if(count>=2)score+=.6;if(!count||!named&&count<2)score=0;}
     if(k==='io'){if(named&&count)score+=1.2;if(!count||!named&&count<2)score=0;}
     if(k==='dispatch'){if(named&&count)score+=1.3;if(!named&&count<2)score=0;}
     if(k==='recovery'){if(named&&count)score+=1.3;if(!count||!named&&count<2)score=0;}
     push(k,score,extra);
   }
   // Coordination is a residual structural description, not a synonym for many calls.
   if(distinct>=4&&(c.guard||c.fieldWrite)&&c.arith/n<.2&&!constructor)push('coordination',3.7+Math.min(1.6,distinct/8),[distinct+' distinct calls',c.guard+' guard lines']);
   if(!constructor&&distinct===1&&n<=8&&!c.loop&&c.guard===0&&c.fieldWrite===0&&c.arith===0)push('delegate',3.8,['one call, short body']);
   evidence.sort((a,b)=>b.score-a.score||a.kind.localeCompare(b.kind));
   if(evidence.length){const best=evidence[0],second=evidence[1];roles.push({...u,kind:best.kind,score:best.score,witness:best.witness,signals:best.signals,secondary:second&&second.score>=best.score-1&&second.kind!=='coordination'?second:null});}
 }
 return roles.sort((a,b)=>a.start-b.start);
}
  // Geometry, not the count of visible source lines, determines the reading locus.
  const SOURCE_FOCAL_FRACTION=1/3;
  function sourceFocalLine(layout,y){
    if(!layout.length)return null;
    let lo=0,hi=layout.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(layout[mid].y+layout[mid].h<=y)lo=mid+1;else hi=mid;}
    if(lo===layout.length)return layout.at(-1).b;
    const x=layout[lo];
    if(y<x.y){const p=layout[lo-1];return p&&y-(p.y+p.h)<x.y-y?p.b:x.a;}
    return Math.min(x.b,x.a+Math.max(0,Math.floor((y-x.y)/(x.h/Math.max(1,x.b-x.a+1)||1))));
  }
  function beaconScope(functions,visible,focal){
    if(!visible.length)return null;
    const overlap=f=>visible.reduce((n,[a,b])=>n+Math.max(0,Math.min(b,f.end)-Math.max(a,f.start)+1),0);
    const contains=f=>f.start<=focal&&f.end>=focal;
    return functions.filter(f=>overlap(f)>0).sort((a,b)=>Number(contains(b))-Number(contains(a))||((contains(a)&&contains(b))?(a.end-a.start)-(b.end-b.start):overlap(b)-overlap(a))||a.start-b.start)[0]||null;
  }
  function localBeaconIndex(masked,overview){
 if(!masked)return [];
 const {code,lines}=masked,n=lines.length,flags=contextFlags(masked),primary=new Set(overview.map(t=>t.raw)),windows=[],step=24;
 const stop=/^(?:[a-zA-Z]|\d+|u?int\d*_t|[us](?:8|16|32|64)|void|int|char|float|double|bool\d*|true|false|null|none|self|this|const|static|unsigned|signed|return|if|else|for|while|switch|case|break|continue|default|struct|enum|class|def|fn|func|function|import|from|include|define|endif|ifdef|ifndef|let|var|auto|public|private|protected|new|delete|sizeof|typedef|inline|extern|volatile|pass|in|is|not|and|or|as|try|except|catch|finally|throw|raise|yield|with|async|await|assert|std|torch|numpy|np|os|super|print|range|len|value|values|result|ret|tmp|temp|args|kwargs|idx|index|count|size|type|data|ptr|str|error|err|status|DEBUG|NULL|TRUE|FALSE)$/i;
 const terms=new Map(),byWindow=Array.from({length:Math.ceil(n/step)},()=>new Map());
 function add(raw,i,weight,kind='identifier',label=raw){
  if(primary.has(raw)||raw.length>85||kind==='identifier'&&(raw.length<3||stop.test(raw)))return;
  let t=terms.get(raw);if(!t){t={raw,label,kind,hits:[],windows:0};terms.set(raw,t);}
  if(t.hits.at(-1)!==i+1)t.hits.push(i+1);
  const w=byWindow[Math.floor(i/step)],prev=w.get(raw);if(!prev){w.set(raw,{weight,count:1,line:i+1});t.windows++;}else{prev.count++;if(weight>prev.weight){prev.weight=weight;prev.line=i+1;}}
 }
 for(let i=0;i<n;i++){
  if(flags[i]?.test)continue;const c=code[i],line=lines[i],base=flags[i]?.scaffold?.3:1;
  for(const m of c.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*/g)){
   const raw=m[0],parts=raw.split('.'),last=parts.at(-1),after=c.slice(m.index+raw.length),before=c.slice(0,m.index);
   const call=/^\s*\(/.test(after),decl=/(?:\bstruct|\bclass|\bdef|\bfn|\bfunc|\benum|\binterface)\s+$/.test(before),compound=/_|[a-z][A-Z]/.test(last),constant=/^[A-Z][A-Z0-9_]{4,}$/.test(last);
   const weight=base*(decl?4.5:call?4:constant?3.4:compound?2.8:1.1);
   add(parts.length>1&&call?parts.slice(-2).join('.'):last,i,weight);
  }
  // Short, explanatory comment headings are high-quality human-authored beacons.
  const h=line.trim().match(/^(?:\/\/|#|\*|\/\*)\s*([A-Za-z][^{};]{8,70}?)\s*(?:\*\/)?$/);
  if(h&&!c.trim()&&h[1].split(/\s+/).length>=3&&!/copyright|license|spdx|all rights|clang-format|^include\b|^define\b|^if\b|^endif\b|^pragma\b/i.test(h[1]))add(line.trim(),i,3.6,'comment');
 }
 // Store at most eight locally useful candidates per window, rather than a
 // complete identifier concordance. Exact witnesses in that window survive.
 for(let w=0;w<byWindow.length;w++){
  const ranked=[...byWindow[w]].map(([raw,x])=>{const t=terms.get(raw);return {raw,t,x,score:x.weight*(1+.13*Math.log1p(x.count))/(1+.16*Math.log1p(t.windows-1))};}).filter(x=>x.score>=1.5).sort((a,b)=>b.score-a.score||a.x.line-b.x.line||a.raw.localeCompare(b.raw)).slice(0,8);
  if(ranked.length)windows.push({start:w*step+1,end:Math.min(n,(w+1)*step),terms:ranked.map(({raw,t,x,score})=>({raw,label:t.label,kind:t.kind,line:x.line,occurrences:t.hits.filter(l=>l>=w*step+1&&l<=(w+1)*step),score:Math.round(score*100)/100}))});
 }
 const words=[],ids=new Map();
 return {words,windows:windows.map(w=>[w.start,w.end,w.terms.map(t=>{let id=ids.get(t.raw);if(id===undefined){id=words.length;ids.set(t.raw,id);words.push([t.raw,t.kind]);}return [id,t.line,t.score,t.occurrences];})])};
}
  function localBeacons(windows,visible,limit=12){
 if(!visible.length)return [];
 const near=Math.max(4,Math.ceil(visible.reduce((n,[a,b])=>n+b-a+1,0)/3)),found=new Map();
 const compact=!Array.isArray(windows),rows=compact?(windows?.windows||[]):windows;
 for(const w of rows){
  const start=compact?w[0]:w.start,end=compact?w[1]:w.end;
  if(!visible.some(([a,b])=>a-near<=end&&b+near>=start))continue;
  const terms=compact?w[2].map(([id,line,score,occurrences])=>{const [raw,kind]=windows.words[id];return {raw,label:raw,kind,line,score,occurrences};}):w.terms;
  for(const t of terms){const hits=t.occurrences||[t.line],active=hits.some(l=>visible.some(([a,b])=>l>=a&&l<=b)),nearby=active||hits.some(l=>visible.some(([a,b])=>l>=a-near&&l<=b+near));if(!nearby)continue;
   const score=t.score+(active?4:0),old=found.get(t.raw);if(!old||score>old.rank)found.set(t.raw,{...t,line:hits.find(l=>visible.some(([a,b])=>l>=a&&l<=b))||t.line,active,rank:score});
  }
 }
 return [...found.values()].sort((a,b)=>b.rank-a.rank||a.line-b.line).slice(0,limit).sort((a,b)=>a.line-b.line||a.raw.localeCompare(b.raw));
}
  function callReferences(masked,path,functions,cueMap=null){
 if(!masked)return;
 const code=masked.code,py=/\.py$/i.test(path),skip=/^(?:if|else|while|for|switch|match|return|sizeof|alignof|typeof|decltype|catch|assert|static_assert|defined|__attribute__|noexcept|with|raise|print)$/;
 const units=functions.slice().sort((a,b)=>a.start-b.start||b.end-a.end),owners=Array(code.length).fill(null);
 for(const u of units){u.refs=[];for(let i=u.start-1;i<u.end;i++)owners[i]=u;}
 for(const u of units){
  let header=false,paren=0,seen=false;const refs=new Map(),cues=cueMap?new Map():null;
   function cue(kind,raw,line,write=false){
     if(!cues||raw.length>100)return;
     const key=kind+'|'+raw;let x=cues.get(key);if(!x){x={kind,raw,hits:[],writes:[]};cues.set(key,x);}
     if(x.hits.at(-1)!==line)x.hits.push(line);
     if(write&&x.writes.at(-1)!==line)x.writes.push(line);
   }
  for(let i=u.start-1;i<u.end;i++){
   if(owners[i]!==u)continue;
   let t=code[i];if(/^\s*#/.test(t))continue;
   if(!header&&u.bodyLine){if(i+1<u.bodyLine)continue;header=true;t=t.slice(u.bodyCol+1);}
   if(!header){
    // Ignore decorators, multiline signatures, and parameter defaults.
    if(py&&/^\s*@/.test(t))continue;
    let cut=-1;
    for(let j=0;j<t.length;j++){
     const ch=t[j];if(ch==='('){paren++;seen=true;}else if(ch===')')paren=Math.max(0,paren-1);
     else if(seen&&paren===0&&(py?ch===':':ch==='{')){cut=j;break;}
    }
    if(cut<0)continue;header=true;t=t.slice(cut+1);
   }
   for(const m of t.matchAll(/\b([A-Za-z_$][\w$]*(?:\s*(?:\.|->|::)\s*[A-Za-z_$][\w$]*)*)\s*\(/g)){
    const raw=m[1].replace(/\s+/g,''),name=raw.split(/\.|->|::/).at(-1);
    if(skip.test(name))continue;
    cue('call',raw,i+1);
    if(/^[A-Z][A-Z0-9_]{3,}$/.test(name))continue;
    if(!refs.has(raw))refs.set(raw,[raw,i+1]);
   }
   if(/\.(?:m|mm|h)$/i.test(path)){
    // Direct bracket-message witnesses (same-line only); no receiver type inference.
    for(const m of t.matchAll(/\[\s*(?:[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|\])\s+([A-Za-z_]\w*)\s*([^\[\]]*)\]/g)){
     const labels=[...((m[1]+m[2]).matchAll(/\b([A-Za-z_]\w*)\s*:/g))].map(x=>x[1]+':');
     const name=labels.length?labels.join(''):m[1];
     if(!labels.length&&m[2].trim())continue;
     cue('call',name,i+1);if(!refs.has(name))refs.set(name,[name,i+1]);
    }
   }
   if(cues){
    // Qualified member syntax is access evidence, not resolved object identity.
    for(const m of t.matchAll(/\b[A-Za-z_$][\w$]*(?:\s*(?:->|\.)\s*[A-Za-z_$][\w$]*)+/g)){
     const tail=t.slice(m.index+m[0].length),before=t.slice(0,m.index);
     if(/^\s*\(/.test(tail))continue;
     const write=/^\s*(?:\[[^\]\n]*\]\s*)*(?:=(?!=|>)|(?:<<|>>|[+\-*/%&|^])=|\+\+|--)/.test(tail)||/(?:\+\+|--)\s*$/.test(before);
     cue('field',m[0].replace(/\s+/g,''),i+1,write);
    }
    for(const m of t.matchAll(/\bcase\s+([A-Za-z_$][\w$]*(?:(?:::|\.)[A-Za-z_$][\w$]*)*)\s*:/g))cue('case',m[1],i+1);
    const loop=t.match(/^\s*(?:for|while)\b[^{}:\n]*/);if(loop)cue('loop',loop[0].trim().slice(0,70),i+1);
   }
  }u.refs=[...refs.values()];if(cues)cueMap.set(u.start,[...cues.values()]);
 }
}
  // Source witnesses rather than inferred runtime edges.
  function structuralAssociations(masked,path,functions){
    const fields=[],tables=[],dispatch=[],bindings=[],guards=[];
    if(!masked)return {fields,tables,dispatch,bindings,guards};
    const code=masked.code,c=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh)$/i.test(path),py=/\.py$/i.test(path);
    const owners=Array(code.length).fill(null),names=new Set(functions.map(u=>u.name));
    for(const u of [...functions].sort((a,b)=>(b.end-b.start)-(a.end-a.start)))for(let i=u.start-1;i<u.end;i++)owners[i]=u;
    const member=/\b[A-Za-z_$][\w$]*(?:\s*(?:->|\.)\s*[A-Za-z_$][\w$]*)+/g,norm=x=>x.replace(/\s+/g,'');
    function closeAt(t,start,open,close){let d=0;for(let k=start;k<t.length;k++){if(t[k]===open)d++;else if(t[k]===close&&!--d)return k;}return -1;}
    // Pair braces once. A guard region is only claimed for an explicit multiline body.
    const braces=new Map(),stack=[];
    for(let i=0;i<code.length;i++){if(/^\s*#/.test(code[i]))continue;for(let j=0;j<code[i].length;j++){const ch=code[i][j];if(ch==='{')stack.push([i,j]);else if(ch==='}'&&stack.length){const [row,col]=stack.pop();braces.set(row+':'+col,i);}}}
    function guardBody(row,end,owner){
      let i=row,tail=code[i].slice(end+1),col=-1;
      if(!tail.trim()){do{i++;}while(i<owner.end&&!code[i].trim());if(i>=owner.end)return null;tail=code[i];}
      if(!/^\s*\{\s*$/.test(tail))return null;
      col=i===row?end+1+tail.indexOf('{'):tail.indexOf('{');
      const close=braces.get(i+':'+col);
      return close!=null&&close>i+1&&close<owner.end?[i+2,close]:null;
    }
    for(const u of functions){
      const body=code.slice(u.start-1,u.end).join('\n'),a=body.indexOf('{'),b=body.lastIndexOf('}');
      if(!py&&a>=0&&b>a&&!/^\s*#/m.test(body)){
        const t=body.slice(a+1,b).trim(),m=t.match(/^return\s+(-?(?:0[xX][0-9a-fA-F]+|[0-9]+)(?:[uUlL]+)?|true|false|null|nullptr|[A-Z][A-Z0-9_]*)\s*;?$/);
        if(!t&&c)u.effect='empty body';else if(m)u.effect='return '+m[1];
      }
    }
    for(let i=0;i<code.length;i++){
      const t=code[i],u=owners[i],line=i+1;if(/^\s*#/.test(t))continue;
      if(c&&!u&&/\(\s*\*/.test(t)){
        const head=code.slice(i,Math.min(i+8,code.length)).join('\n'),m=head.match(/^\s*[\w\s:*&]+\(\s*\*\s*(?:(?:const|volatile)\s+)*([A-Za-z_]\w*)\s*\[[^\]]*\]\s*\)\s*\([^{};]*\)\s*=\s*\{/);
        if(m){
          const bodyStart=i+head.slice(0,m[0].length).split('\n').length-1,entries=[];let depth=0,end=bodyStart;
          for(let j=bodyStart;j<Math.min(code.length,bodyStart+500);j++){
            const row=code[j],part=j===bodyStart?row.slice(row.indexOf('{')+1):row;
            const item=part.trim().match(/^(?:\[\s*([A-Za-z_]\w*|\d+)\s*\]\s*=\s*)?&?([A-Za-z_]\w*)\s*,?\s*(?:\}\s*;?)?$/);
            if(item&&!/^(?:NULL|nullptr|TRUE|FALSE)$/.test(item[2]))entries.push({key:item[1]??'entry',target:item[2],line:j+1});
            depth+=(row.match(/\{/g)||[]).length-(row.match(/\}/g)||[]).length;end=j;if(depth<=0)break;
          }
          if(entries.length)tables.push({name:m[1],line,end:end+1,entries});
        }
      }
      if(!u)continue;
      for(const m of t.matchAll(member)){
        const raw=norm(m[0]),tail=t.slice(m.index+m[0].length),before=t.slice(0,m.index);
        if(/^\s*\(/.test(tail)){fields.push([raw,line,'invoke',u.name,null]);continue;}
        const assign=tail.match(/^\s*(?:\[[^\]\n]*\]\s*)*(=(?!=|>)|(?:<<|>>|[+\-*/%&|^])=|\+\+|--)/),write=!!assign||/(?:\+\+|--)\s*$/.test(before);
        const value=assign?.[1]==='='?tail.slice(assign[0].length).match(/^\s*&?([A-Za-z_$][\w$]*|-?\d+)\s*(?:;|,|$)/)?.[1]:null;
        fields.push([raw,line,write?'write':'read',u.name,value||null]);
        if(write&&value&&names.has(value))bindings.push({raw,target:value,line,owner:u.name});
      }
      for(const m of t.matchAll(/\b([A-Za-z_$][\w$]*(?:\s*(?:->|\.)\s*[A-Za-z_$][\w$]*)*)\s*\[/g)){
        const start=m.index+m[0].lastIndexOf('['),end=closeAt(t,start,'[',']');
        if(end>=0&&/^\s*\(/.test(t.slice(end+1)))dispatch.push({table:norm(m[1]),selector:norm(t.slice(start+1,end)),line,owner:u.name});
      }
      for(const m of t.matchAll(/\b(?:if|switch|while)\s*\(/g)){
        const start=m.index+m[0].lastIndexOf('('),end=closeAt(t,start,'(',')');
        if(end>=0){const condition=t.slice(start+1,end).trim();if(condition)guards.push({line,owner:u.name,condition,body:guardBody(i,end,u)});}
      }
    }
    return {fields,tables,dispatch,bindings,guards};
  }
  function associationNeighbors(index,path,cue,sourceCues=[]){
    const out=[],seen=new Set(),add=(p,line,label,kind,term,detail)=>{const k=p+'|'+line+'|'+kind+'|'+label;if(seen.has(k))return;seen.add(k);out.push({path:p,line,label,kind,term,detail});};
    const name=cue.raw.split(/\.|->|::/).at(-1);
    if(cue.kind==='guard'){
      const a=index.get(path)?.associations,g=a?.guards.find(x=>x.line===cue.line&&x.condition===cue.raw);
      if(g){
        for(const c of sourceCues){
          if(c.kind==='call'&&c.hits.includes(g.line))add(path,g.line,symbolText('condition',c.raw+'()'),'predicate',c.raw,'Call on guard line; possible predicate');
          if(!g.body)continue;
          const hits=(c.kind==='field'?c.writes:c.kind==='call'||c.kind==='dispatch'?c.hits:[]).filter(l=>l>=g.body[0]&&l<=g.body[1]);
          if(hits.length)add(path,hits[0],(c.kind==='field'?'← ':c.kind==='dispatch'?'↪ ':'→ ')+c.raw+(c.kind==='call'?'()':''),'effect',c.raw,'Inside explicit guard body; further conditions may apply');
        }
      }
      return out.sort((a,b)=>a.line-b.line);
    }
    for(const [p,ix] of index){
      const a=ix.associations;
      if(cue.kind==='call'){
        for(const u of ix.functions||[])if(u.name===name)add(p,u.start,u.name+(u.effect?' · '+u.effect:''),'definition',u.name,'Detected definition; name match, not type resolution');
        if(a)for(const b of a.bindings)if(b.target===name)add(p,b.line,b.raw+' ← '+b.target,'binding',b.raw,'Assignment of locally defined function');
        if(a)for(const table of a.tables)for(const e of table.entries)if(e.target===name)add(p,e.line,symbolText('member',table.name+' ['+e.key+']'),'binding',e.target,'Function-pointer table entry');
      }
      if(!a)continue;
      if(cue.kind==='field'){
        const groups=new Map();
        for(const [raw,line,mode,owner,value] of a.fields)if(raw===cue.raw){
          const k=mode+'|'+owner+'|'+(value||'');if(!groups.has(k))groups.set(k,[line,mode,owner,value]);
        }
        for(const [line,mode,owner,value] of groups.values())add(p,line,(mode==='write'?'← ':mode==='invoke'?'↪ ':'→ ')+owner+(value?' · '+value:''),mode,cue.raw,'Exact member spelling, not resolved object identity');
        for(const d of a.dispatch)if(d.selector===cue.raw){
          add(p,d.line,'→ '+d.table,'dispatch',d.table,'Member selects indirect invocation');
          for(const table of a.tables.filter(x=>x.name===d.table))for(const e of table.entries)add(p,e.line,e.key+' → '+e.target,'binding',e.target,'Declared candidate dispatch target');
        }
        for(const b of a.bindings)if(b.raw===cue.raw)add(p,b.line,'← '+b.target,'binding',b.raw,'Assigned locally defined function');
      }
      if(cue.kind==='dispatch'&&p===path){
        for(const table of a.tables.filter(x=>x.name===cue.raw))for(const e of table.entries)add(p,e.line,e.key+' → '+e.target,'binding',e.target,'Function-pointer table entry');
        for(const d of a.dispatch)if(d.table===cue.raw)add(p,d.line,'→ '+d.owner,'dispatch',d.table,'Indirect invocation');
      }
    }
    const rank={definition:0,dispatch:1,binding:2,write:3,invoke:4,read:5};
    return out.sort((a,b)=>Number(a.path!==path)-Number(b.path!==path)||(rank[a.kind]??9)-(rank[b.kind]??9)||a.line-b.line||a.path.localeCompare(b.path));
  }
  // Scope-level navigation directions. Every destination carries a source witness;
  // no inferred curiosity score, semantic identity, runtime edge or new request.
  function scopeDirections(index,map,path,u,cues,sourceLines=[]){
    const ix=index.get(path),a=ix?.associations;if(!u||!ix)return [];
    const out=[],within=l=>l>=u.start&&l<=u.end;
    const make=(family,label,raw,destinations,line=u.start)=>{
      if(destinations.length)out.push({kind:'direction',family,raw,label,line,active:true,destinations});
    };
    const dest=(p,line,label,kind,term,detail)=>({path:p,line,label,kind,term,detail});
    const effects=[],seen=new Set();
    // Exact unqualified call spelling only. Prefer same-file definition if unique;
    // a cross-file name match remains a candidate, even if unique in our index.
    for(const c of cues||[]){
      if(c.kind!=='call'||!callableName(c.raw)||seen.has(c.raw))continue;seen.add(c.raw);
      const defs=map.defs.get(c.raw)||[],local=defs.filter(d=>d.path===path),pick=local.length===1?local[0]:!local.length&&defs.length===1?defs[0]:null;
      if(pick?.effect)effects.push(dest(pick.path,pick.start,c.raw+' · '+(pick.path===path?'':'? ')+pick.effect,'definition',c.raw,'Name-matched definition; observed body, not a proof of runtime behavior'));
    }
    make('effect',effects.length===1?effects[0].label:'↓ '+effects.length+' short bodies','Known callee bodies',effects);
    const alternatives=[];
    if(a){
      // Outgoing dispatch or membership in a declared function-pointer table.
      const called=new Set(a.dispatch.filter(d=>within(d.line)).map(d=>d.table));
      for(const table of a.tables){
        const member=table.entries.some(e=>e.target===u.name);
        if(!called.has(table.name)&&!member)continue;
        for(const e of table.entries){
          if(member&&e.target===u.name&&!called.has(table.name))continue;
          alternatives.push(dest(path,e.line,table.name+' · '+e.key+' → '+e.target,'binding',e.target,'Declared table entry, not proof of runtime selection'));
        }
      }
      make('alternative',symbolText('connection',alternatives.length+' table targets'),'Declared dispatch alternatives',alternatives);
      // Shared spelling inside the SAME file, with at least one write and
      // distinct enclosing functions. No claim about aliasing or actual identity.
      const touched=new Set(a.fields.filter(x=>within(x[1])&&x[2]!=='invoke').map(x=>x[0]));
      const fields=new Map();
      for(const x of a.fields){if(!touched.has(x[0]))continue;let list=fields.get(x[0]);if(!list)fields.set(x[0],list=[]);list.push(x);}
      const shared=[];
      for(const [raw,list] of fields){
        const others=list.filter(x=>!within(x[1]));
        if(!others.length||!list.some(x=>x[2]==='write'))continue;
        const grouped=new Map();
        for(const x of others){const k=x[3]+'|'+x[2];if(!grouped.has(k))grouped.set(k,x);}
        const currentWrites=list.some(x=>within(x[1])&&x[2]==='write');
        const selector=a.dispatch.some(d=>d.selector===raw);
        shared.push({raw,grouped,currentWrites,selector,line:list.find(x=>within(x[1]))[1]});
      }
      // Prefer explicit dispatch selectors, then the current function's writes.
      // Deterministic ordering is for visibility, not an estimate of curiosity.
      shared.sort((a,b)=>Number(b.selector)-Number(a.selector)||Number(b.currentWrites)-Number(a.currentWrites)||a.line-b.line);
      if(shared.length){
        const lead=shared[0],ds=[...lead.grouped.values()].map(x=>dest(path,x[1],(x[2]==='write'?'← ':x[2]==='invoke'?'↪ ':'→ ')+x[3]+(x[4]?' · '+x[4]:''),x[2],lead.raw,'Exact member spelling in another detected function; identity not resolved'));
        for(const d of a.dispatch.filter(d=>d.selector===lead.raw))ds.unshift(dest(path,d.line,'↪ '+d.table,'dispatch',d.table,'Member spelling used as dispatch selector'));
        make('state',symbolText('connection',lead.raw+' · '+lead.grouped.size),lead.raw,ds,lead.line);
      }
    }
    const callers=[],used=new Set();
    for(const hit of map.uses.get(u.name)||[]){
      const n=hit.node;if(n.path===path&&n.start===u.start)continue;
      const k=n.path+'|'+n.start;if(used.has(k))continue;used.add(k);
      callers.push(dest(n.path,hit.line,'↑ '+n.name+(n.path===path?'':' · '+n.path.split('/').pop()),'caller',hit.raw,'Call-name occurrence; not a resolved call graph'));
    }
    callers.sort((a,b)=>Number(a.path!==path)-Number(b.path!==path)||a.path.localeCompare(b.path)||a.line-b.line);
    make('caller','↑ '+callers.length+' callers?','Candidate callers',callers);
    // Only explicit markers in standalone comment syntax, including a directly
    // preceding comment. Display author evidence verbatim, not a derived story.
    const notes=[];
    for(let i=Math.max(0,u.start-3);i<Math.min(sourceLines.length,u.end);i++){
      const raw=sourceLines[i].trim(),m=raw.match(/^(?:\/\/|\/\*+)\s*(.*)$/);
      if(!m||!/^(?:TODO\b|FIXME\b|XXX\b|HACK\b|NOTE\b|Stubbed\b|Workaround\b|Unused\b|Leftover\b)/i.test(m[1]))continue;
      const label=m[1].replace(/\s*\*\/$/,'').trim();if(label)notes.push(dest(path,i+1,label.slice(0,110),'note',label,'Explicit source comment'));
    }
    make('note','✎ '+(notes.length===1?notes[0].label.slice(0,45):notes.length+' source notes'),'Source notes',notes,notes[0]?.line||u.start);
    return out;
  }
  function structuralCueMap(text,path,functions){
   const result=new Map();if(functions.length)callReferences(maskedSource(text,path),path,functions.map(u=>({...u})),result);return result;
  }
  // Recover the original predicate (including literals), independently of the
  // lossy lexical mask used by the existing C-family association index.
  function conditionSource(lines,line,ordinal=0,source=lines.join('\n'),offset=null){
    if(offset===null){offset=0;for(let i=0;i<line-1;i++)offset+=lines[i].length+1;}
    const firstEnd=offset+(lines[line-1]?.length||0);
    const re=/(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|[A-Za-z_$][\w$]*|[^\s]/g;
    re.lastIndex=offset;let previous=null,depth=0,start=-1,m;
    while((m=re.exec(source))){
      const token=m[0];if(/^\/[/*]/.test(token))continue;
      if(start<0){
        if(previous&&previous.index<firstEnd&&/^(?:if|switch|while)$/.test(previous[0])&&token==='('){
          if(ordinal--===0){start=re.lastIndex;depth=1;continue;}
        }
        if(m.index>=firstEnd)break;previous=m;continue;
      }
      if(token==='(')depth++;else if(token===')'&&--depth===0){
        const condition=source.slice(start,m.index).trim(),endLine=line+(source.slice(offset,m.index).match(/\n/g)||[]).length;
        const e=source.indexOf('\n',re.lastIndex),following=source.slice(re.lastIndex,e<0?source.length:e).trim();
        return {condition,endLine,following:following&&following!=='{'?following:''};
      }
    }
    return null;
  }
  function appendPredicate(local,condition,following=''){
    const p=el('div',undefined,'predicate-detail');p.append(el('div','◇ Condition','predicate-caption'),el('code',condition,'predicate-code'));
    if(following){p.append(el('div','Following source','predicate-caption'),el('code',following,'predicate-code'));}
    local.append(p);
  }

  function visibleStructuralCues(cues,visible,limit=12){
   if(!visible.length)return [];
   const near=Math.max(4,Math.ceil(visible.reduce((n,[a,b])=>n+b-a+1,0)/3)),inView=l=>visible.some(([a,b])=>l>=a&&l<=b),nearView=l=>visible.some(([a,b])=>l>=a-near&&l<=b+near),out=[];
   for(const x of cues||[]){
    const live=x.hits.filter(inView),nearby=live.length?live:x.hits.filter(nearView);if(!nearby.length)continue;
    const write=nearby.find(l=>x.writes.includes(l)),line=write||nearby[0],active=!!live.length;
    const symbol=x.kind==='call'?'outgoing':x.kind==='case'||x.kind==='guard'?'condition':x.kind==='dispatch'?'connection':x.kind==='loop'?'loop':write?'write':'';const label=symbolText(symbol,x.kind==='call'?x.raw+'()':x.kind==='case'?'case '+x.raw:x.kind==='guard'?(x.fullCondition||x.raw):x.raw);
    out.push({...x,line,active,label,symbol,rank:(active?10:0)+(write?3:x.kind==='guard'||x.kind==='dispatch'||x.kind==='loop'?3:x.kind==='case'?2:x.kind==='call'?1:0)});
   }
   return out.sort((a,b)=>b.rank-a.rank||a.line-b.line||a.raw.localeCompare(b.raw)).slice(0,limit).sort((a,b)=>a.line-b.line||a.raw.localeCompare(b.raw));
  }
  function referenceMap(index){
 const defs=new Map(),uses=new Map();let files=0;
 const add=(map,key,v)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(v);};
 for(const [path,ix] of index){
  if(!ix.functions?.every(u=>Array.isArray(u.refs))||!ix.functions.length)continue;files++;
  for(const u of ix.functions){if(!callableName(u.name)&&! /^(?:[A-Za-z_]\w*:)+$/.test(u.name))continue;const node={path,name:u.name,start:u.start,end:u.end,refs:u.refs,effect:u.effect};add(defs,u.name,node);
   for(const [raw,line] of u.refs){const name=raw.split(/\.|->|::/).at(-1);add(uses,name,{node,raw,line});}
  }
 }return {defs,uses,files};
}
  function functionNeighbors(map,path,u){
 const upstream=[],downstream=[],seen=new Set(),same=n=>n.path===path&&n.start===u.start;
 const add=(out,node,raw,line,ambiguity)=>{const k=(out===upstream?'up':'down')+'|'+node.path+'|'+node.start;if(seen.has(k))return;seen.add(k);out.push({...node,raw,line,ambiguity});};
 const ambiguous=(map.defs.get(u.name)||[]).length>1;
 for(const hit of map.uses.get(u.name)||[]){if(!same(hit.node))add(upstream,hit.node,hit.raw,hit.line,ambiguous||hit.raw!==u.name);}
 for(const [raw,line] of u.refs||[]){const name=raw.split(/\.|->|::/).at(-1),ds=map.defs.get(name)||[];for(const node of ds)if(!same(node))add(downstream,node,raw,line,ds.length>1||raw!==name);}
 const sort=(a,b)=>Number(a.ambiguity)-Number(b.ambiguity)||Number(a.path!==path)-Number(b.path!==path)||a.path.localeCompare(b.path)||a.start-b.start;
 return {upstream:upstream.sort(sort),downstream:downstream.sort(sort)};
}

  // Small domain adapters: source witnesses, not elaboration or build evaluation.

  // RTL source witnesses: no elaboration, macro evaluation, or inferred port direction.
  function rtlIndex(path,text){
    const vhdl=/\.vhdl?$/i.test(path),lines=text.split('\n'),scopes=[],blocks=[],defs=[],refs=[],cues=[],ports=[],bindings=[],signals=[],includes=[];
    const norm=n=>vhdl?n.toLowerCase():n,unitKey=n=>(vhdl?'vhdl:':'rtl:')+norm(n);
    const clean=(vhdl?text.replace(/"(?:[^"]|"")*"|'[^'\n]'|--[^\n]*/g,m=>m.replace(/[^\n]/g,' ')):text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"/g,m=>m.replace(/[^\n]/g,' '))).split('\n');
    if(!vhdl){let continuation=false;for(let i=0;i<clean.length;i++){const directive=continuation||/^\s*\x60(?:define|undef|ifdef|ifndef|elsif|else|endif|include|timescale|default_nettype|resetall|celldefine|endcelldefine|pragma|line)\b/.test(clean[i]);continuation=directive&&/\\\s*$/.test(clean[i]);if(directive)clean[i]=' '.repeat(clean[i].length);else clean[i]=clean[i].replace(/\x60[A-Za-z_]\w*/g,m=>'0'+' '.repeat(m.length-1));}}
    const source=clean.join('\n'),original=lines.join('\n'),tokens=[];let line=1,at=0;
    const tokenRe=vhdl?/[A-Za-z_]\w*|<=|:=|=>|\/=|>=|\d+|[^\s]/g:/\d*'[sS]?[bBoOdDhH][0-9a-fA-F_xXzZ?]+|'[01xXzZ]|[A-Za-z_$][\w$]*|<=|>=|==|!=|&&|\|\||\d+|[^\s]/g;
    for(const m of source.matchAll(tokenRe)){for(let j=at;j<m.index;j++)if(source[j]==='\n')line++;at=m.index+m[0].length;tokens.push({v:m[0],n:norm(m[0]),line,offset:m.index});}
    const id=t=>!!t&&/^[A-Za-z_$][\w$]*$/.test(t.v),n=i=>tokens[i]?.n||'',ln=i=>tokens[i]?.line||1;
    const pairs=new Map(),stack=[];for(let i=0;i<tokens.length;i++){if(['(','[','{'].includes(n(i)))stack.push(i);else if([')',']','}'].includes(n(i))&&stack.length){const j=stack.pop();if('([{'.indexOf(n(j))===')]}'.indexOf(n(i)))pairs.set(j,i);}}
    const split=(a,b,separator)=>{const out=[];let start=a;for(let i=a;i<b;i++){if(pairs.has(i)){i=pairs.get(i);continue;}if(n(i)===separator){out.push([start,i]);start=i+1;}}out.push([start,b]);return out;};
    const semi=(i,limit=tokens.length)=>{for(;i<limit;i++){if(pairs.has(i)){i=pairs.get(i);continue;}if(n(i)===';')return i;}return limit;};
    const addScope=(name,label,start,end,kind,key='',extra={})=>{const x={name,label,start,end,kind,key,...extra};scopes.push(x);blocks.push({kind,start,end});return x;};
    const cue=(label,line,key='',owner='',extra={})=>cues.push({label,line,key,owner,...extra});
    const units=[];
    if(vhdl){
      for(let i=0;i<tokens.length;i++){
        const k=n(i);if(k==='entity'&&id(tokens[i+1])&&n(i+2)==='is'&&n(i-1)!=='end')units.push({kind:'entity',name:tokens[i+1].v,entity:tokens[i+1].v,i});
        if(k==='architecture'&&id(tokens[i+1])&&n(i+2)==='of'&&id(tokens[i+3])&&n(i+4)==='is')units.push({kind:'architecture',name:tokens[i+1].v,entity:tokens[i+3].v,i});
        if(k==='package'&&id(tokens[i+1])&&n(i+2)==='is')units.push({kind:'package',name:tokens[i+1].v,entity:tokens[i+1].v,i});
      }
    }else{
      for(let i=0;i<tokens.length;i++)if(['module','interface','package'].includes(n(i))){const j=['automatic','static'].includes(n(i+1))?i+2:i+1;if(id(tokens[j]))units.push({kind:n(i),name:tokens[j].v,entity:tokens[j].v,i});}
    }
    if(!units.length)units.push({kind:'fragment',name:path.split('/').at(-1),entity:'',i:0});
    const keyword=new Set((vhdl?'signal variable constant shared in out inout buffer linkage std_logic std_ulogic std_logic_vector std_ulogic_vector integer natural positive boolean signed unsigned bit bit_vector real time string range downto to array record access file subtype type is of begin end port generic map entity architecture component process all others open work rising_edge falling_edge if then elsif else case when loop for generate not and or xor xnor nand nor mod rem abs true false function procedure return': 'input output inout wire reg logic bit tri tri0 tri1 integer int shortint longint byte time real realtime signed unsigned supply0 supply1 wand wor trireg parameter localparam genvar automatic static var assign always always_ff always_comb always_latch initial begin end if else case casex casez endcase for while repeat generate endgenerate function task module interface package posedge negedge or and not return typedef struct enum packed const assert cover property sequence').split(' '));
    for(let ui=0;ui<units.length;ui++){
      const u=units[ui],limit=units[ui+1]?.i??tokens.length;let stop=limit-1;
      for(let i=u.i+1;i<limit;i++){
        if(!vhdl&&n(i)==='end'+u.kind){stop=i;break;}
        if(vhdl&&n(i)==='end'&&(n(i+1)===u.kind||n(i+1)===norm(u.name)||n(i+1)===norm(u.entity))){stop=semi(i,limit);if(stop>=limit)stop=i;break;}
      }
      const start=ln(u.i),end=ln(stop),owner=u.entity||u.name,unit=unitKey(owner),localKey=name=>'signal:'+path+':'+norm(owner)+':'+norm(name),known=new Map(),declarationTokens=new Set(),instanceTokens=new Set(),writeTokens=new Set(),boundTokens=new Set();
      if(vhdl&&u.kind==='architecture')for(const t of signals)if(t.unit===unit&&t.mode)known.set(norm(t.name),{name:t.name,key:t.key,line:t.line,mode:t.mode,category:t.category,implicit:false,inherited:true});
      const register=(i,mode,category='signal',implicit=false)=>{const t=tokens[i];if(!id(t)||keyword.has(t.n))return;const key=localKey(t.v),old=known.get(t.n);if(!old||old.implicit&&!implicit||mode&&!old.mode)known.set(t.n,{name:t.v,key,line:t.line,mode,category,implicit});if(!implicit){declarationTokens.add(i);if(mode)ports.push({unit,name:t.v,n:t.n,mode,line:t.line,key});defs.push({key,name:t.v,line:t.line,direction:'definition'});}};
      if(u.kind!=='fragment'){addScope(u.name,u.kind,start,end,'type',unit,{container:true,entity:u.entity});if(u.kind!=='architecture')defs.push({key:unit,name:u.name,line:start});cue(u.kind+' '+u.name,start,unit,owner,{rank:10});}
      if(vhdl){
        for(let i=u.i;i<=stop;i++){
          if(n(i)==='port'&&n(i+1)==='('&&pairs.has(i+1)){
            const e=pairs.get(i+1);for(const [a,b] of split(i+2,e,';')){let c=a;while(c<b&&n(c)!==':')c++;if(c===b)continue;const mode=['in','out','inout','buffer','linkage'].includes(n(c+1))?n(c+1):'in';for(let j=a;j<c;j++)if(id(tokens[j]))register(j,mode,'port');}i=e;continue;
          }
          if(['signal','constant','variable'].includes(n(i))){let c=i+1;while(c<=stop&&n(c)!==':'&&n(c)!==';')c++;if(n(c)===':')for(let j=i+1;j<c;j++)if(id(tokens[j]))register(j,'',n(i));}
          if(n(i)==='process'&&n(i-1)!=='end'){let e=i+1;while(e<=stop&&!(n(e)==='end'&&n(e+1)==='process'))e++;if(e>stop)continue;const label=n(i-1)===':'?tokens[i-2]?.v:'process',clock=[];for(let j=i;j<e;j++)if(['rising_edge','falling_edge'].includes(n(j))&&n(j+1)==='('&&id(tokens[j+2]))clock.push(n(j)+' '+tokens[j+2].v);const l=n(i-1)===':'?ln(i-2):ln(i);addScope(label,(clock.length?'Clocked · '+[...new Set(clock)].join(' / '):'Process')+' · '+label,l,ln(semi(e,stop+1)),'function','',{process:true});cue((clock.length?'Clocked · '+[...new Set(clock)].join(' / '):'Process · '+label),l,'',owner,{rank:8});i=e+1;}
        }
      }else{
        // ANSI headers, non-ANSI declarations and comma-separated signal names.
        const declaration=/^(?:input|output|inout|wire|reg|logic|bit|tri|tri0|tri1|integer|int|parameter|localparam|genvar)$/;
        for(let i=u.i;i<=stop;i++)if(declaration.test(n(i))&&n(i-1)!=='.'){
          const kind=n(i),mode=['input','output','inout'].includes(kind)?kind:'';
          let a=i+1,depth=0,j=a,seg=a;
          const finish=(from,to)=>{let eq=to;for(let k=from;k<to;k++){if(pairs.has(k)){k=pairs.get(k);continue;}if(n(k)==='='){eq=k;break;}}for(let k=eq-1;k>=from;k--){if(n(k)===']'){while(k>=from&&n(k)!=='[')k--;continue;}if(id(tokens[k])&&!keyword.has(n(k))){register(k,mode,kind);break;}}};
          for(;j<=stop;j++){if(pairs.has(j)){j=pairs.get(j);continue;}if(n(j)===','||n(j)===';'||n(j)===')'||(j>a&&['input','output','inout','parameter','localparam'].includes(n(j)))){finish(seg,j);if(n(j)!==',')break;seg=j+1;if(declaration.test(n(seg)))break;}}
          if(j>stop)finish(seg,stop+1);i=Math.max(i,j-1);
        }
        for(let i=u.i;i<=stop;i++)if(/^(?:always(?:_ff|_comb|_latch)?|initial|final)$/.test(n(i))){
          let j=i+1;if(n(j)==='@'){j++;if(pairs.has(j))j=pairs.get(j)+1;else j++;}
          const edges=[];for(let k=i;k<j;k++)if(['posedge','negedge'].includes(n(k))&&id(tokens[k+1]))edges.push(n(k)+' '+tokens[k+1].v);
          let e=j,depth=0,started=false;for(;e<=stop;e++){if(n(e)==='begin'){depth++;started=true;}else if(n(e)==='end'&&started&&--depth===0)break;else if(n(e)===';'&&!started)break;}
          const label=edges.length?'Edge-triggered · '+edges.join(' / '):n(i)==='always_comb'||n(i)==='always'&&tokens.slice(i,j).some(t=>t.n==='*')?'Combinational process':n(i)==='always_latch'?'Latch process':n(i)==='initial'?'Initial process':'Process';
          addScope(label,label,ln(i),ln(Math.min(e,stop)),'function','',{process:true});cue(label,ln(i),'',owner,{rank:8});
        }
      }
      // Instantiations and named associations; retain actual expression witnesses.
      for(let i=u.i;i<=stop;i++){
        let target='',instance='',a=-1,b=-1;
        if(vhdl&&id(tokens[i])&&n(i+1)===':'&&n(i+2)==='entity'&&id(tokens[i+3])){
          instance=tokens[i].v;let j=i+3;if(n(j+1)==='.')j+=2;target=tokens[j].v;j++;if(pairs.has(j))j=pairs.get(j)+1;
          const e=semi(j,stop+1);for(;j<e;j++){if(n(j)==='port'&&n(j+1)==='map'&&pairs.has(j+2)){a=j+3;b=pairs.get(j+2);break;}if(pairs.has(j))j=pairs.get(j);}
        }else if(!vhdl&&id(tokens[i])&&!keyword.has(n(i))&&n(i-1)!=='.'&&(i===0||ln(i)!==ln(i-1)||[';','begin','end',':'].includes(n(i-1)))){
          let j=i+1;if(n(j)==='#'&&pairs.has(j+1))j=pairs.get(j+1)+1;if(id(tokens[j])&&!keyword.has(n(j))&&pairs.has(j+1)&&n(pairs.get(j+1)+1)===';'){target=tokens[i].v;instance=tokens[j].v;a=j+2;b=pairs.get(j+1);}
        }
        if(!target||a<0)continue;
        const key=unitKey(target);refs.push({key,line:ln(i),owner:instance});cue(target+' → '+instance,ln(i),key,owner,{rank:9});addScope(instance,'Instance',ln(i),ln(b),'data',key);
        for(let j=i;j<=b;j++)instanceTokens.add(j);
        for(const [[p,q],position] of split(a,b,',').map((pair,i)=>[pair,i])){
          let formal='',from=p,to=q;
          if(vhdl&&id(tokens[p])&&n(p+1)==='=>'){formal=tokens[p].v;from=p+2;}
          if(!vhdl&&n(p)==='.'&&id(tokens[p+1])&&pairs.has(p+2)){formal=tokens[p+1].v;from=p+3;to=pairs.get(p+2);}
          if(!formal&&!vhdl)continue;
          for(let j=from;j<to;j++)if(id(tokens[j])&&!keyword.has(n(j))){if(!known.has(n(j))&&!(n(j+1)==='('&&!vhdl))register(j,'','connection',true);if(!known.has(n(j)))continue;boundTokens.add(j);bindings.push({unit:key,formal:norm(formal),position:formal?null:position,actual:localKey(tokens[j].v),name:tokens[j].v,line:ln(j),instance,owner:unit});cue(instance+'.'+(formal||'port '+(position+1))+' ↔ '+tokens[j].v,ln(j),localKey(tokens[j].v),owner,{rank:7});}
        }
        i=b;
      }
      // Identify direct assignment targets, with array selectors kept out of the LHS set.
      for(let i=u.i;i<=stop;i++){
        if(instanceTokens.has(i)||!['<=','=',':='].includes(n(i))||(!vhdl&&n(i)===':='))continue;
        if(vhdl&&n(i)==='=')continue;
        let a=i-1;
        if(!vhdl&&n(a)==='>')continue;
        if([')',']'].includes(n(a))){let j=a-1;while(j>=Math.max(u.i,a-150)&&pairs.get(j)!==a)j--;if(j>=u.i)a=j-1;}
        if(n(a)==='}'&&!vhdl){let j=a-1;while(j>=Math.max(u.i,a-150)&&pairs.get(j)!==a)j--;if(j>=u.i){for(const [p,q] of split(j+1,a,','))if(id(tokens[p])){if(!known.has(n(p)))register(p,'','assignment',true);writeTokens.add(p);}blocks.push({kind:'data',start:ln(j),end:ln(semi(i,stop+1))});}continue;}
        // Reject comparisons in if/case/loop condition parentheses.
        let conditional=false;for(let j=Math.max(u.i,i-160);j<i;j++)if(pairs.get(j)>i&&['if','elsif','while','for','case','casex','casez','assert'].includes(n(j-1))){conditional=true;break;}if(vhdl)for(let j=i-1;j>=Math.max(u.i,i-200);j--){if([';','then','loop','begin','=>'].includes(n(j)))break;if(['if','elsif','while','when','assert'].includes(n(j))){conditional=true;break;}}if(conditional||!id(tokens[a])||keyword.has(n(a)))continue;
        if(vhdl&&n(a-1)==='.')a-=2; // record-field write refers to its declared base
        if(!id(tokens[a])||keyword.has(n(a)))continue;
        if(!known.has(n(a)))register(a,'','assignment',true);
        writeTokens.add(a);
        const t=known.get(n(a));if(t){cue((n(i)==='<='?'← ':n(i)===':='?'Variable ← ':'← ')+t.name,ln(a),t.key,owner,{rank:6});if(!scopes.some(x=>x.process&&x.start<=ln(a)&&x.end>=ln(a)))blocks.push({kind:'data',start:ln(a),end:ln(semi(i,stop+1))});}
      }
      const counts=new Map(),hits=new Map();
      for(let i=u.i;i<=stop;i++){
        const t=known.get(n(i));if(!t||instanceTokens.has(i)||declarationTokens.has(i))continue;
        if(n(i-1)==='.'&& !vhdl)continue;
        const direction=writeTokens.has(i)?'driver':'read',k=t.key+'|'+direction+'|'+ln(i);if(hits.has(k))continue;hits.set(k,true);refs.push({key:t.key,line:ln(i),owner:t.name,direction});counts.set(t.key,(counts.get(t.key)||0)+1);
      }
      for(const t of known.values()){
        const ownRefs=refs.filter(x=>x.key===t.key);
        const existing=signals.find(x=>x.key===t.key);const record={...t,unit,owner,count:(existing?.count||0)+(counts.get(t.key)||0),occurrences:[...new Set([t.line,...ownRefs.map(x=>x.line)])]};if(existing)Object.assign(existing,record);else signals.push(record);
        if(!t.implicit&&!t.inherited)cue((t.mode||t.category)+' '+t.name,t.line,t.key,owner,{rank:4});
        for(const x of ownRefs)if(x.direction==='read')cue(t.name,x.line,t.key,owner,{rank:2});
      }
      if(!vhdl)for(let i=start-1;i<end;i++){const m=lines[i]?.match(/^\s*\x60include\s+"([^"]+)"/);if(m)includes.push({path:m[1],unit,owner,line:i+1});}
    }
    for(let i=0;i<tokens.length;i++){
      const k=n(i);if(!['if','elsif','while','for','case','casex','casez'].includes(k)||n(i-1)==='end')continue;
      let from=i+1,to=-1;if(n(from)==='('&&pairs.has(from)){to=pairs.get(from);from++;}
      else if(vhdl){for(let j=from;j<Math.min(tokens.length,from+100);j++){if(['then','loop','generate','is'].includes(n(j))){to=j;break;}if(n(j)===';')break;}}
      if(to<from||to<0)continue;const prev=tokens[from-1],last=tokens[to];if(!prev||!last)continue;const fullCondition=original.slice(prev.offset+prev.v.length,last.offset).trim(),label=fullCondition.replace(/\s+/g,' ');const following=original.slice(last.offset+last.v.length).split('\n')[0].trim();if(label)cue((['for','while'].includes(k)?'Loop · ':'Guard · ')+label,ln(i),'','',{rank:7,fullCondition,following:/^(?:begin|generate|then|loop|is)$/i.test(following)?'':following.replace(/^then\s+/i,'')});
    }
    // File-wide fingerprints favor named design units, instantiated components, and recurrent nontrivial signals.
    const overview=[],seen=new Set();const add=(raw,label,line,occurrences,key,weight)=>{if(seen.has(key||raw))return;seen.add(key||raw);overview.push({raw,label,line,occurrences,key,term:raw.toLowerCase(),kind:'identifier',evidence:'object',exact:true,count:occurrences.length,weight});};
    const containers=scopes.filter(x=>x.container);
    for(const u of containers)add(u.name,u.name,u.start,[u.start],u.key,100);
    const instances=scopes.filter(x=>x.label==='Instance'),instanceLimit=Math.min(5,Math.max(2,Math.floor((18-containers.length)/3)));
    for(const u of instances.filter((x,i)=>i===0||instances[i-1].key!==x.key).slice(0,instanceLimit))add(u.name,u.name,u.start,[u.start],null,45);
    const score=t=>Math.min(t.count,24)+(t.implicit?0:7)+(t.mode?5:0)+(/(?:valid|ready|req|ack|state|enable|stall|busy|done|reset|rst|addr|data|ctrl)(?:_|$)/i.test(t.name)?6:0)-(/^(?:i|j|k|x|y|z|tmp|temp|clk|clock)$/i.test(t.name)?12:0);
    const ranked=signals.filter(x=>x.count>1||x.mode).sort((a,b)=>score(b)-score(a));
    const groups=new Map();for(const t of ranked){const stem=t.name.toLowerCase().split('_')[0],count=groups.get(stem)||0;if(count>=3)continue;groups.set(stem,count+1);add(t.name,t.name,t.line,t.occurrences,t.key,35+score(t));if(overview.length>=Math.max(15,containers.length+instanceLimit))break;}
    const processKinds=new Set();for(const u of scopes.filter(x=>x.process)){if(processKinds.has(u.label))continue;processKinds.add(u.label);add(u.name,u.label,u.start,[u.start],null,15);if(processKinds.size>=3)break;}
    const selected=overview.sort((a,b)=>b.weight-a.weight||a.line-b.line).slice(0,18).sort((a,b)=>a.line-b.line);
    scopes.sort((a,b)=>a.start-b.start||a.end-b.end);blocks.sort((a,b)=>a.start-b.start||a.end-b.end);
    return {domain:'rtl',vhdl,scopes,cues,defs,refs,ports,bindings,signals,includes,blocks,overview:selected,lines:lines.length,structureVersion:28,sourceScanned:true,regions:[],mechanisms:[],terms:selected,links:[],structure:[],functions:[],roles:[],heat:[],localBeacons:[]};
  }
  function rtlRelations(index,path,key){
    const file=index.get(path),out=[],seen=new Set(),add=(p,line,label,direction)=>{const k=[p,line,direction,label].join('|');if(!seen.has(k)){seen.add(k);out.push({path:p,line,label,direction});}};
    if(!file||!key)return out;
    if(!key.startsWith('signal:')){for(const [p,x] of index){if(x.domain!=='rtl')continue;for(const d of x.defs||[])if(d.key===key)add(p,d.line,d.name,'definition');for(const d of x.refs||[])if(d.key===key)add(p,d.line,d.owner,'use');}return out;}
    const signal=file.signals?.find(x=>x.key===key);if(!signal)return out;
    const portMatches=(unit,name)=>{const out=[];for(const [p,x] of index){if(x.domain!=='rtl')continue;for(const t of x.ports||[])if(t.unit===unit&&t.n===name)out.push({path:p,...t});for(const h of x.includes||[])if(h.unit===unit){const candidates=[h.path,p.split('/').slice(0,-1).concat(h.path).join('/')],inc=candidates.map(q=>[q,index.get(q)]).find(([,y])=>y?.ports?.some(t=>t.n===name));if(inc)for(const t of inc[1].ports.filter(t=>t.n===name))out.push({path:inc[0],...t,unit});}}return out;};
    const positional=b=>{if(b.position==null)return [];const candidates=[];for(const [p,x] of index){if(!x.vhdl)continue;const ports=(x.ports||[]).filter(t=>t.unit===b.unit);if(ports[b.position])candidates.push({path:p,...ports[b.position]});}return candidates;};
    const matchBinding=b=>b.formal?portMatches(b.unit,b.formal):positional(b);
    const ownNames=new Set([key]),units=new Set([signal.unit]);
    for(const [p,x] of index)for(const h of x.includes||[])if([h.path,p.split('/').slice(0,-1).concat(h.path).join('/')].includes(path))units.add(h.unit);
    for(const unit of units)for(const t of portMatches(unit,file.vhdl?signal.name.toLowerCase():signal.name)){add(t.path,t.line,t.mode+' '+t.name,'definition');ownNames.add(t.key);}
    for(const [p,x] of index)for(const t of x.signals||[])if(units.has(t.unit)&&t.name===signal.name&&t.implicit&&portMatches(t.unit,t.name).some(d=>ownNames.has(d.key)))ownNames.add(t.key);
    for(const [p,x] of index){if(x.domain!=='rtl')continue;for(const d of x.defs||[])if(ownNames.has(d.key))add(p,d.line,d.name,'definition');for(const d of x.refs||[])if(ownNames.has(d.key))add(p,d.line,d.owner,d.direction||'read');
      for(const b of x.bindings||[]){
        if(ownNames.has(b.actual)){const matches=matchBinding(b),modes=[...new Set(matches.map(t=>t.mode))],mode=modes.length===1?modes[0]:'';const direction=['output','out','buffer'].includes(mode)?'driver':['input','in'].includes(mode)?'read':'connection';add(p,b.line,b.instance+'.'+(b.formal||matches[0]?.name||'port '+(b.position+1)),direction);for(const t of matches)add(t.path,t.line,b.instance+'.'+t.name,'connection');}
        if(units.has(b.unit)&&(b.formal===(file.vhdl?signal.name.toLowerCase():signal.name)||!b.formal&&positional(b).some(t=>ownNames.has(t.key))))add(p,b.line,b.instance+'.'+(b.formal||signal.name)+' ↔ '+b.name,'connection');
      }
    }return out;
  }

  function expertDomain(path){const n=path.split('/').at(-1);return /\.(?:v|vh|sv|svh|vhd|vhdl)$/i.test(n)?'rtl':/^CMakeLists\.txt$/i.test(n)||/\.cmake$/i.test(n)?'cmake':/^(?:GNUmakefile|Makefile)$/i.test(n)||/\.mk$/i.test(n)?'make':'';}
  function indexVersion(path){return expertDomain(path)==='rtl'?28:expertDomain(path)?27:lexicalSource(path)?32:17;}
  function domainIndex(path,text,domain=expertDomain(path)){
    if(domain==='rtl')return rtlIndex(path,text);
    const lines=text.split('\n'),scopes=[],cues=[],defs=[],refs=[],blocks=[],overview=[],seen=new Set();
    const add=(name,label,line,end=line,kind='data',key='',definition=false)=>{
      if(!name||line<1||end<line||end>lines.length)return;
      const item={name,label,start:line,end,kind,key};scopes.push(item);blocks.push({kind,start:line,end});
      if(key&&definition)defs.push({key,name,line});
      if(!seen.has(name)){seen.add(name);overview.push({raw:name,label:name,term:name.toLowerCase(),line,occurrences:[line],kind:'identifier',evidence:'object',exact:true,count:1,priority:definition?3:kind==='function'?2:1});}
      return item;
    };
    const cue=(label,line,key='',owner='')=>{if(!label)return;cues.push({label,line,key,owner});if(key)refs.push({key,line,owner});};
    const literal=x=>x&&/^[\w./:+%-]+$/.test(x)?x:'';
    if(domain==='cmake'){
      // Tokenize balanced command invocations; keep quoted/bracket arguments intact.
      const tokens=[],bracketRe=/(#)?\[(=*)\[/y;let i=0,line=1;
      while(i<text.length){const c=text[i];if(c==='\n'){line++;i++;continue;}if(/\s/.test(c)){i++;continue;}
        bracketRe.lastIndex=i;const bracket=bracketRe.exec(text);
        if(bracket){const end=']'+bracket[2]+']',j=text.indexOf(end,i+bracket[0].length),stop=j<0?text.length:j+end.length,part=text.slice(i,stop);if(!bracket[1])tokens.push({v:part,line});line+=(part.match(/\n/g)||[]).length;i=stop;continue;}
        if(c==='#'){while(i<text.length&&text[i]!=='\n')i++;continue;}
        if(c==='"'){const start=i++,l=line;while(i<text.length){if(text[i]==='\\'){if(text[i+1]==='\n')line++;i+=2;continue;}if(text[i]==='\n')line++;if(text[i++]==='"')break;}tokens.push({v:text.slice(start+1,i-1),line:l,quoted:true});continue;}
        if(c==='('||c===')'){tokens.push({v:c,line});i++;continue;}
        const start=i++;while(i<text.length&&!/[\s()#"]/.test(text[i]))i++;tokens.push({v:text.slice(start,i),line});
      }
      const key=n=>'cmake:'+n,control=new Set(['if','elseif','else','endif','foreach','endforeach','while','endwhile','function','endfunction','macro','endmacro','block','endblock']);
      for(let j=0;j<tokens.length;j++){const a=tokens[j],op=a.v.toLowerCase();if(!/^[a-z_]\w*$/.test(op)||tokens[j+1]?.v!=='('||tokens[j+1].quoted)continue;let d=1,k=j+2,args=[];for(;k<tokens.length;k++){const t=tokens[k];if(!t.quoted&&t.v==='(')d++;if(!t.quoted&&t.v===')'&&--d===0)break;if(d===1&&t.v!=='('&&t.v!==')')args.push(t);}if(d!==0)break;j=k;const x=args[0]?.v||'',l=a.line,e=tokens[k].line,subject=literal(x),targetDef=/^(?:add_library|add_executable|add_custom_target)$/.test(op),targetUse=/^(?:target_\w+|add_dependencies|set_target_properties)$/.test(op);
        if(targetDef&&subject){add(subject,op,l,e,'type',key(subject),true);cue(op+' '+subject,l);}
        else if(targetUse&&subject){add(op+' '+subject,op,l,e,'function');cue(op+' → '+subject,l,key(subject));let visibility='';if(op==='target_link_libraries'||op==='add_dependencies')for(const t of args.slice(1)){if(/^(PUBLIC|PRIVATE|INTERFACE|LINK_PUBLIC|LINK_PRIVATE)$/.test(t.v)){visibility=t.v;cue(visibility,t.line);continue;}if(literal(t.v)&&! /^(debug|optimized|general)$/.test(t.v))cue((visibility?visibility+' ':'')+t.v,t.line,key(t.v),subject);}}
        else if(control.has(op)){cue(op+' '+args.map(t=>t.v).join(' '),l);if(!/^(?:end|else)/.test(op))add(op+' '+x,op,l,e,'directive');}
        else if(/^(?:find_package|add_subdirectory|include|option|set|configure_file|add_custom_command|project|cmake_minimum_required|install|file|execute_process)$/.test(op)){add(op+' '+x,op,l,e,/^(?:option|set|project|cmake_minimum_required)$/.test(op)?'directive':'function');cue(op+' '+x,l);if(op==='add_custom_command')for(const t of args)if(/^(OUTPUT|DEPENDS|COMMAND|BYPRODUCTS)$/.test(t.v))cue(t.v,t.line);}
        else if(subject)cue(op+' '+subject,l);
      }
    }else if(domain==='make'){
      const key=n=>'make:'+n;let active=null,define=false;
      for(let i=0;i<lines.length;i++){const l=i+1;let t=lines[i];if(/^\t/.test(t)){if(active){active.end=l;cue('Recipe · '+t.trim().slice(0,85),l);}continue;}
        while(/\\\s*$/.test(t)&&i+1<lines.length)t=t.replace(/\\\s*$/,' ')+lines[++i].trim();
        t=t.replace(/(^|[^\\])#.*/,'$1').trim();if(!t)continue;
        if(/^define\b/.test(t)){define=true;cue(t,l);continue;}if(/^endef\b/.test(t)){define=false;continue;}if(define)continue;
        if(/^(?:ifeq|ifneq|ifdef|ifndef|else|endif)\b/.test(t)){cue(t,l);continue;}
        if(/^(?:-?include|sinclude)\b/.test(t)){add(t.slice(0,90),'Include',l,i+1,'directive');cue(t.slice(0,90),l);continue;}
        if(/^(?:(?:override|export|private)\s+)*[\w.-]+\s*(?:::=|::=|:=|\+=|\?=|!=|=)/.test(t)){const n=t.match(/^(?:(?:override|export|private)\s+)*([\w.-]+)/)[1];add(n,'Variable',l,i+1,'directive');cue(t.slice(0,90),l);active=null;continue;}
        const m=t.match(/^([\w./%$(){}+ -]+)\s*:{1,2}(?![=])\s*(.*)$/);if(!m||/^\s*[\w.-]+\s*[:+?!]?=/.test(m[2])){active=null;continue;}
        const targets=m[1].trim().split(/\s+/),tail=m[2].split(';')[0],parts=tail.split('|'),kind=targets[0]==='.PHONY'?'Phony declarations':targets.some(x=>x.includes('%'))?'Pattern rule':'Target';
        active=add(targets.join(' '),kind,l,i+1,'function',kind!=='Phony declarations'&&literal(targets[0])?key(targets[0]):'');if(!active)continue;
        for(const n of targets)if(literal(n)&&!n.startsWith('.PHONY'))defs.push({key:key(n),name:n,line:l});
        cue(kind+' · '+targets.join(' '),l);
        for(let p=0;p<parts.length;p++)for(const dep of parts[p].trim().split(/\s+/))if(literal(dep))cue((p?'Order-only · ':kind==='Phony declarations'?'Phony · ':'Needs · ')+dep,l,key(dep),targets[0]);
        if(m[2].includes(';'))cue('Inline recipe · '+m[2].split(';').slice(1).join(';').trim().slice(0,70),l);
      }
      // Recipes extend their rule's scope and corresponding timeline range.
      for(const u of scopes)if(u.kind==='function'){const b=blocks.find(x=>x.start===u.start&&x.kind===u.kind);if(b)b.end=u.end;}
    }
    scopes.sort((a,b)=>a.start-b.start||a.end-b.end);blocks.sort((a,b)=>a.start-b.start||a.end-b.end);
    const chosen=overview.sort((a,b)=>b.priority-a.priority||a.line-b.line).slice(0,18).sort((a,b)=>a.line-b.line);
    return {domain,scopes,cues,defs,refs,blocks,overview:chosen,lines:lines.length,structureVersion:27,sourceScanned:true,regions:[],mechanisms:[],terms:chosen,links:[],structure:[],functions:[],roles:[],heat:[],localBeacons:[]};
  }
  function domainRelations(index,domain,key){const out=[];if(!key)return out;for(const [path,x] of index){if(x.domain!==domain)continue;for(const d of x.defs||[])if(d.key===key)out.push({path,line:d.line,label:d.name,direction:'definition'});for(const d of x.refs||[])if(d.key===key)out.push({path,line:d.line,label:d.owner||key.split(':').slice(1).join(':'),direction:domain==='make'&&d.owner==='.PHONY'?'member':'use'});}return out;}
  function domainLabels(domain){return domain==='rtl'?{type:'Design unit',function:'Process',data:'Assignment / instance',directive:'Directive',comment:'Comment'}:domain==='cmake'?{type:'Target declaration',function:'Build operation',data:'Data',directive:'Configuration',comment:'Comment'}:domain==='make'?{type:'Target declaration',function:'Rule / recipe',data:'Data',directive:'Variable / include',comment:'Comment'}:null;}

  // File-scope declaration witnesses. Complex or ambiguous syntax is omitted.
  function fileDeclarations(masked,path,functions,containers){
    if(!masked)return [];
    const c=/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm)$/i.test(path),swift=/\.swift$/i.test(path),js=/\.[cm]?[jt]sx?$/i.test(path),py=/\.py$/i.test(path);
    if(!c&&!swift&&!js&&!py)return [];
    const {code,lines}=masked,out=[],n=code.length,covered=new Uint8Array(n);
    for(const u of [...functions,...containers])covered.fill(1,Math.max(0,u.start-1),Math.min(n,u.end));
    let depth=0,continuation=false;
    for(let i=0;i<n;i++){
      const t=code[i].trim(),before=depth;
      if(continuation||/^\s*#/.test(t)){continuation=/\\\s*$/.test(lines[i]);continue;}
      if(!py)depth=Math.max(0,depth+(t.match(/\{/g)||[]).length-(t.match(/\}/g)||[]).length);
      if(covered[i]||before||!t)continue;
      let m,detail='variable';
      if(c){
        if(/^(?:typedef|using|return|case|goto|namespace|static_assert|template|@|extern\s+"|[A-Z_]+_BEGIN\b|[A-Z_]+_END\b)/.test(t))continue;
        // Function-pointer variables are data, not prototypes named after a return type.
        const ptr=t.match(/^(?:[\w:<>]+\s+)+\(\s*\*\s*([A-Za-z_]\w*)\s*\)\s*\([^;{}]*\)\s*(?:;|=)/);
        if(ptr){out.push({name:ptr[1],start:i+1,end:i+1,kind:'global',detail:/^extern\b/.test(t)?'Extern function pointer':'Function pointer'});continue;}
        // Simple prototypes, distinct from executable function scopes.
        m=t.match(/^(?:(?:[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*|[*&]+)\s+)+[*&]*\s*([A-Za-z_]\w*)\s*\([^;{}]*\)\s*(?:const\s*)?(?:noexcept\s*)?;/);
        if(m&&callableName(m[1])&&!/\b(?:if|while|for|switch)\b/.test(t)){out.push({name:m[1],start:i+1,end:i+1,kind:'prototype',detail:'Function declaration'});continue;}
        m=t.match(/^((?:(?:[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*(?:<[^;{}()=]+>)?|[*&]+)\s+)+)([*&]*\s*[A-Za-z_]\w*)\s*(?:\[[^\]]*\]\s*)*(?=[;={])/);
        if(!m)continue;
        const name=m[2].trim().replace(/^[*&]+\s*/,'');
        if(!/^[A-Za-z_]\w*$/.test(name)||/^(?:class|struct|enum|union)\s*$/.test(m[1])||/^[A-Z_]+\s+$/.test(m[1])||/^(?:if|while|for|switch)\b/.test(m[1]))continue;
        detail=/\bextern\b/.test(m[1])&&!t.includes('=')?'Extern declaration':/\b(?:const|constexpr)\b/.test(m[1])?'Constant':'Variable';
        out.push({name,start:i+1,end:i+1,kind:'global',detail});continue;
      }
      if(swift)m=t.match(/^(?:(?:public|private|fileprivate|internal|package|nonisolated|static|lazy)\s+)*(let|var)\s+([A-Za-z_]\w*)\b/);
      else if(js)m=t.match(/^(?:(?:export|declare)\s+)*(const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?=[:=;])/);
      else if(py&&/^\S/.test(code[i])){const p=t.match(/^([A-Za-z_]\w*)\s*(?::[^=]+)?=(?!=)/);if(p)m=['','var',p[1]];}
      if(m)out.push({name:m[2],start:i+1,end:i+1,kind:'global',detail:m[1]==='const'||m[1]==='let'&&swift?'Constant':'Variable'});
    }
    return out;
  }
  function structuralInventory(ix){
    if(ix.domain)return [];
    const rows=[],seen=new Set();
    const add=(u,kind)=>{if(!u?.name||!Number.isInteger(u.start))return;const id=kind+'|'+u.name+'|'+u.start;if(seen.has(id))return;seen.add(id);rows.push({name:u.name,start:u.start,end:u.end||u.start,kind,detail:u.detail||u.declaration||kind});};
    for(const u of ix.functions||ix.structure||[])add(u,'function');
    for(const u of ix.containers||[])add(u,'type');
    for(const u of ix.fileDeclarations||[])add(u,u.kind);
    return rows.sort((a,b)=>a.start-b.start);
  }
  // Shared identifier segment, not semantic equivalence or a dependency.
  function structuralPrefix(name){
    const n=name.replace(/^(?:g_|s_|k_|m_)/,'').replace(/^_+/,'');
    const tokens=n.replace(/([A-Z]+)([A-Z][a-z])/g,'$1_$2').replace(/([a-z0-9])([A-Z])/g,'$1_$2').split(/_+/).filter(Boolean);
    const p=(tokens[0]||'').toLowerCase();
    return tokens.length>1&&p.length>=3&&!/^(?:get|set|init|is|has|can|new|old|tmp|test|read|write|create|update|free|load|save|static|const|public|private|internal|apply)$/.test(p)?p:'';
  }
  function structuralFamilies(index){
    const map=new Map();
    for(const [path,ix] of index)for(const u of structuralInventory(ix)){
      const prefix=structuralPrefix(u.name);if(!prefix)continue;
      let f=map.get(prefix);if(!f)map.set(prefix,f={prefix,paths:new Set(),names:new Set(),count:0});
      f.paths.add(path);f.names.add(u.name);f.count++;
    }
    return [...map.values()].filter(f=>f.paths.size>=2&&f.names.size>=3).sort((a,b)=>b.paths.size-a.paths.size||b.names.size-a.names.size||a.prefix.localeCompare(b.prefix));
  }
  function indexFile(entry,text){
  if(expertDomain(entry.path)){const ix=domainIndex(entry.path,text);ix.links=relatedPaths(entry,text);const paths=new Set(snapshot.entries.filter(e=>e.type==='blob').map(e=>e.path)),parent=entry.path.split('/').slice(0,-1);for(const [i,line] of text.split('\n').entries()){let m,tail;if(ix.domain==='cmake'){m=line.match(/^\s*add_subdirectory\s*\(\s*"?([\w./-]+)"?(?=[\s)])/i);if(m)tail=m[1]+'/CMakeLists.txt';else {m=line.match(/^\s*include\s*\(\s*"?([\w./-]+\.cmake)"?(?=[\s)])/i);if(m)tail=m[1];}}else if(ix.domain==='make'){m=line.match(/^\s*(?:-?include|sinclude)\s+([\w./-]+)(?:\s*#.*)?\s*$/);if(m)tail=m[1];}else {m=line.match(/^\s*\x60include\s+"([\w./-]+)"/);if(m)tail=m[1];}if(!tail||tail.startsWith('/'))continue;const parts=parent.slice();let valid=true;for(const p of tail.split('/')){if(p==='..'){if(!parts.length){valid=false;break;}parts.pop();}else if(p&&p!=='.')parts.push(p);}const dest=parts.join('/');if(valid&&dest!==entry.path&&paths.has(dest)&&!ix.links.some(x=>x.path===dest))ix.links.push({path:dest,line:i+1});if(ix.links.length>=20)break;}return ix;}
  const masked=maskedSource(text,entry.path),regions=vocabularyRegions(masked),mechanisms=sourceCandidate(text,entry.path,masked),links=relatedPaths(entry,text),terms=sourceTerms(masked,regions),lines=text.split('\n').length;
  const heat=masked?Array(12).fill(0):[];
  if(masked)for(const r of regions){const wanted=new Set(r.clues.map(t=>t.toLowerCase())),found=new Map();for(let i=r.start-1;i<r.end;i++)for(const m of masked.code[i].matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)){const k=m[0].toLowerCase();if(wanted.has(k)&&!found.has(k))found.set(k,i+1);}r.clueLines=Object.fromEntries(found);}
  for(const r of regions){const a=Math.min(11,Math.floor((r.start-1)*12/lines)),b=Math.min(11,Math.floor((r.end-1)*12/lines));for(let i=a;i<=b;i++)heat[i]=Math.max(heat[i],r.rank===1?3:r.rank<=3?2:1);}
  const structure=surfaceLift(masked,entry.path),overview=masked?liftedOverview(orientationTerms(masked),structure,masked,entry.path):documentOverview(text,entry.path);const functions=[],containers=[],blocks=sourceBlocks(masked,entry.path,structure,functions,containers),associations=structuralAssociations(masked,entry.path,functions),roles=classifyFunctions(masked,functions);callReferences(masked,entry.path,functions);return {structureVersion:indexVersion(entry.path),fileDeclarations:fileDeclarations(masked,entry.path,functions,containers),containers,associations,regions,mechanisms,links,terms,structure,blocks,functions,roles,overview,localBeacons:localBeaconIndex(masked,overview),lines,heat,sourceScanned:!!masked||overview.length>0};
}
  function getPathAtlas(){if(pathAtlas)return pathAtlas;const all=snapshot.entries,counts=roleInventory(all),selected=discoveryEntries(all),a=buildPathAtlas(selected);return pathAtlas={...a,totalFiles:Object.values(counts).reduce((n,c)=>n+c,0),roleCounts:counts,scope:counts.code?'likely first-party implementation':'all retrieved paths (no recognized implementation)'};}
  const ROLE_LABELS={"setup":"Setup","cleanup":"Cleanup","compute":"Compute","memory":"Memory","parse":"Parse","validate":"Validate","sync":"Sync","io":"I/O","dispatch":"Dispatch","recovery":"Recovery","coordination":"Coordinate","delegate":"Delegate"};
  let blockletsEnabled=false;try{blockletsEnabled=localStorage.getItem('github-pocket-blocklets-v1')==='on';}catch{}
  let discoveryVisible=true;try{discoveryVisible=localStorage.getItem('github-pocket-discovery-v1')!=='off';}catch(e){log('discovery-pref-read-error',{message:String(e)});}
  function timeline(ix,onJump,kind='compact'){
 const n=Math.max(1,ix.lines||1),regions=ix.regions||[],blocks=ix.blocks||[],roles=ix.roles||[],bar=button('',()=>{},'Source timeline: purple discovery, structure, functional-role candidates');
 const labels=domainLabels(ix.domain)||{comment:'Comment',directive:'Define / import',type:'Type declaration',function:'Function',data:'Data / initializer'};
 bar.className='source-timeline '+kind;bar.setAttribute('aria-label','Source timeline, '+n+' lines. Purple hotspots and structural blocks. Tap to jump; arrow keys navigate.');
 const track=el('span',undefined,'timeline-track');if(blocks.length)track.classList.add('has-blocks');if(roles.length)track.classList.add('has-roles');bar.append(track);
 function mark(r,layer){const m=el('span',undefined,'timeline-mark');m.dataset.layer=layer;m.dataset.start=String(r.start);m.dataset.end=String(r.end);m.style.left=(100*(r.start-1)/n)+'%';m.style.width=(100*(r.end-r.start+1)/n)+'%';track.append(m);return m;}
 for(const r of blocks){const m=mark(r,'structure');m.dataset.block=r.kind;m.title=labels[r.kind]+' · L'+r.start+'–'+r.end;}
 for(const r of regions){const m=mark(r,'lexical');m.dataset.level=String(r.rank===1?3:r.rank<=3?2:1);m.title='L'+r.start+'–'+r.end+' · '+r.clues.join(', ');}
 for(const r of roles){const m=mark(r,'role');m.dataset.role=r.kind;m.title=r.name+' · '+ROLE_LABELS[r.kind]+(r.secondary?' + '+ROLE_LABELS[r.secondary.kind]:'')+' · L'+r.start+'–'+r.end+' · '+r.signals.concat(r.witness.map(x=>x[0])).join(', ');}
 bar.setDiscovery=enabled=>{track.dataset.discovery=String(enabled);};bar.setDiscovery(discoveryVisible);
 bar.setFilter=keys=>{const set=new Set(keys||[]);for(const m of track.querySelectorAll('[data-layer]')){const layer=m.dataset.layer,r=layer==='role'?roles.find(x=>x.start===Number(m.dataset.start)&&x.end===Number(m.dataset.end)):null;const match=layer==='lexical'?set.has('lexical'):layer==='structure'?set.has('block:'+m.dataset.block):set.has('role:'+(r?.kind||m.dataset.role))||r?.secondary&&set.has('role:'+r.secondary.kind);m.dataset.dim=String(set.size>0&&!match);if(r){m.dataset.role=r.kind;if(set.has('role:'+r.secondary?.kind)&&!set.has('role:'+r.kind))m.dataset.role=r.secondary.kind;}}};
 const cursor=el('span',undefined,'timeline-cursor');cursor.hidden=true;track.append(cursor);
 let position=1;
 bar.setPosition=(line,visible=1)=>{position=Math.max(1,Math.min(n,line));cursor.hidden=false;cursor.style.left=(100*(position-1)/n)+'%';cursor.style.width=Math.min(100,Math.max(1,100*visible/n))+'%';};
 function choose(line){position=Math.max(1,Math.min(n,line));onJump({line:position,range:null});}
 bar.onclick=e=>{e.stopPropagation();const m=e.target.closest?.('[data-layer]');if(m&&track.contains(m)){const start=Number(m.dataset.start),end=Number(m.dataset.end);position=start;const r=regions.find(x=>x.start===start);onJump({line:start,range:[start,end],term:m.dataset.layer==='role'?ROLE_LABELS[m.dataset.role]:m.dataset.layer==='structure'?labels[m.dataset.block]:r?.clues[0]});return;}if(e.detail===0&&!e.clientX){choose(position);return;}const rect=track.getBoundingClientRect();if(rect.width)choose(1+Math.floor((e.clientX-rect.left)/rect.width*n));};
 bar.onkeydown=e=>{let line;if(e.key==='ArrowRight'||e.key==='ArrowLeft')line=position+(e.key==='ArrowRight'?1:-1)*Math.max(1,Math.round(n/12));else if(e.key==='Home')line=1;else if(e.key==='End')line=n;else return;e.preventDefault();e.stopPropagation();choose(line);};
 return bar;
}
  function selectTerm(kind,term){scanView=false;termFilter={kind,term};filter='';search.value='';renderNav();rows.scrollTop=0;say('Glossary · '+term+' · '+(kind==='path'?'path names':kind==='prefix'?'shared declaration prefix':'indexed source signatures'));}
  function scanCandidates(entries,scope,index,maxFiles=24,maxBytes=2000000){
 const prefix=scope?scope+'/':'',levels=new Map();let eligible=0;
 for(const e of entries){if(!isScannable(e)||!e.path.startsWith(prefix)||(index.get(e.path)?.sourceScanned&&index.get(e.path)?.structureVersion===indexVersion(e.path)))continue;eligible++;
  const parts=e.path.slice(prefix.length).split('/'),depth=parts.length-1,group=parts.slice(0,-1).join('/');
  if(!levels.has(depth))levels.set(depth,new Map());const groups=levels.get(depth);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(e);
 }
 const result=[];let bytes=0;
 const rank=e=>/\.(h|hpp|hxx|cuh|d\.ts)$/i.test(e.path)?1:0;
 outer:for(const depth of [...levels.keys()].sort((a,b)=>a-b)){
  const queues=[...levels.get(depth)].sort((a,b)=>a[0].localeCompare(b[0])).map(([,es])=>es.sort((a,b)=>rank(a)-rank(b)||Math.abs(a.size-30000)-Math.abs(b.size-30000)||a.path.localeCompare(b.path)));
  for(let round=0;;round++){let any=false;for(const q of queues){const e=q[round];if(!e)continue;any=true;if(bytes+e.size>maxBytes)continue;result.push(e);bytes+=e.size;if(result.length>=maxFiles)break outer;}if(!any)break;}
 }
 return {files:result,bytes,eligible};
}
  async function scanAtlas(){
 if(scanRun){scanRun.cancel=true;say('Stopping after active requests…');return;}
 if(!snapshot||busy)return;
 const snap=snapshot,scope=termFilter||filter?'':dir,selected=selectEntries(snap.entries,scope,roleFilter,extFilter,termFilter,filter,sourceIndex),plan=scanCandidates(roleFilter?selected:discoveryEntries(selected),scope,sourceIndex);
 scanView=false;renderNav();
 if(!plan.files.length){say('All eligible files in this scope have the current index.');return;}
 const run={cancel:false,paths:new Set(plan.files.map(e=>e.path)),active:new Set()};scanRun=run;
 const t=performance.now(),result={scope:scope||'/',planned:plan.files.length,eligible:plan.eligible,estimatedBytes:plan.bytes,done:0,failed:[],cacheHits:0,elapsedMs:0};
 scanSummary=result;say('Scanning '+result.scope+' · 0/'+result.planned+' · breadth first');renderNav();if(atlasMode)renderReader();
 let next=0;
 async function worker(){
  while(!run.cancel&&snapshot===snap&&next<plan.files.length){
   const e=plan.files[next++];run.active.add(e.path);if(snapshot===snap)renderNav();
   try{
    const {obj,source}=await loadBlob(snap,e);if(run.cancel||snapshot!==snap)return;
    if(source==='cache')result.cacheHits++;
    if(sourceIndex.get(e.path)?.structureVersion!==indexVersion(e.path)){sourceIndex.set(e.path,indexFile(e,obj.text));refEpoch++;}result.done++;
   }catch(err){result.failed.push({path:e.path,message:String(err?.message||err)});if(/HTTP (403|429)/.test(String(err?.message||err)))run.cancel=true;}
   run.active.delete(e.path);if(snapshot===snap){say('Scanning '+(result.done+result.failed.length)+'/'+result.planned+' · '+result.done+' indexed');renderNav();}
  }
 }
 try{await Promise.all([worker(),worker(),worker()]);}
 finally{result.elapsedMs=Math.round(performance.now()-t);result.cancelled=run.cancel;scanRun=null;log('atlas-scan',result);if(snapshot===snap){void persistIndex(snap);say('Scan '+(run.cancel?'stopped':'finished')+' · '+result.done+'/'+result.planned+' indexed · '+result.failed.length+' failed');renderNav();if(atlasMode)renderReader();}}
}
  function fileGlossary(ix,limit=18){
 if(ix.overview?.length)return ix.overview.slice(0,limit);
 const out=[],seen=new Set(),terms=ix.terms||[],byLabel=new Map(terms.map(t=>[t.label,t]));
 const add=t=>{if(!t?.label||seen.has(t.label))return;const q=t.label.split(' ');if(out.some(x=>{const w=x.label.split(' ');return q.every(p=>w.includes(p))&&w.length<=q.length+1||w.every(p=>q.includes(p))&&q.length<=w.length+1;}))return;seen.add(t.label);out.push(t);};
 const local=[];for(const r of ix.regions||[]){const cand=r.clues.map(raw=>({raw,label:conceptLabel(raw)})).filter(x=>usefulConcept(x.label));const t=cand.sort((a,b)=>Number(byLabel.has(b.label))-Number(byLabel.has(a.label))||b.label.split(' ').length-a.label.split(' ').length)[0];if(t){const line=r.clueLines?.[t.raw.toLowerCase()];local.push({...t,term:t.label,line:line||r.start,range:[r.start,r.end],exact:!!line});}}
 for(let i=0;i<Math.max(local.length,terms.length)&&out.length<limit;i++){add(terms[i]&&{...terms[i],exact:true});if(out.length<limit)add(local[i]);}
 return out.slice(0,limit).map(t=>({...t,label:t.raw,occurrences:[t.line]}));
}
  function renderAtlas(){
    title.textContent='Repository landscape';const pa=getPathAtlas(),doc=el('div',undefined,'content'),families=structuralFamilies(sourceIndex),familyMap=new Map(families.map(f=>[f.prefix,f]));
    const indexed=[...sourceIndex].filter(([p,x])=>x.sourceScanned),head=el('div',undefined,'atlas-head');
    head.append(el('strong','Landscape'),el('span',pa.totalFiles+' files · '+indexed.length+' indexed','small'));doc.append(head);
    if(scanSummary)doc.append(el('p','Last scan '+scanSummary.scope+' · '+scanSummary.done+'/'+scanSummary.planned+' indexed · '+scanSummary.failed.length+' failed','small'));
    if(families.length){
      doc.append(el('h3','Shared declaration prefixes'),el('p','Shared spelling across indexed files; not a dependency.','small'));
      const familyRow=el('div',undefined,'atlas-terms');for(const f of families.slice(0,24)){const b=button(f.prefix,()=>selectTerm('prefix',f.prefix),f.names.size+' distinct names across '+f.paths.size+' indexed files');b.dataset.family='true';b.append(el('sup',String(f.paths.size)));familyRow.append(b);}doc.append(familyRow);
    }
    const pathGroup=el('details');pathGroup.append(el('summary','Path glossary · '+pa.rows.length));const p=el('div',undefined,'atlas-terms');for(const x of pa.rows.slice(0,48))p.append(button(x.term+' · '+x.files,()=>selectTerm('path',x.term),x.examples.join('\n')));pathGroup.append(p);doc.append(pathGroup);
    doc.append(el('h3','Scanned files'));
    const entries=new Map(snapshot.entries.filter(e=>e.type==='blob').map(e=>[e.path,e]));
    function section(card,label,items,entry){
      if(!items.length)return;
      const title=el('div',label,'atlas-section-title');title.append(el('sup',String(items.length)));card.append(title);
      const terms=el('div',undefined,'atlas-terms'),limit=16;let expanded=false;
      function paint(){
        terms.replaceChildren();
        for(const u of (expanded?items:items.slice(0,limit))){
          const b=button(u.name,()=>openFile(entry,{line:u.start,range:[u.start,u.end],term:u.name}),u.detail+' · L'+u.start+(u.end!==u.start?'–'+u.end:''));
          const family=familyMap.get(structuralPrefix(u.name));
          if(family){b.dataset.family='true';b.title+=' · '+family.prefix+' prefix in '+family.paths.size+' indexed files';}
          terms.append(b);
        }
        if(items.length>limit){const more=button(expanded?'Show less':'+'+(items.length-limit)+' more',()=>{expanded=!expanded;paint();},'Expand or collapse declaration inventory');more.className='atlas-more';terms.append(more);}
      }
      paint();card.append(terms);
    }
    for(const [path,x] of indexed){
      const e=entries.get(path);if(!e)continue;
      const card=el('div',undefined,'atlas-card'),b=button(path,()=>openFile(e),path);b.className='atlas-file';card.append(b,timeline(x,jump=>openFile(e,jump),'wide'));
      const inv=structuralInventory(x);
      if(x.domain){
        const labels=domainLabels(x.domain)||{},items=(x.scopes||[]).filter(u=>u.name).map(u=>({...u,detail:u.label||u.kind||'Source declaration'}));
        for(const k of ['function','type','data','directive'])section(card,labels[k]||k,items.filter(u=>u.kind===k),e);
        if(!items.length)section(card,'Source witnesses',fileGlossary(x).map(t=>({name:t.label,start:t.line,end:t.line,detail:'Lexical witness'})),e);
      }else{
        section(card,'Functions',inv.filter(u=>u.kind==='function'),e);
        section(card,'Function declarations',inv.filter(u=>u.kind==='prototype'),e);
        section(card,'Types',inv.filter(u=>u.kind==='type'),e);
        section(card,'Global / file-scope data',inv.filter(u=>u.kind==='global'),e);
        if(x.fileDeclarations===undefined&&lexicalSource(path))card.append(el('div','Data inventory not yet indexed · open file or Scan to refresh','small'));
        if(!inv.length){
          const md=/\.(?:md|markdown)$/i.test(path);
          const fallback=fileGlossary(x).filter(t=>md||t.evidence==='subject'||t.kind==='comment');
          section(card,md?'Document headings':'Source notes',fallback.map(t=>({name:t.label,start:t.line,end:t.line,detail:md?'Heading':'Lexical witness'})),e);
          if(!fallback.length&&x.fileDeclarations!==undefined)card.append(el('div','No recognized declarations','small'));
        }
      }
      doc.append(card);
    }
    read.append(doc);
  }
  function lexicalSource(path){return /\.(?:[cm]?[jt]sx?|py|c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|rs|go|java|swift|m|mm|kt|cs)$/i.test(path||'');}
  function maskedSource(text,path){
  if(!lexicalSource(path))return null;
  const lines=text.split('\n'), code=[], python=/\.py$/i.test(path),swift=/\.swift$/i.test(path);
  // Cheap conservative lexical mask, not an AST. Preserve line identities.
  // Skip multiline comments/strings and quoted text; template interpolation
  // and unusual literal syntaxes may be missed rather than guessed.
  let state='',commentDepth=0;
  for(const line of lines){
    let out='';
    for(let i=0;i<line.length;i++){
      const c=line[i],n=line[i+1],tri=line.slice(i,i+3);
      if(state==='/*'){if(swift&&c==='/'&&n==='*'){commentDepth++;i++;}else if(c==='*'&&n==='/'){if(--commentDepth<=0)state='';i++;}continue;}
      if(state==='"""'||state==="'''"){if(tri===state){state='';i+=2;}continue;}
      if(state){if(c==='\\'){i++;continue;}if(c===state)state='';continue;}
      if(c==='/'&&n==='*'){state='/*';commentDepth=1;out+=' ';i++;continue;}
      if(c==='/'&&n==='/'&&!python||python&&c==='#')break;
      if((python||swift)&&(tri==='"""'||python&&tri==="'''")){state=tri;i+=2;out+=' ';continue;}
      if(c==='"'||c==="'"||c==='`'){state=c;out+=' ';continue;}
      out+=c;
    }
    if(state==="'"||state==='"')state='';
    code.push(out);
  }
  return {lines,code};
  }
  function sourceCandidate(text,path,masked=maskedSource(text,path)){
  if(!masked)return [];
  const {lines,code}=masked;
  const motifs=[
    ['Cache','lookup + update',/\b(?:cache(?:Get|Lookup|Read|Has)|\w*cache\w*\s*\.\s*(?:get|has|lookup))\s*\(/i,/\b(?:cache(?:Put|Set|Write|Evict|Delete|Invalidate)|\w*cache\w*\s*\.\s*(?:put|set|delete|evict|invalidate))\s*\(/i],
    ['Scheduling','queue + dispatch',/\b(?:enqueue\w*|dequeue\w*|\w*queue\w*\s*\.\s*(?:push|shift|pop|put|get))\s*\(/i,/\b(?:dispatch\w*|schedule\w*|preempt\w*|runNext\w*|dequeue\w*)\s*\(/i],
    ['Recovery','error handling + explicit retry/recovery',/\b(?:catch\s*[\({]|except\b|onerror\b)/i,/\b(?:retry\w*|recover\w*|backoff\w*|fallback\w*)\s*\(/i],
    ['Lifecycle','acquire + release',/\b(?:acquire\w*|allocate\w*|reserve\w*|register\w*)\s*\(/i,/\b(?:release\w*|deallocate\w*|unregister\w*|dispose\w*|free\w*)\s*\(/i],
    ['Synchronization','lock + coordination',/\b(?:lock\w*|mutex\w*|semaphore\w*|atomic\w*)\s*\(/i,/\b(?:wait\w*|signal\w*|unlock\w*|barrier\w*|notify\w*)\s*\(/i]
  ];
  return motifs.flatMap(([label,reason,a,b])=>{
    let lastA=-100,lastB=-100,best=null;
    for(let i=0;i<code.length;i++){
      if(a.test(code[i]))lastA=i;if(b.test(code[i]))lastB=i;
      const d=Math.abs(lastA-lastB);
      if(lastA>=0&&lastB>=0&&d<=20&&lastA!==lastB&&(!best||d<best.d))best={a:lastA,b:lastB,d};
    }
    return best?[{label,reason,lines:[best.a+1,best.b+1],witness:[lines[best.a].trim().slice(0,180),lines[best.b].trim().slice(0,180)]}]:[];
  });
}
  function contextFlags(masked){
  const out=[],stack=[];let importDepth=0,braceDepth=0,rustTestDepth=null,rustTestPending=false;
  for(const line of masked.code){
    const t=line.trim(),d=t.match(/^#\s*(if|ifdef|ifndef|elif|else|endif)\b(.*)/);
    if(d){const [,op,arg]=d;if(op==='endif')stack.pop();else if(op==='else'||op==='elif'){if(stack.length)stack[stack.length-1]=op==='elif'&&/\b(?:[A-Z0-9_]+_TEST(?:ING)?|UNIT_TESTS?)\b/.test(arg)&&!arg.includes('!');}else stack.push(op!=='ifndef'&&/\b(?:[A-Z0-9_]+_TEST(?:ING)?|UNIT_TESTS?)\b/.test(arg)&&!arg.includes('!'));}
    const imported=importDepth>0||/^(?:import\b|from\s+\S+\s+import\b|use\s+[\w:{]|#\s*include\b|package\s+\w|using\s+namespace\b)/.test(t);
    if(imported)importDepth=Math.max(0,importDepth+(t.match(/[({]/g)||[]).length-(t.match(/[)}]/g)||[]).length);
    const declaration=/^(?:(?:export|public|private|protected|static|readonly|declare|pub|async)\s+)*(?:interface|type|typedef|struct|enum|class|namespace)\b/.test(t)||/^[\w$]+\??:\s*[\w<>{[(]/.test(t)||/^(?:[\w:<>*]+\s+){1,5}[\w$]+\s*(?:;|=\s*(?:null(?:ptr)?|undefined|false|true|0|\{\})\s*;)/.test(t);
    const operation=!imported&&!d&&!declaration&&(/\b(?:if|else|for|while|switch|match|return|throw|await|yield|goto|break|continue)\b/.test(t)||/(?:[A-Za-z_$][\w$]*(?:::\w+|\.\w+|->\w+)*\s*\(|[+\-*/%&|^]=|[=!<>]=|(?:<<|>>)|\+\+|--)/.test(t));
    if(/^#\s*\[\s*(?:cfg\s*\(\s*test\s*\)|test)\s*\]/.test(t))rustTestPending=true;
    const braces=(t.match(/\{/g)||[]).length-(t.match(/\}/g)||[]).length;
    const rustTest=rustTestPending||rustTestDepth!==null;
    if(rustTestPending&&t.includes('{')){rustTestDepth=braceDepth;rustTestPending=false;}
    out.push({test:stack.some(Boolean)||rustTest,scaffold:!!(imported||d||declaration),operation});
    braceDepth+=braces;if(rustTestDepth!==null&&braceDepth<=rustTestDepth)rustTestDepth=null;
  }return out;
}
  function vocabularyRegions(masked){
  if(!masked)return [];
  const {code}=masked, width=24, flags=contextFlags(masked);
  const noise=new Set("function return const let var class this super new throw catch try finally typeof instanceof undefined null true false async await import export default from static public private protected extends implements interface void string number boolean object Array Object String Number Math Promise Map Set if else for while switch case break continue def self None True False elif except pass lambda with yield assert print range len int float str bool list dict tuple set get set has add value values data item items result results index length name type key keys text element node options props state event error message source target".toLowerCase().split(" "));
  const rows=[],df=new Map();
  for(let i=0;i<code.length;i+=width){
    const terms=new Map();let tokens=0,active=0;
    for(const line of code.slice(i,i+width)){
      if(!line.trim())continue;active++;
      for(const m of line.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)){
        const raw=m[0],n=raw.toLowerCase();tokens++;
        if(n.length<4||n.length>64||noise.has(n)||n.startsWith("__")||/^[A-Z0-9_]{12,}$/.test(raw)||!/[aeiouy]/.test(n))continue;
        const parts=raw.replace(/([a-z0-9])([A-Z])/g,"$1 $2").split(/[\s_$]+/).filter(Boolean);
        if(parts.every(p=>noise.has(p.toLowerCase())))continue;
        const existing=terms.get(n);
        if(existing)existing.count++;else terms.set(n,{raw,count:1});
      }
    }
    for(const n of terms.keys())df.set(n,(df.get(n)||0)+1);
    rows.push({start:i+1,end:Math.min(i+width,code.length),active,tokens,terms});
  }
  const eligible=rows.filter(r=>r.tokens>=20&&r.active>=4&&r.terms.size>=6);
  if(eligible.length<2)return [];
  const n=rows.length;
  for(const r of eligible){
    const weight=k=>Math.log((n+1)/((df.get(k)||1)+1))+0.5;
    const terms=[...r.terms].sort((a,b)=>weight(b[0])-weight(a[0])||b[1].raw.length-a[1].raw.length);
    const rarity=terms.reduce((v,[k])=>v+weight(k),0)/terms.length;
    const density=r.terms.size/r.tokens;
    // Unique terms matter more than repetition; shrink small samples.
    const shapes=new Map();let statements=0;
    for(const line of code.slice(r.start-1,r.end)){
      const t=line.trim();if(!t||/^[{}();,]+$/.test(t))continue;
      const shape=t.replace(/[A-Za-z_$][A-Za-z0-9_$]*/g,'i').replace(/\b\d+(?:\.\d+)?\b/g,'n').replace(/\s+/g,'');
      shapes.set(shape,(shapes.get(shape)||0)+1);statements++;
    }
    const repeated=statements?Math.max(...shapes.values())/statements:0;
    const structuralDiversity=statements?shapes.size/statements:0;
    r.score=rarity*density*Math.min(1,r.terms.size/14)*Math.min(1,r.tokens/45)*(0.25+0.75*structuralDiversity)*(1-0.55*repeated);
    const context=flags.slice(r.start-1,r.end).filter((_,i)=>code[r.start-1+i].trim());
    const frac=k=>context.filter(x=>x[k]).length/Math.max(1,context.length);
    r.score*= (1-0.72*frac('test'))*(1-0.65*frac('scaffold'))*(0.5+0.5*Math.min(1,frac('operation')*2));
    r.context=frac('test')>.5?'test':frac('scaffold')>.5?'declaration/import':'implementation candidate';
    r.repeatedShape=+repeated.toFixed(3);
    r.density=+density.toFixed(3);r.rarity=+rarity.toFixed(3);
    r.clues=terms.slice(0,5).map(x=>x[1].raw);
  }
  const ranked=eligible.sort((a,b)=>b.score-a.score||a.start-b.start);
  const selected=[],limit=Math.min(6,Math.max(1,Math.ceil(eligible.length/4)));
  while(ranked.length&&selected.length<limit){
    let best=0,bestScore=-1;
    for(let i=0;i<ranked.length;i++){
      const r=ranked[i],overlap=selected.reduce((max,x)=>{let shared=0;for(const k of r.terms.keys())if(x.terms.has(k))shared++;return Math.max(max,shared/Math.max(1,Math.min(r.terms.size,x.terms.size)));},0);
      const near=selected.some(x=>Math.abs(x.start-r.start)<=width);
      const score=r.score*(1-0.35*overlap)*(near?0.8:1);
      if(score>bestScore){bestScore=score;best=i;}
    }
    selected.push(ranked.splice(best,1)[0]);
  }
  return selected.map((r,i)=>({start:r.start,end:r.end,rank:i+1,score:+r.score.toFixed(3),density:r.density,rarity:r.rarity,repeatedShape:r.repeatedShape,context:r.context,clues:r.clues}));
}
  function relatedPaths(entry,text){
    const parent=entry.path.split('/').slice(0,-1), candidates=new Map(),paths=new Set(snapshot.entries.filter(x=>x.type==='blob').map(x=>x.path));
    function add(spec,line){if(!spec||/^(?:https?:|#|\/)/i.test(spec))return;let parts=spec.startsWith('.')?parent.slice():[];for(const p of spec.split('/')){if(p==='.'||!p)continue;if(p==='..'){if(!parts.length)return;parts.pop();}else parts.push(p);}let p=parts.join('/');for(const q of [p,p+'.py',p+'.js',p+'.ts',p+'.tsx',p+'/__init__.py',p+'/index.js',p+'/index.ts'])if(paths.has(q)&&q!==entry.path&&!candidates.has(q)){candidates.set(q,line);break;}}
    const lines=text.split('\n');for(let i=0;i<lines.length&&candidates.size<20;i++){const l=lines[i];const inc=l.match(/^\s*#\s*(?:import|include)\s*"([^"]+)"/);if(inc){add('./'+inc[1],i+1);if(![...candidates.values()].includes(i+1)){const matches=[...paths].filter(p=>p.endsWith('/'+inc[1])||p===inc[1]);if(matches.length===1&&matches[0]!==entry.path)candidates.set(matches[0],i+1);}}for(const m of l.matchAll(/(?:from\s+|import\s*|require\s*\(\s*)["']([^"']+)["']/g))if(m[1].startsWith('.'))add(m[1],i+1);const py=l.match(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/);if(py){const p=py[1]||py[2];if(!p.startsWith('.'))add(p.replace(/\./g,'/'),i+1);else{const leading=p.match(/^\.+/)[0].length;add('./'+'../'.repeat(leading-1)+p.slice(leading).replace(/\./g,'/'),i+1);}}
      if(/\.md$/i.test(entry.path))for(const m of l.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g))add('./'+m[1],i+1);
    }return [...candidates].map(([path,line])=>({path,line}));
  }
  async function openFile(entry,jump=null){
    if(!snapshot)return;const s=snapshot,g=generation,f=++fileGeneration,t=performance.now();current={entry,text:null,loading:true};atlasMode=false;raw=false;renderNav();renderReader();
    if(entry.size!==null&&entry.size>FILE_LIMIT){current={entry,error:'File exceeds '+FILE_LIMIT+' bytes. Open native GitHub.'};renderReader();return;}
    if(entry.mode==='120000'){current={entry,error:'Symlink; use native GitHub to inspect its target.'};renderReader();return;}
    try{const {obj,source}=await loadBlob(s,entry);
      if(g!==generation||f!==fileGeneration||snapshot?.commit!==s.commit)return;
      const previous=sourceIndex.get(entry.path);const ix=previous?.structureVersion===indexVersion(entry.path)?previous:indexFile(entry,obj.text);if(ix!==previous){sourceIndex.set(entry.path,ix);refEpoch++;if(ix.sourceScanned)void persistIndex(s);}
      if(jump?.nativeReference){const line=nativeReferenceLine(obj.text,jump.term,jump.nativeReference);log('native-ref-jump',{path:entry.path,term:jump.term,verifiedLine:line});jump=line?{line,term:jump.term}:null;}
      const {mechanisms,links,regions}=ix;
      current={entry,text:obj.text,...ix,source,jump};if(jump&&/\.(md|markdown)$/i.test(entry.path))raw=true;if(jump){const line=Math.max(1,Math.min(ix.lines,jump.line||1));current.activeRegion={start:jump.range?.[0]||Math.max(1,line-8),end:jump.range?.[1]||Math.min(ix.lines,line+15)};}renderReader();renderNav();
      log('file-open',{path:entry.path,source,elapsedMs:Math.round(performance.now()-t),characters:obj.text.length,candidates:mechanisms.length,links:links.length,vocabularyRegions:regions.length});
    }catch(e){if(g===generation&&f===fileGeneration){current={entry,error:String(e.message||e)};renderReader();log('file-error',{path:entry.path,message:current.error});}}
  }
  function githubURL(path=''){return 'https://github.com/'+pathURL(snapshot.repo)+(path?'/blob/'+snapshot.commit+'/'+pathURL(path):'/tree/'+snapshot.commit);}
  function inline(parent,s,base=null){
    let end=0;for(const m of s.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g)){
      parent.append(document.createTextNode(s.slice(end,m.index)));
      if(m[3]!==undefined)parent.append(el('code',m[3]));
      else if(m[4]!==undefined)parent.append(el('strong',m[4]));
      else{let url;try{url=new URL(m[2],base||githubURL(current?.entry.path||''));}catch{}if(url&&['http:','https:'].includes(url.protocol)){const a=el('a',m[1]);a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.onclick=e=>{if(url.origin!=='https://github.com'||!snapshot)return;const prefix='/' + snapshot.repo+'/blob/'+snapshot.commit+'/';if(!url.pathname.startsWith(prefix))return;let p;try{p=decodeURIComponent(url.pathname.slice(prefix.length));}catch{return;}const x=snapshot.entries.find(x=>x.path===p&&x.type==='blob');if(x){e.preventDefault();openFile(x);}};parent.append(a);}else parent.append(document.createTextNode(m[1]));}
      end=m.index+m[0].length;
    }parent.append(document.createTextNode(s.slice(end)));
  }
  // Shared lightweight, DOM-only Markdown renderer. Raw HTML remains text.
  function markdown(text,base=null){
    const doc=el('div',undefined,'content'),lines=text.split(/\r?\n/);let fence=null,buf=[],list=null,listKind='';
    const rich=(node,value)=>inline(node,value,base);
    const cells=line=>{
      const t=line.trim().replace(/^\|/,'').replace(/\|$/,'');const out=[];let cell='',ticks=0;
      for(let i=0;i<t.length;i++){const c=t[i];if(c==='\\'&&t[i+1]==='|'){cell+='|';i++;continue;}if(c==='\x60'){let j=i;while(t[j]==='\x60')j++;const n=j-i;if(!ticks)ticks=n;else if(ticks===n)ticks=0;cell+=t.slice(i,j);i=j-1;continue;}if(c==='|'&&!ticks){out.push(cell.trim());cell='';}else cell+=c;}out.push(cell.trim());return out;
    };
    const separator=l=>l.includes('|')&&cells(l).every(v=>/^:?-{3,}:?$/.test(v));
    for(let i=0;i<lines.length;i++){
      const l=lines[i];
      if(fence!==null){if(new RegExp('^\\s*'+fence[0]+'{'+fence.length+',}\\s*$').test(l)){doc.append(el('pre',buf.join('\n')));fence=null;buf=[];}else buf.push(l);continue;}
      const f=l.match(/^\s*(\x60{3,}|~{3,})/);if(f){fence=f[1];list=null;continue;}
      if(l.includes('|')&&i+1<lines.length&&separator(lines[i+1])){
        const headers=cells(l),align=cells(lines[i+1]);if(headers.length===align.length){
          const wrap=el('div',undefined,'md-table'),table=el('table'),head=el('thead'),row=el('tr'),body=el('tbody');
          const add=(tr,tag,values)=>{for(let j=0;j<headers.length;j++){const cell=el(tag);rich(cell,values[j]||'');cell.style.textAlign=align[j].endsWith(':')?(align[j].startsWith(':')?'center':'right'):'left';tr.append(cell);}};
          add(row,'th',headers);head.append(row);table.append(head,body);i++;
          while(i+1<lines.length&&lines[i+1].trim()&&lines[i+1].includes('|')){const tr=el('tr');add(tr,'td',cells(lines[++i]));body.append(tr);}
          wrap.append(table);doc.append(wrap);list=null;continue;
        }
      }
      const h=l.match(/^(#{1,6})\s+(.+)$/);if(h){const x=el('h'+Math.min(h[1].length,4));rich(x,h[2]);doc.append(x);list=null;continue;}
      const item=l.match(/^\s*(?:([-*+])|(\d+)[.)])\s+(.+)$/);
      if(item){const kind=item[2]?'ol':'ul';if(!list||listKind!==kind){list=el(kind);listKind=kind;if(item[2])list.start=Number(item[2]);doc.append(list);}const li=el('li');rich(li,item[3]);list.append(li);continue;}
      list=null;if(!l.trim())continue;
      if(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(l)){doc.append(el('hr'));continue;}
      if(/^\s*>/.test(l)){const q=el('blockquote');rich(q,l.replace(/^\s*>\s?/,''));doc.append(q);continue;}
      const p=el('p');rich(p,l);doc.append(p);
    }if(fence!==null)doc.append(el('pre',buf.join('\n')));return doc;
  }
  function glossaryMarks(parent,lines,a,b,glossary){
 const hits=new Map();
 for(const t of glossary)for(const line of t.occurrences||[t.line]){if(line<=a||line>b)continue;let x=hits.get(line);if(!x)hits.set(line,x=[]);x.push(t);}
 let buf='';const flush=()=>{if(buf){parent.append(document.createTextNode(buf));buf='';}};
 for(let i=a;i<b;i++){
  const line=lines[i],terms=hits.get(i+1)||[],ranges=[];
  for(const t of terms){const raw=t.kind==='comment'?t.label:t.raw;if(!raw)continue;let j=0;while((j=line.indexOf(raw,j))!==-1){const end=j+raw.length,word=c=>/[A-Za-z0-9_$]/.test(c||'');if(t.kind==='comment'||t.kind==='heading'||t.kind==='key'||(!word(line[j-1])&&!word(line[end])))ranges.push({start:j,end,t});j=end;}}
  ranges.sort((x,y)=>x.start-y.start||y.end-x.end);let at=0;
  for(const r of ranges){if(r.start<at)continue;buf+=line.slice(at,r.start);flush();const mark=el('span',line.slice(r.start,r.end),'source-term');mark.title=r.t.label;parent.append(mark);at=r.end;}
  buf+=line.slice(at)+(i<b-1?'\n':line===''?'\u200b':'');
 }flush();
}
  // Shared by legend counts and filter navigation: touching or overlapping
  // intervals form one contiguous source block, independent of rendering.
  function contiguousRanges(ranges){
    const sorted=ranges.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),merged=[];
    for(const r of sorted){const last=merged.at(-1);if(last&&r[0]<=last[1]+1)last[1]=Math.max(last[1],r[1]);else merged.push(r.slice());}
    return merged;
  }
  function focusRanges(f,keys){
 const selected=new Set(keys||[]),ranges=[];
 if(selected.has('lexical'))for(const r of f.regions||[])ranges.push([r.start,r.end]);
 for(const r of f.blocks||[])if(selected.has('block:'+r.kind))ranges.push([r.start,r.end]);
 for(const r of f.roles||[])if(selected.has('role:'+r.kind)||r.secondary&&selected.has('role:'+r.secondary.kind))ranges.push([r.start,r.end]);
 return contiguousRanges(ranges);
}
  // Conditional directive families are one investigation unit, even when
  // branch bodies are far apart. Nested conditions retain their own identity;
  // a header guard must not swallow every define/import inside the header.
  function directiveGroups(f){
    const ranges=focusRanges(f,['block:directive']),path=f.entry?.path||'';
    if(!/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm|swift)$/i.test(path))return ranges.map(r=>({start:r[0],end:r[1],parts:[r]}));
    const lines=f.text.split('\n'),stack=[],groups=[],ordinary=[];
    const group=parts=>({start:parts[0][0],end:parts.at(-1)[1],parts});
    for(const [a,b] of ranges){
      for(let i=a;i<=b;i++){
        const start=i,op=lines[i-1]?.match(/^\s*#\s*(if|ifdef|ifndef|elif|elseif|elifdef|elifndef|else|endif)\b/)?.[1];
        while(i<b&&/\\\s*$/.test(lines[i-1]||''))i++;
        const part=[start,i];
        if(/^(?:if|ifdef|ifndef)$/.test(op||'')){stack.push([part]);continue;}
        if(/^(?:elif|elseif|elifdef|elifndef|else|endif)$/.test(op||'')&&stack.length){
          stack.at(-1).push(part);if(op==='endif')groups.push(group(stack.pop()));continue;
        }
        ordinary.push(part);
      }
    }
    // A malformed/unclosed family is not a proven logical unit.
    for(const parts of stack)ordinary.push(...parts);
    for(const r of contiguousRanges(ordinary))groups.push(group([r]));
    return groups.sort((a,b)=>a.start-b.start||a.end-b.end);
  }
  function directiveStep(groups,anchor,direction){
    if(!groups.length)return null;
    const inside=groups.findIndex(g=>g.parts.some(([a,b])=>anchor>=a&&anchor<=b));
    if(inside>=0)return groups[(inside+direction+groups.length)%groups.length];
    return direction>0?(groups.find(g=>g.start>anchor)||groups[0]):([...groups].reverse().find(g=>g.start<anchor)||groups.at(-1));
  }
  function configurationSymbols(f,groups=directiveGroups(f)){
    if(!/\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm)$/i.test(f.entry?.path||''))return [];
    const lines=f.text.split('\n'),map=new Map();
    for(const g of groups){
      const symbols=new Set();
      for(const [a,b] of g.parts){
        const head=lines[a-1]?.match(/^\s*#\s*(?:if|ifdef|ifndef|elif|elifdef|elifndef)\b(.*)/);
        if(!head)continue;
        const condition=[head[1],...lines.slice(a,b)].join(' ').replace(/\/\*.*?\*\//g,' ').replace(/\/\/.*$/,' ').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,' ').replace(/\b(?:0[xX][0-9a-fA-F]+|\d+)[uUlL]*\b/g,' ');
        for(const m of condition.matchAll(/\b[A-Za-z_]\w*\b/g))if(!/^(?:defined|true|false|and|or|not)$/.test(m[0]))symbols.add(m[0]);
      }
      for(const name of symbols){let row=map.get(name);if(!row)map.set(name,row={name,groups:[]});row.groups.push(g);}
    }
    return [...map.values()].sort((a,b)=>b.groups.length-a.groups.length||a.name.localeCompare(b.name));
  }
  // A file-wide index of the currently selected structural category.
  // Rank default scope landmarks by witnessed calls and source span, not rare nouns.
  function sourceIndexRows(f,keys,functions,containers,symbols,logicalDirectives){
    const roles=f.roles||[],selected=new Set(keys),out=[],seen=new Set(),roleByStart=new Map(roles.map(r=>[r.start,r])),uses=new Map();
    for(const u of functions)for(const [raw] of u.refs||[]){const name=raw.split(/\.|->|::/).at(-1);if(name===u.name)continue;if(!uses.has(name))uses.set(name,new Set());uses.get(name).add(u.start);}
    function add(row){const id=row.kind+'|'+row.start+'|'+row.name;if(!seen.has(id)){seen.add(id);out.push(row);}}
    function scope(u,kind='function'){
      const role=roleByStart.get(u.start),up=uses.get(u.name)?.size||0,down=u.refs?.length||0,span=u.end-u.start+1;
      const label=role?[role.kind,role.secondary?.kind].filter(Boolean).map(k=>ROLE_LABELS[k]||k).join(' / '):u.declaration||u.label||'';
      return {kind,name:u.name,start:u.start,end:u.end,detail:[label,span+' lines',down?down+' call names':'',up?up+' local caller-name matches':''].filter(Boolean).join(' · '),score:Math.log1p(span)+1.5*Math.log1p(down)+1.3*Math.log1p(up),role:role?.kind,terms:(u.refs||[]).map(x=>x[0]).join(' ')};
    }
    if(!selected.size){for(const u of functions)add(scope(u));for(const u of containers)add(scope(u,'type'));return out.sort((a,b)=>b.score-a.score||a.start-b.start);}
    if(selected.has('block:directive')){
      for(const t of symbols)add({kind:'config',name:t.name,start:t.groups[0].start,end:t.groups[0].parts[0][1],count:t.groups.length,detail:t.groups.length+' conditional families',groups:t.groups});
      // Include ordinary imports/defines and other nonconditional directives in the full index.
      for(const g of logicalDirectives){
        if(symbols.some(t=>t.groups.includes(g)))continue;
        const head=f.text.split('\n')[g.start-1]?.trim()||'Directive';
        add({kind:'directive',name:head.slice(0,110),start:g.start,end:g.parts[0][1],detail:g.parts.length+' directive spans'});
      }
    }
    for(const u of functions){
      const r=roleByStart.get(u.start);
      if(selected.has('block:function')||r&&(selected.has('role:'+r.kind)||r.secondary&&selected.has('role:'+r.secondary.kind)))add(scope(u));
    }
    if(selected.has('block:type'))for(const u of containers)add(scope(u,'type'));
    const sourceLines=f.text.split('\n');
    for(const b of f.blocks||[]){
      if(!selected.has('block:'+b.kind)||b.kind==='directive'||b.kind==='function'&&functions.length||b.kind==='type'&&containers.length)continue;
      const raw=sourceLines[b.start-1]?.trim()||b.kind;
      add({kind:b.kind,name:raw.slice(0,110),start:b.start,end:b.end,detail:(b.end-b.start+1)+' lines'});
    }
    return out.sort((a,b)=>Number(b.kind==='config')-Number(a.kind==='config')||(a.kind==='config'&&b.kind==='config'?b.count-a.count||a.name.localeCompare(b.name):a.start-b.start));
  }
  // Source containment projection, not a control-flow graph or runtime trace.
  // C/C++ syntax and source faces: one explicit input dependency.
  const pocketSyntax=(({callableName})=>{
  function blockletSupported(path){return /\.(?:c|h|cc|cpp|cxx|hpp|hxx|cu|cuh|m|mm)$/i.test(path||'');}
  function blockletTree(lines,scope){
    const src=lines.slice(scope.start-1,scope.end).join('\n'),tokens=[],pairs=new Map(),stack=[];
    if(src.length>180000)return {error:'Scope too large for blocklet preview'};
    const re=/^[ \t]*#[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?:u8|u|U|L)?R"([^\s()\\]{0,16})\([\s\S]*?\)\1"|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[A-Za-z_$][\w$]*|(?:0[xX][\da-fA-F]+|\d+)(?:[uUlLfF]+)?|::|->|\+\+|--|<<=|>>=|[+\-*/%&|^]=|==|!=|<=|>=|&&|\|\||<<|>>|[^\s]/gm;
    let line=scope.start,offset=0,m;
    const newlines=x=>(x.match(/\n/g)||[]).length,fail=msg=>{throw new Error(msg);};
    try{
      while((m=re.exec(src))){
        line+=newlines(src.slice(offset,m.index));let v=m[0],start=m.index,end=re.lastIndex,at=line;
        if(/^\s*#/.test(v)){while(/\\\s*$/.test(v)&&end<src.length){const e=src.indexOf('\n',end+1);end=e<0?src.length:e;v=src.slice(start,end);}re.lastIndex=end;}
        line+=newlines(v);offset=end;if(/^\/[/*]/.test(v))continue;
        const directive=/^\s*#/.test(v),t={v:v.trim(),start,end,line:at,last:line,directive},i=tokens.length;tokens.push(t);
        if(!directive&&/^[({\[]$/.test(v))stack.push(i);
        else if(!directive&&/^[)}\]]$/.test(v)){const open=stack.pop();if(open===undefined||'({['.indexOf(tokens[open].v)!==')}]'.indexOf(v))fail('Unbalanced delimiters');pairs.set(open,i);}
        if(tokens.length>36000)fail('Scope too large for blocklet preview');
      }
      if(stack.length)fail('Unbalanced delimiters');
      const n=tokens.length,at=i=>tokens[i]?.v,op=i=>tokens[i]?.directive?tokens[i].v.match(/^#\s*(\w+)/)?.[1]:'',source=(a,b)=>{
        let out='',last=tokens[a].start;
        for(let k=a;k<=b;k++){const t=tokens[k];out+=src.slice(last,t.start).replace(/\s+/g,' ')+src.slice(t.start,t.end);last=t.end;}
        return out.trim();
      };
      const make=(kind,label,a,b,children=[])=>({kind,label,start:tokens[a].line,end:tokens[b].last,children,id:kind+':'+tokens[a].start});
      const close=i=>{const j=pairs.get(i);if(j===undefined)fail('Unresolved delimiter');return j;};
      function callsIn(a,b){
        const found=[],parents=[];
        for(let j=a;j<=b;j++){
          if(at(j)!=='('||j===a)continue;
          const end=close(j);if(end>b)continue;
          let k=j-1;if(!/^[A-Za-z_$][\w$]*$/.test(at(k)||'')||/^(?:if|for|while|switch|sizeof|alignof|decltype|typeof|return|throw|new|delete|static_cast|dynamic_cast|reinterpret_cast|const_cast|noexcept|__attribute__)$/.test(at(k))||!callableName(at(k)))continue;
          while(k>=a+2&&/^(?:\.|->|::)$/.test(at(k-1))&&/^[A-Za-z_$][\w$]*$/.test(at(k-2)))k-=2;
          const name=source(k,j-1).replace(/\s+/g,''),node=make('call',name+'()',k,end);node.raw=name;node.tokenEnd=end;
          // Keep exact argument witnesses, splitting only at top-level commas.
          // Angle brackets may be templates; do not split ambiguous calls.
          const args=[];let begin=j+1,valid=true;
          for(let q=j+1;q<end;q++){
            if(/^[({\[]$/.test(at(q))){q=close(q);continue;}
            if(at(q)==='<'||at(q)==='>'||tokens[q].directive){valid=false;break;}
            if(at(q)===','){if(q===begin){valid=false;break;}args.push(src.slice(tokens[begin].start,tokens[q-1].end).trim());begin=q+1;}
          }
          if(valid&&begin<end)args.push(src.slice(tokens[begin].start,tokens[end-1].end).trim());else if(begin===end&&args.length)valid=false;
          if(valid)node.args=args;
          node.witness=src.slice(tokens[k].start,tokens[end].end);
          while(parents.length&&parents.at(-1).end<j)parents.pop();
          if(parents.length&&end<=parents.at(-1).end)parents.at(-1).node.children.push(node);else found.push(node);
          parents.push({end,node});
        }return found;
      }
      function leaf(a,b){
        const raw=source(a,b).replace(/;\s*$/,''),calls=callsIn(a,b),exit=/^(?:return|break|continue|goto|throw|co_return)\b/.test(raw);
        if(!exit&&calls.length===1&&calls[0].id==='call:'+tokens[a].start&&calls[0].tokenEnd===b-1)return calls[0];
        const state=/(?:^|[^=!<>])=(?!=)|\+\+|--|[+\-*/%&|^]=|<<=|>>=/.test(raw);
        return make(exit?'exit':state?'state':calls.length?'expression':'statement',raw||';',a,b,calls);
      }
      let i=0,depth=0;
      function sequence(stop){const out=[];while(i<n&&!stop()){const before=i;out.push(statement());if(i<=before)fail('No statement progress');}return out;}
      function body(){
        if(at(i)==='{'){const a=i++,end=close(a),children=sequence(()=>i===end);if(i!==end)fail('Scope boundary mismatch');i++;return children;}
        if(i>=n||at(i)==='}')fail('Conditional body crosses an unsupported boundary');
         if(tokens[i].directive){
           // A preprocessor selection may supply exactly one statement for
           // an if body. Reject empty/multistatement arms: scope is ambiguous.
           if(!/^#\s*(?:if|ifdef|ifndef)\b/.test(at(i)))fail('Conditional body crosses an unsupported boundary');
           const selected=statement();
           if(selected.kind!=='choice'||selected.children.some(b=>b.kind!=='compile'||b.children.length!==1))fail('Ambiguous conditional preprocessor body');
           return [selected];
         }
         return [statement()];
      }
      function header(){const a=i;if(at(i)!=='(')fail('Unsupported control header');const end=close(i);i=end+1;return source(a,end);}
      function branch(a,label,kind='branch'){const children=body();return make(kind,label,a,i-1,children);}
      function statement(){
        if(++depth>90)fail('Nesting limit');
        try{
          const a=i,t=at(i);if(t===undefined||t==='}')fail('Unexpected scope end');
          if(tokens[i].directive){
            const first=op(i);
            if(/^(?:if|ifdef|ifndef)$/.test(first)){
              const branches=[];
              for(;;){const start=i++,label=at(start),children=sequence(()=>/^(?:elif|elifdef|elifndef|else|endif)$/.test(op(i)||''));
                branches.push(make('compile',label,start,Math.max(start,i-1),children));
                if(op(i)==='endif'){i++;break;}if(!/^(?:elif|elifdef|elifndef|else)$/.test(op(i)||''))fail('Unclosed compile-time branch');
              }return make('choice','Compile-time alternatives',a,i-1,branches);
            }
            if(/^(?:else|elif|elifdef|elifndef|endif)$/.test(first))fail('Unmatched compile-time branch');
            i++;return make('compile',t,a,a);
          }
          if(t==='if'){
            const branches=[];
            for(;;){const start=i++;let label=branches.length?'else if':'if';
              if(at(i)==='constexpr'||at(i)==='consteval')label+=' '+at(i++);
              label+=' '+header();branches.push(branch(start,label));
              if(at(i)!=='else')break;
              const e=i++;if(at(i)==='if')continue;branches.push(branch(e,'else'));break;
            }return make('choice','Conditional',a,i-1,branches);
          }
          if(/^(?:for|while|switch)$/.test(t)){i++;const label=t+' '+header();return branch(a,label,t==='switch'?'switch':'loop');}
          if(t==='do'){i++;const children=body();if(at(i++)!=='while')fail('Unclosed do/while');const label='do · while '+header();if(at(i++)!==';')fail('Unclosed do/while');return make('loop',label,a,i-1,children);}
          if(t==='case'||t==='default'){
            i++;let ternary=0;while(i<n){if(at(i)==='?')ternary++;else if(at(i)===':'){if(!ternary)break;ternary--;}if(/^[({\[]$/.test(at(i)))i=close(i);i++;}
            if(at(i)!==':')fail('Unclosed case label');const label=source(a,i++);
            const children=sequence(()=>i>=n||at(i)==='}'||at(i)==='case'||at(i)==='default'||/^(?:else|elif|elifdef|elifndef|endif)$/.test(op(i)||''));
            return make('case',label,a,i-1,children);
          }
          if(t==='{'){const children=body();return make('scope','Scope',a,i-1,children);}
          if(t==='try'){i++;const branches=[branch(a,'try')];while(at(i)==='catch'){const b=i++;branches.push(branch(b,'catch '+header()));}return make('choice','Exception handlers',a,i-1,branches);}
          if(/^[A-Za-z_$][\w$]*$/.test(t)&&at(i+1)===':'){i+=2;return make('statement',t+':',a,i-1);}
          while(i<n){
            if(at(i)===';'){i++;return leaf(a,i-1);}
            if(tokens[i].directive||at(i)==='}')fail('Statement crosses an unsupported boundary near L'+tokens[i].line);
            if(/^[({\[]$/.test(at(i)))i=close(i);i++;
          }fail('Unterminated statement');
        }finally{depth--;}
      }
      while(i<n&&at(i)!=='{'){if(/^[([]$/.test(at(i)))i=close(i);i++;}
      if(i>=n)fail('No braced function body');
      const root=i,end=close(root),children=body();
      if(i!==n&&!(i===n-1&&at(i)===';'))fail('Unsupported trailing source after body');
      return {children,start:tokens[root].line,end:tokens[end].last};
    }catch(e){return {error:String(e.message||e)};}
  }
  // Compact presentation only. Never rewrite the stored source witness.
  function blockletFace(n){
    const raw=n.label,face={text:raw,glyph:'',type:'',typeName:''};
    const parens=t=>t.startsWith('(')&&t.endsWith(')')?t.slice(1,-1).trim():t;
    if(n.kind==='branch'){
      face.glyph='◇';
      if(/^else\s+if\b/.test(raw)){face.glyph='◇↳';face.text=parens(raw.replace(/^else\s+if\s+/,'').trim());}
      else if(/^if\b/.test(raw)){face.text=parens(raw.replace(/^if\s+/, '').trim());}
      return face;
    }
    if(n.kind==='switch'){face.glyph='◈';face.text=parens(raw.replace(/^switch\s+/,''));return face;}
    if(n.kind==='case'){face.glyph='◇';face.text=raw.replace(/^case\s+/,'').replace(/:\s*$/,'');return face;}
    if(n.kind==='loop'){face.glyph=raw.startsWith('do ·')?'↻↩':'↻';face.text=parens(raw.replace(/^(?:do · while|for|while)\s+/,''));return face;}
    if(n.kind==='call'){face.glyph='↓';return face;}
    if(n.kind==='scope'){face.glyph='▣';return face;}
    if(n.kind==='exit'){face.glyph='↩';return face;}
    if(n.kind==='compile'){face.glyph='';return face;}
    // Only strip a recognized declaration prefix. The variable, initializer,
    // pointer/array shape and source jump survive; ambiguous types stay verbatim.
    if(n.kind==='state'||n.kind==='statement'||n.kind==='expression'){
      const m=raw.match(/^((?:(?:static|extern|register|thread_local|constexpr|consteval|constinit|const|volatile|mutable|inline)\s+)*)(?:(unsigned|signed)\s+)?(bool|_Bool|char(?:8_t|16_t|32_t)?|wchar_t|short(?:\s+int)?|long(?:\s+long)?(?:\s+int|\s+double)?|int|float|double|u?int(?:8|16|32|64)_t|size_t|ptrdiff_t|auto)(?=\s|[*&])((?:\s*(?:const|volatile)\b|\s*[*&])*)\s*([A-Za-z_$][\w$]*)(?=\s*(?:$|=|\[|\{|,))/);
      if(m){
        const base=m[3],shape=m[4].replace(/\b(?:const|volatile)\b|\s/g,''),rest=raw.slice(m[0].length),name=m[5];
        const width=base.match(/^(u?)int(8|16|32|64)_t$/);
        face.type=(width?(width[1]?'u':'i')+width[2]:/^(?:bool|_Bool)$/.test(base)?'T/F':/char/.test(base)?'A–Z':/float|double/.test(base)?'0.0':base==='auto'?'?':m[2]==='unsigned'?'u#':'#')+shape;
        face.typeName=[m[1].trim(),m[2],base,m[4].trim()].filter(Boolean).join(' ');
        face.text=name+rest;
        // Initializers remain visible; an uninitialized declaration needs no write glyph.
        face.glyph='';return face;
      }
    }
    if(n.kind==='state')face.glyph='↔';
    return face;
  }
  // Lossless source-witness compression; no inferred equivalence or ranking.

    return Object.freeze({supported:blockletSupported,parse:blockletTree,face:blockletFace});
  })({callableName});
  // Source-witnessed recognizers: depends only on Syntax.face.
  const pocketSketches=(({face})=>{
    const blockletFace=face;
  function blockletWrite(n){
    if(n?.kind!=='state')return null;
    const m=n.label.match(/^([A-Za-z_$][\w$]*)\s*(\|=|&=|\^=|\+=|-=|=(?!=))\s*(.+)$/);
    if(!m||n.children.some(c=>c.kind!=='call'||c.children.length))return null;
    return {lhs:m[1],op:m[2],rhs:m[3],node:n};
  }
  function blockletSwitchTable(n){
    if(n.kind!=='switch'||n.children.length<2)return null;
    const rows=[];
    for(const c of n.children){
      if(c.kind!=='case'||c.children.length!==2||c.children[1].kind!=='exit'||c.children[1].label!=='break')return null;
      const w=blockletWrite(c.children[0]);if(!w||w.op!=='=')return null;
      rows.push({...w,branch:c,key:blockletFace(c).text});
    }
    if(!rows.every(r=>r.lhs===rows[0].lhs))return null;
    const members=rows.map(r=>r.rhs.match(/^([A-Za-z_$][\w$]*(?:->|\.))([A-Za-z_$][\w$]*)\(\)$/));
    const receiver=members.every(x=>x&&x[1]===members[0][1])?members[0][1]:'';
    return {lhs:rows[0].lhs,receiver,rows:rows.map((r,i)=>({...r,value:receiver?members[i][2]+'()':r.rhs}))};
  }
  function blockletGuardRun(ns,i){
    const rows=[];
    for(let j=i;j<ns.length;j++){
      const n=ns[j],b=n.kind==='choice'&&n.children.length===1?n.children[0]:null;
      if(!b||b.kind!=='branch'||!/^if\s+\(/.test(b.label)||b.children.length!==1)break;
      const w=blockletWrite(b.children[0]);if(!w||rows.length&&(w.lhs!==rows[0].lhs||w.op!==rows[0].op))break;
      rows.push({...w,branch:b,key:blockletFace(b).text});
    }
    return rows.length>=2?rows:null;
  }
  // A decision matrix is a projection of witnessed guarded writes, not an
  // evaluation of the program. Reject fall-through bodies and reordered axes.
  function blockletMatrix(n){
    if(n.kind!=='switch'||n.children.length<2)return null;
    const rows=[],columns=[],pending=[];
    let lhs='',op='';
    for(const c of n.children){
      if(c.kind!=='case')return null;
      pending.push(c);
      if(!c.children.length)continue;
      const body=c.children,tail=body.at(-1);
      if(tail.kind!=='exit'||tail.label!=='break')return null;
      const cells=new Map();
      for(const v of body.slice(0,-1)){
        const b=v.kind==='choice'&&v.children.length===1?v.children[0]:null;
        if(!b||b.kind!=='branch'||!/^if\s+\(/.test(b.label)||b.children.length!==1)return null;
        const w=blockletWrite(b.children[0]);if(!w||lhs&&(w.lhs!==lhs||w.op!==op))return null;
        lhs=w.lhs;op=w.op;const key=blockletFace(b).text;
        if(cells.has(key))return null;
        if(!columns.includes(key))columns.push(key);
        cells.set(key,{...w,branch:b});
      }
      rows.push({labels:pending.splice(0),cells,tail});
    }
    if(pending.length||columns.length<2||rows.length<2||rows.reduce((n,r)=>n+r.cells.size,0)<4)return null;
    // Do not silently discard ordering, even if the operator is commutative.
    for(const r of rows){const order=[...r.cells.keys()].map(k=>columns.indexOf(k));if(order.some((v,i)=>i&&v<order[i-1]))return null;}
    // A short cell key is backed by its exact observed expression. Normalize
    // matching numeric identifier/argument suffixes only if they equal the
    // guard's own numeric suffix. Keep all other characters unchanged.
    const templates=new Map(),byExact=new Map();
    for(const row of rows)for(const [key,w] of row.cells){
      const suffix=key.match(/^[A-Za-z_]+(\d+)$/)?.[1];
      let candidate=w.rhs;
      if(suffix!==undefined){
        candidate=candidate.replace(/\d+/g,(digits,offset,str)=>{
          if(digits!==suffix)return digits;
          const before=str[offset-1]||'',after=str[offset+digits.length]||'';
          return /[A-Za-z_]/.test(before)&&/[A-Za-z_]/.test(after)||before==='('&&after===')'?'§':digits;
        });
      }
      w.template=candidate;let g=templates.get(candidate);
      if(!g)templates.set(candidate,g={members:[],keys:new Set()});g.members.push(w);g.keys.add(key);
    }
    const legend=[];
    for(const row of rows)for(const [key,w] of row.cells){
      const group=templates.get(w.template);
      const pattern=group.keys.size>=2?w.template:w.rhs;
      if(!byExact.has(pattern)){const code=String.fromCharCode(65+legend.length);byExact.set(pattern,code);legend.push({code,pattern});}
      w.code=byExact.get(pattern);
    }
    if(legend.length>12)return null;
    return {lhs,op,columns,rows,legend};
  }
  // Each sketch is a source-backed projection. Preserve source order and
  // explicitly distinguish absent writes from false/zero assignments.
  function blockletCaseRows(n){
    if(n.kind!=='switch')return null;
    const rows=[],pending=[];
    for(let i=0;i<n.children.length;i++){
      const c=n.children[i];if(c.kind!=='case')return null;pending.push(c);
      if(!c.children.length)continue;
      const last=c.children.at(-1),ends=last.kind==='exit'&&last.label==='break';
      const next=n.children[i+1];
      const emptyDefault=next?.kind==='case'&&next.label==='default:'&&next.children.length===1&&next.children[0].kind==='exit'&&next.children[0].label==='break'&&i+1===n.children.length-1;
      if(!ends&&!emptyDefault)return null;
      rows.push({labels:pending.splice(0),body:ends?c.children.slice(0,-1):c.children,fallthrough:!ends});
    }
    return pending.length?null:rows;
  }
  function blockletAssignmentMatrix(n){
    const cases=blockletCaseRows(n);if(!cases||cases.length<2||cases.length>20)return null;
    const columns=[],rows=[];let total=0;
    for(const c of cases){
      const cells=new Map();
      for(const x of c.body){
        const w=blockletWrite(x);
        if(!w||w.op!=='='||x.children.length||cells.has(w.lhs))return null;
        if(!columns.includes(w.lhs))columns.push(w.lhs);
        cells.set(w.lhs,w);total++;
      }
      rows.push({...c,cells});
    }
    if(columns.length<2||columns.length>14||total<6)return null;
    if(rows.some(r=>[...r.cells.keys()].some((k,i,a)=>i&&columns.indexOf(k)<columns.indexOf(a[i-1]))))return null;
    if(total<rows.length*columns.length*.45)return null;
    return {columns,rows,total};
  }
  function blockletPriorityMatrix(n){
    const cases=blockletCaseRows(n);if(!cases||cases.length<3||cases.length>20)return null;
    let guards=null,lhs='';const rows=[];
    for(const c of cases){
      if(!c.body.length){rows.push({...c,cells:[]});continue;}
      if(c.body.length!==1||c.body[0].kind!=='choice'||c.body[0].label!=='Conditional')return null;
      const bs=c.body[0].children,labels=bs.map(b=>b.label),cells=[];
      if(bs.length<2||bs.length>8||bs[0].kind!=='branch'||!/^if\s+\(/.test(labels[0])||labels.at(-1)!=='else'||labels.slice(1,-1).some(x=>!/^else if\s+\(/.test(x)))return null;
      if(guards&&JSON.stringify(guards)!==JSON.stringify(labels))return null;guards=labels;
      for(const b of bs){if(b.kind!=='branch'||b.children.length!==1)return null;const w=blockletWrite(b.children[0]);if(!w||w.op!=='='||w.node.children.length||lhs&&lhs!==w.lhs)return null;lhs=w.lhs;cells.push(w);}
      rows.push({...c,cells});
    }
    if(!guards||rows.filter(r=>r.cells.length).length<2)return null;
    return {guards,lhs,rows};
  }
  function blockletCallRun(ns,i){
    const a=ns[i];if(a?.kind!=='call'||!a.args||!a.args.length)return null;
    const nodes=[];
    for(let j=i;j<ns.length&&nodes.length<32;j++){const b=ns[j];if(b.kind!=='call'||b.raw!==a.raw||b.args?.length!==a.args.length)break;nodes.push(b);}
    if(nodes.length<3)return null;
    const common=a.args.map((v,k)=>nodes.every(n=>n.args[k]===v)?v:null),vary=common.map((v,k)=>v===null?k:-1).filter(k=>k>=0);
    return {kind:'calls',nodes,common,vary,name:a.raw};
  }
  function blockletLiteralRun(ns,i){
    const a=blockletWrite(ns[i]);if(!a||a.op!=='='||!/^(?:true|false|nullptr|NULL|[-+]?(?:0[xX][\da-fA-F]+|\d+)[uUlL]*)$/.test(a.rhs))return null;
    const nodes=[],names=[],seen=new Set();
    for(let j=i;j<ns.length&&nodes.length<32;j++){const w=blockletWrite(ns[j]);if(!w||w.op!=='='||w.rhs!==a.rhs||seen.has(w.lhs))break;nodes.push(w.node);names.push(w.lhs);seen.add(w.lhs);}
    return nodes.length>=4?{kind:'literal',nodes,names,value:a.rhs}:null;
  }
  function blockletBitfield(ns,i){
    const first=ns[i],m=first?.label.match(/^uint(8|16|32)_t\s+([A-Za-z_]\w*)\s*=\s*(.+?)\s*&\s*(0[xX][\da-fA-F]+|\d+)[uUlL]*$/);
    if(first?.kind!=='state'||!m||first.children.length)return null;
    const width=+m[1],name=m[2],max=(1n<<BigInt(width))-1n,fields=[],nodes=[first];let used=0n;
    function add(mask,expr,node,condition=''){
      let bits;try{bits=BigInt(mask);}catch{return false;}
      if(!bits||bits>max||(used&bits)!==0n)return false;
      let lo=0,hi=0;while(((bits>>BigInt(lo))&1n)===0n)lo++;
      hi=lo;while(((bits>>BigInt(hi+1))&1n)!==0n)hi++;
      if((((1n<<BigInt(hi-lo+1))-1n)<<BigInt(lo))!==bits)return false;
      used|=bits;fields.push({lo,hi,expr,node,condition});return true;
    }
    if(!/^[\w.[\]]+$/.test(m[3].trim())||!add(m[4],m[3].trim(),first))return null;
    let j=i+1,guards=0;
    for(;j<ns.length;j++){
      const n=ns[j],b=n.kind==='choice'&&n.children.length===1?n.children[0]:null;
      if(!b||b.kind!=='branch'||!/^if\s+\(!?[A-Za-z_]\w*\)$/.test(b.label)||b.children.length!==1)break;
      const w=blockletWrite(b.children[0]);if(!w||w.lhs!==name||w.op!=='|='||! /^(?:0[xX][\da-fA-F]+|\d+)[uUlL]*$/.test(w.rhs))break;
      if(!add(w.rhs.replace(/[uUlL]+$/,''),'1',w.node,blockletFace(b).text))return null;
      nodes.push(n);guards++;
    }
    if(guards<3)return null;
    for(;j<ns.length;j++){
      const w=blockletWrite(ns[j]),p=w?.rhs.match(/^\(\s*([A-Za-z_]\w*)\s*&\s*(0[xX][\da-fA-F]+|\d+)[uUlL]*\s*\)$/);
      if(!w||w.lhs!==name||w.op!=='|='||!p)break;
      if(!add(p[2],p[1],w.node))return null;nodes.push(w.node);
    }
    // Require an explicit final copy out. Do not speculate about a later write.
    const tail=ns[j],out=tail?.label.match(/^([\w.[\]]+)\s*=\s*([A-Za-z_]\w*)$/);
    if(tail?.kind!=='state'||!out||out[2]!==name||out[1]===name)return null;nodes.push(tail);
    return {kind:'bits',nodes,width,name,fields:fields.sort((a,b)=>b.hi-a.hi),dest:out[1]};
  }
  function blockletCaseInventory(n){
    if(n.kind!=='switch'||n.children.length<12||n.children.some(x=>x.kind!=='case'))return null;
    const rows=[],labels=[];
    for(const c of n.children){
      labels.push(c);
      if(!c.children.length)continue;
      const body=c.children.flatMap(x=>x.kind==='scope'?x.children:[x]),names=[];
      for(const x of body){
        if(x.kind==='call'&&x.raw)names.push(x.raw+'()');
        else if(x.kind==='state'){const w=blockletWrite(x);if(w)names.push(w.lhs);}
      }
      rows.push({labels:labels.splice(0),names:[...new Set(names)],node:c});
    }
    if(labels.length)rows.push({labels:labels.splice(0),names:[],node:n.children.at(-1)});
    return rows;
  }
  // Ordered comparison-and-replacement, NOT a proof of mathematical min/max.
  function blockletConvergence(ns,i){
    const first=ns[i],m=first?.label.match(/^(?:int|unsigned(?: int)?|long|u?int(?:8|16|32|64)_t|size_t|auto)\s+([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)$/);
    if(first?.kind!=='state'||!m||first.children.length)return null;
    const name=m[1],rows=[],nodes=[first];let direction='';
    const esc=x=>x.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
    function parse(n,guards=[],setup=null){
      if(n.kind!=='choice'||n.children.length!==1)return null;
      const b=n.children[0];
      if(b.kind==='compile'){
        if(!/^#\s*(?:if|ifdef|ifndef)\b/.test(b.label)||b.children.length!==1)return null;
        return parse(b.children[0],[...guards,b],setup);
      }
      if(b.kind!=='branch'||!/^if\s+\(/.test(b.label))return null;
      const condition=blockletFace(b).text,body=b.children;
      if(body.length===1&&body[0].kind==='choice')return parse(body[0],[...guards,b],setup);
      if(body.length===2&&body[1].kind==='choice'&&!setup){
        const d=body[0],decl=d.label.match(/^(?:int|unsigned(?: int)?|long|u?int(?:8|16|32|64)_t|size_t|auto)\s+([A-Za-z_]\w*)\s*=\s*(.+)$/);
        if(d.kind!=='state'||!decl||decl[1]===name)return null;
        return parse(body[1],[...guards,b],{name:decl[1],expr:decl[2],node:d});
      }
      if(body.length!==1)return null;
      const w=blockletWrite(body[0]);if(!w||w.lhs!==name||w.op!=='='||!/^[A-Za-z_]\w*$/.test(w.rhs)||w.node.children.length||w.rhs===name||setup&&setup.name!==w.rhs)return null;
      // Only split off a final conjunction comparison; no reordering of guards,
      // no accepting an OR condition or a comparison buried in other syntax.
      const cmp=new RegExp('^'+esc(w.rhs)+'\\s*([<>])\\s*'+esc(name)+'$'),parts=condition.match(/^(.*)\s+&&\s+\(([^()]*)\)$/);
      let c=cmp.exec(condition),eligible='';
      if(!c&&parts){
        c=cmp.exec(parts[2]);eligible=parts[1].trim();
        // A top-level OR would make this decomposition invalid.
        let depth=0,quote='',escaped=false;
        for(let k=0;k<eligible.length;k++){const ch=eligible[k];if(quote){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch===quote)quote='';continue;}if(ch==='"'||ch==="'")quote=ch;else if(ch==='('||ch==='[')depth++;else if(ch===')'||ch===']')depth--;else if(depth===0&&(eligible.slice(k,k+2)==='||'||ch==='?'||ch===','))return null;}
        if(depth!==0||quote)return null;
      }
      if(!c)return null;
      return {candidate:w.rhs,op:c[1],guards,eligible,branch:b,write:w.node,setup};
    }
    let j=i+1;
    for(;j<ns.length;j++){const row=parse(ns[j]);if(!row||direction&&direction!==row.op)break;direction=row.op;rows.push(row);nodes.push(ns[j]);}
    if(rows.length<3)return null;
    const tail=ns[j];const returns=tail?.kind==='exit'&&tail.label==='return '+name;
    if(returns)nodes.push(tail);
    return {kind:'convergence',name,seed:m[2],direction,rows,nodes,returns};
  }
  // Explicit writes to the selected switch expression. Not a complete FSM:
  // calls, aliasing and earlier side effects can change state/eligibility.
  function blockletStateWrites(n){
    const cases=blockletCaseRows(n);if(!cases||cases.length<3||cases.length>24)return null;
    const selector=blockletFace(n).text;
    if(!/^[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[\s*[A-Za-z_0-9]+\s*\])*$/.test(selector))return null;
    const key=selector.replace(/\s/g,''),esc=key.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),assign=new RegExp('^'+esc+'=(?![=])([A-Za-z_]\\w*|(?:0[xX][\\da-fA-F]+|\\d+)[uUlL]*)$'),inc=new RegExp('^(?:'+esc+'(\\+\\+|--)|(\\+\\+|--)'+esc+')$');
    const rows=[];let total=0,active=0;
    for(const c of cases){
      if(c.fallthrough)return null;
      const writes=[];
      function scan(ns,guards=[]){
        for(const x of ns){
          if(x.kind==='choice'&&x.label==='Conditional'){
            const earlier=[];
            for(const b of x.children){
              if(b.kind!=='branch')return false;
              const raw=b.label,condition=blockletFace(b).text;
              if(!/^if\s+\(|^else if\s+\(|^else$/.test(raw))return false;
              const path=[...guards,...earlier.map(z=>({text:'¬('+z.text+')',node:z.node}))];
              if(raw!=='else')path.push({text:condition,node:b});
              if(!scan(b.children,path))return false;
              if(raw!=='else')earlier.push({text:condition,node:b});
            }
            continue;
          }
          if(x.kind==='scope'){if(!scan(x.children,guards))return false;continue;}
          const raw=x.label.replace(/\s/g,''),a=assign.exec(raw),b=inc.exec(raw);
          if((a||b)&&x.kind==='state'){writes.push({value:a?a[1]:(b[1]||b[2]),guards,node:x});continue;}
          // Do not hide complex explicit writes to the same selector, or
          // promote writes inside loops, nested switches or compile branches.
          if(x.children.length){const mentions=y=>y.label.replace(/\s/g,'').includes(key)||y.children.some(mentions);if(x.children.some(mentions))return false;}
          if(x.kind==='state'&&raw.includes(key)&&new RegExp(esc+'(?:[+\\-*/%&|^]?=(?!=)|\\+\\+|--)').test(raw))return false;
        }return true;
      }
      if(!scan(c.body))return null;
      if(writes.length){active++;total+=writes.length;}rows.push({...c,writes});
    }
    return active>=2&&total>=3&&total<=30?{selector,rows,total}:null;
  }
  // Numeric slots are a visual template only; exact per-cell witnesses survive.
  function blockletNumericParts(text){
    const parts=[],values=[];let p=0;
    const re=/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|0[xX][0-9a-fA-F]+|\d+/g;
    for(const m of text.matchAll(re)){
      if(/^["']/.test(m[0]))continue;
      parts.push(text.slice(p,m.index));values.push(m[0]);p=m.index+m[0].length;
    }
    parts.push(text.slice(p));return {parts,values,key:JSON.stringify(parts)};
  }
  function blockletAlignedRun(ns,i){
    function branch(n){const b=n?.kind==='choice'&&n.children.length===1?n.children[0]:null;return b?.kind==='branch'&&/^if\s+\(/.test(b.label)?b:null;}
    const a=branch(ns[i]);if(!a)return null;
    const head=blockletNumericParts(a.label);if(!head.values.length)return null;
    const groups=[];
    for(let j=i;j<ns.length&&groups.length<8;j++){
      const b=branch(ns[j]);if(!b)break;
      const p=blockletNumericParts(b.label);
      if(p.key!==head.key||groups.some(g=>g.b.label===b.label))break;
      groups.push({b,node:ns[j],head:p});
    }
    if(groups.length<3)return null;
    function flatten(b){
      const out=[];
      function walk(nodes,depth){
        for(const n of nodes){
          if(n.kind==='choice'){walk(n.children,depth);continue;}
          const text=n.witness||n.label,parts=blockletNumericParts(text);
          out.push({node:n,text,parts,depth,key:n.kind+'|'+depth+'|'+parts.key});
          // Calls inside expressions already appear in their exact witness.
          if(!/^(?:call|state|expression|statement|exit)$/.test(n.kind))walk(n.children,depth+1);
        }
      }
      walk(b.children,0);return out;
    }
    const seqs=groups.map(g=>flatten(g.b));if(seqs.some(x=>x.length<4||x.length>130))return null;
    let rows=seqs[0].map(x=>({key:x.key,cells:[x]})),matches=0;
    for(let k=1;k<seqs.length;k++){
      const seq=seqs[k],a=rows.length,b=seq.length;
      if(a>200)return null;
      const dp=Array.from({length:a+1},()=>new Uint16Array(b+1));
      for(let x=a-1;x>=0;x--)for(let y=b-1;y>=0;y--)dp[x][y]=rows[x].key===seq[y].key?1+dp[x+1][y+1]:Math.max(dp[x+1][y],dp[x][y+1]);
      if(dp[0][0]<Math.min(a,b)*.45)return null;
      matches+=dp[0][0];const next=[];let x=0,y=0;
      while(x<a||y<b){
        if(x<a&&y<b&&rows[x].key===seq[y].key){next.push({key:rows[x].key,cells:[...rows[x++].cells,seq[y++]]});}
        else if(y<b&&(x===a||dp[x][y+1]>dp[x+1][y])){next.push({key:seq[y].key,cells:[...Array(k).fill(null),seq[y++]]});}
        else next.push({key:rows[x].key,cells:[...rows[x++].cells,null]});
      }
      rows=next;
    }
    if(rows.length>160||matches<8)return null;
    const shared=rows.filter(r=>r.cells.every(Boolean)).length;
    if(shared<4)return null;
    for(const r of rows){
      const c=r.cells.find(Boolean),slots=c.parts.values.map((v,j)=>r.cells.some(x=>x&&x.parts.values[j]!==v)?j:-1).filter(j=>j>=0);
      const unique=[],slotMap=new Map();
      for(const j of slots){const vector=JSON.stringify(r.cells.map(x=>x?x.parts.values[j]:null));let k=unique.findIndex(v=>v.vector===vector);if(k<0){k=unique.length;unique.push({vector,j});}slotMap.set(j,k+1);}
      r.template=c.parts.parts.map((p,j)=>p+(j<c.parts.values.length?(slotMap.has(j)?'‹'+slotMap.get(j)+'›':c.parts.values[j]):'')).join('');
      r.slots=unique.map(x=>x.j);r.depth=c.depth;
    }
    return {kind:'aligned',nodes:groups.map(g=>g.node),groups,rows,shared};
  }
  function blockletPath(text){return /^[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[\s*(?:[A-Za-z_]\w*|0[xX][\da-fA-F]+|\d+)\s*\])*$/.test(text);}
  function blockletTransferMatrix(n){
    const cases=blockletCaseRows(n);if(!cases||cases.length<3||cases.length>16)return null;
    const columns=[],rows=[];let count=0;
    for(const c of cases){
      const cells=new Map(),prefix=[];let writing=false;
      for(const x of c.body){
        if(!writing&&x.kind==='call'&&x.witness){prefix.push(x);continue;}
        const m=x.kind==='state'&&!x.children.length&&x.label.match(/^(.+?)\s*=\s*([^=]+)$/);
        if(!m||!blockletPath(m[1].trim())||!blockletPath(m[2].trim())||!m[1].includes('[')&&!m[2].includes('['))return null;
        writing=true;const dst=m[1].trim(),src=m[2].trim();if(cells.has(src))return null;
        if(!columns.includes(src))columns.push(src);
        cells.set(src,{dst,node:x});count++;
      }
      rows.push({...c,cells,prefix});
    }
    if(columns.length<2||columns.length>12||count<6||rows.some(r=>[...r.cells.keys()].some((k,i,a)=>i&&columns.indexOf(k)<columns.indexOf(a[i-1]))))return null;
    if(count<rows.length*columns.length*.45||!columns.some(k=>rows.filter(r=>r.cells.has(k)).length>=3))return null;
    return {columns,rows};
  }
  // A set of explicit mask tests on one source. Unmentioned bits are unknown.
  function blockletBitDecode(ns,i){
    const nodes=[],fields=[],names=new Set();let source='',used=0n;
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],m=n?.kind==='state'&&!n.children.length&&n.label.match(/^(?:(?:const\s+)?bool\s+)?([A-Za-z_]\w*)\s*=\s*\(\s*([A-Za-z_]\w*)\s*&\s*(0[xX][\da-fA-F]+|\d+)[uUlL]*\s*\)\s*(?:(\?)\s*(true|false)\s*:\s*(true|false)|(!=|==)\s*0)$/);
      if(!m||source&&source!==m[2]||names.has(m[1])||m[1]===m[2]||m[3]&&m[4]&&m[5]===m[6])break;
      let bits;try{bits=BigInt(m[3]);}catch{break;}
      if(!bits||bits>0xffffffffn||(used&bits)!==0n||(bits&(bits-1n))!==0n)break;
      let bit=0;while((bits>>BigInt(bit))!==1n)bit++;
      source=m[2];used|=bits;names.add(m[1]);nodes.push(n);
      fields.push({name:m[1],bit,invert:m[4]?m[5]==='false':m[7]==='==',node:n});
    }
    return nodes.length>=3?{kind:'decode',nodes,source,fields}:null;
  }
  function blockletReadRun(ns,i){
    const nodes=[],rows=[];let call='';
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],c=n?.children?.[0],m=n?.kind==='state'&&n.children.length===1&&c.kind==='call'&&!c.children.length&&c.witness&&n.label.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
      if(!m||m[2]!==c.witness||call&&call!==c.witness)break;
      call=c.witness;nodes.push(n);rows.push({name:m[1],node:n});
    }
    return nodes.length>=3?{kind:'reads',nodes,rows,call}:null;
  }
  function blockletMaskRun(ns,i){
    const nodes=[],rows=[];let target='',op='';
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],m=n?.kind==='state'&&!n.children.length&&n.label.match(/^([A-Za-z_]\w*)\s*(\|=|&=|\^=)\s*(.+)$/);
      if(!m||target&&(target!==m[1]||op!==m[2]))break;
      const rhs=m[3],p=rhs.match(/^(~)?\(\s*1[uUlL]*\s*<<\s*([A-Za-z_]\w*|\d+)\s*\)$/);
      if(!p&&!/^(?:~)?(?:[A-Za-z_]\w*|0[xX][\da-fA-F]+|\d+)[uUlL]*$/.test(rhs))break;
      target=m[1];op=m[2];nodes.push(n);rows.push({value:rhs,node:n});
    }
    return nodes.length>=3?{kind:'masks',nodes,rows,target,op}:null;
  }
  function blockletTransformRun(ns,i){
    const nodes=[],rows=[];let name='',base='';
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],c=n?.children?.[0],m=n?.kind==='state'&&n.children.length===1&&c.kind==='call'&&c.args?.length===1&&!c.children.length&&n.label.match(/^(.+?)\s*=\s*(.+)$/);
      if(!m||m[2]!==c.witness||!blockletPath(m[1].trim()))break;
      const lhs=m[1].trim(),b=lhs.match(/^([A-Za-z_]\w*(?:(?:\.|->)[A-Za-z_]\w*)?)(?:\[[^\]]+\]|(?:\.|->)[A-Za-z_]\w*)$/);
      if(!b||name&&(name!==c.raw||base!==b[1]))break;
      name=c.raw;base=b[1];nodes.push(n);rows.push({dst:lhs,arg:c.args[0],node:n});
    }
    return nodes.length>=3?{kind:'transform',nodes,rows,name}:null;
  }
  // A literal pair of writes from the same expression, one shifted.
  // No assumption about address type, register width or physical layout.
  function blockletSplitWrites(ns,i){
    const nodes=[],rows=[];let shift='';
    for(let j=i;j+1<ns.length&&rows.length<16;j+=2){
      const a=ns[j],b=ns[j+1],pa=a.kind==='state'&&a.label.match(/^(.+?)\s*=\s*([^=]+)$/),pb=b.kind==='state'&&b.label.match(/^(.+?)\s*=\s*(.+?)\s*>>\s*(\d+)$/);
      if(!pa||!pb||pa[2]!==pb[2]||pa[1]===pb[1]||shift&&shift!==pb[3])break;
      if(!/^(?:\*\w+\([A-Za-z_]\w*\)|[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*)$/.test(pa[1])||!/^(?:\*\w+\([A-Za-z_]\w*\)|[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*)$/.test(pb[1]))break;
      if(!/^(?:\([A-Za-z_]\w*\)\s*)?[A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*$/.test(pa[2]))break;
      shift=pb[3];nodes.push(a,b);rows.push({source:pa[2],direct:pa[1],shifted:pb[1],a,b});
    }
    return rows.length>=3?{kind:'split',nodes,rows,shift}:null;
  }
  function blockletProducerRun(ns,i){
    const nodes=[],rows=[];let name='',temp='',argIndex=-1,argForm='',argc=0;
    for(let j=i;j+1<ns.length&&rows.length<16;j+=2){
      const a=ns[j],b=ns[j+1],w=a.kind==='state'&&a.label.match(/^([A-Za-z_]\w*)\s*=\s*([^=]+)$/);
      if(!w||b.kind!=='call'||!b.args||!b.raw||a.children.length)break;
      const idx=b.args.map((v,k)=>v===w[1]||v==='&'+w[1]?k:-1).filter(k=>k>=0);
      if(idx.length!==1||name&&(name!==b.raw||temp!==w[1]||argIndex!==idx[0]||argForm!==b.args[idx[0]]||argc!==b.args.length))break;
      name=b.raw;temp=w[1];argIndex=idx[0];argForm=b.args[argIndex];argc=b.args.length;
      nodes.push(a,b);rows.push({expr:w[2],args:b.args,a,b});
    }
    if(rows.length<3)return null;
    const common=rows[0].args.map((v,k)=>rows.every(r=>r.args[k]===v)?v:null),vary=common.map((v,k)=>v===null?k:-1).filter(k=>k>=0);
    if(!vary.length)return null;
    return {kind:'producer',nodes,rows,name,temp,common,vary};
  }
  function blockletExitRun(ns,i){
    const nodes=[],rows=[];let mode='';
    for(let j=i;j<ns.length&&nodes.length<20;j++){
      const n=ns[j],b=n?.kind==='choice'&&n.children.length===1?n.children[0]:null;
      if(b?.kind!=='branch'||!/^if\s+\(/.test(b.label)||b.children.length!==1)break;
      const x=b.children[0],m=x.kind==='exit'&&x.label.match(/^(return|goto|throw|break|continue)(?:\s+(.+))?$/);
      if(!m||mode&&mode!==m[1])break;
      mode=m[1];nodes.push(n);rows.push({guard:blockletFace(b).text,branch:b,exit:x,value:m[2]||'—'});
    }
    return rows.length>=3?{kind:'exits',nodes,rows,mode}:null;
  }

  // Literal witnessed extraction inventory, not a proof of field widths.
  function blockletShiftExtract(ns,i){
    let source='',mask='',last=null,direction=0;const nodes=[],fields=[],dests=new Set();
    for(let j=i;j<ns.length&&nodes.length<32;j++){
      const n=ns[j],m=n?.kind==='state'&&!n.children.length&&n.label.match(/^([A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*)\s*=\s*(?:\(\s*([A-Za-z_]\w*)\s*>>\s*(\d+)\s*\)|([A-Za-z_]\w*))\s*&\s*([A-Za-z_]\w*|0[xX][\da-fA-F]+|\d+)[uUlL]*$/);
      if(!m)break;
      const src=m[2]||m[4],shift=m[3]===undefined?0:Number(m[3]);
      if(!Number.isSafeInteger(shift)||shift>255||source&&source!==src||mask&&mask!==m[5]||dests.has(m[1]))break;
      if(last!==null){const sign=Math.sign(shift-last);if(!sign||direction&&sign!==direction)break;direction=sign;}
      source=src;mask=m[5];last=shift;dests.add(m[1]);nodes.push(n);fields.push({dst:m[1],shift,node:n});
    }
    return fields.length>=3&&direction?{kind:'extract',nodes,fields,source,mask}:null;
  }
  // OR-composed, explicitly shifted path expressions; no assumed byte order.
  function blockletPackedExpression(ns,i){
    const n=ns[i],m=n?.kind==='state'&&!n.children.length&&n.label.match(/^(?:(?:const\s+)?(?:u?int(?:8|16|32|64)_t|u(?:8|16|32|64)|unsigned(?:\s+int)?|int|long|auto)\s+)?([A-Za-z_]\w*(?:(?:->|\.)[A-Za-z_]\w*|\[[A-Za-z_0-9]+\])*)\s*=\s*(.+)$/);
    if(!m)return null;
    const rhs=m[2],terms=[];let start=0,depth=0;
    for(let k=0;k<rhs.length;k++){
      const c=rhs[k];if(c==='(')depth++;else if(c===')'){if(--depth<0)return null;}
      else if(c==='|'&&depth===0){if(rhs[k+1]==='|'||rhs[k-1]==='|')return null;terms.push(rhs.slice(start,k).trim());start=k+1;}
    }
    if(depth||!terms.length)return null;terms.push(rhs.slice(start).trim());if(terms.length>8)return null;
    const fields=[],seen=new Set(),shifts=new Set();
    for(const term of terms){
      const a=term.match(/^\(\s*(.+?)\s*<<\s*(\d+)\s*\)$/)||term.match(/^(.+?)\s*<<\s*(\d+)$/);
      const source=a?a[1].trim():term.replace(/^\(\s*([A-Za-z_][\w.[\]>-]*)\s*\)$/,'$1');
      const shift=a?Number(a[2]):0;
      if(!blockletPath(source)||!Number.isSafeInteger(shift)||shift>255||seen.has(source)||shifts.has(shift))return null;
      seen.add(source);shifts.add(shift);fields.push({source,shift,node:n});
    }
    return fields.some(x=>x.shift)?{kind:'pack',nodes:[n],dest:m[1],fields}:null;
  }
  const blockletSequenceMemo=new WeakMap();
  function blockletSequenceSketch(ns,i){
    let cache=blockletSequenceMemo.get(ns);if(!cache){cache=new Map();blockletSequenceMemo.set(ns,cache);}if(cache.has(i))return cache.get(i);
    const result=blockletBitfield(ns,i)||blockletBitDecode(ns,i)||blockletShiftExtract(ns,i)||blockletPackedExpression(ns,i)||blockletConvergence(ns,i)||blockletAlignedRun(ns,i)||blockletSplitWrites(ns,i)||blockletProducerRun(ns,i)||blockletMaskRun(ns,i)||blockletTransformRun(ns,i)||blockletReadRun(ns,i)||blockletCallRun(ns,i)||blockletLiteralRun(ns,i)||blockletExitRun(ns,i);
    cache.set(i,result);return result;
  }
  // A landmark is a witnessed, substantial table previously encountered in
  // this function, not an inferred data/control dependency.
  function blockletLandmark(roots,view,prior,dismissed){
    if(!view.length)return null;
    const lo=view[0][0],hi=view.at(-1)[1];
    const runs=[];
    for(let i=0;i<roots.length;i++){
      const m=blockletSequenceSketch(roots,i);
      if(!m)continue;
      if(m.kind==='calls'&&m.nodes.length>=4&&m.vary.length>=2){
        const start=m.nodes[0].start,end=m.nodes.at(-1).end;
        const id=m.nodes[0].id;
        if(!dismissed.has(id)&&m.nodes.some(n=>blockletIntersects(n,view)))runs.push({...m,start,end,id});
      }
      i+=m.nodes.length-1;
    }
    if(prior&&prior.start<=hi&&!dismissed.has(prior.id)){
      // Keep the existing spatial reference while it intersects the viewport.
      if(prior.end>=lo)return prior;
      // Replace only when another substantial table is actually encountered.
      return runs.find(m=>m.start>prior.end)||prior;
    }
    return runs[0]||null;
  }
  function blockletIntersects(node,ranges){return ranges.some(([a,b])=>node.start<=b&&node.end>=a);}
  // Compact ordered inventory of every recognized sketch inside a function's
  // top-level statements; strictly witnessed by existing recognizers.
  function blockletFunctionShapes(ns){
    const out=[];if(!Array.isArray(ns))return out;
    for(let i=0;i<ns.length;i++){
      const seq=blockletSequenceSketch(ns,i);
      if(seq){out.push({kind:seq.kind,count:seq.rows?.length||seq.fields?.length||seq.nodes.length,start:seq.nodes[0].start,end:seq.nodes.at(-1).end,node:seq.nodes[0]});i+=seq.nodes.length-1;continue;}
      const n=ns[i];
      if(n?.kind==='switch'){
        const sw=blockletAssignmentMatrix(n)?['assignment',blockletAssignmentMatrix(n)]:
          blockletPriorityMatrix(n)?['priority',blockletPriorityMatrix(n)]:
          blockletMatrix(n)?['matrix',blockletMatrix(n)]:
          blockletTransferMatrix(n)?['transfer',blockletTransferMatrix(n)]:
          blockletStateWrites(n)?['stateWrites',blockletStateWrites(n)]:
          blockletSwitchTable(n)?['switchTable',blockletSwitchTable(n)]:
          blockletCaseInventory(n)?['caseInventory',blockletCaseInventory(n)]:null;
        if(sw){const m=sw[1];out.push({kind:sw[0],count:m.rows?.length||m.total||m.groups?.length||n.children.length,start:n.start,end:n.end,node:n});continue;}
      }
      const g=blockletGuardRun(ns,i);
      if(g){out.push({kind:'guard',count:g.length,start:ns[i].start,end:ns[i+g.length-1].end,node:ns[i]});i+=g.length-1;}
    }
    return out;
  }

  // Strictly AST-witnessed structural counts for negative-fact badges.
  // Does not claim absence of macro side effects or aliased mutations.
  function blockletFacts(ns){
    let exits=0,loops=0,switches=0,branches=0,calls=0;
    const exitKinds=Object.create(null);
    function walk(list){
      if(!Array.isArray(list))return;
      for(const n of list){
        if(!n)continue;
        if(n.kind==='exit'){exits++;const m=(n.label||'').match(/^(return|goto|throw|break|continue)\b/);const k=m?m[1]:'exit';exitKinds[k]=(exitKinds[k]||0)+1;}
        else if(n.kind==='loop')loops++;
        else if(n.kind==='switch')switches++;
        else if(n.kind==='choice')branches++;
        else if(n.kind==='call')calls++;
        if(n.children?.length)walk(n.children);
      }
    }
    walk(ns);
    return {exits,exitKinds,loops,switches,branches,calls};
  }
  // Grouped exit-target map (goto <label>, return <val>, break, continue, throw)
  // preserving enclosing guard predicates and exact source line witnesses.
  function blockletBailouts(ns){
    const groups=new Map();let total=0;
    function walk(list,guard){
      if(!Array.isArray(list))return;
      for(const n of list){
        if(!n)continue;
        if(n.kind==='exit'){
          total++;
          const raw=(n.label||'exit').trim();
          const m=raw.match(/^(return|goto|throw|break|continue)(?:\s+(.+))?$/);
          const kind=m?m[1]:'exit';
          const key=m?(m[1]==='goto'?'goto '+(m[2]||'?'):m[1]==='return'?'return'+(m[2]?' '+m[2].slice(0,28):''):m[1]):raw.slice(0,32);
          let g=groups.get(key);if(!g){g={key,kind,count:0,items:[]};groups.set(key,g);}
          g.count++;g.items.push({line:n.start,end:n.end,guard:guard||'(unconditional)',raw,node:n});
        }else{
          let nextGuard=guard;
          if(n.kind==='branch')nextGuard=blockletFace(n).text||n.label||guard;
          else if(n.kind==='case')nextGuard=blockletFace(n).text||n.label||guard;
          if(n.children?.length)walk(n.children,nextGuard);
        }
      }
    }
    walk(ns,'');
    return {total,groups:[...groups.values()].sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key))};
  }

    return Object.freeze({switchTable:blockletSwitchTable,guards:blockletGuardRun,matrix:blockletMatrix,assignmentMatrix:blockletAssignmentMatrix,priorityMatrix:blockletPriorityMatrix,caseInventory:blockletCaseInventory,stateWrites:blockletStateWrites,transferMatrix:blockletTransferMatrix,sequence:blockletSequenceSketch,landmark:blockletLandmark,intersects:blockletIntersects,shapes:blockletFunctionShapes,facts:blockletFacts,bailouts:blockletBailouts});
  })({face:pocketSyntax.face});
  function blockletInlineCalls(n){
    return /^(?:state|statement|expression|exit)$/.test(n.kind)&&n.children.length>0&&n.children.every(c=>c.kind==='call'&&!c.children.length&&c.raw&&n.label.replace(/\s+/g,'').includes(c.raw+'('));
  }
  function blockletBrowseRange(scope,ranges,dir,gap){
    const a=ranges[0]?.[0]||scope.start,b=ranges.at(-1)?.[1]||a;
    const size=Math.max(8,Math.min(36,ranges.reduce((k,[x,y])=>k+y-x+1,0)||14));
    const start=gap?(gap[1]<a?Math.max(gap[0],gap[1]-size+1):gap[0]):dir<0?Math.max(scope.start,a-size):Math.min(Math.max(scope.start,scope.end-size+1),b+1);
    const lo=Math.max(scope.start,Math.min(scope.end,start));return [[lo,Math.min(scope.end,lo+size-1)]];
  }
  function blockletDragIntent(dx,dy){return Math.abs(dx)>=16&&Math.abs(dx)>1.45*Math.abs(dy);}
  function blockletDropInside(x,y,rect){return x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;}
  function renderSource(){
 const f=current,pre=el('pre',undefined,'source'),regions=f.regions||[],blocks=f.blocks||[],roles=f.roles||[],lines=f.text.split('\n'),jump=f.jump,allGlossary=fileGlossary(f),domain=f.domain||'',functions=domain?f.scopes||[]:f.functions||f.structure||[];
 const isLandmark=t=>t.evidence==='subject'||t.evidence==='object'||t.evidence==='function'||functions.some(u=>u.name===t.raw);
 const landmarks=allGlossary.filter(isLandmark),glossary=landmarks.length?landmarks:allGlossary,cueMap=domain?new Map():structuralCueMap(f.text,f.entry.path,functions);
 const associations=domain?{fields:[],dispatch:[],guards:[]}:f.associations||structuralAssociations(maskedSource(f.text,f.entry.path),f.entry.path,functions);
 const containers=domain==='rtl'?functions.filter(x=>x.container):domain?[]:f.containers||(()=>{const out=[];sourceBlocks(maskedSource(f.text,f.entry.path),f.entry.path,f.structure||[],null,out);f.containers=out;return out;})();
 const ownerByName=new Map(functions.map(u=>[u.name,u]));
 const assignments=new Map(associations.fields.filter(x=>x[2]==='write'&&x[4]).map(x=>[x[0]+'|'+x[1],x[4]]));
 for(const d of associations.dispatch){const u=ownerByName.get(d.owner);if(u&&d.line>=u.start&&d.line<=u.end)cueMap.get(u.start)?.push({kind:'dispatch',raw:d.table,hits:[d.line],writes:[]});}
 const guardOrdinals=new Map(),guardOffsets=[0];for(const line of lines)guardOffsets.push(guardOffsets.at(-1)+line.length+1);
 for(const g of associations.guards){const ordinal=guardOrdinals.get(g.line)||0;guardOrdinals.set(g.line,ordinal+1);const u=ownerByName.get(g.owner);if(u&&g.line>=u.start&&g.line<=u.end){const detail=conditionSource(lines,g.line,ordinal,f.text,guardOffsets[g.line-1]);cueMap.get(u.start)?.push({kind:'guard',raw:g.condition,fullCondition:detail?.condition||g.condition,following:detail?.following||'',hits:[g.line],writes:[]});}}
 const logicalDirectives=directiveGroups(f),configSymbols=configurationSymbols(f,logicalDirectives);
 const lexicalRows=()=>glossary.map(t=>({kind:'lexical',name:t.raw||t.label,start:t.line,end:t.line,detail:'Lexical witness',original:t}));
 let indexRowsKey=null,indexRowsCache=[];
 function sourceRows(){const key=keys.slice().sort().join('|');if(indexRowsKey!==key){indexRowsKey=key;indexRowsCache=domain&&!keys.length?lexicalRows():sourceIndexRows(f,keys,functions,containers,configSymbols,logicalDirectives);if(!indexRowsCache.length&&!keys.length)indexRowsCache=lexicalRows();}return indexRowsCache;}
 const boundaries=new Set([0,lines.length]),nodes=new Map(),chunks=[],termButtons=[],legendButtons=[],keys=f.focusKinds||(f.focusKinds=[]);
 if(f.focusFold===undefined)f.focusFold=true;
 const jumpLine=jump?Math.max(1,Math.min(lines.length,jump.line||1)):null;
 for(const r of [...regions,...blocks,...roles]){boundaries.add(r.start-1);boundaries.add(r.end);}for(const r of roles)boundaries.add(r.start);
 for(const g of logicalDirectives)for(const [a,b] of g.parts){boundaries.add(a-1);boundaries.add(b);}
 if(jumpLine){boundaries.add(jumpLine-1);boundaries.add(jumpLine);}
 const sorted=[...boundaries].sort((a,b)=>a-b);
 for(let i=0;i<sorted.length-1;i++){
   const a=sorted[i],b=sorted[i+1],r=regions.find(r=>a>=r.start-1&&a<r.end),isJump=jumpLine===a+1,chunk=el('span',undefined,'source-chunk'+(r?' vocab-region':'')+(isJump?' source-jump':''));
   const block=domain?blocks.filter(x=>a+1>=x.start&&a+1<=x.end).sort((x,y)=>(x.end-x.start)-(y.end-y.start))[0]:blocks.find(x=>a+1>=x.start&&a+1<=x.end);if(block){chunk.dataset.block=block.kind;chunk.dataset.blockStart=String(a+1===block.start);}
   const gutter=el('span',Array.from({length:b-a},(_,j)=>String(a+j+1)).join('\n'),'source-gutter');gutter.setAttribute('aria-hidden','true');
   const code=el('span',undefined,'source-code');glossaryMarks(code,lines,a,b,glossary.filter(isLandmark));
   const role=roles.find(x=>x.start===a+1);if(role){gutter.dataset.role=role.kind;const chip=el('span',undefined,'function-role');chip.dataset.role=role.kind;chip.dataset.label=ROLE_LABELS[role.kind]+(role.secondary?' · '+ROLE_LABELS[role.secondary.kind]:'');chip.title=role.name+' · heuristic: '+role.signals.concat(role.witness.map(x=>x[0])).join(', ');chip.setAttribute('aria-label',chip.dataset.label);code.append(chip);}
   chunk.append(gutter,code);nodes.set(a+1,chunk);chunks.push({a:a+1,b,node:chunk});pre.append(chunk);
 }
 const endSpace=el('span',undefined,'source-end-space');endSpace.setAttribute('aria-hidden','true');pre.append(endSpace);
 read.append(pre);vocabStrip.hidden=false;
 const overlaps=(a,b,r)=>a<=r[1]&&b>=r[0];
 function activeDirectiveGroups(){return configSymbols.find(x=>x.name===f.focusSymbol)?.groups||logicalDirectives;}
 function selectedRanges(){return f.focusSymbol&&keys.includes('block:directive')?contiguousRanges([...focusRanges(f,keys.filter(k=>k!=='block:directive')),...activeDirectiveGroups().flatMap(g=>g.parts)]):focusRanges(f,keys);}
 let ranges=selectedRanges(),gaps=[],layout=[],scheduled=false,lastVisible=[];
 const group=el('div',undefined,'overview-words beacon-map'),local=el('div',undefined,'local-beacons');let localSignature='';
 let activeScope=null,refSignature='',selectedCue=null,selectedRemote=null,directionEpoch=-1,directionScope=null,directions=[];
 const scope=button('File scope',()=>{if(activeScope)jumpTo(activeScope.start,activeScope.name,{start:activeScope.start,end:activeScope.end});},'Current detected function · tap to jump to its declaration');
 scope.className='beacon-scope';scope.disabled=true;
 const footerScope=button('',()=>{if(activeScope)jumpTo(activeScope.start,activeScope.name,{start:activeScope.start,end:activeScope.end});},'Current detected function · tap to jump to its declaration');footerScope.className='footer-scope';footerScope.hidden=true;
 let rtlSelected=null,expandedCondition=null;
 const canBlocklets=!domain&&pocketSyntax.supported(f.entry.path)&&functions.length>0,blockletCache=new Map(),blockletExpanded=new Map();
 let landmarkScope=null,landmark=null,landmarkDismissed=new Set();
 const blockToggle=button('▤',()=>{
   blockletsEnabled=!blockletsEnabled;
   try{localStorage.setItem('github-pocket-blocklets-v1',blockletsEnabled?'on':'off');}catch{}
   selectedCue=null;selectedRemote=null;expandedCondition=null;refLens=false;cancelNativeRef();refSignature='';refPaint=null;localSignature='';paintRefRows();update();measure();
 },'Toggle blocklets / flat glossary');
 blockToggle.className='blocklet-toggle';blockToggle.hidden=!canBlocklets;blockToggle.setAttribute('aria-label','Toggle blocklets / flat glossary');
 const blockWhole=button('Whole function',()=>{const u=activeScope,expanded=u&&blockletExpanded.get(u.start);if(!expanded)return;expanded.set('root:all',!expanded.get('root:all'));localSignature='';paintBlocklets(u);},'Toggle all top-level blocklets in this function');
 blockWhole.className='blocklet-whole';blockWhole.hidden=true;
 const blockPin=button('←',()=>{if(!activeScope)return;if(!blockletSide.hidden){closeBlockletSide();blockPin.setAttribute('aria-pressed','false');return;}paintPinned(activeScope);},'Send current function blocklets to directory pane');
 blockPin.className='blocklet-pin';blockPin.hidden=true;
 // Pointer capture starts only after a deliberate horizontal movement.
 // A completed drag must not also activate the button it started on.
 prepareBlockletSurface(local);prepareBlockletSurface(blockletSide);
 function wireBlockletDrag(tree,surface,onDrop,canStart){
   let drag=null;
   tree.addEventListener('pointerdown',e=>{
     if(!e.isPrimary||e.button!==0||!canStart())return;
     let top=e.target;while(top&&top!==tree&&!top._blockletRoot)top=top.parentElement;
     drag={id:e.pointerId,x:e.clientX,y:e.clientY,root:top?._blockletRoot,active:false};
   });
   tree.addEventListener('pointermove',e=>{
     if(!drag||e.pointerId!==drag.id)return;
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(!drag.active&&blockletDragIntent(dx,dy)){drag.active=true;try{tree.setPointerCapture(e.pointerId);}catch{}tree.dataset.dragging='true';}
     if(drag.active&&e.cancelable)e.preventDefault();
   });
   tree.addEventListener('pointercancel',()=>{drag=null;delete tree.dataset.dragging;});
   tree.addEventListener('pointerup',e=>{
     if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;delete tree.dataset.dragging;
     const dx=e.clientX-d.x,dy=e.clientY-d.y;
     if(!d.active&&!blockletDragIntent(dx,dy))return;
     dragSuppress.set(surface,{time:Date.now(),x:e.clientX,y:e.clientY});
     e.preventDefault();e.stopPropagation();onDrop(d,dx,dy,e);
   });
 }
 function paintPinned(u,subtree,gap){
   let tree=blockletCache.get(u.start);if(!tree){tree=pocketSyntax.parse(lines,u);blockletCache.set(u.start,tree);}if(tree.error)return;
   const nodes=Array.isArray(subtree)?subtree:subtree?[subtree]:tree.children,expanded=new Map();
   const scope={start:nodes[0]?.start||u.start,end:nodes.at(-1)?.end||u.end};
   let view=gap?blockletBrowseRange(scope,lastVisible,0,gap):lastVisible.filter(([a,b])=>a<=scope.end&&b>=scope.start).map(([a,b])=>[Math.max(a,scope.start),Math.min(b,scope.end)]);
   if(!view.length)view=[[scope.start,Math.min(scope.end,scope.start+19)]];
   const bar=el('div',undefined,'blocklet-side-bar'),name=el('strong',subtree?nodes.length===1?pocketSyntax.face(nodes[0]).text:u.name+'() · selection':u.name+'()'),target=el('div',undefined,'blocklet-side-scroll');
   const close=()=>{closeBlockletSide();blockPin.setAttribute('aria-pressed','false');};
   let structural=false;
   const mode=button('Sketch',()=>{structural=!structural;mode.textContent=structural?'Structure':'Sketch';mode.setAttribute('aria-pressed',String(structural));redraw();},'Switch between compressed sketches and original block structure without moving source');
   mode.className='blocklet-side-mode';mode.setAttribute('aria-pressed','false');
   bar.append(name,mode,button('×',close,'Restore directory pane'));blockletSide.replaceChildren(bar,target);blockletSide.hidden=false;nav.classList.add('blocklet-pinned');blockPin.setAttribute('aria-pressed','true');
   function browse(dir,gap){view=blockletBrowseRange(scope,view,dir,gap);expanded.clear();redraw();target.scrollTop=0;}
   function redraw(){const y=target.scrollTop,tree=buildBlockletView(u,nodes,view,expanded,true,redraw,browse,true,structural);
     wireBlockletDrag(tree,blockletSide,(d,dx)=>{if(Math.abs(dx)>45&&tree.querySelector('.blocklet-gap,.blocklet-fold[aria-expanded="false"]'))browse(dx<0?1:-1);},()=>!!tree.querySelector('.blocklet-gap,.blocklet-fold[aria-expanded="false"]'));
     target.replaceChildren(tree);target.scrollTop=y;}
   redraw();
 }
 function blockletMode(){return canBlocklets&&blockletsEnabled&&!refLens&&!selectedCue&&!expandedCondition;}
 function paintBlocklets(u){
   const enabled=blockletMode();beaconFooter.dataset.blocklets=String(enabled);blockToggle.setAttribute('aria-pressed',String(enabled));local.classList.toggle('blocklet-view',enabled);blockWhole.hidden=!enabled||!u;blockPin.hidden=!enabled||!u;
   if(!enabled){beaconFooter.dataset.empty='false';return false;}
   local.hidden=false;local.classList.remove('reference-beacons');
   if(!u){beaconFooter.dataset.empty='true';landmarkScope=null;landmark=null;landmarkDismissed.clear();const sig='blocklets:outside';if(localSignature!==sig){localSignature=sig;local.replaceChildren(el('span','Outside a detected function','ref-label'));}return true;}
   let tree=blockletCache.get(u.start);if(!tree){tree=pocketSyntax.parse(lines,u);blockletCache.set(u.start,tree);}
   if(tree.error){beaconFooter.dataset.empty='true';blockWhole.hidden=true;blockPin.hidden=true;const sig='blocklets:error:'+u.start;if(localSignature!==sig){localSignature=sig;local.replaceChildren(el('span',tree.error+' · use flat glossary','ref-label'));}return true;}
   beaconFooter.dataset.empty='false';
   let expanded=blockletExpanded.get(u.start);if(!expanded){expanded=new Map();blockletExpanded.set(u.start,expanded);}
   const view=lastVisible,all=!!expanded.get('root:all');
   if(landmarkScope!==u.start){landmarkScope=u.start;landmark=null;landmarkDismissed.clear();}
   if(!all)landmark=pocketSketches.landmark(tree.children,view,landmark,landmarkDismissed);
   const activeLandmark=all||landmark&&expanded.get('root:sketch:'+tree.children.indexOf(landmark.nodes[0]))?null:landmark;
   const sig='blocklets:'+u.start+'|'+view.map(r=>r.join(':')).join(',')+'|'+all+'|'+(activeLandmark?.id||'');if(sig===localSignature)return true;localSignature=sig;
   const redraw=()=>{localSignature='';paintBlocklets(u);};
   blockWhole.textContent=all?'Viewport':'Whole function';blockWhole.setAttribute('aria-pressed',String(all));
   const treeBox=buildBlockletView(u,tree.children,view,expanded,all,redraw,null,false,false,activeLandmark,()=>{
     if(landmark)landmarkDismissed.add(landmark.id);landmark=null;redraw();
   });
   wireBlockletDrag(treeBox,local,(d,dx,dy,e)=>{if(dx< -45&&blockletDropInside(e.clientX,e.clientY,nav.getBoundingClientRect()))paintPinned(u,d.root);},()=>true);
   const scroll=local.scrollTop;local.replaceChildren(treeBox);local.scrollTop=scroll;return true;
 }
 function buildBlockletView(u,roots,view,expanded,all,redraw,browse,pinned,structural=false,anchor=null,dismissAnchor=null){
   const hits=n=>pocketSketches.intersects(n,view),treeBox=el('div',undefined,'blocklet-tree');
   function jump(n){jumpTo(n.start,n.raw||n.label,{start:n.start,end:n.end});}
   function depthAccent(e,depth){e.dataset.depth=String(depth%5);}
   function chip(text,n,cls){const b=button(text,()=>jump(n),'Source · L'+n.start+'–'+n.end+' · '+(n.witness||n.label));b.className=cls;return b;}
   function sketchBox(depth){const b=el('div',undefined,'blocklet-node blocklet-factor blocklet-matrix');depthAccent(b,depth);return b;}
   function caseLabel(th,r){const labels=r.labels;if(labels.length>1)th.append(el('span','{'));for(let i=0;i<labels.length;i++){if(i)th.append(el('span',', '));th.append(chip(pocketSyntax.face(labels[i]).text,labels[i],'blocklet-label'));}if(labels.length>1)th.append(el('span','}'));}
   function tableGrid(box,headers){
     const sc=el('div',undefined,'blocklet-matrix-scroll'),t=el('table'),head=el('tr');for(const h of headers){const th=el('th',h);head.append(th);}t.append(head);sc.append(t);box.append(sc);return t;
   }
   function valueCell(tr,value,n){
     const td=el('td');if(n){const b=chip(value==='true'?'✓':value==='false'?'0':value,n,'blocklet-label blocklet-cell');if(value==='true'||value==='false')b.dataset.code=value==='true'?'A':'neutral';b.title=n.label+' · L'+n.start;td.append(b);}else td.textContent='—';tr.append(td);
   }
   function assignmentSketch(n,m,depth){
     const b=sketchBox(depth);b.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'));
     const t=tableGrid(b,['Case',...m.columns]);
     for(const r of m.rows){const tr=el('tr'),th=el('th');caseLabel(th,r);tr.append(th);for(const k of m.columns){const w=r.cells.get(k);valueCell(tr,w?.rhs,w?.node);}t.append(tr);}
     b.append(el('span','✓ true · 0 false · — no listed write · assignments in column order','blocklet-shared'));return b;
   }
   function prioritySketch(n,m,depth){
     const b=sketchBox(depth);b.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'),el('span',m.lhs+' = · first matching condition','blocklet-shared'));
     const t=tableGrid(b,['Case',...m.guards.map((_,i)=>String.fromCharCode(65+i))]);
     for(const r of m.rows){const tr=el('tr'),th=el('th');caseLabel(th,r);tr.append(th);for(let i=0;i<m.guards.length;i++)valueCell(tr,r.cells[i]?.rhs,r.cells[i]?.node);t.append(tr);}
     const legend=el('div',undefined,'blocklet-matrix-legend');for(let i=0;i<m.guards.length;i++)legend.append(el('div',String.fromCharCode(65+i)+' · '+m.guards[i]));b.append(legend);
     if(m.rows.some(r=>r.fallthrough))b.append(el('span','Last matching case falls through to break-only default','blocklet-shared'));return b;
   }
   function sequenceSketch(m,depth){
     const b=sketchBox(depth);
     if(m.kind==='literal'){
       b.append(el('span','← '+m.value+' · '+m.nodes.length+' consecutive writes','blocklet-shared'));
       const row=el('div',undefined,'blocklet-children');m.nodes.forEach((n,i)=>row.append(chip(m.names[i],n,'blocklet-label')));b.append(row);
     }else if(m.kind==='exits'){
       b.append(el('span','↩ '+m.mode+' · ordered exit guards','blocklet-shared'));
       const t=tableGrid(b,['Condition','Value / target']);for(const r of m.rows){const tr=el('tr');valueCell(tr,r.guard,r.branch);valueCell(tr,r.value,r.exit);t.append(tr);}
     }else if(m.kind==='extract'){
        b.append(el('span',m.source+' >> offset & '+m.mask+' → destinations','blocklet-shared'));
        const t=tableGrid(b,['>> offset','Destination']);
        for(const f of m.fields){const tr=el('tr');valueCell(tr,String(f.shift),f.node);valueCell(tr,f.dst,f.node);t.append(tr);}
        b.append(el('span','Exact shifts and mask · symbolic mask width unresolved · source order retained','blocklet-shared'));
      }else if(m.kind==='pack'){
        b.append(el('span',m.dest+' ← OR-composed source terms','blocklet-shared'));
        const t=tableGrid(b,['Source','<< offset']);
        for(const f of m.fields){const tr=el('tr');valueCell(tr,f.source,f.node);valueCell(tr,String(f.shift),f.node);t.append(tr);}
        b.append(el('span','Exact shifts · no assumed widths, disjointness or byte order','blocklet-shared'));
      }else if(m.kind==='masks'){
       b.append(el('span',m.target+' '+m.op+' · '+m.nodes.length+' ordered operations','blocklet-shared'));
       const row=el('div',undefined,'blocklet-children');for(const r of m.rows)row.append(chip(r.value,r.node,'blocklet-label'));b.append(row);
     }else if(m.kind==='transform'){
       b.append(el('span',m.name+'(input) → destination','blocklet-shared'));
       const t=tableGrid(b,['Input','Destination']);for(const r of m.rows){const tr=el('tr');valueCell(tr,r.arg,r.node);valueCell(tr,r.dst,r.node);t.append(tr);}
     }else if(m.kind==='split'){
       b.append(el('span','Repeated direct / shifted writes','blocklet-shared'));
       const t=tableGrid(b,['Expression','Direct destination','>> '+m.shift+' destination']);for(const r of m.rows){const tr=el('tr');valueCell(tr,r.source,r.a);valueCell(tr,r.direct,r.a);valueCell(tr,r.shifted,r.b);t.append(tr);}
       b.append(el('span','Exact expressions · no inferred register width','blocklet-shared'));
     }else if(m.kind==='producer'){
       b.append(el('span',m.temp+' ← expression → '+m.name+'('+m.common.map(x=>x===null?'·':x).join(', ')+')','blocklet-shared'));
       const t=tableGrid(b,['Expression',...m.vary.map(k=>'arg '+(k+1))]);for(const r of m.rows){const tr=el('tr');valueCell(tr,r.expr,r.a);for(const k of m.vary)valueCell(tr,r.args[k],r.b);t.append(tr);}
       b.append(el('span','Each row executes its assignment then call','blocklet-shared'));
     }else if(m.kind==='aligned'){
       b.append(el('span','Aligned variants · '+m.groups.length+' branches · '+m.shared+' shared-shape rows','blocklet-shared'));
       const t=tableGrid(b,['Operation / template',...m.groups.map((g,i)=>'V'+(i+1))]);
       const header=el('tr');header.append(el('th','Guard'));for(const g of m.groups)valueCell(header,pocketSyntax.face(g.b).text,g.b);t.append(header);
       for(const r of m.rows){
         const tr=el('tr'),th=el('th',r.template);th.className='blocklet-aligned-label';th.style.paddingLeft=(3+Math.min(r.depth,5)*5)+'px';tr.append(th);
         for(const c of r.cells){if(c){const v=r.slots.length?r.slots.map(k=>c.parts.values[k]).join(' · '):'✓';valueCell(tr,v,c.node);}else valueCell(tr,'',null);}t.append(tr);
       }
       b.append(el('span','‹n› = differing numeric slot · ✓ = same displayed operation · — = no aligned operation; alignment is syntactic, not equivalence','blocklet-shared'));
     }else if(m.kind==='decode'){
       b.append(el('span',m.source+' · explicit bit tests','blocklet-shared'));
       const row=el('div',undefined,'blocklet-bit-strip');
       for(const f of [...m.fields].sort((a,b)=>b.bit-a.bit)){const x=el('div',undefined,'blocklet-bit-field');x.append(el('span',String(f.bit),'small'),chip((f.invert?'¬':'')+f.name,f.node,'blocklet-label'));row.append(x);}
       b.append(row,el('span','Unlisted bits not shown · ¬ = true when bit clear','blocklet-shared'));
     }else if(m.kind==='reads'){
       b.append(el('span',m.call+' → · '+m.rows.length+' separate calls','blocklet-shared'));
       const row=el('div',undefined,'blocklet-children');for(const r of m.rows)row.append(chip(r.name,r.node,'blocklet-label'));b.append(row,el('span','Source order · not one shared returned value','blocklet-shared'));
     }else if(m.kind==='convergence'){
       b.append(el('span',m.name+' ← '+m.seed+' · ordered '+m.direction+' replacements','blocklet-shared'));
       const t=tableGrid(b,['Candidate','Enclosing conditions']);
       for(const r of m.rows){const tr=el('tr');valueCell(tr,r.setup?r.candidate+' = '+r.setup.expr:r.candidate,r.setup?.node||r.write);
         const td=el('td'),g=el('div',undefined,'blocklet-guard-list');for(const x of r.guards)g.append(chip(x.kind==='compile'?x.label:pocketSyntax.face(x).text,x,'blocklet-label'));if(r.eligible)g.append(chip(r.eligible,r.branch,'blocklet-label'));if(!r.guards.length&&!r.eligible)g.append(el('span','—'));td.append(g);tr.append(td);t.append(tr);}
       b.append(el('span',(m.returns?'↩ '+m.name+' · ':'')+'Replace only when candidate '+m.direction+' current value; source order retained','blocklet-shared'));
     }else if(m.kind==='calls'){
       b.append(el('span',m.name+'('+m.common.map(x=>x===null?'·':x).join(', ')+') · ×'+m.nodes.length,'blocklet-shared'));
       if(m.vary.length<=1){const row=el('div',undefined,'blocklet-children');for(const [i,n] of m.nodes.entries())row.append(chip(m.vary.length?n.args[m.vary[0]]:String(i+1),n,'blocklet-label'));b.append(row);}
       else{const t=tableGrid(b,['#',...m.vary.map(k=>'arg '+(k+1))]);for(const [i,n] of m.nodes.entries()){const tr=el('tr');tr.append(el('th',String(i+1)));for(const k of m.vary)valueCell(tr,n.args[k],n);t.append(tr);}}
       b.append(el('span','Source order · · = varying argument','blocklet-shared'));
     }else{
       b.append(el('span',m.name+' → '+m.dest+' · '+m.width+' bits','blocklet-shared'));
       const strip=el('div',undefined,'blocklet-bit-strip');let high=m.width-1;
       function field(lo,hi,text,n){const x=el('div',undefined,'blocklet-bit-field');x.style.flexGrow=String(hi-lo+1);x.append(el('span',hi===lo?String(hi):hi+'–'+lo,'small'));if(n)x.append(chip(text,n,'blocklet-label'));else{x.dataset.zero='true';x.append(el('span','0'));}strip.append(x);}
       for(const f of m.fields){if(high>f.hi)field(f.hi+1,high,'0');field(f.lo,f.hi,f.condition||f.expr,f.node);high=f.lo-1;}
       if(high>=0)field(0,high,'0');b.append(strip,el('span','Conditional fields set to 1 when label holds; masked fields retain listed bits','blocklet-shared'));
     }
     return b;
   }
   function transferSketch(n,m,depth){
     const b=sketchBox(depth);b.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'),el('span','Source → destination','blocklet-shared'));
     const prefix=m.rows.some(r=>r.prefix.length),t=tableGrid(b,['Case',...(prefix?['Preceding calls']:[]),...m.columns]);
     for(const r of m.rows){const tr=el('tr'),th=el('th');caseLabel(th,r);tr.append(th);
       if(prefix){const td=el('td'),g=el('div',undefined,'blocklet-guard-list');for(const x of r.prefix)g.append(chip(x.witness,x,'blocklet-label'));if(!r.prefix.length)g.append(el('span','—'));td.append(g);tr.append(td);}
       for(const k of m.columns){const w=r.cells.get(k);valueCell(tr,w?.dst,w?.node);}t.append(tr);}
     b.append(el('span','Columns are source expressions; cells are assignment destinations. Source order retained. — = no listed transfer','blocklet-shared'));return b;
   }
   function stateWriteSketch(n,m,depth){
     const b=sketchBox(depth);b.append(chip('◈ '+m.selector,n,'blocklet-label'),el('span','Explicit state updates','blocklet-shared'));
     const t=tableGrid(b,['Case','Enclosing guards','Write']);
     for(const r of m.rows){
       const items=r.writes.length?r.writes:[null];
       for(let i=0;i<items.length;i++){
         const w=items[i],tr=el('tr'),th=el('th');if(i===0)caseLabel(th,r);tr.append(th);
         const td=el('td'),g=el('div',undefined,'blocklet-guard-list');
         if(w)for(const p of w.guards)g.append(chip(p.text,p.node,'blocklet-label'));if(!w?.guards.length)g.append(el('span','—'));td.append(g);tr.append(td);
         valueCell(tr,w?w.value:'',w?.node);t.append(tr);
       }
     }
     b.append(el('span','Writes in source order · ++/-- relative update · — no listed write; other actions omitted, not a complete transition model','blocklet-shared'));return b;
   }
   function compactMatrix(n,m,depth){
     const box=el('div',undefined,'blocklet-node blocklet-factor blocklet-matrix');depthAccent(box,depth);
     box.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'),el('span',m.lhs+' '+m.op+' · when column condition holds','blocklet-shared'));
     const sc=el('div',undefined,'blocklet-matrix-scroll'),t=el('table'),head=el('tr');head.append(el('th','Case'));
     for(const k of m.columns)head.append(el('th',k));t.append(head);
     for(const r of m.rows){
       const tr=el('tr'),th=el('th'),labels=r.labels.map(x=>pocketSyntax.face(x).text);
       // A set is explicitly a set of consecutive labels sharing one body.
       if(labels.length>1){const set=el('span',undefined,'blocklet-set');set.append(el('span','{'));for(const [i,c] of r.labels.entries()){if(i)set.append(el('span',','));set.append(chip(labels[i],c,'blocklet-label'));}set.append(el('span','}'));th.append(set);}
       else th.append(chip(labels[0],r.labels[0],'blocklet-label'));tr.append(th);
       for(const key of m.columns){const td=el('td'),w=r.cells.get(key);if(w){const b=chip(w.code,w.node,'blocklet-label blocklet-cell');b.title=key+' → '+w.node.label+' · L'+w.node.start;b.dataset.code=w.code;td.append(b);}else td.textContent='—';tr.append(td);}t.append(tr);
     }
     sc.append(t);box.append(sc);
     const legend=el('div',undefined,'blocklet-matrix-legend');for(const x of m.legend){const item=el('div');const code=el('strong',x.code);code.dataset.code=x.code;item.append(code,el('span',x.pattern.replaceAll('§','N')));legend.append(item);}box.append(legend,el('span','N = numeric suffix of condition · — = no listed write · cases end in break','blocklet-shared'));return box;
   }
   function compactTable(n,table,depth){
     const box=el('div',undefined,'blocklet-node blocklet-factor');depthAccent(box,depth);
     box.append(chip('◈ '+pocketSyntax.face(n).text,n,'blocklet-label'),el('span',table.lhs+' = '+table.receiver,'blocklet-shared'));
     const row=el('div',undefined,'blocklet-children');
     for(const r of table.rows){const c=el('div',undefined,'blocklet-delta');depthAccent(c,depth+1);c.append(chip('◇ '+r.key,r.branch,'blocklet-label'),chip('→ '+r.value,r.node,'blocklet-label'));row.append(c);}
     box.append(row,el('span','↩ break · each case','blocklet-shared'));return box;
   }
   function compactGuards(run,depth){
     const box=el('div',undefined,'blocklet-node blocklet-factor');depthAccent(box,depth);box.append(el('span',run[0].lhs+' '+run[0].op,'blocklet-shared'));
     const row=el('div',undefined,'blocklet-children');
     for(const r of run){const c=el('div',undefined,'blocklet-delta');depthAccent(c,depth+1);c.append(chip('◇ '+r.key,r.branch,'blocklet-label'),chip(r.rhs,r.node,'blocklet-label'));row.append(c);}
     box.append(row);return box;
   }
   function node(n,depth,root=n){
     if(n.kind==='choice'){if(n.children.length===1)return node(n.children[0],depth,root);const box=el('div',undefined,'blocklet-choice');depthAccent(box,depth);for(const b of n.children)box.append(node(b,depth,root));return box;}
     if(!structural&&!expanded.get(n.id+':raw')){
       const direct=pocketSketches.assignmentMatrix(n),priority=direct?null:pocketSketches.priorityMatrix(n);
       if(direct||priority){const box=direct?assignmentSketch(n,direct,depth):prioritySketch(n,priority,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show original separate case blocklets');b.className='blocklet-more';box.append(b);return box;}
     }
     const matrix=structural?null:pocketSketches.matrix(n);if(matrix&&!expanded.get(n.id+':raw')){
       const box=compactMatrix(n,matrix,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show original separate case blocklets');b.className='blocklet-more';box.append(b);return box;
     }
     const transfers=structural?null:pocketSketches.transferMatrix(n);
     if(transfers&&!expanded.get(n.id+':raw')){
       const box=transferSketch(n,transfers,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show full case bodies');b.className='blocklet-more';box.append(b);return box;
     }
     const stateWrites=structural?null:pocketSketches.stateWrites(n);
     if(stateWrites&&!expanded.get(n.id+':raw')){
       const box=stateWriteSketch(n,stateWrites,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show full case bodies');b.className='blocklet-more';box.append(b);return box;
     }
     const table=structural?null:pocketSketches.switchTable(n);if(table&&!expanded.get(n.id+':raw')){
       const box=compactTable(n,table,depth),b=button('⋯',()=>{expanded.set(n.id+':raw',true);redraw();},'Show original separate case blocklets');b.className='blocklet-more';box.append(b);return box;
     }
     const has=n.children.length>0&&(structural||!blockletInlineCalls(n)),container=el('div',undefined,has?'blocklet-node':'blocklet-leaf');container.dataset.kind=n.kind;depthAccent(container,depth);
     const h=el('div',undefined,'blocklet-head'),face=pocketSyntax.face(n),label=chip('',n,'blocklet-label');if(structural&&n.witness)face.text=n.witness;label.setAttribute('aria-label',(n.witness||n.label)+' · line '+n.start);if(n.witness)label.title=n.witness+' · L'+n.start;
     if(face.glyph)label.append(el('span',face.glyph,'blocklet-glyph'));label.append(el('span',face.text,'blocklet-text'));
     if(face.type){const badge=el('sup',face.type,'blocklet-type');badge.title=face.typeName;label.append(badge);}
     h.append(label);container.append(h);
     const inventory=structural?null:pocketSketches.caseInventory(n);
     if(inventory){
       const key=n.id+':inventory',show=expanded.get(key)??pinned;
       const b=button(show?'▤':'☷ '+n.children.length,()=>{expanded.set(key,!show);redraw();},show?'Show nested case bodies':'Show case-label inventory');b.className='blocklet-more';h.append(b);
       if(show){const list=el('div',undefined,'blocklet-case-index');
         for(const r of inventory){const item=el('div',undefined,'blocklet-case-entry');const labels=el('div',undefined,'blocklet-children');if(r.labels.length>1)labels.append(el('span','{'));for(const c of r.labels)labels.append(chip(pocketSyntax.face(c).text,c,'blocklet-label'));if(r.labels.length>1)labels.append(el('span','}'));item.append(labels);
           if(r.names.length)item.append(el('span',r.names.slice(0,3).join(' · ')+(r.names.length>3?' +'+(r.names.length-3):''),'blocklet-case-witness'));list.append(item);}
         container.append(list,el('span','Case labels · direct call/write names only; not a behavior summary','blocklet-shared'));return container;
       }
     }
     if(has){
       const state=expanded.get(n.id),outcomes=!structural&&n.kind==='branch'&&n.children.length<=2&&n.children.every(x=>/^(?:call|state|exit)$/.test(x.kind)&&!x.children.length)&&n.children.some(x=>x.kind==='exit'||x.kind==='call')?n.children:null;
       const open=state===undefined?(outcomes?false:(hits(n)||n.kind==='call')):state;
       const toggle=button(open?'▾':'▸ '+n.children.length,()=>{expanded.set(n.id,!open);redraw();},open?'Collapse nested blocklets':'Expand '+n.children.length+' nested blocklets');toggle.className='blocklet-fold';toggle.setAttribute('aria-expanded',String(open));h.prepend(toggle);
       // Whiteboard cue: summarize directly witnessed outcomes only. Preserve
       // source order; do not infer cleanup, ownership, or CFG edges.
       if(!open&&outcomes){
         const consequence=el('span',undefined,'blocklet-guard-list');
         for(const action of outcomes){
           const exact=action.witness||action.label;
           const glyph=action.kind==='exit'?'↩ ':action.kind==='call'?'↓ ':'← ';
           consequence.append(chip(glyph+(exact.length>64?exact.slice(0,61)+'…':exact),action,'blocklet-label'));
         }
         h.append(consequence);
       }
       if(open){const inner=el('div',undefined,'blocklet-children');container.append(inner);children(inner,n.children,state===true||n.kind==='call',n.id,depth+1,root);}
     }return container;
   }
   let rootLane=treeBox;
   function rootWitness(parent,element,witness){if(parent===rootLane)element._blockletRoot=witness;}
   function children(parent,ns,showAll,id,depth,root=null){
     const selected=showAll||expanded.get(id+':all')?ns:ns.filter(hits),set=new Set(selected);let skipped=[];
     function flush(){if(!skipped.length)return;const gap=[skipped[0].start,skipped.at(-1).end],count=skipped.length;const b=button('… +'+count,()=>{if(browse)browse(0,gap);else paintPinned(u,root,gap);},'Browse '+count+' operations at L'+gap[0]+'–'+gap[1]);b.className='blocklet-more blocklet-gap';rootWitness(parent,b,skipped.slice());parent.append(b);skipped=[];}
     for(let i=0;i<ns.length;i++){
       const n=ns[i];if(anchor&&parent===rootLane&&anchor.nodes.includes(n)){flush();continue;}
       const sketch=structural?null:pocketSketches.sequence(ns,i);
       // A complete sketch remains meaningful even when only part of its
       // source is visible. Large runs are bounded by the recognizers.
       if(sketch&&sketch.nodes.some(x=>set.has(x))){
         flush();
         const key=id+':sketch:'+i;
         if(expanded.get(key)){for(const x of sketch.nodes){const e=node(x,depth,root||x);rootWitness(parent,e,x);parent.append(e);}}
         else{const box=sequenceSketch(sketch,depth),b=button('⋯',()=>{expanded.set(key,true);redraw();},'Show original operations');b.className='blocklet-more';box.append(b);rootWitness(parent,box,sketch.nodes);parent.append(box);}
         i+=sketch.nodes.length-1;continue;
       }
       if(!set.has(n)){skipped.push(n);continue;}flush();
       const run=structural?null:pocketSketches.guards(ns,i);
       if(run&&run.every((_,j)=>set.has(ns[i+j]))&&!expanded.get(id+':raw:'+i)){
         const box=compactGuards(run,depth),start=i,b=button('⋯',()=>{expanded.set(id+':raw:'+start,true);redraw();},'Show separate conditional blocklets');b.className='blocklet-more';box.append(b);rootWitness(parent,box,ns.slice(i,i+run.length));parent.append(box);i+=run.length-1;
       }else{const rendered=node(n,depth,root||n);rootWitness(parent,rendered,n);parent.append(rendered);}
     }flush();
   }
   if(!structural&&roots.length){
     const shapes=pocketSketches.shapes?pocketSketches.shapes(roots):[];
     const facts=pocketSketches.facts?pocketSketches.facts(roots):null;
     const bailoutData=pocketSketches.bailouts?pocketSketches.bailouts(roots):null;
     const varCounts=new Map(),varStop=new Set(['if','else','for','while','switch','case','default','return','break','continue','goto','true','false','null','NULL','int','uint8_t','uint16_t','uint32_t','int32_t','size_t','const','static','void','bool','char','float','double','struct','class','auto']);
     const varLines=typeof lines!=='undefined'&&Array.isArray(lines)?lines.slice(Math.max(0,u.start-1),u.end):[];
     for(const line of varLines){for(const m of line.matchAll(/\b([A-Za-z_]\w{2,})\b/g)){const w=m[1];if(!varStop.has(w)&&!/^[A-Z0-9_]+$/.test(w))varCounts.set(w,(varCounts.get(w)||0)+1);}}
     const pulseVars=[...varCounts].filter(([,c])=>c>=2).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,4).map(([w])=>w);
     if(shapes.length||facts||pulseVars.length||!pinned){
       const ribbon=el('div',undefined,'blocklet-ribbon');
       if(facts){
         const badges=[];
         if(facts.loops===0)badges.push(['✓ no loops',true]);
         else badges.push(['↻ '+facts.loops+' loop'+(facts.loops===1?'':'s'),false]);
         if(facts.exits===0)badges.push(['✓ no exits',true]);
         if(facts.branches===0&&facts.switches===0&&facts.loops===0)badges.push(['✓ linear',true]);
         if(facts.calls===0)badges.push(['✓ no calls',true]);
         for(const [txt,safe] of badges){const b=el('span',txt,'blocklet-fact');if(safe)b.dataset.safe='true';b.title='AST-witnessed structural fact (does not exclude macro side effects)';ribbon.append(b);}
       }
       for(const s of shapes.slice(0,8)){
         const p=button('◈ '+s.kind+':'+s.count,()=>jump({start:s.start,end:s.end,label:s.kind,witness:s.kind+' L'+s.start+'–'+s.end}),'Jump to '+s.kind+' sketch at L'+s.start+'–'+s.end);
         p.className='blocklet-pill';ribbon.append(p);
       }
       const bailoutKey='root:bailouts',showBailouts=!!expanded.get(bailoutKey);
       if(bailoutData&&bailoutData.total>=2){
         const bb=button('↪ Exits:'+bailoutData.total,()=>{expanded.set(bailoutKey,!showBailouts);redraw();},'Toggle grouped Bailout Map by exit target (goto/return/break/continue)');
         bb.className='blocklet-bailout-btn';bb.setAttribute('aria-pressed',String(showBailouts));ribbon.append(bb);
       }
       const activePulseKey='root:pulse';let activePulse=expanded.get(activePulseKey)||'';
       function applyPulse(name){
         if(name){treeBox.dataset.pulse=name;const re=new RegExp('\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b'),writeRe=new RegExp('(?:^|[^=!<>])\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\s*(?:->|\\.)\\s*\\w+)*\\s*(?:[+\\-*/%&|^]|<<|>>)?=(?!=)');
           for(const btn of treeBox.querySelectorAll('button.blocklet-label')){const txt=btn.textContent||'';if(!re.test(txt)){delete btn.dataset.pulseRole;continue;}btn.dataset.pulseRole=/^(?:◇|if\b|else if\b|switch\b|while\b)/.test(txt.trim())?'branch':writeRe.test(txt)?'write':'read';}}
         else{delete treeBox.dataset.pulse;for(const btn of treeBox.querySelectorAll('button.blocklet-label'))delete btn.dataset.pulseRole;}
         for(const pb of ribbon.querySelectorAll('button.blocklet-pulse-btn'))pb.setAttribute('aria-pressed',String(pb.dataset.var===name));
       }
       for(const v of pulseVars){
         const pb=button('◉ '+v,()=>{activePulse=activePulse===v?'':v;expanded.set(activePulseKey,activePulse);applyPulse(activePulse);},'Variable Pulse (lexical): amber write · teal read · purple branch');
         pb.className='blocklet-pulse-btn';pb.dataset.var=v;pb.setAttribute('aria-pressed',String(activePulse===v));ribbon.append(pb);
       }
       const oracleBtn=button('⊕ Oracle',async()=>{
         const start=u.start,end=Math.min(u.end,u.start+80),snippet=(typeof lines!=='undefined'&&Array.isArray(lines)?lines.slice(start-1,end):[]).join('\n');
         const payload={schema:1,id:'candidate-'+u.name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),signature:'unreviewed',status:'investigate',generalization:'',shapes:shapes.map(x=>({kind:x.kind,count:x.count,start:x.start,end:x.end})),examples:[{repository:snapshot?.repo||'',path:current?.entry?.path||'',blob:current?.entry?.sha||snapshot?.commit||'',function:u.name,start,end,snippet}]};
         const json=JSON.stringify(payload,null,2);
         try{await navigator.clipboard.writeText(json);oracleBtn.textContent='Copied ✓';setTimeout(()=>{oracleBtn.textContent='⊕ Oracle';},1400);}catch{oracleBtn.textContent='Copy failed';}
       },'Copy pinned Oracle JSON candidate for Oracles/');
       oracleBtn.className='blocklet-oracle-btn';ribbon.append(oracleBtn);
       treeBox.append(ribbon);
       if(showBailouts&&bailoutData&&bailoutData.total>=2){
         const map=el('div',undefined,'blocklet-bailout-map');
         for(const g of bailoutData.groups){
           const row=el('div',undefined,'blocklet-bailout-row');
           row.append(el('span','↪ '+g.key+' ('+g.count+')','blocklet-bailout-target'));
           for(const item of g.items.slice(0,8)){
             const gText=item.guard.length>32?item.guard.slice(0,29)+'…':item.guard;
             row.append(chip(gText+' · L'+item.line,item.node,'blocklet-label'));
           }
           map.append(row);
         }
         treeBox.append(map);
       }
       if(activePulse)queueMicrotask(()=>applyPulse(activePulse));
     }
   }
   if(anchor){
     treeBox.classList.add('blocklet-anchored');
     const fixed=el('div',undefined,'blocklet-anchor'),bar=el('div',undefined,'blocklet-anchor-bar');
     const state=pocketSketches.intersects(anchor,view)?'In view':anchor.end<view[0][0]?'Earlier in function':'Later in function';
     bar.append(el('span','◆ '+state),button('×',dismissAnchor,'Dismiss this function landmark'));
     fixed.append(bar,sequenceSketch(anchor,0));fixed._blockletRoot=anchor.nodes;
     rootLane=el('div',undefined,'blocklet-current-lane');treeBox.append(fixed,rootLane);
   }
   children(rootLane,roots,all,'root',0);return treeBox;
 }

 const refToggle=button('↔',()=>{expandedCondition=null;if(domain==='rtl'){refLens=!refLens;rtlSelected=null;localSignature='';update();return;}selectedCue=null;selectedRemote=null;cancelNativeRef();refLens=!refLens;refSignature='';refreshRefs();update();measure();},'Toggle candidate caller/callee lens for current function');
 refToggle.className='reference-toggle';refToggle.disabled=true;refToggle.setAttribute('aria-label',domain==='rtl'?'RTL signal and design-unit references':'Function references');
 if(functions.length||domain==='rtl'){group.append(scope);if(!domain||domain==='rtl')group.append(refToggle);}if(domain){refLens=false;refPaint=null;paintRefRows();scope.title='Current source structure';}
 const topItems=el('div',undefined,'file-index-preview');
 const openIndex=button('☷',()=>showFileIndex(),'Browse all matching structures');openIndex.className='file-index-open';openIndex.setAttribute('aria-label','Browse all matching structures');
 function activateIndexRow(row){
   expandedCondition=null;selectedCue=null;selectedRemote=null;localSignature='';refSignature='';
   if(row.kind==='config'){
     const same=f.focusSymbol===row.name&&keys.includes('block:directive');
     f.focusSymbol=same?null:row.name;keys.splice(0,keys.length,'block:directive');f.focusFold=true;f.focusReveal=null;apply(false);
     if(!same)jumpTo(row.start,row.name,{start:row.start,end:row.end});
     return;
   }
   if(domain==='rtl'&&row.original?.key){rtlSelected=row.original;refLens=true;localSignature='';update();return;}
   jumpTo(row.start,row.name,{start:row.start,end:row.end});
 }
 function showFileIndex(){
   const overlay=el('div',undefined,'report file-index-dialog'),head=el('div',undefined,'note-header'),search=el('input',undefined,'saved-search'),list=el('div',undefined,'saved-list'),summary=el('div',undefined,'small'),items=sourceRows();
   const rows=items;
   search.type='search';search.placeholder='Find a function, condition, or structure';search.setAttribute('aria-label',search.placeholder);
   head.append(el('span','File index · '+f.entry.path.split('/').at(-1)),button('×',()=>overlay.remove(),'Close file index'));
   function render(){
     const q=search.value.trim().toLowerCase(),filtered=rows.filter(x=>!q||(x.name+' '+(x.detail||'')+' '+(x.terms||'')).toLowerCase().includes(q));
     summary.textContent=filtered.length+' / '+rows.length+' entries · '+(keys.length?'selected categories':'whole file')+' · source witnesses';
     list.replaceChildren();for(const row of filtered){
       const b=button('',()=>{overlay.remove();activateIndexRow(row);},row.name+' · L'+row.start+'–'+row.end);b.className='file-index-row';b.append(el('strong',row.name),el('span','L'+row.start+(row.end!==row.start?'–'+row.end:'')+' · '+(row.detail||row.kind),'small'));if(row.kind==='config')b.dataset.config='true';list.append(b);
     }
   }
   search.oninput=render;overlay.append(head,search,summary,list);panel.append(overlay);render();
 }
 function paintTop(){
   const items=sourceRows();topItems.replaceChildren();termButtons.length=0;
   const all=items;
   // Short preview; complete searchable index one tap away. Filtered items are
   // declaration witnesses in source order, not a global lexical ranking.
   const configs=all.filter(x=>x.kind==='config'),others=all.filter(x=>x.kind!=='config');const preview=configs.length?configs.slice(0,16).concat(keys.length>1?others.slice(0,4):[]):all.slice(0,domain&&!keys.length?18:8);
   openIndex.textContent='☷ '+all.length;openIndex.title='Browse all '+all.length+' matching entries';
   openIndex.hidden=!all.length;
   for(const row of preview){
     const b=button(row.name,()=>activateIndexRow(row),row.name+' · L'+row.start+' · '+(row.detail||row.kind));
     if(row.count)b.append(el('sup',String(row.count)));
     if(row.kind==='config'){b.dataset.config='true';b.setAttribute('aria-pressed',String(f.focusSymbol===row.name));}
     else {b.dataset.kind=row.kind;termButtons.push([row.original||{raw:row.name,line:row.start,occurrences:[row.start]},b]);}
     topItems.append(b);
   }
   if(keys.length&&!all.length)topItems.append(el('span','No named structures in selected categories','small'));
 }
 group.append(openIndex,topItems);
 if(glossary.length||functions.length||blocks.length)vocabStrip.append(group);const hasLocal=!!(domain||functions.length||f.localBeacons?.windows?.length||f.localBeacons?.length);if(hasLocal)beaconFooter.append(footerScope,blockPin,blockToggle,blockWhole,local);local.hidden=!discoveryVisible||!hasLocal;
 const rail=timeline(f,j=>jumpTo(j.line,j.term,j.range?{start:j.range[0],end:j.range[1]}:null),'wide');
 const railRow=el('div',undefined,'timeline-row');railRow.append(rail);
 const legend=el('div',undefined,'focus-legend'),legendList=el('div',undefined,'focus-list'),actions=el('div',undefined,'focus-actions');
 const available=[...((regions.length||glossary.length)?[['lexical','Discovery',regions]]:[]),...['comment','directive','type','function','data'].map((k,i)=>['block:'+k,(domainLabels(domain)?.[k]||['Comment','Define/import','Type','Function','Data'][i]),blocks.filter(x=>x.kind===k)]),...Object.keys(ROLE_LABELS).map(k=>['role:'+k,ROLE_LABELS[k],roles.filter(x=>x.kind===k||x.secondary?.kind===k)])].filter(x=>x[0]==='lexical'||x[2].length);
 for(const [key,label,rs] of available){const grouped=key==='block:directive',named=key==='block:function'&&functions.length&&!domain,blocksCount=grouped?logicalDirectives.length:named?functions.length:focusRanges(f,[key]).length,unit=grouped?' logical ':named?' detected function ':' contiguous ',description=label+' · '+blocksCount+unit+(named?(blocksCount===1?'scope':'scopes'):(blocksCount===1?'block':'blocks'))+' · tap to filter; tap again to remove';const b=button(label,()=>toggle(key),description);b.className='focus-key';if(key!=='block:comment'&&blocksCount){b.append(el('sup',String(blocksCount)));b.setAttribute('aria-label',label+' · '+blocksCount+unit+(named?(blocksCount===1?'scope':'scopes'):(blocksCount===1?'block':'blocks')));}if(key==='lexical')b.dataset.layer='lexical';else if(key.startsWith('block:'))b.dataset.block=key.slice(6);else b.dataset.role=key.slice(5);b.setAttribute('aria-pressed',String(key==='lexical'?discoveryVisible:keys.includes(key)));if(key==='lexical'){b.title='Show or hide purple discovery highlights; preference remembered'+(blocksCount?' · '+blocksCount+' contiguous discovery regions':'');b.dataset.discovery=String(discoveryVisible);}legendButtons.push({key,b,rs});legendList.append(b);}
 const count=el('span',undefined,'focus-count'),prev=button('‹',()=>step(-1),'Previous matching range'),next=button('›',()=>step(1),'Next matching range'),fold=button('Fold',()=>{f.focusFold=!f.focusFold;apply(true);},'Collapse unrelated ranges; tap again to restore'),clear=button('×',()=>{keys.splice(0);f.focusSymbol=null;f.focusFold=true;f.focusReveal=null;apply(true);},'Clear all source filters');
 fold.className='focus-action';clear.className='focus-action';prev.className=next.className='focus-action';prev.setAttribute('aria-label','Previous matching range');next.setAttribute('aria-label','Next matching range');
 if(regions.length){const sal=button('Salience',()=>{if(keys.length===1&&keys[0]==='lexical'&&f.focusFold){keys.splice(0);f.focusReveal=null;}else{keys.splice(0,keys.length,'lexical');f.focusSymbol=null;f.focusFold=true;f.focusReveal=null;}apply(true);},'Collapse low-salience boilerplate outside lexical hotspots in one tap');sal.className='focus-key';sal.dataset.salience='true';sal.setAttribute('aria-pressed',String(keys.length===1&&keys[0]==='lexical'&&f.focusFold));legendList.prepend(sal);}
 actions.append(count,prev,next,fold,clear);legend.append(legendList,actions);if(available.length)railRow.append(legend);vocabStrip.append(railRow);
 function sizeEndSpace(){const height=Math.ceil(read.clientHeight*(1-SOURCE_FOCAL_FRACTION));if(height>0&&endSpace.style.height!==height+'px')endSpace.style.height=height+'px';}
 function measure(){
   sizeEndSpace();
   // Geometry is rebuilt only when visibility/layout changes. Scroll uses the
   // original line ranges rather than an assumed uniform document height.
   const top=pre.getBoundingClientRect().top;
   layout=chunks.filter(x=>!x.node.hidden).map(x=>{const rect=x.node.getBoundingClientRect();return {...x,y:rect.top-top,h:rect.height};});
 }
 function visible(){
   const view=read.getBoundingClientRect(),top=pre.getBoundingClientRect().top,lo=view.top-top,hi=view.bottom-top,out=[];
   let left=0,right=layout.length;while(left<right){const mid=(left+right)>>1;if(layout[mid].y+layout[mid].h<=lo)left=mid+1;else right=mid;}
   for(let i=left;i<layout.length&&layout[i].y<hi;i++){const x=layout[i],lh=x.h/Math.max(1,x.b-x.a+1)||18.6;out.push([Math.max(x.a,x.a+Math.floor((lo-x.y)/lh)),Math.min(x.b,x.a+Math.ceil((hi-x.y)/lh)-1)]);}
   return out.filter(x=>x[0]<=x[1]);
 }
 function scrollTo(line,focus=false){const x=chunks.find(x=>line>=x.a&&line<=x.b&&!x.node.hidden);if(!x)return;sizeEndSpace();const rect=x.node.getBoundingClientRect(),lh=rect.height/Math.max(1,x.b-x.a+1);read.scrollTop+=rect.top+(line-x.a)*lh-read.getBoundingClientRect().top+(focus?lh/2-read.clientHeight*SOURCE_FOCAL_FRACTION:0);}
 function expandCondition(t,label){
   expandedCondition=t;localSignature='';local.replaceChildren();local.hidden=false;local.classList.remove('reference-beacons');
   local.append(button('‹ Back',()=>{expandedCondition=null;localSignature='';local.scrollTop=0;update();},'Return to local glossary'),button('L'+t.line,()=>{expandedCondition=null;localSignature='';jumpTo(t.line,label);},'Jump to condition'));
   appendPredicate(local,t.fullCondition||label,t.following||'');local.scrollTop=0;
 }
 function update(){
   if(!pre.isConnected)return;lastVisible=visible();if(!lastVisible.length)return;
   const lo=lastVisible[0][0],hi=lastVisible.at(-1)[1],near=Math.max(4,Math.ceil(lastVisible.reduce((n,x)=>n+x[1]-x[0]+1,0)/3));
   rail.setPosition(lo,hi-lo+1);
   const view=read.getBoundingClientRect(),focal=sourceFocalLine(layout,view.top-pre.getBoundingClientRect().top+read.clientHeight*SOURCE_FOCAL_FRACTION);
   const u=domain==='rtl'?beaconScope(functions.filter(x=>x.container),lastVisible,focal):beaconScope(functions,lastVisible,focal);f.visibleRange=[lo,hi];f.contextScope=u?[u.start,u.end]:null;
   const readingContainer=containers.filter(x=>x.start<=focal&&x.end>=focal).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0];
   const scopeSummary=x=>x?{name:x.name,start:x.start,end:x.end}:null;
   f.readingView={ranges:lastVisible.slice(0,64),scope:scopeSummary(u),container:scopeSummary(readingContainer)};publishReadingContext();if(u!==activeScope){activeScope=u;scope.textContent=u?symbolText('scope',domain==='rtl'&&u.label==='architecture'?u.entity+' · '+u.name:u.name+(domain?'':'()')):'File scope';scope.title=u?u.name+' · L'+u.start+'–'+u.end+' · tap to jump to declaration':'Outside detected function';scope.disabled=!u;scope.dataset.active=String(!!u);footerScope.hidden=!u;footerScope.textContent=u?symbolText('scope',domain==='rtl'&&u.label==='architecture'?u.entity+' · '+u.name:u.name+(domain?'':'()'))+(u.effect?' · '+u.effect:''):'';footerScope.title=scope.title;}
   for(const [t,b] of termButtons){const hits=t.occurrences||[t.line],inView=hits.some(l=>lastVisible.some(x=>l>=x[0]&&l<=x[1])),nearView=!inView&&hits.some(l=>lastVisible.some(x=>l>=x[0]-near&&l<=x[1]+near));b.dataset.inView=inView?'yes':nearView?'near':'no';b.dataset.scope=String(!!u&&u.name===t.raw);b.dataset.related=String(!!u&&!inView&&(u.refs||[]).some(([name])=>name===t.raw));}
   if(blockletMode()){refreshRefs();paintBlocklets(u);for(const {b,rs} of legendButtons)b.dataset.inView=String(rs.some(r=>lastVisible.some(x=>overlaps(r.start,r.end,x))));return;}
   paintBlocklets(u);
   if(expandedCondition){local.hidden=false;return;}
   if(domain==='rtl'){
     refToggle.disabled=false;refToggle.setAttribute('aria-pressed',String(refLens));
     const inView=l=>lastVisible.some(([a,b])=>l>=a&&l<=b),proc=functions.filter(x=>x.process&&x.start<=focal&&x.end>=focal).sort((a,b)=>(a.end-a.start)-(b.end-b.start))[0];
     const active=rtlSelected||u,sourceItems=(f.cues||[]).filter(t=>inView(t.line)&&(!u||t.line>=u.start&&t.line<=u.end));
     const uniq=new Map();for(const t of sourceItems.sort((a,b)=>(b.rank||0)-(a.rank||0)||a.line-b.line)){const key=t.key||t.label;if(!uniq.has(key))uniq.set(key,t);}
     const items=[...uniq.values()].slice(0,15),sig=refEpoch+'|'+(u?.start||0)+'|'+(proc?.start||0)+'|'+String(refLens)+'|'+(active?.key||'')+'|'+items.map(t=>t.label+':'+t.line).join('|');
     if(sig!==localSignature){
       localSignature=sig;local.replaceChildren();local.classList.add('reference-beacons');
       const jump=(p,l,label)=>{if(p===f.entry.path){jumpTo(l,label);}else{const e=snapshot.entries.find(x=>x.path===p&&x.type==='blob');if(e)openFile(e,{line:l,term:label});}};
       const search=name=>window.open('https://github.com/search?type=code&q='+encodeURIComponent('repo:'+snapshot.repo+' "'+name+'"'),'_blank','noopener,noreferrer');
       if(refLens&&active?.key){
         const related=rtlRelations(sourceIndex,f.entry.path,active.key),signal=active.key.startsWith('signal:');
         const picker=el('select');picker.setAttribute('aria-label','Inspect signal in current design unit');picker.title='Choose any indexed signal in this design unit';picker.append(new Option('Signal…',''));for(const t of (f.signals||[]).filter(t=>!u||t.unit===u.key).sort((a,b)=>a.name.localeCompare(b.name)))picker.append(new Option(t.name,t.key));picker.value=signal?active.key:'';picker.onchange=()=>{const t=f.signals.find(x=>x.key===picker.value);rtlSelected=t||null;localSignature='';update();};local.append(picker);
         local.append(el('span',signal?'Signal · '+(active.raw||active.name||active.key.split(':').at(-1)):'Design unit · '+(active.name||active.raw||active.key.split(':').at(-1)),'ref-label'));
         for(const [kind,label,prefix] of [['definition','Declaration','↗ '],['driver','Drivers','↑ '],['read','Reads','↓ '],['use','Instances','↑ '],['connection','Connections','↔ ']]){
           const hits=related.filter(d=>d.direction===kind);if(!hits.length)continue;local.append(el('span',label+' '+hits.length,'ref-label'));
           for(const d of hits.slice(0,8)){const b=button(prefix+(d.path===f.entry.path?'L'+d.line:d.path.split('/').pop()+':'+d.line)+' · '+d.label,()=>jump(d.path,d.line,d.label),'Static witness · '+d.path+':'+d.line);b.dataset.direction=kind==='driver'||kind==='use'?'up':kind==='read'?'down':'native';local.append(b);}
         }
         const name=active.key.startsWith('signal:')?active.key.split(':').at(-1):active.name||active.key.split(':').at(-1);
         local.append(button('Search '+name,()=>search(name),'GitHub text search; not scoped semantic resolution'));
         if(!related.length)local.append(el('span','No indexed witnesses yet','ref-label'));
       }else{
         if(proc){const [kind,label]=rtlSymbol(proc);local.append(symbolButton(kind,label,()=>jumpTo(proc.start,proc.name),'Current process'));}
         for(const t of items){const [kind,label]=rtlSymbol(t);const b=symbolButton(kind,label,()=>{if(kind==='condition'){expandCondition(t,label);return;}if(t.key){rtlSelected=t;refLens=true;localSignature='';update();}else jumpTo(t.line,t.label);},t.key?'Inspect declaration, drivers, reads or connections':'Source witness · L'+t.line);b.dataset.inView='yes';local.append(b);}
       }
     }
     local.hidden=!discoveryVisible&&!refLens;
     for(const {b,rs} of legendButtons)b.dataset.inView=String(rs.some(r=>lastVisible.some(x=>overlaps(r.start,r.end,x))));
     return;
   }
   if(domain){
     const inView=l=>lastVisible.some(([a,b])=>l>=a&&l<=b),nearView=l=>lastVisible.some(([a,b])=>l>=a-near&&l<=b+near);
     const items=(f.cues||[]).filter(t=>nearView(t.line)).sort((a,b)=>Number(inView(b.line))-Number(inView(a.line))||a.line-b.line).slice(0,14);
     const sig=refEpoch+'|'+(u?.start||0)+'|'+items.map(t=>t.label+':'+t.line+':'+inView(t.line)).join('|');
     if(sig!==localSignature){localSignature=sig;local.replaceChildren();const relationButton=(d,prefix)=>{const link=button(prefix+d.label,()=>{if(d.path===f.entry.path)jumpTo(d.line,d.label);else{const e=snapshot.entries.find(x=>x.path===d.path);if(e)openFile(e,{line:d.line,term:d.label});}},'Indexed name candidate · '+d.path+':'+d.line);link.dataset.direction=prefix==='↑ '?'up':prefix==='↓ '?'down':'native';local.append(link);};if(u?.key)for(const d of domainRelations(sourceIndex,domain,u.key).filter(d=>d.direction==='use'||d.direction==='member').slice(0,5))relationButton(d,d.direction==='member'?'∈ ':domain==='make'?'↓ ':'↔ ');for(const t of items){const [kind,label]=buildSymbol(domain,t);const b=symbolButton(kind,label,()=>{if(kind==='condition')expandCondition(t,label);else jumpTo(t.line,t.label);},'Source witness · L'+t.line);b.dataset.inView=inView(t.line)?'yes':'near';local.append(b);if(t.key){const matches=domainRelations(sourceIndex,domain,t.key).filter(d=>d.direction==='definition'&&(d.path!==f.entry.path||d.line!==t.line));for(const d of matches.slice(0,2))relationButton(d,'↗ ');}}}
     local.hidden=!discoveryVisible||!hasLocal;
     for(const {b,rs} of legendButtons)b.dataset.inView=String(rs.some(r=>lastVisible.some(x=>overlaps(r.start,r.end,x))));
     return;
   }
   refreshRefs();
   if(!refLens&&!selectedCue&&discoveryVisible&&u&&(directionEpoch!==refEpoch||directionScope!==u)){
     if(refCacheEpoch!==refEpoch){refCache=referenceMap(sourceIndex);refCacheEpoch=refEpoch;}
     directions=scopeDirections(sourceIndex,refCache,f.entry.path,u,cueMap.get(u.start)||[],lines);
     directionEpoch=refEpoch;directionScope=u;
   }
   const structural=!!u&&cueMap.has(u.start),locals=!refLens&&discoveryVisible?(structural?visibleStructuralCues(cueMap.get(u.start),lastVisible):localBeacons(f.localBeacons||[],lastVisible,13).filter(t=>t.raw!==u?.name).slice(0,12)):[],signature=(structural?'struct:':'lex:')+(u?.start||0)+'|'+locals.map(t=>{
     if(t.kind==='field'&&assignments.has(t.raw+'|'+t.line))t.label=symbolText('write',t.raw+' = '+assignments.get(t.raw+'|'+t.line));
     if(t.kind==='call'){const ds=refCache?.defs.get(t.raw.split(/\.|->|::/).at(-1))||[],here=ds.filter(d=>d.path===f.entry.path),pick=here.length===1?here[0]:!here.length&&ds.length===1?ds[0]:null;if(pick?.effect)t.label+=' · '+(pick.path===f.entry.path?'':'? ')+pick.effect;}
     return t.label+':'+t.active+':'+t.line;
   }).join('|')+'|'+(u&&discoveryVisible&&directionScope===u?directions.map(t=>t.label+':'+t.destinations.map(d=>d.path+':'+d.line).join(',')).join('|'):'');
   if(!refLens&&!selectedCue&&signature!==localSignature){localSignature=signature;local.replaceChildren();if(u&&discoveryVisible){for(const d of [...containmentWitnesses(containers,functions,u),...declaredMembership(associations,u)].slice(0,4))local.append(symbolButton(d.kind,d.name,()=>jumpTo(d.line,d.name),d.detail||'Lexical source range · L'+d.line));}if(u&&discoveryVisible&&directionScope===u)for(const t of directions){const b=button(t.label,()=>{selectedCue=t;selectedRemote=null;cancelNativeRef();refSignature='';refreshRefs();measure();},t.raw+' · '+t.destinations.length+' source-backed candidates');b.dataset.directionLead=t.family;local.append(b);}for(const t of locals){const b=button(t.label,()=>{if(structural&&['call','field','dispatch','guard'].includes(t.kind)){selectedCue=t;selectedRemote=t.kind==='call'?definitionProbeURL(snapshot,f,t):null;refSignature='';refreshRefs();measure();}else jumpTo(t.line,t.raw);},(structural?'Structural syntax candidate · tap call/member/dispatch to explore':'Local lexical witness')+' · L'+t.line);b.dataset.inView=t.active?'yes':'near';if(structural){b.dataset.cue=t.kind;if(t.symbol)b.dataset.symbol=t.symbol;if(t.kind==='guard')b.title='Tap to expand full condition and source relationships';}local.append(b);}if(structural&&!locals.length)local.append(el('span','No calls, member accesses or case labels in view','ref-label'));}if(!refLens&&!selectedCue)local.hidden=!discoveryVisible||!hasLocal;
   for(const {b,rs} of legendButtons)b.dataset.inView=String(rs.some(r=>lastVisible.some(x=>overlaps(r.start,r.end,x))));
 }
 function refreshRefs(){
   const u=activeScope;
   if(selectedCue){paintAssociation();return;}
   refToggle.disabled=!u&&!refLens;refToggle.setAttribute('aria-pressed',String(refLens));
   if(!refLens){cancelNativeRef();if(refSignature||refPaint){refSignature='';refPaint=null;localSignature='';local.replaceChildren();local.classList.remove('reference-beacons');paintRefRows();}return;}
   const remote=nativeRefState(snapshot,f,u,()=>{if(current!==f||!refLens||!shown||!local.isConnected)return;refSignature='';refreshRefs();});
   const sig=refEpoch+'|'+f.entry.path+'|'+(u?.start||0)+'|'+remote.status;if(sig===refSignature)return;refSignature=sig;
   if(refCacheEpoch!==refEpoch){refCache=referenceMap(sourceIndex);refCacheEpoch=refEpoch;}
   const v=u?functionNeighbors(refCache,f.entry.path,u):{upstream:[],downstream:[]};
   refPaint=new Map();
   for(const [direction,list] of [['up',v.upstream],['down',v.downstream]])for(const node of list){
     const parts=node.path.split('/');for(let i=1;i<=parts.length;i++){const p=parts.slice(0,i).join('/'),x=refPaint.get(p)||{up:0,down:0};x[direction]++;refPaint.set(p,x);}
   }
   for(const node of remote.groups||[]){const parts=node.path.split('/');for(let i=1;i<=parts.length;i++){const p=parts.slice(0,i).join('/'),x=refPaint.get(p)||{up:0,down:0};x.native=(x.native||0)+node.count;refPaint.set(p,x);}}
   paintRefRows();local.replaceChildren();local.classList.add('reference-beacons');local.hidden=false;
   const unmatched=u?(u.refs||[]).filter(([raw])=>!(refCache.defs.get(raw.split(/\.|->|::/).at(-1))||[]).length):[];
   const label=el('span',u?'↑ '+v.upstream.length+' · ↓ '+v.downstream.length+(unmatched.length?' · '+unmatched.length+' unresolved':'')+' · '+refCache.files+' indexed code files':'No detected function in view','ref-label');label.title='Name-only candidate references; not a resolved call graph. Unindexed source is unknown.';local.append(label);
   if(u){const remoteLabel=remote.status==='loading'?'GitHub…':remote.status==='ready'?'↗ '+remote.groups.length+' files · '+(remote.backend==='BLACKBIRD'?'search':remote.backend):remote.status==='error'?'GitHub unavailable · local map':'GitHub unsupported';const badge=el('span',remoteLabel,'ref-label');badge.title=remote.error||'GitHub repository-wide reference hits, not necessarily function calls';local.append(badge);}
   for(const node of (remote.groups||[]).slice(0,12)){const b=button('↗ '+node.path.split('/').pop()+(node.count>1?' ×'+node.count:''),()=>{const e=snapshot?.entries.find(x=>x.path===node.path&&x.type==='blob');if(e)openFile(e,{line:1,term:u.name,nativeReference:node.positions});},node.path+' · '+node.count+' GitHub reference hits · '+remote.backend);b.dataset.direction='native';local.append(b);}
   for(const [direction,list] of [['up',v.upstream],['down',v.downstream]])for(const node of list.slice(0,12)){
     const b=button((direction==='up'?'↑ ':'↓ ')+node.name+(node.ambiguity?' ?':''),()=>{const e=snapshot?.entries.find(x=>x.path===node.path&&x.type==='blob');if(!e)return;const l=direction==='up'?node.line:node.start;if(node.path===f.entry.path)jumpTo(l,node.name);else openFile(e,{line:l,term:node.name});},node.path+' · L'+(direction==='up'?node.line:node.start)+' · '+node.raw+' · candidate name match'+(node.ambiguity?' (ambiguous)':''));b.dataset.direction=direction;local.append(b);
   }
   for(const [raw,line] of unmatched.slice(0,12)){const b=button('↓ '+raw+' ?',()=>jumpTo(line,raw),'Unresolved call-name witness · L'+line+' · definition not found in indexed files');b.dataset.direction='unresolved';local.append(b);}
   if(v.upstream.length>12||v.downstream.length>12||unmatched.length>12||(remote.groups?.length||0)>12)local.append(el('span','More marked in tree','ref-label'));
 }
 function paintAssociation(){
   const t=selectedCue;if(!t)return;
   const sigBase='association|'+refEpoch+'|'+t.kind+'|'+t.raw+'|'+t.line;
   if(!t.neighbors||t.neighborEpoch!==refEpoch){const owner=functions.find(u=>u.start<=t.line&&u.end>=t.line);if(t.kind==='direction'){if(refCacheEpoch!==refEpoch){refCache=referenceMap(sourceIndex);refCacheEpoch=refEpoch;}t.neighbors=scopeDirections(sourceIndex,refCache,f.entry.path,owner,cueMap.get(owner?.start)||[],lines).find(d=>d.family===t.family&&d.raw===t.raw)?.destinations||[];}else t.neighbors=associationNeighbors(sourceIndex,f.entry.path,t,cueMap.get(owner?.start)||[]);t.neighborEpoch=refEpoch;}
   const candidates=t.neighbors,localDef=candidates.filter(x=>x.kind==='definition'&&x.path===f.entry.path);
   const remote=selectedRemote&&localDef.length!==1?nativeRefState(snapshot,f,t,()=>{if(current===f&&selectedCue===t&&shown&&local.isConnected){refSignature='';paintAssociation();}},selectedRemote):{status:'local'};
   const sig=sigBase+'|'+remote.status;if(sig===refSignature)return;refSignature=sig;
   refPaint=new Map();const mark=(p,n=1)=>{const parts=p.split('/');for(let i=1;i<=parts.length;i++){const k=parts.slice(0,i).join('/'),x=refPaint.get(k)||{association:0};x.association+=n;refPaint.set(k,x);}};
   for(const n of candidates)mark(n.path);for(const n of remote.groups||[])mark(n.path,n.count);paintRefRows();
   local.replaceChildren();local.hidden=false;local.classList.add('reference-beacons');
   const reset=()=>{selectedCue=null;selectedRemote=null;cancelNativeRef();refSignature='';localSignature='';refPaint=null;paintRefRows();local.classList.remove('reference-beacons');};
   local.append(button(t.kind==='guard'?'‹ Back':'‹ '+t.raw,()=>{reset();local.scrollTop=0;update();measure();},'Return to local cues'));
   local.append(button('L'+t.line,()=>jumpTo(t.line,t.raw),'Original evidence'));
   if(t.kind==='guard'){appendPredicate(local,t.fullCondition||t.raw,t.following||'');local.scrollTop=0;}
   const jump=n=>{reset();if(n.path===f.entry.path){jumpTo(n.line,n.term);return;}const e=snapshot.entries.find(x=>x.path===n.path&&x.type==='blob');if(e)openFile(e,{line:n.line,term:n.term});};
   for(const n of candidates.slice(0,32)){
     // A declared table/binding target with a unique same-file body can be followed
     // directly; keep the initializer available as a separate source witness.
     const defs=n.kind==='binding'?(sourceIndex.get(n.path)?.functions||[]).filter(u=>u.name===n.term):[];
     const b=button(n.label,()=>jump(defs.length===1?{...n,line:defs[0].start}:n),n.detail+' · '+n.path+':'+n.line+(defs.length===1?' · tap for definition':''));
     local.append(b);if(defs.length===1)local.append(button('L'+n.line,()=>jump(n),'Binding witness · '+n.path+':'+n.line));
   }
   for(const n of remote.groups||[]){if(candidates.some(x=>x.kind==='definition'&&x.path===n.path))continue;local.append(button('↓ '+n.path.split('/').pop(),()=>{const e=snapshot.entries.find(x=>x.path===n.path&&x.type==='blob');if(e)openFile(e,{line:1,term:selectedRemote.name,nativeReference:n.positions});},'GitHub definition candidate · '+remote.backend+' · '+n.path));if(local.children.length>24)break;}
   const n=candidates.length;if(n>32)local.append(el('span','Showing first 32 · more marked in tree','ref-label'));const coverage=t.kind==='field'?' · exact spelling / indexed files':t.kind==='dispatch'?' · declared candidates / current file':t.kind==='guard'?' · braced body / syntactic evidence':t.kind==='direction'?' · source witnesses':' · name candidates';
   local.append(el('span',n+' local'+coverage+(remote.status==='loading'?' · GitHub…':remote.status==='ready'?' · '+remote.groups.length+' GitHub files':remote.status==='error'?' · GitHub unavailable':''),'ref-label'));
 }
 refRefresh=domain?update:refreshRefs;
 function step(direction){if(!ranges.length)return;const anchor=lastVisible[0]?.[0]||1;if(keys.length===1&&keys[0]==='block:directive'){const g=directiveStep(activeDirectiveGroups(),anchor,direction);if(g)jumpTo(g.start,'Directive group',{start:g.start,end:g.parts[0][1]});return;}if(keys.length===1&&keys[0]==='block:function'&&!domain&&functions.length){const ordered=functions.slice().sort((a,b)=>a.start-b.start),line=f.readingView?.ranges?.[0]?.[0]||anchor,u=beaconScope(ordered,lastVisible,line),i=ordered.indexOf(u),next=i>=0?ordered[(i+direction+ordered.length)%ordered.length]:direction>0?(ordered.find(x=>x.start>line)||ordered[0]):([...ordered].reverse().find(x=>x.start<line)||ordered.at(-1));jumpTo(next.start,next.name,{start:next.start,end:next.end});return;}const inside=ranges.findIndex(r=>anchor>=r[0]&&anchor<=r[1]);let target;if(inside>=0)target=ranges[(inside+direction+ranges.length)%ranges.length];else target=direction>0?(ranges.find(r=>r[0]>anchor)||ranges[0]):([...ranges].reverse().find(r=>r[1]<anchor)||ranges.at(-1));jumpTo(target[0], 'Matching range', {start:target[0],end:target[1]});}
 function toggle(key){if(key==='lexical'){discoveryVisible=!discoveryVisible;try{localStorage.setItem('github-pocket-discovery-v1',discoveryVisible?'on':'off');}catch(e){log('discovery-pref-write-error',{message:String(e)});}paintDiscovery();if(!refLens&&!selectedCue)local.hidden=!discoveryVisible||!hasLocal;measure();update();renderNav();return;}const i=keys.indexOf(key);if(i>=0)keys.splice(i,1);else{if(!keys.length)f.focusFold=true;keys.push(key);}if(!keys.includes('block:directive'))f.focusSymbol=null;f.focusReveal=null;apply(true);}
 function paintDiscovery(){pre.dataset.discovery=String(discoveryVisible);group.dataset.discovery=String(discoveryVisible);rail.setDiscovery(discoveryVisible);for(const {key,b} of legendButtons)if(key==='lexical'){b.dataset.discovery=String(discoveryVisible);b.setAttribute('aria-pressed',String(discoveryVisible));}}
 function apply(move=false){
   const anchor=lastVisible[0]?.[0]||jumpLine||1;
   ranges=selectedRanges();paintTop();const active=keys.length>0,folded=active&&!!f.focusFold;
   for(const g of gaps)g.remove();gaps=[];
   for(const x of chunks){x.match=!active||ranges.some(r=>overlaps(x.a,x.b,r));x.node.dataset.dim=String(active&&!x.match);x.node.dataset.match=String(active&&x.match);x.node.hidden=false;}
   if(folded){
     for(let i=0;i<chunks.length;){if(chunks[i].match){i++;continue;}let j=i+1;while(j<chunks.length&&!chunks[j].match)j++;const xs=chunks.slice(i,j),lo=xs[0].a,hi=xs.at(-1).b,expanded=f.focusReveal!=null&&f.focusReveal>=lo&&f.focusReveal<=hi;
       const gap=button((expanded?'▾ ':'▸ ')+'L'+lo+'–'+hi+' · '+(hi-lo+1)+' unrelated lines',()=>{f.focusReveal=expanded?null:lo;apply(false);scrollTo(expanded?(ranges.find(r=>r[0]>hi)?.[0]||ranges.at(-1)?.[1]||1):lo);update();},'Expand or collapse this unrelated range');gap.className='source-gap';xs[0].node.before(gap);gaps.push(gap);for(const x of xs)x.node.hidden=!expanded;i=j;}
   }
   pre.dataset.filtered=String(active);rail.setFilter(keys);
   for(const {key,b} of legendButtons)b.setAttribute('aria-pressed',String(key==='lexical'?discoveryVisible:keys.includes(key)));paintDiscovery();
   actions.hidden=!active;prev.disabled=next.disabled=!ranges.length;fold.disabled=!ranges.length;fold.setAttribute('aria-pressed',String(folded));fold.textContent=folded?'Unfold':'Fold';count.textContent=(keys.length===1&&keys[0]==='block:directive'?activeDirectiveGroups().length+' groups'+(f.focusSymbol?' · '+f.focusSymbol:'')+' · ':keys.length===1&&keys[0]==='block:function'&&!domain&&functions.length?functions.length+' scopes · ':'')+ranges.length+' ranges · '+ranges.reduce((n,r)=>n+r[1]-r[0]+1,0)+'/'+lines.length+' lines';
   measure();
   if(move){
     let target=anchor;if(active&&!ranges.some(r=>anchor>=r[0]&&anchor<=r[1]))target=ranges.find(r=>r[0]>=anchor)?.[0]||ranges[0]?.[0]||anchor;
     scrollTo(target);measure();
   }update();
 }
 function jumpTo(line,term,range){
   f.jump={line,term};f.activeRegion=range||{start:Math.max(1,line-8),end:Math.min(lines.length,line+15)};
   if(f.focusFold&&keys.length&&!ranges.some(r=>line>=r[0]&&line<=r[1])){f.focusReveal=line;apply(false);}
   // Jump within existing chunks; avoid rebuilding the entire file per tap.
   for(const x of chunks)if(x.node.classList.contains('source-jump'))x.node.classList.remove('source-jump');scrollTo(line,true);for(const [t,b] of termButtons)b.setAttribute('aria-pressed',String(t.line===line&&t.raw===term));update();say('Source · L'+line+(term?' · '+term:''));log('source-focus',{path:f.entry.path,line,term});
 }
 let measuredWidth=read.clientWidth,measuredHeight=read.clientHeight;const scheduleUpdate=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;if(current!==f||!pre.isConnected)return;if(measuredWidth!==read.clientWidth||measuredHeight!==read.clientHeight){measuredWidth=read.clientWidth;measuredHeight=read.clientHeight;measure();}update();});}};read.onscroll=scheduleUpdate;
 if(typeof ResizeObserver==='function'){sourceResize=new ResizeObserver(scheduleUpdate);sourceResize.observe(read);}
 apply(false);
 requestAnimationFrame(()=>{if(current!==f||atlasMode||!pre.isConnected)return;measure();if(jumpLine){if(f.focusFold&&keys.length&&!ranges.some(r=>jumpLine>=r[0]&&jumpLine<=r[1])){f.focusReveal=jumpLine;apply(false);}scrollTo(jumpLine,true);say('Source · L'+jumpLine+(jump.term?' · '+jump.term:''));}update();});
}
  function renderReader(){
    if(current)current.readingView=null;publishReadingContext();
    paintSaved();
    closeBlockletSide();beaconFooter.dataset.blocklets='false';cancelNativeRef();sourceResize?.disconnect();sourceResize=null;refRefresh=null;refPaint=null;read.onscroll=null;read.replaceChildren();related.replaceChildren();vocabStrip.replaceChildren();beaconFooter.replaceChildren();vocabStrip.hidden=true;related.hidden=true;native.hidden=!snapshot;rawBtn.hidden=true;probeBtn.hidden=!(current?.text!=null&&!atlasMode)&&!/^\/[^/]+\/[^/]+\/blob\/.+/.test(location.pathname);atlasBtn.textContent=atlasMode?'File':'Explore';atlasBtn.setAttribute('aria-pressed',String(atlasMode));
    if(atlasMode&&snapshot){native.href=githubURL();renderAtlas();return;}
    if(snapshot)native.href=githubURL(current?.entry.path||'');
    if(!current){title.textContent=snapshot?(dir?dir+'/':'Repository overview'):'Select a file';read.append(el('div',snapshot?'Search every path, open a folder or select a file. Explore reveals the repository vocabulary.':'Open a repository to begin.','content'));return;}
    title.textContent=current.entry.path;if(current.loading){read.append(el('div','Loading…','content'));return;}if(current.error){read.append(el('div',current.error,'content'));return;}
    const isMD=/\.(md|markdown)$/i.test(current.entry.path);rawBtn.hidden=!isMD;rawBtn.textContent=raw?'Preview':'Raw';
    if(isMD&&!raw){read.append(markdown(current.text));const f=current,g=fileGlossary(f);if(g.length){vocabStrip.hidden=false;const group=el('div',undefined,'overview-words');for(const t of g)group.append(button(t.label,()=>{raw=true;f.jump={line:t.line,term:t.raw};f.activeRegion={start:t.line,end:Math.min(f.lines,t.line+15)};renderReader();},'Source heading · L'+t.line));vocabStrip.append(group);}}else renderSource();
    if(current.links.length||current.mechanisms.length){related.hidden=false;related.append(el('span','Static candidates:','small'));
      for(const m of current.mechanisms){const b=button(m.label+' · L'+m.lines.join('/'),()=>{const p=el('pre',m.witness.join('\n'));read.prepend(p);read.scrollTop=0;},m.reason+' · lexical, not verified');related.append(b);}
      for(const l of current.links){const x=snapshot.entries.find(x=>x.path===l.path);if(x)related.append(button('↗ '+l.path.split('/').pop(),()=>openFile(x),l.path+' · candidate reference at line '+l.line));}
    }
    read.scrollTop=0;
  }
  async function copy(text){
    try{await navigator.clipboard.writeText(text);return true;}catch(e){
      const box=el('textarea');box.value=text;box.setAttribute('aria-label','Copy text manually');const overlay=el('div',undefined,'report');overlay.append(el('div','Clipboard unavailable — select and copy the text.'),box,button('Close',()=>overlay.remove()));panel.append(overlay);box.focus();box.select();log('clipboard-fallback',{message:String(e)});return false;
    }
  }
  // User records are independent of the bounded source caches.
  const SAVED_KEY='github-pocket-saved-v1';let savedRaw=null,savedCache=[];
  function readSaved(){const raw=localStorage.getItem(SAVED_KEY);if(raw===savedRaw)return savedCache.slice();const list=raw?JSON.parse(raw):[];if(!Array.isArray(list))throw Error('Saved records are not an array');savedRaw=raw;savedCache=list;return list.slice();}
  function savedFor(repo,path){try{return readSaved().find(r=>r.repo.toLowerCase()===repo.toLowerCase()&&r.path===path)||null;}catch(e){return null;}}
  // Read legacy notes in place; migrate only on an explicit write to their scope.
  function notesFor(r){if(!r)return [];if(Array.isArray(r.notes))return r.notes.slice();if(typeof r.note!=='string'||!r.note)return [];return [{id:'legacy',text:r.note,created:r.updated||null,updated:r.updated||null,commit:r.noteCommit||r.commit,line:r.noteLine}];}
  function noteCount(r){return Array.isArray(r?.notes)?r.notes.length:r?.note?1:0;}
  function noteTitle(n){const first=n.text.split(/\r?\n/).find(x=>x.trim())||'Untitled';return first.trim().replace(/^#{1,6}\s+/,'').slice(0,140);}
  function scopeLabel(t){return t.repo+(t.path?' / '+t.path+(t.kind==='folder'?'/':''):' · Repository');}
  function repoTarget(){return snapshot?{repo:snapshot.repo,path:'',commit:snapshot.commit,kind:'repo'}:null;}
  function target(){if(!snapshot)return null;if(atlasMode)return repoTarget();if(current)return {repo:snapshot.repo,path:current.entry.path,commit:snapshot.commit,kind:'file'};return dir?folderTarget(dir):repoTarget();}
  function folderTarget(path){return snapshot?{repo:snapshot.repo,path,commit:snapshot.commit,kind:'folder'}:null;}
  function paintNoteButton(b,t,label){const count=t?noteCount(savedFor(t.repo,t.path)):0;b.disabled=!t;b.textContent='✎'+(count?' '+count:'');b.classList.toggle('saved-mark',count>0);b.title=label+(count?' ('+count+')':'');b.setAttribute('aria-label',b.title);}
  function folderActions(path){const t=folderTarget(path),r=savedFor(t.repo,t.path),wrap=el('div',undefined,'folder-actions'),star=button(r?.star?'★':'☆',()=>toggleBookmark(t),r?.star?'Remove folder bookmark':'Bookmark folder'),note=button('✎',()=>showNotes(t),'Folder notes');star.classList.toggle('saved-mark',!!r?.star);star.setAttribute('aria-pressed',String(!!r?.star));star.setAttribute('aria-label',(r?.star?'Remove bookmark: ':'Bookmark folder: ')+path);note.classList.add('note-count');paintNoteButton(note,t,'Folder notes: '+path);wrap.append(star,note);return wrap;}
  function writeSaved(t,patch){const list=readSaved(),i=list.findIndex(r=>r.repo.toLowerCase()===t.repo.toLowerCase()&&r.path===t.path),old=i<0?{}:list[i],next={...old,...t,...patch,notes:patch.notes??notesFor(old),updated:Date.now()};delete next.note;delete next.noteCommit;delete next.noteLine;if(i>=0)list.splice(i,1);if(next.star||next.notes.length)list.unshift(next);localStorage.setItem(SAVED_KEY,JSON.stringify(list));log('saved-write',{path:t.path,star:!!next.star,noteCount:next.notes.length});paintSaved();if(snapshot)renderNav();return next;}
  function changeNote(t,original,text,anchor){const old=savedFor(t.repo,t.path),notes=notesFor(old),i=original?notes.findIndex(n=>n.id===original.id):-1;if(original&&(i<0||notes[i].text!==original.text||notes[i].updated!==original.updated))throw Error('Note changed elsewhere; reopen before editing');if(!text.trim()&&!original)return;if(!text.trim())notes.splice(i,1);else if(original)notes[i]={...notes[i],text,updated:Date.now()};else notes.unshift({id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),text,created:Date.now(),updated:Date.now(),commit:anchor.commit,line:anchor.line});return writeSaved(t,{notes,commit:old?.star?old.commit:t.commit});}
  function paintSaved(){const t=target(),r=t?savedFor(t.repo,t.path):null;starBtn.disabled=!t;starBtn.hidden=t?.kind==='repo'&&!r?.star;noteBtn.hidden=t?.kind==='repo';copyBtn.disabled=!t||(!atlasMode&&!!current&&current.text==null);starBtn.textContent=r?.star?'★':'☆';starBtn.classList.toggle('saved-mark',!!r?.star);starBtn.setAttribute('aria-pressed',String(!!r?.star));starBtn.setAttribute('aria-label',r?.star?'Remove bookmark':'Bookmark');paintNoteButton(noteBtn,t,'Current scope notes');paintNoteButton(repoNoteBtn,repoTarget(),'Repository notes');}
  function toggleBookmark(t=target()){if(!t)return;try{const old=savedFor(t.repo,t.path),r=writeSaved(old?.star?old:t,{star:!old?.star,bookmarkLine:old?.star?old.bookmarkLine:t.kind==='file'?current?.visibleRange?.[0]||current?.jump?.line||1:undefined});say(r.star?'Bookmarked':'Bookmark removed');}catch(e){fail('Bookmark not saved',e);}}
  function noteSource(t,n){const kind=t.kind||(t.path?'file':'repo'),commit=n?.commit||t.commit,base='https://github.com/'+pathURL(t.repo)+'/'+(kind==='file'?'blob':'tree')+'/'+commit+(t.path?'/'+pathURL(t.path):'');return {base,url:base+(kind==='file'&&n?.line?'#L'+n.line:''),label:(commit?.slice(0,8)||'')+(kind==='file'&&n?.line?' · L'+n.line:'')};}
  function noteCard(t,n,action){const b=button('',action,'Open note: '+noteTitle(n));b.className='notes-item';b.append(el('strong',noteTitle(n)),el('span',scopeLabel(t),'small'),el('span',[n.updated?new Date(n.updated).toLocaleDateString():'',noteSource(t,n).label].filter(Boolean).join(' · '),'small'));return b;}
  function showNotes(t=target(),after=null){if(!t)return;const overlay=el('div',undefined,'report note-dialog'),header=el('div',undefined,'note-header'),list=el('div',undefined,'notes-list'),count=el('div',undefined,'small');const label=t.kind==='repo'?'Repository':t.kind==='folder'?'Folder':'File';const add=button('+',()=>editNote(t,null,refresh),'Add independent Markdown note');add.className='note-add';add.setAttribute('aria-label','Add note');header.append(el('span',label+' notes · '+scopeLabel(t)),add,noteIcon('close','Close notes',()=>overlay.remove()));function refresh(){render();after?.();}function render(){list.replaceChildren();const notes=notesFor(savedFor(t.repo,t.path)).sort((a,b)=>(b.updated||0)-(a.updated||0));count.textContent=notes.length+' note'+(notes.length===1?'':'s');if(!notes.length)list.append(el('div','No notes yet. Tap + to add one.','small'));for(const n of notes)list.append(noteCard(t,n,()=>editNote(t,n,refresh)));}overlay.append(header,count,list);panel.append(overlay);render();if(!noteCount(savedFor(t.repo,t.path)))editNote(t,null,refresh);}
  function findSavedNotes(records,query){const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);return records.flatMap(r=>notesFor(r).map(n=>({r,n}))).filter(({r,n})=>{const hay=(scopeLabel(r)+'\n'+noteTitle(n)+'\n'+n.text).toLowerCase();return terms.every(t=>hay.includes(t));}).sort((a,b)=>(b.n.updated||0)-(a.n.updated||0));}
  function noteIcon(kind,label,action){
    const b=button('',action,label);b.className='note-icon';b.setAttribute('aria-label',label);
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
    p.setAttribute('d',({save:'M4 12l5 5L20 6',close:'M6 6l12 12M18 6L6 18',delete:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7'})[kind]);svg.append(p);b.append(svg);return b;
  }
  function editNote(t,original=null,after=null){
    if(!t)return;
    const anchor=original||{commit:t.commit,line:t.kind==='file'&&snapshot?.repo.toLowerCase()===t.repo.toLowerCase()&&snapshot?.commit===t.commit&&current?.entry.path===t.path?current?.visibleRange?.[0]||current?.jump?.line||1:undefined};
    const source=noteSource(t,anchor),initial=original?.text||'',overlay=el('div',undefined,'report note-dialog'),header=el('div',undefined,'note-header'),box=el('textarea',undefined,'note-editor'),preview=el('div',undefined,'note-preview');
    box.value=initial;box.placeholder='What is worth remembering here?';box.setAttribute('aria-label','Edit note text');
    const save=()=>{try{changeNote(t,original,box.value,anchor);overlay.remove();say(box.value.trim()?'Note saved':'Note removed');after?.();}catch(e){fail('Note not saved',e);}};
    const close=()=>{if(box.value!==initial&&!window.confirm('Discard unsaved changes?'))return;overlay.remove();};
    const md=button('Markdown',()=>setMode(true),'Rendered Markdown'),txt=button('TXT',()=>setMode(false),'Edit original Markdown text'),saveBtn=noteIcon('save','Save note',save),deleteBtn=noteIcon('delete','Delete note',()=>{if(original&&window.confirm('Delete this note?')){box.value='';save();}}),closeBtn=noteIcon('close','Back / cancel',close);
    function setMode(rendered){md.setAttribute('aria-pressed',String(rendered));txt.setAttribute('aria-pressed',String(!rendered));box.hidden=rendered;preview.hidden=!rendered;if(rendered){preview.replaceChildren(box.value?markdown(box.value,source.base):el('p','No note yet. Tap TXT to write.'));preview.scrollTop=0;}else box.focus();}
    function changed(){saveBtn.disabled=box.value===initial||!box.value.trim();deleteBtn.hidden=!original;}
    box.addEventListener('input',changed);
    const link=el('a',scopeLabel(t)+' · '+source.label,'note-anchor');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';
    header.append(el('span',original?noteTitle(original):'New note'),md,txt,saveBtn,deleteBtn,closeBtn);
    overlay.append(header,link,preview,box);panel.append(overlay);changed();setMode(!!original);
  }
  function showSymbols(){const overlay=el('div',undefined,'report'),list=el('div',undefined,'saved-list');overlay.append(el('strong','Reading symbols'));for(const [glyph,meaning] of Object.values(SYMBOLATURE)){const row=el('div',undefined,'saved-row');const key=el('strong',glyph);key.style.cssText='width:32px;text-align:center;font-size:20px;flex:0 0 32px';row.append(key,el('span',meaning));list.append(row);}overlay.append(list,el('div','Arrows describe source-backed relationships, not verified execution. ? marks ambiguity. Containment is not proof of functional composition.','small'),button('Close',()=>overlay.remove()));panel.append(overlay);}
  async function openSavedLocation(r,n,overlay){overlay.remove();const commit=n?.commit||r.commit,input=r.repo+'@'+commit;if(snapshot?.repo.toLowerCase()!==r.repo.toLowerCase()||snapshot?.commit!==commit)await openRepo(input);if(snapshot?.repo.toLowerCase()!==r.repo.toLowerCase()||snapshot?.commit!==commit){say('Could not open saved revision');return;}if(r.kind==='folder'){if(!snapshot.entries.some(x=>x.path===r.path&&x.type==='tree'||x.path.startsWith(r.path+'/'))){say('Saved folder not present in revision');return;}++fileGeneration;current=null;atlasMode=false;raw=false;setDir(r.path);renderReader();say('Saved folder · '+r.path);return;}if(r.path){const e=snapshot.entries.find(x=>x.path===r.path&&x.type==='blob');if(e){setDir(e.path.split('/').slice(0,-1).join('/'));await openFile(e,{line:n?.line||(!n&&r.bookmarkLine)||1,term:'Saved location'});}else say('Saved path not present in revision');}else{atlasMode=true;renderReader();}}
  function showSaved(){const overlay=el('div',undefined,'report'),header=el('div',undefined,'note-header'),list=el('div',undefined,'saved-list'),search=el('input',undefined,'saved-search');search.type='search';search.placeholder='Search all notes and bookmarks';search.setAttribute('aria-label',search.placeholder);header.append(el('span','Saved · All repositories'),noteIcon('close','Close saved',()=>overlay.remove()));
    function render(){list.replaceChildren();let records;try{records=readSaved();}catch(e){list.append(el('div','Saved records unavailable: '+e.message));return;}const q=search.value,terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean),notes=findSavedNotes(records,q),bookmarks=records.filter(r=>r.star&&terms.every(t=>scopeLabel(r).toLowerCase().includes(t)));list.append(el('div','Notes · '+notes.length,'saved-section'));for(const {r,n} of notes){const row=el('div',undefined,'saved-note-row'),open=button('↗',()=>openSavedLocation(r,n,overlay),'Open original source');open.className='icon-btn';open.setAttribute('aria-label','Open original source: '+scopeLabel(r));row.append(noteCard(r,n,()=>editNote(r,n,render)),open);list.append(row);}if(!notes.length)list.append(el('div','No matching notes.','small'));list.append(el('div','Bookmarks · '+bookmarks.length,'saved-section'));for(const r of bookmarks){const row=el('div',undefined,'saved-row'),open=button(scopeLabel(r),()=>openSavedLocation(r,null,overlay),'Open bookmark');open.className='saved-open';row.append(open,button('★',()=>{try{writeSaved(r,{star:false});render();}catch(e){fail('Bookmark not saved',e);}},'Remove bookmark'));list.append(row);}if(!bookmarks.length)list.append(el('div','No matching bookmarks.','small'));}
    search.oninput=render;overlay.append(header,search,list);panel.append(overlay);render();}
  function selectedText(){if(!current||atlasMode)return null;try{const sel=root.getSelection?.()||window.getSelection();if(!sel||sel.isCollapsed)return null;const text=sel.toString();if(!text.trim())return null;let range=sel.getComposedRanges?.({shadowRoots:[root]})?.[0];if(!range&&sel.rangeCount)range=sel.getRangeAt(0);if(range&&read.contains(range.startContainer)&&read.contains(range.endContainer))return {file:current,text};}catch(e){log('selection-read-error',{message:String(e)});}return null;}
  function copyContext(){if(copyBtn.disabled)return;const s=snapshot,f=!atlasMode&&current?.text!=null?current:null,selection=pendingSelection||selectedText();pendingSelection=null;if(!s)return;const overlay=el('div',undefined,'report'),box=el('textarea'),options=el('div',undefined,'context-options'),mode=el('select'),lo=el('input'),hi=el('input'),lineCount=f?f.text.split('\n').length:0;
    if(f){if(selection?.file===f)mode.append(new Option('Selected text','selection'));if(f.contextScope)mode.append(new Option('Current function','function'));if(f.visibleRange)mode.append(new Option('Visible source','visible'));mode.append(new Option('Line range','range'),new Option('Entire file','file'));lo.type=hi.type='number';lo.min=hi.min='1';lo.max=hi.max=String(lineCount);lo.value=String(f.visibleRange?.[0]||f.activeRegion?.start||1);hi.value=String(f.visibleRange?.[1]||f.activeRegion?.end||Math.min(40,lineCount));lo.setAttribute('aria-label','First line');hi.setAttribute('aria-label','Last line');}else mode.append(new Option('Repository paths','paths'));
    function preview(){lo.hidden=hi.hidden=mode.value!=='range';let content='',url='https://github.com/'+pathURL(s.repo)+'/tree/'+s.commit,range='';if(f){url='https://github.com/'+pathURL(s.repo)+'/blob/'+s.commit+'/'+pathURL(f.entry.path);if(mode.value==='selection')content=selection.text;else if(mode.value==='file')content=f.text;else{const [a,b]=mode.value==='function'?f.contextScope:mode.value==='visible'?f.visibleRange:[Number(lo.value),Number(hi.value)];if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>lineCount){box.value='';return;}range='#L'+a+'-L'+b;content=f.text.split('\n').slice(a-1,b).join('\n');}}else content=(s.truncated?'[Incomplete repository tree]\n':'')+s.entries.map(e=>e.path).join('\n');box.value='Source: '+url+range+'\nRevision: '+s.commit+'\n\n'+content;}
    mode.onchange=lo.oninput=hi.oninput=preview;options.append(mode,lo,hi);box.setAttribute('aria-label','Context to copy');overlay.append(el('div','Copy context · '+(f?.entry.path||s.repo)),options,box,button('Copy',async()=>{if(!box.value)return;if(await copy(box.value)){log('context-copy',{characters:box.value.length,scope:mode.value});overlay.remove();say('Context copied');}}),button('Close',()=>overlay.remove()));panel.append(overlay);preview();}
  function showReport(){
    const overlay=el('div',undefined,'report'),box=el('textarea');box.readOnly=true;box.value=JSON.stringify({schema:'github-pocket.report.v1',version:V,at:new Date().toISOString(),repo:snapshot?{name:snapshot.repo,ref:snapshot.ref,commit:snapshot.commit,entries:snapshot.entries.length,truncated:snapshot.truncated,cached}:null,atlas:{indexedFiles:sourceIndex.size,scan:scanSummary},selected:current?.entry.path||null,nativeProbe,cache:{...cacheStats,referenceEntries:nativeRefCache.size,referenceInFlight:!!nativeRefJob,referencePending:!!nativeRefPending},storageWarning,events},null,2);
    overlay.append(el('div','GitHub Pocket · diagnostic report'),box,button('Copy',async()=>{if(await copy(box.value))say('Report copied.');}),button('Close',()=>overlay.remove()));panel.append(overlay);
  }
  paintSaved();
  log('ready',{nativeRepo:nativeRepo()||null,gm:typeof GM!=='undefined'&&typeof GM.xmlHttpRequest==='function',version:V});
})();
