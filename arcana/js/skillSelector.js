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
 // KR top 100 per class, refreshed on 2026-12-26. One anonymous
 // passive tuple per verified PvE loadout. Worn rates use the Dec 23 snapshot.
 // Exclude unmatched identities, inactive profiles, incomplete equipment,
 // PvP titles, Abyss gear, PvP base stats and weapons without PvE amplification.
 const passiveUsage={
  gladiator:{names:["생존 자세","피의 흡수","공격 준비","파괴 충동","생존 의지","보호의 갑옷","약점 파악","충격 적중","노련한 반격","살기 파열"],wornN:91,worn:{"살기 파열":897,"노련한 반격":910,"충격 적중":829,"공격 준비":627,"약점 파악":166,"생존 자세":3,"피의 흡수":3,"파괴 충동":1,"보호의 갑옷":1},rows:[
    [15,15,27,17,14,9,18,27,36,33],
    [16,15,26,7,16,10,18,33,36,26],
    [16,13,21,16,15,7,15,27,36,33],
    [15,15,27,17,9,5,18,27,36,33],
    [16,16,28,12,14,14,16,27,36,33],
    [15,15,28,13,14,10,17,25,36,33],
    [16,16,29,11,15,11,18,19,36,33],
    [16,15,27,16,7,12,18,27,36,33],
    [18,15,26,15,11,4,16,29,36,31],
    [16,15,27,16,14,3,18,27,36,33],
    [17,15,27,15,5,5,18,27,36,33],
    [14,15,28,17,15,12,18,26,36,33],
    [16,14,27,16,15,12,16,29,36,31],
    [17,12,27,3,13,2,18,27,36,33],
    [14,17,29,4,15,10,18,24,36,33],
    [15,15,27,17,11,4,18,27,36,33],
    [17,15,28,14,15,11,16,27,36,32],
    [16,13,27,16,12,7,15,27,36,33],
    [15,14,28,17,14,7,18,27,36,33],
    [16,17,25,13,11,6,15,28,36,32],
    [17,15,23,14,15,5,15,27,36,33],
    [14,16,23,16,15,9,15,27,36,33],
    [14,15,24,15,17,5,15,23,36,33],
    [16,15,29,16,14,10,18,29,36,30],
    [15,15,27,13,16,11,15,30,36,29],
    [17,15,28,14,15,4,18,27,36,33],
    [16,16,30,11,14,2,15,25,36,30],
    [15,16,24,13,16,14,15,27,36,33],
    [15,17,24,14,16,11,16,30,36,28],
    [14,16,28,15,14,7,16,28,36,30],
    [16,15,22,16,14,13,15,22,36,31],
    [15,17,21,8,14,7,17,29,36,30],
    [16,16,30,14,6,4,16,23,36,33],
    [17,14,27,12,7,11,15,26,36,33],
    [17,15,22,15,14,14,15,28,36,32],
    [25,15,24,9,24,10,18,30,27,25],
    [16,16,29,14,14,12,15,29,36,30],
    [15,16,28,14,16,1,15,28,36,32],
    [15,15,27,8,10,4,18,27,36,33],
    [16,16,24,15,14,12,18,30,36,30],
    [14,15,27,17,9,5,18,27,36,33],
    [15,16,30,15,14,7,15,27,36,32],
    [16,16,27,10,15,10,15,27,36,33],
    [18,15,28,13,8,1,16,25,36,32],
    [12,10,22,16,9,2,16,26,36,33],
    [15,17,22,15,14,7,15,28,36,31],
    [17,15,23,15,13,13,15,28,36,32],
    [16,16,25,12,14,9,19,27,36,33],
    [15,17,25,15,12,13,19,31,35,28],
    [14,15,28,16,16,14,16,29,36,30],
    [15,14,26,17,15,10,17,27,36,33],
    [15,14,27,16,16,13,18,27,36,33],
    [17,15,26,16,14,7,18,30,36,30],
    [16,14,26,16,15,10,17,27,36,33],
    [16,15,25,14,16,8,17,28,36,31],
    [17,15,22,15,14,3,15,27,36,33],
    [15,17,27,9,14,1,18,27,36,33],
    [14,12,26,8,12,2,16,22,36,32],
    [14,15,25,15,9,14,19,21,36,32],
    [15,16,22,1,16,14,18,28,36,32],
    [14,16,29,13,16,6,18,23,36,33],
    [15,15,24,10,14,5,19,29,36,31],
    [16,15,22,14,16,5,15,25,36,33],
    [16,16,27,15,10,10,18,26,36,33],
    [15,16,26,14,15,12,18,28,36,32],
    [17,14,25,15,15,7,17,26,36,33],
    [16,16,27,14,15,6,16,30,36,30],
    [15,14,32,15,14,14,15,24,36,30],
    [16,16,25,13,11,5,15,26,36,30],
    [16,15,28,14,13,8,19,24,36,32],
    [16,15,26,10,16,1,15,28,36,31],
    [15,14,27,14,16,14,21,30,36,30],
    [15,14,23,17,15,14,18,27,36,31],
    [16,16,26,15,14,14,17,23,36,33],
    [16,16,23,14,15,14,18,29,36,31],
    [15,17,29,11,14,10,15,24,36,33],
    [16,16,23,15,10,5,18,25,36,31],
    [16,14,24,14,16,5,15,28,36,31],
    [16,16,27,14,12,7,15,27,36,33],
    [17,15,29,14,15,14,19,25,36,33],
    [16,15,26,14,16,7,17,29,36,30],
    [16,15,26,16,14,7,16,29,36,31],
    [16,16,21,14,15,14,15,30,36,30],
    [17,14,23,6,15,2,16,26,36,33],
    [17,15,24,15,14,14,15,25,36,33]
  ]},
  templar:{names:["체력 강화","단죄의 가호","수호의 인장","모욕의 포효","격앙","비호의 방패","철벽 방어","충격 적중","생존 의지","고통 차단"],wornN:90,worn:{"모욕의 포효":897,"충격 적중":838,"격앙":900,"철벽 방어":19,"단죄의 가호":11,"체력 강화":9,"비호의 방패":1},rows:[
    [14,15,15,30,36,12,17,31,15,15],
    [15,17,14,33,36,4,16,30,15,16],
    [15,14,9,33,36,5,15,30,16,16],
    [15,15,14,33,36,15,18,30,14,15],
    [15,15,14,33,36,10,15,29,16,16],
    [15,15,13,33,36,5,14,29,15,17],
    [18,15,13,24,36,7,19,24,15,15],
    [15,14,15,28,36,3,17,30,15,9],
    [15,15,14,33,36,8,17,30,15,15],
    [14,15,15,33,36,9,16,30,16,15],
    [15,14,13,33,36,4,16,30,15,14],
    [15,15,14,30,36,4,16,31,14,15],
    [15,15,14,31,36,13,17,30,8,15],
    [14,15,15,30,36,11,17,31,15,15],
    [14,15,15,31,36,3,17,32,14,15],
    [15,14,15,29,36,15,16,34,16,14],
    [14,15,12,33,36,10,16,30,16,14],
    [15,15,14,30,36,5,17,32,5,16],
    [15,14,15,33,36,4,17,29,15,15],
    [14,15,15,30,36,14,17,31,15,15],
    [15,15,14,33,36,7,19,29,15,15],
    [15,15,14,33,36,8,15,30,6,17],
    [15,15,11,33,36,10,15,30,16,9],
    [15,15,13,33,36,14,17,29,15,15],
    [15,11,11,33,36,5,15,29,14,13],
    [14,15,15,33,36,10,16,30,15,16],
    [15,15,14,33,36,10,16,30,15,14],
    [15,15,13,33,36,11,17,30,15,15],
    [15,17,14,32,36,10,18,28,15,14],
    [14,15,15,33,36,7,16,30,7,14],
    [15,15,6,31,36,11,17,32,7,15],
    [15,15,14,31,36,14,17,30,15,15],
    [15,15,14,32,36,4,16,30,16,15],
    [15,15,11,30,36,6,16,32,11,15],
    [15,14,12,32,36,8,19,31,16,14],
    [16,15,13,32,36,14,14,31,16,16],
    [14,15,15,33,36,4,17,30,15,15],
    [14,16,12,29,36,16,16,31,14,15],
    [15,15,14,33,36,10,16,30,15,16],
    [15,16,14,33,36,8,19,30,15,14],
    [15,14,10,32,36,3,14,30,16,15],
    [15,15,14,30,36,8,16,31,15,16],
    [15,15,12,31,36,12,16,29,14,16],
    [14,15,11,33,36,2,17,30,12,14],
    [14,15,14,30,36,6,16,30,14,15],
    [14,15,15,31,36,7,14,32,17,15],
    [15,15,13,33,36,3,15,30,17,15],
    [15,14,9,32,36,14,11,31,16,14],
    [15,15,5,32,36,8,17,28,15,15],
    [15,8,8,33,36,7,16,28,15,16],
    [17,14,6,30,36,12,17,29,16,15],
    [15,15,14,33,36,11,16,30,15,16],
    [15,14,15,33,36,9,14,30,17,15],
    [15,15,14,30,36,14,16,30,16,15],
    [15,15,14,33,36,8,17,29,15,15],
    [14,15,9,30,36,5,17,31,15,15],
    [14,15,6,33,36,11,15,30,8,14],
    [15,11,11,33,36,5,16,29,15,14],
    [15,15,14,30,36,17,14,31,15,15],
    [14,15,9,30,36,5,16,30,16,15],
    [15,15,14,33,36,7,15,30,17,15],
    [15,15,13,32,36,12,17,28,15,15],
    [14,15,12,33,36,12,15,30,12,16],
    [16,15,14,31,36,15,17,32,15,14],
    [17,14,15,30,36,11,16,30,16,15],
    [15,16,7,31,36,9,17,31,15,14],
    [15,18,14,33,36,12,16,30,7,16],
    [14,16,8,32,36,11,16,29,16,14],
    [14,14,3,33,36,5,16,28,14,16],
    [14,15,15,30,36,11,17,30,17,14],
    [14,15,15,31,36,17,15,30,14,15],
    [15,14,15,31,36,11,17,31,15,15],
    [15,15,14,33,36,15,17,30,15,14],
    [15,16,14,28,36,14,17,29,15,15],
    [14,15,15,31,34,12,18,21,15,15],
    [14,15,14,28,36,3,16,32,14,16],
    [15,15,10,33,36,6,16,30,15,12],
    [14,15,15,33,36,8,15,28,17,14],
    [15,15,14,30,36,10,15,26,16,14],
    [15,15,5,32,36,6,16,29,14,15],
    [15,15,9,30,36,14,16,30,15,14],
    [15,20,14,29,36,9,16,29,14,16],
    [15,15,14,33,36,5,16,28,16,10],
    [15,15,14,30,36,15,15,30,14,17],
    [15,15,13,33,36,1,17,29,15,15]
  ]},
  assassin:{names:["육감 극대화","독 바르기","강습 자세","기습 자세","회생의 계약","빈틈 노리기","배후 강타","충격 적중","방어 균열","각오"],wornN:93,worn:{"배후 강타":929,"충격 적중":636,"빈틈 노리기":877,"강습 자세":929,"기습 자세":71,"각오":98,"방어 균열":1,"육감 극대화":3},rows:[
    [15,8,34,17,14,29,36,23,14,18],
    [15,8,34,17,15,29,36,24,5,18],
    [15,8,34,17,14,29,36,24,13,18],
    [15,8,34,20,12,26,36,24,15,14],
    [15,15,33,17,6,29,36,25,9,15],
    [15,15,34,20,14,29,36,24,14,15],
    [15,12,33,15,17,30,36,24,15,16],
    [17,9,34,15,15,29,36,24,15,14],
    [15,6,34,17,8,29,36,23,14,18],
    [16,13,34,16,15,29,36,21,13,18],
    [15,8,34,20,12,29,36,24,14,15],
    [15,15,34,11,14,29,36,24,13,12],
    [14,15,33,16,10,29,36,25,9,15],
    [15,15,34,18,14,29,36,23,14,16],
    [15,15,34,17,13,29,36,24,7,18],
    [15,8,34,20,15,28,36,23,14,15],
    [16,14,34,18,9,29,36,24,14,15],
    [15,2,34,16,16,29,36,21,8,16],
    [17,1,31,15,18,29,36,24,8,18],
    [15,12,34,18,15,29,36,25,6,15],
    [12,13,34,18,14,29,36,24,14,17],
    [15,9,34,17,15,29,36,22,14,15],
    [15,7,34,18,15,29,36,23,14,17],
    [15,14,34,17,13,28,36,23,9,17],
    [16,13,34,17,13,29,36,24,14,15],
    [15,9,34,16,14,27,36,23,15,17],
    [15,15,34,14,14,28,36,24,15,14],
    [14,9,34,20,15,29,36,23,14,15],
    [10,13,34,16,15,24,36,23,15,14],
    [16,8,34,14,16,29,36,23,16,15],
    [16,16,32,17,12,25,36,27,14,16],
    [16,8,29,14,14,26,36,29,11,15],
    [14,15,34,20,15,29,36,23,15,14],
    [16,14,33,19,15,29,36,22,14,15],
    [15,5,34,17,15,29,36,23,8,18],
    [16,15,33,16,14,30,36,19,14,18],
    [17,15,34,14,15,29,36,25,5,18],
    [15,12,34,17,15,29,36,23,12,16],
    [14,13,34,16,15,27,36,22,10,18],
    [14,10,34,16,16,29,36,22,15,17],
    [16,7,34,12,14,28,36,22,14,16],
    [16,5,34,15,10,29,36,23,14,18],
    [16,7,34,17,14,29,36,19,14,16],
    [15,14,34,18,16,29,36,21,15,14],
    [17,9,28,15,15,31,36,25,14,17],
    [16,15,28,16,14,24,36,30,14,15],
    [16,13,34,16,15,25,36,25,10,7],
    [15,10,34,18,15,27,36,25,14,16],
    [15,16,34,19,9,29,36,24,14,15],
    [15,16,31,14,16,28,36,26,14,18],
    [14,15,32,16,16,27,35,19,13,15],
    [15,9,34,18,15,29,36,23,13,17],
    [14,15,34,16,16,26,36,23,12,18],
    [14,16,34,16,9,27,36,22,5,18],
    [15,15,34,17,14,28,36,21,12,16],
    [16,8,34,19,15,29,36,20,14,15],
    [10,16,33,18,14,27,36,25,14,15],
    [15,14,34,18,17,29,36,23,14,15],
    [12,11,34,17,16,29,36,23,14,15],
    [15,7,34,17,14,29,36,24,14,17],
    [17,9,34,15,15,26,36,22,15,14],
    [15,12,34,17,15,29,36,23,14,16],
    [19,15,34,16,14,29,36,23,12,15],
    [16,9,34,19,15,28,36,21,14,15],
    [14,9,34,17,15,29,36,20,10,18],
    [14,12,34,17,15,28,36,19,9,18],
    [11,15,34,17,15,28,36,24,14,18],
    [16,14,34,19,15,29,36,22,14,14],
    [15,14,34,6,14,29,36,23,15,11],
    [15,11,34,17,14,27,36,20,11,16],
    [7,11,34,13,16,29,36,20,13,18],
    [15,14,34,16,16,24,36,21,14,15],
    [16,13,30,17,16,28,36,25,15,15],
    [14,6,34,20,14,28,36,24,15,14],
    [16,14,34,18,15,24,36,24,14,15],
    [11,10,28,16,16,29,36,18,14,15],
    [15,12,34,17,14,28,36,23,14,17],
    [15,14,34,17,15,29,36,22,9,15],
    [11,15,33,16,13,29,36,22,14,18],
    [16,1,34,18,15,29,36,23,4,16],
    [16,14,31,16,15,27,36,22,14,15],
    [15,16,32,16,11,27,36,18,14,16],
    [16,7,34,16,15,29,36,25,14,15],
    [15,10,34,15,14,27,36,20,14,16]
  ]},
  ranger:{names:["경계의 눈","바람의 활력","사냥꾼의 결의","속박의 눈","회생의 계약","집중 포화","집중의 눈","저항의 결의","근접 사격","사냥꾼의 혼"],wornN:89,worn:{"집중의 눈":890,"사냥꾼의 결의":886,"사냥꾼의 혼":286,"집중 포화":53,"근접 사격":11,"속박의 눈":24,"바람의 활력":15,"경계의 눈":12},rows:[
    [14,15,34,17,14,16,36,12,17,19],
    [16,16,33,14,15,16,36,9,18,19],
    [17,15,34,15,14,15,36,14,15,20],
    [14,16,34,15,16,15,36,10,15,20],
    [15,15,30,17,7,15,36,13,15,20],
    [16,13,34,14,7,16,36,10,15,19],
    [13,15,34,17,15,15,36,14,16,21],
    [11,15,34,16,16,16,36,14,15,22],
    [15,16,34,15,16,16,36,13,15,22],
    [14,16,34,16,15,16,36,15,14,19],
    [14,16,34,16,15,15,36,9,15,25],
    [16,13,34,16,15,15,36,14,15,22],
    [14,16,34,16,15,15,36,13,16,19],
    [16,15,34,15,8,16,36,8,15,18],
    [15,15,34,16,16,16,36,14,16,17],
    [16,14,34,16,15,17,36,14,15,18],
    [19,15,34,16,8,16,36,5,15,16],
    [9,12,33,16,16,14,36,14,14,24],
    [19,16,34,14,15,15,36,5,17,16],
    [16,14,34,14,16,14,36,15,15,20],
    [15,16,34,16,14,16,36,10,14,21],
    [12,17,32,16,11,16,36,11,14,16],
    [15,15,32,14,17,17,36,14,15,16],
    [12,17,33,15,16,16,36,14,16,19],
    [15,19,33,16,14,16,36,16,12,16],
    [16,13,34,14,14,14,36,15,15,21],
    [14,16,34,16,15,13,36,14,13,18],
    [16,14,34,16,15,15,36,14,15,21],
    [15,13,34,16,15,15,36,9,16,20],
    [15,15,34,17,14,15,36,11,15,20],
    [14,7,33,15,16,16,36,9,14,21],
    [15,17,34,14,15,15,36,15,16,20],
    [16,7,31,15,16,18,36,15,14,24],
    [14,16,33,16,15,16,36,15,14,19],
    [14,17,33,15,12,16,36,11,15,21],
    [15,16,34,14,14,15,36,15,14,19],
    [16,15,34,16,15,16,36,13,14,19],
    [16,16,34,15,14,14,36,16,16,15],
    [16,14,34,16,12,15,36,7,17,22],
    [16,16,31,14,14,16,36,11,14,19],
    [15,14,34,17,15,17,36,11,15,18],
    [14,15,34,16,16,17,36,14,15,23],
    [15,15,34,17,5,19,36,8,15,20],
    [16,15,34,17,13,15,33,11,13,17],
    [17,18,34,14,15,15,36,12,17,14],
    [16,14,34,18,15,16,36,14,17,16],
    [15,15,31,17,14,16,36,14,15,17],
    [14,15,34,17,15,16,36,13,14,19],
    [15,15,33,16,14,17,36,14,16,20],
    [15,14,34,17,16,17,36,15,16,15],
    [14,16,34,15,16,15,36,13,16,16],
    [14,16,34,15,16,16,36,8,7,18],
    [16,15,33,16,14,18,36,11,14,17],
    [13,16,34,16,12,14,36,8,10,17],
    [14,15,34,17,15,16,36,14,15,22],
    [16,14,34,5,16,10,36,16,4,17],
    [15,15,34,17,14,15,36,11,15,24],
    [15,14,31,17,16,16,36,15,14,20],
    [13,16,34,17,14,16,36,11,16,17],
    [15,16,35,11,14,11,35,15,13,21],
    [15,14,32,16,15,18,36,16,7,16],
    [15,15,33,20,12,14,36,16,15,23],
    [16,17,33,15,13,16,36,14,14,14],
    [15,14,33,17,16,18,36,11,15,18],
    [12,15,34,16,7,15,36,5,16,24],
    [14,18,34,15,12,18,36,3,15,18],
    [15,14,31,15,16,15,36,10,13,17],
    [17,15,32,15,14,17,36,8,15,20],
    [16,15,32,16,14,16,36,14,16,18],
    [15,16,32,16,11,16,36,9,17,19],
    [10,16,34,16,15,15,36,14,15,21],
    [16,16,34,16,14,12,36,14,8,24],
    [15,15,34,17,14,16,36,16,14,18],
    [15,16,34,16,14,15,36,13,15,24],
    [16,15,31,16,14,17,36,14,15,18],
    [14,15,34,16,15,17,36,10,14,20],
    [10,12,34,14,14,15,36,12,7,22],
    [14,17,33,13,15,12,36,12,12,16],
    [16,12,31,15,15,15,36,14,13,17],
    [16,15,34,14,16,16,36,14,15,26],
    [17,15,34,15,14,17,36,6,14,18],
    [16,10,33,16,8,18,36,14,16,20],
    [14,16,34,17,15,15,36,15,15,17],
    [15,16,34,15,8,17,36,4,14,20],
    [15,16,34,16,14,15,36,5,17,18],
    [16,15,33,16,14,14,36,16,14,21],
    [16,15,34,14,17,15,36,14,17,20],
    [13,14,34,9,11,9,36,10,12,8],
    [17,16,34,10,13,16,36,2,13,14],
    [14,16,34,15,16,17,36,14,15,18],
    [15,15,34,15,17,14,36,15,12,17],
    [15,15,33,17,14,16,36,14,15,21],
    [15,14,34,14,16,13,36,13,15,18],
    [12,15,34,15,17,18,36,7,11,17]
  ]},
  sorcerer:{names:["불의 표식","냉기 소환","냉기의 로브","저항의 은혜","회생의 계약","대지의 로브","불꽃의 로브","정기 흡수","강화의 은혜","생기 증발"],wornN:85,worn:{"냉기의 로브":160,"불꽃의 로브":850,"생기 증발":93,"불의 표식":219,"강화의 은혜":118,"대지의 로브":57,"냉기 소환":45,"저항의 은혜":2,"정기 흡수":3,"회생의 계약":9},rows:[
    [20,14,17,7,14,17,36,15,17,17],
    [15,16,27,14,16,16,36,15,14,16],
    [18,17,20,6,13,15,36,15,14,15],
    [16,16,21,11,11,15,36,5,16,16],
    [20,17,17,8,14,15,36,14,18,16],
    [16,16,26,14,15,14,36,17,15,14],
    [15,17,21,9,15,16,36,8,16,14],
    [20,16,20,8,15,16,36,15,17,14],
    [18,15,19,8,13,15,36,11,15,17],
    [16,16,21,13,13,18,36,15,16,14],
    [21,17,18,11,15,15,36,12,12,17],
    [15,20,17,7,14,16,36,10,14,18],
    [21,16,16,8,15,15,36,14,20,16],
    [16,17,21,9,14,16,36,3,14,18],
    [20,16,20,14,15,20,36,16,18,15],
    [16,16,20,12,13,14,36,6,18,18],
    [22,17,15,8,11,15,36,11,18,22],
    [21,18,17,9,14,16,36,14,16,15],
    [17,17,20,14,14,17,36,14,18,17],
    [24,15,19,5,11,14,36,12,17,16],
    [20,15,23,8,11,15,36,6,19,14],
    [17,14,19,18,15,14,36,15,15,19],
    [11,11,21,1,13,14,36,11,12,13],
    [22,18,18,7,14,14,33,12,19,18],
    [16,18,25,14,15,15,36,16,17,14],
    [23,14,17,10,12,17,36,12,21,16],
    [19,16,17,12,10,15,36,8,18,20],
    [21,18,16,6,14,16,36,8,16,16],
    [21,15,22,13,14,14,36,13,16,16],
    [18,14,17,11,15,16,36,16,17,16],
    [19,17,18,14,15,15,36,9,16,15],
    [20,16,16,10,14,13,36,15,12,12],
    [19,17,14,9,11,15,36,7,19,16],
    [17,12,16,8,11,14,36,17,11,11],
    [13,13,21,14,17,17,36,18,11,11],
    [18,16,21,8,16,16,36,16,15,14],
    [21,15,14,13,12,15,36,7,14,19],
    [22,16,17,15,14,15,36,15,10,17],
    [12,12,24,10,17,15,36,15,17,16],
    [21,15,17,4,17,15,36,9,16,18],
    [17,18,25,5,11,15,36,14,16,23],
    [21,15,17,14,14,16,36,14,15,16],
    [20,16,24,11,15,16,36,7,15,17],
    [13,16,16,3,15,19,36,6,12,17],
    [19,16,20,12,12,14,36,13,15,16],
    [24,17,15,8,15,16,36,6,20,14],
    [19,12,18,16,14,16,35,17,13,17],
    [19,14,20,16,16,18,35,12,15,14],
    [20,16,18,12,14,20,36,15,14,16],
    [16,15,21,7,16,17,35,15,17,14],
    [16,16,20,15,5,17,35,15,17,15],
    [16,8,12,13,12,17,36,11,13,16],
    [19,15,15,11,18,18,36,15,15,27],
    [19,10,24,14,16,16,36,16,15,15],
    [19,16,19,14,16,15,36,11,15,17],
    [19,17,17,7,2,14,35,15,20,19],
    [22,16,17,14,16,15,36,15,17,15],
    [15,14,16,13,17,15,35,9,11,16],
    [18,17,20,10,13,16,35,14,17,15],
    [17,5,18,13,15,16,36,14,16,16],
    [20,15,20,7,12,17,36,15,16,16],
    [28,19,15,8,14,13,36,14,22,15],
    [20,12,16,14,17,17,36,14,18,21],
    [16,14,16,13,15,16,36,16,12,11],
    [19,17,17,5,16,17,36,8,18,17],
    [20,16,16,11,14,15,36,9,17,17],
    [19,19,16,5,15,17,36,9,17,16],
    [21,20,17,8,15,14,36,7,16,15],
    [16,14,15,7,17,14,36,14,14,17],
    [18,17,17,14,17,14,36,17,17,16],
    [16,18,18,14,18,16,36,16,15,15],
    [18,15,16,9,16,14,36,14,23,24],
    [24,16,17,9,12,18,36,8,16,16],
    [17,19,17,10,12,16,36,8,16,18],
    [15,13,19,13,16,13,36,7,15,16],
    [12,16,20,16,16,17,36,7,15,12],
    [17,14,16,10,15,15,36,8,18,16],
    [18,14,19,12,15,14,36,17,16,16],
    [19,18,20,14,15,15,36,8,16,18],
    [17,17,19,15,14,17,36,11,15,16],
    [19,14,20,16,15,17,36,13,17,14],
    [18,16,18,14,18,17,36,15,17,14],
    [19,16,16,8,16,15,35,15,19,17],
    [17,17,18,14,17,13,36,12,22,15]
  ]},
  elementalist:{names:["정령 타격","정령 강림","정령 회생","정령 교감","원소 결집","정령 보호","침식","정신 집중","연속 역류","회생의 계약"],wornN:89,worn:{"원소 결집":814,"정령 강림":686,"정령 타격":885,"정신 집중":716,"정령 회생":185,"침식":18,"정령 보호":2,"연속 역류":1},rows:[
    [36,25,15,8,32,15,15,21,17,14],
    [33,27,18,14,36,15,17,26,15,14],
    [36,27,18,14,33,15,17,28,15,8],
    [36,24,18,14,31,17,15,26,14,15],
    [36,27,18,8,33,16,14,28,15,12],
    [33,26,18,8,36,14,15,27,16,16],
    [36,26,15,11,33,15,20,28,15,9],
    [33,24,18,11,36,16,16,30,15,14],
    [36,27,18,14,33,14,15,26,15,17],
    [34,27,18,14,35,8,16,27,15,5],
    [33,22,15,14,36,15,17,30,14,15],
    [36,27,18,13,33,15,16,26,16,2],
    [33,27,18,14,36,14,14,27,8,15],
    [33,27,17,14,36,16,16,25,11,7],
    [33,24,18,10,36,15,17,29,15,8],
    [34,29,18,4,31,17,14,29,15,5],
    [36,27,17,11,33,15,16,28,15,7],
    [36,28,18,14,30,15,15,26,17,12],
    [36,27,18,14,32,14,17,28,15,11],
    [36,30,18,11,30,15,17,27,15,13],
    [36,24,18,8,31,14,15,30,17,15],
    [33,27,18,10,36,16,16,29,14,15],
    [36,26,18,14,28,15,17,31,15,14],
    [35,27,18,11,32,16,15,25,10,15],
    [36,27,18,8,33,15,13,28,12,7],
    [36,23,18,8,33,17,15,28,15,5],
    [34,24,16,14,35,16,16,25,15,14],
    [36,25,19,7,30,15,16,32,16,13],
    [36,27,18,13,32,15,17,28,15,14],
    [33,27,17,7,36,16,16,25,14,15],
    [32,26,15,14,36,14,17,26,15,15],
    [36,26,18,14,32,16,15,28,14,16],
    [36,30,15,11,28,15,17,24,15,12],
    [36,27,18,11,30,16,16,29,15,14],
    [36,26,18,14,31,15,17,21,8,11],
    [36,30,16,7,30,14,16,25,16,12],
    [31,32,18,11,30,14,15,32,16,9],
    [36,30,17,14,29,15,18,20,15,14],
    [32,27,18,11,36,14,15,30,16,16],
    [36,21,15,14,31,15,19,29,16,14],
    [33,27,18,10,36,16,15,26,16,14],
    [36,24,19,11,33,15,16,28,16,14],
    [36,29,15,5,28,17,15,29,14,14],
    [30,30,15,4,35,17,14,28,15,15],
    [36,30,18,8,30,16,16,27,15,14],
    [36,25,17,15,31,15,14,30,16,15],
    [36,24,18,9,32,15,16,27,14,16],
    [36,30,16,14,29,15,16,26,16,14],
    [36,27,15,13,32,15,16,24,15,5],
    [36,28,16,14,29,13,16,31,14,10],
    [36,25,16,5,28,17,15,31,14,6],
    [35,25,15,14,33,15,19,25,16,8],
    [36,22,15,12,30,16,16,31,15,11],
    [36,24,18,14,30,15,16,30,16,14],
    [36,21,19,16,23,14,16,31,16,15],
    [36,24,15,11,29,12,15,33,16,16],
    [31,30,18,5,29,16,15,31,8,16],
    [36,27,18,13,32,15,14,26,15,17],
    [36,24,18,8,32,17,15,24,14,14],
    [31,29,16,13,36,16,15,25,16,13],
    [34,25,18,3,35,14,16,26,15,16],
    [36,19,18,9,33,15,17,29,14,10],
    [33,27,18,5,36,15,17,26,15,11],
    [36,21,17,7,30,16,16,29,13,16],
    [36,24,18,8,33,17,14,25,15,7],
    [36,30,16,12,30,16,16,27,15,11],
    [35,30,15,3,29,16,15,24,12,14],
    [36,23,16,12,31,15,17,28,14,13],
    [34,18,20,6,25,15,16,25,17,14],
    [35,25,15,8,26,16,16,29,15,13],
    [36,24,17,9,30,14,16,24,15,16],
    [36,23,18,14,26,17,16,32,15,10],
    [36,18,20,3,23,14,15,32,17,15],
    [36,27,18,14,33,14,16,30,16,15],
    [36,28,16,5,27,14,15,27,16,12],
    [34,27,17,5,30,14,15,31,16,16],
    [35,17,17,14,28,16,15,28,16,10],
    [36,23,16,14,30,16,15,30,14,16],
    [35,22,17,11,21,15,18,29,15,17],
    [36,31,18,14,25,17,14,26,12,14],
    [36,27,20,10,23,16,14,26,10,15],
    [33,27,18,11,36,15,17,27,15,14],
    [33,14,14,14,27,15,16,30,14,17],
    [36,21,15,8,27,15,16,30,16,14],
    [36,23,18,14,31,15,16,28,14,16],
    [36,23,18,14,30,15,16,28,16,14]
  ]},
  cleric:{names:["따뜻한 가호","주신의 은총","불사의 장막","집중의 기도","생존 의지","주신의 가호","치유력 강화","회복 차단","찬란한 가호","대지의 은총"],wornN:90,worn:{"찬란한 가호":780,"대지의 은총":895,"치유력 강화":127,"주신의 은총":862,"불사의 장막":62,"집중의 기도":3,"따뜻한 가호":39,"생존 의지":5},rows:[
    [16,30,16,11,14,7,15,7,36,33],
    [17,30,15,11,14,12,18,3,36,31],
    [16,30,16,15,14,12,15,7,36,33],
    [16,33,15,16,14,4,14,3,36,30],
    [16,30,15,11,16,6,15,3,36,33],
    [15,27,20,3,11,10,18,1,36,31],
    [17,30,15,15,14,5,15,4,36,33],
    [16,31,16,10,11,11,18,1,36,30],
    [16,33,17,15,14,8,17,11,36,30],
    [16,30,13,14,12,13,17,3,36,33],
    [15,28,17,18,14,15,18,8,32,35],
    [16,31,16,14,13,12,15,7,36,32],
    [15,29,17,12,14,11,17,4,36,32],
    [20,30,15,14,15,13,19,7,36,33],
    [16,30,16,13,16,14,16,4,30,31],
    [14,30,16,16,15,4,15,11,36,33],
    [16,30,15,14,16,15,15,4,36,33],
    [15,33,16,16,14,11,18,8,36,30],
    [16,29,15,10,16,11,11,1,31,31],
    [16,30,15,14,14,12,15,7,36,31],
    [18,28,15,12,17,13,18,3,17,27],
    [17,31,14,15,15,15,15,10,21,31],
    [15,28,17,15,14,9,19,5,36,33],
    [17,32,15,15,14,15,17,8,34,27],
    [17,28,18,14,15,4,15,2,36,33],
    [15,30,17,14,15,15,15,12,36,31],
    [17,31,14,15,15,6,18,8,30,36],
    [17,28,15,8,15,15,28,5,16,26],
    [15,28,17,8,15,15,18,1,28,27],
    [14,30,17,11,18,14,15,5,31,30],
    [18,33,19,8,12,10,15,1,36,30],
    [16,28,16,14,11,8,15,8,35,34],
    [14,30,16,11,15,4,15,9,32,33],
    [17,34,16,10,15,3,15,3,24,36],
    [17,28,15,11,12,5,15,2,36,33],
    [14,30,17,11,15,3,16,2,36,31],
    [20,30,15,7,16,8,16,9,33,33],
    [15,29,15,14,17,15,16,5,32,32],
    [17,30,14,11,17,14,18,15,36,31],
    [17,32,15,10,15,14,15,5,36,29],
    [16,30,19,15,14,14,15,9,34,33],
    [14,30,16,16,15,15,17,10,36,31],
    [15,30,16,4,16,2,15,14,32,36],
    [17,28,20,7,15,13,15,5,36,33],
    [15,29,18,4,11,11,16,3,34,34],
    [15,29,16,14,16,5,15,7,35,32],
    [16,28,17,13,12,6,19,2,31,36],
    [14,29,15,14,16,5,18,10,36,31],
    [16,31,15,16,14,6,15,8,36,32],
    [16,30,16,11,15,13,15,11,34,33],
    [18,30,16,10,12,14,18,3,31,36],
    [17,33,17,15,14,6,17,1,36,30],
    [17,26,17,11,11,12,15,4,34,33],
    [16,23,14,16,15,15,15,1,35,32],
    [16,29,15,16,9,15,23,10,36,32],
    [18,32,19,6,17,15,16,14,28,32],
    [18,31,17,14,15,15,20,3,23,36],
    [16,30,15,14,16,2,15,8,36,31],
    [16,28,16,14,16,12,17,7,31,33],
    [17,30,17,16,10,4,15,3,36,33],
    [15,29,14,15,16,4,17,2,36,32],
    [14,28,16,12,16,6,15,5,35,33],
    [17,28,17,7,15,15,18,6,34,33],
    [15,30,16,14,16,9,15,5,36,30],
    [15,31,18,15,14,15,12,2,35,30],
    [16,28,16,11,17,6,16,4,28,34],
    [16,32,16,15,14,8,19,6,36,30],
    [16,28,15,16,14,15,15,8,36,33],
    [15,28,17,10,15,4,15,11,36,33],
    [17,27,15,14,15,15,15,8,26,35],
    [18,30,16,14,15,4,15,6,36,31],
    [15,29,16,12,14,7,18,2,35,33],
    [16,34,15,14,16,6,14,9,26,35],
    [14,29,16,9,18,13,16,6,35,32],
    [14,33,15,16,16,15,15,4,36,30],
    [17,29,19,14,15,15,17,4,30,32],
    [15,31,18,12,7,14,20,4,21,34],
    [17,30,15,10,15,9,15,1,29,36],
    [16,30,15,11,16,8,16,12,35,33],
    [17,33,15,15,14,8,15,6,36,30],
    [15,30,18,15,16,14,15,10,36,33],
    [17,29,18,13,14,9,19,6,30,36],
    [17,29,15,15,14,8,14,12,34,32],
    [16,30,16,13,14,7,17,5,36,31],
    [16,30,16,11,14,15,16,12,36,33],
    [17,29,18,15,14,9,15,5,30,30],
    [15,30,17,2,15,14,15,2,35,32],
    [16,30,14,12,15,4,18,4,35,32],
    [15,30,16,14,16,8,15,6,35,34],
    [17,30,16,12,12,15,17,9,34,30]
  ]},
  chanter:{names:["생명의 축복","보호진","공격 준비","격노의 주문","생존 의지","십자 방어","고취의 주문","충격 적중","대지의 약속","바람의 약속"],wornN:89,worn:{"바람의 약속":886,"충격 적중":875,"공격 준비":853,"대지의 약속":114,"고취의 주문":358,"생명의 축복":45,"격노의 주문":7,"생존 의지":2},rows:[
    [16,15,25,14,14,11,15,30,19,36],
    [15,16,30,14,16,5,24,31,18,36],
    [17,15,28,14,15,10,18,30,14,36],
    [17,15,30,8,15,5,18,31,16,36],
    [15,15,30,17,14,12,23,31,18,36],
    [16,14,30,16,15,5,22,32,19,35],
    [17,14,29,15,15,10,18,32,15,36],
    [20,15,30,11,15,12,21,32,16,35],
    [16,15,30,14,16,5,18,31,20,36],
    [20,15,28,15,10,15,20,33,14,36],
    [15,16,30,16,14,11,18,31,18,36],
    [20,16,30,14,16,15,14,31,15,36],
    [17,14,30,15,15,11,18,33,18,36],
    [16,15,30,14,14,6,18,29,18,36],
    [17,15,30,15,14,11,23,31,19,36],
    [15,16,30,16,14,14,20,30,15,35],
    [16,15,29,14,16,6,23,30,19,36],
    [16,14,30,16,15,14,24,33,15,36],
    [17,15,28,15,14,14,22,33,18,36],
    [17,11,32,10,15,10,23,29,15,36],
    [15,2,28,17,15,5,20,33,17,36],
    [17,15,29,15,14,8,19,31,18,36],
    [17,15,30,13,14,14,20,31,19,36],
    [15,14,28,15,17,14,22,33,16,36],
    [17,15,28,15,14,11,19,31,17,36],
    [16,12,30,16,11,9,21,31,18,36],
    [24,15,30,11,15,3,18,31,15,36],
    [15,17,30,14,14,7,19,31,15,36],
    [16,15,29,16,14,14,24,32,16,36],
    [16,16,30,14,15,15,23,31,15,36],
    [17,15,30,13,14,4,24,34,15,30],
    [16,15,30,14,16,12,21,30,18,36],
    [17,10,30,6,15,10,17,30,17,35],
    [17,15,30,14,15,8,24,33,15,36],
    [16,15,30,13,11,6,18,31,15,36],
    [18,16,31,15,11,3,21,30,15,36],
    [18,16,31,8,14,14,18,29,15,36],
    [15,14,32,13,15,12,23,28,19,36],
    [15,17,32,14,15,4,21,26,15,32],
    [16,15,28,16,14,8,20,33,18,36],
    [17,15,28,14,15,14,18,30,16,36],
    [19,15,34,10,15,4,22,27,18,36],
    [18,15,30,14,12,7,19,31,16,36],
    [17,15,26,10,14,7,16,33,17,36],
    [17,15,27,11,8,1,19,33,15,36],
    [17,15,28,15,14,14,20,30,18,35],
    [15,14,30,13,15,14,16,31,15,36],
    [16,14,31,15,16,12,15,30,15,36],
    [16,16,30,15,14,14,17,33,16,36],
    [16,14,30,16,15,12,21,31,15,36],
    [17,16,30,12,15,12,18,29,19,36],
    [17,15,31,14,15,10,18,29,21,36],
    [20,15,29,9,15,7,24,31,16,36],
    [16,14,28,16,16,14,18,32,15,36],
    [16,15,30,6,16,7,21,30,15,36],
    [17,14,30,9,19,14,21,30,15,36],
    [17,15,30,15,14,8,23,31,15,35],
    [15,17,31,14,15,11,15,30,17,36],
    [15,15,30,18,14,10,17,31,15,33],
    [16,15,30,7,15,14,21,33,15,36],
    [17,14,30,14,15,1,18,31,15,36],
    [16,14,29,16,15,8,20,31,19,34],
    [14,16,26,15,17,14,18,32,15,34],
    [16,14,28,15,16,13,17,31,14,36],
    [17,16,31,7,15,14,17,30,16,36],
    [20,15,30,10,15,11,22,31,15,36],
    [16,15,32,10,14,5,16,30,16,34],
    [20,14,29,8,15,12,19,30,14,35],
    [17,15,30,15,14,9,17,31,16,36],
    [16,15,29,14,16,8,23,26,16,35],
    [19,15,26,14,14,14,17,32,17,36],
    [16,13,31,4,14,3,18,30,18,36],
    [16,13,28,12,17,10,18,33,15,36],
    [16,16,28,4,14,10,18,34,15,35],
    [16,15,30,14,10,13,17,30,15,36],
    [15,16,30,12,16,5,20,30,16,34],
    [16,6,30,16,14,9,19,30,16,36],
    [16,15,31,8,16,5,18,28,16,35],
    [17,15,27,12,15,7,15,31,15,36],
    [16,15,29,15,14,14,22,32,19,36],
    [15,15,29,11,15,7,18,32,15,36],
    [16,10,30,15,15,14,16,32,14,33],
    [19,15,30,7,15,14,21,31,15,36],
    [15,16,30,16,14,14,22,31,18,36],
    [15,15,27,18,14,14,20,34,15,34],
    [14,17,26,15,15,14,18,32,15,36],
    [16,14,30,16,16,5,19,30,15,34],
    [15,15,30,17,3,2,15,33,15,36],
    [16,15,29,17,14,1,20,32,16,36],
    [18,15,28,14,14,14,20,33,16,36],
    [15,16,28,16,14,15,21,30,14,36]
  ]},
  brawler:{names:["정신 전환","정면 돌파","폭주 증폭","충격타","회생의 계약","전선 유지","위세","충격 적중","거대한 분노","경량화"],wornN:64,worn:{"충격 적중":529,"폭주 증폭":633,"위세":640,"거대한 분노":227,"정면 돌파":53,"전선 유지":6,"경량화":10,"정신 전환":5,"충격타":2,"회생의 계약":2},rows:[
    [15,17,33,15,6,7,36,27,18,15],
    [14,16,34,10,14,14,36,27,19,15],
    [16,16,33,13,7,14,36,27,18,15],
    [12,20,30,15,14,15,36,26,18,14],
    [17,14,33,6,16,15,36,27,17,8],
    [16,16,32,7,5,15,36,28,18,14],
    [14,18,32,9,15,6,36,26,19,14],
    [14,16,33,15,9,15,36,27,23,14],
    [14,10,32,9,15,11,36,25,20,11],
    [15,14,33,15,14,16,36,26,19,14],
    [12,19,34,5,15,16,36,26,18,8],
    [15,16,34,16,10,11,36,24,21,14],
    [9,16,33,13,14,14,36,27,25,15],
    [16,15,34,7,16,15,36,27,18,5],
    [16,16,33,8,14,15,36,27,19,14],
    [14,16,34,14,16,12,36,27,20,15],
    [16,16,31,14,15,7,36,27,18,15],
    [16,16,31,15,14,5,36,24,17,15],
    [16,20,34,12,12,5,36,26,20,15],
    [16,16,34,15,14,15,36,24,19,15],
    [16,23,34,7,15,14,36,29,18,15],
    [15,15,30,16,10,14,35,26,18,15],
    [15,17,34,4,15,12,36,27,18,14],
    [16,16,33,12,7,15,36,26,18,15],
    [17,15,30,12,14,14,36,26,19,15],
    [15,16,32,16,11,15,36,26,21,14],
    [17,15,31,5,8,16,36,27,17,13],
    [16,16,31,14,14,15,36,26,21,14],
    [15,20,34,10,6,15,36,24,20,13],
    [16,17,33,7,14,14,36,27,20,13],
    [16,16,34,15,12,13,36,27,15,15],
    [16,15,29,16,11,14,36,25,17,15],
    [15,16,31,16,11,14,36,23,20,16],
    [16,26,33,10,15,9,36,27,19,14],
    [16,16,33,12,8,13,36,20,19,17],
    [15,17,33,15,2,14,36,25,19,16],
    [16,15,33,15,6,14,36,25,16,15],
    [15,17,31,12,8,5,35,25,20,16],
    [9,17,32,5,15,15,36,25,20,14],
    [16,16,33,11,13,14,36,25,18,14],
    [15,15,31,7,12,16,36,26,19,15],
    [15,12,32,10,7,12,36,24,19,14],
    [16,15,33,3,1,14,36,26,19,15],
    [16,16,32,17,11,5,36,24,16,17],
    [15,16,32,12,14,10,36,27,22,5],
    [14,17,31,7,15,16,32,24,20,8],
    [14,15,32,16,13,14,35,25,17,15],
    [14,15,31,7,16,15,36,28,22,7],
    [15,17,30,13,12,13,33,19,18,14],
    [14,17,34,13,15,15,36,23,23,11],
    [15,16,34,10,12,10,36,23,25,16],
    [15,18,31,14,15,7,33,23,18,13],
    [15,18,32,7,10,12,36,21,19,15],
    [13,16,31,9,16,8,36,20,20,15],
    [14,14,25,12,17,10,36,21,18,13],
    [16,15,32,5,16,13,36,30,17,6],
    [13,17,29,4,14,10,36,19,16,11],
    [14,16,34,8,16,14,36,27,16,14],
    [5,18,30,15,14,15,35,26,16,14],
    [16,18,32,14,6,13,33,25,13,16],
    [14,20,34,13,12,14,36,25,15,15],
    [13,16,29,12,15,14,36,26,15,15],
    [15,16,31,15,11,14,36,21,20,14],
    [17,14,31,15,15,9,36,25,21,15],
    [15,17,30,14,10,14,31,24,20,15],
    [15,18,32,10,14,12,36,28,19,14],
    [15,18,28,4,15,14,34,25,20,13],
    [14,15,29,7,15,14,33,25,15,17],
    [14,12,32,4,17,15,36,23,17,11],
    [15,17,30,5,16,5,35,29,15,6]
  ]}
 }
 const pveDate='2026-12-26'
 const distributions=new Map()
 function usageFor(){
   const key=S.currentClassKey,legacy=passiveUsage[key]
   if(!legacy)return null
   if(!distributions.has(key)){
     const pool=legacy.rows.map(row=>Object.fromEntries(legacy.names.map((name,i)=>[name,row[i]]))),levels={}
     for(const row of pool)for(const [name,n] of Object.entries(row)){
       const counts=levels[name]??={}
       counts[n]=(counts[n]||0)+1
     }
     distributions.set(key,{n:pool.length,levels,worn:legacy.worn,wornN:legacy.wornN,pool})
   }
   return distributions.get(key)
 }
 function levelChoices(skill){
   const sample=usageFor()
   if(!sample?.n)return []
   const counts=sample.levels[skill]||Object.entries(sample.levels).find(([s])=>s.replaceAll(' ','')===skill.replaceAll(' ',''))?.[1]
   return Object.entries(counts||{}).map(([n,count])=>({n:Number(n),count}))
     .sort((a,b)=>b.count-a.count||b.n-a.n).slice(0,2)
     .filter(({count},i)=>!i||count*20>=sample.n)
 }
 const usageRate=(count,total)=>Number((100*count/total).toFixed(1))+'%'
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
       const best=levelChoices(row.name).filter(({n})=>n>=32&&n<=row.official&&!Object.values(ps).includes(n)).sort((a,b)=>b.n-a.n)[0]
       if(best&&Object.keys(ps).length<2)ps[row.name]=best.n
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
   if(check&&Object.values(active).filter(n=>n===20).length>7)return false
   if(check)return A.jointFit(input,caps)
   const total=caps[0]+caps[1]+9*types.filter(t=>!['종','거울'].includes(t)&&!held.includes(t)).length
   const used=targets.filter(t=>!t.passive).reduce((n,t)=>n+Math.max(0,t.goal-t.base),0)
   let plan=Object.keys(ps).length&&A.jointFit(input,caps)
   let effective=ps
   if(!plan&&Object.keys(ps).length&&Object.values(active).includes(20)){
     const trial=targets.map(t=>({...t,requested:t.goal}))
     plan=G.reserveActives(input,trial,caps)
     if(plan)effective=Object.fromEntries(trial.filter(t=>t.passive).map(t=>[t.skill,t.goal]))
   }
   const shared=plan?targets.filter(t=>t.passive).reduce((sum,t)=>sum+plan.witness.get(t.skill).reduce((n,[i,v])=>n+(['성배','천칭'].includes(types[i])?v:0),0),0):0
   return {total,used,shared,effective}
 }
 let limitProfile,limitKey,limits
 function popularGroup(ps){
   const [skill,level]=Object.entries(ps).sort((a,b)=>b[1]-a[1])[0]||[]
   const pool=usageFor()?.pool||[]
   const rows=skill?pool.filter(row=>row[skill]===level):[]
   return {skill,level,rows,pool}
 }
 function numberField(name,wrap,active,ps,m,group,effective){
   const key=JSON.stringify([active,ps,A.kinoCaps,job])
   if(limitProfile!==profile||key!==limitKey){limits=new Map();limitKey=key;limitProfile=profile}
   const base=basis(name,true),valid=profile?.rows.find(r=>r.name===name&&r.category==='Passive')?.valid
   const other={...effective};delete other[name]
   const cardGroup=S.arcanaTypes.filter(t=>S.skillsByArcana[t]?.includes(name)).join(',')
   const cacheKey=ps[name]||!valid||Object.values(equipped()?.gear||{}).some(list=>list.some(s=>s.skill===name))?name:cardGroup+'|'+base
   if(!limits.has(cacheKey)){
     let lo=0,hi=36
     if(valid){
       lo=effective[name]||0
       if(lo&&!budget(active,effective,true))lo=0
       while(lo<hi){
         const mid=Math.ceil((lo+hi)/2)
         if(budget(active,{...other,[name]:mid},true))lo=mid
         else hi=mid-1
       }
     }
     limits.set(cacheKey,lo)
   }
   const max=limits.get(cacheKey),min=Math.max(1,Math.min(36,base))
   const field=node('input','goalNum'),rate=node('span','goalPct')
   wrap.classList.add('numeric')
   field.inputMode='numeric';field.autocomplete='off';field.maxLength=2
   field.value=ps[name]??'';field.readOnly=!!m;field.disabled=!valid
   field.placeholder=max?'최대 '+max:valid?'조정 필요':'확인 불가'
   field.dataset.name=name;field.dataset.max=max
   field.title=name+' · '+(max?min+'~'+max+'레벨 · 비우면 목표 해제':'기존 목표를 먼저 조정해 주세요')
   field.setAttribute('aria-label',field.title)
   const conditional=group.skill&&group.skill!==name&&group.rows.length>0
   const pool=conditional?group.rows:group.pool
   const counts={}
   for(const row of pool){
     const value=row[name]
     if(Number.isInteger(value))counts[value]=(counts[value]||0)+1
   }
   const total=pool.length
   const popular=Number(Object.keys(counts).sort((a,b)=>counts[b]-counts[a]||b-a)[0])||null
   const source=(conditional?group.skill+' '+group.level+'레벨':'클래스 전체')+' 기준'
   const fraction=n=>source+' · '+(counts[n]||0)+' / '+total+'명'
   wrap.dataset.cohort=conditional?'matched':'class'
   wrap.dataset.total=total
   field.updateRate=()=>{
     const v=field.value,n=Number(v),ok=!v||(/^\d{1,2}$/.test(v)&&n>=min&&n<=max)
     field.setAttribute('aria-invalid',String(!ok))
     rate.textContent=!v?'—':!ok?(!max?'조정 필요':n>max?'최대 '+max:'최소 '+min):total?usageRate(counts[n]||0,total):'—'
     rate.title=ok&&v&&total?fraction(n):field.title;rate.setAttribute('aria-label',rate.title)
     return ok
   }
   field.updateRate()
   field.onfocus=()=>field.select()
   field.oninput=()=>{
     field.value=field.value.replace(/\D/g,'').slice(0,2)
     if(!field.updateRate())return
     const v=Number(field.value)
     if(v===(ps[name]||0))return
     choose(name,v||ps[name],true)
   }
   field.onblur=()=>{if(!field.updateRate()){field.value=selected()[name]??'';field.updateRate()}}
   field.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();field.blur()}}
   const pick=button(popular??'—',()=>{
     if(popular!==selected()[name])choose(name,popular,true)
   });pick.className='popular'
   pick.disabled=!!m||!valid||!popular||popular<min||popular>max
   pick.title=name+' · 인기 '+popular+'레벨'+(popular>max?' · 현재 최대 '+max+'레벨':m?'':' · 눌러서 입력')
   pick.title+=' · '+fraction(popular);pick.setAttribute('aria-label',pick.title)
   const pair=node('div','goalPairInput');pair.append(field,rate);wrap.append(pick,pair)
 }


 function choose(k,v,passive=pass){
   const a={...S.targetSkillLevels},p=selected(),map=passive?p:a
   if(map[k]===v)delete map[k];else map[k]=v
   targets(a,p);T.render();A.app.resetRecommendation();A.app.updateCharacterSaveButtonState()
 }
 const split=matchMedia('(min-width:720px) and (max-width:1049px)')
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
   for(const passive of (split.matches&&profile?[false,true]:[pass]))renderGroup(passive)
   function renderGroup(pass){
   const host=pass?passList:list,lock=panel.matches('.is-saved,.is-saving')
   const sample=pass&&usageFor()
   if(sample){
     const head=labels.lastChild
     head.textContent='목표 레벨 · 채택률\nPvE '+sample.n+'명'
     head.title='아인포 한국 서버 클래스별 전투력 상위 100명 중 PvE 표본 · '+pveDate
   }
   const ordered=T.displayRanked(pass?S.passiveSkills:T.getActiveSkills(),pass)
   const options=new Map()
   if(sample){
     for(const {skill} of ordered){
       const choices=levelChoices(skill)
       options.set(skill,{choices,highest:Math.max(0,...choices.map(c=>c.n))})
     }
     ordered.sort((a,b)=>options.get(b.skill).highest-options.get(a.skill).highest||
       (sample.worn[b.skill]||0)-(sample.worn[a.skill]||0))
   }
   for(const {skill} of ordered){
     const row=pass?profile?.rows.find(r=>r.name===skill&&r.category==='Passive'):profile?.breakdown[skill]
     const line=node('div','kj-line'),label=node('div','kj-name'),buttons=node('div','kj-levels')
     label.append(T.createIcon(skill),T.createLabel(skill))
     const current=(pass?p:a)[skill]
     const active=pass?null:T.adoption(skill,false)
     const choices=pass?(options.get(skill)?.choices||[]):[16,20].map((n,i)=>({n,count:active.counts?.[1-i]}))
     const total=pass?sample?.n:active.sample?.n
     for(const {n:v,count} of choices){
       const on=current===v,b=button(v,()=>choose(skill,v,pass),on)
       b.dataset.skill=skill;b.dataset.level=v;b.dataset.editorInput=''
       const pct=total&&Number.isFinite(count)?usageRate(count,total):'—'
       b.title=skill+' '+v+'레벨'+(pass?' · '+count+' / '+total+'명 · 채택률 '+pct:'')
       b.setAttribute('aria-label',b.title)
       b.append(node('small','',pct))
       b.disabled=lock||(!on&&((profile&&!row?.valid)||(pass&&v===36&&Object.values(p).includes(36))||(!pass&&!budget({...a,[skill]:v},v===20?{}:p,true))))
       if(choices.length===1)b.style.setProperty('grid-column','1/-1','important')
       buttons.append(b)
     }
     if(!choices.length)buttons.append(node('small','','표본 없음'))
     line.append(label,node('span','',profile?row?.official??'—':14),buttons);host.append(line)
   }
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
   if(bar.dataset.sync==='ready'){hint.textContent='';bar.lastElementChild.textContent=''}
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
 const skin=node('style','',"*{box-sizing:border-box}body{margin:0;background:#f4f6fb;color:#14263f;font:14px/1.45 \"Pretendard\",\"Malgun Gothic\",sans-serif;letter-spacing:-.045em;min-width:1050px;padding-bottom:90px}button{font:inherit;font-weight:700;letter-spacing:inherit;color:inherit;background:none;border:0;cursor:pointer;border-radius:11px;transition:background .16s,box-shadow .16s,transform .16s}button:not(:disabled):hover{box-shadow:inset 0 0 0 1.5px #6898eb;transform:translateY(-1px)}button:focus-visible{outline:2px solid #40a2ff}button:disabled{opacity:.33;cursor:default}.wrap{width:min(1344px,96%);margin:auto}.row,header .wrap,nav,.heading,.equip,.skill,.seg,.rowtxt,.chip,.title span,.person,.level,.plate,.plans button,#actions,.bar,.meterline,.foot{display:flex;align-items:center;gap:8px}header{background:white;border-bottom:1px solid #e2e7ef}header .wrap{height:56px;justify-content:space-between}.logo{font-size:18px;letter-spacing:-.6px}.logo i{font-style:normal;font-weight:900;color:white;background:linear-gradient(140deg,#399bff,#164edd);padding:3px 8px;border-radius:9px;margin-right:5px}.logo span,nav b,.blue{color:#185bd4}nav{font-weight:700;color:#54657d;font-size:13px}nav b,.demo,.chip{background:#eaf1ff;border-radius:8px;padding:6px 11px}.demo{font-size:12px;font-weight:700;color:#536884;background:#f2f5fa}.title,.heading,.bar,.foot{justify-content:space-between}.title{height:68px}h1,h2,h3,p{margin:0}h1{font-size:24px;letter-spacing:-1.4px}.title span{font-weight:700}.title img{width:25px;height:25px;object-fit:contain}.bar{background:radial-gradient(ellipse at 88% 20%,#347ee799,transparent 60%),linear-gradient(110deg,#122e54,#1b52a9);color:white;border-radius:18px;padding:16px 22px;min-height:93px;gap:1.2vw;box-shadow:0 6px 18px #1734610c}.person{gap:13px}.avatar{width:46px;height:46px;padding:6px;border-radius:14px;border:1px solid #ffffff40;background:#ffffff13}.person b,.total strong{font-size:19px}.person small{color:#a8f1db;margin-left:7px}.person p,.total p{color:#d8eaff;font-size:13px;margin-top:3px}.total{padding-left:20px;border-left:1px solid #ffffff36;min-width:190px}.total b{font-size:21px;margin-left:7px;color:#a5fff1}.plans{display:grid;grid-template-columns:1fr 1fr;gap:9px;width:48%}.plans button{border:1px solid #ffffff42;background:#ffffff0e;color:#e3efff;text-align:left;padding:10px 13px;gap:12px;line-height:1.6}.plans button.on{background:white;color:#124eb4;box-shadow:0 3px 10px #05173329}.plans i{font-style:normal;border-radius:8px;background:#ffffff1f;min-width:31px;text-align:center;padding:5px}.plans .on i{color:white;background:#215fed}.plans small{display:block;font-size:12px;opacity:.86}.columns{display:grid;grid-template-columns:1fr .98fr 1.17fr;gap:18px}.heading{min-height:65px}.heading h2{font-size:19px;letter-spacing:-1px}.heading span,.subtle{font-weight:600;color:#60738c;font-size:13px}.heading .chip,.chip{color:#195ace;background:#e5eeff;font-size:12px;font-weight:700;padding:5px 9px}.panel,.equip,.type{background:white;border:1px solid #e2e8f2;border-radius:17px;box-shadow:0 4px 12px #16335804}.meterline{padding:14px 15px 12px;justify-content:space-between;font-size:13px}.meter{height:5px;background:#e8eef7;border-radius:20px;margin:0 15px;overflow:hidden}.meter i{display:block;height:100%;background:linear-gradient(90deg,#60a5ff,#275fe6);border-radius:20px}.seg{gap:0;margin:6px 12px 0}.seg button{width:50%;height:42px;color:#697991;border-bottom:2px solid transparent;border-radius:0}.seg .on{border-color:#1f61d4;color:#185bca}.skill{display:grid;grid-template-columns:minmax(0,1fr) 36px 42px 40%;gap:4px;border-top:1px solid #eef1f6;min-height:60px;text-align:center;padding:5px 12px;font-size:14px;font-weight:700}.skill.top{font-size:12px;min-height:32px;background:#f8fafd;color:#65758d}.skill.top span:first-child{text-align:left}.rowtxt{text-align:left;gap:6px;word-break:keep-all;overflow-wrap:anywhere}.icon{flex:none;width:25px;height:25px;border-radius:7px;object-fit:cover}.level{background:#eff4fb;border-radius:11px;padding:3px;gap:3px}.level button{width:50%;line-height:1.25;padding:3px;border-radius:9px;color:#557092;font-size:15px}.level small{display:block;font-size:11px;font-weight:500}.level .on{background:#fff;box-shadow:0 1px 5px #1c417324;color:#165acf}.inc{color:#145be1;background:#e7f0ff;border-radius:7px;padding:4px 0}.muted{color:#73859d}.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.equip{position:relative;gap:7px;padding:12px 8px;text-align:left;min-height:84px}.equip img{width:23%;max-width:46px}.equip small{display:block;color:#9d551c;margin-top:5px;font-size:12px;word-break:keep-all}.flag{font-size:11px;color:#fff;background:#2763de;padding:2px 6px;border-radius:6px;display:inline-block;white-space:nowrap}.equip .flag{margin-left:5px}.content{padding:14px}.plate{justify-content:space-between;padding:2px 2px 14px}.plate h3{font-size:16px}.plate small{font-weight:600;color:#687d99}.compare{display:grid;align-items:center;grid-template-columns:1fr 42px 1fr;gap:5px;text-align:center;min-height:62px;border-radius:11px;margin:5px 0;background:#f5f7fb;padding:7px 6px;position:relative;font-size:13px;font-weight:600;color:#53647b;word-break:keep-all}.compare.top{min-height:26px;background:none;font-size:12px;color:#74849c;padding:0;margin:0}.compare.diff{background:#eaf2ff;color:#435977}.compare.diff .to{color:#0d53c7;font-weight:800}.compare .tag{background:#e7ecf3;color:#64768c;padding:4px 0;border-radius:7px;font-size:11px}.diff .tag{color:white;background:#2463de}.compare strong{font-size:12px;color:#71829a}.option{display:flex;gap:5px;align-items:center;justify-content:center}.option .icon{width:21px;height:21px;border-radius:6px}.option em{font-style:normal;white-space:nowrap}.compare.single{grid-template-columns:24px 1fr 38px}.single .option{justify-content:start}.foot{border-top:1px solid #e7edf6;padding:14px 3px 0;margin-top:14px;font-size:13px;color:#60728b}.rail{display:grid;grid-template-columns:22% minmax(0,1fr);gap:10px}.type{width:100%;position:relative;display:flex;align-items:center;justify-content:center;gap:3px;padding:6px 2px;min-height:63px;font-size:13px;border-radius:12px}.type img{width:38px;height:44px;object-fit:contain}.type .dot{position:absolute;right:5px;top:5px;width:8px;height:8px;border-radius:50%;background:#2367ec;box-shadow:0 0 0 2px white}.types{display:grid;gap:6px}.rail .content{display:flex;flex-direction:column;padding:14px 11px}.rail .foot{margin-top:auto}.rail .compare{flex:1}.sets{padding:15px 17px;margin-top:13px}.sets .row{margin-top:10px;gap:6px}.sets img{height:31px;max-width:28px;object-fit:contain}.sets b{margin-left:auto;color:#2051aa}.sets h3{font-size:14px}.sets span{font-weight:700;width:47px}.idle{color:#566984;background:#edf2fa}.good{color:#08725f;background:#dff6ed}.note{padding:14px 16px;margin-top:13px;font-size:13px;line-height:1.7;color:#506885}.note b{display:block;color:#183866;font-size:14px;margin-bottom:4px}footer{position:fixed;inset:auto 0 0;background:#fffffff5;backdrop-filter:blur(10px);border-top:1px solid #dfe6f1;z-index:3}#actions{justify-content:center;height:69px}#actions button{min-width:135px;height:44px;color:#2351a0;background:#eef4ff}#actions .primary{color:white;min-width:240px;background:radial-gradient(circle at 70% 15%,#fff8,transparent 2px),radial-gradient(circle at 14% 77%,#fff9,transparent 2px),linear-gradient(110deg,#1743ba,#007aff);box-shadow:0 4px 10px #1460cd20}#actions .plain{background:white;color:#53637c}#toast{position:fixed;bottom:83px;left:50%;transform:translateX(-50%);border-radius:12px;background:#102855;color:white;padding:11px 20px;display:none;z-index:5}section{min-width:0} @media(max-width:1250px){.columns{gap:10px}.type{flex-direction:column;gap:0}.type img{height:31px}.compare{font-size:12px;grid-template-columns:1fr 32px 1fr;gap:2px}.skill{font-size:12px;padding:5px 8px;grid-template-columns:1fr 28px 30px 38%}.bar{padding:12px;gap:9px}.plans button{font-size:12px;gap:6px;padding:8px}.total{padding-left:10px}.content{padding:10px}.equip .flag{font-size:10px}.avatar{display:none}.plans{width:45%}}\n#summary{position:sticky;top:0;z-index:2;background:#f4f6fb}\n@media(min-width:1251px) and (max-width:1380px){.compare{font-size:12px}.option{gap:3px}}\n@media(max-height:950px){.title{height:56px}.bar{padding:10px 18px;min-height:80px}.heading{min-height:53px}.skill{min-height:50px;padding-block:3px}.skill.top{min-height:30px}.type{min-height:57px}.compare{min-height:54px}.compare.top{min-height:25px}.equip{min-height:72px}.level button{padding:2px}#actions{height:60px}.sets{padding:10px 16px}.sets .row{margin-top:5px}}\n/* Connected tabs. The negative margin spans the gap and the panel border. */\n:host{\n --edge:#e2e8f2;\n --join:5px;\n --corner:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M0 0H.5Q.5 9.5 9.5 9.5H10V10H0Z' fill='white'/%3E%3Cpath d='M.5 0Q.5 9.5 9.5 9.5H10' fill='none' stroke='%23e2e8f2'/%3E%3C/svg%3E\");\n}\n.pair{margin-bottom:4px}\n.rail{column-gap:4px}\n.pair,.rail{isolation:isolate}\n.panel.content{border-color:var(--edge);border-radius:15px;box-shadow:none}\n#ring .content{padding-top:9px}\n.rail .content{padding-left:8px}\n.content .plate{padding-bottom:7px}\nbutton:is(.equip,.type){position:relative;transition:color .12s,background-color .12s}\nbutton:is(.equip,.type):hover{transform:none;box-shadow:none}\nbutton:is(.equip,.type):not(.on):hover{background:#f9fbff}\nbutton:is(.equip,.type).on{z-index:1;color:#1251bf;border-color:var(--edge);background:#fff;box-shadow:none}\n.pair .equip.on{margin-bottom:calc(-1 * var(--join));padding-bottom:calc(12px + var(--join));border-radius:15px 15px 0 0;border-bottom-color:white}\n.types{grid-template-columns:minmax(0,1fr)}\n.types .type.on{width:calc(100% + var(--join));margin-right:calc(-1 * var(--join));padding-right:calc(2px + var(--join));border-radius:15px 0 0 15px;border-right-color:white}\n.equip.on::after,.type.on:not(:first-child)::before,.type.on:not(:last-child)::after{\n content:\"\";position:absolute;width:10px;height:10px;pointer-events:none;background:var(--corner) center/100% 100% no-repeat;\n}\n.equip.on::after{bottom:-1px;left:100%}\n.equip.on:last-child::after{left:auto;right:100%;transform:scaleX(-1)}\n.type.on::before{right:-1px;bottom:100%;transform:scaleX(-1)}\n.type.on::after{right:-1px;top:100%;transform:rotate(180deg)}\n.pair:has(.on:first-child)+.content{border-top-left-radius:0}\n.pair:has(.on:last-child)+.content{border-top-right-radius:0}\n.types:has(.on:first-child)+.content{border-top-left-radius:0}\n.types:has(.on:last-child)+.content{border-bottom-left-radius:0}\n.type.on .dot{right:calc(5px + var(--join))}\nbutton:is(.type,.equip):focus-visible{outline-offset:-4px}\n#summary{z-index:3}footer{z-index:4}\n\n/* Keep slot indices independent of centered skill labels. */\n.compare:not(.single) > .option:first-child,\n.compare.top > span:first-child {padding-left:16px;min-width:0}\n.compare:not(.single) > .option:first-child > strong {\n position:absolute;left:6px;width:14px;text-align:center;font-variant-numeric:tabular-nums;\n}\n.compare.single{grid-template-columns:14px 1fr 24px}\n\n/* Keep both skill columns at the same distance from the status badge. */\n.panel.content{container-type:inline-size}\n.compare:not(.single){\n --space:clamp(5px,calc(18cqi - 48px),18px);\n grid-template-columns:minmax(0,1fr) 42px minmax(0,1fr);\n column-gap:var(--space);\n}\n.compare:not(.single) > .option:first-child{justify-content:flex-end}\n.compare .to{display:flex;justify-content:flex-start}\n.compare:not(.single) .option:has(> .icon){\n display:grid;grid-template-columns:21px minmax(0,1fr) max-content;\n width:min(100%,120px);text-align:left;gap:5px\n}\n.compare .option em{font-variant-numeric:tabular-nums}\n@container (max-width:340px){\n .compare:not(.single){grid-template-columns:minmax(0,1fr) 34px minmax(0,1fr);font-size:12px}\n .compare:not(.single) .option:has(> .icon){grid-template-columns:18px minmax(0,1fr) max-content;width:min(100%,108px);gap:3px}\n .compare .option .icon{width:18px;height:18px}\n}\n@container (max-width:295px){\n .compare:not(.single){font-size:11px;column-gap:3px;grid-template-columns:minmax(0,1fr) 30px minmax(0,1fr)}\n .compare:not(.single) .option:has(> .icon){width:min(100%,97px);gap:2px}\n}\n\nbutton:is(.type,.equip):not(.on):not(:hover):not(:focus-visible){\n background:#f8f9fc;color:#64748b\n}\nbutton:is(.type,.equip):not(.on):not(:hover):not(:focus-visible) img{\n opacity:.62;filter:saturate(.62)\n}\nbutton.equip:not(.on):not(:hover):not(:focus-visible) small{color:#8a7161}\n\n/* Reserve the action bar and keep each column in the remaining viewport. */\nbody{display:grid;height:100vh;height:100dvh;min-height:490px;grid-template-rows:auto minmax(0,1fr) auto;padding-bottom:0}\nmain.wrap{margin:0 auto;display:grid;grid-template-rows:auto auto minmax(0,1fr);padding-bottom:18px;min-height:0}\nfooter{position:relative;inset:auto}\n.columns{min-height:0;grid-template-rows:minmax(0,1fr)}\n#skills{min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr)}\n#skills .panel{display:grid;grid-template-rows:auto auto auto auto minmax(0,1fr);min-height:0;overflow:hidden}\n#skillList,#ring,#card{\n min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:none;\n --above:0px;--below:0px;scroll-padding-block:34px;\n}\n:is(#skillList,#ring,#card)::-webkit-scrollbar{display:none}\n:is(#skillList,#ring,#card).moreAbove{--above:32px}\n:is(#skillList,#ring,#card).moreBelow{--below:32px}\n:is(#skillList,#ring,#card):is(.moreAbove,.moreBelow){\n mask-image:linear-gradient(to bottom,transparent,#000 var(--above),#000 calc(100% - var(--below)),transparent)\n}\n#skillList:focus-visible{outline:2px solid #9fbaf4;outline-offset:-2px}\n@media(max-height:805px){\n header .wrap{height:42px}.title{height:44px}.heading{min-height:42px}\n .bar{min-height:68px;padding-block:5px}.meterline{padding-block:7px}\n .seg button{height:34px}#actions{height:54px}main.wrap{padding-bottom:12px}\n}\n\n/* Fit the three panels between the summary and the shared footer. */\n#ring,#card{display:flex;flex-direction:column}\n#ring>.heading,#card>.heading,#ring>.pair{flex:none}\n#ring>.content{flex:1 0 auto;display:flex;flex-direction:column}\n.slots{flex:1;display:grid;grid-template-rows:repeat(8,minmax(30px,1fr));gap:5px;margin:5px 0}\n#ring .slots .compare{min-height:0;margin:0;padding-block:3px}\n.unused{display:flex;align-items:center;gap:14px;padding-left:6px;border-radius:10px;color:#a2afc0;background:#f8f9fc}\n.unused strong{font-size:12px;text-align:center;width:14px}\n#ring .foot{margin-top:6px;padding-top:9px}\n#card .rail{flex:2 0 0;min-height:min-content}\n#card .types{grid-template-rows:repeat(6,minmax(0,1fr))}\n#card .type{min-height:0;padding-block:2px}\n#card .rail .compare.top{flex:none}\n#card .rail .compare:not(.top){min-height:40px;margin-block:4px}\n#card .sets{flex:1 0 0;min-height:min-content;display:flex;flex-direction:column;padding-block:10px}\n#card .sets .row{flex:1;margin:0;min-height:29px}\n#card .sets .row+.row{border-top:1px solid #eef2f7}\n#card .sets img{height:clamp(26px,3.7vh,40px);max-width:36px}\n@media(max-height:850px){\n #card .rail .content,#ring .content{padding-block:8px}\n #card .rail .compare:not(.top){margin-block:2px;min-height:34px;padding-block:4px}\n #card .foot,#ring .foot{padding-top:5px}\n #card .sets{margin-top:8px;padding-block:6px}\n #card .sets img{height:24px}\n #card .type img{height:32px}\n #ring .slots{gap:2px}\n}\n@media(max-height:805px){\n #ring .equip{min-height:58px;padding-top:5px;padding-bottom:5px}\n #ring .equip.on{padding-bottom:calc(5px + var(--join))}\n #card .type{flex-direction:row;font-size:12px}\n #card .type img{height:29px;width:28px}\n #card .rail .compare:not(.top){min-height:30px}\n}\n\n#ring .slots .compare:not(.single) .option:has(> .icon){\n grid-template-columns:auto minmax(0,1fr);width:min(100%,103px)\n}\n#card .rank{\n display:inline-grid;place-items:center;flex:none;width:21px;height:21px;border-radius:7px;\n font:750 12px/1 system-ui,sans-serif;letter-spacing:0;\n box-shadow:inset 0 0 0 1px #18386b0c;\n}\n.rank-1{background:#e1e6ef;color:#435570}\n.rank-2{background:#d2ece7;color:#19675e}\n.rank-3{background:#d2e3fd;color:#2354a0}\n.rank-4{background:#e5def9;color:#624599}\n#card .single .rank{margin-left:auto}\n@container (max-width:340px){\n #card .rank{width:18px;height:18px;border-radius:6px;font-size:11px}\n}\n\n#card .rail{flex:0 0 clamp(253px,calc(66.667% - 100px),408px);min-height:0}\n#card .types{gap:5px}\n#card .type{flex-direction:row;gap:4px;font-size:13px}\n#card .type img{height:clamp(28px,3.8vh,39px);width:32px}\n#card .rail .content{padding-block:10px}\n#card .rail .plate{padding:0 1px 4px;gap:3px}\n#card .rail .plate h3{font-size:15px;white-space:nowrap}\n#card .arrow{margin:0 7px;color:#8193aa}\n#card .rail .compare:not(.top){min-height:0;margin-block:3px;padding-block:3px}\n#card .rail .foot{padding-top:7px}\n.passivePanel{flex:1 1 0;min-height:0;margin-top:12px;padding:12px 14px;display:flex;flex-direction:column}\n.passivePanel .plate{padding:0 0 8px}\n.passivePanel h3{font-size:15px}\n.equipmentScroll{min-height:0;overflow:auto;scrollbar-width:none;overscroll-behavior:contain;--above:0px;--below:0px}\n.equipmentScroll::-webkit-scrollbar{display:none}\n.equipmentScroll.moreAbove{--above:22px}\n.equipmentScroll.moreBelow{--below:22px}\n.equipmentScroll:is(.moreAbove,.moreBelow){mask-image:linear-gradient(transparent,#000 var(--above),#000 calc(100% - var(--below)),transparent)}\n.equipmentScroll p{padding:16px 4px;color:#62728c;font-size:13px}\n.goal,.gearRow span{display:flex;align-items:center;gap:6px}\n.goal{border-radius:10px;background:#edf4ff;padding:9px 12px;font-weight:700;margin-bottom:5px}\n.goal span{margin-left:auto;font-variant-numeric:tabular-nums}\n.goal small{font-size:12px;color:#28578d;border-left:1px solid #cedaea;padding-left:9px;margin-left:4px}\n.gearRow{display:grid;align-items:center;grid-template-columns:18% 1fr 8% 1fr;font-size:13px;min-height:clamp(40px,5.7vh,58px);padding-inline:6px;font-weight:600}\n.gearRow+.gearRow{border-top:1px solid #edf1f7}\n.gearRow b{color:#576881}\n.gearRow i{color:#788ba4;font-style:normal}\n.gearRow .icon,.goal .icon{width:21px;height:21px}\n@media(max-width:1250px){\n #card .rail .plate h3{font-size:13px}\n #card .rail .plate small{font-size:10px}\n #card .arrow{margin:0 3px}\n #card .type{font-size:11px;gap:1px}\n #card .type img{width:25px}\n .gearRow,.goal{font-size:12px}\n .plans button{font-size:11px}\n}\n@media(max-height:805px){\n #card .rail .content{padding-block:6px}\n #card .rail .compare:not(.top){margin-block:2px}\n #card .rail .foot{padding-top:4px}\n .passivePanel{margin-top:8px;padding:7px 10px}\n .passivePanel .plate{padding-bottom:5px}\n .goal{padding-block:5px}\n .gearRow{min-height:35px}\n}\n@media(max-width:1250px){.plans small{font-size:11px}}\n.passivePanel.dense{padding:8px 12px;container-type:size}\n.dense .plate{padding:0 0 5px}\n.dense .plate .chip{padding:3px 9px}\n.goalPair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:3px}\n.goalPair>span{display:flex;align-items:center;gap:5px;padding:5px 8px;border-radius:8px;background:#edf4ff;font-size:12px;font-weight:700}\n.goalPair b{margin-left:auto;white-space:nowrap}\n.goalPair img,.dense .gearRow img{height:18px;width:18px;border-radius:5px}\n.dense .equipmentScroll{flex:1;min-height:0}\n.dense .gearRow{min-height:clamp(28px,calc((100cqh - 61px) / 6 - .1px),44px);font-size:12px}\n.dense .equipmentScroll.moreAbove{--above:17px}\n.dense .equipmentScroll.moreBelow{--below:17px}\n@container (max-width:380px){\n .goalPair>span{font-size:11px;padding-inline:4px;gap:3px}\n .goalPair img{display:none}\n .dense .gearRow{font-size:11px;padding-inline:1px}\n}\n\n#skills .panel:has(.limits){grid-template-rows:auto auto auto auto auto minmax(0,1fr)}\n.limits,.why>div,.whyTitle,#reasonDialog .row{display:flex;align-items:center;gap:6px}\n.limits{font-size:12px;color:#50647c;justify-content:space-between;padding:5px 13px}\n.limits button{padding:5px 9px;color:#2158b3;background:#eff4ff;border-radius:7px}\n.why{padding:10px 12px;background:#fff8ec;border-radius:12px;margin:0 0 6px;font-size:13px;line-height:1.45;color:#25364c}\n.why .icon{width:21px;height:21px}\n.why strong{margin-left:auto;color:#935417}\n.why .math{font-weight:700;margin:7px 0 3px;color:#394e69}\n.why p,.equipmentScroll .why p{font-size:12px;color:#596273;padding:0;word-break:keep-all}\n.relax,#notice{background:#edf3ff;color:#2154ae;padding:9px;font-size:13px;width:100%;border-radius:10px}\n#mobileNav,#notice{display:none}\n#reasonDialog{border:0;color:#132842;border-radius:22px;padding:18px;width:min(420px,100%);max-width:100%}\n#reasonDialog::backdrop{background:#0a1f3d61;backdrop-filter:blur(3px)}\n#reasonDialog .row{justify-content:space-between;margin-bottom:12px}\n#reasonDialog h2{font-size:18px}\n#reasonDialog .row button{width:34px;height:34px;font-size:22px;color:#53647c;background:#f2f5f9}\n#reasonDialog form button{width:100%;padding:13px;background:#205de0;color:white;margin-top:9px}\n@media(max-width:1049px){\n body{min-width:0;min-height:510px}\n main.wrap{grid-template-rows:auto auto auto auto minmax(0,1fr);padding-bottom:9px}\n .wrap{width:min(96%,640px)}\n nav,.total p,.person small,.plans i,.plans small,.avatar,.title span img{display:none}\n header .wrap{height:40px}.logo{font-size:14px}.title{height:43px}.title h1{font-size:19px}\n .bar{display:grid;grid-template-columns:1fr auto;gap:5px;padding:9px 12px;min-height:60px;border-radius:14px}\n .person b,.total b,.total strong{font-size:15px}.person p,.total{font-size:11px}.total{min-width:0;padding-left:7px}\n .bar>.person:last-child,.plans{grid-column:1/-1;width:100%}\n .plans{gap:5px}.plans button{padding:6px 2px;justify-content:center;font-size:11px;word-break:keep-all}\n #mobileNav{display:flex;padding:3px;border-radius:12px;background:#e6edf9;margin-top:7px}\n #mobileNav button{flex:1;height:34px;color:#576883}\n #mobileNav [aria-pressed=true]{background:white;color:#1855b5}\n #notice:not([hidden]){display:block;background:#fff2dc;color:#8b4c0b;margin-top:6px;padding:8px 10px}\n .columns{grid-row:5;grid-template-columns:minmax(0,1fr)}\n #workspace[data-page=skills] :is(#ring,#card),#workspace[data-page=ring] :is(#skills,#card),#workspace[data-page=card] :is(#skills,#ring){display:none}\n .heading{min-height:39px}.heading h2{font-size:16px}.heading span{font-size:12px}\n .meterline{padding:7px 12px}.seg button{height:34px}\n .skill{padding:4px;grid-template-columns:minmax(0,1fr) 26px 27px 39%;font-size:12px;gap:2px}\n .skill.top{font-size:10px}.rowtxt{gap:4px}.rowtxt .icon{width:20px;height:20px}\n #actions{height:58px;gap:5px;padding:6px}\n #actions button,#actions .primary{min-width:0;flex:1;font-size:13px;padding:0}\n #actions .primary{flex:1.5}\n #card .rail{flex-basis:265px}\n #card .type{font-size:11px}.type img{max-width:30%}\n #card .rail .plate h3{font-size:12px;white-space:normal}\n #card .rail .plate small{white-space:nowrap}\n .passivePanel{flex:1 0 154px}\n #ring .slots{gap:3px}\n #reasonDialog{margin:auto auto 0;border-radius:22px 22px 0 0;padding-bottom:calc(17px + env(safe-area-inset-bottom))}\n #reasonDialog .why{padding:13px}#reasonDialog .why p{font-size:13px;line-height:1.6}\n #reasonDialog .relax{padding:13px}\n}\n@media(max-width:1049px){\n #card .why,#card .why+.relax{display:none}\n #card .passivePanel{min-height:0;flex:1 0 104px}\n .plans button{text-align:center;text-wrap:balance}\n}\n@media(max-width:380px){\n .plans button{font-size:10px;letter-spacing:-.055em}\n #card .rail .content{padding-inline:4px}\n #card .rail .compare:not(.top){padding-inline:2px}\n #card .rail .compare strong{left:0;width:10px;font-size:10px}\n #card .rail .compare>.option:first-child{padding-left:10px}\n #card .rail .compare:not(.single) .option:has(> .icon){grid-template-columns:15px minmax(0,1fr) 15px}\n #card .rail .option .icon,#card .rail .rank{width:15px;height:15px}\n #card .rail .compare:not(.top){font-size:10px}\n}\n@media(max-width:1049px){.equipmentScroll:has(.why):not(:has(.gearRow))::after{content:\"현재 조건에서 추가로 변경할 장비가 없어요.\";font-size:12px;color:#556982}}\n\n.order,#orderDialog a,#orderDialog button{color:#2258a9;background:#edf4ff;border-radius:8px;padding:6px 9px;font-weight:600;font-size:12px;text-decoration:none}\n#orderDialog{width:min(650px,95vw);max-height:80dvh;border:none;border-radius:18px;padding:20px;color:#192e4c;overflow:auto;scrollbar-width:none}\n#orderDialog::backdrop{background:#142a4959}\n#orderDialog .row,#orderDialog nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:5px}\n#orderDialog h2{font-size:17px}\n#orderDialog p{color:#576881;font-size:13px;line-height:1.6}\n#orderDialog nav{justify-content:flex-start;margin:12px 0}\n#orderBody article{display:grid;grid-template-columns:55px 1fr;border-top:1px solid #eaeef4;padding:12px 0;font-size:13px}\n#orderBody article div{display:flex;flex-wrap:wrap;gap:8px 14px}\n#orderBody small{color:#576881}\n:host{display:flex;flex-direction:column;font:14px/1.45 Pretendard,system-ui,sans-serif;color:#14263f;letter-spacing:-.04em;min-width:0}\n:host([hidden]){display:none}\n#workspace{flex:1;min-height:0;grid-row:auto}\n#summary,#actions,#mobileNav{flex:none}\n#actions{margin-top:8px;height:54px;border-top:1px solid #e0e7f3;background:white}\n.bar{min-height:0;padding:5px 12px;border-radius:12px;margin-top:4px}\n.score{color:white;padding:4px}\n.plans{display:flex;width:auto;flex:1}\n.plans button{flex:1;padding:4px 8px}\n.icon img{width:100%;height:100%;border-radius:inherit;object-fit:cover}\n.option .icon{width:21px;height:21px;display:inline-flex}\ndialog{margin:auto;width:min(500px,94vw);max-height:80dvh;border:0;border-radius:18px;padding:18px;color:#14263f}\ndialog::backdrop{background:#0a1f3d61}pre{white-space:pre-wrap;font:inherit}\n.whyText{color:#825219;background:#fff6e7;font-size:12px;padding:6px}\nbutton:disabled{opacity:.5;cursor:default}\n@media(max-width:1049px){.bar{display:flex;padding:3px;gap:3px}.plans{gap:3px}.plans button{line-height:1.35;font-size:11px;padding:4px;display:flex}.plans i,.plans small{display:none}.score{font-size:11px;max-width:75px}.heading h2{font-size:16px}}\n.goal .icon{margin-left:0}.goal b{margin-left:auto}\n.compare.single .option{justify-content:flex-start}\n#ring .slots .compare .option:has(>.icon){width:min(100%,111px)}\n#ring .slots .compare .option:not(:has(.icon)){text-align:left}\n#ring .slots .compare>.option:first-child{justify-content:flex-start}\n#ring .slots .compare>.option>strong{flex:0 0 14px;text-align:center}\n#ring .slots .compare:not(.single){grid-template-columns:minmax(0,1fr) 38px minmax(0,1fr);column-gap:clamp(5px,3cqi,16px)}\n#card .rail .compare:not(.top){min-height:30px}\n#card .rail .foot{margin-top:2px}\ndialog table{width:100%;font-size:12px;text-align:center}\n#ring .pair .equip.on,#card .type.on{transform:none}\n@media(max-height:870px),(max-width:1049px){\n #ring .slots{grid-template-rows:repeat(8,minmax(26px,1fr));gap:2px}\n #ring .pair .equip{min-height:57px;padding-block:4px}\n #ring .content{padding-block:6px}\n #ring .foot{margin-top:3px;padding-top:5px}\n #ring .heading,#skills .heading,#card .heading{min-height:40px}\n}\n@media(max-width:1049px){#card .rail{flex-basis:268px}#card .rail .compare:not(.top){padding-block:3px;margin-block:2px}#card .rank{width:17px;height:18px}#card .option .icon{width:17px;height:17px}}\n#ring .slots .compare>.option:first-child{justify-content:flex-end}\n#ring .slots .compare>.option>.option,#ring .slots .compare>.to>.option{width:min(100%,116px);justify-content:start}\n#ring .slots .compare:not(.single) .option:has(>.icon){grid-template-columns:21px minmax(0,1fr)}\n@media(max-width:1049px){\n #ring .slots .compare{padding:2px 4px;font-size:12px}\n #ring .slots .compare.single{grid-template-columns:14px 1fr 20px}\n #ring .slots .compare:not(.single){column-gap:5px;grid-template-columns:1fr 33px 1fr}\n #ring .slots .compare:not(.single) .option:has(>.icon){grid-template-columns:18px minmax(0,1fr);gap:3px}\n #ring .slots .compare .option .icon{width:18px;height:18px}\n #ring .slots{grid-template-rows:repeat(8,minmax(25px,1fr))}\n #ring .slots .compare:not(.single)>.option:first-child{padding-left:14px}\n #ring .slots .compare:not(.single)>.option:first-child>strong{left:2px}\n #ring .slots .compare .option{font-size:11px}\n #ring .plate{padding-block:4px}#ring .foot{font-size:12px}\n #card .rail .compare:not(.top){word-break:normal}\n #card .type img{object-fit:contain}\n #card .rail .compare .option>span:not(.icon){word-break:keep-all;overflow-wrap:anywhere}\n #card .rail .compare .option{min-width:0}\n}\n@media(max-width:380px){#card .rail .compare .option>span:not(.icon){word-break:normal}}\n@media(max-width:1049px){\n #actions{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.54fr) minmax(0,.8fr);padding:3px;gap:5px}\n #actions button{height:46px}\n}\n@media(max-width:1049px) and (max-height:460px){#actions button{height:40px}}\n@media(min-width:560px) and (max-width:1049px) and (max-height:480px){\n :host(#kjLoadout){display:grid;grid-template-columns:44% minmax(0,1fr);grid-template-rows:auto 50px minmax(0,1fr);column-gap:6px}\n #summary,#workspace{grid-column:1/-1}\n #summary{grid-row:1;display:flex;align-items:center}\n #summary .bar{flex:1;margin:0}\n #workspace{grid-row:3}\n #mobileNav,#actions{margin:0;align-self:center;height:46px;align-items:center}\n #mobileNav{grid-area:2/1}#actions{grid-area:2/2;background:none;border:none;padding:0}\n #skills,#skills .panel{display:flex;flex-direction:column}\n #skills .panel{flex:1}#skills .heading,#skills .meterline,#skills .meter{display:none}\n #skills .skill.top{height:23px;min-height:23px}\n #skillList{flex:1;min-height:0}\n}\n.plans .withReason{flex:1;min-width:0;display:flex;position:relative;background:white;border-radius:11px;color:#124eb4}\n.plans>button{min-width:0}\n.plans .withReason button.on{background:none;box-shadow:none;min-width:0}\n.plans .withReason button:hover{transform:none}\n.plans .withReason small{padding-right:110px;white-space:nowrap}\n.plans .withReason button.reasonLink{position:absolute;right:5px;bottom:3px;line-height:1.35;border:none;padding:3px 6px;background:#fff1d8;color:#8a4b09;font-size:11px;white-space:nowrap;border-radius:6px}\n@media(max-width:1049px){\n .plans .withReason{flex-direction:column;align-items:stretch;padding:2px}\n .plans .withReason button.reasonLink{position:static;flex:none;justify-content:center;padding:3px 1px;font-size:10px}\n}\ndialog{padding:0;border:0;border-radius:20px;overflow:hidden;width:min(496px,calc(100vw - 24px));height:min(600px,calc(100dvh - 36px));max-height:calc(100dvh - 36px);max-width:none;background:white;box-shadow:0 18px 65px #14274330}\ndialog[open]{display:flex;flex-direction:column}\ndialog>.heading,.dialogActions{display:flex;flex:none;align-items:center;gap:8px;padding:13px 18px;border-bottom:1px solid #e5ebf5;min-height:0}\ndialog .heading h2{margin:0;font-size:18px}\n.dialogActions{border-top:1px solid #e5ebf5;border-bottom:0}\n.dialogActions button{flex:1;min-height:39px;font-size:14px}\n.dialogActions button:first-child,.openPlan{background:#215dcf;color:white}\n.dialogBody{padding:15px 18px;min-height:0;flex:1;overflow:auto;scrollbar-width:none;overscroll-behavior:contain;word-break:keep-all;overflow-wrap:anywhere}\n.dialogBody::-webkit-scrollbar{display:none}\n.dialogBody.moreAbove{--a:15px}.dialogBody.moreBelow{--b:20px}\n.dialogBody{mask-image:linear-gradient(transparent,#000 var(--a,0px),#000 calc(100% - var(--b,0px)),transparent)}\n.report{display:grid;gap:10px;font-size:14px}\n.reportTitle,.problemName,.guideLine{display:flex;align-items:center;gap:7px}\n.reportTitle,.guideLine{justify-content:space-between}\n.problemName{font-size:16px}.problemName strong{margin-left:auto}\n.gap,.needed{font-size:12px;font-weight:700;background:#fff2dc;color:#83430b;padding:5px 9px;border-radius:8px}\n.problem,.reportGroup{border:1px solid #dce4f1;padding:14px;border-radius:14px}\n.formula{margin-top:12px;display:grid;grid-template-columns:repeat(4,1fr) 1.4fr;background:#f4f7fc;border-radius:10px;text-align:center;padding:9px 0}\n.formula small{display:block;font-size:12px;color:#546680}\n.estimate{border-left:1px solid #d8e1f0;color:#1959c5}\n.report h3{margin:15px 0 6px;font-size:14px}\n.report p,.constraints,.guideLine,.alternative div{font-size:13px;line-height:1.6;color:#475a72;margin:4px 0}\n.constraints{display:flex;gap:4px;flex-wrap:wrap}\n.constraints span{background:#f3f6fb;border-radius:6px;padding:3px 7px;font-size:12px}\n.alternative{background:#edf4ff;color:#184e9c;padding:12px;border-radius:10px}\n.openPlan{margin-top:7px;font-size:13px;padding:8px 11px}\n.reportGroup summary{cursor:pointer;font-weight:700}\n.guideLine,.guideCard{border-top:1px solid #eaf0f8;padding-top:8px;margin-top:8px}\n.guideLine b{flex:none}.guideLine span{text-align:right}\n@media(max-width:420px){.dialogBody,dialog>.heading,.dialogActions{padding:10px 12px}.problem,.reportGroup{padding:10px}.formula small{font-size:10px}.formula b{font-size:12px}}\n.dialogActions button{text-align:center}\n.plans.many .withReason small{display:none}\n.plans.many .withReason{flex-direction:column}\n.plans.many .withReason button.reasonLink{position:static;flex:none;align-self:center;padding:2px 4px}\n@media(max-width:1049px){.plans.many{overflow-x:auto;scrollbar-width:none}.plans.many>*{min-width:108px}}\n.bar .score{white-space:pre-line}\n.seg button span{display:inline-block;transform-origin:50% 100%;transition:transform .16s ease,font-weight .16s ease}\n.seg button:enabled:hover{box-shadow:none;transform:none}\n@media(hover:hover){.seg button:enabled:hover span{transform:scale(1.065);font-weight:850}}\n@media(prefers-reduced-motion:reduce){.seg button span{transition:none}}\n#ring .slots .unused{background:#fbfcfe;color:#c8d1de;font-weight:400}\n#ring .slots .unused strong{font-weight:500;color:inherit}\n#ring .slots .unused svg{width:12px;height:12px;stroke:currentColor;stroke-width:1.6;fill:none}\n#ring .slots .compare:not(.single)>.to{padding-left:clamp(3px,calc(22cqi - 58px),24px);min-width:0}\n#ring .slots .compare:not(.single)>.to>.option{min-width:0}\n\n.mobileStatus{color:#305981;text-align:center;font-size:12px;padding-block:4px;word-break:keep-all}\n#skillList .rate{display:block;color:#58708d;font-size:11px;line-height:1.3;font-weight:500}\n#skillList .skill:has(.rate) .level button{min-height:34px}\n#skills .skill.top span:last-child{white-space:nowrap}\n@media(max-width:380px){#skillList .rate{font-size:10px}#skillList .skill:has(.rate){font-size:11px}}\n.usageInfoBtn{font-size:12px;color:#476489;font-weight:600;line-height:1.4;padding:4px 0;background:none}\n.usageInfoBtn:hover{color:#1f5cbe}\n.usageInfo{font-size:14px;line-height:1.6;word-break:keep-all;color:#455b76}\n.usageInfo b{display:block;color:#18365e}\n.usageInfo p{margin:5px 0 14px}\n")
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

 html body .arcana-workspace-header>.arcana-class-rail,html body #arcanaMobileClassButton,html body #quickClass{display:none!important}
 html body.kinophone.starting .arcana-character-entry:has(#arcanaClassPrompt:not([hidden])){grid-template-columns:minmax(0,1fr)!important}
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
   min-height:0!important;width:0!important;
   flex:1!important;min-width:0!important;height:100%!important;padding:0 12px!important;font-size:14px!important;
   border:0!important;box-shadow:none!important;outline:none!important;background:transparent!important
 }
 .kj-search #arcanaPublicSearch button{
   position:static!important;margin:0 2px 0 0!important;
   flex:none!important;min-width:58px!important;height:24px!important;min-height:0!important;border:0!important;
   border-left:1px solid #e2e8f2!important;color:#1956ac!important;font-weight:700!important;background:none!important;border-radius:0!important
 }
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
 globalSkin.textContent+=' .kj-inline-plans{display:none}'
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
   if(body.classList.contains('report'))dialogBox.append(box('dialogActions',btn('텍스트 복사',()=>C.copyGuideText(),'chip'),btn('이미지 저장',()=>C.saveGuideImage(),'chip')))
   area.addEventListener('toggle',()=>fade(area),true)
   requestAnimationFrame(()=>fade(area))
   dialogBox.showModal()
 }
 function switchPage(k){
   page=workspace.dataset.page=k
   ;[...nav.children].forEach((n,i)=>n.setAttribute('aria-pressed',String(['skills','ring','card'][i]===k)))
   requestAnimationFrame(measure)
 }
 for(const [key,label] of [['skills','스킬'],['ring','장신구'],['card','아르카나']])nav.append(btn(label,()=>{
   if(key==='ring'&&result()){selectChangedAccessory();ringView()}
   switchPage(key)
 }))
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
   for(const el of view.querySelectorAll('#skillList,#passiveList,#ring,#card,.equipmentScroll'))fade(el)
 }
 const desktop=matchMedia('(min-width:1050px)')
 desktop.addEventListener('change',refreshView)
 const trigger=id('CharacterSummary'),details=id('CharacterDetails')
 const searchBox=id('PublicSearch').closest('.arcana-import-controls')
 const toolbar=document.querySelector('.arcana-workspace-header')
 const searchHome=document.createComment('Character lookup position')
 searchBox.before(searchHome)
 const wideScreen=matchMedia('(min-width:1001px), (min-width:761px) and (pointer:fine)')
 // Keep the internal class state available to imports without offering a manual picker.
 id('ClassPrompt').textContent='분석할 캐릭터를 조회해 주세요.'
 for(const el of [toolbar.querySelector('.arcana-class-rail'),id('MobileClassButton')]){
   el.hidden=true
   el.inert=true
   el.style.setProperty('display','none','important')
 }
 const entry=searchHome.parentElement.closest('.arcana-character-entry')
 const clearQuick=()=>{
   entry.querySelector('#quickClass')?.remove()
   if(document.body.classList.contains('kinophone')&&!id('ClassPrompt').hidden)entry.style.setProperty('grid-template-columns','minmax(0,1fr)','important')
   else entry.style.removeProperty('grid-template-columns')
 }
 const watchQuick=new MutationObserver(clearQuick)
 watchQuick.observe(entry,{childList:true})
 watchQuick.observe(id('ClassPrompt'),{attributes:true,attributeFilter:['hidden']})
 clearQuick()
