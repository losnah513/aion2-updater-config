window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.api = {
  jsonpIndex: 0,

  loadInitialData() {
    const apiUrl = ArcanaApp.config && ArcanaApp.config.apiUrl;

    if (!apiUrl) {
      const data = ArcanaApp.api.getFallbackData();
      data.source = 'local_server_bridge_pending';
      return Promise.resolve(data);
    }

    return ArcanaApp.api
      .requestJsonp('getInitialData')
      .then(data => {
        if (!data || data.ok === false) {
          throw new Error(data && data.message ? data.message : '초기 데이터를 불러오지 못했습니다.');
        }
        return data;
      })
      .catch(error => {
        console.warn('[Arcana] Server Engine 전용 API 대기 중. 내장 데이터로 실행합니다.', error);
        return ArcanaApp.api.getFallbackData();
      });
  },

  requestJsonp(action, params = {}) {
    return new Promise((resolve, reject) => {
      const apiUrl = ArcanaApp.config.apiUrl;
      const callbackName = `ARC_JSONP_CALLBACK_${Date.now()}_${ArcanaApp.api.jsonpIndex++}`;
      const script = document.createElement('script');
      const timeoutMs = ArcanaApp.config.requestTimeoutMs || 12000;
      const query = new URLSearchParams({ action, callback: callbackName, ...params });

      let finished = false;
      const timer = window.setTimeout(() => {
        if (finished) return;
        finished = true;
        cleanup();
        reject(new Error('API 요청 시간이 초과되었습니다.'));
      }, timeoutMs);

      function cleanup() {
        window.clearTimeout(timer);
        delete window[callbackName];
        if (script.parentNode) script.parentNode.removeChild(script);
      }

      window[callbackName] = payload => {
        if (finished) return;
        finished = true;
        cleanup();
        resolve(payload);
      };

      script.onerror = () => {
        if (finished) return;
        finished = true;
        cleanup();
        reject(new Error('API 스크립트 로딩에 실패했습니다.'));
      };

      script.src = `${apiUrl}?${query.toString()}`;
      document.body.appendChild(script);
    });
  },

  saveOwnedCards(ownedCards) {
    if (!ArcanaApp.state.importedCharacter) localStorage.setItem('ARCANA_OWNED_CARDS', JSON.stringify(ownedCards || {}));
    return Promise.resolve({ ok: true, local: true });
  },

  loadOwnedCardsFromLocal() {
    return ArcanaApp.api.readLocalObject('ARCANA_OWNED_CARDS', {});
  },

  clearOwnedCards() {
    if (!ArcanaApp.state.importedCharacter) localStorage.removeItem('ARCANA_OWNED_CARDS');
  },

  saveCharacterLevels(levels) {
    /*
     * 액티브 목표 스킬은 현재 화면 분석을 위한 임시 저장값이다.
     * 새로고침/F5/재접속 후에는 이전 선택값을 자동 복원하지 않는다.
     * 과거 localStorage에 남은 legacy 키는 UI와 내부 state 불일치 원인이므로 저장 시에도 제거한다.
     */
    localStorage.removeItem('ARCANA_CHARACTER_LEVELS');
    return Promise.resolve({ ok: true, local: false, sessionOnly: true });
  },

  loadCharacterLevelsFromLocal() {
    // legacy 자동 복원 금지: 저장된 스킬이 화면에만 남고 분석은 불가한 상태를 방지한다.
    localStorage.removeItem('ARCANA_CHARACTER_LEVELS');
    return {};
  },

  clearCharacterLevels() {
    localStorage.removeItem('ARCANA_CHARACTER_LEVELS');
  },

  saveEquipmentOptions(options) {
    if (!ArcanaApp.state.importedCharacter) localStorage.setItem('ARCANA_EQUIPMENT_OPTIONS', JSON.stringify(options || {}));
    return Promise.resolve({ ok: true, local: true });
  },

  loadEquipmentOptionsFromLocal() {
    const fallback = { ring1: [], ring2: [] };
    const equipment = ArcanaApp.api.readLocalObject('ARCANA_EQUIPMENT_OPTIONS', null);

    if (equipment) {
      return {
        ring1: equipment.ring1 || [],
        ring2: equipment.ring2 || []
      };
    }

    return fallback;
  },

  clearEquipmentOptions() {
    if (ArcanaApp.state.importedCharacter) return;
    localStorage.removeItem('ARCANA_EQUIPMENT_OPTIONS');
    localStorage.removeItem('ARCANA_RING_OPTIONS');
  },

  saveRingOptions(rings) {
    // legacy 호환 함수. 실제 저장 키는 ARCANA_EQUIPMENT_OPTIONS 하나로 통일한다.
    return ArcanaApp.api.saveEquipmentOptions(rings || {});
  },

  loadRingOptionsFromLocal() {
    // legacy ARCANA_RING_OPTIONS는 자동 복원하지 않는다.
    return ArcanaApp.api.loadEquipmentOptionsFromLocal();
  },

  clearRingOptions() {
    localStorage.removeItem('ARCANA_RING_OPTIONS');
    ArcanaApp.api.clearEquipmentOptions();
  },

  readLocalObject(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      return fallback;
    }
  },

  mergeOwnedCards(serverOwnedCards) {
    const localOwnedCards = ArcanaApp.api.loadOwnedCardsFromLocal();
    return Object.keys(localOwnedCards).length > 0 ? localOwnedCards : (serverOwnedCards || {});
  },

  getFallbackData() {
    const fallbackActiveByClass = {
      brawler: ['연격', '비각', '폭주', '질풍격', '연환권', '태풍 연타', '회전각', '지면 강타', '철산고', '폭렬권', '승천타', '충격 해제'],
      templar: ['맹렬한 일격', '연속 난타', '포획', '방패 강타', '심판', '섬광 난무', '쇠약의 맹타', '비호의 일격', '방패 돌격', '섬멸', '징벌', '충격 해제'],
      gladiator: ['예리한 일격', '절단의 맹타', '도약 찍기', '유린의 검', '내려찍기', '검기 난무', '발목 베기', '분쇄 파동', '돌진 일격', '공중 결박', '파멸의 맹타', '충격 해제'],
      assassin: ['빠른 베기', '맹수의 포효', '암습', '기습', '심장 찌르기', '폭풍 난무', '회오리 베기', '섬광 베기', '침투', '그림자 낙하', '문양 폭발', '충격 해제'],
      ranger: ['저격', '속사', '올가미 화살', '표적 화살', '송곳 화살', '화살 난사', '광풍 화살', '폭발의 덫', '파열 화살', '제압 화살', '조준 화살', '충격 해제'],
      sorcerer: ['불꽃 화살', '얼음 사슬', '불꽃 작살', '혹한의 바람', '불꽃 폭발', '화염 난사', '빙결', '겨울의 속박', '빙결 폭발', '집중의 기원', '지옥의 화염', '충격 해제'],
      elementalist: ['냉기 충격', '화염 전소', '소환: 불의 정령', '소환: 물의 정령', '협공: 저주', '연속 난사', '소환: 땅의 정령', '공간 지배', '소환: 바람의 정령', '영혼의 절규', '원소 융합', '충격 해제'],
      cleric: ['대지의 응보', '심판의 번개', '약화의 낙인', '신성한 기운', '고통의 연쇄', '벼락 난사', '재생의 빛', '단죄', '치유의 빛', '쾌유의 광휘', '벽력', '충격 해제'],
      chanter: ['격파쇄', '백열격', '돌진 격파', '타격쇄', '암격쇄', '질풍 난무', '열파격', '쾌유의 주문', '진동쇄', '파동격', '회전격', '충격 해제']
    };

    const fallbackPassiveByClass = {
      brawler: ['정신 전환', '전선 유지', '정면 돌파', '위세', '폭주 증폭', '충격 적중', '충격타', '거대한 분노', '회생의 계약', '경량화'],
      gladiator: ['생존 자세', '보호의 갑옷', '피의 흡수', '약점 파악', '공격 준비', '충격 적중', '파괴 충동', '노련한 반격', '생존 의지', '살기 파열'],
      templar: ['체력 강화', '비호의 방패', '단죄의 가호', '철벽 방어', '수호의 인장', '충격 적중', '모욕의 포효', '격앙', '생존 의지', '고통 차단'],
      assassin: ['육감 극대화', '빈틈 노리기', '독 바르기', '배후 강타', '강습 자세', '충격 적중', '기습 자세', '방어 균열', '회생의 계약', '각오'],
      ranger: ['경계의 눈', '집중 포화', '바람의 활력', '집중의 눈', '사냥꾼의 결의', '저항의 결의', '속박의 눈', '근접 사격', '회생의 계약', '사냥꾼의 혼'],
      sorcerer: ['불의 표식', '대지의 로브', '냉기 소환', '불꽃의 로브', '정기 흡수', '저항의 은혜', '냉기의 로브', '강화의 은혜', '회생의 계약', '생기 증발'],
      elementalist: ['정령 타격', '정령 보호', '정령 강림', '침식', '정령 회생', '정신 집중', '연속 역류', '정령 교감', '회생의 계약', '원소 결집'],
      chanter: ['생명의 축복', '십자 방어', '보호진', '고취의 주문', '공격 준비', '충격 적중', '격노의 주문', '대지의 약속', '생존 의지', '바람의 약속'],
      cleric: ['따뜻한 가호', '주신의 가호', '주신의 은총', '치유력 강화', '불사의 장막', '회복 차단', '집중의 기도', '대지의 은총', '생존 의지', '찬란한 가호']
    };

    const pickByColumnIndex = (list, indexes) => indexes
      .map(index => list[index])
      .filter(Boolean);

    const makeArcanaSkills = (active, passive) => ({
      // fallback 데이터도 class_skill_db의 공통 아르카나 규칙과 동일하게 유지한다.
      '성배': [...active, ...passive],
      '양피지': pickByColumnIndex(active, [0, 2, 4, 6, 9, 10]),
      '나침반': pickByColumnIndex(active, [1, 3, 5, 7, 8, 11]),
      '종': pickByColumnIndex(passive, [0, 2, 4, 6, 8]),
      '거울': pickByColumnIndex(passive, [1, 3, 5, 7, 9]),
      '천칭': [...active, ...passive]
    });

    const classSkills = {};
    Object.entries(fallbackActiveByClass).forEach(([key, active]) => {
      const passive = fallbackPassiveByClass[key];
      classSkills[key] = { active, passive, arcanaSkills: makeArcanaSkills(active, passive) };
    });

    return {
      ok: true,
      version: 'ARC-0.3.02',
      targetLevel: 20,
      baseSkillLevel: 10,
      devanionBonus: 4,
      maxCardLevel: 5,
      maxSlotLevel: 4,
      arcanaTypes: ['성배', '양피지', '나침반', '종', '거울', '천칭'],
      skillsByArcana: {},
      classList: ArcanaApp.classSelector ? ArcanaApp.classSelector.normalizeClassList() : [{ key: 'gladiator', name: '검성' }],
      classSkills,
      activeSkills: [],
      passiveSkills: [],
      ownedCards: ArcanaApp.api.loadOwnedCardsFromLocal(),
      source: 'fallback'
    };
  }
};
