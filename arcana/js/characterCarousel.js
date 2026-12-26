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
      request.plate = null;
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
      if (icon && importer.emblemUrl) {
        const image = new Image();
        image.className = 'picker-emblem';
        image.alt = c.className;
        image.draggable = false;
        image.src = importer.emblemUrl(icon);
        badge.append(image);
      } else if (icon) {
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

;

// Single interaction layer shared by the simulator and both board builds.
window.KJLookup=(()=>{
 const css=document.createElement('style')
 css.textContent=`
 .kjTopLayout #kjSwitch:focus-visible{outline:2px solid #458af0!important;outline-offset:2px!important}
 .kjTopLayout{
   --kj-icon:36px;--kj-bar:66px;--kj-lookup:38px;--kj-refresh:39px;--kj-action:13px;--kj-min-button:88px;
   --kj-name:clamp(19px,5.7vw,23px);--kj-heading:23px;--kj-inset:16px;
   --kj-columns:minmax(0,1fr) auto;--kj-rows:var(--kj-lookup) var(--kj-bar);--kj-area:2/1/3/-1;
   --kj-pad:13px 0 5px;--kj-gap:6px;--kj-col-gap:6px
 }
 .kjSimulation{--kj-page-width:min(1280px,100vw - 2 * var(--kinojo-gutter,24px) - 16px)}
 @media(max-width:1000px){
   .kjTopLayout{--kj-heading:clamp(16px,5.1vw,22px);--kj-lookup:34px;--kj-pad:17px 0 9px;--kj-gap:9px}
 }
 body.kinophone .kjSimulation,.kjSimulation:has(.kjAppTop){--kj-page-width:calc(100vw - 20px)}
 body.kinophone .kjTopLayout,.kjAppTop{--kj-pad:9px 0 1px;--kj-gap:9px}
 @media(max-height:550px) and (max-width:1049px){
   .kjTopLayout{--kj-icon:24px;--kj-bar:42px;--kj-action:11px;--kj-min-button:0px;--kj-refresh:32px;--kj-name:16px;--kj-gap:10px;--kj-inset:8px}
   .kjTopLayout :is(#dvIdentity,.sync-icon){max-height:26px!important}
   .kjTopLayout [data-flow]>:is(#dvIdentity,#arcanaCharacterSummary,.kjWho){transform:translateY(-7px)}
   .kjTopLayout .kjFlow>b{bottom:1px}
 }
 @media(min-width:460px) and (max-width:1049px) and (max-height:550px){
   .kjTopLayout{--kj-rows:var(--kj-bar);--kj-columns:minmax(0,1fr) auto minmax(0,calc(50% - 5px));--kj-area:1/3/2/4;--kj-col-gap:10px;--kj-heading:clamp(12px,2.3vw,15px)}
   .kjTopLayout #kjSwitch svg{display:none!important}
   html body .kjTopLayout button#kjSwitch{font-size:11px!important;padding:0 5px!important}
   .kjTopLayout .kjHeading{justify-content:space-between}
 }
 @media(max-height:265px) and (min-width:460px){
   body.kinophone .kjTopLayout,.kjAppTop{--kj-bar:34px;--kj-pad:2px 0 0px}
 }
 @media(max-height:550px) and (max-width:1049px){
   body.kinophone .kjTopLayout{--kj-gap:10px}
 }
 @media(min-width:460px) and (max-width:1049px) and (max-height:550px){
   #kjTop.kjTopLayout{grid-template-columns:repeat(2,minmax(0,1fr))!important}
 }
 @media(min-width:460px) and (max-width:539px) and (max-height:550px){
   .kjTopLayout{--kj-heading:11px;--kj-col-gap:4px;--kj-columns:minmax(0,1fr) auto minmax(0,calc(50% - 2px))}
   html body .kjTopLayout button#kjSwitch{font-size:10px!important;padding:0 2px!important}
 }
 @media(max-height:550px) and (max-width:1049px){
   .kjTopLayout .arcana-character-entry>.kj-analysis-brief{max-height:0;overflow:hidden;visibility:hidden}
 }
 @keyframes kjStarlight{
  from{background-position:calc(0px + var(--kj-star-x,0px) * 0.4) calc(0px + var(--kj-star-y,0px) * 0.4),calc(0px + var(--kj-star-x,0px) * 0.7) calc(0px + var(--kj-star-y,0px) * 0.7),calc(0px + var(--kj-star-x,0px) * 1) calc(0px + var(--kj-star-y,0px) * 1),calc(0px + var(--kj-star-x,0px) * 1) calc(0px + var(--kj-star-y,0px) * 1)}
  to{background-position:calc(188px + var(--kj-star-x,0px) * 0.4) calc(0px + var(--kj-star-y,0px) * 0.4),calc(254px + var(--kj-star-x,0px) * 0.7) calc(-58px + var(--kj-star-y,0px) * 0.7),calc(158px + var(--kj-star-x,0px) * 1) calc(0px + var(--kj-star-y,0px) * 1),calc(158px + var(--kj-star-x,0px) * 1) calc(0px + var(--kj-star-y,0px) * 1)}
 }
 :is(.arcana-character-entry,.kj-welcome,#dvHero){position:relative;isolation:isolate}
 :is(.arcana-character-entry,.kj-welcome,#dvHero):not([data-flow])::after{
   content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit!important;
   background-image:radial-gradient(circle at 28% 24%,#fff 0 .8px,#a8eaff77 1.1px,transparent 2px),
    radial-gradient(circle at 70% 65%,#e6ffff 0 1px,#8adcff88 1.6px,transparent 4px),
    radial-gradient(ellipse 1.5px 6px at 53% 43%,white,transparent),
    radial-gradient(ellipse 5px 1.6px at 53% 43%,white,transparent);
   background-size:94px 36px,127px 58px,158px 79px,158px 79px;
   opacity:.66;animation:kjStarlight 12s linear infinite
 }
 @media(prefers-reduced-motion:reduce){:is(.arcana-character-entry,.kj-welcome,#dvHero):not([data-flow])::after{animation:none}}
 @keyframes kjDrift{to{background-position:130px -26px,220px 17px,316px -12px}}
 .kjFlow{position:absolute!important;inset:0!important;overflow:hidden;isolation:isolate;pointer-events:none;z-index:0;background:#152749;border-radius:inherit!important}
 .kjFlow>i{position:absolute;inset:0 auto 0 0;width:var(--done);background:linear-gradient(112deg,#1c3969,#2057ac 64%,#248ae1);transition:width .42s;overflow:hidden}
 .kjFlow>i:before{content:"";position:absolute;inset:-20px;background-image:radial-gradient(circle,#ebffff 0 1px,transparent 1.6px),radial-gradient(circle,#9cddff 0 1px,#61bbff66 2px,transparent 4px),radial-gradient(ellipse,#fff 0 1px,#91dbff7a 2px,transparent 6px);background-size:65px 26px,110px 51px,158px 36px;animation:kjDrift 9s linear infinite;opacity:.75}
 .kjFlow>i:after{content:"";position:absolute;right:0;height:100%;box-shadow:0 0 18px 3px #6fdcff}
 .kjFlow>b{position:absolute;bottom:6px;left:16px;right:8px;color:white;font:600 12px/16px system-ui;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;text-align:left;text-shadow:0 1px 4px #124077}
 [data-flow]{position:relative!important;isolation:isolate}
 [data-flow]>:not(.kjFlow){position:relative;z-index:1}
 [data-flow] :is(#info,.kj-analysis-brief){visibility:hidden}
 [data-flow]>:is(#dvIdentity,#arcanaCharacterSummary,.kjWho){transform:translateY(-8px)}
 @media(max-height:550px){.kjFlow>b{bottom:2px;font-size:11px;line-height:13px;left:9px;right:88px}}
 @media(prefers-reduced-motion:reduce){.kjFlow>i:before{animation:none}}
 #kjExit{box-sizing:border-box;width:min(340px,calc(100% - 20px));padding:22px;background:white;border:0;box-shadow:0 18px 60px #102b5733;color:#122748;text-align:left;max-height:90dvh}
 #kjExit::backdrop{background:#12284966;backdrop-filter:blur(5px)}
 #kjExit strong{font-size:19px}#kjExit p{margin:12px 0 22px;font-size:14px;overflow-wrap:anywhere}
 #kjExit div{display:flex;gap:8px}#kjExit button{height:44px;flex:1;border:0;background:#edf3ff;color:#1850a3;font-size:14px;font-weight:700}
 #kjExit button:last-child{background:linear-gradient(115deg,#2048ba,#087df6);color:white}
 `
 document.head.append(css)
 function round(el,n){el.style.setProperty('border-radius',n+'px','important')}
 function flow(el,text,percent){
   let bar=el.querySelector(':scope>.kjFlow')
   if(!text){bar?.remove();el.removeAttribute('data-flow');return}
   if(!bar){
     bar=document.createElement('div');bar.className='kjFlow';bar.innerHTML='<i></i><b role="status"></b>'
     el.setAttribute('data-flow','');round(bar,parseFloat(getComputedStyle(el).borderRadius)||17);el.append(bar)
   }
   bar.lastChild.textContent=text
   bar.style.setProperty('--done',Math.min(100,Math.max(12,percent||12))+'%')
 }
 let waiting=false
 function mine(run){
   if(window.KinojoAuth?.getToken?.())return run()
   if(waiting)return
   waiting=true
   const auth=window.KinojoAuth
   auth.openLoginModal()
   const modal=document.getElementById('kinojoLoginModal')
   const stop=()=>{waiting=false;observer.disconnect();window.removeEventListener('kinojo:auth-changed',next)}
   function next(){
     if(!waiting)return
     if(auth.getToken()){stop();setTimeout(()=>{if(auth.getToken())run()},120)}
     else if(!modal?.classList.contains('open'))stop()
   }
   const observer=new MutationObserver(()=>setTimeout(next,0))
   if(modal)observer.observe(modal,{attributes:true,attributeFilter:['class']})
   window.addEventListener('kinojo:auth-changed',next)
 }
 function exit(back){
   if(document.getElementById('kjExit'))return
   const d=document.createElement('dialog');d.id='kjExit';d.setAttribute('aria-label','로그아웃')
   d.innerHTML='<strong>로그아웃</strong><p></p><div><button>취소</button><button>로그아웃하기</button></div>'
   d.querySelector('p').textContent=(window.KinojoAuth.getAccount()?.mainCharacter||'현재')+' 계정에서 로그아웃할까요?'
   round(d,20);const [cancel,yes]=d.querySelectorAll('button');round(cancel,12);round(yes,12)
   cancel.onclick=()=>d.close()
   yes.onclick=()=>{window.KinojoAuth.clearSession();d.close()}
   d.onclose=()=>{d.remove();back?.()}
   document.body.append(d);d.showModal();d.style.setProperty('display','block','important')
 }
 document.addEventListener('click',e=>{
   if(e.target.closest('#kinojoLogoutBtn')){e.preventDefault();e.stopImmediatePropagation();exit()}
 },true)
 if(new URLSearchParams(location.search).has('account')){
   const back=()=>{if(parent!==window)parent.kjStatus?.('close');else location.href='kinojo-ui://close'}
   const watch=new MutationObserver(()=>{
     const box=document.getElementById('kjAccount')
     if(!box?.querySelector('button'))return
     box.style.setProperty('display','none','important')
     if(window.KinojoAuth?.isLoggedIn()&&!document.querySelector('#kinojoLoginModal.open'))exit(back)
   })
   watch.observe(document.body,{childList:true,subtree:true})
 }
 // Keep the lookup row and identity bar on the same tracks throughout an import.
 function header(top,title,identity,compactApp=false){
   const set=(el,props)=>{for(const [k,v] of Object.entries(props))el.style.setProperty(k,v,'important')}
   top.classList.add('kjTopLayout')
   if(compactApp)top.classList.add('kjAppTop')
   const arc=top.classList.contains('arcana-workspace-header')
   if(arc){
     const page=top.parentElement
     page.classList.add('kjSimulation')
     set(page,{'grid-template-columns':'minmax(0,1fr)','grid-template-rows':'auto minmax(0,1fr)','row-gap':'0','width':'var(--kj-page-width)','margin-inline':'auto'})
     set(top,{'grid-template-columns':'var(--kj-columns)','grid-column':'1/-1','grid-row':'1','padding':'var(--kj-pad)','flex':'none','height':'auto','min-height':'0','max-height':'none','width':'100%','box-sizing':'border-box','display':'grid','align-items':'center'})
     set(top.querySelector('#kjSwitch'),{'grid-column':'2','grid-row':'1','justify-self':'end'})
   }
   set(top,{'max-width':'none','row-gap':'var(--kj-gap)','column-gap':'var(--kj-col-gap)','grid-template-rows':'var(--kj-rows)'})
   {
    set(top,{'--kj-columns':'minmax(0,1fr) auto','--kj-area':'1/1/2/2','--kj-lookup':'var(--kj-bar)','--kj-rows':'var(--kj-bar)','grid-template-columns':'minmax(0,1fr) auto','grid-template-rows':'var(--kj-bar)',display:'grid'})
    if(!arc)set(title.parentElement,{'grid-area':'1/2/2/3'})
   }
   set(title,{display:'none',margin:'0',padding:'0','line-height':'1.3','font-size':'var(--kj-heading)','font-weight':'800','letter-spacing':'-.06em','white-space':'nowrap','min-width':'0'})
   set(top.querySelector('#kjSwitch'),{height:'var(--kj-lookup)','min-height':'0','align-self':'center'})
   for(const bar of identity){
     set(bar,{height:'var(--kj-bar)','min-height':'var(--kj-bar)','max-height':'var(--kj-bar)','box-sizing':'border-box','padding-block':'0','padding-inline':'var(--kj-inset)',margin:'0','border-radius':'17px','grid-area':'1/1/2/2','width':'100%','max-width':'none','background':'linear-gradient(108deg,#172f55,#225ab1)'})
     const name=bar.querySelector('#dvIdentity,.kjWho,#arcanaCharacterName')
     set(name,{'font-size':'var(--kj-name)','font-weight':'800','line-height':'1.3','letter-spacing':'-.05em'})
     const refresh=bar.querySelector('#dvSync,#arcanaRefresh,.kjRetry')
     set(refresh,{height:'var(--kj-refresh)','min-height':'0','min-width':'var(--kj-min-button)','font-size':'var(--kj-action)','font-weight':'700','padding':'0 11px','line-height':'1.3','border-radius':'11px'})
   }
 }
 return {mine,round,flow,header}
})()
