'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {isolatePlaywrightPage} = require('./helpers/visitor-traffic');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file),'utf8');
const fixture = read('tests/sanctuary-management-fixed-draft-e2e.html');
const mock = fixture.match(/<script>([\s\S]*?)<\/script>/)[1];
const guestAdapter = `
window.guestDelay=50;
const pairCandidates=new Map();
window.guestCalls=[];
window.KinojoSupabase.searchSanctuaryManagementCharacter=async(teamId,query)=>{
 window.guestCalls.push(['lookup',teamId,query]);
 await new Promise(r=>setTimeout(r,window.guestDelay??800));
 const [characterName,serverName]=query.replace(']','').split('[');
 if(characterName==='없음')throw new Error('캐릭터를 찾을 수 없습니다.');
 const candidate={candidateId:crypto.randomUUID(),serverId:serverName==='지켈'?2:3,characterName,serverName,className:'치유성',allowedRelations:['GUEST'],membershipRelation:'GUEST',isOperationalLegion:false,power:characterName==='미달'?399999:400000,itemLevel:characterName==='미달'?9999:1};
 pairCandidates.set(candidate.candidateId,candidate);
 return {ok:true,apiVersion:'2.6',schemaVersion:554,source:'OFFICIAL',candidate};
};
window.KinojoSupabase.runSanctuaryManagementTeamEditor=async(action,body)=>{
 window.guestCalls.push([action,body]);
 if(action==='team-guest')return {ok:true,character:{...pairCandidates.get(body.candidateId),guestId:body.candidateId,isTemporaryGuest:true,relation:'MAIN',isMain:true,characterId:null}};
 if(action==='release-guests')return {ok:true};
 throw new Error(action);
};
`;
const spy = `
  window.calls = [];
  const adapter = window.KinojoSupabase;
  for(const name of Object.keys(adapter)){
    if(!/SanctuaryManagement/.test(name)) continue;
    const method = adapter[name];
    adapter[name] = function(...args){
      const command = name === 'runSanctuaryManagementCommand';
      calls.push([name,...(command ? args.slice(0,3) : args)]);
      return method.apply(this,args);
    };
  }
`;

