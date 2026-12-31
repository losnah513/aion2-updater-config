const {markPuppeteerPage,interceptPuppeteerVisit}=require('./helpers/visitor-traffic');
'use strict';

const assert=require('node:assert/strict');
const puppeteer=require('puppeteer-core');

const BASE=String(process.env.LIVE_BASE||'https://kinojo.info').replace(/\/$/,'');
const CHROME=String(process.env.CHROME_BIN||'').trim();
const FIXTURE=process.env.BANNER_E2E_FIXTURE==='1';
assert.ok(CHROME,'CHROME_BIN is required');

const EDGE_PATH='/functions/v1/kinojo-banner-media';
const FALLBACK='/assets/images/common/kinojo-banner-placeholder.svg';
const SUMMER_PNG='/assets/images/common/kinojo_banner_summer.png';
const SUMMER_WEBP='/assets/images/common/kinojo_banner_summer.webp';
const deliveryImageUrl=value=>String(value||'').replace(SUMMER_PNG,SUMMER_WEBP);

async function snapshot(page){
  return page.evaluate(()=>{
    const image=document.querySelector('#kinojo-main-banner-image');
    const host=image?.closest('.kinojo-main-banner');
    const rect=host?.getBoundingClientRect();
    const weekly=document.querySelector('.home-weekly')?.getBoundingClientRect();
    const sanctuary=document.querySelector('.kinojo-sanctuary-directory')?.getBoundingClientRect();
    return{
      src:String(image?.currentSrc||image?.src||''),
      visibility:String(image?getComputedStyle(image).visibility:''),
      pending:host?.classList.contains('is-manifest-pending')===true,
      ariaBusy:host?.getAttribute('aria-busy'),
      width:Number(rect?.width||0),
      height:Number(rect?.height||0),
      weeklyOffset:weekly&&sanctuary?weekly.top-sanctuary.bottom:null,
      weeklyLeft:weekly?.left,
      weeklyWidth:weekly?.width,
    };
  });
}

(async()=>{
  const browser=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage();
  await markPuppeteerPage(page);
    await page.setViewport({width:1440,height:1000,deviceScaleFactor:1});
    await page.setRequestInterception(true);
    let firstMain=true;
    const responses=[];
    page.on('response',r=>{if(r.url().includes(EDGE_PATH))responses.push(r.status())});
    page.on('request',request=>{
    if(interceptPuppeteerVisit(request))return;
      if(FIXTURE&&request.url().includes(EDGE_PATH)&&request.method()==='OPTIONS'){
        request.respond({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, content-type','access-control-allow-methods':'GET, OPTIONS'}}).catch(()=>{});
        return;
      }
      if(request.method()==='GET'&&request.url().includes(EDGE_PATH)){
        if(FIXTURE){
          const body={ok:true,service:'kinojo-banner-media',apiVersion:'e2e',databaseContract:'412',contract:'banner-public-manifest-v1',manifestVersion:'first-paint-e2e',generatedAtKst:'2035-01-01T00:00:00+09:00',validUntil:'2035-01-01T00:05:00+09:00',pageCode:'HOME',slotCode:'MAIN',slotKey:'HOME:MAIN',active:true,reason:null,rotation:{slideIntervalMs:8000,transitionDurationMs:600},playlist:[{imageUrl:'https://kinojo.info/assets/images/common/kinojo_banner_summer.png',alt:'First paint E2E',clickUrl:null}]};
          setTimeout(()=>request.respond({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','cache-control':'no-store','etag':'W/"first-paint-e2e"'},body:JSON.stringify(body)}).catch(()=>{}),2500);
          return;
        }
        // Apply the simulated delay to the initial request only.
        if(firstMain){firstMain=false;setTimeout(()=>request.continue().catch(()=>{}),2500)}
        else request.continue().catch(()=>{});
        return;
      }
      request.continue().catch(()=>{});
    });
    const response=await page.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:45000});
    await require('./helpers/home-banner-template.cjs')(page);
    assert.ok(response&&response.status()>=200&&response.status()<400,'HOME HTTP '+response?.status());
    await page.waitForSelector('.kinojo-page-content #kinojo-main-banner-image',{timeout:15000});
    const pending=await snapshot(page);
    assert.ok(pending.src.includes(FALLBACK),'pending source must remain SEO fallback '+pending.src);
    assert.equal(pending.height,260,'pending image reserves its final height');
    assert.equal(pending.visibility,'hidden','campaign images must wait for Server approval');
    assert.equal(pending.pending,true,'pending state class');
    assert.equal(pending.ariaBusy,'true','pending accessibility state');

    await page.waitForFunction(()=>!!window.KinojoBannerRuntime?.peekManifest?.('HOME','MAIN'),{timeout:20000})
      .catch(error=>{throw new Error('HOME MAIN Manifest not ready. HTTP '+responses.join(', '),{cause:error})});
    const manifest=await page.evaluate(()=>window.KinojoBannerRuntime.peekManifest('HOME','MAIN'));
    if(manifest.active){
      await page.waitForFunction(()=>!document.querySelector('.kinojo-main-banner')?.classList.contains('is-manifest-pending'),{timeout:10000});
    }
    const settled=await snapshot(page);
    if(manifest.active){
      assert.ok(settled.width>0&&settled.height>0,'approved banner must be visible');
      for(const key of ['width','height','weeklyOffset','weeklyLeft','weeklyWidth']){
        assert.ok(Math.abs(settled[key]-pending[key])<=1,key+' stays in place when the banner appears');
      }
      assert.equal(settled.visibility,'visible','settled banner visibility');
      assert.equal(settled.pending,false,'settled pending state');
      assert.equal(settled.ariaBusy,null,'settled accessibility state');
      const canonical=String(manifest.playlist?.[0]?.imageUrl||'');
      assert.equal(settled.src,await page.evaluate(url=>window.KinojoBannerRuntime.deliveryImageUrl(url),canonical),'active first image must use the approved delivery URL for the Server Manifest item');
    }else{
      assert.equal(settled.height,0,'inactive banner must leave no gap');
      assert.ok(settled.src.includes(FALLBACK),'inactive Manifest must retain neutral source');
    }
    console.log('KINOJO PC HOME delayed Manifest first-paint E2E: PASS');
    await page.close();
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error?.stack||error);process.exit(1)});
