function chickLabel(item){const server=item.meta?'['+item.meta.replace("천족 · ","")+']':'';const cls=item.className?' ('+item.className+')':'';const owner=item.owner&&item.owner!==item.name?' / 본캐 '+item.owner:'';return item.name+server+cls+owner}
function renderChicks(){const items=(hallData?.newChicks||[]);const card=document.getElementById("chickCard");if(!card)return;if(!items.length){card.style.display="none";return}card.classList.toggle("collapsed",chicksCollapsed);card.style.display="block";document.getElementById("chickTitle").textContent="🐣 신입 병아리 "+items.length+"명 입장!";document.getElementById("chickSub").textContent=items.length>=5?"새로운 모험가들이 우르르 둥지에 들어왔어요!":"새로운 모험가들을 따뜻하게 환영합니다!";const shown=chicksExpanded?items:items.slice(0,5);document.getElementById("chickTags").innerHTML=shown.map(item=>'<span class="chick-tag">'+escapeHtml(chickLabel(item))+'</span>').join("")+(items.length>5?'<span class="chick-tag chick-more" id="chickMore">'+(chicksExpanded?"접기":"+"+(items.length-5)+"명 더 보기")+'</span>':'');const more=document.getElementById("chickMore");if(more)more.onclick=()=>{chicksExpanded=!chicksExpanded;renderChicks()};const close=document.getElementById("chickCloseBtn");if(close&&!close.dataset.bound){close.dataset.bound="1";close.onclick=()=>{chicksCollapsed=!chicksCollapsed;card.classList.toggle("collapsed",chicksCollapsed);close.setAttribute("aria-label",chicksCollapsed?"신입 병아리 펼치기":"신입 병아리 접기")}}}
function profileImageUrlFor(item){
  return String(item?.profileImageUrl||"").trim();
}
function reactionDataFor(item){const by=hallData?.reactionSummary?.byName||{};return by[item?.name]||{like:0,dislike:0,comments:[]}}

const HOF_OFFICIAL_METRIC_ICONS=Object.freeze({
  enhance:'https://assets.playnccdn.com/static-aion2/characters/img/info/profile_level_icon_pc.png',
  growth:'https://assets.playnccdn.com/static-aion2/characters/img/info/profile_power_icon_pc.png'
});
const HOF_POWER_ICON=HOF_OFFICIAL_METRIC_ICONS.growth;

