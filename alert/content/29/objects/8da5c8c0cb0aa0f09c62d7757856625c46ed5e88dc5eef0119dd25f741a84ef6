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
   const text=id('CharacterSummary').dataset.sync==='checking'&&msg==='분석을 시작할 준비가 되었어요.'?'장비 정보 확인 중':msg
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
       b.disabled=lock||(!on&&((profile&&!row?.valid)||(pass&&Object.values(p).includes(v))||(!pass&&!budget(pass?a:{...a,[skill]:v},pass?{...p,[skill]:v}:p,true))))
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
   if(bar.dataset.sync==='ready')hint.textContent=A.classService.getName(S.currentClassKey)+' · 반지 '+keys.map(k=>A.kinoCaps[k]+'칸').join(' + ')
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
   for(const row of meta.rows||[])if(row.shortage&&row.targetLevel>=32){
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
})
