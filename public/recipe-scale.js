'use strict';
// Servings slider on a recipe page. Every ingredient quantity is rendered with
// its original value in data-qty; moving the slider rewrites the shown amount
// as original × (chosen servings ÷ recipe servings). "Scale to what I have"
// sets the same factor from one ingredient: 4 lb of beef in a 1½ lb recipe.
// A quantity that is not a number ("to taste") is left exactly as written.
(function (root) {
  const FRACTIONS = { '⅛': 0.125, '¼': 0.25, '⅓': 1 / 3, '⅜': 0.375, '½': 0.5, '⅝': 0.625,
    '⅔': 2 / 3, '¾': 0.75, '⅞': 0.875 };
  const GLYPHS = [[0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'],
    [0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞']];
  const MEASURES = /^(tsp|tbsp|teaspoons?|tablespoons?|cups?)$/i;

  // One amount: "1½", "¾", "1 1/2", "1/2", "1.5", "12". null when not a number.
  function parseAmount(s) {
    let t = String(s == null ? '' : s).trim();
    if (!t) return null;
    let total = 0;
    const glyph = t.slice(-1);
    if (FRACTIONS[glyph] !== undefined) { total += FRACTIONS[glyph]; t = t.slice(0, -1).trim(); if (!t) return total; }
    let m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(t);
    if (m && +m[3]) return total + (+m[1]) + (+m[2]) / (+m[3]);
    m = /^(\d+)\/(\d+)$/.exec(t);
    if (m && +m[2]) return total + (+m[1]) / (+m[2]);
    if (/^\d+(\.\d+)?$/.test(t) || /^\.\d+$/.test(t)) return total + Number(t);
    return null;
  }

  // A quantity: one amount, or a range "2-3". null when not scalable.
  function parseQuantity(s) {
    const t = String(s == null ? '' : s).trim();
    const parts = t.split(/\s*[-–]\s*/);
    if (parts.length > 2) return null;
    const nums = parts.map(parseAmount);
    return nums.every(function (n) { return n !== null && n > 0; }) ? nums : null;
  }

  // Kitchen-friendly: ⅛ steps for spoons and cups, ¼ steps otherwise, whole
  // numbers from 10 up. Never rounds a real amount down to nothing.
  function formatAmount(n, unit) {
    if (n >= 10) return String(Math.round(n));
    const step = MEASURES.test(String(unit || '').trim()) ? 8 : 4;
    let whole = Math.floor(n);
    const frac = n - whole;
    // Candidates: every 1/step, plus thirds (⅓ cup reads better than ⅜).
    const cands = [[0, ''], [1, ''], [1 / 3, '⅓'], [2 / 3, '⅔']].concat(GLYPHS.filter(function (g) {
      return Number.isInteger(Math.round(g[0] * 1e6) / 1e6 * step);
    }));
    let best = cands[0];
    cands.forEach(function (g) { if (Math.abs(frac - g[0]) < Math.abs(frac - best[0]) - 1e-9) best = g; });
    if (best[0] === 1) { whole += 1; best = [0, '']; }
    if (whole === 0 && !best[1]) return step === 8 ? '⅛' : '¼';
    return (whole ? String(whole) : '') + best[1];
  }

  function formatQuantity(nums, factor, unit) {
    return nums.map(function (n) { return formatAmount(n * factor, unit); }).join('-');
  }

  const api = { parseAmount: parseAmount, parseQuantity: parseQuantity, formatAmount: formatAmount, formatQuantity: formatQuantity };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.RecipeScale = api; // cook-mode.js uses the same arithmetic

  const box = document.getElementById('recipe-scale');
  if (!box) return;
  const base = Number(box.getAttribute('data-servings'));
  if (!(base > 0)) return;
  const slider = box.querySelector('input[type=range]');
  const out = box.querySelector('output');
  const reset = box.querySelector('[data-scale-reset]');
  const pick = box.querySelector('select');
  const have = box.querySelector('input.scale-have');
  const haveUnit = box.querySelector('[data-have-unit]');
  const note = box.querySelector('[data-scale-note]');
  const rows = Array.prototype.slice.call(document.querySelectorAll('.ingredients .qty[data-qty]'));

  rows.forEach(function (el, i) {
    el._nums = parseQuantity(el.getAttribute('data-qty'));
    el._unit = el.getAttribute('data-unit') || '';
    if (el._nums && pick) {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = el.closest('li').querySelector('.name').textContent.trim();
      pick.appendChild(opt);
    }
  });

  function servingsLabel(s) {
    const r = Math.round(s * 10) / 10;
    return Number.isInteger(r) ? String(r) : '≈' + r;
  }

  function apply(servings) {
    const factor = servings / base;
    rows.forEach(function (el) {
      const shown = el._nums ? formatQuantity(el._nums, factor, el._unit) : el.getAttribute('data-qty');
      el.textContent = [shown, el._unit].filter(Boolean).join(' ');
      el.classList.toggle('scaled', !!el._nums && Math.abs(factor - 1) > 1e-9);
    });
    out.textContent = servingsLabel(servings);
    const cook = document.getElementById('cook-link');
    if (cook) cook.href = cook.pathname + (Math.abs(factor - 1) > 1e-9 ? '?servings=' + Math.round(servings * 100) / 100 : '');
    if (note) note.hidden = Math.abs(factor - 1) < 1e-9;
  }

  function syncHaveUnit() {
    const el = pick && rows[Number(pick.value)];
    if (haveUnit) haveUnit.textContent = el ? el._unit : '';
  }

  slider.addEventListener('input', function () { if (have) have.value = ''; apply(Number(slider.value)); });
  reset.addEventListener('click', function () { slider.value = String(base); if (have) have.value = ''; apply(base); });
  if (pick && have) {
    pick.addEventListener('change', function () { syncHaveUnit(); have.dispatchEvent(new Event('input')); });
    have.addEventListener('input', function () {
      const el = rows[Number(pick.value)];
      const amt = parseAmount(have.value);
      if (!el || !el._nums || !(amt > 0)) return;
      const servings = base * amt / el._nums[0];
      if (servings > Number(slider.max)) slider.max = String(Math.ceil(servings));
      slider.value = String(Math.round(servings));
      apply(servings);
    });
    if (!pick.options.length) pick.closest('[data-scale-have]').hidden = true;
  }
  syncHaveUnit();
  // ?servings=10 opens the page already scaled, so a scaled link can be shared.
  const asked = Number(new URLSearchParams(location.search).get('servings'));
  if (asked > 0 && asked <= 500) {
    if (asked > Number(slider.max)) slider.max = String(Math.ceil(asked));
    slider.value = String(Math.round(asked));
    apply(asked);
  }
  box.hidden = false;
})(typeof window !== 'undefined' ? window : null);
