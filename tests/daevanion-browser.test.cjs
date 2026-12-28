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
  const page=await browser.newPage({hasTouch:true,viewport:{width:1360,height:920}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await isolatePlaywrightPage(page);
  await page.route(/supabase\.co\//,route=>route.request().url().includes('daevanion-lookup')?route.fallback():route.fulfill({json:[]}));
  if (!process.env.DV_LIVE) await page.route('**/functions/v1/daevanion-lookup',r=>r.fulfill({json:{ok:true,className:'권성',name:'테스트',server:'지켈',points:1,active:[[98],[],[],[],[]]}}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/daevanion/');
  await page.waitForSelector('#workspace:visible');
  async function empty(){
    assert(await page.locator('.prompt').isVisible());
    assert.equal(await page.locator('#jobs').count(),0);
    assert.equal(await page.locator('#tabs button,#grid g').count(),0);
    assert.equal(await page.locator('#points').inputValue(),'');
    assert(await page.locator('#points').isDisabled());
    assert.deepEqual(await page.locator('#tabs span').allTextContents(),require('../daevanion/data/boards.json').map(b=>b.name));
    assert.equal(await page.locator('#tabs .orbGem').count(),5);
    assert(await page.isVisible('#resetPlaceholder'));
    assert(await page.isDisabled('#resetPlaceholder'));
    assert(await page.isVisible('#expand'));
    assert(await page.isHidden('#compare'));
    if(await page.isVisible('#dvSync')) assert.match(await page.textContent('#dvSync'),/재시도/);
  }
  const sizes=[[1920,910],[1280,664],[1302,862],[375,667],[1920,902],[1366,768],[1024,768],[768,920],[390,844],[320,800]];
  const initial=new Map();
  async function layout(width,height){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(150);
    return page.evaluate(()=>Object.fromEntries(['.settings section','.panels','.board','#grid'].map(selector=>{
      const {width,height,top}=document.querySelector(selector).getBoundingClientRect();
      return [selector,[width,height,top]];
    })));
  }
  for(const [w,h] of sizes) initial.set(w+"x"+h,await layout(w,h));
  await empty();
  for(const selector of ['#tabs span','.prompt b']){
    const target=page.locator(selector).first();
    await target.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const rect=await target.boundingBox();
    await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
    await page.locator('#kjChoice[open] .kjX').click();
  }
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  const before=await page.locator('.settings section').first().boundingBox();
  if(!await page.isVisible('#character'))await page.click('#kjSwitch');
  await page.fill('#character','형식오류');
  await page.click('#submit');
  await empty();
  assert(await page.locator('#lookupNotice').isVisible());
  assert.deepEqual(await page.locator('.settings section').first().boundingBox(),before);
  await page.click('#noticeClose');
  assert(await page.locator('#lookupNotice').isHidden());
  if(!process.env.DV_LIVE){
    await page.route('**/functions/v1/daevanion-lookup',async route=>{
      await new Promise(resolve=>setTimeout(resolve,500));
      await route.fulfill({json:{ok:false,message:'해당 서버에 일치하는 캐릭터가 없습니다.'}});
    },{times:1});
    if(!await page.isVisible('#character'))await page.click('#kjSwitch');
  await page.fill('#character','테스트[지켈]');
    await page.press('#character','Enter');
    await page.waitForSelector('#lookupNotice[open]');
    assert.deepEqual(await page.locator('.settings section').first().boundingBox(),before);
    await page.waitForFunction(()=>!document.querySelector('#submit').disabled);
    assert(await page.locator('#lookupNotice').isVisible());
    assert.deepEqual(await page.locator('.settings section').first().boundingBox(),before);
    await page.keyboard.press('Escape');
    await empty();
  }
  assert.equal(await page.locator('#sideDrawer a[href="/daevanion/"]').count(),1);
  if(!await page.isVisible('#character'))await page.click('#kjSwitch');
  await page.fill('#character','');
  for(const w of [1360,390,768,320]){
    await page.setViewportSize({width:w,height:920});
    await page.waitForTimeout(200);
    const field=await page.locator('#search').boundingBox();
    const action=await page.locator('#submit').boundingBox();
    assert.equal(await page.textContent('#submit'),'조회');
    assert(action.x>field.x && action.x+action.width<field.x+field.width && action.y>=field.y && action.y+action.height<=field.y+field.height);
    const size=await page.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('.prompt').getBoundingClientRect().width,document.querySelector('#workspace').getBoundingClientRect().top]);
    console.log(w,size);
    if(process.env.DV_SHOTS)await page.screenshot({path:'../dv'+w+'.png'});
    assert(size[0]<=w+1&&size[1]>220);
  }
  await page.setViewportSize({width:1360,height:920});
  await page.locator('#character').fill(process.env.DV_LIVE||'테스트[지켈]');
  await page.locator('#submit').click();
  await page.waitForFunction(()=>!document.querySelector('#submit').disabled,null,{timeout:45000});
  assert(await page.locator('#lookupNotice').isHidden());
  assert(await page.locator('#compare').isVisible(),await page.locator('#status').textContent());
  assert.equal(await page.getAttribute('#current','aria-pressed'),'true');
  for (const mode of ['recommend','current']) {
    await page.click('#'+mode);
    await page.waitForFunction(id=>{
      const active=document.querySelector('#compare [aria-pressed=true]');
      const idle=document.querySelector('#compare [aria-pressed=false]');
      return active?.id===id && idle && getComputedStyle(active).backgroundColor!==getComputedStyle(idle).backgroundColor &&
        getComputedStyle(active).color!==getComputedStyle(idle).color && !active.querySelector('canvas');
    },mode,{timeout:3000});
  }
  assert.equal(await page.locator('.panelToggle[aria-expanded=true]').getAttribute('aria-controls'),'settingsBody');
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
  const tab=idx=>page.locator('#tabs button').nth(idx);
  const aligned=idx=>page.waitForFunction(i=>{
    const tabs=document.querySelector('#tabs'),b=tabs.children[i],css=getComputedStyle(tabs.querySelector('canvas.kj-field'));
    return b.hasAttribute('data-lit') && Math.abs(new DOMMatrix(css.transform).m41-b.offsetLeft)<1
      && css.backgroundImage===getComputedStyle(document.querySelector('#dvHero')).backgroundImage;
  },idx);
  await aligned(0);
  await tab(4).hover();
  await aligned(4);
  assert.equal(await tab(0).getAttribute('aria-pressed'),'true');
  await page.mouse.move(1,1);
  await aligned(0);
  const initialNode=await page.locator('#grid g.active').first().elementHandle();
  await tab(1).click();
  await aligned(1);
  assert.equal(await tab(1).getAttribute('aria-pressed'),'true');
  await tab(0).click();
  await aligned(0);
  assert.ok(await initialNode.evaluate(node=>node.isConnected));
  const effects=page.locator('.orbSide .orbEffects');
  await effects.locator('.orbSwitch button').nth(1).click();
  await page.waitForFunction(()=>document.querySelector('.orbSide .orbEffects')?.hasAttribute('data-more-below'));
  assert.equal(await effects.evaluate(e=>getComputedStyle(e).scrollbarWidth),'none');
  await effects.evaluate(e=>e.scrollTop=e.scrollHeight);
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.orbSide .orbEffects')).maskImage==='none');
  await effects.locator('.orbSwitch button').first().click();
  async function gestures(){
    const grid=page.locator('#grid');
    const rect=await grid.boundingBox(), x=Math.round(rect.x+rect.width*.53), y=rect.y+rect.height*.5;
    const view=()=>grid.evaluate(g=>{const {x,y,width}=g.viewBox.baseVal;return {x,y,width}});
    await page.mouse.move(x,y);
    // Zoom past the horizontal fit limit before checking pointer anchoring.
    await page.mouse.wheel(0,-640);
    await page.waitForFunction(()=>document.querySelector('#grid').viewBox.baseVal.width<510);
    const zoom=await view();
    if(!await page.locator('#viewer').isVisible()){
      const last=await page.locator('#tabs button').last().boundingBox();
      assert(last.x+last.width<=(await page.locator('#zoom').boundingBox()).x);
      assert(await page.isHidden('#resetPlaceholder'));
    }
    const anchor=.5+(x-rect.x-rect.width/2)/Math.min(rect.width,rect.height);
    assert(Math.abs(zoom.x+zoom.width*anchor-510*anchor)<.1);
    await page.mouse.down();
    await page.mouse.move(x+40,y+30,{steps:5});
    await page.mouse.up();
    assert((await view()).x<zoom.x);
    assert(await page.locator('#nodeTip').isHidden());
    await page.mouse.wheel(0,-3000);
    await page.waitForFunction(()=>document.querySelector('#grid').viewBox.baseVal.width===127.5);
    await page.mouse.wheel(0,3000);
    await page.waitForFunction(()=>document.querySelector('#grid').viewBox.baseVal.width===510);
    await page.mouse.dblclick(x,y);
    assert.equal((await view()).width,255);
    await page.click('#zoom');
    assert.deepEqual(await view(),{x:0,y:0,width:510});
    const session=await page.context().newCDPSession(page);
    const touch=(type,d)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:x-d,y,id:1},{x:x+d,y,id:2}]:[]});
    await touch('touchStart',30);
    await touch('touchMove',65);
    await touch('touchEnd');
    await page.waitForFunction(()=>document.querySelector('#grid').viewBox.baseVal.width<270);
    await page.click('#zoom');
    await session.detach();
  }
  async function tooltip(touch,position){
    const node=page.locator('#grid [data-cell="'+position+'"]'), tip=page.locator('#nodeTip');
    const summary=await page.textContent('#info');
    await node.scrollIntoViewIfNeeded();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    // Keep the emulated mouse off the enlarged grid during touch tests.
    if(touch){await page.mouse.move(1,1);await node.tap()}else await node.hover();
    await tip.waitFor({state:'visible',timeout:2000});
    const box=await tip.boundingBox(), anchor=await node.boundingBox(), view=page.viewportSize();
    assert.equal(await page.textContent('#nodeTip strong'),(await node.getAttribute('aria-label')).split(' · ')[0]);
    assert.equal(await page.textContent('#info'),summary);
    assert(box.x>=0 && box.y>=0 && box.x+box.width<=view.width+1 && box.y+box.height<=view.height+1);
    assert(box.x>=anchor.x+anchor.width || box.x+box.width<=anchor.x || box.y>=anchor.y+anchor.height || box.y+box.height<=anchor.y);
    if(touch)await page.locator('.stage .line').tap();else await page.mouse.move(2,2);
    assert(await tip.isHidden());
  }
  for(const [width,height] of sizes){
    const actual=await layout(width,height);
    const heading=await page.locator('.dv-heading').boundingBox();
    const switcher=await page.locator('#kjSwitch').boundingBox();
    assert(switcher.x+switcher.width<=heading.x+heading.width+1);
    assert(await page.isDisabled('#dvSync'));
    const orbit=await page.locator('#workspace.orbWeb').count();
    if(orbit){
      const player=await page.locator('[data-home-bgm]').first().boundingBox()
      const grid=await page.locator('#grid').boundingBox()
      const tabs=await page.locator('#tabs').boundingBox()
      assert(tabs.y+tabs.height<=grid.y+1 || tabs.x+tabs.width<=grid.x+1)
      assert(grid.y+grid.height<=(player?.y??height)+1,JSON.stringify({width,height,grid,player}))
      assert.equal(await page.locator('#tabs button').count(),5)
      assert.equal(await page.locator('.orbSide:visible').count(),width>=600?1:0)
      const settings=width>=600?'.effectHead .orbShortcut':'.orbBar .orbShortcut'
      assert(await page.isVisible(settings))
      const reset=await page.locator('#resetPlaceholder').boundingBox()
      assert(reset && tabs.x+tabs.width<=reset.x && Math.abs(reset.height-tabs.height)<1)
    }else if(width>=931){
      const bottom=await page.evaluate(()=>parseFloat(getComputedStyle(document.body).paddingBottom));
      assert(Math.abs(actual['.board'][1]+actual['.board'][2]-(height-bottom-4))<1);
    }
    const tabs=await page.locator('#tabs').boundingBox();
    const boardGrid=await page.locator('#grid').boundingBox();
    // The shared player height affects the board's container query.
    const sideTabs=await page.locator('.board').evaluate(el=>{
      const css=getComputedStyle(el);
      const w=el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
      const h=el.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom);
      return w>=640 && h>=380 && w/h>=1.1;
    });
    if(!orbit&&sideTabs){
      const expand=await page.locator('#expand').boundingBox();
      const legend=await page.locator('.legend').boundingBox();
      assert(tabs.x+tabs.width<boardGrid.x && expand.x+expand.width<boardGrid.x);
      assert(expand.y+expand.height<legend.y || expand.x+expand.width<legend.x);
      if(width===1920 && height===910)assert(boardGrid.width>=actual['.board'][1]-32);
    }else{
      assert(tabs.y+tabs.height<=boardGrid.y+1 || tabs.x+tabs.width<=boardGrid.x+1);
    }
    const [w,h]=actual['#grid'];
    const stage=await page.locator('.stage').boundingBox();
    assert(w<=stage.width+1 && w>0 && h>0);
    if(orbit){
      assert(Math.abs(w-(await page.locator('.stage .viewport').boundingBox()).width)<2);
      assert(await page.locator('#grid').evaluate(g=>Math.abs(g.getScreenCTM().a-g.getScreenCTM().d)<.001));
    }
    assert(actual['#grid'][2]>=0 && actual['#grid'][2]+h<=height-56,'all 15 rows above the music bar');
    if(width>640)assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
    if(orbit){
      const first=initial.get(width+"x"+height)['.board']
      assert(Math.abs(first[0]-actual['.board'][0])<1)
      assert(await page.isVisible('.orbShortcut'))
    }else for(const [key,rect] of Object.entries(actual)){
      assert(rect.every((x,i)=>Math.abs(x-initial.get(width+"x"+height)[key][i])<1),width+'px '+key+' moved: '+initial.get(width+"x"+height)[key]+' -> '+rect);
    }
    console.log(width,'stable panels, board width',w);

    if(orbit && [1302,1366,390].includes(width)){
      await page.click('.orbShortcut')
      assert(await page.isVisible('.orbSettings[open] #points'))
      assert.equal(await page.locator('#points').evaluate(e=>!!e.closest('[inert]')),false)
      await page.click('.orbClose')
      assert(await page.isHidden('.orbSettings'))
    }
    if(!orbit && width===1302){
      const motion=await page.evaluate(async()=>{
        const section=id=>document.getElementById(id).closest('section');
        const h=()=>section('settingsBody').offsetHeight;
        const start=h();
        section('unique').querySelector('button').click();
        const animation=section('settingsBody').getAnimations()[0];
        animation.pause();
        animation.currentTime=110;
        const mid=h();
        animation.play();
        await animation.finished;
        return [start,mid,h()];
      });
      assert(motion[0]>motion[1] && motion[1]>motion[2]);
      await page.click('[aria-controls="settingsBody"]');
      await page.waitForFunction(()=>!document.querySelector('.panels').getAnimations({subtree:true}).length);
    }
    if(!orbit && (width===1366 || width===390)){
      for(const id of ['skills','common','helpBody','unique']){
        await page.click('[aria-controls="'+id+'"]');
        assert.equal(await page.locator('.panelToggle[aria-expanded=true]').count(),1);
        assert(await page.locator('#'+id).isVisible());
      }
      await page.waitForFunction(()=>!document.querySelector('.panels').getAnimations({subtree:true}).length);
      const list=page.locator('#unique');
      assert(await list.evaluate(el=>el.scrollHeight>el.clientHeight && getComputedStyle(el).scrollbarWidth==='none'));
      const start=await page.locator('#grid').boundingBox();
      await list.evaluate(el=>el.scrollTop=el.scrollHeight);
      assert(await list.evaluate(el=>el.scrollTop>0));
      assert.deepEqual(await page.locator('#grid').boundingBox(),start);
      await page.click('[aria-controls="settingsBody"]');
      await page.waitForFunction(()=>!document.querySelector('.panels').getAnimations({subtree:true}).length);
    }
    if(width===1366)await gestures();
    await tooltip(width<=768,1);
    await tooltip(width<=768,113);
    await tooltip(width<=768,225);
    await page.click('#expand');
    await page.waitForTimeout(250);
    const modal=await page.locator('#viewer').boundingBox();
    const grid=await page.locator('#grid').boundingBox();
    assert(grid.width>w && grid.y>=0 && grid.y+grid.height<=height+1,JSON.stringify({width,height,grid,w}));
    if(width<=768)assert(Math.abs(modal.height-height)<0.01);
    assert(await page.evaluate(()=>document.querySelector('#viewer').scrollWidth<=document.querySelector('#viewer').clientWidth));
    if(width===1366)await gestures();
    if(process.env.DV_SHOTS)await page.screenshot({path:'../dvmodal'+width+'.png'});
    await tooltip(width<=768,113);
    await page.click('#zoom');
    await page.mouse.move(1,1);
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#grid').evaluate(g=>g.viewBox.baseVal.width),255);
    await tooltip(width<=768,113);
    if(width>768)await page.keyboard.press('Escape');else await page.click('#collapse');
    assert(await page.locator('#viewer').isHidden());
    assert.equal(await page.getAttribute('#current','aria-pressed'),'true');
    if(process.env.DV_SHOTS)await page.screenshot({path:'../dvboard'+width+'.png'});
  }
  await page.setViewportSize({width:1360,height:920});
  if(await page.isVisible('.orbShortcut'))await page.click('.orbShortcut');
  await page.locator('#points').fill('0');assert.equal(await page.locator('#grid .active').count(),1);
  await page.locator('#quick button').last().click();
  await page.selectOption('#mode','0');
  if(await page.isVisible('.orbClose'))await page.click('.orbClose');
  for(let b of await page.locator('#tabs button:not(.orbSpecial)').all()){await b.click();assert.equal(await page.locator('#grid .active.Unique').count(),8)}
  await page.check('#numbers');
  await page.click('#expand');
  await page.locator('#tabs button').first().click();
  assert(await page.locator('#grid text').count()>0);
  await page.click('#collapse');
  assert(await page.isChecked('#numbers'));
  assert.equal(await page.locator('#tabs button').first().getAttribute('aria-pressed'),'true');
  await page.click('#current');
  await page.click('#recommend');
  if(!await page.isVisible('#character'))await page.click('#kjSwitch');
  await page.fill('#character','');
  assert(await page.isVisible('#compare'));
  assert.equal(await page.inputValue('#character'),'');
  if(!process.env.DV_LIVE){
    if(!await page.isVisible('#character'))await page.click('#kjSwitch');
  await page.fill('#character','테스트[지켈]');
    await page.click('#submit');
    await page.waitForSelector('#compare:visible');
    if(!await page.isVisible('#character'))await page.click('#kjSwitch');
  await page.fill('#character','다른이름');
    await page.keyboard.press('Escape');
    assert(await page.isVisible('#compare'));
  }
  assert.deepEqual(errors,[]);
 } catch(e){ console.error(e);process.exitCode=1 }
 finally{await browser?.close();server.close()}
});
