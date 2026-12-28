const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic.js');
const rootDir=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{
  let relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(relative.endsWith('/'))relative+='index.html';
  const file=path.resolve(rootDir,'.'+relative);
  if(!file.startsWith(rootDir+path.sep)){res.writeHead(403).end();return;}
  const type={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';
  try{
    const body=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':type}).end(body);
  }catch{res.writeHead(404).end();}
});
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
 const base='http://127.0.0.1:'+server.address().port
 for (const platform of ['web','app','pc']){
 const page=await browser.newPage({hasTouch:platform!=='pc',viewport:platform==='pc'?{width:1440,height:900}:{width:768,height:892}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await isolatePlaywrightPage(page)
 await page.route('**/*',async r=>{
   if(r.request().url().startsWith(base+'/'))return r.fallback()
   if(r.request().url().endsWith('/functions/v1/kinojo-member-profile')){
    return r.fulfill({json:{ok:true,characters:[{characterName:'테스트',serverName:'지켈',className:'살성'}]}})
   }
   if(r.request().url().endsWith('/functions/v1/character-detail-refresh')){
    const body=r.request().postDataJSON()
    assert.equal(body.action,'arcanaPreview')
    if(process.env.PET_LIVE){
     const cfg=require('../config.json').supabase
     const data=JSON.parse(require('node:child_process').execFileSync('curl',['-fsS','--max-time','20',cfg.url+'/functions/v1/character-detail-refresh','-H','apikey: '+cfg.publishableKey,'-H','Content-Type: application/json','-d',JSON.stringify(body)]))
     assert.equal(data.snapshot.profile.className,'검성')
     return r.fulfill({json:data,headers:{'access-control-allow-origin':'*','content-type':'application/json'}})
    }
    return r.fulfill({json:{ok:true,snapshot:{profile:{characterName:body.name,serverName:body.server,className:'검성'}}}})
   }
   return r.fulfill({json:[]})
 })
 page.setDefaultTimeout(4500)
 await page.goto(base+(platform==='app'?'/pet/view.html':'/pet/'))
 await page.waitForTimeout(450)
 const f=platform==='app'?page.mainFrame():page.frames().find(f=>f.url().includes('view.html'))
 console.log(platform,errors,await page.evaluate(()=>[...document.querySelectorAll('.kj-page-label,#kinojoTopNav a,#petView')].map(e=>[e.textContent.trim(),e.offsetWidth,e.offsetHeight])))
 assert(f)
 if(platform!=='app')assert.equal(await page.locator('#kinojoTopNav a[href*=pet],#kinojoTopNav a.active').last().textContent(),'이해도')
 if(platform==='web'){
  await page.evaluate(()=>KinojoAuth.getToken=()=>'fixture-session')
  await f.locator('#kjSwitch').click()
  await f.locator('#dvMine').click()
  await page.locator('#arcanaImportDialog .picker-select').click()
  assert.match(await f.locator('#identity').textContent(),/테스트.*살성/)
  assert.deepEqual(await f.locator('.fields input').evaluateAll(a=>a.map(i=>i.value)),['','','',''])
 }
 await f.locator('#kjSwitch').click()
 await f.locator('#lookup input').fill('청소기[지켈]')
 await f.locator('#lookup button').click()
 await f.waitForFunction(()=>document.querySelector('#identity').textContent.includes('청소기'),null,{timeout:24000}).catch(async e=>{console.log(await f.locator('#lookupInfo').textContent());throw e})
 await f.evaluate(()=>{
  const fill=(id,value)=>{let el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input'))}
  ;[49.1,25.1,23.5,1].forEach((v,i)=>fill('v'+i,v));fill('bar',6)
  document.querySelector('#axes button:nth-child(4)').click()
 })
 assert.match(await f.locator('#hero').textContent(),/0.094/)
 await f.locator('#plus').click();await f.locator('#plus').click()
 assert.match(await f.locator('#hero').textContent(),/유지/)
 const sizes=platform==='pc'?[[1920,910],[1366,768],[1280,720]]:[[768,785],[892,660],[784,794],[872,690],[816,530],[616,710],[752,730],[835,655],[344,840],[840,344],[390,844],[844,390],[768,785]]
 for(const [w,h] of sizes){
 await page.setViewportSize({width:w,height:h})
 await page.waitForTimeout(330)
 const [width,height,dx,dy,locked,keep]=await f.evaluate(()=>[innerWidth,innerHeight,document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight,document.querySelector('#kj-rotate').open,document.querySelector('#hero').textContent.includes('유지')])
 assert(dx<=0&&(dy<=0||Math.min(w,h)<600)&&locked===(w>h&&h<600)&&keep,JSON.stringify({platform,w,h,width,height,dx,dy,locked,keep}))
 }
 assert.deepEqual(errors,[])
 await page.close()
 }
 }catch(err){console.error(err);process.exitCode=1}finally{await browser?.close();server.close()}
})
