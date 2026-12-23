window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.skillSelector = {
  iconCache: {},
  iconLoading: {},

  // Atool PVE 2026-12-14. Active order and fallback for tied passive skills.
  // These ranks are independent of the user's selection order and solver priority.
  preferences: {
    brawler: ['폭주 폭렬권 비각 연환권 승천타 회전각 질풍격 철산고 연격 충격해제 지면강타 태풍연타', '위세 폭주증폭 충격적중 거대한분노 회생의계약 정신전환 정면돌파 전선유지 충격타 경량화'],
    sorcerer: ['혹한의바람 지옥의화염 집중의기원 불꽃폭발 불꽃작살 겨울의속박 불꽃화살 충격해제 얼음사슬 빙결폭발 빙결 화염난사', '불꽃의로브 불의표식 냉기의로브 회생의계약 강화의은혜 생기증발 대지의로브 저항의은혜 냉기소환 정기흡수'],
    gladiator: ['내려찍기 파멸의맹타 절단의맹타 돌진일격 충격해제 도약찍기 발목베기 분쇄파동 검기난무 유린의검 예리한일격 공중결박', '충격적중 노련한반격 살기파열 공격준비 생존자세 생존의지 약점파악 피의흡수 파괴충동 보호의갑옷'],
    templar: ['심판 연속난타 섬멸 맹렬한일격 징벌 비호의일격 방패돌격 포획 충격해제 쇠약의맹타 방패강타 섬광난무', '충격적중 격앙 모욕의포효 철벽방어 생존의지 체력강화 고통차단 단죄의가호 수호의인장 비호의방패'],
    assassin: ['심장찌르기 문양폭발 기습 맹수의포효 빠른베기 충격해제 암습 회오리베기 폭풍난무 섬광베기 침투 그림자낙하', '충격적중 강습자세 배후강타 빈틈노리기 회생의계약 기습자세 육감극대화 각오 독바르기 방어균열'],
    ranger: ['조준화살 송곳화살 광풍화살 파열화살 화살난사 올가미화살 속사 표적화살 저격 충격해제 폭발의덫 제압화살', '집중의눈 사냥꾼의결의 사냥꾼의혼 회생의계약 저항의결의 경계의눈 집중포화 바람의활력 속박의눈 근접사격'],
    elementalist: ['원소융합 화염전소 소환:불의정령 협공:저주 냉기충격 충격해제 공간지배 소환:물의정령 소환:땅의정령 영혼의절규 소환:바람의정령 연속난사', '정신집중 정령타격 원소결집 정령강림 회생의계약 정령회생 침식 정령보호 연속역류 정령교감'],
    cleric: ['신성한기운 벽력 대지의응보 쾌유의광휘 단죄 치유의빛 재생의빛 심판의번개 충격해제 고통의연쇄 약화의낙인 벼락난사', '대지의은총 주신의은총 찬란한가호 불사의장막 생존의지 치유력강화 따뜻한가호 집중의기도 주신의가호 회복차단'],
    chanter: ['회전격 쾌유의주문 격파쇄 암격쇄 백열격 충격해제 돌진격파 타격쇄 열파격 질풍난무 진동쇄 파동격', '충격적중 바람의약속 공격준비 고취의주문 생존의지 생명의축복 대지의약속 십자방어 보호진 격노의주문']
  },

  ranked(skills, passive = false) {
    const state = ArcanaApp.state;
    const order = this.preferences[state.currentClassKey]?.[passive ? 1 : 0]?.split(' ') || [];
    const sample = passive && ArcanaApp.pveSample?.[state.currentClassKey];
    if (sample?.levels) {
      const normalize = name => name.normalize('NFKC').replace(/\s/g, '');
      const levels = new Map(Object.entries(sample.levels).map(([name, value]) => [normalize(name), value]));
      const usage = new Map(Object.entries(sample.passives).map(([name, value]) => [normalize(name), value]));
      // Rank the full class first. Filtered lists retain their original positions.
      // Only confirmed level counts can promote a skill. Unmeasured skills
      // fall back to equipment adoption, then the previous preference order.
      order.sort((a, b) =>
        (levels.get(b)?.atLeast36 ?? 0) - (levels.get(a)?.atLeast36 ?? 0) ||
        (levels.get(b)?.atLeast32 ?? 0) - (levels.get(a)?.atLeast32 ?? 0) ||
        (usage.get(b) ?? 0) - (usage.get(a) ?? 0));
    }
    return skills.map(skill => {
      const rank = order.indexOf(skill.replace(/\s/g,'')) + 1;
      return { skill, rank };
    }).sort((a,b) => (a.rank || Infinity) - (b.rank || Infinity));
  },

  adoption(skill, passive) {
    const key = ArcanaApp.state.currentClassKey;
    const sample = (passive ? ArcanaApp.pveSample : ArcanaApp.activeAdoption)?.[key];
    const normalize = name => name.normalize('NFKC').replace(/\s/g, '');
    const name = normalize(skill);
    let counts = sample?.counts?.[name];
    if (passive) {
      const entry = Object.entries(sample?.levels || {}).find(([k]) => normalize(k) === name)?.[1];
      if (entry) counts = [entry.atLeast36, entry.atLeast32 - entry.atLeast36];
    }
    return { sample, counts };
  },

  // Display only. Keep the solver's existing order and the user's selection priority.
  displayRanked(skills, passive = false) {
    return this.ranked(skills, passive).map(({skill}) => {
      const {sample, counts} = this.adoption(skill, passive);
      if (!sample?.n || !counts?.every(Number.isInteger)) return {skill, group:3, score:0};
      const [high, mid] = counts;
      // A majority in a level band makes it primary; otherwise rank by combined use.
      if (high * 2 >= sample.n) return {skill, group:0, score:high};
      if (mid * 2 >= sample.n) return {skill, group:1, score:mid};
      return {skill, group:2, score:high + mid};
    }).sort((a,b) => a.group - b.group || b.score - a.score)
      .map(({skill},i) => ({skill, rank:i+1}));
  },

  populate(button, skill, rank, current, target, priority) {
    const position = document.createElement('span');
    position.className = 'rank-number';
    position.textContent = rank || '–';
    const icon = this.createIcon(skill);
    const label = document.createElement('span');
    label.className = 'arcana-skill-label';
    label.classList.toggle('has-prefix', skill.includes(':'));
    label.textContent = skill;
    const levels = document.createElement('span');
    levels.className = 'rank-levels';
    const goal = document.createElement('strong');
    goal.textContent = target || '–';
    const actual = document.createElement('span');
    actual.textContent = current ?? '?';
    levels.append(actual, ' → ', goal);
    button.append(position, icon, label, levels);
    const passive = button.classList.contains('plan-passive');
    const {sample, counts} = this.adoption(skill,passive);
    const labels = passive ? ['36레벨 이상', '32~35레벨'] : ['20레벨 이상', '16~19레벨'];
    const descriptions = labels.map((range, i) => {
      const cell = document.createElement('span');
      const rate = sample?.n && Number.isInteger(counts?.[i]) ? 100 * counts[i] / sample.n : null;
      cell.className = 'rank-rate' + (rate >= 80 ? ' high' : rate >= 50 ? ' medium' : '');
      if (rate > 0 && i === (counts[0] >= counts[1] ? 0 : 1)) {
        cell.style.setProperty('--adoption', rate+'%');
        cell.classList.add('leading');
      }
      cell.textContent = rate == null ? '–' : Math.round(rate * 10) / 10 + '%';
      cell.title = range + (rate == null ? ' 미집계' : ' ' + sample.n + '명 중 ' + counts[i] + '명');
      button.append(cell);
      return cell.title;
    });
    button.setAttribute('aria-label', (rank ? rank + '위 ' : '') + skill + ', ' +
      (ArcanaApp.state.importedCharacter ? '현재 ' : '기본 ') + (current == null ? '미확인' : current + '레벨') +
      (target ? ', 목표 ' + target + '레벨' : ', 목표 미선택') + (priority ? ', 선택 순서 ' + priority : '') + ', ' + descriptions.join(', '));
  },

  render() {
    ArcanaApp.gearPlan.render();
    const selector = ArcanaApp.skillSelector;
    const state = ArcanaApp.state;
    for (const [id, data] of [['activeSample', ArcanaApp.activeAdoption], ['passiveSample', ArcanaApp.pveSample]]) {
      const node = document.getElementById(id);
      const n = data?.[state.currentClassKey]?.n;
      if (node) node.textContent = n ? '(' + n + '명)' : '미집계';
    }
    const wrapper = document.getElementById('arcanaTargetSkillList');
    const top = wrapper.dataset.job === state.currentClassKey ? wrapper.scrollTop : 0;
    wrapper.dataset.job = state.currentClassKey;
    const focusedSkill = wrapper.contains(document.activeElement) ? document.activeElement.dataset.skill : null;
    const locked = wrapper.closest('.is-saved, .is-saving');
    wrapper.replaceChildren();

    for (const {skill,rank} of selector.displayRanked(selector.getActiveSkills())) {
      const level = Number(state.targetSkillLevels[skill] || 0);
      const current = state.importedCharacter ? state.importedCharacter.breakdown?.[skill]?.official : 14;
      const known = ArcanaApp.characterImport.canUseSkill(skill);
      const priority = ArcanaApp.skillTargetRules.getPriorityNumber(skill, state.targetSkillPriority20, state.targetSkillLevels);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'arcana-choice arcana-active-choice';
      button.dataset.skill = skill;
      button.dataset.level = level;
      button.dataset.editorInput = '';
      button.disabled = Boolean(locked) || !known;
      button.setAttribute('aria-pressed', level > 0);
      selector.populate(button, skill, rank, current, level, priority);
      button.addEventListener('click', () => selector.toggle(skill));
      wrapper.append(button);
      if (focusedSkill === skill) button.focus({ preventScroll: true });
    }
    wrapper.scrollTop = top;
    selector.updateCountText();
  },

  createLabel(skill) {
    const label = document.createElement('span');
    label.className = 'arcana-skill-label';
    const colon = skill.indexOf(':');
    if (colon === -1) {
      label.textContent = skill;
      return label;
    }
    label.classList.add('has-prefix');
    for (const part of [skill.slice(0, colon + 1), skill.slice(colon + 1).trim()]) {
      const line = document.createElement('span');
      line.textContent = part;
      label.append(line);
    }
    return label;
  },

  createIcon(skill) {
    const wrap = document.createElement('span');
    wrap.className = 'arcana-option-icon';
    wrap.dataset.iconSkill = skill;
    wrap.setAttribute('aria-hidden', 'true');
    ArcanaApp.skillSelector.fillIcon(wrap);
    return wrap;
  },

  fillIcon(wrap) {
    const selector = ArcanaApp.skillSelector;
    if (wrap.querySelector('img')) return;
    const url = selector.getCachedIconMap()[wrap.dataset.iconSkill];
    if (url) {
      const img = document.createElement('img');
      img.alt = '';
      img.src = selector.resolveIconUrl(url);
      img.decoding = 'async';
      img.addEventListener('error', () => img.remove(), { once: true });
      wrap.prepend(img);
    }
  },

  refreshIcons() {
    document.querySelectorAll('[data-icon-skill]').forEach(ArcanaApp.skillSelector.fillIcon);
  },


  getActiveSkills() {
    const state = ArcanaApp.state;
    if (!state.hasSelectedClass || !state.currentClassKey) return [];

    const source = (state.activeSkills && state.activeSkills.length > 0)
      ? state.activeSkills
      : ((state.classSkills[state.currentClassKey] || {}).active || []);

    return Array.from(new Set((source || []).map(skill => String(skill).trim()).filter(Boolean)));
  },

  getClassIconFileKey() {
    const state = ArcanaApp.state;
    return ArcanaApp.classSelector && ArcanaApp.classSelector.normalizeClassKey
      ? ArcanaApp.classSelector.normalizeClassKey(state.currentClassKey || state.pendingClassKey || '')
      : '';
  },

  getCachedIconMap() {
    const key = ArcanaApp.skillSelector.getClassIconFileKey();
    return ArcanaApp.skillSelector.iconCache[key] || {};
  },

  ensureIconData() {
    const key = ArcanaApp.skillSelector.getClassIconFileKey();
    const fileName = ArcanaApp.classService
      ? ArcanaApp.classService.getSkillIconFile(key)
      : '';

    if (!key || !fileName) return Promise.resolve();
    if (ArcanaApp.skillSelector.iconCache[key]) return Promise.resolve();
    if (ArcanaApp.skillSelector.iconLoading[key]) return ArcanaApp.skillSelector.iconLoading[key];

    ArcanaApp.skillSelector.iconLoading[key] = fetch(`data/skills/${fileName}`, { cache: 'no-cache', signal: AbortSignal.timeout(8000) })
      .then(response => {
        if (!response.ok) {
          throw new Error(`스킬 아이콘 데이터를 불러오지 못했습니다: ${fileName}`);
        }
        return response.json();
      })
      .then(data => {
        ArcanaApp.skillSelector.iconCache[key] = data || {};
        ArcanaApp.skillSelector.iconLoading[key] = null;
      })
      .catch(error => {
        console.warn('[Arcana] Skill icon load failed:', error);
        ArcanaApp.skillSelector.iconLoading[key] = null;
      });

    return ArcanaApp.skillSelector.iconLoading[key];
  },

  resolveIconUrl(url) {
    const value = String(url || '').trim();
    if (!value) return '';

    if (
      value.startsWith('http://') ||
      value.startsWith('https://') ||
      value.startsWith('data:image/')
    ) {
      return value;
    }

    return value.replace(/^\.?\//, './');
  },

  toggle(skill) {
    const panel = document.querySelector('[data-panel-key="characterLevels"]');
    if (panel && panel.classList.contains('is-saved')) return;

    const state = ArcanaApp.state;
    state.targetSkillLevels = state.targetSkillLevels || {};
    state.selectedTargetSkills = state.selectedTargetSkills || [];
    state.targetSkillPriority20 = state.targetSkillPriority20 || [];

    const currentLevel = Number(state.targetSkillLevels[skill] || 0);
    const rules = ArcanaApp.skillTargetRules;
    let nextLevel = currentLevel <= 0 ? 20 : (currentLevel === 20 ? 16 : 0);
    let ruleCheck = rules.canSetLevel(skill, nextLevel, state.targetSkillLevels);
    if (nextLevel === 20 && !ruleCheck.ok) {
      nextLevel = 16;
      ruleCheck = rules.canSetLevel(skill, nextLevel, state.targetSkillLevels);
    }

    if (!ruleCheck.ok) {
      ArcanaApp.skillSelector.updateCountText(true, ArcanaApp.skillTargetRules.getLimitText(ruleCheck.reason));
      return;
    }

    if (nextLevel <= 0) {
      state.selectedTargetSkills = state.selectedTargetSkills.filter(item => item !== skill);
      delete state.targetSkillLevels[skill];
      state.targetSkillPriority20 = state.targetSkillPriority20.filter(item => item !== skill);
    } else {
      if (!state.selectedTargetSkills.includes(skill)) state.selectedTargetSkills.push(skill);
      state.targetSkillLevels[skill] = nextLevel;

      if (nextLevel === 20 && !state.targetSkillPriority20.includes(skill)) {
        state.targetSkillPriority20.push(skill);
      }
      if (nextLevel === 16) {
        state.targetSkillPriority20 = state.targetSkillPriority20.filter(item => item !== skill);
      }
    }

    if (ArcanaApp.skillTargetRules) {
      state.targetSkillPriority20 = ArcanaApp.skillTargetRules.normalizePriorityOrder(
        state.targetSkillPriority20,
        state.targetSkillLevels
      );
    }

    state.characterSkillsSaved = false;
    state.activeSkillTargets = ArcanaApp.app && ArcanaApp.app.normalizeActiveSkillTargets
      ? ArcanaApp.app.normalizeActiveSkillTargets(state.selectedTargetSkills, state.targetSkillLevels)
      : state.targetSkillLevels;

    ArcanaApp.skillSelector.render();
    if (ArcanaApp.app && ArcanaApp.app.updateCharacterSaveButtonState) {
      ArcanaApp.app.updateCharacterSaveButtonState();
    }
    ArcanaApp.app.resetRecommendation();
  },

  getTargetLevel(skill) {
    return Number((ArcanaApp.state.targetSkillLevels || {})[skill] || ArcanaApp.state.targetLevel || 20);
  },

  updateCountText(isLimitNotice, limitMessage) {
    const text = document.getElementById('arcanaTargetCountText');
    if (!text) return;

    text.classList.toggle('is-limit', Boolean(isLimitNotice));

    if (!ArcanaApp.state.hasSelectedClass) {
      text.textContent = '클래스를 선택하면 활성화됩니다';
      return;
    }

    if (isLimitNotice) {
      text.textContent = limitMessage || '현재 선택 조건에서는 더 선택할 수 없어요.';
      text.style.animation = 'none';
      text.offsetHeight;
      text.style.animation = '';
      window.clearTimeout(ArcanaApp.skillSelector.limitTimer);
      ArcanaApp.skillSelector.limitTimer = window.setTimeout(() => {
        ArcanaApp.skillSelector.updateCountText(false);
      }, 1600);
      return;
    }

    text.textContent = ArcanaApp.skillTargetRules
      ? ArcanaApp.skillTargetRules.getGuideText(ArcanaApp.state.targetSkillLevels || {})
      : `${ArcanaApp.state.selectedTargetSkills.length}개 선택`;
  }
};



// Shared by the web, signed WebView and home-screen app. No independent character store.
if(typeof document!=='undefined' && document.addEventListener)document.addEventListener('DOMContentLoaded',()=>{
 const A=ArcanaApp,S=A.state,E=A.equipmentEditor,T=A.skillSelector,G=A.gearPlan,C=A.cardEditor
 const id=k=>document.getElementById('arcana'+k)
 const node=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
 const button=(label,fn,on=false)=>{const b=node('button','',label);b.type='button';b.onclick=fn;b.setAttribute('aria-pressed',on);return b}
 const keys=['ring1','ring2'],panel=id('SkillsPanel'),list=id('TargetSkillList'),passList=id('Passives')
 let profile,job,rings,pass=false,dialog
 const oldIcon=T.resolveIconUrl
 T.resolveIconUrl=function(src){
   const file=String(src).match(/^https:\/\/kinojo\.info\/skills\/([a-zA-Z0-9_-]+\.png)\.webp$/)
   return file?'https://assets.playnccdn.com/static-aion2-gamedata/resources/'+file[1]:oldIcon.call(this,src)
 }
 // Keep the full result header in the analysis panel. The desktop bar
 // uses the same pre-analysis counts and validation messages as the panel.
 const brief=node('div','kj-analysis-brief')
 const metrics=node('div','kj-brief-metrics'), note=node('span','kj-brief-note')
 note.setAttribute('role','status')
 brief.append(metrics,note)
 id('CharacterSummary').parentElement.append(brief)
 function syncNote(){
   const meta=S.recommendationGenerated&&S.recommendationMeta
   const msg=meta?'목표 달성 예상 '+meta.rows.filter(row=>row.achieved).length+' / '+meta.rows.length+'개':id('AnalysisStatus').textContent
   const mode=id('CharacterSummary').dataset.sync
   const text=mode==='changed'?'최신 정보를 적용한 뒤 분석해 주세요.':mode==='failed'?'확인에 실패했어요. 다시 조회해 주세요.':mode==='checking'&&msg==='분석을 시작할 준비가 되었어요.'?'장비 정보 확인 중':msg
   if(note.textContent!==text)note.textContent=text
 }
 const message=A.panelLock.showMessage
 A.panelLock.showMessage=function(key,...args){
   message.call(this,key,...args)
   if(key==='recommendArcanaCards')syncNote()
 }
 const summary=A.ui.renderSummary
 A.ui.renderSummary=function(){
   summary.call(this)
   const rows=id('AnalysisSummary').children
   rows[1].firstChild.textContent='목표 스킬'
   rows[1].lastChild.textContent=(S.selectedTargetSkills.length+(S.passiveTargets?.length||0))+'개'
   rows[2].firstChild.textContent='보유 아르카나'
   metrics.replaceChildren(...[rows[1],rows[2]].map(row=>{
     const item=node('span','',row.firstChild.textContent)
     item.append(node('b','',row.lastChild.textContent))
     return item
   }))
   syncNote()
 }
 const equipped=()=>S.importedCharacter?.equipped
 const selected=()=>Object.fromEntries((S.passiveTargets||[]).map((k,i)=>[k,S.passiveGoals?.[k]??(i?32:36)]))
 function targets(active,passives){
   S.targetSkillLevels=active;S.selectedTargetSkills=Object.keys(active)
   S.activeSkillTargets={...active}
   S.targetSkillPriority20=A.skillTargetRules.normalizePriorityOrder(S.targetSkillPriority20||[],active)
   S.passiveGoals=passives;S.passiveTargets=Object.keys(passives).sort((x,y)=>passives[y]-passives[x])
   S.characterSkillsSaved=false
 }
 function ringSize(item,n){
   // Six total slots may also be a five-slot item with an extra engraving.
   const known=Number(item?.itemId)===310320047||item?.name==='초월하는 데바의 반지'
   const base=known&&n===6||G.ringPlan(item,n).expanded?n-1:Math.min(6,n)
   return {base,extra:n>base}
 }
 function setup(){
   if(rings&&job===S.currentClassKey&&profile===S.importedCharacter)return
   dialog?.close()
   const keep=profile?.id!=null&&S.importedCharacter&&profile.id===S.importedCharacter.id&&job===S.currentClassKey
   job=S.currentClassKey;profile=S.importedCharacter;pass=false
   const eq=equipped()
   rings={}
   for(const k of keys){
     const item=eq?.ringItems?.[k],skills=(S.equipmentOptions?.[k]||[]).map(o=>o.skill)
     const n=Math.min(7,Math.max(4,item?.capacity||Math.max(6,skills.length)))
     const opts=item?.options?.slice()||skills.map(x=>x+' +1')
     rings[k]={item,...ringSize(item,n),opts,stats:opts.filter(x=>!skills.some(y=>x===y+' +1'))}
   }
   syncRings()
   if(!keep&&profile){
     const active={},ps={}
     for(const {skill} of T.displayRanked(T.getActiveSkills())){
       const v=profile.breakdown[skill]?.official
       if(v>=16&&A.characterImport.canUseSkill(skill))active[skill]=v>=20?20:16
     }
     for(const row of profile.rows.filter(r=>r.category==='Passive'&&r.valid&&r.official>=32&&S.passiveSkills.includes(r.name)).sort((a,b)=>b.official-a.official)){
       const v=row.official>=36?36:32
       if(!Object.values(ps).includes(v))ps[row.name]=v
     }
     targets(active,ps)
   }else if(!profile)S.passiveGoals={}
 }
 function syncRings(){
   A.kinoCaps={};A.slotItems={}
   for(const k of keys){
     const r=rings[k],n=r.base+Number(r.extra)
     A.kinoCaps[k]=n
     const options=Array.from({length:n},(_,i)=>r.opts[i]||'빈 슬롯')
     A.slotItems[k]={...r.item,options,capacity:n}
     r.draft=E.draft[k]=T.getActiveSkills().filter(x=>options.includes(x+' +1')).sort((a,b)=>options.indexOf(a+' +1')-options.indexOf(b+' +1'))
   }
 }
 function modal(title){
   dialog?.close()
   const d=dialog=node('dialog','kj-modal'),h=node('div','kj-flex'),body=node('div','kj-body')
   h.append(node('strong','',title),button('닫기',()=>d.close()))
   d.append(h,body);d.onclick=e=>{if(e.target===d)d.close()}
   d.onclose=()=>d.remove();document.body.append(d);d.showModal()
   return body
 }
 function changed(k){
   E.saved.delete(k);syncRings();showRings();T.render();A.app.resetRecommendation()
 }
 function selectOption(k,j,grid,pane){
   const r=rings[k],options=A.slotItems[k].options
   if(!options[j])return
   r.slot=j
   Array.from(grid.children).forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===j)))
   const title='반지 '+k.slice(-1)+' · '+(j+1)+'번 슬롯'
   const list=node('div','kj-picks')
   pane.replaceChildren(node('strong','', (j+1)+'번 슬롯 옵션'),list)
   list.setAttribute('role','group')
   list.setAttribute('aria-label',title+' 옵션')
   function add(label,value,skill){
     const current=options[j]===value
     const used=value==='빈 슬롯'?-1:options.findIndex((x,i)=>x===value&&i!==j)
     const b=button('',()=>{
       if(current||used>=0)return
       r.opts[j]=value
       changed(k)
       id('EquipmentEditor').querySelector('.kj-picks [aria-pressed=true]')?.focus({preventScroll:true})
     },current)
     if(skill)b.append(T.createIcon(label))
     b.append(node('span','kj-opt-label',label))
     b.disabled=used>=0&&!current
     if(current||b.disabled)b.append(node('small','',current?'선택됨':(used+1)+'번 사용'))
     list.append(b)
   }
   for(const {skill} of T.displayRanked(T.getActiveSkills()))add(skill,skill+' +1',true)
   for(const stat of new Set(r.stats))if(stat&&stat!=='빈 슬롯')add(stat,stat)
   add('빈 슬롯','빈 슬롯')
   const active=list.querySelector('[aria-pressed=true]')
   if(active)list.scrollTop=Math.max(0,active.offsetTop-3*(active.offsetHeight+4))
 }
 function chooseRing(k){
   const r=rings[k],body=modal('반지 '+k.slice(-1)+' 변경')
   const orig=equipped()?.ringItems?.[k]
   function pick(item,reset){
     const b=button('',()=>{
       r.item=item
       if(reset){
         const n=Math.min(7,Math.max(4,item?.capacity||6))
         r.opts=item?.options?.slice()||[];Object.assign(r,ringSize(item,n))
       }
       if(!reset)Object.assign(r,ringSize(item,r.base+Number(r.extra)));dialog.close();changed(k)
     })
     b.className='kj-item';art(b,item);b.append(node('span',item?.grade==='Epic'?'epic':'unique',reset?'현재 장착 반지로 복원':item.name))
     body.append(b)
   }
   if(orig)pick(orig,true)
   for(const [name,[grade,file]] of Object.entries(E.ringCatalog))pick({name,grade,file})
 }
 function art(host,item){
   const file=item?.file||item?.icon?.split('/').pop()||E.ringCatalog[item?.name]?.[1]
   const url=E.ringIcons[file]||E.ringIcons[E.ringCatalog[item?.name]?.[1]]||(/^https:\/\/assets\.playnccdn\.com\//.test(item?.icon)?item.icon:'')
   if(url){const img=node('img');img.alt='';img.src=url;img.onerror=()=>img.remove();host.append(img)}
 }
 function showRings(){
   setup();syncRings()
   const tabs=id('EquipmentToggleRow'),box=id('EquipmentEditor'),k=E.activeKey,r=rings[k]
   tabs.replaceChildren();box.replaceChildren()
   for(const key of keys){
     const wrap=node('div','kj-ring'),item=rings[key].item,tab=button('',()=>{E.activeKey=key;showRings()},key===k)
     art(tab,item);tab.append(node('span','','반지 '+key.slice(-1)),node('small',item?.grade==='Epic'?'epic':'unique',item?.name||'직접 설정'))
     const change=button('변경',()=>{E.activeKey=key;showRings();chooseRing(key)})
     change.setAttribute('aria-label','반지 '+key.slice(-1)+' 변경')
     wrap.append(tab,change);tabs.append(wrap)
   }
   const sizes=node('div','kj-sizes'),grid=node('div','kj-grid')
   for(const x of [4,5,6,'+1'])sizes.append(button(x,()=>{
      if(x==='+1')r.extra=!r.extra;else r.base=x
      const used=new Set()
      for(let i=0;i<r.base+Number(r.extra);i++){if(used.has(r.opts[i]))r.opts[i]='';used.add(r.opts[i])}
      changed(k)
   },x==='+1'?r.extra:r.base===x))
   const top=node('div','kj-flex');top.append(node('b','','각인 슬롯'),sizes)
   const columns=node('div','kj-engrave'),pane=node('div','kj-options')
   pane.id='arcanaRingOptions'
   pane.append(node('p','','왼쪽 슬롯을 선택해 주세요.'))
   for(let i=0;i<7;i++){
     const opt=A.slotItems[k].options[i],skill=T.getActiveSkills().find(x=>x+' +1'===opt)
     const b=button('',()=>selectOption(k,i,grid,pane))
     b.setAttribute('aria-controls',pane.id)
     b.setAttribute('aria-label',(i+1)+'번 슬롯 '+(skill||opt||'비활성'))
     b.disabled=!opt;b.append(node('small','',i+1))
     if(skill)b.append(T.createIcon(skill))
     b.append(node('span','',skill||opt||'—'));if(opt)b.append(node('i','','›'))
     grid.append(b)
   }
   columns.append(grid,pane)
   box.append(top,columns)
   if(A.slotItems[k].options[r.slot])selectOption(k,r.slot,grid,pane)
   else r.slot=null
   id('RingCount').textContent=''
   id('SaveEquipment').disabled=E.saved.has(k)
   id('ClearEquipment').disabled=!r.opts.some(Boolean)
 }
 E.render=()=>{setup();if(E.classKey!==job){E.activeKey='ring1';E.saved.clear();E.classKey=job}showRings()}
 function updateChoices(){
   const k=E.activeKey
   if(rings&&E.draft[k]!==rings[k]?.draft&&E.draft[k]?.length===0&&!S.equipmentOptions[k]?.length)rings[k].opts=[]
   showRings()
 }
 E.updateChoices=updateChoices
 E.collectRing=k=>{syncRings();return E.draft[k].map(skill=>({skill,level:1}))}
 // The original packaged shell also installs a legacy capacity picker after page load.
 window.addEventListener('load',()=>setTimeout(()=>{if(rings)syncRings();E.updateChoices=updateChoices;document.getElementById('kinoRings')?.remove()}))
 const strip=node('div','kj-strip'),meter=node('div','kj-meter'),labels=node('div','kj-labels')
 panel.querySelector('.arcana-board-heading').after(meter,strip,labels)
 function basis(skill,passive){
   const eq=equipped(),row=passive?profile?.rows.find(r=>r.category==='Passive'&&r.name===skill):profile?.breakdown[skill]
   if(!row)return 14
   const movable=Object.values((passive?eq?.gear:eq?.rings)||{}).flat().reduce((n,x)=>n+(x.skill===skill?x.level:0),0)
   const held=(eq?.heldCards||[]).flatMap(k=>S.ownedCards[k]||[]).reduce((n,x)=>n+(x.skill===skill?x.level:0),0)
   return row.basis+Math.max(0,eq?(row.equipment||0)-movable:0)+held
 }
 function budget(active,ps,check){
   const eq=equipped(),caps=keys.map(k=>G.ringPlan(eq?.ringItems?.[k],A.kinoCaps[k]).capacity),held=eq?.heldCards||[]
   const types=S.arcanaTypes,pools={...S.skillsByArcana}
   for(const k of held)pools[k]=[]
   const gear=eq?.gear||Object.fromEntries(Object.keys(G.gearNames).map(k=>[k,[]]))
   const targets=[...Object.entries(ps).map(([skill,goal])=>({skill,goal,passive:true,base:basis(skill,true)})),...Object.entries(active).map(([skill,goal])=>({skill,goal,base:basis(skill,false)}))]
   const input={targets,types,pools,gear,gearMeta:eq?.gearMeta,stats:eq?.stats}
   if(eq?.stats&&Object.keys(ps).length)input.allocation=G.gearAllocation({...input,policy:G.pvePolicy()})
   const total=caps[0]+caps[1]+9*types.filter(t=>!['종','거울'].includes(t)&&!held.includes(t)).length
   const used=targets.filter(t=>!t.passive).reduce((n,t)=>n+Math.max(0,t.goal-t.base),0)
   const shared=Math.min(...(input.allocation?.frontier||[{}]).map(limits=>targets.filter(t=>t.passive).reduce((n,t)=>n+Math.max(0,t.goal-t.base-(limits[t.skill]??Object.keys(gear).length)-(types.some(k=>['종','거울'].includes(k)&&pools[k]?.includes(t.skill))?4:0)),0)))
   if(!check)return {total,used,shared}
   if(typeof check==='string'){
     const preview=G.fit(input,caps,{left:180000})
     if(preview.limited)return null
     const row=preview.targets.find(t=>t.skill===check)
     return {level:row.goal,ok:preview.targets.every(t=>t.skill===check||t.goal===t.requested)}
   }
   if(used+shared>total||Object.values(active).filter(n=>n===20).length>7)return false
   const fit=G.fit(input,caps,{left:900000})
   return fit.targets.every(t=>t.goal===t.requested)
 }
 function choose(k,v){
   const a={...S.targetSkillLevels},p=selected(),map=pass?p:a
   if(map[k]===v)delete map[k];else map[k]=v
   targets(a,p);T.render();A.app.resetRecommendation();A.app.updateCharacterSaveButtonState()
 }
 T.render=function(){
   setup();syncRings()
   const a=S.targetSkillLevels||{},p=selected(),has=S.hasSelectedClass
   const values=has?budget(a,p,false):{total:0,used:0,shared:0}
   const {total,used,shared}=values,left=total-used-shared
   A.skillTargetRules.totalBudget=total
   const info=id('TargetCountText')
   info.replaceChildren(node('span','', '사용 '+(used+shared)+'/'+total+'점 '),node('b','',left<0?-left+'점 초과':'남은 '+left+'점'))
   meter.style.setProperty('--a',(total?100*used/total:0)+'%');meter.style.setProperty('--p',(total?100*(used+shared)/total:0)+'%')
   meter.title='액티브 '+used+'점 · 패시브 공용 '+shared+'점'
   strip.replaceChildren(...[false,true].map(x=>button((x?'패시브':'액티브')+' · '+Object.keys(x?p:a).length,()=>{pass=x;panel.scrollTop=0;T.render()},pass===x)))
   labels.replaceChildren(node('span','','스킬명'),node('span','',profile?'현재':'기본'),node('span','','목표 레벨\n(채택률 %)'))
   list.replaceChildren();passList.replaceChildren()
   list.hidden=pass;id('PassivePanel').hidden=!pass
   if(!has)return
   const host=pass?passList:list,lock=panel.matches('.is-saved,.is-saving')
   const policyForRank=pass&&profile&&G.pvePolicy()
   const primaryNames=policyForRank?T.displayRanked(S.passiveSkills,true).map(x=>x.skill).sort((a,b)=>(policyForRank.passive(b)?.count||0)-(policyForRank.passive(a)?.count||0)).slice(0,2):Object.keys(p)
   for(const {skill} of T.displayRanked(pass?S.passiveSkills:T.getActiveSkills(),pass)){
     const row=pass?profile?.rows.find(r=>r.name===skill&&r.category==='Passive'):profile?.breakdown[skill]
     const line=node('div','kj-line'),label=node('div','kj-name'),buttons=node('div','kj-levels')
     label.append(T.createIcon(skill),T.createLabel(skill))
     const {counts,sample}=T.adoption(skill,pass)
     const current=(pass?p:a)[skill]
     ;(pass?[32,36]:[16,20]).forEach((v,i)=>{
       const on=current===v,b=button(v,()=>choose(skill,v),on),count=counts?.[1-i]
       b.dataset.skill=skill;b.dataset.level=v;b.dataset.editorInput=''
       b.setAttribute('aria-label',skill+' '+v+'레벨')
       b.append(node('small','',sample?.n&&Number.isFinite(count)?+(100*count/sample.n).toFixed(1)+'%':'—'))
       b.disabled=lock||(!on&&((profile&&!row?.valid)||(pass&&Object.keys(p).some(x=>p[x]===v&&primaryNames.includes(x)))||(!pass&&!budget(pass?a:{...a,[skill]:v},pass?{...p,[skill]:v}:p,true))))
       buttons.append(b)
     })
     line.append(label,node('span','',profile?row?.official??'—':14),buttons);host.append(line)
   }
 }
 const unlock=A.panelLock.unlock
 A.panelLock.unlock=function(...args){const ret=unlock.apply(this,args);if(args[0]==='characterLevels')T.render();return ret}
 const block=A.app.selectionBlockReason
 A.app.selectionBlockReason=function(){
   if(S.hasSelectedClass&&S.selectedTargetSkills.length)return ''
   return block.call(this)
 }
 const sync=A.characterImport.syncStatus
 A.characterImport.syncStatus=function(mode,progress){
   sync.call(this,mode,progress)
   syncNote()
   banner()
   this.updateRefresh()
   this.summary.parentElement.style.setProperty('--kj-progress',mode==='checking'?this.summary.style.getPropertyValue('--sync-progress'):'100%')
 }
 id('CardsTab').textContent='아르카나'
 const basisInfo=id('SkillBasis')
 if(basisInfo)id('CharacterDetails').append(basisInfo)
 for(const [owner,key] of [[G,"recommend"],[A,"runLocal"]]){
   const original=owner[key]
   if(original)owner[key]=function(input){return original.call(this,{...input,ringItems:A.slotItems??input.ringItems})}
 }
 // Display equipment choices in the simulator only. Never mutate the remote snapshot.
 const O=A.ownedEditor,oldOwned=O.render,origRecommended=C.recommendedItem
 let sets={},setProfile,setClass
 const currentName=t=>sets[t]||equipped()?.cardNames?.[t]||t
 C.recommendedItem=function(t,ref){
   const item=origRecommended.call(this,t,ref)
   if(!sets[t])return item
   const name=ref?.names?.[t]||sets[t],changed=name!==sets[t]
   return {name,changed,status:x=>changed&&x==='유지'?'동일 옵션':x}
 }
 function changeSet(t){
   const body=modal(t+' · 세트 변경')
   for(const name of Object.keys(A.setSample.icons).filter(k=>k.endsWith(' '+t))){
     const b=button('',()=>{
       sets[t]=name;dialog.close();A.app.resetRecommendation()
     },currentName(t)===name)
     b.className='kj-item';O.showItem(b,t,name);body.append(b)
   }
 }
 O.render=function(...args){
   if(setProfile!==S.importedCharacter||setClass!==S.currentClassKey){
     sets={};setProfile=S.importedCharacter;setClass=S.currentClassKey
   }
   oldOwned.apply(this,args)
   const root=id('OwnedCardGrid'),page=root.querySelector('.arcana-owned-page:not(.is-outgoing)'),t=O.currentCard
   if(!page||!t)return
   const slots=O.draft[t],name=currentName(t)
   for(const tab of root.querySelectorAll('[data-arcana-type]')){
     const k=tab.dataset.arcanaType,label=tab.querySelector('.arcana-segment-label')
     O.showItem(label,k,currentName(k));label.querySelector('span').textContent=k
     tab.setAttribute('aria-label',currentName(k))
   }
   page.querySelector('.kj-head')?.remove()
   const head=node('div','kj-head'),art=node('div','kj-art'),words=node('div')
   O.showItem(art,t,name)
   words.append(node('small','','보유 옵션 '+slots.filter(s=>s.skill).length+' / 4'),node('strong','',name))
   const b=button('세트 변경',()=>changeSet(t));b.disabled=!!root.closest('.is-saved,.is-saving')
   head.append(art,words,b);page.prepend(head)
   page.querySelectorAll('.arcana-active-level').forEach(el=>el.textContent='+'+el.textContent.replace(/\D/g,''))
   root.querySelector('.kj-sets')?.remove()
   const groups=new Map()
   for(const k of S.arcanaTypes){
     const set=currentName(k).split('의 ')[0]
     if(set===k)continue
     if(!groups.has(set))groups.set(set,[])
     groups.get(set).push(k)
   }
   if(groups.size){
     const box=node('div','kj-sets')
     box.append(node('strong','','세트 구성'))
     for(const [set,types] of groups){
       const line=node('div','kj-group',set)
       for(const k of types){const pic=node('span','kj-art');O.showItem(pic,k,currentName(k));pic.title=currentName(k);line.append(pic)}
       line.append(node('b','',types.length+'개'));box.append(line)
     }
     root.append(box)
   }
 }
 function banner(){
   const bar=id('CharacterSummary'),hint=bar.querySelector('.sync-hint')
   if(!hint||!S.importedCharacter)return
   if(['ready','changed','failed'].includes(bar.dataset.sync))hint.textContent='반지 '+keys.map(k=>A.kinoCaps[k]+'칸').join(' + ')
   if(bar.dataset.sync==='checking')hint.textContent=A.characterImport.request?.analysisQueued?'확인 후 자동으로 분석해요.':'반지와 아르카나를 확인하고 있어요.'
 }
 const update=A.app.updateRecommendationButtonState
 A.app.updateRecommendationButtonState=function(...args){
   update.apply(this,args);banner();action()
 }
 const run=id('RunSimulation')
 function editing(){return A.tabs.media?.matches&&A.tabs.activeId==='arcanaAnalysisTab'&&S.recommendationGenerated&&!A.app.pendingUpdate()&&!A.app.activeVerification()}
 function action(){
   if(editing()){
     run.textContent='목표 수정';run.setAttribute('aria-label','목표 수정');run.dataset.modify='yes'
     id('ClearResult').textContent='초기화'
   }else if(run.dataset.modify){
     delete run.dataset.modify;id('ClearResult').textContent='결과 지우기';update.call(A.app);banner()
   }
 }
 run.addEventListener('click',e=>{
   if(!editing())return
   e.stopImmediatePropagation()
   A.tabs.showPanel('arcanaSkillsTab',false)
   if(panel.classList.contains('is-saved'))A.panelLock.unlock('characterLevels',id('SaveCharacterLevels'))
 },true)
 const syncActions=A.tabs.syncResultActions
 A.tabs.syncResultActions=function(){syncActions.call(this);action()}
 const createRoutes=C.createRoutes
 C.createRoutes=function(result){
   const root=createRoutes.call(this,result)
   for(const b of root.children){
     const m=result.routes[+b.dataset.route].meta,rows=this.guideChanges(m)
     const edits=(m.edits||[]).filter(e=>!S.arcanaTypes.includes(e.part))
     const parts=new Set(edits.map(x=>x.part)),rc=[...parts].filter(x=>x.startsWith('반지 ')).length
     const nc=new Set(rows.map(r=>r.part)).size,other=parts.size-rc
     const count=edits.length+rows.filter(x=>x.status!=='유지'&&!(x.status==='자유 선택'&&x.from.endsWith('· —'))).length
     const setOnly=[...new Set(rows.map(r=>r.part))].filter(t=>rows.filter(r=>r.part===t).every(r=>r.status==='유지')).length
     const label=[m.expansion?(rc?'반지 확장·변경':'반지 확장'):rc?'반지 '+rc+'개 변경':'현재 반지 유지',nc?'아르카나 '+nc+'개 제작':'',other?'장비 '+other+'개':''].filter(Boolean)
     b.children[1].textContent=label.join(' · ')
     b.lastChild.textContent=count+setOnly?(count+setOnly)+'곳':'유지'
     if(m.rows.some(x=>!x.achieved))b.children[1].append(node('small','kj-short',m.summary))
   }
   return root
 }
 function resultHeader(){
   const m=S.recommendationMeta,root=id('AnalysisSummary')
   if(!S.recommendationGenerated||!m)return
   const top=node('div','kj-total')
   top.append(node('b','',A.classService.getName(S.currentClassKey)+' · 목표 달성 예상'),node('strong','',m.rows.filter(x=>x.achieved).length+' / '+m.rows.length+'개'))
   const count=Object.values(O.draft).filter(slots=>slots.some(s=>s.skill)).length
   root.replaceChildren(top,node('small','','액티브 '+S.selectedTargetSkills.length+'개　패시브 '+(S.passiveTargets?.length||0)+'개　아르카나 '+count+'개 보유'))
 }
 const summaryUI=A.ui.renderSummary
 A.ui.renderSummary=function(){summaryUI.call(this);resultHeader()}

 const guide=C.guideChanges
 C.guideChanges=function(meta){
   const rows=guide.call(this,meta),ref=this.rankedSet()
   const changed=new Set(rows.filter(x=>x.status==='변경'||(x.status==='자유 선택'&&!x.from.endsWith('· —'))||(x.status!=='확인 필요'&&this.recommendedItem(x.part,ref).changed)).map(x=>x.part))
   return rows.filter(x=>changed.has(x.part))
 }
 const guideText=C.getGuideText
 C.getGuideText=function(){
   const text=guideText.call(this),first=S.recommendationMeta?.expansion
   return first?[first,...text.split('\n').filter(line=>!line.includes(first))].join('\n'):text
 }
 const build=C.createAdviceList
 C.createAdviceList=function(){
   const root=build.call(this),body=root.querySelector('.arcana-guide-body'),meta=S.recommendationMeta
   if(!meta||!body)return root
   const area=node('div','kj-guide'),ref=this.rankedSet(),rows=this.guideChanges(meta)
   root.querySelector('.arcana-guide-tools').prepend(node('strong','','현재 → 추천'))
   for(const part of new Set([...(meta.edits||[]).map(x=>x.part).filter(t=>!S.arcanaTypes.includes(t)),...rows.map(x=>x.part)])){
     const isCard=S.arcanaTypes.includes(part),box=node('section','kj-block'),title=node('div','kj-title')
     const edits=isCard?rows.filter(x=>x.part===part):meta.edits.filter(x=>x.part===part)
     if(isCard){
       const item=this.showRecommendedItem(title,part,ref),keep=edits.filter(x=>x.status==='유지').length
       if(item.changed)title.append(node('small','','기존 '+currentName(part)))
       title.append(node('small','','새로 제작 · '+keep+'개 유지 · '+(4-keep)+'개 변경'))
     }else{
       const ring=A.slotItems?.['ring'+part.split(' ')[1]]
       if(part.startsWith('반지 ')&&ring){art(title,ring);title.append(node('b','',[part,ring.name].filter(Boolean).join(' · ')))}
       else title.textContent=part
     }
     const words=node('div','kj-words')
     for(const el of [...title.childNodes])if(el.nodeName!=='IMG')words.append(el)
     title.append(words);box.append(title)
     for(const edit of edits){
       const match=edit.from.match(/^(\d+번) · (.*)$/),same=edit.status==='유지',line=node('div','kj-diff'+(same?' same':''))
       line.append(node('small','',match?.[1]||''),node('span','',match?.[2]||edit.from),node('em','',isCard?(same?'유지':'변경'):'→'),node('b','',edit.to==='—'?'자유 선택':edit.to))
       box.append(line)
       if(edit.reason)box.append(node('small','',edit.reason))
     }
     area.append(box)
   }
   for(const row of meta.rows||[])if(row.shortage&&S.passiveSkills.includes(row.skill)){
     const note=node('section','kj-block')
     note.append(node('strong','kj-title',row.skill+' '+row.finalLevel+' / '+row.targetLevel+' · '+row.shortage+'레벨 부족'),node('small','',[row.reason,row.tip].filter(Boolean).join(' · ')))
     area.prepend(note)
   }
   if(meta.expansion){
     body.querySelectorAll('.arcana-guide-item').forEach(x=>{if(x.textContent===meta.expansion)x.remove()})
     const first=node('section','kj-block')
     first.append(node('b','kj-title','먼저 반지 영혼각인으로 슬롯을 확장하세요'),node('div','',meta.expansion.split(' — ')[1]),node('small','','아래 결과는 확장 후 기준이에요.'))
     area.prepend(first)
   }
   if(!area.childElementCount)area.textContent='변경할 옵션이 없어요.'
   body.querySelector('.arcana-route-details')?.remove();body.prepend(area)
   return root
 }
 const oldContent=C.createRecommendationContent
 C.createRecommendationContent=function(){
   const m=S.recommendationMeta
   if(!m?.gearPlan||S.recommendationTab==='advice')return oldContent.call(this)
   const root=node('div','kj-results')
   if(S.recommendationTab==='cards'){
     const ref=this.rankedSet()
     for(const t of S.arcanaTypes){
       const box=node('section','kj-block'),title=node('div','kj-title'),grid=node('div','kj-recs')
       const slots=m.cardRows.filter(r=>r.part===t)
       this.showRecommendedItem(title,t,ref)
       const growth=slots.reduce((n,x)=>n+Math.max(0,(x.level||0)-1),0)
       const words=node('div','kj-words')
       for(const el of [...title.childNodes])if(el.nodeName!=='IMG')words.append(el)
       words.append(node('small','','성장 포인트 '+growth+' / '+S.maxCardLevel))
       title.append(words)
       slots.forEach((r,i)=>{
         const row=node('div')
         row.append(node('small','',i+1),node('span','',r.status==='확인 필요'?r.from:r.to==='—'?'자유 선택':r.to))
         grid.append(row)
       })
       box.append(title,grid);root.append(box)
     }
     if(ref)root.append(this.setNote(ref))
   }else{
     const box=node('section','kj-totals')
     for(const r of m.rows){
       const line=node('div','kj-lv'),before=profile?.rows.find(x=>x.name===r.skill)?.official
       const info=node('div')
       info.append(T.createIcon(r.skill),node('strong','',r.skill),node('span','',(before??'—')+' → '),node('b','',r.finalLevel))
       const detail='기본 '+(r.current+r.bonus)+' + 장비 '+r.equipment+' + 아르카나 '+r.cardTotal
       line.append(info,node('small','',detail+' · 목표 '+r.targetLevel))
       if(!r.achieved)line.append(node('small','kj-warn',[r.shortage+' 부족',r.reason,r.tip].filter(Boolean).join(' · ')))
       box.append(line)
     }
     root.append(box)
   }
   return root
 }

 const render=C.renderRecommendationArea
 C.renderRecommendationArea=function(){
   render.call(this);resultHeader();action()
   const root=id('RecommendArea'),tabs=root.querySelector('.arcana-recommend-tabs')
   if(tabs){const [cards,analysis,advice]=tabs.children;cards.textContent='추천 아르카나';analysis.textContent='레벨 분석';advice.textContent='변경 가이드';tabs.prepend(advice)}
 }
 const ui=A.ui.renderRecommendationResult
 A.ui.renderRecommendationResult=function(...args){ui.apply(this,args);A.tabs.setRecommendTab('advice')}
 // Reset the rendered sync state along with the imported profile.
 const clearImport=A.characterImport.clear
 A.characterImport.clear=function(...args){
   const {summary,refresh}=A.characterImport
   delete summary.dataset.sync
   summary.querySelectorAll('.sync-icon,.sync-hint').forEach(el=>el.remove())
   id('CharacterName').textContent=''
   summary.lastElementChild.textContent='캐릭터 정보'
   summary.parentElement.style.removeProperty('--kj-progress')
   for(const el of [summary,id('RunSimulation')]){
     el?.classList.remove('sync-unknown')
     el?.style.removeProperty('--sync-progress')
   }
   refresh.disabled=false
   return clearImport.apply(this,args)
 }
 {
 // Imported equipment is read-only. The existing manual editors remain available without a snapshot.
 const layout=id('MainLayout'),host=node('div'),view=host.attachShadow({mode:'open'})
 host.id='kjLoadout';host.hidden=true;layout.after(host)
 const skin=node('style','',"*{box-sizing:border-box}body{margin:0;background:#f4f6fb;color:#14263f;font:14px/1.45 \"Pretendard\",\"Malgun Gothic\",sans-serif;letter-spacing:-.045em;min-width:1050px;padding-bottom:90px}button{font:inherit;font-weight:700;letter-spacing:inherit;color:inherit;background:none;border:0;cursor:pointer;border-radius:11px;transition:background .16s,box-shadow .16s,transform .16s}button:not(:disabled):hover{box-shadow:inset 0 0 0 1.5px #6898eb;transform:translateY(-1px)}button:focus-visible{outline:2px solid #40a2ff}button:disabled{opacity:.33;cursor:default}.wrap{width:min(1344px,96%);margin:auto}.row,header .wrap,nav,.heading,.equip,.skill,.seg,.rowtxt,.chip,.title span,.person,.level,.plate,.plans button,#actions,.bar,.meterline,.foot{display:flex;align-items:center;gap:8px}header{background:white;border-bottom:1px solid #e2e7ef}header .wrap{height:56px;justify-content:space-between}.logo{font-size:18px;letter-spacing:-.6px}.logo i{font-style:normal;font-weight:900;color:white;background:linear-gradient(140deg,#399bff,#164edd);padding:3px 8px;border-radius:9px;margin-right:5px}.logo span,nav b,.blue{color:#185bd4}nav{font-weight:700;color:#54657d;font-size:13px}nav b,.demo,.chip{background:#eaf1ff;border-radius:8px;padding:6px 11px}.demo{font-size:12px;font-weight:700;color:#536884;background:#f2f5fa}.title,.heading,.bar,.foot{justify-content:space-between}.title{height:68px}h1,h2,h3,p{margin:0}h1{font-size:24px;letter-spacing:-1.4px}.title span{font-weight:700}.title img{width:25px;height:25px;object-fit:contain}.bar{background:radial-gradient(ellipse at 88% 20%,#347ee799,transparent 60%),linear-gradient(110deg,#122e54,#1b52a9);color:white;border-radius:18px;padding:16px 22px;min-height:93px;gap:1.2vw;box-shadow:0 6px 18px #1734610c}.person{gap:13px}.avatar{width:46px;height:46px;padding:6px;border-radius:14px;border:1px solid #ffffff40;background:#ffffff13}.person b,.total strong{font-size:19px}.person small{color:#a8f1db;margin-left:7px}.person p,.total p{color:#d8eaff;font-size:13px;margin-top:3px}.total{padding-left:20px;border-left:1px solid #ffffff36;min-width:190px}.total b{font-size:21px;margin-left:7px;color:#a5fff1}.plans{display:grid;grid-template-columns:1fr 1fr;gap:9px;width:48%}.plans button{border:1px solid #ffffff42;background:#ffffff0e;color:#e3efff;text-align:left;padding:10px 13px;gap:12px;line-height:1.6}.plans button.on{background:white;color:#124eb4;box-shadow:0 3px 10px #05173329}.plans i{font-style:normal;border-radius:8px;background:#ffffff1f;min-width:31px;text-align:center;padding:5px}.plans .on i{color:white;background:#215fed}.plans small{display:block;font-size:12px;opacity:.86}.columns{display:grid;grid-template-columns:1fr .98fr 1.17fr;gap:18px}.heading{min-height:65px}.heading h2{font-size:19px;letter-spacing:-1px}.heading span,.subtle{font-weight:600;color:#60738c;font-size:13px}.heading .chip,.chip{color:#195ace;background:#e5eeff;font-size:12px;font-weight:700;padding:5px 9px}.panel,.equip,.type{background:white;border:1px solid #e2e8f2;border-radius:17px;box-shadow:0 4px 12px #16335804}.meterline{padding:14px 15px 12px;justify-content:space-between;font-size:13px}.meter{height:5px;background:#e8eef7;border-radius:20px;margin:0 15px;overflow:hidden}.meter i{display:block;height:100%;background:linear-gradient(90deg,#60a5ff,#275fe6);border-radius:20px}.seg{gap:0;margin:6px 12px 0}.seg button{width:50%;height:42px;color:#697991;border-bottom:2px solid transparent;border-radius:0}.seg .on{border-color:#1f61d4;color:#185bca}.skill{display:grid;grid-template-columns:minmax(0,1fr) 36px 42px 40%;gap:4px;border-top:1px solid #eef1f6;min-height:60px;text-align:center;padding:5px 12px;font-size:14px;font-weight:700}.skill.top{font-size:12px;min-height:32px;background:#f8fafd;color:#65758d}.skill.top span:first-child{text-align:left}.rowtxt{text-align:left;gap:6px;word-break:keep-all;overflow-wrap:anywhere}.icon{flex:none;width:25px;height:25px;border-radius:7px;object-fit:cover}.level{background:#eff4fb;border-radius:11px;padding:3px;gap:3px}.level button{width:50%;line-height:1.25;padding:3px;border-radius:9px;color:#557092;font-size:15px}.level small{display:block;font-size:11px;font-weight:500}.level .on{background:#fff;box-shadow:0 1px 5px #1c417324;color:#165acf}.inc{color:#145be1;background:#e7f0ff;border-radius:7px;padding:4px 0}.muted{color:#73859d}.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.equip{position:relative;gap:7px;padding:12px 8px;text-align:left;min-height:84px}.equip img{width:23%;max-width:46px}.equip small{display:block;color:#9d551c;margin-top:5px;font-size:12px;word-break:keep-all}.flag{font-size:11px;color:#fff;background:#2763de;padding:2px 6px;border-radius:6px;display:inline-block;white-space:nowrap}.equip .flag{margin-left:5px}.content{padding:14px}.plate{justify-content:space-between;padding:2px 2px 14px}.plate h3{font-size:16px}.plate small{font-weight:600;color:#687d99}.compare{display:grid;align-items:center;grid-template-columns:1fr 42px 1fr;gap:5px;text-align:center;min-height:62px;border-radius:11px;margin:5px 0;background:#f5f7fb;padding:7px 6px;position:relative;font-size:13px;font-weight:600;color:#53647b;word-break:keep-all}.compare.top{min-height:26px;background:none;font-size:12px;color:#74849c;padding:0;margin:0}.compare.diff{background:#eaf2ff;color:#435977}.compare.diff .to{color:#0d53c7;font-weight:800}.compare .tag{background:#e7ecf3;color:#64768c;padding:4px 0;border-radius:7px;font-size:11px}.diff .tag{color:white;background:#2463de}.compare strong{font-size:12px;color:#71829a}.option{display:flex;gap:5px;align-items:center;justify-content:center}.option .icon{width:21px;height:21px;border-radius:6px}.option em{font-style:normal;white-space:nowrap}.compare.single{grid-template-columns:24px 1fr 38px}.single .option{justify-content:start}.foot{border-top:1px solid #e7edf6;padding:14px 3px 0;margin-top:14px;font-size:13px;color:#60728b}.rail{display:grid;grid-template-columns:22% minmax(0,1fr);gap:10px}.type{width:100%;position:relative;display:flex;align-items:center;justify-content:center;gap:3px;padding:6px 2px;min-height:63px;font-size:13px;border-radius:12px}.type img{width:38px;height:44px;object-fit:contain}.type .dot{position:absolute;right:5px;top:5px;width:8px;height:8px;border-radius:50%;background:#2367ec;box-shadow:0 0 0 2px white}.types{display:grid;gap:6px}.rail .content{display:flex;flex-direction:column;padding:14px 11px}.rail .foot{margin-top:auto}.rail .compare{flex:1}.sets{padding:15px 17px;margin-top:13px}.sets .row{margin-top:10px;gap:6px}.sets img{height:31px;max-width:28px;object-fit:contain}.sets b{margin-left:auto;color:#2051aa}.sets h3{font-size:14px}.sets span{font-weight:700;width:47px}.idle{color:#566984;background:#edf2fa}.good{color:#08725f;background:#dff6ed}.note{padding:14px 16px;margin-top:13px;font-size:13px;line-height:1.7;color:#506885}.note b{display:block;color:#183866;font-size:14px;margin-bottom:4px}footer{position:fixed;inset:auto 0 0;background:#fffffff5;backdrop-filter:blur(10px);border-top:1px solid #dfe6f1;z-index:3}#actions{justify-content:center;height:69px}#actions button{min-width:135px;height:44px;color:#2351a0;background:#eef4ff}#actions .primary{color:white;min-width:240px;background:radial-gradient(circle at 70% 15%,#fff8,transparent 2px),radial-gradient(circle at 14% 77%,#fff9,transparent 2px),linear-gradient(110deg,#1743ba,#007aff);box-shadow:0 4px 10px #1460cd20}#actions .plain{background:white;color:#53637c}#toast{position:fixed;bottom:83px;left:50%;transform:translateX(-50%);border-radius:12px;background:#102855;color:white;padding:11px 20px;display:none;z-index:5}section{min-width:0} @media(max-width:1250px){.columns{gap:10px}.type{flex-direction:column;gap:0}.type img{height:31px}.compare{font-size:12px;grid-template-columns:1fr 32px 1fr;gap:2px}.skill{font-size:12px;padding:5px 8px;grid-template-columns:1fr 28px 30px 38%}.bar{padding:12px;gap:9px}.plans button{font-size:12px;gap:6px;padding:8px}.total{padding-left:10px}.content{padding:10px}.equip .flag{font-size:10px}.avatar{display:none}.plans{width:45%}}\n#summary{position:sticky;top:0;z-index:2;background:#f4f6fb}\n@media(min-width:1251px) and (max-width:1380px){.compare{font-size:12px}.option{gap:3px}}\n@media(max-height:950px){.title{height:56px}.bar{padding:10px 18px;min-height:80px}.heading{min-height:53px}.skill{min-height:50px;padding-block:3px}.skill.top{min-height:30px}.type{min-height:57px}.compare{min-height:54px}.compare.top{min-height:25px}.equip{min-height:72px}.level button{padding:2px}#actions{height:60px}.sets{padding:10px 16px}.sets .row{margin-top:5px}}\n/* Connected tabs. The negative margin spans the gap and the panel border. */\n:host{\n --edge:#e2e8f2;\n --join:5px;\n --corner:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M0 0H.5Q.5 9.5 9.5 9.5H10V10H0Z' fill='white'/%3E%3Cpath d='M.5 0Q.5 9.5 9.5 9.5H10' fill='none' stroke='%23e2e8f2'/%3E%3C/svg%3E\");\n}\n.pair{margin-bottom:4px}\n.rail{column-gap:4px}\n.pair,.rail{isolation:isolate}\n.panel.content{border-color:var(--edge);border-radius:15px;box-shadow:none}\n#ring .content{padding-top:9px}\n.rail .content{padding-left:8px}\n.content .plate{padding-bottom:7px}\nbutton:is(.equip,.type){position:relative;transition:color .12s,background-color .12s}\nbutton:is(.equip,.type):hover{transform:none;box-shadow:none}\nbutton:is(.equip,.type):not(.on):hover{background:#f9fbff}\nbutton:is(.equip,.type).on{z-index:1;color:#1251bf;border-color:var(--edge);background:#fff;box-shadow:none}\n.pair .equip.on{margin-bottom:calc(-1 * var(--join));padding-bottom:calc(12px + var(--join));border-radius:15px 15px 0 0;border-bottom-color:white}\n.types{grid-template-columns:minmax(0,1fr)}\n.types .type.on{width:calc(100% + var(--join));margin-right:calc(-1 * var(--join));padding-right:calc(2px + var(--join));border-radius:15px 0 0 15px;border-right-color:white}\n.equip.on::after,.type.on:not(:first-child)::before,.type.on:not(:last-child)::after{\n content:\"\";position:absolute;width:10px;height:10px;pointer-events:none;background:var(--corner) center/100% 100% no-repeat;\n}\n.equip.on::after{bottom:-1px;left:100%}\n.equip.on:last-child::after{left:auto;right:100%;transform:scaleX(-1)}\n.type.on::before{right:-1px;bottom:100%;transform:scaleX(-1)}\n.type.on::after{right:-1px;top:100%;transform:rotate(180deg)}\n.pair:has(.on:first-child)+.content{border-top-left-radius:0}\n.pair:has(.on:last-child)+.content{border-top-right-radius:0}\n.types:has(.on:first-child)+.content{border-top-left-radius:0}\n.types:has(.on:last-child)+.content{border-bottom-left-radius:0}\n.type.on .dot{right:calc(5px + var(--join))}\nbutton:is(.type,.equip):focus-visible{outline-offset:-4px}\n#summary{z-index:3}footer{z-index:4}\n\n/* Keep slot indices independent of centered skill labels. */\n.compare:not(.single) > .option:first-child,\n.compare.top > span:first-child {padding-left:16px;min-width:0}\n.compare:not(.single) > .option:first-child > strong {\n position:absolute;left:6px;width:14px;text-align:center;font-variant-numeric:tabular-nums;\n}\n.compare.single{grid-template-columns:14px 1fr 24px}\n\n/* Keep both skill columns at the same distance from the status badge. */\n.panel.content{container-type:inline-size}\n.compare:not(.single){\n --space:clamp(5px,calc(18cqi - 48px),18px);\n grid-template-columns:minmax(0,1fr) 42px minmax(0,1fr);\n column-gap:var(--space);\n}\n.compare:not(.single) > .option:first-child{justify-content:flex-end}\n.compare .to{display:flex;justify-content:flex-start}\n.compare:not(.single) .option:has(> .icon){\n display:grid;grid-template-columns:21px minmax(0,1fr) max-content;\n width:min(100%,120px);text-align:left;gap:5px\n}\n.compare .option em{font-variant-numeric:tabular-nums}\n@container (max-width:340px){\n .compare:not(.single){grid-template-columns:minmax(0,1fr) 34px minmax(0,1fr);font-size:12px}\n .compare:not(.single) .option:has(> .icon){grid-template-columns:18px minmax(0,1fr) max-content;width:min(100%,108px);gap:3px}\n .compare .option .icon{width:18px;height:18px}\n}\n@container (max-width:295px){\n .compare:not(.single){font-size:11px;column-gap:3px;grid-template-columns:minmax(0,1fr) 30px minmax(0,1fr)}\n .compare:not(.single) .option:has(> .icon){width:min(100%,97px);gap:2px}\n}\n\nbutton:is(.type,.equip):not(.on):not(:hover):not(:focus-visible){\n background:#f8f9fc;color:#64748b\n}\nbutton:is(.type,.equip):not(.on):not(:hover):not(:focus-visible) img{\n opacity:.62;filter:saturate(.62)\n}\nbutton.equip:not(.on):not(:hover):not(:focus-visible) small{color:#8a7161}\n\n/* Reserve the action bar and keep each column in the remaining viewport. */\nbody{display:grid;height:100vh;height:100dvh;min-height:490px;grid-template-rows:auto minmax(0,1fr) auto;padding-bottom:0}\nmain.wrap{margin:0 auto;display:grid;grid-template-rows:auto auto minmax(0,1fr);padding-bottom:18px;min-height:0}\nfooter{position:relative;inset:auto}\n.columns{min-height:0;grid-template-rows:minmax(0,1fr)}\n#skills{min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr)}\n#skills .panel{display:grid;grid-template-rows:auto auto auto auto minmax(0,1fr);min-height:0;overflow:hidden}\n#skillList,#ring,#card{\n min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:none;\n --above:0px;--below:0px;scroll-padding-block:34px;\n}\n:is(#skillList,#ring,#card)::-webkit-scrollbar{display:none}\n:is(#skillList,#ring,#card).moreAbove{--above:32px}\n:is(#skillList,#ring,#card).moreBelow{--below:32px}\n:is(#skillList,#ring,#card):is(.moreAbove,.moreBelow){\n mask-image:linear-gradient(to bottom,transparent,#000 var(--above),#000 calc(100% - var(--below)),transparent)\n}\n#skillList:focus-visible{outline:2px solid #9fbaf4;outline-offset:-2px}\n@media(max-height:805px){\n header .wrap{height:42px}.title{height:44px}.heading{min-height:42px}\n .bar{min-height:68px;padding-block:5px}.meterline{padding-block:7px}\n .seg button{height:34px}#actions{height:54px}main.wrap{padding-bottom:12px}\n}\n\n/* Fit the three panels between the summary and the shared footer. */\n#ring,#card{display:flex;flex-direction:column}\n#ring>.heading,#card>.heading,#ring>.pair{flex:none}\n#ring>.content{flex:1 0 auto;display:flex;flex-direction:column}\n.slots{flex:1;display:grid;grid-template-rows:repeat(8,minmax(30px,1fr));gap:5px;margin:5px 0}\n#ring .slots .compare{min-height:0;margin:0;padding-block:3px}\n.unused{display:flex;align-items:center;gap:14px;padding-left:6px;border-radius:10px;color:#a2afc0;background:#f8f9fc}\n.unused strong{font-size:12px;text-align:center;width:14px}\n#ring .foot{margin-top:6px;padding-top:9px}\n#card .rail{flex:2 0 0;min-height:min-content}\n#card .types{grid-template-rows:repeat(6,minmax(0,1fr))}\n#card .type{min-height:0;padding-block:2px}\n#card .rail .compare.top{flex:none}\n#card .rail .compare:not(.top){min-height:40px;margin-block:4px}\n#card .sets{flex:1 0 0;min-height:min-content;display:flex;flex-direction:column;padding-block:10px}\n#card .sets .row{flex:1;margin:0;min-height:29px}\n#card .sets .row+.row{border-top:1px solid #eef2f7}\n#card .sets img{height:clamp(26px,3.7vh,40px);max-width:36px}\n@media(max-height:850px){\n #card .rail .content,#ring .content{padding-block:8px}\n #card .rail .compare:not(.top){margin-block:2px;min-height:34px;padding-block:4px}\n #card .foot,#ring .foot{padding-top:5px}\n #card .sets{margin-top:8px;padding-block:6px}\n #card .sets img{height:24px}\n #card .type img{height:32px}\n #ring .slots{gap:2px}\n}\n@media(max-height:805px){\n #ring .equip{min-height:58px;padding-top:5px;padding-bottom:5px}\n #ring .equip.on{padding-bottom:calc(5px + var(--join))}\n #card .type{flex-direction:row;font-size:12px}\n #card .type img{height:29px;width:28px}\n #card .rail .compare:not(.top){min-height:30px}\n}\n\n#ring .slots .compare:not(.single) .option:has(> .icon){\n grid-template-columns:auto minmax(0,1fr);width:min(100%,103px)\n}\n#card .rank{\n display:inline-grid;place-items:center;flex:none;width:21px;height:21px;border-radius:7px;\n font:750 12px/1 system-ui,sans-serif;letter-spacing:0;\n box-shadow:inset 0 0 0 1px #18386b0c;\n}\n.rank-1{background:#e1e6ef;color:#435570}\n.rank-2{background:#d2ece7;color:#19675e}\n.rank-3{background:#d2e3fd;color:#2354a0}\n.rank-4{background:#e5def9;color:#624599}\n#card .single .rank{margin-left:auto}\n@container (max-width:340px){\n #card .rank{width:18px;height:18px;border-radius:6px;font-size:11px}\n}\n\n#card .rail{flex:0 0 clamp(253px,calc(66.667% - 100px),408px);min-height:0}\n#card .types{gap:5px}\n#card .type{flex-direction:row;gap:4px;font-size:13px}\n#card .type img{height:clamp(28px,3.8vh,39px);width:32px}\n#card .rail .content{padding-block:10px}\n#card .rail .plate{padding:0 1px 4px;gap:3px}\n#card .rail .plate h3{font-size:15px;white-space:nowrap}\n#card .arrow{margin:0 7px;color:#8193aa}\n#card .rail .compare:not(.top){min-height:0;margin-block:3px;padding-block:3px}\n#card .rail .foot{padding-top:7px}\n.passivePanel{flex:1 1 0;min-height:0;margin-top:12px;padding:12px 14px;display:flex;flex-direction:column}\n.passivePanel .plate{padding:0 0 8px}\n.passivePanel h3{font-size:15px}\n.equipmentScroll{min-height:0;overflow:auto;scrollbar-width:none;overscroll-behavior:contain;--above:0px;--below:0px}\n.equipmentScroll::-webkit-scrollbar{display:none}\n.equipmentScroll.moreAbove{--above:22px}\n.equipmentScroll.moreBelow{--below:22px}\n.equipmentScroll:is(.moreAbove,.moreBelow){mask-image:linear-gradient(transparent,#000 var(--above),#000 calc(100% - var(--below)),transparent)}\n.equipmentScroll p{padding:16px 4px;color:#62728c;font-size:13px}\n.goal,.gearRow span{display:flex;align-items:center;gap:6px}\n.goal{border-radius:10px;background:#edf4ff;padding:9px 12px;font-weight:700;margin-bottom:5px}\n.goal span{margin-left:auto;font-variant-numeric:tabular-nums}\n.goal small{font-size:12px;color:#28578d;border-left:1px solid #cedaea;padding-left:9px;margin-left:4px}\n.gearRow{display:grid;align-items:center;grid-template-columns:18% 1fr 8% 1fr;font-size:13px;min-height:clamp(40px,5.7vh,58px);padding-inline:6px;font-weight:600}\n.gearRow+.gearRow{border-top:1px solid #edf1f7}\n.gearRow b{color:#576881}\n.gearRow i{color:#788ba4;font-style:normal}\n.gearRow .icon,.goal .icon{width:21px;height:21px}\n@media(max-width:1250px){\n #card .rail .plate h3{font-size:13px}\n #card .rail .plate small{font-size:10px}\n #card .arrow{margin:0 3px}\n #card .type{font-size:11px;gap:1px}\n #card .type img{width:25px}\n .gearRow,.goal{font-size:12px}\n .plans button{font-size:11px}\n}\n@media(max-height:805px){\n #card .rail .content{padding-block:6px}\n #card .rail .compare:not(.top){margin-block:2px}\n #card .rail .foot{padding-top:4px}\n .passivePanel{margin-top:8px;padding:7px 10px}\n .passivePanel .plate{padding-bottom:5px}\n .goal{padding-block:5px}\n .gearRow{min-height:35px}\n}\n@media(max-width:1250px){.plans small{font-size:11px}}\n.passivePanel.dense{padding:8px 12px;container-type:size}\n.dense .plate{padding:0 0 5px}\n.dense .plate .chip{padding:3px 9px}\n.goalPair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:3px}\n.goalPair>span{display:flex;align-items:center;gap:5px;padding:5px 8px;border-radius:8px;background:#edf4ff;font-size:12px;font-weight:700}\n.goalPair b{margin-left:auto;white-space:nowrap}\n.goalPair img,.dense .gearRow img{height:18px;width:18px;border-radius:5px}\n.dense .equipmentScroll{flex:1;min-height:0}\n.dense .gearRow{min-height:clamp(28px,calc((100cqh - 61px) / 6 - .1px),44px);font-size:12px}\n.dense .equipmentScroll.moreAbove{--above:17px}\n.dense .equipmentScroll.moreBelow{--below:17px}\n@container (max-width:380px){\n .goalPair>span{font-size:11px;padding-inline:4px;gap:3px}\n .goalPair img{display:none}\n .dense .gearRow{font-size:11px;padding-inline:1px}\n}\n\n#skills .panel:has(.limits){grid-template-rows:auto auto auto auto auto minmax(0,1fr)}\n.limits,.why>div,.whyTitle,#reasonDialog .row{display:flex;align-items:center;gap:6px}\n.limits{font-size:12px;color:#50647c;justify-content:space-between;padding:5px 13px}\n.limits button{padding:5px 9px;color:#2158b3;background:#eff4ff;border-radius:7px}\n.why{padding:10px 12px;background:#fff8ec;border-radius:12px;margin:0 0 6px;font-size:13px;line-height:1.45;color:#25364c}\n.why .icon{width:21px;height:21px}\n.why strong{margin-left:auto;color:#935417}\n.why .math{font-weight:700;margin:7px 0 3px;color:#394e69}\n.why p,.equipmentScroll .why p{font-size:12px;color:#596273;padding:0;word-break:keep-all}\n.relax,#notice{background:#edf3ff;color:#2154ae;padding:9px;font-size:13px;width:100%;border-radius:10px}\n#mobileNav,#notice{display:none}\n#reasonDialog{border:0;color:#132842;border-radius:22px;padding:18px;width:min(420px,100%);max-width:100%}\n#reasonDialog::backdrop{background:#0a1f3d61;backdrop-filter:blur(3px)}\n#reasonDialog .row{justify-content:space-between;margin-bottom:12px}\n#reasonDialog h2{font-size:18px}\n#reasonDialog .row button{width:34px;height:34px;font-size:22px;color:#53647c;background:#f2f5f9}\n#reasonDialog form button{width:100%;padding:13px;background:#205de0;color:white;margin-top:9px}\n@media(max-width:1049px){\n body{min-width:0;min-height:510px}\n main.wrap{grid-template-rows:auto auto auto auto minmax(0,1fr);padding-bottom:9px}\n .wrap{width:min(96%,640px)}\n nav,.total p,.person small,.plans i,.plans small,.avatar,.title span img{display:none}\n header .wrap{height:40px}.logo{font-size:14px}.title{height:43px}.title h1{font-size:19px}\n .bar{display:grid;grid-template-columns:1fr auto;gap:5px;padding:9px 12px;min-height:60px;border-radius:14px}\n .person b,.total b,.total strong{font-size:15px}.person p,.total{font-size:11px}.total{min-width:0;padding-left:7px}\n .bar>.person:last-child,.plans{grid-column:1/-1;width:100%}\n .plans{gap:5px}.plans button{padding:6px 2px;justify-content:center;font-size:11px;word-break:keep-all}\n #mobileNav{display:flex;padding:3px;border-radius:12px;background:#e6edf9;margin-top:7px}\n #mobileNav button{flex:1;height:34px;color:#576883}\n #mobileNav [aria-pressed=true]{background:white;color:#1855b5}\n #notice:not([hidden]){display:block;background:#fff2dc;color:#8b4c0b;margin-top:6px;padding:8px 10px}\n .columns{grid-row:5;grid-template-columns:minmax(0,1fr)}\n #workspace[data-page=skills] :is(#ring,#card),#workspace[data-page=ring] :is(#skills,#card),#workspace[data-page=card] :is(#skills,#ring){display:none}\n .heading{min-height:39px}.heading h2{font-size:16px}.heading span{font-size:12px}\n .meterline{padding:7px 12px}.seg button{height:34px}\n .skill{padding:4px;grid-template-columns:minmax(0,1fr) 26px 27px 39%;font-size:12px;gap:2px}\n .skill.top{font-size:10px}.rowtxt{gap:4px}.rowtxt .icon{width:20px;height:20px}\n #actions{height:58px;gap:5px;padding:6px}\n #actions button,#actions .primary{min-width:0;flex:1;font-size:13px;padding:0}\n #actions .primary{flex:1.5}\n #card .rail{flex-basis:265px}\n #card .type{font-size:11px}.type img{max-width:30%}\n #card .rail .plate h3{font-size:12px;white-space:normal}\n #card .rail .plate small{white-space:nowrap}\n .passivePanel{flex:1 0 154px}\n #ring .slots{gap:3px}\n #reasonDialog{margin:auto auto 0;border-radius:22px 22px 0 0;padding-bottom:calc(17px + env(safe-area-inset-bottom))}\n #reasonDialog .why{padding:13px}#reasonDialog .why p{font-size:13px;line-height:1.6}\n #reasonDialog .relax{padding:13px}\n}\n@media(max-width:1049px){\n #card .why,#card .why+.relax{display:none}\n #card .passivePanel{min-height:0;flex:1 0 104px}\n .plans button{text-align:center;text-wrap:balance}\n}\n@media(max-width:380px){\n .plans button{font-size:10px;letter-spacing:-.055em}\n #card .rail .content{padding-inline:4px}\n #card .rail .compare:not(.top){padding-inline:2px}\n #card .rail .compare strong{left:0;width:10px;font-size:10px}\n #card .rail .compare>.option:first-child{padding-left:10px}\n #card .rail .compare:not(.single) .option:has(> .icon){grid-template-columns:15px minmax(0,1fr) 15px}\n #card .rail .option .icon,#card .rail .rank{width:15px;height:15px}\n #card .rail .compare:not(.top){font-size:10px}\n}\n@media(max-width:1049px){.equipmentScroll:has(.why):not(:has(.gearRow))::after{content:\"현재 조건에서 추가로 변경할 장비가 없어요.\";font-size:12px;color:#556982}}\n\n.order,#orderDialog a,#orderDialog button{color:#2258a9;background:#edf4ff;border-radius:8px;padding:6px 9px;font-weight:600;font-size:12px;text-decoration:none}\n#orderDialog{width:min(650px,95vw);max-height:80dvh;border:none;border-radius:18px;padding:20px;color:#192e4c;overflow:auto;scrollbar-width:none}\n#orderDialog::backdrop{background:#142a4959}\n#orderDialog .row,#orderDialog nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:5px}\n#orderDialog h2{font-size:17px}\n#orderDialog p{color:#576881;font-size:13px;line-height:1.6}\n#orderDialog nav{justify-content:flex-start;margin:12px 0}\n#orderBody article{display:grid;grid-template-columns:55px 1fr;border-top:1px solid #eaeef4;padding:12px 0;font-size:13px}\n#orderBody article div{display:flex;flex-wrap:wrap;gap:8px 14px}\n#orderBody small{color:#576881}\n:host{display:flex;flex-direction:column;font:14px/1.45 Pretendard,system-ui,sans-serif;color:#14263f;letter-spacing:-.04em;min-width:0}\n:host([hidden]){display:none}\n#workspace{flex:1;min-height:0;grid-row:auto}\n#summary,#actions,#mobileNav{flex:none}\n#actions{margin-top:8px;height:54px;border-top:1px solid #e0e7f3;background:white}\n.bar{min-height:0;padding:5px 12px;border-radius:12px;margin-top:4px}\n.score{color:white;padding:4px}\n.plans{display:flex;width:auto;flex:1}\n.plans button{flex:1;padding:4px 8px}\n.icon img{width:100%;height:100%;border-radius:inherit;object-fit:cover}\n.option .icon{width:21px;height:21px;display:inline-flex}\ndialog{margin:auto;width:min(500px,94vw);max-height:80dvh;border:0;border-radius:18px;padding:18px;color:#14263f}\ndialog::backdrop{background:#0a1f3d61}pre{white-space:pre-wrap;font:inherit}\n.whyText{color:#825219;background:#fff6e7;font-size:12px;padding:6px}\nbutton:disabled{opacity:.5;cursor:default}\n@media(max-width:1049px){.bar{display:flex;padding:3px;gap:3px}.plans{gap:3px}.plans button{line-height:1.35;font-size:11px;padding:4px;display:flex}.plans i,.plans small{display:none}.score{font-size:11px;max-width:75px}.heading h2{font-size:16px}}\n.goal .icon{margin-left:0}.goal b{margin-left:auto}\n.compare.single .option{justify-content:flex-start}\n#ring .slots .compare .option:has(>.icon){width:min(100%,111px)}\n#ring .slots .compare .option:not(:has(.icon)){text-align:left}\n#ring .slots .compare>.option:first-child{justify-content:flex-start}\n#ring .slots .compare>.option>strong{flex:0 0 14px;text-align:center}\n#ring .slots .compare:not(.single){grid-template-columns:minmax(0,1fr) 38px minmax(0,1fr);column-gap:clamp(5px,3cqi,16px)}\n#card .rail .compare:not(.top){min-height:30px}\n#card .rail .foot{margin-top:2px}\ndialog table{width:100%;font-size:12px;text-align:center}\n#ring .pair .equip.on,#card .type.on{transform:none}\n@media(max-height:870px),(max-width:1049px){\n #ring .slots{grid-template-rows:repeat(8,minmax(26px,1fr));gap:2px}\n #ring .pair .equip{min-height:57px;padding-block:4px}\n #ring .content{padding-block:6px}\n #ring .foot{margin-top:3px;padding-top:5px}\n #ring .heading,#skills .heading,#card .heading{min-height:40px}\n}\n@media(max-width:1049px){#card .rail{flex-basis:268px}#card .rail .compare:not(.top){padding-block:3px;margin-block:2px}#card .rank{width:17px;height:18px}#card .option .icon{width:17px;height:17px}}\n#ring .slots .compare>.option:first-child{justify-content:flex-end}\n#ring .slots .compare>.option>.option,#ring .slots .compare>.to>.option{width:min(100%,116px);justify-content:start}\n#ring .slots .compare:not(.single) .option:has(>.icon){grid-template-columns:21px minmax(0,1fr)}\n@media(max-width:1049px){\n #ring .slots .compare{padding:2px 4px;font-size:12px}\n #ring .slots .compare.single{grid-template-columns:14px 1fr 20px}\n #ring .slots .compare:not(.single){column-gap:5px;grid-template-columns:1fr 33px 1fr}\n #ring .slots .compare:not(.single) .option:has(>.icon){grid-template-columns:18px minmax(0,1fr);gap:3px}\n #ring .slots .compare .option .icon{width:18px;height:18px}\n #ring .slots{grid-template-rows:repeat(8,minmax(25px,1fr))}\n #ring .slots .compare:not(.single)>.option:first-child{padding-left:14px}\n #ring .slots .compare:not(.single)>.option:first-child>strong{left:2px}\n #ring .slots .compare .option{font-size:11px}\n #ring .plate{padding-block:4px}#ring .foot{font-size:12px}\n #card .rail .compare:not(.top){word-break:normal}\n #card .type img{object-fit:contain}\n #card .rail .compare .option>span:not(.icon){word-break:keep-all;overflow-wrap:anywhere}\n #card .rail .compare .option{min-width:0}\n}\n@media(max-width:380px){#card .rail .compare .option>span:not(.icon){word-break:normal}}\n@media(max-width:1049px){\n #actions{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.54fr) minmax(0,.8fr);padding:3px;gap:5px}\n #actions button{height:46px}\n}\n@media(max-width:1049px) and (max-height:460px){#actions button{height:40px}}\n@media(min-width:560px) and (max-width:1049px) and (max-height:480px){\n :host(#kjLoadout){display:grid;grid-template-columns:44% minmax(0,1fr);grid-template-rows:auto 50px minmax(0,1fr);column-gap:6px}\n #summary,#workspace{grid-column:1/-1}\n #summary{grid-row:1;display:flex;align-items:center}\n #summary .bar{flex:1;margin:0}\n #workspace{grid-row:3}\n #mobileNav,#actions{margin:0;align-self:center;height:46px;align-items:center}\n #mobileNav{grid-area:2/1}#actions{grid-area:2/2;background:none;border:none;padding:0}\n #skills,#skills .panel{display:flex;flex-direction:column}\n #skills .panel{flex:1}#skills .heading,#skills .meterline,#skills .meter{display:none}\n #skills .skill.top{height:23px;min-height:23px}\n #skillList{flex:1;min-height:0}\n}\n.plans .withReason{flex:1;min-width:0;display:flex;position:relative;background:white;border-radius:11px;color:#124eb4}\n.plans>button{min-width:0}\n.plans .withReason button.on{background:none;box-shadow:none;min-width:0}\n.plans .withReason button:hover{transform:none}\n.plans .withReason small{padding-right:110px;white-space:nowrap}\n.plans .withReason button.reasonLink{position:absolute;right:5px;bottom:3px;line-height:1.35;border:none;padding:3px 6px;background:#fff1d8;color:#8a4b09;font-size:11px;white-space:nowrap;border-radius:6px}\n@media(max-width:1049px){\n .plans .withReason{flex-direction:column;align-items:stretch;padding:2px}\n .plans .withReason button.reasonLink{position:static;flex:none;justify-content:center;padding:3px 1px;font-size:10px}\n}\ndialog{padding:0;border:0;border-radius:20px;overflow:hidden;width:min(496px,calc(100vw - 24px));height:min(600px,calc(100dvh - 36px));max-height:calc(100dvh - 36px);max-width:none;background:white;box-shadow:0 18px 65px #14274330}\ndialog[open]{display:flex;flex-direction:column}\ndialog>.heading,.dialogActions{display:flex;flex:none;align-items:center;gap:8px;padding:13px 18px;border-bottom:1px solid #e5ebf5;min-height:0}\ndialog .heading h2{margin:0;font-size:18px}\n.dialogActions{border-top:1px solid #e5ebf5;border-bottom:0}\n.dialogActions button{flex:1;min-height:39px;font-size:14px}\n.dialogActions button:first-child,.openPlan{background:#215dcf;color:white}\n.dialogBody{padding:15px 18px;min-height:0;flex:1;overflow:auto;scrollbar-width:none;overscroll-behavior:contain;word-break:keep-all;overflow-wrap:anywhere}\n.dialogBody::-webkit-scrollbar{display:none}\n.dialogBody.moreAbove{--a:15px}.dialogBody.moreBelow{--b:20px}\n.dialogBody{mask-image:linear-gradient(transparent,#000 var(--a,0px),#000 calc(100% - var(--b,0px)),transparent)}\n.report{display:grid;gap:10px;font-size:14px}\n.reportTitle,.problemName,.guideLine{display:flex;align-items:center;gap:7px}\n.reportTitle,.guideLine{justify-content:space-between}\n.problemName{font-size:16px}.problemName strong{margin-left:auto}\n.gap,.needed{font-size:12px;font-weight:700;background:#fff2dc;color:#83430b;padding:5px 9px;border-radius:8px}\n.problem,.reportGroup{border:1px solid #dce4f1;padding:14px;border-radius:14px}\n.formula{margin-top:12px;display:grid;grid-template-columns:repeat(4,1fr) 1.4fr;background:#f4f7fc;border-radius:10px;text-align:center;padding:9px 0}\n.formula small{display:block;font-size:12px;color:#546680}\n.estimate{border-left:1px solid #d8e1f0;color:#1959c5}\n.report h3{margin:15px 0 6px;font-size:14px}\n.report p,.constraints,.guideLine,.alternative div{font-size:13px;line-height:1.6;color:#475a72;margin:4px 0}\n.constraints{display:flex;gap:4px;flex-wrap:wrap}\n.constraints span{background:#f3f6fb;border-radius:6px;padding:3px 7px;font-size:12px}\n.alternative{background:#edf4ff;color:#184e9c;padding:12px;border-radius:10px}\n.openPlan{margin-top:7px;font-size:13px;padding:8px 11px}\n.reportGroup summary{cursor:pointer;font-weight:700}\n.guideLine,.guideCard{border-top:1px solid #eaf0f8;padding-top:8px;margin-top:8px}\n.guideLine b{flex:none}.guideLine span{text-align:right}\n@media(max-width:420px){.dialogBody,dialog>.heading,.dialogActions{padding:10px 12px}.problem,.reportGroup{padding:10px}.formula small{font-size:10px}.formula b{font-size:12px}}\n.dialogActions button{text-align:center}\n.plans.many .withReason small{display:none}\n.plans.many .withReason{flex-direction:column}\n.plans.many .withReason button.reasonLink{position:static;flex:none;align-self:center;padding:2px 4px}\n@media(max-width:1049px){.plans.many{overflow-x:auto;scrollbar-width:none}.plans.many>*{min-width:108px}}\n.bar .score{white-space:pre-line}\n.seg button span{display:inline-block;transform-origin:50% 100%;transition:transform .16s ease,font-weight .16s ease}\n.seg button:enabled:hover{box-shadow:none;transform:none}\n@media(hover:hover){.seg button:enabled:hover span{transform:scale(1.065);font-weight:850}}\n@media(prefers-reduced-motion:reduce){.seg button span{transition:none}}\n#ring .slots .unused{background:#fbfcfe;color:#c8d1de;font-weight:400}\n#ring .slots .unused strong{font-weight:500;color:inherit}\n#ring .slots .unused svg{width:12px;height:12px;stroke:currentColor;stroke-width:1.6;fill:none}\n#ring .slots .compare:not(.single)>.to{padding-left:clamp(3px,calc(22cqi - 58px),24px);min-width:0}\n#ring .slots .compare:not(.single)>.to>.option{min-width:0}\n\n.mobileStatus{color:#305981;text-align:center;font-size:12px;padding-block:4px;word-break:keep-all}\n#skillList .rate{display:block;color:#58708d;font-size:11px;line-height:1.3;font-weight:500}\n#skillList .skill:has(.rate) .level button{min-height:34px}\n#skillList .level .one{width:100%;display:flex;align-items:center;justify-content:center;gap:7px}\n@media(max-width:380px){#skillList .rate{font-size:10px}#skillList .skill:has(.rate){font-size:11px}}\n")
 const globalSkin=node('style','',`
 body #kjLoadout[hidden],body:has(#kjLoadout:not([hidden])) #arcanaMainLayout{display:none!important}
 #kjLoadout{grid-column:1/-1!important;width:100%;min-width:0;position:relative;background:#f4f6fb}
 body:has(#kjLoadout:not([hidden])) .arcana-page{background:#f4f6fb!important}
 `)
 globalSkin.textContent+=`
 @media(min-width:1050px){
   html:has(#kjLoadout[data-fits]:not([hidden])),body:has(#kjLoadout[data-fits]:not([hidden])){
     overflow-y:clip!important;overscroll-behavior-y:none;height:100dvh!important;min-height:0!important;box-sizing:border-box!important
   }
 }
 `
 const controlsCSS=`
 #arcanaClassPrompt:has(>.arcana-class-rail){width:min(100%,1020px)!important;text-align:center!important}
 #arcanaClassPrompt>.arcana-class-rail{display:block!important;background:#fff!important;border:1px solid #e4e9f2!important;border-radius:16px!important;margin:18px auto 0!important;padding:10px!important;width:100%!important;box-sizing:border-box!important}
 
 #arcanaCharacterSummary[data-sync] .sync-icon:not([hidden]){
   display:block!important;order:-1!important;flex:none!important;width:22px!important;height:22px!important;
   object-fit:contain!important;box-sizing:border-box!important;padding:0!important;border:none!important;border-radius:0!important;
   background:none!important;filter:drop-shadow(0 1px 2px #10223e50)
 }
 @media(max-width:480px){
   #arcanaCharacterSummary[data-sync] .sync-icon:not([hidden]){width:18px!important;height:18px!important}
 }
 .arcana-workspace-header:has(>.kj-search){
   display:grid!important;grid-template-columns:auto minmax(0,1fr)!important;align-items:center!important;
   row-gap:6px!important;column-gap:18px!important
 }
 .arcana-workspace-header:has(>.kj-search) h1{grid-area:1/1!important}
 .arcana-workspace-header>.kj-search{
   grid-area:1/2!important;justify-self:end!important;align-self:center!important;
   display:grid!important;grid-template-columns:158px minmax(0,1fr)!important;gap:9px!important;
   align-items:center!important;width:min(100%,515px)!important;height:48px!important;
   margin:0!important;padding:0!important;border:none!important;background:none!important;box-shadow:none!important
 }
 .kj-search #arcanaImportOpen,.kj-search #arcanaPublicSearch{
   box-sizing:border-box!important;height:40px!important;min-height:40px!important;width:100%!important;margin:0!important;
   border-radius:12px!important;font-size:14px!important;min-width:0!important
 }
 .kj-search #arcanaImportOpen{font-weight:700!important;padding:0 14px!important;background-color:#195ada!important;color:white!important}
 .kj-search #arcanaPublicSearch{
   display:flex!important;align-items:center!important;gap:0!important;overflow:hidden!important;padding:0!important;
   border:1px solid #d7e0ef!important;background:white!important
 }
 .kj-search #arcanaPublicSearch:focus-within{border-color:#839fda!important;box-shadow:0 0 0 2px #2969de16!important}
 .kj-search #arcanaPublicName{
   flex:1!important;min-width:0!important;height:100%!important;padding:0 12px!important;font-size:14px!important;
   border:0!important;box-shadow:none!important;outline:none!important;background:transparent!important
 }
 .kj-search #arcanaPublicSearch button{
   flex:none!important;min-width:58px!important;height:24px!important;min-height:0!important;border:0!important;
   border-left:1px solid #e2e8f2!important;color:#1956ac!important;font-weight:700!important;background:none!important;border-radius:0!important
 }
 .arcana-workspace-header:has(>.kj-search)>.arcana-class-rail{grid-column:1/-1!important;width:100%!important}
 .arcana-workspace-header:has(>.kj-search)>.arcana-class-rail:before{content:"직접 설정";font-size:13px;color:#63758c;font-weight:700;white-space:nowrap}
 .arcana-workspace-header:has(>.kj-search)>.arcana-class-rail{display:flex!important;align-items:center!important;gap:12px!important}
 .arcana-workspace-header:has(>.kj-search) #arcanaClassPicker{flex:1!important}
 body:has(#kjLoadout:not([hidden])) .arcana-workspace-header:has(>.kj-search)>.arcana-class-rail,
 body:has(#kjLoadout:not([hidden])) #arcanaMobileClassButton{display:none!important}
 .arcana-workspace-header:has(>.kj-search) #arcanaCharacterSummary[data-sync][aria-expanded=false]::before{content:"캐릭터 정보  ›"!important}
 .arcana-workspace-header:has(>.kj-search) #arcanaCharacterDetails #arcanaImportSource{flex:1!important}

 body:has(#kjLoadout:not([hidden])) .arcana-character-entry:has(#arcanaCharacterSummary[aria-expanded=true]){
   position:relative!important;overflow:visible!important;z-index:105!important
 }
 body:has(#kjLoadout:not([hidden])) #arcanaCharacterSummary[aria-expanded=true] + #arcanaCharacterDetails{
   position:absolute!important;inset:calc(100% + 5px) 0 auto!important;grid-area:auto!important;z-index:10!important;
   box-sizing:border-box!important;width:100%!important;height:auto!important;margin:0!important;
   max-height:var(--details-room,48dvh)!important;overflow:auto!important;scrollbar-width:none!important;overscroll-behavior:contain;
   background:white!important;border:1px solid #d9e3f2!important;border-radius:16px!important;box-shadow:0 12px 32px #142d5526!important;
   padding:13px!important;align-content:flex-start!important
 }
 #arcanaCharacterDetails::-webkit-scrollbar,#arcanaCharacterDetails .arcana-skill-basis-panel::-webkit-scrollbar{display:none}
 #arcanaCharacterDetails .arcana-skill-basis-panel{scrollbar-width:none!important}

 #arcanaClassPicker .arcana-class-choice,#arcanaMainLayout .kj-strip button{
   background:transparent!important;box-shadow:none!important;text-shadow:none!important;filter:none!important;transform:none!important;transition:color .18s ease!important
 }
 #arcanaClassPicker .arcana-class-choice{border:0!important}
 #arcanaClassPicker .arcana-class-choice::before,#arcanaClassPicker .arcana-class-choice::after,
 #arcanaMainLayout .kj-strip button::before,#arcanaMainLayout .kj-strip button::after{content:none!important}
 #arcanaClassPicker .arcana-class-choice-content{
   color:#53657e;gap:6px;font-size:clamp(13px,1.12vw,15px);font-weight:600;letter-spacing:-.035em;
   transform:none;transition:color .18s ease
 }
 #arcanaClassPicker .arcana-class-choice-content img{height:22px;width:22px;transition:filter .18s ease}
 #arcanaClassPicker [aria-pressed=true] .arcana-class-choice-content{color:#1657b5;font-weight:800}
 #arcanaClassPicker [aria-pressed=true] img{filter:drop-shadow(0 2px 3px #2760a333)}
 #arcanaClassPicker .arcana-class-choice-name::after{display:none}
 #arcanaClassPicker .arcana-class-choice-content{position:relative}
 #arcanaClassPicker .arcana-class-choice-content::after{
   position:absolute;content:"";bottom:-6px;left:50%;width:24px;height:3px;
   background:#2866ce;border-radius:3px;transform:translateX(-50%) scaleX(0);transition:transform .18s ease
 }
 #arcanaClassPicker [aria-pressed=true] .arcana-class-choice-content::after{transform:translateX(-50%) scaleX(1)}
 #arcanaClassPicker .arcana-class-choice-name,#arcanaMainLayout .kj-strip button span{
   display:inline-block;transform-origin:50% 100%;transition:transform .16s ease,font-weight .16s ease
 }
 @media(hover:hover){
   #arcanaClassPicker button:enabled:hover .arcana-class-choice-name,#arcanaMainLayout .kj-strip button:enabled:hover span{
    transform:scale(1.065);color:#164f9d;font-weight:800
   }
 }
 @media(prefers-reduced-motion:reduce){
   #arcanaClassPicker .arcana-class-choice-name,#arcanaMainLayout .kj-strip button span{transition:none}
 }
`
 document.head.prepend(node("style","","@layer arcanaControls{"+controlsCSS+"}"))
 globalSkin.textContent+=controlsCSS
 document.head.append(globalSkin)
 const inlinePlans=node('div','kj-inline-plans'),dock=inlinePlans.attachShadow({mode:'open'})
 const brief=document.querySelector('.kj-analysis-brief')||node('div')
 brief.append(inlinePlans)
 globalSkin.textContent+=`
 .kj-inline-plans{display:none}
 @media(min-width:1050px){
 html body .arcana-workspace-header .arcana-character-entry:has(#arcanaImportSource:not([hidden])):has(#arcanaCharacterSummary[data-sync]) .kj-analysis-brief[data-plans]{
 max-width:calc(100% - 535px)!important;width:650px;margin-left:16px;pointer-events:auto}
 .kj-analysis-brief[data-plans]>:not(.kj-inline-plans){display:none}
 .kj-analysis-brief[data-plans]>.kj-inline-plans{display:block}
 }
 `
 const box=(cls,...children)=>{const el=node('div',cls);el.append(...children);return el}
 const btn=(text,fn,cls='',on=false)=>{const b=button(text,fn,on);b.className=cls+(on?' on':'');return b}
 const part=(name,cls='')=>{const x=box(cls);x.id=name;return x}
 const workspace=part('workspace','columns'),nav=part('mobileNav'),summary=part('summary'),actions=part('actions')
 const left=part('skills'),middle=part('ring'),right=part('card'),dialogBox=node('dialog')
 workspace.append(left,middle,right);view.append(skin,summary,nav,workspace,actions,dialogBox)
 let failure='',page='skills',ri=0,ci=0,who=null,model=null,raf,offset=[0,0]
 const feedback=A.panelLock.showMessage
 A.panelLock.showMessage=function(key,text,...args){
   const ret=feedback.call(this,key,text,...args)
   if(key==='recommendArcanaCards'&&enabled()){
     failure=result()||text==='분석을 시작할 준비가 되었어요.'?'':text||''
     refreshView()
   }
   return ret
 }
 const enabled=()=>!!S.importedCharacter?.equipped
 // Keep the selected cards, exports and route selector on the same complete plan.
 const renderPlans=A.ui.renderRecommendationResult
 A.ui.renderRecommendationResult=function(plan,...args){
   if(plan?.routes?.length){
     const complete=plan.routes.filter(({meta})=>meta?.rows?.length&&meta.rows.every(row=>row.achieved))
     if(complete.length&&complete.length<plan.routes.length){
       plan={...plan,...complete[0],routes:complete,selectedRoute:0}
     }
   }
   return renderPlans.call(this,plan,...args)
 }
 const result=()=>S.recommendationGenerated?S.recommendationMeta:null
 
 function detail(title,body){
   const area=scroller(box('dialogBody',body))
   dialogBox.setAttribute('aria-label',title)
   dialogBox.replaceChildren(box('heading',node('h2','',title),btn('닫기',()=>dialogBox.close(),'chip')),area)
   if(body.classList.contains('report'))dialogBox.append(box('dialogActions',btn('가이드 복사',()=>C.copyGuideText(),'chip'),btn('이미지 저장',()=>C.saveGuideImage(),'chip')))
   area.addEventListener('toggle',()=>fade(area),true)
   requestAnimationFrame(()=>fade(area))
   dialogBox.showModal()
 }
 function switchPage(k){
   page=workspace.dataset.page=k
   ;[...nav.children].forEach((n,i)=>n.setAttribute('aria-pressed',String(['skills','ring','card'][i]===k)))
   requestAnimationFrame(measure)
 }
 for(const [key,label] of [['skills','스킬'],['ring','반지'],['card','아르카나']])nav.append(btn(label,()=>switchPage(key)))
 const fade=el=>{
   el.classList.toggle('moreAbove',el.scrollTop>1)
   el.classList.toggle('moreBelow',el.scrollTop+el.clientHeight<el.scrollHeight-1)
 }
 function scroller(el){
   el.tabIndex=0;el.onscroll=()=>fade(el);return el
 }
 function measure(){
   if(host.hidden)return
   const top=host.getBoundingClientRect().top+window.scrollY
   let end=window.innerHeight
   for(const e of document.querySelectorAll('[data-home-bgm],body footer,body nav,.kinojo-bgm-navigation,#kinojoBgmNavigation,[class*="bottom-nav"],[id*="BottomNav"],[class*="bgm-player"]')){
     if(layout.contains(e))continue
     const r=e.getBoundingClientRect()
     if(r.height&&r.top>top&&r.bottom>=end-3&&(e.hasAttribute('data-home-bgm')||getComputedStyle(e).position==='fixed'))end=Math.min(end,r.top)
   }
   const height=Math.max(innerWidth>=560&&innerHeight<=480?135:275,Math.round(end-Math.max(0,top)-4))
   const room=Math.max(94,Math.floor(end-id('CharacterSummary').parentElement.getBoundingClientRect().bottom-16))
   id('CharacterDetails').style.setProperty('--details-room',room+'px')
   const fits=desktop.matches&&top+height<=end+1
   if(fits&&window.scrollY)window.scrollTo({top:0,behavior:'instant'})
   host.toggleAttribute('data-fits',fits)
   if(host.style.height!==height+'px')host.style.height=height+'px'
   for(const el of view.querySelectorAll('#skillList,#ring,#card,.equipmentScroll'))fade(el)
 }
 const desktop=matchMedia('(min-width:1050px)')
 desktop.addEventListener('change',refreshView)
 const trigger=id('CharacterSummary'),details=id('CharacterDetails')
 const searchBox=id('PublicSearch').closest('.arcana-import-controls')
 const toolbar=document.querySelector('.arcana-workspace-header')
 const searchHome=document.createComment('Character lookup position')
 searchBox.before(searchHome)
 const wideScreen=matchMedia('(min-width:1001px), (min-width:761px) and (pointer:fine)')
 const manualRail=toolbar.querySelector('.arcana-class-rail'),manualPrompt=id('ClassPrompt')
 const originalPrompt=manualPrompt.textContent
 function placeManual(){
   if(wideScreen.matches&&!manualPrompt.hidden){
     manualPrompt.replaceChildren('캐릭터를 조회하거나 클래스를 선택해 직접 설정하세요.',manualRail)
   }else if(manualRail.parentElement===manualPrompt){
     toolbar.append(manualRail)
     manualPrompt.textContent=originalPrompt
   }
 }
 new MutationObserver(placeManual).observe(manualPrompt,{attributes:true,attributeFilter:['hidden']})
 function placeSearch(){
   placeManual()
   searchBox.classList.toggle('kj-search',wideScreen.matches)
   if(wideScreen.matches)toolbar.querySelector('h1').after(searchBox)
   else searchHome.after(searchBox)
 }
 wideScreen.addEventListener('change',placeSearch)
 placeSearch()
 function inactiveSlot(number){
   const line=box('unused',node('strong','',number))
   line.setAttribute('aria-label',number+'번 비활성 슬롯')
   line.title='사용할 수 없는 슬롯'
   const lock=document.createElementNS('http://www.w3.org/2000/svg','svg')
   lock.setAttribute('viewBox','0 0 16 16')
   lock.setAttribute('aria-hidden','true')
   lock.innerHTML='<rect x="3" y="7" width="10" height="7" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/>'
   line.append(lock)
   return line
 }
 function closeOutside(event){
   if(!enabled()||trigger.getAttribute('aria-expanded')!=='true'||document.querySelector('dialog[open]'))return
   if(!event.composedPath().some(el=>el===trigger||el===details))trigger.setAttribute('aria-expanded','false')
 }
 document.addEventListener('pointerdown',closeOutside)
 document.addEventListener('focusin',closeOutside)
 const ro=new ResizeObserver(measure)
 for(const el of [id('CharacterSummary').parentElement,workspace,layout.parentElement.querySelector('header')])if(el)ro.observe(el)
 window.addEventListener('resize',measure)
 function refreshView(){cancelAnimationFrame(raf);raf=requestAnimationFrame(paint)}
 function icon(skill){
   const w=T.createIcon(skill);w.classList.add('icon');return w
 }
 const oldIcons=T.refreshIcons
 T.refreshIcons=function(...args){oldIcons.apply(this,args);view.querySelectorAll('[data-icon-skill]').forEach(T.fillIcon)}
 const heading=(name,info)=>box('heading',node('h2','',name),info)
 const chip=t=>node('span','chip',t)
 const metaRow=name=>result()?.rows.find(x=>x.skill===name)
 function decorateLabels(parent){
   for(const b of parent.children)if(!b.firstElementChild)b.replaceChildren(node('span','',b.textContent))
 }
 function availableLevel(skill,active,ps){
   if(!S.importedCharacter.rows.some(r=>r.name===skill&&r.category==='Passive'&&r.valid))return 0
   const base=basis(skill,true)
   // Only advertise a level supported by a simultaneous fit. Keep the
   // previous targets intact, even when growth or ring slots are scarce.
   let lo=base,hi=36,best=0
   while(lo<=hi){
     const at=Math.floor((lo+hi)/2),fit=budget(active,{...ps,[skill]:at},skill)
     if(!fit)return best
     if(fit.ok&&fit.level===at){best=at;lo=at+1}
     else hi=Math.min(at-1,fit.level)
   }
   return best
 }
 let cacheKey='',cache=new Map()
 function skillView(){
   const active=S.targetSkillLevels||{},ps=selected(),count=x=>Object.keys(x).length
   const {total,used,shared}=budget(active,ps,false),m=result()
   const info=box('meterline',btn('목표 스킬 '+(count(active)+count(ps))+'개',()=>detail('기본 투자 스킬',id('SkillBasis').querySelector('.arcana-skill-basis-panel').cloneNode(true)),'basis'),node('span','subtle',m?'분석 결과':'목표 설정'))
   const bar=node('i');bar.style.width=Math.min(100,(used+shared)*100/Math.max(1,total))+'%'
   const seg=box('seg')
   for(const p of [false,true])seg.append(btn((p?'패시브':'액티브')+' · '+count(p?ps:active),()=>{if(pass!==p){pass=p;T.render();skillView()}},'',pass===p))
   decorateLabels(seg)
   const list=scroller(part('skillList'));list.setAttribute('aria-label',pass?'패시브 스킬':'액티브 스킬')
   const kind=Number(pass);list.addEventListener('scroll',()=>offset[kind]=list.scrollTop)
   const lines=[...(pass?passList:document.getElementById('arcanaTargetSkillList')).querySelectorAll('.kj-line')]
   const policy=pass&&G.pvePolicy(),rates=new Map()
   const queue=[]
   if(policy){
     const next=JSON.stringify([S.currentClassKey,active,ps,A.kinoCaps,S.importedCharacter.equipped,S.importedCharacter.rows.map(r=>[r.name,r.basis,r.equipment,r.valid])])
     if(cacheKey!==next){cacheKey=next;cache=new Map()}
     for(const l of lines)rates.set(l,policy.passive(l.querySelector('button').dataset.skill))
     lines.sort((a,b)=>(rates.get(b)?.count||0)-(rates.get(a)?.count||0))
   }
   for(const [index,line] of lines.entries()){
     const opts=[...line.querySelectorAll('button[data-skill]')];if(!opts.length)continue
     const name=opts[0].dataset.skill,now=S.importedCharacter.rows.find(x=>x.name===name)?.official
     const expected=metaRow(name)?.finalLevel
     const values=box('level')
     const rate=rates.get(line),primary=index<2
     const rank=rate&&rate.count?index+1:0
     const label=box('rowtxt',icon(name),node('span','',name))
     if(rate){
       const pct=+(rate.count*100/rate.total).toFixed(1)+'%'
       label.lastChild.append(node('small','rate',(rank?rank+'순위 · ':'')+pct))
       label.title='PvE 장비 채용률 '+rate.count+' / '+rate.total+'부위 · '+A.pveSample.date
     }
     if(rate&&(!primary||ps[name]&&![32,36].includes(ps[name]))){
       let n=ps[name]
       const b=btn('',()=>{if(m)A.app.resetRecommendation();choose(name,n)},'one',!!n)
       const draw=()=>{
         b.disabled=!n
         b.setAttribute('aria-label',name+(n?' '+n+'레벨':' 선택 불가'))
         b.replaceChildren(n||'—',node('small','',ps[name]?'선택됨':n?'달성 가능':'조합 확인'))
         b.title=n?'현재 목표와 함께 달성 가능한 예상 레벨':'기준 레벨과 기존 목표의 달성 여부를 확인해 주세요.'
       }
       values.append(b)
       if(n)draw()
       else{
         b.disabled=true;b.textContent='계산 중'
         queue.push(()=>{
           if(!cache.has(name))cache.set(name,availableLevel(name,active,ps))
           n=cache.get(name);draw()
         })
       }
     }else for(const orig of opts){
       const n=+orig.dataset.level,b=btn(n,()=>{if(m)A.app.resetRecommendation();choose(name,n)},'',(pass?ps:active)[name]===n)
       b.disabled=orig.disabled;b.setAttribute('aria-label',orig.getAttribute('aria-label'))
       if(!rate)b.append(node('small','',orig.querySelector('small')?.textContent||'—'));values.append(b)
     }
     list.append(box('skill',label,node('span','muted',now??'—'),node('span',expected>now?'inc':'',expected??'—'),values))
   }
   left.replaceChildren(heading('스킬 선택',node('span','', '사용 '+(used+shared)+'/'+total+'점 · 남은 '+(total-used-shared)+'점')),box('panel',info,box('meter',bar),seg,box('skill top',node('span','',policy?'스킬명 · 장비 채용률':'스킬명'),'현재',node('span','','예상'),node('span','',policy?'목표 레벨':'목표 레벨 (채택률)')),list))
   list.scrollTop=offset[kind];fade(list)
   function advance(){
     if(!list.isConnected||!queue.length)return
     queue.shift()()
     if(queue.length)setTimeout(advance,0)
   }
   if(queue.length)setTimeout(advance,0)
 }
 function option(str,ring){
   const el=box('option'),match=String(str||'').match(/^(.+?)\s*\+(\d+)$/)
   if(!match){el.textContent=str||'—';return el}
   el.append(icon(match[1]),node('span','',match[1]))
   if(!ring)el.append(node('em','rank rank-'+match[2],match[2]))
   return el
 }
 const fmt=x=>x?.skill?x.skill+' +'+x.level:'—'
 function rowsFor(ring,index){
   const m=result(),key=ring?keys[index]:S.arcanaTypes[index],eq=equipped()
   if(!ring){
     if(m)return m.cardRows.filter(x=>x.part===key)
     return Array.from({length:4},(_,i)=>({from:fmt(eq.cards[key]?.[i])}))
   }
   const item=A.slotItems?.[key]||eq.ringItems?.[key],slots=item?.options?.slice()||eq.rings[key].map(fmt)
   if(m&&G.ringPlan(item,slots.length).capacity>slots.length)slots.push('확장 슬롯')
   const edits=m?.edits.filter(x=>x.part==='반지 '+(index+1))||[]
   return slots.map((from,j)=>{
     const change=edits.find(x=>x.from.startsWith((j+1)+'번 · '))
     return {from,to:change?.to||from,status:change?'변경':'유지'}
   })
 }
 const refItem=k=>C.recommendedItem(k,C.rankedSet())
 const changes=rows=>rows.filter(x=>x.status==='변경'||x.status==='자유 선택'&&x.from!=='—').length
 function comparisons(isRing,index){
   const m=result(),rows=rowsFor(isRing,index),type=S.arcanaTypes[index],title=node('h3','',isRing?'반지 '+(index+1):currentName(type))
   const before=isRing?equipped().ringItems?.[keys[index]]?.capacity:0
   if(!isRing&&m&&refItem(type).changed)title.append(node('span','arrow','›'),node('b','blue',refItem(type).name))
   const caption=isRing?'각인 '+(before&&before<rows.length?before+' → ':'')+rows.length+'칸':'성장 포인트 '+rows.reduce((n,x)=>n+Math.max(0,Number((m?x.to:x.from)?.match(/\+(\d+)$/)?.[1]||0)-1),0)+' / 5'
   const content=box('panel content',box('plate',title,node('small','',caption)))
   if(m)content.append(box('compare top',node('span','','현재 옵션'),node('span'),node('span','','추천 옵션')))
   const area=isRing?box('slots'):content
   for(const [j,r] of rows.entries()){
     const num=node('strong','',j+1),old=option(r.from,isRing)
     if(!m){area.append(box('compare single',num,old,node('span')));continue}
     const change=r.status==='변경'||r.status==='자유 선택'&&r.from!=='—'
     area.append(box('compare'+(change?' diff':''),box('option',num,old),box('tag',change?'변경':r.status==='확인 필요'?'확인':'유지'),box('to',option(r.status==='자유 선택'?'자유 선택':r.to,isRing))))
   }
   if(isRing){
     for(let i=rows.length;i<8;i++)area.append(inactiveSlot(i+1))
     content.append(area)
   }
   const n=changes(rows)
   content.append(box('foot',node('b','',!m?'장착 중':!isRing&&refItem(type).changed?'세트 변경':n?isRing?'각인 변경':'새로 제작':'현재 구성 유지'),node('span',n?'blue':'',m?n+'개 변경':'보유 옵션 '+rows.filter(x=>x.from!=='—').length+' / '+rows.length)))
   return content
 }
 function ringView(){
   const pair=box('pair'),m=result()
   for(const [i,k] of keys.entries()){
     const item=equipped().ringItems?.[k],b=btn('',()=>{if(ri!==i){ri=i;ringView()}},'equip',ri===i),n=changes(rowsFor(true,i))
     art(b,item);const desc=box('',node('b','','반지 '+(i+1)))
     if(n)desc.append(node('span','flag',n+'곳 변경'))
     desc.append(node('small','',item?.name||'장비 정보 없음'));b.append(desc);pair.append(b)
   }
   middle.replaceChildren(heading('반지 스킬 옵션',m?.expansion?btn('영혼각인 필수 ›',()=>detail('분석 가이드',guidePanel()),'chip'):chip(!m?'현재 장비':m.changes.rings?m.changes.rings+'곳 변경':'모두 유지')),pair,comparisons(true,ri))
   if(m?.expansion&&rowsFor(true,ri).some(x=>x.from==='확장 슬롯'))middle.querySelector('.foot b').textContent='확장 후 기준'
   fade(middle)
 }
 function passiveBox(){
   const m=result(),edits=m?.edits.filter(e=>Object.values(G.gearNames).includes(e.part))||[]
   const items=scroller(box('equipmentScroll'))
   if(!m)items.append(node('p','','분석 후 패시브 목표에 필요한 장비 변경을 확인할 수 있어요.'))
   else{
     for(const r of m.rows.filter(x=>S.passiveSkills.includes(x.skill))){
       const goal=box('goal',icon(r.skill),r.skill,node('b','blue',S.importedCharacter.rows.find(x=>x.name===r.skill)?.official+' → '+r.finalLevel),node('small','',r.achieved?'목표 달성':r.shortage+'레벨 부족'))
       items.append(goal)
       if(!r.achieved)items.append(node('div','whyText',[r.reason,r.tip].filter(Boolean).join(' · ')))
     }
     for(const e of edits)items.append(box('gearRow',node('b','',e.part),node('span','',e.from),node('i','','→'),node('span','blue',e.to)))
     if(!edits.length)items.append(node('p','','장비 옵션을 그대로 유지해요.'))
   }
   const panel=box('panel passivePanel',box('plate',node('h3','','패시브 장비 옵션'),chip(edits.length+'곳 변경')),items)
   requestAnimationFrame(()=>fade(items));return panel
 }
 function cardView(){
   const tabs=box('types'),m=result();let count=0
   for(const [i,t] of S.arcanaTypes.entries()){
     const b=btn('',()=>{if(ci!==i){ci=i;cardView()}},'type',i===ci)
     O.showItem(b,t,currentName(t));b.querySelector('span').textContent=t
     if(m&&(refItem(t).changed||changes(rowsFor(false,i)))){count++;b.append(node('i','dot'))}
     tabs.append(b)
   }
   const rail=box('rail',tabs,comparisons(false,ci))
   if(right.firstChild){right.children[1].replaceWith(rail)}
   else right.append(heading('보유 아르카나',chip(m?count+'개 변경':'6개 보유')),rail,passiveBox())
   fade(right)
 }
 function paint(){
   decorateLabels(strip)
   host.hidden=!enabled()
   if(host.hidden)layout.style.removeProperty('display');else layout.style.setProperty('display','none','important')
   brief.removeAttribute('data-plans');dock.replaceChildren();if(host.hidden){failure='';who=null;return}
   const m=result(),r=S.recommendationResult
   if(who!==S.importedCharacter){who=S.importedCharacter;ri=ci=0;offset=[0,0];switchPage('skills')}
   if(m&&model!==m){
     ri=Math.max(0,keys.findIndex((_,i)=>changes(rowsFor(true,i))))
     ci=Math.max(0,S.arcanaTypes.findIndex((t,i)=>changes(rowsFor(false,i))||refItem(t).changed))
   }
   model=m;summary.replaceChildren()
   if(!m&&!brief.offsetWidth){
     const status=trigger.dataset.sync==='changed'?'최신 정보를 적용한 뒤 분석해 주세요.':trigger.dataset.sync==='failed'?'확인에 실패했어요. 다시 조회해 주세요.':failure
     if(status)summary.append(node('div','mobileStatus',status))
   }
   if(m){
     const plans=box('plans'+(r.routes.length>2?' many':''))
     for(const [i,route] of r.routes.entries()){
       const data=route.meta
       const label=[data.changes.rings?'반지 '+data.changes.rings+'곳':'반지 유지','아르카나 '+new Set(C.guideChanges(data).map(x=>x.part)).size+'개','장비 '+data.changes.gear+'곳'].join(' · ')
       const active=i===(r.selectedRoute||0),miss=data.rows.some(x=>!x.achieved)
       const pick=btn('',()=>selectPlan(i),'',active)
       pick.append(node('i','',i+1),box('',node('b','',label),node('small','',data.summary)))
       if(active&&miss){
         const why=btn('목표 미달 · 사유 보기 ›',()=>detail('분석 가이드',guidePanel()),'reasonLink')
         plans.append(box('withReason',pick,why))
       }else plans.append(pick)
     }
     summary.append(box('bar',btn('목표 달성 예상\n'+m.summary,()=>detail('레벨 분석',C.createRecommendationContentForLevels?C.createRecommendationContentForLevels():levels()),'score'),plans))
     if(desktop.matches){
       brief.dataset.plans=''
       if(inlinePlans.offsetWidth){
         dock.append(skin.cloneNode(true),node('style','',':host{display:block}.bar{background:none;padding:0;margin:0;box-shadow:none;gap:6px}.plans button{font-size:12px;line-height:1.35;padding:5px;gap:4px}.plans small{font-size:11px}.plans i{min-width:22px}.score{font-size:13px;max-width:108px;word-break:keep-all}'),summary.firstChild)
       }
     }
   }
   skillView();ringView();right.replaceChildren();cardView()
   nav.children[1].textContent='반지'+(m?.expansion?' · 확장':m?.changes.rings?' · 변경':'')
   nav.children[2].textContent='아르카나'+(m?' · '+right.querySelectorAll('.dot').length:'')
   const save=btn(m?'가이드 복사':'저장',()=>m?C.copyGuideText():id('SaveAll').click())
   const analyze=btn(m?'목표 수정':run.textContent,()=>{if(m){A.app.resetRecommendation();switchPage('skills');refreshView()}else run.click()},'primary')
   analyze.disabled=!m&&run.disabled
   const last=btn(m?'상세 보기':'초기화',()=>m?detail('분석 가이드',guidePanel()):(targets({},{}),T.render(),A.app.resetRecommendation(),A.app.updateCharacterSaveButtonState()),'plain')
   actions.replaceChildren(save,analyze,last)
   measure()
 }
 function levels(){
   const el=box('')
   for(const r of result().rows)el.append(box('foot',r.skill,node('b','blue',r.finalLevel+' / '+r.targetLevel)))
   return el
 }
 function selectPlan(index){
   id('RecommendArea').querySelector('[data-route="'+index+'"]')?.click()
   refreshView()
 }
 function guidePanel(){
   const m=result(),r=S.recommendationResult,miss=m.rows.filter(x=>!x.achieved)
   const root=box('report')
   root.append(box('reportTitle',node('b','',(r.selectedRoute||0)+1+'안 · '+m.summary),node('span',miss.length?'gap':'chip',miss.length?'목표 미달 '+miss.length+'개':'모두 달성')))
   if(m.expansion)root.append(node('div','needed',m.expansion))
   if(m.advice?.some(s=>s.includes('탐색 한도')))root.append(node('p','limit','탐색 범위 안에서 찾은 결과예요. 다른 조합이 있을 수 있어요.'))
   function fold(title,rows){
     if(!rows.length)return
     const group=node('details','reportGroup')
     group.append(node('summary','',title),...rows)
     root.append(group)
   }
   for(const row of miss){
     const {skill,finalLevel,targetLevel,reason='',tip=''}=row
     const item=box('problem',box('problemName',icon(skill),node('b','',skill),node('strong','gap',(targetLevel-finalLevel)+'레벨 부족')))
     const stats=[['기본',row.current],['데바니온',row.bonus],['장비',row.equipment],['아르카나',row.cardTotal]]
     const math=box('formula')
     for(const [label,value] of stats)math.append(box('',node('small','',label),node('b','',value??'—')))
     math.append(box('estimate',node('small','','예상 / 목표'),node('b','',finalLevel+' / '+targetLevel)))
     item.append(math,node('h3','','부족한 이유'))
     const limits=reason.split(' · ').filter(Boolean).map(x=>x.replace('성장 5/5','성장 포인트 5점 모두 사용').replace('4칸 사용','옵션 4칸 모두 사용').replace('+4 상한','스킬 레벨 +4 한도'))
     if(tip.includes('패시브와 액티브 16레벨을 우선'))item.append(node('p','','패시브 목표와 액티브 16레벨을 먼저 맞춰 '+skill+'에 필요한 추가 '+(targetLevel-finalLevel)+'레벨을 확보하지 못했어요.'))
     if(limits.length)item.append(box('constraints',...limits.map(x=>node('span','',x))))
     else if(!tip.includes('패시브와 액티브'))item.append(node('p','','이 조합의 예상 레벨은 '+finalLevel+'입니다. 아래 변경안을 확인해 주세요.'))
     const options=r.routes.map(({meta},i)=>({i,meta,level:meta.rows.find(x=>x.skill===skill)?.finalLevel})).filter(x=>x.level>finalLevel).sort((a,b)=>b.level-a.level)
     const alt=options[0]
     const tips=tip.split(' / ').filter(t=>t&&(!alt||!row.upgrade?.includes(t))&&!t.includes('패시브와 액티브 16레벨을 우선'))
     item.append(node('h3','','해결 방법'))
     if(alt){
       const gains=alt.meta.edits.filter(e=>e.part.startsWith('반지 ')&&e.to.includes(skill))
       const advice=box('alternative',node('b','',(alt.i+1)+'안으로 변경하면 '+skill+' '+alt.level+'레벨 예상'))
       for(const e of gains)advice.append(node('div','',e.part+' · '+e.from+' → '+e.to))
       const lost=alt.meta.rows.filter(x=>!x.achieved&&m.rows.some(y=>y.skill===x.skill&&y.achieved))
       if(lost.length)advice.append(node('div','','대신 '+lost.map(x=>x.skill+' '+x.finalLevel+'/'+x.targetLevel).join(', ')+' 목표는 미달해요.'))
       advice.append(btn((alt.i+1)+'안 보기 · '+alt.meta.summary+' ›',()=>{dialogBox.close();selectPlan(alt.i)},'openPlan'))
       item.append(advice)
     }
     for(const t of tips)item.append(node('p','suggest',t))
     if(!alt&&!tips.length)item.append(node('p','suggest','현재 조합을 유지하려면 목표를 16레벨로 낮추거나 다른 목표를 조정한 뒤 다시 분석해 주세요.'))
     root.append(item)
   }
   const line=(name,text)=>box('guideLine',node('b','',name),node('span','',text))
   const edits=m.edits.filter(e=>!S.arcanaTypes.includes(e.part))
   fold('반지·장비 변경 '+edits.length+'곳',edits.map(e=>line(e.part,e.from+' → '+e.to)))
   const cards=C.guideChanges(m),types=[...new Set(cards.map(x=>x.part))]
   fold('아르카나 변경 '+types.length+'개',types.map(k=>{
     const rec=refItem(k)
     const block=box('guideCard',node('b','',rec.changed?currentName(k)+' → '+rec.name:currentName(k)))
     for(const x of cards.filter(x=>x.part===k&&x.status!=='유지'))block.append(line(C.guideStatus(x),x.from+' → '+(x.to==='—'?'자유 선택':x.to)))
     return block
   }))
   const met=m.rows.filter(x=>x.achieved)
   fold('달성한 스킬 '+met.length+'개',met.map(x=>line(x.skill,'예상 '+x.finalLevel+' / 목표 '+x.targetLevel)))
   return root
 }
 scroller(middle);scroller(right)
 const show=A.tabs.showPanel,scroll=A.app.showDesktopResult
 A.tabs.showPanel=function(k,...args){if(enabled()&&k==='arcanaAnalysisTab')return;return show.call(this,k,...args)}
 A.app.showDesktopResult=function(...args){if(!enabled())return scroll.apply(this,args)}
 for(const [obj,key] of [[A.app,'updateRecommendationButtonState'],[C,'renderRecommendationArea'],[T,'render'],[A.characterImport,'clear']]){
   const fn=obj[key];obj[key]=function(...args){const ret=fn.apply(this,args);refreshView();return ret}
 }
 new MutationObserver(refreshView).observe(run,{childList:true,attributes:true,attributeFilter:['disabled','aria-disabled']})
 refreshView()

 }
})
