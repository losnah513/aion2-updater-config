/*
 * KINOJO Hall of Fame event road
 * 역할: 명예의 전당 정적/동적 이벤트와 오버플로 텍스트 마키, 반응 카드 자동 순환을 관리합니다.
 * 주의: 레거시 공사중 팝업(openConstructionNotice)은 제거되었으므로 이 파일에서 되살리지 않습니다.
 */
let hallFamilyRequest=0;
const hallFamilyPreviews=new Map();

async function fetchHallFamilyPage(metric,page,scope,signal){
  const result=await window.KinojoSupabase.rpc(
    'kinojo_web_get_hof_family_rankings_v541',
    {p_metric:metric,p_page:page,p_include_all_legions:scope},
    {signal,timeoutMs:15000}
  );
  if(!result?.ok||result.page!==page||!Array.isArray(result.items)||result.items.length>20){
    throw Error('INVALID_FAMILY_RANKING');
  }
  return result;
}

function getHallFamilyPreview(scope){
  const preview=hallFamilyPreviews.get(scope);
  return preview&&Date.now()-preview.loadedAt<5*60*1000?preview:{};
}

function loadHallFamilyPreviews(){
  if(!window.KinojoSupabase?.rpc)return;
  const scope=!!includeAllLegions;
  if(getHallFamilyPreview(scope).loadedAt)return;
  const preview={loadedAt:Date.now()};
  hallFamilyPreviews.set(scope,preview);
  for(const metric of ['power','alts']){
    fetchHallFamilyPage(metric,1,scope).then(result=>{
      preview[metric]={items:result.items.slice(0,5)};
    }).catch(()=>{
      preview[metric]={failed:true};
    }).finally(()=>{
      if(scope!==!!includeAllLegions||getHallFamilyPreview(scope)!==preview)return;
      const task=hallSlotTasks().find(entry=>entry.table?.family===metric);
      const slot=document.getElementById(task.id);
      const moreWasFocused=slot?.contains(document.activeElement)&&document.activeElement.matches('[data-hof-family-ranking]');
      setHallSlot(task.id,hofRankingTable(task.table));
      if(moreWasFocused)slot.querySelector('[data-hof-family-ranking]')?.focus();
      bindCharacterButtons();
    });
  }
}

function openHallFamilyRanking(metric,opener){
  if(!['power','alts'].includes(metric))return;
  document.getElementById('hofFamilyRankingDialog')?.close();
  document.getElementById('hofFamilyRankingDialog')?.remove();
  const dialog=document.createElement('dialog');
  dialog.id='hofFamilyRankingDialog';dialog.className='hof-family-dialog';
  dialog.setAttribute('aria-labelledby','hofFamilyRankingTitle');
  const title=metric==='power'?'ALL FOR ONE':'ONE FOR ALL';
  const scope=!!includeAllLegions;
  dialog.innerHTML='<header><div><h2 id="hofFamilyRankingTitle">'+title+' 전체 순위</h2><p>'+(scope?'전체 레기온':'기본 레기온')+' · '+(metric==='power'?'본캐 + 부캐 PVE 합산':'연결된 부캐 수')+'</p></div><button type="button" data-family-close aria-label="전체 순위 닫기">닫기</button></header><div data-family-content></div>';
  document.body.append(dialog);
  let request=0;
  let controller=null;
  const content=dialog.querySelector('[data-family-content]');
  dialog.querySelector('[data-family-close]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{controller?.abort();if(request===hallFamilyRequest)hallFamilyRequest++;dialog.remove();opener?.focus();});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  async function fetchPage(page){
    request=++hallFamilyRequest;
    controller?.abort();
    controller=new AbortController();
    content.setAttribute('aria-busy','true');
    content.innerHTML='<div class="hof-family-loading" role="status"><strong>'+(metric==='power'?'본캐와 부캐 전투력 합산 순위 집계중입니다':'연결된 부캐 수 순위 집계중입니다')+'</strong><progress aria-label="서버 순위 집계 진행 중"></progress><span>1 / 2 · 서버에서 집계하고 있습니다.</span></div>';
    try{
      const result=await fetchHallFamilyPage(metric,page,scope,controller.signal);
      if(request!==hallFamilyRequest||!dialog.open)return;
      const total=Math.max(0,Number(result.total)||0),pages=Math.max(1,Math.ceil(total/20));
      content.innerHTML='<div class="hof-family-complete" role="status"><progress value="1" max="1" aria-label="순위 집계 완료"></progress><span>2 / 2 · 집계 완료 · '+total.toLocaleString('ko-KR')+'명</span></div>'
        +'<p class="hof-family-asof">'+escapeHtml(hofFormatKstDate(result.generatedAt))+' 조회 기준 · 페이지 이동 시 최신 순위로 갱신됩니다.</p>'
        +(result.items.length?'<ol class="hof-family-ranking-list">'+result.items.map(item=>'<li><b>'+Number(item.rank).toLocaleString('ko-KR')+'위</b><div><strong>'+escapeHtml(hofCharName(item))+'</strong><small>['+escapeHtml(hofServerName(item))+'] · 본캐 1명 · 부캐 '+Number(item.altCount||0)+'명</small></div><strong title="'+escapeHtml(metric==='power'?hofPowerFull(item.familyPower):'')+'">'+escapeHtml(metric==='power'?hofPowerShort(item.familyPower):Number(item.altCount||0).toLocaleString('ko-KR')+'명')+'</strong></li>').join('')+'</ol>':'<p class="hof-family-empty">선택한 범위에 집계된 순위가 없습니다.</p>')
        +'<nav aria-label="전체 순위 페이지"><button type="button" data-family-prev '+(page<=1?'disabled':'')+'>이전 20명</button><span>'+page+' / '+pages+'</span><button type="button" data-family-next '+(page>=pages?'disabled':'')+'>다음 20명</button></nav>';
      content.querySelector('[data-family-prev]').onclick=()=>fetchPage(page-1);
      content.querySelector('[data-family-next]').onclick=()=>fetchPage(page+1);
    }catch(error){
      if(request!==hallFamilyRequest||!dialog.open)return;
      content.innerHTML='<div class="hof-family-empty" role="alert"><p>순위를 집계하지 못했습니다. 다시 시도해 주세요.</p><button type="button" data-family-retry>다시 집계</button></div>';
      content.querySelector('[data-family-retry]').onclick=()=>fetchPage(page);
    }finally{if(request===hallFamilyRequest&&dialog.open)content.setAttribute('aria-busy','false');}
  }
  dialog.showModal();fetchPage(1);
}

