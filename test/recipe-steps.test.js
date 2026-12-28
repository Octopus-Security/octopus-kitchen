'use strict';
// Tidying a method, every way a recipe comes in, the one-off tidy of stored rows and its undo.
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('node:vm');
const { test, before, after } = require('node:test');
const assert = require('node:assert');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kitchen-steps-'));
process.env.DB_PATH = path.join(dir, 'kitchen.db');
process.env.ADMIN_USERNAME = 'chef';
process.env.KITCHEN_SERVICE_TOKEN = 'test-token';
delete process.env.SERVICE_DEFAULT_OWNER;

const { tidySteps, tidyInstructions, methodBlocks, stepLines } = require('../lib/recipe-steps');
const { fixStoredSteps, restoreSteps, movedSteps } = require('../lib/step-fixes');
const { cookPlan } = require('../lib/cook-plan');
const { createFromBody } = require('../lib/recipe-review');
const { planImport, applyImport } = require('../lib/recipe-import');
const { RECIPES } = require('../recipes-seed');
const { app } = require('../index.js');
const { Recipe, stepFixModels, sequelize, initDatabase } = require('../database');
const { RecipeStepFix, DataMigration } = stepFixModels;

// ── The function ─────────────────────────────────────────────────────────────
test('a line that is only a label is dropped', () => {
  for (const label of ['STEP 1', 'Step 2:', 'step 3.', '**Step 4**', '**Step 4:**', 'Step One', 'Step 1 of 6', 'Step 2/6',
    '## Step 5', '1.', '1)', 'Directions', 'Instructions', 'Method', 'METHOD:', '', '   ']) {
    assert.deepStrictEqual(tidySteps([label, 'Heat the oil.']), ['Heat the oil.'], JSON.stringify(label));
  }
});

test('a leading label comes off and the text stays', () => {
  for (const line of ['Step 1: Heat the oil', 'STEP 1. Heat the oil', 'Step 1 - Heat the oil', '**Step 1:** Heat the oil',
    '**Step 1** Heat the oil', 'Step one: Heat the oil', 'Step 1 of 6: Heat the oil', '1. Heat the oil', '1) Heat the oil',
    '1.Heat the oil', '1. Step 1: Heat the oil']) {
    assert.deepStrictEqual(tidySteps([line]), ['Heat the oil'], line);
  }
});

test('real text is never damaged', () => {
  const real = ['1 cup of milk goes in', '2 minutes later, stir', '350 degrees for 10 minutes', '1.5 cups of flour',
    'Step back and let it rest', 'Step one is to read it all.', '12 eggs', '2-3 minutes per side.'];
  assert.deepStrictEqual(tidySteps(real), real);
});

test('a title after a label becomes a heading', () => {
  assert.deepStrictEqual(tidySteps(['Step 2: Make the sauce', 'Whisk the soy and honey together.']),
    ['Make the sauce:', 'Whisk the soy and honey together.']);
  assert.deepStrictEqual(tidySteps(['STEP 1', 'Make the sauce', 'Whisk the soy and honey together.']),
    ['Make the sauce:', 'Whisk the soy and honey together.']);
  assert.deepStrictEqual(tidySteps(['STEP 2: HOMEMADE CARAMEL SAUCE', '6. Melt.', '7. Stir.']),
    ['HOMEMADE CARAMEL SAUCE', 'Melt.', 'Stir.']);
  // A list of short labelled steps is steps, not titles.
  assert.deepStrictEqual(tidySteps(['Step 1: Heat the oil', 'Step 2: Add the onion']), ['Heat the oil', 'Add the onion']);
});

test('a method with notes keeps the numbers that tell steps from notes', () => {
  const text = 'Makes 12.\nSTEP 1: CRUST\n1. Heat the oven.\nStep 2: Bake it.\n\n1.\nKeeps 3 days.';
  assert.strictEqual(tidyInstructions(text), 'Makes 12.\nCRUST\n1. Heat the oven.\n2. Bake it.\nKeeps 3 days.');
});

test('running it twice changes nothing', () => {
  const cases = [
    'STEP 1\nMake the sauce\nWhisk it all up well.\nStep 2: Serve\n2. Eat.',
    '**Step 1:** Heat\n\n1) Stir\nMethod\nNotes: none.', '1. Step 2: 3. Go', 'Step 1: Heat the oil\nStep 2: Add onions',
    ...RECIPES.map((r) => (Array.isArray(r.instructions) ? r.instructions.join('\n') : r.instructions)),
  ];
  for (const c of cases) assert.strictEqual(tidyInstructions(tidyInstructions(c)), tidyInstructions(c), c.slice(0, 60));
});

