const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const p=await browser.newPage();
    for(const path of ['index.html','home.html','hof/index.html','ranking/index.html','legion-tree/index.html','legion-roster/index.html','sanctuary/index.html']){
      const html=fs.readFileSync(path,'utf8');
      for(const file of ['public-shell','pc-banners'])assert.ok(html.includes('kinojo-'+file+'.css?')&&html.includes('frame=2026121602'));
    }
    await p.setContent('<body class="kinojo-shell-page" style="margin:0"><div data-home-bgm></div><div class="kinojo-page-grid"><div class="kinojo-page-content" style="height:2400px"></div>'+['left','right'].map(s=>'<aside class="kinojo-pc-banner-slot is-'+s+'" data-kinojo-pc-banner-state="rendered"><a class="kinojo-pc-banner-media"></a></aside>').join('')+'</div></body>');
    for(const file of ['public-shell','pc-banners'])await p.addStyleTag({path:'ui/kinojo-'+file+'.css'});
    for(const [width,height] of [[1600,760],[1920,910],[2560,1000]]){
      await p.setViewportSize({width,height});
      const read=()=>p.evaluate(()=>[...document.querySelectorAll('.kinojo-page-content,.kinojo-pc-banner-media')].map(n=>n.getBoundingClientRect().toJSON()));
      const [main,l,r]=await read();
      console.log(width,main.width,l.width,l.y);
      assert.ok(Math.abs(main.left+main.right-width)<1&&main.width>=1240);
      assert.ok(l.width>0&&l.width===r.width&&l.top===r.top);
      assert.ok(Math.abs(l.left+l.right-main.left)<1&&Math.abs(r.left+r.right-main.right-width)<1);
      assert.ok(Math.abs(l.top+l.bottom-height)<1&&l.top>=71);
      if(width===1920)assert.ok(l.width>265);
      await p.evaluate(()=>window.scrollTo(0,500));
      assert.deepEqual((await read()).slice(1),[l,r]);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
