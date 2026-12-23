(() => {
  document.querySelector('#search').addEventListener('submit',()=>document.querySelector('#character').blur());
  window.visualViewport?.addEventListener('resize',()=>{
    const field=document.activeElement;
    if(field?.matches('input:focus'))field.scrollIntoView({block:'nearest'});
  });
})();
