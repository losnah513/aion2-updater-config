function mountFeature(w,account,notify){
  const d=w.document,auth=w.KinojoAuth;
  if(!auth||w.kjMounted)return;
  w.kjMounted=true;
  const css=d.createElement('style');
  css.textContent='html body.kinojo-shell-page{padding-top:0!important;--kinojo-topbar-height:0px}html body .kinojo-topbar{display:none!important}html body input[type=text],html body input[type=search],html body input:not([type]){font-size:16px!important}';
  d.head.append(css);
  d.body.style.setProperty('padding-top','0px','important');
  d.body.style.setProperty('--kinojo-topbar-height','0px','important');
  d.querySelector('.arcana-workspace-header')?.style.setProperty('top','0px','important');
  const status=()=>notify(auth.isLoggedIn()?'signed':'guest');
  w.addEventListener('kinojo:auth-changed',status);
  status();
  if(!account)return;
  css.textContent+='body>*:not(#kjAccount,#kinojoLoginModal,script,style,link){display:none!important}#kjAccount{display:grid;justify-items:center;gap:16px;padding:30px 8px}#kjAccount button{padding:10px 18px;border-radius:10px;background:#edf4ff;color:#1549ae}';
  const box=d.createElement('div');
  box.id='kjAccount';
  d.body.append(box);
  const refresh=w.kinoRefreshSession;
  function render(){
    const logged=auth.isLoggedIn();
    box.replaceChildren();
    const title=d.createElement('strong'),button=d.createElement('button');
    title.textContent=logged?(auth.getAccount()?.mainCharacter||'내 계정'):'KINOJO';
    button.textContent=logged?'로그아웃':'로그인';
    button.onclick=()=>logged?d.getElementById('kinojoLogoutBtn')?.click():auth.openLoginModal();
    box.append(title,button);
  }
  w.addEventListener('kinojo:auth-changed',render);
  let pending=false;
  w.kinoRefreshSession=()=>{
    refresh?.();
    render();
    if(!auth.isLoggedIn()){
      auth.openLoginModal();
      const modal=d.getElementById('kinojoLoginModal');
      if(modal&&!pending){
        pending=true;
        const observer=new w.MutationObserver(()=>{
          if(modal.classList.contains('open'))return;
          observer.disconnect();pending=false;notify('close');
        });
        observer.observe(modal,{attributes:true,attributeFilter:['class']});
      }
    }
  };
  w.kinoRefreshSession();
}