function hofFirstDefined(){
  for(let i=0;i<arguments.length;i++){
    const v=arguments[i];
    if(v!==undefined && v!==null && String(v).trim()!=='')return v;
  }
  return '';
}
function hofNumberLike(value){
  const raw=hofFirstDefined(value,'');
  if(raw==='')return '';
  const n=Number(String(raw).replace(/[^0-9.-]/g,''));
  return Number.isFinite(n)?n:'';
}
function hofPowerShort(value){
  if(window.KinojoMotion)return window.KinojoMotion.power(hofNumberLike(value));
  const formatter=window.KinojoPowerFormat;
  if(formatter&&typeof formatter.short==='function')return formatter.short(value);
  const n=hofNumberLike(value);
  return n===''?'-':n>=1000000?(n/1000000).toFixed(3)+'M':(n/1000).toFixed(1)+'K';
}
function hofPowerFull(value){
  const formatter=window.KinojoPowerFormat;
  if(formatter&&typeof formatter.full==='function')return formatter.full(value);
  const n=hofNumberLike(value);
  return n===''?'-':Math.round(n).toLocaleString('ko-KR');
}
function hofSignedNumber(value){
  const n=hofNumberLike(value);
  if(n==='')return '';
  return (n>0?'+':'')+n.toLocaleString('ko-KR');
}
function hofCharName(item){
  return String(hofFirstDefined(item?.name,item?.characterName,item?.character_name,item?.mainCharacterName,item?.main_character_name,'')).trim();
}
function hofServerName(item){
  const meta=String(hofFirstDefined(item?.serverName,item?.server_name,item?.server,item?.meta,'')).trim();
  return meta.replace(/^천족\s*·\s*/,'').replace(/^마족\s*·\s*/,'');
}
function hofClassName(item){
  return String(hofFirstDefined(item?.className,item?.class_name,item?.job,item?.class,'')).trim();
}
function hofOwnerName(item){
  return String(hofFirstDefined(item?.owner,item?.ownerName,item?.owner_name,item?.mainCharacterName,item?.main_character_name,'')).trim();
}
function hofMetricValue(item,metric){
  if(!item)return '';
  if(metric==='like')return Number(hofFirstDefined(item.like,item.likeCount,item.like_count,item.value,0)).toLocaleString('ko-KR');
  if(metric==='dislike')return Number(hofFirstDefined(item.dislike,item.dislikeCount,item.dislike_count,item.dislike_count_total,item.value,0)).toLocaleString('ko-KR');
  if(metric==='pvp')return hofPowerShort(hofFirstDefined(item.pvpPower,item.pvp_power,item.latest_pvp_combat_power,item.value,item.pvpPowerLabel,item.pvp_power_label,''));
  if(metric==='pve')return hofPowerShort(hofFirstDefined(item.pvePower,item.pve_power,item.latest_pve_combat_power,item.value,item.pvePowerLabel,item.pve_power_label,''));
  if(metric==='growth')return hofFirstDefined(item.powerLabel,item.power_label,item.label,hofSignedNumber(hofFirstDefined(item.powerDelta,item.power_delta,item.itemDelta,item.item_delta,item.valueDelta,item.value_delta,item.value,'')),'-');
  if(metric==='enhance')return hofFirstDefined(item.itemLabel,item.item_label,item.label,hofSignedNumber(hofFirstDefined(item.itemLevelDelta,item.item_level_delta,item.valueDelta,item.value_delta,item.value,'')),'-');
  return item.label||'';
}
function hofMetricRawValue(item,metric){
  if(!item)return '';
  if(metric==='like')return hofFirstDefined(item.like,item.likeCount,item.like_count,item.value,'');
  if(metric==='dislike')return hofFirstDefined(item.dislike,item.dislikeCount,item.dislike_count,item.value,'');
  if(metric==='pvp')return hofFirstDefined(item.pvpPower,item.pvp_power,item.latest_pvp_combat_power,item.value,'');
  if(metric==='pve')return hofFirstDefined(item.pvePower,item.pve_power,item.latest_pve_combat_power,item.value,'');
  if(metric==='growth')return hofFirstDefined(item.powerDelta,item.power_delta,item.itemDelta,item.item_delta,item.valueDelta,item.value_delta,item.value,'');
  if(metric==='enhance')return hofFirstDefined(item.itemLevelDelta,item.item_level_delta,item.valueDelta,item.value_delta,item.value,'');
  return hofFirstDefined(item.value,'');
}
function hofMetricLabel(metric){
  if(metric==='like')return '좋아요';
  if(metric==='dislike')return '싫어요';
  if(metric==='growth')return '성장량';
  if(metric==='enhance')return '강화 수치';
  if(metric==='pvp')return 'PVP 전투력';
  if(metric==='pve')return 'PVE 전투력';
  return '포인트';
}
function hofNormalizeName(value){
  return String(value||'').trim().replace(/\s+/g,'').toLowerCase();
}
function hofSessionName(){
  const session=window.KinojoAuth?.getSession?.()||{};
  const account=window.KinojoAuth?.getAccount?.()||{};
  const candidates=[
    session.characterName, session.mainCharacterName, session.main_character_name, session.name,
    account.characterName, account.mainCharacterName, account.main_character_name, account.name
  ];
  return candidates.map(v=>String(v||'').trim()).find(Boolean)||'';
}
function hofFindMyMetric(metric){
  const serverResult=hallData?.myRanking?.[metric];
  if(serverResult&&Number(serverResult.rank||0)>0)return serverResult;
  return null;
}
function hofRankSummaryText(item,metric){
  if(!item)return '';
  const bits=[];
  const server=hofServerName(item);
  const cls=hofClassName(item);
  if(server)bits.push(server);
  if(cls)bits.push(cls);
  return bits.filter(Boolean).join(' · ');
}
function hofRankPortrait(item,rank,size){
  const url=profileImageUrlFor(item);
  const name=hofCharName(item)||'?';
  const cls='hof-v2-portrait '+(size||'')+(url?'':' is-empty');
  const badge=item?.identityBadge||item?.identity_badge||null;
  const detail=String(badge?.detail||'').trim();
  const badgeHtml=size!=='power-card'&&badge?.label
    ?'<span class="hof-identity-badge" role="button" tabindex="0" data-identity-detail="'+escapeHtml(detail)+'" title="'+escapeHtml(detail)+'" aria-label="'+escapeHtml(detail||badge.label)+'">'+escapeHtml(badge.label)+'</span>'
    :'';
  const portrait=!url
    ?'<div class="'+cls+'" aria-hidden="true">'+escapeHtml(name.slice(0,1))+'</div>'
    :'<img class="'+cls+'" src="'+escapeHtml(url)+'" alt="'+escapeHtml(name+' 프로필')+'" loading="lazy" decoding="async">';
  return '<span class="hof-identity-portrait">'+portrait+badgeHtml+'</span>';
}

