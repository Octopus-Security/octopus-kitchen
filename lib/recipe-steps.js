'use strict';
// How a recipe's method is tidied and read. Pure: no database.
//
// Stored form (recipes.instructions): one line each. A heading is its own line
// ("DOUGH", "FOR THE SAUCE", "Make the sauce:"). When a method mixes steps with
// notes, the steps keep their "1." and the unnumbered lines are notes;
// otherwise every line that is not a heading is a step.
//
// "STEP 1" is never a step: the app does the numbering.

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const N = `(\\d{1,3}|(?:${WORDS.join('|')})(?![a-z]))`;
const STEP = `step\\s*#?\\s*${N}(?:\\s*(?:of|/)\\s*${N})?`;

// A whole line that is only a label. A bare number without "." or ")" is not one.
const LABEL_ONLY = new RegExp(`^(?:${STEP}\\s*[.:)\\-–—]*|\\d{1,3}\\s*[.)]|(?:directions|instructions|method)\\s*:?)$`, 'i');
// "Step 1: text", "Step 1 - text", "**Step 1** text".
const STEP_PREFIX = new RegExp(`^(?:#+\\s*)?(?:\\*\\*|__)?\\s*${STEP}(?:\\s*[.:)](?=\\s|\\*|_|[A-Za-z])|\\s*[-–—](?=\\s)|(?=\\*\\*|__))\\s*(?:\\*\\*|__)?\\s*(?=\\S)`, 'i');
// "1. text", "1) text". Never "1.5 cups".
const NUMBER_PREFIX = /^(?:\*\*)?(\d{1,3})[.)](?:\*\*)?(?:\s+|(?=[A-Za-z]))(?=\S)/;

const unwrap = (line) => line.replace(/^(?:#+\s*|\*\*|__|\*|_)+/, '').replace(/(?:\*\*|__|\*|_)+$/, '').trim();
const isLabelOnly = (line) => LABEL_ONLY.test(unwrap(line));
const isNumbered = (line) => NUMBER_PREFIX.test(line);
const toNumber = (s) => (/^\d+$/.test(s) ? Number(s) : WORDS.indexOf(s.toLowerCase()) + 1);

/** A section heading: ALL CAPS, "For the …", or a short line ending in ":". */
function isHeading(line) {
  const t = unwrap(String(line).trim());
  if (!t || t.length > 80 || isNumbered(t)) return false;
  if (/:$/.test(t)) return t.length <= 61 && t.split(/\s+/).length <= 9 && !/[.!?]/.test(t);
  if (/[.!?]$/.test(t)) return false;
  if (/^for the\s+\S/i.test(t)) return t.length <= 64;
  const bare = t.replace(/\([^)]*\)/g, '');
  return (bare.match(/[A-Z]/g) || []).length >= 3 && !/[a-z]/.test(bare);
}

/** Short and unpunctuated, so it names what follows rather than saying what to do. */
const titleLike = (t) => t.length <= 60 && t.split(/\s+/).length <= 8 && !/[.!?,;:]$/.test(t) && !/[.!?]\s/.test(t);

/** One line with its labels taken off. number: from "1." ; step: from "Step 1:". */
function unlabel(line) {
  let text = line;
  let number = null;
  let step = null;
  for (;;) {
    if (isLabelOnly(text)) return { drop: true };
    let m = NUMBER_PREFIX.exec(text);
    if (m) { if (number === null) number = Number(m[1]); text = text.slice(m[0].length).trim(); continue; }
    m = STEP_PREFIX.exec(text);
    if (m) {
      if (step === null) step = toNumber(m[1]);
      text = text.slice(m[0].length).trim();
      // "**Step 1: Make the sauce**" leaves the closing marks behind.
      if ((text.match(/\*\*/g) || []).length % 2) text = text.replace(/\*\*$/, '').trim();
      continue;
    }
    return { text, number, step };
  }
}

/**
 * A list of steps in, a tidy list out: no empty lines, no lines that are only a
 * label, no leading labels. A title that followed a label becomes a heading.
 * Running it on its own output changes nothing.
 */
function tidySteps(list) {
  const lines = (Array.isArray(list) ? list : [list])
    .flatMap((l) => String(l == null ? '' : l).split(/\r\n?|\n/))
    .map((l) => l.replace(/\u0000/g, '').trim())
    .filter(Boolean);

  const items = [];
  let afterLabel = false;
  for (const line of lines) {
    const item = unlabel(line);
    if (item.drop) { afterLabel = true; continue; }
    item.afterLabel = afterLabel;
    afterLabel = false;
    items.push(item);
  }

  items.forEach((item, i) => {
    item.heading = item.number === null && isHeading(item.text);
    if (item.heading || (item.step === null && !item.afterLabel) || !titleLike(item.text)) return;
    const next = items[i + 1];
    if (!next) return;
    const plainText = next.number === null && next.step === null && !next.afterLabel
      && /[.!?)]$/.test(next.text) && next.text.length > item.text.length;
    const numberedStep = item.number === null && next.number !== null && next.step === null;
    if (plainText || numberedStep) { item.text += ':'; item.number = null; item.step = null; item.heading = true; }
  });

  // Steps mixed with notes: the numbers are what tells them apart, so keep them.
  const keepNumbers = items.some((i) => i.number !== null)
    && items.some((i) => i.number === null && i.step === null && !i.heading);

  return items.map((i) => {
    const n = i.number !== null ? i.number : i.step;
    return keepNumbers && !i.heading && n !== null ? `${n}. ${i.text}` : i.text;
  });
}

/** The same, for the newline-joined text the database holds. */
const tidyInstructions = (text) => tidySteps([text]).join('\n');

/** Would a reader see a different method? "1." numbers and blank lines do not count. */
function sameMethod(a, b) {
  const seen = (t) => String(t || '').split('\n').map((l) => l.trim()).filter(Boolean)
    .map((l) => l.replace(/^\d+\.\s+/, '')).join('\n');
  return seen(a) === seen(b);
}

/** [{ type: 'step' | 'heading' | 'note', text }] for showing a stored method. */
function methodBlocks(instructions) {
  const lines = String(instructions || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const numbered = lines.some(isNumbered);
  return lines.map((line) => {
    if (isLabelOnly(line)) return { type: 'heading', text: unwrap(line) };
    if (isNumbered(line)) return { type: 'step', text: line.replace(NUMBER_PREFIX, '') };
    if (isHeading(line)) return { type: 'heading', text: unwrap(line).replace(/:$/, '') };
    return { type: numbered ? 'note' : 'step', text: line };
  });
}

/**
 * Recipe data from elsewhere (schema.org HowToStep / HowToSection objects, or
 * plain strings) as lines.
 */
function stepLines(value) {
  if (Array.isArray(value)) return value.flatMap(stepLines);
  if (value && typeof value === 'object') {
    if (value.itemListElement) return [...(value.name ? [`${value.name}:`] : []), ...stepLines(value.itemListElement)];
    return stepLines(value.text || value.name || '');
  }
  return value == null ? [] : [String(value)];
}

module.exports = { tidySteps, tidyInstructions, sameMethod, methodBlocks, stepLines, isHeading };
