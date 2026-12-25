// Shared by the two app panels. Leave native scrolling and pinch zoom alone.
// Only a completed tap may activate the existing lookup button.
function bindPreviewLookup(root, enabled, trigger, header) {
  let tap;
  const cancel = () => { tap = null; };
  const outsideHeader = e => !header || !header.contains(e.target);
  root.addEventListener('pointerdown', e => {
    cancel();
    if (enabled() && outsideHeader(e) && e.isPrimary && e.button === 0)
      tap = {id:e.pointerId, x:e.clientX, y:e.clientY, time:e.timeStamp};
  }, true);
  function track(e) {
    if (!tap || tap.id !== e.pointerId || Math.hypot(e.clientX-tap.x,e.clientY-tap.y) > 8) cancel();
  }
  root.addEventListener('pointermove', track, true);
  root.addEventListener('pointerup', e => {
    track(e);
    if (tap && e.timeStamp-tap.time < 500) tap.finished = true;
    else cancel();
  }, true);
  for (const event of ['pointercancel','contextmenu','wheel']) root.addEventListener(event,cancel,{capture:true,passive:true});
  window.addEventListener('scroll',cancel,true);
  root.shadowRoot?.addEventListener('scroll',cancel,true);
  root.addEventListener('click', e => {
    const valid = tap?.finished && e.timeStamp-tap.time < 850;
    cancel();
    if (valid && enabled() && outsideHeader(e) && !document.querySelector('dialog[open]')) trigger.click();
  });
}

// Resolve the server on every submit, including after returning to an open tab.
function bindAlertServer(input) {
  const saved = () => {
    try {
      const name = location.pathname.startsWith('/app/')
        ? JSON.parse(localStorage.getItem('kj:prefs'))?.server
        : window.kjAlertServer;
      return typeof name === 'string' && /^[가-힣]{1,12}$/.test(name) ? name : '';
    } catch { return ''; }
  };
  function hint() {
    const name = saved();
    input.placeholder = name ? '캐릭터명 · '+name : '캐릭터명[서버]';
    input.setAttribute('aria-label', name ? '캐릭터명, 기본 서버 '+name+'. 다른 서버는 캐릭터명[서버]로 입력' : '캐릭터명[서버]');
  }
  hint();
  window.addEventListener('kj-alert-server',hint);
  document.getElementById('kjSwitch')?.addEventListener('click',hint,true);
  input.addEventListener('focus',hint);
  // Run before the existing modal and form validators. A fully qualified
  // query, including one from the account picker, keeps its original server.
  document.addEventListener('submit',event=>{
    if (event.target !== input.form) return;
    const name = input.value.normalize('NFKC').trim(), server = saved();
    if (server && /^[가-힣a-zA-Z0-9]{1,20}$/.test(name)) {
      input.value = name+'['+server+']';
      input.setCustomValidity('');
    }
  },true);
}
