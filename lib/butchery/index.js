'use strict';

// Whole-animal butchery guides: one data file per animal (lib/butchery/<slug>.js)
// and two diagrams (views/butchery/<slug>-cuts.svg, <slug>-dressing.svg).
//
// The diagrams are inlined into the page rather than served as <img>, so their
// colours come from theme.css and the numbered markers match the legend beside
// them. Inlining means the SVG is markup in the page, so every file is checked
// here, once, at load: a diagram carrying a script, an event handler, an
// external reference or its own colours is refused and the app will not start
// with it. The files are ours, in the repo; this keeps them that way.

const fs = require('fs');
const path = require('path');

const DATA = __dirname;
const VIEWS = path.join(__dirname, '..', '..', 'views', 'butchery');
const UNSAFE = /<script|<style|<image|<foreignObject|<iframe|<use\b|\bon[a-z]+\s*=|\bhref\s*=|\bstyle\s*=|\bfill\s*=|\bstroke\s*=|javascript:|<!ENTITY|<!DOCTYPE/i;

function readSvg(views, slug, kind) {
  const file = path.join(views, `${slug}-${kind}.svg`);
  const svg = fs.readFileSync(file, 'utf8').replace(/^\s*<\?xml[^>]*>\s*/, '').trim();
  if (!/^<svg\b[^>]*\bclass="bd"/.test(svg)) throw new Error(`${slug}-${kind}.svg: root must be <svg class="bd">`);
  if (UNSAFE.test(svg)) throw new Error(`${slug}-${kind}.svg: scripts, links, images or inline colours are not allowed`);
  return svg;
}

function load(dataDir = DATA, views = VIEWS) {
  const guides = fs.readdirSync(dataDir)
    .filter((f) => f.endsWith('.js') && f !== 'index.js')
    .map((f) => {
      const g = require(path.join(dataDir, f));
      if (g.slug !== path.basename(f, '.js')) throw new Error(`${f}: slug must match the file name`);
      return { ...g, cutsSvg: readSvg(views, g.slug, 'cuts'), dressingSvg: readSvg(views, g.slug, 'dressing') };
    });
  return guides.sort((a, b) => (a.order || 99) - (b.order || 99) || a.name.localeCompare(b.name));
}

const GUIDES = load();
const bySlug = new Map(GUIDES.map((g) => [g.slug, g]));

// Shared across every animal: the things that hold no matter the species.
const BASICS = [
  'Keep it cold. Get the carcass below 40°F (4°C) as fast as the animal allows; bacteria double every 20 minutes between 40°F and 140°F.',
  'Keep it clean. Gloves on, knives sharp, and cut from the inside out (blade edge up) so you never slice into the gut.',
  'If you nick the stomach or intestines, trim the soiled meat away, rinse with cold water, dry it, and keep going. Do not just wipe it.',
  'Do not eat an animal that acted sick before it died, or organs with spots, cysts, abscesses or an off smell. When in doubt, throw it out.',
  'Check your local rules. Hunting tags, home-slaughter rules and what you may sell differ by state and country.',
];

module.exports = { GUIDES, BASICS, guide: (slug) => bySlug.get(slug) || null, load };
