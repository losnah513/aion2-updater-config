'use strict';

const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const {markPuppeteerPage,interceptPuppeteerVisit} = require('./helpers/visitor-traffic');

const base = String(process.env.LIVE_BASE || 'https://kinojo.info').replace(/\/$/,'');
const chrome = String(process.env.CHROME_BIN || '').trim();
const routes = {
  '/':'HOME', '/hof/':'HOF', '/ranking/':'RANKING', '/legion-roster/':'LEGION_ROSTER',
  '/legion-tree/':'LEGION_TREE', '/sanctuary/':'SANCTUARY'
};
const widths = [1366,1599,1600,1920];
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));

async function readFrame(page) {
  return page.evaluate(()=>{
    const rect = node => node.getBoundingClientRect().toJSON();
    return {
      width:innerWidth,
      overflow:document.documentElement.scrollWidth-innerWidth,
      chrome:rect(document.querySelector('.kinojo-topbar')),
      heading:rect(document.querySelector('.kinojo-page-heading')),
      content:rect(document.querySelector('.kinojo-page-content')),
      slots:[...document.querySelectorAll('[data-kinojo-pc-banner]')].map(slot=>{
        const style=getComputedStyle(slot);
        return { state:slot.dataset.kinojoPcBannerState, target:slot.dataset.kinojoPcBannerTarget,
          side:slot.classList.contains('is-left')?'LEFT':'RIGHT',
          ...rect(slot), position:style.position, display:style.display,
          ariaHidden:slot.getAttribute('aria-hidden') };
      })
    };
  });
}

function verify(frame, code) {
  assert.equal(frame.chrome.height,56,code+' topbar height');
  assert.equal(frame.heading.height,48,code+' heading height');
  assert.equal(frame.heading.top,frame.chrome.bottom,code+' aligned heading');
  assert.ok(frame.content.width<=1200,code+' content cap');
  assert.ok(frame.overflow<=1,code+' horizontal overflow');
  assert.deepEqual(frame.slots.map(slot=>slot.side),['LEFT','RIGHT']);
  for(const slot of frame.slots){
    if(frame.width<1600||slot.state!=='rendered'){
      assert.equal(slot.width,0,code+':'+slot.side+' empty or narrow rail');
      assert.equal(slot.display,'none');
      continue;
    }
    assert.equal(slot.target,code+':'+slot.side);
    assert.equal(slot.width,240);
    assert.equal(slot.position,'sticky');
    assert.equal(slot.ariaHidden,null);
    const gap=slot.side==='LEFT'?frame.content.left-slot.right:slot.left-frame.content.right;
    assert.equal(gap,24,code+':'+slot.side+' rail gap');
    assert.equal(slot.top,frame.heading.top,code+':'+slot.side+' aligns with the heading');
    assert.ok(slot.left>=0&&slot.right<=frame.width);
  }
}

(async()=>{
  assert.ok(chrome,'CHROME_BIN is required');
  const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
  try {
    for(const [route, code] of Object.entries(routes)){
      const page=await browser.newPage();
      await markPuppeteerPage(page);
      await page.setRequestInterception(true);
      const requests=[];
      page.on('request',request=>{
        if(request.url().includes('kinojo-banner-media')&&/[?&]slotCode=(LEFT|RIGHT)/.test(request.url())) requests.push(request.url());
        if(!interceptPuppeteerVisit(request))request.continue().catch(()=>{});
      });
      const height=1000;
      await page.setViewport({width:widths[0],height,deviceScaleFactor:1});
      const response=await page.goto(base+route,{waitUntil:'domcontentloaded'});
      assert.ok(response?.ok(),code+' page response');
      await page.waitForSelector('.kinojo-page-heading');
      for(const width of widths){
        await page.setViewport({width,height,deviceScaleFactor:1});
        await pause(700);
        const frame=await readFrame(page);
        verify(frame,code);
        if(width<1600)assert.equal(requests.length,0,code+' hidden rails must not fetch');
      }
      await page.setViewport({width:1366,height,deviceScaleFactor:1});
      await pause(150);
      verify(await readFrame(page),code);
      console.log('PASS '+code+' sticky side rails at '+widths.join(', ')+' and resize back');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
