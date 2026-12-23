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
  const page=await browser.newPage({viewport:{width:1360,height:920}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await isolatePlaywrightPage(page);
  await page.route(/supabase\.co\//,route=>route.request().url().includes('daevanion-lookup')?route.fallback():route.fulfill({json:[]}));
  if (!process.env.DV_LIVE) await page.route('**/functions/v1/daevanion-lookup',r=>r.fulfill({json:{ok:true,className:'권성',name:'테스트',server:'지켈',points:1,active:[[98],[],[],[],[]]}}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/daevanion/');
  await page.waitForSelector('#workspace:visible');
  async function empty(){
    assert(await page.locator('.prompt').isVisible());
    assert.equal(await page.locator('#jobs button:disabled').count(),9);
    assert.equal(await page.locator('#jobs [aria-pressed=true],#tabs button,#grid g').count(),0);
    assert.equal(await page.locator('#points').inputValue(),'');
    assert(await page.locator('#points').isDisabled());
    assert(await page.locator('#mode').isHidden());
    assert(await page.locator('#compare').isHidden());
  }
  await empty();
  await page.fill('#character','형식오류');
  await page.click('#submit');
  await empty();
  assert.equal(await page.locator('#sideDrawer a[href="/daevanion/"]').count(),1);
  for(const w of [1360,390,768,320]){
    await page.setViewportSize({width:w,height:920});
    await page.waitForTimeout(200);
    const size=await page.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('.prompt').getBoundingClientRect().width,document.querySelector('#jobs').getBoundingClientRect().top]);
    console.log(w,size);
    if(process.env.DV_SHOTS)await page.screenshot({path:'../dv'+w+'.png'});
    assert(size[0]<=w+1&&size[1]>220);
  }
  await page.setViewportSize({width:1360,height:920});
  await page.locator('#character').fill(process.env.DV_LIVE||'테스트[지켈]');
  await page.locator('#submit').click();
  await page.waitForFunction(()=>!document.querySelector('#submit').disabled,null,{timeout:45000});
  assert(await page.locator('#compare').isVisible(),await page.locator('#status').textContent());
  assert.equal(await page.getAttribute('#current','aria-pressed'),'true');
  assert.equal(await page.locator('#jobs [aria-pressed=true]').count(),1);
  if(!process.env.DV_LIVE) {
    assert.equal(await page.textContent('#classLabel'),'권성');
    assert.equal(await page.locator('#grid .active[data-cell="98"]').count(),1);
  }
  console.log(await page.locator('#classLabel').textContent(),await page.locator('#summary').textContent());
  if(!process.env.DV_LIVE)assert.equal(await page.locator('#points').inputValue(),'1');
  assert.equal(await page.locator('#grid g').count(),153);
  assert.equal(await page.locator('#grid image').count(),153);
  await page.waitForFunction(()=>document.querySelectorAll('#grid g.loaded').length===153,null,{timeout:15000});
  assert.equal(await page.textContent('#status'),'');
  for(const [width,height] of [[1920,902],[1366,768],[390,844]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(200);
    const {top,bottom}=await page.locator('#grid').evaluate(el=>el.getBoundingClientRect().toJSON());
    console.log('board',width,height,top,bottom);
    assert(bottom<=height-47);
    if(process.env.DV_SHOTS)await page.screenshot({path:'../dvboard'+width+'.png'});
  }
  await page.locator('#points').fill('0');assert.equal(await page.locator('#grid .active').count(),1);
  await page.locator('#quick button').last().click();
  await page.selectOption('#mode','0');
  for(let b of await page.locator('#tabs button').all()){await b.click();assert.equal(await page.locator('#grid .active.Unique').count(),8)}
  await page.click('#current');
  await page.click('#recommend');
  await page.fill('#character','');
  await empty();
  assert.equal(await page.inputValue('#character'),'');
  if(!process.env.DV_LIVE){
    await page.fill('#character','테스트[지켈]');
    await page.click('#submit');
    await page.waitForSelector('#compare:visible');
    await page.fill('#character','다른이름');
    await empty();
  }
  assert.deepEqual(errors,[]);
 } catch(e){ console.error(e);process.exitCode=1 }
 finally{await browser?.close();server.close()}
});
