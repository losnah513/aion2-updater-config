window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.characterCarousel = {
  preview: new URLSearchParams(location.search).get('picker') === 'preview',

  // Representative colors sampled from the site's colored class icons.
  colors: {
    gladiator:'#84d9ef', templar:'#7c9ff7', assassin:'#9fdf96',
    ranger:'#60ae8d', sorcerer:'#b389ed', elementalist:'#c767c7',
    chanter:'#e2a45a', cleric:'#e4cc7b', brawler:'#db6b6b'
  },

  formatPower(value) {
    if (!(value > 0)) return '—';
    if (value >= 1000000) return (value / 1000000).toFixed(3) + 'M';
    // Keep values just below a million from rounding up to 1000.0K.
    return Math.min(999.9, value / 1000).toFixed(1) + 'K';
  },

  async publicProfiles() {
    const data = await window.KinojoSupabaseRpcCore.rpc('kinojo_web_get_legion_ranking',{
      p_page:1, p_page_size:5, p_include_subs:false, p_class_name:'전체', p_search:''
    },{timeoutMs:8000});
    return (data.pveItems || []).slice(0,5).map(row=>({
      characterName:row.character_name, className:row.class_name, serverName:row.server_name,
      displayItemLevel:row.pve_item_level, displayCombatPower:row.pve_power_total ?? row.rank_power,
      effectiveProfileImageUrl:row.profileImageUrl || row.profile_image_url,
      officialProfileImageUrl:row.officialProfileImageUrl
    })).filter(row=>row.officialProfileImageUrl || row.effectiveProfileImageUrl);
  },

  async members(importer,token) {
    const data = await importer.invoke('kinojo-member-profile',{action:'batch-bootstrap',sessionToken:token}).catch(()=>null);
    if (!Array.isArray(data?.items)) {
      if (data?.characters) return data.characters;
      if (token!==importer.getToken()) return [];
      return (await importer.invoke('kinojo-member-profile',{action:'characters',sessionToken:token})).characters || [];
    }
    const rows = data.items.map(({character,profile,isMain,characterId})=>({
      ...character, characterId, isMain,
      effectiveProfileImageUrl:profile?.effectiveProfileImageUrl || character?.officialProfileImageUrl,
      officialProfileImageUrl:profile?.officialProfileImageUrl || character?.officialProfileImageUrl
    }));
    // Older batch responses may omit the ranking fields used for the nameplate.
    if (rows.length && rows.every(c=>c.displayCombatPower==null || c.displayItemLevel==null) && token===importer.getToken()) {
      const details = await importer.invoke('kinojo-member-profile',{action:'characters',sessionToken:token}).catch(()=>null);
      const stats = new Map((details?.characters || []).map(c=>[c.characterId,c]));
      for (const row of rows) {
        const detail = stats.get(row.characterId);
        if (detail) {
          row.displayCombatPower ??= detail.displayCombatPower;
          row.displayItemLevel ??= detail.displayItemLevel;
        }
      }
    }
    return rows;
  },

  make(tag, cls, text = '') {
    const el = document.createElement(tag);
    el.className = 'picker-' + cls;
    // The shared site resets radii in its priority layer, including dialog descendants.
    const radius = {portrait:'26px', photo:'26px', identity:'999px', trim:'999px', badge:'50%', spinner:'50%'}[cls];
    if (radius) el.style.setProperty('border-radius',radius,'important');
    el.textContent = text;
    return el;
  },

  beginList(importer, request) {
    const {dialog, status, list} = importer;
    const plate = this.make('span','identity');
    plate.classList.add('picker-pending');
    const trim = this.make('span','trim');
    trim.append(this.make('span','spinner'), this.make('span','message','목록을 불러오는 중입니다'));
    plate.setAttribute('role','status');
    plate.append(trim);
    status.textContent = '';
    list.replaceChildren(plate);
    dialog.classList.add('is-carousel');
    request.pending = plate;
    dialog.addEventListener('close', () => {
      if (!plate.isConnected || dialog.open) return;
      plate.remove();
      dialog.classList.remove('is-carousel');
    }, {once:true});
  },

  endList(importer, request) {
    request.pending?.remove();
    importer.dialog.classList.remove('is-carousel');
  },

  show(importer, request, rows) {
    const {dialog, list, status} = importer;
    const demo = !request.token;
    const number = value => Number(String(value ?? '').replaceAll(',', '')) || 0;
    const power = row => number(row.displayCombatPower ?? row.latestPveCombatPower);
    const characters = [...rows].sort((a,b) => power(b) - power(a) || Number(b.isMain === true) - Number(a.isMain === true));
    let index = 0;
    const profiles = new Map();
    const events = new AbortController();
    const cleanup = () => {
      if (dialog.open) return;
      events.abort();
      request.plate?.remove();
      dialog.classList.remove('is-carousel');
      list.replaceChildren();
    };
    dialog.addEventListener('close', cleanup, {signal:events.signal});
    status.textContent = '';
    dialog.classList.add('is-carousel');
    const make = this.make;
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
      if (request.plate) return;
      request.plate = ArcanaApp.cardProgress.mount(importer,request,make);
      importer.loadCharacter(request,characters[index]);
    });
    const pending = request.pending;
    const origin = pending?.getBoundingClientRect().top;
    list.replaceChildren(prev, select, next, counter);
    function move(delta) {
      if (request.plate || !importer.isCurrent(request) || characters.length < 2) return;
      index = (index + delta + characters.length) % characters.length;
      render(delta);
    }
    function render(delta) {
      const c = characters[index];
      const key = ArcanaApp.classService.normalizeKey(c.className,c.className);
      const icon = ArcanaApp.classService.getItem(key)?.icon;
      const item = number(c.displayItemLevel ?? c.latestPveItemLevel);
      const portrait = make('span','portrait');
      const identity = !delta && pending ? pending : make('span','identity');
      identity.classList.remove('picker-pending');
      identity.removeAttribute('role');
      const badge = make('span','badge');
      if (icon) {
        const emblem = make('img','emblem');
        emblem.alt = c.className;
        emblem.src = 'assets/emblems/' + icon.split('/').pop();
        emblem.draggable = false;
        badge.append(emblem);

      }
      const placeholder = make('span','placeholder','프로필 불러오는 중…');
      portrait.append(placeholder);
      const left = make('span','level',item ? item.toLocaleString('ko-KR') : '—');
      const right = make('span','power',ArcanaApp.characterCarousel.formatPower(power(c)));
      left.prepend(make('small','label','아이템 레벨'));
      right.prepend(make('small','label','전투력'));
      portrait.append(left, right);
      identity.style.setProperty('--class-line', ArcanaApp.characterCarousel.colors[key] || '#acb7c5');
      const trim = make('span','trim');
      trim.append(badge, make('strong','name',c.characterName));
      identity.replaceChildren(trim);
      select.replaceChildren(portrait,identity);
      select.setAttribute('aria-label',[c.characterName,c.serverName,c.className,left.textContent,right.textContent,demo?'로그인':'불러오기'].filter(Boolean).join(' '));
      counter.textContent = (demo?'공개 랭킹 미리보기 · 로그인하기':'전투력순') + '   ' + (index+1) + ' / ' + characters.length;
      if (delta && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        select.getAnimations().forEach(animation=>animation.cancel());
        select.animate([{opacity:.45,transform:'translateX('+delta*20+'px)'},{opacity:1,transform:'none'}],{duration:195,easing:'ease-out'});
      }
      const current = () => portrait.isConnected && importer.isCurrent(request);
      const load = url => new Promise(resolve => {
        if (!url || !current()) return resolve(null);
        const img = make('img','photo');
        img.alt = '';
        img.draggable = false;
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => resolve(null);
        img.onload = () => resolve(img);
        img.src = url;
      });
      function display(img) {
        if (!current() || !img) return;
        portrait.querySelector('.picker-photo')?.remove();
        placeholder.remove();
        portrait.append(img);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          img.animate([{opacity:0},{opacity:1}], {duration:180,easing:'ease-out'});
        }
      }
      async function resolvePhoto() {
        let preferred = c.effectiveProfileImageUrl;
        const official = c.officialProfileImageUrl || c.profileImageUrl;
        if (!demo && !preferred) {
          if (!profiles.has(c.characterId)) {
            profiles.set(c.characterId, importer.invoke('kinojo-member-profile',{
              action:'profile-bootstrap',sessionToken:request.token,characterId:c.characterId
            }).then(data=>data.profile?.effectiveProfileImageUrl || data.character?.officialProfileImageUrl).catch(()=>null));
          }
          preferred = await profiles.get(c.characterId);
        }
        const first = preferred || official;
        const img = await load(first) || (official!==first && await load(official));
        if (img) display(img);
        else if (current()) placeholder.textContent = '프로필 사진을 불러오지 못했어요';
      }
      resolvePhoto();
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
    if (pending && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const shift = origin - pending.getBoundingClientRect().top;
      const timing = {duration:460, easing:'cubic-bezier(.22,.72,.24,1)'};
      pending.animate([{transform:'translateY('+shift+'px)'},{transform:'none'}], timing);
      pending.firstElementChild.animate([{opacity:0},{opacity:1}], {duration:230,easing:'ease-out'});
      select.querySelector('.picker-portrait').animate([
        {opacity:0, clipPath:'inset(94% 0 0 round 26px)', transform:'translateY('+shift+'px)'},
        {opacity:1, clipPath:'inset(0% 0 0 round 26px)', transform:'none'}
      ], timing);
      for (const el of [prev, next, counter, document.getElementById('arcanaImportClose')]) {
        el.animate([{opacity:0},{opacity:1}], {duration:180, delay:200, fill:'backwards'});
      }
    }
    // Preload neighbours first, then the remaining resolved photos, two at a time.
    const queue = characters.slice(1);
    if (queue.length>2) queue.splice(1,0,queue.pop());
    const warm = ()=>{
      while (queue.length && importer.isCurrent(request) && !request.plate) {
        const url = queue.shift().effectiveProfileImageUrl;
        if (!url) continue;
        const photo = new Image();
        photo.referrerPolicy = 'no-referrer';
        photo.fetchPriority = 'low';
        photo.onload = photo.onerror = warm;
        photo.src = url;
        break;
      }
    };
    warm();
    warm();
    select.focus({preventScroll:true,focusVisible:false});
  }
};
