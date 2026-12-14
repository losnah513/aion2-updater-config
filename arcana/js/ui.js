window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.ui = {
  renderOrder: [
    ['classSelector', 'render'],
    ['skillSelector', 'render'],
    ['equipmentEditor', 'render'],
    ['cardEditor', 'render']
  ],

  renderAll() {
    const errors = [];

    ArcanaApp.ui.renderOrder.forEach(([moduleName, methodName]) => {
      try {
        const module = ArcanaApp[moduleName];
        if (module && typeof module[methodName] === 'function') {
          module[methodName]();
        }
      } catch (error) {
        errors.push({ moduleName, error });
        console.error(`[Arcana] renderAll: ${moduleName}.${methodName} 실패`, error);
      }
    });

    if (ArcanaApp.app && typeof ArcanaApp.app.updateCharacterSaveButtonState === 'function') {
      try { ArcanaApp.app.updateCharacterSaveButtonState(); } catch (error) { console.error('[Arcana] 스킬 저장 버튼 상태 갱신 실패', error); }
    }

    if (ArcanaApp.app && typeof ArcanaApp.app.updateRecommendationButtonState === 'function') {
      try { ArcanaApp.app.updateRecommendationButtonState(); } catch (error) { console.error('[Arcana] 추천 버튼 상태 갱신 실패', error); }
    }

    return { ok: errors.length === 0, errors };
  },

  renderSummary() {
    const state = ArcanaApp.state;
    const summary = document.getElementById('arcanaAnalysisSummary');
    summary.replaceChildren();
    const count = Object.values(ArcanaApp.ownedEditor.draft).filter(slots => slots.some(slot => slot.skill)).length;
    const items = [
      ['선택 클래스', ArcanaApp.classService.getName(state.currentClassKey)],
      ['저장한 스킬', (state.characterSkillsSaved ? state.selectedTargetSkills.length : 0) + '개'],
      ['보유 카드', count + '개']
    ];
    for (const [label, value] of items) {
      const item = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      item.append(term, detail);
      summary.append(item);
    }
  },

  renderRecommendationResult(result) {
    const payload = result || {};
    ArcanaApp.state.recommendationCards = payload.cards || payload || {};
    ArcanaApp.state.recommendationMeta = payload.meta || ArcanaApp.state.recommendationMeta;
    ArcanaApp.state.recommendationResult = payload;
    ArcanaApp.state.recommendationGenerated = true;
    ArcanaApp.state.recommendationTab = 'cards';
    ArcanaApp.cardEditor.renderRecommendationArea();
  }
};
