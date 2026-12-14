'use strict';
// Live filter on the recipe list: hides cards as you type, by the same rule as
// lib/recipe-search.js (every word must appear in the card's data-search text).
// Without JS the form still works: it submits ?q= and the server filters.
(function () {
  const form = document.querySelector('.recipe-search');
  const box = form && form.querySelector('input[name=q]');
  const count = document.getElementById('search-count');
  if (!box) return;
  const fold = function (s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, ''); };
  let cards = [];
  let total = 0;

  // The server may have filtered already; for the live filter, load the full list once.
  function loadAll() {
    if (cards.length && cards.length === total) return Promise.resolve();
    return fetch(location.pathname, { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (html) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const grid = document.querySelector('.cards');
      const fresh = doc.querySelector('.cards');
      if (grid && fresh) grid.innerHTML = fresh.innerHTML;
      const none = document.getElementById('no-results');
      if (none) none.remove();
      cards = Array.prototype.slice.call(document.querySelectorAll('.cards .card[data-search]'));
      total = cards.length;
    });
  }

  function filter() {
    const words = fold(box.value).split(/[\s,]+/).filter(Boolean);
    let shown = 0;
    cards.forEach(function (c) {
      const text = c.getAttribute('data-search');
      const ok = words.every(function (w) { return text.indexOf(w) !== -1; });
      c.hidden = !ok;
      if (ok) shown += 1;
    });
    if (count) count.textContent = words.length ? (shown ? shown + ' of ' + total + ' recipes match' : 'No recipes match that.') : '';
    const url = new URL(location.href);
    if (words.length) url.searchParams.set('q', box.value); else url.searchParams.delete('q');
    history.replaceState(null, '', url);
  }

  cards = Array.prototype.slice.call(document.querySelectorAll('.cards .card[data-search]'));
  total = new URLSearchParams(location.search).get('q') ? -1 : cards.length;
  let ready = null;
  box.addEventListener('input', function () {
    ready = ready || loadAll();
    ready.then(filter, filter);
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); ready = ready || loadAll(); ready.then(filter, filter); });
})();
