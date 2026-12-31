// ==UserScript==
// @name         Frontier OS — Unified Dock
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.6.1
// @description  Unified OS kernel with copyable error/CSP diagnostics, Cache API loader, SPA route watcher, cross-tab sync, dom.watch, os.copy/os.net.json, frontier.item.v1 tray, Cmd/Ctrl+K palette, and config import/export.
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

  const VERSION = '0.6.1';
  const STATE_KEY = 'frontier-os-state-v2';
  const CACHE_PREFIX = 'frontier-os-cache-v1:';
  const CACHE_NAME = 'frontier-os-scripts-v1';
  const DATA_PREFIX = 'frontier-os-data:';
  const ITEMS_KEY = 'items-v1';
  const MAX_ITEMS = 60;
  const EDGE_SNAP_PX = 28;
  const MANIFEST = [
  {
    "id": "AI_Pill_Console",
    "shortName": "AI Pill Console",
    "file": "Userscript.AI_Pill_Console.user.js",
    "name": "AI Pill OS - Console journal",
    "version": "0.1.4",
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
    "version": "0.4.2",
    "description": "Caps Lock spatial pointer with tuned glide, Shift clutch, smooth RAF scroll, live highlight, drag, iframe relay, 1-9 bindings, and Frontier OS actions/item handoff.",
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
  let toastTimer = 0;

  const DEFAULT_WORKSPACES = [
    { id: 'research', name: 'Research', widgets: ['Pocket', 'Neural_Coactivation', 'Patent_Pocket'] },
    { id: 'code', name: 'Code', widgets: ['GitHub_Pocket', 'Keyboard_Mouse'] },
    { id: 'study', name: 'Study', widgets: ['YouTube_Multiview', 'Pocket'] }
  ];

  const listeners = new Map();
  const registry = new Map();   // id -> { destroy?, onTarget? }
  const loaded = new Set();
  const loading = new Set();
  const errors = new Map();
  const errorDetails = new Map(); // id -> structured diagnostic object
  const cspEvents = [];           // recent securitypolicyviolation events
  const widgetChips = new Map();  // id -> HTMLElement

  let lastTarget = null;
  let state = loadState();
  let open = false;
  let host, shadow, dock, pill, panel, headEl, workspacesEl, targetBarEl, listEl, statusEl, chipsLayer;

  /* ---------------- Persistence (Per-Host + Global + Workspaces) ---------------- */

  function hostKey() {
    return location.hostname || 'local';
  }

  function defaultState() {
    return {
      dockPos: null,    // global fallback { x, y, edge? }
      hosts: {},        // { [hostname]: { dockPos, loaded: {id:bool}, widgetlets: {id:{x,y,edge?}} } }
      autoGlobal: {},   // { [id]: true }
      workspaces: []    // custom saved workspaces
    };
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        return {
          dockPos: raw.dockPos && typeof raw.dockPos.x === 'number' ? raw.dockPos : null,
          hosts: raw.hosts && typeof raw.hosts === 'object' ? raw.hosts : {},
          autoGlobal: raw.autoGlobal && typeof raw.autoGlobal === 'object' ? raw.autoGlobal : {},
          workspaces: Array.isArray(raw.workspaces) ? raw.workspaces : []
        };
      }
      const v1 = JSON.parse(localStorage.getItem('frontier-os-state-v1') || 'null');
      if (v1 && typeof v1 === 'object') {
        const s = defaultState();
        if (typeof v1.pillX === 'number' && typeof v1.pillY === 'number') {
          s.dockPos = { x: v1.pillX, y: v1.pillY, edge: null };
        }
        if (v1.autoGlobal && typeof v1.autoGlobal === 'object') s.autoGlobal = v1.autoGlobal;
        if (v1.autoByHost && typeof v1.autoByHost === 'object') {
          for (const [h, map] of Object.entries(v1.autoByHost)) {
            s.hosts[h] = { dockPos: null, loaded: { ...map }, widgetlets: {} };
          }
        }
        return s;
      }
    } catch (_) {}
    return defaultState();
  }

  function getHostState() {
    const h = hostKey();
    if (!state.hosts[h] || typeof state.hosts[h] !== 'object') {
      state.hosts[h] = { dockPos: null, loaded: {}, widgetlets: {} };
    }
    const hs = state.hosts[h];
    if (!hs.loaded || typeof hs.loaded !== 'object') hs.loaded = {};
    if (!hs.widgetlets || typeof hs.widgetlets === 'object' === false) hs.widgetlets = {};
    return hs;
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

  function isWidgetRememberedOn(widget) {
    const hs = getHostState();
    if (Object.prototype.hasOwnProperty.call(hs.loaded, widget.id)) {
      return Boolean(hs.loaded[widget.id]);
    }
    if (widget.scope === 'global') return Boolean(state.autoGlobal[widget.id]);
    return false;
  }

  function setWidgetRemembered(widget, on) {
    const hs = getHostState();
    hs.loaded[widget.id] = Boolean(on);
    saveState();
    emit('config-changed', { id: widget.id, enabled: Boolean(on), host: hostKey() });
  }

  function setWidgetAutoGlobal(widget, on) {
    if (on) state.autoGlobal[widget.id] = true;
    else delete state.autoGlobal[widget.id];
    saveState();
    render();
    emit('auto-changed', { id: widget.id, auto: Boolean(on) });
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

  /* ---------------- Shared Widget Lifecycle Contract ---------------- */

  function registerWidget(id, hooks = {}) {
    if (!id || typeof hooks !== 'object') return;
    registry.set(id, hooks);
    loaded.add(id);
    emit('widget-registered', { id, liveDestroy: typeof hooks.destroy === 'function' });
    render();
  }

  function sendTarget(payload) {
    if (!payload || typeof payload !== 'object') return null;
    const item = items.push({
      kind: payload.kind || 'dom',
      title: payload.label || payload.title || payload.tag || 'element',
      excerpt: payload.text || payload.excerpt || '',
      url: payload.url || location.href,
      source: payload.source || 'unknown',
      meta: {
        tag: payload.tag || '',
        selector: payload.selector || '',
        rect: payload.rect || null
      }
    });
    lastTarget = { ...payload, itemId: item.id, schema: item.schema, timestamp: item.timestamp };
    emit('target', lastTarget);
    for (const hooks of registry.values()) {
      if (typeof hooks.onTarget === 'function') {
        try { hooks.onTarget(lastTarget); } catch (_) {}
      }
      if (typeof hooks.onItem === 'function') {
        try { hooks.onItem(item); } catch (_) {}
      }
    }
    try {
      window.dispatchEvent(new CustomEvent('frontier:target', { detail: lastTarget }));
    } catch (_) {}
    setStatus(`Target: ${item.title}`);
    render();
    return item;
  }

  /* ---------------- Lazy Loader & Cache ---------------- */

  function cacheKey(widget) {
    return `${CACHE_PREFIX}${widget.id}@${widget.version}`;
  }

  async function readCache(widget) {
    try {
      if (typeof caches !== 'undefined' && caches?.open) {
        const cache = await caches.open(CACHE_NAME);
        const hit = await cache.match(widget.rawUrl + '?v=' + encodeURIComponent(widget.version));
        if (hit) return await hit.text();
      }
    } catch (_) {}
    try { return localStorage.getItem(cacheKey(widget)); } catch (_) { return null; }
  }

  async function writeCache(widget, code) {
    try {
      if (typeof caches !== 'undefined' && caches?.open && typeof Response === 'function') {
        const cache = await caches.open(CACHE_NAME);
        const target = widget.rawUrl + '?v=' + encodeURIComponent(widget.version);
        await cache.put(target, new Response(code, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } }));
        // Evict stale versions of this widget
        const keys = await cache.keys();
        for (const req of keys) {
          if (req.url.startsWith(widget.rawUrl + '?v=') && req.url !== target) {
            await cache.delete(req);
          }
        }
        return;
      }
    } catch (_) {}
    try {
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
    const body = code.replace(/^[\s\S]*?\/\/\s*==\/UserScript==\s*/, '');
    try {
      const fn = new Function(body);
      fn();
      return true;
    } catch (err) {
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

  function fetchViaGM(url) {
    return new Promise((resolve, reject) => {
      const gmXhr = (typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function')
        ? GM.xmlHttpRequest
        : (typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : null);
      if (!gmXhr) return reject(new Error('no GM_xmlhttpRequest'));
      gmXhr({
        method: 'GET',
        url,
        onload: (res) => {
          if (res.status >= 200 && res.status < 300) resolve(res.responseText);
          else reject(new Error(`GM HTTP ${res.status}`));
        },
        onerror: () => reject(new Error('GM network error')),
        ontimeout: () => reject(new Error('GM timeout'))
      });
    });
  }

  function recordError(widget, stage, err) {
    const rawMsg = err?.message || String(err || 'load failed');
    const recentCsp = cspEvents.slice(-5);
    const cspHint = recentCsp.some(c =>
      c.blockedURI?.includes('raw.githubusercontent.com') ||
      c.effectiveDirective?.startsWith('connect-src') ||
      c.effectiveDirective?.startsWith('script-src')
    )
      ? 'Blocked by page Content-Security-Policy (CSP)'
      : (rawMsg === 'Load failed' ? 'Fetch blocked (likely page CSP connect-src, CORS, or network)' : '');
    const summary = cspHint && rawMsg === 'Load failed' ? 'CSP / Load failed' : rawMsg;
    errors.set(widget.id, summary);
    errorDetails.set(widget.id, {
      id: widget.id,
      shortName: widget.shortName,
      version: widget.version,
      stage,
      host: hostKey(),
      url: location.href,
      rawUrl: widget.rawUrl,
      message: rawMsg,
      hint: cspHint,
      name: err?.name || 'Error',
      stack: String(err?.stack || '').slice(0, 1200),
      recentCsp,
      time: new Date().toISOString()
    });
    return summary;
  }

  function buildErrorReport(onlyId = null) {
    const list = onlyId
      ? (errorDetails.has(onlyId) ? [errorDetails.get(onlyId)] : [])
      : [...errorDetails.values()];
    return JSON.stringify({
      schema: 'frontier.os.errors.v1',
      osVersion: VERSION,
      host: hostKey(),
      url: location.href,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      time: new Date().toISOString(),
      errors: list,
      recentCsp: cspEvents.slice(-10)
    }, null, 2);
  }

  async function copyErrors(onlyId = null) {
    const report = buildErrorReport(onlyId);
    const ok = await copyText(report, onlyId ? `${onlyId} error` : 'error report');
    return { ok, report };
  }

  async function loadWidget(id, { forceRefresh = false, remember = true } = {}) {
    const widget = MANIFEST.find(w => w.id === id);
    if (!widget) return false;
    if (remember) setWidgetRemembered(widget, true);
    if (loaded.has(id) && !forceRefresh) {
      render();
      return true;
    }
    if (loading.has(id)) return false;

    loading.add(id);
    errors.delete(id);
    errorDetails.delete(id);
    render();
    setStatus(`Loading ${widget.shortName}…`);

    let stage = 'cache';
    try {
      let code = forceRefresh ? null : await readCache(widget);
      if (!code) {
        stage = 'fetch';
        const targetUrl = widget.rawUrl + (forceRefresh ? '?t=' + Date.now() : '');
        try {
          const res = await fetch(targetUrl, {
            cache: forceRefresh ? 'no-store' : 'default'
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          code = await res.text();
        } catch (fetchErr) {
          // Try GM.xmlHttpRequest fallback if the userscript manager provides it.
          try {
            code = await fetchViaGM(targetUrl);
          } catch (_) {
            throw fetchErr;
          }
        }
        stage = 'cache-write';
        await writeCache(widget, code);
      }
      stage = 'exec';
      executeScript(widget, code);
      loaded.add(id);
      setStatus(`Active: ${widget.shortName} v${widget.version} (saved)`);
      emit('widget-loaded', { id, version: widget.version });
      return true;
    } catch (err) {
      const msg = recordError(widget, stage, err);
      setStatus(`${widget.shortName} [${stage}]: ${msg}`);
      return false;
    } finally {
      loading.delete(id);
      render();
    }
  }

  function disableWidget(id) {
    const widget = MANIFEST.find(w => w.id === id);
    if (!widget) return false;
    setWidgetRemembered(widget, false);

    const hooks = registry.get(id);
    if (hooks && typeof hooks.destroy === 'function') {
      try { hooks.destroy(); } catch (_) {}
      registry.delete(id);
      loaded.delete(id);
      setStatus(`Unloaded ${widget.shortName} live`);
      emit('widget-unloaded', { id, live: true });
      render();
      return true;
    }

    setStatus(loaded.has(id)
      ? `${widget.shortName} off on next refresh`
      : `${widget.shortName} disabled`);
    render();
    return false;
  }

  /* ---------------- Workspaces ---------------- */

  function allWorkspaces() {
    return [...DEFAULT_WORKSPACES, ...(state.workspaces || [])];
  }

  async function applyWorkspace(wsId) {
    const ws = allWorkspaces().find(w => w.id === wsId);
    if (!ws) return;
    const { here, global } = getBuckets();
    const available = new Set([...here, ...global].map(w => w.id));
    const toLoad = ws.widgets.filter(id => available.has(id));
    setStatus(`Applying ${ws.name} (${toLoad.length})…`);
    for (const id of toLoad) {
      await loadWidget(id, { remember: true });
    }
    emit('workspace-applied', { id: ws.id, loaded: toLoad });
    setStatus(`Workspace "${ws.name}" active`);
  }

  function saveCurrentWorkspace() {
    const ids = [...new Set([...loaded, ...Object.keys(getHostState().loaded).filter(k => getHostState().loaded[k])])];
    if (!ids.length) {
      setStatus('Load at least one widget to save a workspace');
      return;
    }
    const label = hostKey().split('.')[0] || 'Custom';
    const name = `${label} ${state.workspaces.length + 1}`;
    const ws = { id: 'custom-' + Date.now(), name, widgets: ids };
    state.workspaces.push(ws);
    saveState();
    setStatus(`Saved workspace "${name}" (${ids.length})`);
    render();
  }

  /* ---------------- Pop-Out Widgetlets ---------------- */

  function popOutWidget(id, x = null, y = null) {
    const hs = getHostState();
    const fallbackX = Math.max(8, Math.min(innerWidth - 150, 18 + Object.keys(hs.widgetlets).length * 16));
    const fallbackY = Math.max(16, Math.min(innerHeight - 50, 80 + Object.keys(hs.widgetlets).length * 42));
    hs.widgetlets[id] = {
      x: typeof x === 'number' ? Math.round(x) : fallbackX,
      y: typeof y === 'number' ? Math.round(y) : fallbackY,
      edge: null
    };
    saveState();
    renderWidgetlets();
    render();
    emit('widgetlet-popped', { id, ...hs.widgetlets[id] });
  }

  function dockWidget(id) {
    const hs = getHostState();
    if (!hs.widgetlets[id]) return;
    delete hs.widgetlets[id];
    saveState();
    renderWidgetlets();
    render();
    emit('widgetlet-docked', { id });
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

  /* ---------------- UI, Dragging & Edge Snapping ---------------- */

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function computeEdgeSnap(x, width) {
    if (x <= EDGE_SNAP_PX) return { x: 0, edge: 'left' };
    if (x + width >= innerWidth - EDGE_SNAP_PX) return { x: Math.max(0, innerWidth - width), edge: 'right' };
    return { x, edge: null };
  }

  function positionDock() {
    if (!dock) return;
    const hs = getHostState();
    const pos = hs.dockPos || state.dockPos;
    if (!pos) {
      dock.style.right = '14px';
      dock.style.bottom = 'calc(env(safe-area-inset-bottom) + 16px)';
      dock.style.left = 'auto';
      dock.style.top = 'auto';
      if (pill) pill.dataset.edge = open ? '' : 'right';
      return;
    }
    const r = dock.getBoundingClientRect();
    const w = r.width || 88;
    const h = r.height || 36;
    let px = clamp(pos.x, 0, Math.max(0, innerWidth - w));
    const py = clamp(pos.y, 4, Math.max(4, innerHeight - h - 4));
    let edge = pos.edge || null;
    if (!open && edge === 'left') px = 0;
    else if (!open && edge === 'right') px = Math.max(0, innerWidth - w);
    else if (open) px = clamp(px, 6, Math.max(6, innerWidth - w - 6));

    dock.style.left = px + 'px';
    dock.style.top = py + 'px';
    dock.style.right = 'auto';
    dock.style.bottom = 'auto';
    if (pill) pill.dataset.edge = open ? '' : (edge || '');
  }

  function makeDraggable(handle, { getTarget, onDragEnd, onTap, ignoreSelector, snapEdges = true }) {
    let dragging = false;
    let moved = false;
    let sx = 0, sy = 0, ox = 0, oy = 0;

    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (ignoreSelector && e.target?.closest?.(ignoreSelector)) return;
      const target = getTarget();
      if (!target) return;
      dragging = true;
      moved = false;
      sx = e.clientX;
      sy = e.clientY;
      const r = target.getBoundingClientRect();
      ox = r.left;
      oy = r.top;
      target.style.left = ox + 'px';
      target.style.top = oy + 'px';
      target.style.right = 'auto';
      target.style.bottom = 'auto';
      try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    });

    handle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.hypot(dx, dy) > 5) moved = true;
      if (!moved) return;
      const target = getTarget();
      if (!target) return;
      const r = target.getBoundingClientRect();
      const nx = clamp(ox + dx, 0, Math.max(0, innerWidth - (r.width || 60)));
      const ny = clamp(oy + dy, 4, Math.max(4, innerHeight - (r.height || 36) - 4));
      target.style.left = nx + 'px';
      target.style.top = ny + 'px';
      target.style.right = 'auto';
      target.style.bottom = 'auto';
    });

    const end = () => {
      if (!dragging) return;
      dragging = false;
      const target = getTarget();
      if (moved && target) {
        const r = target.getBoundingClientRect();
        let nx = r.left;
        let edge = null;
        if (snapEdges) {
          const snapped = computeEdgeSnap(nx, r.width || 60);
          nx = snapped.x;
          edge = snapped.edge;
          target.style.left = nx + 'px';
        }
        onDragEnd?.(nx, r.top, edge);
      } else if (!moved) {
        onTap?.();
      }
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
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
      #chips{position:fixed;inset:0;pointer-events:none}
      .chip{position:fixed;pointer-events:auto;display:inline-flex;align-items:center;gap:6px;
        padding:6px 9px;border-radius:999px;background:rgba(15,23,42,.9);
        backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
        color:#f8fafc;border:1px solid rgba(255,255,255,.18);
        box-shadow:0 4px 16px rgba(0,0,0,.42);font:700 11px/1 -apple-system,sans-serif;
        cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;transition:border-radius .12s ease}
      .chip[data-edge="left"]{border-top-left-radius:4px;border-bottom-left-radius:4px;border-left:none}
      .chip[data-edge="right"]{border-top-right-radius:4px;border-bottom-right-radius:4px;border-right:none}
      .chip.loaded{border-color:rgba(16,185,129,.65);background:rgba(6,78,59,.92)}
      .chip:active{cursor:grabbing;transform:scale(.97)}
      .chip .cdot{width:6px;height:6px;border-radius:50%;background:#38bdf8}
      .chip.loaded .cdot{background:#34d399;box-shadow:0 0 8px #34d399}
      .chip .x{appearance:none;border:none;background:none;color:#cbd5e1;font:700 13px/1 -apple-system,sans-serif;
        padding:0 2px;cursor:pointer}
      .chip .x:hover{color:#fff}

      #dock{position:fixed;pointer-events:auto;display:flex;flex-direction:column;align-items:flex-end;gap:8px;touch-action:none}
      #pill{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:999px;
        background:rgba(17,24,39,.88);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
        color:#f8fafc;border:1px solid rgba(255,255,255,.16);
        box-shadow:0 4px 16px rgba(0,0,0,.38);font:700 12px/1 -apple-system,BlinkMacSystemFont,sans-serif;
        cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none}
      #pill[data-edge="left"]{border-top-left-radius:4px;border-bottom-left-radius:4px;border-left:none}
      #pill[data-edge="right"]{border-top-right-radius:4px;border-bottom-right-radius:4px;border-right:none}
      #pill:active{cursor:grabbing;transform:scale(.97)}
      #pill .dot{width:7px;height:7px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981}
      #pill .count{padding:2px 6px;border-radius:999px;background:#0ea5e9;color:#fff;font:800 10px/1.2 -apple-system,sans-serif}

      #panel{display:none;width:min(89vw,336px);max-height:min(70vh,520px);overflow:hidden;
        flex-direction:column;border-radius:14px;background:rgba(15,23,42,.95);
        backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);
        color:#f1f5f9;border:1px solid rgba(255,255,255,.14);
        box-shadow:0 12px 34px rgba(0,0,0,.5)}
      #panel.open{display:flex}
      #head{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;
        border-bottom:1px solid rgba(255,255,255,.1);font:700 12px/1.2 -apple-system,sans-serif;
        cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none}
      #head:active{cursor:grabbing}
      #head small{font-weight:500;color:#94a3b8}

      #workspaces{display:flex;align-items:center;gap:5px;padding:7px 10px;overflow-x:auto;
        border-bottom:1px solid rgba(255,255,255,.08)}
      .ws-btn{appearance:none;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);
        color:#e2e8f0;border-radius:999px;padding:4px 9px;font:700 10px/1 -apple-system,sans-serif;
        cursor:pointer;white-space:nowrap}
      .ws-btn:hover{background:rgba(56,189,248,.22);border-color:rgba(56,189,248,.5)}
      .ws-btn.add{color:#93c5fd;border-style:dashed}

      #target-bar{display:none;align-items:center;gap:6px;padding:6px 10px;
        background:rgba(16,185,129,.12);border-bottom:1px solid rgba(16,185,129,.25);
        font:500 10px/1.3 -apple-system,sans-serif;color:#d1fae5}
      #target-bar.show{display:flex}
      #target-bar .tlabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

      #list{overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:6px;-webkit-overflow-scrolling:touch}
      .section{font:700 10px/1 -apple-system,sans-serif;text-transform:uppercase;letter-spacing:.08em;
        color:#94a3b8;padding:6px 4px 2px}
      .row{display:flex;align-items:center;gap:5px;padding:7px 8px;border-radius:10px;
        background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07)}
      .row.loaded{border-color:rgba(16,185,129,.45);background:rgba(16,185,129,.10)}
      .row.pending-off{border-color:rgba(248,113,113,.35)}
      .grip{font:700 13px/1 -apple-system,sans-serif;color:#94a3b8;cursor:grab;padding:4px 3px;touch-action:none;user-select:none}
      .meta{flex:1;min-width:0}
      .name{font:600 12px/1.25 -apple-system,sans-serif;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .sub{font:400 10px/1.25 -apple-system,sans-serif;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
      .err{color:#fca5a5}
      .btn{appearance:none;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);
        color:#f8fafc;border-radius:7px;padding:5px 7px;font:700 11px/1 -apple-system,sans-serif;
        cursor:pointer;white-space:nowrap}
      .btn:hover{background:rgba(255,255,255,.16)}
      .btn.primary{background:#0ea5e9;border-color:#0ea5e9;color:#fff}
      .btn.on{background:#10b981;border-color:#10b981;color:#052e16}
      .btn.pop.active{background:#38bdf8;border-color:#38bdf8;color:#082f49}
      .btn.auto.active{background:#facc15;border-color:#facc15;color:#111827}
      #foot{padding:7px 12px;border-top:1px solid rgba(255,255,255,.1);font:500 10px/1.3 -apple-system,sans-serif;
        color:#cbd5e1;min-height:14px;overflow-wrap:anywhere}
      #close{background:none;border:none;color:#94a3b8;font:700 15px/1 -apple-system,sans-serif;cursor:pointer;padding:2px 6px}
    `;

    chipsLayer = document.createElement('div');
    chipsLayer.id = 'chips';

    dock = document.createElement('div');
    dock.id = 'dock';

    panel = document.createElement('div');
    panel.id = 'panel';

    headEl = document.createElement('div');
    headEl.id = 'head';
    const titleWrap = document.createElement('div');
    const titleText = document.createElement('span');
    titleText.textContent = 'Frontier OS ';
    const hostSub = document.createElement('small');
    hostSub.textContent = hostKey() + ' · v' + VERSION;
    titleWrap.append(titleText, hostSub);

    const headBtns = document.createElement('div');
    headBtns.style.cssText = 'display:flex;align-items:center;gap:4px;';
    const cmdkBtn = document.createElement('button');
    cmdkBtn.id = 'cmdk';
    cmdkBtn.className = 'btn';
    cmdkBtn.textContent = '⌘K';
    cmdkBtn.title = 'Open Command Palette (Cmd/Ctrl+K)';
    cmdkBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePalette(true); });

    const closeBtn = document.createElement('button');
    closeBtn.id = 'close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => { open = false; render(); positionDock(); });
    headBtns.append(cmdkBtn, closeBtn);
    headEl.append(titleWrap, headBtns);

    workspacesEl = document.createElement('div');
    workspacesEl.id = 'workspaces';

    targetBarEl = document.createElement('div');
    targetBarEl.id = 'target-bar';

    listEl = document.createElement('div');
    listEl.id = 'list';

    const footWrap = document.createElement('div');
    footWrap.id = 'foot';
    footWrap.style.cssText = 'display:flex;align-items:center;gap:6px;justify-content:space-between;';
    statusEl = document.createElement('span');
    statusEl.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere;';
    statusEl.textContent = 'Drag header or pill · snap to bezel · ? in Keyboard Mouse sends target';
    const copyErrBtn = document.createElement('button');
    copyErrBtn.id = 'copy-err-btn';
    copyErrBtn.className = 'btn';
    copyErrBtn.style.cssText = 'display:none;background:rgba(248,113,113,.2);border-color:rgba(248,113,113,.55);color:#fecaca;font-size:10px;padding:4px 7px;';
    copyErrBtn.textContent = 'Copy Err';
    copyErrBtn.title = 'Copy detailed error & CSP report JSON';
    copyErrBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      copyErrors();
    });
    footWrap.append(statusEl, copyErrBtn);

    panel.append(headEl, workspacesEl, targetBarEl, listEl, footWrap);

    pill = document.createElement('div');
    pill.id = 'pill';

    const saveDockPos = (nx, ny, edge) => {
      const hs = getHostState();
      const p = { x: Math.round(nx), y: Math.round(ny), edge: edge || null };
      hs.dockPos = p;
      state.dockPos = p;
      saveState();
      if (pill) pill.dataset.edge = open ? '' : (p.edge || '');
    };

    makeDraggable(pill, {
      getTarget: () => dock,
      snapEdges: true,
      onDragEnd: saveDockPos,
      onTap: () => { open = !open; render(); positionDock(); }
    });
    makeDraggable(headEl, {
      getTarget: () => dock,
      snapEdges: false,
      ignoreSelector: '#close, #cmdk',
      onDragEnd: saveDockPos
    });

    dock.append(panel, pill);
    shadow.append(style, chipsLayer, dock);
    document.documentElement.appendChild(host);
    positionDock();
    renderWidgetlets();
    render();
  }

  function renderWidgetlets() {
    if (!chipsLayer) return;
    const hs = getHostState();
    const entries = Object.entries(hs.widgetlets);
    const activeIds = new Set(entries.map(([id]) => id));

    for (const [id, el] of widgetChips.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        widgetChips.delete(id);
      }
    }

    for (const [id, pos] of entries) {
      const w = MANIFEST.find(x => x.id === id);
      if (!w) continue;
      let chip = widgetChips.get(id);
      if (!chip) {
        chip = document.createElement('div');
        chip.className = 'chip';
        const dot = document.createElement('span');
        dot.className = 'cdot';
        const lbl = document.createElement('span');
        lbl.textContent = w.shortName;
        const xBtn = document.createElement('button');
        xBtn.className = 'x';
        xBtn.textContent = '×';
        xBtn.title = 'Dock back into Frontier OS';
        xBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          dockWidget(id);
        });
        chip.append(dot, lbl, xBtn);

        makeDraggable(chip, {
          getTarget: () => chip,
          snapEdges: true,
          ignoreSelector: '.x',
          onDragEnd: (nx, ny, edge) => {
            const cur = getHostState();
            cur.widgetlets[id] = { x: Math.round(nx), y: Math.round(ny), edge: edge || null };
            chip.dataset.edge = edge || '';
            saveState();
          },
          onTap: () => {
            loadWidget(id, { forceRefresh: loaded.has(id) });
          }
        });
        chipsLayer.appendChild(chip);
        widgetChips.set(id, chip);
      }
      chip.className = 'chip' + (loaded.has(id) ? ' loaded' : '');
      chip.dataset.edge = pos.edge || '';
      const px = pos.edge === 'left' ? 0 : (pos.edge === 'right' ? Math.max(0, innerWidth - 110) : clamp(pos.x, 0, Math.max(0, innerWidth - 96)));
      chip.style.left = px + 'px';
      chip.style.top = clamp(pos.y, 4, Math.max(4, innerHeight - 36)) + 'px';
    }
  }

  function bindRowDragOut(grip, w) {
    let pulling = false;
    let sx = 0, sy = 0;

    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      pulling = true;
      sx = e.clientX;
      sy = e.clientY;
      try { grip.setPointerCapture(e.pointerId); } catch (_) {}
    });

    grip.addEventListener('pointermove', (e) => {
      if (!pulling) return;
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 14) {
        pulling = false;
        popOutWidget(w.id, e.clientX - 48, e.clientY - 16);
        setStatus(`Popped out ${w.shortName} (drag to edge to snap)`);
      }
    });

    const end = () => { pulling = false; };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  }

  function buildRow(w) {
    const hs = getHostState();
    const isLoaded = loaded.has(w.id);
    const isLoading = loading.has(w.id);
    const hasLiveDestroy = typeof registry.get(w.id)?.destroy === 'function';
    const remembered = isWidgetRememberedOn(w);
    const isPopped = Boolean(hs.widgetlets[w.id]);
    const err = errors.get(w.id);

    const row = document.createElement('div');
    row.className = 'row' + (isLoaded ? ' loaded' : '') + (isLoaded && !remembered ? ' pending-off' : '');

    const grip = document.createElement('span');
    grip.className = 'grip';
    grip.textContent = '⠿';
    grip.title = 'Drag out onto page as a floating widgetlet';
    bindRowDragOut(grip, w);

    const meta = document.createElement('div');
    meta.className = 'meta';
    const nm = document.createElement('div');
    nm.className = 'name';
    nm.textContent = w.shortName;
    const sub = document.createElement('div');
    sub.className = 'sub' + (err ? ' err' : '');
    if (err) {
      sub.textContent = `Error: ${err} · tap to copy`;
      sub.style.cursor = 'pointer';
      sub.title = 'Tap to copy full error & CSP diagnostics';
      sub.addEventListener('click', (e) => {
        e.stopPropagation();
        copyErrors(w.id);
      });
    } else if (isLoaded && !remembered) sub.textContent = `v${w.version} · off next refresh`;
    else if (isLoaded) sub.textContent = `v${w.version} · active${hasLiveDestroy ? ' (live)' : ''}`;
    else if (remembered) sub.textContent = `v${w.version} · saved for this site`;
    else sub.textContent = `v${w.version}`;
    meta.append(nm, sub);

    const popBtn = document.createElement('button');
    popBtn.className = 'btn pop' + (isPopped ? ' active' : '');
    popBtn.textContent = isPopped ? '↙' : '↗';
    popBtn.title = isPopped ? 'Dock widgetlet back inside menu' : 'Pop widgetlet out onto page';
    popBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isPopped) dockWidget(w.id);
      else popOutWidget(w.id);
    });

    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'btn ' + (remembered || isLoaded ? 'on' : 'primary');
    toggleBtn.textContent = isLoading ? '…' : (isLoaded ? (remembered ? 'On' : 'Load') : 'Load');
    toggleBtn.title = isLoaded && remembered
      ? (hasLiveDestroy ? 'Unload live' : 'Disable for this site on next refresh')
      : 'Load and remember for this site';
    toggleBtn.disabled = isLoading;
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isLoaded && remembered) disableWidget(w.id);
      else loadWidget(w.id, { remember: true });
    });

    row.append(grip, meta);
    const openFn = registry.get(w.id)?.open;
    if (isLoaded && typeof openFn === 'function') {
      const openBtn = document.createElement('button');
      openBtn.className = 'btn';
      openBtn.textContent = 'Open';
      openBtn.title = `Open ${w.shortName}`;
      openBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        try { openFn(); } catch (_) {}
      });
      row.append(openBtn);
    }
    row.append(popBtn, toggleBtn);
    if (w.scope === 'global') {
      const autoBtn = document.createElement('button');
      const gAuto = Boolean(state.autoGlobal[w.id]);
      autoBtn.className = 'btn auto' + (gAuto ? ' active' : '');
      autoBtn.textContent = '★';
      autoBtn.title = 'Auto-load globally on all sites';
      autoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        setWidgetAutoGlobal(w, !gAuto);
      });
      row.append(autoBtn);
    }
    return row;
  }

  function render() {
    if (!host?.isConnected) ensureUI();
    if (!pill || !panel || !listEl || !workspacesEl || !targetBarEl) return;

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

    // Workspaces strip
    workspacesEl.textContent = '';
    for (const ws of allWorkspaces()) {
      const isCustom = String(ws.id).startsWith('custom-');
      const b = document.createElement('button');
      b.className = 'ws-btn';
      b.textContent = isCustom ? `${ws.name} ×` : ws.name;
      b.title = isCustom
        ? `Tap to load (${ws.widgets.join(', ')}) · hold Shift or use API to delete`
        : `Load workspace: ${ws.widgets.join(', ')}`;
      b.addEventListener('click', (e) => {
        if (isCustom && e.shiftKey) {
          state.workspaces = (state.workspaces || []).filter(x => x.id !== ws.id);
          saveState();
          setStatus(`Removed workspace "${ws.name}"`);
          render();
          return;
        }
        applyWorkspace(ws.id);
      });
      workspacesEl.appendChild(b);
    }
    const saveWsBtn = document.createElement('button');
    saveWsBtn.className = 'ws-btn add';
    saveWsBtn.textContent = '+ Save';
    saveWsBtn.title = 'Save currently active widgets as a preset';
    saveWsBtn.addEventListener('click', saveCurrentWorkspace);
    workspacesEl.appendChild(saveWsBtn);

    // Live target handoff bar (populated by Keyboard Mouse '?' or any widget)
    targetBarEl.textContent = '';
    if (lastTarget) {
      targetBarEl.className = 'show';
      const tl = document.createElement('span');
      tl.className = 'tlabel';
      tl.textContent = `⌖ ${lastTarget.label || lastTarget.tag || 'target'}`;
      const copyBtn = document.createElement('button');
      copyBtn.className = 'btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(lastTarget.text || lastTarget.label || '');
          setStatus('Copied target text');
        } catch (_) {
          setStatus('Clipboard blocked');
        }
      });
      targetBarEl.append(tl, copyBtn);
    } else {
      targetBarEl.className = '';
    }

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

    const errBtn = shadow?.getElementById?.('copy-err-btn');
    if (errBtn) {
      if (errors.size > 0) {
        errBtn.style.display = 'inline-block';
        errBtn.textContent = `Copy Err (${errors.size})`;
      } else {
        errBtn.style.display = 'none';
      }
    }
  }

  /* ---------------- Shared Storage & UI SDK ---------------- */

  const storage = Object.freeze({
    get(ns, key, fallback = null) {
      try {
        const raw = localStorage.getItem(`${DATA_PREFIX}${ns}:${key}`);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (_) {
        return fallback;
      }
    },
    set(ns, key, value) {
      try {
        localStorage.setItem(`${DATA_PREFIX}${ns}:${key}`, JSON.stringify(value));
        return true;
      } catch (_) {
        return false;
      }
    },
    remove(ns, key) {
      try {
        localStorage.removeItem(`${DATA_PREFIX}${ns}:${key}`);
        return true;
      } catch (_) {
        return false;
      }
    }
  });

  function createOverlay(id, zIndex = 2147483645) {
    const el = document.createElement('div');
    el.id = id;
    el.style.cssText = `all:initial;position:fixed;inset:0;z-index:${zIndex};pointer-events:none;`;
    const root = el.attachShadow({ mode: 'closed' });
    (document.documentElement || document.body).appendChild(el);
    return { host: el, shadow: root, remove: () => el.remove() };
  }

  function showToast(msg, ms = 1800) {
    setStatus(msg);
    clearTimeout(toastTimer);
    if (!pill) return;
    pill.title = msg;
    toastTimer = setTimeout(() => {
      if (pill) pill.title = 'Frontier OS — tap to open, drag to move';
    }, ms);
  }

  /* ---------------- Shared Redactor (lifted from AI Pill Console) ---------------- */

  function redact(value, maxLen = 4000) {
    return String(value ?? '')
      .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
      .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[redacted JWT]')
      .replace(/((?:password|authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|token|cookie|secret)\s*[:=]\s*)[^\s,;]+/gi, '$1[redacted]')
      .replace(/'nonce-[^']+'/g, "'nonce-[redacted]'")
      .slice(0, maxLen);
  }

  /* ---------------- Universal Evidence Packet (frontier.item.v1) ---------------- */

  function loadItemsList() {
    const raw = storage.get('os', ITEMS_KEY, []);
    return Array.isArray(raw) ? raw : [];
  }

  function saveItemsList(list) {
    storage.set('os', ITEMS_KEY, list.slice(0, MAX_ITEMS));
  }

  function createItem(input = {}) {
    return {
      schema: 'frontier.item.v1',
      id: input.id || ('item-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6)),
      kind: String(input.kind || 'dom'),
      title: redact(input.title || input.label || 'Untitled', 140),
      excerpt: redact(input.excerpt || input.text || '', 600),
      url: String(input.url || location.href),
      source: String(input.source || hostKey()),
      timestamp: Date.now(),
      meta: input.meta && typeof input.meta === 'object' ? input.meta : {}
    };
  }

  const items = Object.freeze({
    schema: 'frontier.item.v1',
    create: createItem,
    list(filter) {
      const all = loadItemsList();
      if (!filter) return all;
      const q = String(filter).toLowerCase();
      return all.filter(it =>
        (it.title || '').toLowerCase().includes(q) ||
        (it.excerpt || '').toLowerCase().includes(q) ||
        (it.kind || '').toLowerCase().includes(q) ||
        (it.source || '').toLowerCase().includes(q)
      );
    },
    push(input) {
      const item = input?.schema === 'frontier.item.v1' ? input : createItem(input);
      const list = [item, ...loadItemsList().filter(x => x.id !== item.id)].slice(0, MAX_ITEMS);
      saveItemsList(list);
      emit('item', item);
      try {
        window.dispatchEvent(new CustomEvent('frontier:item', { detail: item }));
      } catch (_) {}
      return item;
    },
    remove(id) {
      const list = loadItemsList().filter(x => x.id !== id);
      saveItemsList(list);
      emit('items-changed', { count: list.length });
    },
    clear() {
      saveItemsList([]);
      lastTarget = null;
      emit('items-changed', { count: 0 });
      render();
    }
  });

  /* ---------------- Shared Lens Primitive ---------------- */

  function mountLens(container, opts = {}) {
    if (!container) return null;
    const {
      title = 'Records',
      items: sourceItems = [],
      placeholder = 'Filter records…',
      emptyText = 'No matching records.',
      onSelect,
      onPin
    } = opts;
    let currentItems = Array.isArray(sourceItems) ? sourceItems : [];
    let query = '';

    container.textContent = '';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;font:500 12px/1.35 -apple-system,sans-serif;color:#f1f5f9;';

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:center;gap:6px;';
    const heading = document.createElement('strong');
    heading.style.cssText = 'font-size:12px;white-space:nowrap;';
    heading.textContent = title;
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = placeholder;
    search.style.cssText = 'flex:1;min-width:0;padding:5px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#f8fafc;font:inherit;outline:none;';
    top.append(heading, search);

    const body = document.createElement('div');
    body.style.cssText = 'display:flex;flex-direction:column;gap:4px;max-height:260px;overflow-y:auto;';
    wrap.append(top, body);
    container.appendChild(wrap);

    function draw() {
      body.textContent = '';
      const q = query.trim().toLowerCase();
      const filtered = q
        ? currentItems.filter(it =>
            (it.title || '').toLowerCase().includes(q) ||
            (it.excerpt || '').toLowerCase().includes(q) ||
            (it.kind || '').toLowerCase().includes(q)
          )
        : currentItems;
      if (!filtered.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'opacity:.6;font-size:11px;padding:6px 2px;';
        empty.textContent = emptyText;
        body.appendChild(empty);
        return;
      }
      for (const it of filtered.slice(0, 120)) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);cursor:pointer;';
        const info = document.createElement('div');
        info.style.cssText = 'flex:1;min-width:0;';
        const t = document.createElement('div');
        t.style.cssText = 'font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        t.textContent = it.title || it.label || 'Untitled';
        info.appendChild(t);
        if (it.excerpt) {
          const ex = document.createElement('div');
          ex.style.cssText = 'font-size:10px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
          ex.textContent = it.excerpt;
          info.appendChild(ex);
        }
        row.addEventListener('click', () => onSelect?.(it));
        const pin = document.createElement('button');
        pin.textContent = '+';
        pin.title = 'Pin to Frontier OS tray';
        pin.style.cssText = 'border:1px solid rgba(255,255,255,.18);background:rgba(14,165,233,.25);color:#e0f2fe;border-radius:6px;padding:3px 7px;font:700 11px/1 -apple-system,sans-serif;cursor:pointer;';
        pin.addEventListener('click', (e) => {
          e.stopPropagation();
          const saved = items.push(it);
          onPin?.(saved);
          showToast(`Pinned: ${saved.title}`, 1200);
        });
        row.append(info, pin);
        body.appendChild(row);
      }
    }

    search.addEventListener('input', () => { query = search.value; draw(); });
    draw();

    return {
      update(nextItems) { currentItems = Array.isArray(nextItems) ? nextItems : []; draw(); },
      destroy() { wrap.remove(); }
    };
  }

  /* ---------------- Unified Action Registry + Cmd/Ctrl+K Palette ---------------- */

  const customActions = new Map();
  let paletteOpen = false;
  let paletteEl = null;
  let paletteInput = null;
  let paletteList = null;
  let paletteIdx = 0;

  function builtInActions() {
    const list = [];
    const { here, global } = getBuckets();
    for (const w of [...here, ...global]) {
      const isLoaded = loaded.has(w.id);
      const hasOpen = typeof registry.get(w.id)?.open === 'function';
      list.push({
        id: `widget:${w.id}`,
        group: w.scope === 'site' ? 'This Page' : 'Widget',
        title: isLoaded && hasOpen ? `Open ${w.shortName}` : (isLoaded ? `Disable ${w.shortName}` : `Load ${w.shortName}`),
        keywords: `${w.id} ${w.name} ${w.description || ''}`,
        run: () => {
          if (isLoaded && hasOpen) registry.get(w.id).open();
          else if (isLoaded) disableWidget(w.id);
          else loadWidget(w.id, { remember: true });
        }
      });
    }
    for (const ws of allWorkspaces()) {
      list.push({
        id: `workspace:${ws.id}`,
        group: 'Workspace',
        title: `Apply Workspace: ${ws.name}`,
        keywords: ws.widgets.join(' '),
        run: () => applyWorkspace(ws.id)
      });
    }
    list.push({
      id: 'os:save-workspace',
      group: 'OS',
      title: 'Save Current Workspace',
      run: saveCurrentWorkspace
    });
    list.push({
      id: 'os:copy-last-item',
      group: 'Tray',
      title: `Copy Latest Captured Item (${items.list().length})`,
      run: async () => {
        const latest = items.list()[0];
        if (!latest) return showToast('Tray is empty');
        try {
          await navigator.clipboard.writeText(latest.excerpt || latest.title || latest.url);
          showToast(`Copied: ${latest.title}`);
        } catch (_) {
          showToast('Clipboard blocked');
        }
      }
    });
    list.push({
      id: 'os:clear-tray',
      group: 'Tray',
      title: 'Clear Evidence Tray',
      run: () => { items.clear(); showToast('Evidence tray cleared'); }
    });
    return list;
  }

  const actions = Object.freeze({
    register(id, def) {
      if (!id || typeof def?.run !== 'function') return;
      customActions.set(id, { id, group: def.group || 'Action', title: def.title || id, shortcut: def.shortcut || '', keywords: def.keywords || '', run: def.run });
    },
    unregister(id) {
      customActions.delete(id);
    },
    list(query = '') {
      const all = [...customActions.values(), ...builtInActions()];
      const q = String(query || '').trim().toLowerCase();
      if (!q) return all;
      return all.filter(a =>
        (a.title || '').toLowerCase().includes(q) ||
        (a.group || '').toLowerCase().includes(q) ||
        (a.keywords || '').toLowerCase().includes(q)
      );
    },
    run(id) {
      const hit = actions.list().find(a => a.id === id);
      if (!hit) return false;
      try { hit.run(); return true; } catch (_) { return false; }
    }
  });

  function ensurePalette() {
    if (paletteEl || !shadow) return;
    const style = document.createElement('style');
    style.textContent = `
      #palette-backdrop{position:fixed;inset:0;background:rgba(2,6,23,.52);backdrop-filter:blur(4px);
        -webkit-backdrop-filter:blur(4px);display:none;align-items:flex-start;justify-content:center;
        padding-top:min(14vh,110px);pointer-events:auto;z-index:2147483647}
      #palette-backdrop.open{display:flex}
      #palette-card{width:min(92vw,440px);border-radius:14px;background:rgba(15,23,42,.97);
        border:1px solid rgba(255,255,255,.16);box-shadow:0 20px 50px rgba(0,0,0,.6);overflow:hidden;color:#f8fafc}
      #palette-input{width:100%;box-sizing:border-box;border:none;border-bottom:1px solid rgba(255,255,255,.1);
        background:transparent;color:#f8fafc;padding:12px 14px;font:600 14px/1.3 -apple-system,sans-serif;outline:none}
      #palette-list{max-height:min(52vh,340px);overflow-y:auto;padding:6px;display:flex;flex-direction:column;gap:2px}
      .p-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;
        border-radius:8px;cursor:pointer;font:500 12px/1.3 -apple-system,sans-serif}
      .p-item.sel,.p-item:hover{background:rgba(14,165,233,.28)}
      .p-grp{font:700 9px/1 -apple-system,sans-serif;text-transform:uppercase;letter-spacing:.07em;
        color:#93c5fd;padding:3px 6px;border-radius:999px;background:rgba(14,165,233,.15)}
    `;
    paletteEl = document.createElement('div');
    paletteEl.id = 'palette-backdrop';
    const card = document.createElement('div');
    card.id = 'palette-card';
    paletteInput = document.createElement('input');
    paletteInput.id = 'palette-input';
    paletteInput.type = 'text';
    paletteInput.placeholder = 'Frontier OS Command Palette (Cmd/Ctrl+K)…';
    paletteList = document.createElement('div');
    paletteList.id = 'palette-list';
    card.append(paletteInput, paletteList);
    paletteEl.appendChild(card);
    shadow.append(style, paletteEl);

    paletteEl.addEventListener('click', (e) => {
      if (e.target === paletteEl) togglePalette(false);
    });
    paletteInput.addEventListener('input', () => { paletteIdx = 0; renderPalette(); });
    paletteInput.addEventListener('keydown', (e) => {
      const list = actions.list(paletteInput.value);
      if (e.key === 'Escape') { e.preventDefault(); togglePalette(false); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); paletteIdx = Math.min(Math.max(0, list.length - 1), paletteIdx + 1); renderPalette(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); paletteIdx = Math.max(0, paletteIdx - 1); renderPalette(); }
      else if (e.key === 'Enter' && list[paletteIdx]) {
        e.preventDefault();
        const chosen = list[paletteIdx];
        togglePalette(false);
        chosen.run();
      }
    });
  }

  function renderPalette() {
    if (!paletteEl || !paletteList || !paletteInput) return;
    paletteEl.className = paletteOpen ? 'open' : '';
    if (!paletteOpen) return;
    const list = actions.list(paletteInput.value);
    paletteList.textContent = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'p-item';
      empty.textContent = 'No matching actions.';
      paletteList.appendChild(empty);
      return;
    }
    list.forEach((a, i) => {
      const row = document.createElement('div');
      row.className = 'p-item' + (i === paletteIdx ? ' sel' : '');
      const t = document.createElement('span');
      t.textContent = a.title;
      const g = document.createElement('span');
      g.className = 'p-grp';
      g.textContent = a.shortcut || a.group;
      row.append(t, g);
      row.addEventListener('click', () => {
        togglePalette(false);
        a.run();
      });
      paletteList.appendChild(row);
    });
  }

  function togglePalette(force) {
    ensurePalette();
    paletteOpen = typeof force === 'boolean' ? force : !paletteOpen;
    if (paletteOpen && paletteInput) {
      paletteInput.value = '';
      paletteIdx = 0;
      renderPalette();
      setTimeout(() => paletteInput.focus?.(), 0);
    } else {
      renderPalette();
    }
  }

  /* ---------------- Shared Kernel Primitives: dom.watch, copy, net.json ---------------- */

  const domWatchers = new Map(); // selector -> Set<cb>
  let sharedObserver = null;
  let domFlushScheduled = false;

  function flushDomWatchers() {
    domFlushScheduled = false;
    for (const [selector, cbs] of domWatchers.entries()) {
      if (!cbs.size) continue;
      let matches = [];
      try { matches = Array.from(document.querySelectorAll(selector)); } catch (_) {}
      if (!matches.length) continue;
      for (const cb of cbs) {
        try { cb(matches); } catch (_) {}
      }
    }
  }

  function ensureSharedObserver() {
    if (sharedObserver || typeof MutationObserver !== 'function' || !document.documentElement) return;
    sharedObserver = new MutationObserver(() => {
      if (domFlushScheduled || !domWatchers.size) return;
      domFlushScheduled = true;
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(flushDomWatchers);
      else setTimeout(flushDomWatchers, 16);
    });
    sharedObserver.observe(document.documentElement, { childList: true, subtree: true });
  }

  const dom = Object.freeze({
    watch(selector, cb) {
      if (!selector || typeof cb !== 'function') return () => {};
      if (!domWatchers.has(selector)) domWatchers.set(selector, new Set());
      domWatchers.get(selector).add(cb);
      ensureSharedObserver();
      try {
        const initial = Array.from(document.querySelectorAll(selector));
        if (initial.length) cb(initial);
      } catch (_) {}
      return () => {
        const set = domWatchers.get(selector);
        if (!set) return;
        set.delete(cb);
        if (!set.size) domWatchers.delete(selector);
        if (!domWatchers.size && sharedObserver) {
          sharedObserver.disconnect();
          sharedObserver = null;
        }
      };
    }
  });

  async function copyText(text, label = 'text') {
    const clean = redact(text, 20000);
    try {
      await navigator.clipboard.writeText(clean);
      showToast(`Copied ${label}`);
      return true;
    } catch (_) {
      showToast(`Clipboard blocked (${label})`);
      return false;
    }
  }

  const inFlightNet = new Map();
  const netCache = new Map(); // url -> { exp, data }

  const net = Object.freeze({
    async json(url, { ttlMs = 0, timeoutMs = 12000, headers = {} } = {}) {
      if (ttlMs > 0) {
        const hit = netCache.get(url);
        if (hit && hit.exp > Date.now()) return hit.data;
      }
      if (inFlightNet.has(url)) return inFlightNet.get(url);

      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : 0;
      const promise = (async () => {
        try {
          const res = await fetch(url, { headers, signal: ctrl?.signal });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (ttlMs > 0) netCache.set(url, { exp: Date.now() + ttlMs, data });
          return data;
        } finally {
          if (timer) clearTimeout(timer);
          inFlightNet.delete(url);
        }
      })();
      inFlightNet.set(url, promise);
      return promise;
    },
    clearCache() {
      netCache.clear();
    }
  });

  /* ---------------- SPA Route Watcher & Cross-Tab Sync ---------------- */

  let lastKnownUrl = location.href;
  let routePatched = false;

  function notifyRouteChange() {
    if (location.href === lastKnownUrl) return;
    const prev = lastKnownUrl;
    lastKnownUrl = location.href;
    emit('route', { from: prev, to: lastKnownUrl, host: hostKey() });
    positionDock();
    renderWidgetlets();
    render();
  }

  function installRouteWatcher() {
    if (routePatched || typeof history === 'undefined') return;
    routePatched = true;
    for (const method of ['pushState', 'replaceState']) {
      const orig = history[method];
      if (typeof orig !== 'function') continue;
      history[method] = function(...args) {
        const ret = orig.apply(this, args);
        notifyRouteChange();
        return ret;
      };
    }
    window.addEventListener('popstate', notifyRouteChange);
    window.addEventListener('hashchange', notifyRouteChange);
  }

  function onStorageSync(e) {
    if (!e || !e.key) return;
    if (e.key === STATE_KEY) {
      state = loadState();
      positionDock();
      renderWidgetlets();
      render();
      emit('state-synced', { host: hostKey() });
    } else if (e.key === `${DATA_PREFIX}os:${ITEMS_KEY}`) {
      emit('items-changed', { count: items.list().length, crossTab: true });
      render();
    }
  }

  /* ---------------- Full Config Export / Import ---------------- */

  function exportConfig() {
    return JSON.stringify({
      schema: 'frontier.os.config.v1',
      version: VERSION,
      exportedAt: new Date().toISOString(),
      state,
      items: items.list()
    }, null, 2);
  }

  function importConfig(jsonOrObj) {
    try {
      const data = typeof jsonOrObj === 'string' ? JSON.parse(jsonOrObj) : jsonOrObj;
      if (!data || typeof data !== 'object') return false;
      if (data.state && typeof data.state === 'object') {
        state = {
          dockPos: data.state.dockPos || null,
          hosts: data.state.hosts && typeof data.state.hosts === 'object' ? data.state.hosts : {},
          autoGlobal: data.state.autoGlobal && typeof data.state.autoGlobal === 'object' ? data.state.autoGlobal : {},
          workspaces: Array.isArray(data.state.workspaces) ? data.state.workspaces : []
        };
        saveState();
      }
      if (Array.isArray(data.items)) {
        saveItemsList(data.items.slice(0, MAX_ITEMS));
      }
      positionDock();
      renderWidgetlets();
      render();
      showToast('Imported Frontier OS config');
      return true;
    } catch (_) {
      showToast('Invalid config JSON');
      return false;
    }
  }

  /* ---------------- Boot ---------------- */

  function autoLoadConfigured() {
    const { here, global } = getBuckets();
    for (const w of [...here, ...global]) {
      if (isWidgetRememberedOn(w)) loadWidget(w.id, { remember: false });
    }
  }

  function onGlobalKeyDown(e) {
    if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK' && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      togglePalette();
    } else if (e.key === 'Escape' && paletteOpen) {
      e.preventDefault();
      e.stopPropagation();
      togglePalette(false);
    }
  }

  function init() {
    ensureUI();
    installRouteWatcher();
    document.addEventListener('securitypolicyviolation', (e) => {
      cspEvents.push({
        blockedURI: String(e.blockedURI || '').slice(0, 200),
        effectiveDirective: e.effectiveDirective || '',
        violatedDirective: e.violatedDirective || '',
        disposition: e.disposition || '',
        time: new Date().toISOString()
      });
      if (cspEvents.length > 20) cspEvents.shift();
    });
    window.addEventListener('storage', onStorageSync);
    window.addEventListener('keydown', onGlobalKeyDown, true);
    window.addEventListener('resize', () => {
      positionDock();
      renderWidgetlets();
    }, { passive: true });
    actions.register('os:export-config', {
      group: 'OS',
      title: 'Copy OS Config Backup (JSON)',
      run: () => copyText(exportConfig(), 'OS config JSON')
    });
    actions.register('os:copy-errors', {
      group: 'OS',
      title: 'Copy Error & CSP Report (JSON)',
      run: () => copyErrors()
    });
    autoLoadConfigured();
  }

  const ui = Object.freeze({
    createOverlay,
    makeDraggable,
    toast: showToast
  });

  const lens = Object.freeze({
    mount: mountLens
  });

  const api = Object.freeze({
    version: VERSION,
    manifest: MANIFEST,
    ui,
    storage,
    dom,
    net,
    copy: copyText,
    redact,
    items,
    actions,
    lens,
    exportConfig,
    importConfig,
    getErrors: () => JSON.parse(buildErrorReport()),
    copyErrors,
    togglePalette,
    onRoute: (cb) => on('route', cb),
    getBuckets,
    register: registerWidget,
    sendTarget,
    onTarget: (cb) => on('target', cb),
    onItem: (cb) => on('item', cb),
    getLastTarget: () => lastTarget,
    load: loadWidget,
    disable: disableWidget,
    applyWorkspace,
    saveWorkspace: saveCurrentWorkspace,
    deleteWorkspace: (id) => {
      state.workspaces = (state.workspaces || []).filter(w => w.id !== id);
      saveState();
      render();
    },
    popOut: popOutWidget,
    dock: dockWidget,
    toggle: () => { open = !open; render(); positionDock(); },
    on,
    emit,
    snapshot: () => ({
      version: VERSION,
      open,
      paletteOpen,
      host: hostKey(),
      url: location.href,
      here: getBuckets().here.map(w => w.id),
      global: getBuckets().global.map(w => w.id),
      loaded: [...loaded],
      registered: [...registry.keys()],
      actionCount: actions.list().length,
      itemCount: items.list().length,
      watcherCount: domWatchers.size,
      workspaces: allWorkspaces().map(w => w.id),
      widgetlets: { ...getHostState().widgetlets },
      remembered: { ...getHostState().loaded },
      dockPos: getHostState().dockPos || state.dockPos,
      lastTarget,
      errors: Object.fromEntries(errors),
      errorCount: errorDetails.size,
      cspCount: cspEvents.length
    })
  });

  Object.defineProperty(window, '__frontierOS', { value: api });
  if (document.documentElement) init();
  else document.addEventListener('DOMContentLoaded', init, { once: true });
})();
