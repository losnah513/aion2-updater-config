(() => {
  'use strict';
  const Ranking=window.KinojoRanking;
  const U=Ranking.utils, D=Ranking.data, M=window.KinojoMotion;
  function panelHtml(mode,expandedKey,loading){
    const label=mode==='PVE'?'PvE':'PvP', asc=D.state.direction[mode]==='asc';
    const rows=D.visibleRows(mode);
    return '<section class="ranking-panel" id="ranking-panel-'+mode+'" data-panel="'+mode+'" aria-label="'+label+' 전투력 순위">'
      +'<header class="ranking-panel-title"><h2>◆ '+label+' 전투력 순위</h2>'
      +'<button type="button" class="v3-btn" data-my-rank="'+mode+'" title="로그인하면 내 순위로 바로 이동할 수 있어요" disabled>내 순위로</button></header>'
      +'<div class="ranking-scroll-box"><div class="ranking-scroll" data-scroll-list="'+mode+'" data-k-scroll tabindex="0" aria-label="'+label+' 전투력 순위 목록">'
      +(loading?M.skeleton(14):'<table class="ranking-table" aria-label="'+label+' 전투력 순위">'
        +'<thead><tr><th class="ranking-col-rank" scope="col">순위</th><th class="ranking-col-change ranking-wide" scope="col">변동</th>'
        +'<th class="ranking-col-character" scope="col">캐릭터</th><th class="ranking-col-power ranking-number" scope="col" aria-sort="'+(asc?'ascending':'descending')+'"><button type="button" class="ranking-sort" data-ranking-sort="'+mode+'">전투력 <span aria-hidden="true">'+(asc?'↑':'↓')+'</span></button></th>'
        +'<th class="ranking-col-delta ranking-wide ranking-number" scope="col">증감</th><th class="ranking-chevron"><span class="visually-hidden">펼치기</span></th></tr></thead>'
        +'<tbody>'+(rows.length?rows.map((row,index)=>Ranking.card.rowHtml(row,mode,index,expandedKey)).join('')
          :'<tr><td colspan="6" class="ranking-empty">조건에 맞는 캐릭터가 없어요 · <button class="v3-text" type="button" data-ranking-reset>필터 초기화</button></td></tr>')
        +'</tbody></table>')+'</div></div></section>';
  }
  function renderClassTabs(){
    const el=U.$('rankingClassTabs');
    if(!el)return;
    el.innerHTML=M.classes.map(cls=>'<button type="button" class="v3-chip" aria-pressed="'+D.state.classes.has(cls)+'" data-class="'+U.escapeHtml(cls)+'">'+M.classIcon(cls)+U.escapeHtml(cls)+'</button>').join('');
    M.refresh();
  }
  function render(expanded={},loading=false){
    const board=U.$('rankingBoard');
    if(!board)return;
    const stale=!loading&&D.state.data?._kinojoStale===true;
    board.innerHTML=(stale?'<div class="ranking-stale-notice" role="status">저장된 순위입니다. <button type="button" class="v3-text" data-ranking-retry>다시 조회</button></div>':'')
      +panelHtml('PVE',expanded.PVE,loading)+panelHtml('PVP',expanded.PVP,loading);
    board.dataset.mobileMode=D.state.mobileMode;
    board.setAttribute('aria-busy',String(loading));
    if(!loading)M.animateRows(board);
    M.refresh();
  }
  function renderError(){
    const board=U.$('rankingBoard');
    if(!board)return;
    board.setAttribute('aria-busy','false');
    board.innerHTML='<div class="ranking-empty error" role="status">레기온 순위를 불러오지 못했습니다. <button class="v3-text" type="button" data-ranking-retry>다시 조회</button></div>';
  }
  Ranking.render={render,renderLoading:()=>render({},true),renderError,renderClassTabs};
})();