if(!window.__KINOJO_HOF_IDENTITY_BADGE_BOUND__){
  window.__KINOJO_HOF_IDENTITY_BADGE_BOUND__=true;
  document.addEventListener('click',event=>{
    const badge=event.target.closest?.('[data-identity-detail]');
    if(!badge)return;
    event.preventDefault();
    event.stopPropagation();
    const detail=String(badge.dataset.identityDetail||badge.textContent||'').trim();
    if(window.KinojoUI?.toast)window.KinojoUI.toast(detail);
    else badge.setAttribute('aria-label',detail);
  });
  document.addEventListener('keydown',event=>{
    if((event.key==='Enter'||event.key===' ')&&event.target?.matches?.('[data-identity-detail]'))event.target.click();
  });
}
function hofBackgroundClass(metric){
  if(metric==='enhance')return 'is-enhance';
  if(metric==='growth')return 'is-growth';
  if(metric==='pve')return 'is-pve';
  if(metric==='pvp')return 'is-pvp';
  if(metric==='like')return 'is-like';
  if(metric==='dislike')return 'is-dislike';
  return 'is-default';
}

function hofMetricIcon(metric){
  if(metric==='pve')return 'PVE';
  if(metric==='pvp')return 'PVP';
  if(metric==='like')return '♥';
  if(metric==='dislike')return '◆';
  return 'H';
}
function hofMetricIconHtml(metric){
  const icon=HOF_OFFICIAL_METRIC_ICONS[metric];
  if(icon){
    const kind=metric==='enhance'?'item-level':'power';
    return '<span class="hof-v2-title-icon is-official is-'+kind+'" aria-hidden="true">'
      +'<img src="'+icon+'" alt="" decoding="async">'
      +'</span>';
  }
  return '<span class="hof-v2-title-icon">'+escapeHtml(hofMetricIcon(metric))+'</span>';
}
function hofTableAvatar(item){
  const url=profileImageUrlFor(item);
  return url
    ? '<img class="hof-avatar" src="'+escapeHtml(url)+'" alt="" width="40" height="40" loading="lazy" decoding="async" data-hof-avatar>'
    : '<span class="hof-avatar" aria-hidden="true">'+escapeHtml(hofCharName(item).slice(0,1))+'</span>';
}

const hofMotion=window.KinojoMotion;
const hofFilters={query:'',classes:new Set()};

function hofMatches(item){
  if(!item||!hofCharName(item))return false;
  const query=hofFilters.query.toLowerCase();
  return (!hofFilters.classes.size||hofFilters.classes.has(hofClassName(item)))&&
    (!query||[hofCharName(item),hofOwnerName(item),hofServerName(item)].some(value=>value.toLowerCase().includes(query)));
}

function hofTableIdentity(item,id){
  const name=hofCharName(item);
  const className=hofClassName(item);
  const role=item.isMain===true?'본캐':item.isMain===false?'부캐':'';
  const legion=hofFirstDefined(item.rankingLegionName,item.ranking_legion_name,item.legionName,item.legion_name);
  const tag=[legion,hofServerName(item)].filter(Boolean).join(' · ');
  return '<div class="hof-identity">'+hofMotion.classIcon(className)
    +(includeSubs&&role?'<span class="hof-role'+(item.isMain===true?' is-main':'')+'">'+role+'</span>':'')
    +'<button type="button" class="hof-character-link" data-v3-expand aria-expanded="false" aria-controls="'+id+'" title="'+escapeHtml(name)+'">'+escapeHtml(name)+'</button>'
    +(tag?'<span class="hof-tags" title="'+escapeHtml(tag)+'">'+escapeHtml(tag)+'</span>':'')
    +'</div>';
}

