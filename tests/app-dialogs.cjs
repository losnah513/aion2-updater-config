const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {isolatePlaywrightPage}=require("./helpers/visitor-traffic.js");
const rootDir=process.cwd();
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
 const page=await browser.newPage({viewport:{width:768,height:892},hasTouch:true})
 page.on('pageerror',e=>console.log('error',e.message))
 const blocked=new Set([...require('node:fs').readFileSync('supabase/migrations/20261230060322_member_read_boundary.sql','utf8')
   .split('];')[0].matchAll(/'(kinojo_\w+)'/g)].map(m=>m[1]))
 assert(blocked.size>=46)
 const calls=[]
 page.on('request',req=>{
   const endpoint=new URL(req.url()).pathname.split('/').pop()
   if(blocked.has(endpoint)||endpoint==='kinojo-member-read'||endpoint==='sanctuary-management')calls.push(endpoint)
 })
 await isolatePlaywrightPage(page)
 await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.fallback():r.abort())
 await page.addInitScript(()=>{localStorage.setItem('kj:prefs',JSON.stringify({server:'지켈'}))})
 await page.goto(base+'/app/')
 console.log(await page.locator('nav').innerText())
 await page.waitForFunction(()=>navigator.serviceWorker?.controller,null,{timeout:45000})

 // A 44px box alone cannot catch the legacy text X behind the vector.
 await page.locator('#kjLogin').tap()
 const login=page.frameLocator('iframe[title="계정"]').locator('#kinojoLoginCloseBtn')
 await login.waitFor({state:'visible',timeout:8000})
 assert.deepEqual(await login.evaluate(e=>[
   e.offsetWidth,e.offsetHeight,getComputedStyle(e).fontSize,
   getComputedStyle(e,'::before').width,getComputedStyle(e).backgroundColor
 ]),[44,44,'0px','22px','rgba(0, 0, 0, 0)'])
 await login.tap()
 await login.waitFor({state:'hidden',timeout:5000})
 for(const i of [1,2,3,1,3,2]){
 await page.locator('nav button').nth(i).tap()
 await page.waitForFunction(route=>[...document.querySelectorAll("iframe")].some(f=>!f.hidden && f.src.includes(route) && f.contentDocument?.querySelector("#kjSwitch")),["","arcana/","board/","pet/"][i])
 let f=page.frames().find(f=>!f.url().includes('account=1')&&f.url().includes(['','arcana/','board/','pet/'][i]))
 console.log(i,page.frames().map(t=>t.url().split('/').slice(3).join('/')),await page.locator('#kjTools').innerText())
 await f.locator('#kjSwitch').click({timeout:4000})
 const dialog=f.locator('#kjChoice[open]')
 await dialog.waitFor({timeout:3000})
 const box=await dialog.evaluate(e=>[e.offsetWidth,e.querySelector('.kjX').offsetHeight,e.querySelector('form button').offsetHeight,e.scrollWidth-e.clientWidth,e.querySelector('.kjFields>button').querySelectorAll('svg').length])
 console.log('modal',box)
 assert.deepEqual(box,[340,44,44,0,1])
 await f.locator('#kjChoice .kjX').tap()
 assert.equal(await dialog.count(),0)
 }

 assert.deepEqual(calls,[], 'Guest app must not depend on member reads')
 }finally{await browser?.close();server.close()}
})
