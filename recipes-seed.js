/**
 * seed-recipes.js — the house meal rotation, seeded by title so
 * it's fully idempotent (new recipes are added, existing ones never touched,
 * nothing ever duplicated regardless of how many times it runs).
 *
 * Design priorities:
 *  - Microwaveable at work: saucy/moist dishes, instructions include reheat tip
 *  - Batch-cooked Sunday → keeps 4-5 days in fridge, containers ready to grab
 *  - High protein, minimal processed food, maximum overlap in ingredient pool
 *  - Toppings / garnish suggestions included for balanced meals
 */

'use strict';

const { Op } = require('sequelize');

// ── Helpers ───────────────────────────────────────────────────────────────────

const REHEAT = 'Reheat: microwave 2-3 min, add a small splash of water and cover with a damp paper towel, stir halfway through.';
const GLASS = 'Glass containers: let food cool uncovered about 30 min, then lid and refrigerate within 2 hours of cooking. Reheat with the lid off or set loosely on top. Do not move glass straight from the fridge into a hot oven, or put cold water into hot glass: sudden temperature changes can crack it.';

function ing(name, quantity, unit = '') {
  return { name, quantity: String(quantity), unit };
}


// ── Baking: two recipes that are also one ─────────────────────────────────────
//
// The muffins and the frosting each stand alone, and the combined entry is the
// two of them together. Writing that third entry out by hand would be a copy of
// both, and the first ingredient anyone corrected would leave the copy behind
// still saying the old thing — silently, because nothing compares them.
//
// So it is composed instead. `combined()` concatenates the ingredients, joins
// the methods under headings, and takes the SHORTER of the two shelf lives —
// an upper bound rather than a promise. A frosted muffin does not keep as long
// as either half does on its own, but "no longer than its shortest-lived part"
// is derivable, and a guessed number is not.

const MUFFINS = {
  title: 'Chocolate blueberry muffins',
  servings: 12, keepsForDays: 5,
  tags: 'baking,dessert,sweet,muffin,chocolate,blueberry,make-ahead',
  ingredients: [
    ing('all-purpose flour', '1½', 'cups'),
    ing('unsweetened cocoa powder (Dutch-processed or standard)', '½', 'cup'),
    ing('granulated sugar', '¾', 'cup'),
    ing('packed brown sugar', '¼', 'cup'),
    ing('baking soda', 1, 'tsp'),
    ing('baking powder', '½', 'tsp'),
    ing('salt', '½', 'tsp'),
    ing('large eggs', 2, 'eggs'),
    ing('neutral oil (canola or vegetable)', '½', 'cup'),
    ing('buttermilk (or whole milk + 1 tsp white vinegar)', '¾', 'cup'),
    ing('vanilla extract', 1, 'tsp'),
    ing('fresh or frozen blueberries', '1¼', 'cups'),
  ],
  instructions: [
    '1. Prepare the oven and pan: preheat to 375°F (190°C) and line a 12-cup muffin tin with paper liners.',
    '2. Whisk the dry ingredients: in a large bowl, whisk together the flour, cocoa powder, both sugars, baking soda, baking powder and salt. Break up any brown sugar clumps.',
    '3. Combine the wet ingredients: in a separate bowl, whisk the eggs, oil, buttermilk and vanilla extract until completely smooth.',
    '4. Fold the batter: toss the blueberries in a little flour first so they do not sink. Pour the wet ingredients into the dry and stir gently; right before it is fully mixed, add the blueberries (a teaspoon of flour matters most with frozen ones, which otherwise sink and bleed). Fold until just combined.',
    '5. Bake and cool: fill the muffin cups almost to the top. Bake 18-22 minutes, until a toothpick in the centre comes out mostly clean. Cool completely on a wire rack before frosting.',
  ],
};

const FROSTING = {
  title: 'Peanut butter cream cheese frosting',
  // Makes enough for a dozen muffins, so it is measured the same way — "one
  // serving" is one muffin's worth, which is what makes the shopping list add
  // up when this is made alongside them.
  servings: 12, keepsForDays: 7,
  tags: 'baking,dessert,sweet,frosting,peanut-butter,no-bake',
  ingredients: [
    ing('full-fat cream cheese, room temperature', 8, 'oz'),
    ing('creamy peanut butter (not natural / oil-separated)', '½', 'cup'),
    ing('unsalted butter, softened', '¼', 'cup'),
    ing('powdered sugar', 2, 'cups'),
    ing('vanilla extract', 1, 'tsp'),
    ing('salt', 1, 'pinch'),
  ],
  instructions: [
    '1. Cream the bases: with a hand mixer on medium, beat the softened cream cheese, peanut butter and butter until perfectly smooth and fluffy, about 2 minutes.',
    '2. Incorporate the sugar: turn the mixer to low and add the powdered sugar gradually, about ½ cup at a time, to prevent a mess.',
    '3. Add vanilla and finish: add the vanilla extract and salt, turn the mixer back up to medium-high and whip another 1-2 minutes until light and spreadable.',
    '4. Frost: wait until whatever you are frosting is entirely at room temperature, then spread with a knife or pipe it on.',
  ],
};

/** The two together: ingredients concatenated, methods kept as labelled halves. */
function combined(base, topping) {
  return {
    title: `${base.title} with ${topping.title.toLowerCase()}`,
    servings: base.servings,
    // Whichever runs out first — here the muffin (5) rather than the frosting
    // (7), which is the opposite of what you would assume from the cream cheese.
    keepsForDays: Math.min(base.keepsForDays, topping.keepsForDays),
    tags: [...new Set([...base.tags.split(','), ...topping.tags.split(',')])]
      .filter(t => t !== 'no-bake')   // it is not, once the muffins are in it
      .join(','),
    ingredients: [...base.ingredients, ...topping.ingredients],
    instructions: [
      `FOR THE ${base.title.toUpperCase()}`,
      ...base.instructions,
      '',
      `FOR THE ${topping.title.toUpperCase()}`,
      ...topping.instructions.map(s => s.replace(/whatever you are frosting is/, 'the muffins are')),
      '',
      'Make the frosting while the muffins cool. Frosted muffins need the fridge — the cream cheese is perishable and they will not keep on the counter.',
    ],
  };
}

// ── Recipe definitions ────────────────────────────────────────────────────────