test('only steps are counted, on the page and in cooking mode', () => {
  const text = 'Intro note.\nDOUGH\n1. Mix.\nFOR THE SAUCE\n2. Stir.\nKeeps 3 days.';
  assert.deepStrictEqual(methodBlocks(text).map((b) => b.type), ['note', 'heading', 'step', 'heading', 'step', 'note']);
  const plan = cookPlan(text, []);
  assert.deepStrictEqual(plan.steps.map((s) => [s.n, s.section]), [[1, 'DOUGH'], [2, 'FOR THE SAUCE']]);
  assert.deepStrictEqual([plan.notesBefore, plan.notesAfter], [['Intro note.'], ['Keeps 3 days.']]);
});

test('no bundled recipe has a "Step N" line', () => {
  for (const r of RECIPES) {
    const lines = Array.isArray(r.instructions) ? r.instructions : r.instructions.split('\n');
    for (const l of lines) assert.doesNotMatch(l, /^\s*(\d+\.\s*)?step\s*\d/i, r.title);
  }
});

// ── Entry points ─────────────────────────────────────────────────────────────
let server; let base;
before(async () => {
  await initDatabase();
  server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((r) => { server.close(r); server.closeAllConnections(); });
  await sequelize.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const dirty = 'STEP 1\nHeat the oil.\nStep 2: Add the rice.';
const clean = 'Heat the oil.\nAdd the rice.';
const values = (title, over) => ({ title, ingredients: '[{"name":"rice"}]', instructions: dirty, owner: 'sam', ...over });
const call = async (method, p, body) => (await fetch(base + p, {
  method, headers: { 'X-Service-Token': 'test-token', 'X-Service-User': 'sam', 'Content-Type': 'application/json' },
  body: body && JSON.stringify(body),
})).json();

test('web form', async () => {
  const made = await createFromBody(Recipe, { title: 'Form', ingredients: 'rice', instructions: dirty }, { owner: 'sam' });
  assert.strictEqual(made.row.instructions, clean);
  const empty = await createFromBody(Recipe, { title: 'Empty', ingredients: 'rice', instructions: 'STEP 1\nMethod' }, { owner: 'sam' });
  assert.strictEqual(empty.ok, false);
});

test('assistant API: add, edit, HowToStep objects, and copy', async () => {
  const { id } = await call('POST', '/api/recipes', { title: 'Api', ingredients: ['rice'], instructions: dirty });
  assert.strictEqual((await Recipe.findByPk(id)).instructions, clean);
  await call('PATCH', `/api/recipes/${id}`, { instructions: ['1.', 'Stir it.'] });
  assert.strictEqual((await Recipe.findByPk(id)).instructions, 'Stir it.');
  const ld = [{ '@type': 'HowToSection', name: 'Sauce', itemListElement: [{ '@type': 'HowToStep', text: 'Step 1: Whisk.' }] }];
  assert.deepStrictEqual(stepLines(ld), ['Sauce:', 'Step 1: Whisk.']);
  await call('PATCH', `/api/recipes/${id}`, { instructions: ld });
  assert.strictEqual((await Recipe.findByPk(id)).instructions, 'Sauce:\nWhisk.');
  const src = await Recipe.create(values('Old public', { visibility: 'public' }), { hooks: false });
  const copy = await call('POST', `/api/public-recipes/${src.id}/copy`);
  assert.strictEqual((await Recipe.findByPk(copy.id)).instructions, clean);
});

test('any other write: create, save, bulkCreate, static update; and the import', async () => {
  const row = await Recipe.create(values('Direct'));
  assert.strictEqual(row.instructions, clean);
  await row.update({ instructions: '1.\nBoil.' });
  assert.strictEqual(row.instructions, 'Boil.');
  await Recipe.update({ instructions: 'Step 1: Fry.' }, { where: { id: row.id } });
  assert.strictEqual((await row.reload()).instructions, 'Fry.');
  await Recipe.bulkCreate([values('Bulk')]);
  assert.strictEqual((await Recipe.findOne({ where: { title: 'Bulk' } })).instructions, clean);
  const source = [{ id: 77, title: 'Imported', owner: 'sam', ingredients: '[{"name":"rice"}]', instructions: dirty }];
  await applyImport(Recipe, await planImport(Recipe, source));
  assert.strictEqual((await Recipe.findOne({ where: { source: 'shopper:77' } })).instructions, clean);
  assert.strictEqual((await planImport(Recipe, [{ ...source[0], id: 78 }]))[0].action, 'same');
});

// ── The one-off tidy and its undo ────────────────────────────────────────────
test('stored rows are tidied once, backed up, and can be put back', async () => {
  await RecipeStepFix.destroy({ where: {} });
  await DataMigration.destroy({ where: {} });
  await Recipe.destroy({ where: { owner: ['sam', 'alex'] } });
  const old = (title, instructions, owner) => Recipe.create(values(title, { instructions, owner }), { hooks: false });
  const a = await old('Legacy A', dirty, 'sam');
  const b = await old('Legacy B', 'STEP 1: CRUST\n1. Press.', 'alex');
  const fine = await old('Legacy fine', '1. Mix.\n\n2. Bake.', 'sam');
  const none = await old('Legacy none', null, 'sam');
  const stamp = +a.updatedAt;

  const first = await fixStoredSteps({ Recipe, ...stepFixModels, log: () => {} });
  assert.deepStrictEqual(first, { ran: true, changed: 2, failed: 0 });
  await a.reload(); await b.reload(); await fine.reload(); await none.reload();
  assert.strictEqual(a.instructions, clean);
  assert.strictEqual(+a.updatedAt, stamp);
  assert.strictEqual(b.instructions, 'CRUST\nPress.');
  assert.strictEqual(fine.instructions, '1. Mix.\n\n2. Bake.', 'numbering alone is not a change');
  assert.strictEqual((await RecipeStepFix.findOne({ where: { recipeId: a.id } })).before, dirty);

  assert.strictEqual((await fixStoredSteps({ Recipe, ...stepFixModels, log: () => {} })).ran, false);
  await DataMigration.destroy({ where: {} });
  assert.strictEqual((await fixStoredSteps({ Recipe, ...stepFixModels, log: () => {} })).changed, 0, 'a second run changes nothing');

  const fix = await RecipeStepFix.findOne({ where: { recipeId: a.id } });
  assert.strictEqual(await restoreSteps({ Recipe, fix, recipe: a }), true);
  assert.strictEqual((await a.reload()).instructions, dirty);
  assert.ok(+a.updatedAt > stamp, 'counts as edited, so the starter book leaves it');
  await DataMigration.destroy({ where: {} });
  await fixStoredSteps({ Recipe, ...stepFixModels, log: () => {} });
  assert.strictEqual((await a.reload()).instructions, dirty, 'what was put back stays');
  assert.strictEqual(await restoreSteps({ Recipe, fix, recipe: a }), false);

  await b.update({ instructions: 'Changed by hand.' });
  const fixB = await RecipeStepFix.findOne({ where: { recipeId: b.id } });
  assert.strictEqual(await restoreSteps({ Recipe, fix: fixB, recipe: b }), false, 'a later edit is not overwritten');
});

test('one odd recipe does not stop the rest, and is tried again', async () => {
  await RecipeStepFix.destroy({ where: {} });
  await DataMigration.destroy({ where: {} });
  const bad = await Recipe.create(values('Odd'), { hooks: false });
  const good = await Recipe.create(values('Good'), { hooks: false });
  const real = RecipeStepFix.create.bind(RecipeStepFix);
  RecipeStepFix.create = (v, o) => (v.recipeId === bad.id ? Promise.reject(new Error('odd')) : real(v, o));
  try {
    assert.strictEqual((await fixStoredSteps({ Recipe, ...stepFixModels, log: () => {} })).failed, 1);
  } finally { RecipeStepFix.create = real; }
  assert.strictEqual((await good.reload()).instructions, clean);
  assert.strictEqual((await bad.reload()).instructions, dirty);
  assert.strictEqual(await DataMigration.count(), 0);
  await fixStoredSteps({ Recipe, ...stepFixModels, log: () => {} });
  assert.strictEqual((await bad.reload()).instructions, clean);
});

test('a saved place in cooking mode follows its step', () => {
  const old = 'STEP 1\nHeat the oil.\nSTEP 2\nAdd the rice. Stir it.';
  const moved = movedSteps(old, tidyInstructions(old));
  // old screens: STEP 1, Heat, STEP 2, Add, Stir, done
  assert.deepStrictEqual(moved.screens, [0, 0, 1, 1, 2, 3]);
  assert.deepStrictEqual(moved.steps, { 2: 1, 4: 2 });

  // The browser script applies it to what the device had saved.
  const store = { 'kitchen-cook:5': JSON.stringify({ tab: 'shop', step: 3, checks: { 'add:4:0': 1, 'shop:0': 1 } }) };
  const attrs = { 'data-recipe': '5', 'data-servings': '2', 'data-steps': '3', 'data-sig': 'new', 'data-moved': JSON.stringify(moved) };
  const nothing = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getAttribute: (k) => attrs[k], setAttribute() {}, innerHTML: '' };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'cook-mode.js'), 'utf8'), {
    document: { getElementById: (id) => (['cook', 'timer-tray', 'step-prev', 'step-next', 'step-pos'].includes(id) ? nothing : null), addEventListener() {}, visibilityState: 'hidden' },
    window: { scrollTo() {} }, location: { search: '' }, URLSearchParams, navigator: {}, setInterval() {},
    localStorage: { getItem: (k) => store[k], setItem: (k, v) => { store[k] = v; } },
  });
  const state = JSON.parse(store['kitchen-cook:5']);
  assert.strictEqual(state.step, 1);
  assert.deepStrictEqual(state.checks, { 'shop:0': 1, 'add:2:0': 1 });
});

