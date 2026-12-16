'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const rails = read('ui/kinojo-pc-banners.css');
const frame = read('ui/kinojo-public-shell.css');
const player = read('ui/kinojo-pc-banners.js');

assert.match(frame, /grid-template-columns: \[content\] minmax\(0, var\(--kinojo-content-width\)\)/);
assert.match(rails, /\.kinojo-pc-banner-slot\s*\{\s*display: none;/);
assert.match(rails, /@media \(min-width: 1600px\)[\s\S]*\[data-kinojo-pc-banner-state="rendered"\][\s\S]*position: sticky;/);
assert.match(rails, /minmax\(0, 1fr\) \[content\] minmax\(0, var\(--kinojo-content-width\)\) minmax\(0, 1fr\)/);
assert.doesNotMatch(rails, /position: fixed|border-radius|box-shadow/);
assert.match(player, /if \(!viewport.matches \|\| !pageCode/);
assert.match(player, /viewport\.addEventListener\('change', refresh\)/);
assert.match(player, /players\.get\(slot\)\.controller\?\.stop\(\)/);
assert.match(read('ui/kinojo-common-ui.js'), /if\(!info.mobile&&\['home','hall','ranking','legion-roster','legion-tree','sanctuary'\]/);

for (const route of ['index.html', 'home.html', 'hof/index.html', 'ranking/index.html', 'legion-roster/index.html', 'legion-tree/index.html', 'sanctuary/index.html']) {
  const html = read(route);
  assert.match(html, /kinojo-pc-banners\.css\?/);
  assert.match(html, /kinojo-pc-banners\.js\?/);
  assert.doesNotMatch(html, /data-kinojo-pc-banner/, route + ' must not create its own rails');
}
for (const route of ['m/index.html', 'm/hof/index.html', 'm/ranking/index.html', 'm/legion-roster/index.html', 'm/legion-tree/index.html', 'm/sanctuary/index.html']) {
  assert.doesNotMatch(read(route), /kinojo-pc-banners\.(?:css|js)|data-kinojo-pc-banner/);
}
assert.doesNotMatch(read('hof/js/hall-render.js'), /data-kinojo-pc-banner/);
console.log('KINOJO shared sticky rail contract: PASS');
