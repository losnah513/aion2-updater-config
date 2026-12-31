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
      clientWidth:document.documentElement.clientWidth,
      footerTop:document.querySelector('[data-home-bgm]')?.getBoundingClientRect().top ?? innerHeight,
      overflow:document.documentElement.scrollWidth-innerWidth,
      chrome:rect(document.querySelector('.kinojo-topbar')),
      heading:rect(document.querySelector('.kinojo-page-heading')),
      content:rect(document.querySelector('.kinojo-page-content')),
      slots:[...document.querySelectorAll('[data-kinojo-pc-banner]')].map(slot=>{
        const style=getComputedStyle(slot);
        return { state:slot.dataset.kinojoPcBannerState, target:slot.dataset.kinojoPcBannerTarget,
          side:slot.classList.contains('is-left')?'LEFT':'RIGHT',
          ...rect(slot), position:style.position, display:style.display,
          media:slot.querySelector('.kinojo-pc-banner-media')?.getBoundingClientRect().toJSON(),
          ariaHidden:slot.getAttribute('aria-hidden') };
      })
    };
  });
}

function verify(frame, code) {
  assert.equal(frame.chrome.height,56,code+' topbar height');
  assert.equal(frame.heading.height,48,code+' heading height');
  const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1,code+' '+label+': '+a+' / '+b);
  near(frame.heading.top,frame.chrome.bottom,'aligned heading');
  near(frame.content.width,Math.min(1280,frame.clientWidth-48),'content width');
  near(frame.content.left,frame.clientWidth-frame.content.right,'centered content');
  assert.ok(frame.overflow<=1,code+' horizontal overflow');
  assert.deepEqual(frame.slots.map(slot=>slot.side),['LEFT','RIGHT']);
  for(const slot of frame.slots){
    if(frame.width<1600||slot.state!=='rendered'){
      assert.equal(slot.width,0,code+':'+slot.side+' empty or narrow rail');
      assert.equal(slot.display,'none');
      continue;
    }
    assert.equal(slot.target,code+':'+slot.side);
    near(slot.width,frame.content.left-24-16,'available rail width');
    assert.ok(slot.media.width>0 && slot.media.width<=slot.width+1,code+' media fits rail');
    near(slot.media.left+slot.media.width/2,slot.left+slot.width/2,'centered banner');
    assert.ok(slot.media.bottom<=frame.footerTop-11,code+' bottom clearance');
    assert.equal(slot.position,'sticky');
    assert.equal(slot.ariaHidden,null);
    const gap=slot.side==='LEFT'?frame.content.left-slot.right:slot.left-frame.content.right;
    near(gap,16,slot.side+' rail gap');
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
      if(route!=='/'){
        // Protected routes redirect this anonymous browser. Check the resulting
        // public shell at every viewport, and never request private content.
        await page.waitForSelector('.guest-home .guest-image img');
        assert.equal(new URL(page.url()).pathname,'/',code+' must redirect guests');
        assert.equal(await page.$('#member-page-shield'),null);
      }
      const destination=routes[new URL(page.url()).pathname];
      assert.equal(destination,'HOME',code+' anonymous destination');
      await page.waitForSelector('.kinojo-page-heading');
      for(const width of widths){
        await page.setViewport({width,height,deviceScaleFactor:1});
        await pause(700);
        const frame=await readFrame(page);
        verify(frame,destination);
        if(width<1600)assert.equal(requests.length,0,code+' hidden rails must not fetch');
      }
      await page.setViewport({width:1366,height,deviceScaleFactor:1});
      await pause(150);
      verify(await readFrame(page),destination);
      console.log('PASS '+code+' -> '+destination+' sticky side rails at '+widths.join(', ')+' and resize back');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
