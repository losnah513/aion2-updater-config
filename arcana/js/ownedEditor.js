window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.ownedEditor = {
  draft: {},
  editing: null,

  render(reset = false) {
    const editor = ArcanaApp.ownedEditor;
    const state = ArcanaApp.state;
    const root = document.getElementById('arcanaOwnedCardGrid');
    if (reset || editor.classKey !== state.currentClassKey) {
      editor.outgoingPage?.remove();
      editor.classKey = state.currentClassKey;
      editor.currentCard = state.arcanaTypes[0];
      editor.draft = Object.fromEntries(state.arcanaTypes.map(name => {
        const pool = state.skillsByArcana[name] || [];
        const previous = state.ownedCards[name] || [];
        return [name, Array.from({ length: 4 }, (_, index) => {
          const slot = previous[index];
          return slot && pool.includes(slot.skill) ? { ...slot } : { skill: '', level: 0 };
        })];
      }));
      editor.close();
    }
    if (!root.childElementCount) {
      root.innerHTML = `
        <div class="arcana-owned-layout">
          <div class="arcana-owned-tabs" role="group" aria-label="아르카나 종류"></div>
          <div class="arcana-owned-pages">
            <div class="arcana-owned-page">
              <h3 class="arcana-owned-page-name"></h3>
              <div class="arcana-owned-slots" role="group" aria-label="보유 카드 슬롯"></div>
              <p class="arcana-card-warning" role="status" hidden></p>
            </div>
          </div>
        </div>
      `;
      const tabs = root.querySelector('.arcana-owned-tabs');
      for (const name of state.arcanaTypes) {
        const label = document.createElement('span');
        label.className = 'arcana-segment-label';
        label.textContent = name;
        const button = editor.button(label, () => editor.switchCard(name));
        button.dataset.arcanaType = name;
        tabs.append(button);
      }
      const slots = root.querySelector('.arcana-owned-slots');
      for (let index = 0; index < 4; index += 1) {
        const button = editor.button('', () => editor.open(index, button));
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-controls', 'arcanaSlotDialog');
        button.dataset.editorInput = '';
        slots.append(button);
      }
    }

    editor.showSets();
    const name = editor.currentCard;
    const slots = editor.draft[name];
    const locked = Boolean(root.closest('.is-saved, .is-saving'));
    const validation = state.recommendationValidation || {};
    const badCard = (validation.invalidCards || []).find(item => item.arcanaName === name);
    const invalidSlots = (validation.invalidSlots || []).filter(item => item.arcanaName === name);
    for (const tab of root.querySelectorAll('[data-arcana-type]')) {
      const type=tab.dataset.arcanaType;
      editor.showItem(tab.querySelector('.arcana-segment-label'),type);
      tab.setAttribute('aria-pressed', type === name);
      tab.classList.toggle('has-error', [...(validation.invalidCards || []), ...(validation.invalidSlots || [])]
        .some(item => item.arcanaName === tab.dataset.arcanaType));
    }
    const page = root.querySelector('.arcana-owned-page:not(.is-outgoing)');
    page.querySelector('h3').textContent = name;
    document.getElementById('arcanaOwnedGrowth').textContent = `성장 포인트 ${editor.growth(slots)} / ${state.maxCardLevel}`;
    const warning = page.querySelector('.arcana-card-warning');
    warning.hidden = !badCard && !invalidSlots.length;
    warning.textContent = badCard?.reason || invalidSlots[0]?.reason || '';
    page.querySelectorAll('.arcana-owned-slots button').forEach((button, index) => {
      const slot = slots[index];
      const number = document.createElement('span');
      number.className = 'arcana-owned-slot-number';
      number.textContent = index + 1;
      const text = document.createElement('span');
      if (slot.skill) {
        const label = document.createElement('span');
        label.className = 'arcana-skill-label';
        label.textContent = slot.skill;
        const level = document.createElement('span');
        level.className = 'arcana-active-level';
        level.textContent = `[LV. ${slot.level}]`;
        text.className = 'arcana-active-text';
        text.append(ArcanaApp.skillSelector.createIcon(slot.skill), label, level);
      } else {
        const hint = document.createElement('small');
        hint.textContent = '눌러서 스킬 추가';
        text.className = 'arcana-owned-slot-empty';
        text.append('빈 슬롯', hint);
      }
      button.replaceChildren(number, text);
      button.setAttribute('aria-label', slot.skill
        ? `${index + 1}번 슬롯, ${slot.skill}, ${slot.level}레벨`
        : `${index + 1}번 빈 슬롯, 눌러서 스킬 추가`);
      button.setAttribute('aria-expanded', editor.editing?.index === index);
      button.classList.toggle('has-error', invalidSlots.some(item => item.slotIndex === index));
      button.disabled = locked;
    });
  },

  showItem(node,type,fullName=ArcanaApp.state.importedCharacter?.equipped?.cardNames?.[type] || type){
    const sample=ArcanaApp.setSample;
    if(node.dataset.item===fullName)return;
    node.dataset.item=fullName;
    node.replaceChildren();
    // Only use a representative graphic for an unassigned type.
    const file=sample?.icons[fullName] || (fullName===type && sample?.icons['징벌의 '+type]);
    if(file){
      const icon=document.createElement('img');
      icon.alt='';
      icon.width=icon.height=24;
      icon.loading='lazy';
      icon.referrerPolicy='no-referrer';
      icon.src='https://assets.playnccdn.com/static-aion2-gamedata/resources/'+file;
      icon.onerror=()=>icon.remove();
      if(fullName===type)icon.title='종류별 대표 아이콘 · 세트 미지정';
      node.append(icon);
    }
    const label=document.createElement('span');
    label.textContent=fullName;
    node.append(label);
  },

  showSets(){
    const root=document.getElementById('arcanaSetReference');
    const sample=ArcanaApp.setSample, key=ArcanaApp.state.currentClassKey;
    if(!root || root.dataset.job===key)return;
    root.replaceChildren();
    root.dataset.job=key;
    const groups=sample?.classes[key];
    if(!groups?.length)return;
    const total=groups.reduce((n,g)=>n+g.count,0);
    const make=(parent,tag,text)=>{
      const node=document.createElement(tag);
      node.textContent=text;
      parent.append(node);
      return node;
    };
    const job=ArcanaApp.classService.list.find(c=>c.key===key)?.name||'';
    make(root,'h3',job+' 상위 랭커 세트');
    const source=make(root,'a','아인포 상위 '+total+'명 · '+sample.date.slice(5).replace('-','.')+' ↗');
    source.href='https://www.aion2info.com/ranking?class='+encodeURIComponent(job);
    source.target='_blank';
    source.rel='noopener noreferrer';

    for(const group of groups){
      const details=make(root,'details','');
      const summary=make(details,'summary','');
      const items=make(summary,'span','');
      items.className='set-combination';
      const sets=group.variants[0].sets;
      for(const piece of group.label.split(' · ')){
        const index=sets.indexOf(piece.split(' ')[0]+'의');
        const part=make(items,'span',piece);
        if(index<0)continue;
        this.showItem(part,sample.types[index],sets[index]+' '+sample.types[index]);
        part.lastElementChild.textContent=piece;
      }
      const rate=Math.round(group.count*100/total);
      summary.style.setProperty('--share',rate+'%');
      make(summary,'strong',rate+'%');
      make(summary,'small',group.count+'명');
      details.addEventListener('toggle',()=>{
        if(!details.open || details.childElementCount>1)return;
        for(const {sets,ranks} of group.variants){
          make(details,'h4',ranks.map(n=>n+'위').join(' · '));
          const grid=make(details,'div','');
          sample.types.forEach((type,i)=>this.showItem(make(grid,'span',''),type,sets[i]+' '+type));
        }
      });
    }
    make(root,'p','공식 장비 10부위 기준 · 스킬 계산에는 위 6종만 사용해요.');
  },

  switchCard(name) {
    const editor = ArcanaApp.ownedEditor;
    if (name === editor.currentCard) return;
    editor.close();
    const page = document.querySelector('.arcana-owned-page:not(.is-outgoing)');
    const order = ArcanaApp.state.arcanaTypes;
    const direction = order.indexOf(name) > order.indexOf(editor.currentCard) ? 1 : -1;
    editor.outgoingPage?.remove();
    page.getAnimations().forEach(animation => animation.cancel());
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const outgoing = animate ? page.cloneNode(true) : null;
    editor.currentCard = name;
    editor.render();
    if (!outgoing) return;
    outgoing.classList.add('is-outgoing');
    outgoing.inert = true;
    outgoing.setAttribute('aria-hidden', 'true');
    page.before(outgoing);
    editor.outgoingPage = outgoing;
    const timing = { duration: 240, easing: 'cubic-bezier(.2,.7,.3,1)' };
    outgoing.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-direction * 100}%)` }], timing)
      .addEventListener('finish', () => outgoing.remove(), { once: true });
    page.animate([{ transform: `translateX(${direction * 100}%)` }, { transform: 'translateX(0)' }], timing);
  },

  growth(slots) {
    return slots.reduce((sum, slot) => sum + (slot.skill ? Math.max(0, slot.level - 1) : 0), 0);
  },

  button(label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'arcana-choice';
    button.append(label);
    button.addEventListener('click', action);
    return button;
  },

  ensureDialog() {
    const editor = ArcanaApp.ownedEditor;
    if (editor.dialog) return editor.dialog;
    const dialog = document.createElement('div');
    dialog.id = 'arcanaSlotDialog';
    dialog.className = 'arcana-slot-dialog';
    dialog.hidden = true;
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-labelledby', 'arcanaSlotDialogTitle');
    dialog.innerHTML = `
      <header><strong id="arcanaSlotDialogTitle"></strong>
        <button class="arcana-choice" type="button" data-close-slot aria-label="스킬 선택창 닫기">×</button>
      </header>
      <div class="arcana-slot-dialog-types" role="group" aria-label="스킬 분류"></div>
      <div class="arcana-slot-viewport"><div class="arcana-slot-scroll" role="group" aria-label="선택할 스킬"></div></div>
      <div class="arcana-slot-actions"></div>
    `;
    document.body.append(dialog);
    const scroll = dialog.querySelector('.arcana-slot-scroll');
    const hint = () => scroll.parentElement.toggleAttribute('data-more-below',
      scroll.clientHeight > 0 && scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 1);
    scroll.addEventListener('scroll', hint, { passive: true });
    const observer = new ResizeObserver(hint);
    observer.observe(scroll);
    dialog.querySelector('[data-close-slot]').addEventListener('click', () => editor.close(true));
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        editor.close(true);
      }
    });
    document.addEventListener('pointerdown', event => {
      if (editor.editing && !event.target.closest('#arcanaSlotDialog, .arcana-owned-slots button')) editor.close();
    });
    window.addEventListener('resize', () => editor.position());
    window.addEventListener('scroll', () => editor.position(), { passive: true });
    editor.updateHint = hint;
    editor.dialog = dialog;
    return dialog;
  },

  open(index, anchor) {
    const editor = ArcanaApp.ownedEditor;
    const state = ArcanaApp.state;
    const slot = editor.draft[editor.currentCard][index];
    const pool = state.skillsByArcana[editor.currentCard] || [];
    const kind = slot.skill ? (state.activeSkills.includes(slot.skill) ? 'active' : 'passive')
      : (pool.some(skill => state.activeSkills.includes(skill)) ? 'active' : 'passive');
    editor.close();
    editor.editing = { anchor, index, skill: slot.skill, kind };
    const dialog = editor.ensureDialog();
    dialog.hidden = false;
    anchor.setAttribute('aria-expanded', 'true');
    editor.renderDialog();
    editor.position(true);
    dialog.querySelector('[data-close-slot]').focus({ preventScroll: true });
  },

  close(restoreFocus = false) {
    const editor = ArcanaApp.ownedEditor;
    const anchor = editor.editing?.anchor;
    if (!anchor) return;
    editor.editing = null;
    editor.dialog.hidden = true;
    document.querySelector('.arcana-page').style.removeProperty('--arcana-slot-scroll-room');
    anchor.setAttribute('aria-expanded', 'false');
    if (restoreFocus) anchor.focus({ preventScroll: true });
  },

  position(animate = false) {
    const editor = ArcanaApp.ownedEditor;
    if (!editor.editing) return;
    const { anchor } = editor.editing;
    const dialog = editor.dialog;
    let rect = anchor.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const screenHeight = document.documentElement.clientHeight;
    const footer = document.querySelector('.kinojo-home-bgm')?.getBoundingClientRect();
    const height = footer?.height ? Math.min(screenHeight, footer.top) : screenHeight;
    if (!rect.width || rect.bottom < 0 || rect.top > height) {
      editor.close();
      return;
    }
    const gap = 8;
    if (ArcanaApp.tabs.media?.matches) {
      const popupWidth = Math.min(340, width - 2 * gap);
      const top = document.querySelector('.arcana-workspace-header').getBoundingClientRect().bottom;
      const available = height - top - gap*2;
      const popupHeight = Math.min(350, Math.max(200, available));
      Object.assign(dialog.style, {
        width: popupWidth+'px', height: popupHeight+'px',
        left: (width-popupWidth)/2+'px', top: Math.max(gap, Math.min(rect.bottom+gap, height-popupHeight-gap))+'px'
      });
      editor.updateHint();
      return;
    }
    if (animate && height - rect.bottom - gap * 2 < 190) {
      const toolbar = document.querySelector('.arcana-workspace-header').getBoundingClientRect();
      const move = Math.ceil(Math.min(220 - (height - rect.bottom - gap * 2), rect.top - toolbar.bottom - gap));
      if (move > 0) {
        const page = document.querySelector('.arcana-page');
        const scroll = document.scrollingElement;
        const room = scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop;
        if (room < move) page.style.setProperty('--arcana-slot-scroll-room', `${Math.ceil(move - room)}px`);
        window.scrollBy({ top: move, behavior: 'instant' });
        rect = anchor.getBoundingClientRect();
      }
    }
    const popupWidth = Math.min(320, width - gap * 2);
    const top = rect.bottom + gap;
    const popupHeight = Math.min(310, height - top - gap);
    if (popupHeight < 100) {
      editor.close();
      return;
    }
    Object.assign(dialog.style, {
      width: `${popupWidth}px`,
      height: `${popupHeight}px`,
      left: `${Math.max(gap, Math.min(rect.left, width - popupWidth - gap))}px`,
      top: `${top}px`
    });
    editor.updateHint();
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dialog.getAnimations().forEach(animation => animation.cancel());
      dialog.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }],
        { duration: 200, easing: 'ease-out' });
    }
  },

  renderDialog() {
    const editor = ArcanaApp.ownedEditor;
    const state = ArcanaApp.state;
    const draft = editor.editing;
    const dialog = editor.dialog;
    const slots = editor.draft[editor.currentCard];
    const pool = state.skillsByArcana[editor.currentCard] || [];
    const active = new Set(state.activeSkills);
    const options = { active: pool.filter(skill => active.has(skill)), passive: pool.filter(skill => !active.has(skill)) };
    dialog.querySelector('strong').textContent = `${draft.index + 1}번 슬롯`;
    const types = dialog.querySelector('.arcana-slot-dialog-types');
    const scroll = dialog.querySelector('.arcana-slot-scroll');
    const actions = dialog.querySelector('.arcana-slot-actions');
    types.hidden = !options.active.length || !options.passive.length;
    for (const group of [types, scroll, actions]) group.replaceChildren();

    for (const [kind, label] of [['active', '액티브'], ['passive', '패시브']]) {
      const button = editor.button(label, () => {
        draft.kind = kind;
        draft.skill = '';
        editor.renderDialog();
        types.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      });
      button.setAttribute('aria-pressed', draft.kind === kind);
      types.append(button);
    }
    const used = new Set(slots.filter((_, index) => index !== draft.index).map(slot => slot.skill));
    scroll.scrollTop = 0;
    for (const name of options[draft.kind]) {
      const row = document.createElement('div');
      row.className = 'arcana-slot-skill-row';
      const button = editor.button(ArcanaApp.skillSelector.createLabel(name), () => editor.showLevels(name, row, true));
      button.prepend(ArcanaApp.skillSelector.createIcon(name));
      button.disabled = used.has(name);
      button.setAttribute('aria-pressed', 'false');
      row.append(button);
      scroll.append(row);
      if (draft.skill === name) editor.showLevels(name, row, false);
    }
    if (slots[draft.index].skill) actions.append(editor.button('슬롯 비우기', () => editor.apply({ skill: '', level: 0 })));
    actions.hidden = !actions.childElementCount;
    editor.updateHint();
  },

  showLevels(name, row, animate) {
    const editor = ArcanaApp.ownedEditor;
    const draft = editor.editing;
    const slots = editor.draft[editor.currentCard];
    const previous = editor.dialog.querySelector('.arcana-slot-levels');
    if (previous?.parentElement === row) return;
    if (previous) {
      previous.parentElement.firstElementChild.setAttribute('aria-pressed', 'false');
      previous.remove();
    }
    draft.skill = name;
    row.firstElementChild.setAttribute('aria-pressed', 'true');
    const levels = document.createElement('div');
    levels.className = 'arcana-slot-levels';
    levels.setAttribute('role', 'group');
    levels.setAttribute('aria-label', `${name}의 스킬 옵션 레벨`);
    for (let level = 1; level <= ArcanaApp.state.maxSlotLevel; level += 1) {
      const next = { skill: name, level };
      const test = slots.map((slot, index) => index === draft.index ? next : slot);
      const button = editor.button(`+${level}`, () => editor.apply(next));
      button.setAttribute('aria-label', `+${level}레벨`);
      button.disabled = !ArcanaApp.simulator.validateCardSlots(test, editor.currentCard).ok;
      button.setAttribute('aria-pressed', slots[draft.index].skill === name && slots[draft.index].level === level);
      levels.append(button);
    }
    row.append(levels);
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      levels.animate([{ transform: 'translateX(-10px)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }],
        { duration: 190, easing: 'ease-out' });
    }
    if (animate) {
      const scroll = row.parentElement;
      const overflow = row.getBoundingClientRect().bottom - scroll.getBoundingClientRect().bottom;
      if (overflow > 0) scroll.scrollTop += overflow;
      levels.querySelector('button:enabled')?.focus({ preventScroll: true });
    }
    editor.updateHint();
  },

  apply(slot) {
    const editor = ArcanaApp.ownedEditor;
    editor.draft[editor.currentCard][editor.editing.index] = slot;
    editor.close(true);
    ArcanaApp.app.resetRecommendation();
    editor.render();
  },

  collect() {
    const cards = {};
    for (const [name, slots] of Object.entries(ArcanaApp.ownedEditor.draft)) {
      const validation = ArcanaApp.simulator.validateCardSlots(slots, name);
      if (!validation.ok) throw new Error(`${name}: ${validation.message}`);
      cards[name] = slots.map(slot => ({ ...slot }));
    }
    return cards;
  }
};
