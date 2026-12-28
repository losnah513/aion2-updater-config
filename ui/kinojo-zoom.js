// Block document zoom, leaving board and tree scale controls in charge.
(()=>{
 const stop=e=>{if(e.cancelable)e.preventDefault()};
 const opts={capture:true,passive:false};
 window.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&(['+','=','-','0','_'].includes(e.key)||['NumpadAdd','NumpadSubtract','Numpad0'].includes(e.code)))stop(e);
 },opts);
 window.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)stop(e)},opts);
 window.addEventListener('gesturestart',stop,opts);
 window.addEventListener('gesturechange',stop,opts);
 window.addEventListener('touchmove',e=>{if(e.touches.length>1)stop(e)},opts);
 const style=document.createElement('style');
 style.textContent='html{touch-action:pan-x pan-y}';
 document.head.append(style);
})();
