/*
 * KINOJO device router
 * - PC에서는 모바일 링크를 같은 PC 페이지로 연다.
 * - 모바일 기기의 PC 화면 설정은 세션 동안 유지한다.
 */
(function () {
  'use strict';

  var location = window.location;
  var currentPath = location.pathname;
  var mobilePrefix = /^\/m(?=\/|$)/;
  var isInsideMobile = mobilePrefix.test(currentPath);
  var ua = navigator.userAgent || navigator.vendor || '';
  var isIPad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  var isMobileDevice = isIPad || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  var isMobile = isMobileDevice;

  if (isMobileDevice && !isInsideMobile) {
    var params = new URLSearchParams(location.search);
    var forcedView = params.get('view') || params.get('device');
    var preferredView = forcedView === 'pc' ? 'desktop' : forcedView;

    try {
      if (preferredView === 'desktop' || preferredView === 'mobile') {
        sessionStorage.setItem('kinojoPreferredView', preferredView);
      } else {
        preferredView = sessionStorage.getItem('kinojoPreferredView');
      }
    } catch (error) {}
    isMobile = preferredView !== 'desktop';
  }

  var html = document.documentElement;
  html.classList.toggle('kinojo-device-mobile', isMobile);
  html.classList.toggle('kinojo-device-desktop', !isMobile);

  if (isInsideMobile) {
    if (!isMobileDevice) {
      var desktopTarget = new URL(location.href);
      desktopTarget.pathname = currentPath.replace(mobilePrefix, '') || '/';
      location.replace(desktopTarget.href);
    }
    return;
  }

  var routerScript = document.currentScript;
  var mobilePath = routerScript && routerScript.getAttribute('data-mobile-path');
  if (!isMobile || !mobilePath || /\/desktop(?:\/|$)/.test(currentPath)) return;

  var target = new URL(mobilePath, location.href);
  target.search = location.search;
  target.hash = location.hash;
  if (target.href !== location.href) location.replace(target.href);
})();
