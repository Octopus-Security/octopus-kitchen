'use strict';
// Cooking mode's plan, worked out from a recipe's own text: which ingredients
// each step uses, what to get out, what to measure into which bowl beforehand,
// and the timers a step mentions. Pure, so every recipe in the book gets a cook
// mode without anyone writing one by hand. It is a reading of the text, so the
// page shows it as a checklist to tick, never as a promise.

const { methodBlocks } = require('./recipe-steps');

// Words that describe an ingredient rather than name it.
const DESCRIPTORS = new Set(('fresh dried large small medium big frozen lean full fat low sodium reduced boneless skinless '
  + 'chopped diced minced sliced shredded grated crushed whole extra virgin cold warm hot unsalted salted plain all purpose '
  + 'light dark finely roughly thinly thin thick cut into in strips pieces about optional good quality store bought homemade '
  + 'bag box can jar package pack of the a for side cooked uncooked raw ripe').split(' '));

// Last words too generic to stand alone: "sauce" in a step is not soy sauce.
const GENERIC = new Set(('sauce oil cream cheese broth stock paste powder juice seeds flakes vinegar milk sugar butter '
  + 'noodles beans rice flour syrup water mix seasoning').split(' '));

// Generic last words a step should never be read by on their own: "the sauce
// thickens", "reserve the pasta water".
const NEVER_ALONE = new Set(['sauce', 'water', 'mix', 'seasoning', 'powder', 'paste']);

const SPICE = /\b(powder|cumin|paprika|oregano|thyme|chili|chile|cayenne|coriander|turmeric|cinnamon|allspice|nutmeg|pepper flakes|italian seasoning|seasoning|spice|garam masala|curry)\b/i;


function words(s) {
  return (String(s).toLowerCase().match(/[a-z]+/g) || []).filter((w) => !DESCRIPTORS.has(w));
}

/**
 * The phrases a step would use for this ingredient. primary: its name
 * ("beef broth"); secondary: the short forms a step also uses ("broth",
 * "worcestershire"), which keyIngredients drops when they would be ambiguous.
 */
function keyParts(name) {
  const main = String(name || '').split(',')[0].replace(/\([^)]*\)/g, ' ');
  const primary = [];
  const secondary = [];
  for (const alt of main.split(/\s+(?:or|and|&)\s+|\//)) {
    const w = words(alt);
    if (!w.length) continue;
    const last = w[w.length - 1];
    if (GENERIC.has(last) && w.length > 1) {
      primary.push(w[w.length - 2] + ' ' + last);
      secondary.push(w[w.length - 2]);
      if (!NEVER_ALONE.has(last)) secondary.push(last);
    } else {
      primary.push(last);
    }
  }
  return { primary: [...new Set(primary)], secondary: [...new Set(secondary)] };
}

function keysFor(name) {
  const k = keyParts(name);
  return [...new Set(k.primary.concat(k.secondary))];
}

/**
 * Keys per ingredient. A short form is kept only when it is nobody else's name
 * and no other ingredient shares it: "beef" from "beef broth" stays with the
 * ground beef, "broth" goes to the broth.
 */
