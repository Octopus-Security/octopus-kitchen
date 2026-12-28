'use strict';

const express = require('express');
const path = require('path');
const fs = require('fs');
const { createSSOMiddleware } = require('@octopus-security/auth-client');

const { BUILD, STARTED_AT, asset } = require('./build');
const { Recipe, pantryModels, stepFixModels, initDatabase } = require('./database');
const { methodBlocks, restoreSteps, movedSteps, methodSignature } = require('./lib/step-fixes');
const { allTemps, relevantTemps } = require('./safe-temps');
const { relevantTools } = require('./kitchen-tools');
const butchery = require('./lib/butchery');
const { withTag, amazonSearch, AMAZON_TAG } = require('./amazon');
const { recipeToText, recipeFilename, parseIngredients } = require('./recipe-text');
const { createServiceRecipes } = require('./routes/service-recipes');
const { createFromBody, toggleRow, reviewRow } = require('./lib/recipe-review');
const {
  ownerOf, publicWhere, visibleWhere, ownedWhere, canView, canEdit, isReviewer,
} = require('./ownership');

const { createPantryRouter } = require('./lib/pantry-routes');
const { searchRecipes, searchText } = require('./lib/recipe-search');
const { cookPlan } = require('./lib/cook-plan');

const app = express();
// Security headers + no-store for signed-in answers + message-free error logs (HIPAA map, 2026-11-12 sweep).
const safeguards = require('./lib/safeguards');
app.disable('x-powered-by');
app.use(safeguards.secureHeaders());
app.use(safeguards.noStoreWhenSignedIn());

// Express 4 does not catch a rejected promise from an async handler, and an
// unhandled rejection terminates the process — one rejecting query would kill
// the service, not just the request. Wrapping the routing methods once forwards
// any rejection to the error handler. (Same guard shopper uses.)
for (const method of ['get', 'post', 'put', 'patch', 'delete', 'use']) {
  const original = app[method].bind(app);
  app[method] = (...args) => original(...args.map((a) =>
    typeof a === 'function' && a.length < 4
      ? function (req, res, next) { return Promise.resolve(a(req, res, next)).catch(next); }
      : a));
}

const port = process.env.PORT || 3014;
const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://octopus-auth:3002';
// May THIS signed-in account use kitchen at all? Per-user app access enforced
// here instead of only hiding the hub tile. Admins always pass; with no override
// or default set the answer is "allowed" (see appAccess.js). The PUBLIC recipe
// storefront is deliberately open to everyone, signed in or not, so it is not
// gated for visitors it refuses; they are treated as anonymous there.
const { createAppGate } = require('./appAccess');
const appAccessGate = createAppGate({
  authUrl:    AUTH_URL,
  slug:       process.env.APP_ACCESS_SLUG || 'kitchen',
  upgradeUrl: process.env.UPGRADE_URL || '',
  appName:    'Kitchen',
});
const AUTH_PUBLIC_URL = process.env.AUTH_PUBLIC_URL || 'https://auth.octopustechnology.net';
const PUBLIC_HOST = process.env.PUBLIC_HOST || 'food.octopustechnology.net';
const APP_HOST = process.env.APP_HOST || 'kitchen.octopustechnology.net';
const KITCHEN_SERVICE_TOKEN = process.env.KITCHEN_SERVICE_TOKEN || '';

app.set('trust proxy', true); // behind the estate reverse proxy — trust X-Forwarded-*
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
// Every reference is asset()-stamped (?v=<content hash>), so a changed file has a new URL.
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1y', immutable: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Helpers every view gets. asset() is app.locals so no render can forget it and
// silently ship a Cloudflare-stale asset. (Const, so assigned AFTER its require
// above — assigning earlier throws at module load and the container never boots.)
app.locals.asset = asset;
// The suite look: the kit's CSS (tokens/ and ui/) served from the installed package at /kit, plus the
// inline theme boot so the suite's saved light/dark choice applies before first paint. Without the kit
// the app still runs, unthemed.
app.locals.kitCss = p => '/kit' + p;
app.locals.themeBoot = '';
try {
  const kitStatic = require('octopus-kit/server').kitAssets();
  app.use('/kit', kitStatic);
  app.locals.kitCss = kitStatic.url;
  app.locals.themeBoot = require('octopus-kit/tokens/theme-boot.cjs').inlineTag();
} catch { /* kit missing: unthemed but working */ }
try { require('./lib/kitDialog').mountKitDialog(app); } catch { /* kit missing */ } // window.oDialog, for pages that print kitDialogHead
app.locals.withTag = withTag;
app.locals.amazonSearch = amazonSearch;
app.locals.hasAffiliate = !!AMAZON_TAG;
app.locals.APP_HOST = APP_HOST;
app.locals.PUBLIC_HOST = PUBLIC_HOST;
app.locals.suiteLinks = require('./lib/suite-links').create(AUTH_PUBLIC_URL);

