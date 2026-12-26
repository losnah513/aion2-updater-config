const {chromium}=require('playwright'),fs=require('fs'),path=require('path')
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic')
const assert=require('node:assert/strict')
const out=path.resolve(process.env.KJ_REVIEW || '../ui-review')
fs.mkdirSync(out,{recursive:true})
const plan=require('../daevanion/data/gladiator.json').modes[0]
const active=plan.picks[620].map((j,i)=>[...Buffer.from(plan.paths[i][j],'base64')])
;(async()=>{
 const [dir,kind='arcana',w='390',h='844']=process.argv.slice(2),app=dir!='web',dv=kind=='board'
 assert(['web','app'].includes(dir)&&['board','arcana','login'].includes(kind))
 const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:+w,height:+h},hasTouch:true})
 p.setDefaultNavigationTimeout(15000);p.setDefaultTimeout(6000);p.on('pageerror',e=>console.log('ERR',e.message.slice(0,130)))
 await isolatePlaywrightPage(p)
 const root=app?path.join(out,dir,'assets/site'):process.cwd()
 const snap=name=>p.screenshot({path:path.join(out,[dir,kind,w,name].join('-')+'.png')})
 await p.route('**/*',async r=>{
 let u=new URL(r.request().url())
 if(u.hostname!='localhost'){const icon=path.join(out,'app/assets/site/skills',path.basename(u.pathname)+(u.hostname==='assets.playnccdn.com'?'.webp':''));if(r.request().resourceType()==='image'&&fs.existsSync(icon)&&fs.statSync(icon).isFile())return r.fulfill({path:icon});return r.abort()}
 let f=path.join(root,decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''))
 if(!f.startsWith(root+path.sep))return r.abort()
 if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort()
 await r.fulfill({path:f})
 })
 await p.addInitScript(()=>{window.legacyFrames=0;function check(){const el=document.querySelector('main.dv,#kjTop,#kjLoadout');if(document.documentElement.classList.contains('kjReady'))return;if(el&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible')window.legacyFrames++;requestAnimationFrame(check)}requestAnimationFrame(check)})
 await p.goto('http://localhost:45001/'+(dv?(app?'arcana/board/':'daevanion/'):'arcana/'))
 const mount=async()=>{if(app)await p.addScriptTag({path:path.join(root,'../feature.js')})}
 if(!dv)await mount()
 await p.waitForTimeout(550)
 if(!dv)assert.equal(await p.evaluate(()=>window.legacyFrames),0)
 if(kind=='login'){
 await p.evaluate(()=>KinojoAuth.openLoginModal());await p.waitForTimeout(400);await snap('before')
 await p.locator('#kKeyHelp').click();await p.waitForTimeout(400);await snap('after')
 assert(await p.locator('#kinojoCodeRequestCharacterInput').isVisible())
 assert(await p.locator('#kinojoLoginCodeInput').isVisible())
 assert.equal(await p.locator('#kinojoLoginTitle').innerText(),'패스키 로그인')
 await p.locator('#kKeyHelp').click();await p.waitForTimeout(300)
 if(await p.locator('#kKeyForm').isVisible())throw Error('collapse')
 await p.evaluate(()=>{window.KinojoSupabase={verifyPassKey(){},isPreferred:()=>true};window.KinojoAuthService={verifyPassKey:()=>new Promise(()=>{})}})
 await p.fill('#kinojoLoginCodeInput','QA'+String(Math.floor(Math.random()*9000)+1000));await p.click('#kinojoLoginSubmitBtn');await p.waitForTimeout(200)
 await snap('spin')
 assert.deepEqual(await p.locator('#kinojoLoginSubmitBtn .kinojo-spinner').evaluate(e=>[getComputedStyle(e).borderRadius,getComputedStyle(e).animationName]),['50%','kjLoginSpin'])
 return
 }
 if(!dv)await snap('empty')
 await p.evaluate(active=>{
 const core=window.KinojoSupabaseClientCore
 window.KinojoSupabaseClientCore={...core,async invokeEdgeFunction(n,b){
 if(n==='daevanion-lookup'){await new Promise(r=>setTimeout(r,1400));return {ok:true,className:'검성',name:'테스트',server:'지켈',points:620,active,openCounts:{아리엘:100,아스펠:50,마르쿠탄:125,유스티엘:120}}}
 if(b.action!='guestSkills')return {ok:false}
 const snapshot={ok:true,available:true,detailRefresh:{jobId:'sample',refreshedAt:new Date().toISOString()},profile:{className:'검성',characterName:'테스트'},skillSources:{parts:[{slot:'Ring1',name:'반지',skills:[{name:'예리한 일격',level:1}]},{slot:'Arcana1',name:'활력의 성배',skills:[{name:'예리한 일격',level:3}]}],effects:['예리한 일격 +2','예리한 일격 +2','절단의 맹타 +4'],options:[{name:'예리한 일격',level:1,arcana:false},{name:'예리한 일격',level:3,arcana:true}]},skills:[{name:'예리한 일격',level:18,category:'Active'},{name:'절단의 맹타',level:13,category:'Active'}]}
 return {ok:true,state:'completed',snapshot}
 }}
 },active)
 if(dv){await mount();await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.legacyFrames),0);await snap('empty');assert(await p.isHidden('#compare'))}
 await p.locator('#kjSwitch').click()
 const input=p.locator(dv?'#character':'#arcanaPublicName')
 await input.fill('테스트[지켈]');await input.press('Enter')
 await p.waitForTimeout(760);await snap('progress');if(dv){
   assert(await p.isHidden('#compare'))
   assert.equal(await p.locator('.kjFlow').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)')
   assert(await p.locator('.kjFlow>i').evaluate(e=>getComputedStyle(e).maskImage.includes('linear-gradient')))
 }
 await p.waitForTimeout(1800);await snap('before')
 if(dv){
   await p.locator('#recommend').click()
   await p.locator('#numbers').click()
   await p.mouse.move(0,0);await p.waitForTimeout(350);await snap('after')
   assert.equal(await p.locator('#recommend').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)')
   for(const sel of ['#numbers','.orbGem'])assert.equal(await p.locator(sel).first().evaluate(e=>getComputedStyle(e,'::after').borderRadius),'50%')
   assert(await p.locator('#numbers').evaluate(e=>getComputedStyle(e).backgroundImage.includes('url(')))
   assert.equal(await p.locator('#compare').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)')
   await p.click('#expand');await p.waitForTimeout(350);await snap('viewer')
   assert((await p.locator('#viewer #grid').boundingBox()).width>220)
   return
 }
 const action=p.locator('#kjLoadout #actions .primary')
 console.log(await action.innerText(),await action.isDisabled())
 await p.locator('#kjLoadout #skillList [data-skill="절단의 맹타"][data-level="16"]').click();await p.waitForTimeout(180);await action.click();await p.waitForTimeout(1400);await snap('after')
 const rows=p.locator('#kjLoadout #skillList .analyzed')
 assert.deepEqual(await rows.evaluateAll(rs=>rs.map(r=>[r.children[1].textContent,r.children[2].textContent])),[['13','16'],['18','18']])
 assert(await rows.first().evaluate(e=>e.offsetTop<e.parentNode.offsetTop+e.parentNode.clientHeight))
 for(let i of [1,2]){
 if(app){await p.locator('#kjLoadout #mobileNav button').nth(i).click();await p.waitForTimeout(220);await snap('tab'+i)}
 const panel=i===1?'#ring':'#card'
 const row=p.locator('#kjLoadout '+panel+' .compare:not(.single):has(.optionName)').first()
 assert(await row.evaluate(e=>{
   const x=s=>e.querySelector(s).getBoundingClientRect().x
   return x('.option .optionName')<x('.option .icon') && x('.to .icon')<x('.to .optionName')
 }))
 }
 }finally{await b.close()}
})()
