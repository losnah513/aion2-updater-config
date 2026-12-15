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
    const entry = prompt.parentElement;
    workspace.hidden = !state.hasSelectedClass;
    prompt.hidden = state.hasSelectedClass;
    if (state.hasSelectedClass && workspace.nextElementSibling !== entry) workspace.after(entry);
    if (!state.hasSelectedClass && workspace.previousElementSibling !== entry) workspace.before(entry);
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

    // Sorcerer official slot groups do not follow the local fallback order.
    if (passive.includes('불꽃의 로브') && active.includes('빙결 폭발')) {
      const compass = new Set(['겨울의 속박','빙결','얼음 사슬','충격 해제','혹한의 바람','화염 난사']);
      const mirror = new Set(['강화의 은혜','대지의 로브','불꽃의 로브','생기 증발','정기 흡수']);
      map['나침반'] = active.filter(name => compass.has(name));
      map['양피지'] = active.filter(name => !compass.has(name));
      map['거울'] = passive.filter(name => mirror.has(name));
      map['종'] = passive.filter(name => !mirror.has(name));
    }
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
