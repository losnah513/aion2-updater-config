'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {isolatePlaywrightPage} = require('./helpers/visitor-traffic');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file),'utf8');
const fixture = read('tests/sanctuary-management-fixed-draft-e2e.html');
const mock = fixture.match(/<script>([\s\S]*?)<\/script>/)[1];
const spy = `
  window.calls = [];
  const adapter = window.KinojoSupabase;
  for(const name of Object.keys(adapter)){
    if(!/SanctuaryManagement/.test(name)) continue;
    const method = adapter[name];
    adapter[name] = function(...args){
      const command = name === 'runSanctuaryManagementCommand';
      calls.push([name,...(command ? args.slice(0,3) : args)]);
      return method.apply(this,args);
    };
  }
`;

// Serve the actual styles, scripts and templates without any external endpoints.
async function run(browser, width, reference, mode) {
  const page = await browser.newPage({viewport:{width,height:width===390?844:768}});
  await isolatePlaywrightPage(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(12000);
  const prefix = width===390 ? 'm/' : '';
  const file = reference ? 'tests/sanctuary-management-fixed-draft-e2e.html' : prefix+'sanctuary/index.html';
  const url = new URL('http://localhost/'+file);
  if(mode==='readonly' || mode==='layout') url.search = 'pilot=0&canCreate=0&canEdit=0';
  const scenario = mode==='layout' ? mock.replaceAll('sanctuaryId:1','sanctuaryId:3') : mock;
  if(mode==='layout') url.searchParams.set('id','kaldrix');
  await page.route('**/*', async route => {
    const request = new URL(route.request().url());
    const name = request.pathname.slice(1);
    if(request.origin !== url.origin || route.request().method()!=='GET') return route.abort();
    if (name === file) {
      const html = reference ? fixture.replace(mock,scenario+spy) : read(file)
        .replace(/<section class="sanctuary-management-page-bar"[\s\S]*?<\/section>/,'<details class="kinojo-page-filter"><summary>필터</summary><div class="kinojo-page-filter-panel">$&</div></details>')
        .replace('kinojo-page-booting','') // Normally cleared by the authentication shell.
        .replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g,(tag,src) =>
          /sanctuary-management\/js\/|sanctuary\/js\/public|core\/kinojo-motion/.test(src) ? tag : '')
        .replace(/<script src="[^"]*sanctuary-management\/js\/sanctuary-management\.js/,tag=>'<script>'+scenario+spy+'</script>'+tag);
      return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    }
    const local = path.resolve(root,name);
    if(!local.startsWith(root+path.sep) || !fs.existsSync(local)) return route.abort();
    return route.fulfill({path:local});
  });
  await page.goto(url.href);
  if(mode==='workspace'){
    const click=selector=>page.locator(selector).first().click();
    const slot=i=>'[data-draft-slot][data-slot-number="'+i+'"]';
    await page.waitForSelector('#sanEditCurrent:enabled');
    const dates=await page.locator('.san-day').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().top));
    assert.equal(dates.length,7);
    assert.equal(new Set(dates).size,1);
    await click('[data-force-tab="1"]:visible');
    assert.equal(await page.getAttribute('[data-force-tab="1"]:visible','aria-pressed'),'true');
    await click('#sanEditCurrent');
    await page.waitForSelector('[data-draft-slot]:enabled');
    assert.equal(await page.locator('[data-draft-force][aria-pressed=true] strong').textContent(),'2포스');
    await click('[data-draft-force]');
    const original=await page.textContent(slot(1));
    await click(slot(1));
    await click(slot(2));
    assert.equal(await page.textContent(slot(2)),original);
    await click('[data-undo-roster]');
    assert.equal(await page.textContent(slot(1)),original);
    await click(slot(1));
    await click('[data-replace-slot]');
    assert.equal(await page.textContent(slot(1)),original);
    await click('nav [data-editor-panel-open=""]');
    assert.equal(await page.textContent(slot(1)),original);
    await click('[data-draft-force]:not([aria-pressed=true])');
    await click(slot(1));
    await click('[data-pick-class="치유성"]');
    assert.equal(await page.locator('[data-draft-candidate]:visible').count(),1);
    await click('[data-draft-candidate="503"]');
    assert.equal(await page.getAttribute(slot(1),'data-occupied'),'true');
    await click('[data-undo-roster]');
    assert.equal(await page.getAttribute(slot(1),'data-occupied'),'false');
    await click('nav [data-editor-panel-open=schedule]');
    await click('.san-done');
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    await page.close();
    return;
  }
  if(!reference)await page.selectOption('#sanTeamSwitch','78');
  const force = page.locator('[data-sanctuary-support-team="78"]').first();
  await force.waitFor();
  if(!reference && mode==='layout'){
    const filter = page.locator('.kinojo-page-filter summary');
    await filter.click();
    await page.waitForFunction(()=>parseInt(document.body.style.getPropertyValue('--san-panel'))>0);
    await filter.click();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('main')).marginTop==='0px');
    const gap = await page.locator('main').evaluate(el=>getComputedStyle(el).marginTop);
    const size = await page.locator('[data-sanctuary-copy-roles]:visible').first().evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]);
    console.log(width,'filter gap',gap,'copy button client/scroll dimensions',size);
    assert.equal(gap,'0px');
    assert(size[0]>=size[1] && size[2]>=size[3]);
  }
  const writable = mode!=='readonly' && mode!=='layout';
  assert.equal(await page.locator('#sanctuaryManagementAddTeam').isEnabled(),writable);
  assert.equal(await force.getAttribute('data-sanctuary-support-available'),String(writable));
  if(!reference && !writable) assert.doesNotMatch(await force.innerText(),/눌러서 지원/);
  const id = Number(await force.getAttribute('data-sanctuary-support-force'));
  const permissions = await page.locator('[data-sanctuary-edit-team],[data-sanctuary-archive-team]').evaluateAll(nodes=>nodes.map(n=>[n.innerText,n.disabled]));
  await force.locator('.sanctuary-management-force-card-state').click();
  if(writable){
    const submit = page.locator('[data-support-submit]');
    await submit.waitFor();
    assert(await submit.isDisabled());
    await page.click(mode==='alt'?'[data-support-random]':'[data-support-character="801"]');
    assert(await submit.isEnabled());
    await submit.click();
    await page.waitForFunction(()=>calls.filter(([name])=>name==='getSanctuaryManagementBootstrap').length===2);
  } else {
    assert.equal(await page.locator('[data-support-submit]:visible').count(),0);
  }
  const calls = await page.evaluate(()=>window.calls);
  const writes = calls.filter(([name])=>name==='runSanctuaryManagementCommand');
  const choice = mode==='alt' ? {assignmentKind:'RANDOM_ALT',mainCharacterId:801} : {assignmentKind:'ACTUAL_CHARACTER',characterId:801};
  assert.deepEqual(writes,writable ? [['runSanctuaryManagementCommand','SUBMIT_SUPPORT',{teamId:78,assignments:[{forceId:id,...choice}]},null]] : []);
  assert.deepEqual(errors,[]);
  if(!reference) assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await page.close();
  return {permissions,calls};
}

(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH || undefined});
  try {
    for(const width of [1366,390]){
      await run(browser,width,false,'workspace');
      console.log('PASS',width,'week, force, swap, replace cancellation, class filter, undo, schedule');
      for(const mode of ['layout','readonly','main','alt']){
        const [before,after] = await Promise.all([true,false].map(ref=>run(browser,width,ref,mode)));
        assert.deepEqual(after,before);
        console.log('PASS',width,mode,'permissions, command payload and readback');
      }
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
