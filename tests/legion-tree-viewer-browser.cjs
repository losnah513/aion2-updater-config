'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try{
    for(const width of [1366,390]){
      const page=await browser.newPage({viewport:{width,height:768},reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await isolatePlaywrightPage(page);
      await page.goto(pathToFileURL(path.join(__dirname,'legion-tree-viewer-layout-harness.html')).href);
      const tree=page.locator('#legionTreeRoot');
      const member=tree.locator('.legion-tree-character:visible').first();
      await member.waitFor({timeout:5000});
      assert.equal(await page.locator('#treeName').textContent(),'깡');
      await member.click();
      await tree.locator('.tree-detail').waitFor({timeout:3000});
      assert.equal(await tree.locator('.tree-detail [data-v3-metric=pve] i').evaluate(el=>getComputedStyle(el,'::after').backgroundColor),'rgb(59, 130, 246)');
      await page.keyboard.press('Escape');
      assert.equal(await member.getAttribute('aria-expanded'),'false');
      await page.click('#treeIn');
      await page.click('#treeIn');
      assert.equal(await page.locator('#treeReset').innerText(),'150%');
      assert.ok(await tree.evaluate(el=>el.scrollWidth>el.clientWidth));
      await page.click('#treeReset');
      assert.equal(await tree.evaluate(el=>el.scrollLeft),0);
      await page.click('#legionTreeNextBtn');
      assert.equal(await page.locator('#treeName').textContent(),'낮');
      await page.click('#treeMine');
      assert.equal(await page.locator('#treeName').textContent(),'깡');
      await page.click('summary');
      await page.fill('#treeSearch','기획원1');
      await page.click('#treeSubmit');
      assert.equal(await tree.locator('.legion-tree-character:visible').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      assert.deepEqual(errors,[]);
      await page.close();
      console.log('Tree viewer PASS',width);
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
