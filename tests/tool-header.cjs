const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
async function test(browser,width){
  const mobile=width<1100;
  const p=await browser.newPage({viewport:{width,height:width<600?840:650},isMobile:mobile,hasTouch:mobile,
    userAgent:mobile?'Mozilla/5.0 (Linux; Android 17; SM-F956N) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36':undefined});
  p.setDefaultTimeout(6000);
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    return u.origin==='https://kinojo.info'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()
      ?r.fulfill({path:file}):r.abort();
  });
  await require('./helpers/visitor-traffic.js').isolatePlaywrightPage(p);
  const errors=[];
 p.on('pageerror',e=>errors.push(e.message));

 const sizes=mobile?[[960,650],[768,892],[892,768],[784,872],[872,784],[816,616],[616,816],[752,835],[835,752],[344,840],[840,344],[390,844],[844,390],[960,650]]:[[1440,650],[1440,900],[1280,720],[1920,910]];
 const expected=new Map(),issues=[];
 async function check(name,via){
  const outer=p.frames().find(f=>new URL(f.url()).pathname==='/'+name+'/'&&(!via||f!==p.mainFrame()))||p.mainFrame();
  const f=name==='pet'?p.frames().find(f=>f.url().includes('/pet/view.html')):outer;
  await f.waitForSelector('[data-tool-header] #kjSwitch',{state:'attached'});
  for (let [w,h] of sizes){
   await p.setViewportSize({width:w,height:h});
   await p.waitForTimeout(280);
   if(mobile&&w>h&&h<600){
    if(!await p.evaluate(()=>document.documentElement.classList.contains('kj-portrait')||!!document.querySelector('#kj-rotate:popover-open')))issues.push([w,name,'guide']);
    continue;
   }
   if(w>=900){
    const nav=await p.locator('#kinojoTopNav').evaluate(el=>{
      const box=el.getBoundingClientRect();
      const toggles=Array.from(el.querySelectorAll('button[aria-expanded]'));
      return [box.width,box.left+box.width/2-innerWidth/2,toggles.map(b=>[b.textContent.trim(),!!b.querySelector('svg'),b.offsetHeight])];
    });
    if(nav[0]&&(Math.abs(nav[1])>1||nav[2].length!==2||nav[2][0][0]!=='레기온'||nav[2].some(t=>!t[1]||t[2]<44)))issues.push([w,'nav',nav]);
   }
   const key=w+'x'+h;
   let geom=[];
   for(const locator of [p.locator('.kinojo-topbar'),p.locator('[data-home-bgm]').first(),f.locator('[data-tool-header] > :is(.kj-welcome,#dvHero,.arcana-character-entry):visible').first(),f.locator('#kjSwitch')]){
    const box=await locator.boundingBox();if(!box)throw Error(name+' missing '+locator);
    geom.push(...['x','y','width','height'].map(k=>Math.round(box[k]*100)/100));
   }
   if(!expected.has(key))expected.set(key,geom);
   if(process.env.SHOW)console.log(name,via,w,geom.join(','));
   if(geom.some((v,i)=>Math.abs(v-expected.get(key)[i])>=1))issues.push([name,via,w,geom.join(','),expected.get(key).join(',')]);
   const style=await f.locator('#kjSwitch').evaluate(el=>{
    const css=getComputedStyle(el);
    return [css.color,css.border,css.fontSize,css.borderRadius,el.textContent.trim()];
   });
   if(!expected.has('button'+key))expected.set('button'+key,style);
   assert.deepEqual(style,expected.get('button'+key));
   const buttons=await Promise.all(p.frames().map(frame=>frame.locator('#kjSwitch:visible').count()));
   if(buttons.reduce((a,b)=>a+b,0)!==1)issues.push([name,w,'lookup count',buttons]);
   if(await f.locator('#kjSwitch').evaluate(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1))issues.push([name,w,'lookup overflow']);
   if(name==='pet'&&w>=600){
    const delta=await f.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
    if(delta>0)issues.push([name,w,'scroll',delta]);
   }
  }
  const gestures=await p.evaluate(()=>{
   const allowed=e=>window.dispatchEvent(e);
   const options={cancelable:true,bubbles:true};
   return [allowed(new KeyboardEvent('keydown',{...options,ctrlKey:true,key:'+'})),
    allowed(new KeyboardEvent('keydown',{...options,metaKey:true,key:'-'})),
    allowed(new WheelEvent('wheel',{...options,ctrlKey:true})),
    allowed(new Event('gesturestart',options)),allowed(new WheelEvent('wheel',options))];
  });
  assert.deepEqual(gestures,[false,false,false,false,true]);
  await f.locator('#kjSwitch').click();
  await f.locator('#kjChoice').waitFor({state:'visible'});
  const field=await f.locator('#kjChoice form button').evaluate(e=>[
   e.closest('dialog').offsetWidth,e.offsetWidth,e.offsetHeight,getComputedStyle(e).backgroundColor,!!e.querySelector('canvas')
  ]);
  assert.deepEqual(field,[340,62,24,'rgba(0, 0, 0, 0)',false]);
  await f.locator('#kjChoice .kjX').click();
  await f.locator('#kjChoice').waitFor({state:'hidden'});
 }
 for(const name of ['pet','daevanion','arcana']){
  await p.goto('https://kinojo.info/'+name+'/');await p.waitForTimeout(600);
  await check(name,false);
 }
 for(const name of ['daevanion','pet','arcana']){
  await p.locator('#drawerToggleBtn').click();await p.waitForTimeout(360);
  const selected=await p.locator('#sideDrawer nav a.kj-live').evaluateAll(a=>a.map(e=>e.getAttribute('class')));
  if(selected.length!==1||!selected[0].split(' ').includes('active'))issues.push(['menu',selected]);
  await p.locator('#sideDrawer nav a[href*="'+name+'/"]').first().click();
  await p.waitForTimeout(950);
  await check(name,name!=='arcana');
 }
 await p.close();
 console.log(width,JSON.stringify(issues),errors);assert.deepEqual(issues,[]);assert.deepEqual(errors,[]);
}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH});try{await Promise.allSettled([test(b,960),test(b,1440)]).then(rs=>rs.forEach(r=>{if(r.status==='rejected')throw r.reason}))}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
