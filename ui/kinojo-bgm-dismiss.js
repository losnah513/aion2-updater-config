// Web shell only. The player owns its animation, inert state and ARIA labels.
(function () {
  'use strict';
  if (window !== window.top) return;

  function dismiss(event) {
    const player = document.querySelector('[data-home-bgm].bgm-expanded');
    if (!player || player.querySelector('dialog[open]') || event.composedPath().includes(player)) return;
    player.querySelector('[data-bgm-more][aria-expanded="true"]')?.click();
  }

  // A completed click covers mouse and touch without collapsing on scroll or drag.
  window.addEventListener('click', event => {
    if (event.isTrusted) dismiss(event);
  }, {capture:true, passive:true});
  window.addEventListener('kinojo:bgm-frame-activation', dismiss);
})();
