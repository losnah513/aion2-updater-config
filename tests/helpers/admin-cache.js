'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const pages = ['admin/index.html', 'm/admin/index.html'];
const origin = 'https://kinojo.info';

function revision(html, page) {
  const tags = html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/gi);
  const urls = Array.from(tags, match => new URL(match[1].replace(/&amp;/g, '&'), origin + '/' + page))
    .filter(url => url.pathname.endsWith('/admin.js'));
  assert.equal(urls.length, 1, page + ': expected one admin loader');
  const [url] = urls;
  assert.equal(url.origin + url.pathname, origin + '/admin/js/admin.js', page + ': incorrect loader');
  const values = url.searchParams.getAll('cache');
  assert.equal(values.length, 1, page + ': expected one cache key');
  assert.match(values[0], /^\d{12}$/, page + ': invalid cache revision');
  return values[0];
}

function verify(read = file => fs.readFileSync(path.join(root, file), 'utf8')) {
  const [desktop, mobile] = pages.map(page => revision(read(page), page));
  assert.equal(desktop, mobile, 'PC and mobile admin cache revisions differ');
  // Minimum release with the updated alert module. Later revisions are valid.
  assert.ok(desktop >= '202612211931', 'Stale admin cache revision: ' + desktop);
  const loader = read('admin/js/admin.js');
  assert.ok(loader.includes("searchParams.get('cache')"), 'Loader must read the entry URL');
  assert.ok(loader.includes("name+'?cache='+encodeURIComponent(CACHE)"), 'Modules must inherit the entry cache');
  return desktop;
}

module.exports = { verify, revision };
