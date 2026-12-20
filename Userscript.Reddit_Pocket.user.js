// ==UserScript==
// @name         Intelligence OS — Reddit Pocket
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.1
// @description  Compact, adjustable Reddit reading with native interactions preserved.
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
  if (window.top !== window.self || document.getElementById('ios-reddit-pocket')) return;
  const KEY = 'ios.redditPocket.v1';
  const defaults = {
    enabled: true, compact: true, rails: true, ads: true, fold: true,
    width: true, navigation: true, extras: true, recommendations: true, communities: '', keywords: ''
  };
  function read() {
    try {
      const raw = typeof GM_getValue === 'function' ? GM_getValue(KEY, null) : localStorage.getItem(KEY);
      const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return { ...defaults, ...(data && typeof data === 'object' ? data : {}) };
    } catch { return { ...defaults }; }
  }
  let prefs = read();
  function save() {
    try {
      const raw = JSON.stringify(prefs);
      if (typeof GM_setValue === 'function') GM_setValue(KEY, raw);
      else localStorage.setItem(KEY, raw);
    } catch (e) { console.warn('[Reddit Pocket] Settings could not be saved', e); }
  }
  const root = document.documentElement;
  const style = document.createElement('style');
  style.textContent = `
html.rp-on.rp-ads shreddit-ad-post,
html.rp-on.rp-ads shreddit-comments-page-ad,
html.rp-on.rp-ads shreddit-sidebar-ad,
html.rp-on.rp-ads shreddit-post[promoted]:not([promoted="false"]):not([data-rp-detail]),
html.rp-on.rp-ads shreddit-post[is-promoted]:not([is-promoted="false"]):not([data-rp-detail]) { display:none!important }
html.rp-on.rp-reading.rp-rails #right-rail-experience-root,
html.rp-on.rp-reading.rp-rails pdp-right-rail,
html.rp-on.rp-reading.rp-rails shreddit-sidebar-ad { display:none!important }
@media (min-width: 768px) {
  html.rp-on.rp-reading.rp-navigation #left-sidebar-container,
  html.rp-on.rp-reading.rp-navigation flex-left-nav-container,
  html.rp-on.rp-reading.rp-navigation reddit-skip-to-sidebar { display:none!important }
}
html.rp-on.rp-reading.rp-extras games-section-badge-wrapper,
html.rp-on.rp-reading.rp-extras advertise-button,
html.rp-on.rp-reading.rp-extras reddit-chat-header-button,
html.rp-on.rp-reading.rp-extras award-button,
html.rp-on.rp-reading.rp-extras shreddit-post-awards,
html.rp-on.rp-reading.rp-extras shreddit-comment-awards,
html.rp-on.rp-reading.rp-extras shreddit-app-install-banner,
html.rp-on.rp-reading.rp-extras shreddit-app-prompt,
html.rp-on.rp-reading.rp-extras xpromo-banner,
html.rp-on.rp-reading.rp-extras xpromo-bottom-banner,
html.rp-on.rp-reading.rp-extras [data-testid="app-install-banner"],
html.rp-on.rp-reading.rp-extras [data-testid="get-the-app"],
html.rp-on.rp-reading.rp-extras [data-testid="advertise-button"] { display:none!important }
html.rp-on.rp-reading.rp-recommendations [data-rp-recommended] { display:none!important }
html.rp-on.rp-compact shreddit-post:not([view-context="CommentsPage"]) {
  margin-block:3px!important; padding-block:5px!important;
  border-radius:6px!important; box-shadow:none!important;
}
html.rp-on.rp-compact shreddit-post:not([view-context="CommentsPage"]) [slot="title"] {
  line-height:1.25!important
}
html.rp-on.rp-width #main-content { max-width:1100px!important; min-width:0!important }
html.rp-on [data-rp-filtered] { display:none!important }
html.rp-on.rp-fold [data-rp-media="closed"] { display:none!important }
.rp-media-toggle { display:none!important }
html.rp-on.rp-fold .rp-media-toggle {
  display:inline-flex!important; align-items:center; gap:4px; cursor:pointer;
  border:1px solid #89939c66; border-radius:12px; padding:3px 9px;
  margin:3px 0; background:transparent; color:inherit; font:12px system-ui;
}
`;
  (document.head || root).append(style);
  const words = s => String(s || '').split(/[,\n]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
  const community = s => String(s || '').trim().toLowerCase().replace(/^\/?r\//, '');
  let blocked = new Set(), keywords = [], scheduled = false, observer, host, panel, launch, count;
  function isDetail(post) {
    return /^commentspage$/i.test(post.getAttribute('view-context') || '') ||
      (/\/comments\//i.test(location.pathname) &&
       (post.getAttribute('permalink') || '').split('/')[4] === location.pathname.split('/')[4]);
  }
  function foldMedia(post) {
    if (isDetail(post)) return;
    const targets = post.querySelectorAll('[slot="post-media"],[slot="media"],shreddit-post-media');
    for (const media of targets) {
      if (media.parentElement?.closest('[slot="post-media"],[slot="media"],shreddit-post-media')) continue;
      let button = media.previousElementSibling;
      if (!button?.classList.contains('rp-media-toggle')) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'rp-media-toggle';
        if (media.slot) button.slot = media.slot;
        media.before(button);
        media.dataset.rpMedia = 'closed';
        button.textContent = '▸ Media';
        button.setAttribute('aria-expanded', 'false');
        button.addEventListener('click', e => {
          e.preventDefault(); e.stopPropagation();
          const open = media.dataset.rpMedia !== 'open';
          media.dataset.rpMedia = open ? 'open' : 'closed';
          button.textContent = open ? '▾ Media' : '▸ Media';
          button.setAttribute('aria-expanded', String(open));
          if (!open) media.querySelectorAll('video').forEach(v => v.pause());
        });
      }
      if (prefs.enabled && prefs.fold && media.dataset.rpMedia === 'closed')
        media.querySelectorAll('video').forEach(v => v.pause());
    }
  }
  function readingPage() {
    const path = location.pathname;
    return !/\/(?:submit|settings|messages|chat|wiki|about|login|register)(?:\/|$)/i.test(path) &&
      /^\/(?:$|r\/|comments\/|search(?:\/|$)|popular(?:\/|$)|all(?:\/|$)|best(?:\/|$)|hot(?:\/|$)|new(?:\/|$)|top(?:\/|$))/i.test(path);
  }
  function marked(post, name) {
    return post.hasAttribute(name) && !/^(?:false|0)$/i.test(post.getAttribute(name) || '');
  }
  function scan() {
    scheduled = false;
    const reading = readingPage();
    root.classList.toggle('rp-reading', reading);
    let hidden = 0, recommended = 0;
    for (const post of document.querySelectorAll('shreddit-post')) {
      const title = (post.getAttribute('post-title') || '').toLowerCase();
      const sub = community(post.getAttribute('subreddit-name') || post.getAttribute('subreddit-prefixed-name'));
      const detail = isDetail(post);
      post.toggleAttribute('data-rp-detail', detail);
      const suggested = reading && !detail && ['is-suggested','is-recommended','suggested','recommended'].some(name => marked(post, name));
      post.toggleAttribute('data-rp-recommended', suggested);
      if (prefs.enabled && prefs.recommendations && suggested) recommended++;
      const match = prefs.enabled && !detail &&
        (blocked.has(sub) || keywords.some(k => title.includes(k)));
      if (match) { post.setAttribute('data-rp-filtered', ''); hidden++; }
      else post.removeAttribute('data-rp-filtered');
      if (prefs.enabled && prefs.fold) foldMedia(post);
    }
    if (count) count.textContent = hidden + ' filtered · ' + recommended + ' recommendations on this page';
  }
  function schedule() {
    if (!scheduled) { scheduled = true; setTimeout(scan, 180); }
  }
  function apply() {
    root.classList.toggle('rp-on', !!prefs.enabled);
    for (const key of ['compact','rails','ads','fold','width','navigation','extras','recommendations'])
      root.classList.toggle('rp-' + key, !!prefs[key]);
    blocked = new Set(words(prefs.communities).map(community));
    keywords = words(prefs.keywords);
    scan();
  }
  function mount() {
    if (document.getElementById('ios-reddit-pocket')) return;
    host = document.createElement('div');
    host.id = 'ios-reddit-pocket';
    host.style.cssText = 'all:initial;position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483647';
    const shadow = host.attachShadow({mode:'open'});
    const css = document.createElement('style');
    css.textContent = `
      :host {font:14px system-ui;color:#20252c}
      * {box-sizing:border-box}
      button {font:inherit;cursor:pointer;border:1px solid #a7adb5;border-radius:12px;padding:7px 12px;background:#fff;color:#20252c}
      #launch {background:#263242;color:#fff;border:0;box-shadow:0 2px 10px #0003}
      dialog {position:fixed;inset:0;margin:auto;width:min(360px,calc(100vw - 24px));max-height:85dvh;overflow:auto;
        padding:16px;border:1px solid #a7adb5;border-radius:16px;background:#fff;color:#20252c;box-shadow:0 8px 35px #0004}
      dialog::backdrop {background:#0003}
      h2 {font-size:17px;margin:0;flex:1}
      header, .row {display:flex;align-items:center;gap:8px}
      label {display:flex;align-items:center;gap:8px;margin:10px 0}
      input[type=checkbox] {width:19px;height:19px;accent-color:#526b95}
      textarea {width:100%;min-height:48px;resize:vertical;border:1px solid #a7adb5;border-radius:8px;padding:7px;font:inherit}
      small {color:#626b76} .row {flex-wrap:wrap;margin-top:10px}
    `;
    shadow.append(css);
    launch = document.createElement('button'); launch.id = 'launch'; launch.textContent = '◈ Reddit';
    launch.title = 'Reddit Pocket settings'; launch.setAttribute('aria-label', launch.title);
    panel = document.createElement('dialog');
    const header = document.createElement('header'), title = document.createElement('h2'), close = document.createElement('button');
    title.textContent = 'Reddit Pocket'; close.textContent = '×'; close.setAttribute('aria-label','Close settings');
    close.onclick = () => panel.close(); header.append(title, close); panel.append(header);
    const checks = [
      ['enabled','Pocket enabled'], ['compact','Compact posts'], ['rails','Hide side panels'],
      ['ads','Hide promoted posts'], ['recommendations','Hide suggested posts'],
      ['navigation','Hide desktop navigation sidebar'], ['extras','Hide awards, app prompts and header extras'],
      ['fold','Fold feed media'], ['width','Limit reading width']
    ];
    const inputs = new Map();
    for (const [key, label] of checks) {
      const line = document.createElement('label'), check = document.createElement('input');
      check.type = 'checkbox'; check.checked = !!prefs[key]; inputs.set(key, check);
      check.onchange = () => { prefs[key] = check.checked; save(); apply(); };
      line.append(check, document.createTextNode(label)); panel.append(line);
    }
    for (const [key, label] of [['communities','Hidden communities'],['keywords','Hidden title keywords']]) {
      const line = document.createElement('div'), caption = document.createElement('p'), box = document.createElement('textarea');
      caption.textContent = label; caption.style.margin = '8px 0 3px'; box.value = prefs[key] || '';
      box.placeholder = 'Comma or newline separated'; box.setAttribute('aria-label',label);
      box.onchange = () => { prefs[key] = box.value; save(); apply(); };
      inputs.set(key, box); line.append(caption, box); panel.append(line);
    }
    count = document.createElement('small'); panel.append(count);
    const row = document.createElement('div'); row.className = 'row';
    const sub = location.pathname.match(/^\/r\/([^/]+)/i)?.[1];
    if (sub) {
      const block = document.createElement('button'); block.textContent = 'Hide r/' + sub;
      block.onclick = () => {
        const set = new Set(words(prefs.communities).map(community)); set.add(community(sub));
        prefs.communities = [...set].join(', '); inputs.get('communities').value = prefs.communities; save(); apply();
      };
      row.append(block);
    }
    const reset = document.createElement('button'); reset.textContent = 'Reset';
    reset.onclick = () => {
      prefs = { ...defaults }; save();
      for (const [key, input] of inputs) {
        if (input.type === 'checkbox') input.checked = !!prefs[key]; else input.value = prefs[key];
      }
      apply();
    };
    row.append(reset); panel.append(row);
    launch.onclick = () => { if (!panel.open) panel.showModal(); };
    shadow.append(launch, panel); document.body.append(host); scan();
  }
  apply();
  function ready() {
    mount();
    observer = new MutationObserver(changes => {
      if (changes.some(m => m.type === 'attributes' || [...m.addedNodes].some(n =>
        n.nodeType === 1 && (n.matches?.('shreddit-post,[slot="post-media"],[slot="media"],shreddit-post-media') ||
          n.querySelector?.('shreddit-post'))))) schedule();
    });
    observer.observe(document.body, {subtree:true,childList:true,attributes:true,
      attributeFilter:['post-title','subreddit-name','subreddit-prefixed-name','view-context','is-suggested','is-recommended','suggested','recommended']});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once:true});
  else ready();
  document.addEventListener('keydown', e => {
    if (!prefs.enabled || panel?.open || !e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey ||
        !['KeyJ','KeyK'].includes(e.code) ||
        e.composedPath().some(n => n?.matches?.('input,textarea,select,[contenteditable]'))) return;
    const detail = /\/comments\//i.test(location.pathname);
    const items = [...document.querySelectorAll(detail ? 'shreddit-comment' : 'shreddit-post')]
      .filter(n => n.getClientRects().length && !n.hasAttribute('data-rp-filtered') &&
        (!detail || n.getAttribute('depth') === '0'));
    const y = 90, positions = items.map(n => [n, n.getBoundingClientRect().top]);
    const next = e.code === 'KeyJ' ? positions.find(([,top]) => top > y + 8) :
      positions.filter(([,top]) => top < y - 8).at(-1);
    if (next) { e.preventDefault(); window.scrollBy({top:next[1]-y,behavior:'smooth'}); }
  });
})();
