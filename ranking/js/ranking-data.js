/*
 * KINOJO Ranking Data
 * 역할: Server Engine 050 RPC 호출과 표시용 페이지 누적 상태만 관리합니다.
 * 서버 순위 번호를 유지하고, 정렬·필터에 필요한 전체 결과는 페이지별로 읽습니다.
 */
(function(){
  'use strict';
  const Ranking = window.KinojoRanking = window.KinojoRanking || {};
  const U = Ranking.utils;
  const LAST_GOOD_PREFIX = 'kinojo_ranking_last_good_v398';
  const LAST_GOOD_TTL_MS = 24 * 60 * 60 * 1000;

  const state = {
    page: 1,
    pageSize: 20,
    classes: new Set(),
    rising: false,
    direction: {PVE:'desc',PVP:'desc'},
    search: '',
    includeSubs: false,
    includeAllLegions: false,
    data: null,
    loading: false,
    mobileMode: 'PVE'
  };

  function cacheKey(params){
    return ['ranking', params.p_page, params.p_page_size, params.p_class_name, params.p_search, params.p_include_subs ? 'subs' : 'main', params.p_include_all_legions ? 'all-legions' : 'default-legions'].join('::');
  }
  function readLastGood(key){
    try{
      const raw = sessionStorage.getItem(key);
      if(!raw) return null;
      const saved = JSON.parse(raw);
      if(!saved?.savedAt || !saved?.data || Date.now()-saved.savedAt>LAST_GOOD_TTL_MS){
        sessionStorage.removeItem(key);
        return null;
      }
      return saved.data;
    }catch(_err){ return null; }
  }
  function writeLastGood(key,data){
    if(!data || data.ok===false) return;
    try{ sessionStorage.setItem(key,JSON.stringify({savedAt:Date.now(),data})); }catch(_err){}
  }
  function rows(data, mode){
    return Array.isArray(mode === 'PVP' ? data?.pvpItems : data?.pveItems)
      ? (mode === 'PVP' ? data.pvpItems : data.pveItems)
      : [];
  }
  function total(data, mode){
    return Number(mode === 'PVP' ? data?.pvpTotalCount : data?.pveTotalCount) || 0;
  }
  function mergePageData(current, next){
    if(!current) return next;
    return Object.assign({}, current, next, {
      pveItems: rows(current, 'PVE').concat(rows(next, 'PVE')),
      pvpItems: rows(current, 'PVP').concat(rows(next, 'PVP')),
      pveTotalCount: total(next, 'PVE') || total(current, 'PVE'),
      pvpTotalCount: total(next, 'PVP') || total(current, 'PVP'),
      classCounts: next?.classCounts || current?.classCounts || {},
      _kinojoStale: current?._kinojoStale===true || next?._kinojoStale===true,
      _kinojoStaleReason: next?._kinojoStaleReason || current?._kinojoStaleReason || ''
    });
  }
  function publishServerTime(data){
    const candidates=[].concat(rows(data,'PVE'),rows(data,'PVP'))
      .map(item=>item?.updated_at||item?.updatedAt||item?.last_synced_at||item?.lastSyncedAt)
      .filter(Boolean)
      .sort((a,b)=>new Date(b)-new Date(a));
    const value=data?.updatedAt||data?.generatedAt||candidates[0];
    if(value)window.dispatchEvent(new CustomEvent('kinojo:page-time',{detail:{value,label:data?._kinojoStale?'저장된 조회':'최종 조회'}}));
  }
  function delay(ms){ return new Promise(resolve=>setTimeout(resolve,ms)); }
  async function fetchPage(page,{force=false}={}){
    const pageNo = Math.max(1, Number(page || 1));
    const params = {
      p_page: pageNo,
      p_page_size: state.pageSize,
      p_include_subs: state.includeSubs,
      p_include_all_legions: state.includeAllLegions,
      p_class_name: '전체',
      p_search: state.search
    };
    const key = cacheKey(params);
    const lastGood = LAST_GOOD_PREFIX+'::'+key;
    const cached = force ? null : window.KinojoCache?.getSession(key);
    if(cached){publishServerTime(cached);return cached;}
    if(typeof window.KinojoSupabase?.rpc !== 'function'){
      throw new Error('Server Engine 연결을 확인해 주세요.');
    }
    let lastError = null;
    for(const wait of [0,350,900]){
      if(wait) await delay(wait);
      try{
        const data = await window.KinojoSupabase.rpc('kinojo_web_get_legion_ranking', params);
        if(!data || data.ok === false) throw new Error(data?.message || data?.error || '레기온 순위 응답이 실패했습니다.');
        const fresh = Object.assign({},data,{_kinojoStale:false,_kinojoStaleReason:''});
        writeLastGood(lastGood,fresh);
        publishServerTime(fresh);
        window.KinojoCache?.setSession(key,fresh,45 * 1000);
        return fresh;
      }catch(err){ lastError=err; }
    }
    const fallback = readLastGood(lastGood);
    if(fallback){
      const stale = Object.assign({},fallback,{
        _kinojoStale:true,
        _kinojoStaleReason:String(lastError?.message||'최신 스냅샷 조회 실패')
      });
      publishServerTime(stale);
      return stale;
    }
    throw lastError || new Error('레기온 순위를 불러오지 못했습니다.');
  }
  function needsAll(){
    return state.classes.size>0||state.rising||Object.values(state.direction).includes('asc');
  }
  function visibleRows(mode,data=state.data){
    const filtered=rows(data,mode).filter(row=>{
      const item=U.normalizeRow(row,mode);
      return (!state.classes.size||state.classes.has(item.className))&&(!state.rising||item.powerDelta>0);
    });
    return state.direction[mode]==='asc'?filtered.slice().reverse():filtered;
  }
  async function fetchRanking(options){
    if(options?.all){
      let snapshot=await fetchPage(1,{force:!!options.force});
      const pages=Math.ceil(Math.max(total(snapshot,'PVE'),total(snapshot,'PVP'))/state.pageSize);
      for(let page=2;page<=pages;page++){
        if(options.cancelled?.())return snapshot;
        snapshot=mergePageData(snapshot,await fetchPage(page));
      }
      if(!options.cancelled?.())state.page=Math.max(1,pages);
      return snapshot;
    }
    const append = !!options?.append;
    const pageData = await fetchPage(state.page,{force:!!options?.force});
    return append ? mergePageData(state.data, pageData) : pageData;
  }
  function totalPages(){
    const maxTotal = Math.max(total(state.data, 'PVE'), total(state.data, 'PVP'));
    return Math.max(1, Math.ceil(maxTotal / state.pageSize));
  }
  function hasMore(){ return state.page < totalPages(); }
  function advancePage(){
    if(!hasMore()) return false;
    state.page += 1;
    return true;
  }
  function retreatPage(){ state.page = Math.max(1, state.page - 1); }
  function loadedCount(mode){ return rows(state.data, mode).length; }
  function resetResult(){ state.page = 1; state.data = null; }
  function setSearch(value){ state.search = U.text(value); resetResult(); }
  function setIncludeSubs(value){ state.includeSubs = !!value; resetResult(); }
  function setIncludeAllLegions(value){ state.includeAllLegions = !!value; resetResult(); }
  function reset(){ state.classes.clear();state.rising=false;state.direction={PVE:'desc',PVP:'desc'}; state.search = ''; state.includeSubs = false; state.includeAllLegions = false; resetResult(); }

  Ranking.data = {
    state,
    fetchRanking, visibleRows, needsAll, resetResult,
    totalPages,
    hasMore,
    advancePage,
    retreatPage,
    loadedCount,
    total,
    setSearch,
    setIncludeSubs,
    setIncludeAllLegions,
    reset
  };
})();
