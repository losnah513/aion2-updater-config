// Offline browser integration. Uses the real preview, completion and analysis button handlers.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic.js');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try {
 const page=await browser.newPage({viewport:{width:344,height:760}});
 await page.route('**/*',r=>r.abort());await isolatePlaywrightPage(page);
 await page.setContent('<button id="arcanaRunSimulation"></button><dialog></dialog>');
 for(const path of ['arcana/js/characterCarousel.js','arcana/js/characterImport.js','arcana/js/app.js'])await page.addScriptTag({path});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const outcomes=await page.evaluate(async()=>{
  const a=ArcanaApp,x=a.characterImport,button=document.querySelector('button');
  let runs=0,token='session';
  window.KinojoAuth={getToken:()=>token};window.KinojoToast={show(){}};

  const noop=()=>{};
  Object.assign(a,{state:{},classSelector:{positionEntry:noop},tabs:{syncResultActions:noop,media:{matches:false},setRecommendTab:noop},
    panelLock:{showMessage:noop},ui:{renderSummary:noop,renderRecommendationResult:noop},
    cardEditor:{collect:noop},equipmentEditor:{collect:noop},snapshotCache:{write:noop},
    gearPlan:{generate:()=>{runs++;a.state.recommendationMeta={summary:'ok'}}}});
  a.app.showDesktopResult=noop;
  Object.assign(x,{source:document.createElement('div'),summary:document.createElement('button'),
    dialog:document.querySelector('dialog'),refresh:{},field:{blur:noop},invoke:async()=>({}),
    apply:(_,data)=>{a.state.importedCharacter={id:1,level:data.skills[0].level}}});
  document.body.append(x.summary);x.summary.append(document.createElement('span'));
  a.app.bindSimulation();
  const cases=['match','cancel','failed','partial','unverified','switched','logout','unsaved','changed','cancelChanged','passive','invalidated'];
  const result={};
  for(const mode of cases){
    token='session';runs=0;
    a.state={hasSelectedClass:true,characterSkillsSaved:mode!=='unsaved',selectedTargetSkills:mode==='passive'?[]:['화염'],passiveTargets:['로브']};
    const snapshot={profile:{characterName:'고데기',className:'마도성'},skills:[{name:'화염',level:20}],
      detailRefresh:{refreshedAt:new Date().toISOString()},skillSources:{parts:Array(20).fill({}),boardCount:4,options:[],effects:[]}};
    const lookup={key:[],name:'고데기',server:'지켈'},r=x.request={token,inline:true};
    x.beginGauge(r,lookup.name,noop);x.preview(r,lookup,snapshot);await Promise.resolve();
    if(button.textContent!=='분석 준비 중'||!button.classList.contains('sync-unknown'))throw Error('indeterminate');
    x.syncStatus('checking',{done:13,total:20});
    if(button.style.getPropertyValue('--sync-progress')!=='65%'||!x.summary.textContent.includes('65%'))throw Error('progress');
    button.click();
    if(runs||!r.preview||((mode!=='unsaved')!==(button.textContent==='대기 취소')))throw Error(mode+' initial state');
    if(mode==='cancel'||mode==='cancelChanged')button.click();
    if(mode==='switched')x.request={};
    if(mode==='logout')token='other';
    if(mode==='invalidated')a.state.characterSkillsSaved=false;
    if(mode==='failed')x.endPreview(r,'확인 실패 · 이전 저장본');
    else {
      r.partial=mode==='partial';
      if(['changed','cancelChanged'].includes(mode))snapshot.skills[0].level=19;
      x.finish(r,lookup,snapshot,mode==='unverified');
      if(['changed','cancelChanged'].includes(mode)){
        if(a.state.importedCharacter.level!==19 || r.preview || x.summary.dataset.sync!=='ready' || runs!==Number(mode==='changed'))throw Error(mode+' refresh');
      }
    }
    await Promise.resolve();
    if(mode==='match' && (x.summary.dataset.sync!=='ready'||button.textContent!=='분석 시작'))throw Error('not ready');
    if(['partial','failed'].includes(mode) && button.textContent!=='다시 시도')throw Error('missing retry');
    if(mode==='cancelChanged' && (button.textContent!=='분석 시작'||r.analysisQueued))throw Error('cancel lost on refresh');
    result[mode]=runs;
  }
  return result;
 });
 assert.deepEqual(errors,[]);
 for(const [mode,n] of Object.entries(outcomes))assert.equal(n,Number(['match','changed','passive'].includes(mode)),mode);
 console.log(outcomes);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
