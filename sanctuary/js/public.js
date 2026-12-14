(() => {
  'use strict';
  const motion = window.KinojoMotion;
  const access = document.getElementById('sanctuaryManagementAccess');
  const content = document.getElementById('sanctuaryManagementContent');
  const hero = document.getElementById('sanctuaryManagementHero');
  const overview=content.querySelector('.sanctuary-management-overview');
  const heading=content.querySelector('.sanctuary-management-section-head');
  content.prepend(heading);
  overview.after(hero);
  let finish;
  function loading(){
    const active = !access.hidden && access.getAttribute('aria-busy') === 'true';
    if (active && !finish) {
      finish = motion.progress();
      access.insertAdjacentHTML('beforeend', motion.skeleton(12));
    } else if (!active && finish) {
      finish();
      finish = null;
      access.querySelector('.v3-skeleton')?.remove();
    }
  }
  new MutationObserver(loading).observe(access,{attributes:true,attributeFilter:['aria-busy','hidden']});
  loading();

  function fit(){
    const panel = document.querySelector('.kinojo-page-filter-panel');
    if (!panel) return;
    const filter = panel.closest('details');
    const bar = filter.closest('.kinojo-page-heading');
    if(bar){
      filter.before(heading);
      const syncTitle=()=>{
        if(hero.dataset.pageTitle)bar.querySelector('h1').textContent=hero.dataset.pageTitle;
      };
      syncTitle();
      new MutationObserver(syncTitle).observe(hero,{attributes:true,attributeFilter:['data-page-title']});
      const measure=()=>document.body.style.setProperty('--san-heading-height',bar.offsetHeight+'px');
      new ResizeObserver(measure).observe(bar);
      measure();
    }
    // A collapsed details panel may stop sending resize notifications.
    const size = () => document.body.style.setProperty('--san-panel', filter?.open ? panel.offsetHeight+'px' : '0px');
    filter?.addEventListener('toggle',size);
    new ResizeObserver(size).observe(panel);
    size();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',fit);
  else fit();
  function decorate(root) {
    for (const label of root.querySelectorAll('[data-sanctuary-support-available="false"] .sanctuary-management-force-card-state')) {
      if (label.textContent.endsWith(' · 눌러서 지원')) {
        label.textContent = label.textContent.replace(' · 눌러서 지원',' · 읽기 전용');
      }
    }
    for (const average of root.querySelectorAll('.sanctuary-management-force-average')) {
      average.hidden = average.querySelector('b')?.textContent === '—';
    }
    for (const slot of root.querySelectorAll('.sanctuary-management-force-slot.is-occupied:not([data-presented])')) {
      slot.dataset.presented = '';
      const name = slot.querySelector('.sanctuary-management-force-slot-name');
      if (!name) continue;
      const server = name.lastChild;
      if (server?.nodeType === Node.TEXT_NODE) {
        const meta = document.createElement('small');
        meta.className = 'san-server';
        meta.textContent = server.textContent.replace(/[\[\]]/g,'');
        server.remove();
        if(meta.textContent!=='지켈')name.after(meta);
      }
      if (slot.matches('.is-main,.is-alt')) {
        const alt = slot.classList.contains('is-alt');
        const badge = document.createElement('span');
        badge.className = alt ? 'san-rel alt' : 'san-rel';
        badge.textContent = (slot.hasAttribute('data-temporary-guest') ? '임시 ' : '') + (alt ? '부캐' : '본캐');
        name.after(badge);
      }
    }
  }
  const teams = document.getElementById('sanctuaryManagementTeamList');
  new MutationObserver(()=>decorate(teams)).observe(teams,{childList:true});
  decorate(teams);
  let pending;
  function dialogs(){
    const overview = document.querySelector('.sanctuary-management-force-overview-grid');
    if (overview) decorate(overview);
    const button = document.querySelector('[data-support-submit]');
    if (button?.textContent.includes('처리 중')) {
      if (!pending) pending = motion.progress(button);
    } else if (pending) {
      pending();
      pending = null;
    }
  }
  new MutationObserver(events=>{
    if (events.some(e=>e.target === document.body || e.target.matches('#sanctuaryManagementSupportLayer,.sanctuary-management-force-overview-layer'))) dialogs();
  }).observe(document.body,{childList:true,subtree:true});
  window.addEventListener('kinojo:sanctuary-management-rendered',()=>motion.refresh());
})();