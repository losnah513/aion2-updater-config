const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert');
(async()=>{
fs.mkdirSync('pc-shots',{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try{
for(const name of ['ranking','legion-tree','legion-roster']){
 const p=await browser.newPage({viewport:{width:1440,height:900},locale:'ko-KR'});
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),f='.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'');
  if(u.hostname==='kinojo.info'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
  if(false&&u.hostname.endsWith('.supabase.co')&&/\/rpc\/kinojo_web_(get_legion_ranking|get_legion_tree|roster_list_v465|legion_tree_server_reference_v372)$/.test(u.pathname))return r.continue();
  if(r.request().resourceType()==='image'&&u.hostname.endsWith('playnccdn.com'))return r.continue();
  return r.abort();
 });
 await require('./tests/helpers/visitor-traffic').isolatePlaywrightPage(p);
 p.on('response',r=>{if(r.url().includes('/rpc/'))console.log('RPC',new URL(r.url()).pathname,r.status())});p.on('requestfailed',r=>{if(r.url().includes('/rpc/'))console.log('RPCfail',new URL(r.url()).pathname,r.failure()?.errorText)});
 p.on('pageerror',e=>console.log(name,e.message.slice(0,100)));
 await p.goto('https://kinojo.info/'+name+'/',{waitUntil:'domcontentloaded'});
 const sel={ranking:'.ranking-row','legion-tree':'.legion-tree-role-plate','legion-roster':'.roster-option'}[name];
 if(sel)await p.locator(sel).first().waitFor({timeout:500}).catch(()=>console.log('no rows',name));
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
 await p.evaluate(to=>{let a=document.createElement('a');a.href='/'+to+'/';document.body.append(a);a.id='nav-test';a.style='display:block;position:fixed;left:0;top:0;width:40px;height:40px;z-index:2147483647;';},to);
 await p.locator('#nav-test').click({timeout:2000});
 await p.waitForTimeout(1200);
 const child=p.frames().find(f=>f!==p.mainFrame()&&f.url().includes('/'+to+'/'));
 console.log('NAV',name,to,!!child);
 assert(child);assert(await child.locator('.kinojo-page-heading summary').first().isVisible());
 }
 await p.close();
}
for(const name of ['ranking','legion-tree','legion-roster']){
const p=await browser.newPage({hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 15; Mobile) Chrome/130.0 Mobile Safari/537.36',viewport:{width:344,height:740}});
await require('./tests/helpers/visitor-traffic').isolatePlaywrightPage(p);
await p.route('**/*',r=>{const u=new URL(r.request().url()),f='.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'');return u.hostname==='localhost'&&fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
await p.goto('http://localhost/m/'+name+'/');
for(const width of [344,390,808,884]){
await p.setViewportSize({width,height:740});await p.waitForTimeout(300);
const m=await p.evaluate(()=>{const e=document.querySelector('.legion-bar .v3-thumb,.legion-bar .v3-go:enabled');return [document.documentElement.scrollWidth-innerWidth,e?getComputedStyle(e).backgroundImage.includes('data:image'):null]});
console.log('MOBILE',name,width,m);assert(m[0]<=0&&m[1]!==false)
}
}
}finally{await browser.close()}
})()
