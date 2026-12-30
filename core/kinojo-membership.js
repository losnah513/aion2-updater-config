// The static site owns navigation. Only a successful server response opens member UI.
(() => {
  'use strict';
  const shield = document.getElementById('member-page-shield');
  const home = location.pathname.startsWith('/m/') ? '/m/' : '/';
  const key = 'kinojo_login_session_v1';
  let verified = '', leaving = false, finish;
  const ready = new Promise(resolve => { finish = resolve; });
  function stored() {
    try { return JSON.parse(localStorage.getItem(key))?.token || ''; }
    catch { return ''; }
  }
  function active() {
    return !!verified && verified === stored() && !leaving;
  }
  function hide() {
    if (shield) shield.disabled = false;
  }
  function clear() {
    const changed = !!verified;
    verified = '';
    hide();
    if (changed) window.dispatchEvent(new Event('kinojo:membership'));
    if (!shield || leaving) return;
    leaving = true;
    finish(false);
    if (window.frameElement?.hasAttribute('data-kinojo-content') && parent.KinojoBgmNavigation?.navigate(home)) return;
    location.replace(home);
  }
  function confirmed(session) {
    if (leaving || !session?.serverSession || !session.token || stored() !== session.token) return;
    const changed = verified !== session.token;
    verified = session.token;
    if (shield && !shield.disabled) {
      shield.disabled = true;
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    }
    finish(true);
    if (changed) window.dispatchEvent(new Event('kinojo:membership'));
  }
  async function requireMember() {
    if (!active() && !(await ready)) throw new Error('로그인이 필요합니다.');
    if (!active()) throw new Error('로그인이 필요합니다.');
  }
  window.KinojoMembership = Object.freeze({active, confirmed, clear, requireMember, protectedPage:!!shield});
  if (shield) {
    if (!stored()) clear();
    // A failed or stalled restore must never reveal the document.
    setTimeout(() => { if (!active()) clear(); }, 20000);
    addEventListener('pagehide', hide);
  }
  addEventListener('kinojo:auth-changed', () => {
    if (!stored() || (verified && !active())) clear();
  });
  addEventListener('storage', event => {
    if (event.key !== null && event.key !== key) return;
    if (!stored()) clear();
    else if (!active()) {
      if (verified) clear();
      if (!leaving) window.KinojoAuth?.restoreMembership?.();
    }
  });
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (!stored()) return clear();
    window.KinojoAuth?.restoreMembership?.();
  });
})();
