(() => {
  'use strict';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const jobs=Object.freeze({검성:'gladiator',수호성:'templar',궁성:'ranger',살성:'assassin',마도성:'sorcerer',정령성:'elementalist',치유성:'cleric',호법성:'chanter',권성:'fighter'});
  const classes=Object.freeze(Object.keys(jobs));
  const scriptUrl=document.currentScript?.src;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const number=value=>value==null||value===''?NaN:Number(String(value).replace(/,/g,''));
  const full=value=>Number.isFinite(number(value))?Math.trunc(number(value)).toLocaleString('ko-KR'):'–';
  function power(value, signed=false){
    const n=number(value);
    if(!Number.isFinite(n))return '–';
    const a=Math.abs(n);
    const text=a>=1e6?(Math.floor(a/1e4)/100).toFixed(2)+'M':a>=1e3?(Math.floor(a/100)/10).toFixed(1)+'K':String(Math.trunc(a));
    return (n<0?'-':n>0&&signed?'+':'')+text;
  }
  function classIcon(name){
    const icon=scriptUrl&&jobs[name]?new URL('../assets/images/classes/class_icon_'+jobs[name]+'.png',scriptUrl).href:window.KinojoCharacterProfileImage?.classIconFor?.(name);
    return '<span class="v3-class" role="img" aria-label="'+esc(name)+'" title="'+esc(name)+'">'
      +(icon?'<img src="'+esc(icon)+'" alt="" width="20" height="20" loading="lazy">':esc(String(name||'').slice(0,1)))+'</span>';
  }
  const searchIcon='<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.5"/></svg>';
  function searchHtml(id,buttonId){
    return '<form class="v3-search" role="search">'+searchIcon
      +'<input id="'+id+'" type="search" maxlength="16" autocomplete="off" placeholder="캐릭터명" aria-label="캐릭터 검색">'
      +'<button type="button" class="v3-clear" aria-label="검색어 지우기" hidden>×</button><button type="submit" class="v3-go" id="'+buttonId+'">조회</button></form>';
  }
  function bindSearch(form,onSubmit){
    if(!form)return;
    const input=form.querySelector('input'), clear=form.querySelector('.v3-clear');
    function sync(){clear.hidden=!input.value;}
    input.addEventListener('input',sync);
    clear.addEventListener('click',()=>{input.value='';sync();input.focus();onSubmit('');});
    form.addEventListener('submit',event=>{event.preventDefault();onSubmit(input.value.trim());});
    sync();
  }
  function filterCount(count){
    const summary=document.querySelector('.kinojo-page-filter > summary');
    if(!summary)return;
    let badge=summary.querySelector('.v3-filter-count');
    if(!badge){badge=document.createElement('span');badge.className='v3-filter-count';summary.append(badge);}
    badge.textContent=count?String(count):'';
  }
  function progress(button){
    if(!document.body)return ()=>{};
    let bar=document.querySelector('.v3-progress');
    if(!bar){bar=document.createElement('div');bar.className='v3-progress';bar.setAttribute('aria-hidden','true');document.body.append(bar);}
    const active=Number(bar.dataset.pending||0)+1;
    bar.dataset.pending=active;
    bar.toggleAttribute('data-active',true);
    if(button){button.dataset.v3Busy='';button.setAttribute('aria-busy','true');}
    let complete=false;
    return ()=>{
      if(complete)return;
      complete=true;
      bar.dataset.pending=Math.max(0,Number(bar.dataset.pending)-1);
      bar.toggleAttribute('data-active',Number(bar.dataset.pending)>0);
      if(button){delete button.dataset.v3Busy;button.removeAttribute('aria-busy');}
    };
  }
  function skeleton(count=14){
    return '<div class="v3-skeleton" role="status" aria-label="불러오는 중">'
      +'<div class="v3-sk" aria-hidden="true"><i></i><i></i><i></i></div>'.repeat(count)+'</div>';
  }
  function equal(group){
    if(!group?.getClientRects().length)return;
    const buttons=[...group.querySelectorAll(':scope > button')].filter(b=>b.getClientRects().length);
    if(group.hasAttribute('data-k-equal')){
      for(const b of buttons){b.style.minWidth='';}
      const width=Math.ceil(Math.max(0,...buttons.map(b=>b.getBoundingClientRect().width)));
      for(const b of buttons){b.style.minWidth=width+'px';}
    }
    if(!group.matches('.v3-seg,.kinojo-top-nav'))return;
    let slider=group.querySelector(':scope > .v3-thumb,:scope > .v3-ink');
    if(!slider){slider=document.createElement('span');slider.className=group.matches('.v3-seg')?'v3-thumb':'v3-ink';slider.setAttribute('aria-hidden','true');group.append(slider);}
    const selected=group.querySelector('[aria-pressed=true],[aria-current=page]');
    const show=element=>{
      if(!element?.getClientRects().length)return;
      slider.style.width=element.getBoundingClientRect().width+'px';
      slider.style.transform='translateX('+Math.round(element.getBoundingClientRect().left-group.getBoundingClientRect().left-group.clientLeft)+'px)';
    };
    show(selected);
    if(group.matches('.kinojo-top-nav')&&!group.dataset.kNav){
      group.dataset.kNav='true';
      group.addEventListener('pointerover',e=>show(e.target.closest('.kinojo-top-nav-link')));
      group.addEventListener('pointerleave',()=>show(group.querySelector('[aria-current=page]')));
    }
  }
  const scrolls=new Map();
  const resize=new ResizeObserver(entries=>entries.forEach(({target})=>{scrolls.get(target)?.();scrolls.get(target.parentElement)?.();}));
  function fades(list,box,horizontal=false){
    if(!list||!box||scrolls.has(list))return;
    box.classList.add('v3-fades');
    box.toggleAttribute('data-v3-horizontal',horizontal);
    const update=()=>{
      if(!list.getClientRects().length)return;
      const top=horizontal?list.scrollLeft:list.scrollTop;
      const size=horizontal?list.clientWidth:list.clientHeight;
      const extent=horizontal?list.scrollWidth:list.scrollHeight;
      box.toggleAttribute('data-more-start',top>2);
      box.toggleAttribute('data-more-end',top+size<extent-2);
      const thead=list.querySelector('thead');
      if(thead)box.style.setProperty('--v3-head',thead.getBoundingClientRect().height+'px');
    };
    list.addEventListener('scroll',update,{passive:true});
    scrolls.set(list,update);
    resize.observe(list);
    if(list.firstElementChild)resize.observe(list.firstElementChild);
    update();
  }
  function animateRows(root){
    if(!root||reduce.matches)return;
    root.classList.remove('v3-enter');
    root.querySelectorAll('.v3-row').forEach((row,i)=>row.style.setProperty('--v3-i',Math.min(i,17)));
    void root.offsetWidth;
    root.classList.add('v3-enter');
  }
  function countTo(element,from,to){
    if(!element||reduce.matches||!Number.isFinite(from)||!Number.isFinite(to)||from===to)return;
    const start=performance.now();
    element.classList.add('v3-flash');
    function update(now){
      if(!element.isConnected)return;
      const r=Math.min(1,(now-start)/420);
      element.textContent=power(from+(to-from)*(1-(1-r)**3));
      if(r<1)requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
    setTimeout(()=>element.classList.remove('v3-flash'),800);
  }
  const destinations=new WeakMap();
  function arrive(scroller,row){
    if(!row)return;
    destinations.get(scroller)?.();
    row.classList.remove('v3-arrived');
    scroller.setAttribute('data-v3-arriving','');
    const bounds=row.getBoundingClientRect(),view=scroller.getBoundingClientRect();
    const top=Math.max(0,Math.min(scroller.scrollHeight-scroller.clientHeight,scroller.scrollTop+bounds.top-view.top-(scroller.clientHeight-bounds.height)/2));
    let timer;
    function clear(){
      scroller.removeEventListener('scrollend',finish);
      clearTimeout(timer);
      scroller.removeAttribute('data-v3-arriving');
      destinations.delete(scroller);
      row.classList.remove('v3-arrived');
    }
    function finish(){
      scroller.removeEventListener('scrollend',finish);
      clearTimeout(timer);
      if(!row.isConnected){clear();return;}
      row.querySelector('[data-v3-expand]')?.focus({preventScroll:true});
      row.classList.add('v3-arrived');
      timer=setTimeout(clear,reduce.matches?1700:3400);
    }
    destinations.set(scroller,clear);
    if(reduce.matches||Math.abs(scroller.scrollTop-top)<1){scroller.scrollTop=top;finish();return;}
    scroller.addEventListener('scrollend',finish,{once:true});
    timer=setTimeout(finish,700);
    scroller.scrollTo({top,behavior:'smooth'});
  }
  let leaderPromise;
  function leaders(){
    if(!leaderPromise&&window.KinojoSupabase?.rpc){
      leaderPromise=window.KinojoSupabase.rpc('kinojo_web_get_legion_ranking',{
        p_page:1,p_page_size:1,p_include_subs:false,p_include_all_legions:false,p_class_name:'전체',p_search:''
      }).then(data=>{
        if(!data?.ok)throw Error('leader');
        const pve=data.pveItems?.[0],pvp=data.pvpItems?.[0];
        return {pve:number(pve?.pvePowerTotal??pve?.pve_power_total),pvp:number(pvp?.pvpPowerTotal??pvp?.pvp_power_total)};
      }).catch(()=>{leaderPromise=undefined;return {};});
    }
    return leaderPromise||Promise.resolve({});
  }
  function detail({id,columns,name,profile,review,meta=[],pve,pvp,lead={},open=false,footer=''}){
    const graph=(label,value,max)=>{
      const n=number(value);
      const ratio=n>0&&max>0?n/max:NaN;
      return '<div class="v3-bar" data-v3-metric="'+label.toLowerCase()+'" data-power="'+(Number.isFinite(n)?n:'')+'"><span>'+label
        +'</span><i style="--ratio:'+(Number.isFinite(ratio)?Math.min(1,ratio):0)+'"></i><b>'+(Number.isFinite(ratio)?(ratio*100).toFixed(1)+'%':'–')+'</b><strong>'+full(value)+'</strong></div>';
    };
    const safe=/^(?:https?:\/\/|\/(?!\/)|\.\.?\/)/i.test(profile||'');
    const pic=safe?'<img class="v3-profile" src="'+esc(profile)+'" alt="'+esc(name)+' 프로필" width="512" height="512" loading="lazy">':'';
    return '<tr class="v3-detail-row" id="'+esc(id)+'"><td colspan="'+columns+'"><div class="v3-detail"'+(open?' data-v3-open':'')
      +' aria-hidden="'+!open+'"'+(open?'':' inert')+'><div><div class="v3-detail-inner">'+pic
      +(review?'<p>'+esc(review)+'</p>':'')+'<dl class="v3-detail-meta">'
      +meta.filter(([,value])=>value!=null&&value!=='').map(([key,value])=>'<div><dt>'+esc(key)+'</dt><dd>'+esc(value)+'</dd></div>').join('')
      +'</dl><div class="v3-bars">'+graph('PvE',pve,lead.pve)+graph('PvP',pvp,lead.pvp)
      +'<span class="v3-detail-note">각 부문 1위 = 100% · 키노조 데이터 기준</span></div>'+footer+'</div></div></div></td></tr>';
  }
  function applyLeaders(root,lead){
    for(const el of root.querySelectorAll('[data-v3-metric]')){
      const n=number(el.dataset.power), max=lead[el.dataset.v3Metric];
      if(!(n>0&&max>0))continue;
      el.children[1].style.setProperty('--ratio',Math.min(1,n/max));
      el.children[2].textContent=(n/max*100).toFixed(1)+'%';
    }
  }
  function toggle(row,open){
    const trigger=row.querySelector('[data-v3-expand]');
    const panel=document.getElementById(trigger?.getAttribute('aria-controls'))?.querySelector('.v3-detail');
    if(!panel)return;
    row.toggleAttribute('data-v3-open',open);
    trigger.setAttribute('aria-expanded',String(open));
    panel.toggleAttribute('data-v3-open',open);
    panel.setAttribute('aria-hidden',String(!open));
    panel.inert=!open;
  }
  function bgm(root){
    if(!root||root.dataset.v3Bgm)return;
    const inner=root.querySelector('.kinojo-bgm-inner'), track=root.querySelector('.kinojo-bgm-track');
    const lyrics=root.querySelector('.kinojo-bgm-lyrics'), fullLyrics=root.querySelector('[data-bgm-full-lyrics]');
    const line=root.querySelector('[data-bgm-lyric-line]'), audio=root.querySelector('audio');
    const play=root.querySelector('[data-bgm-play]'), options=root.querySelector('.kinojo-bgm-track-tools');
    if(!inner||!track||!lyrics||!line||!audio||!play||!fullLyrics||!options)return;
    root.dataset.v3Bgm='true';
    const volume=root.querySelector('.kinojo-bgm-compact-volume');
    const hideVolume=()=>{if(volume)volume.open=false;};
    matchMedia('(width < 900px)').addEventListener('change',hideVolume);
    hideVolume();
    lyrics.classList.add('v3-bgm-lyrics'); lyrics.setAttribute('aria-live','off');
    track.insertAdjacentElement('afterend',lyrics);
    track.insertAdjacentHTML('afterbegin','<span class="v3-eq" aria-hidden="true"><i></i><i></i><i></i></span>');
    inner.insertAdjacentHTML('beforeend','<i class="v3-bgm-progress" aria-hidden="true"></i>');
    const media=matchMedia('(max-width:760px)');
    function placeLyricsButton(){if(media.matches)options.append(fullLyrics);else play.before(fullLyrics);}
    media.addEventListener('change',placeLyricsButton);
    placeLyricsButton();
    const idle=document.createElement('p');idle.className='v3-lyrics-idle';idle.textContent='재생하면 가사가 여기에 나와요';
    lyrics.append(idle);
    function cue(){
      idle.hidden=!line.hidden;
      idle.textContent=audio.paused?'재생하면 가사가 여기에 나와요':'가사 없는 곡';
      if(line.hidden)return;
      line.classList.remove('v3-lyric-enter'); void line.offsetWidth; line.classList.add('v3-lyric-enter');
    }
    new MutationObserver(cue).observe(line,{childList:true,attributes:true,attributeFilter:['hidden']});
    function playback(){root.style.setProperty('--v3-play',Number.isFinite(audio.duration)&&audio.duration>0?audio.currentTime/audio.duration:0);if(line.hidden)cue();}
    for(const event of ['timeupdate','loadedmetadata','play','pause','emptied'])audio.addEventListener(event,playback);
    playback();
  }
  function autoFade(target){
    if(target.hasAttribute('data-k-scroll')||target.classList.contains('v3-fades')||scrolls.has(target))return;
    if(!target.getClientRects().length)return;
    if(target.scrollHeight<=target.clientHeight+2&&target.scrollWidth<=target.clientWidth+2)return;
    const style=getComputedStyle(target);
    const horizontal=!/auto|scroll/.test(style.overflowY)&&/auto|scroll/.test(style.overflowX);
    if(!horizontal&&!/auto|scroll/.test(style.overflowY))return;
    const update=()=>{
      const before=horizontal?target.scrollLeft:target.scrollTop;
      const size=horizontal?target.clientWidth:target.clientHeight;
      const total=horizontal?target.scrollWidth:target.scrollHeight;
      target.toggleAttribute('data-v3-auto-scroll',total>size+2);
      target.style.setProperty('--v3-auto-angle',horizontal?'90deg':'180deg');
      target.style.setProperty('--v3-mask-start',before>2?'0':'1');
      target.style.setProperty('--v3-mask-end',before+size<total-2?'0':'1');
    };
    target.addEventListener('scroll',update,{passive:true});
    scrolls.set(target,update);
    resize.observe(target);
    update();
  }
  let queued=false;
  function scan(){
    queued=false;
    if(!document.body?.classList.contains('kv3'))return;
    document.querySelectorAll('[data-k-equal],.v3-seg,.kinojo-top-nav').forEach(equal);
    document.querySelectorAll('[data-k-scroll]').forEach(list=>fades(list,list.parentElement,list.hasAttribute('data-k-horizontal')));
    document.body.querySelectorAll('main,section,article,aside,div,ul,ol,nav,dialog,menu,table,tbody').forEach(autoFade);
    for(const [node,update] of scrolls){if(node.isConnected)update();else{scrolls.delete(node);resize.unobserve(node);}}
    bgm(document.querySelector('.kinojo-bgm-compact'));
  }
  function refresh(){if(!queued){queued=true;requestAnimationFrame(scan);}}
  function start(){
    if(!document.body?.classList.contains('kv3'))return;
    const overlay=document.createElement('div');
    overlay.className='v3-fades v3-document-fades';overlay.setAttribute('aria-hidden','true');document.body.append(overlay);
    function documentFades(){
      const root=document.scrollingElement;
      if(!root)return;
      overlay.toggleAttribute('data-more-start',scrollY>2);
      overlay.toggleAttribute('data-more-end',scrollY+innerHeight<root.scrollHeight-2);
    }
    addEventListener('scroll',documentFades,{passive:true});
    addEventListener('resize',refresh,{passive:true});
    document.addEventListener('toggle',refresh,true);
    document.addEventListener('error',event=>{
      const image=event.target;
      if(!image.matches?.('.v3-profile'))return;
      image.remove();
    },true);
    document.fonts?.ready.then(refresh);
    new MutationObserver(events=>{if(events.some(e=>!e.target.closest?.('.v3-bgm-lyrics')))refresh();documentFades();}).observe(document.body,{childList:true,subtree:true});
    document.addEventListener('click',e=>{
      const a=e.target.closest('a[href]');
      if(!e.defaultPrevented&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&a&&a.target!=='_blank'&&a.origin===location.origin&&a.pathname!==location.pathname)progress();
    });
    addEventListener('pageshow',event=>{const bar=document.querySelector('.v3-progress');if(event.persisted&&bar){delete bar.dataset.active;bar.dataset.pending='0';}refresh();});
    documentFades();
    refresh();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
  window.KinojoMotion={classes,classIcon,esc,full,power,searchHtml,bindSearch,filterCount,progress,skeleton,refresh,animateRows,countTo,arrive,leaders,detail,applyLeaders,toggle};
})();