function keyIngredients(ingredients) {
  const parts = ingredients.map((i) => keyParts(i.name));
  const owners = new Map();
  const primaries = new Set();
  parts.forEach((p, idx) => {
    p.primary.forEach((k) => primaries.add(k));
    p.primary.concat(p.secondary).forEach((k) => owners.set(k, (owners.get(k) || new Set()).add(idx)));
  });
  return parts.map((p, idx) => ({
    idx,
    keys: p.primary.concat(p.secondary.filter((k) => !primaries.has(k) && owners.get(k).size === 1)),
  })).filter((k) => k.keys.length);
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// "onion" also matches "onions"; "tomatoes" also matches "tomato".
function keyRegex(key) {
  const stem = /oes$/.test(key) ? key.slice(0, -2) : key.replace(/s$/, '');
  return new RegExp('\\b' + escapeRe(stem) + '(?:e?s)?\\b', 'gi');
}

/** For one step's text: [{ idx, at }] of ingredients it mentions, in the order mentioned. */
function ingredientsInStep(text, keyed) {
  const hits = [];
  for (const { idx, keys } of keyed) {
    for (const key of keys) {
      const re = keyRegex(key);
      let m;
      while ((m = re.exec(text))) hits.push({ idx, at: m.index, end: m.index + m[0].length });
    }
  }
  // A match inside a longer match of another ingredient is that one's:
  // "beef" inside "beef broth" belongs to the broth.
  const kept = hits.filter((h) => !hits.some((o) => o.idx !== h.idx && o.at <= h.at && o.end >= h.end && (o.end - o.at) > (h.end - h.at)));
  const first = new Map();
  for (const h of kept) if (!first.has(h.idx) || h.at < first.get(h.idx)) first.set(h.idx, h.at);
  return [...first.entries()].sort((a, b) => a[1] - b[1]).map(([idx, at]) => ({ idx, at }));
}

const UNIT_SECONDS = { s: 1, sec: 1, secs: 1, second: 1, seconds: 1, min: 60, mins: 60, minute: 60, minutes: 60, hr: 3600, hrs: 3600, hour: 3600, hours: 3600 };

/** Timers a step mentions: "6-8 minutes" → check at 6, done by 8. */
function timersIn(text) {
  const out = [];
  const re = /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/gi;
  let m;
  while ((m = re.exec(text))) {
    const unit = UNIT_SECONDS[m[3].toLowerCase()];
    const lo = Math.round(Number(m[1]) * unit);
    const hi = m[2] ? Math.round(Number(m[2]) * unit) : lo;
    if (lo < 15 || hi > 24 * 3600) continue;
    // "2 minutes less than the package says" is not a timer.
    if (/^\s+(less|more|longer|shorter|before|after|ahead|early|earlier)\b/i.test(text.slice(m.index + m[0].length))) continue;
    out.push({ label: m[0], seconds: lo, maxSeconds: hi });
  }
  return out;
}

const EQUIPMENT = [
  [/dutch oven/i, 'Dutch oven'],
  [/\b(large|big|deep) (pot|stockpot)\b|\bstockpot\b/i, 'Large pot'],
  [/\bpot\b/i, 'Pot'],
  [/\bsaucepan\b/i, 'Saucepan'],
  [/\b(skillet|frying pan)\b/i, 'Large skillet'],
  [/\bwok\b/i, 'Wok'],
  [/\b(sheet pan|baking sheet|sheet tray)\b/i, 'Sheet pan'],
  [/\b(baking dish|casserole|9x13)\b/i, 'Baking dish'],
  [/\bmuffin (tin|pan)\b/i, 'Muffin tin'],
  [/\bslow cooker|crock ?pot\b/i, 'Slow cooker'],
  [/\b(instant pot|pressure cooker)\b/i, 'Pressure cooker'],
  [/\bblender\b/i, 'Blender'],
  [/\bfood processor\b/i, 'Food processor'],
  [/\b(stand mixer|hand mixer|mixer)\b/i, 'Mixer'],
  [/\bdrain\b|\bcolander\b/i, 'Colander'],
  [/\bwhisk\b/i, 'Whisk'],
  [/\b(mixing bowl|large bowl|bowl)\b/i, 'Mixing bowl'],
  [/\bgrat(e|ed|er)\b/i, 'Grater'],
  [/\b(lined|parchment)\b/i, 'Parchment or foil'],
  [/\d+\s*°F\s*\(|internal|\bthermometer\b/i, 'Instant-read thermometer'],
  [/\brice cooker\b/i, 'Rice cooker'],
];

const CUTS = /\b(dic(e|ed)|minc(e|ed)|chop(ped)?|slic(e|ed)|cub(e|ed)|julienne|cut)\b/i;

function equipmentFor(stepTexts, ingredientNames) {
  const all = stepTexts.join('\n');
  const found = [];
  for (const [re, label] of EQUIPMENT) {
    if (!re.test(all)) continue;
    if (label === 'Pot' && found.includes('Large pot')) continue;
    found.push(label);
  }
  if (ingredientNames.some((n) => CUTS.test(n)) || CUTS.test(all)) found.unshift('Cutting board and knife');
  found.push('Measuring cups and spoons');
  return found;
}

// What the name says was done to it, as something to do now: "diced" → "dice".
const VERBS = { diced: 'dice', minced: 'mince', grated: 'grate', sliced: 'slice', chopped: 'chop', cubed: 'cube',
  drained: 'drain', rinsed: 'rinse', melted: 'melt', softened: 'soften', beaten: 'beat', shredded: 'shred',
  peeled: 'peel', crushed: 'crush', halved: 'halve', quartered: 'quarter', trimmed: 'trim', zested: 'zest',
  juiced: 'juice', thawed: 'thaw', smashed: 'smash', torn: 'tear', cut: 'cut', separated: 'separate',
  packed: 'pack', sifted: 'sift', toasted: 'toast', cooled: 'cool', warmed: 'warm' };

/** "yellow onion, diced" → "dice"; "black beans, drained and rinsed" → "drain and rinse". */
function prepAction(name) {
  const after = String(name || '').split(',').slice(1).join(',').replace(/\([^)]*\)/g, '').trim().toLowerCase();
  // A list ("salsa, sour cream, shredded cheese") is toppings, not a prep note.
  if (!after || after.includes(',') || !after.split(/\s+/).some((w) => VERBS[w])) return '';
  return after.split(/\s+/).map((w) => VERBS[w] || w).join(' ');
}

/** "Brown the beef: in a large..." → { title: "Brown the beef", body: "In a large..." }. */
function stepTitle(text, n) {
  const m = /^([^:.]{3,40}):\s+(\S[\s\S]*)$/.exec(text);
  if (!m) return { title: 'Step ' + n, body: text };
  return { title: m[1].trim(), body: m[2].charAt(0).toUpperCase() + m[2].slice(1) };
}

// A side note, not a thing to do: "(The estimate runs high.)", "If using
// sirloin instead, ...", "Note: ...".
const ASIDE = /^(\(|if using|if you|note:|tip:|optional:|or\b)/i;
// A warning about the action before it: shown loud, never as its own screen.
const WARNING = /^(do not|don't|never|careful|be careful|watch out|caution)\b/i;

/**
 * A step's sentences, one action each: "Brown the beef. Drain the fat." →
 * [{ text: 'Brown the beef.' }, { text: 'Drain the fat.' }]. Asides ride
 * along under the action before them, as notes.
 */
function splitActions(body) {
  const sentences = String(body || '').split(/(?<=[.!?]|[.!?]\))\s+(?=[A-Z(])/).map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const sentence of sentences) {
    const warn = WARNING.test(sentence);
    if ((warn || ASIDE.test(sentence)) && out.length) out[out.length - 1].notes.push({ text: sentence, warn });
    else out.push({ text: sentence, notes: [] });
  }
  return out.length ? out : [{ text: String(body || ''), notes: [] }];
}

function splitInstructions(instructions) {
  const steps = [];
  const before = [];
  const after = [];
  for (const b of methodBlocks(instructions)) {
    if (b.type === 'step') steps.push(b.text);
    else if (b.type === 'note') (steps.length ? after : before).push(b.text);
  }
  return { steps, before, after };
}

/** The heading each step sits under, or ''. */
function stepSections(instructions) {
  let section = '';
  const out = [];
  for (const b of methodBlocks(instructions)) {
    if (b.type === 'heading') section = b.text;
    else if (b.type === 'step') out.push(section);
  }
  return out;
}

/**
 * ingredients: [{ name, quantity, unit }] (normalized). Returns
 * { steps, notesBefore, notesAfter, prep, unplaced, equipment, preheat }.
 */
function cookPlan(instructions, ingredients) {
  const { steps: texts, before, after } = splitInstructions(instructions);
  const sections = stepSections(instructions);
  const keyed = keyIngredients(ingredients);
  const firstStep = new Map();
  const steps = texts.map((text, s) => {
    const uses = ingredientsInStep(text, keyed).map((h) => h.idx);
    for (const idx of uses) if (!firstStep.has(idx)) firstStep.set(idx, s);
    const head = stepTitle(text, s + 1);
    return { n: s + 1, section: sections[s], title: head.title, text: head.body, uses, timers: timersIn(text) };
  });

  // Spices a step only calls "the spices" or "the seasoning" go to that step.
  const spiceStep = steps.findIndex((st) => /\b(spices?|seasonings?|spice mix)\b/i.test(st.text));
  if (spiceStep >= 0) {
    ingredients.forEach((i, idx) => {
      if (firstStep.has(idx) || !SPICE.test(i.name)) return;
      firstStep.set(idx, spiceStep);
      steps[spiceStep].uses.push(idx);
    });
  }

  // One action per screen: each step split into its sentences, asides kept
  // small under the action before them.
  steps.forEach((st) => {
    st.actions = splitActions(st.text).map((a, k) => ({
      text: a.text,
      notes: a.notes,
      // "Cook the pasta: boil in salted water" — the first action's subject is in the title.
      uses: ingredientsInStep((k === 0 && st.title !== 'Step ' + st.n ? st.title + ': ' : '') + a.text, keyed).map((h) => h.idx),
      timers: timersIn(a.text),
    }));
  });

  // Prep: each ingredient measured out for the step that first uses it, in
  // the order that step uses them. Bowls are lettered so the step can say so.
  const prep = [];
  let letter = 0;
  steps.forEach((st, s) => {
    const items = st.uses.filter((idx) => firstStep.get(idx) === s)
      .map((idx) => ({ idx, action: prepAction(ingredients[idx].name) }));
    if (items.length) prep.push({ step: st.n, title: st.title, bowl: String.fromCharCode(65 + (letter++ % 26)), items });
  });
  const unplaced = ingredients.map((_, idx) => idx).filter((idx) => !firstStep.has(idx));

  const preheatMatch = /(?:pre)?heat (?:the )?oven to (\d{3})\s*°?\s*F/i.exec(texts.join('\n'));
  return {
    steps,
    notesBefore: before,
    notesAfter: after,
    prep,
    unplaced,
    equipment: equipmentFor(texts, ingredients.map((i) => i.name)),
    preheat: preheatMatch ? Number(preheatMatch[1]) : null,
  };
}

module.exports = { cookPlan, keysFor, keyIngredients, ingredientsInStep, timersIn, prepAction, stepTitle, splitInstructions, splitActions };
