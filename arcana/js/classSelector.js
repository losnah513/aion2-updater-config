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
    document.getElementById('arcanaMainLayout').hidden = !state.hasSelectedClass;
    document.getElementById('arcanaClassPrompt').hidden = state.hasSelectedClass;
  },

  bind() {
    const picker = document.getElementById('arcanaClassPicker');
    picker.addEventListener('click', event => {
      const button = event.target.closest('button[data-class-key]:enabled');
      if (button) ArcanaApp.classSelector.choose(button.dataset.classKey);
    });
    const rail = picker.parentElement;
    const updateEdges = () => {
      rail.toggleAttribute('data-more-left', picker.scrollLeft > 1);
      rail.toggleAttribute('data-more-right', picker.scrollWidth - picker.clientWidth - picker.scrollLeft > 1);
    };
    picker.addEventListener('scroll', updateEdges, { passive: true });
    const observer = new ResizeObserver(updateEdges);
    observer.observe(picker);
    for (const button of picker.children) observer.observe(button);
    updateEdges();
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
        const confirmed = await ArcanaApp.confirmModal.open('클래스를 변경하면 지금 저장한 내용은 초기화돼요. 그래도 새 클래스로 바꿔볼까요?');
        if (!confirmed) return;
      }
      ArcanaApp.ownedEditor.close();
      if (hadClass) selector.resetClassDependentState();
      state.currentClassKey = nextKey;
      state.pendingClassKey = nextKey;
      state.hasSelectedClass = true;
      selector.applyClassSkillData(nextKey);
      selector.clearSavedPanels();
      ArcanaApp.tabs.showPanel('arcanaSkillsTab', false);
      ArcanaApp.ui.renderAll();
      await ArcanaApp.skillSelector.ensureIconData();
      ArcanaApp.skillSelector.refreshIcons();
    } finally {
      picker.removeAttribute('aria-busy');
      selector.changingClass = false;
      picker.querySelector('[data-class-key="' + nextKey + '"]').focus({ preventScroll: true });
    }
  },


  applyClassSkillData(classKey) {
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

    ArcanaApp.state.arcanaTypes = ['성배', '양피지', '나침반', '종', '거울', '천칭'];
    ArcanaApp.state.activeSkills = Array.from(new Set((classData.active || []).map(skill => String(skill).trim()).filter(Boolean)));
    ArcanaApp.state.passiveSkills = Array.from(new Set((classData.passive || []).map(skill => String(skill).trim()).filter(Boolean)));
    ArcanaApp.state.skillsByArcana = ArcanaApp.classSelector.normalizeArcanaSkillMap({
      ...classData,
      active: ArcanaApp.state.activeSkills,
      passive: ArcanaApp.state.passiveSkills
    });
  },


  getArcanaSkillRuleSpecs() {
    return {
      '양피지': { type: 'active', letters: ['f', 'h', 'j', 'l', 'o', 'p'], expectedCount: 6 },
      '나침반': { type: 'active', letters: ['g', 'i', 'k', 'm', 'n', 'q'], expectedCount: 6 },
      '종': { type: 'passive', letters: ['f', 'h', 'j', 'l', 'n'], expectedCount: 5 },
      '거울': { type: 'passive', letters: ['g', 'i', 'k', 'm', 'o'], expectedCount: 5 }
    };
  },

  buildArcanaSkillRules(activeSkills, passiveSkills) {
    const active = Array.from(new Set((activeSkills || []).map(skill => String(skill).trim()).filter(Boolean)));
    const passive = Array.from(new Set((passiveSkills || []).map(skill => String(skill).trim()).filter(Boolean)));
    const skillColumnIndex = letter => {
      const text = String(letter || '').trim().toLowerCase();
      const index = 'abcdefghijklmnopqrstuvwxyz'.indexOf(text);
      const startIndex = 'abcdefghijklmnopqrstuvwxyz'.indexOf('f');
      return index >= startIndex ? index - startIndex : -1;
    };
    const byLetters = (source, letters) => (letters || [])
      .map(letter => source[skillColumnIndex(letter)])
      .filter(Boolean);

    const specs = ArcanaApp.classSelector.getArcanaSkillRuleSpecs();
    const map = {
      '성배': Array.from(new Set([...active, ...passive])),
      '천칭': Array.from(new Set([...active, ...passive]))
    };

    Object.keys(specs).forEach(arcanaName => {
      const spec = specs[arcanaName];
      const source = spec.type === 'passive' ? passive : active;
      map[arcanaName] = byLetters(source, spec.letters);
    });

    return map;
  },

  validateArcanaSkillPool(arcanaName, pool, skillType) {
    const specs = ArcanaApp.classSelector.getArcanaSkillRuleSpecs();
    const spec = specs[arcanaName];
    const normalizedPool = Array.from(new Set((pool || []).map(skill => String(skill).trim()).filter(Boolean)));

    if (!spec) return normalizedPool;

    const activeSet = new Set((ArcanaApp.state.activeSkills || []).map(skill => String(skill).trim()).filter(Boolean));
    const passiveSet = new Set((ArcanaApp.state.passiveSkills || []).map(skill => String(skill).trim()).filter(Boolean));
    const expectedSet = spec.type === 'passive' ? passiveSet : activeSet;
    const wrongTypeSet = spec.type === 'passive' ? activeSet : passiveSet;
    const typeSafePool = normalizedPool.filter(skill => expectedSet.has(skill) && !wrongTypeSet.has(skill));
    const isValid = typeSafePool.length === spec.expectedCount;

    if (!isValid) {
      console.warn('[Arcana] 스킬 pool 검증 실패. 전체 pool을 비우지 않고 원본 후보를 유지합니다:', {
        arcanaName,
        expectedType: spec.type,
        expectedCount: spec.expectedCount,
        actualCount: typeSafePool.length,
        pool: typeSafePool,
        originalPool: normalizedPool
      });
      return normalizedPool;
    }

    return typeSafePool;
  },

  normalizeArcanaSkillMap(classData) {
    /*
     * 아르카나 스킬 슬롯은 모든 클래스가 같은 공통 규칙을 사용한다.
     * - 성배/천칭: 액티브 F~Q + 패시브 F~O
     * - 양피지: 액티브 F/H/J/L/O/P
     * - 나침반: 액티브 G/I/K/M/N/Q
     * - 종: 패시브 F/H/J/L/N
     * - 거울: 패시브 G/I/K/M/O
     *
     * Apps Script 응답의 arcanaSkills를 웹에서 재해석/검증하던 구 로직은
     * 수호성처럼 특정 클래스에서 액티브가 탈락하는 원인이 되어 제거했다.
     * 웹은 class_skill_db에서 읽은 active/passive 목록을 기준으로 공통 규칙만 적용한다.
     */
    const active = Array.from(new Set((classData.active || []).map(skill => String(skill).trim()).filter(Boolean)));
    const passive = Array.from(new Set((classData.passive || []).map(skill => String(skill).trim()).filter(Boolean)));
    return ArcanaApp.classSelector.buildArcanaSkillRules(active, passive);
  },

  hasSavedData() {
    return Boolean(
      document.querySelector('.arcana-panel.is-saved') ||
      ArcanaApp.equipmentEditor.saved.size ||
      ArcanaApp.state.recommendationGenerated
    );
  },

  resetClassDependentState() {
    const state = ArcanaApp.state;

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
    state.recommendationGenerated = false;
    state.recommendationTab = 'cards';
    state.activeSkillTargets = {};
    state.characterSkillsSaved = false;

    ArcanaApp.api.clearCharacterLevels();
    ArcanaApp.api.clearEquipmentOptions();
    ArcanaApp.api.clearOwnedCards();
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
