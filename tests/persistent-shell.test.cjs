const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
async function test(browser,width){
  const mobile=width<1000;
  const p=await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,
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
  const start='https://kinojo.info/'+(mobile?'m/':'')+'hof/';
  await p.goto(start);
  await p.evaluate(()=>{window.shellNodes=['.kinojo-topbar','[data-persistent-bar]','[data-home-bgm]','audio'].map(s=>document.querySelector(s))});
  const check=async()=>{
    await p.waitForFunction(()=>{
      const [top,sub,player]=window.shellNodes.map(n=>n.getBoundingClientRect());
      const frame=document.querySelector('.kinojo-bgm-page:not([hidden])')?.getBoundingClientRect();
      return top.y===0&&Math.abs(sub.y-top.bottom)<2&&Math.abs(player.bottom-innerHeight)<2&&
        (!frame||Math.abs(frame.top-sub.bottom)<2&&Math.abs(frame.bottom-player.top)<2);
    });
    assert.ok(await p.evaluate(()=>window.shellNodes.every(n=>n&&n.isConnected)));
  };
  const menu=async label=>{
    await p.locator('#drawerToggleBtn').click();
    await p.locator('#sideDrawer nav a').filter({hasText:label}).first().click();
  };
  const child=p.frameLocator('.kinojo-bgm-page');
  try{
    await check();
    if(mobile)await menu('ARCANA');
    else await p.locator('#kinojoTopNav a').filter({hasText:'아르카나'}).click();
    const row=p.locator('#kinojoFrameRow');
    await row.locator('button').first().waitFor();
    await check();
    if(mobile){
      await row.getByText('클래스 선택').click();
      await child.locator('#arcanaMobileClassDialog [data-class-key="cleric"]').click();
    }else await row.getByText('치유성').click();
    assert.equal(await p.evaluate(()=>{
      const child=document.querySelector('.kinojo-bgm-page').contentWindow;
      let count=0;
      child.addEventListener('kinojo:auth-changed',()=>count++);
      window.dispatchEvent(new CustomEvent('kinojo:auth-changed',{detail:{loggedIn:false}}));
      return count;
    }),1);
    await menu('레기온 순위');
    await row.getByText('필터').click();
    await child.locator('.kinojo-page-filter-panel:visible').first().waitFor();
    await check();
    await menu('키노조 알리미');
    await child.locator('#apk').waitFor();
    assert.equal(await child.locator('#apk').isEnabled(),mobile);
    assert.equal(await child.locator('.apple').getAttribute('href'),'/app/');
    await check();
    await p.goBack();
    await row.getByText('필터').waitFor();
    await p.goForward();
    await child.locator('#apk').waitFor();
    await menu('명예의 전당');
    await p.waitForURL(start);
    await check();
    await p.goto('https://kinojo.info/alert/');
    await p.evaluate(()=>{
      window.shellNodes=['.kinojo-topbar','[data-persistent-bar]','[data-home-bgm]','audio'].map(s=>document.querySelector(s));
      scrollTo(0,document.body.scrollHeight);
    });
    await check();
    await menu('명예의 전당');
    await row.getByText('필터').waitFor();
    await check();
    await child.locator(".common-footer a").first().click();
    await p.locator("#drawerPagePanel.open").waitFor();
    await p.locator("#drawerPageCloseBtn").click();
    assert.deepEqual(errors,[]);
    console.log('PASS',width);
  }catch(e){
    console.log(p.url(),errors,await p.evaluate(()=>[window.shellNodes.map(n=>n?.tagName),document.querySelector('#kinojoFrameRow')?.innerText]));
    throw e;
  }finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try{for(const width of [390,728,1440])await test(b,width)}
  finally{await b.close()}
})();
