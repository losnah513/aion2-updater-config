const fs=require('node:fs');
const read=file=>fs.readFileSync('app/board/'+file,'utf8').replace(/\r\n/g,'\n');
module.exports=function shell(src,ios){
 const stars=read('accent.css').replace(/\.dv :is\([^)]+\):enabled/g,'#kjLogin').replace(/^\.dv .*$/gm,'');
 const css='/* shell */\n'+read('shell.css')+stars+'/* end shell */';
 const script='// shell\n'+(ios?read('feature.js')+'\n':'')+read('shell.js')+'\n// end shell';
 if(src.includes('/* shell */'))return src.replace(/\/\* shell \*\/[\s\S]*?\/\* end shell \*\//,()=>css).replace(/\/\/ shell\n[\s\S]*?\/\/ end shell/,()=>script);
 const start=src.indexOf(ios?'function panelLayout(){':'// Use the parent WebView');
 const end=src.indexOf('new ResizeObserver(panelLayout)',start);
 if(start<0||end<start)throw Error('Panel layout not found');
 src=src.slice(0,start)+script+'\n'+src.slice(end);
 src=src.replace('<body>',()=>'<style>'+css+'</style><body>')
 .replace("if(k==='page'){","if(k==='page'){if(accountOpen){accountOpen=false;updateLogin();panelLayout()}")
 .replace(/ \$\('header'\)\.innerHTML=(.+)\+'<\/div><div class="right">'\+(.+)\+'<\/div>';/, " renderHeader($1+'</div>',$2);");
 if(!src.includes('/* shell */')||!src.includes(' renderHeader('))throw Error('Header not found');
 if(!ios)return src.replaceAll('1.3.4','1.3.5');
 return src.replaceAll('1.0.31','1.0.32')
 .replace("f.title=navs[n]","f.title=navs[n]||'계정'")
 .replace("'./board/'][n]","'./board/','./arcana/'][n]")
 .replace('const d=f.contentDocument;if(!d)return;',`const d=f.contentDocument;if(!d)return;
    mountFeature(f.contentWindow,n===3,v=>window.kjStatus(v));
    d.addEventListener('focusin',()=>{if(!f.hidden)holdLayout()});
    d.addEventListener('focusout',releaseLayout);`)
 .replace(/  frames\[n\]\.style\.setProperty\('--fh'.*/, `  const top=$('header').offsetTop+$('header').offsetHeight;
  frames[n].style.top=top+'px';
  frames[n].style.setProperty('--fh',($('nav').offsetTop-top)+'px')`)
 .replace('new ResizeObserver(panelLayout)',`let heldWidth,releaseTimer;
function holdLayout(){
 clearTimeout(releaseTimer);
 if(heldWidth)return;
 heldWidth=innerWidth;
 app.style.height=app.offsetHeight+'px';
}
function releaseLayout(){
 clearTimeout(releaseTimer);
 releaseTimer=setTimeout(()=>{heldWidth=0;app.style.height='';panelLayout()},350);
}
window.addEventListener('resize',()=>{if(heldWidth&&Math.abs(innerWidth-heldWidth)>40)releaseLayout()});
new ResizeObserver(panelLayout)`);
};
