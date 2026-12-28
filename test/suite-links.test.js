'use strict';
const test = require('node:test');
const assert = require('node:assert');
const SL = require('../lib/suite-links');

test('links take the domain from AUTH_PUBLIC_URL and say a sign-in is needed', () => {
  const l = SL.create('https://auth.example.net').forPage('temps')[0];
  assert.strictEqual(l.href, 'https://science.example.net/learn/lab-density-heat');
  assert.match(l.note, /needs a sign-in/);
  assert.deepStrictEqual(SL.create('').forPage('temps'), []);
});

test('every suite link is a known app and a path that starts with /', () => {
  for (const links of Object.values(SL.PAGE_LINKS)) for (const l of links) {
    assert.ok(['science', 'health', 'school', 'math'].includes(l.app));
    assert.match(l.path, /^\/[a-z0-9/_-]*$/);
    assert.ok(!/https?:/.test(l.words));
  }
});