function hofTableRow(item,metric,index,{family,top,weeklyTitle}={}){
  const isPower=top||family==='power'||metric==='growth';
  const raw=family==='power'?item.familyPower:family==='alts'?item.altCount:hofMetricRawValue(item,metric);
  const score=isPower&&raw!==''&&raw!=null?hofMotion.power(raw,metric==='growth')
    :family==='alts'?Number(raw||0).toLocaleString('ko-KR')+'명':hofMetricValue(item,metric);
  const rank=item.rank||index+1;
  const missing=family==='power'?Math.max(0,(item.familyCharacterCount||0)-(item.knownPowerCount||0)):0;
  const name=hofCharName(item);
  const id='hof-detail-'+metric+'-'+index;
  const charId=item.characterId||item.character_id||'';
  const serverId=item.serverId||item.server_id||'';
  const action='<button type="button" class="v3-btn" data-character="'+escapeHtml(name)+'" data-character-id="'+escapeHtml(charId)+'" data-server-id="'+escapeHtml(serverId)+'">캐릭터 상세 ›</button>';
  return '<tr class="v3-row'+(top&&Number(rank)===1?' v3-first':'')+'" data-v3-row data-hof-id="'+escapeHtml(charId)+'" data-hof-server="'+escapeHtml(serverId)+'">'
    +'<th scope="row" class="hof-rank v3-rank"'+(top&&rank<=3?' data-medal="'+rank+'"':'')+'>'+escapeHtml(weeklyTitle||rank)+'</th>'
    +'<td class="hof-photo">'+hofTableAvatar(item)+'</td>'
    +'<td class="hof-character">'+hofTableIdentity(item,id)
    +(missing?'<small>전투력 미확인 '+missing+'명 제외</small>':'')+'</td>'
    +'<td class="hof-score"'+(isPower&&raw!==''?' title="'+escapeHtml(hofMotion.full(raw))+'"':'')+'><strong>'+escapeHtml(score||'–')+'</strong></td>'
    +'<td class="hof-arrow"><span class="v3-arrow" aria-hidden="true">›</span></td></tr>'
    +hofMotion.detail({id,columns:5,name,profile:profileImageUrlFor(item),
      review:hofFirstDefined(item.rankReviewText,item.rank_review_text,item.review),
      meta:[['클래스',hofClassName(item)],['서버',hofServerName(item)],['부문 기록',raw!==''?hofMotion.full(raw):null]],
      pve:hofMetricRawValue(item,'pve'),pvp:hofMetricRawValue(item,'pvp'),footer:action});
}

function hofEmpty(failed){
  if(failed)return '순위를 불러오지 못했습니다.';
  if(hofFilters.query||hofFilters.classes.size)return '조건에 맞는 캐릭터가 없어요 · <button type="button" class="v3-text" data-hof-reset>필터 초기화</button>';
  return '집계된 순위가 없습니다.';
}

function hofRankingTable({title,metric,items,limit,family,failed=false}){
  const top=metric==='pve'||metric==='pvp';
  const column=family==='power'?'합산 전투력':family==='alts'?'부캐 수':'전투력';
  const rows=items.slice(0,limit).map((item,index)=>hofMatches(item)?hofTableRow(item,metric,index,{family,top}):'').join('');
  return '<section class="hof-ranking-section" data-hof-panel="'+metric+'">'
    +'<header class="hof-panel-head"><h2 id="hof-title-'+metric+'">'+title+'</h2>'
    +(top?'<button type="button" class="v3-btn" data-hof-my-rank="'+metric+'" disabled title="로그인하면 내 순위로 바로 이동할 수 있어요">내 순위로</button>':'')+'</header>'
    +'<div class="hof-scroll-box"><div class="hof-scroll" data-k-scroll tabindex="0" aria-label="'+title+' 목록">'
    +'<table class="hof-ranking-table'+(top?' hof-top-table':'')+'" aria-labelledby="hof-title-'+metric+'">'
    +'<thead><tr><th scope="col" class="hof-rank">순위</th><th scope="col" class="hof-photo"><span class="hof-visually-hidden">사진</span></th><th scope="col" class="hof-character">캐릭터</th><th scope="col" class="hof-score">'+column+'</th><th scope="col" class="hof-arrow"><span class="hof-visually-hidden">펼치기</span></th></tr></thead>'
    +'<tbody>'+(rows||'<tr><td colspan="5" class="hof-table-empty">'+hofEmpty(failed)+'</td></tr>')+'</tbody></table></div></div>'
    +(family?'<div class="hof-table-actions"><button type="button" class="v3-btn" data-hof-family-ranking="'+family+'" aria-label="'+title+' 더보기">더보기</button></div>':'')
    +'</section>';
}