// ── Liveness + deploy stamp (before auth: a liveness check that needs a working
// login is not a liveness check) ─────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'octopus-kitchen' }));
app.get('/api/build', (req, res) => res.json({
  ok: true, service: 'octopus-kitchen', build: BUILD, startedAt: STARTED_AT,
  // Derived from the gate object actually mounted below, so it cannot disagree with it.
  ...(appAccessGate.slug ? { gate: appAccessGate.slug } : {}),
}));

// Export / delete my data (octopus-kit server/user-data.js). Before the login check: auth calls it with a one-time ticket.
// A recipe somebody copied stays theirs; the copy is its own row.
const { userData, ownedRows } = require('octopus-kit/server');
app.post('/api/user-data', userData({
  slug: 'kitchen', authUrl: AUTH_URL,
  ...ownedRows([stepFixModels.RecipeStepFix, Recipe, pantryModels.PantryObservation, pantryModels.PantryPrep, pantryModels.PantryItem]),
}));

// ── Optional SSO ──────────────────────────────────────────────────────────────
// Sets req.user when a valid session cookie is present; absent otherwise. Login
// is optional — the public storefront serves public recipes with no session.
const ssoSession = createSSOMiddleware({
  baseUrl: AUTH_URL,
  cacheTtlMs: 5 * 60 * 1000,
  onUser: (user, token) => ({ username: user.username, userId: user.userId, role: user.role, token }),
});
app.use(ssoSession, (req, res, next) => {
  res.locals.user = req.user || null;
  res.locals.isReviewer = isReviewer(req);
  res.locals.isPublicHost = isPublicHost(req);
  res.locals.navPath = req.path; // the nav marks the current section with aria-current
  next();
});

// Per-app access. A signed-in account that may not use kitchen is refused on the
// app host. On the public storefront host it is simply treated as anonymous: the
// public recipes were never behind a login, but its own private recipes must not
// open for an account the owner has turned kitchen off for.
app.use((req, res, next) => {
  if (!req.user) return next();
  if (isPublicHost(req)) {
    // Ask the gate with a stand-in response: a refusal means "drop the session
    // for this request", not "show a no-access page".
    let done = false;
    const finish = (err) => { if (!done) { done = true; next(err); } };
    const refuse = () => { req.user = null; res.locals.user = null; finish(); };
    const stub = { status() { return stub; }, type() { return stub; }, json: refuse, send: refuse };
    return appAccessGate(req, stub, finish);
  }
  return appAccessGate(req, res, next);
});

function isPublicHost(req) {
  // Default unknown hosts (local dev, direct IP) to the app view.
  return req.hostname === PUBLIC_HOST;
}

function requireLogin(req, res, next) {
  if (req.user) return next();
  const back = encodeURIComponent(`https://${req.hostname}${req.originalUrl}`);
  return res.redirect(`${AUTH_PUBLIC_URL}/login?redirect=${back}`);
}

function requireServiceToken(req, res, next) {
  const tok = req.get('X-Service-Token');
  if (KITCHEN_SERVICE_TOKEN && tok && tok === KITCHEN_SERVICE_TOKEN) {
    req.serviceCall = true;
    return next();
  }
  return res.status(401).json({ ok: false, error: 'service token required' });
}

// ── Service API (the assistant): routes/service-recipes.js ───────────────────
app.use(createServiceRecipes({ Recipe, requireServiceToken }));

// ── Recipe presentation ────────────────────────────────────────────────────────
function recipeCard(r) {
  return {
    id: r.id, title: r.title, servings: r.servings, tags: r.tags,
    summary: r.summary, heroImage: r.heroImage, visibility: r.visibility,
    reviewStatus: r.reviewStatus || null, reviewNote: r.reviewNote || '',
    searchText: searchText(r),
  };
}

function renderList(req, res, rows) {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
  res.render('index', { title: 'Recipes', q, total: rows.length, recipes: searchRecipes(rows, q).map(recipeCard) });
}

// ── Public storefront + shared pages ────────────────────────────────────────────
app.get('/', async (req, res) => {
  if (isPublicHost(req)) {
    const recipes = await Recipe.findAll({ where: publicWhere(), order: [['title', 'ASC']] });
    return renderList(req, res, recipes);
  }
  return res.render('tools', { title: 'Kitchen' });
});

app.get('/recipes', async (req, res) => {
  const recipes = await Recipe.findAll({ where: visibleWhere(req), order: [['title', 'ASC']] });
  renderList(req, res, recipes);
});

