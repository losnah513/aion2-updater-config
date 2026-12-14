window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.equipmentEditor = {
  minSkills: 4,
  maxSkills: 6,
  activeKey: 'ring1',
  draft: { ring1: [], ring2: [] },
  saved: new Set(),

  render() {
    const editor = ArcanaApp.equipmentEditor;
    const state = ArcanaApp.state;
    if (editor.classKey !== state.currentClassKey) {
      editor.classKey = state.currentClassKey;
      editor.activeKey = 'ring1';
      editor.saved.clear();
      const skills = ArcanaApp.skillSelector.getActiveSkills();
      for (const key of ['ring1', 'ring2']) {
        editor.draft[key] = Array.from(new Set((state.equipmentOptions[key] || [])
          .map(slot => slot.skill).filter(skill => skills.includes(skill)))).slice(0, editor.maxSkills);
      }
    }
    editor.renderChoices();
  },

  renderChoices() {
    const editor = ArcanaApp.equipmentEditor;
    const tabs = document.getElementById('arcanaEquipmentToggleRow');
    if (!tabs.childElementCount) {
      for (const [key, name] of [['ring1', '첫 번째 반지'], ['ring2', '두 번째 반지']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'arcana-choice';
        button.dataset.ringKey = key;
        const label = document.createElement('span');
        label.className = 'arcana-segment-label';
        label.textContent = name;
        button.append(label);
        button.addEventListener('click', () => {
          editor.activeKey = key;
          ArcanaApp.panelLock.showMessage('equipmentOptions');
          editor.updateChoices();
        });
        tabs.append(button);
      }
    }

    const choices = document.getElementById('arcanaEquipmentEditor');
    choices.replaceChildren();
    for (const skill of ArcanaApp.skillSelector.getActiveSkills()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'arcana-choice';
      button.dataset.ringSkill = skill;
      button.append(ArcanaApp.skillSelector.createLabel(skill));
      button.addEventListener('click', () => {
        const selection = editor.draft[editor.activeKey];
        const index = selection.indexOf(skill);
        if (index >= 0) selection.splice(index, 1);
        else if (selection.length < editor.maxSkills) selection.push(skill);
        editor.saved.delete(editor.activeKey);
        editor.updateChoices();
        ArcanaApp.app.resetRecommendation();
      });
      choices.append(button);
    }
    editor.updateChoices();
  },

  updateChoices() {
    const editor = ArcanaApp.equipmentEditor;
    const selection = editor.draft[editor.activeKey];
    const saved = editor.saved.has(editor.activeKey);
    for (const tab of document.querySelectorAll('[data-ring-key]')) {
      tab.setAttribute('aria-pressed', tab.dataset.ringKey === editor.activeKey);
    }
    for (const button of document.querySelectorAll('[data-ring-skill]')) {
      const selected = selection.includes(button.dataset.ringSkill);
      button.setAttribute('aria-pressed', selected);
      button.disabled = !selected && selection.length >= editor.maxSkills;
    }
    document.getElementById('arcanaRingCount').textContent =
      `${selection.length} / ${editor.maxSkills} 선택 · ${saved ? '저장됨' : editor.minSkills + '개부터 저장'}`;
    document.getElementById('arcanaSaveEquipment').disabled = selection.length < editor.minSkills || saved;
    document.getElementById('arcanaClearEquipment').disabled = selection.length === 0;
  },

  collectRing(key) {
    const editor = ArcanaApp.equipmentEditor;
    const selection = editor.draft[key];
    const source = ArcanaApp.state.importedCharacter?.equipped?.rings[key];
    const unchanged = source && selection.length === source.length && source.every(slot => selection.includes(slot.skill));
    if (!unchanged && selection.length && selection.length < editor.minSkills) {
      const name = key === 'ring1' ? '첫 번째 반지' : '두 번째 반지';
      throw new Error(`${name}의 스킬을 ${editor.minSkills}개 이상 선택하거나 초기화해주세요.`);
    }
    return selection.map(skill => ({ skill, level: 1 }));
  },

  collect() {
    const editor = ArcanaApp.equipmentEditor;
    return { ring1: editor.collectRing('ring1'), ring2: editor.collectRing('ring2') };
  }
};
