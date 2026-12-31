const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const sizes=[[320,568],[320,640],[344,810],[360,740],[360,800],[375,812],[390,844],[393,852],[412,915],[430,932],[540,720],[600,800],[690,840],[840,880],[820,320],[844,390],[915,412],[768,1024],[820,1180],[1024,1366],[599,710],[600,650],[640,360],[641,360],[760,800]];
const server=http.createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(!/^\/(?:app|pet)\/[\w./-]*$/.test(path)&&path!='/android')return res.writeHead(404).end();
  const file=path==='/android'?process.argv[2]:path.slice(1)+(path.endsWith('/')?'index.html':'');
  if(!file || !fs.existsSync(file))return res.writeHead(404).end();
  res.setHeader('content-type',file.endsWith('.html')?'text/html;charset=utf-8':file.endsWith('.js')?'application/javascript':file.endsWith('.json')?'application/json':'application/octet-stream');
  res.end(/\.(html|webmanifest|css|js|json)$/.test(file)?fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'):fs.readFileSync(file));
});
async function check(browser,android){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(5500);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,100))});
 await isolatePlaywrightPage(page);
 const feed=fs.readFileSync('app/index.html','utf8').match(/const initial=(.*?),pushKey=/)[1];
 if(android)await page.addInitScript(feed=>{
   // Emulate the dedicated Android Portal and its native top margin.
   function panel(n,fraction){
     let frame=document.querySelector('iframe');
     if(n!==2){if(frame)frame.hidden=true;return}
     if(!frame){
       frame=document.createElement('iframe');frame.title='데바니온';frame.src='/app/board/';
       frame.style.cssText='position:fixed;inset:52px 0 auto;width:100%;border:none;z-index:4';
       document.body.append(frame);
     }
     frame.hidden=false;frame.style.height=Math.round(innerHeight*fraction)-52+'px';
   }
   window.Kino=new Proxy({panel,feed:()=>feed,state:()=>localStorage.getItem('androidState')||'{}',save:s=>localStorage.setItem('androidState',s),art:()=>'{}',platform:'android',voices:()=>'[]'}, {get:(o,k)=>o[k]??(()=>false)});
 },feed);
 const origin='http://127.0.0.1:'+server.address().port;
 const plan=require('../daevanion/data/cleric.json').modes[0];
 const active=plan.picks[597].map((j,i)=>[...Buffer.from(plan.paths[i][j],'base64')]);
 await page.context().route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(origin))return route.fallback();
   return route.abort();
 });

 // WebKit's worker can bypass network routing. Install the fixture before loading the panel.
 await page.addInitScript(active=>{
   const original=window.fetch;
   window.fetch=(url,...args)=>String(url).includes('/kinojo-push-subscription')?
     Promise.resolve(Response.json({ok:true})):String(url).endsWith('/daevanion-lookup')?
     Promise.resolve(Response.json({ok:true,name:'테스트',server:'지켈',className:'치유성',active,points:597})):
     original(url,...args);
 },active);
 await page.goto(origin+(android?'/android':'/app/'));
 if(!android)await page.waitForFunction(()=>navigator.serviceWorker.controller!=null,null,{timeout:15000});
 const tap=k=>page.locator('[data-a="'+k+'"]:visible:not([inert] *)').first().tap();
 await page.locator('[aria-label="내 서버 설정"]').waitFor();
 assert.equal(await page.locator('.servergrid .on').count(),0);
 await tap('choose:네자칸');
 await page.reload();
 await page.locator('header [data-a=server]').waitFor();
 assert.match(await page.locator('header [data-a=server]').innerText(),/네자칸/);
 await tap('prefs');
 assert.equal(await page.locator('[data-a=bannerTest], [data-a=testPush]').count(),0);
 await tap('about');
 assert.match(await page.locator('#sheet').innerText(),/지켈 서버 청소기\(고데기\)[\s\S]*ChatGPT/);
 await tap('prefs');
 if(android){
   for(const [menu,key] of [['audioPrefs','quiet'],['nightPrefs','night']]){
     await tap(menu);await tap(key);
     assert.equal(await page.locator('[data-a='+key+']').getAttribute('aria-checked'),'false');
     await tap('prefs');
   }
 }
 await tap('permissions');await tap('prefs');
 await page.locator('#sheet [data-a=server]').tap();
 await tap('choose:지켈');
 const tab=page.locator('nav button').filter({hasText:'데바니온'});
 assert.equal((await tab.innerText()).trim(),'데바니온');
 await tab.tap();
 const f=page.frameLocator('iframe[title="데바니온"]');
 await f.locator('#workspace.empty').waitFor();
 await f.locator('#kjSwitch').tap();
 await f.locator('#character').fill('테스트[지켈]');
 await f.locator('#submit').tap();
 await f.locator('#recommend').waitFor();
 await f.locator('#grid g.loaded').first().waitFor();
 assert.equal(await f.locator('#grid g').count(),153);
 console.log(android?'APK':'PWA',await f.locator('#status').textContent(),await f.locator('#summary').textContent());
 await f.locator('#recommend').tap();
 const points=f.locator('#points');
 await f.locator('.orbShortcut').tap();
 await points.fill('420'); await points.fill('597');
 await f.locator('.panelToggle:visible').first().tap();
 const effects=f.locator('.orbBar .orbSwitch button');
 assert.deepEqual(await effects.allTextContents(),['활성 효과','비활성 효과']);
 for(const i of [1,0]){
   await effects.nth(i).tap();
   assert.equal(await effects.nth(i).getAttribute('aria-pressed'),'true');
   assert.equal(await effects.nth(1-i).getAttribute('aria-pressed'),'false');
 }
 await f.locator('#tabs button:not(.orbSpecial)').last().tap();
 await f.locator('#tabs button:not(.orbSpecial)').first().tap();
 await page.locator('nav button').first().tap();
 await tab.tap();
 assert.equal(await f.locator('#points').inputValue(),'597');
 const view=f.locator('#workspace');
 const failures=[];
 for(const full of [false,true]){
   if(full)await f.locator('#expand').tap();
   for(const [width,height] of sizes){
     await page.setViewportSize({width,height});
     await page.waitForTimeout(65);
     if(process.env.BOARD_SHOTS && [320,344,390,412,840,844,820,768,1024].includes(width) && (!full || width===390))
       await page.screenshot({path:process.env.BOARD_SHOTS+'/'+(android?'Android':'iOS')+'-'+width+'x'+height+(full?'-full':'')+'.png'});
     const issue=await view.evaluate((_,full)=>{
       const $=id=>document.getElementById(id);
       const bounds=el=>el.getBoundingClientRect();
       const targets=[...document.querySelectorAll('#tabs button,#grid g[data-cell],#recommend,#current,#numbers'),$(full?'collapse':'expand')];
       const bad=targets.filter(el=>{
          const r=bounds(el);
          return !r.width||!r.height||r.x< -1||r.y< -1||r.right>innerWidth+1||r.bottom>innerHeight+1;
       });
       const r=bounds($('grid'));
       const area=bounds($('grid').closest('.viewport'));
       // The short landscape board scales to its square container, including the 820 × 320 app shell.
       const required=!full && innerWidth===820 && innerHeight===222 ? Math.max(120,Math.min(126,area.width,area.height)) : 126;
       if(bad.length||document.documentElement.scrollWidth>innerWidth||Math.min(r.width,r.height)<required || (!full && Math.abs(r.width-r.height)>1))
         return [innerWidth,innerHeight,bad.length,bad[0]?.outerHTML.slice(0,50),r.width,r.height,r.bottom];
     },full);
     if(width===820&&height===320&&!full){
       await f.locator('[data-cell="113"]').tap();
       await f.locator('#nodeTip').waitFor();
       await f.locator('#current').tap();
       await f.locator('#recommend').tap();
     }
     const nav=await page.locator('nav').evaluate(n=>n.scrollWidth>n.clientWidth+1||[...n.children].some(b=>b.scrollWidth>b.clientWidth+1));
     if(issue||nav)failures.push({width,height,full,issue,nav});
   }
   await page.setViewportSize({width:390,height:844});
   await page.waitForTimeout(150);
   await f.locator('[data-cell="113"]').tap();
   await f.locator('#nodeTip').waitFor();
   if(full){
     await f.locator('#zoom').tap();
     assert.equal(await f.locator('#zoom').textContent(),'원위치');
     await f.locator('#collapse').tap();
   }
 }
 console.log('issues',failures.length,JSON.stringify(failures.slice(0,4)));
 for(let i=0;i<3;i++){
   await f.locator('#expand').tap();
   await f.locator('#collapse').tap();
   assert.equal(await f.locator('#info').count(),1);
   assert(!/null|undefined/.test(await f.locator('body').innerText()));
 }
 assert.deepEqual(failures,[]);
 assert.deepEqual(errors,[]);
 await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
   browser=await pw.chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
   if(process.argv[2])await check(browser,true);
   else await check(browser,false);
   await browser.close();browser=await pw.webkit.launch();await check(browser,false);
 }catch(e){console.error(e.message.slice(0,520));process.exitCode=1}
 finally{await browser?.close();server.closeAllConnections();server.close()}
});
