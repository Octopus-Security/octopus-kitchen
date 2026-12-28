'use strict';
// Cooking mode (views/cook.ejs): Shop → Prep → Cook, one step at a time.
// Everything is kept on this device in localStorage per recipe: the tab, the
// step, the servings, every tick and any running timer, so a reload, a locked
// phone or a closed tab picks up where you were.
(function () {
  const root = document.getElementById('cook');
  if (!root) return;
  const id = root.getAttribute('data-recipe');
  const base = Number(root.getAttribute('data-servings')) || 0;
  const stepCount = Number(root.getAttribute('data-steps')) || 0;
  const KEY = 'kitchen-cook:' + id;
  const Scale = window.RecipeScale;

  let state = {};
  try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { state = {}; }
  state.checks = state.checks || {};
  state.timers = (state.timers || []).filter(function (t) { return t.end > Date.now() - 10 * 60 * 1000; });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state, function (k, v) { return k === 'el' ? undefined : v; })); } catch (e) { /* private mode: works, just not kept */ } }

  // The method changed since this place was saved. After the step tidy the
  // server says where each screen and step went; any other change starts over.
  const sig = root.getAttribute('data-sig');
  if (sig && state.sig !== sig) {
    const moved = state.sig ? null : JSON.parse(root.getAttribute('data-moved') || 'null');
    if (moved) {
      if (state.step) state.step = moved.screens[state.step] || 0;
      const checks = {};
      Object.keys(state.checks).forEach(function (k) {
        const m = /^add:(\d+):(\d+)$/.exec(k);
        if (!m) checks[k] = 1;
        else if (moved.steps[m[1]]) checks['add:' + moved.steps[m[1]] + ':' + m[2]] = 1;
      });
      state.checks = checks;
    } else if (state.sig) {
      state.step = 0;
      Object.keys(state.checks).forEach(function (k) { if (k.indexOf('add:') === 0) delete state.checks[k]; });
    }
    state.sig = sig; save();
  }

  const $$ = function (sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); };

  // ── Servings ────────────────────────────────────────────────────────────────
  const asked = Number(new URLSearchParams(location.search).get('servings'));
  let servings = asked > 0 && asked <= 500 ? asked : (state.servings || base);
  const servOut = document.getElementById('cook-serv');
  const qtys = $$('.q[data-qty]').map(function (el) {
    return { el: el, nums: Scale ? Scale.parseQuantity(el.getAttribute('data-qty')) : null, unit: el.getAttribute('data-unit') || '' };
  });
  function applyServings() {
    if (!base) return;
    const factor = servings / base;
    qtys.forEach(function (q) {
      const shown = q.nums ? Scale.formatQuantity(q.nums, factor, q.unit) : q.el.getAttribute('data-qty');
      q.el.textContent = [shown, q.unit].filter(Boolean).join(' ');
      q.el.classList.toggle('scaled', !!q.nums && Math.abs(factor - 1) > 1e-9);
    });
    const r = Math.round(servings * 10) / 10;
    if (servOut) servOut.textContent = Number.isInteger(r) ? String(r) : '≈' + r;
    state.servings = servings; save();
  }
  $$('[data-serv]').forEach(function (b) {
    b.addEventListener('click', function () {
      const next = Math.round(servings) + Number(b.getAttribute('data-serv'));
      if (next >= 1 && next <= 500) { servings = next; applyServings(); }
    });
  });

  // ── Ticks ───────────────────────────────────────────────────────────────────
  // A tick in Prep also ticks the same ingredient in Shop: if it is measured
  // out, you have it.
  function syncLabels() {
    $$('input[data-check]').forEach(function (cb) {
      cb.checked = !!state.checks[cb.getAttribute('data-check')];
      cb.closest('li').classList.toggle('done', cb.checked);
    });
    counts();
  }
  $$('input[data-check]').forEach(function (cb) {
    cb.addEventListener('change', function () {
      const k = cb.getAttribute('data-check');
      if (cb.checked) state.checks[k] = 1; else delete state.checks[k];
      if (cb.checked && k.indexOf('prep:') === 0) state.checks['shop:' + k.slice(5)] = 1;
      save(); syncLabels();
    });
  });

  // ── Tabs ────────────────────────────────────────────────────────────────────
  const tabs = $$('[data-tab]');
  function counts() {
    ['shop', 'prep'].forEach(function (t) {
      const boxes = $$('[data-panel="' + t + '"] input[data-check]');
      const done = boxes.filter(function (b) { return b.checked; }).length;
      const btn = root.querySelector('[data-tab="' + t + '"]');
      if (btn) btn.setAttribute('data-count', boxes.length ? done + '/' + boxes.length : '');
    });
  }
  function showTab(name) {
    state.tab = name; save();
    tabs.forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === name)); });
    $$('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== name; });
    if (name === 'cook') { showStep(state.step || 0); wake(); }
    window.scrollTo(0, 0);
  }
  tabs.forEach(function (b) { b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); }); });
  $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { showTab(b.getAttribute('data-go')); }); });

  // ── Steps ───────────────────────────────────────────────────────────────────
  const cards = $$('.step-card');
  const prev = document.getElementById('step-prev');
  const next = document.getElementById('step-next');
  const pos = document.getElementById('step-pos');
  function showStep(n) {
    n = Math.max(0, Math.min(stepCount, n));
    state.step = n; save();
    cards.forEach(function (c) { c.hidden = Number(c.getAttribute('data-step')) !== n; });
    prev.disabled = n === 0;
    next.hidden = n === stepCount;
    next.textContent = n === stepCount - 1 ? 'Finish →' : 'Next →';
    pos.textContent = n < stepCount ? (n + 1) + ' / ' + stepCount : '✓';
    window.scrollTo(0, 0);
  }
  prev.addEventListener('click', function () { showStep(state.step - 1); });
  next.addEventListener('click', function () { showStep(state.step + 1); });
  document.addEventListener('keydown', function (e) {
    if (state.tab !== 'cook' || e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight') showStep(state.step + 1);
    if (e.key === 'ArrowLeft') showStep(state.step - 1);
  });
  // Swipe left/right between steps; mostly-vertical drags are scrolling.
  let touch = null;
  root.addEventListener('touchstart', function (e) { touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  root.addEventListener('touchend', function (e) {
    if (!touch || state.tab !== 'cook') return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) showStep(state.step + (dx < 0 ? 1 : -1));
  }, { passive: true });

  const reset = document.getElementById('cook-reset');
  if (reset) reset.addEventListener('click', async function () {
    if (!await window.oDialog.confirm({ title: 'Start this recipe again?', body: 'This clears every tick and timer and goes back to the shopping list.', confirmLabel: 'Start again', danger: true })) return;
    state = { checks: {}, timers: [], servings: servings, sig: sig };
    save(); syncLabels(); renderTimers(); showTab('shop');
  });

  // ── Shopping list copy ──────────────────────────────────────────────────────
  const copyShop = document.getElementById('copy-shop');
  if (copyShop) copyShop.addEventListener('click', function () {
    const lines = $$('[data-panel="shop"] li').filter(function (li) { return !li.querySelector('input').checked; })
      .map(function (li) { return '- ' + li.querySelector('.q').textContent.trim() + ' ' + li.querySelector('.n').textContent.trim(); });
    const text = (document.querySelector('.cook-head h1').textContent.trim()) + '\n' + (lines.join('\n') || '(nothing left to buy)');
    const label = copyShop.textContent;
    const done = function (ok) { copyShop.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(function () { copyShop.textContent = label; }, 1500); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    else done(false);
  });

  // ── Timers ──────────────────────────────────────────────────────────────────
  // Kept as end times, so they survive a reload or a locked screen.
  const tray = document.getElementById('timer-tray');
  let audio;
  function beep() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach(function (t) {
        const o = audio.createOscillator(); const g = audio.createGain();
        o.connect(g); g.connect(audio.destination);
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.001, audio.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.3);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.3);
      });
    } catch (e) { /* audio blocked: the flash still shows */ }
    if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
  }
  function fmt(s) {
    s = Math.max(0, Math.ceil(s));
    const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
  }
  function renderTimers() {
    tray.innerHTML = '';
    state.timers.forEach(function (t) {
      const el = document.createElement('div');
      el.className = 'tray-timer';
      el.innerHTML = '<span class="tl"></span><span class="tc"></span>'
        + '<button type="button" class="mini" data-add>+1 min</button><button type="button" class="mini" data-x aria-label="Dismiss timer">✕</button>';
      el.querySelector('.tl').textContent = t.label;
      el.querySelector('[data-add]').addEventListener('click', function () {
        t.end = Math.max(t.end, Date.now()) + 60000; t.rang = false; save(); tick();
      });
      el.querySelector('[data-x]').addEventListener('click', function () {
        state.timers = state.timers.filter(function (o) { return o !== t; }); save(); renderTimers();
      });
      t.el = el;
      tray.appendChild(el);
    });
    tick();
  }
  function tick() {
    const now = Date.now();
    state.timers.forEach(function (t) {
      if (!t.el) return;
      const left = (t.end - now) / 1000;
      t.el.querySelector('.tc').textContent = left > 0 ? fmt(left) + (t.max ? ' (check)' : '') : 'Done';
      t.el.classList.toggle('ring', left <= 0);
      if (left <= 0 && !t.rang) { t.rang = true; save(); beep(); }
    });
  }
  $$('[data-timer]').forEach(function (b) {
    b.addEventListener('click', function () {
      const sec = Number(b.getAttribute('data-timer'));
      const max = Number(b.getAttribute('data-timer-max'));
      state.timers.push({ label: b.getAttribute('data-label') + ' · ' + b.textContent.replace('⏱', '').trim(), end: Date.now() + sec * 1000, max: max > sec, rang: false });
      save(); renderTimers();
      if (audio === undefined) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
    });
  });
  setInterval(tick, 500);

  // ── Keep the screen on while cooking ────────────────────────────────────────
  let lock = null;
  function wake() {
    if (!('wakeLock' in navigator) || lock || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function (l) {
      lock = l;
      document.getElementById('cook-wake').hidden = false;
      l.addEventListener('release', function () { lock = null; });
    }).catch(function () { /* low battery or not allowed: fine */ });
  }
  document.addEventListener('visibilitychange', function () { if (state.tab === 'cook') wake(); tick(); });

  applyServings();
  syncLabels();
  renderTimers();
  showTab(state.tab || 'shop');
})();
