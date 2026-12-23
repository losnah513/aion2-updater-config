const {chromium}=require('playwright'),fs=require('fs');
(async()=>{let b=await chromium.launch({channel:'chrome',args:['--no-sandbox']});
for(let x of ['ranking','legion-tree','legion-roster']){
let p=await b.newPage({hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 15; Mobile) Chrome/130.0 Mobile Safari/537.36',viewport:{width:808,height:760}});
await p.route('**/*',r=>{let u=new URL(r.request().url()),f='.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'');if(u.hostname=='localhost'&&fs.existsSync(f))return r.fulfill({path:f});if(/\.(js|css)$/.test(f))console.log(f);return r.abort()});
await require('./tests/helpers/visitor-traffic').isolatePlaywrightPage(p);
p.on('pageerror',e=>console.log(e.message.slice(0,95)));
await p.goto('http://localhost/m/'+x+'/');await p.waitForTimeout(400);
await p.evaluate(()=>document.body.classList.remove('kinojo-page-booting'));
await p.evaluate(()=>{
const fill={treeName:'키나노동조합',treeMeta:'34명 · 3단계',treeStat:'본캐 27 · 부캐 7',rosterTitle:'키나노동조합',rosterCount:'34명',legionTreePrevName:'깡',legionTreeNextName:'낮'};
for(const [id,v] of Object.entries(fill))if(document.getElementById(id))document.getElementById(id).textContent=v;
});
for (const width of [320,344,355,365,370,375,360,390,430,600,690,760,768,808,850,884,960,1000,1024]){
await p.setViewportSize({width,height:width===884?380:760});
await p.waitForTimeout(150);
const corners=await p.evaluate(()=>[...document.querySelectorAll('.legion-bar .v3-seg,.legion-bar summary,.legion-bar .v3-search,.legion-bar .v3-chip,.legion-tree-viewer,.roster-viewer,.legion-tree-viewer-nav,.roster-legion-nav,.ranking-scroll-box,.legion-bar .v3-thumb')].filter(e=>e.offsetWidth).map(e=>[e.className,parseFloat(getComputedStyle(e).borderTopLeftRadius)]));
if(!corners.length||corners.some(v=>!v[1]))throw Error(JSON.stringify(corners));
if(width===344) console.log('CORNERS',x,JSON.stringify(corners));
const data=await p.evaluate(()=>{
const q=s=>document.querySelector(s),bar=q('.legion-bar'),viewer=q('.ranking-workspace,.roster-viewer,.legion-tree-viewer');
const rect=e=>e.getBoundingClientRect(), r=rect(bar);
const controls=[...bar.querySelectorAll('button,summary,input,.tree-title,.roster-title')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility==='visible'&&!e.closest('.v3-chips,.kinojo-page-filter-panel'));
const bad=controls.filter((e,i)=>{const a=rect(e);return a.left<r.left-1||a.right>r.right+1||a.bottom>r.bottom+1||controls.slice(i+1).some(b=>{const z=rect(b);return Math.min(a.right,z.right)-Math.max(a.left,z.left)>1&&Math.min(a.bottom,z.bottom)-Math.max(a.top,z.top)>1})}).map(e=>e.id||e.innerText);
const active=q('.legion-bar .v3-thumb,.legion-bar .v3-go:enabled');
if(active&&!getComputedStyle(active).backgroundImage.includes('data:image'))bad.push('stars');
if(r.top!==q('.kinojo-topbar').getBoundingClientRect().bottom)bad.push('gap');
return [Math.round(r.top),Math.round(r.height),Math.round(rect(viewer).top-r.bottom),document.documentElement.scrollWidth-innerWidth,bad,controls.map(e=>e.id||e.innerText).join('/')];
});
console.log('CHECK',x,width,JSON.stringify(data));if(data[2]>1||data[3]>0||data[4].length)process.exitCode=1;
}
await p.setViewportSize({width:344,height:760});
if(x==='ranking'){await p.locator('[data-mobile-mode=PVP]').evaluate(e=>e.click());console.log('MODE',await p.locator('#rankingBoard').getAttribute('data-mobile-mode'))}
await p.evaluate(x=>{
const host=document.createElement('header');host.dataset.persistentBar='';document.body.classList.add('kinojo-content-host');document.body.prepend(host);
const frame=document.createElement('iframe');frame.setAttribute('data-kinojo-content','');frame.src='/m/'+x+'/';frame.width=344;document.body.append(frame);
},x);
const child=p.frameLocator('iframe[data-kinojo-content]').locator('.legion-bar');
await child.waitFor({state:'attached',timeout:4000});
console.log('EMBED',x,await child.evaluate(e=>[getComputedStyle(e).visibility,e.getBoundingClientRect().top,e.offsetHeight]));
await p.close()}
const d=await b.newPage({hasTouch:true,isMobile:true,viewport:{width:344,height:780}});
await d.route('**/*',r=>{const u=new URL(r.request().url()),f='.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'');return u.hostname==='localhost'&&fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
await require('./tests/helpers/visitor-traffic').isolatePlaywrightPage(d);
await d.goto('http://localhost/daevanion/',{waitUntil:'domcontentloaded'});
for(const width of [320,344,390,640,760,808,884,1024,1366]){
 await d.setViewportSize({width,height:width===884?380:760});
 const sizes=await d.evaluate(()=>['#dvMine','#search','#submit','.panels section','.panelToggle','.board','.stage','#mode','#points'].map(s=>parseFloat(getComputedStyle(document.querySelector(s)).borderTopLeftRadius)));
 console.log('DAE',width,JSON.stringify(sizes));if(sizes.some(v=>!v))process.exitCode=1;
}
await b.close()})()