function hofWeeklyTable(){
  const rows=[['강화의 신','enhance'],['성장의 신','growth']].map(([title,metric])=>{
    const winner=hofWeeklyItems(metric).find(item=>hofCharName(item));
    return winner&&hofMatches(winner)?hofTableRow(winner,metric,0,{weeklyTitle:title})
      :'<tr><th scope="row" class="hof-rank">'+title+'</th><td colspan="4" class="hof-table-empty">'+(winner?hofEmpty(false):'집계 대기')+'</td></tr>';
  }).join('');
  return '<section class="hof-ranking-section"><h2 id="hof-title-weekly">이번 주 기록</h2>'
    +'<table class="hof-ranking-table hof-weekly-table" aria-labelledby="hof-title-weekly"><tbody>'+rows+'</tbody></table></section>';
}
function hofWeeklyItems(metric){
  const isEnhance=metric==='enhance';
  const items=isEnhance?hallData?.weeklyAwards?.bulkUp:hallData?.weeklyAwards?.growthKing;
  const winner=isEnhance?hallData?.summarySections?.enhanceGod:hallData?.summarySections?.growthGod;
  return items?.length?items:winner?[winner]:[];
}
function hofFormatKstDate(value){
  if(!value)return '';
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return '';
  return new Intl.DateTimeFormat('ko-KR',{
    timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',weekday:'long',
    hour:'numeric',minute:'2-digit',hour12:true
  }).format(date).replace(/\s+/g,' ').trim();
}
function hofCollectionPeriodBar(){
  const period=hallData?.rankingPeriod||hallData?.weeklyPeriod||{};
  const start=hofFormatKstDate(period.startAt||period.start_at);
  const end=hofFormatKstDate(period.endAt||period.end_at);
  const label=start&&end?start+' ~ '+end+' 직전':'서버 집계 기간 확인 중';
  const detail=start&&end?'이번 주 집계: '+label:'집계 기간은 Server Engine 응답이 준비되면 표시됩니다.';
  return '<div class="hof-v2-period" data-hof-period>'
    + '<div class="hof-v2-period-label"><span>집계 기준</span><strong>'+escapeHtml(label)+'</strong></div>'
    + '<button class="hof-v2-period-info" type="button" data-hof-period-toggle aria-label="주간 집계 기준 안내" aria-expanded="false" aria-controls="hofPeriodPopover">i</button>'
    + '<div class="hof-v2-period-popover" id="hofPeriodPopover" role="dialog" aria-label="주간 집계 기준" aria-hidden="true" hidden>'
    + '<strong>아이온 주간 집계</strong><p>'+escapeHtml(detail)+'</p><span>Asia/Seoul · 시작 시각 포함, 종료 시각 미포함</span>'
    + '</div></div>';
}
function hofMyRankingPanel(){
  const isLoggedIn=!!(window.KinojoAuth&&typeof window.KinojoAuth.getSession==='function'&&window.KinojoAuth.getSession());
  const personalState=typeof hallPersonalState!=='undefined'?hallPersonalState:{status:'idle',message:''};
  const personalStatus=personalState?.status||'idle';
  const isLoading=isLoggedIn&&(personalStatus==='idle'||personalStatus==='loading');
  const isFailure=isLoggedIn&&personalStatus==='error';
  const isEmpty=isLoggedIn&&personalStatus==='empty';
  const isStale=isLoggedIn&&personalStatus==='stale';
  const myName=hofSessionName();
  const metrics=['pve','pvp','enhance','growth','familyPve'];
  const foundByMetric={};
  metrics.forEach(metric=>{foundByMetric[metric]=isLoggedIn&&!isLoading&&!isFailure?hofFindMyMetric(metric):null;});
  const profileMetric=metrics.find(metric=>foundByMetric[metric]?.item);
  const item=profileMetric?foundByMetric[profileMetric].item:null;
  const displayName=hofCharName(item)||myName||'내 캐릭터';
  const primaryHtml=['pve','pvp'].map(metric=>{
    const found=foundByMetric[metric];
    const metricItem=found?.item||item||{};
    const power=metric==='pve'?hofFirstDefined(metricItem?.pvePower,metricItem?.pve_power,''):hofFirstDefined(metricItem?.pvpPower,metricItem?.pvp_power,'');
    const itemLevel=metric==='pve'?hofFirstDefined(metricItem?.pveItem,metricItem?.pve_item,''):hofFirstDefined(metricItem?.pvpItem,metricItem?.pvp_item,'');
    const powerText=power!==''?hofPowerShort(power):'-';
    const powerFull=power!==''?hofPowerFull(power):'-';
    const itemText=itemLevel!==''?Number(itemLevel).toLocaleString('ko-KR'):'-';
    return '<section class="hof-v2-my-primary is-'+metric+'" data-hof-metric="'+metric+'">'
      + '<div class="hof-v2-my-primary-head"><span class="hof-v2-my-mode-badge">'+metric.toUpperCase()+'</span><strong>'+(found?Number(found.rank).toLocaleString('ko-KR')+'위':'순위 없음')+'</strong></div>'
      + '<dl class="hof-v2-my-stats">'
      + '<div><dt><img src="'+HOF_POWER_ICON+'" alt="" aria-hidden="true">전투력</dt><dd title="정확한 전투력 '+escapeHtml(powerFull)+'">'+escapeHtml(powerText)+'</dd></div>'
      + '<div><dt><img src="'+HOF_OFFICIAL_METRIC_ICONS.enhance+'" alt="" aria-hidden="true">아이템레벨</dt><dd>'+escapeHtml(itemText)+'</dd></div>'
      + '</dl>'
      + '</section>';
  }).join('');
  const secondaryRows=[['강화의 신','enhance'],['성장의 신','growth']];
  const secondaryHtml=secondaryRows.map(([title,metric])=>{
    const found=foundByMetric[metric];
    return '<div class="hof-v2-my-row hof-v2-my-god-row '+hofBackgroundClass(metric)+(found?' is-found':'')+'" data-hof-metric="'+metric+'">'
      + '<span class="hof-v2-my-metric-icon">'+hofMetricIconHtml(metric)+'</span>'
      + '<div><strong>'+escapeHtml(title)+'</strong><span>'+(found?Number(found.rank).toLocaleString('ko-KR')+'위':'집계 없음')+'</span></div>'
      + '<b>'+escapeHtml(found?found.score:'-')+'</b>'
      + '</div>';
  }).join('');
  const family=foundByMetric.familyPve;
  const familyHtml='<section class="hof-v2-my-family" data-hof-metric="familyPve"><div><strong>본캐 + 부캐 PVE 합산</strong><b>'+(family?Number(family.rank).toLocaleString('ko-KR')+'위':'순위 없음')+'</b></div><strong title="'+escapeHtml(family?hofPowerFull(family.familyPower):'')+'">'+escapeHtml(family?hofPowerShort(family.familyPower):'-')+'</strong><small>'+(family?'본캐 1명 · 부캐 '+Number(family.altCount||0)+'명 · 조회 시점 기준':'확인된 PVE 전투력이 없습니다.')+'</small></section>';
  const stateHtml=!isLoggedIn?''
    :isLoading?'<div class="hof-v2-my-state is-loading" role="status">'+(window.KinojoMotion?.skeleton(2)||'')+'</div>'
    :isFailure?'<div class="hof-v2-my-state is-error" role="alert"><strong>내 랭킹을 불러오지 못했습니다.</strong><button type="button" onclick="reloadHallAfterAuthChange()">다시 조회</button></div>'
    :isEmpty?'<div class="hof-v2-my-state is-empty" role="status"><strong>집계된 내 순위가 없습니다.</strong><span>현재 스냅샷과 선택한 랭킹 범위를 확인해 주세요.</span></div>'
    :isStale?'<div class="hof-v2-my-state is-stale" role="status"><strong>저장된 내 랭킹</strong><span>'+escapeHtml(personalState.message||'최신 조회에 실패해 마지막 정상 집계를 표시합니다.')+'</span><button type="button" onclick="reloadHallAfterAuthChange()">다시 조회</button></div>'
    :'';
  return '<aside class="hof-v2-panel hof-v2-my-rank'+(isStale?' is-stale':'')+'">'
    + '<div class="hof-v2-my-head"><h2>내 랭킹</h2></div>'
    + (!isLoggedIn?'<div class="hof-v2-login-guide"><span>🔒</span><strong>로그인 후 나의 랭킹을 확인하세요.</strong><button id="hofMyRankingLoginBtn" type="button">로그인</button></div>':'')
    + stateHtml
    + (isLoggedIn&&!isLoading&&!isFailure&&!isEmpty?'<div class="hof-v2-my-profile">'+hofRankPortrait(item,0,'my')+'<strong>'+escapeHtml(displayName)+'</strong></div><div class="hof-v2-my-list">'+primaryHtml+secondaryHtml+familyHtml+'</div>':'')
    + '</aside>';
}
function setHallSlot(id,html){
  const el=document.getElementById(id);
  if(!el)return;
  el.classList.remove('is-ready','is-pending');
  el.classList.add('is-rendering');
  el.innerHTML=html;
  window.KinojoStagedLoading?.ready?.(el);
  hofMotion.animateRows(el);
  hofMotion.refresh();
  requestAnimationFrame(()=>{
    el.classList.remove('is-rendering');
    el.classList.add('is-ready');
  });
}

