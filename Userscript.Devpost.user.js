// ==UserScript==
// @name         Devpost — Database View
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.3.2
// @description  Dense, text-first Devpost discovery, event, participant, profile and project records.
// @match        https://devpost.com/*
// @match        https://*.devpost.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM.getValue
// @grant        GM.setValue
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Devpost.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Devpost.user.js
// ==/UserScript==
(() => {
  'use strict';
  const ID = 'devpost-database-view';
  const ready = () => document.querySelector('#challenge-navigation') && document.querySelector('#challenge-information,#submission-gallery,#participants') ||
    document.querySelector('#hackathon-search .search-bar-container, #hackathon-search .hackathon-tile') ||
    document.querySelector('#app-title') && document.querySelector('#app-details-left') ||
    document.querySelector('#portfolio-user-name') && document.querySelector('#portfolio-navigation');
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
  const profileRoot = (doc=document) => $('#software-entries',doc) ||
    $$('.portfolio-section',doc).find(n=>$('.gallery-item a[href*="/software/"]',n));
  const profileName = () => {
    const n=$('#portfolio-user-name');if(!n)return '';
    const copy=n.cloneNode(true);$('small',copy)?.remove();return tx(copy)||tx(n);
  };
  const profileHref = () => $('#portfolio-navigation a[href]')?.href;
  const profileIcon = () => $('#portfolio-user-photo > img')?.getAttribute('src');
  const portfolio = $('#portfolio-user-name') && $('#portfolio-navigation');
  const profileProjectTab = portfolio && location.hostname==='devpost.com' &&
    /^\/[^/]+(?:\/likes)?$/.test(path) &&
    (profileRoot() || /^(0)\s*(Projects|Likes)$/i.test(read('#portfolio-navigation li.active')));
  const mode = navigation && overview && path === '/' ? 'overview'
    : navigation && gallery() ? 'gallery'
    : navigation && participants() && path === '/participants' ? 'participants'
    : path === '/hackathons' && discovery() ? 'discovery'
    : /^\/software\/[^/]+$/.test(path) && $('#app-title') && project() ? 'project'
    : profileProjectTab ? 'profile'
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
    .entity-cell{display:flex;align-items:center;gap:5px;min-width:0}.entity-name{flex:1;min-width:0;overflow-wrap:anywhere}
    .row-icon{width:23px;height:23px;object-fit:cover;border-radius:3px;flex:0 0 23px}.row-icon:not([src]){display:none}
    .row-actions{display:inline-flex;align-items:center;gap:1px;flex:none;white-space:nowrap}
    .icon-btn{border:0;background:transparent;color:#737c85;padding:1px 4px;min-height:24px;font-size:15px;line-height:1}
    .icon-btn.marked{color:#986900}.icon-btn:hover{background:#e9edf2}
    .saved-dialog{position:absolute;inset:5% 4%;max-width:720px;margin:auto;z-index:20;pointer-events:auto;background:#fff;color:#171717;border:1px solid #b5bec8;border-radius:5px;box-shadow:0 0 0 100vmax #0006;display:flex;flex-direction:column;font:13px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    .saved-head{border-bottom:1px solid #d8dce0}.saved-body{overflow:auto;flex:1;min-height:0;display:flex;flex-direction:column}
    .saved-body textarea{resize:none;flex:1;min-height:170px;margin:5px;font:inherit;padding:8px;border:1px solid #c9cdd1;color:#171717;background:#fff}
    .saved-row{display:flex;align-items:center;gap:6px;padding:4px 8px;border-bottom:1px solid #e1e4e7}.saved-row .note-item{flex:1}
    .note-item{display:flex;flex-direction:column;text-align:left;gap:2px;border:0;border-bottom:1px solid #e1e4e7;padding:5px 8px;white-space:normal;border-radius:0}
    button[aria-pressed=true]:not(.icon-btn){font-weight:650;background:#eef3fa}
    .paging-status{min-height:4px}
    .records{min-width:650px}.records td:first-child{font-weight:600;width:24%}
    .records.participants{min-width:970px}
    .records.participants th:first-child,.records.participants td:first-child{width:19%;min-width:175px}
    .records.participants th:nth-child(2),.records.participants td:nth-child(2){min-width:125px;width:135px;overflow-wrap:normal;word-break:normal}
    .records.participants td:nth-child(3),.records.participants td:nth-child(4){width:23%;min-width:150px}
    .records.participants th:nth-child(5),.records.participants td:nth-child(5){min-width:90px;overflow-wrap:normal}
    .tag-more{display:inline-block;margin-left:4px;color:#686e75}.tag-more[open]{display:block;margin-left:0}
    .profile-heading{display:flex;align-items:center;gap:8px;min-width:0}.profile-heading .row-icon{width:34px;height:34px;flex-basis:34px}
    .profile-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px 12px;padding:4px 8px;border-top:1px solid #e1e4e7}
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
  let active, surface, changed = [], filterOpen = false, localQuery = '', sortSpec = null, winnerOnly = false;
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
  const title = () => mode === 'profile' ? profileName() : mode === 'discovery' ? 'Hackathons' : read('#app-title') || read('#introduction h1') || read('#challenge-header h1') ||
    $('#challenge-header h1 img')?.alt || document.title;
  function nav() {
    if(mode==='profile'){
      const items=$$('#portfolio-navigation li > a[href]').map(a=>{
        const clone=a.cloneNode(true), count=read('.totals',clone);
        $('.totals',clone)?.remove();
        return h('a',{href:a.href,'aria-current':a.closest('li.active')?'page':null},tx(clone)+(count?' ('+count+')':''));
      });
      const handle=read('#portfolio-user-name small');
      const owner={name:profileName(),href:profileHref(),icon:profileIcon()};
      return h('div',{class:'bar'},
        h('div',{class:'profile-heading'},imageIcon(owner.icon),h('strong',{},owner.name),handle?h('span',{class:'muted'},handle):null,saveControls(targetFor(owner,'participant'))),
        h('nav',{class:'nav','aria-label':'Portfolio'},items),
        h('button',{type:'button','data-saved-global':'',onclick:showSaved},'Saved'+(saved.length?' '+saved.length:'')),
        h('button',{class:'native',onclick:()=>setActive(false)},'Original'));
    }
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
      mode==='discovery'?null:saveControls(targetFor({name:title(),href:mode==='project'?location.href:location.origin+'/'},mode==='project'?'project':'hackathon')),
      h('button',{type:'button','data-saved-global':'',onclick:showSaved},'Saved'+(saved.length?' '+saved.length:'')),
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
  function records(doc=document) {
    const root=mode==='profile'?profileRoot(doc):$('#submission-gallery',doc);
    if(!root)return [];
    return $$('.gallery-item',root).map(card => {
      const a = $('a.link-to-software,a[href*="/software/"]',card);
      const name = read('.software-entry-name h5,h5',card);
      if (!a || !name || !url(a.getAttribute('href'))) return null;
      const awards = [],events=[];
      for(const node of $$('script[type="application/ld+json"]',card)) {
        try { const parsed=JSON.parse(node.textContent); const award=parsed.award; if(award) awards.push(...(Array.isArray(award)?award:[award]).filter(x=>typeof x==='string')); for(const event of [].concat(parsed.subjectOf||[])){if(event?.name&&url(event.url))events.push({name:event.name,href:url(event.url)});} }catch{}
      }
      const people=$$('.members [data-url],.members a[href]',card).map(n=>{
        const img=$('img',n); const name=img?.alt||tx(n)||img?.title;
        return {name:clean(name),url:n.getAttribute('data-url')||n.getAttribute('href')};
      }).filter(x=>x.name);
      return {name,href:url(a.getAttribute('href')),icon:url($('figure img',card)?.getAttribute('src')),description:read('.tagline',card),people,events,awards:[...new Set(awards)],badge:read('.entry-badge',card),likes:read('.like-count',card).replace(/[^0-9,]/g,''),comments:read('.comment-count',card).replace(/[^0-9,]/g,'')};
    }).filter(Boolean);
  }
  function nativeChange(source,value) {
    if(mode!=='overview'&&mode!=='project')serverChange();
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
        const check=h('input',{type:'checkbox',onchange:()=>{if(f.checked!==check.checked){serverChange();f.click();}button.textContent=label();}});
        check.checked=f.checked;return h('label',{},check,name);
      }));
      const button=h('button',{type:'button','aria-expanded':String(filterOpen),onclick:()=>{filterOpen=!filterOpen;field.hidden=!filterOpen;button.setAttribute('aria-expanded',String(filterOpen));}},label());
      bar.append(button);top.append(bar,field);
    }else top.append(bar);
    return bar;
  }
  async function copyRows(headers,rows){
    const field=v=>String(v??'').replace(/[\t\r\n]+/g,' ');
    const content=[headers,...rows].map(r=>r.map(field).join('\t')).join('\n');
    try{await navigator.clipboard.writeText(content);}
    catch{
      const dialog=savedDialog('Copy rows',()=>closeSaved(dialog.box));
      const area=h('textarea',{'aria-label':'Copy rows manually'});area.value=content;area.readOnly=true;
      dialog.body.append(area);area.focus();area.select();
    }
  }
  function galleryView(main,top) {
    const items=loadedRows();
    const tools=mode==='profile'?h('div',{class:'tools'}):searchControls(top);
    if(mode==='profile')top.append(tools);
    const count=h('span',{class:'muted','aria-live':'polite'});
    const local=h('input',{type:'search',placeholder:'Filter loaded rows','aria-label':'Filter loaded rows','data-key':'local',oninput:e=>{localQuery=e.target.value;update();pagingHint();}});
    local.value=localQuery;tools.append(local,count);
    const winners=h('button',{type:'button','aria-pressed':String(winnerOnly),onclick:()=>{winnerOnly=!winnerOnly;winners.setAttribute('aria-pressed',String(winnerOnly));update();pagingHint();}},'Winners');tools.append(winners);
    const fields=['name','description','people','awards','likes','comments'];
    const labels=['Project','Description','Team','Awards','♥','💬'];
    const sortValue=(r,k)=>k==='people'?r.people.map(x=>x.name).join(' '):k==='awards'?r.awards.join(' ')||r.badge:r[k];
    const headers=labels.map((l,i)=>h('button',{type:'button',title:'Sort loaded projects by '+l,onclick:()=>{
      sortSpec={field:fields[i],dir:sortSpec?.field===fields[i]?-sortSpec.dir:1};update();
    }},l));
    const grid=h('div');
    let visible=[];
    tools.append(h('button',{type:'button',title:'Copy visible project rows as TSV','aria-label':'Copy visible project rows',onclick:()=>{
      copyRows(['Project','URL','Description','Team','Awards','Likes','Comments'],visible.map(r=>[r.name,r.href,r.description,r.people.map(p=>p.name).join(', '),r.awards.join('; ')||r.badge,r.likes,r.comments]));
    }},'⧉'));
    function update(){
      let results=items.filter(r=>(!winnerOnly||r.awards.some(a=>/^Winner\b/i.test(a))||/Winner/i.test(r.badge))&&[r.name,r.description,r.badge,...r.awards,...r.events.map(e=>e.name),...r.people.map(p=>p.name)].join(' ').toLowerCase().includes(localQuery.trim().toLowerCase()));
      if(sortSpec){const {field,dir}=sortSpec;results.sort((a,b)=>{const x=sortValue(a,field),y=sortValue(b,field);return dir*(['likes','comments'].includes(field)?Number(x.replace(/,/g,''))-Number(y.replace(/,/g,'')):String(x).localeCompare(String(y),undefined,{numeric:true}));});}
      headers.forEach((b,i)=>{b.textContent=labels[i]+(sortSpec?.field===fields[i]?(sortSpec.dir===1?' ↑':' ↓'):'');});
      count.textContent=localQuery||winnerOnly?results.length+' / '+items.length+' loaded':items.length+' loaded';
      visible=results;
      const rows=results.map(r=>[
        entityCell(r,'project'),r.description,
        h('span',{class:'people'},join(r.people.map(p=>link(p.name,p.url)),', ')),
        h('div',{class:'awards award'},r.awards.length?r.awards.map(a=>{
          const event=mode==='profile'&&r.events.find(e=>a.endsWith(' — '+e.name));
          const label=(a.endsWith(' — '+title())?a.slice(0,-(' — '+title()).length):a).replace(/^Winner,\s*/,'');
          return h('div',{},event?[label.slice(0,-event.name.length),link(event.name,event.href)]:label);
        }):r.badge),
        r.likes,r.comments
      ]);
      const t=table(headers,rows,'gallery');
      if(sortSpec){const i=fields.indexOf(sortSpec.field);$$('th',t)[i]?.setAttribute('aria-sort',sortSpec.dir===1?'ascending':'descending');}
      grid.replaceChildren(t,...(!results.length?[h('div',{class:'bodytext muted'},'No projects in this view.')]:[]));
    }
    update();
    main.append(grid);
  }
  function profileView(main,top){
    const seen=new Map();
    for(const a of $$('#portfolio-user-links a[href]')){
      const href=url(a.getAttribute('href'));if(!href)continue;
      const label=tx(a)||new URL(href).hostname;
      if(!seen.has(href)||seen.get(href)==='Website')seen.set(href,label);
    }
    const bio=read('#portfolio-user-bio');
    const follow=$('#portfolio-user-photo .follow-btn');
    const meta=h('div',{class:'profile-meta'},
      bio?h('span',{},bio):null,
      [...seen].map(([href,label])=>{const a=h('a',{href,target:'_blank',rel:'noopener noreferrer'},label);return a;}),
      follow?h('button',{type:'button',title:'Open native profile to manage following',onclick:()=>nativeAt('#portfolio-user')},(tx(follow)||'Follow')+' ↗'):null);
    if(meta.childNodes.length)top.append(meta);
    galleryView(main,top);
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
    const local=h('input',{type:'search',placeholder:'Filter loaded rows','aria-label':'Filter loaded rows','data-key':'local',oninput:e=>{localQuery=e.target.value;render();pagingHint();}});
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
  function participantRecords(doc=document) {
    const root=$('#participants',doc);if(!root)return [];
    return $$('[data-registrations="registrant"]',root).map(card=>{
      const a=$('.user-name h5 a',card);if(!a)return null;
      const detail=label=>{
        const heading=$$('.main-content h6',card).find(x=>tx(x).toLowerCase()===label.toLowerCase());
        const list=heading?.nextElementSibling;
        if(!list || !card.contains(list) || !list.matches('ul,ol'))return [];
        const tags=$$('.cp-tag',list).map(x=>({name:tx(x),href:url($('a',x)?.getAttribute('href'))})).filter(x=>x.name);
        return [...new Map(tags.map(t=>[t.name.toLowerCase(),t])).values()];
      };
      return {name:tx(a),href:url(a.getAttribute('href')),icon:url($('.avatar-column img',card)?.getAttribute('src')),id:card.dataset.participantId,role:read('.user-name .role',card),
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
    const tags=field=>r=>{
      const entries=r[field], shown=entries.slice(0,8),rest=entries.slice(8);
      const render=items=>join(items.map(x=>link(x.name,x.href)),', ');
      return [render(shown),rest.length?h('details',{class:'tag-more'},h('summary',{},'+'+rest.length),h('div',{},render(rest))):null];
    };
    const stat=(field,suffix)=>r=>{
      if(!r[field]||!r.href)return r[field]||'';
      const u=new URL(r.href);u.search='';u.hash='';u.pathname=u.pathname.replace(/\/$/,'')+suffix;
      return link(r[field],u.href);
    };
    denseRecords(main,bar,loadedRows(),[
      {key:'name',label:'Participant',render:r=>entityCell(r,'participant')},
      {key:'role',label:'Role'},{key:'skills',label:'Skills',render:tags('skills')},
      {key:'interests',label:'Interests',render:tags('interests')},
      {key:'team',label:'Team status'},{key:'projects',label:'Projects',number:true,render:stat('projects','')},
      {key:'followers',label:'Followers',number:true,render:stat('followers','/followers')},{key:'achievements',label:'Achievements',number:true,render:stat('achievements','/achievements')}
    ],'participants');
  }
  function discoveryRecords(doc=document) {
    const seen=new Set();
    return $$('.hackathon-tile',$('#hackathon-search',doc)).map(card=>{
      const a=$('a.tile-anchor',card),name=read('h3',card);
      if(!a||!name||seen.has(a.href))return null;seen.add(a.href);
      return {name,href:a.href,icon:url($('.hackathon-thumbnail',card)?.getAttribute('src')),host:read('.host-label',card),dates:read('.submission-period',card),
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
      const order=h('select',{'aria-label':'Server sort',onchange:e=>{serverChange();sorts[Number(e.target.value)]?.click();}},
        sorts.map((n,i)=>h('option',{value:i},tx(n))));
      order.value=String(Math.max(0,sorts.findIndex(n=>n.classList.contains('selected'))));bar.append(order);
    }
    const wrapper=$('.filters-wrapper',base);
    const checkboxes=$$('input[type=checkbox]',wrapper);
    const grouped=new Map();
    for(const src of checkboxes){
      const group=src.name||'Other';
      if(!grouped.has(group))grouped.set(group,[]);
      const check=h('input',{type:'checkbox',onchange:()=>{if(src.checked!==check.checked){serverChange();src.click();}}});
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
      const pick=h('select',{'aria-label':'Select host',onchange:e=>{const chosen=hostOptions[Number(e.target.value)];if(chosen){serverChange();chosen.click();}}},
        h('option',{value:''},read('.filters-wrapper .current-selection',base)||'Select host'),
        hostOptions.map((x,i)=>h('option',{value:i},tx(x))));
      groups.push(h('div',{class:'filter-group'},h('strong',{},'Host'),hostSearch,pick));
    }
    const clear=$('.clear-filters a',base), eligibility=$('.filters-wrapper .toggle-button .toggle-wrapper',base);
    if(clear||eligibility)groups.push(h('div',{class:'filter-group'},h('strong',{},'Other'),
      eligibility?h('button',{type:'button',onclick:()=>{serverChange();eligibility.click();}},'Match my eligibility'):null,
      clear?h('button',{type:'button',onclick:()=>{serverChange();clear.click();}},tx(clear)):null));
    if(groups.length)compactFilter(top,bar,'Filters'+(checkboxes.some(n=>n.checked)?' ('+checkboxes.filter(n=>n.checked).length+')':''),groups);else top.append(bar);
    const total=read('.result-count',base);if(total)bar.append(h('span',{class:'muted'},total));
    const items=loadedRows();
    denseRecords(main,bar,items,[
      {key:'name',label:'Hackathon',render:r=>entityCell(r,'hackathon')},{key:'host',label:'Host'},
      {key:'dates',label:'Dates',date:true},{key:'status',label:'Status'},{key:'location',label:'Location'},
      {key:'prizes',label:'Prizes',number:true},{key:'participants',label:'Participants',number:true},
      {key:'themes',label:'Themes',render:r=>r.themes.join(', ')}
    ],'discovery');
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
  // One cursor per native server query; loaded rows never bleed into a new filter.
  let pagerState=null, pagingObserver=null, queryHold=0, queryTimer;
  const rowKey=r=>{try{const u=new URL(r.href,location.href);return u.origin+u.pathname.replace(/\/$/,'');}catch{return r.id||r.name;}};
  function sourceRows(doc=document){
    return ['gallery','profile'].includes(mode)?records(doc):mode==='participants'?participantRecords(doc):discoveryRecords(doc);
  }
  function nextHref(doc=document,base=location.href){
    const a=$('.pagination a[rel=next],.pagination li.next:not(.unavailable) a',doc);
    try{const u=new URL(a?.getAttribute('href')||'',base);return a&&u.origin===location.origin&&u.href!==base?u.href:null;}catch{return null;}
  }
  function querySignature(){
    if(mode==='discovery')return JSON.stringify([location.search,read('#hackathon-search .sorting-options-row .selected'),
      $('.search-bar-container input',discovery())?.value,
      $$('.filters-wrapper input[type=checkbox]',discovery()).filter(n=>n.checked).map(n=>[n.name,n.value]),read('#hackathon-search .current-selection')]);
    if(mode==='gallery'||mode==='profile')return JSON.stringify([location.search,$('#terms')?.value,$('#sort')?.value,$$('form input[name^=prize_filter][type=checkbox]').filter(n=>n.checked).map(n=>n.value)]);
    return JSON.stringify([location.search,$('#search_query')?.value,$('#search_order_by')?.value]);
  }
  function serverChange(){
    queryHold=Date.now()+1000;
    pagerState?.controller?.abort();pagerState=null;
    clearTimeout(queryTimer);queryTimer=setTimeout(()=>{
      if(active&&surface&&surface.scrollHeight-surface.scrollTop-surface.clientHeight<200)loadNext();
    },1100);
  }
  function cursor(){
    const sig=querySignature();
    if(!pagerState||pagerState.sig!==sig){
      pagerState?.controller?.abort();
      pagerState={sig,extra:new Map(),next:nextHref(),apiPage:1,total:null,busy:false,done:false,error:'',fallback:false,controller:null};
    }
    return pagerState;
  }
  function loadedRows(){
    const p=cursor(), merged=new Map(sourceRows().map(r=>[rowKey(r),r]));
    for(const [k,r] of p.extra)if(!merged.has(k))merged.set(k,r);
    return [...merged.values()];
  }
  function apiURL(page){
    // Devpost's own public, undocumented endpoint. Preserve native query semantics.
    // References: lgoyal6/hacklist scripts/discover-devpost.mjs; MArbeeGit/hackathonscraper src/scrapers/devpost.ts.
    const u=new URL('/api/hackathons',location.origin);
    const current=new URLSearchParams(location.search);
    const valid=/^(search|status|challenge_type|themes|length|open_to|organization|order_by|managed_by_devpost_badge|eligibility)(\[\])?$/;
    for(const [k,v] of current)if(valid.test(k))u.searchParams.append(k,v);
    const base=discovery(),query=$('.search-bar-container input',base)?.value;
    if(query&&!u.searchParams.has('search'))u.searchParams.set('search',query);
    for(const name of ['status','challenge_type','themes','length','open_to']){
      if(u.searchParams.has(name)||u.searchParams.has(name+'[]'))continue;
      for(const n of $$('.filters-wrapper input[type=checkbox]',base))if(n.name===name&&n.checked)u.searchParams.append(name+'[]',n.value);
    }
    const hostName=read('.current-selection',base);
    if(hostName&&hostName!=='Select host'&&!u.searchParams.has('organization'))u.searchParams.set('organization',hostName);
    const sort=read('.sorting-options-row .selected',base).toLowerCase();
    const sorts={'submission date':'submission-date','recently added':'recently-added','prize amount':'prize-amount'};
    if(sorts[sort]&&!u.searchParams.has('order_by'))u.searchParams.set('order_by',sorts[sort]);
    u.searchParams.set('page',String(page));return u.href;
  }
  function apiRows(data){
    if(!Array.isArray(data?.hackathons))throw Error('Unexpected Devpost API response');
    return data.hackathons.map(x=>{
      const href=url(x.url);if(!href||!x.title)return null;
      const loc=x.displayed_location;
      return {name:clean(x.title),href,icon:url(x.thumbnail_url),host:clean(x.organization_name),dates:clean(x.submission_period_dates),
        status:clean(x.time_left_to_submission||x.time_left||x.open_state),location:clean(typeof loc==='string'?loc:loc?.location),
        prizes:clean(String(x.prize_amount??'').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ')),
        participants:x.registrations_count==null?'':String(x.registrations_count),
        themes:(Array.isArray(x.themes)?x.themes:[]).map(t=>clean(typeof t==='string'?t:t?.name)).filter(Boolean),
        access:x.invite_only===true?'Invite only':x.invite_only===false?'Public':''};
    }).filter(Boolean);
  }
  async function readPage(p,href,json){
    const controller=new AbortController();p.controller=controller;
    const timer=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(href,{credentials:'same-origin',headers:{Accept:json?'application/json':'text/html'},signal:controller.signal});
      if(!response.ok)throw Error('HTTP '+response.status);
      if(json)return await response.json();
      return new DOMParser().parseFromString(await response.text(),'text/html');
    }finally{clearTimeout(timer);if(p.controller===controller)p.controller=null;}
  }
  function nativeMore(p){
    const before=sourceRows().length;
    const base=discovery();
    const button=$$('button,a',base).find(n=>/^(load|show) more (hackathons|results)$/i.test(tx(n)));
    if(button)button.click();
    else {$$('.hackathon-tile',base).at(-1)?.scrollIntoView({block:'end'});window.dispatchEvent(new Event('scroll'));}
    return new Promise((resolve,reject)=>{
      let timer;
      const observer=new MutationObserver(()=>{
        if(p!==pagerState){observer.disconnect();clearTimeout(timer);resolve(0);}
        else if(sourceRows().length>before){observer.disconnect();clearTimeout(timer);resolve(sourceRows().length-before);}
      });
      observer.observe(base,{childList:true,subtree:true});
      timer=setTimeout(()=>{observer.disconnect();sourceRows().length>before?resolve(sourceRows().length-before):reject(Error('Native page did not load more results'));},6000);
    });
  }
  async function loadNext(){
    const p=cursor();
    if(Date.now()<queryHold||!active||p.busy||p.done||p.error||localQuery.trim()||winnerOnly||shadow.querySelector('.saved-dialog'))return;
    if(mode!=='discovery'&&!p.next){p.done=true;return;}
    p.busy=true;const status=shadow.querySelector('.paging-status');if(status)status.textContent='Loading…';
    try{
      if(mode==='discovery'){
        if(!p.fallback){
          try{
            // Validate page 1 against the displayed query before trusting extra pages.
            // At most two requests per load: page 1 verification, then the next batch.
            for(let n=0;n<2;n++){
              const data=await readPage(p,apiURL(p.apiPage),true);if(p!==pagerState||p!==cursor())return;
              const rows=apiRows(data);
              const batch=rows.map(rowKey).join('|');
              if(rows.length&&batch===p.lastBatch)throw Error('API returned a repeated page');
              p.lastBatch=batch;
              if(p.apiPage===1){
                const native=sourceRows(),keys=new Set(rows.map(rowKey));
                const overlap=native.filter(r=>keys.has(rowKey(r))).length;
                if(native.length&&overlap<Math.max(1,Math.ceil(Math.min(native.length,rows.length)/2)))throw Error('API results differ from native filters');
              }
              const old=new Set(loadedRows().map(rowKey));
              for(const r of rows)if(!old.has(rowKey(r)))p.extra.set(rowKey(r),r);
              const total=data.meta?.total_count==null?NaN:Number(data.meta.total_count),per=Number(data.meta?.per_page)||rows.length;
              p.total=Number.isFinite(total)&&total>=0?total:null;
              const page=p.apiPage++;
              p.done=!rows.length||(p.total!==null&&page*per>=p.total);
              if(p.done||rows.some(r=>!old.has(rowKey(r))))break;
            }
          }catch(e){
            if(p!==pagerState||p!==cursor())return;
            p.fallback=true;
            if(p.extra.size)throw e; // no mixing a partial API cursor with a different native page cursor
            await nativeMore(p);
          }
        }else await nativeMore(p);
      }else{
        const href=p.next,doc=await readPage(p,href,false);if(p!==pagerState||p!==cursor())return;
        const root=mode==='profile'?profileRoot(doc):mode==='gallery'?$('#submission-gallery',doc):$('#participants',doc);
        if(!root)throw Error('Native page structure unavailable');
        const rows=sourceRows(doc),old=new Set(loadedRows().map(rowKey));
        const added=rows.filter(r=>!old.has(rowKey(r)));
        for(const r of added)p.extra.set(rowKey(r),r);
        p.next=nextHref(doc,href);
        if(!added.length&&p.next)throw Error('Repeated or empty page');
        if(p.next===href)throw Error('Repeated page link');
        p.done=!p.next;
      }
    }catch(e){if(p===pagerState)p.error=String(e?.message||e);}
    finally{if(p===pagerState){p.busy=false;if(active)refresh();}}
  }
  function pagingHint(){
    const p=cursor(),node=shadow.querySelector('.paging-status');if(!node||p.done||p.error||p.busy)return;
    node.textContent=localQuery.trim()||winnerOnly?'Clear the loaded-row filter to continue loading.':'';
    if(!localQuery.trim()&&!winnerOnly&&surface.scrollHeight-surface.scrollTop-surface.clientHeight<200)loadNext();
  }
  function armPaging(main){
    const p=cursor();
    const end=p.done||(mode!=='discovery'&&!p.next);
    const status=h('div',{class:'paging-status muted bodytext','aria-live':'polite'},
      p.error?'Loading stopped: '+p.error+'. Original view is available.':p.busy?'Loading…':end?'End of results':localQuery.trim()||winnerOnly?'Clear the loaded-row filter to continue loading.':'');
    main.append(status);
    if(end||p.error||p.busy)return;
    pagingObserver=new IntersectionObserver(entries=>{
      if(entries.some(x=>x.isIntersecting))loadNext();
    },{root:surface,rootMargin:'0px 0px 200px 0px'});
    pagingObserver.observe(status);
    // A scroll on the visible database, not the hidden original page, drives pagination.
    surface.addEventListener('scroll',()=>{
      if(surface.scrollHeight-surface.scrollTop-surface.clientHeight<200)loadNext();
    },{passive:true});
  }
  function draw(){
    pagingObserver?.disconnect();
    surface?.remove();
    shadow.querySelector('.restore')?.remove();
    // FKEN can read the visible database surface through this explicit bridge.
    host.toggleAttribute('data-fken-active',!!active);
    if(!active){shadow.append(h('button',{class:'restore',onclick:()=>setActive(true)},'Database'));host.dispatchEvent(new Event('fken:devpost-reading',{bubbles:true,composed:true}));return;}
    const top=h('header',{class:'top'},nav());
    const main=h('main');
    surface=h('div',{class:'surface'},top,main);
    shadow.append(surface);
    if(mode==='overview')overviewView(main);else if(mode==='gallery')galleryView(main,top);else if(mode==='participants')participantView(main,top);else if(mode==='discovery')discoveryView(main,top);else if(mode==='profile')profileView(main,top);else projectView(main);
    if(['gallery','participants','discovery','profile'].includes(mode))armPaging(main);
    host.dispatchEvent(new Event('fken:devpost-reading',{bubbles:true,composed:true}));
  }
  // GitHub Pocket convention: ☆/★ + ✎ count, independent titled notes, global Saved.
  // GM storage is shared by this userscript on devpost.com and its event subdomains.
  const SAVED_KEY='devpost-saved-v1';
  let saved=[], saveQueue=Promise.resolve();
  const sharedStorage=typeof GM_getValue==='function'&&typeof GM_setValue==='function'
    ? {get:()=>GM_getValue(SAVED_KEY,[]),set:v=>GM_setValue(SAVED_KEY,v)}
    : typeof GM!=='undefined'&&typeof GM.getValue==='function'&&typeof GM.setValue==='function'
      ? {get:()=>GM.getValue(SAVED_KEY,[]),set:v=>GM.setValue(SAVED_KEY,v)} : null;
  async function savedRead(){
    const value=sharedStorage?await sharedStorage.get():JSON.parse(localStorage.getItem(SAVED_KEY)||'[]');
    if(!Array.isArray(value))throw Error('Invalid saved storage');
    return value;
  }
  async function savedWrite(target,change){
    const operation=saveQueue.then(async()=>{
      const all=await savedRead(),i=all.findIndex(r=>r.key===target.key),old=i<0?{...target,star:false,notes:[]}:all[i];
      const next={...old,...target,icon:target.icon||old.icon||'',...change(old),updated:Date.now()};
      if(i>=0)all.splice(i,1);
      if(next.star||next.notes.length)all.unshift(next);
      if(sharedStorage)await sharedStorage.set(all);else localStorage.setItem(SAVED_KEY,JSON.stringify(all));
      saved=all;paintSaved();
      return next;
    });
    saveQueue=operation.catch(()=>{});return operation;
  }
  const savedFor=t=>saved.find(r=>r.key===t.key);
  function targetFor(r,kind){
    const href=url(r.href);if(!href)return null;
    const u=new URL(href);u.search='';u.hash='';
    if(kind==='hackathon')u.pathname='/';
    const key=u.origin+u.pathname.replace(/\/$/,'');
    return {key,href:u.href,name:r.name,kind,context:kind==='hackathon'?'Hackathon':mode==='discovery'?'Devpost':mode==='project'?'Project':title(),icon:r.icon||''};
  }
  function paintSaved(){
    for(const node of $$('[data-saved-key]',shadow)){
      const r=saved.find(x=>x.key===node.dataset.savedKey),isStar=node.dataset.savedAction==='star';
      node.textContent=isStar?(r?.star?'★':'☆'):'✎'+(r?.notes?.length?' '+r.notes.length:'');
      node.classList.toggle('marked',isStar?!!r?.star:!!r?.notes?.length);
      if(isStar)node.setAttribute('aria-pressed',String(!!r?.star));
    }
    const b=shadow.querySelector('[data-saved-global]');if(b)b.textContent='Saved'+(saved.length?' '+saved.length:'');
  }
  function saveControls(t){
    if(!t)return null;
    const common={'data-saved-key':t.key,type:'button',class:'icon-btn'};
    const note=savedFor(t);
    const star=h('button',{...common,'data-saved-action':'star','aria-label':'Favourite '+t.name,'aria-pressed':String(!!note?.star),title:'Favourite '+t.name,onclick:async()=>{
      try{await savedWrite(t,old=>({star:!old.star}));}catch(e){savedError(e);}
    }},note?.star?'★':'☆');
    const pencil=h('button',{...common,'data-saved-action':'note','aria-label':'Notes for '+t.name,title:'Notes for '+t.name,onclick:()=>openNotes(t)},'✎'+(note?.notes?.length?' '+note.notes.length:''));
    if(note?.star)star.classList.add('marked');if(note?.notes?.length)pencil.classList.add('marked');
    return h('span',{class:'row-actions'},star,pencil);
  }
  function imageIcon(src){
    const href=url(src);if(!href||!/^https?:/.test(href))return null;
    const img=h('img',{class:'row-icon',src:href,alt:'',loading:'lazy',decoding:'async',onerror:()=>img.removeAttribute('src')});
    return img;
  }
  function entityCell(r,kind){
    return h('div',{class:'entity-cell'},imageIcon(r.icon),h('span',{class:'entity-name'},link(r.name,r.href)),saveControls(targetFor(r,kind)));
  }
  function savedError(e){alert('Devpost saved records: '+(e?.message||e));}
  function noteTitle(n){return (n.text.split(/\r?\n/).find(x=>x.trim())||'Untitled').trim().replace(/^#{1,6}\s+/,'').slice(0,140);}
  function savedDialog(label,close){
    const box=h('div',{class:'saved-dialog',role:'dialog','aria-modal':'true','aria-label':label});
    const header=h('div',{class:'bar saved-head'},h('strong',{},label),h('button',{class:'native icon-btn',type:'button','aria-label':'Close',onclick:close},'×'));
    const body=h('div',{class:'saved-body'});
    box.append(header,body);shadow.append(box);return {box,header,body};
  }
  function closeSaved(box){box.remove();if(!shadow.querySelector('.saved-dialog'))pagingHintIfList();}
  function pagingHintIfList(){if(['gallery','participants','discovery','profile'].includes(mode)&&active)pagingHint();}
  async function openNotes(t){
    try{saved=await savedRead();paintSaved();}catch(e){savedError(e);return;}
    const dialog=savedDialog('Notes · '+t.name,()=>closeSaved(dialog.box));
    const {box,header,body}=dialog;
    header.insertBefore(h('button',{type:'button',title:'Add independent note','aria-label':'Add note',onclick:()=>editNote(t,null,render)},'+'),header.lastChild);
    function render(){
      const notes=savedFor(t)?.notes||[];
      body.replaceChildren(h('div',{class:'bodytext'},link(t.name,t.href),h('span',{class:'muted'},' · '+t.context)));
      if(!notes.length)body.append(h('div',{class:'bodytext muted'},'No notes yet.'));
      for(const n of notes)body.append(h('button',{class:'note-item',type:'button',onclick:()=>editNote(t,n,render)},h('strong',{},noteTitle(n)),
        h('span',{class:'muted'},new Date(n.updated).toLocaleDateString())));
    }
    render();if(!(savedFor(t)?.notes||[]).length)editNote(t,null,render);
  }
  function editNote(t,original,after){
    const initial=original?.text||'';
    const dialog=savedDialog(original?noteTitle(original):'New note',()=>{if(editor.value===initial||confirm('Discard unsaved changes?'))closeSaved(dialog.box);});
    const {box,header,body}=dialog;
    const editor=h('textarea',{'aria-label':'Note text',placeholder:'What is worth remembering here?'});
    editor.value=initial;
    const commit=async(remove=false)=>{
      try{
        const value=editor.value;
        if(!remove&&!value.trim())return;
        await savedWrite(t,old=>{
          const notes=[...(old.notes||[])],i=original?notes.findIndex(n=>n.id===original.id):-1;
          if(original&&(i<0||notes[i].updated!==original.updated))throw Error('This note changed elsewhere; reopen it');
          if(remove){if(i>=0)notes.splice(i,1);}
          else if(i>=0)notes[i]={...notes[i],text:value,updated:Date.now()};
          else notes.unshift({id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),text:value,created:Date.now(),updated:Date.now(),context:t.context});
          return {notes};
        });
        closeSaved(box);after?.();
      }catch(e){savedError(e);}
    };
    header.insertBefore(h('button',{type:'button',onclick:()=>commit(false),title:'Save note'},'✓'),header.lastChild);
    if(original)header.insertBefore(h('button',{type:'button',onclick:()=>{if(confirm('Delete this note?'))commit(true);},title:'Delete note'},'Delete'),header.lastChild);
    body.append(h('div',{class:'bodytext'},link(t.name,t.href),h('span',{class:'muted'},' · '+t.context)),editor);
    editor.focus();
  }
  async function showSaved(){
    try{saved=await savedRead();paintSaved();}catch(e){savedError(e);return;}
    const dialog=savedDialog('Saved · All Devpost',()=>closeSaved(dialog.box));
    const {body}=dialog;
    const query=h('input',{type:'search',placeholder:'Search all notes and favourites','aria-label':'Search saved',oninput:()=>render()});
    const list=h('div');
    body.append(h('div',{class:'tools'},query,sharedStorage?null:h('span',{class:'muted'},'Storage available on this domain only')),list);
    function render(){
      const terms=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const matches=text=>terms.every(x=>text.toLowerCase().includes(x));
      const notes=saved.flatMap(r=>(r.notes||[]).map(n=>({r,n}))).filter(({r,n})=>matches([r.name,r.context,r.kind,n.text,n.context].join(' '))).sort((a,b)=>b.n.updated-a.n.updated);
      const stars=saved.filter(r=>r.star&&matches([r.name,r.context,r.kind].join(' ')));
      list.replaceChildren(section('Notes ('+notes.length+')'));
      for(const {r,n} of notes)list.append(h('div',{class:'saved-row'},
        h('button',{class:'note-item',type:'button',onclick:()=>editNote(r,n,render)},h('strong',{},noteTitle(n)),h('span',{class:'muted'},r.name+' · '+r.kind+' · '+(n.context||r.context))),
        h('a',{href:r.href,title:'Open source'},'↗')));
      list.append(section('Favourites ('+stars.length+')'));
      for(const r of stars)list.append(h('div',{class:'saved-row'},imageIcon(r.icon),h('span',{},link(r.name,r.href),' · ',h('span',{class:'muted'},r.kind)),h('button',{type:'button',class:'icon-btn marked',title:'Remove favourite',onclick:async()=>{
        try{await savedWrite(r,()=>({star:false}));render();}catch(e){savedError(e);}
      }},'★'),h('button',{type:'button',class:'icon-btn',title:'Open notes',onclick:()=>openNotes(r)},'✎'+(r.notes.length?' '+r.notes.length:''))));
    }
    render();query.focus();
  }
  savedRead().then(value=>{saved=value;paintSaved();}).catch(e=>console.warn('Devpost storage unavailable',e));
  if(typeof GM_addValueChangeListener==='function')GM_addValueChangeListener(SAVED_KEY,(_k,_o,value)=>{if(Array.isArray(value)){saved=value;paintSaved();}});
  setActive(pref());
  if(['gallery','participants','discovery','profile'].includes(mode)){
    // Vue/native search may update in place. Watch only relevant source data.
    const fingerprint=()=> JSON.stringify((mode==='gallery'||mode==='profile')?[querySignature(),records(),$('.pagination')?.textContent,$('#terms')?.value,$('#sort')?.value]:
      mode==='participants'?[participantRecords(),$('.pagination')?.textContent,$('#facets')?.textContent]:
      [querySignature(),discoveryRecords(),read('#hackathon-search .result-count'),$$('#hackathon-search .filters-wrapper input[type=checkbox]').map(n=>[n.id,n.checked]),$$('#hackathon-search .filters-wrapper .option').map(tx),read('#hackathon-search .current-selection'),read('#hackathon-search .sorting-options-row .selected')]);
    let previous=fingerprint(), timer;
    const observer=new MutationObserver(changes=>{
      if(!changes.some(c=>!host.contains(c.target)))return;
      clearTimeout(timer);timer=setTimeout(()=>{
        const next=fingerprint();if(next===previous)return;previous=next;
        if(active)refresh();
      },100);
    });
    observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','checked','aria-selected']});
  }
  }
})();
