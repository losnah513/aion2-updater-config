window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.characterCarousel = {
  preview: new URLSearchParams(location.search).get('picker') === 'preview',

  show(importer, request, rows) {
    const {dialog, list, status} = importer;
    const demo = !request.token;
    const number = value => Number(String(value ?? '').replaceAll(',', '')) || 0;
    const power = row => number(row.displayCombatPower ?? row.latestPveCombatPower);
    const characters = demo ? [
      {characterName:'새벽별', className:'검성', displayItemLevel:4650, displayCombatPower:1245000},
      {characterName:'달그림자', className:'마도성', displayItemLevel:4520, displayCombatPower:1000000},
      {characterName:'여울', className:'권성', displayItemLevel:4290, displayCombatPower:915000}
    ] : [...rows].sort((a,b) => power(b) - power(a));
    let index = 0;
    const profiles = new Map();
    const events = new AbortController();
    const cleanup = () => {
      events.abort();
      dialog.classList.remove('is-carousel');
      list.replaceChildren();
    };
    dialog.addEventListener('close', cleanup, {signal:events.signal});
    status.textContent = '';
    dialog.classList.add('is-carousel');
    const make = (tag, cls, text = '') => {
      const el = document.createElement(tag);
      el.className = 'picker-' + cls;
      el.textContent = text;
      return el;
    };
    function control(cls, label, click) {
      const button = make('button',cls);
      button.type = 'button';
      button.setAttribute('aria-label',label);
      button.addEventListener('click',click);
      return button;
    }
    const prev = control('prev','이전 캐릭터',()=>move(-1));
    const next = control('next','다음 캐릭터',()=>move(1));
    if (characters.length === 1) prev.hidden = next.hidden = true;
    const counter = make('div','counter');
    counter.setAttribute('aria-live','polite');
    const select = control('select','캐릭터 선택', event => {
      if (event.detail && performance.now() < ignoreUntil) return;
      if (!importer.isCurrent(request)) return;
      if (demo) {
        dialog.close();
        window.KinojoAuth.openLoginModal('로그인하면 내 캐릭터를 선택할 수 있어요.');
        return;
      }
      cleanup();
      importer.loadCharacter(request,characters[index]);
    });
    list.replaceChildren(prev, select, next, counter);
    function move(delta) {
      if (!importer.isCurrent(request) || characters.length < 2) return;
      index = (index + delta + characters.length) % characters.length;
      render(delta);
    }
    function render(delta) {
      const c = characters[index];
      const icon = ArcanaApp.classService.getItem(ArcanaApp.classService.normalizeKey(c.className,c.className))?.icon;
      const item = number(c.displayItemLevel ?? c.latestPveItemLevel);
      const portrait = make('span','portrait');
      const identity = make('span','identity');
      const badge = make('span','badge');
      if (icon) {
        const emblem = make('img','emblem');
        emblem.alt = c.className;
        emblem.src = icon;
        emblem.draggable = false;
        badge.append(emblem);
        portrait.append(emblem.cloneNode());
      }
      const left = make('span','level',item ? item.toLocaleString('ko-KR') : '—');
      const right = make('span','power',power(c) ? (power(c)/1000000).toFixed(3)+'M' : '—');
      left.prepend(make('small','label','아이템 레벨'));
      right.prepend(make('small','label','전투력'));
      portrait.append(left, right);
      identity.append(badge, make('strong','name',c.characterName));
      select.replaceChildren(portrait,identity);
      select.setAttribute('aria-label',[c.characterName,c.serverName,c.className,left.textContent,right.textContent,demo?'로그인':'불러오기'].filter(Boolean).join(' '));
      counter.textContent = (demo?'미리보기 · 로그인 후 내 캐릭터 보기':'전투력순') + '   ' + (index+1) + ' / ' + characters.length;
      if (delta && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        select.getAnimations().forEach(animation=>animation.cancel());
        select.animate([{opacity:.45,transform:'translateX('+delta*20+'px)'},{opacity:1,transform:'none'}],{duration:195,easing:'ease-out'});
      }
      if (demo) return;
      let latestPhoto;
      function display(url) {
        if (!url || !portrait.isConnected || !importer.isCurrent(request)) return;
        const img = make('img','photo');
        img.alt = '';
        img.draggable = false;
        const fallback = latestPhoto;
        latestPhoto = img;
        img.onerror = () => { if (latestPhoto === img && fallback?.naturalWidth) portrait.append(fallback); };
        img.onload = () => {
          if (latestPhoto === img && portrait.isConnected && importer.isCurrent(request)) portrait.append(img);
        };
        img.src = url;
      }
      const initial = c.effectiveProfileImageUrl || c.officialProfileImageUrl;
      display(initial);
      if (!c.effectiveProfileImageUrl) {
        if (!profiles.has(c.characterId)) {
          profiles.set(c.characterId, importer.invoke('kinojo-member-profile',{
            action:'profile-bootstrap',sessionToken:request.token,characterId:c.characterId
          }).then(data=>data.profile?.effectiveProfileImageUrl || data.character?.officialProfileImageUrl).catch(()=>null));
        }
        profiles.get(c.characterId).then(url=>{
          if (url && url !== initial) display(url);
        });
      }
    }
    let start, ignoreUntil = 0;
    select.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      start = event;
      select.setPointerCapture(event.pointerId);
    };
    select.onpointercancel = () => { start = null; };
    select.onpointerup = event => {
      if (!start || start.pointerId !== event.pointerId) return;
      const dx = event.clientX - start.clientX, dy = event.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) {
        ignoreUntil = performance.now() + 350;
        move(dx < 0 ? 1 : -1);
      }
    };
    dialog.addEventListener('keydown',event=>{
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }
    },{signal:events.signal});
    render(0);
    select.focus({preventScroll:true});
  }
};
