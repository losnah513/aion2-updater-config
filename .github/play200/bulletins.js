function bulletin(){
 const value=JSON.parse(Kino.bulletin());
 return value;
}
function updateBulletinPanel(){
 if(shade.hidden)return;
 const label=sheet.querySelector('[data-a="bulletins"] span');
 const panel=sheet.querySelector('#kjBulletin');
 if(!label&&!panel)return;
 const item=bulletin();
 if(label)label.textContent='콘텐츠 '+item.revision;
 if(panel){
  const focus=panel.contains(document.activeElement);
  panel.innerHTML=renderBulletin(item);
  if(focus)panel.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
 }
}
window.addEventListener('kinojo:bulletin',updateBulletinPanel);
function renderBulletin(item){
  const status={checking:'새 콘텐츠 확인 중…',current:'최신 콘텐츠예요.',updated:'새 콘텐츠를 적용했어요.',offline:'확인하지 못했어요. 저장된 내용을 보여드려요.'};
  return '<div class="settingsIntro"><small>KINOJO　/　콘텐츠 '+item.revision+'</small><h2 style="overflow-wrap:anywhere">'+esc(item.title)+'</h2><p style="overflow-wrap:anywhere">'+esc(item.notice)+'</p></div>'+
   '<div style="padding:0 6px;overflow-wrap:anywhere"><strong>사용 팁</strong><p>'+esc(item.tip)+'</p></div>'+
   '<p role="status" class="hint">'+(status[item.status]||'앱을 열거나 돌아오면 새 콘텐츠를 확인해요.')+'</p>'+
   B('콘텐츠 다시 확인','bulletinCheck','primary wide',item.status==='checking'?'disabled':'');
}
function showBulletin(manual=false){
 if(manual){Kino.refreshBulletin();return}
 settingsPage('공지와 사용 팁','<div id="kjBulletin">'+renderBulletin(bulletin())+'</div>');
}