function bindHofFilters(){
  const root=document.querySelector('.hof-filter-bar');
  if(!root)return;
  const scopes='<div class="v3-seg" data-k-equal><button type="button" data-hof-subs="false">본캐만</button><button type="button" data-hof-subs="true">부캐 포함</button></div>';
  root.innerHTML='<div class="v3-filter"><div class="v3-filter-line"><span class="v3-filter-label">캐릭터</span>'
    +hofMotion.searchHtml('hofV3Search','hofV3SearchButton')+scopes
    +'<label class="v3-check"><input id="hofIncludeAllLegions" type="checkbox"><i aria-hidden="true"></i>전체 레기온</label>'
    +'<button type="button" class="v3-text" data-hof-reset>초기화</button></div>'
    +'<div class="v3-filter-line"><span class="v3-filter-label">클래스</span><div class="v3-chip-wrap"><div class="v3-chips" data-k-scroll data-k-horizontal data-k-equal>'
    +hofMotion.classes.map(name=>'<button type="button" class="v3-chip" data-hof-class="'+escapeHtml(name)+'">'+hofMotion.classIcon(name)+escapeHtml(name)+'</button>').join('')
    +'</div></div></div></div>';
  const all=root.querySelector('#hofIncludeAllLegions');
  function sync(){
    all.checked=includeAllLegions;
    root.querySelectorAll('[data-hof-subs]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.hofSubs==='true')===includeSubs)));
    root.querySelectorAll('[data-hof-class]').forEach(b=>b.setAttribute('aria-pressed',String(hofFilters.classes.has(b.dataset.hofClass))));
    hofMotion.filterCount(Number(!!hofFilters.query)+hofFilters.classes.size+Number(includeAllLegions)+Number(includeSubs));
    hofMotion.refresh();
  }
  const form=root.querySelector('form');
  hofMotion.bindSearch(form,async value=>{
    const stop=hofMotion.progress(form.querySelector('.v3-go'));
    hofFilters.query=value;
    sync();
    try{renderHallSlots();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));}
    finally{stop();}
  });
  all.addEventListener('change',()=>{includeAllLegions=all.checked;sync();void load();});
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-hof-subs],[data-hof-class],[data-hof-reset]');
    if(!button)return;
    if(button.hasAttribute('data-hof-reset')){
      const changed=includeSubs||includeAllLegions;
      includeSubs=includeAllLegions=false;
      hofFilters.query='';hofFilters.classes.clear();form.reset();
      form.querySelector('input').dispatchEvent(new Event('input'));
      sync();if(changed)void load();else renderHallSlots();
    }else if(button.hasAttribute('data-hof-subs')){
      const next=button.dataset.hofSubs==='true';
      if(next===includeSubs)return;
      includeSubs=next;sync();void load();
    }else{
      const name=button.dataset.hofClass;
      if(hofFilters.classes.has(name))hofFilters.classes.delete(name);else hofFilters.classes.add(name);
      sync();renderHallSlots();
    }
  });
  new MutationObserver(sync).observe(document.body,{childList:true});
  sync();
}