function bindHallAfterSlot(){
  bindHallDynamicEvents();
  bindCharacterButtons();

}

function hallSlotTasks(){
  const summary=hallData?.summarySections||{};
  const family=typeof getHallFamilyPreview==='function'?getHallFamilyPreview(!!includeAllLegions):{};
  return [
    {id:'hallSlotPve',group:'top',table:{title:'PvE TOP3',metric:'pve',items:summary.pveTop||summary.pveTop3||hallData?.pveTop||hallData?.pveTop3||[],limit:3}},
    {id:'hallSlotPvp',group:'top',table:{title:'PvP TOP3',metric:'pvp',items:summary.pvpTop||summary.pvpTop3||hallData?.pvpTop||hallData?.pvpTop3||[],limit:3}},
    {id:'hallSlotEnhance',group:'weekly',render:hofWeeklyTable},
    {id:'hallSlotMeter',group:'category',table:{title:'ALL FOR ONE',metric:'allForOne',family:'power',limit:5,items:family.power?.items||(summary.allForOne?[summary.allForOne]:[]),failed:family.power?.failed}},
    {id:'hallSlotRankingLink',group:'category',table:{title:'ONE FOR ALL',metric:'oneForAll',family:'alts',limit:5,items:family.alts?.items||(summary.oneForAll?[summary.oneForAll]:[]),failed:family.alts?.failed}},
    {id:'hallSlotMyRank',group:'personal',render:hofMyRankingPanel}
  ];
}

