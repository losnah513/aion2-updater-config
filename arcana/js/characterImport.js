window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.characterImport = {
  bind() {
    const importer = ArcanaApp.characterImport;
    importer.dialog = document.getElementById('arcanaImportDialog');
    importer.list = document.getElementById('arcanaImportList');
    importer.status = document.getElementById('arcanaImportStatus');
    importer.openButton = document.getElementById('arcanaImportOpen');
    importer.source = document.getElementById('arcanaImportSource');
    importer.clearButton = document.getElementById('arcanaImportClear');
    importer.openButton.addEventListener('click', () => importer.open());
    importer.clearButton.addEventListener('click', () => importer.clear());
    document.getElementById('arcanaImportClose').addEventListener('click', () => importer.dialog.close());
    importer.dialog.addEventListener('click', event => {
      if (event.target === importer.dialog) importer.dialog.close();
    });
    importer.dialog.addEventListener('close', () => {
      if (!importer.dialog.open) importer.request = null;
    });
    const updateFade = () => importer.list.parentElement.toggleAttribute(
      'data-more', importer.list.scrollHeight - importer.list.clientHeight - importer.list.scrollTop > 1
    );
    importer.list.addEventListener('scroll', updateFade, { passive: true });
    new ResizeObserver(updateFade).observe(importer.list);
    window.addEventListener('kinojo:auth-changed', () => {
      const token = importer.getToken();
      if (importer.request && token !== importer.request.token) importer.dialog.close();
      if (ArcanaApp.state.importedCharacter && token !== importer.importToken) importer.clear();
    });
  },

  getToken() {
    return window.KinojoAuth?.getToken() || '';
  },

  isCurrent(request) {
    return ArcanaApp.characterImport.request === request &&
      ArcanaApp.characterImport.dialog.open &&
      ArcanaApp.characterImport.getToken() === request.token;
  },

  async invoke(name, payload) {
    const result = await window.KinojoSupabaseClientCore.invokeEdgeFunction(name, payload);
    if (result?.ok !== true) throw new Error(result?.message || '서버 응답을 확인하지 못했습니다.');
    return result;
  },

  async open() {
    const importer = ArcanaApp.characterImport;
    const token = importer.getToken();
    if (!token) {
      window.KinojoAuth.openLoginModal('로그인하면 본캐와 부캐의 공식 스킬 정보를 불러올 수 있어요.');
      return;
    }
    ArcanaApp.ownedEditor.close();
    const request = { token };
    importer.request = request;
    importer.list.replaceChildren();
    importer.status.textContent = '내 캐릭터 목록을 불러오는 중이에요.';
    importer.dialog.showModal();
    try {
      const response = await importer.invoke('kinojo-member-profile', { action: 'characters', sessionToken: token });
      if (!importer.isCurrent(request)) return;
      const characters = (response.characters || []).filter(character => Number.isSafeInteger(character.characterId) && character.characterId > 0);
      characters.sort((a, b) => Number(b.isMain === true) - Number(a.isMain === true));
      importer.status.textContent = characters.length
        ? '캐릭터를 선택하면 공식 홈페이지 기준으로 현재 스킬을 확인해요.'
        : '계정에 연결된 캐릭터가 없어요. 내 정보에서 캐릭터 연결을 확인해 주세요.';
      for (const character of characters) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'arcana-choice arcana-import-character';
        const name = document.createElement('strong');
        name.textContent = character.characterName;
        const detail = document.createElement('span');
        detail.textContent = [character.isMain ? '본캐' : '부캐', character.serverName, character.className].filter(Boolean).join(' · ');
        button.append(name, detail);
        button.addEventListener('click', () => importer.loadCharacter(request, character));
        importer.list.append(button);
      }
    } catch {
      if (importer.isCurrent(request)) importer.status.textContent = '캐릭터 목록을 불러오지 못했어요. 로그인 상태를 확인하고 다시 열어 주세요.';
    }
  },

  async loadCharacter(request, character) {
    const importer = ArcanaApp.characterImport;
    const buttons = Array.from(importer.list.querySelectorAll('button'));
    buttons.forEach(button => { button.disabled = true; });
    importer.status.textContent = character.characterName + '의 공식 스킬 정보를 확인하는 중이에요.';
    try {
      const id = character.characterId;
      const detail = action => importer.invoke('character-detail-refresh', {
        action, characterMasterId: id, clientVersion: 'KINOJO_WEB_ARCANA'
      });
      const active = job => ['queued', 'running', 'waiting'].includes(job?.status);
      const status = await detail('status');
      if (!importer.isCurrent(request)) return;
      let job = status.job;
      if (!active(job) && !(Date.parse(job?.cooldownUntil) > Date.now())) {
        job = (await detail('start')).job;
        if (!importer.isCurrent(request)) return;
      }
      const deadline = Date.now() + 4 * 60 * 1000;
      while (active(job) && Date.now() < deadline) {
        importer.status.textContent = job.status === 'waiting'
          ? '공식 홈페이지의 조회 대기 중이에요. 순서가 되면 자동으로 이어서 확인해요.'
          : character.characterName + '의 공식 정보를 갱신하는 중이에요.';
        await new Promise(resolve => setTimeout(resolve, 2500));
        if (!importer.isCurrent(request)) return;
        job = (await detail('status')).job;
        if (!importer.isCurrent(request)) return;
      }
      if (active(job)) throw new Error('공식 정보 갱신이 계속 진행 중이에요. 잠시 뒤 이 캐릭터를 다시 선택해 주세요.');
      if (!['completed', 'partial_failed'].includes(job?.status)) {
        throw new Error('공식 스킬 정보를 갱신하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      }
      const snapshot = await detail('overview');
      if (!importer.isCurrent(request)) return;
      if (!snapshot.available || !job.id || snapshot.detailRefresh?.jobId !== job.id) {
        throw new Error('이번에 확인한 공식 스킬 정보가 아직 준비되지 않았어요. 다시 시도해 주세요.');
      }
      importer.apply(character, snapshot, request.token);
      importer.dialog.close();
      importer.openButton.focus({ preventScroll: true });
    } catch (error) {
      if (importer.isCurrent(request)) {
        importer.status.textContent = error.message || '공식 스킬 정보를 불러오지 못했어요. 다시 시도해 주세요.';
        buttons.forEach(button => { button.disabled = false; });
      }
    }
  },

  canUseSkill(skill) {
    const profile = ArcanaApp.state.importedCharacter;
    return !profile || Object.hasOwn(profile.levels, skill);
  },

  apply(character, snapshot, token) {
    const importer = ArcanaApp.characterImport;
    const selector = ArcanaApp.classSelector;
    const state = ArcanaApp.state;
    const className = snapshot.profile?.className;
    const classKey = ArcanaApp.classService.normalizeKey(className, className);
    const classItem = ArcanaApp.classService.getItem(classKey);
    if (!classItem || classItem.disabled) throw new Error('이 캐릭터의 클래스는 아직 아르카나 시뮬레이터에서 지원하지 않아요.');
    const normalize = value => String(value || '').normalize('NFKC').replace(/\s+/g, '');
    const official = new Map();
    for (const entry of snapshot.skills || []) {
      const key = normalize(entry.name);
      const level = Number(entry.level);
      if (key && entry.level != null && Number.isInteger(level) && level >= 0) {
        official.set(key, Math.max(official.get(key) ?? 0, level));
      }
    }
    const levels = Object.fromEntries((selector.resolveClassSkillData(classKey).active || [])
      .map(skill => [skill, official.get(normalize(skill))]).filter(([, level]) => level !== undefined));
    if (!Object.keys(levels).length) throw new Error('공식 정보에서 이 클래스의 액티브 스킬 레벨을 확인하지 못했어요.');
    const previous = state.importedCharacter;
    if (!previous) importer.manualClass = state.currentClassKey;
    const sameCharacter = previous?.id === character.characterId && state.currentClassKey === classKey;
    if (!sameCharacter) {
      selector.resetClassDependentState({ persist: false });
      importer.resetEditors();
    }
    state.importedCharacter = { id: character.characterId, levels };
    importer.importToken = token;
    const updatedAt = new Date(snapshot.detailRefresh.refreshedAt);
    const checked = Number.isFinite(updatedAt.getTime()) ? ' · ' + new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short'
    }).format(updatedAt) + ' 확인' : '';
    importer.source.textContent = (snapshot.profile?.characterName || character.characterName) + ' · 공식 스킬' + checked +
      ' · 반지·카드 입력은 현재 레벨에 추가할 옵션이에요.';
    importer.source.hidden = false;
    importer.clearButton.hidden = false;
    if (sameCharacter) {
      state.selectedTargetSkills = state.selectedTargetSkills.filter(importer.canUseSkill);
      for (const skill of Object.keys(state.targetSkillLevels)) {
        if (!importer.canUseSkill(skill)) delete state.targetSkillLevels[skill];
      }
      state.targetSkillPriority20 = ArcanaApp.skillTargetRules.normalizePriorityOrder(state.targetSkillPriority20, state.targetSkillLevels);
      state.activeSkillTargets = ArcanaApp.app.normalizeActiveSkillTargets(state.selectedTargetSkills, state.targetSkillLevels);
      if (!state.selectedTargetSkills.length) {
        state.characterSkillsSaved = false;
        selector.clearSavedPanels();
      }
      ArcanaApp.skillSelector.render();
      ArcanaApp.app.updateCharacterSaveButtonState();
      ArcanaApp.app.resetRecommendation();
    } else selector.activate(classKey);
  },

  resetEditors() {
    ArcanaApp.equipmentEditor.classKey = null;
    ArcanaApp.ownedEditor.classKey = null;
  },

  clear(classKey = ArcanaApp.characterImport.manualClass || '') {
    const importer = ArcanaApp.characterImport;
    ArcanaApp.state.importedCharacter = null;
    importer.importToken = null;
    importer.source.textContent = '';
    importer.source.hidden = true;
    importer.clearButton.hidden = true;
    ArcanaApp.app.hydrateSavedState({ ownedCards: ArcanaApp.app.defaultOwnedCards });
    importer.resetEditors();
    ArcanaApp.classSelector.activate(classKey);
  }
};
