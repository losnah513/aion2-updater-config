function bulletin(){
 const value=JSON.parse(Kino.bulletin());
 return value;
}
let bulletinPoll;
function showBulletin(manual=false){
 clearTimeout(bulletinPoll);
 if(manual)Kino.refreshBulletin();
 const render=()=>{
  const item=bulletin();
  const status={checking:'새 콘텐츠 확인 중…',current:'최신 콘텐츠예요.',updated:'새 콘텐츠를 적용했어요.',offline:'확인하지 못했어요. 저장된 내용을 보여드려요.'};
  return '<div class="settingsIntro"><small>KINOJO　/　콘텐츠 '+item.revision+'</small><h2 style="overflow-wrap:anywhere">'+esc(item.title)+'</h2><p style="overflow-wrap:anywhere">'+esc(item.notice)+'</p></div>'+
   '<div style="padding:0 6px;overflow-wrap:anywhere"><strong>사용 팁</strong><p>'+esc(item.tip)+'</p></div>'+
   '<p role="status" class="hint">'+(status[item.status]||'앱을 실행하면 새 콘텐츠를 확인해요.')+'</p>'+
   B('콘텐츠 다시 확인','bulletinCheck','primary wide',item.status==='checking'?'disabled':'');
 };
 settingsPage('공지와 사용 팁','<div id="kjBulletin">'+render()+'</div>');
 const panel=document.getElementById('kjBulletin');
 const poll=()=>{
  if(!panel.isConnected||shade.hidden)return;
  if(bulletin().status==='checking'){bulletinPoll=setTimeout(poll,400);return}
  panel.innerHTML=render();
 };
 if(bulletin().status==='checking')bulletinPoll=setTimeout(poll,400);
 else poll();
}
