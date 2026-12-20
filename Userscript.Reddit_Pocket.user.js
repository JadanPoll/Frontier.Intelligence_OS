// ==UserScript==
// @name         Intelligence OS — Reddit Pocket
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.2.0
// @description  Dense Reddit database and reading views with native view on demand.
// @match        https://www.reddit.com/*
// @match        https://reddit.com/*
// @match        https://new.reddit.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-end
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Reddit_Pocket.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Reddit_Pocket.user.js
// ==/UserScript==
(function () {
  'use strict';
  if (window.top !== window.self || document.getElementById('rpdb-launch')) return;
  const KEY = 'ios.redditPocket.v2';
  const defaults = { mode:'database', rails:true, extras:true, media:false,
    suggestions:true, communities:'', keywords:'', saved:{} };
  function read(key, fallback) {
    try {
      const raw = typeof GM_getValue === 'function' ? GM_getValue(key, null) : localStorage.getItem(key);
      return raw == null ? fallback : typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch { return fallback; }
  }
  const prefs = Object.assign({}, defaults, read('ios.redditPocket.v1', {}), read(KEY, {}));
  const old = read('ios.redditPocket.v1', {});
  if (!read(KEY, null)) {
    if (old.enabled === false) prefs.mode = 'original';
    if (typeof old.ads === 'boolean') prefs.extras = old.ads;
  }
  if (!prefs.saved || typeof prefs.saved !== 'object' || Array.isArray(prefs.saved)) prefs.saved = {};
  function save() {
    try {
      const raw = JSON.stringify(prefs);
      if (typeof GM_setValue === 'function') GM_setValue(KEY, raw);
      else localStorage.setItem(KEY, raw);
    } catch (e) { console.warn('[Reddit Pocket] Settings could not be saved', e); }
  }
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const btn = (text, fn, label) => {
    const b = el('button', text);
    b.type = 'button'; b.title = label || text; b.setAttribute('aria-label', label || text);
    b.onclick = e => { e.stopPropagation(); fn(e); };
    return b;
  };
  const cleanUrl = value => {
    try {
      const u = new URL(value, location.origin);
      if (u.protocol !== 'https:' || !['reddit.com','www.reddit.com','new.reddit.com'].includes(u.hostname) ||
          !/^\/(?:r\/[^/]+\/)?comments\/[a-z0-9]+/i.test(u.pathname)) return '';
      return new URL(u.pathname + u.search + u.hash, location.origin).href;
    } catch { return ''; }
  };
  const link = (text, href) => {
    const a = el('a', text);
    if (href) a.href = href;
    return a;
  };
  const words = s => String(s || '').split(/[,\n]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
  const subName = s => String(s || '').replace(/^\/?r\//i, '').trim();
  const compactNumber = n => Number.isFinite(Number(n)) ? new Intl.NumberFormat('en', {notation:'compact', maximumFractionDigits:1}).format(Number(n)) : '—';
  function age(date) {
    const ms = Date.now() - Date.parse(date);
    if (!Number.isFinite(ms)) return '—';
    const m = Math.max(0, Math.floor(ms / 60000));
    return m < 60 ? m+'m' : m < 1440 ? Math.floor(m/60)+'h' : m < 525600 ? Math.floor(m/1440)+'d' : Math.floor(m/525600)+'y';
  }
  const style = el('style');
  style.textContent = [
    'html.rpdb-active #main-content{max-width:1200px!important;min-width:0!important}',
    'html.rpdb-active.rpdb-rails #right-rail-experience-root,html.rpdb-active.rpdb-rails pdp-right-rail,html.rpdb-active.rpdb-rails #right-sidebar-container{display:none!important}',
    '@media(min-width:768px){html.rpdb-active.rpdb-rails #left-sidebar-container,html.rpdb-active.rpdb-rails flex-left-nav-container,html.rpdb-active.rpdb-rails reddit-skip-to-sidebar{display:none!important}}',
    'html.rpdb-active.rpdb-extras shreddit-ad-post,html.rpdb-active.rpdb-extras shreddit-comments-page-ad,html.rpdb-active.rpdb-extras shreddit-sidebar-ad,html.rpdb-active.rpdb-extras award-button,html.rpdb-active.rpdb-extras games-section-badge-wrapper,html.rpdb-active.rpdb-extras advertise-button,html.rpdb-active.rpdb-extras reddit-chat-header-button,html.rpdb-active.rpdb-extras shreddit-app-install-banner,html.rpdb-active.rpdb-extras shreddit-app-prompt,html.rpdb-active.rpdb-extras xpromo-banner{display:none!important}',
    'html.rpdb-active.rpdb-database [data-rpdb-source]:not([data-rpdb-revealed]){display:none!important}',
    'html.rpdb-active.rpdb-suggestions [data-rpdb-suggested]{display:none!important}',
    '#rpdb-root,#rpdb-root *{box-sizing:border-box}',
    '#rpdb-root{font:14px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:var(--rpdb-fg);--rpdb-fg:#26333c;--rpdb-muted:#65737d;--rpdb-line:#d9e0e3;--rpdb-bg:#fff;--rpdb-alt:#f6f8f9;--rpdb-accent:#176e62;width:100%;margin:8px 0 16px;background:var(--rpdb-bg)}',
    '@media(prefers-color-scheme:dark){#rpdb-root{--rpdb-fg:#e0e5e8;--rpdb-muted:#a4afb7;--rpdb-line:#3b454c;--rpdb-bg:#1e2429;--rpdb-alt:#272f35;--rpdb-accent:#85cdb7}}',
    '#rpdb-root .rpdb-bar,#rpdb-root .rpdb-tools{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '#rpdb-root .rpdb-bar{padding:7px 8px;border-bottom:1px solid var(--rpdb-line);background:var(--rpdb-bg)}',
    '#rpdb-root .rpdb-bar strong{font-size:14px;margin-right:4px}',
    '#rpdb-root button,#rpdb-root input,#rpdb-root textarea{font:inherit;color:inherit}',
    '#rpdb-root button,#rpdb-launch{cursor:pointer;border:1px solid var(--rpdb-line,#cad3d8);background:var(--rpdb-bg,#fff);border-radius:5px;padding:4px 8px;min-height:30px;white-space:nowrap}',
    '#rpdb-root button[aria-pressed=true]{color:var(--rpdb-accent);border-color:var(--rpdb-accent);background:var(--rpdb-alt)}',
    '#rpdb-root button:disabled{opacity:.55;cursor:default}',
    '#rpdb-root input[type=search],#rpdb-root textarea{border:1px solid var(--rpdb-line);border-radius:5px;padding:5px 8px;background:var(--rpdb-bg);min-width:0}',
    '#rpdb-root input[type=search]{flex:1 1 130px;width:130px}',
    '#rpdb-root a{color:var(--rpdb-accent);text-decoration:none}#rpdb-root a:hover{text-decoration:underline}',
    '#rpdb-root .rpdb-scroll{overflow-x:auto}',
    '#rpdb-root table{width:100%;border-collapse:collapse;table-layout:fixed;font:inherit}',
    '#rpdb-root th,#rpdb-root td{padding:7px 8px;text-align:left;vertical-align:top;border-bottom:1px solid var(--rpdb-line);overflow-wrap:anywhere}',
    '#rpdb-root th{background:var(--rpdb-alt);font-size:12px;font-weight:600;color:var(--rpdb-muted)}',
    '#rpdb-root th button{border:0;background:transparent;padding:0;min-height:0}',
    '#rpdb-root tbody tr:nth-child(even){background:var(--rpdb-alt)}',
    '#rpdb-root .rpdb-title{font-weight:600;line-height:1.3}',
    '#rpdb-root .rpdb-meta,#rpdb-root .rpdb-muted{font-size:12px;color:var(--rpdb-muted);line-height:1.4}',
    '#rpdb-root .rpdb-tools{margin-top:4px;gap:4px}#rpdb-root .rpdb-tools button{font-size:12px;min-height:26px;padding:2px 6px}',
    '#rpdb-root .rpdb-num{text-align:right;white-space:nowrap}',
    '#rpdb-root .rpdb-preview{white-space:pre-wrap;overflow-wrap:anywhere;max-height:45vh;overflow:auto;padding:8px 2px;line-height:1.5}',
    '#rpdb-root .rpdb-footer{display:flex;align-items:center;gap:8px;padding:8px}',
    '#rpdb-root .rpdb-detail{padding:10px;border-bottom:1px solid var(--rpdb-line)}',
    '#rpdb-root .rpdb-detail h1{font-size:20px;line-height:1.3;margin:4px 0;font-weight:650}',
    '#rpdb-launch{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483646;background:#263242;color:white;font:13px system-ui;box-shadow:0 2px 10px #0003}',
    '#rpdb-settings{font:14px/1.4 system-ui;color:#26333c;background:#fff;border:1px solid #cbd4d9;border-radius:12px;width:min(360px,calc(100vw - 24px));max-height:85dvh;overflow:auto;padding:14px}',
    '#rpdb-settings::backdrop{background:#0003}#rpdb-settings label{display:flex;align-items:center;gap:7px;margin:8px 0}',
    '#rpdb-settings textarea{width:100%;min-height:42px;font:inherit}#rpdb-settings button{font:inherit;cursor:pointer}',
    '@media(max-width:560px){#rpdb-root th,#rpdb-root td{padding:5px 4px}#rpdb-root .rpdb-bar{padding:5px 2px}#rpdb-root .rpdb-meta{font-size:11px}}'
  ].join('\n');
  (document.head || document.documentElement).append(style);
  const root = document.documentElement;
  let host, launcher, settings, feed, route = '', nativeRows = [], remoteRows = [], detailPost = null;
  let after = null, requested = false, busy = false, error = '', query = '', savedOnly = false;
  let sortKey = '', sortDir = -1, expanded = new Set(), scheduled = false, signature = '', requestEpoch = 0;
  let controller = null, revealDetail = false, nativeCursor = '';
  const sourceNodes = new Set();
  function markSource(n) {
    if (!n) return;
    n.setAttribute('data-rpdb-source', '');
    sourceNodes.add(n);
  }
  function releaseSources() {
    for (const n of sourceNodes) { n.removeAttribute('data-rpdb-source'); n.removeAttribute('data-rpdb-revealed'); }
    sourceNodes.clear();
  }
  function readingRoute() {
    const p = location.pathname;
    if (/\/(?:submit|settings|messages|chat|wiki|about|login|register)(?:\/|$)/i.test(p)) return false;
    return p === '/' || /^\/(?:r\/|comments\/|search(?:\/|$)|popular(?:\/|$)|all(?:\/|$)|best(?:\/|$)|hot(?:\/|$)|new(?:\/|$)|top(?:\/|$))/i.test(p);
  }
  function postText(n) {
    const body = n.querySelector('shreddit-post-text-body,[slot="text-body"]');
    return (body?.innerText || body?.textContent || '').trim().slice(0, 30000);
  }
  function fromNative(n) {
    const a = name => n.getAttribute(name) || '';
    const href = cleanUrl(a('permalink'));
    const rawId = a('id') || (href && new URL(href).pathname.match(/\/comments\/([a-z0-9]+)/i)?.[1]);
    const id = rawId && 't3_' + rawId.replace(/^t3_/, '');
    if (!href || !id) return null;
    return { id, href, title:a('post-title') || n.querySelector('[slot="title"]')?.textContent?.trim() || id,
      sub:subName(a('subreddit-name') || a('subreddit-prefixed-name')), author:a('author'),
      score:Number(a('score')) || 0, comments:Number(a('comment-count')) || 0,
      date:a('created-timestamp'), type:a('post-type'), text:postText(n) };
  }
  function fromJson(p) {
    const href = cleanUrl(p.permalink);
    if (!href || !p.name) return null;
    return { id:p.name, href, title:String(p.title || ''), sub:subName(p.subreddit), author:String(p.author || ''),
      score:Number(p.score) || 0, comments:Number(p.num_comments) || 0,
      date:Number.isFinite(p.created_utc) ? new Date(p.created_utc * 1000).toISOString() : '',
      type:p.is_self ? 'text' : 'link', text:String(p.selftext || '').slice(0, 30000) };
  }
  function isSuggested(n) {
    return ['is-suggested','is-recommended','suggested','recommended'].some(k =>
      n.hasAttribute(k) && !/^(false|0)$/i.test(n.getAttribute(k) || ''));
  }
  function isAd(n) {
    return ['promoted','is-promoted'].some(k => n.hasAttribute(k) && !/^(false|0)$/i.test(n.getAttribute(k) || ''));
  }
  function detailNode() {
    if (!/\/comments\//i.test(location.pathname)) return null;
    const id = location.pathname.match(/\/comments\/([a-z0-9]+)/i)?.[1];
    const posts = [...document.querySelectorAll('shreddit-post')];
    return posts.find(n => id && (n.getAttribute('permalink') || '').includes('/comments/'+id+'/')) ||
      posts.find(n => /^CommentsPage$/i.test(n.getAttribute('view-context') || '')) || null;
  }
  function resetRoute() {
    requestEpoch++; controller?.abort(); controller = null;
    remoteRows = []; after = null; requested = false; busy = false; error = '';
    expanded.clear(); query = ''; savedOnly = false; sortKey = ''; signature = ''; revealDetail = false;
  }
  function localSaved(r) {
    if (prefs.saved[r.id]) delete prefs.saved[r.id];
    else prefs.saved[r.id] = r;
    save(); signature = ''; render();
  }
  function filtered(r) {
    const subs = words(prefs.communities).map(subName);
    return subs.includes(r.sub.toLowerCase()) || words(prefs.keywords).some(k => r.title.toLowerCase().includes(k));
  }
  function collect() {
    scheduled = false;
    const nextRoute = location.pathname + location.search;
    if (nextRoute !== route) { resetRoute(); route = nextRoute; }
    const active = prefs.mode === 'database' && readingRoute();
    root.classList.toggle('rpdb-active', active);
    root.classList.toggle('rpdb-database', active);
    root.classList.toggle('rpdb-rails', !!prefs.rails);
    root.classList.toggle('rpdb-extras', !!prefs.extras);
    root.classList.toggle('rpdb-suggestions', !!prefs.suggestions);
    releaseSources();
    feed = null; detailPost = null; nativeRows = []; nativeCursor = '';
    if (!active) { host?.remove(); host = null; updateLauncher(); return; }
    detailPost = detailNode();
    if (detailPost) {
      markSource(detailPost);
      detailPost.toggleAttribute('data-rpdb-revealed', revealDetail);
      nativeRows = [fromNative(detailPost)].filter(Boolean);
    } else if (!/\/comments\//i.test(location.pathname)) {
      feed = document.querySelector('main shreddit-feed') || document.querySelector('shreddit-feed');
      if (feed) {
        let unparsed = false;
        for (const n of feed.querySelectorAll('shreddit-post')) {
          const r = fromNative(n);
          const wrapper = n.closest('article');
          if (!r) { unparsed = true; continue; }
          const source = wrapper && feed.contains(wrapper) ? wrapper : n;
          markSource(source);
          if (isAd(n) || (prefs.suggestions && isSuggested(n))) continue;
          nativeCursor = r.id;
          if (filtered(r)) continue;
          nativeRows.push(r);
        }
        if (!unparsed && feed.querySelector('shreddit-post')) markSource(feed);
      }
    }
    if (!feed && !detailPost) { host?.remove(); host = null; updateLauncher(); return; }
    const anchor = detailPost || feed;
    if (!host?.isConnected || host.nextElementSibling !== anchor) {
      host?.remove();
      host = el('section'); host.id = 'rpdb-root';
      anchor.before(host); signature = '';
      buildBar();
    }
    render(); updateLauncher();
  }
  function buildBar() {
    host.replaceChildren();
    const bar = el('div', null, 'rpdb-bar');
    bar.append(el('strong','Reddit Pocket'));
    const db = btn('Database', () => {}); db.setAttribute('aria-pressed','true');
    const original = btn('Original', () => { prefs.mode = 'original'; save(); collect(); });
    bar.append(db, original);
    if (!detailPost) {
      const input = el('input'); input.type = 'search'; input.placeholder = 'Filter loaded'; input.value = query;
      input.setAttribute('aria-label','Filter loaded posts');
      input.oninput = () => { query = input.value; render(); };
      bar.append(input);
      const saved = btn('★ Saved', () => { savedOnly = !savedOnly; signature = ''; render(); });
      saved.id = 'rpdb-saved'; bar.append(saved);
    }
    bar.append(btn('⋯', openSettings, 'Reddit Pocket settings'));
    host.append(bar, el('div', null, 'rpdb-content'));
  }
  function allRows() {
    const map = new Map();
    const source = savedOnly ? Object.values(prefs.saved) : [...nativeRows, ...remoteRows];
    for (const r of source) if (r?.id && !map.has(r.id)) map.set(r.id, r);
    let rows = [...map.values()].filter(r => !filtered(r) || savedOnly);
    const q = query.trim().toLowerCase();
    if (q) rows = rows.filter(r => [r.title,r.sub,r.author,r.text].join(' ').toLowerCase().includes(q));
    if (sortKey) rows.sort((a,b) => {
      const x = a[sortKey], y = b[sortKey];
      return (typeof x === 'number' ? x-y : String(x || '').localeCompare(String(y || ''))) * sortDir;
    });
    return rows;
  }
  function preview(r, parent) {
    const box = el('div', r.text || 'No text preview. Open the thread to view media and comments.', 'rpdb-preview');
    parent.append(box);
    const tools = el('div', null, 'rpdb-tools');
    tools.append(link('Open thread', r.href)); parent.append(tools);
  }
  function render() {
    if (!host?.isConnected) return;
    const content = host.querySelector('.rpdb-content');
    if (!content) return;
    const saved = host.querySelector('#rpdb-saved');
    saved?.setAttribute('aria-pressed', String(savedOnly));
    const rows = allRows();
    const sig = JSON.stringify([detailPost ? nativeRows : null, rows, [...expanded], Object.keys(prefs.saved), sortKey, sortDir, savedOnly, busy, error, after, requested]);
    if (sig === signature) return;
    signature = sig; content.replaceChildren();
    if (detailPost) {
      const r = nativeRows[0]; if (!r) return;
      const box = el('div',null,'rpdb-detail');
      box.append(el('div','r/'+r.sub+' · '+r.author+' · '+age(r.date),'rpdb-meta'),el('h1',r.title));
      if (r.text) box.append(el('div',r.text,'rpdb-preview'));
      const tools = el('div',null,'rpdb-tools');
      tools.append(el('span',compactNumber(r.score)+' points · '+compactNumber(r.comments)+' comments','rpdb-muted'),
        btn(prefs.saved[r.id]?'★':'☆', () => localSaved(r), 'Toggle local bookmark'),
        btn(revealDetail ? 'Hide native post' : 'Native post', e => {
          revealDetail = !revealDetail;
          detailPost.toggleAttribute('data-rpdb-revealed', revealDetail);
          e.currentTarget.textContent = revealDetail ? 'Hide native post' : 'Native post';
        }, 'Show or hide Reddit’s original post'));
      box.append(tools); content.append(box); return;
    }
    const scroll = el('div',null,'rpdb-scroll'), table = el('table');
    const cols = el('colgroup');
    for (const width of ['64%','11%','13%','12%']) {
      const col = el('col'); col.style.width = width; cols.append(col);
    }
    table.append(cols);
    const head = el('thead'), hr = el('tr');
    for (const [label,key] of [['Post','title'],['Score','score'],['Comments','comments'],['Age','date']]) {
      const th = el('th');
      th.append(btn(label+(sortKey===key ? sortDir===1?' ↑':' ↓' : ''), () => {
        sortDir = sortKey===key ? -sortDir : -1; sortKey = key; signature = ''; render();
      }));
      hr.append(th);
    }
    head.append(hr); table.append(head);
    const body = el('tbody');
    for (const r of rows) {
      const tr = el('tr'), title = el('td');
      const a = link(r.title, r.href); a.className = 'rpdb-title'; title.append(a);
      const meta = el('div',null,'rpdb-meta');
      if (r.sub) {
        const sub = el('a','r/'+r.sub); sub.href = '/r/'+encodeURIComponent(r.sub)+'/'; meta.append(sub, document.createTextNode(' · '));
      }
      meta.append(document.createTextNode((r.author || '[deleted]')+(r.type && r.type!=='text' ? ' · '+r.type : '')));
      title.append(meta);
      const tools = el('div',null,'rpdb-tools');
      tools.append(btn(expanded.has(r.id)?'▾ Close':'▸ Read', () => {
        if (expanded.has(r.id)) expanded.delete(r.id); else expanded.add(r.id);
        signature = ''; render();
      }, 'Toggle text preview'), btn(prefs.saved[r.id]?'★':'☆', () => localSaved(r), 'Toggle local bookmark'));
      title.append(tools);
      tr.append(title);
      for (const v of [compactNumber(r.score),compactNumber(r.comments),age(r.date)]) tr.append(el('td',v,'rpdb-num'));
      body.append(tr);
      if (expanded.has(r.id)) {
        const extra = el('tr'), cell = el('td'); cell.colSpan = 4; preview(r,cell); extra.append(cell); body.append(extra);
      }
    }
    table.append(body); scroll.append(table); content.append(scroll);
    const foot = el('div',null,'rpdb-footer');
    foot.append(el('span',rows.length+' shown','rpdb-muted'));
    if (!savedOnly && !query && !(requested && !after)) {
      const more = btn(busy?'Loading…':'Load more', loadMore); more.disabled = busy; foot.append(more);
    }
    if (error) foot.append(el('span',error,'rpdb-muted'));
    content.append(foot);
  }
  async function loadMore() {
    if (busy || savedOnly || query || !feed || !nativeCursor) return;
    if (requested && !after) { error = 'End of results'; signature = ''; render(); return; }
    const cursor = requested ? after : nativeCursor;
    const epoch = requestEpoch;
    const u = new URL(location.href);
    u.pathname = u.pathname.replace(/\/$/, '') + '.json';
    u.searchParams.set('limit','25'); u.searchParams.set('raw_json','1'); u.searchParams.set('after',cursor);
    const request = new AbortController(); controller = request; busy = true; error = ''; signature = ''; render();
    const timeout = setTimeout(() => request.abort(), 20000);
    try {
      const response = await fetch(u, {credentials:'same-origin',signal:request.signal});
      if (!response.ok) throw Error('HTTP '+response.status);
      const data = (await response.json())?.data;
      if (!Array.isArray(data?.children)) throw Error('Unexpected response');
      if (epoch !== requestEpoch) return;
      remoteRows.push(...data.children.map(c => c.data && fromJson(c.data)).filter(Boolean));
      after = data.after && data.after !== cursor ? data.after : null; requested = true;
      if (!after) error = 'End of results';
    } catch (e) {
      if (epoch === requestEpoch) error = 'Could not load more ('+String(e.message || e)+'). Use Original to continue.';
    } finally {
      clearTimeout(timeout);
      if (epoch === requestEpoch) { busy = false; controller = null; signature = ''; render(); }
    }
  }
  function updateLauncher() {
    if (!launcher?.isConnected) {
      launcher = btn('◈ Reddit', openSettings, 'Reddit Pocket settings');
      launcher.id = 'rpdb-launch'; document.body.append(launcher);
    }
    launcher.hidden = !!host?.isConnected;
    launcher.style.display = host?.isConnected ? 'none' : '';
  }
  function openSettings() {
    settings?.remove();
    settings = el('dialog'); settings.id = 'rpdb-settings';
    const head = el('div'); head.style.cssText = 'display:flex;align-items:center;justify-content:space-between';
    head.append(el('strong','Reddit Pocket'),btn('×', () => settings.close(), 'Close settings')); settings.append(head);
    settings.append(btn(prefs.mode === 'database' ? 'Use Original view' : 'Use Database view', () => {
      prefs.mode = prefs.mode === 'database' ? 'original' : 'database'; save(); settings.close(); collect();
    }));
    const controls = new Map();
    for (const [key,label] of [['rails','Hide sidebars'],['extras','Hide ads and extras'],['suggestions','Hide suggested posts']]) {
      const line = el('label'), input = el('input'); input.type = 'checkbox'; input.checked = !!prefs[key];
      input.onchange = () => { prefs[key] = input.checked; save(); collect(); };
      controls.set(key,input); line.append(input,document.createTextNode(label)); settings.append(line);
    }
    for (const [key,label] of [['communities','Hidden communities'],['keywords','Hidden title keywords']]) {
      const line = el('label',label), input = el('textarea'); line.style.display = 'block'; input.value = prefs[key] || '';
      input.placeholder = 'Comma or newline separated'; input.onchange = () => { prefs[key] = input.value; save(); collect(); };
      controls.set(key,input); settings.append(line,input);
    }
    settings.append(btn('Reset settings', () => {
      const saved = prefs.saved; Object.assign(prefs,defaults,{saved}); save(); settings.close(); collect();
    }));
    settings.addEventListener('close', () => settings.remove(), {once:true});
    document.body.append(settings); settings.showModal();
  }
  const observer = new MutationObserver(mutations => {
    if (mutations.some(m => {
      const target = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      if (target?.closest('#rpdb-root,#rpdb-settings,#rpdb-launch')) return false;
      if (target?.closest('shreddit-post-text-body,[slot="text-body"]')) return true;
      return m.type === 'attributes' || [...m.addedNodes,...m.removedNodes].some(n =>
        n.nodeType === 1 && (n.matches?.('shreddit-feed,shreddit-post,article,main') || n.querySelector?.('shreddit-feed,shreddit-post')));
    })) schedule();
  });
  function schedule() {
    if (!scheduled) { scheduled = true; setTimeout(collect,150); }
  }
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,
    attributeFilter:['post-title','score','comment-count','view-context','is-suggested','is-recommended','permalink']});
  window.addEventListener('popstate', schedule);
  setInterval(() => { if (route !== location.pathname + location.search) schedule(); }, 1200);
  document.addEventListener('keydown', e => {
    if (!prefs.mode || prefs.mode !== 'database' || settings?.open || !e.altKey || !e.shiftKey ||
        !['KeyJ','KeyK'].includes(e.code) || e.composedPath().some(n => n?.matches?.('input,textarea,[contenteditable]'))) return;
    const rows = [...document.querySelectorAll('#rpdb-root tbody tr')];
    const pos = rows.map(n => n.getBoundingClientRect().top);
    const y = e.code === 'KeyJ' ? pos.find(y => y > 90) : pos.filter(y => y < 80).at(-1);
    if (y != null) { e.preventDefault(); window.scrollBy({top:y-85,behavior:'smooth'}); }
  });
  collect();
})();
