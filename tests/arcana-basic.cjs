// Offline UI regression. Requires Playwright. Blocks all network destinations.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic.js');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try {
 const page=await browser.newPage();
 await page.route('**/*',r=>r.abort());await isolatePlaywrightPage(page);
 const html=fs.readFileSync('arcana/index.html','utf8');
 await page.setContent('<!doctype html>'+html.match(/<dialog id="arcanaImportDialog"[\s\S]*?<\/dialog>/)[0]);
 for(const path of ['arcana/css/workspace.css','arcana/css/characterCarousel.css'])await page.addStyleTag({path});
 await page.addScriptTag({path:'arcana/js/characterCarousel.js'});
 await page.addScriptTag({path:'arcana/js/characterImport.js'});
 await page.evaluate(()=>{
  const entry=document.createElement('section');
  entry.className='arcana-character-entry';
  entry.innerHTML='<button id="arcanaCharacterSummary"><span></span></button><button id="arcanaRefresh"></button>';
  document.body.append(entry);
  Object.assign(ArcanaApp,{classSelector:{positionEntry(){}},tabs:{media:{matches:false}}});
  Object.assign(ArcanaApp.characterImport,{source:document.createElement('div'),summary:entry.firstChild,refresh:entry.lastChild});
 });
 for(const width of [320,360,768]){
 await page.setViewportSize({width,height:720});
 const result=await page.evaluate(async()=>{
  const x=ArcanaApp.characterImport;
  const request={token:''};
  Object.assign(x,{request,dialog:document.querySelector('dialog'),list:document.querySelector('#arcanaImportList'),status:document.querySelector('#arcanaImportStatus')});
  x.list.replaceChildren();x.dialog.showModal();
  const data={name:'청소기',serverId:1,className:'마도성',level:55,power:812345,skills:[['불꽃 화살',20]],items:[['반지 1','초월하는 데바의 반지']]};
  const character={characterName:'청소기',serverId:1};
  x.showBasic(request,data,{...character,serverId:2});
  x.showBasic({...request},data,character);
  if(x.list.childElementCount)throw Error('stale preview');
  x.showBasic(request,data,character);x.showBasic(request,data,character);
  const panel=x.list.querySelector('details');
  x.beginGauge(request,data.name,()=>{});
  x.gauge(request,{overall:{done:13,total:20}},'장비 확인 중');
  const bar=document.querySelector('.arcana-character-entry .kjFlow');
  const bounds=bar.getBoundingClientRect();
  const valid=panel.textContent.includes('반지 1')&&panel.textContent.includes('불꽃 화살')&&x.list.childElementCount===1&&
    !x.dialog.open && !panel.getClientRects().length && bar.querySelector('[role=status]').innerText==='장비 확인 중' &&
    bar.style.getPropertyValue('--done')==='65%' && bounds.width>0 && bounds.height>0 && bounds.x>=0 && bounds.right<=innerWidth;
  x.endGauge(request,false);
  if(bar.isConnected)throw Error('progress still visible');
  x.dialog.close();return valid;
 });
 assert.equal(result,true);console.log('preview width',width,'OK');
 }
 const flow=await page.evaluate(async()=>{
  const x=ArcanaApp.characterImport;
  const req={token:''};x.request=req;x.dialog.showModal();
  let step=0,finished=false;
  x.invoke=async(n,b)=>{
   if(b.action==='overview')return {available:true,detailRefresh:{jobId:'a'}};
   if(!step++)return {job:{id:'a',status:'running'}};
   return {job:{id:null,completedJobId:'a',status:'completed'}};
  };
  const original=x.finish;x.finish=()=>{finished=true};
  await x.loadCharacter(req,{characterName:'청소기',characterId:1},true);
  x.finish=original;return finished;
 });
 const edit=await page.evaluate(()=>{
  const x=ArcanaApp.characterImport;
  x.dialog.showModal();
  ArcanaApp.state={importedCharacter:{custom:'유지'}};
  ArcanaApp.app={updateRecommendationButtonState(){}};
  ArcanaApp.snapshotCache={write(){}};
  const state=ArcanaApp.state.importedCharacter;
  const req=x.request={token:'',preview:{state,source:'저장본',signature:'old'},partial:true};
  x.finish(req,{key:['anonymous']},{profile:{className:'마도성'},skills:[],skillSources:{parts:[],options:[],effects:[]}},false);
  return ArcanaApp.state.importedCharacter===state && state.custom==='유지' && !!state.verification && x.summary.dataset.sync==='failed';
 });
 assert.equal(edit,true);
 assert.equal(flow,true);console.log('active -> completedJobId OK');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
