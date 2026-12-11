(function () {
  'use strict';

  const viewport = window.matchMedia('(min-width: 1600px)');
  const slots = '[data-kinojo-pc-banner]';
  const players = new WeakMap();
  const runtimeUrl = new URL('kinojo-banner-runtime.js?cache=2026090902', document.currentScript.src).href;
  let runtimePromise;

  function resolvePageCode(pathname = location.pathname) {
    const path = pathname.replace(/\/index\.html$/i, '/').replace(/\/$/, '');
    return {
      '': 'HOME', '/home.html': 'HOME', '/hof': 'HOF', '/ranking': 'RANKING',
      '/legion-tree': 'LEGION_TREE', '/legion-roster': 'LEGION_ROSTER',
      '/sanctuary': 'SANCTUARY', '/sanctuary-schedule': 'SANCTUARY_SCHEDULE'
    }[path] || '';
  }

  function resolveSlotCode(slot) {
    if (slot.classList.contains('is-left')) return 'LEFT';
    if (slot.classList.contains('is-right')) return 'RIGHT';
    return '';
  }

  function clear(slot) {
    slot.replaceChildren();
    slot.dataset.kinojoPcBannerState = 'empty';
    slot.setAttribute('aria-hidden', 'true');
  }

  function ensureMedia(slot) {
    let host = slot.querySelector('.kinojo-pc-banner-media');
    if (!host) {
      host = document.createElement('a');
      host.className = 'kinojo-pc-banner-media';
      const image = document.createElement('img');
      image.className = 'kinojo-pc-banner-image';
      image.decoding = 'async';
      image.draggable = false;
      host.append(image);
      slot.replaceChildren(host);
    }
    return { host, image: host.querySelector('img') };
  }

  function reveal(slot) {
    slot.dataset.kinojoPcBannerState = 'rendered';
    slot.removeAttribute('aria-hidden');
  }

  function render(slot, item) {
    if (!item?.imageUrl) {
      clear(slot);
      return false;
    }
    const { host, image } = ensureMedia(slot);
    image.src = item.imageUrl;
    image.alt = item.alt || 'KINOJO 사이드 배너';
    if (item.clickUrl) host.href = item.clickUrl;
    else host.removeAttribute('href');
    reveal(slot);
    return true;
  }

  function ensureRuntime() {
    if (window.KinojoBannerRuntime?.mountBanner) return Promise.resolve(window.KinojoBannerRuntime);
    runtimePromise ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = runtimeUrl;
      script.async = true;
      script.dataset.kinojoBannerRuntimeLoader = 'pc-side';
      script.onload = () => resolve(window.KinojoBannerRuntime);
      script.onerror = reject;
      document.head.append(script);
    }).catch(error => {
      runtimePromise = null;
      throw error;
    });
    return runtimePromise;
  }

  function attach(slot) {
    const pageCode = resolvePageCode();
    const slotCode = resolveSlotCode(slot);
    if (!viewport.matches || !pageCode || !slotCode || players.has(slot)) return;
    const state = {};
    players.set(slot, state);
    slot.dataset.kinojoPcBannerTarget = pageCode + ':' + slotCode;
    ensureRuntime().then(runtime => {
      if (!viewport.matches || players.get(slot) !== state) return;
      state.controller = runtime.mountBanner({
        pageCode, slotCode, fallbackAlt: 'KINOJO 사이드 배너',
        ensureElements: () => ensureMedia(slot),
        onActive: () => reveal(slot),
        deactivate: () => clear(slot),
        onError: error => console.warn('[KINOJO BANNER] ' + pageCode + ':' + slotCode, error)
      });
    }).catch(error => {
      if (players.get(slot) !== state) return;
      players.delete(slot);
      clear(slot);
      console.warn('[KINOJO BANNER] 사이드 배너를 불러오지 못했습니다.', error);
    });
  }

  function refresh() {
    document.querySelectorAll(slots).forEach(slot => {
      if (viewport.matches) attach(slot);
      else if (players.has(slot)) {
        players.get(slot).controller?.stop();
        players.delete(slot);
        clear(slot);
      }
    });
  }

  window.KinojoPcBanners = Object.freeze({ refresh, render, clear, resolvePageCode, resolveSlotCode });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh, { once: true });
  else refresh();
  document.addEventListener('kinojo:page-frame', refresh);
  viewport.addEventListener('change', refresh);
})();
