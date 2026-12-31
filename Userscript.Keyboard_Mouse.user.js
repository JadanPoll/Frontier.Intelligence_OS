// ==UserScript==
// @name         Keyboard Mouse — iPad Safari
// @namespace    https://github.com/JadanPoll/Frontier.Intelligence_OS
// @version      0.1.2
// @description  Use an Apple keyboard's Caps Lock and arrow keys as a visible page pointer.
// @match        *://*/*
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Keyboard_Mouse.user.js
// @downloadURL  https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Keyboard_Mouse.user.js
// @noframes
// @grant        none
// ==/UserScript==
(() => {
  'use strict';
  if (window.__frontierKeyboardMouse) return;

  const VERSION = '0.1.2';
  const RATE = 1450;          // CSS px/s²
  const START_SPEED = 75;     // CSS px/s
  const MAX_SPEED = 920;      // CSS px/s
  const KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const pressed = new Set();
  let active = false;
  let x = 0, y = 0, vx = 0, vy = 0, lastFrame = 0, moveSeconds = 0;
  let capsFallback = false;
  let host, dot, badge;
  let lastTarget = 'no click yet';
  let clickCount = 0;

  function ensureUI() {
    if (host?.isConnected || !document.documentElement) return;
    host = document.createElement('div');
    host.id = 'frontier-keyboard-mouse';
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `
      :host{all:initial}
      #pointer{position:fixed;left:0;top:0;width:22px;height:22px;box-sizing:border-box;
        border:3px solid #fff;border-radius:50%;background:#ff3b6b;
        box-shadow:0 0 0 2px #101820,0 2px 9px #000b;transform:translate(-50%,-50%);
        display:none;pointer-events:none}
      #pointer:after{content:"";position:absolute;left:50%;top:50%;width:4px;height:4px;
        background:#fff;border-radius:50%;transform:translate(-50%,-50%)}
      #badge{position:fixed;right:12px;top:calc(env(safe-area-inset-top) + 12px);
        max-width:min(76vw,420px);padding:7px 10px;border-radius:8px;
        background:#17212bea;color:#fff;font:600 12px/1.35 -apple-system,BlinkMacSystemFont,sans-serif;
        box-shadow:0 2px 10px #0006;display:none;white-space:normal}
      #badge.on{background:#087e69ed}#badge.off{background:#17212bce;color:#fff;opacity:.82}
      #detail{display:block;font-weight:400;opacity:.88;margin-top:2px;overflow-wrap:anywhere}
    `;
    dot = document.createElement('div');
    dot.id = 'pointer';
    badge = document.createElement('div');
    badge.id = 'badge';
    shadow.append(style, dot, badge);
    document.documentElement.appendChild(host);
    paint();
  }

  function paint() {
    if (!host?.isConnected) ensureUI();
    if (!dot || !badge) return;
    dot.style.display = active ? 'block' : 'none';
    badge.style.display = 'block';
    badge.className = active ? 'on' : 'off';
    if (active) {
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      badge.innerHTML = 'KEY MOUSE ON · arrows move · Return/Space click · Caps Lock toggles · v' + VERSION +
        '<span id="detail"></span>';
      badge.querySelector('#detail').textContent = 'Under pointer: ' + lastTarget;
    } else {
      badge.textContent = '⌖ Keyboard Mouse · v' + VERSION;
    }
  }

  function label(el) {
    if (!el || el === document.documentElement) return 'page';
    const tag = (el.tagName || 'node').toLowerCase();
    const id = el.id ? '#' + String(el.id).slice(0, 50) : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '';
    const role = el.getAttribute?.('role');
    return (tag + id + cls + (role ? '[role=' + role + ']' : '')).slice(0, 120);
  }

  function hitTest() {
    // The overlay has pointer-events:none, so the browser's actual page hit target
    // remains visible here. Read once at the final pointer coordinates per click.
    return document.elementFromPoint(x, y);
  }

  function dispatchAt(el) {
    if (!el?.isConnected) return false;
    const base = { bubbles: true, cancelable: true, composed: true, view: window,
      clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: 1 };
    const up = { ...base, buttons: 0 };
    // Match the browser's ordinary mouse sequence and preserve the exact hit point.
    // These are synthetic DOM events; sites requiring trusted OS input can reject them.
    try {
      if (typeof PointerEvent === 'function') {
        el.dispatchEvent(new PointerEvent('pointerdown', {
          ...base, pointerId: 1, pointerType: 'mouse', isPrimary: true
        }));
      }
      el.dispatchEvent(new MouseEvent('mousedown', base));
      if (typeof PointerEvent === 'function') {
        el.dispatchEvent(new PointerEvent('pointerup', {
          ...up, pointerId: 1, pointerType: 'mouse', isPrimary: true
        }));
      }
      el.dispatchEvent(new MouseEvent('mouseup', up));
      el.dispatchEvent(new MouseEvent('click', { ...up, detail: 1 }));
      return true;
    } catch (_) {
      return false;
    }
  }

  function click() {
    const el = hitTest();
    clickCount++;
    if (!el) {
      lastTarget = 'no element at pointer';
      paint();
      return;
    }

    // Follow the strategy used by established keyboard-hint navigation:
    // activate ordinary semantic controls through their native DOM click method.
    // Keep coordinate-bearing events for canvas/media surfaces and non-semantic
    // targets where the page may need the actual pointer location.
    const coordinateSurface = el.closest?.('canvas, video, iframe, object, embed');
    const action = coordinateSurface ? null : el.closest?.(
      'a[href], button, input, select, textarea, label, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"]'
    );
    if (action) {
      lastTarget = label(el) + ' → ' + label(action) + '.click()';
      try {
        action.click();
      } catch (_) {
        lastTarget += ' · activation failed';
      }
    } else {
      lastTarget = label(el) + (coordinateSurface?.tagName === 'IFRAME'
        ? ' · frame boundary; inner page is inaccessible' : ' → coordinate event sequence');
      if (!dispatchAt(el)) lastTarget += ' · dispatch failed';
    }
    paint();
  }

  function setActive(on) {
    if (active === on) return;
    active = on;
    pressed.clear();
    vx = vy = 0;
    if (on) {
      ensureUI();
      x = Math.max(12, Math.min(innerWidth - 12, innerWidth / 2));
      y = Math.max(12, Math.min(innerHeight - 12, innerHeight / 2));
    }
    paint();
    if (on) { lastFrame = 0; requestAnimationFrame(frame); }
  }

  function direction() {
    let dx = (pressed.has('ArrowRight') ? 1 : 0) - (pressed.has('ArrowLeft') ? 1 : 0);
    let dy = (pressed.has('ArrowDown') ? 1 : 0) - (pressed.has('ArrowUp') ? 1 : 0);
    const mag = Math.hypot(dx, dy);
    if (mag) { dx /= mag; dy /= mag; }
    return [dx, dy];
  }

  function frame(now) {
    if (!active) { lastFrame = 0; return; }
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(0.04, (now - lastFrame) / 1000);
    lastFrame = now;
    const [dx, dy] = direction();
    if (dx || dy) {
      moveSeconds += dt;
      const speed = Math.min(MAX_SPEED, START_SPEED + RATE * moveSeconds);
      // Ease from the current velocity while keeping diagonal speed normalized.
      vx += (dx * speed - vx) * Math.min(1, dt * 12);
      vy += (dy * speed - vy) * Math.min(1, dt * 12);
      x = Math.max(0, Math.min(innerWidth, x + vx * dt));
      y = Math.max(0, Math.min(innerHeight, y + vy * dt));
      paint();
    } else {
      vx = vy = 0;
      moveSeconds = 0;
    }
    requestAnimationFrame(frame);
  }

  function capsState(e) {
    if (e.key === 'CapsLock') {
      if (typeof e.getModifierState === 'function') {
        const reported = e.getModifierState('CapsLock');
        // WebKit can report the previous latch state on keydown; keyup has the
        // settled state. Use keydown as a toggle fallback for unusual keyboards.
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
    if (typeof e.getModifierState === 'function' && e.getModifierState('CapsLock')) {
      capsFallback = true;
      setActive(true);
    }
    return false;
  }

  function onKeyDown(e) {
    if (capsState(e)) return;
    if (!active) return;
    if (KEYS.has(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      pressed.add(e.key);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) click();
      return;
    }
  }

  function onKeyUp(e) {
    if (capsState(e)) return;
    if (!active) return;
    if (KEYS.has(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      pressed.delete(e.key);
    }
  }

  function attach() {
    ensureUI();
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', () => { pressed.clear(); vx = vy = 0; }, true);
    window.addEventListener('resize', () => {
      x = Math.min(x, innerWidth);
      y = Math.min(y, innerHeight);
      paint();
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      pressed.clear();
      vx = vy = 0;
    }, true);
    requestAnimationFrame(frame);
  }

  const api = Object.freeze({
    version: VERSION,
    snapshot: () => ({
      version: VERSION, active, pointer: [Math.round(x), Math.round(y)],
      clickCount, lastTarget, pressed: [...pressed]
    }),
    setActive,
    click
  });
  Object.defineProperty(window, '__frontierKeyboardMouse', { value: api });
  if (document.documentElement) attach();
  else document.addEventListener('DOMContentLoaded', attach, { once: true });
})();