// Serve the actual styles, scripts and templates without any external endpoints.
async function run(browser, width, reference, mode) {
  const page = await browser.newPage({viewport:{width,height:width===390?844:768}});
  await isolatePlaywrightPage(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(12000);
  const prefix = width===390 ? 'm/' : '';
  const file = reference ? 'tests/sanctuary-management-fixed-draft-e2e.html' : prefix+'sanctuary/index.html';
  const url = new URL('http://localhost/'+file);
  if(mode==='readonly' || mode==='layout') url.search = 'pilot=0&canCreate=0&canEdit=0';
  const scenario = mode==='pair' ? mock.replaceAll('sanctuaryId:1','sanctuaryId:3').replaceAll('power:123456','power:450000')
    .replace('const sanctuaries=[',`
      const force=teams[0].forces[0],party=force.parties[0];
      force.viewerAlreadyAssigned=true;
      const [first,second]=party.slots;
      first.bossRoles={boss1:'9>12',boss2:[7,10]};
      second.occupied=true;
      second.character={...first.character,characterId:987,mainCharacterId:987,ownerMemberId:987,name:'역할중복'};
      second.bossRoles={boss1:'9>12',boss2:[7,11]};
      party.occupiedCount++;party.vacancyCount--;force.occupiedCount++;force.vacancyCount--;
      syncTeam(teams[0]);
      const sanctuaries=[`)
    .replace('minItemLevel:4300','minCombatPower:400000,minLevel:45')
    .replace('minItemLevel:4500','minCombatPower:450000,minLevel:45')
    .replace('sanctuaries,teams:structuredClone(teams)',"entryCatalog:[{category:'성역',name:'무스펠의 성배',level:45,power:400000,mode:'보통'}],sanctuaries,teams:structuredClone(teams)")+guestAdapter : mode==='layout' ? mock.replaceAll('sanctuaryId:1','sanctuaryId:3')
    .replace('const participationForce=makeForce(1,true);',"const participationForce=makeForce(1,true);participationForce.parties[0].slots[0].bossRoles={boss1:'3>3',boss2:[10,11]};") : mock;
  if(mode==='layout'||mode==='pair') url.searchParams.set('id','kaldrix');
  await page.route('**/*', async route => {
    const request = new URL(route.request().url());
    const name = request.pathname.slice(1);
    if(request.origin !== url.origin || route.request().method()!=='GET') return route.abort();
    if (name === file) {
      const html = reference ? fixture.replace(mock,scenario+spy) : read(file)
        .replace(/<section class="sanctuary-management-page-bar"[\s\S]*?<\/section>/,'<header class="kinojo-page-heading"><h1>성역</h1><details class="kinojo-page-filter"><summary>필터</summary><div class="kinojo-page-filter-panel">$&</div></details></header>')
        .replace('kinojo-page-booting','') // Normally cleared by the authentication shell.
        .replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g,(tag,src) =>
          /sanctuary-management\/js\/|sanctuary\/js\/public|core\/kinojo-motion/.test(src) ? tag : '')
        .replace(/<script src="[^"]*sanctuary-management\/js\/sanctuary-management\.js/,tag=>'<script>'+scenario+spy+'</script>'+tag);
      return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    }
    const local = path.resolve(root,name);
    if(!local.startsWith(root+path.sep) || !fs.existsSync(local)) return route.abort();
    return route.fulfill({path:local});
  });
  await page.goto(url.href);
  if(mode==='button'){
    await page.click('#sanEditCurrent');
    await page.locator('[data-sanctuary-edit-team]:visible').first().click();
    await page.locator('[data-draft-slot][data-occupied=false]:enabled').first().click();
    await page.fill('[name=characterQuery]','외부게스트[지켈]');
    await page.click('[data-character-search-submit]');
    const guest=page.locator('[data-draft-register-character]');
    await guest.waitFor();
    assert.equal(await guest.innerText(),'팀용 게스트로 추가');
    const buttons=await page.locator('button:visible').evaluateAll(nodes=>nodes.filter(b=>{
      const style=getComputedStyle(b);
      return style.appearance!=='none'||['outset','inset','groove','ridge'].includes(style.borderTopStyle);
    }).map(b=>b.textContent.trim()));
    assert.deepEqual(buttons,[]);
    assert.equal(await guest.evaluate(b=>getComputedStyle(b).borderTopWidth),'0px');
    assert.deepEqual(errors,[]);
    await page.close();
    return;
  }
  if(mode==='pair'){
    const click=selector=>page.locator(selector).first().click();
    const open='[data-add-pair]';
    const submit='.sg-panel [type=submit]';
    const leave=page.locator('#sanLeaveActions button:visible');
    assert.equal(await leave.innerText(),'내 참가 취소');
    const manageBox=await page.locator('#sanEditCurrent').boundingBox();
    const leaveBox=await leave.boundingBox();
    assert(leaveBox.x>=manageBox.x+manageBox.width&&leaveBox.y===manageBox.y);
    await click('#sanEntry');
    assert.match(await page.innerText('.san-entry tbody'),/400.0K/);
    await click('.san-entry header button');
    await click('#sanEditCurrent');
    await page.locator('[data-sanctuary-edit-team]:visible').first().click();
    const seats=await page.locator('[data-draft-slot]').evaluateAll(nodes=>nodes.map(node=>{
      const seat=node.getBoundingClientRect();
      const control=node.parentElement.querySelector('[data-slot-class-open]').getBoundingClientRect();
      const icon=node.querySelector('.sanctuary-management-draft-character-icon img');
      return {height:seat.height,center:Math.abs(control.y+control.height/2-seat.y-seat.height/2),
        size:Math.min(control.width,control.height),icon:icon?.getBoundingClientRect().width};
    }));
    assert.equal(seats.length,10);
    assert(seats.every(s=>s.height===seats[0].height&&s.center<1&&s.size>=36));
    assert(seats[0].icon>=30);
    await click('[data-slot-class-open]');
    await click('[data-slot-class="ALL"]');
    const first=page.locator('[data-draft-slot][data-slot-number="1"]');
    const second=page.locator('[data-draft-slot][data-slot-number="2"]');
    await first.click();
    await second.click();
    assert.match(await second.innerText(),/역할중복/);
    assert.equal(await page.locator('[data-move-target]').count(),0);
    await first.dragTo(second);
    assert.match(await first.innerText(),/역할중복/);
    await click('[data-undo-roster]');
    await click('[data-draft-slot]:has-text("역할중복")');
    await click('[data-edit-roles]');
    const role=code=>page.locator('.sg-panel [data-role-code="'+code+'"]');
    for(const code of ['9>12','7','11']){
      assert.equal(await role(code).getAttribute('aria-pressed'),'true');
      assert(await role(code).isEnabled());
      await role(code).click();
      assert.equal(await role(code).getAttribute('aria-pressed'),'false');
      assert.equal(await role(code).isDisabled(),code!=='11');
    }
    await role('6>6').click();
    await role('6>6').click();
    await click('.sg-panel [data-apply]');
    await click(open);
    assert.equal(await page.locator('.sg-panel select').count(),0);
    if(width===390){
      await click('[data-seat="0"]:has-text("2포스")');
      assert.match(await page.innerText('.sg-summary'),/본캐\s+2포스[\s\S]*부캐\s+1포스/);
    }
    const total=()=>page.textContent('.san-selection');
    const before=await total();
    await page.fill('#sgName0','별[시엘]');
    await page.fill('#sgName1','별[시엘]');
    await click(submit);
    assert.match(await page.textContent('.sg-message'),/중복/);
    assert.deepEqual(await page.evaluate(()=>guestCalls),[]);
    await page.fill('#sgName1','없음');
    await click(submit);
    await page.waitForSelector('.sg-message.is-error');
    assert.equal(await total(),before);
    assert.deepEqual(await page.evaluate(()=>guestCalls.map(c=>c[0])),['lookup','team-guest','lookup','release-guests']);
    await page.fill('#sgName1','미달');
    await click(submit);
    await page.waitForSelector('.sg-message.is-error');
    assert.match(await page.innerText('.sg-message'),/전투력/);
    assert.equal(await total(),before);
    await page.fill('#sgName1','별');
    await click('[data-role-code="3>3"]');
    await click('[data-role-code="1"]');
    await click('[data-role-code="12"]');
    assert(await page.isDisabled('[data-role-code="5"]'));
    await click('[data-side="1"]');
    await click('[data-role-code="6>6"]');
    await click(submit);
    await page.waitForSelector('.sg-panel',{state:'detached'});
    assert.deepEqual(await page.evaluate(()=>guestCalls.filter(c=>c[0]==='lookup').slice(-2).map(c=>c[2])),['별[시엘]','별[지켈]']);
    assert.notEqual(await total(),before);
    await click('[data-draft-slot]:has-text("별[시엘]")');
    await click('[data-edit-roles]');
    await click('[data-remove]');
    assert.equal(await total(),before);
    await click('[data-undo-roster]');
    assert.notEqual(await total(),before);
    await click('[data-draft-form] button[type=submit]');
    const saved=await page.evaluate(()=>calls.find(c=>c[1]==='SAVE_COMPOSITION'));
    assert(saved,'missing SAVE_COMPOSITION');
    const roles=saved[2].composition[0].slots.slice(0,2).map(s=>s.bossRoles);
    assert.deepEqual(roles,[{boss1:'9>12',boss2:[7,10]},{boss1:null,boss2:[]}]);
    const pair=saved[2].composition.flatMap(f=>f.slots.filter(s=>s.guestId));
    assert.equal(pair.length,2);
    assert.equal(pair[0].familyRoot,pair[1].familyRoot);
    if(width===390)pair.reverse();
    assert.deepEqual(pair.map(s=>s.familyRole),['MAIN','ALT']);
    assert.deepEqual(pair.map(s=>s.bossRoles),[{boss1:'3>3',boss2:[1,12]},{boss1:'6>6',boss2:[]}]);
    assert.deepEqual(errors,[]);
    await page.close();
    return;
  }
  if(mode==='workspace'){
    const click=selector=>page.locator(selector).first().click();
    const slot=i=>'[data-draft-slot][data-slot-number="'+i+'"]';
    await page.waitForSelector('#sanEditCurrent:enabled');
    assert.equal(await page.locator('[data-sanctuary-edit-team]:visible').count(),0);
    await click('#sanEditCurrent');
    assert.equal(await page.locator('[data-sanctuary-edit-team]:visible').count(),1);
    await click('#sanEditCurrent');
    assert(await page.locator('#sanWeekPanel').isHidden());
    await click('#sanWeekToggle');
    await page.locator('#sanWeekPanel').waitFor({state:'visible'});
    assert.deepEqual(await page.locator('.kinojo-page-heading #sanScope button').allTextContents(),['전체','1성역','2성역','3성역','4성역']);
    assert.match(await page.locator('.kinojo-page-heading h1').innerText(),/^1성역 · /);
    const dates=await page.locator('.san-day').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().top));
    assert.equal(dates.length,7);
    assert.deepEqual(await page.locator('.san-day').evaluateAll(nodes=>nodes.map(el=>el.textContent.trim()[0])),Array.from('수목금토일월화'));
    assert.equal(new Set(dates).size,1);
    await click('#sanWeekToggle');
    await page.locator('#sanWeekPanel').waitFor({state:'hidden'});
    await click('[data-force-tab="1"]:visible');
    assert.equal(await page.getAttribute('[data-force-tab="1"]:visible','aria-pressed'),'true');
    await click('#sanEditCurrent');
    await page.locator('[data-sanctuary-edit-team]:visible').first().click();
    await page.waitForSelector('[data-draft-slot]:enabled');
    assert.equal(await page.locator('[data-draft-force][aria-pressed=true] strong').textContent(),'2포스');
    await click('[data-draft-force]');
    const original=await page.textContent(slot(1));
    await click(slot(1));
    await click(slot(2));
    assert.equal(await page.textContent(slot(1)),original);
    assert.equal(await page.getAttribute(slot(2),'data-occupied'),'false');
    await click('nav [data-editor-panel-open=""]');
    const center=async selector=>{
      const rect=await page.locator(selector).boundingBox();
      return {x:Math.floor(rect.x+rect.width/2),y:Math.floor(rect.y+rect.height/2)};
    };
    const a=await center(slot(1)),b=await center(slot(2));
    await page.mouse.move(a.x,a.y);
    await page.mouse.down();
    await page.mouse.move(b.x,b.y,{steps:6});
    assert.equal(await page.locator(slot(2)+'.is-drop-target').count(),1);
    assert.equal(await page.textContent(slot(1)),original);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.equal(await page.locator('.is-drop-target,.san-drag-label').count(),0);
    assert.equal(await page.textContent(slot(1)),original);
    await page.locator(slot(1)).dragTo(page.locator(slot(2)));
    assert.equal(await page.textContent(slot(2)),original);
    await click('[data-undo-roster]');
    assert.equal(await page.textContent(slot(1)),original);
    await click(slot(1));
    await click('[data-replace-slot]');
    assert.equal(await page.textContent(slot(1)),original);
    await click('nav [data-editor-panel-open=""]');
    assert.equal(await page.textContent(slot(1)),original);
    await click('[data-draft-force]:not([aria-pressed=true])');
    await click(slot(1));
    await click('[data-pick-class="치유성"]');
    assert.equal(await page.locator('[data-draft-candidate]:visible').count(),1);
    await click('[data-draft-candidate="503"]');
    assert.equal(await page.getAttribute(slot(1),'data-occupied'),'true');
    await click('[data-undo-roster]');
    assert.equal(await page.getAttribute(slot(1),'data-occupied'),'false');
    await click('nav [data-editor-panel-open=schedule]');
    await click('.san-done');
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    await page.close();
    return;
  }
  if(!reference)await page.click('#sanTeamSwitch button[value="78"]');
  const force = page.locator('[data-sanctuary-support-team="78"]').first();
  await force.waitFor();
  if(!reference && mode==='layout'){
    const parties=force.locator('.sanctuary-management-force-party');
    assert.equal(await parties.count(),2);
    for(const party of await parties.all()){
      assert.equal(await party.locator('.sanctuary-management-force-slot').count(),5);
      assert.deepEqual(await party.locator('.sanctuary-management-force-party-head>span').allTextContents(),['드리블','신호등','전투력']);
    }
    const signals=force.locator('.san-duty[aria-label="신호등"] span');
    assert.deepEqual(await signals.allTextContents(),['10시','11시']);
    const [top,bottom]=await signals.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    assert(top.bottom<=bottom.top&&top.left===bottom.left);
    assert.equal(await force.locator('.san-duty[aria-label="드리블"] span').innerText(),'3 → 3');
    assert.equal(await force.locator('[data-sanctuary-slot-party="1"][data-sanctuary-slot-no="2"]').innerText(),'2번 빈자리');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    const filter = page.locator('.kinojo-page-filter summary');
    await filter.click();
    await page.waitForFunction(()=>parseInt(document.body.style.getPropertyValue('--san-panel'))>0);
    await filter.click();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('main')).marginTop==='0px');
    const gap = await page.locator('main').evaluate(el=>getComputedStyle(el).marginTop);
    const size = await page.locator('[data-sanctuary-copy-roles]:visible').first().evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]);
    console.log(width,'filter gap',gap,'copy button client/scroll dimensions',size);
    assert.equal(gap,'0px');
    assert(size[0]>=size[1] && size[2]>=size[3]);
  }
  const writable = mode!=='readonly' && mode!=='layout';
  assert.equal(await page.locator('#sanctuaryManagementAddTeam').isEnabled(),writable);
  assert.equal(await force.getAttribute('data-sanctuary-support-available'),String(writable));
  if(!reference && !writable) assert.doesNotMatch(await force.innerText(),/눌러서 지원/);
  const id = Number(await force.getAttribute('data-sanctuary-support-force'));
  const permissions = await page.locator('[data-sanctuary-edit-team],[data-sanctuary-archive-team]').evaluateAll(nodes=>nodes.map(n=>[n.innerText,n.disabled]));
  await force.locator('.sanctuary-management-force-card-state').click();
  if(writable){
    const submit = page.locator('[data-support-submit]');
    await submit.waitFor();
    assert(await submit.isDisabled());
    await page.click(mode==='alt'?'[data-support-random]':'[data-support-character="801"]');
    assert(await submit.isEnabled());
    await submit.click();
    await page.waitForFunction(()=>calls.filter(([name])=>name==='getSanctuaryManagementBootstrap').length===2);
  } else {
    assert.equal(await page.locator('[data-support-submit]:visible').count(),0);
  }
  const calls = await page.evaluate(()=>window.calls);
  const writes = calls.filter(([name])=>name==='runSanctuaryManagementCommand');
  const choice = mode==='alt' ? {assignmentKind:'RANDOM_ALT',mainCharacterId:801} : {assignmentKind:'ACTUAL_CHARACTER',characterId:801};
  assert.deepEqual(writes,writable ? [['runSanctuaryManagementCommand','SUBMIT_SUPPORT',{teamId:78,assignments:[{forceId:id,...choice}]},null]] : []);
  assert.deepEqual(errors,[]);
  if(!reference) assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await page.close();
  return {permissions,calls};
}

(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH || undefined});
  try {
    for(const width of [1366,390]){
      await run(browser,width,false,'button');
      console.log('PASS',width,'no native button bevels in guest search');
      await run(browser,width,false,'pair');
      console.log('PASS',width,'paired character lookup, failure cleanup, roles, undo and save payload');
      await run(browser,width,false,'workspace');
      console.log('PASS',width,'week, force, swap, replace cancellation, class filter, undo, schedule');
      for(const mode of ['layout','readonly','main','alt']){
        const [before,after] = await Promise.all([true,false].map(ref=>run(browser,width,ref,mode)));
        assert.deepEqual(after,before);
        console.log('PASS',width,mode,'permissions, command payload and readback');
      }
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
