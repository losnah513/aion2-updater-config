const { chromium } = require('playwright')
const { isolatePlaywrightPage } = require('./helpers/visitor-traffic')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path')
const dir = process.env.KJ_REVIEW
async function verify(browser) {
  const viewport = {width:1360, height:800}
  const p = await browser.newPage({viewport, serviceWorkers:'block',
    recordVideo: dir ? {dir, size:viewport} : undefined})
  await isolatePlaywrightPage(p)
  await p.route('**/*', route => {
    const url = new URL(route.request().url())
    const file = path.join(process.cwd(), decodeURIComponent(url.pathname), url.pathname.endsWith('/')?'index.html':'')
    if (url.hostname !== 'localhost' || !file.startsWith(process.cwd()+path.sep) ||
        !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort()
    return route.fulfill({path:file})
  })
  // Headless recordings omit the OS cursor. Mark the real pointer position for review.
  if (dir) await p.addInitScript(()=>{
    window.addEventListener('pointermove', e=>{
      let dot = document.getElementById('test-pointer')
      if (!dot) {
        dot = document.createElement('div')
        dot.id = 'test-pointer'
        dot.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:12px;height:12px;border-radius:50%;border:2px solid white;background:#f18128;box-shadow:0 1px 5px #3346'
        document.body.append(dot)
      }
      dot.style.left = e.clientX-7+'px'
      dot.style.top = e.clientY-7+'px'
    },true)
  })
  p.setDefaultTimeout(5000)
  const wait = ms => p.waitForTimeout(ms)
  const offset = () => p.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--kj-star-x')) || 0)
  for (const page of ['daevanion/', 'arcana/', 'sanctuary/', 'ranking/', 'home.html','app/']) {
    await p.goto('http://localhost:45001/'+page)
    await wait(600)
    assert(await p.evaluate(()=>window.kjStarMotion))
    if (page === 'home.html') {
      const star = p.locator('.bgm-sky canvas.kj-field').first()
      const translation = () => star.evaluate(el=>el.toDataURL().slice(-256))
      const initial = await translation()
      await p.mouse.move(1335,710)
      await wait(450)
      assert(await offset() > 24)
      assert.notEqual(initial,await translation())
      assert.equal(await p.locator('.bgm-sky i').count(),0)
      continue
    }
    if (page === 'sanctuary/') {
      await p.locator('#sanWeekToggle').click()
      await wait(300)
    }
    const selector = {
      'daevanion/':'#dvHero', 'arcana/':'.kj-welcome', 'sanctuary/':'#sanWeekToggle',
      'ranking/':'.v3-thumb:visible', 'app/':'.hero .tag'
    }[page]
    console.log(page,selector)
    const target = p.locator(selector).first()
    await target.waitFor()
    const position = () => target.evaluate(el=>el.querySelector('canvas.kj-field')?.toDataURL()||getComputedStyle(el).backgroundPosition.split(',')[0])
    const bounds = await target.boundingBox()
    const snap = async name => {
      if (dir) await p.screenshot({path:path.join(dir,page.split('/')[0]+'-'+name+'.png'),clip:bounds})
    }
    await p.mouse.move(25, 80)
    await wait(720)
    const left = await position()
    assert(await offset() < -26)
    await snap('left')
    await p.mouse.move(1335, 710)
    await wait(65)
    const mid = await offset()
    assert(mid > -29 && mid < 28)
    await wait(700)
    const right = await position()
    console.log({mid,changed:left!==right})
    assert(await offset() > 26)
    assert.notEqual(left.split(' ').at(-1), right.split(' ').at(-1))
    await snap('right')
    await wait(270)
    assert.notEqual(await position(),right)
    assert.deepEqual(await target.boundingBox(),bounds)
    await p.mouse.move(30,110,{steps:18})
    await wait(450)
    await p.mouse.move(1040,470,{steps:15})
    await wait(420)
    if (page === 'arcana/') {
      await p.evaluate(()=>KinojoAuth.openLoginModal())
      const login = p.locator('.kinojo-login-submit').first()
      await login.waitFor()
      await wait(400)
      const y = () => login.evaluate(el=>el.querySelector('canvas.kj-field').toDataURL())
      const before = await y()
      await p.mouse.move(25,40)
      await wait(550)
      assert.notEqual(before,await y())
      if (dir) await login.screenshot({path:path.join(dir,'login-motion.png')})
    }
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.mouse.move(80,600)
    await wait(100)
    assert.equal(await offset(),0)
    await p.emulateMedia({reducedMotion:'no-preference'})
  }
  await p.close()
  if (dir) console.log(await p.video().path())
}
;(async()=>{
  const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})})
  try {await verify(browser)} finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
