// ==UserScript==
// @name         Devpost — Database View
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.2.0
// @description  Dense, text-first Devpost discovery, event, participant and project records.
// @match        https://devpost.com/*
// @match        https://*.devpost.com/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Devpost.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Devpost.user.js
// ==/UserScript==
(() => {
  'use strict';
  const ID = 'devpost-database-view';
  const ready = () => document.querySelector('#challenge-navigation') && document.querySelector('#challenge-information,#submission-gallery,#participants') ||
    document.querySelector('#hackathon-search .search-bar-container, #hackathon-search .hackathon-tile') ||
    document.querySelector('#app-title') && document.querySelector('#app-details-left');
  if (!ready()) {
    const observer = new MutationObserver(() => {
      if (ready()) { observer.disconnect(); init(); }
    });
    observer.observe(document.body, {childList:true,subtree:true});
    setTimeout(() => observer.disconnect(), 12000);
  } else init();
  function init() {
  if (document.getElementById(ID)) return;
  const $ = (q, root = document) => root?.querySelector(q) || null;
  const $$ = (q, root = document) => [...(root?.querySelectorAll(q) || [])];
  const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const tx = node => clean(node?.textContent);
  const read = (q, root) => tx($(q, root));
  const path = location.pathname.replace(/\/$/, '') || '/';
  const navigation = $('#challenge-navigation');
  const gallery = () => $('#submission-gallery');
  const overview = $('#introduction #challenge-information');
  const participants = () => $('#participants');
  const discovery = () => $('#hackathon-search');
  const project = () => $('#app-details-left');
  const mode = navigation && overview && path === '/' ? 'overview'
    : navigation && gallery() ? 'gallery'
    : navigation && participants() && path === '/participants' ? 'participants'
    : path === '/hackathons' && discovery() ? 'discovery'
    : /^\/software\/[^/]+$/.test(path) && $('#app-title') && project() ? 'project'
    : null;
  if (!mode) return; // Never replace an unrecognized page, account screen or challenge wall.

  const h = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null) continue;
      if (key === 'class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    node.append(...children.flat(Infinity).filter(x => x != null).map(x =>
      x instanceof Node ? x : document.createTextNode(String(x))));
    return node;
  };
  const url = value => {
    if (!value || value === '#') return null;
    try {
      const u = new URL(value, location.href);
      return ['https:', 'http:', 'mailto:'].includes(u.protocol) ? u.href : null;
    } catch { return null; }
  };
  const link = (name, href) => url(href) ? h('a', {href: url(href)}, name) : name;
  const originalLink = a => link(tx(a) || a?.querySelector('img')?.alt || a?.getAttribute('href'), a?.getAttribute('href'));
  const join = (items, separator = ' · ') => items.flatMap((item, i) => i ? [separator, item] : [item]);
  const data = (label, content) => content && (!Array.isArray(content) || content.length) ? [label, content] : null;
  const rich = source => {
    if (!source) return '';
    const permitted = new Set(['P', 'DIV', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'BR', 'BLOCKQUOTE', 'PRE', 'CODE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD']);
    const copy = n => {
      if (n.nodeType === Node.TEXT_NODE) return document.createTextNode(n.textContent);
      if (n.nodeType !== Node.ELEMENT_NODE || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|IFRAME|BUTTON|INPUT)$/.test(n.tagName)) return null;
      if (n.tagName === 'IMG') return n.alt ? link(n.alt, n.getAttribute('src')) : null;
      const kids = [...n.childNodes].map(copy).filter(x => x != null);
      if (n.tagName === 'A') {
        const a = h('a', {href: url(n.getAttribute('href'))}, kids);
        return a.hasAttribute('href') ? a : h('span', {}, kids);
      }
      if (permitted.has(n.tagName)) return h(n.tagName.toLowerCase(), {}, kids);
      return h('span', {}, kids);
    };
    return h('div', {class: 'rich'}, [...source.childNodes].map(copy));
  };

  const host = h('div', {id: ID});
  // An isolated layer preserves all original forms, scripts, links and page state.
  host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;';
  document.body.append(host);
  const shadow = host.attachShadow({mode:'open'});
  const style = h('style', {}, `
    :host{color:#171717;font:13px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;}
    *{box-sizing:border-box}
    a{color:#1859a4;text-decoration:none}a:hover{text-decoration:underline}
    button,input,select{font:inherit;color:inherit;background:#fff;border:1px solid #c9cdd1;border-radius:3px;padding:3px 6px;min-height:27px;max-width:100%}
    button{cursor:pointer}button:hover{background:#eef2f5}
    button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid #1859a4;outline-offset:2px}
    .surface{font:13px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;pointer-events:auto;position:absolute;inset:0;overflow:auto;overscroll-behavior:contain;background:#fff;color:#171717}
    .top{position:sticky;top:0;z-index:4;background:#fff;border-bottom:1px solid #bcc3cb}
    .bar,.tools,.pager{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:4px 8px}
    .bar{gap:6px 12px}.bar strong{font-size:14px}.nav{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
    .nav [aria-current]{color:#111;font-weight:650;text-decoration:underline;text-underline-offset:4px}
    .native{margin-left:auto}.restore{font:13px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;pointer-events:auto;position:absolute;top:6px;right:6px;z-index:5;box-shadow:0 1px 4px #0003}
    .muted{color:#686e75}.tools input[type=search]{width:205px}
    .filter-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:3px 14px;padding:6px 8px;max-height:40vh;overflow:auto;border-top:1px solid #ddd;background:#f9fafb}
    .filter-form label{display:flex;gap:5px;align-items:flex-start;cursor:pointer}.filter-form input{min-height:0;flex:none}
    details{margin:0}summary{cursor:pointer;list-style-position:inside}.tools details{display:contents}
    .section{margin:8px 0 0;padding:3px 8px;background:#f2f4f6;font-weight:650;border-top:1px solid #d8dce0;border-bottom:1px solid #d8dce0}
    .scroll{overflow-x:auto;overscroll-behavior-x:contain}
    table{width:100%;border-collapse:collapse;table-layout:auto;font-variant-numeric:tabular-nums}
    th,td{padding:4px 8px;text-align:left;vertical-align:top;border-bottom:1px solid #e1e4e7;overflow-wrap:anywhere}
    th{background:#f7f8f9;font-size:12px;font-weight:650;color:#515a63;white-space:nowrap}
    tr:hover td{background:#f8fbff}tbody tr:nth-child(even){background:#fafbfc}
    th button{border:0;background:transparent;padding:0;min-height:0;font:inherit;color:inherit}
    .kv th{width:110px}.kv td{white-space:normal}.kv tr:nth-child(even){background:#fff}
    .gallery{min-width:620px}.gallery td:nth-child(1){width:15%;font-weight:600}.gallery td:nth-child(2){width:35%}.gallery td:nth-child(3){width:22%}
    .gallery td:nth-child(4){width:23%}.gallery td:nth-child(n+5){white-space:nowrap;text-align:right}
    .gallery .awards div+div{margin-top:2px}.people a{display:inline}.award{color:#765200}
    .records{min-width:650px}.records td:first-child{font-weight:600;width:20%}
    .records td.numeric{text-align:right;white-space:nowrap}.filter-group{min-width:0}
    .filter-group strong{display:block;margin-bottom:2px}.filter-group label{margin:2px 0}
    .filter-group button{margin:2px 4px 2px 0}.filter-group select{width:100%}
    .project-story{padding:4px 8px;max-width:110ch;scroll-margin-top:80px}
    .project-story h2,.project-story h3{font-size:14px;margin:8px 0 3px}
    .project-story p{margin:0 0 5px}
    .prizes th:nth-child(1){width:34%}.prizes th:nth-child(2){width:12%}.prizes th:nth-child(3){width:8%}
    .prizes td:nth-child(3){white-space:nowrap}
    .rich p,.rich ul,.rich ol,.rich h1,.rich h2,.rich h3,.rich h4,.rich h5,.rich h6{margin:0 0 3px;font-size:inherit}.rich ul,.rich ol{padding-left:20px}
    .rich pre{white-space:pre-wrap}.bodytext{padding:5px 8px}.pager a,.pager span{padding:2px 4px}
    .pager [aria-current]{font-weight:bold;color:#171717}
    [hidden]{display:none!important}
    @media(max-width:640px){.bar{gap:4px 9px}.nav{gap:7px}th,td{padding:4px 5px}.tools input[type=search]{width:150px}.prizes{min-width:540px}}
  `);
  shadow.append(style);
  let active, surface, changed = [], filterOpen = false, localQuery = '', sortSpec = null, morePending = false, moreMessage = '';
  const key = 'devpost.database.enabled';
  const pref = () => { try { return localStorage.getItem(key) !== '0'; } catch { return true; } };
  function setActive(value) {
    active = value;
    try { localStorage.setItem(key, value ? '1' : '0'); } catch {}
    changed.forEach(n => n.inert = false);
    changed = [];
    if (value) {
      for (const n of document.body.children) {
        if (n !== host && !n.inert && !['SCRIPT','STYLE','LINK'].includes(n.tagName)) {
          n.inert = true; changed.push(n);
        }
      }
    }
    draw();
  }
  const title = () => mode === 'discovery' ? 'Hackathons' : read('#app-title') || read('#introduction h1') || read('#challenge-header h1') ||
    $('#challenge-header h1 img')?.alt || document.title;
  function nav() {
    const links = $$('.top-bar-section a[href]', navigation).filter(a => url(a.getAttribute('href')));
    const items = links.map(a => {
      const name = tx(a).replace(/^Project gallery$/i, 'Projects');
      const n = h('a', {href:a.href}, name);
      if (a.closest('li.active') || (new URL(a.href).pathname.replace(/\/$/, '') || '/') === path && new URL(a.href).host === location.host) n.setAttribute('aria-current','page');
      return n;
    });
    if(mode !== 'discovery') items.unshift(h('a',{href:'https://devpost.com/hackathons'},'Hackathons'));
    if(mode==='project') items.push(h('a',{href:'#project-story',onclick:e=>{e.preventDefault();shadow.querySelector('#project-story')?.scrollIntoView();}},'Story'),
      h('button',{type:'button',onclick:()=>nativeAt('#updates')},'Updates'),h('button',{type:'button',onclick:()=>nativeAt('#submission-history')},'History'));
    return h('div', {class:'bar'}, h('strong', {}, title()),
      h('nav', {class:'nav','aria-label':'Hackathon'}, items),
      h('button', {class:'native', onclick: () => setActive(false)}, 'Original'));
  }
  const section = name => h('div', {class:'section'}, name);
  function table(headers, rows, cls = '') {
    const t = h('table', {class:cls});
    t.append(h('thead', {}, h('tr', {}, headers.map(x => h('th',{scope:'col'},x)))));
    const body = h('tbody');
    for (const row of rows) body.append(h('tr', {}, row.map(x => h('td', {}, x ?? ''))));
    t.append(body);
    return h('div', {class:'scroll'}, t);
  }
  function kv(rows) {
    return h('table',{class:'kv'},h('tbody',{},rows.filter(Boolean).map(([name, value]) =>
      h('tr',{},h('th',{scope:'row'},name),h('td',{},value)))));
  }
  function overviewView(main) {
    const info = $('#challenge-information');
    const cells = $$('table td', info);
    // Use semantic markers rather than column position, allowing optional fields.
    const details = cells.map(td => {
      if ($('.fa-map-marker-alt,.fa-map-marker,.fa-globe',td)) return data('Location', rich(td));
      if ($('.fa-envelope-open-text',td)) return data('Access',rich(td));
      if ($('[data-currency],.prizes-link',td)) return data('Prizes',tx(td));
      if (/participants?/i.test(tx(td))) return data('Participants',tx(td));
      return data('Details',rich(td));
    });
    const dates = read('[data-dates-text]',info);
    const schedule = $('.view-all-dates-link',info);
    const eligibility = $$('#eligibility-list li').map(li => {
      const tips = $$('[title]',li).map(n => n.title).filter(Boolean);
      return tx(li) + (tips.length ? ' (' + tips.join('; ') + ')' : '');
    });
    const tags = q => $$(q,info).map(n => link(tx(n),n.closest('a')?.href));
    const actions = $$('#sidebar-ctas a[href]').map(originalLink);
    const primary = $('#primary');
    const contact = $('#content-sidebar a[href^="mailto:"]');
    const mainStatus = tx(primary);
    main.append(kv([
      data('Description',read('#introduction h3')),
      data('Status',mainStatus && !$('a,button',primary) ? mainStatus : null),
      data('Dates',dates || schedule ? [dates, schedule ? ' · ' : '', schedule ? originalLink(schedule) : ''] : null),
      ...details,
      data('Host',join(tags('.host-label'))),data('Themes',join(tags('.theme-label'))),
      data('Eligibility',eligibility.join(' · ')),
      data('Contact',contact ? link(contact.getAttribute('href').replace(/^mailto:/,''),contact.href) : null),
      data('Actions',join(actions))
    ]));
    const description = $('#challenge-description');
    if (description && tx(description)) main.append(h('div',{class:'bodytext'},rich(description)));
    if (primary && $('button,input,form,a[href="#"],a[data-remote]',primary)) {
      main.append(h('div',{class:'bodytext'}, h('button',{onclick:()=>setActive(false)},'Registration / native actions')));
    }
    const prizes = $$('#prizes .prize');
    if (prizes.length) main.append(section('Prizes ('+prizes.length+')'),table(['Prize','Value','Winners','Details'],prizes.map(p=>{
      const description = $('.prize-content',p)?.cloneNode(true);
      if(description) $$('.prize-value,.prize-winners',description).forEach(n=>n.remove());
      return [read('.prize-title > div',p)||read('.prize-title',p),read('.prize-value',p),read('.prize-winners',p),rich(description)];
    }),'prizes'));
    const judges = $$('#judges .challenge_judge');
    if (judges.length) main.append(section('Judges ('+judges.length+')'),table(['Name','Role'],judges.map(j=>[read('strong',j)||$('img',j)?.alt,read('i',j)])));
    const criteria = $$('#judging-criteria li');
    if(criteria.length) main.append(section('Judging criteria'),table(['Criterion','Description'],criteria.map(c=>{
      const d=c.cloneNode(true); $('strong',d)?.remove(); return [read('strong',c),rich(d)];
    })));
    // Keep additional organizer-authored sections accessible without adding blank cards.
    for(const article of $$('#main article[id]')) {
      if(['challenge-description','prizes','judges','judging-criteria'].includes(article.id)||!tx(article)) continue;
      const name=read('.section-title h3',article)||read('h2,h3,h4',article);
      if(!name) continue;
      const clone=article.cloneNode(true); $('.section-title',clone)?.remove();
      main.append(section(name),h('div',{class:'bodytext'},rich(clone)));
    }
  }
  function records() {
    return $$('.gallery-item',gallery()).map(card => {
      const a = $('a.link-to-software,a[href*="/software/"]',card);
      const name = read('.software-entry-name h5,h5',card);
      if (!a || !name) return null;
      const awards = [];
      for(const node of $$('script[type="application/ld+json"]',card)) {
        try { const parsed=JSON.parse(node.textContent); const award=parsed.award; if(award) awards.push(...(Array.isArray(award)?award:[award]).filter(x=>typeof x==='string')); }catch{}
      }
      const people=$$('.members [data-url],.members a[href]',card).map(n=>{
        const img=$('img',n); const name=img?.alt||tx(n)||img?.title;
        return {name:clean(name),url:n.getAttribute('data-url')||n.getAttribute('href')};
      }).filter(x=>x.name);
      return {name,href:a.href,description:read('.tagline',card),people,awards:[...new Set(awards)],badge:read('.entry-badge',card),likes:read('.like-count',card).replace(/[^0-9,]/g,''),comments:read('.comment-count',card).replace(/[^0-9,]/g,'')};
    }).filter(Boolean);
  }
  function pagination() {
    const p = $('.pagination');
    if(!p) return null;
    const count = tx(p.closest('[data-role=pagination]')?.querySelector('.items_info')) || tx(p.parentElement?.querySelector('p')) || tx(p.previousElementSibling);
    return h('nav',{class:'pager','aria-label':'Pagination'},count?h('span',{class:'muted'},count):null,
      $$('li',p).map(li=>{
        const a=$('a',li); if(!a)return null;
        if(li.classList.contains('current')) return h('span',{'aria-current':'page'},tx(a));
        if(li.classList.contains('unavailable')||!url(a.getAttribute('href'))) return h('span',{class:'muted'},tx(a));
        return originalLink(a);
      }));
  }
  function nativeChange(source,value) {
    source.value=value;
    source.dispatchEvent(new Event('input',{bubbles:true}));
    source.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function searchControls(top) {
    const source=$('#terms');
    const sort=$('#sort');
    const filters=$$('form input[type="checkbox"][name^="prize_filter"]');
    const bar=h('form',{class:'tools',onsubmit:e=>{
      e.preventDefault();
      if(!source?.form)return;
      nativeChange(source,search.value);
      const submit=$('input[type=submit],button[type=submit]',source.form);
      if(submit)submit.click();else source.form.requestSubmit();
    }});
    const search=h('input',{type:'search',placeholder:'Search all projects','aria-label':'Search all projects','data-key':'gallery-search'});
    if(source){search.value=source.value;bar.append(search,h('button',{type:'submit'},'Search'));}
    if(sort){
      const select=h('select',{'aria-label':'Server sort',onchange:e=>nativeChange(sort,e.target.value)},[...sort.options].map(o=>h('option',{value:o.value},o.textContent.trim()||'Sort')));
      select.value=sort.value;bar.append(select);
    }
    if(filters.length){
      const label=()=> 'Prizes'+(filters.some(x=>x.checked)?' ('+filters.filter(x=>x.checked).length+')':'');
      const field=h('div',{class:'filter-form',hidden:filterOpen?null:''},filters.map(f=>{
        const name=tx(f.labels?.[0])||f.getAttribute('aria-label')||f.value;
        const check=h('input',{type:'checkbox',onchange:()=>{if(f.checked!==check.checked)f.click();button.textContent=label();}});
        check.checked=f.checked;return h('label',{},check,name);
      }));
      const button=h('button',{type:'button','aria-expanded':String(filterOpen),onclick:()=>{filterOpen=!filterOpen;field.hidden=!filterOpen;button.setAttribute('aria-expanded',String(filterOpen));}},label());
      bar.append(button);top.append(bar,field);
    }else top.append(bar);
    return bar;
  }
  function galleryView(main,top) {
    const items=records();
    const tools=searchControls(top);
    const count=h('span',{class:'muted','aria-live':'polite'});
    const local=h('input',{type:'search',placeholder:'Filter this page','aria-label':'Filter this page','data-key':'local',oninput:e=>{localQuery=e.target.value;update();}});
    local.value=localQuery;tools.append(local,count);
    const fields=['name','description','people','awards','likes','comments'];
    const labels=['Project','Description','Team','Awards','♥','💬'];
    const sortValue=(r,k)=>k==='people'?r.people.map(x=>x.name).join(' '):k==='awards'?r.awards.join(' ')||r.badge:r[k];
    const headers=labels.map((l,i)=>h('button',{type:'button',title:'Sort loaded projects by '+l,onclick:()=>{
      sortSpec={field:fields[i],dir:sortSpec?.field===fields[i]?-sortSpec.dir:1};update();
    }},l));
    const grid=h('div');
    function update(){
      let results=items.filter(r=>[r.name,r.description,r.badge,...r.awards,...r.people.map(p=>p.name)].join(' ').toLowerCase().includes(localQuery.trim().toLowerCase()));
      if(sortSpec){const {field,dir}=sortSpec;results.sort((a,b)=>{const x=sortValue(a,field),y=sortValue(b,field);return dir*(['likes','comments'].includes(field)?Number(x.replace(/,/g,''))-Number(y.replace(/,/g,'')):String(x).localeCompare(String(y),undefined,{numeric:true}));});}
      headers.forEach((b,i)=>{b.textContent=labels[i]+(sortSpec?.field===fields[i]?(sortSpec.dir===1?' ↑':' ↓'):'');});
      count.textContent=localQuery?results.length+' / '+items.length+' loaded':items.length+' loaded';
      const rows=results.map(r=>[
        link(r.name,r.href),r.description,
        h('span',{class:'people'},join(r.people.map(p=>link(p.name,p.url)),', ')),
        h('div',{class:'awards award'},r.awards.length?r.awards.map(a=>h('div',{},(a.endsWith(' — '+title())?a.slice(0,-(' — '+title()).length):a).replace(/^Winner,\s*/,''))):r.badge),
        r.likes,r.comments
      ]);
      const t=table(headers,rows,'gallery');
      if(sortSpec){const i=fields.indexOf(sortSpec.field);$$('th',t)[i]?.setAttribute('aria-sort',sortSpec.dir===1?'ascending':'descending');}
      grid.replaceChildren(t,...(!results.length?[h('div',{class:'bodytext muted'},'No projects in this view.')]:[]));
    }
    update();
    const page=pagination();if(page)top.append(page);
    main.append(grid);
  }
  function nativeAt(selector) {
    setActive(false);
    if(selector) requestAnimationFrame(()=>$(selector)?.scrollIntoView({block:'start'}));
  }
  function refresh() {
    const y=surface?.scrollTop||0, focus=shadow.activeElement, field=focus?.getAttribute('data-key'), caret=focus?.selectionStart;
    draw();
    if(surface)surface.scrollTop=y;
    if(field){
      const replacement=$$('[data-key]',shadow).find(n=>n.getAttribute('data-key')===field);
      if(replacement){replacement.focus({preventScroll:true});if(typeof caret==='number')try{replacement.setSelectionRange(caret,caret);}catch{}}
    }
  }
  function compactFilter(top,bar,label,children) {
    const panel=h('div',{class:'filter-form',hidden:filterOpen?null:''},children);
    const b=h('button',{type:'button','aria-expanded':String(filterOpen),onclick:()=>{
      filterOpen=!filterOpen;panel.hidden=!filterOpen;b.setAttribute('aria-expanded',String(filterOpen));
    }},label);
    bar.append(b);top.append(bar,panel);
  }
  function denseRecords(main,bar,items,columns,cls) {
    const grid=h('div');
    const count=h('span',{class:'muted','aria-live':'polite'});
    const local=h('input',{type:'search',placeholder:'Filter loaded rows','aria-label':'Filter loaded rows','data-key':'local',oninput:e=>{localQuery=e.target.value;render();}});
    local.value=localQuery;bar.append(local,count);
    const headers=columns.map(c=>h('button',{type:'button',title:'Sort loaded rows by '+c.label,onclick:()=>{
      sortSpec={field:c.key,dir:sortSpec?.field===c.key?-sortSpec.dir:1};render();
    }},c.label));
    const scalar=x=>Array.isArray(x)?x.map(v=>typeof v==='object'?v.name:v).join(' '):String(x??'');
    const number=x=>Number(String(x).replace(/[^0-9.-]/g,''));
    const dateValue=x=>{
      const first=String(x).split(/\s+[–—-]\s+/)[0],year=String(x).match(/\b(20\d{2})\b/);
      return Date.parse(first+(year&&!first.includes(year[0])?', '+year[0]:''));
    };
    function render(){
      const q=localQuery.trim().toLowerCase();
      let rows=items.filter(r=>Object.values(r).map(scalar).join(' ').toLowerCase().includes(q));
      if(sortSpec){
        const c=columns.find(c=>c.key===sortSpec.field);
        if(c)rows.sort((a,b)=>{
          const x=scalar(a[c.key]),y=scalar(b[c.key]);
          if(!x||!y)return x?-1:y?1:0;
          const dx=dateValue(x),dy=dateValue(y);
          return sortSpec.dir*(c.number?number(x)-number(y):c.date&&Number.isFinite(dx)&&Number.isFinite(dy)?dx-dy:x.localeCompare(y,undefined,{numeric:true}));
        });
      }
      headers.forEach((b,i)=>b.textContent=columns[i].label+(sortSpec?.field===columns[i].key?(sortSpec.dir===1?' ↑':' ↓'):''));
      count.textContent=q?rows.length+' / '+items.length+' loaded':items.length+' loaded';
      const t=table(headers,rows.map(r=>columns.map(c=>c.render?c.render(r):r[c.key]??'')), 'records '+cls);
      if(sortSpec){const i=columns.findIndex(c=>c.key===sortSpec.field);if(i>=0)$$('th',t)[i]?.setAttribute('aria-sort',sortSpec.dir===1?'ascending':'descending');}
      $$('tbody tr',t).forEach(row=>columns.forEach((c,i)=>{if(c.number)row.children[i].classList.add('numeric');}));
      grid.replaceChildren(t,...(!rows.length?[h('div',{class:'bodytext muted'},'No records in this view.')]:[]));
    }
    render();main.append(grid);
  }
  function participantRecords() {
    return $$('[data-registrations="registrant"]',participants()).map(card=>{
      const a=$('.user-name h5 a',card);if(!a)return null;
      const detail=label=>{
        const heading=$$('.main-content h6',card).find(x=>tx(x).toLowerCase()===label.toLowerCase());
        const list=heading?.parentElement;
        return $$('.cp-tag',list).map(x=>({name:tx(x),href:$('a',x)?.href})).filter(x=>x.name);
      };
      return {name:tx(a),href:a.href,id:card.dataset.participantId,role:read('.user-name .role',card),
        team:read('.request-actions',card),skills:detail('Skills'),interests:detail('Interests'),
        projects:read('.participant-software-count .participant-stat',card),
        followers:read('.participant-followers-count .participant-stat',card),
        achievements:read('.participant-achievements-count .participant-stat',card)};
    }).filter(Boolean);
  }
  function participantView(main,top) {
    const form=$('#new_search'),query=$('#search_query'),order=$('#search_order_by');
    const bar=h('form',{class:'tools',onsubmit:e=>{
      e.preventDefault();if(!form||!query)return;query.value=search.value;
      query.dispatchEvent(new Event('input',{bubbles:true}));
      const submit=$('input[type=submit],button[type=submit]',form);
      if(submit)submit.click();else form.requestSubmit();
    }});
    const search=h('input',{type:'search',placeholder:'Search all participants','aria-label':'Search all participants','data-key':'participant-search'});
    if(query){search.value=query.value;bar.append(search,h('button',{type:'submit'},'Search'));}
    if(order){
      const select=h('select',{'aria-label':'Server sort',onchange:e=>{nativeChange(order,e.target.value);}},[...order.options].map(o=>h('option',{value:o.value},o.textContent.trim())));
      select.value=order.value;bar.append(select);
    }
    const groups=$$('#facets h6').map(header=>h('div',{class:'filter-group'},h('strong',{},tx(header)),
      h('div',{},$$('a[href]',header.nextElementSibling).map(a=>h('div',{},originalLink(a))))));
    if(groups.length)compactFilter(top,bar,'Filters',groups);else top.append(bar);
    const tags=field=>r=>join(r[field].map(x=>link(x.name,x.href)),', ');
    denseRecords(main,bar,participantRecords(),[
      {key:'name',label:'Participant',render:r=>link(r.name,r.href)},
      {key:'role',label:'Role'},{key:'skills',label:'Skills',render:tags('skills')},
      {key:'interests',label:'Interests',render:tags('interests')},
      {key:'team',label:'Team status'},{key:'projects',label:'Projects',number:true},
      {key:'followers',label:'Followers',number:true},{key:'achievements',label:'Achievements',number:true}
    ],'participants');
    const page=pagination();if(page)top.append(page);
  }
  function discoveryRecords() {
    const seen=new Set();
    return $$('.hackathon-tile',discovery()).map(card=>{
      const a=$('a.tile-anchor',card),name=read('h3',card);
      if(!a||!name||seen.has(a.href))return null;seen.add(a.href);
      return {name,href:a.href,host:read('.host-label',card),dates:read('.submission-period',card),
        location:read('.main-content .info-with-icon .info',card),status:read('.hackathon-status',card),
        prizes:read('.prize-amount',card),participants:read('.participants strong',card),
        themes:$$('.theme-label',card).map(tx)};
    }).filter(Boolean);
  }
  function discoveryView(main,top) {
    const root=discovery(),base=$('.is-desktop',root)||$('.is-mobile',root)||root;
    const nativeSearch=$('.search-bar-container input[type=text],.search-bar-container input[type=search]',base);
    const nativeSubmit=$('.search-bar-container button',base);
    const bar=h('form',{class:'tools',onsubmit:e=>{
      e.preventDefault();if(!nativeSearch||!nativeSubmit)return;
      nativeChange(nativeSearch,search.value);nativeSubmit.click();
    }});
    const search=h('input',{type:'search',placeholder:'Search all hackathons','aria-label':'Search all hackathons','data-key':'discover-search'});
    if(nativeSearch){search.value=nativeSearch.value;bar.append(search,h('button',{type:'submit'},'Search'));}
    const sorts=$$('.sorting-options-row a',base);
    if(sorts.length){
      const order=h('select',{'aria-label':'Server sort',onchange:e=>sorts[Number(e.target.value)]?.click()},
        sorts.map((n,i)=>h('option',{value:i},tx(n))));
      order.value=String(Math.max(0,sorts.findIndex(n=>n.classList.contains('selected'))));bar.append(order);
    }
    const wrapper=$('.filters-wrapper',base);
    const checkboxes=$$('input[type=checkbox]',wrapper);
    const grouped=new Map();
    for(const src of checkboxes){
      const group=src.name||'Other';
      if(!grouped.has(group))grouped.set(group,[]);
      const check=h('input',{type:'checkbox',onchange:()=>{if(src.checked!==check.checked)src.click();}});
      check.checked=src.checked;
      grouped.get(group).push(h('label',{},check,read('.item-label',src.closest('label'))||tx(src.closest('label'))||src.value));
    }
    const headings={managed_by_devpost_badge:'Managed',challenge_type:'Location',status:'Status',length:'Length',themes:'Interest tags',open_to:'Open to'};
    const groups=[...grouped].map(([name,controls])=>h('div',{class:'filter-group'},h('strong',{},headings[name]||name),controls));
    const more=$$('.filters-wrapper a.link',base).find(x=>/show (more|less)/i.test(tx(x)));
    if(more)groups.push(h('div',{class:'filter-group'},h('button',{type:'button',onclick:()=>more.click()},tx(more))));
    const hostInput=$('.filters-wrapper input[name=organization]',base);
    const hostOptions=$$('.filters-wrapper .option',base);
    if(hostInput){
      const hostSearch=h('input',{type:'search',placeholder:'Find host','aria-label':'Find host','data-key':'host-search',oninput:e=>{
        nativeChange(hostInput,e.target.value);
      }});
      hostSearch.value=hostInput.value;
      const pick=h('select',{'aria-label':'Select host',onchange:e=>{const chosen=hostOptions[Number(e.target.value)];if(chosen)chosen.click();}},
        h('option',{value:''},read('.filters-wrapper .current-selection',base)||'Select host'),
        hostOptions.map((x,i)=>h('option',{value:i},tx(x))));
      groups.push(h('div',{class:'filter-group'},h('strong',{},'Host'),hostSearch,pick));
    }
    const clear=$('.clear-filters a',base), eligibility=$('.filters-wrapper .toggle-button .toggle-wrapper',base);
    if(clear||eligibility)groups.push(h('div',{class:'filter-group'},h('strong',{},'Other'),
      eligibility?h('button',{type:'button',onclick:()=>eligibility.click()},'Match my eligibility'):null,
      clear?h('button',{type:'button',onclick:()=>clear.click()},tx(clear)):null));
    if(groups.length)compactFilter(top,bar,'Filters'+(checkboxes.some(n=>n.checked)?' ('+checkboxes.filter(n=>n.checked).length+')':''),groups);else top.append(bar);
    const total=read('.result-count',base);if(total)bar.append(h('span',{class:'muted'},total));
    const items=discoveryRecords();
    denseRecords(main,bar,items,[
      {key:'name',label:'Hackathon',render:r=>link(r.name,r.href)},{key:'host',label:'Host'},
      {key:'dates',label:'Dates',date:true},{key:'status',label:'Status'},{key:'location',label:'Location'},
      {key:'prizes',label:'Prizes',number:true},{key:'participants',label:'Participants',number:true},
      {key:'themes',label:'Themes',render:r=>r.themes.join(', ')}
    ],'discovery');
    const page=pagination();if(page)top.append(page);
    // Discovery uses lazy loading rather than page links. Explicitly bring the native result
    // sentinel into view, allowing Devpost itself to fetch another batch if supported.
    if(!page&&items.length){
      const footer=h('div',{class:'tools'});
      const msg=h('span',{class:'muted'},moreMessage);
      const button=h('button',{type:'button',disabled:morePending?'':null,onclick:()=>{
        morePending=true;button.disabled=true;button.textContent='Loading…';moreMessage='';
        const nativeMore=$$('button,a',base).find(n=>/^(load|show) more (hackathons|results)$/i.test(tx(n)));
        if(nativeMore)nativeMore.click();
        else {$$('.hackathon-tile',base).at(-1)?.scrollIntoView({block:'end'});window.dispatchEvent(new Event('scroll'));}
        setTimeout(()=>{
          if(!morePending)return;morePending=false;moreMessage='No additional results loaded. Use Original to continue browsing.';if(active)refresh();
        },3500);
      }},morePending?'Loading…':'Load more');
      footer.append(button,msg);main.append(footer);
    }
  }
  function projectView(main) {
    const team=$$('#app-team .software-team-member');
    const submissions=$$('#submissions .software-list-content');
    const skills=$$('#built-with li').map(n=>link(tx(n),$('a',n)?.href));
    const links=$$('.app-links a[href]',project()).map(originalLink);
    const like=$('#software-header .like-button'), comment=$('#software-comment-button');
    const videos=[],images=[],seen=new Set();
    for(const n of $$('#gallery iframe[src],#gallery img[src],#gallery video[src],#gallery video source[src]',project())){
      if(n.closest('.slick-cloned'))continue;
      const src=url(n.getAttribute('src'));if(!src||seen.has(src))continue;seen.add(src);
      if(n.tagName==='IMG')images.push(link(n.alt||'Image '+(images.length+1),src));
      else{
        let href=src;
        const u=new URL(src);
        if(/(^|\.)youtube(?:-nocookie)?\.com$/.test(u.hostname)&&u.pathname.startsWith('/embed/'))href='https://www.youtube.com/watch?v='+encodeURIComponent(u.pathname.split('/').pop());
        videos.push(link('Video '+(videos.length+1),href));
      }
    }
    main.append(kv([
      data('Description',read('#software-header p.large')),
      data('Hackathons',join(submissions.map(s=>{const a=$('p a',s);return a?originalLink(a):tx(s);}),', ')),
      data('Awards',join(submissions.flatMap(s=>$$('ul li',s).map(tx)), ' · ')),
      data('Technologies',join(skills,', ')),data('Links',join(links)),
      data('Demo',join(videos)),
      data('Media',images.length?h('details',{},h('summary',{},images.length+' images'),h('div',{},join(images,' · '))):null),
      data('Engagement',join([
        like?h('button',{type:'button',onclick:()=>nativeAt('#software-header')},tx(like)):null,
        comment?h('button',{type:'button',onclick:()=>nativeAt('#updates')},tx(comment)):null
      ].filter(Boolean)))
    ]));
    if(team.length)main.append(section('Team'),table(['Member','Contribution','Bio'],team.map(n=>{
      const a=$$('a.user-profile-link',n).find(x=>tx(x))||$('a.user-profile-link',n);
      return [a?originalLink(a):'',read('.bubble',n),read('small',n)];
    })));
    const story=[...project().children].filter(n=>!n.id&&!n.classList.contains('app-links')&&tx(n));
    if(story.length){
      const container=h('div',{class:'project-story',id:'project-story'});
      for(const n of story)container.append(rich(n));
      main.append(section('Story'),container);
    }
  }
  function draw(){
    surface?.remove();
    shadow.querySelector('.restore')?.remove();
    if(!active){shadow.append(h('button',{class:'restore',onclick:()=>setActive(true)},'Database'));return;}
    const top=h('header',{class:'top'},nav());
    const main=h('main');
    surface=h('div',{class:'surface'},top,main);
    shadow.append(surface);
    if(mode==='overview')overviewView(main);else if(mode==='gallery')galleryView(main,top);else if(mode==='participants')participantView(main,top);else if(mode==='discovery')discoveryView(main,top);else projectView(main);
  }
  setActive(pref());
  if(['gallery','participants','discovery'].includes(mode)){
    // Vue/native search may update in place. Watch only relevant source data.
    const fingerprint=()=> JSON.stringify(mode==='gallery'?[records(),$('.pagination')?.textContent,$('#terms')?.value,$('#sort')?.value]:
      mode==='participants'?[participantRecords(),$('.pagination')?.textContent,$('#facets')?.textContent]:
      [discoveryRecords(),read('#hackathon-search .result-count'),$$('#hackathon-search .filters-wrapper input[type=checkbox]').map(n=>[n.id,n.checked]),$$('#hackathon-search .filters-wrapper .option').map(tx),read('#hackathon-search .current-selection'),read('#hackathon-search .sorting-options-row .selected')]);
    let previous=fingerprint(), timer;
    const observer=new MutationObserver(changes=>{
      if(!changes.some(c=>!host.contains(c.target)))return;
      clearTimeout(timer);timer=setTimeout(()=>{
        const next=fingerprint();if(next===previous)return;previous=next;
        if(morePending){morePending=false;moreMessage='';}
        if(active)refresh();
      },100);
    });
    observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','checked','aria-selected']});
  }
  }
})();
