# octopus-kitchen

A cooking app with a public recipe storefront. One codebase serves two domains:

- **`kitchen.octopustechnology.net`** — the authenticated app: manage your
  recipes, kitchen timers, and safe cooking-temperature references.
- **`food.octopustechnology.net`** — the public storefront: browse recipes that
  have been marked public, no login required.

This is the "control plane + public storefront from one app" pattern used
elsewhere in the estate (the game-server app works the same way): login is
**optional**, and every recipe carries a visibility (`public` / `private`) so
the owner decides what the world sees.

## Architecture

| Concern | Where it lives |
|---|---|
| Recipes, timers, safe temps | this app |
| Recipe visibility + optional auth | this app (owner column, keyed on username) |
| Price checking | delegated to `octopus-shopper`, which holds the store API keys — kitchen calls its internal price endpoint rather than duplicating credentials |
| Auth (SSO) | `octopus-auth` is the only issuer; verified remotely via `@octopus-security/auth-client` |
| Recipe writes from the assistant | a service token (`KITCHEN_SERVICE_TOKEN`) lets the estate's bot save recipes on a user's behalf |

**Stack:** Node + Express, EJS server-rendered views, Sequelize + SQLite,
deployed as a container and fronted by a reverse proxy.

## Data model

A `Recipe` has a title, servings, ingredients (JSON), instructions, tags, a
fridge shelf-life, an `owner`, and a `visibility`. Public-storefront extras
(hero image, prep/cook minutes, summary) feed [Recipe rich
results](https://developers.google.com/search/docs/appearance/structured-data/recipe)
and the photo-led public pages. Every column is nullable/defaulted so schema
changes apply additively — the database is never reset.

## Map

- `index.js` (~290 lines): the whole HTTP surface in order: middleware, host split (`isPublicHost`),
  `/health`, `/api/build`, the service-recipes router, then the pages (`/`, `/recipes`, `/recipes/new`,
  `/recipes/:id`, `/recipes/:id.txt`, `/temps`, `/timers`, `/robots.txt`, `/sitemap.xml`, `/my`,
  `/recipes/:id/visibility`, `/review`), the pantry router, 404 and error handlers.
- `database.js`: the `Recipe` model and `initDatabase()` (sync, indexes, seed). Pantry tables are defined in
  `lib/pantry-models.js` and created additively, never altered.
- `ownership.js`: who owns a row, what a viewer may see (`visibleWhere`, `publicWhere`, `canView`, `canEdit`),
  and the reviewer check. Every query that returns recipes goes through it.
- `routes/service-recipes.js`: the assistant's recipe API (service token plus `X-Service-User`).
- `lib/`: pure helpers. `recipe-review.js` (publication rules, ingredient lines), `recipe-ingredients.js`
  (the one stored ingredient shape), `recipe-import.js`, `pantry.js` + `pantry-routes.js` + `pantry-models.js`
  (the `/pantry` pages), `shelf-life.js`, `et.js` (dates in ET), `safeguards.js` (headers, safe errors).
- `recipes-seed.js` (~1,500 lines of data): the starter recipe book, seeded by title (new ones added, existing
  never touched). Sections, in order: Helpers (`ing`), Baking helpers (`MUFFINS`, `FROSTING`, `combined`), `RECIPES`
  (grouped by comment: fried rice, chicken, ground beef, steak, daily staple, baking, cheesecake), `seedDefaultRecipes`.
- `safe-temps.js`, `kitchen-tools.js`, `amazon.js`, `recipe-text.js`: temperature references, the equipment
  matcher, affiliate links, and the plain-text export.
- `views/*.ejs` with `views/partials/` (head, nav, foot): server-rendered pages. `public/`: `theme.css`,
  `timers.js`, `recipe-export.js`, the on-device label reader (`nutrition-scan.js`, `nutrition-parse.js`, vendored OCR in `vendor/`).
- `build.js` (build stamp and `asset()` versioned URLs), `appAccess.js` (access gate), `hub.json`.
- `scripts/migrate-from-shopper.js`: one-off, additive copy of recipes from the older app.
- `test/*.test.js`: `node:test` suites.

## Adding things

`npm test` runs `node --test test/*.test.js`. With no local `node_modules`, borrow a sibling's:
`node ../octopus-vault/scripts/lenders.mjs octopus-kitchen` prints the `NODE_PATH`.

- **A page.** Add the route in `index.js` before the 404 handler (use `requireLogin` for app-only pages), a
  view in `views/` using the head/nav/foot partials, and a nav link in `views/partials/nav.ejs`. Query recipes
  only through `ownership.js`. Test: `test/recipe-page.test.js` shows how a view is rendered; `test/boots.test.js`
  loads the entrypoint, so a module-load error fails it.
- **A recipe API route for the assistant.** Add it to `routes/service-recipes.js`; it must scope by the
  `X-Service-User` owner. Test: `test/service-recipes.test.js` (runs the real app).
- **A pantry feature.** Routes in `lib/pantry-routes.js`, models in `lib/pantry-models.js`, pure logic in
  `lib/pantry.js` or `lib/shelf-life.js`. Test: `test/pantry.test.js` (includes "another user's item is 404
  everywhere, admin included"), `test/shelf-life.test.js`.
- **A column or table.** Add the field to the model, nullable or defaulted. `Recipe` columns go through
  `sync({ alter: true })` in `initDatabase()`; pantry models are marked `additiveOnly: true` and only ever gain
  nullable columns (alter rebuilds a SQLite table, so do not use it on them). Never drop a column and never
  `sync({ force: true })`; back up the data volume before an alter. Test: `test/pantry-migrate.test.js` for the
  additive pattern.
- **A starter recipe.** Add it to `RECIPES` in `recipes-seed.js` (matched by title). `test/recipe-page.test.js`
  checks every starter recipe is well formed.
- **A safe temperature or equipment match.** Edit `safe-temps.js` or `kitchen-tools.js`.
- **An env var.** Read it in code with a safe default, then pass it in `docker-compose.yml` (a name the compose
  does not pass never reaches the container) and add a placeholder to `.env.example`. Never commit a value.
- **Owner-scoped rows.** A viewer who may not see a row gets 404, never 403.

## Running locally

```sh
cp .env.example .env      # fill in values
npm install
npm start                 # http://localhost:3014
```

The database is created and seeded with a starter recipe book on first boot.

## Deploy

`main` auto-deploys via the estate's Portainer git-polling. `/api/build`
returns a content-derived stamp so a deploy that landed can be told from one
that didn't:

```sh
curl -s https://food.octopustechnology.net/api/build
```

## Notes

The recipe book was first built inside `octopus-shopper` and moved here so
shopper can stay focused on price comparison. Shopper remains the price engine
kitchen calls.
