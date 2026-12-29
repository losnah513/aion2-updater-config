const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic.js');
const rootDir=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{
  let relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(relative.endsWith('/'))relative+='index.html';
  const file=path.resolve(rootDir,'.'+relative);
  if(!file.startsWith(rootDir+path.sep)){res.writeHead(403).end();return;}
  const type={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';
  try{
    const body=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':type}).end(body);
  }catch{res.writeHead(404).end();}
});
const sel=(name)=>'[data-panel-key="'+name+'"]';
async function checkAlignment(page){
  const layout=await page.evaluate(()=>{
    const box=element=>{
      const {left,top,width,height}=element.getBoundingClientRect();
      return {left,top,width,height};
    };
    const footers=[...document.querySelectorAll('#arcanaDesktopActions,#arcanaMobileActions')].filter(row=>row.getClientRects().length);
    return {
      footers:footers.map(row=>[...row.children].map(box)),
      slots:[...document.querySelectorAll('.arcana-owned-slots button')].map(box),
      sidebar:box(document.querySelector('.arcana-owned-tabs')),
      pane:box(document.querySelector('.arcana-owned-pages')),
      tabs:[...document.querySelectorAll('[data-arcana-type]')].map(box)
    };
  });
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1,`${a} and ${b} should align`);
  assert.equal(layout.footers.length,1);
  const first=layout.footers[0][0];
  for(const row of layout.footers){
    for(const button of row){
      near(button.top,first.top);
      near(button.height,first.height);
      assert.ok(button.height>=40);
    }
  }
  assert.equal(layout.slots.length,4);
  assert.equal(layout.tabs.length,6);
  near(layout.sidebar.width,layout.pane.width);
  near(layout.sidebar.left,layout.pane.left);
  near(layout.sidebar.top+layout.sidebar.height+8,layout.pane.top);
  const checkGrid=(items,cols,gap,rowGap)=>{
    items.forEach((item,i)=>{
      near(item.left,layout.pane.left+(i%cols)*(item.width+gap));
      near(item.width,(layout.pane.width-gap*(cols-1))/cols);
      assert.ok(item.height>=44);
      if(i>=cols)near(item.top,items[i-cols].top+items[i-cols].height+rowGap);
    });
  };
  checkGrid(layout.tabs,page.viewportSize().width<=450?2:3,6,6);
  checkGrid(layout.slots,layout.pane.width<=480?1:2,10,3);
}

async function checkLevelRow(dialog){
  const row=dialog.locator('.arcana-slot-skill-row:has(.arcana-slot-levels)');
  const skill=await row.locator(':scope > button').boundingBox();
  const levels=await row.locator('.arcana-slot-levels button').evaluateAll(buttons=>
    buttons.map(button=>button.getBoundingClientRect().toJSON()));
  assert.equal(levels.length,4);
  assert.ok(levels.every(level=>level.x>=skill.x+skill.width-11 && Math.abs(level.y-levels[0].y)<1));
}

async function checkResultColumns(page,mobile){
  const original=page.viewportSize();
  await page.locator('.arcana-recommend-tabs').getByText('분석',{exact:true}).click();
  const table=page.locator('.arcana-skill-results');
  assert.deepEqual(await table.locator('thead th').allTextContents(),['스킬명','목표','기준','장비','카드','최종','결과']);
  await page.evaluate(()=>{
    const state=ArcanaApp.state, previous=state.recommendationMeta;
    const rows=['충격 적중','바람의 약속','회전격','쾌유의 주문','소환: 바람의 정령','격파쇄','암격쇄','백열격','충격 해제'].map((skill,i)=>({
      skill,targetLevel:i===0?36:i===1?32:i===8?16:20,current:10,bonus:3,
      equipment:i<2?9:3,cardTotal:i===0?12:i===1?9:i===2?4:0,
      finalLevel:i===0?34:i===1?31:i===2?20:16,achieved:i===2||i===8,shortage:i===0?2:i===1?1:4
    }));
    try {
      state.recommendationMeta={gearPlan:true,rows};
      document.querySelector('.arcana-skill-results').replaceWith(ArcanaApp.cardEditor.createAnalysisTable());
    } finally {state.recommendationMeta=previous;}
  });
  assert.deepEqual(await table.locator('tr.is-short').first().locator('th,td').allTextContents(),
    ['충격 적중','36','13','9','12','34','2 부족']);
  assert.equal(await table.locator('tr.is-achieved td:last-child').first().innerText(),'달성');
  for(const width of mobile?[320,344,390,720]:[1208,1440]){
    await page.setViewportSize({width,height:original.height});
    await page.evaluate(()=>document.fonts.ready);
    const layout=await table.evaluate(table=>{
      const heads=Array.from(table.tHead.rows[0].cells);
      const panel=document.getElementById('arcanaAnalysisPanel').getBoundingClientRect();
      const cells=Array.from(table.rows).filter(row=>row.cells.length===7).flatMap(row=>Array.from(row.cells));
      return {count:cells.length,width:table.clientWidth,bad:cells.filter(cell=>{
        const r=cell.getBoundingClientRect(), h=heads[cell.cellIndex].getBoundingClientRect();
        return cell.scrollWidth>cell.clientWidth+1 || r.right>Math.min(innerWidth,panel.right)+1 ||
          r.left<Math.max(0,panel.left)-1 || Math.abs(h.left-r.left)>1;
      }).map(cell=>cell.textContent)};
    });
    assert.ok(layout.width>0 && layout.count===70 && !layout.bad.length,JSON.stringify({width,layout}));
  }
  if(mobile){
    await page.setViewportSize({width:844,height:390});
    const layout=await table.evaluate(node=>{
      const panel=document.getElementById('arcanaAnalysisPanel');
      panel.scrollTop=panel.scrollHeight;
      const last=node.rows[node.rows.length-1].getBoundingClientRect();
      const heading=panel.querySelector('header').getBoundingClientRect();
      return {top:last.top,bottom:last.bottom,heading:heading.bottom,panel:panel.getBoundingClientRect().bottom,
        dock:document.querySelector('.arcana-action-dock').getBoundingClientRect().bottom,
        bgm:document.querySelector('[data-home-bgm]')?.getBoundingClientRect().top??innerHeight};
    });
    assert.ok(layout.top>=layout.heading-1 && layout.bottom<=layout.panel+1 && Math.abs(layout.dock-layout.bgm)<=1,JSON.stringify(layout));
  }
  await page.setViewportSize(original);
  await page.evaluate(()=>ArcanaApp.tabs.setRecommendTab('advice'));
}

