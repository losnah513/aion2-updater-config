(function(){
  'use strict';
  function node(target){return typeof target==='string'?document.querySelector(target):target}
  function region(target,label){const el=node(target);if(!el)return null;el.classList.add('kinojo-staged-region','is-region-loading');el.classList.remove('is-region-ready');el.setAttribute('aria-busy','true');if(label)el.dataset.loadingLabel=String(label);return el}
  function ready(target){const el=node(target);if(!el)return;el.classList.remove('is-region-loading');el.classList.add('is-region-ready');el.setAttribute('aria-busy','false')}
  function failed(target){const el=node(target);if(!el)return;el.classList.remove('is-region-loading');el.classList.add('is-region-ready','is-region-error');el.setAttribute('aria-busy','false')}
  window.KinojoStagedLoading={region,ready,failed};
})();
