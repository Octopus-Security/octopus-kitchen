'use strict';

/**
 * lib/suite-links.js — from a Kitchen page to the page another suite app has on the same thing (DUET-JOBS job 9).
 * The domain comes from this app's AUTH_PUBLIC_URL (auth.example.net -> science.example.net). Every target is a
 * row of octopus-vault/research/links.md. These pages are open to anyone, so a target that needs a sign-in says so.
 */

const PAGE_LINKS = {
  temps: [{ app: 'science', path: '/learn/lab-density-heat', words: 'why heat takes time to reach the middle', where: 'Octopus Science' }],
  butchery: [{ app: 'health', path: '/nutrition', words: 'what is in each cut', where: 'Octopus Health' }],
};

function domainOf(base) {
  try { const parts = new URL(base).hostname.split('.'); return parts.length > 2 ? parts.slice(1).join('.') : parts.join('.'); }
  catch { return ''; }
}

function create(base) {
  const domain = domainOf(base || '');
  const forPage = key => (domain ? (PAGE_LINKS[key] || []).map(l => ({ href: `https://${l.app}.${domain}${l.path}`, words: l.words, note: `${l.where}, needs a sign-in` })) : []);
  return { domain, forPage };
}

module.exports = { create, domainOf, PAGE_LINKS };
