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
  return fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file}):r.abort();
 });
 await isolatePlaywrightPage(page);
 await page.goto('https://kinojo.info/pet/');
 await page.waitForSelector('#kjAccountToggle',{state:'attached'});
 assert.equal(await page.locator('#kjAccountToggle').isVisible(),false);
 // Local layout fixture only. No account, role, token or privilege is granted.
 await page.evaluate(()=>{
  document.querySelector('#kinojoAuthLabel').innerHTML='<span class="kinojo-auth-profile"><span class="kinojo-auth-name">테스트</span><span class="kinojo-auth-role">Member</span><span class="kinojo-auth-online">●</span></span>';
  document.querySelector('#kinojoLoginBtn').style.display='none';
  document.querySelector('#kjAccountActions').innerHTML='<button>내 정보</button><button>로그아웃</button><button>관리</button>';
  document.querySelector('[data-visit-total]').textContent='6,629회';
  document.querySelector('[data-visit-today]').textContent='21명';
 });
 for(const width of [1920,1366,1280,1200,1199,1050,1024,960,900,899,768,560,412,390,344,320]){
  await page.setViewportSize({width,height:860});await page.waitForTimeout(130);
  const bounds=()=>page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const names=['.kinojo-top-left','.kj-page-label','#kinojoTopNav','#kinojoUserStatus','#visitCard'];
   return names.map(s=>{const e=document.querySelector(s),r=rect(s);return [Math.round(r.x),Math.round(r.width),e.scrollWidth-e.clientWidth]}).flat()
  });
  let before=await bounds();
  await page.locator('#kjAccountToggle').click();
  await page.waitForTimeout(250);
  const inside=await page.evaluate(()=>[...document.querySelectorAll('#kjAccountActions button')].every(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
  assert(inside,'hidden actions at '+width);
  assert.deepEqual(await bounds(),before);
  assert.equal(before[5],0,'title clipped at '+width);
  assert(before[9]>=before[0]+before[1]);
  assert(await page.evaluate(()=>{
   const box=s=>document.querySelector(s).getBoundingClientRect();
   return !box('#visitCard').width || box('.visit-light').top>=box('.visit-text').bottom;
  }));
  assert.equal(await page.locator('.kinojo-auth-online').isVisible(),false);
  if(process.env.HEADER_CAPTURE&&[1280,320,900].includes(width))await page.screenshot({path:'/tmp/header'+width+'.png',clip:{x:0,y:0,width,height:125}});
  await page.keyboard.press('Escape');
  assert(await page.locator('#kjAccountActions').isHidden());
 }
 await page.locator('#kjAccountToggle').click();
 await page.locator('.kinojo-site-name').dispatchEvent('pointerdown');
 assert(await page.locator('#kjAccountActions').isHidden());
 await page.evaluate(()=>document.querySelector('#kinojoAuthLabel').textContent='비회원');
 await page.locator('#kjAccountToggle').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);
 console.log('Header layouts and account disclosure PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
