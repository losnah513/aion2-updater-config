window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.classSelector = {
  normalizeClassKey(classKey) {
    return ArcanaApp.classService
      ? ArcanaApp.classService.normalizeKey(classKey)
      : (classKey || '');
  },

  normalizeClassList() {
    return ArcanaApp.classService
      ? ArcanaApp.classService.normalizeList()
      : [];
  },

  getDisplayClassList() {
    return ArcanaApp.classSelector.normalizeClassList();
  },

  getClassItem(classKey) {
    return ArcanaApp.classService
      ? ArcanaApp.classService.getItem(classKey)
      : null;
  },

  render() {
    const state = ArcanaApp.state;
    const picker = document.getElementById('arcanaClassPicker');
    if (!picker.childElementCount) {
      for (const item of ArcanaApp.classService.list) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'arcana-class-choice';
        button.dataset.classKey = item.key;
        button.disabled = Boolean(item.disabled);
        if (item.disabled) button.setAttribute('aria-label', item.name + ' 준비 중');

        const content = document.createElement('span');
        content.className = 'arcana-class-choice-content';
        const icon = document.createElement('img');
        icon.src = item.icon;
        icon.alt = '';
        const label = document.createElement('span');
        label.className = 'arcana-class-choice-name';
        label.textContent = item.name;
        content.append(icon, label);
        button.append(content);
        picker.append(button);
      }
    }
    for (const button of picker.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button.dataset.classKey === state.currentClassKey);
    }
    const trigger = document.getElementById('arcanaMobileClassButton');
    const selectedClass = ArcanaApp.classService.getItem(state.currentClassKey);
    const triggerIcon = trigger.querySelector('img');
    trigger.querySelector('span').textContent = selectedClass?.name || '클래스 선택';
    trigger.setAttribute('aria-label', selectedClass ? '클래스 선택, 현재 ' + selectedClass.name : '클래스 선택');
    triggerIcon.hidden = !selectedClass;
    if (selectedClass) triggerIcon.src = selectedClass.icon;
    const workspace = document.getElementById('arcanaMainLayout');
    const prompt = document.getElementById('arcanaClassPrompt');
    workspace.hidden = !state.hasSelectedClass;
    prompt.hidden = state.hasSelectedClass;
    ArcanaApp.classSelector.positionEntry();
  },

  positionEntry() {
    const workspace = document.getElementById('arcanaMainLayout');
    const entry = document.querySelector('.arcana-character-entry');
    const header = document.querySelector('.arcana-workspace-header');
    const loaded = !document.getElementById('arcanaImportSource').hidden;
    if (header && (header.classList.contains('kjTopLayout') || (loaded && !workspace.hidden && !ArcanaApp.tabs.media?.matches))) {
      if (entry.parentElement !== header) header.append(entry);
    } else if (workspace.previousElementSibling !== entry) workspace.before(entry);
    ArcanaApp.characterImport?.updateRefresh?.();
  },

  bind() {
    const picker = document.getElementById('arcanaClassPicker');
    const rail = picker.parentElement;
    const trigger = document.getElementById('arcanaMobileClassButton');
    const dialog = document.getElementById('arcanaMobileClassDialog');
    const options = document.getElementById('arcanaMobileClassOptions');
    const mobile = matchMedia('(max-width: 760px), (max-width: 1000px) and (pointer: coarse)');
    picker.addEventListener('click', event => {
      const button = event.target.closest('button[data-class-key]:enabled');
      if (!button || ArcanaApp.classSelector.changingClass) return;
      if (dialog.open) dialog.close();
      ArcanaApp.classSelector.choose(button.dataset.classKey);
    });
    const updateEdges = () => {
      rail.toggleAttribute('data-more-left', picker.scrollLeft > 1);
      rail.toggleAttribute('data-more-right', picker.scrollWidth - picker.clientWidth - picker.scrollLeft > 1);
    };
    picker.addEventListener('scroll', updateEdges, { passive: true });
    const observer = new ResizeObserver(updateEdges);
    observer.observe(picker);
    for (const button of picker.children) observer.observe(button);

    const placePicker = () => {
      if (mobile.matches) options.append(picker);
      else {
        if (dialog.open) dialog.close();
        rail.append(picker);
      }
      updateEdges();
    };
    mobile.addEventListener('change', placePicker);
    placePicker();
    trigger.addEventListener('click', () => {
      if (dialog.open || ArcanaApp.classSelector.changingClass) return;
      ArcanaApp.ownedEditor.close();
      dialog.showModal();
      trigger.setAttribute('aria-expanded', 'true');
      const selected = picker.querySelector('[aria-pressed="true"]') || picker.querySelector('button:enabled');
      selected?.focus({ preventScroll: true });
    });
    document.getElementById('arcanaMobileClassClose').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'));
  },

  async choose(nextKey) {
    const selector = ArcanaApp.classSelector;
    const state = ArcanaApp.state;
    if (selector.changingClass || nextKey === state.currentClassKey) return;
    selector.changingClass = true;
    const picker = document.getElementById('arcanaClassPicker');
    picker.setAttribute('aria-busy', 'true');
    try {
      const hadClass = state.hasSelectedClass;
      if (hadClass && selector.hasSavedData()) {
        const confirmed = await ArcanaApp.confirmModal.open(state.importedCharacter
          ? '클래스를 변경하면 불러온 캐릭터의 시뮬레이션이 종료돼요. 직접 입력으로 전환할까요?'
          : '클래스를 변경하면 지금 저장한 내용은 초기화돼요. 그래도 새 클래스로 바꿔볼까요?');
        if (!confirmed) return;
      }
      if (state.importedCharacter) {
        ArcanaApp.characterImport.clear(nextKey);
      } else {
        if (hadClass) selector.resetClassDependentState();
        selector.activate(nextKey);
      }
    } finally {
      picker.removeAttribute('aria-busy');
      selector.changingClass = false;
      const trigger = document.getElementById('arcanaMobileClassButton');
      const focusTarget = trigger.getClientRects().length ? trigger : picker.querySelector('[data-class-key="' + nextKey + '"]');
      focusTarget?.focus({ preventScroll: true });
    }
  },


  activate(classKey) {
    const state = ArcanaApp.state;
    ArcanaApp.ownedEditor.close();
    state.currentClassKey = classKey;
    state.pendingClassKey = classKey;
    state.hasSelectedClass = Boolean(classKey);
    if (classKey) ArcanaApp.classSelector.applyClassSkillData(classKey);
    else Object.assign(state, { activeSkills: [], passiveSkills: [], skillsByArcana: {} });
    ArcanaApp.classSelector.clearSavedPanels();
    ArcanaApp.tabs.showPanel('arcanaSkillsTab', false);
    ArcanaApp.ui.renderAll();
    ArcanaApp.skillSelector.ensureIconData().then(() => {
      if (state.currentClassKey === classKey) ArcanaApp.skillSelector.refreshIcons();
    });
  },

  resolveClassSkillData(classKey) {
    const normalizedKey = ArcanaApp.classSelector.normalizeClassKey(classKey);
    const keys = ArcanaApp.classService
      ? ArcanaApp.classService.getLookupKeys(normalizedKey)
      : [normalizedKey];
    const classSkills = ArcanaApp.state.classSkills || {};
    const hasUsableData = data => Boolean(
      data && (
        (Array.isArray(data.active) && data.active.length > 0) ||
        (Array.isArray(data.passive) && data.passive.length > 0) ||
        (data.arcanaSkills && Object.values(data.arcanaSkills).some(list => Array.isArray(list) && list.length > 0))
      )
    );
    let classData = keys.map(key => classSkills[key]).find(hasUsableData) || {};

    const getFallbackClassData = () => {
      if (!ArcanaApp.api || !ArcanaApp.api.getFallbackData) return {};
      const fallbackSkills = (ArcanaApp.api.getFallbackData().classSkills || {});
      return keys
        .map(key => fallbackSkills[ArcanaApp.classSelector.normalizeClassKey(key)] || fallbackSkills[key])
        .find(hasUsableData) || {};
    };

    const fallbackData = getFallbackClassData();
    const classActive = Array.from(new Set((classData.active || []).map(skill => String(skill).trim()).filter(Boolean)));
    const classPassive = Array.from(new Set((classData.passive || []).map(skill => String(skill).trim()).filter(Boolean)));
    const fallbackActive = Array.from(new Set((fallbackData.active || []).map(skill => String(skill).trim()).filter(Boolean)));
    const fallbackPassive = Array.from(new Set((fallbackData.passive || []).map(skill => String(skill).trim()).filter(Boolean)));

    if (classActive.length === 0 && fallbackActive.length > 0) {
      classData = { ...classData, active: fallbackActive };
      console.warn('[Arcana] 클래스 액티브 스킬 DB가 비어 있어 내장 스킬 데이터로 보정합니다:', normalizedKey);
    }

    if (classPassive.length === 0 && fallbackPassive.length > 0) {
      classData = { ...classData, passive: fallbackPassive };
      console.warn('[Arcana] 클래스 패시브 스킬 DB가 비어 있어 내장 스킬 데이터로 보정합니다:', normalizedKey);
    }

    if (!classData.arcanaSkills || !Object.values(classData.arcanaSkills).some(list => Array.isArray(list) && list.length > 0)) {
      classData = { ...classData, arcanaSkills: fallbackData.arcanaSkills || classData.arcanaSkills || {} };
    }

    if (!hasUsableData(classData) && hasUsableData(fallbackData)) {
      classData = fallbackData;
      console.warn('[Arcana] 클래스 스킬 DB 전체가 비어 있어 내장 스킬 데이터로 보정합니다:', normalizedKey);
    }

    return classData;
  },

  applyClassSkillData(classKey) {
    const classData = ArcanaApp.classSelector.resolveClassSkillData(classKey);
    ArcanaApp.state.arcanaTypes = ['성배', '양피지', '나침반', '종', '거울', '천칭'];
    ArcanaApp.state.activeSkills = Array.from(new Set((classData.active || []).map(skill => String(skill).trim()).filter(Boolean)));
    ArcanaApp.state.passiveSkills = Array.from(new Set((classData.passive || []).map(skill => String(skill).trim()).filter(Boolean)));
    ArcanaApp.state.skillsByArcana = ArcanaApp.classSelector.normalizeArcanaSkillMap({
      ...classData,
      classKey,
      active: ArcanaApp.state.activeSkills,
      passive: ArcanaApp.state.passiveSkills
    });
  },


  // Class-specific option pools verified against equipped items and
  // https://gamewith.ai/aion2/ko/arcana (2026-12-15). Display order is independent.
  cardGroups: {
    gladiator: {
      양피지: ['예리한 일격', '도약 찍기', '내려찍기', '발목 베기', '공중 결박', '파멸의 맹타'],
      나침반: ['절단의 맹타', '유린의 검', '돌진 일격', '분쇄 파동', '검기 난무', '충격 해제'],
      종: ['생존 자세', '피의 흡수', '공격 준비', '파괴 충동', '생존 의지'],
      거울: ['보호의 갑옷', '약점 파악', '충격 적중', '노련한 반격', '살기 파열'],
    },
    templar: {
      양피지: ['맹렬한 일격', '포획', '섬멸', '심판', '쇠약의 맹타', '징벌'],
      나침반: ['연속 난타', '방패 강타', '방패 돌격', '비호의 일격', '섬광 난무', '충격 해제'],
      종: ['체력 강화', '단죄의 가호', '수호의 인장', '모욕의 포효', '격앙'],
      거울: ['비호의 방패', '철벽 방어', '충격 적중', '생존 의지', '고통 차단'],
    },
    assassin: {
      양피지: ['빠른 베기', '암습', '심장 찌르기', '회오리 베기', '그림자 낙하', '문양 폭발'],
      나침반: ['기습', '맹수의 포효', '침투', '섬광 베기', '폭풍 난무', '충격 해제'],
      종: ['육감 극대화', '독 바르기', '강습 자세', '기습 자세', '회생의 계약'],
      거울: ['빈틈 노리기', '배후 강타', '충격 적중', '방어 균열', '각오'],
    },
    ranger: {
      양피지: ['저격', '올가미 화살', '송곳 화살', '파열 화살', '폭발의 덫', '속사'],
      나침반: ['조준 화살', '표적 화살', '제압 화살', '광풍 화살', '화살 난사', '충격 해제'],
      종: ['경계의 눈', '바람의 활력', '사냥꾼의 결의', '속박의 눈', '회생의 계약'],
      거울: ['집중 포화', '집중의 눈', '저항의 결의', '근접 사격', '사냥꾼의 혼'],
    },
    sorcerer: {
      양피지: ['불꽃 화살', '불꽃 작살', '불꽃 폭발', '빙결 폭발', '집중의 기원', '지옥의 화염'],
      나침반: ['얼음 사슬', '혹한의 바람', '빙결', '겨울의 속박', '화염 난사', '충격 해제'],
      종: ['불의 표식', '냉기 소환', '냉기의 로브', '저항의 은혜', '회생의 계약'],
      거울: ['대지의 로브', '불꽃의 로브', '정기 흡수', '강화의 은혜', '생기 증발'],
    },
    elementalist: {
      양피지: ['냉기 충격', '소환: 불의 정령', '협공: 저주', '소환: 땅의 정령', '공간 지배', '원소 융합'],
      나침반: ['화염 전소', '소환: 물의 정령', '영혼의 절규', '소환: 바람의 정령', '연속 난사', '충격 해제'],
      종: ['정령 타격', '정령 강림', '정령 회생', '정령 교감', '원소 결집'],
      거울: ['정령 보호', '침식', '정신 집중', '연속 역류', '회생의 계약'],
    },
    chanter: {
      양피지: ['격파쇄', '돌진 격파', '파동격', '열파격', '암격쇄', '회전격'],
      나침반: ['백열격', '타격쇄', '진동쇄', '쾌유의 주문', '질풍 난무', '충격 해제'],
      종: ['생명의 축복', '보호진', '공격 준비', '격노의 주문', '생존 의지'],
      거울: ['십자 방어', '고취의 주문', '충격 적중', '대지의 약속', '바람의 약속'],
    },
    cleric: {
      양피지: ['대지의 응보', '약화의 낙인', '고통의 연쇄', '단죄', '쾌유의 광휘', '벽력'],
      나침반: ['심판의 번개', '신성한 기운', '재생의 빛', '치유의 빛', '벼락 난사', '충격 해제'],
      종: ['따뜻한 가호', '주신의 은총', '불사의 장막', '집중의 기도', '생존 의지'],
      거울: ['주신의 가호', '치유력 강화', '회복 차단', '찬란한 가호', '대지의 은총'],
    },
    brawler: {
      양피지: ['연격', '폭주', '연환권', '회전각', '폭렬권', '승천타'],
      나침반: ['비각', '질풍격', '태풍 연타', '지면 강타', '철산고', '충격 해제'],
      종: ['정신 전환', '정면 돌파', '폭주 증폭', '충격타', '회생의 계약'],
      거울: ['전선 유지', '위세', '충격 적중', '거대한 분노', '경량화'],
    },
  },

  buildArcanaSkillRules(activeSkills, passiveSkills, classKey) {
    const unique = values => [...new Set((values || []).map(s=>String(s).trim()).filter(Boolean))];
    const active = unique(activeSkills), passive = unique(passiveSkills);
    const groups = ArcanaApp.classSelector.cardGroups;
    const key = ArcanaApp.classSelector.normalizeClassKey(classKey);
    const rules = groups[key] || Object.values(groups).find(group =>
      group.양피지.every(skill=>active.includes(skill)) && group.나침반.every(skill=>active.includes(skill)));
    const map = {성배:[...active,...passive], 천칭:[...active,...passive]};
    if (rules) {
      for (const [card,skills] of Object.entries(rules)) {
        const source = card==='양피지' || card==='나침반' ? active : passive;
        map[card] = source.filter(skill=>skills.includes(skill));
      }
    } else {
      // Preserve the legacy split for custom, unclassified skill lists only.
      const split = (source,indices,left,right) => {
        map[left] = source.filter((_,i)=>indices.includes(i));
        map[right] = source.filter((_,i)=>!indices.includes(i));
      };
      split(active,[0,2,4,6,9,10],'양피지','나침반');
      split(passive,[0,2,4,6,8],'종','거울');
    }
    return map;
  },

  normalizeArcanaSkillMap(classData) {
    return ArcanaApp.classSelector.buildArcanaSkillRules(classData.active,classData.passive,classData.classKey);
  },

  hasSavedData() {
    return Boolean(
      document.querySelector('.arcana-panel.is-saved') ||
      ArcanaApp.equipmentEditor.saved.size ||
      ArcanaApp.state.recommendationGenerated
    );
  },

  resetClassDependentState({ persist = true } = {}) {
    const state = ArcanaApp.state;

    state.passiveTargets = [];
    state.showPassive = false;
    state.selectedTargetSkills = [];
    state.targetSkillLevels = {};
    state.targetSkillPriority20 = [];
    state.characterLevels = {};
    state.selectedEquipmentKeys = ['ring1', 'ring2'];
    state.equipmentOptions = { ring1: [], ring2: [] };
    state.ringOptions = { ring1: [], ring2: [] };
    state.ownedCards = {};
    state.recommendationCards = {};
    state.recommendationMeta = null;
    state.recommendationResult = null;
    state.recommendationValidation = null;
    state.recommendationGenerated = false;
    state.recommendationTab = 'cards';
    state.activeSkillTargets = {};
    state.characterSkillsSaved = false;

    if (persist) {
      ArcanaApp.api.clearCharacterLevels();
      ArcanaApp.api.clearEquipmentOptions();
      ArcanaApp.api.clearOwnedCards();
    }
  },

  clearSavedPanels() {
    const saveMap = {
      characterLevels: 'arcanaSaveCharacterLevels',
      equipmentOptions: 'arcanaSaveEquipment',
      ownedArcanaCards: 'arcanaSaveOwnedCards'
    };

    Object.entries(saveMap).forEach(([panelKey, buttonId]) => {
      ArcanaApp.panelLock.unlock(panelKey, document.getElementById(buttonId));
    });
  },

  getClassName(classKey) {
    return ArcanaApp.classService
      ? ArcanaApp.classService.getName(classKey)
      : '클래스 선택';
  }
};
