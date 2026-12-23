// Keep live controls (including focus and handlers) in the page that owns them.
(() => {
  const bar = document.querySelector('.kinojo-page-heading');
  const filter = bar?.querySelector('.kinojo-page-filter');
  if (!filter) return;
  const page = document.querySelector('.kinojo-page-content');
  bar.classList.add('legion-bar');
  const nav = document.querySelector('.tree-navigation, .roster-heading, .ranking-controls');
  if (nav) filter.before(nav);
  const tools = document.querySelector('.tree-tools, .roster-tools');
  if (tools) bar.append(tools);
  const measure = () => {
    if (bar.parentElement === page) {
      page.style.setProperty('--legion-bar-height', Math.ceil(bar.getBoundingClientRect().height) + 'px');
    }
  };
  measure();
  new ResizeObserver(measure).observe(bar);
  window.KinojoMotion?.refresh();
})();
