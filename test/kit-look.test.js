'use strict';
// The suite look: the head links the kit before theme.css and is data-app="kitchen", the nav is the kit nav,
// and theme.css keeps no palette and no colour literals outside the butchery drawings (.bd-).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const views = path.join(__dirname, '..', 'views');

test('the head links the kit before theme.css, in order, theme boot first', async () => {
  const html = await ejs.renderFile(path.join(views, 'partials', 'head.ejs'), { title: 't', asset: p => p, kitCss: p => '/kit' + p, themeBoot: '<script>/*boot*/</script>' });
  assert.match(html, /<html lang="en" data-app="kitchen">/);
  const order = ['/kit/tokens/tokens.css', '/kit/tokens/accents.css', '/kit/tokens/aliases/kitchen.css', '/kit/ui/base.css', '/kit/ui/components.css', '/kit/ui/layout.css', '/theme.css'];
  let at = html.indexOf('/*boot*/');
  assert.ok(at >= 0);
  for (const href of order) { const i = html.indexOf(`href="${href}`); assert.ok(i > at, `${href} missing or out of order`); at = i; }
});

test('the nav is the kit nav and marks the current section once', async () => {
  const render = (navPath, user) => ejs.renderFile(path.join(views, 'partials', 'nav.ejs'), { navPath, user, isReviewer: false, locals: { isPublicHost: false } });
  const a = await render('/temps', null);
  assert.match(a, /<nav class="o-nav wrap" aria-label="Main">/);
  assert.match(a, /href="\/temps" aria-current="page"/);
  assert.strictEqual((a.match(/aria-current/g) || []).length, 1);
  const b = await render('/recipes/new', { username: 'x' });
  assert.match(b, /href="\/recipes\/new" aria-current="page"/);
  assert.strictEqual((b.match(/aria-current/g) || []).length, 1, 'only Add a recipe, not Recipes too');
  const c = await render('/recipes/12', { username: 'x' });
  assert.strictEqual((c.match(/aria-current/g) || []).length, 1);
});

test('theme.css has no palette and no colour literals outside the butchery drawings', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /:root\s*\{/);
  const bad = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    if (/(^|,\s*)(svg)?\.bd/.test(sel) && /\.bd/.test(sel)) continue;
    if (/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(m[2])) bad.push(sel);
  }
  assert.deepStrictEqual(bad, []);
});

test('the kit package is installed and serves its tokens at /kit', async () => {
  const express = require('express');
  const app = express();
  const kit = require('octopus-kit/server').kitAssets();
  app.use('/kit', kit);
  const server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}${kit.url('/tokens/tokens.css')}`);
    assert.strictEqual(r.status, 200);
    assert.match(await r.text(), /--o-bg/);
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8'), /app\.use\('\/kit', kitStatic\)/);
  } finally { server.close(); }
});

test('cooking mode loads the kit question script it asks with, and no page script opens a browser pop-up', async () => {
  const fsx = require('node:fs'), px = require('node:path'), dir = px.join(__dirname, '..', 'public');
  const page = fsx.readFileSync(px.join(__dirname, '..', 'views', 'cook.ejs'), 'utf8');
  assert.ok(page.includes('kitDialogHead') && page.indexOf('kitDialogHead') < page.indexOf("/cook-mode.js'"));
  for (const f of fsx.readdirSync(dir).filter(f => f.endsWith('.js'))) {
    assert.doesNotMatch(fsx.readFileSync(px.join(dir, f), 'utf8').replace(/^\s*\/\/.*$/gm, ''), /(^|[^.\w])(window\.)?(confirm|alert|prompt)\(/m, f);
  }
  const a = require('express')(); require('../lib/kitDialog').mountKitDialog(a);
  const s = a.listen(0, '127.0.0.1'); await new Promise(r => s.once('listening', r));
  try {
    const src = /<script src="([^"]+)"/.exec(a.locals.kitDialogHead)[1];
    const r = await fetch(`http://127.0.0.1:${s.address().port}${src}`);
    assert.strictEqual(r.status, 200); assert.match(r.headers.get('content-type'), /javascript/); assert.match(await r.text(), /oDialog/);
    assert.strictEqual((await fetch(`http://127.0.0.1:${s.address().port}/_kit/tokens.css`)).status, 404);
  } finally { s.close(); }
});
