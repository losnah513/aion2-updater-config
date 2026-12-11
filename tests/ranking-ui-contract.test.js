'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

for (const file of ['ranking/index.html','m/ranking/index.html']) {
  const html = read(file);
  assert.match(html, /class="ranking-toolbar"/);
  assert.match(html, /data-mobile-mode="PVE"[^>]+aria-pressed="true"/);
  assert.match(html, /data-mobile-mode="PVP"[^>]+aria-pressed="false"/);
  assert.match(html, /data-my-rank="PVE"/);
  assert.match(html, /ranking\.css\?cache=2026121102/);
  assert.doesNotMatch(html, /(?:ranking-card|ranking-responsive|kinojo-card-guards)\.css/);
}
const css = read('ranking/css/ranking.css');
assert.match(css, /100dvh[^;]+--kinojo-bgm-bar-height/);
assert.match(css, /\.ranking-scroll\s*\{[^}]+overflow: auto/);
assert.match(css, /\.ranking-table thead th\s*\{[^}]+position: sticky/);
assert.match(css, /\.ranking-row\s*>[^}]+height: 40px/);
assert.match(css, /\.ranking-class-emblem\s*\{[^}]+flex: 0 0 20px/);
assert.match(css, /\.ranking-role\s*\{[^}]+flex: 0 0 30px/);
assert.doesNotMatch(css, /ranking-card-main|box-shadow|border-radius/);
assert.doesNotMatch(read('ui/kinojo-data-layout.css'), /data-kinojo-layout="ranking"/);

const events = read('ranking/js/ranking-events.js');
assert.match(read('ranking/js/ranking-data.js'), /kinojo_web_get_legion_ranking/);
assert.match(events, /invokeEdgeFunction\('kinojo-member-profile',\{action:'characters'/);
assert.match(events, /normalizeServerId\(card\?\.dataset\?\.serverId\) === normalizeServerId\(character\?\.serverId\)/);
assert.match(events, /normalizeIdentity\(card\?\.dataset\?\.charName\) === normalizeIdentity\(character\?\.characterName\)/);
assert.match(events, /loadRanking\(\{append:true,triggerMode:mode\}\)/);
assert.match(events, /openCharacterDetail\(row\)/);
assert.match(events, /cell.colSpan = compactTable.matches \? 3 : 8/);

const rows = [{
  rank_no: 7, character_name: '테스트<&', main_character_name: '테스트본캐', is_main: false,
  server_name: '지켈', server_id: 1001, class_name: '수호성', ranking_legion_name: '깡',
  legion_name: '낮', pve_power_total: 123456, pvp_power_total: 95011, pve_item_level: 321,
  pvp_item_level: 287, rank_power_delta: -323, rank_item_level_delta: 12,
  rank_change_status: 'UP', rank_change: 2, rank_growth_label: '성장',
  rank_review_text: '오늘도 <기록> 유지'
}, {rank_no:9, character_name:'둘째', pve_power_total:456123}];
const board = {innerHTML:'', dataset:{}, setAttribute(){}, classList:{toggle(){}}};
const sandbox = {
  document:{getElementById:id=>id==='rankingBoard'?board:null},
  window:{
    KinojoRanking:{data:{state:{data:{pveItems:rows,pvpItems:rows},mobileMode:'PVE'}}},
    KinojoCharacterProfileImage:{classIconFor:()=>'/class.png'}
  }
};
vm.createContext(sandbox);
for (const file of ['ranking-utils','ranking-card','ranking-render']) {
  vm.runInContext(read('ranking/js/'+file+'.js'), sandbox);
}
sandbox.window.KinojoRanking.render.render({PVE:null,PVP:null});
assert.match(board.innerHTML, /aria-sort="descending">전투력/);
assert.match(board.innerHTML, /장비 Lv\.<\/th>.*Lv 증감<\/th>/);
assert.match(board.innerHTML, /ranking-class-emblem.*ranking-role">부캐.*ranking-name.*테스트&lt;&amp;.*ranking-tags.*깡 · 지켈/);
assert.match(board.innerHTML, />123,456<.*>-323<.*>321<.*>\+12</);
assert.match(board.innerHTML, />95,011<.*>287</);
assert.match(board.innerHTML, /오늘도 &lt;기록&gt; 유지/);
assert.match(board.innerHTML, /aria-expanded="false" aria-controls="ranking-detail-PVE-0"/);
assert.match(board.innerHTML, /id="ranking-detail-PVE-0" hidden/);
assert.match(board.innerHTML, /data-ranking-open-character/);
assert.ok(board.innerHTML.indexOf('>123,456<') < board.innerHTML.indexOf('>456,123<'), 'Server order must remain intact');
console.log('PASS: ranking table contract, server order, and escaped detail fields');