app.get('/recipes/new', requireLogin, (req, res) => {
  res.render('recipe-form', { title: 'New recipe', error: null, form: {} });
});

app.post('/recipes', requireLogin, async (req, res) => {
  const made = await createFromBody(Recipe, req.body || {}, { owner: ownerOf(req), isReviewer: isReviewer(req) });
  if (!made.ok) return res.status(made.status).render('recipe-form', { title: 'New recipe', error: made.error, form: req.body || {} });
  res.redirect('/recipes/' + made.row.id);
});

// Plain-text download of one recipe. Registered before /recipes/:id so "12.txt"
// is not looked up as an id. Same visibility gate as the page (404, never 403),
// and never cached at the edge — a private recipe must not be served from
// Cloudflare to the next visitor.
app.get('/recipes/:id(\\d+).txt', async (req, res, next) => {
  const r = await Recipe.findByPk(req.params.id);
  if (!r || !canView(req, r)) return next();
  res.set('Cache-Control', 'private, no-store');
  res.attachment(recipeFilename(r));
  res.type('text/plain; charset=utf-8').send(recipeToText(r));
});

app.get('/recipes/:id(\\d+)', async (req, res, next) => {
  const r = await Recipe.findByPk(req.params.id);
  if (!r || !canView(req, r)) return next(); // → 404, never 403
  const ingredients = parseIngredients(r);
  const blocks = methodBlocks(r.instructions);
  res.render('recipe', {
    title: r.title,
    recipe: r,
    ingredients,
    blocks,
    steps: blocks.filter((b) => b.type === 'step').map((b) => b.text),
    temps: relevantTemps(r),
    tools: relevantTools(r),
    canEdit: canEdit(req, r),
    recipeText: recipeToText(r),
  });
});

// Cooking mode: shopping list, prep (what to measure into which bowl) and one
// step at a time. Same visibility gate as the recipe page.
app.get('/recipes/:id(\\d+)/cook', async (req, res, next) => {
  const r = await Recipe.findByPk(req.params.id);
  if (!r || !canView(req, r)) return next(); // → 404, never 403
  const ingredients = parseIngredients(r);
  const fix = await stepFixModels.RecipeStepFix.findOne({ where: { recipeId: r.id, restoredAt: null } });
  res.render('cook', {
    title: 'Cooking: ' + r.title, recipe: r, ingredients, plan: cookPlan(r.instructions, ingredients),
    sig: methodSignature(r.instructions),
    moved: fix && fix.after === r.instructions ? movedSteps(fix.before, fix.after) : null,
  });
});

app.get('/temps', (req, res) => {
  res.render('temps', { title: 'Safe cooking temperatures', temps: allTemps() });
});

app.get('/timers', (req, res) => {
  res.render('timers', { title: 'Kitchen timers' });
});

// ── Butchery: whole-animal guides, field to freezer (lib/butchery/) ────────────
// Recipes are linked by tag, so a new beef recipe shows up on the beef guide
// without anyone editing the guide. Same visibility as the recipe list.
const BUTCHERY_TAGS = {
  deer: ['venison', 'deer'], beef: ['beef', 'steak'], pig: ['pork'],
  lamb: ['lamb', 'goat'], rabbit: ['rabbit'], chicken: ['chicken'],
};

app.get('/butchery', (req, res) => {
  res.render('butchery', { title: 'Butchery', guides: butchery.GUIDES, basics: butchery.BASICS });
});

app.get('/butchery/:slug([a-z-]+)', async (req, res, next) => {
  const g = butchery.guide(req.params.slug);
  if (!g) return next();
  const want = BUTCHERY_TAGS[g.slug] || [];
  const rows = want.length ? await Recipe.findAll({ where: visibleWhere(req), attributes: ['id', 'title', 'tags'], order: [['title', 'ASC']] }) : [];
  const recipes = rows
    .filter((r) => String(r.tags || '').split(',').some((t) => want.includes(t.trim().toLowerCase())))
    .slice(0, 24)
    .map((r) => ({ id: r.id, title: r.title }));
  res.render('butchery-guide', { title: `${g.name} butchery`, g, recipes });
});

// ── SEO: robots + a sitemap of the public recipes (food.octo storefront) ─────
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: https://${PUBLIC_HOST}/sitemap.xml\n`);
});

