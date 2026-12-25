const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const forbidden = /sanctuary|성역|san-v3|#kTeams|#kSchedule|#phoneHero/i;
const read = path => fs.readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const sw = read('app/sw.js');
const files = JSON.parse(sw.match(/FILES=(.*?),ROUTES=/)[1]);
assert.doesNotMatch(sw, forbidden);
for (const [url, digest] of Object.entries(files)) {
  const path = url.slice(1) + (url.endsWith('/') ? 'index.html' : '');
  const data = /\.(html|webmanifest)$/.test(path) ? read(path) : fs.readFileSync(path);
  assert.equal(hash(data), digest, path);
  if (path.endsWith('.html')) assert.doesNotMatch(data, forbidden, path);
}
for (const name of fs.readdirSync('app').filter(n => n.endsWith('.json'))) {
  const data = fs.readFileSync('app/' + name);
  if (['character-panel.json', 'rings125.json'].includes(name)) assert(sw.includes(hash(data)));
  for (const [path, [type, encoded]] of Object.entries(JSON.parse(data))) {
    assert.doesNotMatch(path, forbidden);
    if (/image|font/.test(type)) continue;
    const text = Buffer.from(encoded, 'base64').toString();
    assert.doesNotMatch(text, forbidden, path);
  }
}
console.log('App-only asset and cache checks passed');
