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
    importer.refresh = document.getElementById('arcanaRefresh');
    importer.summary = document.getElementById('arcanaCharacterSummary');
    importer.summary.addEventListener('click', () => {
      const expanded = importer.summary.getAttribute('aria-expanded') === 'true';
      importer.summary.setAttribute('aria-expanded', String(!expanded));
    });
    importer.summary.closest('.arcana-character-entry').addEventListener('keydown', event => {
      if (event.key !== 'Escape' || importer.summary.getAttribute('aria-expanded') !== 'true') return;
      importer.summary.setAttribute('aria-expanded', 'false');
      importer.summary.focus();
      event.stopPropagation();
    });
    ArcanaApp.snapshotCache.prune();
    window.addEventListener('pageshow', () => ArcanaApp.snapshotCache.prune());
    importer.refresh.onclick = () => {
      if (importer.refresh.disabled) return;
      if(importer.retry)return importer.retry();
      const pending = ArcanaApp.app.pendingUpdate();
      if (pending) return pending.click();
      const last = importer.last;
      if (!last || importer.getToken() !== importer.importToken) return;
      if (last.name) return importer.search(last.name, last.server, true);
      ArcanaApp.ownedEditor.close();
      importer.list.replaceChildren();
      importer.dialog.classList.add('kj-refresh');
      importer.title.textContent = '내 캐릭터 최신화';
      importer.request = {token:importer.getToken()};
      importer.loadCharacter(importer.request, last.character, true);
    };
    importer.openButton.addEventListener('click', () => importer.open());
    window.addEventListener('kinojo:auth-changed',()=>{importer.retry=null;importer.stopFlow?.()});
    importer.title = document.getElementById('arcanaImportTitle');
    importer.field = document.getElementById('arcanaPublicName');
    importer.field.addEventListener('input', () => importer.field.setCustomValidity(''));
    document.getElementById('arcanaPublicSearch').addEventListener('submit', event => {
      event.preventDefault();
      const match = importer.field.value.normalize('NFKC').trim().match(/^([가-힣a-zA-Z0-9]{1,20})\s*\[\s*([가-힣]{1,12})\s*\]$/);
      if (!match) {
        importer.field.setCustomValidity('캐릭터명[서버] 형식으로 입력해 주세요. 예) 고데기[지켈]');
        importer.field.reportValidity();
        return;
      }
      importer.search(match[1], match[2]);
    });
    importer.clearButton.addEventListener('click', () => importer.clear());
    document.getElementById('arcanaImportClose').addEventListener('click', () => importer.dialog.close());
    importer.dialog.addEventListener('click', event => {
      if (event.target === importer.dialog) importer.dialog.close();
    });
    importer.dialog.addEventListener('close', () => {
      if (!importer.dialog.open) importer.dialog.classList.remove('kj-refresh');
      if (!importer.dialog.open && !importer.request?.inline && !importer.request?.preview) {
        importer.request = null;
        // Dismissing a second lookup must not strand the previous preview.
        if (importer.summary.dataset.sync === 'checking' && ArcanaApp.state.importedCharacter?.verification) {
          importer.syncStatus('failed');
          ArcanaApp.app.updateRecommendationButtonState();
        }
      }
    });
    if (ArcanaApp.characterCarousel?.preview) queueMicrotask(() => importer.open());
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
      (request.preview ? request.preview.state === ArcanaApp.state.importedCharacter : request.inline || ArcanaApp.characterImport.dialog.open) &&
      ArcanaApp.characterImport.getToken() === request.token;
  },

  async invoke(name, payload) {
    const result = await window.KinojoSupabaseClientCore.invokeEdgeFunction(name, payload);
    if (result?.ok !== true) throw new Error(result?.message || '서버 응답을 확인하지 못했습니다.');
    return result;
  },

  beginGauge(request,name,retry){
    this.stopFlow?.();
    request.inline=true;request.name=name;request.retry=retry;
    clearTimeout(this.ageTimer);
    this.retry=null;
    this.dialog.close();
    this.gauge(request);
  },
  gauge(request,progress,label){
    if(this.request!==request)return;
    const empty=!this.source.hidden?null:document.querySelector('.kj-welcome:not([hidden])');
    const el=empty||this.summary.parentElement;
    if(request.el!==el){this.stopFlow?.();request.el=el}
    const b=empty?.querySelector('button')||this.refresh;
    if(empty) empty.querySelector('.kjWho').textContent=request.name;
    b.disabled=true;b.textContent='확인 중';
    const p=progress?.overall||request.overall;
    // Guest progress can arrive as a stage label without an overall counter.
    const stage=/^장비·아르카나 확인 중\s+(\d+)\/(\d+)$/.exec(label||'');
    const pct=p?.total?Math.round(100*p.done/p.total):
      stage&&Number(stage[2])>0?Math.round(100*Number(stage[1])/Number(stage[2])):request.preview?35:15;
    const part=Object.entries({weapon:'무기',armor:'방어구',accessory:'장신구',arcana:'아르카나',daevanion:'데바니온'}).find(([k])=>progress?.[k]?.done<progress?.[k]?.total);
    const text=part?part[1]+' 확인 중 · '+progress[part[0]].done+'/'+progress[part[0]].total:
      label?String(label).slice(0,30):request.preview?'장비와 스킬 확인 중':'캐릭터 정보 확인 중';
    KJLookup.flow(el,text,pct);
    this.stopFlow=()=>{KJLookup.flow(el);this.stopFlow=null;if(empty){empty.querySelector('.kjWho').textContent='캐릭터 미선택';b.textContent='↻ 최신화';b.disabled=true}else this.updateRefresh()};
  },
  endGauge(request,failed,reason){
    if(this.request!==request)return;
    request.done=true;
    this.stopFlow?.();
    clearTimeout(this.ageTimer);
    if(!failed){
      this.ageTimer=setTimeout(()=>{
        if(this.last && this.summary.dataset.sync==='ready')this.syncStatus('stale');
      },86400000);
    }
    if(failed){
      const empty=!this.source.hidden?null:document.querySelector('.kj-welcome:not([hidden])');
      if(empty)empty.querySelector('.kjWho').textContent=request.name+' · 조회 실패';
      else this.syncStatus('failed');
      this.retry=request.retry;
      const btn=empty?.querySelector('button')||this.refresh;
      if(btn.textContent!=='점검 중'){btn.disabled=false;btn.textContent='↻ 재시도'}
      window.KinojoToast?.show(reason||'최신 정보를 확인하지 못했어요.');
    }
  },

  async open() {
    const importer = ArcanaApp.characterImport;
    const token = importer.getToken();
    if (!token && !ArcanaApp.characterCarousel?.preview) {
      KJLookup.mine(()=>{if(!importer.dialog.open)importer.open()});
      return;
    }
    ArcanaApp.ownedEditor.close();
    importer.dialog.classList.remove('kj-refresh');
    importer.title.textContent = '내 캐릭터 선택';
    importer.stopFlow?.();
    const request = { token };
    importer.request = request;
    ArcanaApp.characterCarousel.beginList(importer, request);
    importer.dialog.showModal();
    try {
      if (!token) {
        const rows = await ArcanaApp.characterCarousel.publicProfiles().catch(() => []);
        if (!importer.isCurrent(request)) return;
        if (rows.length) return ArcanaApp.characterCarousel.show(importer, request, rows);
        ArcanaApp.characterCarousel.endList(importer, request);
        importer.status.textContent = '공개 프로필을 불러오지 못했어요. 다시 시도하거나 로그인해 주세요.';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'arcana-btn';
        retry.textContent = '다시 시도';
        retry.onclick = () => importer.open();
        importer.list.append(retry);
        return;
      }
      const rows = await ArcanaApp.characterCarousel.members(importer,token);
      if (!importer.isCurrent(request)) return;
      const characters = rows.filter(character => Number.isSafeInteger(character.characterId) && character.characterId > 0);
      if (characters.length && ArcanaApp.characterCarousel?.show) {
        return ArcanaApp.characterCarousel.show(importer, request, characters);
      }
      ArcanaApp.characterCarousel.endList(importer, request);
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
      if (!importer.isCurrent(request)) return;
      ArcanaApp.characterCarousel.endList(importer, request);
      importer.status.textContent = '캐릭터 목록을 불러오지 못했어요. 로그인 상태를 확인하고 다시 열어 주세요.';
    }
  },

  updateRefresh() {
    if (!this.refresh || !this.summary) return;
    const mode = this.summary.dataset.sync;
    const current = mode === 'ready' && !ArcanaApp.tabs.media?.matches;
    this.refresh.disabled = current || mode === 'checking';
    this.refresh.title = current ? '최신 정보가 반영되어 있어요.' :
      mode === 'checking' ? '최신 정보를 확인하고 있어요.' :
      mode === 'changed' ? '새 정보를 적용합니다.' : '공식 정보를 다시 확인합니다.';
  },

  showRefresh(name, job, elapsed, idle=0) {
    const status = this.status;
    const p = job.progress || {}, total = p.overall?.total, done = p.overall?.done;
    const measured = total > 0 && Number.isFinite(done);
    const pct = measured ? Math.min(100, Math.max(0,Math.floor(done*100/total))) : null;
    const add = (parent, tag, text, cls) => {
      const el = document.createElement(tag);
      if(cls) el.className = cls;
      if(text) el.textContent = text;
      parent.append(el);
      return el;
    };
    const card = document.createElement('span');
    card.className = 'kj-refresh-card';
    const hero = add(card,'span','','kj-refresh-hero');
    const top = add(hero,'span','','kj-refresh-line');
    add(top,'strong',name);
    add(top,'b',measured ? pct+'%' : '확인 중');
    const track = add(hero,'span','','kj-refresh-track');
    track.setAttribute('role','progressbar');
    track.setAttribute('aria-label','최신화 진행률');
    const fill = add(track,'span');
    if(measured){
      track.setAttribute('aria-valuenow',String(pct));
      fill.style.width = pct+'%';
    }
    const info = add(hero,'span','','kj-refresh-line');
    const waiting = job.status==='waiting';
    const label = job.ahead ? '앞에 '+job.ahead+'명 대기 중' : waiting ? '공식 조회 대기 중' :
      idle>=30 ? '진행 지연' : job.status==='queued' ? '다음 단계 대기' : job.label || '장비 정보 확인 중';
    add(info,'span',label);
    add(info,'span',elapsed+'초 경과');
    const groups = {weapon:'무기',armor:'방어구',accessory:'장신구',arcana:'아르카나',daevanion:'데바니온'};
    for(const [key,title] of Object.entries(groups)){
      const g=p[key];
      if(!g?.total) continue;
      const row=add(card,'span','','kj-refresh-line kj-refresh-group');
      add(row,'span',title);
      add(row,'b',(g.done ?? 0)+' / '+g.total);
      if(g.failed) row.dataset.failed='true';
      else if(g.done===g.total) row.dataset.complete='true';
    }
    if(p.overall?.failed) add(card,'span','실패 '+p.overall.failed+'건','kj-refresh-error');
    const detail = waiting && job.resumeAt ? new Date(job.resumeAt).toLocaleTimeString('ko-KR')+' 이후 재개 예정' :
      idle>=30 ? idle+'초 동안 변동이 없어 서버 상태를 확인하고 있어요.' : job.currentLabel;
    if(detail) add(card,'span',detail,'kj-refresh-note');
    status.replaceChildren(card);
  },

  syncStatus(mode, overall) {
    const bar = this.summary;
    if (!bar) return;
    const run = document.getElementById('arcanaRunSimulation');
    const busy = mode === 'checking';
    const previous = bar.dataset.sync;
    const measured = busy && overall?.total > 0 && Number.isFinite(overall.done);
    const value = measured ? Math.max(0, Math.min(99, Math.floor(100*overall.done/overall.total))) : null;
    const [label, text] = {
      checking: ['최신 정보 확인 중', '스킬을 먼저 고르세요. 확인이 끝나면 분석할 수 있어요.'],
      ready: ['✓ 최신 정보 적용 완료', '선택한 목표를 저장하면 분석할 수 있어요.'],
      changed: ['새 정보 도착', '목표는 유지돼요. 최신 장비를 적용해 주세요.'],
      stale: ['최신화 가능','최신 정보를 확인할 수 있어요.'],
      stored: ['저장 정보 사용', '공식 정보를 확인하지 못했어요.'],
      failed: ['확인 실패', '이전 정보예요. 다시 시도해 주세요.']
    }[mode];
    bar.dataset.sync = mode;
    ArcanaApp.classSelector.positionEntry();
    bar.lastElementChild.textContent = label + (measured ? ' '+value+'%' : '');
    const name = bar.querySelector('#arcanaCharacterName');
    if (name && (!busy || previous !== mode || !bar.querySelector('.sync-hint'))) {
      let hint = bar.querySelector('.sync-hint');
      if (!hint) {
        const icon = document.createElement('img');
        icon.alt = '';
        icon.className = 'sync-icon';
        icon.onerror = () => {icon.hidden = true;};
        bar.prepend(icon);
        hint = document.createElement('span');
        hint.className = 'sync-hint';
        hint.setAttribute('role','status');
        name.after(hint);
      }
      const icon = bar.firstElementChild;
      const url = ArcanaApp.classService.getIconUrl(ArcanaApp.state.currentClassKey);
      if (url && icon.getAttribute('src') !== url) {icon.hidden=false; icon.src=url;}
      hint.textContent = text;
    }
    for (const node of [bar,run]) {
      if (!node) continue;
      node.classList.toggle('sync-unknown',busy && !measured);
      node.style.setProperty('--sync-progress', (value ?? (mode==='ready'?100:0))+'%');
    }
  },

  signature(data) {
    return JSON.stringify([data.profile.className, data.skills.map(s => [s.category,s.name,s.level]),
      data.skillSources.parts, data.skillSources.options, data.skillSources.effects]);
  },

  preview(request, lookup, local) {
    const member = lookup.character;
    const show = (snapshot, label, matched = false) => {
      if (snapshot?.skillSources?.parts?.some(p=>/^Ring[12]$/.test(p.slot)&&!Array.isArray(p.ringStats))) return;
      if (!snapshot || request.done || request.preview || !this.isCurrent(request)) return;
      const age = Date.now() - Date.parse(snapshot.detailRefresh?.refreshedAt);
      if (!(age >= 0 && (matched || age < 86400000)) || snapshot.skillSources?.parts?.length !== 20 ||
          snapshot.skillSources.boardCount !== 4 || !snapshot.skills?.length ||
          snapshot.profile.characterName.toLowerCase() !== (member?.characterName || lookup.name).toLowerCase() ||
          (member?.serverId && Number(member.serverId) !== Number(snapshot.profile.serverId))) return;
      const signature = this.signature(snapshot);
      this.finish(request, lookup, snapshot, 'preview');
      request.preview = {signature, state:ArcanaApp.state.importedCharacter, source:this.source.textContent};
      request.preview.state.verification = '장비 옵션을 확인하고 있어요.';
      this.syncStatus('checking', request.overall);
      this.gauge(request);
      ArcanaApp.app.updateRecommendationButtonState();
      this.source.textContent = label + ' · 공식 확인 중 · ' + request.preview.source;
    };
    request.showMatch = snapshot => show(snapshot, '구성 일치 저장본', true);
    Promise.resolve(local).then(row => show(row,'기기 저장본')).catch(() => {});
    this.invoke('character-detail-refresh', {action:'arcanaPreview', ...(member ?
      {characterMasterId:member.characterId} : {name:lookup.name, server:lookup.server})}).then(data => {
      if (request.done || !this.isCurrent(request)) return;
      show(data.snapshot,'키노조 저장본');
    }).catch(() => {});
  },

  resumeAnalysis(request) {
    if (!request.analysisQueued) return;
    request.analysisQueued = false;
    if (!this.isCurrent(request)) return;
    const reason = ArcanaApp.app.analysisBlockReason();
    if (reason) {
      window.KinojoToast?.show(reason);
      return;
    }
    document.getElementById('arcanaRunSimulation').click();
  },

  endPreview(request, message) {
    request.done = true;
    if (!request.preview) return false;
    if (this.isCurrent(request)) {
      request.preview.state.verification = message === '저장 정보 일치' || message.includes('공식 미확인') ? '' :
        message.startsWith('새 정보') ? '캐릭터 정보에서 최신 정보를 적용한 뒤 분석해 주세요.' : '확인에 실패했어요. 캐릭터를 다시 조회해 주세요.';
      if (message === '저장 정보 일치') this.mark(request,'analysisInput');
      this.syncStatus(message.startsWith('새 정보') ? 'changed' :
        message === '저장 정보 일치' ? 'ready' : message.includes('공식 미확인') ? 'stored' : 'failed');
      ArcanaApp.app.updateRecommendationButtonState();
      this.source.textContent = message + ' · ' + request.preview.source;
      if (request.analysisQueued && message !== '저장 정보 일치') {
        if (message.startsWith('새 정보')) {
          window.KinojoToast?.show('장비가 달라졌어요. 최신 정보를 적용하면 분석을 이어가요.');
        } else {
          request.analysisQueued = false;
          window.KinojoToast?.show('공식 정보를 확인하지 못해 자동 분석을 취소했어요.');
        }
      }
    }
    return true;
  },

  finish(request, lookup, snapshot, cached) {
    request.basic?.remove();
    this.mark(request,cached === 'preview' ? 'savedView' : 'result');
    if (cached !== 'preview') {
      request.done = true;
      if (request.preview) {
        if (!this.isCurrent(request)) return;
        if (request.partial || snapshot.detailRefresh?.status === 'partial_failed' || !snapshot.skillSources) {
          this.endPreview(request,'일부 확인 실패 · 이전 저장본');this.endGauge(request,true);
          return;
        }
        const changed = this.signature(snapshot) !== request.preview.signature;
        if (!cached || cached === 'server') ArcanaApp.snapshotCache.write(lookup.key, snapshot);
        if (!changed || cached === true) {
          this.endPreview(request,cached===true?'기기 저장본 · 공식 미확인':'저장 정보 일치');
          if(cached!==true)this.resumeAnalysis(request);
          this.endGauge(request,cached===true);
          return;
        }
        // apply() keeps valid goals for the same character. Never replace
        // drafts with a partial response or a stale local fallback.
        request.preview=null;
      }
    }
    const profile = snapshot.profile;
    const character = lookup.character || {
      characterId:'guest-' + profile.serverId + '-' + profile.characterName,
      characterName:profile.characterName
    };
    this.apply(character, snapshot, request.token);
    if (cached !== 'preview') {
      this.syncStatus(cached === true || cached === 'previous' || request.partial ||
        snapshot.detailRefresh?.status === 'partial_failed' ? 'stored' : 'ready');
    }
    if (cached !== 'preview') ArcanaApp.app.updateRecommendationButtonState();
    this.mark(request,'applied');
    if (cached !== 'preview' && !request.partial && snapshot.skillSources)
      this.mark(request,'analysisInput');
    this.last = lookup;
    this.refresh.hidden = false;
    if (cached && cached !== 'preview') this.source.textContent = (cached === 'previous' ? '갱신 실패 · 이전 정상본' :
      cached === 'server' ? '키노조 저장본' : '저장본') + ' · ' + this.source.textContent;
    if (!cached || cached === 'server') ArcanaApp.snapshotCache.write(lookup.key, snapshot);
    const close = () => {
      this.dialog.close();
      if (this.summary.getClientRects().length) this.summary.focus({preventScroll:true});
      else if (lookup.character) this.openButton.focus({preventScroll:true});
      else this.field.blur();
    };
    if(cached==='preview'){this.gauge(request);return}
    this.endGauge(request,this.summary.dataset.sync!=='ready');
    close();
    if(request.analysisQueued && this.summary.dataset.sync==='ready')this.resumeAnalysis(request);
  },

  mark(request, phase) {
    if (!request.trace || !window.performance?.mark) return;
    window.performance.mark('arcana.' + phase, {detail:{trace:request.trace}});
  },

  showBasic(request, data, expected) {
    if (!data || request.basic || request.preview || request.done || !this.isCurrent(request)) return;
    if (data.name?.toLowerCase() !== expected.characterName.toLowerCase() ||
        (expected.serverId && Number(data.serverId) !== Number(expected.serverId)) ||
        !Array.isArray(data.skills) || !Array.isArray(data.items)) return;
    // Informational only. Do not feed partially collected data into the editors or snapshot cache.
    const panel = document.createElement('details');
    panel.className = 'arcana-basic';
    const title = document.createElement('summary');
    title.textContent = [data.name, data.className, data.power && '전투력 ' + data.power.toLocaleString('ko-KR')]
      .filter(Boolean).join(' · ');
    const body = document.createElement('div');
    body.textContent = [
      [data.level && 'Lv. ' + data.level, data.itemLevel && '아이템 레벨 ' + data.itemLevel].filter(Boolean).join(' · '),
      '세부 옵션 확인 중',
      ...data.skills.map(([name,level])=>name + ' Lv. ' + level),
      ...data.items.map(([slot,name])=>slot + ' · ' + name)
    ].join('\n');
    panel.append(title,body);
    this.list.append(panel);
    request.basic = panel;
    this.mark(request,'basic');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if (panel.isConnected && panel.getClientRects().length && this.isCurrent(request))
        this.mark(request,'basicPaint');
    }));
  },

  async search(name, server, force = false) {
    const importer = ArcanaApp.characterImport;
    ArcanaApp.ownedEditor.close();
    const request = { token: importer.getToken() };
    importer.request = request;
    importer.dialog.classList.toggle('kj-refresh',force);
    importer.title.textContent = force ? '캐릭터 최신화' : name + '[' + server + '] 캐릭터 조회';
    importer.list.replaceChildren();
    importer.status.textContent = force ? '공식 정보를 확인하고 있어요.' : '키노조 저장된 스킬과 장비 구성을 확인하고 있어요.';

    importer.beginGauge(request,name,()=>importer.search(name,server,true));
    const started = Date.now();
    request.trace = window.crypto?.randomUUID?.();
    importer.mark(request,"start");
    try {
      const lookup = {name, server, key:['public',server,name]};
      const reading = !force && ArcanaApp.snapshotCache.read(lookup.key);
      if (!force) importer.preview(request,lookup,reading);
      const local = reading && await Promise.race([reading,new Promise(resolve => setTimeout(resolve,80))]);
      let start = true, resumed = false;
      while (importer.isCurrent(request)) {
        const elapsed = Math.floor((Date.now() - started) / 1000);
        if (elapsed >= 155) throw new Error('조회 시간이 초과됐어요. 다시 시도해 주세요.');
        let timer;
        // A delayed response can outlive the client timer. Never issue a second start.
        const timeout = Symbol('lookup timeout');
        const result = await Promise.race([
          importer.invoke('character-detail-refresh', { action:'guestSkills', name, server, start, wantBasic:!request.basic && !request.preview, webComposition:1, preferStored: !force, ...(start && local ? {hasLocal:true} : {}) }),
          new Promise(resolve => { timer = setTimeout(() => resolve(timeout), start ? 35000 : 20000); })
        ]).finally(() => clearTimeout(timer));
        if (!importer.isCurrent(request)) return;
        if (result === timeout) {
          if (resumed) throw new Error('응답이 늦어지고 있어요. 다시 시도해 주세요.');
          resumed = true;
          start = false;
          importer.status.textContent = '진행 중인 조회를 다시 확인하고 있어요.';
          continue;
        }
        importer.showBasic(request,result.basic,{characterName:name});
        if (result.matching) request.showMatch?.(result.matching);
        if(result.state==='local' && local && !force){request.done=true;return importer.search(name,server,true)}
        if (result.state === 'local' && local) {
          importer.finish(request, lookup, local, true);
          return;
        }
        if (result.state === 'completed') {
          importer.mark(request,'serverComplete');
          importer.finish(request, lookup, result.snapshot, result.stored ? "server" : false);
          if (force) window.KinojoToast?.show('서버에서 제공하는 최근 공식 정보를 불러왔어요.');
          return;
        }
        if (result.state !== 'running') throw new Error(result.label || '공식 정보를 확인하지 못했어요.');
        request.overall = result.progress?.overall;
        if (request.preview) importer.syncStatus('checking',request.overall);
        importer.gauge(request,result.progress,result.label);
        if(force) importer.status.textContent=result.label||'공식 정보 확인 중';
        else importer.status.textContent = result.label + ' · ' + elapsed + '초 경과';
        start = false;
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    } catch (error) {
      if (!importer.isCurrent(request)) return;
      request.basic?.remove();
      importer.endPreview(request,'확인 실패 · 이전 저장본');
      if(request.inline){importer.endGauge(request,true,error.message);return}
      importer.status.textContent = error.message || '조회에 실패했어요.';
      const retry = document.createElement('button');
      retry.className = 'arcana-btn arcana-btn-ghost';
      importer.configureRetry(retry, error, () => importer.search(name, server, force));
      importer.list.append(retry);
    }
  },

  progressText(name, job, elapsed, idle) {
    const progress = job.progress || {};
    const overall = progress.overall;
    const waiting = job.status === 'waiting';
    const delayed = !waiting && idle >= 30;
    const state = waiting ? '공식 홈페이지 조회 대기' : delayed ? '진행 지연' :
      job.status === 'queued' ? '다음 단계 대기' : '갱신 중';
    const lines = [name + ' · ' + state + ' · ' + elapsed + '초 경과'];
    if (overall?.total) {
      const groups = { weapon: '무기', armor: '방어구', accessory: '장신구', arcana: '아르카나', daevanion: '데바니온' };
      const counts = Object.entries(groups).filter(([key]) => progress[key]?.total)
        .map(([key, label]) => label + ' ' + progress[key].done + '/' + progress[key].total);
      lines.push(counts.join(' · '));
      if (overall.failed) lines.push('실패 ' + overall.failed + '건');
    }
    if (delayed) lines.push(idle + '초 동안 진행 내역이 바뀌지 않았어요. 서버 상태를 확인 중이에요.');
    else if (waiting && job.resumeAt) lines.push(new Date(job.resumeAt).toLocaleTimeString('ko-KR') + ' 이후 재개 예정');
    else if (job.currentLabel) lines.push(job.currentLabel);
    return lines.join('\n');
  },

  async loadCharacter(request, character, force = false) {
    const importer = ArcanaApp.characterImport;
    request.basic?.remove();
    request.basic = null;
    request.trace = window.crypto?.randomUUID?.();
    importer.mark(request,'start');
    request.analysisQueued = false;
    request.done = false;
    importer.beginGauge(request,character.characterName,()=>importer.loadCharacter(importer.request={token:importer.getToken()},character,true));
    request.partial = false;
    const buttons = Array.from(importer.list.querySelectorAll('button'));
    buttons.forEach(button => { button.disabled = true; });
    importer.status.textContent = character.characterName + (force ? '의 공식 정보를 확인하고 있어요.' : '의 저장된 스킬과 장비 구성을 확인하고 있어요.');
    if(force) importer.showRefresh(character.characterName,{},0);
    let lookup, detail;
    try {
      const id = character.characterId;
      const account = window.KinojoAuth?.getAccount?.()?.id;
      lookup = {character, key:['member',String(account || ''),id,character.serverName || '',character.characterName]};
      if (!importer.isCurrent(request)) return;
      const started = Date.now();
      const deadline = started + 4 * 60 * 1000;
      const timeoutMessage = '4분 동안 완료를 확인하지 못해 상태 조회를 종료했어요. 다시 시도하면 기존 작업부터 확인해요.';
      detail = async (action, options = {}) => {
        let timer;
        try {
          return await Promise.race([
            importer.invoke('character-detail-refresh', {
              action, ...options, includeSkillSources: action === 'overview', characterMasterId: id, clientVersion: 'KINOJO_WEB_ARCANA'
            }),
            new Promise((_, reject) => {
              timer = setTimeout(() => reject(new Error(Date.now() >= deadline ? timeoutMessage :
                '서버 응답이 늦어지고 있어요. 다시 시도하면 진행 상태부터 확인해요.')),
                Math.min(20000, Math.max(0, deadline - Date.now())));
            })
          ]);
        } finally { clearTimeout(timer); }
      };
      const active = job => ['queued', 'running', 'waiting'].includes(job?.status);
      if (!force) importer.preview(request,lookup,account && ArcanaApp.snapshotCache.read(lookup.key));
      const status = await detail('status', {preferStored:!force, startIfChanged:!force, inlineStart:true, webComposition:1});
      if (!importer.isCurrent(request)) return;
      if (!force && status.matching) request.showMatch?.(status.matching);
      if (!force && status.stored) {
        importer.finish(request, lookup, status.stored, 'server');
        return;
      }
      let job = status.job;
      if (!active(job) && !(Date.parse(job?.cooldownUntil) > Date.now())) {
        job = (await detail('start', {preferStored:!force})).job;
        if (!importer.isCurrent(request)) return;
      }
      let previous, previousPoll = false;
      let changed = started;
      while (active(job)) {
        const now = Date.now();
        if (now >= deadline) throw new Error(timeoutMessage);
        const marker = JSON.stringify([job.id, job.phase, job.requestCount, job.progress, job.currentLabel]);
        if (marker !== previous) { previous = marker; changed = now; }
        request.overall = job.progress?.overall;
        if (request.preview) importer.syncStatus('checking',request.overall);
        importer.gauge(request,job.progress,job.currentLabel);
        if(request.inline) importer.status.textContent=job.currentLabel||'공식 정보 확인 중';
        else if(force) importer.showRefresh(character.characterName,job,Math.floor((now-started)/1000),Math.floor((now-changed)/1000));
        else importer.status.textContent = job.ahead ? '앞에 ' + job.ahead + '명 대기 중 · 자동으로 시작해요.' :
          importer.progressText(character.characterName, job,
          Math.floor((now - started) / 1000), Math.floor((now - changed) / 1000));
        await new Promise(resolve => setTimeout(resolve, Math.min(!previousPoll && !request.preview ? 1250 : 2500, deadline - now)));
        if (!importer.isCurrent(request)) return;
        if (Date.now() >= deadline) throw new Error(timeoutMessage);
        previousPoll = true;
        const poll = await detail('status',{wantBasic:!request.basic && !request.preview});
        if (!importer.isCurrent(request)) return;
        if ((poll.job?.id || poll.job?.completedJobId) !== job.id) throw new Error('조회 작업이 변경됐어요. 다시 확인해 주세요.');
        importer.showBasic(request,poll.basic,character);
        job = poll.job;
      }
      if (!['completed', 'partial_failed'].includes(job?.status)) {
        const retryAt = Date.parse(job?.cooldownUntil);
        const suffix = retryAt > Date.now() ? ' ' + new Date(retryAt).toLocaleTimeString('ko-KR') + ' 이후 다시 시도해 주세요.' : '';
        throw new Error((job?.lastErrorMessage || '공식 스킬 정보를 갱신하지 못했어요.') + suffix);
      }
      importer.mark(request,'serverComplete');
      request.partial = job.status === 'partial_failed';
      if (request.preview) importer.syncStatus('checking',job.progress?.overall);
      else request.plate?.update(job,0,0);
      importer.status.textContent = '공식 스킬 정보를 시뮬레이터에 반영하고 있어요.';
      const completedId = job.completedJobId || job.id;
      const snapshot = await detail('overview');
      if (!importer.isCurrent(request)) return;
      if (!snapshot.available || !completedId || snapshot.detailRefresh?.jobId !== completedId) {
        throw new Error('이번에 확인한 공식 스킬 정보가 아직 준비되지 않았어요. 다시 시도해 주세요.');
      }
      importer.finish(request, lookup, snapshot, false);
      if (force && Date.parse(status.job?.cooldownUntil) > Date.now() && !active(status.job)) {
        const time = new Date(status.job.cooldownUntil).toLocaleTimeString('ko-KR', {hour:'2-digit',minute:'2-digit',second:'2-digit'});
        window.KinojoToast?.show('서버 저장본을 불러왔어요. 공식 갱신은 ' + time + ' 이후 가능해요.', {duration:4500});
      }
    } catch (error) {
      if (importer.isCurrent(request)) {
        request.basic?.remove();
        importer.endPreview(request,'확인 실패 · 이전 저장본');
      if(request.inline){importer.endGauge(request,true,error.message);return}
        importer.status.textContent = error.message || '공식 스킬 정보를 불러오지 못했어요. 다시 시도해 주세요.';
        if (request.plate) request.plate.error();
        else buttons.forEach(button => { button.disabled = false; });
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'arcana-btn arcana-btn-ghost';
        importer.configureRetry(retry, error, () => {
          if (importer.isCurrent(request)) importer.loadCharacter(request, character, force);
        });
        importer.status.append('\n', retry);
        // Do not overwrite a user's draft or cache on a failed refresh.
        if (detail && lookup && error.code !== 'ARCANA_CLASS_DATA') {
          const previous = document.createElement('button');
          previous.type = 'button';
          previous.className = 'arcana-btn arcana-btn-ghost';
          previous.textContent = '이전 정상본 열기';
          previous.onclick = async () => {
            previous.disabled = retry.disabled = true;
            try {
              const result = await importer.invoke('character-detail-refresh', {
                action:'status', fallback:true, characterMasterId:character.characterId, clientVersion:'KINOJO_WEB_ARCANA'
              });
              if (!importer.isCurrent(request)) return;
              if (!result.stored) { previous.textContent = '최근 7일 정상본 없음'; return; }
              importer.finish(request, lookup, result.stored, 'previous');
            } catch {
              previous.textContent = '저장본 확인 실패';
            } finally { retry.disabled = false; }
          };
          importer.status.append(' ',previous);
        }
      }
    }
  },

  configureRetry(button, error, retry) {
    button.type = 'button';
    const refresh = error.code === 'ARCANA_CLASS_DATA';
    button.textContent = refresh ? '최신 화면 열기' : '다시 시도';
    button.addEventListener('click', refresh ? () => {
      const url = new URL(window.location.href);
      url.searchParams.set('arcanaVer', String(Date.now()));
      window.location.replace(url.href);
    } : retry, { once: true });
  },

  canUseSkill(skill) {
    const profile = ArcanaApp.state.importedCharacter;
    return !profile || Object.hasOwn(profile.levels, skill);
  },

  skillBreakdown(snapshot) {
    const sources = snapshot.skillSources;
    const incomplete = () => { throw new Error('같은 시점의 장비와 데바니온 정보를 모두 확인할 수 없어요. 상세 갱신 후 다시 시도해 주세요.'); };
    if (!Array.isArray(sources?.options) || !Array.isArray(sources?.effects)) incomplete();
    const key = name => String(name || '').normalize('NFKC').replace(/\s+/g, '');
    const totals = new Map();
    function add(name, kind, amount) {
      if (!key(name) || amount == null || !Number.isInteger(Number(amount)) || Number(amount) < 0) incomplete();
      const parts = totals.get(key(name)) || { equipment: 0, arcana: 0, board: 0 };
      parts[kind] += Number(amount);
      totals.set(key(name), parts);
    }
    for (const item of sources.options) add(item.name, item.arcana ? 'arcana' : 'equipment', item.level);
    for (const effect of sources.effects) {
      const match = String(effect).normalize('NFKC').match(/^(.+?)\s*\+\s*(\d+)\s*$/);
      if (!match) incomplete();
      add(match[1], 'board', match[2]);
    }
    return (snapshot.skills || []).filter(row => ['Active','Passive'].includes(row.category)).map(row => {
      const { equipment, arcana, board } = totals.get(key(row.name)) || { equipment: 0, arcana: 0, board: 0 };
      const basis = Number(row.level) - equipment - arcana;
      const learned = basis - board;
      const valid = row.level != null && Number.isInteger(learned) && learned >= 0 && learned <= 10;
      return { name: row.name, category: row.category, official: row.level, equipment, arcana, board,
        basis, learned, valid, missing: valid ? 10 - learned : null };
    });
  },

  showBreakdown(rows, equipped) {
    const box = document.getElementById('arcanaSkillBasis');
    const missing = rows.filter(row => row.missing > 0);
    const unknown = rows.filter(row => !row.valid);
    const issues = equipped?.issues || [];
    const notice = box.querySelector('[data-option-issues]');
    notice.replaceChildren();
    notice.hidden = !issues.length;
    if (issues.length) {
      const intro = document.createElement('strong');
      intro.textContent = '확인이 필요한 옵션만 제외했어요. 나머지는 그대로 불러왔어요.';
      notice.append(intro);
      for (const issue of issues) {
        const line = document.createElement('p');
        line.textContent = issue;
        notice.append(line);
      }
      if (equipped.heldCards.length) {
        const held = document.createElement('p');
        held.textContent = equipped.heldCards.join(', ')+' 카드의 변경은 추천하지 않아요. 장착 정보가 달라졌다면 최신화를 눌러 주세요.';
        notice.append(held);
      }
    }
    box.open = false;
    box.hidden = false;
    box.querySelector('summary').textContent = issues.length ? '기본 투자 · 확인 ' + issues.length + '건' : '기본 투자 스킬';
    box.querySelector('summary').title = '기본 투자 스킬 · ' +
      (missing.length ? '10레벨 미만 ' + missing.length + '개' : '10레벨 미만 없음') +
      (unknown.length ? ' · 확인 불가 ' + unknown.length + '개' : '');
    const body = box.querySelector('tbody');
    body.replaceChildren();
    for (const row of rows) {
      const tr = body.insertRow();
      tr.classList.toggle('under-trained', row.missing > 0);
      const type = row.category === 'Active' ? '액티브' : '패시브';
      const cells = [type, row.name, row.valid ? row.learned + '/10' : '미확인',
        row.missing ? '+' + row.missing : '—', '+' + row.board, row.valid ? row.basis : '—'];
      for (const value of cells) tr.insertCell().textContent = value;
    }
  },

  apply(character, snapshot, token) {
    const importer = ArcanaApp.characterImport;
    const selector = ArcanaApp.classSelector;
    const state = ArcanaApp.state;
    const className = String(snapshot.profile?.className || '').normalize('NFKC').replace(/[\s\u200B-\u200D\uFEFF]/g, '');
    if (!className) throw new Error('공식 정보에서 캐릭터 클래스를 확인하지 못했어요.');
    const classKey = ArcanaApp.classService.normalizeKey(className, className);
    const classItem = ArcanaApp.classService.getItem(classKey);
    const active = classItem && !classItem.disabled && selector.resolveClassSkillData(classKey).active;
    if (!active?.length) {
      const error = new Error(className + ' 스킬 정보가 현재 화면에 없어요. 최신 화면을 열고 캐릭터를 다시 선택해 주세요. 저장하지 않은 설정은 초기화돼요.');
      error.code = 'ARCANA_CLASS_DATA';
      throw error;
    }
    const normalize = value => String(value || '').normalize('NFKC').replace(/\s+/g, '');
    const rows = importer.skillBreakdown(snapshot);
    const official = new Map(rows.filter(row => row.valid && row.category === 'Active')
      .map(row => [normalize(row.name), row]));
    const matched = active
      .map(skill => [skill, official.get(normalize(skill))]).filter(([, row]) => row);
    const levels = Object.fromEntries(matched.map(([skill, row]) => [skill, row.basis]));
    const breakdown = Object.fromEntries(matched);
    if (!Object.keys(levels).length) throw new Error('공식 정보에서 이 클래스의 액티브 스킬 레벨을 확인하지 못했어요.');
    const equipped = ArcanaApp.gearPlan.read(snapshot, classKey);
    const previous = state.importedCharacter;
    if (!previous) importer.manualClass = state.currentClassKey;
    const sameCharacter = previous?.id === character.characterId && state.currentClassKey === classKey;
    if (sameCharacter && state.selectedTargetSkills.some(skill=>!Object.hasOwn(levels,skill))) {
      throw new Error('선택한 스킬 정보가 불완전해 기존 목표를 유지했어요.');
    }
    if (!sameCharacter) {
      selector.resetClassDependentState({ persist: false });
      importer.resetEditors();
    }
    state.importedCharacter = { id: character.characterId, levels, breakdown, rows, equipped };
    if (equipped) {
      state.equipmentOptions = structuredClone(equipped.rings);
      state.ringOptions = state.equipmentOptions;
      state.ownedCards = structuredClone(equipped.cards);
      importer.resetEditors();
    }
    state.passiveTargets = sameCharacter
      ? (state.passiveTargets || []).filter(name => rows.some(r => r.category === 'Passive' && r.name === name && r.valid))
      : equipped && rows.some(row => row.name === '불꽃의 로브' && row.valid) ? ['불꽃의 로브'] : [];
    state.showPassive = false;
    importer.showBreakdown(rows, equipped);
    importer.importToken = token;
    const updatedAt = new Date(snapshot.detailRefresh.refreshedAt);
    const checked = Number.isFinite(updatedAt.getTime()) ? ' · ' + new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short'
    }).format(updatedAt) + ' 확인' : '';
    const characterName = snapshot.profile?.characterName || character.characterName;
    document.getElementById('arcanaCharacterName').textContent = characterName;
    importer.summary.setAttribute('aria-expanded', 'false');
    importer.source.textContent = characterName + ' · 공식 스킬' + checked +
      (equipped ? ' · 반지·카드 불러옴 · 기준에 데바니온 반영' : ' · 장비·카드 제외, 데바니온 반영');
    if (equipped?.issues?.length) importer.source.textContent = '장착 옵션 '+equipped.issues.length+'건 제외 · '+importer.source.textContent;
    importer.summary.lastElementChild.textContent = '캐릭터 정보';
    importer.source.hidden = false;
    importer.clearButton.hidden = false;
    if (sameCharacter) {
      state.selectedTargetSkills = state.selectedTargetSkills.filter(importer.canUseSkill);
      for (const skill of Object.keys(state.targetSkillLevels)) {
        if (!importer.canUseSkill(skill)) delete state.targetSkillLevels[skill];
      }
      state.targetSkillPriority20 = ArcanaApp.skillTargetRules.normalizePriorityOrder(state.targetSkillPriority20, state.targetSkillLevels);
      state.activeSkillTargets = ArcanaApp.app.normalizeActiveSkillTargets(state.selectedTargetSkills, state.targetSkillLevels);
      const budget = ArcanaApp.skillTargetRules.getBudget(state.targetSkillLevels);
      if (budget.used > ArcanaApp.skillTargetRules.totalBudget) {
        importer.source.textContent += ' · 목표가 현재 포인트를 초과해요. 목표를 조정해 주세요.';
      }
      if (!state.selectedTargetSkills.length) state.characterSkillsSaved = false;
      selector.clearSavedPanels();
      if (state.characterSkillsSaved && ArcanaApp.tabs.media.matches) {
        ArcanaApp.panelLock.setSaved('characterLevels', document.getElementById('arcanaSaveCharacterLevels'), '저장한 목표를 유지했어요.');
      }
      ArcanaApp.equipmentEditor.render();
      ArcanaApp.ownedEditor.render(true);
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
    ArcanaApp.state.passiveTargets = [];
    ArcanaApp.state.showPassive = false;
    importer.importToken = null;
    importer.last = null;
    const restoreFocus = document.activeElement === importer.clearButton;
    importer.refresh.hidden = true;
    importer.summary.setAttribute('aria-expanded', 'false');
    importer.source.textContent = '';
    const box = document.getElementById('arcanaSkillBasis');
    box.hidden = true;
    box.querySelector('[data-option-issues]').replaceChildren();
    box.querySelector('tbody').replaceChildren();
    importer.source.hidden = true;
    importer.clearButton.hidden = true;
    ArcanaApp.app.hydrateSavedState({ ownedCards: ArcanaApp.app.defaultOwnedCards });
    importer.resetEditors();
    ArcanaApp.classSelector.activate(classKey);
    if (restoreFocus) importer.openButton.focus({preventScroll:true});
  }
};
