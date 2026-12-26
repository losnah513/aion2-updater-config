// Only the analysis inputs and rendered plans cross the sharing boundary.
window.ArcanaApp.guideShare = function (A, ui) {
  const S = A.state, importer = A.characterImport;
  const {node, box, btn, detail, dialog, readView, restoreView, setTargets} = ui;
  const pattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
  const rpc = (name, body) => window.KinojoSupabaseClientCore.request('rpc/kj_arcana_' + name, {method:'POST', body});
  const address = id => location.origin + '/arcana/?guide=' + id;
  let source, original, restored;
  const shared = () => restored && restored === S.importedCharacter;
  // Public snapshots are independent of the viewer's login. Keep the normal
  // importer cleanup for every subsequent personal character lookup.
  window.addEventListener('kinojo:auth-changed',()=>{
    if(shared()) importer.importToken=importer.getToken();
  },true);
  const goals = () => ({active:S.targetSkillLevels, passive:ui.passives()});
  const currentIndex = () => S.recommendationResult?.selectedRoute || 0;
  function summary() {
    const meta = S.recommendationMeta;
    return {...goals(), index:currentIndex(), hits:meta.rows.filter(x=>x.achieved).length,
      total:meta.rows.length, cards:new Set(A.cardEditor.guideChanges(meta).map(x=>x.part)).size,
      rings:meta.changes.rings, gear:meta.changes.gear};
  }
  const changed = () => shared() && JSON.stringify(summary()) !== JSON.stringify(original);
  function snapshot(comment) {
    const {rows, levels, breakdown, equipped} = S.importedCharacter;
    return {v:1, name:document.getElementById('arcanaCharacterName').textContent, job:S.currentClassKey,
      profile:{rows, levels, breakdown, equipped}, ...goals(), priority:S.targetSkillPriority20,
      routes:S.recommendationResult.routes.map(({cards,meta})=>({cards,meta})),
      index:currentIndex(), view:readView(), comment,
      parent:shared() ? (changed() || comment!==source.comment ? original : source.parent) : null};
  }

  function validate(data) {
    const {profile, job, active, passive, routes, index, view, comment} = data;
    const skills = A.classSelector.resolveClassSkillData(job);
    const validGoals = (obj, pool) => obj && Object.entries(obj).every(([k,v])=>
      pool.includes(k) && Number.isInteger(v) && v>0 && v<=50);
    const validSummary = p => validGoals(p.active, skills.active) && validGoals(p.passive, skills.passive)
      && ['index','hits','total','cards','rings','gear'].every(k=>Number.isInteger(p[k]));
    if (data.v!==1 || !A.classService.getItem(job) || typeof data.name!=='string' || data.name.length>60 ||
        typeof comment!=='string' || comment.length>200 || !Array.isArray(data.priority) ||
        !validGoals(active,skills.active) || !validGoals(passive,skills.passive) ||
        !profile.equipped?.rings || !profile.equipped.cards || !Array.isArray(profile.rows) ||
        !Array.isArray(profile.equipped.rings.ring1) || !Array.isArray(profile.equipped.rings.ring2) ||
        !profile.rows.every(r=>typeof r?.name==='string' && ['Active','Passive'].includes(r.category)) ||
        !data.priority.every(k=>typeof k==='string') ||
        !Object.keys(active).every(k=>Object.hasOwn(profile.levels,k) && profile.breakdown[k]) ||
        !Array.isArray(routes) || routes.length>3 || !Number.isInteger(index) || !routes[index] ||
        !routes.every(r=>r.cards && r.meta?.changes && Array.isArray(r.meta.rows) && r.meta.rows.length &&
          Array.isArray(r.meta.cardRows) && Array.isArray(r.meta.advice)) ||
        ![0,1].includes(view.ri) || !Number.isInteger(view.ci) || !S.arcanaTypes[view.ci] ||
        !['skills','ring','card'].includes(view.page) || (data.parent && !validSummary(data.parent)))
      throw Error('Invalid guide');
  }

  async function load() {
    const id = new URLSearchParams(location.search).get('guide');
    if (id===null) return;
    const robots = document.createElement('meta');
    robots.name='robots'; robots.content='noindex,nofollow'; document.head.append(robots);
    try {
      if (!pattern.test(id)) throw Error('invalid');
      const raw = await rpc('guide',{p_id:id});
      if (!raw) throw Error('expired');
      const data = JSON.parse(raw,(key,value)=>{
        if (['__proto__','prototype','constructor'].includes(key)) throw Error('invalid');
        return value;
      });
      validate(data);
      if (S.importedCharacter || importer.request || S.hasSelectedClass) return;
      source=data;
      const {profile,job,name,active,passive,priority,routes,index,view}=data;
      const {equipped}=profile;
      importer.resetEditors();
      const {rows,levels,breakdown}=profile;
      restored=S.importedCharacter={rows,levels,breakdown,equipped};
      S.equipmentOptions=S.ringOptions=structuredClone(equipped.rings);
      S.ownedCards=structuredClone(equipped.cards);
      importer.importToken=importer.getToken();
      importer.showBreakdown(profile.rows,equipped);
      document.getElementById('arcanaCharacterName').textContent=name;
      importer.source.textContent='공유 가이드 · 복사 당시 기준';
      importer.source.hidden=importer.clearButton.hidden=false;
      A.classSelector.activate(job);
      importer.syncStatus('ready');
      S.targetSkillPriority20=priority;
      setTargets({...active},{...passive});
      A.skillSelector.render();
      A.app.updateCharacterSaveButtonState();
      A.app.updateRecommendationButtonState();
      A.ui.renderRecommendationResult({...routes[index],routes,selectedRoute:index});
      original=structuredClone(summary());
      restoreView(view);
      if (data.comment) window.KinojoToast?.show('공유 코멘트 · '+data.comment,{duration:5500});
    } catch (err) {
      if (restored) { restored=null; importer.clear(); }
      const missing=['invalid','expired'].includes(err.message);
      detail('공유 가이드',box('',node('p','',missing?'만료되었거나 잘못된 링크입니다.':'가이드를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'),
        btn('시뮬레이터 열기',()=>location.assign('/arcana/'),'chip')));
    }
  }

  function compare() {
    const now=summary(), before=changed()?original:source.parent;
    const body=box('guideCompare');
    if(source.comment) body.append(node('p','guideNote',source.comment));
    if(before) {
      for(const [type,label] of [['active','액티브'],['passive','패시브']]){
        for(const key of new Set([...Object.keys(before[type]),...Object.keys(now[type])])){
          const a=before[type][key], b=now[type][key];
          if(a!==b) body.append(box('foot',label+' · '+key,node('b','blue',(a??'미선택')+' → '+(b??'미선택'))));
        }
      }
      const tally=x=>x.hits+'/'+x.total;
      body.append(box('foot','선택 구성',node('b','blue','추천 '+(before.index+1)+' → 추천 '+(now.index+1))),
        box('foot','목표 달성',node('b','blue',tally(before)+' → '+tally(now))));
      for(const [key,label] of [['rings','반지'],['cards','아르카나'],['gear','장비']])
        body.append(box('foot',label+' 변경',node('b','',before[key]+' → '+now[key])));
    } else body.append(node('p','','목표 수정 후 다시 분석하면 받은 가이드와 비교할 수 있어요.'));
    detail(before?'원본 비교 · 직전 가이드 기준':'공유 가이드',body);
  }

  function copy() {
    const note=node('textarea','guideNote');
    note.maxLength=200; note.rows=3; note.placeholder='추천 이유를 남겨보세요 (선택, 200자 이내)';
    note.setAttribute('aria-label','공유 코멘트');
    if(shared()&&!changed()) note.value=source.comment;
    const status=node('p','subtle','캐릭터명, 장비, 목표와 분석 결과를 링크가 있는 누구나 90일간 볼 수 있어요.');
    status.setAttribute('role','status');
    const submit=btn('링크 복사',async()=>{
      submit.disabled=note.disabled=true;
      status.textContent='링크를 만들고 있어요…';
      let url;
      try {
        const payload=JSON.stringify(snapshot(note.value.trim()));
        const id=await rpc('share',{p_payload:payload});
        if(!pattern.test(id)) throw Error('invalid');
        url=address(id);
        if(!dialog.open || !dialog.contains(submit)) return;
        await navigator.clipboard.writeText(url);
        dialog.close();
        window.KinojoToast?.show('가이드 링크를 복사했어요.');
      } catch {
        if(url){
          const field=node('input','guideNote');
          field.readOnly=true;field.value=url;
          status.textContent='자동 복사가 차단됐어요. 아래 링크를 직접 복사해 주세요.';
          submit.replaceWith(field);field.select();
        } else {
          submit.disabled=note.disabled=false;
          status.textContent='링크를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
        }
      }
    },'chip');
    detail(changed()?'수정본 공유':'가이드 공유',box('guideCompare',note,status,submit));
  }
  return {load,shared,changed,copy,compare,hasParent:()=>!!source?.parent,hasNote:()=>!!source?.comment};
};
