let accountOpen=false,signed=false;
function updateLogin(){
  const btn=$('#kjLogin');
  if(btn)btn.textContent=accountOpen?'닫기':signed?'내 정보':'로그인';
}
window.kjStatus=value=>{
  if(value==='close'){
    if(!accountOpen)return;
    accountOpen=false;
    panelLayout();
  }else signed=value==='signed';
  updateLogin();
};
function panelLayout(){
 const area=$('nav').getBoundingClientRect().top/innerHeight;
 Kino.panel(shade.hidden?(accountOpen?3:page):0,Math.min(1,Math.max(0,area)));
}
function renderHeader(brand,tools){
 const head=$('header');
 if(!head.children.length)head.innerHTML=brand+'<div class="right"><div id="kjTools"></div><button type="button" id="kjLogin"></button></div>';
 const badge=head.querySelector('.badge');
 if(badge&&Kino.ready())badge.textContent='업데이트';
 const info=$('#kjTools');
 if(page)info.textContent=navs[page];
 else info.innerHTML=tools;
 $('#kjLogin').onclick=()=>{
   accountOpen=!accountOpen;
   updateLogin();
   panelLayout();
 };
 updateLogin();
}
