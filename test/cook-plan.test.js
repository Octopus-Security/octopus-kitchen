'use strict';
// Cooking mode's reading of a recipe: which step uses what, bowls, timers.
const test = require('node:test');
const assert = require('node:assert');
const { cookPlan, keysFor, timersIn, prepAction, splitInstructions } = require('../lib/cook-plan');
const { RECIPES } = require('../recipes-seed');
const { normalizeIngredients } = require('../lib/recipe-ingredients');

const text = (r) => (Array.isArray(r.instructions) ? r.instructions.join('\n') : r.instructions);
const plan = (title) => {
  const r = RECIPES.find((x) => x.title === title);
  const ing = normalizeIngredients(r.ingredients);
  return { ing, p: cookPlan(text(r), ing) };
};

test('keys: the name a step would use', () => {
  assert.deepEqual(keysFor('90% lean ground beef (or 1½ lb sirloin)'), ['beef']);
  assert.ok(keysFor('low-sodium beef broth').includes('beef broth'));
  assert.ok(keysFor('dried fettuccine or short pasta').includes('pasta'));
  assert.equal(prepAction('yellow onion, diced'), 'dice');
  assert.equal(prepAction('black beans, drained and rinsed'), 'drain and rinse');
  assert.equal(prepAction('salsa, sour cream, shredded cheese (toppings)'), '');
});

test('timers: ranges check at the low end', () => {
  assert.deepEqual(timersIn('cook 6-8 minutes until'), [{ label: '6-8 minutes', seconds: 360, maxSeconds: 480 }]);
  assert.deepEqual(timersIn('stir 5 sec'), []);
});

test('numbered lines are steps, the rest are notes', () => {
  const s = splitInstructions('Intro\n1. Do a\n2) Do b\nPortion: four');
  assert.deepEqual(s, { steps: ['Do a', 'Do b'], before: ['Intro'], after: ['Portion: four'] });
});

test('stroganoff: broth goes to the sauce step, not the beef', () => {
  const { ing, p } = plan('Beef stroganoff with pasta');
  const name = (idx) => ing[idx].name;
  const sauce = p.prep.find((g) => g.title === 'Build the sauce');
  assert.ok(sauce.items.some((i) => /broth/.test(name(i.idx))));
  const beef = p.prep.find((g) => g.title === 'Brown the beef');
  assert.deepEqual(beef.items.map((i) => name(i.idx)).filter((n) => /broth/.test(n)), []);
  assert.deepEqual(p.unplaced, []);
});

test('every starter recipe gets a plan, most ingredients placed', () => {
  let total = 0;
  let placed = 0;
  for (const r of RECIPES) {
    const ing = normalizeIngredients(r.ingredients);
    const p = cookPlan(text(r), ing);
    assert.ok(p.steps.length, r.title);
    total += ing.length;
    placed += ing.length - p.unplaced.length;
  }
  assert.ok(placed / total > 0.8, `placed ${placed} of ${total}`);
});

test('one action per screen; asides and warnings ride under the action', () => {
  const { splitActions } = require('../lib/cook-plan');
  const a = splitActions('Brown the beef. Spoon off the fat. (It runs high.) Stir in cream. Do not boil after this.');
  assert.deepEqual(a.map((x) => x.text), ['Brown the beef.', 'Spoon off the fat.', 'Stir in cream.']);
  assert.deepEqual(a[1].notes, [{ text: '(It runs high.)', warn: false }]);
  assert.deepEqual(a[2].notes, [{ text: 'Do not boil after this.', warn: true }]);
});

test('relative times are not timers', () => {
  assert.deepEqual(timersIn('boil 2 minutes less than the package says'), []);
});

test('an action that never names its ingredient takes it from the step heading', () => {
  const { ing, p } = plan('Beef stroganoff with pasta');
  assert.match(ing[p.steps[0].actions[0].uses[0]].name, /pasta/);
});
