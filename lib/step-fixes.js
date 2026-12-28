'use strict';
// The one-off tidy of recipes saved before "STEP 1" lines were cleaned, and the
// record that lets each one be put back. Additive: two new tables; the old text
// is copied into recipe_step_fixes in the same transaction that changes it.

const crypto = require('node:crypto');
const { DataTypes } = require('sequelize');
const { tidyInstructions, sameMethod, methodBlocks } = require('./recipe-steps');
const { cookPlan, stepTitle, splitActions } = require('./cook-plan');

const NAME = 'tidy-recipe-steps-v1';

function defineStepFixModels(sequelize) {
  const RecipeStepFix = sequelize.define('RecipeStepFix', {
    recipeId: { type: DataTypes.INTEGER, allowNull: false },
    owner: { type: DataTypes.STRING, allowNull: true }, // the recipe's owner, for export/delete
    before: { type: DataTypes.TEXT, allowNull: false },
    after: { type: DataTypes.TEXT, allowNull: false },
    restoredAt: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: 'recipe_step_fixes', additiveOnly: true, indexes: [{ name: 'idx_step_fixes_recipe', unique: true, fields: ['recipeId'] }] });

  const DataMigration = sequelize.define('DataMigration', {
    name: { type: DataTypes.STRING, primaryKey: true },
  }, { tableName: 'data_migrations', additiveOnly: true });

  return { RecipeStepFix, DataMigration };
}

/**
 * Tidy every stored recipe once. A recipe already in recipe_step_fixes (fixed,
 * or fixed and put back) is never touched again. One that fails is skipped and
 * tried again next start.
 */
async function fixStoredSteps({ Recipe, RecipeStepFix, DataMigration, log = console.log }) {
  if (await DataMigration.findByPk(NAME)) return { ran: false, changed: 0, failed: 0 };
  const done = new Set((await RecipeStepFix.findAll({ attributes: ['recipeId'] })).map((f) => f.recipeId));
  const rows = await Recipe.findAll({ attributes: ['id', 'owner', 'instructions'], raw: true });
  let changed = 0;
  let failed = 0;
  for (const row of rows) {
    if (done.has(row.id)) continue;
    try {
      const before = row.instructions;
      if (typeof before !== 'string' || !before) continue;
      const after = tidyInstructions(before);
      if (!after || sameMethod(before, after)) continue;
      await Recipe.sequelize.transaction(async (transaction) => {
        await RecipeStepFix.create({ recipeId: row.id, owner: row.owner, before, after }, { transaction });
        // silent: updatedAt stays, so an unedited starter recipe still counts as unedited.
        await Recipe.update({ instructions: after }, { where: { id: row.id }, silent: true, hooks: false, transaction });
      });
      changed++;
    } catch (err) {
      failed++;
      log(`[kitchen] step tidy skipped recipe ${row.id}: ${err.name || 'error'}`);
    }
  }
  if (!failed) await DataMigration.create({ name: NAME });
  log(`[kitchen] step tidy: ${changed} recipes changed, ${failed} skipped`);
  return { ran: true, changed, failed };
}

/** Put one recipe's old steps back, unless the method was edited since the tidy. */
async function restoreSteps({ Recipe, fix, recipe }) {
  if (fix.restoredAt || recipe.instructions !== fix.after) return false;
  await Recipe.sequelize.transaction(async (transaction) => {
    // hooks: false, or the old text would be tidied again on the way in. Not
    // silent: the row now counts as edited, so the starter book leaves it alone.
    await Recipe.update({ instructions: fix.before }, { where: { id: recipe.id }, hooks: false, transaction });
    await fix.update({ restoredAt: new Date() }, { transaction });
  });
  return true;
}

/** Changes whenever the method does, so cooking mode knows its saved place is stale. */
const methodSignature = (instructions) => crypto.createHash('sha1').update(String(instructions || '')).digest('hex').slice(0, 12);

/**
 * Cooking mode keeps a screen number and per-step ticks on the device. This maps
 * the numbers used before the tidy to the ones used after it:
 * { screens: [new screen for old screen i], steps: { oldStep: newStep } }.
 */
function movedSteps(before, after) {
  const lines = String(before || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const numbered = lines.filter((l) => /^\d+[.)]\s*/.test(l));
  const old = numbered.length ? numbered.map((l) => l.replace(/^\d+[.)]\s*/, '')) : lines;
  const now = [];
  cookPlan(after, []).steps.forEach((s) => s.actions.forEach((a) => now.push({ n: s.n, text: a.text })));
  const key = (t) => tidyInstructions(t).replace(/:$/, '').toLowerCase();
  const screens = [];
  const steps = {};
  let at = 0;
  old.forEach((line, i) => {
    for (const a of splitActions(stepTitle(line, i + 1).body)) {
      const want = key(a.text);
      const found = now.findIndex((s, j) => j >= at && key(s.text) === want);
      if (found >= 0) at = found;
      screens.push(Math.min(at, now.length));
      // A dropped label or heading matches nothing, and keeps no step number.
      if (found >= 0 && !(i + 1 in steps)) steps[i + 1] = now[found].n;
      if (found >= 0) at = found + 1;
    }
  });
  screens.push(now.length); // the "done" screen
  return { screens, steps };
}

module.exports = { defineStepFixModels, fixStoredSteps, restoreSteps, movedSteps, methodSignature, methodBlocks };
