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
        (!frame||Math.abs(frame.top-(getComputedStyle(window.shellNodes[1]).visibility==="hidden"?top.bottom:sub.bottom))<2&&Math.abs(frame.bottom-player.top)<2);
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
    assert.equal(await p.locator('[data-bgm-play]').evaluate(el=>getComputedStyle(el).borderRadius),'11px');
    const more=p.locator('[data-bgm-more]');
    if(mobile)await menu('아르카나');
    else await p.locator('#kinojoTopNav a').filter({hasText:'아르카나'}).click();

    const lookup=child.getByRole('button',{name:'캐릭터 조회',exact:true});
    await lookup.waitFor();
    await check();
    const measure=()=>p.evaluate(()=>[
      document.querySelector('.kinojo-bgm-page').getBoundingClientRect().height,
      document.querySelector('.kinojo-home-bgm').getBoundingClientRect().top,
      document.documentElement.style.getPropertyValue('--kinojo-bgm-bar-height')
    ]);
    // This fixture blocks all audio. Exercise both paused and playing CSS states.
    // Finish the rejected playlist request first. Its error handler resets data-playing.
    await p.waitForFunction(()=>document.querySelector('[data-bgm-play]')?.disabled===false);
    assert.equal(await p.locator('.kinojo-bgm-lyrics').evaluate(el=>getComputedStyle(el).display),'none');
    await p.locator('[data-bgm-play]').evaluate(el=>el.dataset.playing='true');
    const closed=await measure();
    await more.click();
    await p.waitForFunction(()=>document.querySelector('.kinojo-bgm-slide').clientHeight>=document.querySelector('.bgm-panel').offsetHeight);
    assert.deepEqual(await measure(),closed);
    await p.waitForFunction(()=>{
      const lyrics=document.querySelector('.kinojo-bgm-lyrics').getBoundingClientRect();
      const panel=document.querySelector('.kinojo-bgm-slide').getBoundingClientRect();
      return Math.abs(panel.top-lyrics.bottom-12)<1;
    });
    await p.locator('[data-bgm-play]').evaluate(el=>el.dataset.playing='false');
    await p.emulateMedia({reducedMotion:'reduce'});
    await more.click();
    await p.waitForFunction(()=>document.querySelector('.kinojo-bgm-slide').clientHeight===0);
    assert.deepEqual(await measure(),closed);
    assert.equal(await more.evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
    await p.emulateMedia({reducedMotion:'no-preference'});
    await more.click();
    await p.waitForFunction(()=>document.querySelector('.kinojo-bgm-slide').clientHeight>0);
    if(mobile)await lookup.tap();else await lookup.click();
    assert.equal(await more.getAttribute('aria-expanded'),'false','frame activation folds the options');
    await child.locator('#kjChoice[open]').waitFor();
    await child.locator('#kjChoice .kjX').click();
    assert.equal(await p.evaluate(()=>{
      const child=document.querySelector('.kinojo-bgm-page').contentWindow;
      let count=0;
      child.addEventListener('kinojo:auth-changed',()=>count++);
      window.dispatchEvent(new CustomEvent('kinojo:auth-changed',{detail:{loggedIn:false}}));
      return count;
    }),1);
    if(mobile){
      await p.locator('#drawerToggleBtn').tap();
      const group=p.locator('#kinojoDrawerLegion');
      const toggle=group.locator('summary');
      const links=group.locator('a');
      assert.equal(await toggle.innerText(),'레기온정보');
      assert.equal(await links.first().isVisible(),false);
      await toggle.tap();
      assert.deepEqual(await links.allInnerTexts(),['레기온 순위','레기온 트리','레기온 명부']);
      await toggle.tap();
      assert.equal(await links.first().isVisible(),false);
      await toggle.tap();
      await links.first().tap();
      assert.equal(await group.evaluate(el=>el.open),false);
      assert.equal(await p.locator('#sideDrawer a[href$="/daevanion/"]').textContent(),'데바니온 보드');
      assert.equal(await p.locator('#sideDrawer a[href$="/pet/"]').textContent(),'이해도 시뮬레이터');
    }
    else {
      const toggle=p.locator('#kinojoTopLegionToggle');
      const links=p.locator('#kinojoTopLegionMenu a');
      await toggle.click();
      assert.deepEqual(await links.allInnerTexts(),['레기온 순위','레기온 트리','레기온 명부']);
      await p.locator('#kinojoTopSanctuaryToggle').click();
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      await toggle.click();
      assert.equal(await p.locator('#kinojoTopSanctuaryToggle').getAttribute('aria-expanded'),'false');
      await p.keyboard.press('Escape');
      assert.equal(await links.first().isVisible(),false);
      for(const [i,key] of [[1,'legion-tree'],[2,'legion-roster'],[0,'ranking']]){
        await toggle.click();
        await links.nth(i).click();
        await p.waitForURL('**/'+key+'/');
        await p.locator('#kinojoTopLegionToggle.active').waitFor();
        assert.equal(await links.nth(i).getAttribute('aria-current'),'page');
        assert.equal(await links.first().isVisible(),false);
        if(i===1){
          await child.locator('#legionTreeViewer').waitFor();
          await toggle.click();
          await p.mouse.click(300,350);
          await links.first().waitFor({state:'hidden'});
        }
        if(i===2){
          await p.locator('#kinojoTopNav').getByText('데바니온',{exact:true}).click();
          await p.waitForURL('**/daevanion/');
          await p.locator('#kinojoTopNav a.active[href$="/daevanion/"]').waitFor();
        }
      }
    }
    await child.locator('.kinojo-page-filter > summary').click();
    await child.locator('.kinojo-page-filter-panel:visible').first().waitFor();
    await check();
    await menu('키노조 알리미');
    await child.locator('#dots button').last().click();
    await child.locator('[data-os="1"]:visible').click();
    await child.locator('dialog[open] button').click();
    await check();
    await p.goBack();
    await child.locator('.kinojo-page-filter > summary').waitFor();
    await p.goForward();
    await child.locator('#next').waitFor();
    await menu('명예의 전당');
    await p.waitForURL(start);
    await check();
    await p.goto('https://kinojo.info/alert/');
    await p.locator('#dots button').last().click();
    await p.locator('[data-os="1"]:visible').click();
    await p.locator('dialog[open] button').click();
    assert.ok(await p.locator('[data-os="0"]:visible').isVisible());
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.evaluate(()=>{
      window.shellNodes=['.kinojo-topbar','[data-persistent-bar]','[data-home-bgm]','audio'].map(s=>document.querySelector(s));
      scrollTo(0,document.body.scrollHeight);
    });
    await check();
    await menu('명예의 전당');
    await p.locator('#kinojoFrameRow').getByText('필터').waitFor();
    await check();
    // A visible shell and footer can surround a collapsed Hall content area.
    const hall=child.locator('main > #app');
    await hall.waitFor({state:'visible'});
    assert.ok(await hall.evaluate(el=>{
      const box=el.getBoundingClientRect();
      return Math.min(box.bottom,innerHeight)-Math.max(0,box.top)>100;
    }), 'Hall body must occupy the visible content frame');
    if(mobile && width>=600){
      // Foldable touch layouts expose these links in the drawer only.
      assert.equal(await child.locator('.common-footer').isVisible(),false);
      await p.locator('#drawerToggleBtn').click();
      await p.locator('#sideDrawer [data-page-panel="about"]').click();
    }else{
      await child.locator('.common-footer a').first().click();
    }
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
