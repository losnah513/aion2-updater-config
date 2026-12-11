/* Render the ranking server's rows and the optional character detail. */
(function(){
  'use strict';
  const Ranking = window.KinojoRanking;
  const U = Ranking.utils;
  const esc = U.escapeHtml;

  function classIconHtml(item){
    const url = window.KinojoCharacterProfileImage?.classIconFor?.(item.className);
    const fallback = '<span aria-hidden="true">'+esc(item.className.slice(0,1))+'</span>';
    return '<span class="ranking-class-emblem" role="img" aria-label="'+esc(item.className)+'" title="'+esc(item.className)+'">'
      + fallback + (url ? '<img src="'+esc(url)+'" alt="" width="20" height="20" loading="lazy" onerror="this.hidden=true">' : '') + '</span>';
  }

  function rankChangeHtml(item){
    const amount = Math.abs(item.rankChange || 0);
    if(item.rankChangeStatus === 'NEW') return '<span aria-label="신규 진입">NEW</span>';
    if(item.rankChangeStatus === 'UP' && amount) return '<span aria-label="'+amount+'위 상승">▲ '+amount+'</span>';
    if(item.rankChangeStatus === 'DOWN' && amount) return '<span aria-label="'+amount+'위 하락">▼ '+amount+'</span>';
    return '–';
  }

  function delta(value){
    return value ? (value > 0 ? '+' : '') + value.toLocaleString('ko-KR') : '–';
  }

  function rowHtml(raw, mode, index, expandedKey){
    const item = U.normalizeRow(raw, mode);
    const pvp = mode === 'PVP';
    const power = U.num(pvp ? item.pvpPower : item.pvePower);
    const level = U.num(pvp ? item.pvpItem : item.pveItem);
    const state = item.isMain === true ? '본캐' : item.isMain === false ? '부캐' : '';
    const tag = item.rankingLegion+' · '+item.server;
    const changedLegion = item.actualLegion && item.actualLegion !== item.rankingLegion;
    const key = JSON.stringify([item.serverId,item.charKey || item.name]);
    const expanded = expandedKey === key;
    const detailsId = 'ranking-detail-'+mode+'-'+index;
    const review = item.review && item.review !== item.growthLabel ? item.review : '';
    const attributes = {
      'row-key':key,'char-name':item.name,'char-owner':item.owner,
      'char-class':item.className,'char-server':item.server,'server-id':item.serverId,
      'char-key':item.charKey,'profile-image':item.profile,'detail-url':item.detailUrl,
      'pve-power':item.pvePower || '','pvp-power':item.pvpPower || ''
    };
    const data = Object.entries(attributes).map(([name,value])=>' data-'+name+'="'+esc(value)+'"').join('');
    return '<tr class="ranking-row ranking-detail-card"'+data+'>'
      + '<th scope="row" class="ranking-rank-current">'+esc(item.rank || '–')+'</th>'
      + '<td class="ranking-wide ranking-delta">'+rankChangeHtml(item)+'</td>'
      + '<td><div class="ranking-identity">'+classIconHtml(item)
      + '<span class="ranking-role'+(item.isMain === true ? ' is-main' : '')+'">'+state+'</span>'
      + '<button type="button" class="ranking-name" data-ranking-expand aria-expanded="'+expanded+'" aria-controls="'+detailsId+'" title="'+esc(item.name)+'">'+esc(item.name)+'</button>'
      + '<span class="ranking-tags" title="'+esc(tag)+'">'+esc(tag)+'</span></div></td>'
      + '<td class="ranking-number ranking-power">'+esc(power)+'</td>'
      + '<td class="ranking-wide ranking-number ranking-delta">'+delta(item.powerDelta)+'</td>'
      + '<td class="ranking-wide ranking-number">'+esc(level)+'</td>'
      + '<td class="ranking-wide ranking-number ranking-delta">'+delta(item.itemLevelDelta)+'</td>'
      + '<td class="ranking-wide ranking-review"'+(review ? ' title="'+esc(review)+'"' : '')+'>'
      + (review ? esc(item.growthLabel)+' · '+esc(review) : '–')+'</td></tr>'
      + '<tr class="ranking-row-detail" id="'+detailsId+'"'+(expanded ? '' : ' hidden')+'><td colspan="8"><dl>'
      + '<div><dt>캐릭터</dt><dd>'+esc(item.name)+'</dd></div>'+
      '<div><dt>직업</dt><dd>'+esc(item.className)+'</dd></div>'
      + '<div><dt>레기온 · 서버</dt><dd>'+esc(tag)+(changedLegion ? ' · 현재 레기온 '+esc(item.actualLegion) : '')+'</dd></div>'
      + (item.isMain === false ? '<div><dt>본캐</dt><dd>'+esc(item.owner)+'</dd></div>' : '')
      + '<div><dt>순위 변동</dt><dd>'+rankChangeHtml(item)+'</dd></div>'
      + '<div><dt>전투력 증감</dt><dd>'+delta(item.powerDelta)+'</dd></div>'
      + '<div><dt>장비 Lv. · 증감</dt><dd>'+esc(level)+' · '+delta(item.itemLevelDelta)+'</dd></div>'
      + (review ? '<div class="ranking-review-full"><dt>오늘의 한줄</dt><dd>'+esc(review)+'</dd></div>' : '')
      + '</dl><button type="button" class="ranking-open-character" data-ranking-open-character aria-haspopup="dialog">캐릭터 상세</button>'
      + '</td></tr>';
  }

  Ranking.card = { rowHtml };
})();