async function checkCharacterImport(page, root, mobile){
  await page.goto(root+'/arcana/'+(mobile?'?view=mobile':''),{waitUntil:'domcontentloaded'});
  await page.locator('[data-class-key="gladiator"]').waitFor({state:'attached'});
  const vacant=page.locator('#kjLoadout[data-empty]');
  await vacant.waitFor();
  assert.equal(await vacant.locator('[data-skill]').count(),0);
  assert.equal(await vacant.locator('#actions button:disabled').count(),3);
  assert.deepEqual(await vacant.locator('#card .type').allTextContents(),['성배','양피지','나침반','종','거울','천칭']);
  assert.equal(await vacant.locator('#card .type img').count(),0);
  for(const selector of ['#skills .seg button','#actions button']){
    const target=vacant.locator(selector).first();
    await target.scrollIntoViewIfNeeded();
    const rect=await target.boundingBox();
    await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
    await page.locator('#kjChoice[open] .kjX').click();
  }
  const emptyBox=await vacant.locator('#skills').boundingBox();
  assert.ok(emptyBox && emptyBox.height>0);
  if(!mobile){
    const prompt=await page.locator('.kj-welcome').boundingBox();
    const header=await page.locator('.arcana-workspace-header').boundingBox();
    const lookup=await page.locator('#kjSwitch').boundingBox();
    assert.ok(lookup && lookup.x>=prompt.x+prompt.width);
    assert.ok(Math.abs(prompt.x-header.x)<1 && Math.abs(lookup.x+lookup.width-header.x-header.width)<1);
    assert.ok(Math.abs(prompt.height-lookup.height)<1 && Math.abs(prompt.y-lookup.y)<1);
    assert.ok(prompt.y+prompt.height<=emptyBox.y);
  }
  await page.evaluate(()=>{
    const requests=[];
    window.arcanaFixtureRequests=requests;
    window.arcanaFixtureToken='';
    KinojoAuth.getToken=()=>window.arcanaFixtureToken;
    KinojoAuth.openLoginModal=()=>{window.arcanaFixtureAskedToLogin=true;};
    const core=KinojoSupabaseClientCore;
    window.KinojoSupabaseClientCore={...core,invokeEdgeFunction:async(name,body)=>{
      if(!['kinojo-member-profile','character-detail-refresh'].includes(name))return core.invokeEdgeFunction(name,body);
      requests.push([name,body.action,body.characterMasterId??body.sessionToken]);
      if(name==='kinojo-member-profile'){
        if(body.action==='batch-bootstrap')return {ok:true,items:[
          {characterId:23,isMain:true,character:{characterName:'테스트 본캐',className:'검성',serverName:'루미엘',displayCombatPower:1200000,displayItemLevel:7000},profile:{officialProfileImageUrl:'/unused-official.png',effectiveProfileImageUrl:'/arcana/assets/emblems/class_icon_gladiator.png'}},
          {characterId:67,character:{characterName:'테스트 부캐',className:'정령성',serverName:'루미엘',displayCombatPower:1100000,displayItemLevel:6000},profile:{effectiveProfileImageUrl:'/arcana/assets/emblems/class_icon_elementalist.png'}},
          {characterId:81,character:{characterName:'테스트 권성',className:'권성',serverName:'지켈',displayCombatPower:1000000,displayItemLevel:5000},profile:{effectiveProfileImageUrl:'/arcana/assets/emblems/class_icon_fighter.png'}}
        ]};
        return {ok:true,characters:[
          {characterId:67,characterName:'테스트 부캐',serverName:'루미엘',className:'정령성',isMain:false},
          {characterId:81,characterName:'테스트 권성',serverName:'지켈',className:'권성',isMain:false},
          {characterId:23,characterName:'테스트 본캐',serverName:'루미엘',className:'검성',isMain:true}
        ]};
      }
      const alt=body.characterMasterId===67;
      const job={
        id:alt?'alt-job':'main-job',status:'completed',
        cooldownUntil:new Date(Date.now()+60000).toISOString()
      };
      if(body.action==='start')return {ok:true,job:{...job,status:'running',progress:{overall:{done:8,total:24}}}};
      if(body.action==='status' && !(body.characterMasterId===23 && body.preferStored)){
        const started=requests.some(row=>row[1]==='start'&&row[2]===67);
        return {ok:true,job:alt&&!started?null:{...job,id:null,completedJobId:job.id}};
      }
      const snapshot={
        ok:true,available:true,
        detailRefresh:{jobId:job.id,refreshedAt:new Date().toISOString()},
        profile:{className:alt?'정령성':'검성',characterName:alt?'테스트 부캐':'테스트 본캐'},
        skillSources:alt?{effects:['소환 : 불의 정령 +2','냉기 충격 +4'],options:[{name:'냉기 충격',level:3,arcana:true}]}:
          {parts:[{slot:'Ring1',name:'빛나는 기룡왕의 반지',skills:[{name:'예리한 일격',level:1}]},
            {slot:'Arcana1',name:'활력의 성배',skills:[{name:'예리한 일격',level:3}]}],
           effects:['예리한 일격 +2','예리한 일격 +2','절단의 맹타 +4','테스트 패시브 +1'],
           options:[{name:'예리한 일격',level:1,arcana:false},{name:'예리한 일격',level:3,arcana:true}]},
        skills:alt?[{name:'소환 : 불의 정령',level:12,category:'Active'},{name:'냉기 충격',level:17,category:'Active'}]:
          [{name:'예리한 일격',level:18,category:'Active'},{name:'절단의 맹타',level:13,category:'Active'},
           {name:'테스트 패시브',level:3,category:'Passive'}]
      };
      if(body.action==='status')return {ok:true,stored:snapshot,job};
      if(body.characterMasterId===81){
        snapshot.profile={className:'권성',characterName:'테스트 권성'};
        snapshot.skillSources={effects:['폭주 +4'],options:[]};
        snapshot.skills=[{name:'폭주',level:14,category:'Active'}];
      }
      if(body.action==='guestSkills'){
        window.guestRequest=body;
        return {ok:true,state:'completed',snapshot,stored:!!body.hasLocal};
      }
      return snapshot;
    }};
  });
  const open=page.locator('#arcanaImportOpen');
  const dialog=page.locator('#arcanaImportDialog');
  const summary=page.locator('#arcanaCharacterSummary');
  const expandControls=async()=>{
    if(!await open.isVisible())await page.locator('#kjSwitch').click();
  };
  await expandControls();
  await open.click();
  assert.equal(await page.evaluate(()=>window.arcanaFixtureAskedToLogin),true);
  await page.evaluate(()=>{window.arcanaFixtureToken='fixture-session';});
  await expandControls();
  await open.click();
  await dialog.locator('.picker-photo').waitFor();
  assert.match(await dialog.locator('.picker-photo').getAttribute('src'),/class_icon_gladiator/);
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('unused-official.png'))),false);
  await dialog.getByRole('button',{name:/테스트 본캐/}).click();
  await dialog.waitFor({state:'hidden'});
  await vacant.waitFor({state:'hidden'});
  await page.waitForTimeout(180);
  const loading=await page.evaluate(()=>{
    const importer=ArcanaApp.characterImport,old=importer.request;
    try {
      const req=importer.request={};
      importer.gauge(req,null,'장비·아르카나 확인 중 16/20');
      const entry=document.querySelector('.arcana-character-entry');
      const flow=entry.querySelector('.kjFlow'),status=flow.querySelector('b');
      return [flow.style.getPropertyValue('--done'),status.scrollWidth<=status.clientWidth+1,
        status.getBoundingClientRect().bottom<=entry.getBoundingClientRect().bottom+1];
    } finally { importer.stopFlow(); importer.request=old; }
  });
  assert.deepEqual(loading,['80%',true,true]);
  if(!mobile){
    const original=page.viewportSize();
    for(const [width,height] of [[1050,720],[1308,1268],[1440,900],[1920,1080]]){
      await page.setViewportSize({width,height});
      for(const tab of ['귀걸이','목걸이','반지']){
        await page.locator('#ring .accessoryTabs button').filter({hasText:tab}).click();
        const rows=await page.locator('#kjLoadout').evaluate(host=>{
          const root=host.shadowRoot;
          const row=el=>{
            const {top,height}=el.getBoundingClientRect();
            return {top,height};
          };
          return [row(root.querySelector('#card .type.on')),...Array.from(root.querySelectorAll('#skills .seg button,#ring .pair .equip'),row)];
        });
        assert.equal(rows.length,tab==='목걸이'?4:5);
        for(const row of rows.slice(1)){
          assert.ok(Math.abs(rows[0].top-row.top)<1 && Math.abs(rows[0].height-row.height)<1,JSON.stringify({tab,width,height,rows}));
        }
      }
      const name=page.locator('#ring .equip.on small');
      assert.equal(await name.innerText(),'빛나는 기룡왕의 반지');
      assert.ok(await name.evaluate(el=>getComputedStyle(el).color==='rgb(255, 255, 255)' && el.scrollWidth<=el.clientWidth));
    }
    await page.setViewportSize(original);
    await page.locator('#ring .accessoryTabs button').first().click();
  }
  const populated=await page.locator('#kjLoadout #skills').boundingBox();
  assert.ok(populated && (mobile || Math.abs(populated.y-emptyBox.y)<=1) && Math.abs(populated.width-emptyBox.width)<=1,JSON.stringify({populated,emptyBox}));
  assert.match(await page.locator('#arcanaImportSource').textContent(),/테스트 본캐.*공식 스킬/);
  if(mobile){
    assert.equal(await summary.locator('#arcanaCharacterName').textContent(),'테스트 본캐');
    assert.equal(await summary.getAttribute('aria-expanded'),'false');
    assert.equal(await open.isVisible(),false);
    await expandControls();
    assert.equal(await open.isVisible(),true);
    await page.keyboard.press('Escape');
    assert.equal(await open.isVisible(),false);
    for(const [width,height] of [[320,640],[840,880],[844,390],[390,844]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const layout=await page.evaluate(()=>{
        const root=document.querySelector('#kjLoadout').shadowRoot;
        const box=s=>(root.querySelector(s)||document.querySelector(s))?.getBoundingClientRect();
        return {space:box('#skills').height, overflow:document.documentElement.scrollWidth-innerWidth,
          infoHeight:box('.arcana-character-entry').height, infoBottom:box('.arcana-character-entry').bottom,
          tabsTop:box('#mobileNav').top, dockBottom:box('#actions').bottom, bgm:box('[data-home-bgm]')?.top??innerHeight};
      });
      const controls=await page.locator('#kjLoadout #actions button').evaluateAll(nodes=>
        nodes.map(node=>{const {x,width,height}=node.getBoundingClientRect();return {x,width,height};}));
      assert.equal(controls.length,3);
      if(await page.locator('.kj-strip').count()){
        // Current responsive dock gives analysis a wider column and moves beside tabs in landscape.
        const boxes=await page.evaluate(()=>['#mobileNav','#actions','#skills'].map(sel=>document.querySelector('#kjLoadout').shadowRoot.querySelector(sel).getBoundingClientRect().toJSON()));
        const [tabs,dock,panel]=boxes;
        const detail=JSON.stringify({width,height,controls,layout,boxes});
        assert.ok(controls.every((b,i)=>b.height===42&&b.width>=44&&b.x>=0&&b.x+b.width<=width+1&&(!i||b.x>=controls[i-1].x+controls[i-1].width)),detail);
        assert.ok(Math.abs(controls[1].width/controls[0].width-1.36)<.02&&Math.abs(controls[2].width-controls[0].width)<1,detail);
        assert.ok(Math.abs(controls[1].x+controls[1].width/2-width/2)<1,detail);
        assert.ok(layout.space>=80&&layout.overflow<=0&&dock.bottom<=Math.min(height,layout.bgm)+1&&panel.bottom<=Math.min(height,layout.bgm)+1,detail);
        if(width>=560&&height<=480)assert.ok(tabs.right<=dock.left+1&&dock.bottom<=panel.top+1,detail);
        else assert.ok(tabs.bottom<=panel.top+1&&panel.bottom<=dock.top+1,detail);
        continue;
      }
      assert.ok(controls.every(b=>b.height===44 && Math.abs(b.width-controls[0].width)<1));
      assert.ok(Math.abs(controls[1].x+controls[1].width/2-width/2)<1);
      assert.ok(layout.space>=80 && layout.overflow<=0 && layout.infoHeight<=70 && layout.infoBottom<=layout.tabsTop+1 && Math.abs(layout.dockBottom-layout.bgm)<=1,JSON.stringify({width,height,layout}));
    }
    assert.deepEqual(await page.locator('#kjLoadout #actions button').allTextContents(),['저장','분석 시작','초기화']);
  }
  if(await page.locator('.kj-strip').count()){
    const imported=await page.evaluate(()=>{const a=ArcanaApp;return [a.state.importedCharacter.breakdown['예리한 일격'].official,a.equipmentEditor.draft.ring1[0],a.ownedEditor.draft['성배'][0].level,a.state.targetSkillLevels['예리한 일격']]});
    await page.evaluate(()=>ArcanaApp.characterImport.syncStatus('ready'));
    assert.ok(await page.locator('#arcanaRefresh').isDisabled());
    await page.evaluate(()=>ArcanaApp.characterImport.syncStatus('changed'));
    assert.ok(await page.locator('#arcanaRefresh').isEnabled());
    assert.deepEqual(imported,[18,'예리한 일격',3,16]);
    if(!mobile){
      const previous=page.viewportSize();
      await page.setViewportSize({width:832,height:780});
      await page.locator('#kjLoadout #actions button').nth(1).click();
      const tabs=page.locator('#kjLoadout #mobileNav button');
      for(const index of [1,2,0]){
        await tabs.nth(index).click();
        await page.waitForFunction(i=>{
          const items=[...document.querySelector('#kjLoadout').shadowRoot.querySelectorAll('#mobileNav button')];
          return items.length===3&&items.every((el,j)=>el.classList.contains('kj-live')===(i===j)&&el.ariaPressed===String(i===j));
        },index,{timeout:4000});
      }
      const pick=page.locator('.kj-inline-plans button.pick.on').first();
      await pick.locator('canvas.kj-field').waitFor({timeout:6000});
      for(const size of [{width:780,height:832},{width:832,height:780},previous]){
        await page.setViewportSize(size);
        await page.waitForTimeout(400);
        assert.ok(await pick.evaluate(el=>el.offsetHeight>0&&el.offsetHeight<=66&&getComputedStyle(el.querySelector('canvas')).position==='absolute'));
      }
      const rail=page.locator('#card .starRail');
      const example=async count=>{
        await page.evaluate(n=>{
          const s=ArcanaApp.state;
          s.recommendationMeta.cardRows=s.arcanaTypes.flatMap((part,i)=>
            Array.from({length:4},(_,j)=>({
              part,from:'예리한 일격 +2',to:'절단의 맹타 +2',
              status:j<[3,0,4,0,1,n][i]?'변경':'유지'
            })));
        },count);
      };
      await page.evaluate(()=>{
        const editor=ArcanaApp.cardEditor;
        window.restoreRankedSet=editor.rankedSet;
        editor.rankedSet=()=>null;
      });
      await example(4);
      for(const part of ['양피지','나침반','거울','성배','천칭']){
        const tab=rail.locator('.type').filter({has:page.getByText(part,{exact:true})});
        if(!await tab.evaluate(el=>el.classList.contains('on')))await tab.click();
        const icons=rail.locator('.cardIdentity img');
        await icons.first().waitFor();
        const left=await icons.evaluateAll(items=>items.map(x=>x.getBoundingClientRect().left));
        assert.equal(left.length,6);
        assert.ok(Math.max(...left)-Math.min(...left)<1,JSON.stringify(left));
        assert.deepEqual(await rail.locator('.crystalTotal .crystalCost b').allTextContents(),['× 80','× 120']);
      }
      assert.equal(await rail.locator('.cardUsage b').textContent(),'× 80');
      assert.doesNotMatch(await rail.textContent(),/성장 포인트|새로 제작/);
      for(const img of await rail.locator('.crystalCost img').all()){
        await img.hover();
        assert.equal(await page.locator('.crystalTip:visible').textContent(),await img.getAttribute('alt'));
        await page.mouse.move(0,0);
        assert.ok(await page.locator('.crystalTip').isHidden());
      }
      await example(3);
      await rail.locator('.type').filter({hasText:'나침반'}).click();
      assert.deepEqual(await rail.locator('.crystalCost b').allTextContents(),['× 40','× 80','× 120']);
      await rail.locator('.type').filter({hasText:'성배'}).click();
      assert.equal(await rail.locator('.cardUsage span').textContent(),'3개 변경');
      assert.equal(await rail.locator('.cardUsage b').textContent(),'× 40');
      await rail.locator('.type').filter({hasText:'종'}).click();
      assert.equal(await rail.locator('.cardUsage b').textContent(),'× 0');
      await page.evaluate(()=>{
        for(const part of ['성배','거울','천칭']){
          const rows=ArcanaApp.state.recommendationMeta.cardRows.filter(row=>row.part===part);
          Object.assign(rows[0],{status:'자유 선택',to:'—'});
        }
      });
      await rail.locator('.type').filter({hasText:'천칭'}).click();
      assert.deepEqual(await rail.locator('.crystalCost b').allTextContents(),['× 60','× 70','× 90']);
      await rail.locator('.type').filter({hasText:'종'}).click();
      await example(0);
      await page.evaluate(()=>{
        const a=ArcanaApp, names=a.state.importedCharacter.equipped.cardNames;
        window.originalCardNames={...names};
        Object.assign(names,{'천칭':'불굴의 천칭','거울':'불굴의 거울'});
        a.cardEditor.rankedSet=()=>({names:{'천칭':'징벌의 천칭','거울':'마력의 거울'}});
      });
      await rail.locator('.type').filter({hasText:'천칭'}).click();
      assert.equal(await rail.locator('.cardUsage span').textContent(),'0개 변경');
      assert.deepEqual(await rail.locator('.crystalCost b').allTextContents(),['× 80','× 80','× 120']);
      await rail.locator('.type').filter({hasText:'거울'}).click();
      assert.equal(await rail.locator('.cardUsage b').textContent(),'× 40');
      await page.evaluate(()=>{
        ArcanaApp.cardEditor.rankedSet=window.restoreRankedSet;
        ArcanaApp.state.importedCharacter.equipped.cardNames=window.originalCardNames;
      });
    }
    assert.equal(await page.locator('#arcanaTargetSkillList [data-skill="예리한 일격"][data-level="16"]').getAttribute('aria-pressed'),'true');
    return;
  }
  const skill=page.locator('.arcana-active-choice[data-skill="예리한 일격"]');
  assert.match(await skill.textContent(),/18 → –/);
  assert.deepEqual(await page.evaluate(()=>[ArcanaApp.equipmentEditor.draft.ring1[0],ArcanaApp.ownedEditor.draft['성배'][0].level]),['예리한 일격',3]);
  assert.ok(await page.locator('#arcanaPassivePanel').isVisible());
  for(const [selector,name] of [['#arcanaTargetSkillList','내려찍기'],['#arcanaPassives','노련한 반격']]){
    const rows=page.locator(selector+' button');
    assert.equal(await rows.first().getAttribute('data-skill'),name);
    assert.ok(await rows.evaluateAll(nodes=>nodes.every((node,i)=>!i || node.offsetTop>nodes[i-1].offsetTop)));
  }
  assert.deepEqual(await page.locator('#arcanaPassives button').evaluateAll(nodes=>
    nodes.slice(0,3).map(node=>[node.dataset.skill,node.querySelector('.rank-number').textContent])),
    [['노련한 반격','1'],['살기 파열','2'],['충격 적중','3']]);
  assert.deepEqual(await page.locator('#arcanaTargetSkillList button:first-child .rank-rate').allTextContents(),['99.5%','0.5%']);
  assert.deepEqual(await page.locator('#arcanaPassives button:first-child .rank-rate').allTextContents(),['87.5%','12.5%']);
  assert.equal(await page.locator('#passiveSample').textContent(),'(8명)');
  const originalSize=page.viewportSize();
  if(mobile) await page.setViewportSize({width:320,height:640});
  assert.ok(await page.locator('#arcanaSkillsPanel .rank-rate').evaluateAll(cells=>
    cells.length>0 && cells.every(c=>c.scrollWidth<=c.clientWidth+1 && c.getBoundingClientRect().right<=c.parentElement.getBoundingClientRect().right+1)));
  if(mobile) await page.setViewportSize(originalSize);
  const basis=page.locator('#arcanaSkillBasis');
  assert.match(await basis.locator('summary').getAttribute('title'),/10레벨 미만 2개/);
  const dock = page.locator('.arcana-action-dock');
  const dockBox = await dock.boundingBox();
  assert.ok(dockBox.height <= 48 && await basis.evaluate(node => node.closest('.arcana-action-dock') !== null));
  await basis.locator('summary').click();
  assert.deepEqual(await dock.boundingBox(),dockBox);
  assert.deepEqual(await basis.locator('tbody tr').nth(1).locator('td').allTextContents(),['액티브','절단의 맹타','9/10','+1','+4','13']);
  assert.deepEqual(await basis.locator('tbody tr').nth(2).locator('td').allTextContents(),['패시브','테스트 패시브','2/10','+8','+1','3']);
  await basis.locator('summary').click();
  assert.equal(await page.evaluate(()=>ArcanaApp.skillTargetRules.getBudget({'예리한 일격':20,'절단의 맹타':16}).used),9);
  assert.ok(await page.locator('.arcana-active-choice[data-skill="도약 찍기"]').isDisabled());
  const runButton=page.locator('#arcanaRunSimulation');
  if(mobile)await page.locator('#arcanaAnalysisTab').click();
  await runButton.scrollIntoViewIfNeeded();
  const box=await runButton.boundingBox();
  assert.ok(box.height>=40 && box.y+box.height<=page.viewportSize().height);
  assert.equal(await runButton.getAttribute('aria-disabled'),'true');
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  await page.locator('.kinojo-common-toast').filter({hasText:'패시브 목표'}).waitFor();
  assert.equal(await page.evaluate(()=>ArcanaApp.state.recommendationGenerated),false);
  if(mobile)await page.locator('#arcanaSkillsTab').click();
  await skill.click();
  assert.match(await skill.textContent(),/18 → 20/);
  assert.match(await page.locator('#arcanaAnalysisStatus').textContent(),/하단의.*저장/);
  await page.locator(mobile ? '#arcanaSaveCharacterLevels' : '#arcanaSaveAll').click();
  if(!mobile){
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  }
  await page.locator('#arcanaRunSimulation').click();
  if(mobile)assert.equal(await page.locator('#arcanaAnalysisTab').getAttribute('aria-selected'),'true');
  else{
    const reading=await page.evaluate(()=>{
      const title=document.getElementById('arcanaAnalysisTitle');
      const box=title.getBoundingClientRect();
      return {scroll:scrollY,focused:document.activeElement===title,top:box.top,bottom:box.bottom,
        header:document.querySelector('.arcana-workspace-header').getBoundingClientRect().bottom,
        dock:document.querySelector('.arcana-action-dock').getBoundingClientRect().top};
    });
    assert.ok(reading.scroll>0 && reading.focused && reading.top>=reading.header && reading.bottom<=reading.dock,JSON.stringify(reading));
    await page.emulateMedia({reducedMotion:'no-preference'});
  }
  await page.locator('.arcana-recommend-tabs').waitFor();
  assert.ok(await page.locator('.arcana-routes button').first().isVisible());
  await page.locator('.arcana-routes button').first().click();
  assert.ok(await page.locator('.arcana-route-details').isVisible());
  const changes=page.locator('.arcana-route-details tr[data-status]');
  assert.equal(await changes.count(),24);
  assert.deepEqual(await changes.evaluateAll(rows=>rows.map(r=>r.cells[r.cells.length-2].textContent.slice(0,2))),
    Array.from({length:24},(_,i)=>(i%4+1)+'번'));
  assert.equal(await page.locator('.arcana-route-details td[rowspan="4"]').count(),6);
  assert.match(await changes.nth(0).textContent(),/수호의 성배.*1번.*예리한 일격.*유지/s);
  assert.match(await changes.nth(20).textContent(),/징벌의 천칭.*1번.*예리한 일격 \+2.*추가/s);
  assert.equal(await page.locator('[data-arcana-type="성배"]').textContent(),'활력의 성배');
  const rankedGrail=page.locator('.arcana-route-details [data-item="수호의 성배"]');
  assert.match(await rankedGrail.textContent(),/세트 변경/);
  assert.ok((await rankedGrail.locator('img').getAttribute('src')).endsWith('Grail_u_CureSet1.png'));
  const refBox=page.locator('.arcana-ranked-set');
  await refBox.locator('summary').click();
  assert.equal(await refBox.locator('[data-item]').count(),4);
  await refBox.locator('summary').click();
  assert.match(await page.evaluate(()=>ArcanaApp.cardEditor.getGuideText()),/수호의 성배 .*세트 변경/);
  assert.match(await page.evaluate(()=>ArcanaApp.cardEditor.getGuideText()),/아르카나별 4칸 · 현재 → 추천[\s\S]*징벌의 천칭 · 1번 · — → 예리한 일격 \+2 추가/);
  const main=await page.evaluate(()=>{
    const result=ArcanaApp.state.recommendationMeta.rows.find(row=>row.skill==='예리한 일격');
    return {current:result.current,bonus:result.bonus,final:result.finalLevel,missing:ArcanaApp.state.recommendationMeta.rows.some(row=>row.skill==='도약 찍기')};
  });
  assert.deepEqual(main,{current:10,bonus:4,final:20,missing:false});
  await checkResultColumns(page,mobile);
  if(mobile){
    const download=page.waitForEvent('download');
    await page.locator('#arcanaSaveResult').click();
    assert.equal((await download).suggestedFilename(),'아르카나-추천-가이드.txt');
    await page.locator('#arcanaClearResult').click();
    assert.equal(await page.locator('.arcana-routes').count(),0);
    assert.equal(await page.evaluate(()=>ArcanaApp.state.characterSkillsSaved),true);
  }
  await expandControls();
  await open.click();
  await dialog.getByRole('button',{name:/테스트 본캐/}).click();
  await dialog.waitFor({state:'hidden'});
  assert.match(await page.locator('#arcanaImportSource').textContent(),/저장본/);
  const calls=()=>page.evaluate(()=>window.arcanaFixtureRequests.filter(x=>x[2]===23).map(x=>x[1]));
  assert.deepEqual(await calls(),['arcanaPreview','status','arcanaPreview','status']);
  await expandControls();
  await page.locator('#arcanaRefresh').click();
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(await calls(),['arcanaPreview','status','arcanaPreview','status','status','overview']);
  await expandControls();
  await open.click();
  await dialog.locator('.picker-trim').waitFor();
  assert.equal(await dialog.locator('.picker-name').innerText(),'테스트 본캐');
  assert.match(await dialog.locator('.picker-trim').evaluate(el=>getComputedStyle(el).outlineWidth),/2px/);
  assert.equal(await dialog.locator('.picker-badge').evaluate(el=>getComputedStyle(el).borderTopWidth),'2px');
  await dialog.locator('.picker-next').click();
  const face=await dialog.locator('.picker-portrait').elementHandle();
  await dialog.getByRole('button',{name:/테스트 부캐/}).click();
  await dialog.locator('.picker-cell.filled').nth(3).waitFor({timeout:2200});
  assert.equal(await face.evaluate(node=>node.isConnected),true);
  assert.equal(await dialog.locator('.picker-cell').count(),12);
  assert.equal(await dialog.locator('.picker-cell.filled').count(),4);
  const motion=await dialog.locator('.picker-track').evaluate(track=>{
    const ui=ArcanaApp.characterImport.request.plate;
    ui.update({progress:{overall:{done:4,total:24}}},1,0);
    const frames=track.lastElementChild.getAnimations()[0].effect.getKeyframes();
    ui.update({progress:{overall:{done:8,total:24}}},1,0);
    return frames.map(f=>[Number(f.opacity),f.transform]);
  });
  assert.equal(motion[0][0],0);
  assert.equal(motion.at(-1)[0],1);
  assert.ok(motion.some(f=>f[1].includes('-3px')));
  await page.waitForTimeout(590);
  assert.equal(await dialog.locator('.picker-line').count(),1);
  assert.equal(await dialog.locator('.picker-line').innerText(),'장비 스킬을 확인해요.');
  const stages=await page.evaluate(()=>{
    const ui=ArcanaApp.characterImport.request.plate;
    return Array.from({length:25},(_,done)=>{
      ui.update({progress:{overall:{done,total:24}}},1,0);
      const line=document.querySelector('.picker-line:last-child');
      return [document.querySelectorAll('.picker-cell.filled').length,line.scrollWidth<=line.clientWidth+1];
    });
  });
  assert.ok(stages.every(([n,fits],i)=>n===Math.floor(i/2)&&fits),JSON.stringify(stages));
  await dialog.waitFor({state:'hidden'});
  const alt=page.locator('.arcana-active-choice[data-skill="소환: 불의 정령"]');
  assert.equal(await page.evaluate(()=>ArcanaApp.skillTargetRules.cost('소환: 불의 정령',20)),8);
  assert.match(await alt.textContent(),/12 → –/);
  assert.equal(await alt.getAttribute('data-level'),'0');
  await expandControls();
  await open.click();
  await page.evaluate(()=>{ArcanaApp.classService.getItem('brawler').disabled=true;});
  await dialog.locator('.picker-prev').click();
  const brawler=dialog.getByRole('button',{name:/테스트 권성/});
  await brawler.click();
  await dialog.getByRole('button',{name:'최신 화면 열기'}).waitFor();
  assert.equal(await page.evaluate(()=>ArcanaApp.state.importedCharacter.id),67);
  await page.evaluate(()=>{delete ArcanaApp.classService.getItem('brawler').disabled;});
  await dialog.locator('#arcanaImportClose').click();
  await expandControls();
  await open.click();
  await dialog.locator('.picker-prev').click();
  await brawler.click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>ArcanaApp.state.currentClassKey),'brawler');
  assert.match(await page.locator('.arcana-active-choice[data-skill="폭주"]').textContent(),/14 → –/);
  const requests=await page.evaluate(()=>window.arcanaFixtureRequests);
  assert.ok(requests.some(row=>row[0]==='kinojo-member-profile'&&row[2]==='fixture-session'));
  assert.equal(requests.some(row=>row[1]==='start'&&row[2]===23),false);
  assert.deepEqual(requests.filter(row=>row[2]===67).map(row=>row[1]),['arcanaPreview','status','start','status','overview']);
  await page.evaluate(()=>{
    window.arcanaFixtureToken='';
    window.dispatchEvent(new Event('kinojo:auth-changed'));
  });
  assert.equal(await page.locator('#arcanaImportSource').isVisible(),false);
  assert.ok(await page.locator('#arcanaClassPrompt').isVisible());
  const field=page.locator('#arcanaPublicName');
  const button=await open.boundingBox(), input=await field.boundingBox();
  assert.ok(button.height>=48 && input.height>=44 && input.y>=button.y+button.height);
  await field.fill('고데기');
  await expandControls();
  await field.press('Enter');
  assert.equal(await field.evaluate(el=>el.validity.valid),false);
  await field.fill('고데기[지켈]');
  await expandControls();
  await field.press('Enter');
  await dialog.waitFor({state:'hidden'});
  await page.locator('#arcanaImportSource:not([hidden])').waitFor({state:'attached'});
  assert.deepEqual(await page.evaluate(()=>window.guestRequest),{action:'guestSkills',name:'고데기',server:'지켈',start:true,wantBasic:true,webComposition:1,preferStored:true});
  assert.equal(await page.evaluate(()=>ArcanaApp.equipmentEditor.draft.ring1[0]),'예리한 일격');
  await page.evaluate(()=>{ArcanaApp.equipmentEditor.draft.ring1=[];});
  await expandControls();
  await field.press('Enter');
  await dialog.waitFor({state:'hidden'});
  assert.match(await page.locator('#arcanaImportSource').textContent(),/저장본/);
  assert.equal(await page.evaluate(()=>ArcanaApp.equipmentEditor.draft.ring1[0]),'예리한 일격');
  const guestCalls=()=>page.evaluate(()=>window.arcanaFixtureRequests.filter(x=>x[1]==='guestSkills').length);
  assert.equal(await guestCalls(),2);
  await expandControls();
  await page.locator('#arcanaRefresh').click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await guestCalls(),3);
  await page.evaluate(async()=>{
    const cache=ArcanaApp.snapshotCache;
    const key=['public','지켈','고데기'];
    await cache.run('readwrite',store=>store.put({key,expires:Date.now()-1,snapshot:{}}));
    await cache.prune();
    if(await cache.run('readonly',store=>store.get(key)))throw Error('Expired snapshot retained');
  });
  await expandControls();
  await field.press('Enter');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await guestCalls(),4);
}

