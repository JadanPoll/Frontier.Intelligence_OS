// ==UserScript==
// @name         ChatGPT Network Boundary Probe
// @namespace    pocket-local
// @version      0.1.1
// @match        https://chatgpt.com/*
// @run-at       document-start
// @inject-into  page
// @weight       999
// @grant        none
// ==/UserScript==
(() => {
  'use strict';
  const VERSION = '0.1.1', MAX = 600;
  const events = [], bodies = new WeakMap(), readers = new WeakMap(), responses = new WeakMap(), undo = [];
  let seq = 0, active = true, panel, dropped = 0;
  const counts = Object.create(null);
  const startedAt = performance.now();
  const now = () => Math.round(performance.now() * 10) / 10;
  function record(type, fields = {}) {
    if (!active) return;
    counts[type] = (counts[type] || 0) + 1;
    if (events.length === MAX) { events.shift(); dropped++; }
    events.push({t: now(), type, ...fields});
  }
  // Keep only code asset names and positions. No full stack URLs or query strings.
  function stack() {
    return String(new Error().stack || '').split('\n').flatMap(line => {
      const m = line.match(/([\w.-]+\.(?:js|mjs))(?::(\d+))(?::(\d+))?/);
      return m ? [`${m[1]}:${m[2]}:${m[3] || '?'}`] : [];
    }).slice(0, 8);
  }
  // Only coarse route families. Never store URL parameters, IDs, headers or content.
  function route(input) {
    try {
      const u = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
      if (u.protocol === 'data:') return 'local-self-test';
      if (u.origin !== location.origin) return 'cross-origin';
      const p = u.pathname.toLowerCase();
      if (/\/conversation(?:s)?(?:\/|$)/.test(p)) return 'conversation';
      if (/\/models(?:\/|$)/.test(p)) return 'models';
      if (/\/project(?:s)?(?:\/|$)/.test(p)) return 'projects';
      if (/\/files(?:\/|$)/.test(p)) return 'files';
      if (/\.(?:js|mjs)$/.test(p)) return 'script';
      return 'other same-origin';
    } catch { return 'unknown'; }
  }
  function hook(obj, key, make) {
    try {
      const original = obj[key];
      if (typeof original !== 'function') return;
      const replacement = make(original);
      obj[key] = replacement;
      if (obj[key] !== replacement) throw Error('assignment failed');
      undo.push(() => { if (obj[key] === replacement) obj[key] = original; });
      record('hook', {key, installed: true});
    } catch { record('hook', {key, installed: false}); }
  }
  hook(window, 'fetch', original => function (...args) {
    if (!active) return Reflect.apply(original, this, args);
    const id = ++seq, kind = route(args[0]);
    record('fetch.start', {id, kind, stack: stack()});
    const result = Reflect.apply(original, this, args);
    result.then(r => {
      if (!active) return;
      try {
        responses.set(r, id);
        if (r.body) bodies.set(r.body, id);
        record('fetch.headers', {id, status: r.status});
      } catch { record('probe.error', {id, stage: 'response'}); }
    }, () => record('fetch.reject', {id}));
    return result;
  });
  for (const key of ['json', 'text', 'arrayBuffer']) hook(Response.prototype, key, original => function (...args) {
    const id = responses.get(this);
    if (!active || id === undefined) return Reflect.apply(original, this, args);
    record('body.start', {id, method: key, stack: stack()});
    const p = Reflect.apply(original, this, args);
    p.then(() => record('body.done', {id, method: key}), () => record('body.reject', {id, method: key}));
    return p;
  });
  if (typeof ReadableStream !== 'undefined') hook(ReadableStream.prototype, 'getReader', original => function (...args) {
    const reader = Reflect.apply(original, this, args), id = bodies.get(this);
    if (active && id !== undefined) {
      readers.set(reader, {id, reads: 0});
      record('stream.reader', {id, stack: stack()});
    }
    return reader;
  });
  for (const ctor of [window.ReadableStreamDefaultReader, window.ReadableStreamBYOBReader]) {
    if (!ctor) continue;
    hook(ctor.prototype, 'read', original => function (...args) {
      const state = readers.get(this), p = Reflect.apply(original, this, args);
      if (active && state) p.then(r => {
        if (r.done) record('stream.done', {id: state.id, reads: state.reads});
        else if (++state.reads === 1) record('stream.first', {id: state.id});
      }, () => record('stream.reject', {id: state.id}));
      return p;
    });
  }
  let po;
  try {
    po = new PerformanceObserver(list => {
      for (const e of list.getEntries()) if (['fetch', 'xmlhttprequest', 'beacon'].includes(e.initiatorType)) {
        record('resource', {kind: route(e.name), initiator: e.initiatorType, start: Math.round(e.startTime), end: Math.round(e.responseEnd)});
      }
    });
    po.observe({type: 'resource', buffered: true});
  } catch { record('resource.unavailable'); }
  // Count only assistant DOM mutation batches, not message text.
  let mo, pending = false;
  function attach() {
    if (!document.body || panel) return;
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;right:12px;top:80px;z-index:2147483647;background:white;color:black;border:1px solid #777;border-radius:8px;padding:5px;display:flex;gap:5px;font:12px system-ui';
    function button(label, fn) { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; panel.append(b); }
    const label = document.createElement('span'); label.textContent = 'Probe ' + VERSION; panel.append(label);
    function realmEvidence() {
      const nodes = document.querySelectorAll('main, main *, [data-message-author-role]');
      let inspected = 0, reactMarkers = 0;
      for (const node of nodes) {
        if (++inspected > 300) break;
        if (Object.getOwnPropertyNames(node).some(k => /^__react(?:Fiber|Props|Container)\$/.test(k))) reactMarkers++;
      }
      return {inspected: Math.min(inspected, 300), reactMarkers};
    }
    function report() { return JSON.stringify({version: VERSION, requestedContext: 'page', origin: location.origin, counts, realmEvidence: realmEvidence(), dropped, events}, null, 2); }
    button('Mark', () => record('user.mark'));
    button('Self-test', async () => {
      record('selftest.start');
      const before = counts['fetch.start'] || 0;
      try {
        const r = await fetch('data:application/json,%7B%22ok%22%3Atrue%7D');
        const data = await r.json();
        record('selftest.done', {ok: data.ok === true, hookObserved: (counts['fetch.start'] || 0) > before, realmEvidence: realmEvidence()});
      } catch { record('selftest.failed'); }
    });
    button('Copy report', async () => {
      const data = report();
      try { await navigator.clipboard.writeText(data); } catch {
        const t = document.createElement('textarea'); t.value = data; t.style.cssText = 'position:fixed;inset:10%;width:80%;height:70%;z-index:2147483647'; document.body.append(t); t.select();
      }
    });
    button('Stop', () => { active = false; po?.disconnect(); mo?.disconnect(); undo.reverse().forEach(f => {try { f(); } catch {}}); panel.style.borderColor = 'gray'; });
    document.body.append(panel);
    mo = new MutationObserver(records => {
      if (!active || pending) return;
      const relevant = records.some(r => { const e = r.target.nodeType === 1 ? r.target : r.target.parentElement; return e?.closest('[data-message-author-role="assistant"],[data-response-body]'); });
      if (relevant) { pending = true; record('assistant.dom'); requestAnimationFrame(() => {pending = false;}); }
    });
    mo.observe(document.body, {subtree:true, childList:true, characterData:true});
    record('ui.ready');
  }
  record('probe.start', {readyState: document.readyState, startedAt: Math.round(startedAt), earlierResourceCount: performance.getEntriesByType('resource').filter(e => e.startTime < startedAt).length, requestedContext: 'page'});
  if (document.body) attach(); else document.addEventListener('DOMContentLoaded', attach, {once:true});
})();
