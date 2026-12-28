const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:344,height:882}});
    await isolatePlaywrightPage(page);
    await page.route('**/*',r=>r.abort());
    await page.setContent('<meta name="viewport" content="width=device-width"><main><input value="keep"></main><aside inert></aside>');
    for(const type of ['css','js']){
      const file=path.resolve(__dirname,'../ui/kinojo-unified.'+type);
      if(type==='css')await page.addStyleTag({path:file});
      else await page.addScriptTag({path:file});
    }
    const session=await page.context().newCDPSession(page);
    const set=(width,height,landscape,screenWidth=width,screenHeight=height)=>
      session.send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:2,
        screenWidth,screenHeight,screenOrientation:landscape?{type:'landscapePrimary',angle:90}:{type:'portraitPrimary',angle:0}});
    const guide=page.locator('#kj-rotate');
    const check=async visible=>{
      await guide.waitFor({state:visible?'visible':'hidden',timeout:3000});
      assert.equal(await page.locator('main').evaluate(el=>el.inert),visible);
      assert.ok(await page.locator('aside').first().evaluate(el=>el.inert));
    };
    for(const [w,h] of [[344,882],[390,844]]){
      for(let i=0;i<3;i++){
        await set(w,h,false);
        await check(false);
        // Let even the trailing resize timer expire before the physical rotation.
        await set(h,w,false,w,h);
        await page.waitForTimeout(400);
        await check(false);
        await set(h,w,true);
        await check(true);
        await page.evaluate(()=>document.body.append(document.createElement('button')));
        assert.ok(await page.locator('button').last().evaluate(el=>el.inert));
        await set(w,h,false);
        await check(false);
        assert.ok(await page.locator('button').evaluateAll(items=>items.every(el=>!el.inert)));
      }
      await set(w,250,false,w,h);
      await page.waitForTimeout(350);
      await check(false);
    }
    await page.evaluate(()=>{
      const dialog=document.createElement('dialog');
      dialog.innerHTML='<input value="lookup">';
      document.body.append(dialog);
      dialog.showModal();
    });
    await set(844,390,true);
    await check(true);
    assert.ok(await guide.evaluate(el=>el.matches(':popover-open')));
    await set(390,844,false);
    await check(false);
    assert.equal(await page.locator('dialog[open] input').inputValue(),'lookup');
    await page.evaluate(()=>document.querySelector('dialog').close());
    await set(810,696,true);
    await page.waitForTimeout(350);
    await check(false);
    assert.equal(await page.locator('main input').inputValue(),'keep');
    await set(844,390,true);
    await check(true);
    await page.evaluate(()=>{document.body.innerHTML='<main class="admin-access-block"><button>Login</button></main>'});
    await page.waitForSelector('#kj-rotate:popover-open');
    assert.equal(await page.locator('#kj-rotate').count(),1);
    assert.ok(await page.locator('main').evaluate(el=>el.inert));
    await set(390,844,false);
    await guide.waitFor({state:'hidden',timeout:3000});
    assert.ok(await page.locator('main').evaluate(el=>!el.inert));
    console.log('Delayed orientation, keyboard, unfolded screen and inert restoration passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