const RECIPES = [

  // ══════════════════════════════════════════════════════════════════════════
  // FRIED RICE
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Chicken fried rice',
    servings: 5, keepsForDays: 4, prepMinutes: 15, cookMinutes: 20,
    tags: 'fried-rice,chicken,asian,batch,microwave-friendly,meal-prep',
    ingredients: [
      ing('chicken thighs', 1.5, 'lb'), ing('day-old cooked white rice', 4, 'cups'),
      ing('frozen stir-fry vegetable mix', 1, 'bag'), ing('eggs', 3, 'eggs'),
      ing('garlic', 4, 'cloves'),
      ing('soy sauce', '¼', 'cup'), ing('sesame oil', 2, 'tbsp'),
      ing('neutral oil (vegetable or avocado)', 2, 'tbsp'),
      ing('green onion', 3, 'stalks — topping'),
    ],
    instructions: [
      '1. Rice: cook it the day before and refrigerate it. If using fresh rice, spread it on a sheet pan to cool fast and refrigerate within 1 hour (warm rice left out grows Bacillus cereus).',
      '2. Cut chicken thighs into bite-size pieces. Season with salt + pepper.',
      '3. Heat the neutral oil in a large skillet or wok on high. Cook chicken with minced garlic 7-8 min, stirring, until browned and 165°F (74°C) inside. Move to a plate.',
      '4. Pour in the beaten eggs and scramble until fully set, breaking into small pieces. Move to the plate.',
      '5. Add sesame oil + cold rice. Press flat and leave 2 min for a light crust, then stir-fry 3 min.',
      '6. Add the frozen veg straight from the bag. Stir-fry 3 min until hot.',
      '7. Return chicken + eggs, pour soy sauce over, toss until evenly coated and steaming hot.',
      'Portion: 5 glass containers. Fill each with fried rice, mixed evenly (no layers needed). Keep green onion, sesame seeds and sriracha in a separate small container and add after reheating.',
      'Freezer: freezes well 2-3 months. Thaw overnight in the fridge, then reheat.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Beef fried rice',
    servings: 5, keepsForDays: 4, prepMinutes: 15, cookMinutes: 20,
    tags: 'fried-rice,beef,ground-beef,asian,batch,microwave-friendly,cheap,meal-prep',
    ingredients: [
      ing('ground beef', 1, 'lb'), ing('day-old cooked white rice', 4, 'cups'),
      ing('frozen stir-fry vegetable mix', 1, 'bag'), ing('eggs', 3, 'eggs'),
      ing('yellow onion', 1, 'whole'), ing('garlic', 4, 'cloves'),
      ing('soy sauce', '¼', 'cup'), ing('sesame oil', 2, 'tbsp'),
      ing('neutral oil', 1, 'tbsp'), ing('green onion', 3, 'stalks — topping'),
    ],
    instructions: [
      '1. Rice: cook it the day before and refrigerate it. If using fresh rice, spread it on a sheet pan to cool fast and refrigerate within 1 hour (warm rice left out grows Bacillus cereus).',
      '2. Brown the ground beef with diced onion + garlic in a hot wok or large skillet, breaking it up, 7-8 min until no pink remains and it reaches 160°F (71°C). Drain extra fat. Move to a plate.',
      '3. Scramble the beaten eggs in the same pan until fully set. Move to the plate.',
      '4. Add sesame oil + cold rice. Stir-fry 4 min.',
      '5. Add frozen veg straight from the bag, cook 3 min until hot.',
      '6. Return beef + eggs, add soy sauce, toss until glossy and steaming hot.',
      'Portion: 5 glass containers, fried rice mixed evenly. Keep green onion, sesame seeds and chili crisp or sriracha in a separate small container and add after reheating.',
      'Freezer: freezes well 2-3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Egg fried rice (no meat — quick)',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 15,
    tags: 'fried-rice,eggs,vegetarian,asian,quick,cheap,microwave-friendly,meal-prep',
    ingredients: [
      ing('day-old cooked white rice', 4, 'cups'), ing('eggs', 5, 'eggs'),
      ing('frozen stir-fry vegetable mix', 1, 'bag'), ing('yellow onion', 1, 'whole'),
      ing('garlic', 3, 'cloves'), ing('soy sauce', 3, 'tbsp'), ing('sesame oil', 2, 'tbsp'),
      ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Rice: cook it the day before and refrigerate it. If using fresh rice, spread it on a sheet pan to cool fast and refrigerate within 1 hour (warm rice left out grows Bacillus cereus).',
      '2. Heat the neutral oil in a large skillet on medium-high. Scramble the beaten eggs until fully set, breaking small. Move to a plate.',
      '3. In the same pan, cook diced onion + garlic in the sesame oil 3 min. Add cold rice and stir-fry 4 min.',
      '4. Add frozen veg straight from the bag, cook 3 min until hot.',
      '5. Return eggs, add soy sauce, toss until evenly coated.',
      'Portion: 4 glass containers, fried rice mixed evenly. Keep green onion and chili oil in a separate small container and add after reheating.',
      'Freezer: freezes well 2-3 months (eggs are cooked through). Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Kimchi fried rice',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 20,
    tags: 'fried-rice,asian,kimchi,spicy,chicken,quick,microwave-friendly,meal-prep',
    ingredients: [
      ing('day-old cooked white rice', 4, 'cups'), ing('kimchi (store-bought)', 1, 'cup'),
      ing('chicken thighs or ground beef', 0.75, 'lb'), ing('eggs', 3, 'eggs'),
      ing('soy sauce', 2, 'tbsp'), ing('sesame oil', 1, 'tbsp'),
      ing('garlic', 3, 'cloves'), ing('green onion', 4, 'stalks'),
    ],
    instructions: [
      '1. Rice: cook it the day before and refrigerate it. If using fresh rice, spread it on a sheet pan to cool fast and refrigerate within 1 hour (warm rice left out grows Bacillus cereus).',
      '2. Cube the chicken (or use ground beef). Cook with garlic in a large skillet on medium-high 7-8 min until chicken is 165°F (74°C), or ground beef is 160°F (71°C) with no pink. Move to a plate.',
      '3. Add the kimchi to the pan and stir-fry 2 min until slightly caramelized.',
      '4. Add cold rice, soy sauce and sesame oil. Toss 3-4 min until hot.',
      '5. Push rice aside, scramble the beaten eggs in the gap until fully set, then stir them in. Return the protein and stir.',
      'Portion: 4 glass containers, fried rice mixed evenly. Keep green onion, sesame seeds and nori strips in a separate small container and add after reheating.',
      'Freezer: freezes well 2-3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // ASIAN NOODLES + STIR-FRY
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Chicken stir-fry lo mein',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 20,
    tags: 'noodles,chicken,asian,stir-fry,batch,microwave-friendly,lo-mein,meal-prep',
    ingredients: [
      ing('chicken thighs', 1, 'lb'), ing('lo mein noodles (or spaghetti in a pinch)', 12, 'oz'),
      ing('frozen stir-fry vegetable mix', 1, 'bag'), ing('garlic', 4, 'cloves'),
      ing('soy sauce', '¼', 'cup'), ing('oyster sauce', 2, 'tbsp'),
      ing('sesame oil', 1, 'tbsp'), ing('neutral oil', 2, 'tbsp'),
      ing('ginger (fresh or paste)', 1, 'tbsp'), ing('green onion', 4, 'stalks'),
    ],
    instructions: [
      '1. Cook the noodles per the package, 1 min less than the time given (they soften more when reheated). Drain and toss with the sesame oil so they do not stick.',
      '2. Slice the chicken thin. Heat the neutral oil in a large skillet or wok on high. Cook chicken with garlic + ginger 6-7 min until browned and 165°F (74°C) inside.',
      '3. Add frozen veg straight from the bag, cook 3-4 min until hot.',
      '4. Add noodles, soy sauce and oyster sauce. Toss hard 2 min until evenly coated and steaming.',
      'Portion: 4 glass containers, noodles mixed evenly. Keep green onion, sesame seeds and sriracha in a separate small container and add after reheating.',
      'Freezer: best fresh, does not freeze well (noodles go mushy).',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Beef stir-fry noodles',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 20,
    tags: 'noodles,beef,ground-beef,asian,stir-fry,batch,microwave-friendly,meal-prep',
    ingredients: [
      ing('ground beef (or sliced flank steak)', 1, 'lb'),
      ing('lo mein or yakisoba noodles', 12, 'oz'),
      ing('frozen stir-fry vegetable mix', 1, 'bag'), ing('garlic', 4, 'cloves'),
      ing('soy sauce', '¼', 'cup'), ing('oyster sauce', 2, 'tbsp'),
      ing('sesame oil', 2, 'tbsp'), ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Cook the noodles per the package, 1 min less than the time given. Drain and toss with a little of the sesame oil.',
      '2. Brown the ground beef with garlic in a large skillet or wok on high, breaking it up, 6-8 min until no pink remains and it reaches 160°F (71°C). Drain the fat. (If using sliced steak, cook until 145°F (63°C) and rest 3 min.)',
      '3. Add frozen veg straight from the bag, cook 3 min until hot.',
      '4. Add noodles, soy sauce, oyster sauce and the rest of the sesame oil. Toss 2 min.',
      'Portion: 4 glass containers, noodles mixed evenly. Keep green onion, sesame seeds and chili garlic sauce in a separate small container and add after reheating.',
      'Freezer: best fresh, does not freeze well (noodles go mushy).',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Yakisoba (Japanese stir-fry noodles)',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 20,
    tags: 'noodles,asian,japanese,yakisoba,chicken,batch,microwave-friendly,meal-prep',
    ingredients: [
      ing('yakisoba noodles (or any ramen/lo mein noodles)', 12, 'oz'),
      ing('chicken thighs or ground beef', 1, 'lb'),
      ing('frozen stir-fry vegetable mix', 1, 'bag'), ing('yellow onion', 1, 'whole'),
      ing('Worcestershire sauce', 2, 'tbsp'), ing('soy sauce', 2, 'tbsp'),
      ing('ketchup', 1, 'tbsp'), ing('oyster sauce', 1, 'tbsp'),
      ing('sesame oil', 1, 'tbsp'), ing('garlic', 3, 'cloves'),
      ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Sauce: stir Worcestershire + soy + ketchup + oyster sauce together in a small bowl.',
      '2. Cook the noodles per the package, 1 min less than the time given. Drain.',
      '3. Heat the neutral oil in a large skillet on high. Cook sliced chicken (or ground beef) with garlic + sliced onion 7-8 min, until chicken is 165°F (74°C) or beef is 160°F (71°C) with no pink.',
      '4. Add frozen veg straight from the bag, cook 3 min.',
      '5. Add noodles + sauce. Toss on high heat 2-3 min until lightly caramelized. Drizzle with sesame oil.',
      'Portion: 4 glass containers, noodles mixed evenly. Keep green onion, sesame seeds, pickled ginger and Kewpie mayo in a separate small container and add after reheating.',
      'Freezer: best fresh, does not freeze well (noodles go mushy).',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Garlic sesame noodles (cold or hot)',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 10,
    tags: 'noodles,asian,cold,no-cook-after-boil,vegetarian,batch,quick,meal-prep',
    ingredients: [
      ing('spaghetti or lo mein noodles', 12, 'oz'), ing('garlic', 5, 'cloves — minced'),
      ing('soy sauce', 3, 'tbsp'), ing('sesame oil', 3, 'tbsp'),
      ing('rice vinegar', 1, 'tbsp'), ing('peanut butter', 2, 'tbsp'),
      ing('honey or sugar', 1, 'tbsp'), ing('sriracha', 1, 'tbsp'),
      ing('neutral oil', 2, 'tbsp'), ing('green onion', 4, 'stalks'),
      ing('cucumber (optional, for freshness)', 0.5, 'cucumber sliced'),
    ],
    instructions: [
      '1. Cook the noodles per the package. Drain and rinse under cold water so they do not clump.',
      '2. Sauce: whisk soy + sesame oil + peanut butter + vinegar + honey + sriracha in a large bowl.',
      '3. Heat the neutral oil in a small pan until very hot (about 1 min). Pour it over the minced garlic in a heatproof bowl (it sizzles), then stir into the sauce.',
      '4. Toss the noodles in the sauce until coated.',
      'Portion: 4 glass containers, noodles mixed evenly. Keep green onion, cucumber and sesame seeds in a separate small container and add after reheating. Good cold straight from the fridge, or reheat.',
      'Protein add-on: sliced cooked chicken (165°F / 74°C) or a hard-boiled egg, kept in the same separate container.',
      'Freezer: best fresh, does not freeze well (noodles go mushy).',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Dan Dan inspired noodles (spicy peanut ground beef)',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 20,
    tags: 'noodles,asian,spicy,ground-beef,peanut,batch,microwave-friendly,meal-prep',
    ingredients: [
      ing('ground beef or ground pork', 1, 'lb'), ing('spaghetti or lo mein noodles', 12, 'oz'),
      ing('garlic', 4, 'cloves'), ing('soy sauce', 3, 'tbsp'),
      ing('peanut butter', 3, 'tbsp'), ing('sesame oil', 2, 'tbsp'),
      ing('rice vinegar', 1, 'tbsp'), ing('sriracha or chili paste', 1, 'tbsp'),
      ing('chicken broth or water', '¼', 'cup'), ing('green onion', 4, 'stalks'),
    ],
    instructions: [
      '1. Sauce: whisk peanut butter + soy + sesame oil + vinegar + sriracha + broth until smooth.',
      '2. Cook the noodles per the package, 1 min less than the time given. Save a splash of the cooking water, then drain.',
      '3. Brown the ground beef with garlic in a large skillet on medium-high, breaking it up, 6-8 min until no pink remains and it reaches 160°F (71°C). Drain the fat.',
      '4. Pour the sauce over the beef and stir 1 min. Add the noodles and toss. Thin with a splash of cooking water if too thick.',
      'Portion: 4 glass containers, noodles mixed evenly with the beef sauce. Keep green onion, cucumber, sesame seeds and extra chili oil in a separate small container and add after reheating.',
      'Freezer: best fresh, does not freeze well (noodles go mushy).',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Pad Thai style noodles (chicken)',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 20,
    tags: 'noodles,asian,thai,chicken,batch,microwave-friendly,pad-thai,meal-prep',
    ingredients: [
      ing('rice noodles (flat, 6-8mm) or lo mein noodles', 12, 'oz'),
      ing('chicken thighs', 1, 'lb'), ing('eggs', 3, 'eggs'),
      ing('frozen stir-fry veg mix', 1, 'bag'), ing('garlic', 3, 'cloves'),
      ing('fish sauce (or soy sauce)', 3, 'tbsp'), ing('soy sauce', 2, 'tbsp'),
      ing('lime juice', 2, 'tbsp'), ing('sugar or honey', 1, 'tbsp'),
      ing('neutral oil', 2, 'tbsp'), ing('green onion', 4, 'stalks'),
      ing('crushed peanuts', '¼', 'cup — topping'),
    ],
    instructions: [
      '1. Sauce: stir fish sauce + soy + lime juice + sugar together in a small bowl.',
      '2. Soak the rice noodles in hot tap water 8-10 min until bendy but still firm (or cook lo mein per the package). Drain.',
      '3. Heat the oil in a large skillet or wok on high. Cook thinly sliced chicken with garlic 6-7 min until browned and 165°F (74°C) inside. Push to one side.',
      '4. Pour the beaten eggs into the empty side and scramble until fully set.',
      '5. Add frozen veg straight from the bag and the noodles. Pour the sauce over. Toss hard 3 min until absorbed and steaming.',
      'Portion: 4 glass containers, noodles mixed evenly. Keep peanuts, green onion, lime wedge and sriracha in a separate small container and add after reheating.',
      'Freezer: best fresh, does not freeze well (noodles go mushy).',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // CHICKEN DISHES
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Teriyaki chicken rice bowl',
    servings: 5, keepsForDays: 4, prepMinutes: 15, cookMinutes: 25,
    tags: 'rice-bowl,chicken,asian,teriyaki,batch,microwave-friendly,high-protein,meal-prep',
    ingredients: [
      ing('chicken thighs', 2, 'lb'), ing('cooked white rice', 4, 'cups'),
      ing('frozen stir-fry veg mix', 1, 'bag'),
      ing('soy sauce', '¼', 'cup'), ing('honey or brown sugar', 3, 'tbsp'),
      ing('garlic', 4, 'cloves'), ing('ginger', 1, 'tsp'), ing('sesame oil', 1, 'tbsp'),
      ing('cornstarch', 1, 'tsp — thickener'), ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus).',
      '2. Sauce: whisk soy + honey + minced garlic + ginger + sesame oil + cornstarch + 2 tbsp water in a small bowl.',
      '3. Cube the chicken. Sear in the hot neutral oil in a large skillet 7-8 min until browned and 165°F (74°C) inside.',
      '4. Pour the sauce over the chicken and simmer 2 min until glossy. Move to a bowl.',
      '5. Cook the frozen veg in the same pan 4 min until hot.',
      'Portion: 5 glass containers. Rice on the bottom, veg in the middle, teriyaki chicken and sauce on top so the sauce soaks down into the rice. Keep sesame seeds, green onion and sriracha in a separate small container; add avocado fresh on the day.',
      'Freezer: freezes well 2-3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Honey garlic chicken rice bowl',
    servings: 5, keepsForDays: 4, prepMinutes: 15, cookMinutes: 25,
    tags: 'rice-bowl,chicken,batch,microwave-friendly,high-protein,sweet-savory,meal-prep',
    ingredients: [
      ing('chicken thighs', 2, 'lb'), ing('cooked white rice', 4, 'cups'),
      ing('frozen stir-fry veg mix', 1, 'bag'), ing('garlic', 6, 'cloves'),
      ing('honey', 3, 'tbsp'), ing('soy sauce', 3, 'tbsp'),
      ing('butter', 2, 'tbsp'), ing('red pepper flakes', 1, 'pinch'),
      ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus).',
      '2. Sauce: stir honey + soy + minced garlic + red pepper flakes together in a small bowl.',
      '3. Cube the chicken. Sear in the hot oil in a large skillet 7-8 min until golden and 165°F (74°C) inside.',
      '4. Add the butter and sauce. Toss 2 min until the chicken is glossy and coated. Move to a bowl.',
      '5. Cook the frozen veg in the same pan 4 min until hot.',
      'Portion: 5 glass containers. Rice on the bottom, veg in the middle, chicken on top with the pan sauce spooned over. Keep green onion, sesame seeds and sriracha in a separate small container and add after reheating.',
      'Freezer: freezes well 2-3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Chicken and broccoli stir-fry',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 15,
    tags: 'stir-fry,chicken,broccoli,rice-bowl,asian,batch,high-protein,microwave-friendly,meal-prep',
    ingredients: [
      ing('chicken thighs', 1.5, 'lb'), ing('frozen broccoli florets', 1, 'lb'),
      ing('garlic', 4, 'cloves'), ing('ginger', 1, 'tsp'),
      ing('soy sauce', 3, 'tbsp'), ing('oyster sauce', 2, 'tbsp'),
      ing('sesame oil', 1, 'tbsp'), ing('cornstarch', 1, 'tsp'),
      ing('neutral oil', 1, 'tbsp'),
      ing('cooked white rice', 4, 'cups — for serving'),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus).',
      '2. Sauce: whisk soy + oyster sauce + sesame oil + cornstarch + 2 tbsp water.',
      '3. Slice the chicken thin. Cook in the hot oil in a large skillet with garlic + ginger 6 min until browned and 165°F (74°C) inside.',
      '4. Add the frozen broccoli straight from the bag plus 2 tbsp water. Cover 3 min to steam, then uncover and cook 2 min more.',
      '5. Pour the sauce over and toss 1 min until it thickens and coats everything.',
      'Portion: 4 glass containers. Rice on the bottom, chicken and broccoli with sauce on top. Keep sesame seeds and chili crisp in a separate small container and add after reheating.',
      'Freezer: freezes OK 2 months (broccoli softens). Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Garlic butter chicken pasta (no red sauce)',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 25,
    tags: 'pasta,chicken,garlic-butter,batch,no-red-sauce,microwave-friendly,meal-prep',
    ingredients: [
      ing('chicken thighs', 1, 'lb'), ing('penne or spaghetti', 12, 'oz'),
      ing('frozen stir-fry veg mix', 1, 'bag'), ing('butter', 4, 'tbsp'),
      ing('garlic', 6, 'cloves'), ing('olive oil', 2, 'tbsp'),
      ing('parmesan cheese', '½', 'cup'), ing('Italian seasoning', 1, 'tsp'),
      ing('red pepper flakes', 1, 'pinch'), ing('pasta water', '½', 'cup — reserved'),
    ],
    instructions: [
      '1. Cook the pasta 1 min less than the package says. Save ½ cup of the cooking water, then drain.',
      '2. Cube the chicken, season with salt + Italian seasoning. Sear in the olive oil in a large skillet 7-8 min until browned and 165°F (74°C) inside. Move to a plate.',
      '3. In the same pan melt the butter, add minced garlic + pepper flakes, cook 1 min.',
      '4. Add the frozen veg straight from the bag, cook 3 min. Add the pasta + reserved water and toss.',
      '5. Return the chicken, add parmesan, toss until silky.',
      'Portion: 4 glass containers, pasta mixed evenly. Keep extra parmesan and fresh parsley in a separate small container and add after reheating.',
      'Freezer: best fresh, does not freeze well (the butter sauce separates and pasta goes mushy).',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Chicken rice bowl (basic soy-sesame)',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 20,
    tags: 'rice-bowl,chicken,asian,batch,high-protein,microwave-friendly,simple,meal-prep',
    ingredients: [
      ing('chicken thighs', 1.5, 'lb'), ing('cooked white rice', 4, 'cups'),
      ing('frozen stir-fry veg mix', 1, 'bag'), ing('garlic', 3, 'cloves'),
      ing('soy sauce', 3, 'tbsp'), ing('sesame oil', 1, 'tbsp'), ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus).',
      '2. Cube the chicken. Cook with garlic in the hot neutral oil in a large skillet 7-8 min until browned and 165°F (74°C) inside.',
      '3. Add the frozen veg straight from the bag to the same pan, cook 3 min until hot.',
      '4. Toss everything with the soy sauce + sesame oil.',
      'Portion: 4 glass containers. Rice on the bottom, chicken and veg with the pan sauce spooned on top. Keep green onion, sesame seeds and sriracha in a separate small container and add after reheating.',
      'Freezer: freezes well 2-3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // GROUND BEEF DISHES
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Korean-style ground beef rice bowl (budget bulgogi)',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 15,
    tags: 'rice-bowl,beef,ground-beef,asian,korean,batch,microwave-friendly,high-protein,cheap,meal-prep',
    ingredients: [
      ing('ground beef', 1, 'lb'), ing('cooked white rice', 4, 'cups'),
      ing('garlic', 4, 'cloves'), ing('ginger', 1, 'tsp'),
      ing('soy sauce', 3, 'tbsp'), ing('sesame oil', 2, 'tbsp'),
      ing('brown sugar or honey', 1, 'tbsp'), ing('red pepper flakes', 1, 'tsp'),
      ing('frozen stir-fry veg mix', 1, 'bag'), ing('green onion', 4, 'stalks'),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus).',
      '2. Sauce: stir soy + sesame oil + brown sugar + minced garlic + ginger + red pepper flakes together.',
      '3. Brown the ground beef in a large hot skillet, breaking it up, 6-8 min until no pink remains and it reaches 160°F (71°C). Drain most of the fat.',
      '4. Pour the sauce over the beef and stir 1-2 min on medium. Move to a bowl.',
      '5. Cook the frozen veg straight from the bag in the same pan 4 min until hot.',
      'Portion: 4 glass containers. Rice on the bottom, veg in the middle, beef and pan sauce on top. Keep green onion, sesame seeds, cucumber and sriracha in a separate small container and add after reheating (fried egg is best made fresh).',
      'Freezer: freezes well 2-3 months. Thaw overnight in the fridge.',
      'Best bang-for-buck meal in the rotation: about $1-2 a serving.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Ground beef and rice skillet',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 30,
    tags: 'rice,beef,ground-beef,batch,microwave-friendly,cheap,one-pan,meal-prep',
    ingredients: [
      ing('ground beef', 1, 'lb'), ing('uncooked white rice', 2, 'cups'),
      ing('beef or chicken broth', 4, 'cups'), ing('yellow onion', 1, 'whole'),
      ing('garlic', 3, 'cloves'), ing('soy sauce', 2, 'tbsp'),
      ing('Worcestershire sauce', 1, 'tbsp'), ing('frozen peas or veg mix', 1, 'cup'),
      ing('cheddar cheese (optional)', '½', 'cup — to top'),
    ],
    instructions: [
      '1. Brown the ground beef with diced onion + garlic in a large deep skillet on medium-high, breaking it up, 7-8 min until no pink remains and it reaches 160°F (71°C). Drain the fat.',
      '2. Add the uncooked rice, broth, soy sauce and Worcestershire. Stir.',
      '3. Bring to a boil, cover, turn heat to low and simmer 18 min until the rice has absorbed the liquid.',
      '4. Stir in the frozen peas, cover and leave 5 min off the heat.',
      '5. Cool fast: spread the skillet rice in a thin layer on a sheet pan (or divide into containers right away, uncovered) and refrigerate within 1 hour.',
      'Portion: 4 glass containers, skillet mixed evenly. Keep shredded cheese, hot sauce and green onion in a separate small container and add after reheating.',
      'Freezer: freezes well 2-3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Ground beef burritos (batch)',
    servings: 6, keepsForDays: 4, prepMinutes: 20, cookMinutes: 20,
    tags: 'burrito,beef,ground-beef,handheld,freezable,batch,cheap,microwave-friendly,meal-prep',
    ingredients: [
      ing('ground beef', 1, 'lb'), ing('cooked white rice', 3, 'cups'),
      ing('yellow onion', 1, 'whole'), ing('bell pepper', 1, 'whole'),
      ing('large flour tortillas', 6, 'tortillas'), ing('shredded Mexican cheese', 1, 'cup'),
      ing('garlic', 3, 'cloves'), ing('cumin', 1, 'tsp'), ing('hot sauce', 'to taste', ''),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus). Do not fill tortillas with hot filling or they steam and tear.',
      '2. Brown the ground beef with diced onion + garlic + cumin in a large skillet 7-8 min until no pink remains and it reaches 160°F (71°C). Drain the fat.',
      '3. Add diced bell pepper and cook 4 min until soft. Let the filling cool 15 min.',
      '4. Warm the tortillas 15 sec each in the microwave to make them bendy. Fill each: rice, beef mix, cheese, hot sauce. Fold in the sides and roll tight.',
      '5. Wrap each burrito in foil. For the week: keep 3-4 foil-wrapped burritos in one glass container in the fridge. Freeze the rest.',
      'Portion: 1-2 burritos per glass container, seam side down. Keep sour cream, salsa and guacamole in a separate small container.',
      'Freezer: freeze foil-wrapped burritos in a freezer bag 2-3 months. Thaw overnight in the fridge.',
      'Reheat: ALWAYS unwrap the foil first. Wrap in a damp paper towel, microwave 2 min, flip, 1 more min until steaming hot in the middle. From frozen: 4-5 min, flipping halfway.',
      GLASS,
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // STEAK DISHES
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Steak burritos (batch)',
    servings: 6, keepsForDays: 4, prepMinutes: 20, cookMinutes: 20,
    tags: 'burrito,beef,steak,handheld,freezable,batch,microwave-friendly,meal-prep',
    ingredients: [
      ing('flank or skirt steak', 1.5, 'lb'), ing('cooked white rice', 3, 'cups'),
      ing('bell pepper', 2, 'whole'), ing('yellow onion', 1, 'whole'),
      ing('large flour tortillas', 6, 'tortillas'), ing('shredded Mexican cheese', 1, 'cup'),
      ing('garlic', 3, 'cloves'), ing('cumin', 1, 'tsp'),
      ing('lime juice', 1, 'tbsp'), ing('hot sauce', 'to taste', ''),
      ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus).',
      '2. Season the steak with salt + pepper + cumin + minced garlic. Sear in the hot oil on high 3-4 min per side until 145°F (63°C) inside. Rest 3 min, then slice thin against the grain and chop small.',
      '3. Cook sliced peppers + onion in the same pan 5 min until soft. Let everything cool 15 min.',
      '4. Warm the tortillas 15 sec each in the microwave. Fill each: rice, steak, peppers + onion, cheese, hot sauce, a squeeze of lime. Fold in the sides and roll tight.',
      '5. Wrap each burrito in foil. For the week: keep 3-4 foil-wrapped burritos in one glass container in the fridge. Freeze the rest.',
      'Portion: 1-2 burritos per glass container, seam side down. Keep sour cream, salsa and guacamole in a separate small container.',
      'Freezer: freeze foil-wrapped burritos in a freezer bag 2-3 months. Thaw overnight in the fridge.',
      'Reheat: ALWAYS unwrap the foil first. Wrap in a damp paper towel, microwave 2 min, flip, 1 more min until steaming hot in the middle. From frozen: 4-5 min, flipping halfway.',
      GLASS,
    ].join('\n'),
  },

  {
    title: 'Steak hibachi rice bowl',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 20,
    tags: 'rice-bowl,steak,beef,asian,hibachi,batch,microwave-friendly,meal-prep',
    ingredients: [
      ing('sirloin or flank steak', 1, 'lb'), ing('cooked white rice', 4, 'cups'),
      ing('frozen stir-fry veg mix', 1, 'bag'), ing('butter', 3, 'tbsp'),
      ing('soy sauce', 3, 'tbsp'), ing('garlic', 4, 'cloves'),
      ing('sesame oil', 1, 'tbsp'), ing('lemon juice', 1, 'tbsp'),
      ing('eggs', 2, 'eggs'), ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus).',
      '2. Season the steak with salt + pepper. Sear in the hot oil in a large skillet 3-4 min per side until 145°F (63°C) inside. Rest 3 min, slice thin.',
      '3. In the same pan melt the butter and scramble the beaten eggs until fully set. Move to a plate.',
      '4. Add garlic, cook 30 sec. Add frozen veg straight from the bag, cook 3 min.',
      '5. Add the rice, soy sauce, sesame oil and lemon juice. Toss and fry 3 min until hot.',
      'Portion: 4 glass containers. Veg-fried rice on the bottom, sliced steak and egg on top. Hibachi sauce: stir together mayo + soy + a little garlic and keep in a separate small container. Keep sesame seeds, green onion and sriracha there too; add after reheating.',
      'Freezer: freezes OK 2 months (steak slightly less tender). Thaw overnight in the fridge. Reheat gently so the steak does not overcook.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Steak rice bowl (simple)',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 15,
    tags: 'rice-bowl,steak,beef,asian,batch,microwave-friendly,meal-prep',
    ingredients: [
      ing('flank or skirt steak', 1, 'lb'), ing('cooked white rice', 4, 'cups'),
      ing('frozen stir-fry veg mix', 1, 'bag'), ing('soy sauce', 3, 'tbsp'),
      ing('sesame oil', 1, 'tbsp'), ing('garlic', 3, 'cloves'),
      ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Rice: cook it on Sunday. Spread it on a sheet pan to cool fast and refrigerate within 1 hour (cooked rice left warm grows Bacillus cereus).',
      '2. Sear the steak in the hot oil on high 3-4 min per side until 145°F (63°C) inside. Rest 3 min, slice against the grain. Keep the pan juices.',
      '3. In the same pan stir-fry the frozen veg (straight from the bag) with garlic + sesame oil + soy sauce 4 min until hot.',
      'Portion: 4 glass containers. Rice on the bottom, veg in the middle, sliced steak on top with the pan juices drizzled over. Keep green onion, sesame seeds and sriracha in a separate small container and add after reheating.',
      'Freezer: freezes OK 2 months. Thaw overnight in the fridge. Reheat gently so the steak does not overcook.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // SANDWICHES & BURGERS
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Cheeseburgers (batch-cook patties)',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 12,
    tags: 'burger,beef,ground-beef,sandwich,batch,meal-prep',
    ingredients: [
      ing('ground beef (80/20)', 1, 'lb'), ing('hamburger buns or bread', 4, 'buns'),
      ing('sliced cheese (American or cheddar)', 4, 'slices'), ing('lettuce', 4, 'leaves'),
      ing('tomato', 1, 'whole'), ing('yellow onion', 0.5, 'whole'),
      ing('garlic powder', 1, 'tsp'), ing('Worcestershire sauce', 1, 'tsp'),
    ],
    instructions: [
      '1. Mix the ground beef with garlic powder + Worcestershire + a pinch of salt. Form 4 patties and press a dimple in the middle of each.',
      '2. Cook in a large skillet on medium-high 4 min per side until no pink remains and a thermometer reads 160°F (71°C). Add the cheese for the last minute and cover so it melts.',
      '3. Cool the patties 30 min uncovered, then stack them in glass containers with the cheese on top.',
      'Portion: 1-2 patties per glass container, single layer so each reheats evenly. Buns, lettuce, tomato, onion and sauces are packed separately (a small container or bag); build the burger after reheating.',
      'Reheat: patty on a plate, microwave 60-90 sec until steaming hot, then put on the bun.',
      'Toppings: ketchup, mustard, mayo, pickles, sriracha mayo (sriracha + mayo).',
      'Freezer: cooked patties freeze well 2-3 months, wrapped individually. Thaw overnight in the fridge.',
      GLASS,
    ].join('\n'),
  },

  {
    title: 'Steak & cheese sandwich',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 20,
    tags: 'sandwich,steak,beef,hot,batch,meal-prep',
    ingredients: [
      ing('flank or skirt steak (or leftover)', 1, 'lb'), ing('sandwich rolls or bread', 4, 'rolls'),
      ing('sliced provolone or American cheese', 4, 'slices'), ing('yellow onion', 1, 'whole'),
      ing('bell pepper', 1, 'whole'), ing('butter', 1, 'tbsp'),
      ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Slice the peppers + onion. Cook in the butter in a large skillet on medium 6-8 min until soft and lightly browned. Move to a bowl.',
      '2. Season the steak with salt + pepper. Sear in the oil on high 3-4 min per side until 145°F (63°C) inside. Rest 3 min, slice very thin against the grain.',
      '3. Return peppers + onion to the pan with the steak and stir 1 min to combine.',
      'Portion: 4 glass containers. Steak with peppers and onions in the container, a cheese slice laid on top. Rolls are packed separately; assemble after reheating so the bread stays fresh.',
      'Reheat: microwave the filling 90 sec, stirring once, so the cheese melts over it, then pile into the roll.',
      'Toppings: mayo, mustard, hot sauce, banana peppers (keep in a separate small container).',
      'Freezer: filling (without cheese and bread) freezes OK 2 months. Thaw overnight in the fridge.',
      GLASS,
    ].join('\n'),
  },

  {
    title: 'Chicken sandwich',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 20,
    tags: 'sandwich,chicken,batch,meal-prep',
    ingredients: [
      ing('chicken breasts or thighs', 1, 'lb'), ing('sandwich buns or bread', 4, 'rolls'),
      ing('lettuce', 4, 'leaves'), ing('tomato', 1, 'whole'),
      ing('sliced cheese', 4, 'slices'), ing('garlic powder', 1, 'tsp'),
      ing('paprika', 1, 'tsp'), ing('mayo', 'to taste', ''),
      ing('neutral oil', 1, 'tbsp'),
    ],
    instructions: [
      '1. Season the chicken with salt + pepper + garlic powder + paprika.',
      '2. Heat the oil in a large skillet on medium-high. Cook the chicken 6-8 min per side until 165°F (74°C) in the thickest part. Rest 5 min, then slice.',
      '3. Cool the sliced chicken 30 min uncovered.',
      'Portion: 4 glass containers, sliced chicken in each with a cheese slice on top. Buns, lettuce, tomato and mayo or sriracha mayo are packed separately; assemble after reheating so the bread does not go soggy.',
      'Reheat: microwave the chicken 60-90 sec with a damp paper towel on top so it stays juicy, then build the sandwich.',
      'Freezer: sliced cooked chicken freezes OK 2-3 months. Thaw overnight in the fridge.',
      GLASS,
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // DAILY STAPLE
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Morning protein shake (daily)',
    servings: 1, keepsForDays: 0,
    tags: 'shake,breakfast,protein,daily,no-cook,high-protein',
    ingredients: [
      ing('Greek yogurt', '½', 'cup'), ing('protein powder', 2, 'scoops'),
      ing('peanut butter', 2, 'tbsp'), ing('frozen berries', '½', 'cup'),
      ing('whole milk', 'splash to thin', ''),
    ],
    instructions: [
      '1. Add everything to blender. Blend until smooth. Drink fresh.',
      'Protein count approx: ~50-60g depending on powder.',
      'Variation: add a banana for extra carbs on workout days.',
      'Variation: swap peanut butter for almond butter.',
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // HIGH-PROTEIN SNACKS
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Hard boiled eggs (reference only)',
    servings: 6, keepsForDays: 7,
    tags: 'snack,high-protein,eggs,batch,no-meal-prep-suggest',
    ingredients: [
      ing('eggs', 12, 'eggs'), ing('salt + pepper', 'to taste', ''),
    ],
    instructions: [
      '1. Place eggs in pot. Cover with cold water by 1 inch.',
      '2. Bring to full boil. Turn off heat. Cover + sit 10-11 min.',
      '3. Transfer to ice bath (or cold running water) 5 min.',
      '4. Peel and store in fridge. Keep shells on until eating for longer shelf life.',
      'Season with hot sauce, everything bagel seasoning, or just salt.',
      'NOTE: kept for reference only.',
    ].join('\n'),
  },

  {
    title: 'Greek yogurt protein bowl',
    servings: 1, keepsForDays: 0,
    tags: 'snack,breakfast,high-protein,no-cook,yogurt',
    ingredients: [
      ing('Greek yogurt (plain, full-fat or 2%)', 1, 'cup'),
      ing('frozen or fresh berries', '½', 'cup'),
      ing('honey', 1, 'tbsp'), ing('granola (optional)', '¼', 'cup'),
      ing('peanut butter or almond butter (optional)', 1, 'tbsp'),
    ],
    instructions: [
      '1. Spoon yogurt into bowl. Top with berries (thaw frozen ones briefly in microwave).',
      '2. Drizzle honey. Add granola for crunch + peanut butter for fat.',
      'Protein: ~20-25g from yogurt alone.',
      'Variation: add protein powder (stir in 1 scoop) to push to 40g+.',
    ].join('\n'),
  },

  {
    title: 'Peanut butter protein bites (no-bake)',
    servings: 12, keepsForDays: 14,
    tags: 'snack,high-protein,no-bake,peanut-butter,batch,sweet',
    ingredients: [
      ing('old-fashioned oats', 1, 'cup'), ing('peanut butter', '½', 'cup'),
      ing('honey', '⅓', 'cup'), ing('protein powder', 1, 'scoop'),
      ing('mini chocolate chips (optional)', '¼', 'cup'),
      ing('flaxseed meal (optional, good fiber/fat)', 2, 'tbsp'),
    ],
    instructions: [
      '1. Mix everything in a bowl until fully combined.',
      '2. Refrigerate mixture 30 min (easier to roll when cold).',
      '3. Roll into ~12 balls, about 1 inch each.',
      '4. Store in fridge. Grab 2-3 as a pre/post-workout snack.',
      'Protein: ~8-10g per 2 balls.',
      'Can freeze for up to 2 months.',
    ].join('\n'),
  },

  {
    title: 'Tuna rice bowl (quick no-cook protein)',
    servings: 1, keepsForDays: 0,
    tags: 'rice-bowl,tuna,high-protein,quick,no-cook,cheap',
    ingredients: [
      ing('canned tuna in water (5oz can)', 1, 'can'), ing('cooked rice', 1, 'cup'),
      ing('soy sauce', 1, 'tbsp'), ing('sesame oil', 1, 'tsp'),
      ing('sriracha', 1, 'tsp'), ing('green onion', 2, 'stalks'),
      ing('sesame seeds', 1, 'tsp'), ing('mayo (optional)', 1, 'tbsp'),
    ],
    instructions: [
      '1. Drain tuna. Mix with soy + sesame oil + sriracha + mayo if using.',
      '2. Spoon over a bowl of rice.',
      '3. Top with green onion + sesame seeds.',
      'Quick work-day lunch: heat rice in microwave, top with tuna mix cold.',
      'Protein: ~35-40g. Total prep: 3 min.',
      'Keep cans of tuna at work as backup protein.',
    ].join('\n'),
  },

  {
    title: 'Overnight oats (high protein)',
    servings: 1, keepsForDays: 5,
    tags: 'breakfast,snack,high-protein,no-cook,oats,make-ahead',
    ingredients: [
      ing('old-fashioned oats', '½', 'cup'), ing('Greek yogurt', '½', 'cup'),
      ing('protein powder (vanilla or unflavored)', 1, 'scoop'),
      ing('whole milk or almond milk', '½', 'cup'), ing('frozen berries', '¼', 'cup'),
      ing('peanut butter', 1, 'tbsp'), ing('honey', 1, 'tsp'),
      ing('chia seeds (optional)', 1, 'tsp'),
    ],
    instructions: [
      '1. Mix oats + yogurt + protein powder + milk + peanut butter + honey in a jar or container.',
      '2. Stir well. Top with frozen berries (they thaw overnight).',
      '3. Cover, refrigerate overnight (minimum 4 hours).',
      '4. Eat cold or microwave 60s.',
      'Make 5 jars on Sunday for the whole work week.',
      'Protein: ~35-40g. Great pre-workout breakfast.',
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // BAKING
  //
  // The first sweet things in here, and the shape is different from everything
  // above: a baked good and the thing you spread on it are two recipes that are
  // also one recipe. All three entries are wanted — you might bake the muffins
  // and stop, or make the frosting for something else entirely — so the muffins
  // and the frosting are defined once, below, and the combined entry is BUILT
  // from them rather than typed a third time. Editing an ingredient in one place
  // changes it everywhere it appears, which a copy could not promise.
  // ══════════════════════════════════════════════════════════════════════════

  MUFFINS,
  FROSTING,
  combined(MUFFINS, FROSTING),

  {
    title: 'Monkey bread',
    servings: 10, keepsForDays: 3,
    tags: 'baking,dessert,sweet,pull-apart,cinnamon,shareable',
    ingredients: [
      ing('refrigerated biscuit dough', 2, 'cans (16.3 oz each)'),
      ing('granulated sugar', 1, 'cup'),
      ing('ground cinnamon', 2, 'tsp'),
      ing('unsalted butter', '¾', 'cup (1½ sticks)'),
      ing('packed brown sugar', '¾', 'cup'),
      ing('vanilla extract', 1, 'tsp'),
      ing('chopped pecans (optional)', '½', 'cup'),
    ],
    instructions: [
      'A standard version, seeded so there is something to start from — edit it in the app rather than treating it as a fixed recipe.',
      '1. Preheat the oven to 350°F (175°C). Grease a 10-inch bundt pan thoroughly, including the centre tube.',
      '2. Mix the granulated sugar and cinnamon in a large zip bag or bowl.',
      '3. Cut each biscuit into quarters. Toss the pieces through the cinnamon sugar until coated, and layer them loosely in the pan — scatter the pecans between layers if using. Do not pack them down; the gaps are what makes it pull apart.',
      '4. Melt the butter with the brown sugar over medium heat, stirring until the sugar dissolves. Take it off the heat and stir in the vanilla.',
      '5. Pour the caramel evenly over the dough. It will look like too much liquid; it is not.',
      '6. Bake 30-35 minutes, until the top is deep golden and the centre is not doughy. Tent with foil at ~25 minutes if it is browning fast.',
      '7. Cool in the pan for 10 minutes exactly, then invert onto a plate. Less and it collapses, more and the caramel sets and glues it in.',
      'Serve warm, pulled apart by hand. Reheat a portion 15-20 seconds in the microwave.',
      'Keeps 3 days covered at room temperature. It does not freeze well once baked.',
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // CHEESECAKE
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Turtle cheesecake with brown sugar pecan shortbread crust',
    servings: 12, keepsForDays: 5,
    prepMinutes: 90, cookMinutes: 110,
    tags: 'baking,dessert,sweet,cheesecake,caramel,chocolate,pecan,make-ahead',
    ingredients: [
      // Crust
      ing('unsalted butter, softened (crust)', '¾', 'cup (1½ sticks)'),
      ing('packed brown sugar (crust)', 1, 'cup'),
      ing('vanilla extract (crust)', '1½', 'tsp'),
      ing('all-purpose flour (crust)', '2¼', 'cups'),
      ing('salt (crust)', '¼', 'tsp'),
      ing('pecan chips (crust)', '¼', 'cup'),
      // Caramel
      ing('granulated sugar (caramel)', 2, 'cups'),
      ing('unsalted butter, room temperature (caramel)', '½', 'cup (1 stick)'),
      ing('heavy whipping cream, room temperature (caramel)', 1, 'cup'),
      ing('all-purpose flour (caramel layer)', 5, 'tbsp'),
      ing('pecan chips (caramel layer)', '¼', 'cup'),
      // Ganache
      ing('semi-sweet chocolate chips (ganache)', 6, 'oz (~1 cup)'),
      ing('heavy whipping cream (ganache)', 6, 'tbsp'),
      // Filling
      ing('cream cheese, room temperature', 24, 'oz (three 8-oz packages)'),
      ing('packed brown sugar (filling)', 1, 'cup'),
      ing('all-purpose flour (filling)', 3, 'tbsp'),
      ing('sour cream, room temperature', 1, 'cup'),
      ing('vanilla extract (filling)', '1½', 'tsp'),
      ing('large eggs, room temperature', 3, 'eggs'),
      // Topping
      ing('semi-sweet chocolate chips (drizzle)', 2, 'oz (~⅓ cup)'),
      ing('heavy whipping cream (drizzle)', 3, 'tbsp'),
      ing('pecan chips (topping)', '¼', 'cup'),
    ],
    instructions: [
      'Yield 12-14 slices. Total time ~9 hours including oven cooling and chilling. Buy: 1 pint heavy cream (1 9/16 cups used), 2¾ cups flour, 2 cups packed brown sugar, 8 oz chocolate chips, ¾ cup pecan chips. Equipment: 9-inch springform pan, parchment, heavy-duty foil, large roasting pan (water bath), electric mixer.',
      '',
      'STEP 1: BROWN SUGAR PECAN SHORTBREAD CRUST',
      '1. Preheat the oven to 350°F (177°C). Lightly grease the sides of a 9-inch springform pan and line the bottom with a parchment round.',
      '2. Beat the ¾ cup softened butter and 1 cup brown sugar on medium-high until completely smooth and creamy. Beat in 1½ tsp vanilla.',
      '3. Add 2¼ cups flour and ¼ tsp salt and beat on low just until incorporated. Fold in ¼ cup pecan chips. If crumbly, squeeze and knead it together by hand into a cohesive dough.',
      '4. Press evenly into the bottom and about 1 inch up the sides of the pan. Prick the bottom all over with a fork so it does not puff.',
      '5. Bake 15-18 minutes, until set and lightly golden at the edges. Cool completely. Lower the oven to 300°F (148°C).',
      '',
      'STEP 2: HOMEMADE CARAMEL SAUCE',
      '6. Have the butter and cream at room temperature (or slightly warmed) so the caramel does not seize.',
      '7. Spread 2 cups granulated sugar in an even layer in a large saucepan over medium-high heat. Whisk continuously — it clumps first, then melts into an amber liquid (~10 minutes).',
      '8. Once melted, stop whisking and cook just until a slightly darker amber that smells nutty. Remove from the heat immediately.',
      '9. Whisk in ½ cup butter (it will bubble vigorously), then slowly pour in 1 cup cream, whisking until smooth.',
      '10. Set aside 1 cup of the plain caramel at room temperature for the topping. Whisk 5 tbsp flour and ¼ cup pecan chips into the rest in the pan until smooth. Set aside.',
      '',
      'STEP 3: CHOCOLATE GANACHE LAYER',
      '11. Put 6 oz chocolate chips in a small heat-safe bowl. Heat 6 tbsp cream just to a boil and pour it over. Let sit undisturbed 2-3 minutes, then whisk gently until smooth and glossy.',
      '',
      'STEP 4: CREAM CHEESE FILLING',
      '12. Keep the mixer on LOW throughout — excess air causes surface cracks.',
      '13. Beat 24 oz cream cheese, 1 cup brown sugar and 3 tbsp flour until completely smooth. Scrape down the sides and bottom.',
      '14. Add 1 cup sour cream and 1½ tsp vanilla and beat until well combined.',
      '15. Add the 3 eggs one at a time, mixing just until combined after each. Do not overmix. Scrape down as needed.',
      '',
      'STEP 5: ASSEMBLY & WATER BATH',
      '16. Wrap the outside bottom and sides of the springform pan tightly in 2-3 layers of heavy-duty foil so no water leaks in.',
      '17. Spread the thickened caramel-pecan sauce over the cooled crust. Spread the ganache over the caramel. Gently pour or spoon the batter over the chocolate and smooth the top.',
      '18. Set the pan in a large roasting pan on the middle rack of the 300°F (148°C) oven. Pour hot water into the roasting pan to halfway up the sides of the springform.',
      '19. Bake 1 hour 35 minutes — the edges set, the centre 2-3 inches still slightly jiggly.',
      '20. Turn the oven off and leave the door closed 30 minutes. Crack the door about an inch and leave it another 30 minutes.',
      '21. Remove from the oven and water bath and peel off the foil. Spread about ½ cup of the reserved plain caramel over the warm cheesecake (microwave the caramel 10 seconds if too firm).',
      '22. Refrigerate uncovered or loosely covered at least 5-6 hours (or overnight) until completely cool and firm.',
      '',
      'STEP 6: FINAL TOPPING & SERVING',
      '23. Run a thin paring knife around the inside edge, unlock and remove the ring, and transfer to a platter.',
      '24. Put 2 oz chocolate chips in a small bowl. Heat 3 tbsp cream to a boil, pour over, let sit 3 minutes, then whisk smooth.',
      '25. Drizzle the remaining plain caramel and the chocolate sauce over the chilled cheesecake and sprinkle with the last ¼ cup pecan chips.',
      'For clean slices, wipe the knife with a warm, damp cloth between cuts. Keep leftovers refrigerated up to 5 days.',
    ],
  },


  // ══════════════════════════════════════════════════════════════════════════
  // BATCH MEAL PREP: FOUR FULL CONTAINERS, HIGHER CALORIE
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Drunken noodles (pad kee mao) with chicken thighs',
    servings: 4, keepsForDays: 4, prepMinutes: 20, cookMinutes: 20,
    tags: 'thai,noodles,rice-noodles,drunken-noodles,chicken,spicy,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('dried wide rice noodles (about ½ inch / 10-15 mm)', 12, 'oz'),
      ing('frozen bell pepper strips', 12, 'oz'),
      ing('yellow onion, sliced', '1½', 'large'),
      ing('neutral oil', 4, 'tbsp'),
      ing('garlic, minced', 6, 'cloves'),
      ing('Thai chiles (or 2 serranos), sliced', 4, ''),
      ing('dark soy sauce', 2, 'tbsp'),
      ing('light soy sauce', 2, 'tbsp'),
      ing('oyster sauce', 3, 'tbsp'),
      ing('fish sauce', 1, 'tbsp'),
      ing('sugar', 2, 'tbsp'),
      ing('holy basil (Thai or Italian basil if unavailable), loosely packed', 2, 'cups'),
    ],
    instructions: [
      'Note: despite the name, there is no alcohol in this dish. "Drunken" refers to the bold, spicy flavour, not an ingredient.',
      '1. Soak the noodles: put the dried rice noodles in a large heatproof bowl and cover with just-boiled water. Soak 8-12 minutes (package times vary), until bendable but still firm in the centre. Drain well and toss with 1 tbsp of the oil so they do not stick. They finish cooking in the pan, so slightly underdone is right.',
      '2. Mix the sauce: whisk the dark soy, light soy, oyster sauce, fish sauce, sugar and ¼ cup water in a small bowl.',
      '3. Cook the chicken: slice the thighs into ½-inch strips. Heat 1 tbsp oil in a large skillet or wok over high heat until shimmering. Cook the chicken in two batches, 5-6 minutes each, until browned and cooked to an internal 165°F (74°C). Transfer to a plate.',
      '4. Cook the vegetables: add 2 tbsp oil and drop the heat to medium-high. Add the sliced onion and the frozen pepper strips straight from the freezer; stir-fry 4-5 minutes until the onion softens and the excess water cooks off. Add the garlic and chiles and stir for 30 seconds.',
      '5. Combine: return the chicken to the pan, then add the noodles and the sauce. Toss gently with tongs for 2-3 minutes over medium-high heat until the sauce is absorbed and the noodles are tender but still slightly underdone. If they stick, add a splash of water.',
      '6. Finish: turn off the heat and fold in the basil until just wilted.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: noodles keep absorbing sauce in the fridge. Stir 1-2 tbsp of water (or a spoonful of reserved sauce) into each container before reheating.',
      'Storage: keeps 4 days in the fridge. Rice noodles freeze poorly (they turn brittle and crumbly when thawed), so plan to eat this one within the 4 days.',
      'Estimated per serving: 790 kcal, 53 g protein, 89 g carbs, 24 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Pad Thai with tamarind (extra chicken and peanuts)',
    servings: 4, keepsForDays: 4, prepMinutes: 25, cookMinutes: 20,
    tags: 'thai,noodles,rice-noodles,pad-thai,chicken,peanuts,egg,tamarind,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('dried rice noodles (pad Thai width, about ¼ inch)', 10, 'oz'),
      ing('large eggs', 4, ''),
      ing('dry-roasted peanuts, roughly chopped (about ½ cup)', '2½', 'oz'),
      ing('fresh bean sprouts', 12, 'oz'),
      ing('green onions, cut in 1-inch pieces', 6, 'stalks'),
      ing('neutral oil', 3, 'tbsp'),
      ing('garlic, minced', 4, 'cloves'),
      ing('seedless tamarind paste (concentrate)', 4, 'tbsp'),
      ing('fish sauce', 3, 'tbsp'),
      ing('brown sugar (or palm sugar)', 3, 'tbsp'),
      ing('red pepper flakes', 1, 'pinch'),
      ing('lime wedges, for serving', 4, ''),
    ],
    instructions: [
      '1. Soak the noodles: cover the dried rice noodles with hot tap water (not boiling) and soak 20-30 minutes, or with just-boiled water for 6-8 minutes, until flexible but still clearly firm in the middle. Drain well. They finish cooking in the pan.',
      '2. Make the sauce: stir the tamarind paste, fish sauce, brown sugar, 3 tbsp water and the pepper flakes until the sugar dissolves. Use real tamarind paste (a dark, sour, seedless concentrate sold in jars or blocks), not ketchup or a bottled pad Thai sauce.',
      '3. Cook the chicken: slice the thighs into thin ½-inch strips. Heat 1 tbsp oil in a large skillet or wok over high heat. Cook the chicken in two batches, 5-6 minutes each, until browned and cooked to an internal 165°F (74°C). Set aside.',
      '4. Scramble the eggs: add 1 tbsp oil and lower the heat to medium, add the garlic for 20 seconds, then pour in the beaten eggs. Stir gently for 1 minute until just set.',
      '5. Combine: add the last 1 tbsp oil, then the noodles, chicken and sauce. Toss over medium-high heat 2-3 minutes until the noodles have absorbed the sauce and are tender but slightly underdone. Splash in water if dry.',
      '6. Finish: add the bean sprouts and green onions and toss 1 minute, so the sprouts stay crisp-tender. Portion, then top each container with the chopped peanuts (they stay crunchier added at the end; stir them in for softer nuts). Squeeze lime over each serving after reheating.',
      'Allergen note: contains peanuts, eggs and fish.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: noodles keep absorbing sauce in the fridge. Stir 1-2 tbsp of water (or a spoonful of reserved sauce) into each container before reheating.',
      'Storage: keeps 4 days in the fridge. Rice noodles freeze poorly (they turn brittle and crumbly when thawed), so plan to eat this one within the 4 days.',
      'Estimated per serving: 910 kcal, 64 g protein, 88 g carbs, 34 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Pantry spaghetti lo mein (chicken and frozen veg)',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 20,
    tags: 'chinese,noodles,lo-mein,pasta,spaghetti,chicken,pantry,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('dried spaghetti', 12, 'oz'),
      ing('baking soda (for the boiling water)', '1½', 'tbsp'),
      ing('frozen stir-fry vegetable mix', 16, 'oz'),
      ing('neutral oil', 3, 'tbsp'),
      ing('toasted sesame oil', 1, 'tbsp'),
      ing('garlic, minced', 5, 'cloves'),
      ing('soy sauce', 3, 'tbsp'),
      ing('dark soy sauce', 1, 'tbsp'),
      ing('oyster sauce', 3, 'tbsp'),
      ing('sugar', 1, 'tbsp'),
      ing('cornstarch', 1, 'tbsp'),
    ],
    instructions: [
      '1. Make the noodles springy: bring 3 quarts of water to a boil in a large pot and slowly stir in 1½ tbsp baking soda (it foams up). The alkaline water gives spaghetti the springy, slightly yellow bite of lo mein noodles. Add the spaghetti and start tasting at 4 minutes, because alkaline water softens pasta faster than the package time suggests. Pull it while a little firmer than you would eat it; it keeps softening in the sauce.',
      '2. Rinse well: drain, then rinse under cold running water, tossing, for a full minute until completely cool. This washes off the baking soda (left on, it tastes soapy and metallic) and the surface starch, and stops the cooking. Drain very well and toss with the sesame oil.',
      '3. Mix the sauce: whisk the soy sauce, dark soy, oyster sauce, sugar, cornstarch and ½ cup cold water.',
      '4. Cook the chicken: slice the thighs into thin strips. Heat 2 tbsp oil in a large skillet or wok over high heat. Cook in two batches, 5-6 minutes each, until browned and cooked to an internal 165°F (74°C). Set aside.',
      '5. Cook the vegetables: add 1 tbsp oil and the garlic to the pan over medium-high heat for 20 seconds, then the frozen vegetables straight from the bag. Stir-fry 5-6 minutes until hot and the water has cooked off.',
      '6. Combine: return the chicken, add the noodles, then pour in the sauce (whisk again first). Toss 2-3 minutes over medium-high heat until glossy and the sauce has thickened and coated everything.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: noodles keep absorbing sauce in the fridge. Stir 1-2 tbsp of water (or a spoonful of reserved sauce) into each container before reheating.',
      'Storage: keeps 4 days in the fridge. Freezes acceptably for up to 2 months (the noodles soften a little on thawing); thaw overnight in the fridge before reheating.',
      'Estimated per serving: 795 kcal, 60 g protein, 81 g carbs, 25 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Beef and broccoli lo mein',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 20,
    tags: 'chinese,noodles,lo-mein,pasta,spaghetti,beef,broccoli,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('flank steak or sirloin', 1.5, 'lb'),
      ing('dried lo mein noodles or dried spaghetti', 12, 'oz'),
      ing('baking soda (only if using spaghetti)', '1½', 'tbsp'),
      ing('frozen broccoli florets', 16, 'oz'),
      ing('neutral oil', 4, 'tbsp'),
      ing('toasted sesame oil', 1, 'tbsp'),
      ing('garlic, minced', 5, 'cloves'),
      ing('fresh ginger, grated', 1, 'tbsp'),
      ing('soy sauce', 3, 'tbsp'),
      ing('dark soy sauce', 1, 'tbsp'),
      ing('oyster sauce', 3, 'tbsp'),
      ing('sugar', 1, 'tbsp'),
      ing('cornstarch', 1, 'tbsp'),
    ],
    instructions: [
      '1. Slice the beef: freeze the steak for 20 minutes to make slicing easier, then cut it across the grain into ⅛-inch-thick strips. Toss with 1 tbsp of the soy sauce and the cornstarch.',
      '2. Cook the noodles: for lo mein noodles, follow the package but pull them 1-2 minutes early. For spaghetti, bring 3 quarts of water to a boil, slowly stir in 1½ tbsp baking soda, cook until a little firm (start tasting at 4 minutes), then rinse under cold running water for a full minute to wash off the baking soda. Drain well and toss with the sesame oil. Either way, keep them slightly underdone.',
      '3. Mix the sauce: whisk the remaining 2 tbsp soy sauce, the dark soy, oyster sauce, sugar and ½ cup water.',
      '4. Sear the beef: heat 2 tbsp oil in a large skillet or wok over high heat until just smoking. Cook the beef in two batches, 1-2 minutes per side, until browned and at least 145°F (63°C) inside. Set aside.',
      '5. Cook the broccoli: add 2 tbsp oil, the garlic and ginger for 20 seconds over medium-high heat, then the frozen broccoli straight from the bag. Stir-fry 5-6 minutes until hot and tender-crisp.',
      '6. Combine: return the beef, add the noodles and the sauce. Toss about 2 minutes until glossy and coated.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: noodles keep absorbing sauce in the fridge. Stir 1-2 tbsp of water (or a spoonful of reserved sauce) into each container before reheating.',
      'Storage: keeps 4 days in the fridge. Freezes acceptably for up to 2 months (the broccoli softens); thaw overnight in the fridge before reheating.',
      'Estimated per serving: 805 kcal, 52 g protein, 80 g carbs, 31 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Thai basil chicken fried rice',
    servings: 4, keepsForDays: 3, prepMinutes: 15, cookMinutes: 15,
    tags: 'thai,fried-rice,rice,chicken,basil,spicy,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs, diced', 2, 'lb'),
      ing('cold cooked jasmine rice (from about 2 cups dry)', 6, 'cups'),
      ing('large eggs', 3, ''),
      ing('frozen cut green beans', 16, 'oz'),
      ing('yellow onion, sliced', 1, 'medium'),
      ing('neutral oil', 3, 'tbsp'),
      ing('garlic, minced', 6, 'cloves'),
      ing('Thai chiles, sliced', 4, ''),
      ing('oyster sauce', 3, 'tbsp'),
      ing('light soy sauce', 2, 'tbsp'),
      ing('dark soy sauce', 1, 'tbsp'),
      ing('fish sauce', 1, 'tbsp'),
      ing('sugar', 2, 'tsp'),
      ing('Thai or holy basil leaves, loosely packed', 2, 'cups'),
    ],
    instructions: [
      'Fried rice note: use rice cooked the day before (or at least 4 hours ahead). Cool it quickly by spreading it about 1 inch deep on a sheet pan, letting the steam escape for 15-20 minutes, then refrigerating within 2 hours of cooking. Cold, dry rice fries up in separate grains instead of gummy clumps.',
      '1. Mix the sauce: whisk the oyster sauce, soy sauce, dark soy, fish sauce and sugar with 2 tbsp water. Break up any clumps in the cold rice with your hands.',
      '2. Cook the chicken: heat 1 tbsp oil in a large skillet or wok over high heat. Cook the diced chicken in two batches, 5-6 minutes each, until browned and cooked to an internal 165°F (74°C). Set aside.',
      '3. Cook the vegetables: add 1 tbsp oil, the onion and the frozen green beans straight from the bag. Stir-fry over medium-high heat 6-7 minutes until the beans are hot and tender-crisp. Add the garlic and chiles for 30 seconds.',
      '4. Scramble the eggs: push the vegetables aside, add the last 1 tbsp oil and the beaten eggs; stir until just set, about 1 minute.',
      '5. Fry the rice: add the rice and the sauce, return the chicken, and stir-fry over high heat for 4-5 minutes, pressing the rice against the pan so it toasts a little.',
      '6. Finish: turn off the heat and fold in the basil until wilted.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Storage: keeps 3 days in the fridge, one less than the other dishes because the rice is already a day old. Freezes well for up to 2 months; thaw overnight in the fridge and reheat until steaming hot (165°F). Reheat only once.',
      'Estimated per serving: 805 kcal, 60 g protein, 84 g carbs, 24 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Pineapple chicken fried rice',
    servings: 4, keepsForDays: 3, prepMinutes: 15, cookMinutes: 15,
    tags: 'thai,fried-rice,rice,chicken,pineapple,cashews,curry,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs, diced', 2, 'lb'),
      ing('cold cooked jasmine rice (from about 2 cups dry)', 6, 'cups'),
      ing('large eggs', 3, ''),
      ing('fresh or canned pineapple chunks (in juice, drained)', 2, 'cups'),
      ing('roasted cashews (about ⅓ cup)', 2, 'oz'),
      ing('frozen peas and carrots', 12, 'oz'),
      ing('curry powder', 2, 'tbsp'),
      ing('soy sauce', 3, 'tbsp'),
      ing('neutral oil', 3, 'tbsp'),
      ing('garlic, minced', 4, 'cloves'),
      ing('green onions, sliced', 4, 'stalks'),
    ],
    instructions: [
      'Fried rice note: use rice cooked the day before (or at least 4 hours ahead). Cool it quickly by spreading it about 1 inch deep on a sheet pan, letting the steam escape for 15-20 minutes, then refrigerating within 2 hours of cooking. Cold, dry rice fries up in separate grains instead of gummy clumps.',
      '1. Prep: pat the drained pineapple dry with paper towels (wet fruit steams the rice). Break up any clumps in the cold rice. Toss the diced chicken with 1 tbsp of the curry powder.',
      '2. Cook the chicken: heat 1 tbsp oil in a large skillet or wok over high heat. Cook the chicken in two batches, 5-6 minutes each, until browned and cooked to an internal 165°F (74°C). Set aside.',
      '3. Sear the pineapple: add 1 tbsp oil and the pineapple; cook 2-3 minutes without stirring until the edges caramelise. Add the frozen peas and carrots and cook 3 minutes. Add the garlic for 30 seconds.',
      '4. Scramble the eggs: push everything aside, add the last 1 tbsp oil and the beaten eggs, stirring until just set, about 1 minute.',
      '5. Fry the rice: add the rice, the remaining 1 tbsp curry powder and the soy sauce. Return the chicken. Stir-fry over high heat 4-5 minutes until hot and lightly toasted.',
      '6. Finish: stir in the green onions and cashews off the heat.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Storage: keeps 3 days in the fridge, one less than the other dishes because the rice is already a day old. Freezes acceptably for up to 2 months (pineapple and cashews soften); thaw overnight in the fridge and reheat until steaming hot (165°F).',
      'Estimated per serving: 920 kcal, 63 g protein, 96 g carbs, 31 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Singapore curry noodles (chicken and egg)',
    servings: 4, keepsForDays: 4, prepMinutes: 20, cookMinutes: 15,
    tags: 'singaporean,noodles,rice-noodles,rice-vermicelli,curry,chicken,egg,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('dried rice vermicelli', 10, 'oz'),
      ing('large eggs', 4, ''),
      ing('frozen bell pepper strips', 12, 'oz'),
      ing('yellow onion, sliced', 1, 'medium'),
      ing('curry powder (Madras style)', 3, 'tbsp'),
      ing('soy sauce', 3, 'tbsp'),
      ing('neutral oil', 4, 'tbsp'),
      ing('garlic, minced', 4, 'cloves'),
      ing('low-sodium chicken broth', '½', 'cup'),
      ing('sugar', 1, 'tsp'),
      ing('ground white or black pepper', '½', 'tsp'),
    ],
    instructions: [
      '1. Soak the noodles: cover the vermicelli with just-boiled water and let stand 4-6 minutes, until pliable but still firm. Drain, rinse briefly with cool water and drain very well. Keep them slightly underdone.',
      '2. Cook the chicken: slice the thighs into thin strips and toss with 1 tbsp of the curry powder. Heat 1 tbsp oil in a large skillet or wok over high heat. Cook in two batches, 5-6 minutes each, until browned and cooked to an internal 165°F (74°C). Set aside.',
      '3. Scramble the eggs: add 1 tbsp oil over medium heat, pour in the beaten eggs and stir 1 minute until just set. Break into pieces and set aside with the chicken.',
      '4. Cook the vegetables: add 2 tbsp oil over medium-high heat, then the onion and frozen pepper strips straight from the freezer. Stir-fry 5 minutes until the water cooks off. Add the garlic and the remaining 2 tbsp curry powder and stir 30 seconds to toast the spices.',
      '5. Combine: add the chicken broth, soy sauce, sugar and pepper and bring to a simmer. Add the noodles and toss with tongs 2-3 minutes until the liquid is absorbed.',
      '6. Finish: fold in the eggs and chicken. If it looks dry, add a splash of water.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: noodles keep absorbing sauce in the fridge. Stir 1-2 tbsp of water (or a spoonful of reserved sauce) into each container before reheating.',
      'Storage: keeps 4 days in the fridge. Rice noodles freeze poorly (they turn brittle and crumbly when thawed), so plan to eat this one within the 4 days.',
      'Estimated per serving: 790 kcal, 59 g protein, 71 g carbs, 29 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Peanut chicken noodles (spaghetti)',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 20,
    tags: 'asian,noodles,pasta,spaghetti,peanut,chicken,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('dried spaghetti', 12, 'oz'),
      ing('frozen stir-fry vegetable mix', 16, 'oz'),
      ing('creamy peanut butter', 6, 'tbsp'),
      ing('soy sauce', 3, 'tbsp'),
      ing('honey', 1, 'tbsp'),
      ing('rice vinegar', 2, 'tbsp'),
      ing('toasted sesame oil', 1, 'tbsp'),
      ing('neutral oil', 2, 'tbsp'),
      ing('garlic, minced', 4, 'cloves'),
      ing('fresh ginger, grated', 1, 'tbsp'),
      ing('chili garlic sauce or sriracha', 1, 'tbsp'),
      ing('green onions, sliced', 4, 'stalks'),
    ],
    instructions: [
      '1. Cook the pasta: boil the spaghetti in well-salted water 1 minute less than the package says, so it is slightly underdone. Reserve ¾ cup of the pasta water, then drain.',
      '2. Cook the chicken: slice the thighs into thin strips. Heat 1 tbsp neutral oil in a large skillet over high heat. Cook in two batches, 5-6 minutes each, until browned and cooked to an internal 165°F (74°C). Set aside.',
      '3. Cook the vegetables: add 1 tbsp oil and the garlic and ginger for 20 seconds over medium-high heat, then the frozen vegetables straight from the bag. Stir-fry 5-6 minutes until hot.',
      '4. Make the warm peanut sauce: in a small saucepan over low heat, whisk the peanut butter, soy sauce, honey, rice vinegar, sesame oil, chili sauce and ½ cup of the hot pasta water for 2-3 minutes until smooth and pourable. Thin with more pasta water if it tightens; it should coat a spoon loosely.',
      '5. Combine: return the chicken to the skillet, add the pasta and the peanut sauce and toss over medium heat 1-2 minutes until coated. Fold in the green onions.',
      'Allergen note: contains peanuts.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: peanut sauce tightens as it cools. Keep a little extra pasta water (or plain water) to stir in: about 2 tbsp per container before reheating.',
      'Storage: keeps 4 days in the fridge. Freezes acceptably for up to 2 months (the sauce can thicken or separate slightly; stir in water when reheating).',
      'Estimated per serving: 890 kcal, 65 g protein, 84 g carbs, 33 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Creamy Cajun chicken pasta',
    servings: 4, keepsForDays: 4, prepMinutes: 10, cookMinutes: 25,
    tags: 'cajun,american,pasta,penne,chicken,cream,no-red-sauce,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('dried penne or rotini (short pasta)', 12, 'oz'),
      ing('frozen bell pepper strips', 12, 'oz'),
      ing('frozen chopped spinach, thawed and squeezed dry', 10, 'oz'),
      ing('yellow onion, diced', 1, 'medium'),
      ing('Cajun seasoning (salt-free or low-salt, if you can)', 3, 'tbsp'),
      ing('heavy cream', '⅔', 'cup'),
      ing('low-sodium chicken broth', '½', 'cup'),
      ing('grated parmesan', '1½', 'oz'),
      ing('neutral oil', 2, 'tbsp'),
      ing('butter', 1, 'tbsp'),
      ing('garlic, minced', 4, 'cloves'),
    ],
    instructions: [
      '1. Cook the pasta: boil in well-salted water 2 minutes less than the package says (it will be quite firm). Reserve ½ cup of the pasta water, then drain.',
      '2. Cook the chicken: cut the thighs into bite-size pieces and toss with 2 tbsp of the Cajun seasoning. Heat the oil in a large deep skillet over medium-high heat. Cook in two batches, 6-7 minutes each, until browned and cooked to an internal 165°F (74°C). Set aside.',
      '3. Cook the vegetables: melt the butter in the pan, add the onion and the frozen pepper strips straight from the freezer. Cook 6-7 minutes until the water has cooked off and the onion softens. Add the garlic and remaining 1 tbsp Cajun seasoning for 30 seconds.',
      '4. Make the sauce: pour in the broth, scraping up the browned bits, then the cream. Simmer gently over medium-low heat 3-4 minutes until it coats a spoon. Stir in the spinach and the parmesan until melted.',
      '5. Combine: add the chicken (and any juices) and the pasta. Toss over low heat 1-2 minutes, loosening with the reserved pasta water. The sauce should look slightly loose; it thickens in the fridge.',
      'Note: Cajun blends vary a lot in salt, so taste before adding any extra salt.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: cream sauces tighten as they cool. Stir in 1-2 tbsp of water or milk per container before reheating, and stir halfway.',
      'Storage: keeps 4 days in the fridge. Freezes acceptably for up to 2 months, but the cream sauce may separate slightly; stir well when reheating.',
      'Estimated per serving: 925 kcal, 65 g protein, 79 g carbs, 39 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Beef stroganoff with pasta',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 25,
    tags: 'russian-inspired,american,pasta,beef,ground-beef,mushroom,sour-cream,no-red-sauce,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('90% lean ground beef (or 1½ lb sirloin cut in thin strips)', 1.5, 'lb'),
      ing('dried fettuccine or short pasta', 12, 'oz'),
      ing('sliced mushrooms', 16, 'oz'),
      ing('yellow onion, diced', 1, 'medium'),
      ing('frozen peas and carrots', 8, 'oz'),
      ing('butter', 2, 'tbsp'),
      ing('all-purpose flour', 3, 'tbsp'),
      ing('low-sodium beef broth', 2, 'cups'),
      ing('Worcestershire sauce', 1, 'tbsp'),
      ing('garlic, minced', 4, 'cloves'),
      ing('full-fat sour cream', '¾', 'cup'),
      ing('smoked paprika', 1, 'tsp'),
      ing('salt and black pepper', '', 'to taste'),
    ],
    instructions: [
      '1. Cook the pasta: boil in well-salted water 2 minutes less than the package says. Drain, reserving ½ cup of the pasta water.',
      '2. Brown the beef: in a large deep skillet or Dutch oven over medium-high heat, break up the ground beef and cook 6-8 minutes until no pink remains and it reaches an internal 160°F (71°C). Spoon off all but about 1 tbsp of fat. (The nutrition estimate counts all the fat, so it runs slightly high.) Transfer the beef to a bowl. If using sirloin strips instead, sear in two batches to at least 145°F (63°C).',
      '3. Cook the mushrooms: add the butter, mushrooms and onion to the same pan. Cook over medium-high heat 8-10 minutes until the mushroom liquid evaporates and they brown. Add the garlic and paprika for 30 seconds.',
      '4. Build the sauce: sprinkle in the flour and stir 1 minute. Slowly pour in the broth, scraping the pan, then add the Worcestershire. Simmer 5 minutes until thickened. Stir in the frozen peas and carrots and cook 2 minutes.',
      '5. Add the sour cream: take the pan off the heat and let it cool a minute. Stir a few spoonfuls of the hot sauce into the sour cream, then stir that back into the pan. Do not boil after this or it can curdle.',
      '6. Combine: return the beef, add the pasta, and toss gently, loosening with pasta water. Season with salt and pepper.',
      'Portion: divide evenly among 4 glass containers and let them cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: the sauce thickens in the fridge. Stir in 1-2 tbsp of water or milk per container, reheat at 70% power or in 90-second bursts, and stir between them.',
      'Storage: keeps 4 days in the fridge. Sour cream sauces freeze poorly (they turn grainy), so eat this one within the 4 days.',
      'Estimated per serving: 855 kcal, 54 g protein, 85 g carbs, 34 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },

  {
    title: 'Thai coconut curry chicken with rice',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 35,
    tags: 'thai,curry,coconut,rice,chicken,red-curry,batch,microwave-friendly,meal-prep,high-calorie,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('jasmine rice, uncooked', '1½', 'cups'),
      ing('full-fat coconut milk (do not shake the can)', 1, 'can (13.5 oz)'),
      ing('Thai red curry paste', 4, 'tbsp'),
      ing('frozen stir-fry vegetable mix (broccoli, pepper, carrot)', 16, 'oz'),
      ing('neutral oil', 1, 'tbsp'),
      ing('fish sauce', 2, 'tbsp'),
      ing('brown sugar', 1, 'tbsp'),
      ing('garlic, minced', 4, 'cloves'),
      ing('lime, juiced', 1, ''),
      ing('Thai or Italian basil leaves', 1, 'cup'),
    ],
    instructions: [
      '1. Cook the rice: rinse the rice until the water runs mostly clear. Combine with 2¼ cups water and a pinch of salt, bring to a boil, cover, reduce to the lowest heat and cook 15 minutes. Rest, covered, 10 minutes, then fluff. This gives about 4½ cups cooked.',
      '2. Bloom the curry paste: scoop the thick cream from the top of the coconut can into a large deep skillet or pot with the oil over medium heat. Add the curry paste and garlic and fry, stirring, 1-2 minutes until fragrant and the oil separates.',
      '3. Simmer the chicken: cut the thighs into 1-inch pieces and add to the pot, stirring to coat for 2 minutes. Add the rest of the coconut milk, ½ cup water, fish sauce and brown sugar. Bring to a gentle simmer, cover, and cook 10-12 minutes, stirring now and then, until the chicken reaches an internal 165°F (74°C).',
      '4. Add the vegetables: stir in the frozen vegetables straight from the bag and simmer uncovered 5-6 minutes until hot and tender-crisp.',
      '5. Finish: off the heat, stir in the lime juice and basil. Taste and add a little more fish sauce or sugar to balance.',
      'Portion: divide the rice evenly among 4 glass containers (a generous cup each) and ladle the curry beside or over it. Let everything cool before lidding and refrigerating (within 2 hours of cooking).',
      'Reheating tip: coconut milk firms up and the rice dries in the fridge. Keep a splash of water to stir in, and add a spoonful of curry sauce over the rice.',
      'Storage: keeps 4 days in the fridge. Freezes well for up to 3 months (the curry and the rice both hold up); thaw overnight in the fridge before reheating.',
      'Estimated per serving: 825 kcal, 55 g protein, 73 g carbs, 35 g fat (estimate from typical label values; check against what you bought).',
      GLASS,
      REHEAT,
      'To stretch this to 6 servings, multiply every ingredient by 1.5 (use a larger pan or pot, or cook in two batches); each serving stays the same.',
    ].join('\n'),
  },
  // ══════════════════════════════════════════════════════════════════════════
  // OFF THE RICE: container meals on potatoes, pasta, noodles and beans, so the
  // week is not chicken-and-rice again. Steak and beef first, two chicken.
  // Shared pool: baby potatoes, frozen green beans, beef broth, cheddar, butter.
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Garlic butter steak bites with potatoes and green beans',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 35,
    tags: 'steak,beef,potatoes,no-rice,batch,meal-prep,microwave-friendly,high-protein,sheet-pan',
    ingredients: [
      ing('sirloin steak', 2, 'lb'),
      ing('baby gold potatoes', 2, 'lb'),
      ing('frozen green beans', 1, 'lb'),
      ing('butter', 4, 'tbsp'),
      ing('garlic, minced', 6, 'cloves'),
      ing('olive or neutral oil', 2, 'tbsp'),
      ing('dried thyme or Italian seasoning', 1, 'tsp'),
      ing('salt and black pepper', '', 'to taste'),
    ],
    instructions: [
      '1. Heat oven to 425°F. Halve the potatoes, toss with 1 tbsp oil, salt, pepper and the thyme on a sheet pan. Roast 20 min.',
      '2. Push potatoes to one side, add the frozen green beans with a pinch of salt, roast 12-15 min more until the potatoes are browned and tender.',
      '3. Meanwhile pat the steak dry and cut into 1-inch cubes. Season well with salt and pepper.',
      '4. Get a large skillet smoking hot with 1 tbsp oil. Sear the steak in one layer (two batches if needed) 2-3 min without moving, flip, 1-2 min more. 145°F (63°C) for medium; it cooks a little more when reheated, so err on the pink side.',
      '5. Drop the heat to low, add butter and garlic, stir 30 seconds until fragrant, and toss the steak in it.',
      'Portion: potatoes + green beans + steak into 4 glass containers, spoon the pan butter over the steak. Cool before lidding.',
      'Reheat tip: microwave at 70% power so the steak does not go tough.',
      'Freezer: freezes OK 2 months; the steak firms up a little. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Cottage pie containers (beef and mashed potato)',
    servings: 5, keepsForDays: 4, prepMinutes: 25, cookMinutes: 45,
    tags: 'beef,ground-beef,potatoes,no-rice,batch,meal-prep,freezable,microwave-friendly,comfort',
    ingredients: [
      ing('ground beef', 2, 'lb'),
      ing('russet potatoes', 3, 'lb'),
      ing('yellow onion, diced', 1, 'whole'),
      ing('garlic, minced', 3, 'cloves'),
      ing('frozen peas and carrots', 12, 'oz'),
      ing('tomato paste', 2, 'tbsp'),
      ing('Worcestershire sauce', 2, 'tbsp'),
      ing('flour', 2, 'tbsp'),
      ing('beef broth', 1, 'cup'),
      ing('butter', 4, 'tbsp'),
      ing('milk', '½', 'cup'),
      ing('shredded cheddar', 1, 'cup'),
    ],
    instructions: [
      '1. Peel and cube the potatoes, cover with cold salted water, boil 15 min until a fork slides in. Drain, mash with butter and milk, salt to taste.',
      '2. Brown the beef with the onion in a large skillet, breaking it up, until no pink remains (160°F / 71°C). Drain most of the fat. Add garlic 30 sec.',
      '3. Stir in tomato paste and flour, cook 1 min. Add broth and Worcestershire, simmer 5 min until thick. Stir in the frozen peas and carrots.',
      '4. Heat oven to 400°F. Spread the beef in a 9x13 dish, top with the mash, sprinkle the cheddar. Bake 20 min until bubbling at the edges.',
      'Portion: cool 15 min, then cut into 5 squares and lift each into a glass container.',
      'Storage: 4 days in the fridge, or freeze up to 3 months.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Swedish meatballs with egg noodles',
    servings: 5, keepsForDays: 4, prepMinutes: 20, cookMinutes: 30,
    tags: 'beef,ground-beef,meatballs,noodles,egg-noodles,no-rice,no-red-sauce,batch,meal-prep,freezable,microwave-friendly,comfort',
    ingredients: [
      ing('ground beef', 2, 'lb'),
      ing('egg', 1, ''),
      ing('breadcrumbs', '½', 'cup'),
      ing('milk', '¼', 'cup'),
      ing('yellow onion, grated', '½', 'whole'),
      ing('ground allspice', '½', 'tsp'),
      ing('salt', 1, 'tsp'),
      ing('butter', 4, 'tbsp'),
      ing('flour', 3, 'tbsp'),
      ing('beef broth', 2, 'cups'),
      ing('sour cream', '½', 'cup'),
      ing('Worcestershire sauce', 1, 'tbsp'),
      ing('egg noodles', 12, 'oz'),
      ing('frozen green beans (side)', 12, 'oz'),
    ],
    instructions: [
      '1. Heat oven to 400°F. Mix beef, egg, breadcrumbs, milk, grated onion, allspice, salt and pepper with your hands, just until combined. Roll into ~30 golf-ball meatballs on a lined sheet pan.',
      '2. Bake 15-18 min until 160°F (71°C) inside.',
      '3. Gravy: melt butter in a large skillet, whisk in flour 1 min, slowly whisk in broth. Simmer until it coats a spoon (3-4 min). Off the heat stir in sour cream and Worcestershire. Add the meatballs and turn to coat.',
      '4. Boil the egg noodles per the bag, drain, toss with a little butter so they do not clump. Microwave or steam the green beans.',
      'Portion: 5 glass containers, each with noodles, 6 meatballs with gravy and green beans. Make the gravy a bit loose, the noodles drink it in the fridge.',
      'Freezer: meatballs in gravy freeze well 3 months; noodles are best cooked fresh or freeze slightly mushy.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'One-pot cheeseburger pasta',
    servings: 5, keepsForDays: 4, prepMinutes: 10, cookMinutes: 25,
    tags: 'beef,ground-beef,pasta,no-rice,one-pot,batch,meal-prep,microwave-friendly,cheap,comfort',
    ingredients: [
      ing('ground beef', '1½', 'lb'),
      ing('yellow onion, diced', 1, 'whole'),
      ing('garlic, minced', 2, 'cloves'),
      ing('short pasta (shells, cavatappi or elbows)', 12, 'oz'),
      ing('beef broth', 3, 'cups'),
      ing('milk', 1, 'cup'),
      ing('tomato paste', 2, 'tbsp'),
      ing('yellow mustard', 1, 'tbsp'),
      ing('Worcestershire sauce', 1, 'tbsp'),
      ing('shredded cheddar', 2, 'cups'),
    ],
    instructions: [
      '1. In a large pot brown the beef with the onion until no pink remains (160°F / 71°C). Drain the fat. Add garlic 30 sec.',
      '2. Stir in tomato paste, mustard and Worcestershire, then the broth, milk and dry pasta. Bring to a boil, cover, drop to a simmer.',
      '3. Cook 10-12 min, stirring every few minutes so nothing sticks, until the pasta is just tender and most of the liquid is gone.',
      '4. Off the heat stir in the cheddar until melted. It will look a bit loose; it tightens as it cools.',
      'Portion: 5 glass containers. Toppings: diced pickles, shredded lettuce, a squeeze of ketchup or burger sauce.',
      'Freezer: freezes OK 2 months; add a splash of milk when reheating to loosen the sauce.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Steak fajita bowls (black beans, corn, peppers)',
    servings: 5, keepsForDays: 4, prepMinutes: 20, cookMinutes: 20,
    tags: 'steak,beef,fajita,mexican,beans,no-rice,batch,meal-prep,microwave-friendly,high-protein',
    ingredients: [
      ing('flank or sirloin steak', 2, 'lb'),
      ing('bell peppers, sliced', 3, 'whole'),
      ing('yellow onion, sliced', 1, 'whole'),
      ing('chili powder', 1, 'tbsp'),
      ing('ground cumin', 2, 'tsp'),
      ing('smoked paprika', 1, 'tsp'),
      ing('garlic powder', 1, 'tsp'),
      ing('limes', 2, ''),
      ing('neutral oil', 2, 'tbsp'),
      ing('black beans, drained and rinsed', 1, 'can (15 oz)'),
      ing('frozen corn', '1½', 'cups'),
      ing('flour tortillas (optional, packed separately)', 10, 'small'),
      ing('salsa, sour cream, shredded cheese (toppings)', '', 'to taste'),
    ],
    instructions: [
      '1. Mix the spices with 1 tsp salt. Rub half on the steak with the juice of 1 lime and 1 tbsp oil. Rest 15 min while you slice the vegetables.',
      '2. Sear the steak in a very hot skillet 4-5 min a side to 145°F (63°C). Rest 5 min, then slice thin across the grain.',
      '3. Same pan, 1 tbsp oil, cook the peppers and onion with the rest of the spice mix on high 6-8 min until charred at the edges.',
      '4. Warm the beans and corn together with a squeeze of lime and a pinch of salt.',
      'Portion: 5 glass containers. Beans + corn on the bottom, peppers, then steak. Keep salsa, sour cream and tortillas in a separate bag so they do not go soggy or get microwaved.',
      'Freezer: freezes well 2-3 months (without the toppings). Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Lemon garlic chicken thighs with potatoes and green beans',
    servings: 4, keepsForDays: 4, prepMinutes: 15, cookMinutes: 35,
    tags: 'chicken,potatoes,no-rice,sheet-pan,batch,meal-prep,microwave-friendly,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('baby gold potatoes', 2, 'lb'),
      ing('frozen green beans', 1, 'lb'),
      ing('olive oil', 3, 'tbsp'),
      ing('lemons', 2, ''),
      ing('garlic, minced', 6, 'cloves'),
      ing('dried oregano', 1, 'tsp'),
      ing('paprika', 1, 'tsp'),
      ing('salt and black pepper', '', 'to taste'),
    ],
    instructions: [
      '1. Heat oven to 425°F. Whisk oil, juice of 1 lemon, zest of both, garlic, oregano, paprika, 1 tsp salt and pepper. Toss the chicken in half of it.',
      '2. Halve the potatoes and toss with the other half on a large sheet pan. Roast 15 min.',
      '3. Add the chicken and the frozen green beans to the pan, roast 18-20 min more until the chicken reaches 165°F (74°C) and the potatoes are golden.',
      '4. Squeeze the second lemon over everything.',
      'Portion: 4 glass containers, pour the pan juices over the chicken so it stays moist.',
      'Freezer: freezes OK 2 months; potatoes soften a little. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Buffalo chicken mac and cheese',
    servings: 5, keepsForDays: 4, prepMinutes: 10, cookMinutes: 25,
    tags: 'chicken,pasta,buffalo,spicy,no-rice,batch,meal-prep,microwave-friendly,comfort',
    ingredients: [
      ing('boneless skinless chicken thighs (or 3 cups rotisserie chicken)', '1½', 'lb'),
      ing('short pasta', 12, 'oz'),
      ing('butter', 3, 'tbsp'),
      ing('flour', 3, 'tbsp'),
      ing('milk', '2½', 'cups'),
      ing('shredded cheddar', 2, 'cups'),
      ing("cayenne hot sauce (Frank's style)", '½', 'cup'),
      ing('garlic powder', 1, 'tsp'),
      ing('green onion and ranch (toppings)', '', 'to taste'),
    ],
    instructions: [
      '1. Season the thighs with salt, pepper and garlic powder. Pan-sear or bake at 425°F about 18 min to 165°F (74°C). Chop into bite-size pieces. (Skip with rotisserie chicken.)',
      '2. Boil the pasta 1 min short of the bag time. Drain.',
      '3. In the same pot melt butter, whisk in flour 1 min, slowly whisk in milk. Simmer until it thickens (4-5 min). Off the heat stir in cheddar until smooth, then the hot sauce.',
      '4. Fold in the pasta and chicken. Keep it saucier than you would eat it now.',
      'Portion: 5 glass containers. Top with green onion; drizzle ranch after reheating.',
      'Freezer: freezes OK 2 months; stir in a splash of milk when reheating.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // STEWS: one pot, dump-and-simmer, the best thing to put in glass. They
  // get better on day 2, reheat evenly, and freeze for 3 months. Every one has
  // a slow-cooker route for the laziest Sunday.
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Classic beef stew (potatoes and carrots)',
    servings: 6, keepsForDays: 4, prepMinutes: 20, cookMinutes: 150,
    tags: 'stew,beef,chuck,potatoes,one-pot,slow-cooker,no-rice,batch,meal-prep,freezable,microwave-friendly,comfort,high-protein',
    ingredients: [
      ing('beef chuck roast (or pre-cut stew meat), 1½-inch cubes', '2½', 'lb'),
      ing('flour', 3, 'tbsp'),
      ing('neutral oil', 2, 'tbsp'),
      ing('yellow onion, diced', 1, 'whole'),
      ing('garlic, minced', 4, 'cloves'),
      ing('tomato paste', 2, 'tbsp'),
      ing('beef broth', 4, 'cups'),
      ing('Worcestershire sauce', 2, 'tbsp'),
      ing('dried thyme', 1, 'tsp'),
      ing('bay leaves', 2, ''),
      ing('baby gold potatoes, halved', '1½', 'lb'),
      ing('carrots, peeled and cut in chunks (or a 1 lb bag of baby carrots)', 1, 'lb'),
      ing('frozen peas', 1, 'cup'),
      ing('salt and black pepper', '', 'to taste'),
    ],
    instructions: [
      '1. Pat the beef dry, season with 1½ tsp salt and pepper, toss with the flour.',
      '2. In a Dutch oven or large heavy pot, brown the beef in 2 batches in the oil on medium-high, 4-5 min a batch. It does not need to cook through. Set aside.',
      '3. Lower to medium, cook the onion 4 min, add garlic and tomato paste 1 min. Pour in a splash of broth and scrape up the brown bits.',
      '4. Add the beef back with the rest of the broth, Worcestershire, thyme and bay leaves. Bring to a boil, cover, simmer on low 1½ hours.',
      '5. Add the potatoes and carrots, simmer covered 40-50 min more until the beef falls apart with a fork and the potatoes are tender. (The beef passes a safe 145°F (63°C) early on; tenderness is the real test.) Stir in the frozen peas for the last 5 min. Remove the bay leaves.',
      'Slow cooker: do steps 1-3 in a pan (or skip browning on a busy day), put everything except the peas in the slow cooker, 8 hours on low. Peas in for the last 10 min.',
      'Portion: 6 glass containers, about 2 cups each. Fill to an inch below the rim so it does not bubble over in the microwave.',
      'Freezer: 3 months. Potatoes go a little soft but fine. Thaw overnight in the fridge.',
      'Serve with: crusty bread or a dinner roll packed separately.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Beef and barley stew',
    servings: 6, keepsForDays: 4, prepMinutes: 15, cookMinutes: 90,
    tags: 'stew,soup,beef,barley,mushroom,one-pot,slow-cooker,no-rice,batch,meal-prep,freezable,microwave-friendly,comfort,high-protein',
    ingredients: [
      ing('beef chuck or stew meat, 1-inch cubes', 2, 'lb'),
      ing('neutral oil', 2, 'tbsp'),
      ing('yellow onion, diced', 1, 'whole'),
      ing('carrots, diced', 3, 'whole'),
      ing('celery, diced', 2, 'stalks'),
      ing('sliced mushrooms', 8, 'oz'),
      ing('garlic, minced', 4, 'cloves'),
      ing('pearl barley, rinsed', '¾', 'cup'),
      ing('beef broth', 8, 'cups'),
      ing('Worcestershire sauce', 1, 'tbsp'),
      ing('dried thyme', 1, 'tsp'),
      ing('bay leaves', 2, ''),
      ing('salt and black pepper', '', 'to taste'),
    ],
    instructions: [
      '1. Season the beef with salt and pepper. Brown it in the oil in a large pot on medium-high, in 2 batches, 4-5 min each. Set aside.',
      '2. Cook the onion, carrots, celery and mushrooms in the same pot 6-8 min until the mushrooms shrink. Add the garlic 30 sec.',
      '3. Add the beef, barley, broth, Worcestershire, thyme and bay leaves. Bring to a boil, cover, simmer on low 1 hour 15 min, stirring now and then, until the beef is tender and the barley is plump (well past a safe 145°F / 63°C).',
      '4. Remove the bay leaves, taste for salt.',
      'Slow cooker: everything in, 7-8 hours on low.',
      'Portion: 6 glass containers. The barley keeps soaking up broth in the fridge, so it turns from soup into thick stew; add a splash of water or broth when you reheat.',
      'Freezer: 3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Beef goulash stew (paprika, peppers, potatoes)',
    servings: 6, keepsForDays: 4, prepMinutes: 20, cookMinutes: 120,
    tags: 'stew,beef,chuck,goulash,hungarian-inspired,paprika,potatoes,one-pot,slow-cooker,no-rice,batch,meal-prep,freezable,microwave-friendly,high-protein',
    ingredients: [
      ing('beef chuck, 1½-inch cubes', '2½', 'lb'),
      ing('neutral oil', 2, 'tbsp'),
      ing('yellow onions, sliced', 2, 'whole'),
      ing('garlic, minced', 4, 'cloves'),
      ing('sweet paprika', 3, 'tbsp'),
      ing('caraway seeds (optional)', 1, 'tsp'),
      ing('tomato paste', 2, 'tbsp'),
      ing('beef broth', 4, 'cups'),
      ing('bell peppers, chopped', 2, 'whole'),
      ing('baby gold potatoes, halved', '1½', 'lb'),
      ing('sour cream (topping)', '', 'to taste'),
      ing('salt and black pepper', '', 'to taste'),
    ],
    instructions: [
      '1. Season the beef with 1½ tsp salt and pepper. Brown in the oil in a large pot in 2 batches, 4-5 min each. Set aside.',
      '2. Cook the onions on medium 8-10 min until soft and golden. Add garlic, tomato paste and caraway 1 min.',
      '3. Take the pot off the heat and stir in the paprika (it burns and turns bitter on high heat). Add the broth and the beef.',
      '4. Back on the heat, bring to a boil, cover, simmer on low 1 hour.',
      '5. Add the peppers and potatoes, simmer covered 45-60 min more until the beef is fork-tender (well past a safe 145°F / 63°C).',
      'Slow cooker: brown the beef and onions if you have time, then everything in, 8 hours on low.',
      'Portion: 6 glass containers. Pack a spoon of sour cream in a small separate container and stir it in after reheating.',
      'Freezer: 3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'Creamy chicken pot pie stew',
    servings: 6, keepsForDays: 4, prepMinutes: 15, cookMinutes: 40,
    tags: 'stew,chicken,pot-pie,creamy,potatoes,one-pot,no-rice,no-red-sauce,batch,meal-prep,freezable,microwave-friendly,comfort,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs', 2, 'lb'),
      ing('butter', 4, 'tbsp'),
      ing('yellow onion, diced', 1, 'whole'),
      ing('celery, diced', 2, 'stalks'),
      ing('garlic, minced', 3, 'cloves'),
      ing('flour', '⅓', 'cup'),
      ing('chicken broth', 4, 'cups'),
      ing('milk', 1, 'cup'),
      ing('baby gold potatoes, quartered', 1, 'lb'),
      ing('frozen mixed vegetables (peas, carrots, corn, green beans)', 16, 'oz'),
      ing('dried thyme', 1, 'tsp'),
      ing('salt and black pepper', '', 'to taste'),
      ing('refrigerated biscuits (optional, baked separately)', 1, 'can'),
    ],
    instructions: [
      '1. Melt the butter in a large pot on medium. Cook the onion and celery 5 min, add garlic 30 sec.',
      '2. Sprinkle in the flour and stir 1 min. Slowly whisk in the broth so it stays smooth, then the milk.',
      '3. Add the whole chicken thighs, potatoes, thyme, 1 tsp salt and pepper. Bring to a simmer, cover, cook 20 min until the chicken reaches 165°F (74°C).',
      '4. Lift out the chicken, shred it with two forks, put it back. Stir in the frozen vegetables and simmer 5 min until hot.',
      'Portion: 6 glass containers. Bake the biscuits while the stew simmers and pack them separately, or just eat it as stew.',
      'Pot pie night: glass is oven-safe without its lid. Top a room-temperature container with a biscuit and bake at 375°F for 15-20 min (never from fridge-cold straight into a hot oven).',
      'Freezer: 3 months. Cream sauces can look a little split after thawing; stir well as it reheats and it comes back.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  {
    title: 'White chicken chili',
    servings: 6, keepsForDays: 4, prepMinutes: 10, cookMinutes: 35,
    tags: 'stew,chili,chicken,beans,white-chili,mexican,one-pot,slow-cooker,no-rice,no-red-sauce,batch,meal-prep,freezable,microwave-friendly,high-protein',
    ingredients: [
      ing('boneless skinless chicken thighs or breasts', 2, 'lb'),
      ing('neutral oil', 1, 'tbsp'),
      ing('yellow onion, diced', 1, 'whole'),
      ing('garlic, minced', 4, 'cloves'),
      ing('canned diced green chiles', 2, 'cans (4 oz)'),
      ing('ground cumin', 2, 'tsp'),
      ing('dried oregano', 1, 'tsp'),
      ing('chili powder', 1, 'tsp'),
      ing('chicken broth', 4, 'cups'),
      ing('great northern or cannellini beans, drained and rinsed', 3, 'cans (15 oz)'),
      ing('frozen corn', 1, 'cup'),
      ing('cream cheese, cubed', 4, 'oz'),
      ing('lime', 1, ''),
      ing('shredded Monterey Jack, cilantro, tortilla chips (toppings)', '', 'to taste'),
    ],
    instructions: [
      '1. Cook the onion in the oil in a large pot on medium 5 min. Add garlic, green chiles, cumin, oregano and chili powder 1 min.',
      '2. Add the broth, beans, 1 tsp salt and the whole chicken pieces. Bring to a boil, cover, simmer 20 min until the chicken reaches 165°F (74°C).',
      '3. Lift out the chicken and shred it. Mash about 1 cup of the beans against the side of the pot to thicken it.',
      '4. Put the chicken back with the corn and the cream cheese, stir until melted, 5 min. Squeeze in the lime.',
      'Slow cooker: everything except cream cheese, corn and lime, 6 hours on low; shred the chicken, stir those in for 15 min.',
      'Portion: 6 glass containers. Keep chips and cheese in a separate bag so they stay crunchy.',
      'Freezer: 3 months. Thaw overnight in the fridge.',
      GLASS,
      REHEAT,
    ].join('\n'),
  },

  // ══════════════════════════════════════════════════════════════════════════
  // PRETZELS: one master dough, three shapes. The buns and the bites point back
  // at the classic recipe for the dough, so a correction is made once.
  // ══════════════════════════════════════════════════════════════════════════

  {
    title: 'Soft pretzels (classic)',
    servings: 8, keepsForDays: 2,
    prepMinutes: 130, cookMinutes: 15,
    tags: 'baking,bread,pretzel,snack,german,yeast,make-ahead,master-dough',
    ingredients: [
      ing('bread flour (500 g)', 4, 'cups'),
      ing('warm water, 40-43°C / 105-110°F (300-320 g)', '1¼', 'cups'),
      ing('instant or active dry yeast (7 g, one ¼-oz packet)', '2¼', 'tsp'),
      ing('brown sugar or barley malt syrup (20 g)', 1.5, 'tbsp'),
      ing('fine salt (10 g)', '1½', 'tsp'),
      ing('unsalted butter, softened (30 g)', 2, 'tbsp'),
      ing('neutral oil, for the bowl and tray', 1, 'tbsp'),
      ing('water, for the bath (2.5 L)', 10, 'cups'),
      ing('baking soda, for the bath (about 160 g)', '⅔', 'cup'),
      ing('egg, for the wash', 1, 'egg'),
      ing('water, for the wash', 1, 'tbsp'),
      ing('coarse pretzel salt (or flaky salt), to top', 2, 'tbsp'),
    ],
    instructions: [
      'Makes 8 pretzels from about 875 g of dough. Time: about 2 hours 10 minutes before baking (10 min mix and knead, 60 min rise, 15 min divide and rest, 20 min shape, 15-30 min chill, 10 min bath, rounded up), then 12-15 minutes in the oven.',
      '',
      'DOUGH',
      '1. Activate the yeast: use water at 40-43°C / 105-110°F (comfortably warm, never hot). With instant yeast, stir it straight into the flour. With active dry yeast, stir it into the warm water with the sugar and leave 5-10 minutes until foamy; if it does not foam, the yeast is dead, so start again.',
      '2. Mix to a shaggy dough: in a large bowl (or a stand mixer bowl) combine the flour, salt, and sugar (if not already in the water). Pour in the water and yeast mixture, add the softened butter, and stir until no dry flour is left and the dough looks rough and shaggy.',
      '3. Knead 8-10 minutes by hand on a lightly floured counter, or 6-8 minutes on a stand mixer with the dough hook on medium-low, until smooth and elastic, slightly tacky but not sticky. It should pass the windowpane test: pinch off a golf-ball piece and stretch it thin; it should form a translucent film without tearing. Pretzel dough is stiffer than regular bread dough, so do not be alarmed. If it sticks, add flour only a tablespoon at a time; too much flour makes dry, dense pretzels.',
      '4. Rise: shape into a ball, place in a lightly oiled bowl, cover, and leave in a warm spot about 1 hour, until about doubled.',
      '',
      'SHAPE',
      '5. Divide: turn the dough out and cut into 8 pieces of about 105-110 g each (weigh them for even baking). If the pieces spring back, cover and rest 5 minutes.',
      '6. Roll each piece into a rope 60-70 cm / 24-28 in long, thicker in the middle and tapered at the ends, working from the centre outward with flat palms. If the dough keeps shrinking back, rest it 5 minutes and keep going.',
      '7. Shape: lay the rope as a U, cross the ends twice (a twist), then fold the twist down and press the ends firmly onto the bottom curve of the U.',
      '8. Chill: place the pretzels on a parchment-lined tray, uncovered, and chill 15-30 minutes. A dry, firm skin helps them hold their shape in the bath. Heat the oven to 220°C / 425°F with a rack in the centre.',
      '',
      'BAKING SODA BATH (the safe home method)',
      '9. Bring 2.5 L / 10 cups of water to a simmer in a wide, deep pot. Add the ⅔ cup (about 160 g) baking soda slowly, because it foams up. Use a stainless steel or enamel pot.',
      '10. Dip each pretzel for 20-30 seconds, flipping once, then lift out with a slotted spatula and let it drain. Return to the parchment (fresh sheet or lightly oiled) with the best-looking side up.',
      '',
      'FINISH AND BAKE',
      '11. Brush with egg wash (1 egg beaten with 1 tbsp water) and sprinkle with coarse pretzel salt.',
      '12. Bake at 220°C / 425°F for 12-15 minutes, rotating the tray halfway, until deep mahogany brown. Cool 5 minutes before eating.',
      '',
      'TIPS',
      'Brown butter brush: melt 3 tbsp butter until nutty and golden, and brush it on right out of the oven for a richer, shinier crust.',
      'Storage: best the same day. Salt draws moisture out of the crust, so if you are keeping them, store unsalted (salt them when you reheat) in a paper bag or loosely covered, up to 2 days; plastic makes them soggy.',
      'Reheating: 5 minutes at 175°C / 350°F, or mist with water first for a softer crust. The microwave makes them chewy.',
      'Freezing: freeze baked, unsalted pretzels in a bag up to 2 months; reheat from frozen at 175°C / 350°F for 8-10 minutes.',
      'Stronger flavour (optional): "baked baking soda". Spread the soda on a foil-lined tray and bake 1 hour at 120°C / 250°F, which turns it into sodium carbonate and gives a darker, more authentic crust. It is more caustic than plain baking soda, so use gloves and avoid skin and eye contact, and let it cool before using it in the bath.',
      'Traditional lye (information only, not the default): bakeries dip in food-grade 3-4% sodium hydroxide. It causes severe chemical burns. If you ever use it: gloves, goggles, long sleeves, good ventilation, no aluminium (it reacts), keep children and pets away. The baking soda bath above is the one to use at home.',
      'Variations: Pretzel buns (8 buns from this dough) and Pretzel bites (about 60 bites) use this same dough; see those recipes, and the BBQ pulled pork pretzel pizza for a pizza.',
    ].join('\n'),
  },

  {
    title: 'Pretzel buns',
    servings: 8, keepsForDays: 2,
    prepMinutes: 140, cookMinutes: 22,
    tags: 'baking,bread,pretzel,buns,burger,sandwich,yeast,make-ahead',
    ingredients: [
      ing('bread flour (500 g)', 4, 'cups'),
      ing('warm water, 40-43°C / 105-110°F (300-320 g)', '1¼', 'cups'),
      ing('instant or active dry yeast (7 g)', '2¼', 'tsp'),
      ing('brown sugar or barley malt syrup (20 g)', 1.5, 'tbsp'),
      ing('fine salt (10 g)', '1½', 'tsp'),
      ing('unsalted butter, softened (30 g)', 2, 'tbsp'),
      ing('neutral oil, for the bowl', 1, 'tbsp'),
      ing('water, for the bath (2.5 L)', 10, 'cups'),
      ing('baking soda, for the bath (about 160 g)', '⅔', 'cup'),
      ing('egg, for the wash', 1, 'egg'),
      ing('water, for the wash', 1, 'tbsp'),
      ing('coarse pretzel salt, sesame or everything seasoning, to top', 2, 'tbsp'),
    ],
    instructions: [
      'Makes 8 buns of about 105-110 g (or 6 larger ones of about 145 g). Same dough as Soft pretzels (classic): follow its DOUGH steps 1-4 (mix, knead, first rise about 1 hour), which also give the full detail on the windowpane test and the baking soda bath. Time: about 2 hours 20 minutes before baking (10 mix and knead, 60 rise, 10 divide, 10 shape, 40 proof, 10 bath), then 18-22 minutes in the oven.',
      '',
      '1. Make the dough exactly as in Soft pretzels (classic), steps 1-4, and rise it about 1 hour until doubled.',
      '2. Divide into 8 pieces of about 105-110 g (or 6 of about 145 g) and weigh them.',
      '3. Shape tight balls: flatten each piece, fold the edges into the centre, then roll under a cupped hand on an unfloured counter until the surface is smooth and taut. Place seam side down on a parchment-lined tray, 5 cm / 2 in apart.',
      '4. Proof, covered, 30-45 minutes until puffy (a poked dent springs back slowly). Heat the oven to 220°C / 425°F with a rack in the centre.',
      '5. Bath: bring 2.5 L / 10 cups of water to a simmer and slowly add the ⅔ cup (about 160 g) baking soda (it foams). Lower each bun in for 30 seconds per side, lift out with a slotted spatula, and drain on the parchment.',
      '6. Egg wash (1 egg beaten with 1 tbsp water), then score an X or a single slash about 1 cm deep with a sharp knife or razor blade, then top with pretzel salt.',
      '7. Bake at 220°C / 425°F for 18-22 minutes, rotating the tray halfway, until deep brown. The internal temperature should be about 88-93°C / 190-200°F.',
      '8. Cool on a rack before slicing (at least 20 minutes), or the crumb stays gummy.',
      '',
      'Notes: top with sesame seeds or everything seasoning instead of salt if you plan to make burgers or sandwiches. These make excellent burger or sandwich buns: toast the cut sides in butter. Best the same day; keep up to 2 days in a paper bag, or freeze sliced up to 2 months. For a stronger crust flavour and lye safety information, see the notes in Soft pretzels (classic).',
    ].join('\n'),
  },

  {
    title: 'Pretzel bites',
    servings: 6, keepsForDays: 2,
    prepMinutes: 100, cookMinutes: 12,
    tags: 'baking,pretzel,snack,bites,party,yeast,make-ahead',
    ingredients: [
      ing('bread flour (500 g)', 4, 'cups'),
      ing('warm water, 40-43°C / 105-110°F (300-320 g)', '1¼', 'cups'),
      ing('instant or active dry yeast (7 g)', '2¼', 'tsp'),
      ing('brown sugar or barley malt syrup (20 g)', 1.5, 'tbsp'),
      ing('fine salt (10 g)', '1½', 'tsp'),
      ing('unsalted butter, softened (30 g)', 2, 'tbsp'),
      ing('neutral oil, for the bowl', 1, 'tbsp'),
      ing('water, for the bath (2.5 L)', 10, 'cups'),
      ing('baking soda, for the bath (about 160 g)', '⅔', 'cup'),
      ing('egg, for the wash', 1, 'egg'),
      ing('water, for the wash', 1, 'tbsp'),
      ing('coarse pretzel salt, to top', 2, 'tbsp'),
      ing('cheese sauce or mustard, for dipping', '1½', 'cups'),
    ],
    instructions: [
      'Makes about 60 bites (6 servings of about 10). Same dough as Soft pretzels (classic); follow its DOUGH steps 1-4 (mix, knead, rise about 1 hour). Time: about 1 hour 40 minutes before baking (10 mix and knead, 60 rise, 20 shape, 10 bath), then 10-12 minutes in the oven. For a half batch, halve every ingredient.',
      '',
      '1. Make the dough as in Soft pretzels (classic), steps 1-4, and let it double. Heat the oven to 220°C / 425°F and line trays with parchment.',
      '2. Divide the dough into 8 pieces and roll each into a rope about 2.5 cm / 1 in thick. Cut each rope into 2.5 cm / 1 in pieces.',
      '3. Bath: bring 2.5 L / 10 cups of water to a simmer and slowly add the ⅔ cup (about 160 g) baking soda (it foams). Drop the bites in in batches and cook 15-20 seconds, then lift out with a slotted spoon and drain on the trays, spaced apart.',
      '4. Egg wash (1 egg beaten with 1 tbsp water) and sprinkle with pretzel salt.',
      '5. Bake at 220°C / 425°F for 10-12 minutes, until deep golden brown.',
      '',
      'Serving: warm, with cheese sauce or mustard for dipping. Best the same day; reheat at 175°C / 350°F for 4-5 minutes. Store unsalted if keeping. For a stronger crust flavour and lye safety information, see the notes in Soft pretzels (classic).',
    ].join('\n'),
  },
  {
    title: 'BBQ pulled pork pretzel pizza',
    servings: 4, keepsForDays: 2,
    prepMinutes: 85, cookMinutes: 18,
    tags: 'baking,pizza,pretzel,bbq,pulled-pork,dinner,yeast',
    ingredients: [
      // Pantry & Baking
      ing('Pantry: warm water, 110-115°F (about 355 g), for the dough', '1½', 'cups'),
      ing('Pantry: white sugar (about 12 g)', 1, 'tbsp'),
      ing('Pantry: active dry yeast (one 2¼ tsp packet, about 7 g)', '2¼', 'tsp'),
      ing('Pantry: all-purpose flour (about 470 g), plus up to ¼ cup (about 30 g) more if sticky', '3¾', 'cups'),
      ing('Pantry: table salt', 1, 'tsp'),
      ing('Pantry: oil, for the bowl', 1, 'tbsp'),
      ing('Pantry: baking soda for the wash (about 14-28 g)', '1-2', 'tbsp'),
      ing('Pantry: hot water for the wash', '½', 'cup'),
      ing('Pantry: coarse pretzel salt', 1, 'tbsp'),
      ing('Pantry: BBQ sauce (about 125-250 g)', '½-1', 'cup'),
      // Dairy & Meat
      ing('Dairy & Meat: melted butter, to finish', 1, 'tbsp'),
      ing('Dairy & Meat: shredded cheese, a blend of mozzarella, sharp cheddar and Monterey Jack (about 225 g)', 2, 'cups'),
      ing('Dairy & Meat: pre-cooked pulled pork (about 150-225 g)', '1-1½', 'cups'),
      // Produce (optional garnishes)
      ing('Produce (optional): red onion, thinly sliced', 1, 'small'),
      ing('Produce (optional): fresh jalapeños, sliced', 1, 'to taste'),
      ing('Produce (optional): corn (fresh, canned or frozen)', '½', 'cup'),
      ing('Produce (optional): cilantro or scallions, to garnish', 1, 'handful'),
    ],
    instructions: [
      'Makes one 12-14 in pizza (4 servings). A pretzel-crust pizza: the edge is brushed with a baking soda wash instead of boiled. Time: about 1 hour 25 minutes before baking (5 yeast, 10 mix and knead, 45-60 rise, 5 shape, 5 edge wash), then 12-18 minutes in the oven.',
      '',
      '1. Activate the yeast: in a stand mixer bowl, mix the warm water (110-115°F), sugar and yeast and let it stand about 5 minutes until frothy.',
      '2. Mix and knead: add the flour and salt. With the dough hook, mix on low until shaggy, then on medium for 5-7 minutes until smooth and elastic. If it is overly sticky, add up to ¼ cup more flour gradually.',
      '3. First rise: shape a tight ball and put it in an oiled bowl, turning it to coat. Cover and rise somewhere warm for 45-60 minutes, until doubled.',
      '4. Preheat the oven to 425°F (220°C), or up to 500°F (260°C) with a pizza stone. Do this early.',
      '5. Make the wash: whisk the 1-2 tbsp baking soda into ½ cup hot water until dissolved. Brushed on, this alkaline wash gives the dark, chewy pretzel crust without boiling.',
      '6. Shape: punch down the dough and stretch it by hand into a 12-14 in circle on parchment or an oiled pizza pan.',
      '7. Pretzel edge: brush the wash generously on the outer 1 in of the edge, rest 2-3 minutes, then brush again. Sprinkle the damp edge with coarse pretzel salt.',
      '8. Top: spread the BBQ sauce over the centre, then add the cheese, the pulled pork and any optional toppings (red onion, jalapeños, corn).',
      '9. Bake 12-18 minutes, rotating halfway, until the cheese bubbles and the crust is deep dark golden brown.',
      '10. Butter finish: straight out of the oven, lightly brush the crust with the melted butter, taking care not to knock off the salt.',
      '11. Garnish with cilantro or scallions, slice and serve.',
      '',
      'Notes: wear gloves or use a silicone brush for the wash, keep it off the cheese area, and do not let it pool (it is alkaline and can irritate skin). This dough is stickier (higher hydration, about 75%) than the Soft pretzels (classic) master dough, on purpose: it stretches into a pizza base. Leftover dough: shape it into pretzels with the technique in Soft pretzels (classic); see also Pretzel buns and Pretzel bites. Best the same day; reheat slices at 175°C / 350°F for 8-10 minutes.',
    ].join('\n'),
  },

  {
    title: 'Chinese sugar donuts (buffet style)',
    servings: 8, keepsForDays: 1,
    prepMinutes: 10, cookMinutes: 15,
    tags: 'chinese,buffet,donut,doughnut,dessert,sweet,fried',
    ingredients: [
      ing('refrigerated biscuit dough (8 large biscuits)', 1, 'can (about 16 oz)'),
      ing('neutral oil (canola, peanut or vegetable), for frying', 'enough for 2 in deep', ''),
      ing('granulated sugar', '¾', 'cup'),
      ing('salt', 1, 'pinch'),
    ],
    instructions: [
      '1. Mix the sugar and salt in a wide bowl. Set a wire rack or paper towels on a tray.',
      '2. Pour the oil 2 in deep into a heavy pot, filling it no more than halfway. Heat to 350°F (175°C) and check with a thermometer.',
      '3. Open the biscuits and leave them whole, or halve them for smaller donuts. Pat off any moisture; do not flatten them.',
      '4. Lower in 2-3 at a time. Fry about 1½-2 minutes per side until deep golden, turning once. Let the oil return to 350°F between batches.',
      '5. Cut one open to check that there is no raw dough in the middle. If there is, lower the heat to 335-340°F (168-171°C) and fry a little longer.',
      '6. Drain for 20-30 seconds, then roll in the sugar while still hot so that it sticks.',
      '7. Eat warm. To re-crisp, use an air fryer or oven at 325°F (165°C) for 3-4 minutes, then roll in fresh sugar.',
      '',
      'Notes: never leave hot oil unattended, keep water away from it, and if it smokes turn off the heat. Let the donuts cool a little before biting. Not test-cooked yet: times vary with biscuit size. Best the same day.',
    ].join('\n'),
  },
];

// ── Seed function ─────────────────────────────────────────────────────────────

// The columns a seed entry owns. Most entries join their own steps; the baking
// ones keep theirs as an array so combined() can splice them together, so
// normalise here rather than making every recipe remember which shape it is.
function seedFields(r) {
  return {
    servings: r.servings,
    ingredients: JSON.stringify(r.ingredients),
    instructions: Array.isArray(r.instructions) ? r.instructions.join('\n') : r.instructions,
    keepsForDays: r.keepsForDays,
    prepMinutes: r.prepMinutes ?? null,
    cookMinutes: r.cookMinutes ?? null,
    tags: r.tags,
  };
}

// A seeded row that nobody has edited follows the book, so a corrected recipe
// reaches the live app instead of only new installs. A row someone has edited
// (updatedAt moved past createdAt) is theirs now and is never overwritten.
// `silent` keeps updatedAt where it is, so the row still counts as unedited the
// next time the book changes.
async function refreshUntouched(row, r) {
  if (row.source !== 'seed') return false;
  if (!row.createdAt || !row.updatedAt || +row.updatedAt !== +row.createdAt) return false;
  const want = seedFields(r);
  const changed = Object.keys(want).filter((k) => String(row[k] ?? '') !== String(want[k] ?? ''));
  if (!changed.length) return false;
  await row.update(want, { silent: true });
  return true;
}

async function seedDefaultRecipes(Recipe) {
  // The recipe book is the public storefront's starting content, so seeded rows
  // are owned by the admin and PUBLIC by default — unlike a user-saved recipe,
  // which is private until its owner decides otherwise. Both are overridable in
  // the app afterwards (an owner can hide any recipe from public).
  const owner = (process.env.SERVICE_DEFAULT_OWNER || process.env.ADMIN_USERNAME || '').trim() || null;
  let added = 0;
  let refreshed = 0;
  for (const r of RECIPES) {
    // Only a seeded row or the house's own row counts as "already there": another
    // user's recipe that happens to share the title must not keep this one out.
    // One bad entry must not keep the rest out either.
    try {
      const there = await Recipe.findOne({
        where: { title: r.title, [Op.or]: [{ source: 'seed' }, { owner }, { owner: null }] },
      });
      if (there) {
        if (await refreshUntouched(there, r)) refreshed++;
        continue;
      }
      await Recipe.create({ title: r.title, ...seedFields(r), source: 'seed', owner, visibility: 'public' });
      added++;
    } catch (err) {
      console.error(`[kitchen] seed recipe "${r.title}" failed:`, err.name);
    }
  }
  if (added > 0) console.log(`[kitchen] seeded ${added} new recipes`);
  if (refreshed > 0) console.log(`[kitchen] refreshed ${refreshed} unedited seed recipes`);
  if (!added && !refreshed) console.log(`[kitchen] recipes already seeded — no changes`);
}

module.exports = { seedDefaultRecipes, RECIPES };
