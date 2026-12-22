'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { verify, revision } = require('./helpers/admin-cache');
const current = verify();
const page = 'admin/index.html';
const source = fs.readFileSync(path.resolve(__dirname, '..', page), 'utf8');
const replace = value => source.replace('admin.js?cache=' + current, 'admin.js?' + value);
const fixture = (desktop, mobile = desktop) => verify(file => {
  if (file.endsWith('.js')) return fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
  return (file === page ? desktop : mobile).replace('./js/admin.js?', '/admin/js/admin.js?');
});
assert.equal(fixture(replace('cache=209912312359')), '209912312359');
assert.throws(() => fixture(source, replace('cache=209912312359')), /differ/);
assert.throws(() => fixture(replace('cache=202612202301')), /Stale/);
assert.throws(() => fixture(replace('other=1')), /one cache key/);
assert.throws(() => fixture(replace('cache=123')), /invalid cache/);
assert.throws(() => fixture(replace('cache=202612211931&amp;cache=1')), /one cache key/);
assert.throws(() => fixture(source + source), /one admin loader/);
const base = process.env.ADMIN_COMPARE_SHA;
if (base && !/^0+$/.test(base)) {
  assert.match(base, /^[0-9a-f]{40}$/);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
  const ancestor = git('merge-base', base, 'HEAD').trim();
  const previous = revision(git('show', ancestor + ':' + page), page);
  assert.ok(current >= previous, 'Admin cache revision decreased');
  if (git('diff', '--name-only', ancestor, 'HEAD', '--', 'admin/js/*.js').trim()) {
    assert.ok(current > previous, 'Bump the PC and mobile admin cache when changing admin scripts');
  }
}
console.log('PASS admin cache', current);
