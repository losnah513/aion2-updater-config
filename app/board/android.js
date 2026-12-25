// Use the parent WebView for this panel. Legacy inline board used by Android build 32.
let boardFrame;
function boardLayout(visible){
  if(!visible){
    if(boardFrame)boardFrame.hidden=true;
    return;
  }
  if(!boardFrame){
    boardFrame=document.createElement('iframe');
    boardFrame.title='데바니온';
    boardFrame.style.cssText='position:fixed;top:0;left:0;width:100%;border:0;z-index:4;background:#f3f6fc';
    const bytes=Uint8Array.from(atob('__BOARD_BASE64__'),c=>c.charCodeAt(0));
    boardFrame.srcdoc=new TextDecoder().decode(bytes);
    document.body.append(boardFrame);
  }
  boardFrame.hidden=false;
  boardFrame.style.height=$('nav').getBoundingClientRect().top+'px';
}
