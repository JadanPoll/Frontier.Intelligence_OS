// ==UserScript==
// @name         Keyboard Mouse — iPad Safari
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.2.1
// @description  Caps Lock spatial pointer with directional Aim Assist, live target highlight, hover/scroll/drag, cross-iframe relay, and persistent 1-9 element bindings.
// @match        *://*/*
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Keyboard_Mouse.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Keyboard_Mouse.user.js
// @grant        none
// ==/UserScript==
(() => {
  'use strict';
  if (window.__frontierKeyboardMouse) return;

  const VERSION = '0.2.1';
  const IS_TOP = (() => {
    try { return window.top === window.self; } catch (_) { return false; }
  })();
  const MSG_TAG = '__frontierKM';
  const STORAGE_KEY = 'frontier-km-bindings-v1';

  const RATE = 1450;           // CSS px/s² (free-glide)
  const START_SPEED = 110;     // CSS px/s (snappier glide launch)
  const MAX_SPEED = 960;       // CSS px/s
  const PRECISION_SPEED = 95;  // CSS px/s (Shift + Arrow hold)
  const HOLD_THRESHOLD = 210;  // ms: after initial instant snap, holding glides
  const HOVER_THROTTLE = 24;   // ms
  const SCROLL_STEP = 140;     // px per Alt+Arrow tap

  const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const ACTION_SELECTOR = [
    'a[href]', 'button', 'input', 'select', 'textarea', 'label', 'summary',
    '[role="button"]', '[role="link"]', '[role="tab"]', '[role="menuitem"]',
    '[role="option"]', '[role="checkbox"]', '[role="switch"]', '[role="radio"]',
    '[contenteditable="true"]'
  ].join(', ');
  const SNAP_SELECTOR = ACTION_SELECTOR + ', [tabindex]:not([tabindex="-1"]), video, canvas';

  // Pointer state
  const pressed = new Set();
  const arrowDownAt = new Map();
  const arrowHeld = new Set();
  let holdTimer = 0;

  let active = false;
  let hasPositioned = false;
  let x = 0, y = 0, vx = 0, vy = 0, lastFrame = 0, moveSeconds = 0;
  let rafId = 0;
  let anim = null; // { sx, sy, tx, ty, start, dur }
  let capsFallback = false;

  // Interaction state
  let hoveredEl = null;
  let targetEl = null;
  let targetKind = 'plain';
  let targetLabel = 'ready';
  let lastHoverEmit = 0;
  let grabbing = false;
  let dragTarget = null;
  let clickCount = 0;
  let lastTarget = 'no click yet';

  // Cross-frame relay state
  let activeChildFrame = null;     // <iframe> element (top only)
  let inChildFrame = false;        // true when controlled by parent (child only)
  let childStatus = null;          // latest status reported by active iframe

  // UI & bindings state
  let host, shadow, dot, highlightBox, bindingsLayer, badge;
  let peekBindings = false;
  let toastText = '';
  let toastUntil = 0;
  let toastTimer = 0;
  let bindingsCache = null;

  /* ---------------- UI ---------------- */

  function ensureUI() {
    if (host?.isConnected || !document.documentElement) return;
    host = document.createElement('div');
    host.id = 'frontier-keyboard-mouse';
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `
      :host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif}
      #highlight{position:fixed;left:0;top:0;width:0;height:0;box-sizing:border-box;
        border-radius:6px;border:2px solid rgba(16,185,129,.88);
        background:rgba(16,185,129,.09);box-shadow:0 0 0 1px rgba(0,0,0,.35);
        display:none;pointer-events:none;transition:opacity .08s ease}
      #highlight[data-kind="input"]{border-color:rgba(245,158,11,.92);background:rgba(245,158,11,.10)}
      #highlight[data-kind="media"]{border-color:rgba(255,59,107,.88);background:rgba(255,59,107,.08)}
      #highlight[data-kind="iframe"]{border-color:rgba(56,189,248,.92);border-style:dashed;background:rgba(56,189,248,.08)}
      #highlight[data-kind="plain"]{border-color:rgba(255,255,255,.35);background:transparent}
      #highlight[data-kind="drag"]{border-color:rgba(251,146,60,.95);background:rgba(251,146,60,.14)}

      #pointer{position:fixed;left:0;top:0;width:22px;height:22px;box-sizing:border-box;
        border:3px solid #fff;border-radius:50%;background:#ff3b6b;
        box-shadow:0 0 0 2px #101820,0 2px 9px #000b;transform:translate(-50%,-50%);
        display:none;pointer-events:none}
      #pointer:after{content:"";position:absolute;left:50%;top:50%;width:4px;height:4px;
        background:#fff;border-radius:50%;transform:translate(-50%,-50%)}
      #pointer[data-kind="control"]{background:#10b981;border-radius:50%}
      #pointer[data-kind="input"]{background:#f59e0b;width:12px;height:24px;border-radius:5px}
      #pointer[data-kind="input"]:after{width:2px;height:10px;border-radius:1px}
      #pointer[data-kind="media"]{background:#ff3b6b;border-radius:4px;transform:translate(-50%,-50%) rotate(45deg)}
      #pointer[data-kind="iframe"]{background:#0ea5e9;border-style:dashed}
      #pointer[data-kind="drag"]{background:#fb923c;width:26px;height:26px;box-shadow:0 0 0 3px #101820,0 0 14px #fb923caa}

      #bindings-layer{position:fixed;inset:0;display:none;pointer-events:none}
      .bind-box{position:fixed;box-sizing:border-box;border:2px solid #facc15;
        background:rgba(250,204,21,.10);border-radius:6px;box-shadow:0 0 0 1px #0008}
      .bind-pin{position:fixed;transform:translate(-50%,-50%);min-width:22px;height:22px;
        padding:0 5px;border-radius:999px;background:#facc15;color:#111827;
        border:2px solid #111827;box-shadow:0 2px 8px #0009;
        font:800 12px/18px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center}

      #badge{position:fixed;right:12px;top:calc(env(safe-area-inset-top) + 12px);
        max-width:min(78vw,430px);padding:7px 10px;border-radius:9px;
        background:#17212bea;color:#fff;font:600 12px/1.35 -apple-system,BlinkMacSystemFont,sans-serif;
        box-shadow:0 2px 12px #0007;display:none;white-space:normal}
      #badge.on{background:#087e69ed}
      #badge.drag{background:#c2410cf0}
      #badge.off{background:#17212bce;color:#fff;opacity:.82}
      #detail{display:block;font-weight:400;opacity:.9;margin-top:2px;overflow-wrap:anywhere}
      #toast{display:block;font-weight:700;color:#fef08a;margin-top:3px;overflow-wrap:anywhere}
      #legend{display:block;margin-top:5px;padding-top:5px;border-top:1px solid rgba(255,255,255,.22);
        font-weight:500;font-size:11px;line-height:1.45}
      .legend-miss{opacity:.52}
    `;
    highlightBox = document.createElement('div');
    highlightBox.id = 'highlight';
    dot = document.createElement('div');
    dot.id = 'pointer';
    bindingsLayer = document.createElement('div');
    bindingsLayer.id = 'bindings-layer';
    badge = document.createElement('div');
    badge.id = 'badge';
    shadow.append(style, highlightBox, bindingsLayer, dot, badge);
    document.documentElement.appendChild(host);
    paint();
  }

  function showToast(msg, ms = 1800) {
    toastText = msg;
    toastUntil = performance.now() + ms;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (performance.now() >= toastUntil) {
        toastText = '';
        paint();
      }
    }, ms + 20);
    paint();
  }

  function paint() {
    if (!host?.isConnected) ensureUI();
    if (!dot || !badge || !highlightBox) return;

    const showLocalPointer = IS_TOP ? (active && !activeChildFrame) : inChildFrame;
    dot.style.display = showLocalPointer ? 'block' : 'none';
    if (showLocalPointer) {
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      dot.dataset.kind = grabbing ? 'drag' : targetKind;
    }

    if (showLocalPointer && targetEl && targetEl !== document.documentElement && targetEl !== document.body) {
      const r = targetEl.getBoundingClientRect();
      if (r.width >= 2 && r.height >= 2 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth) {
        highlightBox.style.display = 'block';
        highlightBox.style.left = r.left + 'px';
        highlightBox.style.top = r.top + 'px';
        highlightBox.style.width = r.width + 'px';
        highlightBox.style.height = r.height + 'px';
        highlightBox.dataset.kind = grabbing ? 'drag' : targetKind;
      } else {
        highlightBox.style.display = 'none';
      }
    } else {
      highlightBox.style.display = 'none';
    }

    if (!IS_TOP) {
      badge.style.display = 'none';
      bindingsLayer.style.display = 'none';
      return;
    }

    badge.style.display = 'block';
    if (active) {
      badge.className = grabbing ? 'drag' : 'on';
      const mode = grabbing ? 'DRAG ON' : (activeChildFrame ? 'KEY MOUSE (IFRAME)' : 'KEY MOUSE ON');
      const liveInfo = activeChildFrame && childStatus ? childStatus.label : targetLabel;
      const hint = grabbing
        ? 'arrows drag · G/Return drops'
        : 'tap arrows snap · hold glide · Shift+1-9 bind · Shift+S peek';
      badge.textContent = '';
      const head = document.createTextNode(`${mode} · ${hint} · v${VERSION}`);
      badge.appendChild(head);
      const detail = document.createElement('span');
      detail.id = 'detail';
      detail.textContent = 'Target: ' + liveInfo;
      badge.appendChild(detail);

      if (toastText && performance.now() < toastUntil) {
        const toast = document.createElement('span');
        toast.id = 'toast';
        toast.textContent = toastText;
        badge.appendChild(toast);
      }

      if (peekBindings) renderBindingsOverlay();
      else bindingsLayer.style.display = 'none';
    } else {
      badge.className = 'off';
      badge.textContent = '⌖ Keyboard Mouse · v' + VERSION;
      bindingsLayer.style.display = 'none';
    }
  }

  /* ---------------- Target Classification ---------------- */

  function label(el) {
    if (!el || el === document.documentElement) return 'page';
    const tag = (el.tagName || 'node').toLowerCase();
    const aria = el.getAttribute?.('aria-label');
    if (aria) return (tag + ' "' + aria.trim().slice(0, 48) + '"').slice(0, 120);
    const id = el.id ? '#' + String(el.id).slice(0, 40) : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    const role = el.getAttribute?.('role');
    return (tag + id + cls + (role ? '[role=' + role + ']' : '')).slice(0, 120);
  }

  function isTypingElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image'].includes(t);
    }
    return false;
  }

  function classifyElement(el) {
    if (!el || el === document.documentElement || el === document.body) {
      return { kind: 'plain', target: null, label: 'page' };
    }
    const iframe = el.closest?.('iframe');
    if (iframe) return { kind: 'iframe', target: iframe, label: label(iframe) };

    const media = el.closest?.('canvas, video, object, embed');
    if (media) return { kind: 'media', target: media, label: label(media) };

    const action = el.closest?.(ACTION_SELECTOR);
    if (action) {
      if (isTypingElement(action)) return { kind: 'input', target: action, label: label(action) };
      return { kind: 'control', target: action, label: label(action) };
    }
    return { kind: 'plain', target: el, label: label(el) };
  }

  function hitTest() {
    return document.elementFromPoint(x, y);
  }

  /* ---------------- Synthetic Events ---------------- */

  function mouseInit(buttons = 0) {
    return {
      bubbles: true, cancelable: true, composed: true, view: window,
      clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons
    };
  }

  function dispatchPointer(el, type, init) {
    if (!el?.isConnected) return;
    try {
      if (typeof PointerEvent === 'function') {
        el.dispatchEvent(new PointerEvent(type, {
          ...init, pointerId: 1, pointerType: 'mouse', isPrimary: true
        }));
      }
    } catch (_) {}
  }

  function dispatchMouse(el, type, init) {
    if (!el?.isConnected) return;
    try {
      el.dispatchEvent(new MouseEvent(type, init));
    } catch (_) {}
  }

  function updateHover(forceMove = false) {
    const el = hitTest();
    const now = performance.now();
    const buttons = grabbing ? 1 : 0;

    if (el !== hoveredEl) {
      const leaveInit = mouseInit(buttons);
      if (hoveredEl?.isConnected) {
        dispatchPointer(hoveredEl, 'pointerout', leaveInit);
        dispatchMouse(hoveredEl, 'mouseout', leaveInit);
        dispatchPointer(hoveredEl, 'pointerleave', { ...leaveInit, bubbles: false });
        dispatchMouse(hoveredEl, 'mouseleave', { ...leaveInit, bubbles: false });
      }
      if (el?.isConnected) {
        dispatchPointer(el, 'pointerover', leaveInit);
        dispatchMouse(el, 'mouseover', leaveInit);
        dispatchPointer(el, 'pointerenter', { ...leaveInit, bubbles: false });
        dispatchMouse(el, 'mouseenter', { ...leaveInit, bubbles: false });
      }
      hoveredEl = el;
    }

    if (forceMove || now - lastHoverEmit >= HOVER_THROTTLE) {
      lastHoverEmit = now;
      const moveInit = mouseInit(buttons);
      if (grabbing && dragTarget?.isConnected) {
        dispatchPointer(dragTarget, 'pointermove', moveInit);
        dispatchMouse(dragTarget, 'mousemove', moveInit);
      }
      if (el?.isConnected && el !== dragTarget) {
        dispatchPointer(el, 'pointermove', moveInit);
        dispatchMouse(el, 'mousemove', moveInit);
      }
    }

    const info = classifyElement(el);
    targetEl = info.target || el;
    targetKind = info.kind;
    targetLabel = info.label;

    if (!IS_TOP && inChildFrame) {
      postToParent({ type: 'status', kind: targetKind, label: targetLabel });
    }
  }

  function dispatchAt(el) {
    if (!el?.isConnected) return false;
    const down = mouseInit(1);
    const up = mouseInit(0);
    try {
      dispatchPointer(el, 'pointerdown', down);
      dispatchMouse(el, 'mousedown', down);
      dispatchPointer(el, 'pointerup', up);
      dispatchMouse(el, 'mouseup', up);
      dispatchMouse(el, 'click', { ...up, detail: 1 });
      return true;
    } catch (_) {
      return false;
    }
  }

  function clickAtPointer() {
    if (grabbing) {
      endGrab();
      return;
    }
    const el = hitTest();
    clickCount++;
    if (!el) {
      lastTarget = 'no element at pointer';
      paint();
      return;
    }
    const coordinateSurface = el.closest?.('canvas, video, iframe, object, embed');
    const action = coordinateSurface ? null : el.closest?.(ACTION_SELECTOR);
    if (action) {
      lastTarget = label(el) + ' → ' + label(action) + '.click()';
      try {
        if (isTypingElement(action)) action.focus?.({ preventScroll: true });
        action.click();
      } catch (_) {
        lastTarget += ' · activation failed';
      }
    } else {
      lastTarget = label(el) + (coordinateSurface?.tagName === 'IFRAME'
        ? ' · frame boundary' : ' → coordinate event sequence');
      if (!dispatchAt(el)) lastTarget += ' · dispatch failed';
    }
    updateHover(true);
    paint();
  }

  function toggleGrab() {
    if (grabbing) endGrab();
    else startGrab();
  }

  function startGrab() {
    const el = hitTest();
    if (!el) return;
    grabbing = true;
    dragTarget = el;
    const down = mouseInit(1);
    dispatchPointer(el, 'pointerdown', down);
    dispatchMouse(el, 'mousedown', down);
    showToast('Grabbing ' + label(el), 1400);
    paint();
  }

  function endGrab() {
    if (!grabbing) return;
    const up = mouseInit(0);
    const el = hitTest();
    if (dragTarget?.isConnected) {
      dispatchPointer(dragTarget, 'pointerup', up);
      dispatchMouse(dragTarget, 'mouseup', up);
    } else if (el?.isConnected) {
      dispatchPointer(el, 'pointerup', up);
      dispatchMouse(el, 'mouseup', up);
    }
    grabbing = false;
    dragTarget = null;
    showToast('Released', 900);
    paint();
  }

  /* ---------------- Container-Aware Scroll ---------------- */

  function findScrollable(el, dx, dy) {
    let cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const st = getComputedStyle(cur);
      const canY = dy !== 0 && /(auto|scroll|overlay)/.test(st.overflowY) && cur.scrollHeight > cur.clientHeight + 2;
      const canX = dx !== 0 && /(auto|scroll|overlay)/.test(st.overflowX) && cur.scrollWidth > cur.clientWidth + 2;
      if (canY || canX) {
        const roomDown = dy > 0 && cur.scrollTop + cur.clientHeight < cur.scrollHeight - 1;
        const roomUp = dy < 0 && cur.scrollTop > 1;
        const roomRight = dx > 0 && cur.scrollLeft + cur.clientWidth < cur.scrollWidth - 1;
        const roomLeft = dx < 0 && cur.scrollLeft > 1;
        if (roomDown || roomUp || roomRight || roomLeft) return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function scrollAtPointer(dx, dy) {
    const el = hitTest();
    const container = findScrollable(el, dx, dy);
    if (container) {
      container.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
    } else {
      window.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
    }
    setTimeout(() => {
      updateHover(false);
      paint();
    }, 120);
  }

  /* ---------------- Directional Spatial Snap ("Aim Assist") ---------------- */

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
    return true;
  }

  function snapInDirection(dirX, dirY) {
    const current = hitTest();
    const currentAction = current?.closest?.(SNAP_SELECTOR);
    const nodes = document.querySelectorAll(SNAP_SELECTOR);
    let best = null;
    let bestScore = Infinity;

    for (const el of nodes) {
      if (el === current || el === currentAction) continue;
      if (currentAction && el.contains(currentAction)) continue;
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      const cx = Math.max(4, Math.min(innerWidth - 4, r.left + r.width / 2));
      const cy = Math.max(4, Math.min(innerHeight - 4, r.top + r.height / 2));
      const dx = cx - x;
      const dy = cy - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) continue;

      const primary = dx * dirX + dy * dirY;
      if (primary <= 4) continue; // must be in front of cursor in chosen direction

      const perp = Math.abs(dx * dirY - dy * dirX);
      // Cone filter: prefer targets roughly in front, allow wide cone if nothing else exists
      const conePenalty = perp > primary * 1.45 ? perp * 1.6 : 0;
      const score = primary + perp * 2.2 + conePenalty;

      if (score < bestScore) {
        bestScore = score;
        best = { el, cx, cy };
      }
    }

    if (!best) {
      // Fallback: small nudge so directional input still feels alive at page edges
      x = Math.max(0, Math.min(innerWidth, x + dirX * 28));
      y = Math.max(0, Math.min(innerHeight, y + dirY * 28));
    } else {
      x = best.cx;
      y = best.cy;
    }
    anim = null;
    updateHover(true);
    if (IS_TOP) checkIframeTransfer(dirX, dirY);
    paint();
  }

  /* ---------------- On-Demand RAF Loop ---------------- */

  function scheduleFrame() {
    if (rafId || (!active && !inChildFrame)) return;
    rafId = requestAnimationFrame(frame);
  }

  function direction() {
    let dx = (pressed.has('ArrowRight') ? 1 : 0) - (pressed.has('ArrowLeft') ? 1 : 0);
    let dy = (pressed.has('ArrowDown') ? 1 : 0) - (pressed.has('ArrowUp') ? 1 : 0);
    const mag = Math.hypot(dx, dy);
    if (mag) { dx /= mag; dy /= mag; }
    return [dx, dy];
  }

  let shiftHeld = false;

  function frame(now) {
    rafId = 0;
    if (!active && !inChildFrame) { lastFrame = 0; return; }
    if (!lastFrame) lastFrame = now;
    const dt = Math.max(0.001, Math.min(0.04, (now - lastFrame) / 1000));
    lastFrame = now;

    const [dx, dy] = direction();
    if ((dx || dy) && (arrowHeld.size > 0 || shiftHeld)) {
      moveSeconds += dt;
      const speed = shiftHeld
        ? PRECISION_SPEED
        : Math.min(MAX_SPEED, START_SPEED + RATE * moveSeconds);
      if (shiftHeld) {
        vx = dx * speed;
        vy = dy * speed;
      } else {
        vx += (dx * speed - vx) * Math.min(1, dt * 14);
        vy += (dy * speed - vy) * Math.min(1, dt * 14);
      }
      const nx = x + vx * dt;
      const ny = y + vy * dt;

      if (!IS_TOP && inChildFrame && (nx < 0 || ny < 0 || nx > innerWidth || ny > innerHeight)) {
        postToParent({ type: 'exit', dx: nx < 0 ? -1 : nx > innerWidth ? 1 : 0, dy: ny < 0 ? -1 : ny > innerHeight ? 1 : 0 });
        inChildFrame = false;
        active = false;
        lastFrame = 0;
        paint();
        return;
      }

      x = Math.max(0, Math.min(innerWidth, nx));
      y = Math.max(0, Math.min(innerHeight, ny));
      updateHover(false);
      if (IS_TOP) checkIframeTransfer(dx, dy);
      paint();
      scheduleFrame();
    } else {
      vx = vy = 0;
      moveSeconds = 0;
      lastFrame = 0;
    }
  }

  /* ---------------- Cross-Frame Pointer Relay ---------------- */

  let pendingIframe = null;

  function postToChild(iframe, payload) {
    try {
      iframe?.contentWindow?.postMessage({ [MSG_TAG]: 1, ...payload }, '*');
    } catch (_) {}
  }

  function postToParent(payload) {
    try {
      window.parent?.postMessage({ [MSG_TAG]: 1, ...payload }, '*');
    } catch (_) {}
  }

  function checkIframeTransfer(dx, dy) {
    if (!IS_TOP || grabbing) return;
    const el = hitTest();
    const iframe = el?.closest?.('iframe');
    if (iframe && iframe !== activeChildFrame && iframe !== pendingIframe) {
      const r = iframe.getBoundingClientRect();
      if (r.width >= 20 && r.height >= 20) {
        pendingIframe = iframe;
        const lx = Math.max(2, Math.min(r.width - 2, x - r.left));
        const ly = Math.max(2, Math.min(r.height - 2, y - r.top));
        // Handshake first: only hide top-frame pointer if the iframe actually runs our userscript.
        postToChild(iframe, { type: 'ping', x: lx, y: ly });
      }
    } else if (!iframe && pendingIframe) {
      pendingIframe = null;
    }
    void dx; void dy;
  }

  function exitActiveChild(dx, dy) {
    if (!activeChildFrame) return;
    const r = activeChildFrame.getBoundingClientRect();
    postToChild(activeChildFrame, { type: 'leave' });
    if (dx < 0) x = Math.max(2, r.left - 10);
    else if (dx > 0) x = Math.min(innerWidth - 2, r.right + 10);
    if (dy < 0) y = Math.max(2, r.top - 10);
    else if (dy > 0) y = Math.min(innerHeight - 2, r.bottom + 10);
    activeChildFrame = null;
    pendingIframe = null;
    childStatus = null;
    updateHover(true);
    paint();
  }

  function onMessage(e) {
    const d = e.data;
    if (!d || d[MSG_TAG] !== 1) return;

    if (IS_TOP) {
      if (d.type === 'pong' && pendingIframe && e.source === pendingIframe.contentWindow) {
        activeChildFrame = pendingIframe;
        pendingIframe = null;
        const r = activeChildFrame.getBoundingClientRect();
        const lx = Math.max(2, Math.min(r.width - 2, x - r.left));
        const ly = Math.max(2, Math.min(r.height - 2, y - r.top));
        postToChild(activeChildFrame, { type: 'enter', x: lx, y: ly, active: true });
        paint();
      } else if (d.type === 'status' && activeChildFrame && e.source === activeChildFrame.contentWindow) {
        childStatus = { kind: d.kind, label: d.label };
        paint();
      } else if (d.type === 'exit' && activeChildFrame && e.source === activeChildFrame.contentWindow) {
        exitActiveChild(d.dx || 0, d.dy || 0);
      }
      return;
    }

    // Child frame receives relayed commands from top frame
    if (d.type === 'ping') {
      postToParent({ type: 'pong' });
    } else if (d.type === 'enter') {
      ensureUI();
      inChildFrame = true;
      active = true;
      x = d.x; y = d.y;
      updateHover(true);
      paint();
    } else if (d.type === 'leave') {
      inChildFrame = false;
      active = false;
      pressed.clear();
      arrowHeld.clear();
      anim = null;
      paint();
    } else if (d.type === 'click') {
      clickAtPointer();
    } else if (d.type === 'grab') {
      toggleGrab();
    } else if (d.type === 'scroll') {
      scrollAtPointer(d.dx || 0, d.dy || 0);
    } else if (d.type === 'snap') {
      snapInDirection(d.dx || 0, d.dy || 0);
    } else if (d.type === 'glide') {
      pressed.clear();
      arrowHeld.clear();
      shiftHeld = Boolean(d.shift);
      if (Array.isArray(d.keys)) {
        for (const k of d.keys) {
          pressed.add(k);
          arrowHeld.add(k);
        }
      }
      if (arrowHeld.size > 0) scheduleFrame();
    } else if (d.type === 'nudge') {
      const nx = x + (d.dx || 0);
      const ny = y + (d.dy || 0);
      if (nx < 0 || ny < 0 || nx > innerWidth || ny > innerHeight) {
        postToParent({ type: 'exit', dx: nx < 0 ? -1 : nx > innerWidth ? 1 : 0, dy: ny < 0 ? -1 : ny > innerHeight ? 1 : 0 });
        inChildFrame = false;
        active = false;
        paint();
        return;
      }
      x = nx; y = ny;
      updateHover(true);
      paint();
    }
  }

  /* ---------------- Persistent 1-9 Element Bindings ---------------- */

  function loadBindings() {
    if (bindingsCache) return bindingsCache;
    try {
      const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      bindingsCache = all && typeof all === 'object' ? all : {};
    } catch (_) {
      bindingsCache = {};
    }
    return bindingsCache;
  }

  function saveBindings(map) {
    bindingsCache = map;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function buildSelector(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id && !/^\d/.test(el.id) && el.id.length < 60) {
      return '#' + CSS.escape(el.id);
    }
    const testId = el.getAttribute('data-testid') || el.getAttribute('data-test');
    if (testId) return `${el.tagName.toLowerCase()}[data-testid="${CSS.escape(testId)}"]`;

    const parts = [];
    let cur = el;
    let depth = 0;
    while (cur && cur.nodeType === 1 && cur !== document.body && depth < 5) {
      let part = cur.tagName.toLowerCase();
      if (cur.id && !/^\d/.test(cur.id) && cur.id.length < 48) {
        parts.unshift('#' + CSS.escape(cur.id));
        break;
      }
      const aria = cur.getAttribute('aria-label');
      if (aria && aria.length < 48) {
        part += `[aria-label="${aria.replace(/"/g, '\\"')}"]`;
        parts.unshift(part);
        break;
      }
      const parent = cur.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(s => s.tagName === cur.tagName);
        if (siblings.length > 1) {
          part += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
        }
      }
      parts.unshift(part);
      cur = parent;
      depth++;
    }
    return parts.join(' > ');
  }

  function describeBinding(el) {
    const r = el.getBoundingClientRect();
    const aria = (el.getAttribute?.('aria-label') || '').trim();
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48);
    const testId = el.getAttribute?.('data-testid') || el.getAttribute?.('data-test') || '';
    const role = el.getAttribute?.('role') || '';
    return {
      label: (aria || text || label(el)).slice(0, 60),
      tag: (el.tagName || '').toLowerCase(),
      id: el.id || '',
      testId,
      ariaLabel: aria,
      role,
      text,
      selector: buildSelector(el),
      normX: innerWidth ? Number(((r.left + r.width / 2) / innerWidth).toFixed(4)) : 0.5,
      normY: innerHeight ? Number(((r.top + r.height / 2) / innerHeight).toFixed(4)) : 0.5
    };
  }

  function resolveBinding(b) {
    if (!b) return null;
    try {
      if (b.id) {
        const el = document.getElementById(b.id);
        if (el && isVisible(el)) return el;
      }
      if (b.testId) {
        const el = document.querySelector(`[data-testid="${CSS.escape(b.testId)}"], [data-test="${CSS.escape(b.testId)}"]`);
        if (el && isVisible(el)) return el;
      }
      if (b.ariaLabel) {
        const escaped = b.ariaLabel.replace(/"/g, '\\"');
        const q = (b.tag || '') + `[aria-label="${escaped}"]`;
        const el = document.querySelector(q);
        if (el && isVisible(el)) return el;
      }
      if (b.selector) {
        const el = document.querySelector(b.selector);
        if (el && isVisible(el)) return el;
      }
      if (b.text && b.tag) {
        const candidates = document.querySelectorAll(b.role ? `[role="${CSS.escape(b.role)}"]` : b.tag);
        for (const c of candidates) {
          const ct = (c.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48);
          if (ct === b.text && isVisible(c)) return c;
        }
      }
      if (typeof b.normX === 'number' && typeof b.normY === 'number') {
        const el = document.elementFromPoint(b.normX * innerWidth, b.normY * innerHeight);
        const match = el?.closest?.(b.tag || ACTION_SELECTOR);
        if (match && isVisible(match)) return match;
      }
    } catch (_) {}
    return null;
  }

  function bindSlot(slot) {
    const el = hitTest();
    const target = el?.closest?.(ACTION_SELECTOR) || el;
    if (!target || target === document.documentElement || target === document.body) {
      showToast(`Nothing bindable for [${slot}]`, 1400);
      return;
    }
    const map = { ...loadBindings() };
    map[slot] = describeBinding(target);
    saveBindings(map);
    showToast(`Bound [${slot}] → ${map[slot].label}`, 2000);
    if (peekBindings) renderBindingsOverlay();
  }

  function unbindSlot(slot) {
    const map = { ...loadBindings() };
    if (!map[slot]) {
      showToast(`Slot [${slot}] is empty`, 1200);
      return;
    }
    delete map[slot];
    saveBindings(map);
    showToast(`Cleared [${slot}]`, 1400);
    if (peekBindings) renderBindingsOverlay();
  }

  function triggerSlot(slot) {
    const map = loadBindings();
    const b = map[slot];
    if (!b) {
      showToast(`Slot [${slot}] unbound · Shift+${slot} to bind`, 1600);
      return;
    }
    const el = resolveBinding(b);
    if (!el) {
      showToast(`Slot [${slot}] "${b.label}" not found`, 1800);
      return;
    }
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const r = el.getBoundingClientRect();
    x = Math.max(4, Math.min(innerWidth - 4, r.left + r.width / 2));
    y = Math.max(4, Math.min(innerHeight - 4, r.top + r.height / 2));
    updateHover(true);
    clickAtPointer();
    showToast(`Hit [${slot}] → ${b.label}`, 1200);
  }

  function renderBindingsOverlay() {
    if (!bindingsLayer) return;
    const map = loadBindings();
    const keys = Object.keys(map).sort();
    bindingsLayer.textContent = '';
    bindingsLayer.style.display = 'block';

    const legend = document.createElement('span');
    legend.id = 'legend';
    if (!keys.length) {
      legend.textContent = 'No bindings on this site yet. Point at any button and press Shift+1–9.';
      badge.appendChild(legend);
      return;
    }

    for (const k of keys) {
      const b = map[k];
      const el = resolveBinding(b);
      const line = document.createElement('div');
      if (!el) line.className = 'legend-miss';
      line.textContent = `[${k}] ${b.label}${el ? '' : ' (not visible)'}`;
      legend.appendChild(line);

      if (el) {
        const r = el.getBoundingClientRect();
        const box = document.createElement('div');
        box.className = 'bind-box';
        box.style.left = r.left + 'px';
        box.style.top = r.top + 'px';
        box.style.width = r.width + 'px';
        box.style.height = r.height + 'px';

        const pin = document.createElement('div');
        pin.className = 'bind-pin';
        pin.style.left = Math.max(14, Math.min(innerWidth - 14, r.left + r.width / 2)) + 'px';
        pin.style.top = Math.max(14, Math.min(innerHeight - 14, r.top + 2)) + 'px';
        pin.textContent = k;

        bindingsLayer.append(box, pin);
      }
    }
    badge.appendChild(legend);
  }

  /* ---------------- Activation ---------------- */

  function setActive(on) {
    if (active === on) return;
    active = on;
    pressed.clear();
    arrowDownAt.clear();
    arrowHeld.clear();
    clearTimeout(holdTimer);
    holdTimer = 0;
    vx = vy = 0;
    moveSeconds = 0;
    shiftHeld = false;
    pendingIframe = null;
    anim = null;
    if (grabbing) endGrab();

    if (on) {
      ensureUI();
      if (!hasPositioned) {
        x = Math.max(12, Math.min(innerWidth - 12, innerWidth / 2));
        y = Math.max(12, Math.min(innerHeight - 12, innerHeight / 2));
        hasPositioned = true;
      } else {
        x = Math.max(0, Math.min(innerWidth, x));
        y = Math.max(0, Math.min(innerHeight, y));
      }
      updateHover(true);
    } else {
      peekBindings = false;
      if (activeChildFrame) {
        postToChild(activeChildFrame, { type: 'leave' });
        activeChildFrame = null;
        childStatus = null;
      }
    }
    paint();
  }

  /* ---------------- Keyboard Handling ---------------- */

  function capsState(e) {
    if (e.key === 'CapsLock') {
      if (typeof e.getModifierState === 'function') {
        const reported = e.getModifierState('CapsLock');
        if (e.type === 'keyup') {
          capsFallback = reported;
          setActive(reported);
        } else if (!reported) {
          capsFallback = !capsFallback;
          setActive(capsFallback);
        } else {
          capsFallback = true;
          setActive(true);
        }
      } else {
        capsFallback = !capsFallback;
        setActive(capsFallback);
      }
      e.preventDefault();
      e.stopPropagation();
      return true;
    }
    if (IS_TOP && typeof e.getModifierState === 'function' && e.getModifierState('CapsLock')) {
      capsFallback = true;
      setActive(true);
    }
    return false;
  }

  function arrowVector(key) {
    if (key === 'ArrowLeft') return [-1, 0];
    if (key === 'ArrowRight') return [1, 0];
    if (key === 'ArrowUp') return [0, -1];
    if (key === 'ArrowDown') return [0, 1];
    return [0, 0];
  }

  function onKeyDown(e) {
    if (!IS_TOP) return; // top frame owns keyboard input and relays to active iframe
    if (capsState(e)) return;
    if (!active) return;

    const typing = isTypingElement(document.activeElement);
    if (e.key === 'Escape') {
      if (peekBindings) {
        peekBindings = false;
        paint();
        e.preventDefault(); e.stopPropagation();
        return;
      }
      if (grabbing) {
        endGrab();
        e.preventDefault(); e.stopPropagation();
        return;
      }
      if (typing) {
        document.activeElement.blur?.();
        e.preventDefault(); e.stopPropagation();
        return;
      }
    }

    if (typing) return; // never hijack typing inside inputs/textareas/contenteditable

    // Peek all bound elements on this page: Shift + S or 0
    if ((e.shiftKey && e.code === 'KeyS') || (!e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'Digit0')) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) {
        peekBindings = !peekBindings;
        paint();
      }
      return;
    }

    // Bind / Unbind / Trigger persistent slots 1–9 (uses e.code so Shift+Digit works on all layouts)
    const digitMatch = /^Digit([1-9])$/.exec(e.code || '');
    if (digitMatch && !e.metaKey && !e.ctrlKey) {
      const slot = digitMatch[1];
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (e.shiftKey && e.altKey) unbindSlot(slot);
      else if (e.shiftKey) bindSlot(slot);
      else triggerSlot(slot);
      return;
    }

    // Toggle Grab / Drag mode: G
    if (e.code === 'KeyG' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) {
        if (activeChildFrame) postToChild(activeChildFrame, { type: 'grab' });
        else toggleGrab();
      }
      return;
    }

    // Arrow keys: Alt=scroll, Shift=precision nudge, tap=Aim Assist snap, hold=free-glide
    if (ARROW_KEYS.has(e.key)) {
      e.preventDefault(); e.stopPropagation();
      const [dx, dy] = arrowVector(e.key);

      // Option/Alt + Arrow: container-aware scroll under pointer
      if (e.altKey && !e.shiftKey) {
        if (activeChildFrame) postToChild(activeChildFrame, { type: 'scroll', dx: dx * SCROLL_STEP, dy: dy * SCROLL_STEP });
        else scrollAtPointer(dx * SCROLL_STEP, dy * SCROLL_STEP);
        return;
      }

      // Shift + Arrow: 1px precision micro-nudge on tap, slow constant glide on hold
      shiftHeld = true;
      if (e.shiftKey) {
        clearTimeout(holdTimer);
        holdTimer = 0;
        if (!e.repeat) {
          if (activeChildFrame) {
            postToChild(activeChildFrame, { type: 'nudge', dx, dy });
          } else {
            x = Math.max(0, Math.min(innerWidth, x + dx));
            y = Math.max(0, Math.min(innerHeight, y + dy));
            updateHover(true);
            paint();
          }
        }
        pressed.add(e.key);
        arrowHeld.add(e.key);
        if (activeChildFrame) {
          postToChild(activeChildFrame, { type: 'glide', keys: [...arrowHeld], shift: true });
        } else {
          scheduleFrame();
        }
        return;
      }

      shiftHeld = false;
      const isNewPress = !pressed.has(e.key);
      pressed.add(e.key);

      // Instant Aim Assist snap on fresh keydown (0ms wait for keyup!)
      // Only snap when not already in free-glide mode.
      if (isNewPress && !e.repeat && arrowHeld.size === 0) {
        arrowDownAt.set(e.key, performance.now());
        if (activeChildFrame) postToChild(activeChildFrame, { type: 'snap', dx, dy });
        else snapInDirection(dx, dy);
      }

      // If OS key-repeat fires, immediately promote into smooth free-glide
      // (fallback if Safari throttled setTimeout).
      if (e.repeat) {
        clearTimeout(holdTimer);
        holdTimer = 0;
        for (const k of pressed) arrowHeld.add(k);
        if (activeChildFrame) {
          postToChild(activeChildFrame, { type: 'glide', keys: [...arrowHeld], shift: false });
        } else {
          scheduleFrame();
        }
        return;
      }

      if (!holdTimer && arrowHeld.size === 0) {
        holdTimer = setTimeout(() => {
          holdTimer = 0;
          if (pressed.size === 0) return;
          for (const k of pressed) arrowHeld.add(k);
          if (activeChildFrame) {
            postToChild(activeChildFrame, { type: 'glide', keys: [...arrowHeld], shift: false });
          } else {
            scheduleFrame();
          }
        }, HOLD_THRESHOLD);
      } else if (arrowHeld.size > 0) {
        arrowHeld.add(e.key);
        if (activeChildFrame) {
          postToChild(activeChildFrame, { type: 'glide', keys: [...arrowHeld], shift: false });
        } else {
          scheduleFrame();
        }
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) {
        if (activeChildFrame) postToChild(activeChildFrame, { type: 'click' });
        else clickAtPointer();
      }
      return;
    }
  }

  function onKeyUp(e) {
    if (!IS_TOP) return;
    if (capsState(e)) return;
    if (!active) return;

    shiftHeld = Boolean(e.shiftKey);
    if (ARROW_KEYS.has(e.key)) {
      e.preventDefault(); e.stopPropagation();
      const wasHeld = arrowHeld.has(e.key);
      pressed.delete(e.key);
      arrowHeld.delete(e.key);
      arrowDownAt.delete(e.key);

      if (pressed.size === 0) {
        clearTimeout(holdTimer);
        holdTimer = 0;
        vx = vy = 0;
        moveSeconds = 0;
      }

      if (wasHeld && activeChildFrame) {
        postToChild(activeChildFrame, { type: 'glide', keys: [...arrowHeld], shift: shiftHeld });
      }
    }
  }

  /* ---------------- Attach ---------------- */

  function attach() {
    ensureUI();
    window.addEventListener('message', onMessage);
    if (IS_TOP) {
      document.addEventListener('keydown', onKeyDown, true);
      document.addEventListener('keyup', onKeyUp, true);
      window.addEventListener('blur', () => {
        pressed.clear(); arrowHeld.clear(); arrowDownAt.clear();
        clearTimeout(holdTimer); holdTimer = 0;
        vx = vy = 0; moveSeconds = 0; anim = null; shiftHeld = false; pendingIframe = null;
        if (activeChildFrame) postToChild(activeChildFrame, { type: 'glide', keys: [], shift: false });
      }, true);
      document.addEventListener('visibilitychange', () => {
        pressed.clear(); arrowHeld.clear(); arrowDownAt.clear();
        clearTimeout(holdTimer); holdTimer = 0;
        vx = vy = 0; moveSeconds = 0; anim = null; shiftHeld = false; pendingIframe = null;
        if (activeChildFrame) postToChild(activeChildFrame, { type: 'glide', keys: [], shift: false });
      }, true);
    }
    window.addEventListener('resize', () => {
      x = Math.min(x, innerWidth);
      y = Math.min(y, innerHeight);
      paint();
    }, { passive: true });
    window.addEventListener('scroll', () => {
      if (active && IS_TOP) {
        updateHover(false);
        paint();
      }
    }, { passive: true, capture: true });
  }

  const api = Object.freeze({
    version: VERSION,
    snapshot: () => ({
      version: VERSION,
      isTop: IS_TOP,
      active,
      grabbing,
      peekBindings,
      pointer: [Math.round(x), Math.round(y)],
      targetKind,
      targetLabel,
      clickCount,
      lastTarget,
      inChildFrame,
      hasActiveChildFrame: Boolean(activeChildFrame),
      bindings: loadBindings(),
      pressed: [...pressed]
    }),
    setActive,
    click: clickAtPointer,
    snap: snapInDirection,
    bind: bindSlot,
    unbind: unbindSlot,
    trigger: triggerSlot,
    togglePeek: () => { peekBindings = !peekBindings; paint(); }
  });
  Object.defineProperty(window, '__frontierKeyboardMouse', { value: api });
  if (document.documentElement) attach();
  else document.addEventListener('DOMContentLoaded', attach, { once: true });
})();
