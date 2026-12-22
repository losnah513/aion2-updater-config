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

