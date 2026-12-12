/*
 * KINOJO Ranking Events
 * 역할: 레기온 전체 순위 페이지 이벤트, 독립 스크롤, 로그인 캐릭터 이동을 담당합니다.
 * 규칙: 순위 계산은 하지 않으며 Server 순서와 정확한 server_id + character_name 소유권만 사용합니다.
 */
(function(){
  'use strict';
  const Ranking = window.KinojoRanking = window.KinojoRanking || {};
  const U = Ranking.utils;
  const D = Ranking.data;
  const M = window.KinojoMotion;
  const scrollPositions = { PVE:0, PVP:0 };
  const expandedRows = { PVE:null, PVP:null };
  let pendingReload = null;
  const compactTable = window.matchMedia('(max-width:760px)');
  const myCharactersState = { token:'', data:null, promise:null };

  function cardTarget(card){
    return {
      name: card.dataset.charName || card.dataset.character || '',
      owner: card.dataset.charOwner || '',
      className: card.dataset.charClass || '',
      server: card.dataset.charServer || '',
      serverId: card.dataset.serverId || '',
      charKey: card.dataset.charKey || '',
      profileImageUrl: card.dataset.profileImage || '',
      detailUrl: card.dataset.detailUrl || '',
      pvePower: card.dataset.pvePower || '',
      pvpPower: card.dataset.pvpPower || ''
    };
  }

  function safeDetailUrl(value){
    const raw = String(value || '').trim();
    if(!raw) return '';
    try{
      const url = new URL(raw, window.location.origin);
      return url.protocol === 'https:' ? url.href : '';
    }catch(_err){
      return '';
    }
  }

  function openCharacterDetail(card){
    const target = cardTarget(card);
    if(window.KinojoCharacterReaction && typeof window.KinojoCharacterReaction.open === 'function'){
      window.KinojoCharacterReaction.open({
        source:'ranking',
        context:'ranking',
        limitPrefix:'kinojo_ranking_react',
        target,
        onSubmit:async function(payload){
          return await window.KinojoApi.postAction('hallReaction',{
            characterName:payload.target.name,
            serverId:payload.target.serverId || '',
            reaction:payload.reaction,
            comment:payload.comment,
            clientKey:payload.clientKey,
            sessionToken:payload.sessionToken,
            source:'ranking'
          });
        }
      });
      return;
    }

    const detailUrl = safeDetailUrl(target.detailUrl);
    if(detailUrl) window.open(detailUrl, '_blank', 'noopener,noreferrer');
  }

  function normalizeIdentity(value){
    return String(value || '').normalize('NFKC').trim().toLowerCase();
  }
  function normalizeServerId(value){
    const raw = String(value ?? '').trim();
    if(!raw) return '';
    const number = Number(raw);
    return Number.isFinite(number) ? String(number) : raw;
  }
  function sameCharacter(card, character){
    return normalizeServerId(card?.dataset?.serverId) === normalizeServerId(character?.serverId)
      && normalizeIdentity(card?.dataset?.charName) === normalizeIdentity(character?.characterName);
  }
  function orderedOwnCharacters(characters){
    return (Array.isArray(characters) ? characters : [])
      .filter(row => normalizeServerId(row?.serverId) && normalizeIdentity(row?.characterName))
      .slice()
      .sort((a,b) => Number(b?.isMain === true) - Number(a?.isMain === true));
  }
  function currentSessionToken(){
    const token = String(window.KinojoAuth?.getSession?.()?.token || '').trim();
    return /^kws_[A-Za-z0-9_-]{40,80}$/.test(token) ? token : '';
  }
  async function loadOwnCharacters(){
    const token = currentSessionToken();
    if(!token){
      const error = new Error('로그인 후 이용할 수 있어요.');
      error.code = 'LOGIN_REQUIRED';
      throw error;
    }
    if(myCharactersState.token !== token){
      myCharactersState.token = token;
      myCharactersState.data = null;
      myCharactersState.promise = null;
    }
    if(myCharactersState.data) return myCharactersState.data;
    if(myCharactersState.promise) return myCharactersState.promise;
    const client = window.KinojoSupabaseClientCore;
    if(!client || typeof client.invokeEdgeFunction !== 'function') throw new Error('캐릭터 서버 연결을 준비하는 중입니다.');
    myCharactersState.promise = (async() => {
      const data = await client.invokeEdgeFunction('kinojo-member-profile',{action:'characters',sessionToken:token});
      if(currentSessionToken() !== token) throw new Error('로그인 세션이 변경되었습니다.');
      if(!data || data.ok !== true) throw new Error(data?.message || data?.code || '캐릭터 정보를 불러오지 못했습니다.');
      if(data.ownerResolved !== true) throw new Error('등록된 본캐 연결 정보를 확인할 수 없습니다.');
      const characters = orderedOwnCharacters(data.characters);
      myCharactersState.data = characters;
      return characters;
    })().finally(() => {
      if(myCharactersState.token === token) myCharactersState.promise = null;
    });
    return myCharactersState.promise;
  }

  function findOwnedCard(mode, characters){
    const cards = document.querySelectorAll('.ranking-panel[data-panel="'+mode+'"] .ranking-detail-card');
    for(const character of orderedOwnCharacters(characters)){
      for(const card of cards){
        if(sameCharacter(card, character)) return card;
      }
    }
    return null;
  }
  function markOwnedCards(){
    const logged=!!currentSessionToken();
    const characters=logged?myCharactersState.data||[]:[];
    for(const button of document.querySelectorAll('[data-my-rank]')){
      const mode=button.dataset.myRank;
      const card=findOwnedCard(mode,characters);
      button.disabled=!card||D.state.loading;
      button.title=!logged?'로그인하면 내 순위로 바로 이동할 수 있어요':card?'내 순위로':'지금 목록에 내 캐릭터가 없어요';
    }
  }
  function refreshOwned(){
    markOwnedCards();
    if(currentSessionToken())void loadOwnCharacters().then(markOwnedCards).catch(markOwnedCards);
  }
  function focusMyRank(mode){
    const card=findOwnedCard(mode,myCharactersState.data||[]);
    const list=document.querySelector('[data-scroll-list="'+mode+'"]');
    if(currentSessionToken()&&list&&card)M.arrive(list,card);
  }
  function isVisibleScrollList(list){
    const panel = list?.closest('.ranking-panel');
    return !!panel && getComputedStyle(panel).display !== 'none';
  }
  function captureScrollPositions(){
    document.querySelectorAll('[data-scroll-list]').forEach(list => {
      if(!isVisibleScrollList(list)) return;
      const mode = list.dataset.scrollList === 'PVP' ? 'PVP' : 'PVE';
      scrollPositions[mode] = list.scrollTop;
    });
  }
  function restoreScrollPositions(){
    document.querySelectorAll('[data-scroll-list]').forEach(list => {
      if(!isVisibleScrollList(list)) return;
      const mode = list.dataset.scrollList === 'PVP' ? 'PVP' : 'PVE';
      list.scrollTop = scrollPositions[mode] || 0;
      if(list.scrollHeight <= list.clientHeight) maybeLoadMore(mode, list);
    });
  }
  function maybeLoadMore(mode, list){
    if(list.hasAttribute('data-v3-arriving') || D.state.loading || !D.hasMore() || D.loadedCount(mode) >= D.total(D.state.data, mode)) return;
    if(list.scrollHeight - list.scrollTop - list.clientHeight > 120) return;
    if(D.advancePage()) loadRanking({append:true,triggerMode:mode});
  }
  function bindPanelScrolls(){
    document.querySelectorAll('[data-scroll-list]').forEach(list => {
      const mode = list.dataset.scrollList === 'PVP' ? 'PVP' : 'PVE';
      if(isVisibleScrollList(list)) list.scrollTop = scrollPositions[mode] || 0;
      list.addEventListener('wheel',event=>{if(event.deltaY>0)maybeLoadMore(mode,list);},{passive:true});
      list.addEventListener('touchend',()=>maybeLoadMore(mode,list),{passive:true});
      list.addEventListener('keydown',event=>{
        if(['ArrowDown','PageDown','End'].includes(event.key))maybeLoadMore(mode,list);
      });
      list.addEventListener('scroll', () => {
        scrollPositions[mode] = list.scrollTop;
        maybeLoadMore(mode, list);
      },{passive:true});
    });
  }

  async function loadRanking(options){
    const append = !!options?.append;
    if(D.state.loading){
      if(!append) pendingReload = options || {};
      return false;
    }
    if(append) captureScrollPositions();
    else{
      scrollPositions.PVE = 0;
      scrollPositions.PVP = 0;
      expandedRows.PVE = expandedRows.PVP = null;
    }
    D.state.loading = true;
    const stop=M.progress(options?.button);
    markOwnedCards();
    const board = U.$('rankingBoard');
    if(append) board?.classList.add('is-appending');
    else Ranking.render.renderLoading();
    try{
      const data = await D.fetchRanking({append,force:!!options?.force,all:!append&&D.needsAll(),cancelled:()=>!!pendingReload});
      if(pendingReload) return false;
      D.state.data = data;
      Ranking.render.render(expandedRows);
      bindDynamicEvents();
      requestAnimationFrame(restoreScrollPositions);
      return true;
    }catch(err){
      if(pendingReload) return false;
      if(append){
        D.retreatPage();
        window.KinojoToast?.error?.('추가 순위를 불러오지 못했습니다.');
      }else{
        Ranking.render.renderError();
        bindDynamicEvents();
      }
      return false;
    }finally{
      D.state.loading = false;
      stop();
      refreshOwned();
      board?.classList.remove('is-appending');
      if(pendingReload){
        const next = pendingReload;
        pendingReload = null;
        void loadRanking(next);
      }
    }
  }

  function syncTableColumns(){
    for(const cell of document.querySelectorAll('.ranking-table td[colspan]')){
      cell.colSpan = compactTable.matches ? 4 : 6;
    }
  }

  function bindDynamicEvents(){
    syncTableColumns();
    bindPanelScrolls();
    markOwnedCards();
    M.refresh();
  }

  function bindStaticEvents(){
    compactTable.addEventListener('change',()=>{syncTableColumns();restoreScrollPositions();});
    const root=document.querySelector('.ranking-toolbar');
    root.innerHTML='<div class="v3-filter"><div class="v3-filter-line"><span class="v3-filter-label">캐릭터</span>'
      +M.searchHtml('rankingSearch','rankingSearchBtn')
      +'<label class="v3-select"><select id="rankingSort" aria-label="정렬"><option value="desc">전투력 높은 순</option><option value="asc">전투력 낮은 순</option></select></label>'
      +'<label class="v3-check"><input id="rankingRising" type="checkbox"><i aria-hidden="true"></i>오늘 상승한 캐릭터만</label>'
      +'<label class="v3-check"><input id="rankingIncludeAllLegions" type="checkbox"><i aria-hidden="true"></i>전체 레기온</label>'
      +'<button class="v3-text" id="rankingResetBtn" data-ranking-reset type="button">초기화</button></div>'
      +'<div class="v3-filter-line"><span class="v3-filter-label">클래스</span><div class="v3-chip-wrap"><div class="v3-chips" id="rankingClassTabs" data-k-scroll data-k-horizontal data-k-equal></div></div></div></div>';
    const controls=document.querySelector('.ranking-controls');
    const scope=document.createElement('div');
    scope.className='v3-seg ranking-scope';
    scope.setAttribute('data-k-equal','');
    scope.innerHTML='<button type="button" data-ranking-subs="false" aria-pressed="true">본캐만</button><button type="button" data-ranking-subs="true" aria-pressed="false">부캐 포함</button>';
    const splitLayout=matchMedia('(min-width:1024px)');
    function placeScope(){
      const heading=document.querySelector('.kinojo-page-heading');
      const filter=heading?.querySelector('.kinojo-page-filter');
      if(splitLayout.matches&&filter){
        if(scope.parentElement!==heading)filter.before(scope);
      }else if(scope.parentElement!==controls)controls.prepend(scope);
    }
    splitLayout.addEventListener('change',()=>{placeScope();M.refresh();});
    const form=root.querySelector('form'), rising=U.$('rankingRising'), all=U.$('rankingIncludeAllLegions'), sort=U.$('rankingSort');
    function sync(){
      placeScope();
      M.filterCount(Number(!!D.state.search)+D.state.classes.size+Number(D.state.rising)+Number(D.state.includeAllLegions));
      scope.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String((btn.dataset.rankingSubs==='true')===D.state.includeSubs)));
      M.refresh();
    }
    function update(){D.resetResult();sync();void loadRanking();}
    M.bindSearch(form,value=>{D.setSearch(value);sync();void loadRanking({button:U.$('rankingSearchBtn')});});
    rising.onchange=()=>{D.state.rising=rising.checked;update();};
    all.onchange=()=>{D.setIncludeAllLegions(all.checked);update();};
    sort.onchange=()=>{D.state.direction={PVE:sort.value,PVP:sort.value};update();};
    root.addEventListener('click',event=>{
      const button=event.target.closest('[data-class]');
      if(!button)return;
      const name=button.dataset.class;
      if(D.state.classes.has(name))D.state.classes.delete(name);else D.state.classes.add(name);
      button.setAttribute('aria-pressed',String(D.state.classes.has(name)));
      update();
    });
    document.addEventListener('click',event=>{
      const btn=event.target.closest('[data-ranking-reset],[data-ranking-subs],[data-ranking-retry],[data-ranking-sort],[data-my-rank],[data-ranking-open-character],button[data-mobile-mode]');
      if(btn?.hasAttribute('data-ranking-reset')){
        D.reset();form.reset();U.$('rankingSearch').dispatchEvent(new Event('input'));rising.checked=all.checked=false;sort.value='desc';
        Ranking.render.renderClassTabs();update();return;
      }
      if(btn?.hasAttribute('data-ranking-subs')){
        const next=btn.dataset.rankingSubs==='true';
        if(next!==D.state.includeSubs){D.setIncludeSubs(next);update();}
        return;
      }
      if(btn?.hasAttribute('data-ranking-retry')){void loadRanking({force:true,button:btn});return;}
      if(btn?.hasAttribute('data-ranking-sort')){
        const mode=btn.dataset.rankingSort;
        D.state.direction[mode]=D.state.direction[mode]==='asc'?'desc':'asc';
        sort.value=D.state.direction[mode];update();return;
      }
      if(btn?.hasAttribute('data-my-rank')){focusMyRank(btn.dataset.myRank);return;}
      if(btn?.hasAttribute('data-ranking-open-character')){openCharacterDetail(btn.closest('tr').previousElementSibling);return;}
      if(btn?.hasAttribute('data-mobile-mode')){
        const previous=D.state.mobileMode,next=btn.dataset.mobileMode;
        if(previous===next)return;
        captureScrollPositions();
        const old=[...document.querySelectorAll('[data-panel="'+previous+'"] [data-v3-power]')];
        const values=new Map(old.map(cell=>[cell.closest('tr').dataset.rowKey,Number(cell.dataset.v3Power)]));
        D.state.mobileMode=next;
        controls.querySelectorAll('[data-mobile-mode]').forEach(item=>item.setAttribute('aria-pressed',String(item===btn)));
        const board=U.$('rankingBoard');
        board.dataset.mobileMode=next;
        const panel=board.querySelector('[data-panel="'+next+'"]');
        M.animateRows(panel);
        panel?.querySelectorAll('[data-v3-power]').forEach((cell,i)=>M.countTo(cell,values.get(cell.closest('tr').dataset.rowKey)??Number(old[i]?.dataset.v3Power),Number(cell.dataset.v3Power)));
        M.refresh();
        requestAnimationFrame(restoreScrollPositions);
        return;
      }
      const row=event.target.closest('.ranking-detail-card');
      if(!row)return;
      const panel=row.closest('.ranking-panel'),mode=panel.dataset.panel;
      const previous=panel.querySelector('[data-v3-row][data-v3-open]');
      if(previous&&previous!==row)M.toggle(previous,false);
      const open=expandedRows[mode]!==row.dataset.rowKey;
      expandedRows[mode]=open?row.dataset.rowKey:null;
      M.toggle(row,open);
      if(open)void M.leaders().then(lead=>M.applyLeaders(row.nextElementSibling,lead));
    });
    new MutationObserver(sync).observe(document.body,{childList:true});
    window.addEventListener('kinojo:auth-changed',()=>{
      myCharactersState.token='';myCharactersState.data=null;myCharactersState.promise=null;refreshOwned();
    });
    sync();
  }
  Ranking.events = { bindStaticEvents, bindDynamicEvents, loadRanking, focusMyRank };
})();
