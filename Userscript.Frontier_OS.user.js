// ==UserScript==
// @name         Frontier OS — Unified Dock
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.4.0
// @description  Unified draggable dock with shared UI/storage SDK, auto @match routing, edge-snapping widgetlets, live open/destroy contract, one-tap workspaces, per-site persistence, and target handoff bus.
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

  const VERSION = '0.4.0';
  const STATE_KEY = 'frontier-os-state-v2';
  const CACHE_PREFIX = 'frontier-os-cache-v1:';
  const DATA_PREFIX = 'frontier-os-data:';
  const EDGE_SNAP_PX = 28;
  const MANIFEST = [
  {
    "id": "AI_Pill_Console",
    "shortName": "AI Pill Console",
    "file": "Userscript.AI_Pill_Console.user.js",
    "name": "AI Pill OS - Console journal",
    "version": "0.1.3",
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
    "version": "0.4.0",
    "description": "Caps Lock spatial pointer with tuned glide, Shift clutch, smooth RAF scroll, live highlight, drag, iframe relay, 1-9 bindings, and Frontier OS target handoff (? / Shift+Enter).",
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
  const widgetChips = new Map(); // id -> HTMLElement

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
    if (!payload || typeof payload !== 'object') return;
    lastTarget = { ...payload, timestamp: Date.now() };
    emit('target', lastTarget);
    for (const hooks of registry.values()) {
      if (typeof hooks.onTarget === 'function') {
        try { hooks.onTarget(lastTarget); } catch (_) {}
      }
    }
    try {
      window.dispatchEvent(new CustomEvent('frontier:target', { detail: lastTarget }));
    } catch (_) {}
    setStatus(`Target: ${payload.label || payload.tag || 'element'}`);
    render();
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
      setStatus(`Active: ${widget.shortName} v${widget.version} (saved)`);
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

    const closeBtn = document.createElement('button');
    closeBtn.id = 'close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => { open = false; render(); positionDock(); });
    headEl.append(titleWrap, closeBtn);

    workspacesEl = document.createElement('div');
    workspacesEl.id = 'workspaces';

    targetBarEl = document.createElement('div');
    targetBarEl.id = 'target-bar';

    listEl = document.createElement('div');
    listEl.id = 'list';

    statusEl = document.createElement('div');
    statusEl.id = 'foot';
    statusEl.textContent = 'Drag header or pill · snap to bezel · ? in Keyboard Mouse sends target';

    panel.append(headEl, workspacesEl, targetBarEl, listEl, statusEl);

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
      ignoreSelector: '#close',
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
    if (err) sub.textContent = `Error: ${err}`;
    else if (isLoaded && !remembered) sub.textContent = `v${w.version} · off next refresh`;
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

  /* ---------------- Boot ---------------- */

  function autoLoadConfigured() {
    const { here, global } = getBuckets();
    for (const w of [...here, ...global]) {
      if (isWidgetRememberedOn(w)) loadWidget(w.id, { remember: false });
    }
  }

  function init() {
    ensureUI();
    window.addEventListener('resize', () => {
      positionDock();
      renderWidgetlets();
    }, { passive: true });
    autoLoadConfigured();
  }

  const ui = Object.freeze({
    createOverlay,
    makeDraggable,
    toast: showToast
  });

  const api = Object.freeze({
    version: VERSION,
    manifest: MANIFEST,
    ui,
    storage,
    getBuckets,
    register: registerWidget,
    sendTarget,
    onTarget: (cb) => on('target', cb),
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
      host: hostKey(),
      url: location.href,
      here: getBuckets().here.map(w => w.id),
      global: getBuckets().global.map(w => w.id),
      loaded: [...loaded],
      registered: [...registry.keys()],
      workspaces: allWorkspaces().map(w => w.id),
      widgetlets: { ...getHostState().widgetlets },
      remembered: { ...getHostState().loaded },
      dockPos: getHostState().dockPos || state.dockPos,
      lastTarget,
      errors: Object.fromEntries(errors)
    })
  });

  Object.defineProperty(window, '__frontierOS', { value: api });
  if (document.documentElement) init();
  else document.addEventListener('DOMContentLoaded', init, { once: true });
})();
