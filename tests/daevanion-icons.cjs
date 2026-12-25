const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict'),pw=require('playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');
const skills=require('../daevanion/skills/index.json'), boards=require('../daevanion/data/boards.json');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
  let url=new URL(req.url,'http://localhost').pathname;
  if(url.endsWith('/'))url+='index.html';
  const file=path.resolve(root,'.'+url);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return res.writeHead(404).end();
  const type={'.html':'text/html;charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json'};
  res.setHeader('Content-Type',type[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
const plans=['gladiator','templar','assassin','ranger','sorcerer','elementalist','chanter','cleric','fighter'].map(k=>require('../daevanion/data/'+k+'.json'));
const packaged=fs.readFileSync(path.join(root,'app/board/index.html'),'utf8');
const files=JSON.parse(packaged.match(/window\.KinojoSkillFiles=(\{.*?\});/)[1]);
const data=JSON.parse(packaged.match(/window\.KinojoBoardData=(\{.*?\});/)[1]);
assert.deepEqual(JSON.parse(data.skills),skills);
assert.equal(skills['호법성']['질풍 난무'].id,18300000);
assert.equal(skills['호법성']['질풍 난무'].icon,'ICON_CH_SKILL_030');
for(const {className,labels} of plans){
  const entries=skills[className];
  assert.equal(Object.keys(entries).length,22);
  for(const [i,board] of boards.entries()){
    for(const q of board.nodes){
      const entry=entries[labels[i][q.p]];
      if(!['Rare','Legend'].includes(q.grade)||q.p===113)continue;
      if(!labels[i][q.p])continue;
      assert.equal(entry.category,q.grade==='Rare'?'Passive':'Active');
      const icon=fs.readFileSync(path.join(root,'daevanion/skills',entry.icon+'.webp'));
      assert.equal(files[entry.icon],icon.toString('base64'));
    }
  }
}
async function check(browser,platform){
  const mobile=platform!=='web';
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:960},hasTouch:mobile,isMobile:mobile});
  page.setDefaultTimeout(10000);
  await isolatePlaywrightPage(page);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const origin='http://127.0.0.1:'+server.address().port;
  await page.route(/^https?:/,route=>route.request().url().startsWith(origin)?route.fallback():route.abort());
  await page.addInitScript(()=>{
    const original=window.fetch;
    window.fetch=(url,...args)=>String(url).endsWith('/daevanion-lookup')?Promise.resolve(Response.json(window.fixture)):original(url,...args);
  });
  let total=0;
  for(const plan of plans){
    const {className,labels}=plan;
    const entries=skills[className];
    const active=boards.map((b,i)=>b.nodes.filter(q=>labels[i][q.p]&&i%2===0).map(q=>q.p));
    const points=boards.reduce((sum,b,i)=>sum+b.nodes.filter(q=>active[i].includes(q.p)).reduce((v,q)=>v+q.cost,0),0);
    await page.goto(origin+(mobile?'/app/board/':'/daevanion/'),{waitUntil:'domcontentloaded'});
    await page.evaluate(v=>window.fixture=v,{ok:true,name:'테스트',server:'지켈',className,points,active});
    if(!await page.isVisible('#character'))await page.locator('#kjSwitch').click();
    await page.fill('#character','테스트[지켈]');
    await page.click('#submit');
    await page.locator('#grid g.loaded').first().waitFor();
    const states=new Set();
    for(const mode of ['current','recommend']){
      await page.locator('#'+mode).click();
      for(let i=0;i<5;i++){
        await page.locator('#tabs button').nth(i).click();
        await page.waitForFunction(()=>document.querySelectorAll('#grid g.loaded').length===153);
        const cells=await page.locator('#grid g[data-cell] image[data-skill]').evaluateAll(list=>list.map(img=>{
          const cell=img.parentNode;
          return {p:cell.dataset.cell,id:Number(img.dataset.skill),href:img.getAttribute('href'),on:cell.classList.contains('active'),
            border:cell.querySelector('.skillFrame')?.getAttribute('stroke'),filter:getComputedStyle(img).filter};
        }));
        assert.equal(cells.length,Object.keys(labels[i]).length);
        for(const cell of cells){
          const skill=entries[labels[i][cell.p]];
          assert.equal(cell.id,skill.id);
          assert.equal(cell.border,cell.on?(skill.category==='Active'?'#64b5ff':'#58e5ab'):'#53667e');
          assert.equal(cell.filter.includes('dvInactiveSkill'),!cell.on);
          assert(mobile?cell.href.startsWith('blob:'):cell.href.includes('/'+skill.icon+'.webp?'));
          if(mode==='current'){
            assert.equal(cell.on,active[i].includes(+cell.p));
            states.add(cell.id+'-'+cell.on);
          }
          total++;
        }
        if(process.env.SKILL_SHOTS&&i===0&&mode==='current'){
          await page.screenshot({path:path.join(process.env.SKILL_SHOTS,platform+'-'+className+'.png')});
        }
      }
    }
    assert.equal(states.size,44,className);
  }
  assert.equal(total,1584);
  assert.deepEqual(errors,[]);
  console.log(platform,total);
  await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
  let browser;
  try{
    for(const platform of process.argv.length>2?process.argv.slice(2):['web','android','ios']){
      browser=platform==='ios'?await pw.webkit.launch():await pw.chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
      await check(browser,platform);
      await browser.close();
    }
  }catch(e){console.error(e);process.exitCode=1}
  finally{await browser?.close();server.closeAllConnections();server.close()}
});