function hofUpdateMyRank(){
  const logged=!!window.KinojoAuth?.getSession?.();
  for(const button of document.querySelectorAll('[data-hof-my-rank]')){
    const owned=hofFindMyMetric(button.dataset.hofMyRank)?.item;
    const id=owned?.characterId||owned?.character_id;
    const server=owned?.serverId||owned?.server_id;
    const row=logged&&id&&server?[...button.closest('section').querySelectorAll('[data-v3-row]')].find(el=>el.dataset.hofId===String(id)&&el.dataset.hofServer===String(server)):null;
    button.disabled=!row;
    button.title=!logged?'로그인하면 내 순위로 바로 이동할 수 있어요':row?'내 순위로':'지금 목록에 내 캐릭터가 없어요';
    button.onclick=row?()=>hofMotion.arrive(button.closest('section').querySelector('.hof-scroll'),row):null;
  }
}
function bindHallStaticEvents(){
  if(window.__KINOJO_HALL_STATIC_EVENTS_BOUND__)return;
  window.__KINOJO_HALL_STATIC_EVENTS_BOUND__=true;

  bindHofFilters();
  document.addEventListener('error',event=>{
    const image=event.target;
    if(!image.matches?.('[data-hof-avatar]'))return;
    const fallback=document.createElement('span');
    fallback.className='hof-avatar';
    fallback.setAttribute('aria-hidden','true');
    fallback.textContent=image.closest('tr')?.querySelector('[data-v3-expand]')?.textContent.trim().slice(0,1)||'';
    image.replaceWith(fallback);
  },true);

  const footerSuggestBtn=document.getElementById('footerSuggestBtn');
  if(footerSuggestBtn)footerSuggestBtn.addEventListener('click',function(e){
    e.preventDefault();
    openSuggestionPanel();
  });

  const closeBtn=document.getElementById('reactionCloseBtn');
  if(closeBtn)closeBtn.addEventListener('click',function(e){
    e.preventDefault();
    closeReactionModal();
  });

  const likeBtn=document.getElementById('reactionLikeBtn');
  const dislikeBtn=document.getElementById('reactionDislikeBtn');
  if(likeBtn)likeBtn.addEventListener('click',function(){
    currentReactionType='like';
    likeBtn.classList.add('active','like-active');
    if(dislikeBtn)dislikeBtn.classList.remove('active','dislike-active');
    updateReactionSubmitState_();
  });
  if(dislikeBtn)dislikeBtn.addEventListener('click',function(){
    currentReactionType='dislike';
    dislikeBtn.classList.add('active','dislike-active');
    if(likeBtn)likeBtn.classList.remove('active','like-active');
    updateReactionSubmitState_();
  });

  const submitBtn=document.getElementById('reactionSubmitBtn');
  if(submitBtn)submitBtn.addEventListener('click',function(e){
    e.preventDefault();
    submitReaction();
  });

  document.addEventListener('click',function(e){
    const row=e.target.closest('.hof-layout [data-v3-row]');
    if(row){
      const open=!row.hasAttribute('data-v3-open');
      const previous=row.closest('tbody').querySelector('[data-v3-row][data-v3-open]');
      if(previous&&previous!==row)hofMotion.toggle(previous,false);
      hofMotion.toggle(row,open);
      if(open)void hofMotion.leaders().then(lead=>hofMotion.applyLeaders(row.nextElementSibling,lead));
      return;
    }
    const familyButton=e.target.closest('[data-hof-family-ranking]');
    if(familyButton){openHallFamilyRanking(familyButton.dataset.hofFamilyRanking,familyButton);return;}
    const toggle=e.target.closest('[data-hof-period-toggle]');
    if(toggle){
      e.preventDefault();
      const popover=document.getElementById(toggle.dataset.hofPeriodTarget||'hofPeriodPopover');
      if(!popover)return;
      const willOpen=popover.hidden;
      closeHallPeriodPopover();
      if(willOpen){
        popover.hidden=false;
        popover.setAttribute('aria-hidden','false');
        toggle.setAttribute('aria-expanded','true');
      }
      return;
    }
    if(!e.target.closest('[data-hof-period]'))closeHallPeriodPopover();
    if(e.target.closest('#hofMyRankingLoginBtn'))window.KinojoAuth?.openLoginModal?.();
  });

  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){
      closeReactionModal();
      closeHallPeriodPopover();
    }
  });

  bindInlineSuggestionPanel();
}

function closeHallPeriodPopover(){
  document.querySelectorAll('.hof-v2-period-popover,.hof-v2-card-info-popover').forEach(popover=>{popover.hidden=true;popover.setAttribute('aria-hidden','true')});
  document.querySelectorAll('[data-hof-period-toggle]').forEach(toggle=>toggle.setAttribute('aria-expanded','false'));
}

function bindHallDynamicEvents(){
  // Character rankings remain on /ranking; family rankings use the explicit modal above.
  bindCharacterButtons();
}

function applyOverflowMarquee(){
  document.querySelectorAll('.flow-candidate').forEach(function(el){
    const overflow=el.scrollWidth>el.clientWidth+2;
    el.classList.toggle('marquee',overflow);
    if(overflow){
      const shift=Math.min(160,Math.max(32,el.scrollWidth-el.clientWidth+24));
      el.style.setProperty('--marquee-shift','-'+shift+'px');
    }else{
      el.style.removeProperty('--marquee-shift');
    }
  });
}
