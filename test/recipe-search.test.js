'use strict';
// Recipe search: every word must match title, tags, summary or an ingredient.
const test = require('node:test');
const assert = require('node:assert');
const { searchRecipes } = require('../lib/recipe-search');
const { RECIPES } = require('../recipes-seed');

const titles = (q) => searchRecipes(RECIPES, q).map((r) => r.title);

test('an empty search returns everything', () => {
  assert.equal(searchRecipes(RECIPES, '  ').length, RECIPES.length);
});

test('finds by title, ingredient and tag, all words required', () => {
  assert.ok(titles('stroganoff').includes('Beef stroganoff with pasta'));
  assert.ok(titles('sour cream').includes('Swedish meatballs with egg noodles'));
  assert.ok(titles('ground beef noodles').includes('Swedish meatballs with egg noodles'));
  assert.ok(!titles('ground beef noodles').includes('Chicken fried rice'));
  assert.deepEqual(titles('zzzz'), []);
});

test('title matches sort first', () => {
  assert.match(titles('chicken')[0], /chicken/i);
});
