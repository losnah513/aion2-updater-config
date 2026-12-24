const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert');
const out='site-shots/';fs.mkdirSync(out,{recursive:true});
console.log('ROUTES',require('child_process').execSync("git ls-files '*index.html' 'pages/*.html'|grep -vE 'android|vendor|dist|test|archive|backup'").toString().split('\n').join(' '));
(async()=>{
const b=await chromium.launch({channel:'chrome'});
const routes={home:'',hof:'hof/',sanctuary:'sanctuary/',schedule:'sanctuary/?view=schedule',alert:'alert/',admin:'admin/',roster:'legion-roster/',about:'pages/about.html',terms:'pages/terms.html',privacy:'pages/privacy.html',contact:'pages/contact.html'};
const names=['sanctuary'];
async function shot(name,m){
const width=m?390:1440,height=m?844:900,id=(m?'mobile-':'pc-')+name;
const p=await b.newPage({locale:'ko-KR',viewport:{width,height},...(m?{hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 15; Mobile) Chrome/130.0 Mobile Safari/537.36'}:{})});
try{
await p.route('**/*',r=>{
const q=r.request(),u=new URL(q.url()),f='.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':'');
if(u.hostname==='kinojo.info'&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});
if(name!=='admin'&&u.hostname.endsWith('.supabase.co')){
if(/\/rpc\/kinojo_web_(get_hof_display_v301|get_hof_family_rankings_v541|get_sanctuary_master|roster_list_v465|get_legion_tree|legion_tree_server_reference_v372)$/.test(u.pathname))return r.continue();
if(u.pathname.endsWith('/functions/v1/sanctuary-management')&&['bootstrap','month','revision'].includes(q.postDataJSON()?.action))return r.continue();
if(q.resourceType()==='image'&&u.pathname.startsWith('/storage/v1/object/public/'))return r.continue();
if(!/bgm|visitor|visit_summary|notice_groups|banner-media/.test(u.pathname))console.log('SKIP',name,u.pathname.slice(0,75));
}
if(q.resourceType()==='image'&&u.hostname.endsWith('playnccdn.com'))return r.continue();
return r.abort()});
await require('./tests/helpers/visitor-traffic').isolatePlaywrightPage(p);
p.on('pageerror',e=>console.log('ERR',id,e.message.slice(0,100)));
await p.goto('https://kinojo.info/'+(m&&!routes[name].startsWith('pages/')&&name!=='alert'?'m/':'')+routes[name],{waitUntil:'domcontentloaded'});
const sel={home:'#homeRecords tr',hof:'.hof-ranking-table tr',sanctuary:'[data-sanctuary-scope]',schedule:'[data-sanctuary-scope]',roster:'.roster-option'}[name];
if(sel)await p.locator(sel).first().waitFor({state:'attached',timeout:35000}).catch(()=>console.log('WAIT',id));
await p.waitForTimeout(sel?1800:650);
if(['admin','sanctuary','hof','about'].includes(name)&&!m)console.log('DOM',id,await p.evaluate(()=>[...document.querySelectorAll('button, .card,.hof-scroll-box,.sanctuary-management-content')].filter(e=>e.offsetWidth&&e.closest('main,.kinojo-page-heading,.admin-access-block')&&!e.closest('.kinojo-topbar')).slice(0,15).map(e=>[e.id||e.className||e.innerText.slice(0,5),getComputedStyle(e).borderRadius].join(':')).join('|')));
console.log('PAGE',id,new URL(p.url()).pathname,await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').slice(65,165)));
await p.screenshot({path:out+id+'.png',timeout:12000});
for(const w of (m?[390,344,808,884]:[1440,1024,1280,1920])){
await p.setViewportSize({width:w,height:w===884?420:height});await p.waitForTimeout(160);
const metrics=await p.evaluate(()=>{
const links=[...document.querySelectorAll('link[data-page-theme]')];
const nodes=[...document.querySelectorAll('main,section,article,button,.kinojo-page-heading,.card,.hof-scroll-box,.roster-viewer')].filter(x=>x.offsetWidth);
const pos=()=>nodes.map(x=>[x.offsetTop,x.offsetLeft,x.offsetWidth,x.offsetHeight].join(','));
const before=pos();links.forEach(l=>l.sheet.disabled=true);const prev=pos(),overflow=document.documentElement.scrollWidth-innerWidth;links.forEach(l=>l.sheet.disabled=false);
const diff=nodes.filter((x,i)=>before[i]!==prev[i]);
const star=[...document.querySelectorAll('button,.v3-thumb,.apple,.kinojo-page-filter summary')].filter(e=>e.offsetWidth&&getComputedStyle(e).backgroundImage.includes('data:image/svg')).length;
return [document.documentElement.scrollWidth-innerWidth,overflow,diff.length,star,links.length,diff[0]?.className||''];
});console.log('BOX',id,w,JSON.stringify(metrics));
}
await p.setViewportSize({width,height});await p.waitForTimeout(300);
if(name==='schedule'){
await p.locator('#sanctuaryManagementMonthlySchedule').click({timeout:3000});
await p.locator('[data-sanctuary-month-shift]').first().waitFor({timeout:14000});await p.waitForTimeout(900);
await p.screenshot({path:out+id+'-month.png'});
}
if(name==='sanctuary'){
for(let i of [2,3,4]){
await p.locator('#sanScope button').nth(i).click({timeout:3000});
await p.locator('.sanctuary-management-force-card').first().waitFor({timeout:8000}).catch(()=>{});await p.waitForTimeout(1100);
console.log('TEAM',id,i,await p.locator('.sanctuary-management-team-card').count(),await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').slice(70,139)));
await p.screenshot({path:out+id+'-team'+i+'.png'});
if(await p.locator('.team-detail').first().isVisible()){
await p.locator('.team-detail').first().click({timeout:3000});await p.waitForTimeout(800);
if(m){await p.mouse.move(1,1);await p.locator('.sanctuary-management-force-carousel').first().evaluate(e=>e.scrollIntoView({block:'start'}));await p.waitForTimeout(1500)}console.log('DETAIL',id,await p.locator('.team-detail').first().evaluate(e=>[e.textContent,getComputedStyle(e).borderRadius,getComputedStyle(e).backgroundImage.includes('data:image')]));await p.screenshot({path:out+id+'-detail.png'});break;}
if(await p.locator('.sanctuary-management-force-card').count())break;
}
}
if(name==='home'){
await p.locator('.kinojo-directory-list a[href*="legion-roster"]').click({timeout:3500});
const f=p.frameLocator('iframe[data-kinojo-content]');
await f.locator('.roster-option').first().waitFor({timeout:25000});await p.waitForTimeout(650);
await p.screenshot({path:out+id+'-roster-nav.png'});
}
if(name==='alert'){await p.setViewportSize({width,height});await p.locator('#iosTab').click({timeout:2000});await p.waitForTimeout(750);await p.screenshot({path:out+id+'-ios.png'})}
if(name==='hof'||name==='roster'){await p.setViewportSize({width,height});const s=p.locator('.kinojo-page-filter summary').first();if(await s.isVisible()){await s.click({timeout:3000});await p.waitForTimeout(400);await p.screenshot({path:out+id+'-filter.png'})}}
}finally{await p.close()}
}
try{const tasks=names.flatMap(n=>[false,true].map(m=>[n,m]));await Promise.all(Array.from({length:3},async()=>{while(tasks.length){const t=tasks.shift();try{await shot(...t)}catch(e){console.log('FAIL',t,e.message.slice(0,140));process.exitCode=1}}}))}finally{await b.close()}
})()
