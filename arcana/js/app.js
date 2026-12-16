window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.app = {
  async init() {
    const data = await ArcanaApp.api.loadInitialData();
    const state = ArcanaApp.state;

    state.version = ArcanaApp.config.version || data.version || 'ARC-0.3.02';
    state.targetLevel = Number(data.targetLevel || state.targetLevel || 20);
    state.baseSkillLevel = Number(data.baseSkillLevel || state.baseSkillLevel || 10);
    state.devanionBonus = Number(data.devanionBonus || state.devanionBonus || 4);
    state.maxCardLevel = Number(data.maxCardLevel || state.maxCardLevel || 5);
    state.maxSlotLevel = Number(data.maxSlotLevel || state.maxSlotLevel || 4);
    state.arcanaTypes = data.arcanaTypes || state.arcanaTypes;
    state.classList = ArcanaApp.classSelector.normalizeClassList(data.classList || state.classList);
    state.classSkills = ArcanaApp.app.normalizeClassSkillData(data.classSkills || {});

    ArcanaApp.app.hydrateSavedState(data);

    ArcanaApp.ui.renderAll();
    ArcanaApp.app.bindEvents();
  },



  normalizeClassSkillData(classSkills = {}) {
    const result = {};
    const mergeSkillData = (current = {}, next = {}) => {
      const mergeList = (a, b) => Array.from(new Set([...(a || []), ...(b || [])].map(item => String(item || '').trim()).filter(Boolean)));
      const mergeArcana = (a = {}, b = {}) => {
        const arcanaMap = {};
        [...Object.keys(a || {}), ...Object.keys(b || {})].forEach(arcanaName => {
          arcanaMap[arcanaName] = mergeList(a[arcanaName], b[arcanaName]);
        });
        return arcanaMap;
      };

      return {
        active: mergeList(current.active, next.active),
        passive: mergeList(current.passive, next.passive),
        arcanaSkills: mergeArcana(current.arcanaSkills, next.arcanaSkills)
      };
    };

    Object.entries(classSkills || {}).forEach(([rawKey, value]) => {
      const key = ArcanaApp.classService
        ? ArcanaApp.classService.normalizeKey(rawKey)
        : rawKey;
      if (!key) return;

      result[key] = mergeSkillData(result[key], value || {});
    });

    return result;
  },

  hydrateSavedState(data = {}) {
    const state = ArcanaApp.state;
    ArcanaApp.app.defaultOwnedCards = data.ownedCards || {};
    const savedCharacter = ArcanaApp.api.loadCharacterLevelsFromLocal();
    const savedEquipment = ArcanaApp.api.loadEquipmentOptionsFromLocal();
    const savedOwnedCards = ArcanaApp.api.mergeOwnedCards(data.ownedCards || {});
    const selectedSkills = Array.isArray(savedCharacter.selectedTargetSkills)
      ? savedCharacter.selectedTargetSkills
      : [];

    state.pendingClassKey = '';
    state.currentClassKey = '';
    state.hasSelectedClass = false;
    state.activeSkills = [];
    state.passiveSkills = [];
    state.skillsByArcana = {};
    state.selectedTargetSkills = selectedSkills;
    state.targetSkillLevels = savedCharacter.targetSkillLevels || {};
    state.targetSkillPriority20 = ArcanaApp.skillTargetRules
      ? ArcanaApp.skillTargetRules.normalizePriorityOrder(savedCharacter.targetSkillPriority20 || [], state.targetSkillLevels)
      : (savedCharacter.targetSkillPriority20 || []);
    state.activeSkillTargets = ArcanaApp.app.normalizeActiveSkillTargets(selectedSkills, state.targetSkillLevels);
    state.characterLevels = savedCharacter.characterLevels || {};
    state.characterSkillsSaved = selectedSkills.length > 0;
    state.equipmentOptions = ArcanaApp.app.normalizeRingOptions(savedEquipment);
    state.ringOptions = ArcanaApp.app.normalizeRingOptions(savedEquipment);
    state.selectedEquipmentKeys = ['ring1', 'ring2'];
    state.ownedCards = savedOwnedCards || {};
    state.recommendationCards = {};
    state.recommendationMeta = null;
    state.recommendationResult = null;
    state.recommendationGenerated = false;
    state.recommendationTab = 'cards';
  },

  normalizeRingOptions(options = {}) {
    return {
      ring1: Array.isArray(options.ring1) ? options.ring1 : [],
      ring2: Array.isArray(options.ring2) ? options.ring2 : []
    };
  },

  normalizeActiveSkillTargets(selectedSkills = [], targetSkillLevels = {}) {
    return selectedSkills.reduce((map, skill) => {
      map[skill] = Number(targetSkillLevels[skill] || ArcanaApp.state.targetLevel || 20);
      return map;
    }, {});
  },

  bindEvents() {
    if (ArcanaApp.app._eventsBound) return;
    ArcanaApp.app._eventsBound = true;

    ArcanaApp.classSelector.bind();
    ArcanaApp.characterImport.bind();
    ArcanaApp.tabs.bind();
    ArcanaApp.confirmModal.bind();
    ArcanaApp.app.bindCharacterSave();
    ArcanaApp.app.bindEquipmentSave();
    ArcanaApp.app.bindArcanaCardSave();
    ArcanaApp.app.bindSimulation();
    ArcanaApp.app.bindDesktopActions();
  },

  bindCharacterSave() {
    const saveButton = document.getElementById('arcanaSaveCharacterLevels');
    const clearButton = document.getElementById('arcanaClearCharacterLevels');
    if (!saveButton || !clearButton) return;

    saveButton.addEventListener('click', async () => {
      if (saveButton.dataset.editMode === 'saved') {
        ArcanaApp.panelLock.unlock('characterLevels', saveButton);
        ArcanaApp.state.characterSkillsSaved = false;
        ArcanaApp.app.updateRecommendationButtonState();
        ArcanaApp.panelLock.showMessage('characterLevels', '기존 선택을 유지한 채 수정할 수 있어요. 변경 후 다시 저장해주세요.');
        return;
      }

      if (!ArcanaApp.state.selectedTargetSkills || ArcanaApp.state.selectedTargetSkills.length === 0) {
        ArcanaApp.panelLock.showMessage('characterLevels', '최소 1개 이상 선택해야 저장할 수 있어요.');
        ArcanaApp.app.updateCharacterSaveButtonState();
        return;
      }

      try {
        ArcanaApp.panelLock.setSaving('characterLevels', saveButton);
        ArcanaApp.state.targetSkillPriority20 = ArcanaApp.skillTargetRules
          ? ArcanaApp.skillTargetRules.normalizePriorityOrder(ArcanaApp.state.targetSkillPriority20 || [], ArcanaApp.state.targetSkillLevels || {})
          : (ArcanaApp.state.targetSkillPriority20 || []);
        ArcanaApp.state.activeSkillTargets = ArcanaApp.app.normalizeActiveSkillTargets(ArcanaApp.state.selectedTargetSkills, ArcanaApp.state.targetSkillLevels || {});
        await ArcanaApp.api.saveCharacterLevels({
          selectedTargetSkills: ArcanaApp.state.selectedTargetSkills,
          targetSkillLevels: ArcanaApp.state.targetSkillLevels || {},
          targetSkillPriority20: ArcanaApp.state.targetSkillPriority20 || [],
          activeSkillTargets: ArcanaApp.state.activeSkillTargets
        });
        ArcanaApp.state.characterSkillsSaved = true;
        ArcanaApp.panelLock.setSaved('characterLevels', saveButton, '선택한 액티브 스킬이 저장되었어요. 다시 고르려면 초기화를 눌러주세요.');
        ArcanaApp.app.updateCharacterSaveButtonState();
        ArcanaApp.app.updateRecommendationButtonState();
      } catch (error) {
        ArcanaApp.panelLock.unlock('characterLevels', saveButton);
        ArcanaApp.panelLock.showMessage('characterLevels', error.message);
      }
    });

    clearButton.addEventListener('click', () => {
      ArcanaApp.state.passiveTargets = [];
      ArcanaApp.state.selectedTargetSkills = [];
      ArcanaApp.state.targetSkillLevels = {};
      ArcanaApp.state.targetSkillPriority20 = [];
      ArcanaApp.state.characterLevels = {};
      ArcanaApp.state.activeSkillTargets = {};
      ArcanaApp.state.characterSkillsSaved = false;
      ArcanaApp.api.clearCharacterLevels();
      ArcanaApp.skillSelector.render();
      ArcanaApp.panelLock.unlock('characterLevels', saveButton);
      ArcanaApp.app.resetRecommendation();
      ArcanaApp.app.updateCharacterSaveButtonState();
      ArcanaApp.app.updateRecommendationButtonState();
    });
  },

  bindEquipmentSave() {
    const editor = ArcanaApp.equipmentEditor;
    const panelKey = 'equipmentOptions';
    const persist = async clear => {
      const key = editor.activeKey;
      const button = document.getElementById(clear ? 'arcanaClearEquipment' : 'arcanaSaveEquipment');
      button.disabled = true;
      try {
        const slots = clear ? [] : editor.collectRing(key);
        const equipment = { ...ArcanaApp.state.equipmentOptions, [key]: slots };
        await ArcanaApp.api.saveEquipmentOptions(equipment);
        ArcanaApp.state.equipmentOptions = equipment;
        ArcanaApp.state.ringOptions = equipment;
        if (clear) {
          editor.draft[key] = [];
          editor.saved.delete(key);
        } else editor.saved.add(key);
        ArcanaApp.app.resetRecommendation();
        ArcanaApp.panelLock.showMessage(panelKey, clear ? '선택한 반지의 옵션을 초기화했어요.' : '선택한 반지의 옵션을 저장했어요.');
      } catch (error) {
        ArcanaApp.panelLock.showMessage(panelKey, error.message);
      } finally {
        editor.updateChoices();
      }
    };
    document.getElementById('arcanaSaveEquipment').addEventListener('click', () => persist(false));
    document.getElementById('arcanaClearEquipment').addEventListener('click', () => persist(true));
  },

  bindArcanaCardSave() {
    const saveButton = document.getElementById('arcanaSaveOwnedCards');
    const clearButton = document.getElementById('arcanaClearOwnedCards');
    if (!saveButton || !clearButton) return;

    saveButton.addEventListener('click', async () => {
      if (saveButton.dataset.editMode === 'saved') {
        ArcanaApp.panelLock.unlock('ownedArcanaCards', saveButton);
        ArcanaApp.panelLock.showMessage('ownedArcanaCards', '저장된 보유 아르카나를 유지한 채 수정할 수 있어요. 변경 후 다시 저장해주세요.');
        return;
      }

      try {
        const ownedCards = ArcanaApp.cardEditor.collect();
        ArcanaApp.panelLock.setSaving('ownedArcanaCards', saveButton);
        ArcanaApp.state.ownedCards = ownedCards;
        await ArcanaApp.api.saveOwnedCards(ownedCards);
        ArcanaApp.panelLock.setSaved('ownedArcanaCards', saveButton, '보유 아르카나 정보가 저장되었어요. 수정하려면 수정하기를 눌러주세요.');
        ArcanaApp.app.resetRecommendation();
      } catch (error) {
        ArcanaApp.panelLock.unlock('ownedArcanaCards', saveButton);
        ArcanaApp.panelLock.showMessage('ownedArcanaCards', error.message);
      }
    });

    clearButton.addEventListener('click', () => {
      ArcanaApp.state.ownedCards = {};
      ArcanaApp.api.clearOwnedCards();
      ArcanaApp.ownedEditor.render(true);
      ArcanaApp.panelLock.unlock('ownedArcanaCards', saveButton);
      ArcanaApp.app.resetRecommendation();
    });
  },

  bindDesktopActions() {
    const a = ArcanaApp;
    const save = document.getElementById('arcanaSaveAll');
    const reset = document.getElementById('arcanaResetAll');
    const notify = message => window.KinojoToast?.show ? window.KinojoToast.show(message) : window.alert(message);
    save.onclick = async () => {
      const state = a.state;
      save.disabled = reset.disabled = true;
      try {
        // Validate both rings and all cards before any persistence.
        const rings = a.equipmentEditor.collect();
        const cards = a.cardEditor.collect();
        const {selectedTargetSkills, targetSkillLevels, targetSkillPriority20, activeSkillTargets} = state;
        await a.api.saveCharacterLevels({selectedTargetSkills,targetSkillLevels,targetSkillPriority20,activeSkillTargets});
        await a.api.saveEquipmentOptions(rings);
        await a.api.saveOwnedCards(cards);
        Object.assign(state, {characterSkillsSaved:!!selectedTargetSkills.length,
          equipmentOptions:rings, ringOptions:rings, ownedCards:cards});
        a.equipmentEditor.saved = new Set(['ring1','ring2'].filter(key=>rings[key].length));
        a.equipmentEditor.renderChoices();
        a.app.resetRecommendation();
        notify('스킬과 양쪽 반지, 아르카나 설정을 저장했어요.');
      } catch (error) { notify(error.message); }
      finally { save.disabled = reset.disabled = false; }
    };
    reset.onclick = () => {
      if (!window.confirm('스킬 목표, 반지 두 개와 아르카나 설정, 분석 결과를 모두 초기화할까요?')) return;
      a.api.clearEquipmentOptions();
      a.state.equipmentOptions = a.state.ringOptions = {ring1:[],ring2:[]};
      a.equipmentEditor.classKey = null;
      a.equipmentEditor.render();
      document.getElementById('arcanaClearCharacterLevels').click();
      document.getElementById('arcanaClearOwnedCards').click();
      a.skillSelector.render();
      notify('전체 설정을 초기화했어요.');
    };
  },

  bindSimulation() {
    const button = document.getElementById('arcanaRunSimulation');
    button.addEventListener('click', () => {
      const reason = ArcanaApp.app.analysisBlockReason();
      if (reason) {
        ArcanaApp.panelLock.showMessage('recommendArcanaCards', reason);
        if (window.KinojoToast?.show) window.KinojoToast.show(reason, { duration: 3500 });
        else window.alert(reason);
        return;
      }
      const state = ArcanaApp.state;
      try {
        const equipment = ArcanaApp.equipmentEditor.collect();
        const cards = ArcanaApp.cardEditor.collect();
        state.equipmentOptions = equipment;
        state.ringOptions = equipment;
        state.ownedCards = cards;
        ArcanaApp.ui.renderRecommendationResult(ArcanaApp.gearPlan.generate());
        if (ArcanaApp.tabs.media.matches) {
          ArcanaApp.tabs.showPanel('arcanaAnalysisTab', false);
          document.getElementById('arcanaAnalysisPanel').scrollTop = 0;
        }
        ArcanaApp.tabs.setRecommendTab('advice');
        if (!ArcanaApp.tabs.media.matches) document.getElementById('arcanaAnalysisPanel').scrollIntoView({block:'start'});
        ArcanaApp.panelLock.showMessage('recommendArcanaCards', state.recommendationMeta.summary);
      } catch (error) {
        state.recommendationGenerated = false;
        state.recommendationMeta = null;
        state.recommendationCards = {};
        ArcanaApp.cardEditor.renderRecommendationArea();
        window.KinojoToast?.show(error.message || '분석 중 오류가 발생했어요.');
        ArcanaApp.tabs.syncResultActions();
        ArcanaApp.panelLock.showMessage('recommendArcanaCards', error.message || '분석 중 오류가 발생했어요.');
      }
    });
    ArcanaApp.app.updateRecommendationButtonState();
  },

  updateCharacterSaveButtonState() {
    const saveButton = document.getElementById('arcanaSaveCharacterLevels');
    if (!saveButton) return;

    const panel = document.querySelector('[data-panel-key="characterLevels"]');
    const isSaved = Boolean(panel && panel.classList.contains('is-saved'));
    const hasClass = Boolean(ArcanaApp.state.hasSelectedClass);
    const hasSelection = Boolean((ArcanaApp.state.selectedTargetSkills || []).length > 0);

    if (isSaved) {
      saveButton.disabled = false;
      return;
    }

    saveButton.disabled = !(hasClass && hasSelection);


  },

  analysisBlockReason() {
    const state = ArcanaApp.state;
    if (!state.hasSelectedClass) return '먼저 클래스를 선택하거나 캐릭터를 불러오세요.';
    if (state.selectedTargetSkills.length) {
      return state.characterSkillsSaved ? '' : '스킬 선택 저장이 필요해요. 하단의 저장을 눌러 주세요.';
    }
    return state.passiveTargets?.length ? '' : '스킬 탭에서 액티브를 선택해 저장하거나 패시브 목표를 선택해 주세요.';
  },

  canRunRecommendation() {
    return !ArcanaApp.app.analysisBlockReason();
  },

  updateRecommendationButtonState() {
    const button = document.getElementById('arcanaRunSimulation');
    if (!button) return;

    if (ArcanaApp.tabs.media && !ArcanaApp.tabs.media.matches) {
      const skillSave = document.getElementById('arcanaSaveCharacterLevels');
      if (skillSave.dataset.editMode === 'saved') {
        ArcanaApp.panelLock.unlock('characterLevels',skillSave);
        ArcanaApp.skillSelector.render();
      }
    }
    const reason = ArcanaApp.app.analysisBlockReason();
    button.hidden = false;
    button.setAttribute('aria-disabled', String(Boolean(reason)));
    ArcanaApp.tabs.syncResultActions();
    ArcanaApp.ui.renderSummary();

    if (reason || !ArcanaApp.state.recommendationGenerated) {
      ArcanaApp.panelLock.showMessage(
        'recommendArcanaCards',
        reason || '분석을 시작할 준비가 되었어요.'
      );
    }
  },

  resetRecommendation() {
    ArcanaApp.state.recommendationCards = {};
    ArcanaApp.state.recommendationMeta = null;
    ArcanaApp.state.recommendationResult = null;
    ArcanaApp.state.recommendationGenerated = false;
    ArcanaApp.state.recommendationTab = 'cards';
    ArcanaApp.cardEditor.renderRecommendationArea();

    ArcanaApp.state.recommendationValidation = null;
    ArcanaApp.ownedEditor.render();

    ArcanaApp.panelLock.showMessage('recommendArcanaCards', '');
    ArcanaApp.app.updateRecommendationButtonState();
  }
};

document.addEventListener('DOMContentLoaded', ArcanaApp.app.init);

