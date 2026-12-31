// ==UserScript==
// @name         Frontier OS — Unified Dock
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.0
// @description  One clean draggable dock that auto-detects matching Frontier Intelligence OS userscripts from their @match headers and lazy-loads them on demand.
// @match        *://*/*
// @run-at       document-idle
// @noframes
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Frontier_OS.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Frontier_OS.user.js
// @grant        none
// ==/UserScript==
(() => {
  'use strict';
  if (window.__frontierOS) return;

  const VERSION = '0.1.0';
  const STATE_KEY = 'frontier-os-state-v1';
  const CACHE_PREFIX = 'frontier-os-cache-v1:';
  const MANIFEST = [
  {
    "id": "AI_Pill_Console",
    "shortName": "AI Pill Console",
    "file": "Userscript.AI_Pill_Console.user.js",
    "name": "AI Pill OS - Console journal",
    "version": "0.1.2",
    "description": "",
    "matches": [
      "https://*/*",
      "http://*/*"
    ],
    "excludes": [],
    "noframes": true,
    "scope": "global",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.AI_Pill_Console.user.js"
  },
  {
    "id": "AI_Pill",
    "shortName": "AI Pill",
    "file": "Userscript.AI_Pill.user.js",
    "name": "AI Pill OS - DevTools and Ask",
    "version": "0.4.36",
    "description": "LLM-directed investigation: run bounded JSON plans, collect evidence and export outcomes.",
    "matches": [
      "https://*/*",
      "http://*/*"
    ],
    "excludes": [],
    "noframes": true,
    "scope": "global",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.AI_Pill.user.js"
  },
  {
    "id": "Devpost",
    "shortName": "Devpost",
    "file": "Userscript.Devpost.user.js",
    "name": "Devpost — Database View",
    "version": "0.3.2",
    "description": "Dense, text-first Devpost discovery, event, participant, profile and project records.",
    "matches": [
      "https://devpost.com/*",
      "https://*.devpost.com/*"
    ],
    "excludes": [],
    "noframes": false,
    "scope": "site",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Devpost.user.js"
  },
  {
    "id": "GitHub_Pocket",
    "shortName": "GitHub Pocket",
    "file": "Userscript.GitHub_Pocket.user.js",
    "name": "GitHub Pocket - Repository Atlas",
    "version": "0.4.70",
    "description": "Fast public repository viewer, static navigation, bookmarks, notes and revision-pinned context copying.",
    "matches": [
      "https://github.com/*"
    ],
    "excludes": [],
    "noframes": true,
    "scope": "site",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.GitHub_Pocket.user.js"
  },
  {
    "id": "Keyboard_Mouse",
    "shortName": "Keyboard Mouse",
    "file": "Userscript.Keyboard_Mouse.user.js",
    "name": "Keyboard Mouse — iPad Safari",
    "version": "0.3.1",
    "description": "Caps Lock spatial pointer with tuned free-glide, Shift precision clutch, butter-smooth RAF scroll, live target highlight, drag, iframe relay, and 1-9 bindings.",
    "matches": [
      "*://*/*"
    ],
    "excludes": [],
    "noframes": false,
    "scope": "global",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Keyboard_Mouse.user.js"
  },
  {
    "id": "Neural_Coactivation",
    "shortName": "Neural Coactivation",
    "file": "Userscript.Neural_Coactivation.user.js",
    "name": "FKEN Neural Coactivation",
    "version": "0.1.51",
    "description": "Contextual, ambient and exploratory knowledge activation.",
    "matches": [
      "https://*/*"
    ],
    "excludes": [],
    "noframes": true,
    "scope": "global",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Neural_Coactivation.user.js"
  },
  {
    "id": "Patent_Pocket",
    "shortName": "Patent Pocket",
    "file": "Userscript.Patent_Pocket.user.js",
    "name": "Intelligence OS — Patent Pocket",
    "version": "0.1.16",
    "description": "Search, read, annotate, compare and explore Google Patents without losing your place.",
    "matches": [
      "https://patents.google.com/*"
    ],
    "excludes": [],
    "noframes": false,
    "scope": "site",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Patent_Pocket.user.js"
  },
  {
    "id": "Pocket",
    "shortName": "Pocket",
    "file": "Userscript.Pocket.user.js",
    "name": "AI Pill OS - Pocket",
    "version": "0.7.75",
    "description": "Universal Safari pill: collect evidence, keep discoveries, and hand a question to a chosen chat.",
    "matches": [
      "https://*/*",
      "http://*/*"
    ],
    "excludes": [],
    "noframes": true,
    "scope": "global",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Pocket.user.js"
  },
  {
    "id": "Reddit_Pocket",
    "shortName": "Reddit Pocket",
    "file": "Userscript.Reddit_Pocket.user.js",
    "name": "Intelligence OS — Reddit Pocket",
    "version": "0.3.1",
    "description": "Compact Reddit rows, media previews and conversation reading.",
    "matches": [
      "https://www.reddit.com/*",
      "https://reddit.com/*",
      "https://new.reddit.com/*"
    ],
    "excludes": [],
    "noframes": false,
    "scope": "site",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Reddit_Pocket.user.js"
  },
  {
    "id": "YouTube_Multiview",
    "shortName": "YouTube Multiview",
    "file": "Userscript.YouTube_Multiview.user.js",
    "name": "AI Pill OS - YouTube Multiview",
    "version": "0.2.52",
    "description": "Independent YouTube streams in a movable canvas.",
    "matches": [
      "https://www.youtube.com/*",
      "https://m.youtube.com/*",
      "https://example.com/*"
    ],
    "excludes": [],
    "noframes": false,
    "scope": "site",
    "rawUrl": "https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.YouTube_Multiview.user.js"
  }
];

  const listeners = new Map();
  const loaded = new Set();
  const loading = new Set();
  const errors = new Map();

  let state = loadState();
  let open = false;
  let host, shadow, dock, pill, panel, listEl, statusEl;
  let dragging = false;
  let dragMoved = false;
  let dragStartX = 0, dragStartY = 0, pillStartX = 0, pillStartY = 0;

  /* ---------------- Persistence ---------------- */

  function defaultState() {
    return {
      pillX: null,
      pillY: null,
      autoByHost: {},   // { [hostname]: { [widgetId]: true } }
      autoGlobal: {}    // { [widgetId]: true }
    };
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        return {
          pillX: typeof raw.pillX === 'number' ? raw.pillX : null,
          pillY: typeof raw.pillY === 'number' ? raw.pillY : null,
          autoByHost: raw.autoByHost && typeof raw.autoByHost === 'object' ? raw.autoByHost : {},
          autoGlobal: raw.autoGlobal && typeof raw.autoGlobal === 'object' ? raw.autoGlobal : {}
        };
      }
    } catch (_) {}
    return defaultState();
  }

  function saveState() {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  /* ---------------- @match Routing ---------------- */

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function matchPatternToRegex(pattern) {
    if (pattern === '<all_urls>') return /^https?:\/\/.*/i;
    const m = /^(\*|https?):\/\/([^/]+)(\/.*)$/i.exec(pattern);
    if (!m) return null;
    const scheme = m[1] === '*' ? 'https?' : escapeRegex(m[1]);
    let hostPat = m[2];
    if (hostPat === '*') {
      hostPat = '[^/]+';
    } else if (hostPat.startsWith('*.')) {
      hostPat = '(?:[^/]+\\.)?' + escapeRegex(hostPat.slice(2));
    } else {
      hostPat = escapeRegex(hostPat);
    }
    const pathPat = escapeRegex(m[3]).replace(/\\\*/g, '.*');
    return new RegExp(`^${scheme}:\\/\\/${hostPat}${pathPat}$`, 'i');
  }

  function matchesUrl(widget, url) {
    if (widget.excludes?.some(ex => {
      const rx = matchPatternToRegex(ex);
      return rx ? rx.test(url) : false;
    })) {
      return false;
    }
    return widget.matches.some(pat => {
      const rx = matchPatternToRegex(pat);
      return rx ? rx.test(url) : false;
    });
  }

  function isWidgetAuto(widget) {
    const h = location.hostname || 'local';
    if (widget.scope === 'global') return Boolean(state.autoGlobal[widget.id]);
    return Boolean(state.autoByHost[h]?.[widget.id]);
  }

  function setWidgetAuto(widget, on) {
    const h = location.hostname || 'local';
    if (widget.scope === 'global') {
      if (on) state.autoGlobal[widget.id] = true;
      else delete state.autoGlobal[widget.id];
    } else {
      if (!state.autoByHost[h]) state.autoByHost[h] = {};
      if (on) state.autoByHost[h][widget.id] = true;
      else delete state.autoByHost[h][widget.id];
    }
    saveState();
    render();
    emit('auto-changed', { id: widget.id, auto: on });
  }

  function getBuckets() {
    const url = location.href;
    const here = [];
    const global = [];
    for (const w of MANIFEST) {
      if (!matchesUrl(w, url)) continue;
      if (w.scope === 'site') here.push(w);
      else global.push(w);
    }
    return { here, global };
  }

  /* ---------------- Lazy Loader & Cache ---------------- */

  function cacheKey(widget) {
    return `${CACHE_PREFIX}${widget.id}@${widget.version}`;
  }

  function readCache(widget) {
    try { return localStorage.getItem(cacheKey(widget)); } catch (_) { return null; }
  }

  function writeCache(widget, code) {
    try {
      // Remove older cached versions of the same widget first to save quota.
      const prefix = `${CACHE_PREFIX}${widget.id}@`;
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix) && k !== cacheKey(widget)) {
          localStorage.removeItem(k);
        }
      }
      localStorage.setItem(cacheKey(widget), code);
    } catch (_) {}
  }

  function executeScript(widget, code) {
    // Strip userscript metadata banner before injecting.
    const body = code.replace(/^[\s\S]*?\/\/\s*==\/UserScript==\s*/, '');
    try {
      const fn = new Function(body);
      fn();
      return true;
    } catch (err) {
      // Fallback: classic inline <script> tag if needed.
      try {
        const s = document.createElement('script');
        s.textContent = body;
        (document.head || document.documentElement).appendChild(s);
        s.remove();
        return true;
      } catch (_) {
        throw err;
      }
    }
  }

  async function loadWidget(id, { forceRefresh = false } = {}) {
    const widget = MANIFEST.find(w => w.id === id);
    if (!widget) return false;
    if (loaded.has(id) && !forceRefresh) return true;
    if (loading.has(id)) return false;

    loading.add(id);
    errors.delete(id);
    render();
    setStatus(`Loading ${widget.shortName}…`);

    try {
      let code = forceRefresh ? null : readCache(widget);
      if (!code) {
        const res = await fetch(widget.rawUrl + (forceRefresh ? '?t=' + Date.now() : ''), {
          cache: forceRefresh ? 'no-store' : 'default'
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        code = await res.text();
        writeCache(widget, code);
      }
      executeScript(widget, code);
      loaded.add(id);
      setStatus(`Active: ${widget.shortName} v${widget.version}`);
      emit('widget-loaded', { id, version: widget.version });
      return true;
    } catch (err) {
      const msg = err?.message || 'load failed';
      errors.set(id, msg);
      setStatus(`${widget.shortName}: ${msg}`);
      return false;
    } finally {
      loading.delete(id);
      render();
    }
  }

  /* ---------------- Event Bus ---------------- */

  function on(event, cb) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(cb);
    return () => listeners.get(event)?.delete(cb);
  }

  function emit(event, payload) {
    const set = listeners.get(event);
    if (!set) return;
    for (const cb of set) {
      try { cb(payload); } catch (_) {}
    }
  }

  /* ---------------- UI ---------------- */

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg;
  }

  function positionDock() {
    if (!dock) return;
    const pad = 10;
    const maxX = Math.max(pad, innerWidth - 96);
    const maxY = Math.max(pad, innerHeight - 44);
    if (state.pillX === null || state.pillY === null) {
      dock.style.right = '14px';
      dock.style.bottom = 'calc(env(safe-area-inset-bottom) + 16px)';
      dock.style.left = 'auto';
      dock.style.top = 'auto';
    } else {
      const px = Math.max(pad, Math.min(maxX, state.pillX));
      const py = Math.max(pad, Math.min(maxY, state.pillY));
      dock.style.left = px + 'px';
      dock.style.top = py + 'px';
      dock.style.right = 'auto';
      dock.style.bottom = 'auto';
    }
  }

  function ensureUI() {
    if (host?.isConnected || !document.documentElement) return;
    host = document.createElement('div');
    host.id = 'frontier-os-dock';
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483646;pointer-events:none;';
    shadow = host.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = `
      :host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif}
      #dock{position:fixed;pointer-events:auto;display:flex;flex-direction:column;align-items:flex-end;gap:8px;touch-action:none}
      #pill{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:999px;
        background:rgba(17,24,39,.88);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
        color:#f8fafc;border:1px solid rgba(255,255,255,.16);
        box-shadow:0 4px 16px rgba(0,0,0,.38);font:700 12px/1 -apple-system,BlinkMacSystemFont,sans-serif;
        cursor:grab;user-select:none;-webkit-user-select:none}
      #pill:active{cursor:grabbing;transform:scale(.97)}
      #pill .dot{width:7px;height:7px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981}
      #pill .count{padding:2px 6px;border-radius:999px;background:#0ea5e9;color:#fff;font:800 10px/1.2 -apple-system,sans-serif}
      #panel{display:none;width:min(88vw,310px);max-height:min(68vh,460px);overflow:hidden;
        flex-direction:column;border-radius:14px;background:rgba(15,23,42,.94);
        backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);
        color:#f1f5f9;border:1px solid rgba(255,255,255,.14);
        box-shadow:0 12px 34px rgba(0,0,0,.5)}
      #panel.open{display:flex}
      #head{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;
        border-bottom:1px solid rgba(255,255,255,.1);font:700 12px/1.2 -apple-system,sans-serif}
      #head small{font-weight:500;color:#94a3b8}
      #list{overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:6px;-webkit-overflow-scrolling:touch}
      .section{font:700 10px/1 -apple-system,sans-serif;text-transform:uppercase;letter-spacing:.08em;
        color:#94a3b8;padding:6px 4px 2px}
      .row{display:flex;align-items:center;gap:6px;padding:7px 8px;border-radius:10px;
        background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07)}
      .row.loaded{border-color:rgba(16,185,129,.45);background:rgba(16,185,129,.10)}
      .meta{flex:1;min-width:0}
      .name{font:600 12px/1.25 -apple-system,sans-serif;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .sub{font:400 10px/1.25 -apple-system,sans-serif;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
      .err{color:#fca5a5}
      .btn{appearance:none;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);
        color:#f8fafc;border-radius:7px;padding:5px 8px;font:700 11px/1 -apple-system,sans-serif;
        cursor:pointer;white-space:nowrap}
      .btn:hover{background:rgba(255,255,255,.16)}
      .btn.primary{background:#0ea5e9;border-color:#0ea5e9;color:#fff}
      .btn.on{background:#10b981;border-color:#10b981;color:#052e16}
      .btn.auto.active{background:#facc15;border-color:#facc15;color:#111827}
      #foot{padding:7px 12px;border-top:1px solid rgba(255,255,255,.1);font:500 10px/1.3 -apple-system,sans-serif;
        color:#cbd5e1;min-height:14px;overflow-wrap:anywhere}
      #close{background:none;border:none;color:#94a3b8;font:700 14px/1 -apple-system,sans-serif;cursor:pointer;padding:2px 6px}
    `;

    dock = document.createElement('div');
    dock.id = 'dock';

    panel = document.createElement('div');
    panel.id = 'panel';

    const head = document.createElement('div');
    head.id = 'head';
    const titleWrap = document.createElement('div');
    titleWrap.innerHTML = '';
    const titleText = document.createElement('span');
    titleText.textContent = 'Frontier OS ';
    const hostSub = document.createElement('small');
    hostSub.textContent = (location.hostname || 'local') + ' · v' + VERSION;
    titleWrap.append(titleText, hostSub);

    const closeBtn = document.createElement('button');
    closeBtn.id = 'close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => { open = false; render(); });
    head.append(titleWrap, closeBtn);

    listEl = document.createElement('div');
    listEl.id = 'list';

    statusEl = document.createElement('div');
    statusEl.id = 'foot';
    statusEl.textContent = 'Auto-detects widgets from @match headers';

    panel.append(head, listEl, statusEl);

    pill = document.createElement('div');
    pill.id = 'pill';
    bindPillDrag(pill);

    dock.append(panel, pill);
    shadow.append(style, dock);
    document.documentElement.appendChild(host);
    positionDock();
    render();
  }

  function bindPillDrag(el) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      const r = dock.getBoundingClientRect();
      pillStartX = r.left;
      pillStartY = r.top;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });

    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 5) dragMoved = true;
      if (dragMoved) {
        state.pillX = pillStartX + dx;
        state.pillY = pillStartY + dy;
        positionDock();
      }
    });

    const end = () => {
      if (!dragging) return;
      dragging = false;
      if (dragMoved) {
        saveState();
      } else {
        open = !open;
        render();
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  function buildRow(w) {
    const isLoaded = loaded.has(w.id);
    const isLoading = loading.has(w.id);
    const err = errors.get(w.id);
    const isAuto = isWidgetAuto(w);

    const row = document.createElement('div');
    row.className = 'row' + (isLoaded ? ' loaded' : '');

    const meta = document.createElement('div');
    meta.className = 'meta';
    const nm = document.createElement('div');
    nm.className = 'name';
    nm.textContent = w.shortName;
    const sub = document.createElement('div');
    sub.className = 'sub' + (err ? ' err' : '');
    sub.textContent = err ? `Error: ${err}` : `v${w.version}${isLoaded ? ' · loaded' : ''}`;
    meta.append(nm, sub);

    const autoBtn = document.createElement('button');
    autoBtn.className = 'btn auto' + (isAuto ? ' active' : '');
    autoBtn.title = w.scope === 'global' ? 'Auto-load on all sites' : `Auto-load on ${location.hostname}`;
    autoBtn.textContent = '★';
    autoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setWidgetAuto(w, !isAuto);
    });

    const loadBtn = document.createElement('button');
    loadBtn.className = 'btn ' + (isLoaded ? 'on' : 'primary');
    loadBtn.textContent = isLoading ? '…' : (isLoaded ? '↻' : 'Load');
    loadBtn.title = isLoaded ? 'Re-fetch and reload latest version' : 'Load widget on this page';
    loadBtn.disabled = isLoading;
    loadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadWidget(w.id, { forceRefresh: isLoaded });
    });

    row.append(meta, autoBtn, loadBtn);
    return row;
  }

  function render() {
    if (!host?.isConnected) ensureUI();
    if (!pill || !panel || !listEl) return;

    const { here, global } = getBuckets();

    pill.textContent = '';
    const dot = document.createElement('span');
    dot.className = 'dot';
    pill.append(dot, document.createTextNode('OS'));
    if (here.length > 0) {
      const count = document.createElement('span');
      count.className = 'count';
      count.textContent = String(here.length);
      pill.append(count);
    }

    panel.className = open ? 'open' : '';
    if (!open) return;

    listEl.textContent = '';
    if (here.length > 0) {
      const h = document.createElement('div');
      h.className = 'section';
      h.textContent = 'This Page';
      listEl.append(h);
      for (const w of here) listEl.append(buildRow(w));
    }
    if (global.length > 0) {
      const g = document.createElement('div');
      g.className = 'section';
      g.textContent = 'Always Available';
      listEl.append(g);
      for (const w of global) listEl.append(buildRow(w));
    }
    if (!here.length && !global.length) {
      const empty = document.createElement('div');
      empty.className = 'section';
      empty.textContent = 'No matching widgets for this URL.';
      listEl.append(empty);
    }
  }

  /* ---------------- Boot ---------------- */

  function autoLoadConfigured() {
    const { here, global } = getBuckets();
    for (const w of [...here, ...global]) {
      if (isWidgetAuto(w)) loadWidget(w.id);
    }
  }

  function init() {
    ensureUI();
    window.addEventListener('resize', positionDock, { passive: true });
    autoLoadConfigured();
  }

  const api = Object.freeze({
    version: VERSION,
    manifest: MANIFEST,
    getBuckets,
    load: loadWidget,
    setAuto: (id, on) => {
      const w = MANIFEST.find(x => x.id === id);
      if (w) setWidgetAuto(w, Boolean(on));
    },
    toggle: () => { open = !open; render(); },
    on,
    emit,
    snapshot: () => ({
      version: VERSION,
      open,
      url: location.href,
      here: getBuckets().here.map(w => w.id),
      global: getBuckets().global.map(w => w.id),
      loaded: [...loaded],
      errors: Object.fromEntries(errors)
    })
  });

  Object.defineProperty(window, '__frontierOS', { value: api });
  if (document.documentElement) init();
  else document.addEventListener('DOMContentLoaded', init, { once: true });
})();
