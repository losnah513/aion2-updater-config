window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.tabs = {
  activeId: 'arcanaSkillsTab',

  bind() {
    const save = document.getElementById('arcanaSaveResult');
    save.onclick = () => {
      if (!ArcanaApp.state.recommendationGenerated) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([ArcanaApp.cardEditor.getGuideText()], {type:'text/plain;charset=utf-8'}));
      link.download = '아르카나-추천-가이드.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    };
    document.getElementById('arcanaClearResult').onclick = () => ArcanaApp.app.resetRecommendation();
    const list = document.getElementById('arcanaMobileTabs');
    list.addEventListener('click', event => {
      const tab = event.target.closest('[role="tab"]');
      if (tab) ArcanaApp.tabs.showPanel(tab.id, false);
    });
    list.addEventListener('keydown', event => {
      const buttons = Array.from(list.querySelectorAll('[role="tab"]'));
      const index = buttons.indexOf(event.target);
      if (index < 0) return;
      const next = { ArrowLeft: (index + buttons.length - 1) % buttons.length,
        ArrowRight: (index + 1) % buttons.length, Home: 0, End: buttons.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      ArcanaApp.tabs.showPanel(buttons[next].id, true);
    });
    ArcanaApp.tabs.media = window.matchMedia('(max-width: 760px), (max-width: 1000px) and (pointer: coarse)');
    ArcanaApp.tabs.media.addEventListener('change', () => {
      ArcanaApp.classSelector.positionEntry();
      ArcanaApp.tabs.showPanel(ArcanaApp.tabs.activeId, false);
    });
    ArcanaApp.tabs.showPanel(ArcanaApp.tabs.activeId, false);
  },

  showPanel(id, focus) {
    ArcanaApp.tabs.activeId = id;
    const mobile = ArcanaApp.tabs.media.matches;
    ArcanaApp.ownedEditor.close();
    const dock = document.getElementById('arcanaMobileActions');
    const run = document.getElementById('arcanaRunSimulation');
    if (ArcanaApp.tabs.origin) {
      const [save, , clear] = dock.children;
      ArcanaApp.tabs.origin.append(save, clear);
      if (!save.dataset.editMode && save.dataset.fullLabel) save.textContent = save.dataset.fullLabel;
      ArcanaApp.tabs.origin = null;
    }
    dock.hidden = !mobile;
    const desktop = document.getElementById('arcanaDesktopActions');
    desktop.hidden = mobile;
    if (!mobile) {
      document.getElementById('arcanaClearAll').before(run);
      for (const button of document.querySelectorAll('.arcana-board-actions [data-edit-mode="saved"]')) {
        ArcanaApp.panelLock.unlock(button.closest('[data-panel-key]').dataset.panelKey, button);
      }
    }
    else {
      const current = document.getElementById(document.getElementById(id).getAttribute('aria-controls'));
      const actions = current.querySelector('.arcana-board-actions') || document.getElementById('arcanaResultActions');
      const [save, clear] = actions.children;
      ArcanaApp.tabs.origin = actions;
      if (!save.dataset.editMode && !current.classList.contains('is-saving')) {
        save.dataset.fullLabel ||= save.dataset.originalText || save.textContent;
        save.dataset.originalText ||= save.dataset.fullLabel;
        save.textContent = '저장';
      }
      dock.append(save, run, clear);
    }
    ArcanaApp.tabs.syncResultActions();
    for (const tab of document.querySelectorAll('#arcanaMobileTabs [role="tab"]')) {
      const selected = tab.id === id;
      tab.setAttribute('aria-selected', selected);
      tab.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      panel.hidden = mobile && !selected;
      if (mobile) {
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tab.id);
      } else {
        panel.removeAttribute('role');
        panel.setAttribute('aria-labelledby', panel.querySelector('h2').id);
      }
      if (selected && focus) tab.focus();
    }
  },

  syncResultActions() {
    document.getElementById('arcanaResultActions').hidden = !ArcanaApp.state.recommendationGenerated || ArcanaApp.tabs.media?.matches;
    for (const id of ['arcanaSaveResult','arcanaClearResult']) {
      document.getElementById(id).disabled = !ArcanaApp.state.recommendationGenerated;
    }
  },

  setRecommendTab(tabKey) {
    ArcanaApp.state.recommendationTab = tabKey;
    ArcanaApp.cardEditor.renderRecommendationArea();
  }
};
