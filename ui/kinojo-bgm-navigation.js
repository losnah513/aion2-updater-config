(function () {
  'use strict';
  const child = window.frameElement?.hasAttribute('data-kinojo-content');
  const headingSelector = '.arcana-workspace-header, .kinojo-page-heading';
  const bar = document.querySelector(headingSelector);
  const topbar = document.querySelector('.kinojo-topbar');

  // Only the website opts into this layout. The packaged phone views have their own chrome.
  const style = document.createElement('style');
  if (child) {
    style.textContent = `
      html.kinojo-content-only {--kinojo-shell-top:0px;--kinojo-shell-bottom:0px;--kinojo-safe-top:0px}
      html.kinojo-content-only body:not(.kinojo-page-admin) {padding-top:0!important;padding-bottom:0!important}
      html.kinojo-content-only body .kinojo-topbar,html.kinojo-content-only body #sideDrawer {display:none!important}
      html.kinojo-content-only body [data-shell-source] {
        position:fixed!important;inset:0 0 auto!important;width:100%!important;max-width:none!important;
        height:0!important;min-height:0!important;margin:0!important;border:0!important;padding-block:0!important;
        visibility:hidden!important;pointer-events:none!important;overflow:visible!important;z-index:180!important;
      }
      html.kinojo-content-only [data-shell-source] .kinojo-page-filter[open] .kinojo-page-filter-panel {
        position:fixed!important;inset:0 max(var(--kinojo-gutter),50% - 640px) auto!important;
        width:auto!important;visibility:visible!important;pointer-events:auto!important;max-height:82dvh!important;overflow:auto;
      }
      html.kinojo-content-only body.arcana-kinojo-synced {--arcana-dock-bottom:0px}
    `;
    document.documentElement.classList.add('kinojo-content-only');
    // Live search forms and grouped legion controls must stay in the frame.
    // Use the child document here so already-open music hosts work too.
    const frame = window.frameElement;
    const hostBar = frame.ownerDocument.querySelector('body.kinojo-content-host > [data-persistent-bar]');
    if (hostBar && bar?.matches('.arcana-workspace-header, .legion-bar, .legion-desktop .kinojo-page-heading')) {
      const visibility = hostBar.style.visibility;
      const start = frame.style.getPropertyValue('--frame-start');
      hostBar.style.visibility = 'hidden';
      frame.style.setProperty('--frame-start','var(--kinojo-shell-top)');
      window.addEventListener('pagehide', () => {
        hostBar.style.visibility = visibility;
        frame.style.setProperty('--frame-start',start);
      }, {once:true});
    } else if (bar) bar.dataset.shellSource = '';
    document.head.append(style);
    return;
  }
  if (window !== window.top || window.KinojoBgmNavigation) return;
  const player = document.querySelector('[data-home-bgm]');
  if (!player) return;
  const shared = !!(bar && topbar);
  const sub = document.createElement('div');
  const caption = document.createElement('strong');
  const tools = document.createElement('div');
  sub.id = 'kinojoFrameRow';
  caption.setAttribute('role','heading');
  caption.setAttribute('aria-level','1');
  tools.className = 'frame-actions';
  sub.append(caption,tools);
  const marker = document.createComment('page heading');
  const content = document.querySelector('.arcana-page') || document.querySelector('.kinojo-page-grid');
  if (shared) {
    bar.dataset.persistentBar = '';
    style.textContent = `
      .kinojo-topbar .kinojo-site-name {font:750 19px/1.2 system-ui,sans-serif;letter-spacing:-.4px}
      body:not(.kinojo-content-host) [data-persistent-bar] {box-sizing:border-box;min-height:48px;top:var(--kinojo-shell-top)}
      body:not(.kinojo-content-host) [data-persistent-bar] > h1 {font:750 20px/1.18 system-ui,sans-serif}
      @media(max-width:900px) {body:not(.kinojo-content-host) [data-persistent-bar] > h1{font-size:18px}}
      @media(max-width:520px) {
        body:not(.kinojo-content-host) [data-persistent-bar] > h1{font-size:15px}
        .kinojo-topbar .kinojo-site-name{font-size:16px}
      }
      @media(min-width:520px) {
        body.san-v3:not(.kinojo-content-host) [data-persistent-bar]{flex-wrap:nowrap}
        body.san-v3:not(.kinojo-content-host) [data-persistent-bar] #sanScope{order:0;flex:0 1 auto}
      }
      body.kinojo-content-host {overflow:hidden!important;margin:0!important;padding:0!important}
      body.kinojo-content-host > .kinojo-bgm-page {
        top:var(--frame-start);height:calc(100dvh - var(--frame-start) - var(--frame-end));z-index:9000;
      }
      body.kinojo-content-host [data-shell-parked] {display:none!important}
      body.kinojo-content-host > [data-persistent-bar] {
        display:block!important;box-sizing:border-box!important;position:fixed!important;
        inset:var(--kinojo-shell-top) 0 auto!important;z-index:9001!important;
        width:min(1280px,100% - var(--kinojo-gutter)*2)!important;max-width:none!important;
        margin:0 auto!important;min-height:48px!important;height:auto!important;
        background:#fff!important;padding:0!important;border:0!important;overflow:visible!important;
      }
      body.kinojo-content-host > [data-persistent-bar] > :not(#kinojoFrameRow) {display:none!important}
      #kinojoFrameRow {display:flex!important;box-sizing:border-box;align-items:center;gap:10px;min-height:48px;
        color:#172942;padding:4px 10px;border-bottom:1px solid #e5e7eb;font:14px/1.25 system-ui,sans-serif}
      #kinojoFrameRow strong {color:#172942;font-size:20px;font-weight:750;word-break:keep-all}
      #kinojoFrameRow small {font-size:12px;color:#53647a;white-space:nowrap}
      #kinojoFrameRow .frame-actions {display:flex;align-items:center;gap:5px;margin-left:auto;min-width:0;overflow-x:auto}
      #kinojoFrameRow button {display:inline-flex;align-items:center;justify-content:center;gap:4px;flex:none;
        cursor:pointer;min-height:36px;padding:4px 10px;background:#fff;border:1px solid #dce3ed;
        color:#164b91;white-space:nowrap;font:600 13px/1.3 system-ui,sans-serif}
      #kinojoFrameRow button[aria-pressed=true] {background:#eaf1ff;color:#1459b8;border-color:#9fbeee}
      #kinojoFrameRow button:disabled {opacity:.55}
      #kinojoFrameRow button img {width:21px;height:21px;object-fit:contain}
      @media(max-width:900px){#kinojoFrameRow strong{font-size:18px}#kinojoFrameRow small{display:none}}
      @media(max-width:520px){#kinojoFrameRow{padding-inline:4px;gap:4px}#kinojoFrameRow strong{font-size:15px}
        #kinojoFrameRow button{font-size:12px;padding-inline:6px}#kinojoFrameRow .frame-actions{gap:3px}}
    `;
    document.head.append(style);
    const measure = () => {
      if (!document.body.classList.contains('kinojo-content-host')) return;
      document.body.style.setProperty('--frame-start',Math.ceil(bar.getBoundingClientRect().bottom)+'px');
      document.body.style.setProperty('--frame-end',Math.ceil(player.getBoundingClientRect().height)+'px');
    };
    const observer = new ResizeObserver(measure);
    for (const node of [topbar,bar,player]) observer.observe(node);
    window.addEventListener('resize',measure);
  }
  const route = /^\/(?:m\/)?(?:(?:hof|hall-of-fame|ranking|legion-tree|legion-roster|sanctuary|sanctuary-management|sanctuary-schedule|arcana|daevanion|pet|alert|admin)\/(?:index\.html)?|index\.html|home\.html)?$/;
  const session = Math.random().toString(36).slice(2);
  let original = null, frame = null, frameActive = false, requested = '';
  let bindings, lastFrameUrl = '';
  const state = managed => ({ kinojoBgm: session, managed });
  const hrefOf = url => url.pathname + url.search + url.hash;
  const eligible = url => url.origin === location.origin && route.test(url.pathname);
  const frameLocation = () => {
    try { return new URL(frame.contentWindow.location.href); } catch { return null; }
  };

  const routeKey = url => url.pathname.replace(/^\/m\//,'/').split('/')[1].replace(/^(index|home)\.html$/,'');
  const labels = {'':'키노조 정보실',hof:'명예의 전당',ranking:'레기온 순위','legion-roster':'레기온 명부',
    'legion-tree':'레기온 트리',sanctuary:'성역',arcana:'아르카나 스킬 시뮬레이터',daevanion:'데바니온',pet:'이해도 시뮬레이터',alert:'키노조 알리미 다운로드'};
  const menuSelector = '#kinojoTopNav a, #sideDrawer nav a, #kinojoTopSanctuaryToggle';
  function markMenu(url) {
    for (const item of document.querySelectorAll(menuSelector)) {
      if (item.href && item.origin !== location.origin) continue;
      const target = item.href ? new URL(item.href) : new URL('/sanctuary/',location.origin);
      const active = routeKey(target) === routeKey(url) &&
        (!target.searchParams.has('id') || target.searchParams.get('id')===url.searchParams.get('id'));
      item.classList.toggle('active',active);
      if (active) item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
      if (item.matches('#sideDrawer nav a')) item.removeAttribute('aria-disabled');
    }
    document.getElementById('kinojoTopLegionToggle')?.classList.toggle('active',
      !!document.querySelector('#kinojoTopLegionMenu a.active'));
  }
  function park(url) {
    if (!shared) return;
    if (!marker.parentNode) {
      bar.querySelectorAll('details[open]').forEach(d=>d.open=false);
      bar.before(marker);
      document.body.append(bar);
      bar.append(sub);
      content?.setAttribute('data-shell-parked','');
      document.body.classList.add('kinojo-content-host');
    }
    caption.textContent = labels[routeKey(url)] || '키노조';
    tools.replaceChildren();
    markMenu(url);
    document.body.style.setProperty('--frame-start',Math.ceil(bar.getBoundingClientRect().bottom)+'px');
    document.body.style.setProperty('--frame-end',Math.ceil(player.getBoundingClientRect().height)+'px');
  }
  function restore() {
    if (!shared || !marker.parentNode) return;
    sub.remove();
    marker.replaceWith(bar);
    content?.removeAttribute('data-shell-parked');
    document.body.classList.remove('kinojo-content-host');
    markMenu(new URL(original.href));
  }

  // Keep controls in their owning document. Project only visible actions and labels;
  // forms, dialogs, filtering and per-page event handlers stay with the content.
  function project(doc, signal) {
    const source = doc.querySelector(headingSelector);
    if (!source || source.matches('.legion-bar, .legion-desktop .kinojo-page-heading')) return;
    const win = doc.defaultView;
    const targets = new WeakMap();
    const render = () => {
      if (signal.aborted) return;
      const title = source.querySelector('h1')?.textContent.trim();
      if (title) caption.textContent = title;
      const nodes = [...source.querySelectorAll('button,summary,.kinojo-page-time,.kinojo-page-mobile-time,.home-meta')].filter(el=>
        el.getClientRects().length && !el.closest('.kinojo-page-filter-panel') && el.textContent.trim());
      const keep = targets.get(document.activeElement);
      const fragment = document.createDocumentFragment();
      let focus;
      for (const el of nodes) {
        const interactive = el.matches('button,summary');
        const label = document.createElement(interactive?'button':'small');
        if (interactive) {
          label.type='button';
          label.disabled=!!el.disabled;
          const image=el.querySelector('img:not([hidden])');
          if (image?.src) {
            const icon=document.createElement('img');
            icon.alt=''; icon.src=image.src;
            label.append(icon);
          }
          if (el.hasAttribute('aria-label')) label.setAttribute('aria-label',el.getAttribute('aria-label'));
          const selected=el.matches('summary') ? el.parentElement.open :
            el.matches('[aria-pressed=true],[aria-selected=true],.active,.is-active,[aria-expanded=true]');
          label.setAttribute('aria-pressed',String(selected));
          targets.set(label,el);
          if (el===keep) focus=label;
          label.addEventListener('click',()=>el.click());
        }
        label.append(el.textContent.trim());
        fragment.append(label);
      }
      tools.replaceChildren(fragment);
      focus?.focus({preventScroll:true});
    };
    const observer = new MutationObserver(render);
    observer.observe(source,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['aria-pressed','aria-expanded','aria-selected','hidden','class','disabled','open','src','style']});
    win.addEventListener('resize',render,{signal});
    signal.addEventListener('abort',()=>{observer.disconnect();tools.replaceChildren();},{once:true});
    render();
  }

  function reflectFrame() {
    if (!frameActive) return;
    const url = frameLocation();
    if (!url || !eligible(url) || url.href === lastFrameUrl) return;
    lastFrameUrl = url.href;
    if (location.href !== url.href) history.replaceState(state(true), '', hrefOf(url));
    if (shared) markMenu(url);
    if (frame.contentDocument?.title) document.title = frame.contentDocument.title;
  }
  function onFrameLoad() {
    bindings?.abort();
    const url = frameLocation(), doc = frame.contentDocument;
    if (!frameActive || !doc || !url || !eligible(url)) return;
    const controller = new AbortController();
    bindings = controller;
    const options = { signal: controller.signal };
    lastFrameUrl = '';
    reflectFrame();
    if (shared && marker.parentNode) {
      project(doc, controller.signal);
      window.KinojoCommonUI?.loadVisits?.({key:doc.body.dataset.kinojoPage});
    }
    doc.addEventListener('click', event => {
      if (event.isTrusted) window.dispatchEvent(new Event('kinojo:bgm-frame-activation'));
    }, { ...options, capture: true });
    doc.addEventListener('click', follow, options);
    const child = doc.defaultView;
    // Storage updates refresh the account label, but page controllers listen for
    // auth-changed. Re-read the receiving window's own session on either path.
    if (shared && marker.parentNode) {
      let syncing = false;
      const syncAuth = target => {
        if (syncing || frame.contentDocument !== doc || !target.KinojoAuth) return;
        syncing = true;
        try {
          const auth = target.KinojoAuth;
          auth.updateStatus();
          target.KinojoCommonUI?.syncAuthRequiredUi?.();
          target.dispatchEvent(new target.CustomEvent('kinojo:auth-changed', {
            detail: {loggedIn: auth.isLoggedIn(), session: auth.getSession(), account: auth.getAccount()}
          }));
        } finally { syncing = false; }
      };
      window.addEventListener('kinojo:auth-changed', () => syncAuth(child), options);
      child.addEventListener('kinojo:auth-changed', () => syncAuth(window), options);
    }
    child.addEventListener('hashchange', reflectFrame, options);
    child.addEventListener('popstate', reflectFrame, options);
    child.navigation?.addEventListener('currententrychange', reflectFrame, options);
    if (requested && !player.contains(document.activeElement)) frame.focus({ preventScroll: true });
    requested = '';
  }
  function showFrame(url) {
    bindings?.abort();
    frameActive = true;
    lastFrameUrl = '';
    requested = url.href;
    document.body.classList.remove('kinojo-bgm-host');
    if (shared && routeKey(url)!=='admin') park(url);
    else {restore();document.body.classList.add('kinojo-bgm-host');}
    if (!frame) {
      frame = document.createElement('iframe');
      frame.title = '키노조 페이지';
      frame.className = 'kinojo-bgm-page';
      frame.addEventListener('load', onFrameLoad);
      frame.toggleAttribute('data-kinojo-content',shared && routeKey(url)!=='admin');
      frame.src = url.href;
      document.body.append(frame);
    } else {
      frame.toggleAttribute('data-kinojo-content',shared && routeKey(url)!=='admin');
      frame.hidden = false;
      frame.contentWindow.location.replace(url.href);
    }
  }
  function showOriginal() {
    restore();
    frameActive = false;
    requested = '';
    bindings?.abort();
    document.body.classList.remove('kinojo-bgm-host');
    if (frame) {
      frame.hidden = true;
      frame.contentWindow.location.replace('about:blank');
    }
    document.title = original.title;
  }
  function navigate(input) {
    let url;
    try { url = new URL(input, location.href); } catch { return false; }
    if (!eligible(url)) return false;
    window.KinojoCommonUI?.closeSideDrawer?.();
    if (location.href === url.href && (!frameActive || frameLocation()?.href === url.href)) return true;
    if (!original) {
      if (shared) {
        for (const link of document.querySelectorAll('#kinojoTopNav a[href],#sideDrawer a[href],.kinojo-site-name')) link.href=link.href;
        if (!document.querySelector('base')) {
          const base=document.createElement('base');
          base.href=location.href;
          document.head.prepend(base);
        }
      }
      original = { href: location.href, title: document.title };
      history.replaceState({ ...history.state, ...state(false) }, '', original.href);
    }
    const managed = url.href !== original.href;
    history.pushState(state(managed), '', hrefOf(url));
    if (managed) showFrame(url);
    else showOriginal();
    return true;
  }
  function follow(event) {
    if (event.defaultPrevented || !event.isTrusted || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const a = event.target.closest?.('a[href]');
    if (!a || a.hasAttribute('download') || a.relList?.contains('external') ||
        (a.target && a.target.toLowerCase() !== '_self')) return;
    let url;
    try { url = new URL(a.getAttribute('href'), a.ownerDocument.baseURI); } catch { return; }
    const current = new URL(a.ownerDocument.URL);
    if (a.closest('#sideDrawer,.kinojo-topbar') && url.href === location.href) {
      event.preventDefault();
      window.KinojoCommonUI?.closeSideDrawer?.();
      return;
    }
    if (url.origin === current.origin && url.pathname === current.pathname && url.search === current.search) return;
    if (navigate(url)) event.preventDefault();
    else if (a.ownerDocument !== document && /^https?:$/.test(url.protocol)) {
      event.preventDefault();
      location.assign(url.href);
    }
  }
  document.addEventListener('click', follow);
  window.addEventListener('popstate', event => {
    if (!original) return;
    const url = new URL(location.href);
    if (event.state?.kinojoBgm === session && event.state.managed && eligible(url)) {
      if (!frameActive || frameLocation()?.href !== url.href) showFrame(url);
    } else if (frameActive) showOriginal();
  });
  window.KinojoBgmNavigation = Object.freeze({ navigate });
})();
