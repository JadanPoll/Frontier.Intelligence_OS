// ==UserScript==
// @name         Devpost — Database View
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.0
// @description  Dense, text-first Devpost hackathon overview and project gallery.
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
  if (document.getElementById(ID)) return;
  const $ = (q, root = document) => root.querySelector(q);
  const $$ = (q, root = document) => [...root.querySelectorAll(q)];
  const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const tx = node => clean(node?.textContent);
  const read = (q, root) => tx($(q, root));
  const path = location.pathname.replace(/\/$/, '') || '/';
  const navigation = $('#challenge-navigation');
  const gallery = () => $('#submission-gallery');
  const overview = $('#introduction #challenge-information');
  const mode = navigation && overview && path === '/' ? 'overview'
    : navigation && gallery() ? 'gallery' : null;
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
    .surface{pointer-events:auto;position:absolute;inset:0;overflow:auto;overscroll-behavior:contain;background:#fff;color:#171717}
    .top{position:sticky;top:0;z-index:4;background:#fff;border-bottom:1px solid #bcc3cb}
    .bar,.tools,.pager{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:4px 8px}
    .bar{gap:6px 12px}.bar strong{font-size:14px}.nav{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
    .nav [aria-current]{color:#111;font-weight:650;text-decoration:underline;text-underline-offset:4px}
    .native{margin-left:auto}.restore{pointer-events:auto;position:absolute;top:6px;right:6px;z-index:5;box-shadow:0 1px 4px #0003}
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
    .prizes th:nth-child(1){width:34%}.prizes th:nth-child(2){width:12%}.prizes th:nth-child(3){width:8%}
    .prizes td:nth-child(3){white-space:nowrap}
    .rich p,.rich ul,.rich ol,.rich h1,.rich h2,.rich h3,.rich h4,.rich h5,.rich h6{margin:0 0 3px;font-size:inherit}.rich ul,.rich ol{padding-left:20px}
    .rich pre{white-space:pre-wrap}.bodytext{padding:5px 8px}.pager a,.pager span{padding:2px 4px}
    .pager [aria-current]{font-weight:bold;color:#171717}
    [hidden]{display:none!important}
    @media(max-width:640px){.bar{gap:4px 9px}.nav{gap:7px}th,td{padding:4px 5px}.tools input[type=search]{width:150px}.prizes{min-width:540px}}
  `);
  shadow.append(style);
  let active, surface, changed = [], filterOpen = false, localQuery = '', sortSpec = null;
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
  const title = () => read('#introduction h1') || read('#challenge-header h1') ||
    $('#challenge-header h1 img')?.alt || document.title;
  function nav() {
    const links = $$('.top-bar-section a[href]', navigation).filter(a => url(a.getAttribute('href')));
    const items = links.map(a => {
      const name = tx(a).replace(/^Project gallery$/i, 'Projects');
      const n = h('a', {href:a.href}, name);
      if (a.closest('li.active') || (new URL(a.href).pathname.replace(/\/$/, '') || '/') === path && new URL(a.href).host === location.host) n.setAttribute('aria-current','page');
      return n;
    });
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
    const count = tx(p.parentElement?.querySelector('p')) || tx(p.previousElementSibling);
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
    const search=h('input',{type:'search',placeholder:'Search all projects','aria-label':'Search all projects'});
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
    const local=h('input',{type:'search',placeholder:'Filter this page','aria-label':'Filter this page',oninput:e=>{localQuery=e.target.value;update();}});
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
  function draw(){
    surface?.remove();
    shadow.querySelector('.restore')?.remove();
    if(!active){shadow.append(h('button',{class:'restore',onclick:()=>setActive(true)},'Database'));return;}
    const top=h('header',{class:'top'},nav());
    const main=h('main');
    surface=h('div',{class:'surface'},top,main);
    shadow.append(surface);
    if(mode==='overview')overviewView(main);else galleryView(main,top);
  }
  setActive(pref());
  if(mode==='gallery'){
    // Native search/filter can update the gallery in-place. Rebuild only when record or paging data changes.
    const fingerprint=()=> JSON.stringify([records(),$('.pagination')?.textContent,$('#terms')?.value,$('#sort')?.value]);
    let previous=fingerprint(), timer;
    const observer=new MutationObserver(changes=>{
      if(!changes.some(c=>!host.contains(c.target)))return;
      clearTimeout(timer);timer=setTimeout(()=>{
        if(!gallery())return;
        const next=fingerprint();if(next===previous)return;previous=next;
        if(active)draw();
      },80);
    });
    observer.observe(document.body,{childList:true,subtree:true,characterData:true});
  }
})();