async function checkClassToolbar(page,mobile){
  const layout=await page.locator('.arcana-workspace-header').evaluate((header,mobileView)=>{
    const picker=header.querySelector('.arcana-class-deck');
    const title=header.querySelector('h1').getBoundingClientRect();
    if(mobileView){
      const trigger=header.querySelector('#arcanaMobileClassButton').getBoundingClientRect();
      return {titleRight:title.right,pickerLeft:trigger.left,rows:1};
    }
    const strip=picker.getBoundingClientRect();
    const rows=[...picker.children].map(button=>button.getBoundingClientRect().top);
    return {titleRight:title.right,pickerLeft:strip.left,rows:new Set(rows).size,
      overflow:picker.scrollWidth>picker.clientWidth,scrollbar:getComputedStyle(picker).scrollbarWidth};
  },mobile);
  assert.ok(layout.pickerLeft>=layout.titleRight);
  assert.equal(layout.rows,1);
  if(mobile){
    for(const [width,height] of [[320,640],[840,880],[390,844]]){
      await page.setViewportSize({width,height});
      const positions=()=>page.evaluate(()=>['.arcana-workspace-header','#arcanaImportOpen','#arcanaPublicSearch','#arcanaMobileTabs','#arcanaSkillsPanel header','#arcanaMobileActions'].map(s=>{
        const b=document.querySelector(s).getBoundingClientRect();
        return [b.top,b.bottom];
      }));
      const before=await positions();
      await page.locator('#arcanaSkillsPanel').evaluate(panel=>{panel.scrollTop=panel.scrollHeight;});
      assert.deepEqual(await positions(),before);
      assert.ok(before.every(([y,b])=>b>y) && before[1][0]>=before[0][1]-1 && before[2][0]>=before[0][1]-1 &&
        before[3][0]>=Math.max(before[1][1],before[2][1])-1 && before[4][0]>=before[3][1]-1 && before[5][0]>=before[4][1]-1,
      JSON.stringify({width,before}));
      const search=await page.locator('#arcanaPublicSearch').boundingBox();
      const load=await page.locator('#arcanaImportOpen').boundingBox();
      assert.ok(search.y>=load.y+load.height-1 || search.x>=load.x+load.width-1);
      const bgm=await page.locator('[data-home-bgm]').count()?await page.locator('[data-home-bgm]').boundingBox():null;
      if(bgm)assert.ok(search.y+search.height<=bgm.y+1);
      assert.ok(before.at(-1)[1]<=height);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      await page.locator('#arcanaSkillsPanel').evaluate(panel=>{panel.scrollTop=0;});
    }
    return;
  }
  assert.equal(layout.scrollbar,'none');
  await page.evaluate(()=>{
    const spacer=document.createElement('div');
    spacer.id='arcanaTestSpacer';
    spacer.style.height='1200px';
    document.querySelector('.arcana-page').append(spacer);
    window.scrollTo(0,400);
  });
  await page.waitForFunction(()=>{
    const toolbar=document.querySelector('.arcana-workspace-header');
    return window.scrollY>200 && Math.abs(toolbar.getBoundingClientRect().top-parseFloat(getComputedStyle(toolbar).top))<1;
  });
  await page.evaluate(()=>{
    document.getElementById('arcanaTestSpacer').remove();
    window.scrollTo(0,0);
  });
}

