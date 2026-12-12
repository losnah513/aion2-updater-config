/* Render server rank numbers and details. */
(function(){
  'use strict';
  const Ranking=window.KinojoRanking;
  const U=Ranking.utils;
  const M=window.KinojoMotion;
  const esc=U.escapeHtml;
  function delta(value,compact){
    if(!value)return '–';
    const exact=(value>0?'+':'')+M.full(value);
    return '<span class="'+(value>0?'up':'down')+'" title="'+esc(exact)+'">'+(compact?M.power(value,true):exact)+'</span>';
  }
  function rowHtml(raw,mode,index,expandedKey){
    const item=U.normalizeRow(raw,mode);
    const pvp=mode==='PVP',value=pvp?item.pvpPower:item.pvePower;
    const level=pvp?item.pvpItem:item.pveItem;
    const role=item.isMain===true?'본캐':item.isMain===false?'부캐':'';
    const tag=item.rankingLegion+' · '+item.server;
    const key=JSON.stringify([item.serverId,item.charKey||item.name]);
    const open=expandedKey===key;
    const id='ranking-detail-'+mode+'-'+index;
    const review=item.review&&item.review!==item.growthLabel?item.growthLabel+' · '+item.review:'';
    const attrs={'row-key':key,'char-name':item.name,'char-owner':item.owner,'char-class':item.className,'char-server':item.server,
      'server-id':item.serverId,'char-key':item.charKey,'profile-image':item.profile,'detail-url':item.detailUrl,
      'pve-power':item.pvePower||'','pvp-power':item.pvpPower||''};
    const data=Object.entries(attrs).map(([name,val])=>' data-'+name+'="'+esc(val)+'"').join('');
    const change = item.rankChangeStatus === 'NEW' ? 'new'
      : !item.rankChange ? 'same' : item.rankChangeStatus === 'DOWN' ? 'down' : 'up';
    const movement = change === 'new' ? 'NEW' : change === 'same' ? '–'
      : (change === 'down' ? '▼ ' : '▲ ') + Math.abs(item.rankChange);
    return '<tr class="ranking-row ranking-detail-card v3-row" data-v3-row'+(open?' data-v3-open':'')+data+'>'
      +'<th scope="row" class="ranking-rank-current v3-rank"'+(item.rank>0&&item.rank<=3?' data-medal="'+item.rank+'"':'')+'>'+esc(item.rank||'–')+'</th>'
      +'<td class="ranking-wide ranking-delta" data-change="'+change+'">'+movement+'</td>'
      +'<td><div class="ranking-identity">'+M.classIcon(item.className)
      +(Ranking.data.state.includeSubs&&role?'<span class="ranking-role'+(item.isMain===true?' is-main':'')+'">'+role+'</span>':'')
      +'<button type="button" class="ranking-name" data-ranking-expand data-v3-expand aria-expanded="'+open+'" aria-controls="'+id+'" title="'+esc(item.name)+'">'+esc(item.name)+'</button>'
      +'<span class="ranking-tags" title="'+esc(tag)+'">'+esc(tag)+'</span></div></td>'
      +'<td class="ranking-number ranking-power" data-v3-power="'+value+'" title="'+M.full(value||null)+'">'+M.power(value||null)+'</td>'
      +'<td class="ranking-wide ranking-number ranking-delta">'+delta(item.powerDelta,true)+'</td>'
      +'<td class="ranking-chevron"><span class="v3-arrow" aria-hidden="true">›</span></td></tr>'
      +M.detail({id,columns:6,open,name:item.name,profile:item.profile,review,
        meta:[['클래스',item.className],['장비 Lv.',M.full(level||null)],['장비 증감',item.itemLevelDelta?M.full(item.itemLevelDelta):'–'],
          ['레기온 · 서버',item.actualLegion&&item.actualLegion!==item.rankingLegion?tag+' · 현재 '+item.actualLegion:tag],
          ['본캐',item.isMain===false?item.owner:null],['순위 변동',movement],['전투력 증감',item.powerDelta?M.full(item.powerDelta):'–']],
        pve:item.pvePower,pvp:item.pvpPower,footer:'<button type="button" class="v3-btn" data-ranking-open-character aria-haspopup="dialog">캐릭터 상세 ›</button>'});
  }
  Ranking.card={rowHtml};
})();
