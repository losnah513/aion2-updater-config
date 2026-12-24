const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert');
(async()=>{
fs.mkdirSync('pc-shots',{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try{
for(const name of ['ranking','legion-tree','legion-roster','arcana','daevanion']){
 const p=await browser.newPage({viewport:{width:1440,height:900},locale:'ko-KR'});
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),f='.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'');
  if(u.hostname==='kinojo.info'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
  if(u.hostname.endsWith('.supabase.co')&&/\/rpc\/kinojo_web_(get_legion_ranking|get_legion_tree|roster_list_v465|legion_tree_server_reference_v372)$/.test(u.pathname))return r.continue();
  if(r.request().resourceType()==='image'&&u.hostname.endsWith('playnccdn.com'))return r.continue();
  return r.abort();
 });
 await require('./tests/helpers/visitor-traffic').isolatePlaywrightPage(p);
 p.on('response',r=>{if(r.url().includes('/rpc/'))console.log('RPC',new URL(r.url()).pathname,r.status())});p.on('requestfailed',r=>{if(r.url().includes('/rpc/'))console.log('RPCfail',new URL(r.url()).pathname,r.failure()?.errorText)});
 p.on('pageerror',e=>console.log(name,e.message.slice(0,100)));
 await p.goto('https://kinojo.info/'+name+'/',{waitUntil:'domcontentloaded'});
 const sel={ranking:'.ranking-row','legion-tree':'.legion-tree-role-plate','legion-roster':'.roster-option'}[name];
 if(sel)await p.locator(sel).first().waitFor({timeout:55000}).catch(()=>console.log('no rows',name));
 await p.waitForTimeout(1400);
 console.log('PAGE',name,await p.evaluate(()=>document.body.innerText.slice(0,150).replace(/\s+/g,' ')));
 await p.screenshot({path:'pc-shots/'+name+'.png',timeout:10000});
 if(sel){
 for(let width of [1024,1280,1440,1920]){
 await p.setViewportSize({width,height:width===1024?768:900});await p.waitForTimeout(200);
 const metrics=await p.evaluate(()=>{
 let q=s=>document.querySelector(s),bar=q('.kinojo-page-heading'),view=q('.ranking-scroll-box,.legion-tree-viewer,.roster-viewer'),star=q('.ranking-scope .v3-thumb,.roster-tools .v3-go');
 return [document.documentElement.scrollWidth-innerWidth,bar.offsetHeight,getComputedStyle(view).borderRadius,getComputedStyle(q('summary')).borderRadius,star?getComputedStyle(star).backgroundImage.includes('data:image'):null,document.querySelectorAll('.ranking-panel').length]});
 console.log('METRICS',name,width,metrics);if(metrics[0]>0||metrics[2]!=='16px'||metrics[4]===false)process.exitCode=1;
 }
 await p.setViewportSize({width:1440,height:900});
 await p.locator('.kinojo-page-filter summary').click({timeout:3000});await p.waitForTimeout(450);
 await p.screenshot({path:'pc-shots/'+name+'-filter.png',clip:{x:0,y:0,width:1440,height:410}});
 if(name==='legion-roster'){
 const track=p.locator('.kinojo-filter-switch-track');
 assert.equal(await track.evaluate(e=>getComputedStyle(e).borderRadius),'12px');
 await track.click();await p.waitForTimeout(400);assert(await p.locator('#rosterScope').isChecked());
 }
 const to=name==='ranking'?'legion-tree':name==='legion-tree'?'legion-roster':'ranking';
 await p.evaluate(to=>{let a=document.createElement('a');a.href='/'+to+'/';document.body.append(a);a.click()},to);
 await p.waitForTimeout(1200);
 const child=p.frames().find(f=>f!==p.mainFrame()&&f.url().includes('/'+to+'/'));
 console.log('NAV',name,to,!!child);
 if(child)assert(await child.locator('.kinojo-page-heading summary').first().isVisible());
 }
 await p.close();
}
}finally{await browser.close()}
})()
