'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const render = read('hof/js/hall-render.js');
const css = read('hof/css/hall.css');

assert.match(render, /<table class="hof-ranking-table/);
assert.match(render, /<th scope="row" class="hof-rank"/);
assert.match(render, /title:'PvE TOP3',metric:'pve'.*limit:3/);
assert.match(render, /title:'PvP TOP3',metric:'pvp'.*limit:3/);
assert.match(render, /metric:'allForOne',family:'power'/);
assert.match(render, /metric:'oneForAll',family:'alts'/);
assert.match(render, /family:\x27power\x27,limit:3/);
assert.match(render, /family:'alts',limit:3/);
assert.match(render, /data-hof-family-ranking/);
assert.match(css, /\.hof-avatar\s*\{[^}]*width:\s*40px;[^}]*height:\s*40px;/);
assert.match(css, /\.hof-ranking-table \.hof-score\s*\{[^}]*text-align:\s*end;/);
assert.match(css, /\.hof-top-table tbody \.v3-row > :is\(th,td\).*height: 56px/);
assert.doesNotMatch(css, /hof-v2-(?:board|top3-item|god-score)/);
assert.doesNotMatch(read('ui/kinojo-data-layout.css'), /data-kinojo-layout="hall"/);

for (const entry of ['hof/index.html', 'm/hof/index.html']) {
  const html = read(entry);
  assert.match(html, /hall\.css\?[^"]+tables=2026121201/);
  assert.match(html, /hall-render\.js\?[^"]+tables=2026121201/);
  assert.doesNotMatch(html, /kinojo-(?:card-guards|data-layout)\.css|<section class="banner">/);
}
console.log('PASS: HOF uses compact leaderboard tables and no legacy card stylesheet.');
