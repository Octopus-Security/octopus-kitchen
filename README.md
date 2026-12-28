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

## Using it

1. **Find a recipe**
   1. Open the Kitchen app from the hub.
   2. Press **Recipes** at the top of the page.
   3. Type a dish or an ingredient in the **Search recipes or ingredients** box.
   4. Press the recipe you want.
   5. You should now see its **Ingredients** and **Method**.

2. **Change how many servings a recipe makes**
   1. Open the recipe.
   2. Drag the **Servings** slider until the number is what you want.
   3. Check that the ingredient amounts have changed.
   4. Do not trust the times or pan sizes in the method: they are still for the original batch.
   5. Press **Reset** to go back to the original amounts.

3. **Make your shopping list**
   1. Open the recipe you are going to cook.
   2. Press **Cooking mode**.
   3. Press the **1 · Shop** tab.
   4. Tick each ingredient you already have.
   5. Press **Copy what's still needed**.
   6. Check that the button says **Copied**.
   7. Paste the list into your notes or a message to yourself.

4. **Get ready before you cook**
   1. Open the recipe you are going to cook.
   2. Press **Cooking mode**.
   3. Press the **2 · Prep** tab.
   4. Do not turn on the stove yet.
   5. Under **Get out**, fetch each thing on the list and tick it.
   6. If the list says to preheat the oven, turn the oven on to the temperature shown.
   7. Under **Measure and chop**, prepare each ingredient and tick it.
   8. Press **Start cooking**.

5. **Cook, one step at a time**
   1. Open the recipe you are going to cook.
   2. Press **Cooking mode**.
   3. Press the **3 · Cook** tab.
   4. Do the one thing written on the screen.
   5. If there is a button that starts a timer, press it.
   6. When a step shows a temperature, push an instant-read thermometer into the thickest part of the food.
   7. Check that the food reached the temperature on the screen, for example 165°F for chicken or 160°F for ground meat.
   8. If it has not, keep cooking and check again in 2 minutes.
   9. Press **Next** to see the following step.
   10. Press **Finish** on the last step.
   11. Turn every stove burner OFF, then tick that line.
   12. If you used the oven, turn it OFF and tick that line.
   13. Put the leftovers in the fridge within 2 hours.

6. **Check a safe cooking temperature**
   1. Press **Safe temps** at the top of the page.
   2. Find your food in the list.
   3. Push an instant-read thermometer into the thickest part, away from bone.
   4. Check that it reads at least the number shown.
   5. If the **Rest** column shows a time, leave the food to rest that long before cutting.

7. **Run kitchen timers**
   1. Press **Timers** at the top of the page.
   2. Type a name for the timer, such as Rice.
   3. Type the minutes in the **min** box.
   4. Press **Add timer**.
   5. Check that the timer starts counting down.
   6. Keep this page open: these timers are lost if you close or reload it.
   7. When the timer says **Done**, check your food, then press **Remove**.

8. **Add your own recipe**
   1. Press **Add a recipe** at the top of the page.
   2. Type the dish name in the **Name** box.
   3. Set the number in the **Servings** box.
   4. Type the **Ingredients**, one on each line, such as 2 cups rice.
   5. Type the **Method**, one step on each line.
   6. Do not type "Step 1" or numbers: the app numbers the steps.
   7. To start a section, type its name in capitals on its own line, such as SAUCE.
   8. Leave **Ask to publish this** unticked to keep it to yourself.
   9. Press **Save recipe**.
   10. Check that the new recipe page opens.

9. **Ask for your recipe to be public, or make it private again**
   1. Press **My recipes** at the top of the page.
   2. Press **Ask to publish** next to the recipe.
   3. Check that it now says **waiting for review**.
   4. To hide a recipe that is already public, press **Make private** next to it.

10. **Add food to your pantry**
    1. Press **Pantry** at the top of the page.
    2. Press **Add food**.
    3. Type the food in the **Name** box.
    4. Choose the **Kind of food**.
    5. If you have opened it, set the **Opened** date.
    6. If the pack has a best-by date, set **Printed best-by**.
    7. Press **Save** at the bottom.
    8. Check that the food appears with its estimated date.
    9. Treat the date as a guess: if the food looks or smells wrong, throw it out.

11. **Use up or throw out pantry food**
    1. Press **Pantry** at the top of the page.
    2. Look at **Use soon or check** first.
    3. When you open something, press **Opened today** on it.
    4. When you use it all, press **Finished**.
    5. If it went bad, press **Spoiled today** so the next estimate is shorter.
    6. If you pressed the wrong button, open **Finished and spoiled** and press **Put back**.

12. **Record a meal prep or a shake**
    1. Add each ingredient to the pantry first.
    2. Press **Pantry** at the top of the page.
    3. Press **New prep**.
    4. Type a name in the **Name** box.
    5. Choose the **Kind**.
    6. Set the **Made** date.
    7. Type how many **Portions** the batch makes.
    8. Under **Ingredient 1**, choose a food from the list.
    9. Type how many label servings of it went into the whole batch.
    10. Repeat for each other ingredient, then press **Save prep**.
    11. Each time you eat one portion, press **One less** on the prep.

