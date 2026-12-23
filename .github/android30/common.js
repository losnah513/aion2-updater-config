let refreshScreen,screenTimer;
function progress(label){
 clearTimeout(screenTimer);
 if(!refreshScreen){
  refreshScreen=document.createElement('dialog');
  refreshScreen.id='appProgress';
  refreshScreen.setAttribute('aria-labelledby','progressLabel');
  refreshScreen.innerHTML='<img width="68" height="68" alt="" src="ICON"><strong id="progressLabel" role="status"></strong><progress aria-labelledby="progressLabel"></progress><span>끝나면 보던 화면으로 돌아가요.</span>';
  refreshScreen.addEventListener('cancel',e=>e.preventDefault());
  document.body.append(refreshScreen);
 }
 refreshScreen.querySelector('strong').textContent=label;
 if(!refreshScreen.open)refreshScreen.showModal();
 screenTimer=setTimeout(()=>finishProgress('반영이 늦어져요. 다음에 다시 확인할게요.'),12000)
}
function finishProgress(error){
 clearTimeout(screenTimer);refreshScreen?.close();if(error)toast(error)
}
function announceCalendar(){
 if(refreshScreen?.open||document.hidden)return;
 progress('최신 시간표를 반영하고 있어요');
 clearTimeout(screenTimer);screenTimer=setTimeout(finishProgress,650)
}
