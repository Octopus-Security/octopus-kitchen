'use strict';
// The servings slider's arithmetic: what it can read, and how it rounds.
const test = require('node:test');
const assert = require('node:assert');
const s = require('../public/recipe-scale');

test('reads the quantity shapes the recipe book uses', () => {
  assert.deepEqual(s.parseQuantity('1.5'), [1.5]);
  assert.deepEqual(s.parseQuantity('1½'), [1.5]);
  assert.deepEqual(s.parseQuantity('1 1/2'), [1.5]);
  assert.deepEqual(s.parseQuantity('¾'), [0.75]);
  assert.deepEqual(s.parseQuantity('2-3'), [2, 3]);
  assert.equal(s.parseQuantity(''), null);
  assert.equal(s.parseQuantity('to taste'), null);
});

test('scales 1½ lb of beef up to 4 lb in kitchen units', () => {
  const f = 4 / 1.5;
  assert.equal(s.formatQuantity([1.5], f, 'lb'), '4');
  assert.equal(s.formatQuantity([12], f, 'oz'), '32');
  assert.equal(s.formatQuantity([0.75], f, 'cup'), '2');
  assert.equal(s.formatQuantity([2], f, 'tbsp'), '5⅓');
  assert.equal(s.formatQuantity([2, 3], f, 'tbsp'), '5⅓-8');
});

test('never rounds a real amount to nothing', () => {
  assert.equal(s.formatAmount(0.01, 'tsp'), '⅛');
  assert.equal(s.formatAmount(0.01, ''), '¼');
  assert.equal(s.formatAmount(0.95, ''), '1');
});
