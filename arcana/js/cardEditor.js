window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.cardEditor = {
  render() {
    ArcanaApp.cardEditor.renderOwnedCards();
    ArcanaApp.cardEditor.renderRecommendationArea();
  },

  renderOwnedCards() {
    ArcanaApp.ownedEditor.render();
  },

  renderRecommendationArea() {
    const area = document.getElementById('arcanaRecommendArea');
    const panel = document.querySelector('[data-panel-key="recommendArcanaCards"]');
    if (!area || !panel) return;

    const hasRecommendation = Boolean(ArcanaApp.state.recommendationGenerated);
    panel.classList.toggle('is-recommend-ready', hasRecommendation);
    panel.classList.toggle('is-recommend-locked', !hasRecommendation);

    if (!hasRecommendation) {
      area.replaceChildren();
      return;
    }

    area.innerHTML = '';
    const result = ArcanaApp.state.recommendationResult;
    if (result?.routes?.length) area.appendChild(ArcanaApp.cardEditor.createRoutes(result));
    area.appendChild(ArcanaApp.cardEditor.createRecommendationTabs());
    area.appendChild(ArcanaApp.cardEditor.createRecommendationContent());
  },



  createRoutes(result) {
    const group = document.createElement('div');
    group.className = 'arcana-routes';
    group.setAttribute('role','group');
    group.setAttribute('aria-label','변경 방법 선택');
    const selected = result.selectedRoute || 0;
    result.routes.forEach(({ meta }, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.route = index;
      button.setAttribute('aria-pressed',String(index === selected));
      const number = document.createElement('b');
      number.textContent = String(index+1);
      const label = document.createElement('span');
      label.textContent = meta.label;
      const count = document.createElement('small');
      count.textContent = meta.summary || '옵션 ' + meta.changes.total + '곳';
      button.append(number,label,count);
      button.addEventListener('click', () => {
        const state=ArcanaApp.state;
        if (state.recommendationResult !== result) return;
        const route=result.routes[index];
        result.selectedRoute=index;
        state.recommendationCards=result.cards=route.cards;
        state.recommendationMeta=result.meta=route.meta;
        ArcanaApp.tabs.setRecommendTab('advice');
        ArcanaApp.panelLock.showMessage('recommendArcanaCards', route.meta.summary);
        document.querySelector('#arcanaRecommendArea [data-route="'+index+'"]')?.focus({preventScroll:true});
      });
      group.append(button);
    });
    return group;
  },

  createRecommendationTabs() {
    const tabs = document.createElement('div');
    tabs.className = 'arcana-recommend-tabs';

    const items = [
      { key: 'cards', label: '추천 카드' },
      { key: 'analysis', label: '분석' },
      { key: 'advice', label: '추천 가이드' }
    ];

    items.forEach(item => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'arcana-tab-btn';
      button.textContent = item.label;

      if (ArcanaApp.state.recommendationTab === item.key) {
        button.classList.add('is-active');
      }

      button.addEventListener('click', () => {
        ArcanaApp.tabs.setRecommendTab(item.key);
      });

      tabs.appendChild(button);
    });

    return tabs;
  },

  // Keep the six skill cards together as worn. Never mix independent slot winners.
  rankedSet(key=ArcanaApp.state.currentClassKey){
    const sample=ArcanaApp.setSample, groups=sample?.classes?.[key];
    if(!groups?.length)return null;
    const best=(a,b)=>b.ranks.length-a.ranks.length || Math.min(...a.ranks)-Math.min(...b.ranks);
    const group=groups.map(g=>({...g,ranks:g.variants.flatMap(v=>v.ranks)})).sort(best)[0];
    const layouts=new Map();
    for(const variant of group.variants){
      const id=variant.sets.slice(0,6).join('|');
      if(!layouts.has(id))layouts.set(id,{ranks:[],variants:[]});
      const layout=layouts.get(id);
      layout.ranks.push(...variant.ranks);
      layout.variants.push(variant);
    }
    const layout=[...layouts.values()].sort(best)[0];
    const variant=layout.variants.sort(best)[0];
    const names=Object.fromEntries(sample.types.map((type,i)=>[type,variant.sets[i]+' '+type]));
    const job=ArcanaApp.classService.list.find(c=>c.key===key)?.name||'';
    const total=groups.reduce((n,g)=>n+g.count,0);
    const title=job+' 랭커 추천 · '+group.label;
    const source='아인포 전투력 상위 '+total+'명 중 '+group.count+'명 · '+sample.date;
    return {names,title,source,ranks:variant.ranks,extra:sample.types.slice(6)};
  },

  setNote(reference){
    const box=document.createElement('details');
    box.className='arcana-ranked-set';
    const summary=document.createElement('summary');
    summary.textContent=reference.title;
    const source=document.createElement('span');
    source.textContent=reference.source;
    summary.append(source);
    const info=document.createElement('p');
    info.textContent=reference.ranks.map(rank=>rank+'위').join('·')+'의 10부위 배치예요. 아래 4종은 세트 구성에만 포함돼요. 스킬은 선택한 목표에 맞춰 계산해요.';
    const grid=document.createElement('div');
    for(const type of reference.extra){
      const item=document.createElement('span');
      ArcanaApp.ownedEditor.showItem(item,type,reference.names[type]);
      grid.append(item);
    }
    box.append(summary,info,grid);
    return box;
  },

  recommendedItem(part,reference){
    const current=ArcanaApp.state.importedCharacter?.equipped?.cardNames?.[part];
    const name=reference?.names[part]||current||part;
    const changed=!!(current && current!==part && current!==name);
    return {name,changed,status:value=>changed && value==='유지'?'동일 옵션':value};
  },

  showRecommendedItem(node,part,reference){
    const item=this.recommendedItem(part,reference);
    ArcanaApp.ownedEditor.showItem(node,part,item.name);
    if(item.changed){
      const tag=document.createElement('small');
      tag.className='arcana-set-change';
      tag.textContent='세트 변경';
      node.append(tag);
    }
    return item;
  },

  createRecommendationContent() {
    const content = document.createElement('div');
    content.className = 'arcana-recommend-content';

    if (ArcanaApp.state.recommendationTab === 'analysis') {
      content.classList.add('arcana-results-view');
      content.appendChild(ArcanaApp.cardEditor.createAnalysisTable());
      return content;
    }

    if (ArcanaApp.state.recommendationTab === 'advice') {
      content.appendChild(ArcanaApp.cardEditor.createAdviceList());
      return content;
    }

    const reference=this.rankedSet();
    if(reference)content.append(this.setNote(reference));
    const grid = document.createElement('div');
    grid.className = 'arcana-card-grid arcana-recommend-card-grid';
    ArcanaApp.state.arcanaTypes.forEach(arcanaName => {
      grid.appendChild(ArcanaApp.cardEditor.createRecommendationCard(arcanaName,reference));
    });
    content.appendChild(grid);
    return content;
  },

  createAnalysisTable() {
    const meta = ArcanaApp.state.recommendationMeta;
    const rows = meta?.rows || [];
    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'arcana-empty-line';
      empty.textContent = '목표 스킬을 선택하면 키노조 AI가 계산 근거를 차근차근 보여드릴게요.';
      return empty;
    }

    const table = document.createElement('table');
    table.className = 'arcana-skill-results';
    table.setAttribute('aria-label', '스킬별 목표와 예상 레벨');
    const joint = meta.gearPlan;
    const headings = joint
      ? ['스킬명', '목표', '기준', '장비', '카드', '최종', '결과']
      : ['스킬명', '목표', '장비', '보유', '추천', '최종', '결과'];
    const header = table.createTHead().insertRow();
    for (const label of headings) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      header.append(cell);
    }
    for (const level of [36, 32, 20, 16]) {
      const group = rows.filter(r => Number(r.targetLevel || 20) === level);
      if (!group.length) continue;
      const body = table.createTBody();
      const title = document.createElement('th');
      title.scope = 'rowgroup';
      title.colSpan = headings.length;
      title.textContent = level + '레벨 목표';
      const count = document.createElement('span');
      count.textContent = group.filter(r => r.achieved).length + '/' + group.length + ' 달성';
      title.append(count);
      body.insertRow().append(title);

      for (const row of group) {
        const tr = body.insertRow();
        tr.className = row.achieved ? 'is-achieved' : 'is-short';
        const skill = document.createElement('th');
        skill.scope = 'row';
        skill.textContent = row.skill;
        if (row.autoTarget) {
          const marker = document.createElement('small');
          marker.textContent = '자동';
          skill.append(marker);
        }
        tr.append(skill);
        const breakdown = joint
          ? [row.current + row.bonus, row.equipment, row.cardTotal]
          : [row.equipment, row.owned, row.recommended];
        for (const value of [level, ...breakdown, row.finalLevel]) {
          tr.insertCell().textContent = value;
        }
        tr.insertCell().textContent = row.achieved ? '달성'
          : row.over > 0 ? row.over + ' 초과' : row.shortage + ' 부족';
      }
    }
    return table;
  },

  guideChanges(meta,reference) {
    const rows=meta?.cardRows||[];
    return [...new Set(rows.map(r=>r.part))].flatMap(part=>{
      const group=rows.filter(r=>r.part===part);
      const changed=group.flatMap((r,i)=>r.status==='변경'&&r.from!==r.to
        ? [{...r,from:(i+1)+'번 · '+r.from}] : []);
      if(changed.length)return changed;
      const item=this.recommendedItem(part,reference);
      if(item.changed && !group.some(r=>r.status==='확인 필요')){
        return [{part,from:ArcanaApp.state.importedCharacter.equipped.cardNames[part],to:'세트만 변경',status:'변경'}];
      }
      return [];
    });
  },

  createAdviceList() {
    const wrapper = document.createElement('div');
    wrapper.className = 'arcana-advice-list arcana-guide-list';

    const tools = document.createElement('div');
    tools.className = 'arcana-guide-tools';

    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'arcana-btn arcana-btn-ghost arcana-guide-tool-btn';
    copyButton.textContent = '가이드 복사';
    copyButton.addEventListener('click', () => ArcanaApp.cardEditor.copyGuideText());

    const imageButton = document.createElement('button');
    imageButton.type = 'button';
    imageButton.className = 'arcana-btn arcana-btn-ghost arcana-guide-tool-btn';
    imageButton.textContent = '이미지 저장';
    imageButton.addEventListener('click', () => ArcanaApp.cardEditor.saveGuideImage());

    tools.appendChild(copyButton);
    tools.appendChild(imageButton);
    wrapper.appendChild(tools);

    const body = document.createElement('div');
    body.className = 'arcana-guide-body';

    const advice = (ArcanaApp.state.recommendationMeta && ArcanaApp.state.recommendationMeta.advice) || [];
    const meta = ArcanaApp.state.recommendationMeta;
    if(meta?.ranking){
      const summary=document.createElement('div');
      summary.className='arcana-priority';
      const caption=document.createElement('strong');
      caption.textContent=meta.ranking[0];
      summary.append(caption);
      for(const row of meta.rows){
        const line=document.createElement('div');
        const name=document.createElement('b'), level=document.createElement('span'), state=document.createElement('strong');
        name.textContent=row.priority+'. '+row.skill;
        level.textContent='예상 '+row.finalLevel+' / 목표 '+row.targetLevel;
        state.textContent=row.achieved?'달성':row.shortage+' 부족';
        line.append(name,level,state);
        if(!row.achieved){
          line.className='is-short';
          const why=document.createElement('small'), how=document.createElement('small');
          why.textContent=row.reason;
          how.textContent=row.tip;
          line.append(why,how);
        }
        summary.append(line);
      }
      body.append(summary);
    }
    if (meta?.edits?.length || meta?.cardRows?.length) {
      const reference=meta.cardRows?.length ? this.rankedSet() : null;
      if(reference)body.append(this.setNote(reference));
      const table=document.createElement('table');
      table.className='arcana-route-details';
      table.setAttribute('aria-label',meta.label+' 옵션 변경 내역');
      const head=table.createTHead().insertRow();
      for (const name of [reference?'추천 부위':'부위','현재 옵션','추천 옵션']) {
        const th=document.createElement('th');
        th.textContent=name;
        head.append(th);
      }
      const rows=table.createTBody();
      const cards=this.guideChanges(meta,reference);
      const others=meta.edits.filter(e=>!meta.cardRows?.some(r=>r.part===e.part));
      const insert=edit=>{
        const row=rows.insertRow();
        for(const value of [edit.part,edit.from,edit.to])row.insertCell().textContent=value;
      };
      others.filter(e=>!e.part.startsWith('반지 ')).forEach(insert);
      cards.forEach(({part,from,to,status},i)=>{
        status=this.recommendedItem(part,reference).status(status);
        const row=rows.insertRow();
        row.dataset.status=status;
        if(cards[i-1]?.part!==part){
          row.className='arcana-part-start';
          const cell=row.insertCell();
          cell.rowSpan=cards.filter(r=>r.part===part).length;
          const item=document.createElement('span');
          cell.append(item);
          this.showRecommendedItem(item,part,reference);
        }
        row.insertCell().textContent=from;
        const cell=row.insertCell();
        if(to!=='—')cell.append(to+' ');
        if(status!=='변경'){
          const tag=document.createElement('small');
          tag.textContent=status;
          cell.append(tag);
        }
      });
      others.filter(e=>e.part.startsWith('반지 ')).forEach(insert);
      if(rows.rows.length)body.append(table);
    }
    if (advice.length === 0) {
      body.innerHTML = '<div class="arcana-empty-line">추천 결과가 나오면 제작 부담을 줄이는 가이드를 함께 남겨드릴게요.</div>';
    } else {
      const listed = new Set((meta?.edits || []).map(edit=>edit.part+' · '+edit.from+' → '+edit.to));
      for(const r of meta?.rows||[])if(r.reason)listed.add(r.skill+' '+r.shortage+' 부족 · '+r.reason+' / '+r.tip);
      advice.filter(text=>!listed.has(text)).forEach(text => {
        const item = document.createElement('div');
        item.className = 'arcana-advice-item arcana-guide-item';
        item.textContent = text;
        body.appendChild(item);
      });
    }

    wrapper.appendChild(body);
    return wrapper;
  },

  getGuideText() {
    const advice = (ArcanaApp.state.recommendationMeta && ArcanaApp.state.recommendationMeta.advice) || [];
    const rows = (ArcanaApp.state.recommendationMeta && ArcanaApp.state.recommendationMeta.rows) || [];
    const lines = ['아르카나 추천 가이드'];
    const current=ArcanaApp.state.recommendationMeta;
    if(current?.label)lines.push(current.label);

    if(current?.ranking)lines.push(...current.ranking);
    else [36, 32, 20, 16].forEach(level => {
      const levelRows = rows.filter(row => Number(row.targetLevel || 20) === level);
      if (levelRows.length === 0) return;
      lines.push('', `${level}레벨 목표`);
      levelRows.forEach(row => {
        lines.push(`- ${row.skill}${row.autoTarget ? ' (자동 16)' : ''}: ${row.achieved ? '달성' : (row.over > 0 ? `${row.over} 초과` : `${row.shortage} 부족`)} / 최종 ${row.finalLevel}`);
      });
    });

    if(current?.cardRows?.length){
      const reference=this.rankedSet();
      if(reference)lines.push('',reference.title,reference.source,
        reference.ranks.map(n=>n+'위').join('·')+' 배치 · '+reference.extra.map(t=>reference.names[t]).join(' / '));
      const changed=this.guideChanges(current,reference);
      if(changed.length)lines.push('', '변경할 카드 · 현재 → 추천');
      for(const r of changed){
        const item=this.recommendedItem(r.part,reference);
        lines.push(item.name+(item.changed?' (세트 변경)':'')+' · '+r.from+' → '+(r.to==='—'?'':r.to+' ')+item.status(r.status));
      }
    }
    if (advice.length > 0) {
      lines.push('', '추천 가이드');
      advice.filter(text=>!current?.cardRows?.some(r=>text.startsWith(r.part+' · ') && text.includes(' → ')))
        .forEach(text => lines.push(`- ${text}`));
    }

    lines.push('', '아르카나 스킬 시뮬레이터 · 키노조 AI');
    return lines.join('\n');
  },

  async copyGuideText() {
    const text = ArcanaApp.cardEditor.getGuideText();
    try {
      await navigator.clipboard.writeText(text);
      ArcanaApp.panelLock.showMessage('recommendArcanaCards', '추천 가이드를 클립보드에 복사했어요.');
    } catch (error) {
      ArcanaApp.panelLock.showMessage('recommendArcanaCards', '복사 권한이 없어 가이드를 선택해서 복사해주세요.');
    }
  },

  saveGuideImage() {
    const text = ArcanaApp.cardEditor.getGuideText();
    const lines = text.split('\n');
    const width = 900;
    const lineHeight = 30;
    const padding = 42;
    const height = Math.max(360, padding * 2 + lines.length * lineHeight + 34);
    const escapeXml = value => String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const textNodes = lines.map((line, index) => {
      const y = padding + 32 + index * lineHeight;
      const isTitle = index === 0 || line.endsWith('목표') || line === '추천 가이드';
      const fill = index === 0 ? '#0f172a' : (line.includes('부족') || line.includes('초과') ? '#b45353' : '#334155');
      const size = index === 0 ? 28 : (isTitle ? 20 : 16);
      const weight = index === 0 || isTitle ? 800 : 500;
      return `<text x="${padding}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}">${escapeXml(line)}</text>`;
    }).join('');

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        <rect width="100%" height="100%" rx="24" fill="#ffffff"/>
        <rect x="18" y="18" width="${width - 36}" height="${height - 36}" rx="20" fill="#f8fafc" stroke="#dbe4f0"/>
        ${textNodes}
        <text x="${width - padding}" y="${height - 34}" text-anchor="end" font-size="15" font-weight="800" fill="#94a3b8">아르카나 스킬 시뮬레이터 · 키노조 AI</text>
      </svg>`;

    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'arcana_kinojo_ai_guide.svg';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },


  createRecommendationCard(arcanaName,reference) {
    const card = document.createElement('article');
    card.className = 'arcana-card-box arcana-recommend-card';

    const title = document.createElement('h4');
    const item=this.showRecommendedItem(title,arcanaName,reference);
    card.appendChild(title);

    const rows=ArcanaApp.state.recommendationMeta?.cardRows?.filter(r=>r.part===arcanaName);
    const slots = rows?.length ? rows : ArcanaApp.state.recommendationCards[arcanaName] || [];

    for (let index = 0; index < 4; index++) {
      const slot = slots[index] || { skill: '', level: 0 };
      const slotEl = document.createElement('div');
      slotEl.className = 'arcana-slot';
      slotEl.classList.toggle('is-important-slot', Number(slot.level || 0) >= 4);

      const isFreeSlot = slot.status==='자유 선택' || Boolean(slot.isFreeSlot) || String(slot.skill || '').trim() === '스킬 여유';
      slotEl.classList.toggle('is-free-slot', isFreeSlot);

      const label = ArcanaApp.skillSelector.createLabel(isFreeSlot ? '자유 선택' : (slot.skill || slot.status || '추천 없음'));
      const level = document.createElement('span');
      level.className = 'arcana-recommend-level';
      level.textContent = slot.level ? '+' + slot.level : '';
      slotEl.append(label, level);
      if(slot.skill && ['유지','확인 필요'].includes(slot.status)){
        const tag=document.createElement('small');
        tag.textContent=item.status(slot.status);
        slotEl.append(tag);
      }
      card.appendChild(slotEl);
    }

    return card;
  },

  collect() {
    return ArcanaApp.ownedEditor.collect();
  }
};
