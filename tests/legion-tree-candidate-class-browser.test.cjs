'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');
(async()=>{const root=path.resolve(__dirname,'..');const server=http.createServer((req,res)=>{let file=path.join(root,new URL(req.url,'http://localhost').pathname);if(file.endsWith(path.sep))file+='index.html';fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'})[path.extname(file)]||'application/octet-stream'});res.end(e?'':b);});});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{for(const width of [1440,900,390,320]){const page=await browser.newPage({viewport:{width,height:900}});await isolatePlaywrightPage(page);
  // Only the local server and the explicit roster response participate in this fixture.
  const origin='http://127.0.0.1:'+server.address().port;
  await page.context().route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await require('./helpers/roster-session.cjs')(page,origin);
  await page.route('**/functions/v1/kinojo-member-read',r=>r.fulfill({json:{contractVersion:465,items:[],total:0,nextCursor:null,legions:['깡','낮','밤','키나노동조합']}}));
  await page.goto(origin+(width<=900?'/m':'')+'/legion-roster/',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{const api=window.KinojoLegionTree;const group=(role,name,className,registered=false)=>api.normalizeSearchGroup({ok:true,role,query:{},candidates:[{candidateKey:role,characterId:role,characterName:name,serverId:2002,serverName:'지켈',raceName:'마족',level:50,className,registered}]},role);
   const root=document.querySelector('#legionTreeSearchResults');root.hidden=false;root.dataset.groupCount='2';root.style.setProperty('--legion-tree-search-top',Math.ceil(document.querySelector('.roster-subbar').getBoundingClientRect().bottom+8)+'px');document.querySelector('#legionTreeAltResultsGroup').hidden=false;
   document.querySelector('#legionTreeMainResults').innerHTML=api.renderSearchCards(group('main','이름이아주긴본캐후보','검성',true));document.querySelector('#legionTreeAltResults').innerHTML=api.renderSearchCards(group('alt','부캐후보','치유성'));
  });
  assert.equal(await page.locator('#legionTreeMainResults .legion-tree-search-class').innerText(),'검성');assert.equal(await page.locator('#legionTreeAltResults .legion-tree-search-class').innerText(),'치유성');
  assert.match(await page.locator('#legionTreeMainResults button').getAttribute('aria-label'),/검성/);assert.equal(await page.locator('.legion-tree-search-registered').count(),1);
  const fits=await page.locator('.legion-tree-search-card').evaluateAll(cards=>cards.every(card=>{const badge=card.querySelector('.legion-tree-search-class').getBoundingClientRect(),name=card.querySelector('.legion-tree-search-name').getBoundingClientRect(),box=card.getBoundingClientRect();return badge.right<=box.right&&badge.left>=name.right&&card.scrollWidth<=card.clientWidth+1;}));assert(fits,'name and class must fit on one line '+width);
  if(process.env.ROSTER_EVIDENCE_DIR){fs.mkdirSync(process.env.ROSTER_EVIDENCE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.ROSTER_EVIDENCE_DIR,'candidate-class-'+width+'.png')});}
  await page.evaluate(()=>{const api=window.KinojoLegionTree;document.querySelector('#legionTreeAltResults').innerHTML=api.renderSearchCards(api.normalizeSearchGroup({ok:true,role:'alt',candidates:[{characterId:'x',characterName:'이름',serverId:2002,serverName:'지켈',className:'<img src=x onerror="window.__bad=1">'}]},'alt'));});assert.equal(await page.locator('#legionTreeAltResults img').count(),0);assert.equal(await page.evaluate(()=>window.__bad),undefined);await page.close();
 }
 console.log('PASS: actual shared candidate normalizer/renderer/CSS, main+alt class labels, accessible names, registered badge, long names/PC/mobile and escaped class text');
 }finally{await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