async function checkSegments(page){
  const layout=await page.evaluate(()=>{
    const colors=['#arcanaSkillsPanel','#arcanaRingsPanel','#arcanaCardsPanel']
      .map(panel=>getComputedStyle(document.querySelector(panel+' > header')).backgroundColor);
    const tight=(selector,gap=0)=>{
      const boxes=[...document.querySelectorAll(selector+' button')].map(button=>button.getBoundingClientRect());
      return boxes.slice(1).every((box,index)=>{
        const previous=boxes[index];
        return Math.abs(box.top-previous.top)<1 ? Math.abs(box.left-previous.right-gap)<1 : Math.abs(box.top-previous.bottom-gap)<1;
      });
    };
    return {colors,rings:tight('.arcana-ring-tabs',6),cards:tight('.arcana-owned-tabs',6)};
  });
  assert.deepEqual(layout,{colors:Array(3).fill('rgb(255, 255, 255)'),rings:true,cards:true});
  const tab=page.locator('[data-ring-key="ring2"]');
  const properties=()=>tab.evaluate(button=>{
    const line=getComputedStyle(button,'::after');
    const label=getComputedStyle(button.querySelector('span'));
    return {opacity:Number(line.opacity),scale:new DOMMatrix(label.transform).a,weight:Number(label.fontWeight)};
  });
  assert.equal((await properties()).opacity,0);
  await tab.hover();
  await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[data-ring-key="ring2"]'),'::after').opacity)>.99);
  const hovered=await properties();
  assert.ok(hovered.scale>1.04 && hovered.weight>=700);
  assert.equal(await tab.getAttribute('aria-pressed'),'false');
  await page.mouse.move(0,0);
}