function installLookup(container,controls,mine,form,board=false){
 const style=document.createElement('style')
 style.textContent=`
 html body #kjChoice, html body #dvPicker, html body #lookupNotice, html body #arcanaImportDialog:not(.is-carousel){
  box-sizing:border-box!important;width:min(340px,calc(100vw - 20px))!important;max-width:340px!important;min-width:0!important;
  height:fit-content!important;max-height:calc(100dvh - 28px)!important;overflow:auto!important;scrollbar-width:none!important;
  margin:auto!important;inset:0!important;position:fixed!important;transform:none!important;padding:18px!important;
  background:#fff!important;color:#142842!important;border:0!important;border-radius:21px!important;box-shadow:0 18px 56px #071c4238!important
 }
 html body :is(#kjChoice,#dvPicker,#lookupNotice,#arcanaImportDialog)::backdrop{background:#0b1e3d55!important;backdrop-filter:blur(5px)}
 html body :is(#kjChoice,#dvPicker,#lookupNotice,#arcanaImportDialog)::-webkit-scrollbar{display:none}
 html body :is(#kjChoice,#dvPicker,#lookupNotice,#arcanaImportDialog):not([open]){display:none!important}
 html body #kjChoice h2, html body #dvPicker h2, html body #lookupNotice h2,html body #arcanaImportDialog:not(.is-carousel) section>header{
 display:flex!important;flex-flow:row!important;justify-content:space-between!important;align-items:center!important;height:auto!important;min-height:34px!important;margin:0 0 16px!important;padding:0!important;font:bold 18px/1.35 inherit;color:#142842!important;font-size:18px!important;border:0!important;background:none!important}
 html body #arcanaImportDialog:not(.is-carousel) #arcanaImportTitle{font-size:17px!important;margin:0!important}
 html body #kjChoice .kjX,html body #dvClose,html body #arcanaImportDialog:not(.is-carousel) #arcanaImportClose,html body #lookupNotice #noticeClose{
 position:static!important;flex:none!important;display:grid!important;place-items:center!important;box-sizing:border-box!important;
 width:34px!important;height:34px!important;min-width:34px!important;min-height:34px!important;border-radius:50%!important;background:#eff4fb!important;color:#122642!important;font-size:22px!important;padding:0!important;border:none!important;line-height:1!important}
 html body #kjChoice .kjFields{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:10px!important;padding:0!important;width:100%!important;height:auto!important;margin:0!important;background:none!important;border:0!important}
 html body #kjChoice :is(#arcanaImportOpen,#dvMine),html body #kjChoice form{
 box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;
 border:0!important;width:100%!important;min-width:0!important;max-width:100%!important;height:46px!important;min-height:46px!important;margin:0!important;padding:0!important;border-radius:12px!important;gap:6px!important;position:relative!important;
 background:radial-gradient(ellipse at 95% 115%,#46bdfd,transparent 44%),linear-gradient(105deg,#1742b8,#0776f3)!important;color:white!important;font-size:15px!important;font-weight:700!important}
 html body #kjChoice form{background:#fff!important;border:1px solid #cfdaea!important;overflow:hidden!important}
 html body #kjChoice form:focus-within{border-color:#2779f6!important}
 html body #kjChoice form input{box-sizing:border-box!important;padding:0 0 0 11px!important;min-width:0!important;width:0!important;flex:1!important;height:100%!important;border:none!important;background:none!important;color:#142842!important;font-size:16px!important;box-shadow:none!important;outline:none!important}
 html body #kjChoice form button{position:static!important;width:62px!important;min-width:0!important;padding:0!important;height:24px!important;min-height:0!important;background:none!important;border:none!important;border-left:1px solid #dae3f1!important;border-radius:0!important;font-size:14px!important;font-weight:700!important;color:#155bbe!important}
 #kjChoice button:after,#kjChoice button:before{content:none!important}
 html body button#kjSwitch{flex:none!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:5px!important;white-space:nowrap!important;font-weight:700!important;color:#1856ad!important;background:white!important;border:1px solid #cedcf1!important;border-radius:11px!important;box-sizing:border-box!important;font-size:13px!important;height:38px!important;min-height:0!important;width:auto!important;padding:0 13px!important;letter-spacing:-.045em!important}
 html body #kjSwitch svg,#kjChoice svg{width:17px;height:17px;flex:none}
 html body #kjSwitch:hover{background:#eaf3ff!important}
 html body #dvMembers button{display:flex;gap:9px;align-items:center;width:100%;padding:12px 8px;background:#f4f7fc;border:0;border-radius:10px;color:#123865;font-size:14px;margin:5px 0}
 html body #arcanaImportDialog:not(.is-carousel)>section{padding:0!important;margin:0!important;width:100%!important;border:none!important;height:auto!important;min-height:0!important;box-shadow:none!important}
 html body #arcanaImportDialog:not(.is-carousel) #arcanaImportStatus:not(:empty):not(:has(.kj-refresh-card)),html body #lookupNotice #status{display:block!important;background:linear-gradient(110deg,#173761,#2169c8)!important;color:white!important;border-radius:14px!important;padding:16px!important;margin:0!important;line-height:1.55!important;font-size:14px!important}
 html body #lookupNotice #status[data-busy=true]:after,html body #arcanaImportDialog #arcanaImportStatus[data-working=true]:not(:has(.kj-refresh-card)):after{content:'';display:block;border-radius:9px;height:5px;margin-top:14px;background:linear-gradient(90deg,#ffffff40 25%,#75dfff 50%,#ffffff40 75%) 0/200%;animation:kjBar 1.6s infinite linear}
 @keyframes kjBar{to{background-position:-200%}}
 html body #arcanaImportDialog #arcanaImportStatus:has(.kj-refresh-card){padding:0!important;margin:0!important}
 html body #arcanaImportDialog .kj-refresh-card{display:grid!important;grid-template-columns:1fr 1fr;gap:6px;width:100%}
 html body #arcanaImportDialog .kj-refresh-card>*{grid-column:1/-1}
 html body #arcanaImportDialog .kj-refresh-hero{display:grid!important;gap:10px;background:linear-gradient(110deg,#173761,#2169c8)!important;color:#fff!important;border-radius:14px!important;padding:14px!important}
 html body #arcanaImportDialog .kj-refresh-line{display:flex;justify-content:space-between;gap:5px;font-size:12px}
 html body #arcanaImportDialog .kj-refresh-line:first-child{font-size:16px}
 html body #arcanaImportDialog .kj-refresh-group{grid-column:auto;border-radius:9px;background:#eff5fc;color:#173c71;padding:10px;margin:0}
 html body #arcanaImportDialog .kj-refresh-track{display:block;height:5px;background:#fff4;border-radius:7px;overflow:hidden}
 html body #arcanaImportDialog .kj-refresh-track span{display:block;background:#76dfff;height:100%}
 html body #arcanaImportDialog .kj-refresh-track:not([aria-valuenow]){background:linear-gradient(90deg,#ffffff40 25%,#75dfff 50%,#ffffff40 75%) 0/200%;animation:kjBar 1.6s infinite linear}
 @media(max-width:1000px){html body button#kjSwitch{font-size:12px!important;height:34px!important;padding:0 9px!important}}
 @media(max-width:365px){html body button#kjSwitch{font-size:11px!important;padding:0 6px!important}#kjSwitch svg{display:none}}
 `
 style.textContent=style.textContent.replaceAll('html body ', 'html body:is(body,#kjPriority#kjPriority#kjPriority#kjPriority#kjPriority) ')
 document.head.append(style)
 const dialog=document.createElement('dialog'),switcher=document.createElement('button')
 dialog.id='kjChoice';dialog.setAttribute('aria-labelledby','kjChoiceTitle')
 dialog.innerHTML='<h2><span id="kjChoiceTitle">다른 캐릭터 조회</span><button type="button" class="kjX" aria-label="닫기">×</button></h2>'
 const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="'+d+'"/></svg>'
 switcher.id='kjSwitch';switcher.type='button';switcher.setAttribute('aria-haspopup','dialog')
 switcher.innerHTML=icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6')+'<span>다른 캐릭터 조회</span>'
 container.append(switcher)
 controls.classList.add('kjFields');dialog.append(controls);document.body.append(dialog)
 mine.insertAdjacentHTML('afterbegin',icon('M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2'))
 switcher.onclick=()=>{dialog.showModal();mine.focus({preventScroll:true})}
 const close=()=>dialog.close()
 dialog.querySelector('button').onclick=close
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}})
 mine.addEventListener('click',close,true)
 form.addEventListener('submit',()=>{const input=form.querySelector("input");if(!board&&!/^[가-힣a-zA-Z0-9]{1,20}\s*\[\s*[가-힣]{1,12}\s*\]$/.test(input.value.normalize("NFKC").trim()))return;input.blur();close()},true)
 for(const [el,radius] of [[dialog,21],[switcher,11],[mine,12],[form,12],[dialog.querySelector('button'),20]])el.style.setProperty('border-radius',radius+'px','important')
 return switcher
}
 const change=installLookup(toolbar,searchBox,id('ImportOpen'),id('PublicSearch'))
 const ref=id('Refresh'), importer=A.characterImport
 const important=(el,k,v)=>el?.style.setProperty(k,v,'important')
 
 important(trigger,'align-items','center')
 important(trigger,'height','42px')
 important(trigger,'gap','8px')
 important(id('CharacterName'),'font-size','clamp(19px,5.7vw,23px)')
 important(id('CharacterName'),'line-height','1.3')
 important(ref,'border-radius','11px')
 important(ref,'height','39px')
 important(ref,'min-height','0')
 important(toolbar,'column-gap','10px')
 const spin=ref.querySelector('svg')?.outerHTML||''

 // Recheck on resume and while the screen is visible. Never infer maintenance from a failed request.
 let inMaintenance=false
 async function readMaintenance(){
   if(document.hidden||readMaintenance.busy)return
   readMaintenance.busy=true
   const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),6500)
   try{
     const cfg=await window.KinojoSupabaseClientCore.ensureConfig()
     const r=await fetch(cfg.url+'/rest/v1/rpc/kj_aion_feed',{method:'POST',headers:{apikey:cfg.publishableKey,'Content-Type':'application/json'},body:'{}',signal:ac.signal})
     if(!r.ok)return
     const data=await r.json()
     if(typeof data.blocked!=='boolean'||data.blocked===inMaintenance)return
     inMaintenance=data.blocked
     importer.updateRefresh()
   }catch{}finally{clearTimeout(timer);readMaintenance.busy=false}
 }
 document.addEventListener('visibilitychange',readMaintenance)
 setInterval(readMaintenance,120000)
 setTimeout(readMaintenance,0)
 importer.updateRefresh=function(){
   const state=trigger.dataset.sync,ready=state==='ready'
   ref.toggleAttribute('data-current',ready&&!inMaintenance)
   if(ready&&!inMaintenance)important(ref,'display','none');else ref.style.removeProperty('display')
   important(trigger,'display','flex')
   important(trigger,'padding','0')
   important(trigger,'border','0')
   important(trigger,'margin','0')
   important(trigger,'gap','8px')
   const icon=trigger.querySelector('.sync-icon')
   for(const prop of ['width','height','min-width','min-height'])important(icon,prop,'var(--kj-icon)')
   if(inMaintenance){ref.disabled=true;ref.title='게임 서버 점검 중';ref.textContent='점검 중';ref.setAttribute('aria-label',ref.title);return}
   ref.disabled=ready||state==='checking'
   ref.title=ready?'최신 상태':state==='checking'?'확인 중':state==='changed'?'새 정보 적용':'공식 정보 다시 확인'
   ref.innerHTML=ready?'✓　최신 상태':state==='checking'?'확인 중':spin+'최신화'
   if(importer.request?.inline && !importer.request.done && !importer.retry){ref.disabled=true;ref.textContent='확인 중'}
   else if(state==='failed'||state==='stored'){ref.textContent='↻ 재시도';ref.title='다시 확인'}
   ref.setAttribute('aria-label',ref.title)
 }
 const importStatus=id('ImportStatus')
 new MutationObserver(()=>{importStatus.dataset.working=String(/확인하고|불러오고|중입니다|찾고/.test(importStatus.textContent))}).observe(importStatus,{childList:true,subtree:true})
 globalSkin.textContent+=`
 html body.arcana-kinojo-synced .arcana-page header.arcana-workspace-header:has(#kjSwitch){display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:center!important;gap:9px 4px!important;background:#f4f6fb!important}
 html body #kjSwitch{grid-column:2!important;grid-row:1!important}
 html body.arcana-kinojo-synced .arcana-workspace-header:has(#kjSwitch)>h1{grid-area:1/1!important;min-width:0!important;letter-spacing:-.06em!important;font-size:clamp(16px,5.1vw,23px)!important;white-space:nowrap!important}
 html body.arcana-kinojo-synced .arcana-workspace-header:has(#kjSwitch)>.arcana-character-entry{grid-column:1/-1!important}
 html body.arcana-kinojo-synced .arcana-page #arcanaCharacterSummary#arcanaCharacterSummary[data-sync]{
 display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;min-width:0!important;padding:0!important;min-height:42px!important}
 html body #arcanaCharacterSummary#arcanaCharacterSummary[data-sync]::before,html body #arcanaCharacterSummary#arcanaCharacterSummary[data-sync]::after,html body #arcanaCharacterSummary#arcanaCharacterSummary[data-sync] span:not(#arcanaCharacterName){display:none!important;content:none!important}
 html body #arcanaCharacterSummary#arcanaCharacterSummary[data-sync] #arcanaCharacterName{font-size:clamp(19px,5.7vw,23px)!important;font-weight:800!important;line-height:1.3!important;letter-spacing:-.05em!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
 html body #arcanaCharacterSummary#arcanaCharacterSummary[data-sync] img.sync-icon:not([hidden]){width:var(--kj-icon)!important;height:var(--kj-icon)!important;flex:none!important}
 html body #arcanaRefresh#arcanaRefresh#arcanaRefresh:not([hidden]){border-radius:11px!important;height:39px!important;min-height:0!important;width:auto!important;min-width:88px!important;padding:0 11px!important;font-size:13px!important;white-space:nowrap!important}
 html body #arcanaRefresh#arcanaRefresh#arcanaRefresh:disabled{opacity:1!important;background:#ffffff0e!important;border:1px solid #ffffff38!important;color:#d4e4f8!important;animation:none!important;cursor:default!important;box-shadow:none!important}
 html body #arcanaRefresh#arcanaRefresh:disabled:before,html body #arcanaRefresh#arcanaRefresh:disabled:after{display:none!important}
 html body .arcana-workspace-header .kj-welcome{box-sizing:border-box;grid-column:1/-1!important;background:linear-gradient(108deg,#172f55,#225ab1);color:#fff;font-size:18px;font-weight:750;align-items:center;height:65px;border-radius:17px!important;padding:0 16px}
 html body .arcana-workspace-header .kj-welcome:not([hidden]){display:flex!important;justify-content:space-between}
 html body .kj-welcome small{font-size:13px;opacity:.66;border:1px solid #ffffff50;border-radius:11px!important;padding:9px 16px}
 @media(min-width:1001px){html body.arcana-kinojo-synced .arcana-page header.arcana-workspace-header:has(#kjSwitch){column-gap:16px!important}html body .arcana-workspace-header #kjSwitch{justify-self:end!important}}
 `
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
 let measureFrame;const ro=new ResizeObserver(()=>{cancelAnimationFrame(measureFrame);measureFrame=requestAnimationFrame(measure)})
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
 function skillView(){
   // Analysis can switch tabs without rebuilding the source rows first.
   if(list.hidden!==pass)T.render()
   const active=S.targetSkillLevels||{},ps=selected(),count=x=>Object.keys(x).length
   const {total,used,shared,effective}=budget(active,ps,false),m=result()
   const info=box('meterline',btn('목표 스킬 '+(count(active)+count(ps))+'개',()=>detail('기본 투자 스킬',id('SkillBasis').querySelector('.arcana-skill-basis-panel').cloneNode(true)),'basis'),node('span','subtle',m?'분석 결과':'목표 설정'))
   const bar=node('i');bar.style.width=Math.min(100,(used+shared)*100/Math.max(1,total))+'%'
   const seg=box('seg')
   for(const p of [false,true])seg.append(btn((p?'패시브':'액티브')+' · '+count(p?ps:active),()=>{if(pass!==p){pass=p;T.render();skillView()}},'',pass===p))
   if(!m&&effective!==ps){
     seg.lastChild.textContent='패시브 · 목표 조정';seg.lastChild.style.color='#ac410e'
   }
   decorateLabels(seg)
   const cols=box('skillCols')
   const head=heading('스킬 선택',node('span','', '사용 '+(used+shared)+'/'+total+'점 · 남은 '+(total-used-shared)+'점'))
   for(const kind of split.matches?[false,true]:[pass])renderSkills(kind)
   function renderSkills(pass){
   const list=scroller(part(pass&&split.matches?'passiveList':'skillList'));list.setAttribute('aria-label',pass?'패시브 스킬':'액티브 스킬')
   const kind=Number(pass);list.addEventListener('scroll',()=>offset[kind]=list.scrollTop)
   const lines=[...(pass?passList:document.getElementById('arcanaTargetSkillList')).querySelectorAll('.kj-line')]
   const policy=pass&&usageFor(),rates=new Map(),group=popularGroup(ps)
   if(policy){
     const caption=group.skill?(group.rows.length?group.skill+' '+group.level+' 기준 · '+group.rows.length+'명':'조합 없음 · 전체 '+policy.n+'명'):'PvE '+policy.n+'명 · '+pveDate.slice(5).replace('-','.')
     const source=btn(caption+' ⓘ',()=>{
       const title=A.classService.getName(S.currentClassKey)+' 패시브 채택률'
       detail(title,box('usageInfo',
         node('b','','아인포 한국 서버 순위 · PLAYNC 장비와 스킬 · '+pveDate),
         node('p','','클래스별 전투력 상위 100명 중 최근 30일 이내 기록이 있고, 장비 14부위와 패시브 10종을 확인한 '+policy.n+'명을 집계했어요.'),
         node('p','','주무기에 PvE 피해 증폭이 있고 장비 기본 옵션과 착용 칭호 효과에 PvP가 없는 경우만 포함했어요. 어비스 장비나 확인되지 않은 부위가 있으면 제외했어요.'),
         node('b','','스킬 이름 아래 · 장비 채용률'),
         node('p','','장비 채용률은 12월 23일 별도 표본 '+policy.wornN+'명의 방어구와 장신구 총 '+policy.wornN*10+'부위 기준이에요. 레벨 통계에는 이 표본을 합치지 않아요.'),
         node('b','','목표 우선순위'),
         node('p','','액티브 20레벨을 먼저 확보하고 남은 액티브 목표를 유지한 상태에서 패시브 최대치를 계산해요. 패시브끼리 충돌하면 높은 목표부터 배정해요. 빨간 목표는 표시된 최대치로 계산하며 입력값은 유지해요.'),
         node('b','','인기 레벨과 채택률'),
         node('p','',group.skill?group.skill+' '+group.level+'레벨과 일치하는 '+group.rows.length+'명 / 전체 '+group.pool.length+'명':'목표를 입력하면 같은 레벨을 채택한 사람들의 조합을 보여줘요.'),
         node('p','','목표가 가장 높은 패시브와 레벨이 일치하는 사람들만 골라 다른 스킬의 인기 레벨과 채택률을 계산해요. 목표가 같으면 먼저 입력한 스킬을 기준으로 삼아요.'),
         node('p','','기준 스킬 자체는 클래스 전체 '+policy.n+'명 기준이에요. 일치하는 조합이 없을 때도 전체 기준을 쓰고 상단에 표시해요.'),
         node('p','','이 클래스에서 가장 많이 채택한 레벨이에요. 동률이면 높은 레벨을 표시해요. 숫자를 누르면 목표에 입력되며, 현재 범위를 벗어난 숫자는 흐리게 표시돼요.'),
         node('b','','입력칸 옆 · 레벨 채택률'),
         node('p','','해당 표본 중 입력한 레벨과 정확히 일치하는 비율이에요. 빈칸의 최대치는 다른 목표를 모두 유지하고 장비와 반지를 변경할 수 있을 때의 값이에요.'),
         node('p','','선택한 목표를 달성할 수 있는지는 분석 결과에서 확인해 주세요.')))
     },'usageInfoBtn')
     source.setAttribute('aria-label',caption+' · 패시브 채택률 기준 보기')
     info.lastChild.replaceWith(source)
   }
   if(policy){
     for(const l of lines)rates.set(l,{count:policy.worn[l.querySelector('button').dataset.skill]||0,total:policy.wornN*10})

   }
   // Keep the original usage rank when bringing analyzed skills into view.
   const ranked=lines.map((line,index)=>({line,index,row:metaRow(line.querySelector('button[data-skill]')?.dataset.skill)}))
   if(m)ranked.sort((a,b)=>Number(!!b.row)-Number(!!a.row))
   for(const {index,line,row} of ranked){
     const opts=[...line.querySelectorAll('button[data-skill]')];if(!opts.length)continue
     const name=opts[0].dataset.skill,now=S.importedCharacter.rows.find(x=>x.name===name)?.official
     const expected=row?.finalLevel
     const values=box('level')
     const rate=rates.get(line)
     const rank=rate?index+1:0
     const label=box('rowtxt',icon(name),node('span','',name))
     if(rate){
       const pct=+(rate.count*100/rate.total).toFixed(1)+'%'
       label.lastChild.append(node('small','rate',(rank?rank+'순위 · ':'')+pct))
       label.title='PvE 장비 채용률 '+rate.count+' / '+rate.total+'부위 · 2026.12.23'
     }
     if(pass)numberField(name,values,active,ps,m,group,effective)
     else for(const orig of opts){
       const n=+orig.dataset.level,b=btn(n,()=>{if(m)A.app.resetRecommendation();choose(name,n,pass)},'',(pass?ps:active)[name]===n)
       b.disabled=orig.disabled;b.setAttribute('aria-label',orig.getAttribute('aria-label'));b.title=orig.title
       b.dataset.level=n;b.dataset.skill=name
       if(opts.length===1)b.style.width='100%'
       b.append(node('small','',orig.querySelector('small')?.textContent||'—'));values.append(b)
     }
     const before=node('span','muted',now??'—')
     const after=node('span',expected>now?'inc':expected<now?'dec':'',expected??'—')
     if(row)after.title=name+' · 현재 '+(now??'—')+' → 예상 '+expected
     list.append(box(row?'skill analyzed':'skill',label,before,after,values))
   }
   const column=box('skillCol',box('skill top',node('span','',policy?'스킬명 · 장비 채용률':'스킬명'),'현재',node('span','','예상'),pass?box('numericHead',...['인기','목표 입력','채택률'].map(t=>node('span','',t))):node('span','','목표 레벨 (채택률)')),list)
   cols.append(column)
   requestAnimationFrame(()=>{list.scrollTop=offset[kind];fade(list)})
   }
   layoutSkills(head,info,box('meter',bar),seg,cols)
 }
 skin.textContent+=`
 #workspace[data-page=skills] #skills:has(>.panel:first-child),
 #skills:has(>.panel:first-child){grid-template-rows:minmax(0,1fr);container-type:inline-size}
 #skills .level.numeric,#skills .numericHead{display:grid;grid-template-columns:31% 69%;align-items:center;min-width:0;gap:0;padding:0;background:transparent}
 #skills .numericHead{grid-template-columns:31% 39% 30%;white-space:nowrap}
 #skills .level.numeric .popular{width:100%;height:38px;padding:0;font-size:14px;font-weight:650;color:#506987;background:none;box-shadow:none;font-variant-numeric:tabular-nums}
 #skills .level.numeric .popular:enabled:hover{color:#075dde;text-decoration:underline;text-underline-offset:3px;transform:none}
 #skills .level.numeric .popular:disabled{opacity:1;color:#9dadc3}
 #skills .goalPairInput{display:grid;grid-template-columns:56% 44%;align-items:center;padding:3px 1px 3px 3px;background:#edf3fc;border-radius:10px}
 #skills .skillCol:has(.numericHead){container-type:inline-size}
 #skills .skill.top .numericHead>span{text-align:center}

 @container (max-width:310px){
 #skills .skill:has(.numeric) .rowtxt{font-size:11px;gap:3px}
 #skills #skillList .skill:has(.numeric) .rate{white-space:nowrap;font-size:9px;letter-spacing:-.05em}
 #skills .skill:has(.numeric) .rowtxt .icon{width:16px;height:16px}
 #skills .skill:has(.numericHead)>span:first-child{font-size:9px}
 }
 @container (max-width:370px){
   #skills .skill:has(.numeric,.numericHead){grid-template-columns:minmax(0,1fr) 28px 28px minmax(131px,42%);gap:2px;padding-inline:5px}
   #skills .numericHead{font-size:10px}
   #skills .goalNum::placeholder,#skills .goalPct{font-size:10px}
   #skills .level.numeric .popular{font-size:13px}
 }
 .goalNum{min-width:0;width:100%;height:32px;border:1px solid #d6e2f4;border-radius:7px;background:white;outline:none;text-align:center;font:700 15px system-ui;color:#1159d9;padding:0}
 .goalNum::placeholder{color:#536f94;font:600 12px system-ui;letter-spacing:-.04em}
 .goalNum:focus{border-color:#176eff;box-shadow:0 0 0 2px #1976ff22}
 .goalPct{font-size:12px;font-weight:600;color:#305b96;white-space:nowrap}
 .goalNum[aria-invalid=true],.goalNum[aria-invalid=true]+span{color:#b03d0c;border-color:#ef9455}
 @media(max-width:480px){.goalNum::placeholder,.goalPct{font-size:10px}}

 #skills .meterline{display:grid;grid-template-columns:1fr auto auto auto;gap:0 12px;padding:5px 12px;align-items:center;white-space:nowrap}
 #skills .meterline h2{margin:0;font-size:16px;letter-spacing:-.05em}
 #skills .meterline .points{font-size:12px;font-weight:600;color:#526681;text-align:right}
 #skills .meterline .basis{padding:4px 0}
 #skills .meterline>:last-child{text-align:right}
 @media(min-width:560px) and (max-width:1049px) and (max-height:480px){
   #skills .meterline{display:none}
 }
 @container (max-width:455px){
   #skills .meterline{grid-template-columns:auto 1fr;column-gap:5px;padding:4px 9px}
   #skills .meterline h2{font-size:15px}
   #skills .meterline .points{grid-area:1/2}
   #skills .meterline>:nth-child(2){justify-self:start}
   #skills .meterline :is(.basis,.usageInfoBtn){padding:3px 0}
 }
 `
 function layoutSkills(head,info,meter,seg,cols){
   const [title,points]=head.children
   points.className='points'
   info.prepend(title)
   info.lastElementChild.before(points)
   if(split.matches){
     Array.from(seg.children).forEach((b,i)=>cols.children[i].prepend(node('b','groupName',b.textContent)))
     left.replaceChildren(box('panel dualSkills',info,meter,cols))
   }else left.replaceChildren(box('panel',info,meter,seg,...cols.firstChild.children))

 }
 function option(str,ring){
   const el=box('option'),match=String(str||'').match(/^(.+?)\s*\+(\d+)$/)
   if(!match){el.textContent=str||'—';return el}
   el.append(icon(match[1]),node('span','optionName',match[1]))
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
     const extra=item?.extraIndex??(G.ringPlan(item,item?.capacity).expanded?item.capacity-1:-1)
     return {from,added:from==='확장 슬롯'||j===extra,to:change?.to||from,status:change?'변경':'유지'}
   }).sort((a,b)=>Number(a.added)-Number(b.added))
 }
 const refItem=k=>C.recommendedItem(k,C.rankedSet())
 const changes=rows=>rows.filter(x=>x.status==='변경'||x.status==='자유 선택'&&x.from!=='—').length
 const accessories={ear:['Earring1','Earring2'],neck:['Necklace'],ring:keys}
 let accessory='ring',earIndex=0,accessoryOwner
 function selectChangedAccessory(groups=[accessory,'ring','ear','neck']){
   for(const group of new Set(groups)){
     const current=group==='ring'?ri:group==='ear'?earIndex:0
     const changed=accessories[group].map((key,i)=>changes(group==='ring'?rowsFor(true,i):accessoryRows(key)))
     const index=changed[current]?current:changed.findIndex(Boolean)
     if(index<0)continue
     accessory=group
     if(group==='ear')earIndex=index
     if(group==='ring')ri=index
     middle.scrollTop=0
     return
   }
 }
 function accessoryRows(key){
   const eq=equipped(),edits=(result()?.edits||[]).filter(e=>e.part===G.gearNames[key])
   const skills=(eq.gear?.[key]||[]).map(x=>({from:fmt(x),added:!!x.added}))
   const attrs=(eq.stats?.[key]||[]).map(x=>({from:[x.name,x.value].filter(v=>v!=null).join(' '),added:!!x.added,stat:true}))
   const rows=skills.concat(attrs).sort((a,b)=>Number(a.added)-Number(b.added))
   for(const edit of edits){
     const added=edit.from.endsWith(' (추가 슬롯)')
     const from=edit.from.replace(/ \([^()]+\)$/,'')
     const row=rows.find(r=>!r.to&&r.from===from&&r.added===added)
     if(row){row.to=edit.to;row.status='변경'}
   }
   return rows
 }
 // 영혼 결속 재료 현자의 돌: 계시 (536900001), included for the offline WebView.
 // https://aion2pedia.com/ko/db/item/536900001/
 const soulStone='data:image/webp;base64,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'
 function comparisons(isRing,index,gearKey){
   const m=result(),rows=gearKey?accessoryRows(gearKey):rowsFor(isRing,index),type=S.arcanaTypes[index],title=node('h3','',gearKey?G.gearNames[gearKey]:isRing?'반지 '+(index+1):currentName(type))
   const before=isRing&&!gearKey?equipped().ringItems?.[keys[index]]?.capacity:0
   if(!isRing&&m&&refItem(type).changed)title.append(node('span','arrow','›'),node('b','blue',refItem(type).name))
   const caption=isRing?'각인 '+(before&&before<rows.length?before+' → ':'')+rows.length+'칸':'성장 포인트 '+rows.reduce((n,x)=>n+Math.max(0,Number((m?x.to:x.from)?.match(/\+(\d+)$/)?.[1]||0)-1),0)+' / 5'
   const content=box('panel content',box('plate',title,node('small','',caption)))
   if(gearKey&&!rows.length){
     content.querySelector('.plate small').textContent=''
     content.append(node('p','accessoryEmpty','확인된 장신구 옵션이 없습니다.'))
     return content
   }
   if(m)content.append(box('compare top',node('span','','현재 옵션'),node('span'),node('span','','추천 옵션')))
   const area=isRing?box('slots'):content
   for(const [j,r] of rows.entries()){
     const num=node('strong','',j+1),old=r.stat?box('option',r.from):option(r.from,isRing)
     if(r.added){
       const stone=node('img','soulStone')
       stone.src=soulStone;stone.alt='';stone.width=18;stone.height=18
       num.title=(j+1)+'번 · 영혼 결속 추가 슬롯 · 현자의 돌: 계시'+(r.from==='확장 슬롯'?' 필요':' · 계승 시 사라지는 옵션')
       num.className='extraSlot';num.setAttribute('role','img');num.setAttribute('aria-label',num.title)
       num.replaceChildren(stone)
     }
     if(!m){area.append(box('compare single',num,old,node('span')));continue}
     const change=r.status==='변경'||r.status==='자유 선택'&&r.from!=='—'
     const next=r.stat&&!change?box('option',r.from):option(r.status==='자유 선택'?'자유 선택':r.to||r.from,isRing)
     area.append(box('compare'+(change?' diff':''),box('option',num,old),box('tag',change?'변경':r.status==='확인 필요'?'확인':'유지'),box('to',next)))
   }
   if(isRing){
     for(let i=rows.length;i<8;i++)area.append(inactiveSlot(i+1))
     content.append(area)
   }
   const n=changes(rows)
   content.append(box('foot',node('b','',!m?'장착 중':!isRing&&refItem(type).changed?'세트 변경':n?isRing?'각인 변경':'새로 제작':'현재 구성 유지'),node('span',n?'blue':'',m?n+'개 변경':'보유 옵션 '+rows.filter(x=>x.from!=='—').length+' / '+rows.length)))
   return content
 }
 skin.textContent+=`
 #ring .accessoryTabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));width:100%;min-width:0;gap:4px;padding:3px;background:#fff;border:1px solid #deE6f4;border-radius:14px}
 #ring .accessoryTabs button{display:flex;align-items:center;justify-content:center;gap:5px;position:relative;white-space:nowrap;color:#546886;font-size:clamp(13px,1.25vw,16px);min-height:34px;padding:4px;border-radius:10px}
 #ring .accessoryTabs button:not(.on):hover{background:#eef4ff}
 #ring .accessoryTabs .on{color:white;background:#075dd3}
 #ring .accessoryTabs .tabChanges{color:#1557c1;background:#e7efff;font-size:11px;line-height:18px;min-width:18px;padding:0 4px;border-radius:6px;font-weight:750}
 #ring .accessoryTabs .on .tabChanges{color:white;background:#ffffff38}
 @media(max-height:870px),(max-width:1049px){#ring .accessoryTabs{padding:2px}#ring .accessoryTabs button{min-height:30px}}
 #ring .accessoryHead{gap:4px}
 #ring .accessoryHead .chip{white-space:nowrap}
 #ring .pair.solo,#ring .ringCols.solo{grid-template-columns:minmax(0,1fr)}
 #ring .solo .equip.on::after{display:none}
 #ring .accessoryIcon{width:34px;height:38px;flex:none;color:#416db4}
 #ring .accessoryEmpty{text-align:center;color:#65758b;padding:28px 8px;font-size:13px}
 #ring .compare:has(.extraSlot){outline:1px solid #a673de;outline-offset:-1px}
 #ring .extraSlot{display:inline-grid;place-items:center;overflow:visible;line-height:1}
 #ring .extraSlot img.soulStone{display:block;width:18px;height:18px;max-width:none;object-fit:contain;border-radius:4px}
 #ring .accessoryName{min-width:0}
 #ring .accessoryName small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 #card button.gearRow{width:100%;text-align:left;color:inherit;border-radius:6px}
 #card button.gearRow b{color:#145ec8;text-decoration:underline;text-underline-offset:3px}
 @media(max-width:410px),(min-width:1050px) and (max-width:1200px){
   #ring .accessoryTabs button{font-size:13px;padding:7px 9px}
   #ring .accessoryHead .chip{font-size:11px;padding:5px 6px}
   #ring .accessoryIcon{width:24px;height:30px}
 }
 `
 function accessoryHeading(m){
   // Orbit paints pressed buttons inside .types using its existing viewport layers.
   const tabs=box('types accessoryTabs')
   tabs.setAttribute('role','group');tabs.setAttribute('aria-label','장신구 선택')
   for(const [key,label] of [['ear','귀걸이'],['neck','목걸이'],['ring','반지']]){
     const n=!m?0:key==='ring'?m.changes.rings||0:accessories[key].reduce((sum,k)=>sum+changes(accessoryRows(k)),0)
     const b=btn(label,()=>{
       accessory=key
       if(m)selectChangedAccessory([key])
       ringView()
       middle.querySelector('.accessoryTabs .on')?.focus({preventScroll:true})
     },'',key===accessory)
     b.title=label+(m?' · '+n+'곳 변경':'')
     b.setAttribute('aria-label',label)
     if(n)b.append(node('span','tabChanges',n))
     tabs.append(b)
   }
   return box('heading accessoryHead',tabs)
 }
 function jewelryIcon(key){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
   svg.setAttribute('viewBox','0 0 36 40');svg.setAttribute('class','accessoryIcon');svg.setAttribute('aria-hidden','true')
   const neck=key==='Necklace'
   svg.innerHTML='<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">'+
     (neck?'<path d="M3 5Q4 21 18 25Q32 21 33 5M7 4Q8 16 18 19Q28 16 29 4"/><path fill="#b3e2ff" d="M18 23l6 7-6 7-6-7z"/>':
       '<circle cx="18" cy="8" r="4" fill="#b3e2ff"/><path d="M18 12C-4 39 40 39 18 12Z"/><path fill="#b3e2ff" d="M18 19l4 6-4 6-4-6z"/>')+'</g>'
   return svg
 }
 // Older saved guides and cached snapshots only carry the equipped item name.
 const jewelryFiles=new Map(Object.entries({
   '건룡왕의 귀걸이':'Icon_ACC_ER_0036.png',
   '건룡왕의 목걸이':'Icon_ACC_NL_0036.png',
   '기룡왕의 귀걸이':'Icon_ACC_ER_0025.png',
   '기룡왕의 목걸이':'Icon_ACC_NL_0025.png',
   '마룡왕의 귀걸이':'Icon_ACC_ER_0038.png',
   '마룡왕의 목걸이':'Icon_ACC_NL_0038.png',
   '멸룡왕의 귀걸이':'Icon_ACC_ER_Beads_06.png',
   '멸룡왕의 목걸이':'Icon_ACC_NL_Beads_06.png',
   '비상하는 데바의 귀걸이':'Icon_ACC_ER_Beads_03.png',
   '빛나는 기룡왕의 귀걸이':'Icon_ACC_ER_0025.png',
   '빛나는 멸룡왕의 귀걸이':'Icon_ACC_ER_Beads_06.png',
   '빛나는 멸룡왕의 목걸이':'Icon_ACC_NL_Beads_06.png',
   '빛나는 적룡왕의 귀걸이':'Icon_ACC_ER_Moon_02.png',
   '빛나는 적룡왕의 목걸이':'Icon_ACC_NL_Moon_02.png',
   '빛나는 흑룡왕의 귀걸이':'Icon_ACC_ER_0035.png',
   '심연의 귀걸이':'Icon_ACC_ER_Sun_02.png',
   '아칸 백부장의 귀걸이':'Icon_ACC_ER_0083.png',
   '아칸 백부장의 목걸이':'Icon_ACC_NL_0083.png',
   '아칸 천부장의 귀걸이':'Icon_ACC_ER_0086.png',
   '아칸 천부장의 목걸이':'Icon_ACC_NL_0086.png',
   '암룡왕의 귀걸이':'Icon_ACC_ER_0047.png',
   '암룡왕의 목걸이':'Icon_ACC_NL_0047.png',
   '용암 심장의 귀걸이':'Icon_ACC_ER_0075.png',
   '용암 심장의 목걸이':'Icon_ACC_NL_0075.png',
   '초월하는 데바의 귀걸이':'Icon_ACC_ER_0015.png',
   '초월하는 데바의 목걸이':'Icon_ACC_NL_0015.png',
   '침식된 잔영의 귀걸이':'Icon_ACC_ER_0015.png',
   '침식된 잔영의 목걸이':'Icon_ACC_NL_0015.png',
   '흩어진 광휘의 귀걸이':'Icon_ACC_ER_Beads_03.png',
   '흩어진 광휘의 목걸이':'Icon_ACC_NL_Beads_03.png',
 }))
 function jewelryArt(host,item,key){
   const file=jewelryFiles.get(item?.name)
   const cached=file&&'https://assets.playnccdn.com/static-aion2-gamedata/resources/'+file
   const src=typeof item?.icon==='string'&&/^https:\/\/assets\.playnccdn\.com\//.test(item.icon)?item.icon:cached
   if(!src){host.append(jewelryIcon(key));return}
   const img=node('img');img.alt=''
   img.onerror=()=>{
     if(cached&&img.src!==cached){img.src=cached;return}
     img.replaceWith(jewelryIcon(key))
   }
   img.src=src;host.append(img)
 }
 function ringView(blank=false){
   if(blank){accessory='ring';earIndex=ri=0}
   if(accessoryOwner!==S.importedCharacter){accessoryOwner=S.importedCharacter;accessory='ring';earIndex=0}
   const pair=box('pair'),m=blank?null:result()
   const title=accessoryHeading(m)
   if(accessory!=='ring'){
     const group=accessories[accessory],active=accessory==='neck'?0:earIndex
     if(group.length===1)pair.classList.add('solo')
     for(const [i,k] of group.entries()){
       const item=equipped().gearMeta?.[k],rows=accessoryRows(k),n=changes(rows)
       const b=btn('',()=>{if(active!==i){earIndex=i;ringView()}},'equip',i===active)
       const desc=box('accessoryName',node('b','',G.gearNames[k]))
       if(n)desc.append(node('span','flag',n+'곳 변경'))
       const name=item?.name||(!rows.length?'장비 정보 없음':'패시브·스탯 옵션')
       desc.append(node('small','',name));b.title=name
       jewelryArt(b,item,k)
       b.append(desc);pair.append(b)
     }
     return layoutRings(title,pair,i=>comparisons(true,i,group[i]),null,active)
   }
   for(const [i,k] of keys.entries()){
     const item=blank?null:equipped().ringItems?.[k],b=btn('',()=>{if(ri!==i){ri=i;ringView()}},'equip',ri===i),n=blank?0:changes(rowsFor(true,i))
     art(b,item);const desc=box('accessoryName',node('b','','반지 '+(i+1)))
     if(n)desc.append(node('span','flag',n+'곳 변경'))
     desc.append(node('small','',blank?'':item?.name||'장비 정보 없음'));b.title=desc.lastChild.textContent;b.append(desc);pair.append(b)
   }
   layoutRings(title,pair,i=>blank?blankOptions(true,i):comparisons(true,i),m)
 }
 function layoutRings(title,pair,make,m,active=ri){
   const build=i=>{
     const content=make(i)
     if(m?.expansion&&rowsFor(true,i).some(x=>x.from==='확장 슬롯'))content.querySelector('.foot b').replaceWith(btn('영혼각인 필수 ›',()=>detail('분석 가이드',guidePanel()),'chip'))
     return content
   }
   if(split.matches){
     const columns=box(pair.children.length===1?'ringCols solo':'ringCols')
     Array.from(pair.children).forEach((b,i)=>{
       const label=box('ringLabel',...b.childNodes)
       const content=build(i);label.append(node('small','cap',content.querySelector('.plate small')?.textContent||''))
       columns.append(box('ringSide',label,content))
     })
     middle.replaceChildren(title,columns)
   }else middle.replaceChildren(title,pair,build(active))
   fade(middle)
 }
 function passiveBox(){
   const m=result(),edits=m?.edits.filter(e=>Object.values(G.gearNames).includes(e.part))||[]
   const items=scroller(box('equipmentScroll'))
   if(!m)items.append(node('p','','분석 후 패시브 목표에 필요한 장비 변경을 확인할 수 있어요.'))
   else{
     if(m.slotWarning)items.append(node('div','whyText',m.slotWarning))
     for(const r of m.rows.filter(x=>S.passiveSkills.includes(x.skill))){
       const goal=box('goal',icon(r.skill),r.skill,node('b','blue',S.importedCharacter.rows.find(x=>x.name===r.skill)?.official+' → '+r.finalLevel),node('small','',r.achieved?'목표 달성':r.shortage+'레벨 부족'))
       items.append(goal)
       if(!r.achieved)items.append(node('div','whyText',[r.reason,r.tip].filter(Boolean).join(' · ')))
     }
     for(const e of edits){
       const key=['Earring1','Earring2','Necklace'].find(k=>G.gearNames[k]===e.part)
       const row=key?btn('',()=>{
         accessory=key==='Necklace'?'neck':'ear'
         if(accessory==='ear')earIndex=key==='Earring2'?1:0
         switchPage('ring');ringView()
         middle.querySelector('.accessoryTabs .on')?.focus({preventScroll:true})
       },'gearRow'):box('gearRow')
       row.append(node('b','',e.part),node('span','',e.from),node('i','','→'),node('span','blue',e.to))
       items.append(row)
     }
     if(!edits.length)items.append(node('p','','장비 옵션을 그대로 유지해요.'))
   }
   const panel=box('panel passivePanel',box('plate',node('h3','','패시브 장비 옵션'),chip(edits.length+'곳 변경')),items)
   requestAnimationFrame(()=>fade(items));return panel
 }
 skin.textContent+=`
 #card .rail.starRail{grid-template-rows:repeat(6,minmax(0,1fr));row-gap:5px;column-gap:5px}
 #card .starRail>.types{display:contents}
 #card .starRail .type{grid-column:1;min-height:0;min-width:0;padding:0 2px}
 #card .starRail .type.on{grid-area:1/1/2/-1;display:grid;grid-template-columns:22% minmax(0,1fr);width:100%;height:100%;margin:0;padding:0;border:0;border-radius:14px;gap:5px;overflow:hidden;background:#075dd3;color:#fff}
 #card .starRail .type.on::before,#card .starRail .type.on::after{display:none}
 #card .starRail .type.on .cardIdentity{display:flex;align-items:center;justify-content:center;gap:4px;min-width:0;height:100%;position:relative}
 #card .starRail .type.on .cardIdentity::after{position:absolute;right:0;top:21%;bottom:21%;width:1px;content:'';background:#ffffff48}
 #card .starRail .type.on .cardIdentity img{max-height:92%;object-fit:contain}
 #card .starRail .type.on .dot{right:5px;top:6px;width:6px;height:6px;box-shadow:0 0 0 1px white}
 #card .starRail .type.on .plate{width:100%;min-width:0;min-height:0;text-align:left;padding:0 11px 0 5px;gap:6px;color:white}
 #card .starRail .type.on .plate :is(h3,b,small,.arrow){color:inherit}
 #card .starRail .type.on .plate h3{white-space:normal;line-height:1.12;overflow-wrap:anywhere;word-break:keep-all}
 #card .starRail .type.on .plate small{white-space:nowrap;font-weight:650}
 #card .starRail>.content{grid-area:2/2/7/3;padding-block:6px;min-height:0;border-radius:14px}
 @media(max-width:1049px){#card .starRail .type.on .plate{padding-right:6px;gap:3px}#card .starRail .type.on .cardIdentity{gap:1px}}
 @media(min-width:720px) and (max-width:1049px){#card .starRail .type.on{grid-template-columns:19% minmax(0,1fr)}}
 #ring .pair .equip.on small{color:white;font-weight:650}
 @media(min-width:1050px){
   /* Share the first of six card rows, accounting for five 5px gaps. */
   #workspace{container-type:size;--picker-head:67px;--rail-size:clamp(253px,calc(66.667cqh - 100px),408px);--picker-row:clamp(48px,calc((var(--rail-size) - 25px)/6),64px)}
   #card .rail.starRail{flex-basis:var(--rail-size);grid-template-rows:var(--picker-row) repeat(5,minmax(0,1fr))}
   #workspace :is(#ring,#card)>.heading{height:var(--picker-head);min-height:0}
   #skills .meterline{height:calc(var(--picker-head) - 12px);padding-block:2px}
   #skills .seg,#ring .pair{height:var(--picker-row);gap:6px;margin-bottom:5px}
   #skills .seg button{height:100%;border:0;border-radius:12px}
   #ring .pair{grid-auto-rows:100%}
   #ring .pair .equip{min-height:0;min-width:0;gap:5px;padding:2px 7px;margin:0;border-radius:14px;line-height:1.25}
   #ring .pair .equip.on::after{display:none}
   #ring .pair .equip :is(img,.accessoryIcon){width:32px;height:36px;flex:none;object-fit:contain}
   #ring .pair .equip small{margin-top:2px;font-size:13px;letter-spacing:-.035em}
   #ring .pair .equip:not(.on) small{color:#455974}
   #ring .pair .equip .flag{margin-left:3px;padding:1px 4px}
 }
 @media(min-width:1050px) and (max-width:1199px){
   #ring .pair .equip{padding-inline:4px;gap:3px;font-size:13px}
   #ring .pair .equip :is(img,.accessoryIcon){width:25px}
   #ring .pair .equip small{font-size:12px}
 }
 `
 function cardView(blank=false){
   if(blank)ci=0
   const tabs=box('types'),m=blank?null:result();let count=0
   for(const [i,t] of S.arcanaTypes.entries()){
     const b=btn('',()=>{if(ci!==i){ci=i;cardView()}},'type',i===ci)
     if(blank)b.append(node('span','',t))
     else {O.showItem(b,t,currentName(t));b.querySelector('span').textContent=t}
     if(m&&(refItem(t).changed||changes(rowsFor(false,i)))){count++;b.append(node('i','dot'))}
     tabs.append(b)
   }
   const content=blank?blankOptions(false,ci):comparisons(false,ci),active=tabs.children[ci],plate=content.querySelector('.plate')
   const identity=node('span','cardIdentity')
   identity.append(...active.childNodes)
   active.append(identity,plate)
   active.setAttribute('aria-label',S.arcanaTypes[ci]+' · '+plate.textContent)
   tabs.prepend(active)
   const rail=box('rail starRail',tabs,content)
   if(right.firstChild){right.children[1].replaceWith(rail)}
   else right.append(heading('보유 아르카나',blank?node('span'):chip(m?count+'개 변경':'6개 보유')),rail,
     blank?box('panel passivePanel',box('plate',node('h3','','패시브 장비 옵션'))):passiveBox())
   fade(right)
 }
 matchMedia('(max-height:480px)').addEventListener('change',refreshView)
 split.addEventListener('change',()=>{if(enabled())T.render();refreshView()})
 skin.textContent+=`@media(min-width:720px) and (max-width:1049px){
 #workspace[data-page=skills] #skills{display:grid;grid-template-rows:auto minmax(0,1fr)}
 #skills .dualSkills{display:flex;flex-direction:column;min-height:0}
 .skillCols,.ringCols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));min-height:0;flex:1}
 .skillCol{display:flex;flex-direction:column;min-height:0;min-width:0}
 .skillCol+.skillCol{border-left:1px solid #e5ebf4}
 .groupName{padding:7px;text-align:center;color:#1557b4;font-size:14px}
 .skillCol :is(#skillList,#passiveList){flex:1;min-height:0;overflow:auto;scrollbar-width:none;overscroll-behavior:contain}
 #passiveList .rate{display:block;color:#58708d;font-size:11px;line-height:1.3;font-weight:500}
 #skills .skill{grid-template-columns:minmax(0,1fr) 32px 32px 40%;font-size:13px;padding-inline:7px}
 #skills .skill.top{font-size:11px}
 .ringCols{gap:12px}
 .ringSide{min-width:0;display:flex;flex-direction:column}
 .ringLabel{display:flex;align-items:center;gap:8px;background:white;border:1px solid #e2e8f2;border-radius:14px 14px 0 0;padding:8px 12px;color:#164c9c}
 .ringLabel img{width:34px;height:34px;object-fit:contain}
 .ringLabel small{margin-left:9px;color:#89532c}
 .ringLabel .flag{margin-left:6px}
 #ring .ringSide .content{flex:1;border-radius:0 0 14px 14px;margin:0;padding:6px 9px}
 .ringSide .plate{justify-content:end;min-height:18px}
 .ringSide .plate h3{display:none}
 #ring .ringSide .slots{grid-template-rows:repeat(8,minmax(33px,1fr));gap:2px}
 #ring .ringSide .compare:not(.single){grid-template-columns:minmax(0,1fr) 34px minmax(0,1fr);gap:5px;padding-inline:5px}
 #ring .ringSide .slots .compare:not(.single)>.to{padding-left:4px}
 #ring .ringSide .option,#ring .ringSide .option span{overflow:visible;white-space:normal;word-break:keep-all;line-height:1.3;font-size:12px}
 #ring .ringSide .option{gap:4px}
 #ring .ringSide .option img{flex:none;width:18px;height:18px}
 #workspace[data-page=card] #card{display:grid;grid-template-columns:minmax(0,1.17fr) minmax(0,1fr);grid-template-rows:auto minmax(260px,1fr);column-gap:12px;row-gap:0}
 #card>.heading{grid-column:1/-1}
 #card .rail,#card .passivePanel{min-height:0;min-width:0;height:auto;margin:0;grid-row:2}
 #card .rail{grid-template-columns:19% minmax(0,1fr)}
 #card .passivePanel{display:flex;flex-direction:column}
 #card .equipmentScroll{flex:1;overflow:auto;min-height:0;max-height:none}
 #card .rail .compare:not(.single){grid-template-columns:1fr 32px 1fr;font-size:12px;gap:2px}
 #card .rail .type{min-height:0}
}
@media(min-width:720px) and (max-width:1049px){
 #ring .ringSide .slots .compare{min-height:0;height:auto;margin:0;padding-block:2px}
 #ring .ringSide .slots .compare>.option>.option{margin:0;justify-content:start}
 #ring .ringSide .slots .compare .to>.option{justify-content:start}
 #ring .ringSide .slots .compare .option{justify-content:start}
 #ring .ringSide .slots .compare strong{min-width:12px}
 #ring .ringSide .plate{display:none}
 #ring .ringSide .slots{grid-template-rows:repeat(8,minmax(24px,1fr))}
 #ring .ringSide .foot{min-height:23px;margin:4px 0 0;padding:4px 0}
 #ring .ringSide .compare.top{min-height:21px;margin:0}
 .ringLabel{padding:5px 10px}
 .ringLabel img{height:30px;width:30px}
 .ringLabel .cap{margin-left:auto;white-space:nowrap;color:#68809c;font-size:11px}
}
`
 globalSkin.textContent+=`html body .arcana-character-entry #arcanaRefresh#arcanaRefresh[data-current]{display:none!important}
 html body .arcana-character-entry[data-result]:has(#arcanaCharacterSummary){display:grid!important;align-items:center!important;gap:6px!important}
 html body .arcana-character-entry[data-result] #arcanaCharacterSummary#arcanaCharacterSummary[data-sync]{grid-area:1/1!important;flex-wrap:nowrap!important;min-height:0!important;max-width:100%!important;min-width:0!important;overflow:hidden!important}
 html body .arcana-character-entry[data-result] #arcanaCharacterSummary#arcanaCharacterSummary[data-sync] #arcanaCharacterName{min-width:0!important}
 html body .arcana-character-entry[data-result]>.kj-inline-plans{display:block!important;grid-area:1/2;min-width:0;pointer-events:auto;position:relative;z-index:2;width:100%;max-width:345px;justify-self:end}
 html body .arcana-character-entry[data-result]>.kj-analysis-brief{display:none!important}
`
 const welcome=node('div','kj-welcome')
 const pendingName=node('span','kjWho','캐릭터 미선택');welcome.append(pendingName)
 welcome.hidden=true
 const pendingButton=btn('↻ 최신화',()=>importer.retry?.(),'kjRetry')
 pendingButton.disabled=true
 welcome.append(pendingButton)
 KJLookup.round(welcome,17);KJLookup.round(pendingButton,11)
 pendingButton.style.cssText+=';border:1px solid #ffffff40!important;color:#e4edff!important;background:#ffffff15!important;font:600 13px system-ui!important;padding:8px 12px!important'
 globalSkin.textContent+=`
 html body .kj-welcome .kjWho{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 html body .kj-welcome button{flex:none}
 html body .kj-welcome button:disabled{opacity:1!important;color:#d4e4f8!important;background:#ffffff0e!important}
 html body .kj-welcome{min-width:0;width:100%;position:relative}
 html body .arcana-character-entry[data-flow] #arcanaCharacterSummary{max-width:100%}
 html body .arcana-character-entry[data-flow] #arcanaCharacterSummary .sync-icon{max-height:29px!important}
 html body .arcana-character-entry[data-flow] .kjFlow>b{right:96px}

 `

 toolbar.append(welcome,entry)
 KJLookup.header(toolbar,toolbar.querySelector('h1'),[welcome,entry],document.body.classList.contains('kinophone')||location.pathname.startsWith('/app/'))
 function placeEmpty(empty){
   welcome.hidden=!empty
   const label=empty?'캐릭터 조회':'다른 캐릭터 조회'
   if(change.lastElementChild.textContent!==label)change.lastElementChild.textContent=label
   if(empty)entry.style.setProperty('display','none','important')
   else if(host.hasAttribute('data-empty'))entry.style.removeProperty('display')
   host.toggleAttribute('data-empty',empty)
   for(const area of [workspace,nav,actions])area.inert=empty
 }
 host.addEventListener('click',()=>{
   if(host.hasAttribute('data-empty'))change.click()
 })
 skin.textContent+=`
 :host([data-empty]){cursor:pointer}
 :host([data-empty]) :is(#workspace,#mobileNav,#actions){opacity:.62;filter:grayscale(.85)}
 :host([data-empty]) :is(.panel,.type,.equip,#actions,.seg,.plate){background:#e9eef5}
 :host([data-empty]) .meter i{width:0!important}
 :host([data-empty]) button:disabled{opacity:1}
 :host([data-empty]) :is(.compare.single,.skill.top){background:#dfe6ef}
 :host([data-empty]) #card .type{justify-content:center;padding-inline:2px;background:#dce5f1}
 :host([data-empty]) #card .type span{color:#344968;opacity:1}
 :host([data-empty]) #actions button{color:#415674;background:#dae2ee}
 `
 function blankOptions(ring,index){
   const pane=box('panel content',box('plate',node('h3','',ring?'반지 '+(index+1):''),node('small')))
   const rows=ring?box('slots'):pane
   for(let i=1;i<=(ring?8:4);i++)rows.append(box('compare single',node('strong','',i),node('span'),node('span')))
   if(ring)pane.append(rows)
   pane.append(box('foot',node('span','','\u00a0')))
   return pane
 }
 function placeholders(){
   failure='';who=model=null
   summary.replaceChildren()
   switchPage(page)
   const tile=()=>box('blankTile')
   const emptyButton=(t,cls,on=false)=>{const b=btn(t,null,cls,on);b.disabled=true;return b}
   const list=part('skillList')
   for(let i=0;i<12;i++)list.append(box('skill',tile(),node('span'),node('span'),box('blankLevel')))
   const group=box('skillCol',box('skill top',node('span','','스킬명'),'현재',node('span','','예상'),node('span','','목표 레벨 (채택률)')),list)
   const cols=box('skillCols',group)
   if(split.matches){
     const passive=group.cloneNode(true)
     passive.querySelector('#skillList').id='passiveList'
     cols.append(passive)
   }
   layoutSkills(heading('스킬 선택',node('span')),
     box('meterline',node('b','','목표 스킬'),node('span','subtle','목표 설정')),box('meter',node('i')),
     box('seg',emptyButton('액티브','',true),emptyButton('패시브','')),cols)
   ringView(true);right.replaceChildren();cardView(true)
   nav.children[1].textContent='장신구';nav.children[2].textContent='아르카나'
   actions.replaceChildren(emptyButton('저장',''),emptyButton('분석 시작','primary'),emptyButton('초기화','plain'))
   measure()
 }
 wideScreen.addEventListener('change',refreshView)
 new MutationObserver(refreshView).observe(id('ClassPrompt'),{attributes:true,attributeFilter:['hidden']})
 let pendingView
 const guides=A.guides=A.guideShare(A,{
   node,box,btn,detail,dialog:dialogBox,setTargets:targets,passives:selected,
   readView:()=>({pass,ri,ci,page,accessory,earIndex}),
   restoreView:v=>{
     accessoryOwner=S.importedCharacter
     accessory=Object.hasOwn(accessories,v.accessory)?v.accessory:'ring'
     earIndex=v.earIndex===1?1:0
     pendingView=v;refreshView()
   }
 })
 skin.textContent+=`
 .guideCompare{display:grid;gap:12px;overflow-wrap:anywhere}
 .guideNote{width:100%;font:inherit;color:inherit;border:1px solid #dce6fa;border-radius:10px;padding:12px;background:#f5f8ff;white-space:pre-wrap;resize:vertical}
 .guideCompare button.chip{justify-content:center;min-height:42px;color:#1657c7}
 `
 function paint(){
   const focused=view.activeElement?.matches('.goalNum')?view.activeElement:null
   const resume=focused&&[focused.dataset.name,focused.value,focused.selectionStart,focused.selectionEnd]
   decorateLabels(strip)
   const empty=!enabled()&&!S.hasSelectedClass&&!id('ClassPrompt').hidden
   placeEmpty(empty)
   host.hidden=!enabled()&&!empty
   if(host.hidden)layout.style.removeProperty('display');else layout.style.setProperty('display','none','important')
   if(inlinePlans.parentElement!==entry)entry.insertBefore(inlinePlans,id('Refresh'))
   if(entry.hasAttribute('data-result')){
     for(const prop of ['gap','grid-template-columns'])entry.style.removeProperty(prop)
     for(const prop of ['flex-wrap','overflow'])trigger.style.removeProperty(prop)
     id('CharacterName').style.removeProperty('min-width')
     entry.removeAttribute('data-result')
   }
   brief.style.removeProperty('display')
   dock.replaceChildren();if(host.hidden){failure='';who=null;return}
   if(empty){placeholders();return}
   const m=result(),r=S.recommendationResult
   if(who!==S.importedCharacter){who=S.importedCharacter;ri=ci=0;offset=[0,0];switchPage('skills')}
   if(m&&model!==m){
     offset=[0,0]
     pass=!m.rows.some(x=>!S.passiveSkills.includes(x.skill))
     switchPage('skills')
     if(!pendingView)selectChangedAccessory()
     ci=Math.max(0,S.arcanaTypes.findIndex((t,i)=>changes(rowsFor(false,i))||refItem(t).changed))
   }
   if(m&&pendingView&&guides.shared()){
     ri=pendingView.ri;ci=pendingView.ci;pass=!!pendingView.pass
     switchPage(pendingView.page);pendingView=null;T.render()
   }
   model=m;summary.replaceChildren()
   if(!m&&!brief.offsetWidth){
     const status=trigger.dataset.sync==='changed'?'최신 정보를 적용한 뒤 분석해 주세요.':trigger.dataset.sync==='failed'?'확인에 실패했어요. 다시 조회해 주세요.':failure
     if(status)summary.append(node('div','mobileStatus',status))
   }
   if(m){
     entry.dataset.result=''
     important(brief,'display','none')
     const total=Math.min(3,r.routes.length)
     // Reserve the natural identity width before distributing room among the plans.
     important(entry,'grid-template-columns','minmax(0,max-content) minmax(0,1fr)'+(ref.hasAttribute('data-current')?'':' auto'))
     important(entry,'gap','5px')
     important(inlinePlans,'max-width',(total*111+(guides.shared()?100:0))+'px')
     important(trigger,'flex-wrap','nowrap')
     important(trigger,'overflow','hidden')
     important(id('CharacterName'),'min-width','0')
     const compact=box('plans')
     for(const [i,route] of r.routes.entries()){
       const data=route.meta,active=i===(r.selectedRoute||0)
       const hits=data.rows.filter(x=>x.achieved).length
       const tally=hits+'/'+data.rows.length+' 달성'
       const missing=hits<data.rows.length
       const pick=btn('',()=>{
         if(!active)return selectPlan(i)
         if(missing)detail('분석 가이드',guidePanel())
         else detail('레벨 분석',C.createRecommendationContentForLevels?C.createRecommendationContentForLevels():levels())
       },'pick',active)
       pick.title='반지 '+data.changes.rings+'곳 · 아르카나 '+new Set(C.guideChanges(data).map(x=>x.part)).size+'개 · 장비 '+data.changes.gear+'곳'
       pick.setAttribute('aria-label','추천 '+(i+1)+' '+tally+' '+pick.title+(active&&missing?' · 미달 사유 보기':''))
       const count=node('small',active&&missing?'miss':'',hits+'/'+data.rows.length)
       count.append(node('span','suffix',' 달성'))
       pick.append(node('b','','추천 '+(i+1)),count)
       compact.append(pick)
     }
     const bar=box('bar',compact)
     if(guides.shared()){
       const compare=guides.changed()||guides.hasParent()
       const badge=btn(compare?'원본 비교':'공유 가이드',guides.compare,'sharedGuide')
       badge.setAttribute('aria-label','공유 가이드 및 원본 비교')
       if(guides.hasNote())badge.append(' ✉')
       bar.prepend(badge)
     }
     dock.append(skin.cloneNode(true),node('style','',`:host{display:block;min-width:0}
.bar{background:none;padding:0;min-height:0;margin:0;box-shadow:none;display:block}
.bar:has(.sharedGuide){display:flex;gap:5px}
.sharedGuide{flex:none;color:white;font-size:12px;padding:6px;background:#ffffff21;border:1px solid #ffffff66;white-space:nowrap}
@media(max-width:550px){.sharedGuide{font-size:10px;white-space:normal;word-break:keep-all;width:36px;padding:2px;line-height:1.2}}
.bar .plans{container-type:inline-size;display:flex;width:100%;max-width:none;gap:4px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
.bar .plans button.pick{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:10px;min-width:32px;flex:1 0 calc((100% - 8px)/3);min-height:44px;padding:3px 0;text-align:center;line-height:1.3;font-size:12px;white-space:nowrap;scroll-snap-align:start}
.bar .plans button.pick small{display:block;font-size:11px;font-weight:600;line-height:1.3;opacity:1;padding:0;white-space:nowrap}
.bar .plans button.pick b{display:block;font-size:inherit}
.bar .plans button.pick .miss{color:#93500b}
@media(max-width:379px){.bar .plans button.pick small{font-size:10px}}
@media(min-width:720px){.bar .plans button.pick{font-size:14px;min-height:46px}.bar .plans button.pick small{font-size:12px}}
@media(max-height:550px) and (max-width:1049px){.bar .plans button.pick{min-height:32px;font-size:11px;padding:0;gap:0}.bar .plans button.pick small{font-size:10px}}
@container (max-width:202px){
 .plans:has(button:nth-child(3)) .suffix{display:none}
 .bar .plans:has(button:nth-child(3)) button.pick{font-size:11px;min-height:40px;letter-spacing:-.04em}
 .bar .plans:has(button:nth-child(3)) button.pick small{font-size:10px}
}
@container (max-width:127px){.bar .plans:has(button:nth-child(3)) button.pick{font-size:10px}}
@container (max-width:132px){.plans:has(button:nth-child(2)) .suffix{display:none}}
`),bar)
   }
   skillView();ringView();right.replaceChildren();cardView()
   if(resume&&!m){
     const field=[...view.querySelectorAll('.goalNum')].find(x=>x.dataset.name===resume[0])
     if(field){field.value=resume[1];field.focus({preventScroll:true});field.setSelectionRange(resume[2],resume[3]);field.updateRate()}
   }
   nav.children[1].textContent='장신구'+(m?.expansion?' · 확장':m?.changes.rings||m?.edits.some(e=>/^(귀걸이 [12]|목걸이)$/.test(e.part))?' · 변경':'')
   nav.children[2].textContent='아르카나'+(m?' · '+right.querySelectorAll('.dot').length:'')
   const save=btn(m?(guides.changed()?'수정본 복사':'링크 복사'):'저장',()=>m?guides.copy():id('SaveAll').click())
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
     if(limits.length)item.append(box('constraints',...limits.map(x=>node('span','',x))))
     else item.append(node('p','','이 조합의 예상 레벨은 '+finalLevel+'입니다. 아래 변경안을 확인해 주세요.'))
     const options=r.routes.map(({meta},i)=>({i,meta,level:meta.rows.find(x=>x.skill===skill)?.finalLevel})).filter(x=>x.level>finalLevel).sort((a,b)=>b.level-a.level)
     const alt=options[0]
     const tips=tip.split(' / ').filter(t=>t&&(!alt||!row.upgrade?.includes(t)))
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
