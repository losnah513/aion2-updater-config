/*
 * KINOJO device router
 * - PC/Mobile 진입로만 분리한다.
 * - 공통 데이터/API/UI 파일은 기존 위치를 유지한다.
 * - 색인 대상 PC 페이지는 명시적인 ?view=mobile 또는 ?device=mobile 요청 시에만 이동한다.
 * - 기존 기기 감지와 화면 설정은 다른 페이지의 동작을 유지한다.
 */
(function () {
  'use strict';

  var html = document.documentElement;
  var params = new URLSearchParams(window.location.search || '');
  var forcedView = params.get('view') || params.get('device') || '';

  if (forcedView === 'desktop' || forcedView === 'pc') {
    try { sessionStorage.setItem('kinojoPreferredView', 'desktop'); } catch (error) {}
  }
  if (forcedView === 'mobile') {
    try { sessionStorage.setItem('kinojoPreferredView', 'mobile'); } catch (error) {}
  }

  var preferredView = '';
  try { preferredView = sessionStorage.getItem('kinojoPreferredView') || ''; } catch (error) {}

  function isMobileDevice() {
    var ua = navigator.userAgent || navigator.vendor || '';
    var uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    var coarsePointer = false;
    try { coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (error) {}
    var narrow = window.innerWidth > 0 && window.innerWidth <= 820;
    return uaMobile || (coarsePointer && narrow);
  }

  var isMobile = preferredView === 'mobile' || (preferredView !== 'desktop' && isMobileDevice());
  html.classList.toggle('kinojo-device-mobile', isMobile);
  html.classList.toggle('kinojo-device-desktop', !isMobile);

  var currentPath = window.location.pathname.replace(/\\/g, '/');
  var isInsideMobile = /\/(mobile|m)(\/|$)/.test(currentPath);
  var isInsideDesktop = /\/desktop(\/|$)/.test(currentPath);

  var routerScript = document.currentScript;
  var mobilePath = routerScript && routerScript.getAttribute('data-mobile-path');
  if (!mobilePath || isInsideMobile || isInsideDesktop) return;

  var explicitOnly = routerScript.hasAttribute('data-mobile-explicit');
  if (explicitOnly ? forcedView !== 'mobile' : !isMobile) return;

  var target = new URL(mobilePath, window.location.href);
  target.search = window.location.search || '';
  target.hash = window.location.hash || '';

  if (target.href !== window.location.href) {
    window.location.replace(target.href);
  }
})();
