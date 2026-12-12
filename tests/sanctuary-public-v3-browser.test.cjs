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
  if(mode==='readonly') url.search = 'pilot=0&canCreate=0&canEdit=0';
  await page.route('**/*', async route => {
    const request = new URL(route.request().url());
    const name = request.pathname.slice(1);
    if(request.origin !== url.origin || route.request().method()!=='GET') return route.abort();
    if (name === file) {
      const html = reference ? fixture.replace(mock,mock+spy) : read(file)
        .replace('kinojo-page-booting','') // Normally cleared by the authentication shell.
        .replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g,(tag,src) =>
          /sanctuary-management\/js\/|sanctuary\/js\/public|core\/kinojo-motion/.test(src) ? tag : '')
        .replace(/<script src="[^"]*sanctuary-management\/js\/sanctuary-management\.js/,tag=>'<script>'+mock+spy+'</script>'+tag);
      return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    }
    const local = path.resolve(root,name);
    if(!local.startsWith(root+path.sep) || !fs.existsSync(local)) return route.abort();
    return route.fulfill({path:local});
  });
  await page.goto(url.href);
  const force = page.locator('[data-sanctuary-support-team="78"]').first();
  await force.waitFor();
  const writable = mode!=='readonly';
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
      for(const mode of ['readonly','main','alt']){
        const [before,after] = await Promise.all([true,false].map(ref=>run(browser,width,ref,mode)));
        assert.deepEqual(after,before);
        console.log('PASS',width,mode,'permissions, command payload and readback');
      }
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