test('pages: only steps are numbered, and the list needs a sign-in', async () => {
  const r = await Recipe.create(values('Page', { visibility: 'public', instructions: 'Intro.\nDOUGH\n1. Mix.\nTOP\n2. Bake.' }));
  const html = await (await fetch(`${base}/recipes/${r.id}`)).text();
  assert.match(html, /<h3 class="method-head">DOUGH<\/h3>/);
  assert.match(html, /<ol class="steps" start="2"><li>Bake\.<\/li>/);
  assert.strictEqual((await fetch(`${base}/recipes/${r.id}/cook`)).status, 200);
  const list = await fetch(`${base}/my/step-fixes`, { redirect: 'manual' });
  assert.strictEqual(list.status, 302);
  assert.strictEqual((await fetch(`${base}/my/step-fixes/${r.id}/restore`, { method: 'POST', redirect: 'manual' })).status, 302);
});

test('the list shows what you may edit, and puts a recipe back', async () => {
  await RecipeStepFix.destroy({ where: {} });
  const mine = await Recipe.create(values('Listed mine', { instructions: clean }));
  const theirs = await Recipe.create(values('Listed theirs', { owner: 'alex', instructions: clean }));
  for (const r of [mine, theirs]) await RecipeStepFix.create({ recipeId: r.id, owner: r.owner, before: dirty, after: clean });
  // The real routes, with a stand-in session.
  const express = require('express');
  const signed = express();
  signed.use((req, res, next) => { req.user = { username: 'sam', role: 'user' }; res.locals.user = req.user; res.locals.isReviewer = false; next(); });
  app._router.stack.filter((l) => l.route && l.route.path.startsWith('/my/step-fixes')).forEach((l) => {
    const method = Object.keys(l.route.methods)[0];
    signed[method](l.route.path, ...l.route.stack.map((s) => s.handle));
  });
  signed.set('view engine', 'ejs'); signed.set('views', app.get('views')); Object.assign(signed.locals, app.locals);
  signed.use((req, res) => res.status(404).end());
  const s = http.createServer(signed);
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${s.address().port}`;
  try {
    const html = await (await fetch(`${at}/my/step-fixes`)).text();
    assert.match(html, /Listed mine/);
    assert.doesNotMatch(html, /Listed theirs/);
    assert.strictEqual((await fetch(`${at}/my/step-fixes/${theirs.id}/restore`, { method: 'POST' })).status, 404);
    assert.strictEqual((await fetch(`${at}/my/step-fixes/${mine.id}/restore`, { method: 'POST', redirect: 'manual' })).status, 302);
    assert.strictEqual((await mine.reload()).instructions, dirty);
    assert.strictEqual((await theirs.reload()).instructions, clean);
  } finally { s.closeAllConnections(); s.close(); }
});
