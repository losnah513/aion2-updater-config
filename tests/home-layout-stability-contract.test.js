'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const home = read('home.html');
const index = read('index.html');
const shell = read('ui/kinojo-public-shell.css');
const common = read('ui/kinojo-common-ui.js');
const stagedJs = read('ui/kinojo-staged-loading.js');
const sideCss = read('ui/kinojo-pc-banners.css');
const dataCss = read('ui/kinojo-data-layout.css');

assert.equal(index, home, 'root and direct HOME must serve the same one-navigation document');
assert.equal(/location\.(?:replace|assign)|target\s*=\s*mobile/.test(index), false, 'root must not use a second document navigation');
assert.doesNotMatch(home, /kinojo-home-subbar|position:fixed;top:121px/, 'HOME must not install page-local chrome or fixed rails');
assert.match(shell, /--kinojo-shell-top:56px/, 'the shared header must reserve 56px');
assert.match(shell, /--kinojo-attached-subbar-height: 48px/, 'the shared title row must reserve 48px');
assert.match(common, /content\.append\(heading,main\)/, 'HOME title and content must share the common track');
assert.match(stagedJs, /classList\.contains\('kinojo-shell-page'\)\)return true/, 'staged loading must not move the new title filters');
assert.match(sideCss, /\[data-kinojo-pc-banner-state="rendered"\][\s\S]*?position: sticky/, 'only filled rails belong in the common page grid');

for (const file of ['index.html', 'm/index.html']) {
  const markup = read(file);
  assert.match(markup, /data-sanctuary-master-list="directory"/);
  assert.match(markup, /kinojo-data-layout\.css\?v=/);
  assert.match(markup, /class="kinojo-directory-list"/);
}
assert.match(dataCss, /\.kinojo-home-workspace \.sanctuary-row \{\s*min-height: calc\(4 \* 50px\);/);

console.log('KINOJO HOME first-paint shell and placeholder stability contract: PASS');
