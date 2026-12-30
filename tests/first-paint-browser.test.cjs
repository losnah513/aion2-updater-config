'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {isolatePlaywrightPage} = require('./helpers/visitor-traffic');
const root = path.resolve(__dirname,'..');
const routes = ['', 'hof/', 'ranking/', 'legion-roster/', 'legion-tree/', 'sanctuary/'];
const pages = [...routes, ...routes.map(route=>'m/'+route), 'home.html', 'arcana/', 'daevanion/', 'pet/', 'alert/'];

async function verify(browser, route) {
  const mobile = route.startsWith('m/');
  const page = await browser.newPage({
    viewport:{width:mobile?390:1440,height:900}, isMobile:mobile, hasTouch:mobile,
    ...(mobile ? {userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36'} : {})
  });
  page.setDefaultTimeout(9000);
  let release;
  const delayed = new Promise(resolve=>{release=resolve});
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  const origin = 'http://127.0.0.1:4789';
  await page.route('**/*',async request=>{
    const url = new URL(request.request().url());
    const file = path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    if(url.origin!==origin || !file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())return request.abort();
    if(file.endsWith('kinojo-common-ui.js') || file.endsWith('kinojo-unified.js'))await delayed;
    return request.fulfill({path:file});
  });
  await isolatePlaywrightPage(page);
  try {
    await page.goto(origin+'/'+route,{waitUntil:'commit'});
    await page.locator('.kinojo-page-grid > .kinojo-page-content > .kinojo-page-heading + main').waitFor({state:'attached'});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    assert.equal(new URL(page.url()).pathname,'/'+route);
    assert.equal(await page.locator('.kinojo-home-intro,.kinojo-data-heading,.kinojo-topbar').count(),0);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).opacity),'0',route);
    const main = await page.locator('main').first().elementHandle();
    release();
    await page.waitForFunction(()=>getComputedStyle(document.body).opacity==='1' && document.querySelector('.kinojo-topbar'));
    assert.equal(await main.evaluate(el=>el===document.querySelector('main')),true,route);
    assert.equal(await page.locator('.kinojo-page-grid').count(),1);
    assert.equal(await page.locator('.kinojo-topbar').count(),1);
    assert.deepEqual(errors,[],route);
    console.log('PASS /'+route);
  } finally {
    release();
    await page.close();
  }
}
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || undefined});
  try {for(const route of pages)await verify(browser,route)}
  finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
