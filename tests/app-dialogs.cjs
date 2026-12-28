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
 await isolatePlaywrightPage(page)
 await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.fallback():r.abort())
 await page.addInitScript(()=>{localStorage.setItem('kj:prefs',JSON.stringify({server:'지켈'}))})
 await page.goto(base+'/app/')
 console.log(await page.locator('nav').innerText())
 await page.waitForFunction(()=>navigator.serviceWorker?.controller,null,{timeout:45000})

 for(const i of [1,2,3,1,3,2]){
 await page.locator('nav button').nth(i).tap()
 await page.waitForFunction(route=>[...document.querySelectorAll("iframe")].some(f=>!f.hidden && f.src.includes(route) && f.contentDocument?.querySelector("#kjSwitch")),["","arcana/","board/","pet/"][i])
 let f=page.frames().find(f=>f.url().includes(['','arcana/','board/','pet/'][i]))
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

 }finally{await browser?.close();server.close()}
})
