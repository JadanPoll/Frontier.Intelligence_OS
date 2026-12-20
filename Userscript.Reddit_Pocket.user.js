// ==UserScript==
// @name         Intelligence OS — Reddit Pocket
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.3.1
// @description  Compact Reddit rows, media previews and conversation reading.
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
  if (top !== self || document.getElementById('rp3-version')) return;
  const VERSION = '0.3.1', KEY = 'ios.redditPocket.v2';
  function read() {
    try {
      const x = typeof GM_getValue === 'function' ? GM_getValue(KEY, null) : localStorage.getItem(KEY);
      return typeof x === 'string' ? JSON.parse(x) : x || {};
    } catch { return {}; }
  }
  const old = read(), prefs = { mode:old.mode || 'database', rails:old.rails !== false, leftHidden:old.leftHidden ?? (old.rails !== false),
    suggestions:old.suggestions !== false, communities:old.communities || '', keywords:old.keywords || '',
    saved:old.saved && typeof old.saved === 'object' ? old.saved : {} };
  function save() {
    try {
      const s = JSON.stringify(prefs);
      if (typeof GM_setValue === 'function') GM_setValue(KEY, s); else localStorage.setItem(KEY, s);
    } catch (e) { console.warn('[Reddit Pocket]', e); }
  }
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function button(text, title, fn, cls) {
    const n = el('button', text, cls); n.type = 'button'; n.title = title;
    n.setAttribute('aria-label', title); n.onclick = e => { e.stopPropagation(); fn(e); }; return n;
  }
  function link(text, href) { const n = el('a', text); if (href) n.href = href; return n; }
  function url(s) {
    if (typeof s !== 'string' || !s.trim()) return '';
    if (typeof s !== 'string' || !s.trim()) return '';
    try { const u = new URL(s, location.origin); return /^https?:$/.test(u.protocol) ? u.href : ''; }
    catch { return ''; }
  }
  function permalink(s) {
    try {
      const u = new URL(s, location.origin);
      if (!['reddit.com','www.reddit.com','new.reddit.com'].includes(u.hostname) ||
          !/^\/(?:r\/[^/]+\/)?comments\/[a-z0-9]+/i.test(u.pathname)) return '';
      return location.origin + u.pathname + u.search;
    } catch { return ''; }
  }
  function age(s) {
    const t = typeof s === 'number' ? s * 1000 : Date.parse(s);
    if (!Number.isFinite(t)) return '';
    const m = Math.max(0, Math.floor((Date.now() - t) / 60000));
    return m < 60 ? m+'m' : m < 1440 ? Math.floor(m/60)+'h' : m < 525600 ? Math.floor(m/1440)+'d' : Math.floor(m/525600)+'y';
  }
  const num = n => Number.isFinite(Number(n)) ? new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(Number(n)) : '—';
  const decode = s => String(s || '').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  const uniq = a => [...new Set(a.filter(Boolean))];
  const style = el('style');
  style.textContent = [
    'html.rp3-active.rp3-rails #right-rail-entity-panel-root,html.rp3-active.rp3-rails #right-rail-experience-root,html.rp3-active.rp3-rails #right-sidebar-container,html.rp3-active.rp3-rails pdp-right-rail{display:none!important}',
    'html.rp3-active.rp3-rails .main-container{grid-template-columns:minmax(0,1fr)!important;column-gap:0!important;justify-content:stretch!important}',
    'html.rp3-active.rp3-rails #subgrid-container{width:100%!important;max-width:1440px!important;margin-inline:auto!important;min-width:0!important}',
    'html.rp3-active.rp3-rails #main-content{width:100%!important;max-width:none!important;min-width:0!important}',
    '@media(min-width:768px){html.rp3-active.rp3-left-hidden #left-sidebar-container,html.rp3-active.rp3-left-hidden flex-left-nav-container{display:none!important}}',
    '@media(min-width:768px){html.rp3-active.rp3-left-hidden .grid-container{grid-template-columns:minmax(0,1fr)!important}html.rp3-active.rp3-left-hidden #subgrid-container{grid-column:1!important}}',
    'html.rp3-active shreddit-ad-post,html.rp3-active shreddit-comments-page-ad,html.rp3-active shreddit-sidebar-ad,html.rp3-active shreddit-app-install-banner,html.rp3-active shreddit-app-prompt,html.rp3-active xpromo-banner{display:none!important}',
    'html.rp3-active [data-rp3-source]:not([data-rp3-native]){display:none!important}',
    'html.rp3-active.rp3-comments shreddit-comment-tree,html.rp3-active.rp3-comments shreddit-comment{display:none!important}',
    'html.rp3-active.rp3-comments shreddit-comment-composer,html.rp3-active.rp3-comments shreddit-comment-sort{display:none!important}',
    'html.rp3-active shreddit-comment [slot="avatar"],html.rp3-active shreddit-comment shreddit-avatar{display:none!important}',
    '#rp3-root,#rp3-root *,#rp3-version,#rp3-version *{box-sizing:border-box}',
    '#rp3-root{--fg:#26343b;--muted:#65747d;--line:#d9e0e3;--bg:#fff;--alt:#f5f7f8;--accent:#176e62;font:14px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:var(--fg);background:var(--bg);width:100%;margin:4px 0 12px}',
    '@media(prefers-color-scheme:dark){#rp3-root{--fg:#e1e6e8;--muted:#a6b2ba;--line:#38434a;--bg:#20272d;--alt:#283139;--accent:#87d0b9}}',
    '#rp3-root button,#rp3-root input{font:inherit;color:inherit}',
    '#rp3-root button{border:0;background:none;cursor:pointer;padding:3px 5px;border-radius:4px;touch-action:manipulation}',
    '#rp3-root button:hover,#rp3-root button[aria-pressed=true]{background:var(--alt);color:var(--accent)}',
    '#rp3-root a{color:var(--accent);text-decoration:none}#rp3-root a:hover{text-decoration:underline}',
    '#rp3-root .rp3-bar{display:flex;align-items:center;gap:8px;padding:4px 6px;border-bottom:1px solid var(--line)}',
    '#rp3-root .rp3-bar input{border:0;border-bottom:1px solid var(--line);background:transparent;min-width:70px;width:150px;padding:3px 4px;outline-offset:2px}',
    '#rp3-root table{border-collapse:collapse;width:100%;table-layout:fixed;font:inherit}',
    '#rp3-root th,#rp3-root td{text-align:left;vertical-align:top;border-bottom:1px solid var(--line);padding:5px 7px;overflow-wrap:anywhere}',
    '#rp3-root th{font-size:12px;font-weight:600;color:var(--muted);background:var(--alt)}',
    '#rp3-root .rp3-num{text-align:right;white-space:nowrap}',
    '#rp3-root .rp3-row{display:flex;align-items:flex-start;gap:8px;min-width:0}',
    '#rp3-root .rp3-main{flex:1;min-width:0}#rp3-root .rp3-title{font-weight:600;line-height:1.3}',
    '#rp3-root .rp3-meta,#rp3-root .rp3-muted{color:var(--muted);font-size:12px;font-weight:400}',
    '#rp3-root .rp3-thumb{width:46px;height:40px;flex:none;padding:0;overflow:hidden;border-radius:4px;background:var(--alt)}',
    '#rp3-root .rp3-thumb img{width:100%;height:100%;object-fit:cover;display:block}',
    '#rp3-root .rp3-actions{display:flex;align-items:center;gap:3px;flex:none;color:var(--muted)}',
    '#rp3-root .rp3-preview{padding:7px 8px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}',
    '#rp3-root .rp3-media{display:flex;align-items:center;flex-direction:column;gap:4px;padding:5px}',
    '#rp3-root .rp3-media img,#rp3-root .rp3-media video{display:block;max-width:100%;max-height:60vh;object-fit:contain}',
    '#rp3-root .rp3-gallery-nav{display:flex;gap:10px;align-items:center;color:var(--muted)}',
    '#rp3-root .rp3-detail{padding:7px 8px;border-bottom:1px solid var(--line)}',
    '#rp3-root .rp3-detail h1{font-size:18px;line-height:1.3;margin:2px 0;font-weight:650}',
    '#rp3-root .rp3-comment{display:block!important;height:auto!important;min-height:0!important;padding:3px 7px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}',
    '#rp3-root .rp3-comment .rp3-main{display:block!important;height:auto!important;min-height:0!important;margin:0!important;border-left:1px solid var(--line);padding:0 0 0 5px!important}',
    '#rp3-root .rp3-comment-body{white-space:normal!important;line-height:1.35!important;margin:1px 0 0!important;padding:0!important;height:auto!important;min-height:0!important}#rp3-root .rp3-comment-body.rp3-plain{white-space:pre-wrap!important}',
    '#rp3-root .rp3-comment-meta{font-size:12px;color:var(--muted)}',
    '#rp3-root .rp3-comment-meta button{font-size:12px;padding:0 4px;color:var(--muted)}',
    '#rp3-root .rp3-comment-body p,#rp3-root .rp3-comment-body div{margin:0!important;padding:0!important;min-height:0!important;line-height:inherit!important}#rp3-root .rp3-comment-body p+p{margin-top:4px!important}#rp3-root .rp3-comment-body blockquote{border-left:2px solid var(--line);margin:4px 0;padding-left:7px}#rp3-root .rp3-comment-body pre{overflow:auto;white-space:pre}',
    '#rp3-root sup{font-size:.72em;line-height:0;vertical-align:super;color:var(--muted);margin-left:2px}',
    '#rp3-root .rp3-footer{display:flex;gap:8px;align-items:center;padding:5px 7px;color:var(--muted);font-size:12px}',
    '#rp3-version{position:fixed;right:12px;bottom:calc(64px + env(safe-area-inset-bottom));z-index:2147483600;display:flex;align-items:center;gap:1px;background:#263242;color:white;border-radius:20px;padding:2px;box-shadow:0 2px 8px #0003;font:12px system-ui}',
    '#rp3-version button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:5px 8px;border-radius:16px}#rp3-version button[aria-pressed=false]{opacity:.65}',
    '@media(max-width:560px){#rp3-root td,#rp3-root th{padding:4px 3px}#rp3-root .rp3-row{gap:4px}#rp3-root .rp3-thumb{width:36px;height:34px}#rp3-root .rp3-actions{gap:0}#rp3-root .rp3-meta{font-size:11px}}'
  ].join('\n');
  (document.head || document.documentElement).append(style);
  const root = document.documentElement, sources = new Set(), cache = new Map();
  let host, version, route = '', detail = null, feed = null, rows = [], remote = [], next = null;
  let requested = false, loading = false, message = '', query = '', savedOnly = false, sort = '', dir = -1;
  let expanded = new Set(), indexes = new Map(), collapsed = new Set(), nativePost = false, nativeComments = false;
  let thread = null, threadState = '', domStamp = '', epoch = 0, scheduled = false, signature = '';
  function mark(n) { if (n) { n.setAttribute('data-rp3-source',''); sources.add(n); } }
  function release() { for (const n of sources) { n.removeAttribute('data-rp3-source'); n.removeAttribute('data-rp3-native'); } sources.clear(); }
  function mediaUrl(s) {
    const u = url(decode(s)); return u && !/^data:/i.test(u) ? u : '';
  }
  function domMedia(n) {
    const scope = n.querySelector('[slot="post-media-container"],shreddit-post-media,shreddit-gallery');
    if (!scope) return [];
    const out = [];
    for (const v of scope.querySelectorAll('video')) {
      const src = mediaUrl(v.getAttribute('src') || v.querySelector('source')?.getAttribute('src'));
      if (src) out.push({type:'video',src,poster:mediaUrl(v.getAttribute('poster'))});
    }
    for (const im of scope.querySelectorAll('img')) {
      if (/background-image|opacity-30/.test(im.className || '') || !im.getAttribute('alt')) continue;
      const src = mediaUrl(im.getAttribute('src') || im.getAttribute('data-src'));
      if (src) out.push({type:'image',src});
    }
    const seen = new Set(); return out.filter(m => !seen.has(m.src) && seen.add(m.src));
  }
  function jsonMedia(p) {
    const out = [];
    const gallery = p.gallery_data?.items;
    if (Array.isArray(gallery)) for (const item of gallery) {
      const m = p.media_metadata?.[item.media_id], src = mediaUrl(m?.s?.u || m?.s?.gif);
      if (src) out.push({type:'image',src});
    }
    if (!out.length) {
      const v = p.secure_media?.reddit_video || p.media?.reddit_video || p.preview?.reddit_video_preview;
      const src = mediaUrl(v?.fallback_url);
      if (src) out.push({type:'video',src,poster:mediaUrl(p.preview?.images?.[0]?.source?.url)});
      else {
        const im = mediaUrl(p.preview?.images?.[0]?.source?.url) ||
          (p.post_hint === 'image' ? mediaUrl(p.url_overridden_by_dest || p.url) : '');
        if (im) out.push({type:'image',src:im});
      }
    }
    return out;
  }
  function nativeRow(n) {
    const a = k => n.getAttribute(k) || '', href = permalink(a('permalink'));
    const id = (a('id') || href.match(/\/comments\/([a-z0-9]+)/i)?.[1] || '').replace(/^t3_/,'');
    if (!href || !id) return null;
    const body = n.querySelector('shreddit-post-text-body,[slot="text-body"]');
    const media = domMedia(n);
    const r = {id:'t3_'+id,href,title:a('post-title') || n.querySelector('[slot="title"]')?.textContent?.trim() || id,
      sub:a('subreddit-name').replace(/^r\//i,''),author:a('author'),score:Number(a('score')) || 0,
      comments:Number(a('comment-count')) || 0,date:a('created-timestamp'),type:a('post-type'),
      text:(body?.innerText || body?.textContent || '').trim().slice(0,30000),media};
    const extra = cache.get(r.id); if (extra) return {...r,...extra,media:extra.media.length ? extra.media : media};
    return r;
  }
  function jsonRow(p) {
    const href = permalink(p.permalink); if (!href || !p.name) return null;
    return {id:p.name,href,title:String(p.title || ''),sub:String(p.subreddit || ''),author:String(p.author || ''),
      score:Number(p.score) || 0,comments:Number(p.num_comments) || 0,date:p.created_utc,
      type:p.is_self ? 'text' : 'media',text:String(p.selftext || '').slice(0,30000),media:jsonMedia(p)};
  }
  function allowedRoute() {
    const p = location.pathname;
    return !/\/(?:submit|settings|messages|chat|wiki|about|login|register)(?:\/|$)/i.test(p) &&
      (p === '/' || /^\/(?:r\/|comments\/|search(?:\/|$)|popular(?:\/|$)|all(?:\/|$)|best(?:\/|$)|hot(?:\/|$)|new(?:\/|$)|top(?:\/|$))/i.test(p));
  }
  function filtered(r) {
    const words = s => String(s).toLowerCase().split(/[,\n]+/).map(x => x.trim().replace(/^\/?r\//,'')).filter(Boolean);
    return words(prefs.communities).includes(r.sub.toLowerCase()) || words(prefs.keywords).some(x => r.title.toLowerCase().includes(x));
  }
  function reset() {
    epoch++; remote = []; next = null; requested = false; loading = false; message = ''; query = ''; savedOnly = false;
    sort = ''; dir = -1; expanded.clear(); indexes.clear(); collapsed.clear(); nativePost = false; nativeComments = false;
    thread = null; threadState = ''; domStamp = ''; signature = '';
  }
  function collect() {
    scheduled = false;
    const here = location.pathname + location.search;
    if (here !== route) { reset(); route = here; }
    const active = prefs.mode === 'database' && allowedRoute();
    root.classList.toggle('rp3-active',active); root.classList.toggle('rp3-rails',prefs.rails);
    root.classList.toggle('rp3-left-hidden',prefs.leftHidden);
    root.classList.toggle('rp3-comments',false);
    release(); detail = null; feed = null; rows = [];
    if (!active) { host?.remove(); host = null; updateVersion(); return; }
    if (/\/comments\//i.test(location.pathname)) {
      const id = location.pathname.match(/\/comments\/([a-z0-9]+)/i)?.[1];
      detail = [...document.querySelectorAll('shreddit-post')].find(n => n.id === 't3_'+id) ||
        document.querySelector('shreddit-post[view-context="CommentsPage"]');
      if (detail) {
        const r = nativeRow(detail);
        if (r) { rows = [r]; mark(detail); detail.toggleAttribute('data-rp3-native',nativePost); }
      }
    } else {
      feed = document.querySelector('main shreddit-feed') || document.querySelector('shreddit-feed');
      if (feed) {
        let unparsed = false;
        for (const n of feed.querySelectorAll('shreddit-post')) {
          const r = nativeRow(n); if (!r) { unparsed = true; continue; }
          const article = n.closest('article'); mark(article && feed.contains(article) ? article : n);
          const flag = k => n.hasAttribute(k) && !/^(false|0)$/i.test(n.getAttribute(k) || '');
          if (flag('promoted') || flag('is-promoted') || (prefs.suggestions && (flag('is-suggested') || flag('is-recommended')))) continue;
          rows.push(r);
        }
        if (!unparsed && feed.querySelector('shreddit-post')) mark(feed);
      }
    }
    const anchor = detail || feed;
    if (!anchor || (detail && !rows.length)) { host?.remove(); host = null; updateVersion(); return; }
    if (!host?.isConnected || host.nextElementSibling !== anchor) {
      host?.remove(); host = el('section',null); host.id = 'rp3-root'; anchor.before(host); signature = '';
    }
    if (detail && (threadState === 'failed' || threadState === 'dom')) {
      const comments = domComments();
      const stamp = JSON.stringify(comments);
      if (comments.length && stamp !== domStamp) {
        domStamp = stamp; thread = {comments}; threadState = 'dom'; signature = '';
      }
    }
    if (detail && thread && !nativeComments) {
      const tree = document.querySelector('shreddit-comment-tree') || document.querySelector('shreddit-comment');
      if (tree) root.classList.add('rp3-comments');
    }
    render(); updateVersion();
    if (detail && rows[0] && !threadState) loadThread(rows[0]);
  }
  function updateVersion() {
    if (!version?.isConnected) {
      version = el('div'); version.id = 'rp3-version'; document.body.append(version);
    }
    const left = button('◧',prefs.leftHidden ? 'Show left sidebar' : 'Hide left sidebar',() => {
      prefs.leftHidden = !prefs.leftHidden; save(); collect();
    });
    const right = button('◨',prefs.rails ? 'Show right sidebar' : 'Hide right sidebar',() => {
      prefs.rails = !prefs.rails; save(); collect();
    });
    left.setAttribute('aria-pressed',String(prefs.leftHidden));
    right.setAttribute('aria-pressed',String(prefs.rails));
    version.replaceChildren(
      button('Reddit '+VERSION, prefs.mode === 'database' ? 'Switch to original Reddit' : 'Switch to database view', () => {
        prefs.mode = prefs.mode === 'database' ? 'original' : 'database'; save(); collect();
      }), left, right
    );
  }
  function timeoutSignal() {
    return typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? {signal:AbortSignal.timeout(15000)} : {};
  }
  async function getThread(r) {
    const u = new URL(r.href); u.pathname = u.pathname.replace(/\/$/,'')+'.json';
    u.search = ''; u.searchParams.set('raw_json','1'); u.searchParams.set('limit','100');
    const res = await fetch(u,{credentials:'same-origin',...timeoutSignal()});
    if (!res.ok) throw Error('HTTP '+res.status);
    const data = await res.json();
    const post = data?.[0]?.data?.children?.[0]?.data;
    if (!post) throw Error('Post unavailable');
    const extra = jsonRow(post); if (!extra || extra.id !== r.id) throw Error('Unexpected post');
    cache.set(r.id,extra);
    return {post:extra,comments:Array.isArray(data?.[1]?.data?.children) ? data[1].data.children : null};
  }
  function domComments() {
    const roots = [], byDepth = [];
    for (const n of document.querySelectorAll('shreddit-comment')) {
      const body = [...n.querySelectorAll('[slot="comment"],[slot="comment-body"],[slot="body"],.md')]
        .find(x => x.closest('shreddit-comment') === n);
      const id = n.getAttribute('thingid') || n.id || n.getAttribute('comment-id');
      if (!body || !id) continue;
      const depth = Math.min(100, Math.max(0, Number(n.getAttribute('depth')) || 0));
      const item = {kind:'t1',data:{name:id,author:n.getAttribute('author') || '[deleted]',
        score:Number(n.getAttribute('score')) || 0,
        created_utc:n.getAttribute('created-timestamp') || n.getAttribute('created') || '',
        body:body.textContent || '',body_html:body.innerHTML,replies:{data:{children:[]}}}};
      const parent = depth ? byDepth[depth-1] : null;
      if (parent) parent.data.replies.data.children.push(item); else roots.push(item);
      byDepth[depth] = item; byDepth.length = depth+1;
    }
    return roots;
  }
  async function loadThread(r) {
    const token = epoch; threadState = 'loading';
    try {
      const data = await getThread(r); if (token !== epoch) return;
      if (data.comments) thread = data;
      threadState = 'ready';
    } catch (e) { if (token !== epoch) return; threadState = 'failed'; }
    signature = ''; collect();
  }
  function toggleSaved(r) {
    if (prefs.saved[r.id]) delete prefs.saved[r.id]; else prefs.saved[r.id] = r;
    save(); signature = ''; render();
  }
  function togglePreview(r) {
    if (expanded.has(r.id)) expanded.delete(r.id); else expanded.add(r.id);
    signature = ''; render();
    if (expanded.has(r.id) && !r.media?.length && (!r.text || r.type !== 'text') && !cache.has(r.id)) {
      getThread(r).then(() => { signature = ''; render(); }).catch(() => { cache.set(r.id,{...r,media:[]}); signature = ''; render(); });
    }
  }
  function mediaView(r, parent) {
    const media = r.media || [];
    if (!media.length) return;
    const i = Math.min(indexes.get(r.id) || 0,media.length-1), m = media[i];
    const box = el('div',null,'rp3-media');
    const node = el(m.type === 'video' ? 'video' : 'img');
    node.src = m.src;
    if (m.type === 'video') { node.controls = true; node.preload = 'metadata'; if (m.poster) node.poster = m.poster; }
    else { node.alt = r.title; node.loading = 'lazy'; node.referrerPolicy = 'no-referrer'; }
    box.append(node);
    node.onerror = () => { if (!box.querySelector('a')) box.append(link('Open media',m.src)); };
    if (media.length > 1) {
      const nav = el('div',null,'rp3-gallery-nav');
      const move = d => { indexes.set(r.id,(i+d+media.length)%media.length); signature = ''; render(); };
      nav.append(button('‹','Previous image',() => move(-1)),el('span',(i+1)+' / '+media.length),button('›','Next image',() => move(1)));
      box.append(nav);
    }
    parent.append(box);
  }
  function preview(r, parent) {
    const v = cache.get(r.id) || r;
    if (v.text) parent.append(el('div',v.text,'rp3-preview'));
    mediaView(v,parent);
    if (!v.text && !v.media?.length) {
      const p = el('div',null,'rp3-footer');
      p.append(link('Open thread',r.href)); parent.append(p);
    }
  }
  function listRows() {
    const map = new Map();
    for (const r of savedOnly ? Object.values(prefs.saved) : [...rows,...remote]) if (r?.id && !map.has(r.id)) map.set(r.id,{...r,...(cache.get(r.id) || {})});
    let out = [...map.values()].filter(r => savedOnly || !filtered(r));
    const q = query.trim().toLowerCase();
    if (q) out = out.filter(r => [r.title,r.sub,r.author,r.text].join(' ').toLowerCase().includes(q));
    if (sort) out.sort((a,b) => (typeof a[sort] === 'number' ? a[sort]-b[sort] : String(a[sort]||'').localeCompare(String(b[sort]||'')))*dir);
    return out;
  }
  function rich(parent, html, fallback) {
    if (!html) { parent.classList.add('rp3-plain'); parent.textContent = fallback || ''; return; }
    const doc = new DOMParser().parseFromString(decode(html),'text/html');
    const allowed = new Set(['P','BR','STRONG','B','EM','I','S','DEL','BLOCKQUOTE','UL','OL','LI','PRE','CODE','A','H1','H2','H3','H4','TABLE','THEAD','TBODY','TR','TH','TD','HR','DIV','SPAN']);
    function copy(n) {
      if (n.nodeType === 3) return document.createTextNode(n.parentElement?.closest('pre,code') || /\S/.test(n.nodeValue) ? n.nodeValue : ' ');
      if (n.nodeType !== 1 || ['SCRIPT','STYLE','IFRAME','OBJECT'].includes(n.tagName)) return null;
      const out = el(allowed.has(n.tagName) ? n.tagName.toLowerCase() : 'span');
      if (n.tagName === 'A') {
        const href = url(n.getAttribute('href'));
        if (href) { out.href = href; out.rel = 'noopener noreferrer'; }
      }
      for (const c of n.childNodes) { const q = copy(c); if (q) out.append(q); }
      return out;
    }
    for (const n of doc.body.childNodes) { const q = copy(n); if (q) parent.append(q); }
  }
  function renderComments(parent, children, depth = 0) {
    for (const item of children || []) {
      const c = item?.data; if (!c) continue;
      if (item.kind === 'more') {
        const line = el('div',null,'rp3-footer');
        line.style.paddingLeft = (7 + Math.min(depth,6)*5)+'px';
        line.append(button('+'+(c.count || '')+' replies','Show Reddit’s original comments',() => { nativeComments = true; signature = ''; collect(); }));
        parent.append(line); continue;
      }
      if (item.kind !== 't1') continue;
      const line = el('div',null,'rp3-comment');
      line.style.paddingLeft = (7+Math.min(depth,6)*5)+'px';
      const main = el('div',null,'rp3-main'), meta = el('div',null,'rp3-comment-meta');
      const key = c.name || c.id;
      const folded = collapsed.has(key);
      meta.append(button(folded?'+':'−',folded?'Expand comment':'Collapse comment',() => {
        if (folded) collapsed.delete(key); else collapsed.add(key);
        signature = ''; render();
      }),link('u/'+(c.author || '[deleted]'),c.author && c.author !== '[deleted]' ? '/user/'+encodeURIComponent(c.author)+'/' : ''),
        el('sup',num(c.score)),document.createTextNode(' · '+age(c.created_utc)));
      main.append(meta);
      if (!folded) {
        const body = el('div',null,'rp3-comment-body'); rich(body,c.body_html,String(c.body || '')); main.append(body);
      }
      line.append(main); parent.append(line);
      if (!folded && c.replies?.data?.children) renderComments(parent,c.replies.data.children,depth+1);
    }
  }
  function render() {
    if (!host?.isConnected) return;
    const list = listRows();
    const sig = JSON.stringify([!!detail,list,[...expanded],[...indexes],[...collapsed],sort,dir,query,savedOnly,loading,message,requested,next,threadState,nativePost,nativeComments,Object.keys(prefs.saved)]);
    if (sig === signature) return;
    signature = sig; host.replaceChildren();
    if (detail && rows[0]) {
      const r = cache.get(rows[0].id) || rows[0], box = el('div',null,'rp3-detail');
      const meta = el('div',null,'rp3-meta');
      if (r.sub) meta.append(link('r/'+r.sub,'/r/'+encodeURIComponent(r.sub)+'/'),document.createTextNode(' · '));
      meta.append(document.createTextNode('u/'+(r.author || '[deleted]')+' · '+age(r.date)));
      const heading = el('h1',r.title); heading.append(el('sup',num(r.score)),el('sup',num(r.comments)+' comments')); box.append(meta,heading);
      const actions = el('div',null,'rp3-actions');
      actions.append(
        button(prefs.saved[r.id] ? '★' : '☆','Toggle local bookmark',() => toggleSaved(r)),
        button(nativePost ? '×' : '↗','Show Reddit’s original post',() => { nativePost = !nativePost; signature = ''; collect(); }),
        button(nativeComments ? '▤' : '☰','Toggle Reddit comment controls',() => { nativeComments = !nativeComments; signature = ''; collect(); }));
      if (!nativePost) preview(r,box);
      box.append(actions); host.append(box);
      if (thread && !nativeComments) renderComments(host,thread.comments);
      else if (threadState === 'failed') host.append(el('div','Original comments remain available below.','rp3-footer'));
      return;
    }
    const bar = el('div',null,'rp3-bar'), input = el('input');
    input.type = 'search'; input.placeholder = 'Filter'; input.value = query; input.setAttribute('aria-label','Filter loaded posts');
    input.oninput = () => { query = input.value; renderTable(); };
    bar.append(input);
    const saved = button(savedOnly?'★':'☆','Show local bookmarks',() => { savedOnly = !savedOnly; signature = ''; render(); });
    saved.setAttribute('aria-pressed',String(savedOnly)); bar.append(saved);
    const content = el('div',null,'rp3-content'); host.append(bar,content); renderTable();
  }
  function renderTable() {
    const content = host?.querySelector('.rp3-content'); if (!content) return;
    const list = listRows(); content.replaceChildren();
    const table = el('table'), col = el('colgroup');
    for (const width of ['67%','11%','12%','10%']) { const c = el('col'); c.style.width = width; col.append(c); }
    table.append(col);
    const head = el('thead'), hr = el('tr');
    for (const [label,key] of [['Post','title'],['Score','score'],['Replies','comments'],['Age','date']]) {
      const th = el('th'); if (key !== 'title') th.className = 'rp3-num';
      th.append(button(label+(sort===key ? dir===1?' ↑':' ↓' : ''),'Sort by '+label,() => {
        dir = sort===key ? -dir : -1; sort=key; signature=''; render();
      })); hr.append(th);
    }
    head.append(hr); table.append(head); const body = el('tbody');
    for (const r of list) {
      const tr = el('tr'), td = el('td'), line = el('div',null,'rp3-row'), media = r.media || [];
      if (media.length && media[0].type === 'image') {
        const b = button('','Preview image',() => togglePreview(r),'rp3-thumb'), im = el('img');
        im.src = media[0].src; im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer';
        im.onerror = () => { b.textContent = '▧'; }; b.append(im); line.append(b);
      }
      const main = el('div',null,'rp3-main'), title = link(r.title,r.href); title.className = 'rp3-title';
      const meta = el('div',null,'rp3-meta');
      if (r.sub) meta.append(link('r/'+r.sub,'/r/'+encodeURIComponent(r.sub)+'/'),document.createTextNode(' · '));
      meta.append(document.createTextNode(r.author || '[deleted]'));
      main.append(title,meta); line.append(main);
      const actions = el('div',null,'rp3-actions');
      actions.append(button(expanded.has(r.id)?'▾':'▸','Toggle preview',() => togglePreview(r)),
        button(prefs.saved[r.id]?'★':'☆','Toggle local bookmark',() => toggleSaved(r)));
      line.append(actions); td.append(line); tr.append(td);
      for (const v of [num(r.score),num(r.comments),age(r.date)]) tr.append(el('td',v,'rp3-num'));
      body.append(tr);
      if (expanded.has(r.id)) { const extra = el('tr'), cell = el('td'); cell.colSpan = 4; preview(r,cell); extra.append(cell); body.append(extra); }
    }
    table.append(body); content.append(table);
    const foot = el('div',null,'rp3-footer'); foot.append(el('span',list.length+' posts'));
    if (!savedOnly && !query && !(requested && !next)) foot.append(button(loading?'Loading…':'Load more','Load more posts',loadMore));
    if (message) foot.append(el('span',message)); content.append(foot);
  }
  async function loadMore() {
    if (loading || !feed || !rows.length) return;
    const cursor = requested ? next : rows[rows.length-1].id; if (!cursor) return;
    const token = epoch, u = new URL(location.href);
    u.pathname = u.pathname.replace(/\/$/,'')+'.json';
    u.searchParams.set('limit','25'); u.searchParams.set('raw_json','1'); u.searchParams.set('after',cursor);
    loading = true; message = ''; signature = ''; render();
    try {
      const res = await fetch(u,{credentials:'same-origin',...timeoutSignal()});
      if (!res.ok) throw Error('HTTP '+res.status);
      const data = (await res.json())?.data;
      if (!Array.isArray(data?.children)) throw Error('Unexpected response');
      if (token !== epoch) return;
      remote.push(...data.children.map(c => c.data && jsonRow(c.data)).filter(Boolean));
      next = data.after && data.after !== cursor ? data.after : null; requested = true;
    } catch (e) { if (token === epoch) message = 'Could not load more. Switch to Original to continue.'; }
    finally { if (token === epoch) { loading = false; signature = ''; render(); } }
  }
  function schedule() { if (!scheduled) { scheduled = true; setTimeout(collect,150); } }
  const observer = new MutationObserver(ms => {
    if (ms.some(m => {
      const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      if (t?.closest('#rp3-root,#rp3-version')) return false;
      if (t?.closest('shreddit-post-text-body,[slot="post-media-container"],[slot="text-body"]') ||
          ((threadState === 'failed' || threadState === 'dom') && t?.closest('shreddit-comment'))) return true;
      return m.type === 'attributes' || [...m.addedNodes,...m.removedNodes].some(n =>
        n.nodeType === 1 && (n.matches?.('shreddit-feed,shreddit-post,article,main,shreddit-comment-tree,shreddit-comment') || n.querySelector?.('shreddit-feed,shreddit-post,shreddit-comment-tree,shreddit-comment')));
    })) schedule();
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,
    attributeFilter:['post-title','score','comment-count','view-context','is-suggested','is-recommended','permalink']});
  window.addEventListener('popstate',schedule);
  setInterval(() => { if (route !== location.pathname + location.search) schedule(); },1200);
  collect();
})();

