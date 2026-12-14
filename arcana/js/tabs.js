window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.tabs = {
  activeId: 'arcanaSkillsTab',

  bind() {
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
    ArcanaApp.tabs.media = window.matchMedia('(max-width: 760px)');
    ArcanaApp.tabs.media.addEventListener('change', () => ArcanaApp.tabs.showPanel(ArcanaApp.tabs.activeId, false));
    ArcanaApp.tabs.showPanel(ArcanaApp.tabs.activeId, false);
  },

  showPanel(id, focus) {
    ArcanaApp.tabs.activeId = id;
    const mobile = ArcanaApp.tabs.media.matches;
    ArcanaApp.ownedEditor.close();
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

  setRecommendTab(tabKey) {
    ArcanaApp.state.recommendationTab = tabKey;
    ArcanaApp.cardEditor.renderRecommendationArea();
  }
};
