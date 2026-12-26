const {PGlite}=require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic.js');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const sql=folder=>fs.readFile(path.join(root,'supabase',folder,'20261226073000_arcana_guides.sql'),'utf8');
require('node:test').test('anonymous Arcana guide round trip, fork, comparison and expiry',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec('create schema private; create role anon; create role authenticated;');
  await db.exec(await sql('migrations'));
  await db.exec('set role anon');
  await assert.rejects(db.query('select * from private.arcana_guides'),/permission denied/);
  const share=async payload=>(await db.query('select public.kj_arcana_share($1) as id',[payload])).rows[0].id;
  const read=async id=>(await db.query('select public.kj_arcana_guide($1) as data',[id])).rows[0].data;
  await assert.rejects(share('{}'),/invalid guide/);
  await assert.rejects(share('a'.repeat(262145)),/invalid size/);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  t.after(()=>browser.close());
  const errors=[];
  async function open(url,width=1280){
    const page=await browser.newPage({viewport:{width,height:900}});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await isolatePlaywrightPage(page);
    await page.addInitScript(()=>{
      localStorage.setItem('ARCANA_OWNED_CARDS','{}');
      localStorage.setItem('ARCANA_CHARACTER_LEVELS','legacy');
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>window.copied=url}});
    });
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.pathname.endsWith('/rpc/kj_arcana_share'))return route.fulfill({json:await share(route.request().postDataJSON().p_payload)});
      if(u.pathname.endsWith('/rpc/kj_arcana_guide'))return route.fulfill({json:await read(route.request().postDataJSON().p_id)});
      if(u.hostname!=='localhost')return route.fulfill({json:[]});
      const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
      if(!file.startsWith(root+path.sep))return route.abort();
      try{await route.fulfill({path:file})}catch{await route.abort()}
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});
    return page;
  }
  const first=await open('http://localhost/arcana/');
  await first.waitForFunction(()=>window.ArcanaApp?.characterImport?.summary);
  await first.evaluate(()=>{
    const a=ArcanaApp;
    a.characterImport.apply({characterId:'private-id'},{
      profile:{className:'검성',characterName:'테스트'},detailRefresh:{refreshedAt:new Date().toISOString()},
      skillSources:{parts:[{slot:'Ring1',name:'반지',skills:[{name:'예리한 일격',level:1}]},
        {slot:'Arcana1',name:'활력의 성배',skills:[{name:'예리한 일격',level:3}]}],
        effects:['예리한 일격 +4','절단의 맹타 +4','노련한 반격 +4'],
        options:[{name:'예리한 일격',level:1},{name:'예리한 일격',level:3,arcana:true}]},
      skills:[{name:'예리한 일격',level:18,category:'Active'},{name:'절단의 맹타',level:14,category:'Active'},
        {name:'노련한 반격',level:14,category:'Passive'}]
    },'');
    a.characterImport.syncStatus('ready');
    a.state.passiveTargets=['노련한 반격'];a.state.passiveGoals={'노련한 반격':16};
    a.skillSelector.render();
    document.querySelector('#arcanaRunSimulation').click();
  });
  const action=(page,n)=>page.locator('#kjLoadout #actions button').nth(n);
  async function copy(page,note){
    await action(page,0).click();
    await page.locator('#kjLoadout textarea').fill(note);
    await page.locator('#kjLoadout dialog .guideCompare button').click();
    await page.waitForFunction(()=>window.copied);
    return page.evaluate(()=>window.copied);
  }
  await first.locator('.kj-inline-plans .pick').first().waitFor();
  // Force a second route even if the current solver finds only one for this small fixture.
  await first.evaluate(()=>{
    const a=ArcanaApp, result=a.state.recommendationResult;
    const alternate=structuredClone(result.routes[0]);
    alternate.meta.summary='추천 2 테스트';
    a.ui.renderRecommendationResult({...result,routes:[result.routes[0],alternate]});
  });
  await first.locator('.kj-inline-plans .pick').nth(1).click();
  await first.locator('#kjLoadout .seg button').last().click();
  const url=await copy(first,'원본');
  const id=new URL(url).searchParams.get('guide'), raw=await read(id);
  assert.equal(await share(raw),id);
  assert.ok(!raw.includes('private-id'));
  const data=JSON.parse(raw);
  assert.equal(data.view.pass,true);
  assert.equal(data.index,data.routes.length-1);
  assert.equal(data.index,1);
  const second=await open(url,390);
  await second.locator('.sharedGuide').waitFor();
  assert.equal(await second.locator('.kj-inline-plans .pick.on').innerText().then(x=>x.split('\n')[0]),'추천 2');
  assert.equal(await second.locator('#kjLoadout .seg button').last().getAttribute('aria-pressed'),'true');
  assert.deepEqual(await second.evaluate(()=>[ArcanaApp.state.passiveGoals,ArcanaApp.state.recommendationResult.selectedRoute,
    ArcanaApp.state.recommendationMeta.rows]),[data.passive,data.index,data.routes[data.index].meta.rows]);
  await action(second,1).click();
  await second.locator('#kjLoadout .seg button').first().click();
  await second.locator('#kjLoadout [data-skill="절단의 맹타"][data-level="16"]').click();
  await action(second,1).click();
  await second.getByText('수정본 복사',{exact:true}).waitFor();
  const fork=await copy(second,'수정 의견');
  assert.notEqual(fork,url);
  assert.equal(await read(id),raw);
  assert.equal(await second.evaluate(()=>localStorage.getItem('ARCANA_OWNED_CARDS')),'{}');
  assert.equal(await second.evaluate(()=>localStorage.getItem('ARCANA_CHARACTER_LEVELS')),'legacy');
  const third=await open(fork,320);
  await third.locator('.sharedGuide').click();
  const comparison=await third.locator('dialog .guideCompare').innerText();
  assert.match(comparison,/수정 의견/);
  assert.match(comparison,/절단의 맹타/);
  assert.equal(await third.evaluate(()=>document.documentElement.scrollWidth),320);
  await third.keyboard.press('Escape');
  await third.evaluate(()=>navigator.clipboard.writeText=async()=>{throw Error('blocked')});
  await action(third,0).click();
  await third.locator('dialog .guideCompare button').click();
  assert.equal(await third.locator('dialog input.guideNote').inputValue(),fork);
  await db.exec("reset role;update private.arcana_guides set created_at=now()-interval '91 days';set role anon");
  assert.equal(await read(id),null);
  const expired=await open(url);
  await expired.getByText('시뮬레이터 열기',{exact:true}).waitFor();
  await db.exec('reset role');
  await db.exec(await sql('rollbacks'));
  await assert.rejects(read(id),/does not exist/);
  await db.exec(await sql('migrations'));
  assert.notEqual(await share(raw),id);
  assert.equal((await db.query('select count(*)::int n from private.arcana_guides')).rows[0].n,1);
  assert.deepEqual(errors,[]);
});