function hofV2Layout(pending=false,showSpinners=false){
  const tasks=hallSlotTasks();
  const slot=task=>'<div id="'+task.id+'"'+(pending?' class="hall-slot is-pending"':'')+'>'
    +(pending?(showSpinners?hofMotion.skeleton(task.table?.limit||2):''):task.table?hofRankingTable(task.table):task.render())
    +'</div>';
  const group=name=>tasks.filter(task=>task.group===name).map(slot).join('');
  return '<div class="hof-layout"><div class="hof-table-grid" aria-label="전투력 TOP3">'+group('top')+'</div>'
    +group('weekly')+'<div class="hof-table-grid" aria-label="가족 랭킹">'+group('category')+'</div>'+group('personal')+'</div>';
}

function hallShellExists(){
  return !!document.getElementById('hallSlotEnhance');
}

function renderHallShell(showSpinners){
  app.className='';
  app.setAttribute('aria-busy',String(!!showSpinners));
  app.innerHTML=hofV2Layout(true,showSpinners);
  hofMotion.refresh();
}

function renderHallSlots(){
  if(!hallData)return;
  for(const task of hallSlotTasks()){
    setHallSlot(task.id,task.table?hofRankingTable(task.table):task.render());
  }
  app.setAttribute('aria-busy','false');
  bindHallAfterSlot();
  if(typeof loadHallFamilyPreviews==='function')loadHallFamilyPreviews();
}
function renderReactionOnly(){
  if(!hallData)return;
  if(!hallShellExists())return render({initial:false});
  renderHallSlots();
}

function render(options={}){
  if(!hallData)return;
  const initial=options.initial===true || !hallShellExists();
  const showSpinners=options.showSpinners===true;
  renderChicks();
  if(initial){
    renderHallShell(showSpinners);
  }
  renderHallSlots();
}
