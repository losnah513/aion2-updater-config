'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:820},serviceWorkers:'block'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(5500);
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()),file=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
  if(u.hostname!=='kinojo.info'||!file.startsWith(root+path.sep))return r.abort();
  if(u.pathname.startsWith('/fixture/'))return r.fulfill({contentType:'text/html',body:`
   <link rel="stylesheet" href="/ui/kinojo-unified.css">
   <style>body{margin:0}button{position:absolute;width:220px;height:90px;border:0;padding:0;background:white}
   #test:hover{background:#1854cc}#test{top:300px}#semantic{background:#1854cc;top:410px}
   </style><body><button id="sky" style="background:#1755cc"></button>
   ${u.pathname==='/fixture/top'?'<iframe src="/fixture/child" style="position:absolute;left:100px;top:80px;width:310px;height:140px;border:none"></iframe><button id="test">조회</button><button id="semantic" data-kj-sky="off">선택</button><div id="kjLoadout"></div><script>sky.style.cssText="top:80px;left:100px;background:#1755cc";document.querySelector("#kjLoadout").attachShadow({mode:"open"}).innerHTML=\'<button class="primary" style="position:absolute;top:80px;left:100px;width:220px;height:90px;border:none"></button>\'</script>':''}
   <script defer src="/ui/kinojo-unified.js"></script>`});
  return fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file}):r.abort();
 });
 await isolatePlaywrightPage(page);
 await page.goto('https://kinojo.info/fixture/top');
 const snapshot=()=>page.evaluate(()=>{
  const child=document.querySelector('iframe').contentDocument;
  return [document.querySelector('#sky'),child.querySelector('#sky'),document.querySelector('#kjLoadout').shadowRoot.querySelector('button')].map(e=>{
   const c=e.querySelector('canvas'),s=getComputedStyle(e);
   return [s.backgroundSize,s.backgroundPosition,c?.toDataURL()];
  });
 });
 await page.waitForFunction(()=>window.kjSkyClock?.views.size===2&&document.querySelector('#sky canvas')?.width===220);
 for(const [width,height] of [[1280,820],[390,844],[844,390],[690,820],[820,690]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(180);
  const [a,b,c]=await snapshot();
  assert.equal(a[0].split(',')[0],width+'px '+height+'px');
  assert.equal(a[1].split(',')[0],'-100px -80px');
  assert.ok(a[2]?.length>500&&JSON.stringify(a)===JSON.stringify(b)&&JSON.stringify(a)===JSON.stringify(c),'same pixels across frame and shadow');
 }
 const before=(await snapshot())[0][2];
 await page.mouse.move(230,115);await page.waitForTimeout(300);
 assert.ok((await snapshot())[0][2]!==before);
 await page.hover('#test');await page.waitForSelector('#test canvas');
 await page.mouse.move(280,230);await page.waitForSelector('#test canvas',{state:'detached'});
 assert.equal(await page.locator('#semantic canvas').count(),0);
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(200);
 const still=(await snapshot())[0][2];await page.waitForTimeout(260);
 assert.ok(still===(await snapshot())[0][2]);
 await page.goto('https://kinojo.info/alert/');
 await page.locator('#next').click();
 const ios=page.locator('.p2 .install button');
 await ios.waitFor();
 await page.waitForTimeout(300);
 assert.ok(await ios.evaluate(e=>e.querySelector('canvas')?.width>1&&getComputedStyle(e).backgroundSize.startsWith('820px')));
 await ios.click();
 await page.locator('dialog[open] button canvas').waitFor();
 await page.locator('dialog[open] button').click();
 await page.goto('https://kinojo.info/daevanion/');
 await page.waitForFunction(()=>document.querySelector('.orbShortcut canvas')?.width>1);
 assert.ok(await page.locator('.orbShortcut canvas').first().evaluate(e=>getComputedStyle(e).backgroundSize.startsWith('820px')));
 await page.goto('https://kinojo.info/sanctuary/');
 await page.locator('#sanWeekToggle').click();
 await page.locator('#sanWeekToggle canvas').waitFor();
 await page.locator('#sanWeekToggle').click();
 await page.mouse.move(0,0);
 await page.waitForSelector('#sanWeekToggle canvas',{state:'detached'});
 assert.deepEqual(errors,[]);
 console.log('Sky continuity, resize, hover, motion, install dialog, board and weekly toggle passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
