'use strict';
// Recipe search: every word must appear somewhere in the recipe's title, tags,
// summary or ingredient names. Title matches sort first. Pure; the list page
// runs it on the server for ?q=, and public/recipe-search.js runs the same rule
// on the cards as you type.

const { normalizeIngredients } = require('./recipe-ingredients');

const fold = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

function terms(q) {
  return fold(q).split(/[\s,]+/).filter(Boolean).slice(0, 12);
}

/** The text a recipe is searched by (also put on each card for the live filter). */
function searchText(r) {
  const names = normalizeIngredients(r.ingredients).map((i) => i.name);
  return fold([r.title, String(r.tags || '').replace(/[-,]/g, ' '), r.summary, names.join(' ')].join(' '));
}

function searchRecipes(recipes, q) {
  const words = terms(q);
  if (!words.length) return recipes;
  const hits = [];
  for (const r of recipes) {
    const text = searchText(r);
    if (!words.every((w) => text.includes(w))) continue;
    const title = fold(r.title);
    hits.push({ r, score: words.filter((w) => title.includes(w)).length });
  }
  return hits.sort((a, b) => b.score - a.score).map((h) => h.r);
}

module.exports = { searchRecipes, searchText, terms };
