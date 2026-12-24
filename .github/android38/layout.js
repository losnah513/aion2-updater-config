 const formats=[[390,844],[844,390],[344,850],[850,344],[768,896],[896,768]];
 let format=-1;
 function fitTour(){
  if(!el.isConnected||!el.clientWidth||!el.clientHeight)return;
  const w=el.clientWidth,h=el.clientHeight,short=Math.min(w,h),ratio=short/Math.max(w,h);
  const wide=w>h,fold=short>550&&ratio>.72;
  const slim=!fold&&(ratio<.43||(/SM-F9[0-9]/i.test(navigator.userAgent)&&short<=380));
  const next=(fold?4:slim?2:0)+Number(wide);
  if(format!==next){
   format=next;
   const [x,y]=formats[next];
   el.classList.toggle('wide',wide);
   el.classList.toggle('fold',fold);
   el.style.setProperty('--ratio',String(x/y));
   get('[data-kind="schedule"] img').src='guide-list-'+next+'.webp';
   get('[data-kind="lock"] img').src='guide-lock-'+next+'.webp';
   get('[data-kind="banner"] img').src='guide-banner.webp';
  }
  down=null;
  go(index,false);
 }
 const observer=new ResizeObserver(fitTour);