async function checkLevelButtons(page,mobile){
  const entries=page.locator('#arcanaTargetSkillList .kj-line');
  const passives=page.locator('#arcanaPassives .kj-line');
  const checkRows=async (rows,n,levels)=>{
    assert.equal(await rows.count(),n);
    const all=await rows.evaluateAll(lines=>lines.map(line=>Array.from(line.querySelectorAll('button'),b=>[b.dataset.skill,Number(b.dataset.level)])));
    assert.equal(new Set(all.map(pair=>pair[0][0])).size,n);
    for(const pair of all){
      assert.deepEqual(pair.map(x=>x[1]),levels);
      assert.equal(pair[0][0],pair[1][0]);
    }
  };
  await checkRows(entries,12,[16,20]);
  // Choosing a class creates rows before the icon map request completes.
  await entries.locator('img').nth(11).waitFor({state:'attached',timeout:8500});
  assert.equal(await entries.locator('img').count(),12);
  const first=entries.first();
  for(const goal of [16,20,20]){
    const b=first.locator('[data-level="'+goal+'"]');
    const was=await b.getAttribute('aria-pressed');
    await b.click();
    assert.equal(await b.getAttribute('aria-pressed'),was==='true'?'false':'true');
    assert.equal(await first.locator('[aria-pressed=true]').count(),was==='true'?0:1);
  }
  await first.locator('[data-level="20"]').click();
  const name=await first.locator('button').first().getAttribute('data-skill');
  await page.locator('.kj-strip button').last().click();
  const usage=await passives.evaluateAll(lines=>lines.map(line=>Array.from(line.querySelectorAll('button'),b=>({
    skill:b.dataset.skill,level:Number(b.dataset.level),pct:b.querySelector('small').textContent,title:b.title
  }))));
  assert.equal(usage.length,10);
  assert.equal(new Set(usage.map(row=>row[0].skill)).size,10);
  for(const row of usage){
    assert.ok(row.length===1||row.length===2);
    assert.equal(new Set(row.map(x=>x.level)).size,row.length);
    for(const [i,o] of row.entries()){
      const match=o.title.match(/(\d+) \/ (\d+)명/);
      assert.ok(match&&o.skill===row[0].skill&&o.level>=1&&o.level<=36);
      assert.equal(o.pct,Number((100*Number(match[1])/Number(match[2])).toFixed(1))+'%');
      if(i)assert.ok(parseFloat(o.pct)>=5&&parseFloat(o.pct)<=parseFloat(row[0].pct));
    }
  }
  const selected=[];
  const choices=name=>usage.find(row=>row[0].skill===name);
  assert.deepEqual(choices('위세').map(o=>[o.level,o.pct]),[[36,'82.9%'],[35,'7.1%']]);
  assert.deepEqual(choices('폭주 증폭').map(o=>[o.level,o.pct]),[[34,'21.4%'],[33,'21.4%']]);
  const goals=[choices('위세')[0],choices('폭주 증폭')[1]];
  for(const {level:goal,skill:target} of goals){
    const b=passives.locator('[data-skill="'+target+'"][data-level="'+goal+'"]:enabled');
    const skill=await b.getAttribute('data-skill');
    await b.click();
    selected.push([skill,goal]);
    assert.equal(await passives.locator('[data-level="'+goal+'"][aria-pressed=true]').count(),1);
  }
  assert.equal(new Set(selected.map(x=>x[0])).size,2);
  await page.locator('.kj-strip button').first().click();
  assert.equal(await first.locator('[data-level="20"]').getAttribute('aria-pressed'),'true');
  if(!mobile){
    const sizes=page.locator('#arcanaEquipmentEditor .kj-sizes button');
    const slots=page.locator('#arcanaEquipmentEditor .kj-grid button');
    for(const [key,n] of [['4',4],['5',5],['6',6],['+1',7],['+1',6]]){
      await page.locator('#arcanaEquipmentEditor .kj-sizes').getByText(key,{exact:true}).first().click();
      assert.equal(await slots.evaluateAll(nodes=>nodes.filter(x=>!x.disabled).length),n);
    }
    await slots.first().click();
    const options=page.locator('#arcanaRingOptions .kj-picks button');
    assert.equal(await options.count(),13);
    await options.first().click();
    await slots.nth(1).click();
    assert.equal(await options.first().isDisabled(),true);
    await page.keyboard.press('Escape');
    await slots.first().click();
    await options.last().click();
    assert.equal(await page.evaluate(()=>ArcanaApp.equipmentEditor.draft.ring1.length),0);
    await page.locator('.kj-ring').last().locator('button').first().click();
    assert.equal(await page.evaluate(()=>ArcanaApp.equipmentEditor.activeKey),'ring2');
  }
  await page.locator(mobile?'#arcanaSaveCharacterLevels':'#arcanaSaveAll').click();
  await page.waitForFunction(()=>ArcanaApp.state.characterSkillsSaved);
  await page.locator('#arcanaRunSimulation').click();
  await page.waitForFunction(()=>ArcanaApp.state.recommendationMeta?.rows?.length);
  const rows=await page.evaluate(()=>ArcanaApp.state.recommendationMeta.rows.map(r=>[r.skill,r.finalLevel]));
  for(const [k,v] of [...selected,[name,20]])assert.equal(new Map(rows).get(k),v,k);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log('Verified skill rows, ranked exact levels and rates, passive goals, save and analysis',mobile,rows);
}

