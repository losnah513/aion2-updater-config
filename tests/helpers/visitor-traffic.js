'use strict';
const {protect,isProduction,isBanner}=require('./production-budget.cjs');
// Install before navigation, including when the target is the deployed website.
const isVisitRequest=url=>/\/rest\/v1\/rpc\/kinojo_log_page_view(?:_[a-z0-9]+)?(?:[?]|$)/i.test(url);
const response={ok:true,ignored:true,reason:'BROWSER_TEST'};
async function isolatePlaywrightPage(page,options){
  if(page.context)await protect(page.context(),options);
  await page.addInitScript(()=>{window.__KINOJO_TEST_TRAFFIC__=true;});
  await page.route('**/rest/v1/rpc/**',route=>isVisitRequest(route.request().url())
    ?route.fulfill({status:200,json:response,headers:{'access-control-allow-origin':'*'}}):route.fallback());
}
async function markPuppeteerPage(page){
  const origin=new URL(require('../../config.json').supabase.url);
  const session=await page.createCDPSession();
  await session.send('Network.enable');
  await session.send('Network.setBlockedURLs',{urls:['wss://'+origin.hostname+'/*']});
  await page.evaluateOnNewDocument(()=>{window.__KINOJO_TEST_TRAFFIC__=true;});
}
function interceptPuppeteerVisit(request){
  if(!isVisitRequest(request.url())){
    const url=new URL(request.url(),'https://fixture.invalid');
    if(!isProduction(url)||isBanner(url,request.method()))return false;
    request.abort('blockedbyclient').catch(()=>{});
    return true;
  }
  request.respond({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(response)}).catch(()=>{});
  return true;
}
module.exports={isVisitRequest,isolatePlaywrightPage,markPuppeteerPage,interceptPuppeteerVisit};
