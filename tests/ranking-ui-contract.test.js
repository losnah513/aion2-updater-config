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
  assert.match(html, /core\/kinojo-motion\.js/);
  assert.match(html, /ranking\.css\?cache=2026121201/);
  assert.doesNotMatch(html, /(?:ranking-card|ranking-responsive|kinojo-card-guards)\.css/);
}
const css = read('ranking/css/ranking.css');
assert.match(css, /100dvh[^;]+--kinojo-bgm-bar-height/);
assert.match(css, /\.ranking-scroll\s*\{[^}]+overflow:\s*auto/);
assert.match(css, /\.ranking-table thead th\s*\{[^}]*position:\s*sticky/);
assert.match(css, /\.ranking-row\s*>[^}]+height:\s*39px/);
assert.match(read('core/kinojo-motion.css'), /\.v3-class\{width:20px;height:20px/);
assert.match(css, /\.ranking-role\s*\{[^}]+flex:\s*0 0 30px/);
assert.doesNotMatch(css, /ranking-card-main|border-radius/);
assert.doesNotMatch(read('ui/kinojo-data-layout.css'), /data-kinojo-layout="ranking"/);

const events = read('ranking/js/ranking-events.js');
assert.match(read('ranking/js/ranking-data.js'), /kinojo_web_get_legion_ranking/);
assert.match(events, /invokeEdgeFunction\('kinojo-member-profile',\{action:'characters'/);
assert.match(events, /normalizeServerId\(card\?\.dataset\?\.serverId\) === normalizeServerId\(character\?\.serverId\)/);
assert.match(events, /normalizeIdentity\(card\?\.dataset\?\.charName\) === normalizeIdentity\(character\?\.characterName\)/);
assert.match(events, /loadRanking\(\{append:true,triggerMode:mode\}\)/);
assert.match(events, /openCharacterDetail\(btn.closest/);
assert.match(events, /cell.colSpan = compactTable.matches \? 4 : 6/);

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
  document:{readyState:'loading',addEventListener(){},querySelectorAll:()=>[],getElementById:id=>id==='rankingBoard'?board:null},
  matchMedia:()=>({matches:true}),
  ResizeObserver:class{observe(){}},
  requestAnimationFrame(){},
  window:{KinojoRanking:{},KinojoCharacterProfileImage:{classIconFor:()=>'/class.png'}}
};
vm.createContext(sandbox);
vm.runInContext(read('core/kinojo-motion.js'),sandbox);
for (const file of ['ranking-utils','ranking-data','ranking-card','ranking-render']) {
  vm.runInContext(read('ranking/js/'+file+'.js'), sandbox);
}
const rank=sandbox.window.KinojoRanking;
const M=sandbox.window.KinojoMotion;
assert.deepEqual([M.power(1277515),M.power(999950),M.power(-14099,true),M.power(306,true)],['1.27M','999.9K','-14.0K','+306']);
assert.equal(M.classes.at(-1),'권성');
rank.data.state.data={pveItems:rows,pvpItems:rows};
rank.render.render({PVE:null,PVP:null});
assert.match(board.innerHTML, /data-panel="PVE".*data-panel="PVP"/);
assert.doesNotMatch(board.innerHTML, /ranking-role|<th[^>]*>장비 Lv/);
rank.data.state.includeSubs=true;
rank.render.render({PVE:null,PVP:null});
assert.match(board.innerHTML, /data-my-rank="PVE"[^>]*disabled/);
assert.match(board.innerHTML, /aria-sort="descending"/);
assert.match(board.innerHTML, /v3-class.*ranking-role">부캐.*ranking-name.*테스트&lt;&amp;.*ranking-tags.*깡 · 지켈/);
assert.match(board.innerHTML, />123\.4K<.*>-323<.*>321<.*>12</);
assert.match(board.innerHTML, />95\.0K<.*>287</);
assert.match(board.innerHTML, /오늘도 &lt;기록&gt; 유지/);
assert.match(board.innerHTML, /aria-expanded="false" aria-controls="ranking-detail-PVE-0"/);
assert.match(board.innerHTML, /id="ranking-detail-PVE-0"><td colspan="6"><div class="v3-detail" aria-hidden="true" inert/);
assert.match(board.innerHTML, /data-ranking-open-character/);
assert.ok(board.innerHTML.indexOf('>123.4K<') < board.innerHTML.indexOf('>456.1K<'), 'Server order remains intact');

async function verifyCacheScope(){
  const cache=new Map();
  const calls=[];
  let release;
  sandbox.window.KinojoCache={
    getSession:key=>cache.get(key),
    setSession:(key,value)=>cache.set(key,value)
  };
  sandbox.window.KinojoSupabase={
    rpc(_name,params){
      calls.push(params.p_search);
      if(params.p_search==='첫째')return new Promise(resolve=>{release=resolve;});
      return Promise.resolve({ok:true,pveItems:[{character_name:'둘째'}]});
    }
  };
  rank.data.setSearch('첫째');
  const first=rank.data.fetchRanking({all:true,cancelled:()=>true});
  rank.data.setSearch('둘째');
  release({ok:true,pveTotalCount:40,pveItems:[{character_name:'첫째'}]});
  await first;
  assert.equal(rank.data.state.page,1);
  const second=await rank.data.fetchRanking();
  assert.equal(second.pveItems[0].character_name,'둘째');
  assert.deepEqual(calls,['첫째','둘째']);
}

verifyCacheScope().then(
  ()=>console.log('PASS: v3 motion and ranking table contracts'),
  error=>{console.error(error);process.exitCode=1;}
);
