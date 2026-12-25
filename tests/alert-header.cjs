const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');
const pw=require('playwright');
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost').pathname;
 if(!/^\/app\/[\w./-]*$/.test(url))return res.writeHead(404).end();
 const file=url.slice(1)+(url.endsWith('/')?'index.html':'');
 if(!fs.existsSync(file))return res.writeHead(404).end();
 res.setHeader('Content-Type',file.endsWith('.html')?'text/html;charset=utf-8':file.endsWith('.js')?'application/javascript':'application/octet-stream');
 res.end(file.endsWith('.webmanifest')?fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'):fs.readFileSync(file));
});
server.listen(0,'127.0.0.1',async()=>{
 let b;
 try{
 for(const engine of ['webkit','chromium']){
 b=await pw[engine].launch(engine==='chromium'&&process.env.CHROME?{executablePath:process.env.CHROME}:{});
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await isolatePlaywrightPage(p);
 p.setDefaultTimeout(7000);
 p.on('pageerror',e=>console.error(e.message.slice(0,120)));
 await p.route('https://**/*',route=>route.abort());
 await p.goto('http://127.0.0.1:'+server.address().port+'/app/');
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
 const header=p.locator('#app>header'),login=p.locator('#kjLogin');
 await login.waitFor();
 await header.evaluate(el=>window.initialHeader=el);
 assert.deepEqual(await p.locator('nav button').allTextContents(),['알림','아르카나','데바니온']);
 for(const i of [0,1,2]){
   await p.locator('nav button').nth(i).tap();
   if(i){
    const frame=p.frameLocator('iframe:visible');
    await frame.locator(i===2?'#workspace.empty':'body.kinojo-shell-page').waitFor();
    await frame.locator('.kinojo-topbar').waitFor({state:'hidden'});
    if(i<2)assert.equal(await frame.locator('body').evaluate(el=>getComputedStyle(el).paddingTop),'0px');
    assert.equal((await p.locator('iframe:visible').boundingBox()).y,52);
   }
   for(const [width,height] of [[320,568],[820,320],[390,844]]){
    await p.setViewportSize({width,height});
    await p.waitForTimeout(100);
    assert(await header.evaluate(el=>window.initialHeader===el&&el.offsetHeight===52&&el.scrollWidth<=el.clientWidth));
    const r=await login.boundingBox();
    assert(r.x+r.width<=width&&r.x+r.width>=width-22);
   }
   if(process.env.QA_DIR)await p.screenshot({path:process.env.QA_DIR+'/'+engine+i+'.png'});
   await login.tap();
   const m=p.frameLocator('iframe[title="계정"]').locator('#kinojoLoginModal.open');
   await m.waitFor();
   await m.locator('#kinojoLoginCloseBtn').tap();
   await p.locator('iframe[title="계정"]').waitFor({state:'hidden'});
   assert.equal(await login.innerText(),'로그인');
   console.log(engine,i,'OK');
 }
 const input=p.frameLocator('iframe:visible').locator('#character');
 const rect=await p.locator('iframe:visible').boundingBox();
 await p.frameLocator('iframe:visible').locator('#kjSwitch').tap();
 await input.tap();
 await p.setViewportSize({width:390,height:510});
 await p.waitForTimeout(350);
 assert.deepEqual(await p.locator('iframe:visible').boundingBox(),rect);
 await b.close();
 }
 }catch(e){console.error(e.stack.slice(0,580));process.exitCode=1}
 finally{await b?.close();server.closeAllConnections();server.close()}
});
