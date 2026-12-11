/*
 * KINOJO Ranking Render
 * 역할: 상태와 Server 응답을 화면에 표시합니다.
 * 규칙: 순위 계산 없이 Server가 반환한 행과 전체 건수만 출력합니다.
 */
(function(){
  'use strict';
  const Ranking = window.KinojoRanking = window.KinojoRanking || {};
  const U = Ranking.utils;
  const D = Ranking.data;

  function panelHtml(mode, rows, expandedKey){
    return '<section class="ranking-panel" id="ranking-panel-'+mode+'" data-panel="'+mode+'" aria-label="'+mode+' 전투력 순위">'
      + '<div class="ranking-scroll" data-scroll-list="'+mode+'" tabindex="0" aria-label="'+mode+' 전투력 순위 목록">'
      + '<table class="ranking-table" aria-label="'+mode+' 전투력 순위">'
      + '<thead><tr><th class="ranking-col-rank" scope="col">순위</th><th class="ranking-col-change ranking-wide" scope="col">변동</th>'
      + '<th class="ranking-col-character" scope="col">캐릭터</th><th class="ranking-col-power ranking-number" scope="col" aria-sort="descending">전투력 <span aria-hidden="true">↓</span></th>'
      + '<th class="ranking-col-delta ranking-wide ranking-number" scope="col">증감</th><th class="ranking-col-level ranking-wide ranking-number" scope="col">장비 Lv.</th>'
      + '<th class="ranking-col-delta ranking-wide ranking-number" scope="col">Lv 증감</th><th class="ranking-wide" scope="col">오늘의 한줄</th></tr></thead>'
      + '<tbody>'+(rows?.length ? rows.map((row,index)=>Ranking.card.rowHtml(row,mode,index,expandedKey)).join('')
        : '<tr><td colspan="8" class="ranking-empty">조건에 맞는 캐릭터가 없습니다.</td></tr>')
      + '</tbody></table></div></section>';
  }
  function renderClassTabs(){
    const el = U.$('rankingClassTabs');
    if(!el) return;
    const counts = D.state.data?.classCounts || {};
    el.innerHTML = U.CLASS_ORDER.map(cls => {
      const count = cls === '전체' ? '' : (counts[cls] !== undefined ? ' ' + counts[cls] : '');
      return '<button type="button" class="ranking-class-tab" aria-pressed="'+(D.state.className === cls)+'" data-class="'+U.escapeHtml(cls)+'">'+U.escapeHtml(cls)+U.escapeHtml(count)+'</button>';
    }).join('');
  }
  function freshnessHtml(data){
    if(data?._kinojoStale!==true) return '';
    const generated = data?.generatedAt ? new Date(data.generatedAt).toLocaleString('ko-KR') : '';
    return '<div class="ranking-stale-notice" role="status">'
      + '<span><strong>저장된 순위를 표시 중입니다.</strong>'+(generated?' 스냅샷 '+U.escapeHtml(generated):'')+'</span>'
      + '<button type="button" data-ranking-retry>최신 순위 다시 조회</button>'
      + '</div>';
  }
  function render(expandedRows){
    const board = U.$('rankingBoard');
    if(!board) return;
    const d = D.state.data || {};
    board.innerHTML = freshnessHtml(d) + panelHtml('PVE', d.pveItems, expandedRows.PVE) + panelHtml('PVP', d.pvpItems, expandedRows.PVP);
    board.classList.toggle('is-stale',d?._kinojoStale===true);
    board.dataset.mobileMode = D.state.mobileMode;
    board.setAttribute('aria-busy','false');
    window.KinojoStagedLoading?.ready?.('#rankingBoard');
    renderClassTabs();
  }
  function renderLoading(){
    const board = U.$('rankingBoard');
    if(board){
      board.classList.remove('is-stale');
      board.setAttribute('aria-busy','true');
      board.innerHTML = '<div class="ranking-loading" role="status">레기온 순위를 불러오는 중…</div>';
    }
    window.KinojoStagedLoading?.region?.('#rankingBoard','레기온 순위');
  }
  function renderError(){
    const board = U.$('rankingBoard');
    if(board){
      board.classList.remove('is-stale');
      board.setAttribute('aria-busy','false');
      board.innerHTML = '<div class="ranking-empty error">레기온 순위를 불러오지 못했습니다. <button type="button" data-ranking-retry>다시 조회</button></div>';
    }
    window.KinojoStagedLoading?.failed?.('#rankingBoard');
  }

  Ranking.render = { render, renderLoading, renderError, renderClassTabs };
})();