13. **See which recipes had their step numbers fixed**
    1. Press **My recipes** at the top of the page.
    2. Press **Step numbers fixed**.
    3. Press **Open recipe** to check one.
    4. Check that the steps are numbered in order.
    5. If one is wrong, go back and press **Put the old steps back** under that recipe.
    6. Check that it says **old steps are back**.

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
- `lib/`: pure helpers. `recipe-steps.js` (tidies and reads a method; every write goes through it, by a hook in
  `database.js`), `step-fixes.js` (the one-off tidy of stored rows at start, and its undo), `recipe-review.js` (publication rules, ingredient lines), `recipe-ingredients.js`
  (the one stored ingredient shape), `recipe-import.js`, `pantry.js` + `pantry-routes.js` + `pantry-models.js`
  (the `/pantry` pages), `shelf-life.js`, `et.js` (dates in ET), `safeguards.js` (headers, safe errors).
- `recipes-seed.js` (~1,500 lines of data): the starter recipe book, seeded by title (new ones added, existing
  never touched). Sections, in order: Helpers (`ing`), Baking helpers (`MUFFINS`, `FROSTING`, `combined`), `RECIPES`
  (grouped by comment: fried rice, chicken, ground beef, steak, daily staple, baking, cheesecake), `seedDefaultRecipes`.
- `safe-temps.js`, `kitchen-tools.js`, `amazon.js`, `recipe-text.js`: temperature references, the equipment
  matcher, affiliate links, and the plain-text export.
- `views/*.ejs` with `views/partials/` (head, nav, foot): server-rendered pages. `public/`: `theme.css`,
  `timers.js`, `recipe-export.js`, the on-device label reader (`nutrition-scan.js`, `nutrition-parse.js`, vendored OCR in `vendor/`).
- The suite look: `partials/head.ejs` links the kit (theme boot, tokens, `data-app="kitchen"` accent, `aliases/kitchen.css`,
  base, components, layout, served at `/kit` by `kitAssets()` in `index.js`) before `theme.css`, which holds no colours
  of its own except the butchery drawings (`.bd-`). The nav (`partials/nav.ejs`) is the kit `.o-nav`.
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
- **A new way for a recipe to come in.** Save through the `Recipe` model and the method is tidied for you. A raw
  query would skip it. Test: `test/recipe-steps.test.js`.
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

## Routes

Pages and APIs in `index.js`, the assistant's recipe API in `routes/service-recipes.js`, and the pantry in `lib/pantry-routes.js`. "Signed in" pages send a signed-out visitor to the sign-in page; on the public storefront host the app is anonymous and the pantry does not exist.

| Path | Method | Auth | Purpose |
|---|---|---|---|
| `/health`, `/api/build` | GET | none | liveness and build stamp |
| `/api/user-data` | POST | one-time ticket from auth | export or delete one person's data |
| `/` | GET | none | the storefront's public recipes, or the kitchen tools page on the app host |
| `/recipes` | GET | none | recipes you may see |
| `/recipes/new` | GET | signed in | the new recipe form |
| `/recipes` | POST | signed in | save a new recipe |
| `/recipes/:id` | GET | none (private ones 404 for others) | one recipe; `/recipes/:id.txt` is the plain-text copy |
| `/recipes/:id/cook` | GET | none (private ones 404 for others) | cook mode |
| `/recipes/:id/visibility` | POST | signed in, your recipe | ask for public, or make it private again |
| `/my` | GET | signed in | your recipes |
| `/my/step-fixes` | GET | signed in | recipes whose steps the one-off tidy changed |
| `/my/step-fixes/:id/restore` | POST | signed in, your recipe (reviewer: public ones too) | put the old steps back |
| `/review` | GET | reviewer (404 for anyone else) | recipes waiting to be public |
| `/review/:id` | POST | reviewer (404 for anyone else) | approve or refuse one |
| `/temps`, `/timers` | GET | none | safe temperatures; kitchen timers |
| `/butchery`, `/butchery/:slug` | GET | none | cuts of meat |
| `/robots.txt`, `/sitemap.xml` | GET | none | for search engines |
| `/login` | GET | none | redirects to the central sign-in |
| `/pantry` | GET, POST | signed in, app host only | the pantry list; add an item |
| `/pantry/new`, `/pantry/:id/edit` | GET | signed in, app host only | the add and edit forms |
| `/pantry/:id`, `/pantry/:id/opened`, `/pantry/:id/delete` | POST | signed in, app host only | save, mark opened, delete |
| `/pantry/preps/new`, `/pantry/preps` | GET, POST | signed in, app host only | record a meal prep |
| `/pantry/preps/:id/portions`, `/pantry/preps/:id/delete` | POST | signed in, app host only | use portions; delete a prep |
| `/pantry/:id/finished`, `/pantry/:id/spoiled`, `/pantry/:id/restore` | POST | signed in, app host only | used up, thrown out, or brought back (the same three under `/pantry/preps/:id/`) |
| `/pantry/shelf-life` | GET | signed in, app host only | what the app has learned about shelf life, and the default table |
| `/pantry/observations/:id/delete` | POST | signed in, app host only | forget one learned observation |
| `/api/recipes` | GET, POST | `X-Service-Token` (the assistant) | list or add recipes |
| `/api/recipes/:id` | GET, PATCH | `X-Service-Token`; PATCH also needs `X-Service-User` | read or change one (also `POST /api/recipes/:id/edit`) |
| `/api/recipes/:id/visibility` | POST | `X-Service-Token` and `X-Service-User` | ask for public or make private |
| `/api/public-recipes` | GET | `X-Service-Token` and `X-Service-User` | public recipes |
| `/api/public-recipes/:id/copy` | POST | `X-Service-Token` and `X-Service-User` | copy a public recipe into the account |
| `/api/service/pantry/expiring` | GET | `X-Service-Token` | pantry food near its date |

Keep this table in the same commit as a route change.