async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const root='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true});
  try{
    const errors=[];
    const setup=async context=>{
      const page=await context.newPage();
      page.on('pageerror',error=>errors.push(error.message));
      await isolatePlaywrightPage(page);
      await page.route(/supabase\.co\//, route=>route.fulfill({json:[]}));
      if (process.env.ARCANA_LIVE_ICONS !== '1') {
        const fixture=path.join(rootDir,'arcana/assets/skill-icons/gladiator_charge_strike.png');
        await page.route(/^https:\/\/(?:assets\.playnccdn\.com\/static-aion2-gamedata\/resources\/|fizz-download\.playnccdn\.com\/download\/|rc-fizz-download\.plaync\.com\/download\/)/,
          route=>route.fulfill({path:fixture,contentType:'image/png'}));
      }
      return page;
    };
    // A normal page load does not exercise the persistent player and its projected toolbar.
    const host=await setup(await browser.newContext({viewport:{width:1440,height:900}}));
    await host.route('**/ui/kinojo-web-bgm.js*',route=>route.fulfill({contentType:'text/javascript',body:''}));
    await host.route('**/ui/kinojo-home-bgm.js*',route=>route.fulfill({
      contentType:'text/javascript',body:'if(self===top){const player=document.createElement("div");player.dataset.homeBgm="";player.style="position:fixed;bottom:0;height:56px";document.body.append(player)}'
    }));
    await host.goto(root+'/daevanion/',{waitUntil:'domcontentloaded'});
    await host.locator('#kjSwitch').waitFor();
    assert.ok(await host.evaluate(()=>window.KinojoBgmNavigation.navigate('/arcana/')));
    const embedded=host.frameLocator('iframe[data-kinojo-content]');
    const input=embedded.locator('#kjChoice #arcanaPublicName');
    await embedded.locator('#kjLoadout[data-empty]').waitFor();
    for(const selector of ['#skills','#ring','#card','#actions']){
      assert.ok(await embedded.locator('#kjLoadout '+selector).isVisible());
    }
    assert.equal(await embedded.locator('#kjLoadout .slots .compare').count(),8);
    assert.equal(await embedded.locator('#kjLoadout .types .type').count(),6);
    assert.equal(await embedded.locator('#kjLoadout #actions button:disabled').count(),3);
    assert.equal(await embedded.locator('#kjLoadout [data-skill]').count(),0);
    await embedded.locator('#kjSwitch').click();
    await input.fill('테스트[지켈]',{timeout:8000});
    assert.equal(await input.inputValue(),'테스트[지켈]');
    assert.equal(await embedded.locator('#arcanaImportOpen').isVisible(),true);
    assert.equal(await host.locator('#kinojoFrameRow').isVisible(),false);
    await host.goBack();
    await host.locator('#kjSwitch').waitFor();
    await host.close();
    const page=await setup(await browser.newContext({deviceScaleFactor:1.75,viewport:{width:1440,height:900}}));
    await page.goto(root+'/arcana/',{waitUntil:'domcontentloaded'});
    await page.locator('[data-class-key="gladiator"]').waitFor({state:"attached"});
    await page.locator('.kinojo-page-grid').waitFor({state:'attached'});
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('#arcanaMainLayout').isVisible(),false);
    assert.equal(await page.locator('#arcanaClassEntryGate').count(),0);
      assert.equal(await page.locator('[data-class-key]:visible,#arcanaMobileClassButton:visible,#quickClass:visible').count(),0);
      await page.click('#kjSwitch');
      assert.ok(await page.locator('#arcanaImportOpen').isVisible());
      assert.ok(await page.locator('#arcanaPublicName').isVisible());
      assert.ok((await page.locator('#kjChoice').boundingBox()).width<=340);
      await page.keyboard.press('Escape');
      await page.evaluate(()=>ArcanaApp.classSelector.choose('brawler'));
    const mobile=await setup(await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36'}));
    const paired=await page.locator('#arcanaTargetSkillList .kj-line').count()>0;
    if(paired){
      await checkLevelButtons(page,false);
      await mobile.goto(root+'/m/arcana/',{waitUntil:'domcontentloaded'});
      await mobile.waitForURL('**/arcana/?view=mobile');
      assert.equal(await mobile.locator('[data-class-key]:visible,#arcanaMobileClassButton:visible,#quickClass:visible').count(),0);
      await mobile.click('#kjSwitch');
      assert.ok(await mobile.locator('#arcanaImportOpen').isVisible());
      assert.ok(await mobile.locator('#arcanaPublicName').isVisible());
      assert.ok((await mobile.locator('#kjChoice').boundingBox()).width<=340);
      await mobile.keyboard.press('Escape');
      await mobile.evaluate(()=>ArcanaApp.classSelector.choose('brawler'));
      await checkLevelButtons(mobile,true);
    }else{
    const active=page.locator('#arcanaTargetSkillList button');
    const passive=page.locator('#arcanaPassives button');
    assert.equal(await active.count(),12);
    assert.equal(await passive.count(),10);
    assert.equal(await active.first().getAttribute('data-skill'),'폭주');
    assert.equal(await passive.first().getAttribute('data-skill'),'위세');
    await active.first().click();
    assert.equal(await active.first().getAttribute('data-level'),'20');
    for(let i=1;i<6;i++)await active.nth(i).click();
    await active.nth(6).click();
    await active.nth(6).click();
    await page.locator('#arcanaPassives [data-skill="위세"]').click();
    await page.locator('#arcanaPassives [data-skill="폭주 증폭"]').click();
    await page.locator('#arcanaSaveAll').click();
    await page.locator('#arcanaRunSimulation').click();
    await page.locator('.arcana-priority').waitFor();
    const priorityRows=await page.evaluate(()=>ArcanaApp.state.recommendationMeta.rows);
    assert.deepEqual(priorityRows.slice(0,3).map(r=>[r.skill,r.finalLevel]),
      [['위세',36],['폭주 증폭',32],[await active.nth(6).getAttribute('data-skill'),16]]);
    assert.ok(priorityRows.slice(3).every(r=>r.finalLevel>=16));
    assert.ok(priorityRows.slice(3).some(r=>r.finalLevel===16 && r.targetLevel===20));
    assert.match(await page.evaluate(()=>ArcanaApp.cardEditor.getGuideText()),/패시브 우선/);
    await page.goto(root+'/arcana/',{waitUntil:'domcontentloaded'});
    await page.locator('[data-class-key="gladiator"]').click();
    await page.waitForFunction(()=>Boolean(document.querySelector('.arcana-active-choice img')?.naturalWidth));
    assert.equal(await page.locator('.arcana-active-choice img').count(),12);
    assert.ok(await page.locator('.arcana-active-choice img').evaluateAll(images=>images.every(img=>
      ['assets.playnccdn.com','fizz-download.playnccdn.com','rc-fizz-download.plaync.com'].includes(new URL(img.src).hostname))));
    for(const key of ['characterLevels','equipmentOptions','ownedArcanaCards','recommendArcanaCards']){
      assert.ok(await page.locator(sel(key)).isVisible(),key);
    }
    await checkAlignment(page);
    await checkClassToolbar(page,false);
    await checkSegments(page);
    await page.setViewportSize({width:1208,height:900});
    await checkAlignment(page);
    await page.setViewportSize({width:1440,height:900});
    const firstSkill=page.locator('.arcana-active-choice[data-skill="예리한 일격"]');
    const labelOffset=()=>firstSkill.evaluate(button=>
      button.querySelector('.arcana-skill-label').getBoundingClientRect().top-button.getBoundingClientRect().top);
    const before=await labelOffset();
    for(const level of ['20','16','0']){
      await firstSkill.click();
      assert.equal(await firstSkill.getAttribute('data-level'),level);
    }
    const choicesForLevel=page.locator('.arcana-active-choice');
    for(let n=0;n<7;n++)await choicesForLevel.nth(n).click();
    await choicesForLevel.nth(7).click();
    assert.equal(await choicesForLevel.nth(7).getAttribute('data-level'),'0');
    await choicesForLevel.nth(6).click();
    for(const n of [7,8]){
      await choicesForLevel.nth(n).click();
      assert.equal(await choicesForLevel.nth(n).getAttribute('data-level'),'16');
    }
    for(let n=0;n<9;n++){
      if(n<6)await choicesForLevel.nth(n).click();
      await choicesForLevel.nth(n).click();
      assert.equal(await choicesForLevel.nth(n).getAttribute('data-level'),'0');
    }
    await firstSkill.click();
    assert.equal(await firstSkill.getAttribute('data-level'),'20');
    const after=await labelOffset();
    assert.ok(Math.abs(before-after)<=1);
    await page.locator('#arcanaSaveAll').click();
    await page.locator('#arcanaRunSimulation[aria-disabled="false"]').waitFor();
    const fixedBars=()=>page.evaluate(()=>{
      const box=selector=>document.querySelector(selector).getBoundingClientRect();
      return {headerGap:box(".arcana-workspace-header").top-box(".kinojo-topbar").bottom,
        headerHeight:box(".arcana-workspace-header").height, dockTop:box(".arcana-action-dock").top,
        dockHeight:box(".arcana-action-dock").height};
    });
    await page.evaluate(()=>window.scrollTo(0,0));
    const atTop=await fixedBars();
    await page.evaluate(()=>window.scrollTo(0,document.scrollingElement.scrollHeight));
    assert.ok(await page.evaluate(()=>scrollY>0));
    assert.deepEqual(await fixedBars(),atTop);
    assert.ok(atTop.dockHeight<=48 && atTop.headerGap===0);
    await page.evaluate(()=>window.scrollTo(0,0));
    const ring=page.locator('[data-ring-skill]');
    for(let index=0;index<3;index++)await ring.nth(index).click();
    assert.equal(await page.locator('#arcanaSaveEquipment').isDisabled(),true);
    for(let index=3;index<6;index++)await ring.nth(index).click();
    assert.equal(await ring.nth(6).isDisabled(),true);
    await ring.nth(5).click();
    assert.equal(await ring.nth(6).isDisabled(),false);
    await page.locator('#arcanaSaveAll').click();
    await page.locator('#arcanaSaveEquipment:disabled').waitFor({state:'attached'});
    await page.locator('[data-ring-key=ring2]').click();
    assert.match(await page.locator('#arcanaRingCount').textContent(),/^0 \/ 6/);

    const slot=page.locator('.arcana-owned-slots button');
    const empty=await slot.allTextContents();
    assert.equal(empty.length,4);
    assert.ok(empty.every(text=>text.includes('빈 슬롯')&&text.includes('눌러서 스킬 추가')));
    const slotBefore=await slot.first().boundingBox();
    await slot.first().click();
    const dialog=page.locator('#arcanaSlotDialog');
    assert.ok(await dialog.isVisible());
    assert.equal((await slot.first().boundingBox()).y,slotBefore.y);
    assert.ok(Math.abs((await dialog.boundingBox()).y-slotBefore.y-slotBefore.height-8)<1);
    assert.equal(await dialog.locator('.arcana-slot-scroll').evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');
    assert.equal(await dialog.locator('.arcana-slot-scroll img').count(),12);
    const dialogBefore=await dialog.boundingBox();
    const choices=dialog.locator('.arcana-slot-skill-row');
    const rowSpacing=()=>choices.evaluateAll(rows=>rows.map(row=>[row.offsetTop-rows[0].offsetTop,row.offsetHeight]));
    const spacing=await rowSpacing();
    await choices.nth(1).locator(':scope > button').click();
    await checkLevelRow(dialog);
    assert.deepEqual(await rowSpacing(),spacing);
    await choices.first().locator(':scope > button').click();
    await checkLevelRow(dialog);
    assert.deepEqual(await rowSpacing(),spacing);
    assert.equal(await dialog.locator('.arcana-slot-skill-row > button').count(),12);
    assert.equal(await dialog.locator('.arcana-slot-skill-row:has(.arcana-slot-levels)').count(),1);
    assert.deepEqual(await dialog.boundingBox(),dialogBefore);
    await dialog.locator('.arcana-slot-levels button').last().click();
    assert.match(await slot.first().textContent(),/\[LV\. 4\]/);
    await slot.nth(1).click();
    assert.equal(await dialog.locator('.arcana-slot-scroll button').first().isDisabled(),true);
    await dialog.locator('.arcana-slot-scroll button').nth(1).click();
    assert.equal(await dialog.locator('.arcana-slot-levels button').last().isDisabled(),true);
    await dialog.locator('.arcana-slot-levels button').nth(2).click();
    assert.match(await page.locator('#arcanaOwnedGrowth').textContent(),/5 \/ 5/);
    assert.deepEqual(await page.locator('[data-arcana-type]').allTextContents(),['성배','양피지','나침반','종','거울','천칭']);
    const sets=page.locator('#arcanaSetReference details').first();
    await sets.locator('summary').click();
    await sets.locator('div').first().waitFor();
    assert.equal(await sets.locator('div').first().locator('img').count(),10);
    await sets.locator('summary').click();
    await page.locator('[data-arcana-type="양피지"]').click();
    assert.equal(await page.locator('.arcana-owned-page:not(.is-outgoing) h3').textContent(),'양피지');
    await page.locator('.arcana-owned-page.is-outgoing').waitFor({state:'detached'});
    await page.locator('[data-arcana-type="성배"]').click();
    await page.locator('.arcana-owned-page.is-outgoing').waitFor({state:'detached'});
    assert.match(await slot.first().textContent(),/\[LV\. 4\]/);
    await page.locator('#arcanaSaveAll').click();
    await page.locator('#arcanaRunSimulation').click();
    await page.locator('.arcana-recommend-tabs').waitFor();
    const analysis=await page.evaluate(()=>ArcanaApp.state.recommendationMeta.rows.find(row=>row.skill==='예리한 일격'));
    assert.equal(analysis.owned,4);
    assert.equal(analysis.equipment,1);
    assert.equal(analysis.targetLevel,20);
    const plans=page.locator('.arcana-routes button');
    assert.equal(await plans.count(),2);
    assert.match(await plans.first().textContent(),/아르카나 1개/);
    assert.equal(analysis.cardTotal,5);
    await plans.nth(1).click();
    assert.match(await page.locator('.arcana-route-details').textContent(),/반지 2/);
    assert.match(await page.evaluate(()=>ArcanaApp.cardEditor.getGuideText()),/반지 옵션 1곳 변경[\s\S]*반지 2 · 빈 슬롯 → 예리한 일격 \+1/);
    assert.equal(await page.evaluate(()=>ArcanaApp.state.recommendationMeta.rows[0].equipment),2);
    await plans.first().click();
    assert.doesNotMatch(await page.locator('.arcana-route-details').textContent(),/반지 2/);
    assert.equal(await page.evaluate(()=>ArcanaApp.state.recommendationMeta.rows[0].equipment),1);
    const invalid=await page.evaluate(()=>{
      const state=ArcanaApp.state;
      const old={skills:state.selectedTargetSkills,levels:state.targetSkillLevels};
      state.selectedTargetSkills=state.activeSkills.slice(0,7);
      state.targetSkillLevels=Object.fromEntries(state.selectedTargetSkills.map(skill=>[skill,20]));
      const result=ArcanaApp.recommendation.validateSevenTwentyOwnedCards({'성배':[{skill:state.activeSkills[0],level:3}]});
      state.selectedTargetSkills=old.skills; state.targetSkillLevels=old.levels;
      return result;
    });
    assert.equal(invalid.ok,false);
    await page.locator('[data-class-key="templar"]').click();
    await page.locator('#arcanaConfirmModal').waitFor();
    await page.locator('#arcanaConfirmCancel').click();
    assert.equal(await page.locator('[data-class-key="gladiator"]').getAttribute('aria-pressed'),'true');

    await page.locator('#arcanaClearAll').click();
    await page.locator('#arcanaConfirmOk').click();
    const reset = await page.evaluate(()=>({
      classKey:ArcanaApp.state.currentClassKey, skills:ArcanaApp.state.selectedTargetSkills,
      rings:ArcanaApp.equipmentEditor.draft, cards:ArcanaApp.state.ownedCards,
      generated:ArcanaApp.state.recommendationGenerated,
      stored:['ARCANA_OWNED_CARDS','ARCANA_EQUIPMENT_OPTIONS'].map(key=>localStorage.getItem(key))
    }));
    assert.deepEqual(reset,{classKey:'gladiator',skills:[],rings:{ring1:[],ring2:[]},
      cards:{},generated:false,stored:[null,null]});


    await mobile.goto(root+'/m/arcana/',{waitUntil:'domcontentloaded'});
    await mobile.waitForURL('**/arcana/?view=mobile');
    const mobileClassButton=mobile.locator('#arcanaMobileClassButton');
    const mobileClassDialog=mobile.locator('#arcanaMobileClassDialog');
    assert.equal(await mobileClassDialog.isVisible(),false);
    await mobileClassButton.click();
    assert.ok(await mobileClassDialog.isVisible());
    const pickerBox=await mobileClassDialog.boundingBox();
    assert.ok(Math.abs(pickerBox.x+pickerBox.width/2-195)<1);
    assert.ok(Math.abs(pickerBox.y+pickerBox.height/2-422)<1);
    assert.equal(await mobileClassDialog.locator('[data-class-key]:visible').count(),9);
    await mobile.locator('[data-class-key="elementalist"]').click();
    assert.equal(await mobileClassDialog.isVisible(),false);
    assert.match(await mobileClassButton.getAttribute('aria-label'),/현재 정령성/);
    await mobileClassButton.click();
    assert.ok(await mobileClassDialog.isVisible());
    await mobile.keyboard.press('Escape');
    assert.equal(await mobileClassDialog.isVisible(),false);
    await checkClassToolbar(mobile,true);
    await mobile.locator('.arcana-skill-label.has-prefix').first().waitFor();
    for(const [tab,panel] of [['Skills','characterLevels'],['Rings','equipmentOptions'],['Cards','ownedArcanaCards'],['Analysis','recommendArcanaCards']]){
      await mobile.locator('#arcana'+tab+'Tab').click();
      assert.ok(await mobile.locator(sel(panel)).isVisible());
      assert.equal(await mobile.locator('.arcana-board-panel:visible').count(),1);
    }
    await mobile.locator('#arcanaCardsTab').click();
    await checkAlignment(mobile);
    const mobileSlot=mobile.locator('.arcana-owned-slots button').last();
    await mobileSlot.click();
    const mobileDialog=mobile.locator('#arcanaSlotDialog');
    await mobileDialog.locator('.arcana-slot-dialog-types button').last().click();
    await mobile.waitForFunction(()=>Array.from(document.querySelectorAll('#arcanaSlotDialog .arcana-slot-scroll img')).filter(img=>img.naturalWidth>0).length===10);
    const dimensions=await mobileDialog.boundingBox();
    assert.ok(dimensions.x>=0 && dimensions.x+dimensions.width<=390);
    const mobileAnchor=await mobileSlot.boundingBox();
    assert.ok(dimensions.y>=0 && dimensions.y+dimensions.height<=844 && mobileAnchor.height>0);
    const close=await mobileDialog.locator('[data-close-slot]').boundingBox();
    assert.ok(close.width>=48&&close.height>=48);
    await mobileDialog.locator('.arcana-slot-skill-row > button').first().click();
    await checkLevelRow(mobileDialog);
    assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await mobileDialog.locator('[data-close-slot]').click();
    await mobile.setViewportSize({width:320,height:640});
    await mobileSlot.click();
    const smallPopup=await mobileDialog.boundingBox();
    const smallAnchor=await mobileSlot.boundingBox();
    assert.ok(smallPopup.height>=150 && smallPopup.y+smallPopup.height<=640);
    assert.ok(smallPopup.y>=0 && smallAnchor.height>0);
    await mobileDialog.locator('.arcana-slot-skill-row > button').first().click();
    await checkLevelRow(mobileDialog);
    }
    await checkCharacterImport(page,root,false);
    for (const client of [page,mobile]) {
      await client.goto(root+'/arcana/'+(client===mobile?'?view=mobile':''),{waitUntil:'domcontentloaded'});
      await client.locator('[data-class-key="cleric"]').waitFor({state:'attached'});
      const result=await client.evaluate(()=>{
        const a=ArcanaApp;
        const skills=[['고통의 연쇄',2],['약화의 낙인',1],['단죄',2],['대지의 응보',1]].map(([name,level])=>({name,level}));
        const snapshot={profile:{className:'치유성',characterName:'샘플'},detailRefresh:{refreshedAt:new Date().toISOString()},
          skills:skills.map(({name,level})=>({name,level:10+level,category:'Active'})),
          skillSources:{effects:[],options:skills.map(x=>({...x,arcana:true})),parts:[
            {slot:'Arcana2',name:'활력의 양피지',skills},
            {slot:'Ring1',name:'반지',skills:[{name:'심판의 번개',level:1}]},
            {slot:'Arcana3',name:'나침반',skills:[{name:'재생의 빛',level:1}]}
          ]}};
        const apply=()=>a.characterImport.apply({characterId:111,characterName:'샘플'},snapshot,'');
        apply();
        const original=a.ownedEditor.draft['양피지'].map(x=>x.skill);
        const level=a.state.importedCharacter.levels['단죄'];
        const mismatch={slot:'Arcana4',name:'마력의 종',skills:[{name:'불사의 장막',level:2},{name:'찬란한 가호',level:1}]};
        snapshot.skillSources.parts.push(mismatch);
        apply();
        const box=document.querySelector('#arcanaSkillBasis');
        const warning=box.querySelector('[data-option-issues]').textContent;
        const kept=!box.hidden && box.querySelector('summary').textContent.includes('1건') && a.state.ownedCards['종'].length===1 && a.state.ownedCards['양피지'].length===4 && a.state.equipmentOptions.ring1.length===1;
        snapshot.skillSources.parts.pop();
        apply();
        return {original,level,warning,kept,cleared:!box.open&&!box.querySelector('[data-option-issues]').textContent};
      });
      assert.deepEqual(result.original,['고통의 연쇄','약화의 낙인','단죄','대지의 응보']);
      assert.equal(result.level,10);
      assert.match(result.warning,/마력의 종.*찬란한 가호.*거울/);
      assert.ok(result.kept&&result.cleared);
    }
    const joint=await page.evaluate(()=>{
      const a=ArcanaApp, p=a.gearPlan;
      const types=['성배','양피지','나침반','종','거울','천칭'];
      const active=['A','B','C','D','E','F','G'];
      const pools=a.classSelector.buildArcanaSkillRules(active,['P','Q']);
      const gear=Object.fromEntries(Object.keys(p.gearNames).map(key=>[key,key==='Torso'?[]:[{skill:'P',level:1}]]));
      const cards=Object.fromEntries(['성배','종','천칭'].map(key=>[key,[{skill:'P',level:4}]]));
      const input={types,pools,cards,gear,rings:{ring1:[],ring2:[]},manual:true,targets:[{skill:'P',goal:36,base:14,passive:true}]};
      const single=p.solve(input);
      const pair=p.solve({...input,targets:[...input.targets,{skill:'Q',goal:32,base:14,passive:true}]});
      const clash=p.solve({...input,targets:[...input.targets,...active.map(skill=>({skill,goal:20,base:14}))]});
      return [single.meta.advice.join(' '),pair.meta.rows.map(row=>row.finalLevel).sort(),clash.reason];
    });
    assert.match(joint[0],/흉갑/);
    assert.deepEqual(joint[1],[32,36]);
    assert.match(joint[2],/42점/);
    const priority = await page.evaluate(()=>{
      const types=['성배','양피지','나침반','종','거울','천칭'];
      const pools=ArcanaApp.classSelector.buildArcanaSkillRules(['A','B','C','D','E','F','G'],['P','Q']);
      const rings={ring1:['B','C','D','E'].map(skill=>({skill,level:1})),ring2:[]};
      const solve=(cards,base,allowed=pools)=>ArcanaApp.gearPlan.solve({
        types,gear:{},rings,cards,pools:allowed,targets:[{skill:'A',base,goal:16}]
      }).meta.changes;
      const current={성배:[{skill:'A',level:4}]};
      const full={성배:[{skill:'A',level:1},{skill:'B',level:4},{skill:'C',level:3},{skill:'D',level:1}]};
      const unchanged=ArcanaApp.gearPlan.solve({types,gear:{},rings,cards:current,pools,targets:[{skill:'A',base:12,goal:16}]});
      if(unchanged.routes.length!==1 || unchanged.meta.edits.length)throw Error('Unnecessary alternatives');
      return [solve(current,11),solve(current,12),solve(full,14,{성배:['A','B','C','D']})];
    });
    assert.deepEqual(priority,[
      {total:1,cards:1,rings:0,gear:0},
      {total:0,cards:0,rings:0,gear:0},
      {total:1,cards:0,rings:1,gear:0}
    ]);
    await mobile.setViewportSize({width:390,height:844});
    await checkCharacterImport(mobile,root,true);
    for (const client of [page,mobile]) {
      await client.route('**/rpc/kinojo_web_get_legion_ranking', route=>route.fulfill({json:{pveItems:[
        {character_name:'공개',class_name:'검성',pve_item_level:4500,pve_power_total:1234000,
          profileImageUrl:'/arcana/assets/emblems/class_icon_gladiator.png'}
      ]}}));
      await client.goto(root+'/arcana/?picker=preview'+(client===mobile?'&view=mobile':''));
      await client.locator('.picker-photo').waitFor({timeout:5000});
      assert.equal(await client.locator('.picker-name').innerText(),'공개');
      const styles=await client.evaluate(()=>{
        const css=cls=>getComputedStyle(document.querySelector('.picker-'+cls));
        return ['portrait','identity','badge'].map(cls=>css(cls).borderRadius).concat(
          css('power').backgroundColor,css('level').backgroundColor);
      });
      assert.deepEqual(styles,['26px','999px','50%','rgba(0, 0, 0, 0)','rgba(0, 0, 0, 0)']);
      await client.locator('#arcanaImportClose').click();
      await client.waitForSelector('.picker-select',{state:'detached'});
      await client.evaluate(()=>{
        KinojoAuth.getToken=()=> 'test';
        ArcanaApp.characterImport.invoke=async()=>({ok:true,characters:[
          {characterId:1,isMain:true,characterName:'본캐',className:'검성',displayCombatPower:901020},
          {characterId:2,characterName:'부캐',className:'권성',displayItemLevel:4200,displayCombatPower:1000000,effectiveProfileImageUrl:'/assets/images/classes/class_icon_fighter.png'}
        ]});
        ArcanaApp.characterImport.loadCharacter=(_,c)=>{window.chosen=c.characterId;};
      });
      await client.locator('#kjSwitch').click();
      await client.locator('#arcanaImportOpen').click();
      assert.equal(await client.locator('.picker-name').innerText(),'부캐');
      assert.match(await client.locator('.picker-power').innerText(),/1\.000M/);
      await client.locator('.picker-photo').waitFor({timeout:4000});
      assert.ok(await client.locator('.picker-badge img').evaluate(img=>img.src.endsWith('/arcana/assets/emblems/class_icon_fighter.png')));
      const ratioError=await client.locator('.picker-photo').evaluate(img=>{
        const rect=img.parentElement.getBoundingClientRect();
        if(getComputedStyle(img).objectFit!=='cover')return Infinity;
        return Math.abs(rect.width/rect.height - 5/8);
      });
      assert.ok(ratioError<0.01);
      await client.locator('.picker-next').click();
      assert.equal(await client.locator('.picker-name').innerText(),'본캐');
      assert.match(await client.locator('.picker-power').innerText(),/901\.0K/);
      assert.deepEqual(await client.evaluate(()=>[0,388000,388178,999900,999999,1000000,1232000]
        .map(ArcanaApp.characterCarousel.formatPower)),['—','388.0K','388.2K','999.9K','999.9K','1.000M','1.232M']);
      await client.keyboard.press('ArrowLeft');
      assert.equal(await client.locator('.picker-name').innerText(),'부캐');
      for (const [width,height] of client===mobile?[[320,640],[844,390],[390,844]]:[[1440,900]]) {
        await client.setViewportSize({width,height});
        await client.waitForTimeout(230);
        const shape=await client.evaluate(()=>{
          const get=cls=>document.querySelector('.picker-'+cls);
          const box=cls=>get(cls).getBoundingClientRect();
          return [box('portrait').width===box('identity').width,box('trim').height===box('badge').height,
            getComputedStyle(get('trim')).outlineColor.includes('rgb(219, 107, 107)'),
            getComputedStyle(get("trim")).boxShadow==="none",
            box('level').right<box('power').left,box('portrait').height<=396.1];
        });
        assert.ok(shape.every(Boolean),JSON.stringify({width,height,shape}));
        const bounds=await client.locator('.picker-prev,.picker-next,.picker-portrait,.picker-identity,.picker-counter,#arcanaImportClose').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
        assert.ok(bounds.every(b=>b.x>=-1 && b.y>=-1 && b.right<=width+1 && b.bottom<=height+1 && b.width>0),JSON.stringify(bounds));
      }
      const rect=await client.locator('.picker-portrait').boundingBox();
      await client.mouse.move(rect.x+rect.width*.8,rect.y+60);
      await client.mouse.down();
      await client.mouse.move(rect.x+rect.width*.2,rect.y+60);
      await client.mouse.up();
      assert.equal(await client.locator('.picker-name').innerText(),'본캐');
      await client.waitForTimeout(400);
      await client.locator('.picker-select').click();
      assert.equal(await client.evaluate(()=>window.chosen),1);
      await client.keyboard.press('Escape');
    }
    assert.deepEqual(errors,[]);
    console.log('Desktop and mobile browser checks passed, including character import, recommendation math and passive icons.');
  }finally{await browser.close();server.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;server.close()});