app.get('/sitemap.xml', async (req, res) => {
  const recipes = await Recipe.findAll({ where: publicWhere(), attributes: ['id', 'updatedAt'], order: [['id', 'ASC']] });
  const base = `https://${PUBLIC_HOST}`;
  const esc = (s) => String(s).replace(/&/g, '&amp;');
  const staticUrls = ['/', '/recipes', '/temps', '/timers', '/butchery', ...butchery.GUIDES.map((g) => `/butchery/${g.slug}`)];
  const urls = [
    ...staticUrls.map((u) => ({ loc: base + u })),
    ...recipes.map((r) => ({ loc: `${base}/recipes/${r.id}`, lastmod: r.updatedAt && new Date(r.updatedAt).toISOString().slice(0, 10) })),
  ];
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')
    + '\n</urlset>\n';
  res.type('application/xml').send(xml);
});

// ── Management (login required) ──────────────────────────────────────────────
app.get('/my', requireLogin, async (req, res) => {
  const recipes = await Recipe.findAll({ where: ownedWhere(req), order: [['title', 'ASC']] });
  res.render('my', { title: 'My recipes', recipes: recipes.map(recipeCard) });
});

// What the one-off step tidy changed, and putting one back. You see the recipes
// you may edit; the reviewer also sees the public ones.
const mayFix = (req, r) => !!r && (canEdit(req, r) || (isReviewer(req) && r.visibility === 'public'));

app.get('/my/step-fixes', requireLogin, async (req, res) => {
  const fixes = await stepFixModels.RecipeStepFix.findAll({ order: [['recipeId', 'ASC']] });
  const rows = new Map((await Recipe.findAll({ where: { id: fixes.map((f) => f.recipeId) } })).map((r) => [r.id, r]));
  res.render('step-fixes', {
    title: 'Step numbers fixed',
    fixes: fixes.filter((f) => mayFix(req, rows.get(f.recipeId))).map((f) => {
      const r = rows.get(f.recipeId);
      return {
        id: f.recipeId, title: r.title, before: f.before, after: f.after,
        restored: !!f.restoredAt, edited: !f.restoredAt && r.instructions !== f.after,
      };
    }),
  });
});

app.post('/my/step-fixes/:id(\\d+)/restore', requireLogin, async (req, res, next) => {
  const recipe = await Recipe.findByPk(req.params.id);
  const fix = recipe && await stepFixModels.RecipeStepFix.findOne({ where: { recipeId: recipe.id } });
  if (!fix || !mayFix(req, recipe)) return next(); // 404
  await restoreSteps({ Recipe, fix, recipe });
  res.redirect('/my/step-fixes');
});

app.post('/recipes/:id/visibility', requireLogin, async (req, res, next) => {
  const r = await Recipe.findByPk(req.params.id);
  if (!r || !canEdit(req, r)) return next(); // 404
  await toggleRow(r, { isReviewer: isReviewer(req) });
  res.redirect('/my');
});

// Reviewers see recipes waiting to be public. Anyone else gets the same 404
// as a missing page. Approving is what puts one on the storefront.
app.get('/review', async (req, res, next) => {
  if (!isReviewer(req)) return next();
  const rows = await Recipe.findAll({ where: { reviewStatus: 'pending' }, order: [['updatedAt', 'ASC']] });
  res.render('review', {
    title: 'Recipe review',
    recipes: rows.map((r) => ({
      id: r.id, title: r.title, owner: r.owner || '', servings: r.servings, summary: r.summary || '',
      ingredients: parseIngredients(r), instructions: r.instructions || '',
    })),
  });
});

app.post('/review/:id(\\d+)', async (req, res, next) => {
  if (!isReviewer(req)) return next();
  const r = await Recipe.findByPk(req.params.id);
  const decided = await reviewRow(r, {
    isReviewer: true,
    decision: req.body && req.body.decision,
    note: req.body && req.body.note,
  });
  if (!decided.ok) return next();
  res.redirect('/review');
});

app.get('/login', (req, res) => res.redirect(`${AUTH_PUBLIC_URL}/login`));

// ── Pantry: food dating, preps, GET /api/service/pantry/expiring ────────────
app.use(createPantryRouter({ models: pantryModels, ownerOf, requireLogin, requireServiceToken, isPublicHost }));

// ── 404 + error handler ──────────────────────────────────────────────────────
app.use((req, res) => res.status(404).render('404', { title: 'Not found' }));
app.use((err, req, res, next) => {
  console.error('[kitchen] error:', safeguards.safeError(err));
  res.status(500).json({ ok: false, error: 'internal error' });
});

// Exported for the boot test; only listens when run directly.
async function start() {
  await initDatabase();
  return app.listen(port, () => console.log(`[kitchen] listening on ${port} (build ${BUILD})`));
}
if (require.main === module) {
  start().catch((err) => { console.error('[kitchen] failed to start:', err); process.exit(1); });
}

module.exports = { app, start };
