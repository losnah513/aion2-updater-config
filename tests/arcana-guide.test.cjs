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
      if(u.hostname==='assets.playnccdn.com'&&u.pathname.includes('Icon_ACC_'))
        return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>'});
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
  await first.locator('#kjLoadout[data-empty] .accessoryTabs button.on').waitFor();
  assert.equal(await first.locator('#kjLoadout .accessoryTabs button.on').innerText(),'반지');
  assert.equal(await first.locator('#kjLoadout #card .starRail .type.on .plate').count(),1);
  await first.evaluate(()=>{
    const a=ArcanaApp;
    a.characterImport.apply({characterId:'private-id'},{
      profile:{className:'검성',characterName:'테스트'},detailRefresh:{refreshedAt:new Date().toISOString()},
      skillSources:{parts:[{slot:'Ring1',name:'반지',grade:'Unique',skills:[{name:'예리한 일격',level:1,added:true}],
        stats:['공격력','치명타','명중','방어력'].map(name=>({name,value:20}))},
        {slot:'Arcana1',name:'활력의 성배',skills:[{name:'예리한 일격',level:3}]}],
        effects:['예리한 일격 +4','절단의 맹타 +4','노련한 반격 +4'],
        options:[{name:'예리한 일격',level:1},{name:'예리한 일격',level:3,arcana:true}]},
      skills:[{name:'예리한 일격',level:18,category:'Active'},{name:'절단의 맹타',level:14,category:'Active'},
        {name:'노련한 반격',level:14,category:'Passive'}]
    },'');
    a.characterImport.syncStatus('ready');
    a.state.passiveTargets=['노련한 반격'];a.state.passiveGoals={'노련한 반격':16};
    a.skillSelector.render();
  });
  const added=first.locator('#kjLoadout #ring .compare:has(.extraSlot)');
  await added.waitFor();
  assert.match(await added.innerText(),/예리한 일격/);
  assert.match(await added.locator('.extraSlot').getAttribute('aria-label'),/^5번 .*영혼 결속/);
  assert.equal(await added.locator('img.soulStone').evaluate(async el=>{await el.decode();return el.naturalWidth>0}),true);
  assert.equal(await added.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
  const action=(page,n)=>page.locator('#kjLoadout #actions button').nth(n);
  async function analyzeFromPassive(page){
    const tabs=page.locator('#kjLoadout .seg button');
    await page.locator('#kjLoadout:not([data-empty]) #skillList .skill').first().waitFor();
    await tabs.last().click();
    assert.equal(await tabs.last().getAttribute('aria-pressed'),'true');
    await action(page,1).click();
    await page.locator('.kj-inline-plans .pick').first().waitFor();
    assert.equal(await tabs.first().getAttribute('aria-pressed'),'true');
    await page.locator('#kjLoadout #skillList .skill.analyzed').first().waitFor();
  }
  await analyzeFromPassive(first);
  async function copy(page,note){
    await action(page,0).click();
    await page.locator('#kjLoadout textarea').fill(note);
    await page.locator('#kjLoadout dialog .guideCompare button').click();
    await page.waitForFunction(()=>window.copied);
    return page.evaluate(()=>window.copied);
  }
  const tabs=page=>page.locator('#kjLoadout .accessoryTabs button');
  assert.deepEqual(await tabs(first).evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label'))),['귀걸이','목걸이','반지']);
  assert.ok(await first.locator('#card .starRail .type.on').evaluate(b=>
    !!b.querySelector('.plate small') && b.offsetWidth>=b.closest('.rail').clientWidth-2));
  assert.equal(await tabs(first).last().getAttribute('aria-pressed'),'true');
  // Force a second route even if the current solver finds only one for this small fixture.
  await first.evaluate(()=>{
    const a=ArcanaApp, result=a.state.recommendationResult;
    const alternate=structuredClone(result.routes[0]);
    alternate.meta.summary='추천 2 테스트';
    const eq=a.state.importedCharacter.equipped;
    Object.assign(eq.gearMeta,{Earring1:{name:'기룡왕의 귀걸이'},Earring2:{name:'빛나는 기룡왕의 귀걸이'},
      Necklace:{name:'멸룡왕의 목걸이',icon:'https://assets.playnccdn.com/static-aion2-gamedata/resources/Icon_ACC_NL_Test.png'}});
    Object.assign(eq.gear,{Earring1:[],Earring2:[{skill:'살기 파열',level:1}],Necklace:[{skill:'각오',level:1,added:true}]});
    Object.assign(eq.stats,{Earring1:[{name:'치명타',value:18}],Earring2:[{name:'공격력',value:24}],Necklace:[{name:'명중',value:15}]});
    alternate.meta.edits.push({part:'귀걸이 2',from:'살기 파열 +1',to:'노련한 반격 +1'},
      {part:'목걸이',from:'각오 +1 (추가 슬롯)',to:'노련한 반격 +1'});
    a.ui.renderRecommendationResult({...result,routes:[result.routes[0],alternate]});
  });
  await first.locator('.kj-inline-plans .pick').nth(1).click();
  assert.equal(await tabs(first).first().getAttribute('aria-pressed'),'true');
  await tabs(first).first().click();
  const gear=page=>page.locator('#kjLoadout #ring');
  assert.equal(await gear(first).locator('.plate h3').innerText(),'귀걸이 2');
  assert.match(await gear(first).locator('.diff').textContent(),/살기 파열.*변경.*노련한 반격/);
  assert.match(await gear(first).innerText(),/공격력 24/);
  assert.deepEqual(await gear(first).locator('.equip img').evaluateAll(xs=>xs.map(x=>x.src.split('/').pop())),
    ['Icon_ACC_ER_0025.png','Icon_ACC_ER_0025.png']);
  await tabs(first).nth(1).click();
  assert.match(await gear(first).locator('.equip img').getAttribute('src'),/Icon_ACC_NL_Test\.png$/);
  assert.equal(await gear(first).locator('.equip').count(),1);
  assert.match(await gear(first).locator('.diff').textContent(),/각오.*변경.*노련한 반격/);
  await first.locator('#kjLoadout button.gearRow').filter({hasText:'귀걸이 2'}).click();
  await first.locator('#kjLoadout .seg button').last().click();
  const url=await copy(first,'원본');
  const id=new URL(url).searchParams.get('guide'), raw=await read(id);
  assert.equal(await share(raw),id);
  assert.ok(!raw.includes('private-id'));
  const data=JSON.parse(raw);
  assert.equal(data.view.pass,true);
  assert.equal(data.view.accessory,'ear');
  assert.equal(data.view.earIndex,1);
  assert.equal(data.index,data.routes.length-1);
  assert.equal(data.index,1);
  const second=await open(url,390);
  await second.locator('.sharedGuide').waitFor();
  await second.locator('#kjLoadout #mobileNav button').nth(1).click();
  assert.equal(await gear(second).locator('.plate h3').innerText(),'귀걸이 2');
  const edits=await second.evaluate(()=>{
    const m=ArcanaApp.state.recommendationMeta, original=m.edits;
    m.edits=original.filter(e=>e.part!=='목걸이');
    return original;
  });
  await tabs(second).nth(1).click();
  assert.equal(await gear(second).locator('.plate h3').innerText(),'목걸이');
  await second.locator('#kjLoadout #mobileNav button').first().click();
  await second.locator('#kjLoadout #mobileNav button').nth(1).click();
  assert.equal(await gear(second).locator('.plate h3').innerText(),'귀걸이 2');
  await second.evaluate(edits=>{ArcanaApp.state.recommendationMeta.edits=edits},edits);
  for(const width of [320,390,820,1280]){
    await second.setViewportSize({width,height:900});
    await second.waitForFunction(w=>innerWidth===w,width);
    await tabs(second).nth(1).click();
    const overflow=await gear(second).locator('.accessoryHead').evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.ok(overflow<=1,'accessory heading overflow at '+width);
    const widths=await tabs(second).evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().width));
    assert.ok(Math.max(...widths)-Math.min(...widths)<1);
    assert.equal(await gear(second).locator('.diff').count(),1);
    assert.equal(await gear(second).locator('.diff .extraSlot img.soulStone').count(),1);
    await tabs(second).first().click();
    await gear(second).locator('.diff').first().waitFor();
  }
  await second.setViewportSize({width:390,height:900});
  await second.locator('#kjLoadout #mobileNav button').first().click();
  assert.equal(await second.locator('.kj-inline-plans .pick.on').innerText().then(x=>x.split('\n')[0]),'추천 2');
  assert.equal(await second.locator('#kjLoadout .seg button').last().getAttribute('aria-pressed'),'true');
  assert.deepEqual(await second.evaluate(()=>[ArcanaApp.state.passiveGoals,ArcanaApp.state.recommendationResult.selectedRoute,
    ArcanaApp.state.recommendationMeta.rows]),[data.passive,data.index,data.routes[data.index].meta.rows]);
  await action(second,1).click();
  await second.locator('#kjLoadout .seg button').first().click();
  await second.locator('#kjLoadout [data-skill="절단의 맹타"][data-level="16"]').click();
  await analyzeFromPassive(second);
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
