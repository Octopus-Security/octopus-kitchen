'use strict';
// Butchery guides: the data each animal must carry, diagrams that match their
// legends, the safety screen on inlined SVG, and both pages rendering.
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const ejs = require('ejs');
const { GUIDES, BASICS, guide } = require('../lib/butchery');

const views = path.join(__dirname, '..', 'views');
const locals = { user: null, isReviewer: false, isPublicHost: true, hasAffiliate: false, asset: (u) => u };
const nums = (svg) => [...svg.matchAll(/class="bd-num"[^>]*>\s*(\d+)\s*</g)].map((m) => Number(m[1]));

test('six animals, field to freezer', () => {
  assert.deepStrictEqual(GUIDES.map((g) => g.slug).sort(), ['beef', 'chicken', 'deer', 'lamb', 'pig', 'rabbit']);
  for (const g of GUIDES) {
    for (const k of ['name', 'summary', 'time', 'yield']) assert.ok(g[k], `${g.slug}: ${k}`);
    for (const k of ['tools', 'law', 'safety']) assert.ok(g[k].length >= 2, `${g.slug}: ${k}`);
    assert.ok(g.stages.length >= 5, `${g.slug}: at least 5 stages`);
    for (const s of g.stages) assert.ok(s.title && s.steps.length >= 2, `${g.slug}: stage ${s.title}`);
    assert.ok(g.stages.some((s) => s.diagram === 'dressing') && g.stages.some((s) => s.diagram === 'cuts'), `${g.slug}: both diagrams are used`);
    const text = JSON.stringify(g);
    assert.match(text, /40°F/, `${g.slug}: says how cold the carcass must get`);
    assert.match(text, /°C/, `${g.slug}: metric temperatures too`);
    assert.match(text, /\bskin/i, `${g.slug}: covers skinning`);
    const parts = g.uses.map((u) => u.part.toLowerCase()).join(' | ');
    for (const p of ['bone', 'fat', 'organ']) assert.ok(parts.includes(p), `${g.slug}: uses for ${p}`);
  }
});

test('every cut map region and dressing mark matches its diagram', () => {
  for (const g of GUIDES) {
    const ns = g.regions.map((r) => r.n);
    assert.deepStrictEqual(ns, ns.map((_, i) => i + 1), `${g.slug}: regions numbered 1..N`);
    assert.ok(g.regions.length >= 6 && g.regions.length <= 12, `${g.slug}: 6-12 primals`);
    for (const r of g.regions) {
      assert.match(g.cutsSvg, new RegExp(`class="bd-r${r.n}"`), `${g.slug}: region ${r.n} drawn`);
      assert.ok(r.cuts.length >= 1 && r.cuts.every((c) => c.name && c.cook), `${g.slug}: region ${r.n} cuts say how to cook`);
    }
    assert.deepStrictEqual([...new Set(nums(g.cutsSvg))].sort((a, b) => a - b), ns, `${g.slug}: every region numbered, no stray numbers (a region drawn in two pieces may repeat its number)`);
    const marks = g.dressingMarks.map((m) => m.n);
    assert.deepStrictEqual(marks, marks.map((_, i) => i + 1), `${g.slug}: dressing marks 1..N`);
    assert.deepStrictEqual(nums(g.dressingSvg).sort((a, b) => a - b), marks, `${g.slug}: dressing markers match the legend`);
  }
});

test('an unsafe diagram is refused at load', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const { load } = require('../lib/butchery');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-'));
  try {
    fs.writeFileSync(path.join(dir, 'zz.js'), "module.exports = { slug: 'zz', name: 'z', regions: [], stages: [] };");
    fs.writeFileSync(path.join(dir, 'zz-dressing.svg'), '<svg class="bd"></svg>');
    fs.writeFileSync(path.join(dir, 'zz-cuts.svg'), '<svg class="bd"><path class="bd-r1" d="M0 0"/></svg>');
    assert.strictEqual(load(dir, dir).length, 1, 'a clean diagram loads');
    for (const svg of ['<svg class="bd" onload="x()"></svg>', '<svg class="bd"><a href="https://x"></a></svg>',
      '<svg class="bd"><path fill="red"/></svg>', '<svg class="bd"><script>x</script></svg>', '<svg class="bd"><style>*{}</style></svg>']) {
      fs.writeFileSync(path.join(dir, 'zz-cuts.svg'), svg);
      assert.throws(() => load(dir, dir), /not allowed/, svg);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('index and every guide page render, with diagrams and legends', async () => {
  const index = await ejs.renderFile(path.join(views, 'butchery.ejs'), { ...locals, title: 'Butchery', guides: GUIDES, basics: BASICS });
  for (const g of GUIDES) assert.ok(index.includes(`href="/butchery/${g.slug}"`), g.slug);
  for (const g of GUIDES) {
    const html = await ejs.renderFile(path.join(views, 'butchery-guide.ejs'), { ...locals, title: g.name, g, recipes: [{ id: 7, title: 'Stew <b>' }] });
    assert.strictEqual((html.match(/<svg\b/g) || []).length, 2, `${g.slug}: both diagrams inline`);
    assert.ok(html.includes('Stew &lt;b&gt;'), `${g.slug}: recipe titles escaped`);
    assert.ok(html.includes(g.regions[0].name.replace(/&/g, '&amp;').replace(/'/g, '&#39;')), `${g.slug}: legend`);
  }
  assert.strictEqual(guide('nope'), null);
});
