'use strict';
/**
 * Export and delete my data, against the REAL app started as a process, with a stand-in auth.
 * What matters: nothing without a ticket; one person's delete never touches another's rows.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SLUG = 'kitchen';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'user-data-'));
process.env.DB_PATH = path.join(tmp, 'kitchen.db');
const SAM = { username: 'sam', userId: 5 }, ALEX = { username: 'alex', userId: 55 };
const { Recipe, pantryModels: P } = require('../database');
async function seed() {
  await Recipe.sequelize.sync();
  for (const owner of ['sam', 'alex', null]) {
    await Recipe.create({ title: `soup of ${owner}`, ingredients: '[]', owner, visibility: 'public' });
    if (!owner) continue;
    await P.PantryItem.create({ owner, name: 'milk' });
    await P.PantryObservation.create({ owner, productKey: 'milk', state: 'opened', outcome: 'finished', days: 4 });
    await P.PantryPrep.create({ owner, name: 'stew' });
  }
}

const tickets = new Map();
let auth, app, base, log = '';
const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(s.address().port)));

before(async () => {
  await seed();
  auth = http.createServer((req, res) => {
    let b = ''; req.on('data', d => { b += d; }); req.on('end', () => {
      const reply = (status, o) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(o));
      if (req.url !== '/api/auth/data-ticket/redeem') return reply(401, {});
      const { ticket, app: slug } = JSON.parse(b);
      const who = slug === SLUG && tickets.get(ticket);
      tickets.delete(ticket);
      return reply(who ? 200 : 403, who ? { success: true, ...who } : {});
    });
  });
  const authPort = await listen(auth);
  const free = http.createServer(); const port = await listen(free); await new Promise(r => free.close(r));
  app = spawn(process.execPath, ['index.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port), AUTH_SERVICE_URL: `http://127.0.0.1:${authPort}`, NODE_ENV: 'test' } });
  for (const s of [app.stdout, app.stderr]) s.on('data', d => { log += d; });
  base = `http://127.0.0.1:${port}`;
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* not up yet */ }
    if (i > 150) throw new Error(`the app did not start:\n${log.slice(-1500)}`);
    await new Promise(r => setTimeout(r, 100));
  }
});
after(async () => { if (app) { app.kill(); await new Promise(r => app.once('exit', r)); } auth?.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

let n = 0;
async function ask(who, action) {
  const ticket = (++n).toString(16).padStart(64, '0');
  if (who) tickets.set(ticket, { ...who, action });
  const r = await fetch(`${base}/api/user-data`, { method: 'POST', headers: { 'X-Data-Ticket': ticket } });
  return { status: r.status, body: await r.json() };
}
const counts = async who => { const { status, body } = await ask(who, 'export'); assert.equal(status, 200, log.slice(-800)); return Object.fromEntries(Object.entries(body.data).map(([k, v]) => [k, v.length])); };

test('without a ticket auth knows, nothing is read or deleted', async () => {
  const none = await fetch(`${base}/api/user-data`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'sam', action: 'delete' }) });
  assert.equal(none.status, 401);
  assert.equal((await ask(null)).status, 403);
});

const ONE = { recipe_step_fixes: 0, recipes: 1, pantry_observations: 1, pantry_preps: 1, pantry_items: 1 };
const NONE = { recipe_step_fixes: 0, recipes: 0, pantry_observations: 0, pantry_preps: 0, pantry_items: 0 };
test('export holds my rows only; delete removes them; everybody else keeps theirs', async () => {
  assert.deepEqual((await ask(SAM, 'export')).body.data.recipes.map(r => r.title), ['soup of sam']);
  assert.deepEqual(await counts(SAM), ONE);
  assert.deepEqual((await ask(SAM, 'delete')).body.deleted, ONE);
  assert.deepEqual(await counts(SAM), NONE);
  assert.deepEqual(await counts(ALEX), ONE);
  assert.equal(await Recipe.count({ where: { title: 'soup of null' } }), 1);
});
