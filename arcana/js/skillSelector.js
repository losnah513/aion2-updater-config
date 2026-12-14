window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.skillSelector = {
  iconCache: {},
  iconLoading: {},

  render() {
    ArcanaApp.gearPlan.render();
    const selector = ArcanaApp.skillSelector;
    const state = ArcanaApp.state;
    const wrapper = document.getElementById('arcanaTargetSkillList');
    const focusedSkill = wrapper.contains(document.activeElement) ? document.activeElement.dataset.skill : null;
    const locked = wrapper.closest('.is-saved, .is-saving');
    wrapper.replaceChildren();

    for (const skill of selector.getActiveSkills()) {
      const level = Number(state.targetSkillLevels[skill] || 0);
      const current = state.importedCharacter?.levels[skill];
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
      button.setAttribute('aria-label', skill + (current == null ? (known ? '' : ', 현재 레벨 미확인') : ', 기준 ' + current + '레벨') + (level ? ', 목표 ' + level + '레벨' : '') + (priority ? ', 중요 ' + priority : ''));

      const icon = selector.createIcon(skill);
      if (priority) {
        const rank = document.createElement('span');
        rank.className = 'arcana-skill-priority';
        rank.textContent = priority;
        icon.append(rank);
      }
      const label = selector.createLabel(skill);
      const text = document.createElement('span');
      text.className = 'arcana-active-text';
      text.classList.toggle('has-prefix', label.classList.contains('has-prefix'));
      const badge = document.createElement('span');
      badge.className = 'arcana-active-level';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '[LV. ' + (level || 20) + ']';
      if (state.importedCharacter) {
        badge.classList.add('arcana-current-level');
        badge.textContent = known ? '기준 ' + current + (level ? ' → ' + level : '') : '미확인';
      }
      text.append(label, badge);
      button.append(icon, text);
      button.addEventListener('click', () => selector.toggle(skill));
      wrapper.append(button);
      if (focusedSkill === skill) button.focus({ preventScroll: true });
    }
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
