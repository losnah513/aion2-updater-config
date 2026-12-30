'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const test = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { isolatePlaywrightPage } = require('./helpers/visitor-traffic');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const coverVersion='a8ab5784-a859-4526-8859-9ece88c56d97';
const webp=Buffer.from('UklGRjQAAABXRUJQVlA4ICgAAACwAQCdASoIAAgAAUAmJZgCdLoABGaAAP7wxAv7gzPq7HDzXxAtwAAA','base64');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGN0Ce1gwAaYsIoOWgkA5koBMbwl27sAAAAASUVORK5CYII=','base64');
const tracks = [
  {id:'ffad2733-d0ef-4c98-8e1a-cccee1d9972a',title:'첫 번째 곡',extension:'mp3',hasLyrics:true,playCount:999,instSlot:1,instVersion:coverVersion,youtubeId:'M7lc1UVf-VE'},
  {id:'ffad2733-d0ef-4c98-8e1a-cccee1d9972b',title:'<두 번째 곡>',extension:'mp3',playCount:1000},
  {id:'ffad2733-d0ef-4c98-8e1a-cccee1d9972c',title:'세 번째 곡',extension:'mp3',playCount:10000,instSlot:2,instVersion:coverVersion,youtubeId:'aBc123_de-F'}
];
const lyric='[00:00.00]<00:00.00>첫 번째 <00:02.00>가사\n[00:04.00]다음 가사';
function wave() {
  const data = Buffer.alloc(44 + 8000*8*2);
  data.write('RIFF'); data.writeUInt32LE(data.length-8,4); data.write('WAVEfmt ',8);
  data.writeUInt32LE(16,16); data.writeUInt16LE(1,20); data.writeUInt16LE(1,22);
  data.writeUInt32LE(8000,24); data.writeUInt32LE(16000,28); data.writeUInt16LE(2,32); data.writeUInt16LE(16,34);
  data.write('data',36); data.writeUInt32LE(data.length-44,40);
  return data;
}
async function openOptions(page) {
  const more=page.locator('[data-bgm-more]');
  assert.equal(await more.getAttribute('aria-expanded'),'false');
  const bar=page.locator('.kinojo-home-bgm');
  const initialBar=await bar.boundingBox();
  const initial=await more.boundingBox();
  await more.click();
  await page.waitForFunction(()=>document.querySelector('.kinojo-bgm-slide').clientHeight>=document.querySelector('.bgm-panel').offsetHeight);
  assert.equal(await more.getAttribute('aria-expanded'),'true');
  assert.equal(await more.locator('svg').evaluate(svg=>parseFloat(getComputedStyle(svg).strokeWidth)),3.6);
  assert.equal((await more.locator('path').getAttribute('d')).match(/M/g).length,2);
  assert.deepEqual(await page.locator('.kinojo-bgm-slide').evaluate(slide=>{
    const panel=slide.querySelector('.bgm-panel').getBoundingClientRect();
    const y=panel.top+panel.height/2;
    return [getComputedStyle(slide).backgroundColor,getComputedStyle(slide).boxShadow,
      ...[2,innerWidth/2,innerWidth-2].map(x=>slide.contains(document.elementFromPoint(x,y)))];
  }),['rgba(0, 0, 0, 0)','none',false,true,false]);
  assert.ok(Math.abs((await more.boundingBox()).y-initial.y)<2);
  assert.deepEqual(await bar.boundingBox(),initialBar);
}

test('BGM player and admin controls at PC and narrow mobile widths', async () => {
  for (const file of ['index.html','home.html','m/index.html']) {
    assert.match(read(file), /kinojo-bgm-navigation\.js/);
    assert.match(read(file), /kinojo-home-bgm\.js/);
  }
  assert.doesNotMatch(read('ui/kinojo-common-ui.js'), /createNoticeStrip|loadCommonNotices|showNoticeBoardModal/);
  assert.match(read('ranking/index.html'), /kinojo-home-bgm\.js/);
  assert.match(read('home.html'), /kinojo-event-notice\.js/);
  let requests=0, lyricsRequests=0, commands=[], editedLyric=lyric;
  const likedTracks=new Set();
  let voteRequests=0;
  let playRequests=0;
  let hasInstrumental=false;
  const server = http.createServer(async (req,res) => {
    const url = new URL(req.url,'http://127.0.0.1');
    if(url.pathname.startsWith('/storage/')){
      requests++;
      const data=wave(), start=Number(req.headers.range?.match(/bytes=(\d+)-/)?.[1] || 0);
      const partial=Boolean(req.headers.range);
      res.writeHead(partial?206:200,{'Content-Type':'audio/wav','Accept-Ranges':'bytes','Content-Length':data.length-start,
        ...(partial?{'Content-Range':'bytes '+start+'-'+(data.length-1)+'/'+data.length}:{})});
      return res.end(data.subarray(start));
    }
    if(url.pathname.startsWith('/functions/')){
      const action=url.searchParams.get('action');
      if(action==='playlist')return res.end(JSON.stringify({ok:true,tracks}));
      if(action==='record-play'){
        assert.equal(req.method,'POST');
        assert.equal(url.searchParams.get('id'),tracks[0].id);
        playRequests++;
        return res.end(JSON.stringify({ok:true,playCount:999+playRequests}));
      }
      if(action==='covers')return res.end(JSON.stringify({ok:true,covers:{[tracks[0].id]:coverVersion}}));
      if(action==='cover'){
        assert.equal(url.searchParams.get('v'),coverVersion);
        res.setHeader('Content-Type','image/webp');
        return res.end(webp);
      }
      if(action==='hearts'||action==='unheart'){
        const id=url.searchParams.get('id');
        if(id){
          voteRequests++;
          await new Promise(resolve=>setTimeout(resolve,120));
          if(action==='unheart')likedTracks.delete(id);
          else likedTracks.add(id);
        }
        const member=!!req.headers['x-kinojo-session'];
        const items=tracks.map(t=>({id:t.id,count:likedTracks.has(t.id)?8:7,
          liked:likedTracks.has(t.id),mine:member&&likedTracks.has(t.id),undo:likedTracks.has(t.id)?'device':null}));
        return res.end(JSON.stringify({ok:true,items,available:true,member}));
      }
      if(action==='lyrics'){
        lyricsRequests++;
        return res.end(JSON.stringify({ok:true,lyrics:editedLyric}));
      }
      assert.equal(req.headers['x-kinojo-session'],'fixture');
      const parts=[]; for await (const part of req)parts.push(part);
      const content=Buffer.concat(parts);
      if(action==='upload-inst'){
        assert.equal(req.headers['content-type'],'audio/mpeg');
        assert.equal(content.toString(),'ID3instrumental');
        commands.push({action,id:url.searchParams.get('id')});
        hasInstrumental=true;
        return res.end(JSON.stringify({ok:true}));
      }
      if(action==='cover-upload'){
        assert.equal(req.headers['content-type'],'image/webp');
        assert.equal(content.subarray(8,12).toString(),'WEBP');
        commands.push({action,id:url.searchParams.get('id')});
        return res.end(JSON.stringify({ok:true,version:coverVersion}));
      }
      const body=content.toString();
      if(action==='update-lyrics')editedLyric=JSON.parse(body).lyrics;
      commands.push({action,body,title:req.headers['x-bgm-title']});
      return res.end(JSON.stringify({ok:true,track:tracks[0],tracks:tracks.map((track,i)=>({...track,state:'READY',canDelete:true,sort_order:i+1,inst_version:hasInstrumental && i===0 ? coverVersion : null}))}));
    }
    if (url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
      res.setHeader('Content-Type',url.pathname.endsWith('.js')?'application/javascript':'text/css');
      return res.end(read(url.pathname.slice(1)));
    }
    const support='<script>window.KinojoSupabaseClientCore={ensureConfig:async()=>({url:location.origin,publishableKey:window.mockSocket?"local-test":""}),headers:()=>({"content-type":"application/json"})};window.KinojoAuthSessionCore={getToken:()=>"fixture"};window.KinojoAdmin={esc:s=>String(s).replace(/[&<>"\x27]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\x27":"&#39;"})[c])};</script>';
    res.setHeader('Content-Type','text/html; charset=utf-8');
    if(url.pathname.includes('admin')){
      const admin = read(url.pathname.startsWith('/m/')?'m/admin/index.html':'admin/index.html');
      const markup=admin.slice(admin.indexOf('<div class="admin-subpane active" data-admin-subpane="bgm">'),admin.indexOf('<div class="admin-subpane" data-admin-subpane="event">'));
      return res.end('<meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/admin/css/admin.css">'+support+markup+'<script src="/admin/js/admin-bgm.js"></script><script>window.KinojoAdmin.loadBgm()</script>');
    }
    const base = url.pathname.startsWith('/m/') ? '/m/' : '/';
    const label = url.pathname.includes('ranking') ? '순위 화면' : url.pathname.includes('hof') ? '명예의 전당 화면' : '홈 화면';
    res.end('<meta name="viewport" content="width=device-width"><title>'+label+'</title><link rel="stylesheet" href="/ui/kinojo-design.css"><link rel="stylesheet" href="/ui/kinojo-home-bgm.css"><link rel="stylesheet" href="/ui/kinojo-bgm-meter.css"><body data-kinojo-layout="home"><main><h1>'+label+'</h1><button id="homeAction" onclick="this.dataset.clicked=1">홈 동작</button>'+
      '<nav><a href="'+base+'ranking/?period=week#top">순위</a> <a href="'+base+'hof/">명예의 전당</a> <a href="'+base+'">홈</a> <a href="'+base+'hof/" target="_blank">새 탭</a></nav></main>'+
      support+'<script type="module" src="/ui/kinojo-bgm-meter.js"></script><script defer src="/ui/kinojo-home-bgm.js"></script><script defer src="/ui/kinojo-bgm-navigation.js"></script><script type="module" src="/ui/kinojo-bgm-dismiss.js?v=2026122501"></script><script type="module" src="/ui/kinojo-bgm-cover.js?v=2026122501"></script>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const launch=policy=>chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--autoplay-policy='+policy]});
  const browser=await launch('user-gesture-required');
  try {
    // Exercise both paths using local audio. Never call the production signer in CI.
    for (const [width, height, unavailable] of [[1440,900,false],[345,780,true],[884,950,false],[950,884,true]]) {
      const page = await browser.newPage({viewport:{width,height},hasTouch:width<1000});
      await isolatePlaywrightPage(page);
      await page.addInitScript(()=>localStorage.setItem('kinojo-bgm-playback-modes','{"shuffle":false,"repeat":"all"}'));
      let signedRequests=0, originalRequests=0;
      const first=tracks[0], name=first.id+'.mp3';
      const urls={[name]:base+'/storage/test-r2/'+name,
        [first.id+'.inst-1']:base+'/storage/test-r2/inst'};
      await page.route('**/kinojo-home-bgm?action=playlist',route=>{
        assert.equal(route.request().headers().accept,'application/vnd.kinojo.playback+json');
        return route.fulfill({json:{ok:true,tracks:[first],playback:{ttl:3600,urls}}});
      });
      await page.route('**/storage/**',route=>{
        if(route.request().url().includes('/test-r2/')){
          signedRequests++;
          if(unavailable) return route.fulfill({status:403,body:''});
        } else originalRequests++;
        return route.fallback();
      });
      await page.goto(base+'/ranking/');
      await page.locator('[data-bgm-play]').click();
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>0.2,null,{timeout:7000});
      assert.equal(signedRequests>0,true);
      assert.equal(originalRequests>0,unavailable);
      assert.equal(await page.locator('[data-bgm-status]').textContent(),'');
      await page.locator('audio').evaluate(el=>{el.currentTime=2});
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>2.1);
      await openOptions(page);
      await page.getByRole('button',{name:'보컬',exact:true}).click();
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>2 && !document.querySelector('audio').paused);
      assert.match(await page.locator('audio').getAttribute('src'),unavailable?/\.inst-1\?v=/:/test-r2\/inst$/);
      assert.equal(await page.evaluate(()=>JSON.stringify(sessionStorage).includes('test-r2')),false);
      await page.close();
    }
    for(const width of [1440,390,320]){
      const page=await browser.newPage({viewport:{width,height:820},hasTouch:width<800,isMobile:width<800});
      await isolatePlaywrightPage(page);
      page.setDefaultTimeout(6000);
      const devices=new Set();
      let votes=0;
      await page.route('**/kinojo-home-bgm?action={hearts,unheart}*',route=>{
        const req=route.request(), headers=req.headers(), id=new URL(req.url()).searchParams.get('id');
        devices.add(headers['x-bgm-device']);
        const member=!!headers['x-kinojo-session'];
        if(id)votes+=req.url().includes('action=unheart&remove=member')?-1:1;
        return route.fulfill({json:{ok:true,available:true,member,items:tracks.map((t,i)=>({
          id:t.id,count:i===1?999+votes:12,liked:i===1&&!!votes,mine:member&&i===1&&!!votes,
          undo:member&&i===1&&votes?'member':null
        }))}});
      });
      const auth=on=>page.evaluate(value=>{
        window.KinojoAuth={getToken:()=>value?'local-fixture':''};
        window.dispatchEvent(new Event('kinojo:auth-changed'));
      },on);
      const press=el=>el[width<800?'tap':'click']();
      await page.goto(base+(width===1440?'/ranking/':'/m/ranking/'));
      const art=page.locator('.bgm-cover-lyrics');
      const songTitle=page.locator('[data-bgm-title]');
      await art.locator('.kinojo-bgm-cover-art').waitFor();
      const box=await art.boundingBox();
      assert.ok(box.width>=36 && box.x+box.width<=(await songTitle.boundingBox()).x);
      await press(art);
      await page.locator('[data-bgm-lyrics-dialog][open]').waitFor();
      await page.keyboard.press('Escape');
      await press(songTitle);
      await page.locator('[data-bgm-dialog][open]').waitFor();
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>document.activeElement.matches('[data-bgm-title]'));
      assert.ok(await page.locator('audio').evaluate(a=>a.paused));
      await openOptions(page);
      await press(page.locator('[data-bgm-list]'));
      assert.equal(await page.locator('[data-bgm-cover-nav]').count(),0);
      const footer=page.locator('.scopefoot');
      assert.equal(await footer.locator('button').count(),1);
      assert.ok(await footer.locator('button.playResults').isVisible());
      const fav=page.locator('[data-favorites]'),heart=page.locator('[data-heart]').nth(1);
      assert.ok(await fav.isHidden());
      await auth(true);
      await fav.waitFor();
      await heart.locator('small').waitFor();
      assert.equal(await heart.innerText(),'999');
      const title=await page.locator('[data-bgm-title]').textContent();
      await press(heart);
      await page.waitForFunction(()=>document.querySelectorAll('[data-heart]')[1].textContent.trim()==='1k+');
      assert.ok(await heart.isEnabled());
      assert.equal(await page.locator('[data-bgm-title]').textContent(),title);
      assert.ok(await page.locator('audio').evaluate(a=>a.paused));
      await press(fav);
      assert.equal(await page.locator('[data-bgm-track]').count(),1);
      assert.equal(await page.locator('[data-bgm-track]').getAttribute('data-bgm-track'),tracks[1].id);
      await press(page.locator('[data-heart]').first());
      await page.locator('[data-heart]').first().waitFor({state:'detached'});
      assert.equal(votes,0);
      await press(fav);
      assert.equal(await heart.innerText(),'999');
      await press(heart);
      await page.waitForFunction(()=>document.querySelectorAll('[data-heart]')[1]?.textContent.trim()==='1k+');
      await auth(false);
      await fav.waitFor({state:'hidden'});
      assert.equal(await page.locator('[data-bgm-track]').count(),3);
      await page.reload();
      await openOptions(page);
      await press(page.locator('[data-bgm-list]'));
      await page.waitForFunction(()=>document.querySelectorAll('[data-heart]')[1]?.textContent.trim()==='1k+');
      assert.ok(await heart.isDisabled());
      assert.equal(votes,1);
      assert.equal(devices.size,1);
      assert.ok([...devices][0]);
      await page.close();
    }
    for(const width of [1440,390]){
      const context=await browser.newContext({viewport:{width,height:840},hasTouch:width<800,isMobile:width<800});
      const page=await context.newPage();
      await isolatePlaywrightPage(page);
      page.setDefaultTimeout(5000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{
        window.mockSocket=true;
        window.polled=false;
        const interval=window.setInterval;
        window.setInterval=(fn,ms,...args)=>{
          if(ms===60000)window.polled=true;
          return interval(fn,ms,...args)
        };
        window.WebSocket=class {
          constructor(){window.testChannel=this;setTimeout(()=>this.onopen(),0)}
          close(){}
          send(data){
            const {event,topic,payload,ref}=JSON.parse(data);
            if(event==='phx_join'&&!payload.config.private)throw Error('expected a private subscription');
            this.onmessage({data:JSON.stringify({topic,event:'phx_reply',payload:{status:'ok'},ref})});
          }
          change(){this.onmessage({data:JSON.stringify({topic:'realtime:kinojo:bgm:v1',event:'broadcast',payload:{event:'changed',payload:{}}})})}
        };

      });
      const song={...tracks[0],cat:'a',lyricsVersion:null,hasLyrics:false,coverVersion:null};
      const library=[song];
      let deny=false,reads=0;
      await page.route('**/kinojo-home-bgm?action=playlist',r=>{
        reads++;
        return deny?r.fulfill({status:503,json:{ok:false}}):r.fulfill({json:{
          ok:true,tracks:library,library,settings:{main:'a',choose:true,all:true,shuffle:width===390},
          categories:[{id:'a',name:'아이온2'},{id:'g',name:'일반'}]
        }});
      });
      const signal=()=>page.evaluate(()=>window.testChannel.change());
      await page.goto(base+(width===390?'/m/':'/'));
      await page.locator('[data-bgm-play]:enabled').click();
      await page.waitForFunction(()=>!document.querySelector('audio').paused);
      await page.evaluate(()=>{
        const a=window.testAudio=document.querySelector('audio');
        a.loop=true;
        window.restarts=[];
        for(const e of ['pause','emptied','loadstart'])a.addEventListener(e,()=>window.restarts.push(e));
      });
      assert.equal(await page.evaluate(()=>window.polled),false);
      assert.equal(reads,1);
      await openOptions(page);
      await page.locator('[data-bgm-list]').click();
      await page.locator('input[type=search]').fill('번째');
      library.unshift({...tracks[1],cat:'a',coverVersion:null,hasLyrics:true});
      library.push({...tracks[2],cat:'g',coverVersion:null});
      await signal();
      await page.waitForFunction(()=>document.querySelectorAll('[data-bgm-track]').length===2);
      assert.equal(await page.locator('input[type=search]').inputValue(),'번째');
      const read=page.locator('[data-bgm-read]').first();
      assert.ok(await page.locator('[data-bgm-read]').last().isDisabled());
      const preview=page.locator('[data-bgm-lyrics-dialog]');
      editedLyric='[00:20.00]목록에서 읽기';
      const mediaBefore=requests;
      await read[width===390?'tap':'click']();
      await preview.getByText('목록에서 읽기',{exact:true}).click();
      assert.equal(await preview.locator('[data-bgm-lyrics-title]').textContent(),tracks[1].title);
      assert.equal(await preview.locator('[aria-current]').count(),0);
      assert.equal(requests,mediaBefore);
      assert.deepEqual(await page.evaluate(()=>window.restarts),[]);
      await page.keyboard.press('Escape');
      await preview.waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.activeElement?.hasAttribute('data-bgm-read'));
      assert.equal(await page.locator('input[type=search]').inputValue(),'번째');
      assert.equal(await page.locator('[data-bgm-title]').textContent(),tracks[0].title);
      assert.ok(await page.locator('[data-bgm-next]').isEnabled());
      await page.locator('[data-bgm-close]').click();
      await page.locator('[data-bgm-full-lyrics]').click();
      const dialog=page.locator('[data-bgm-lyrics-dialog]');
      Object.assign(song,{title:'제목 변경',hasLyrics:true,lyricsVersion:'1',coverVersion});
      editedLyric='[00:00.00]새 가사';
      await signal();
      await dialog.getByText('새 가사',{exact:true}).first().waitFor();
      await dialog.locator('img').waitFor();
      assert.equal(await page.locator('[data-bgm-title]').textContent(),song.title);
      song.lyricsVersion='2';
      editedLyric='[00:00.00]두 번째 수정';
      await page.evaluate(()=>{window.testChannel.change();window.testChannel.change();window.testChannel.change()});
      await dialog.getByText('두 번째 수정',{exact:true}).first().waitFor();
      assert.equal(reads,4,'a burst produces only one lookup');
      song.title='복구 후 변경';
      await page.evaluate(()=>{window.testChannel.onclose()});
      await page.waitForFunction(()=>document.querySelector('[data-bgm-title]').textContent==='복구 후 변경');
      assert.equal(reads,5);
      deny=true;
      const rejected=page.waitForResponse(r=>r.status()===503);
      await signal();
      await rejected;
      assert.deepEqual(await page.evaluate(()=>window.restarts),[]);
      assert.ok(await page.evaluate(()=>testAudio===document.querySelector('audio')&&!testAudio.paused&&testAudio.currentTime>0));
      assert.equal(reads,6);
      assert.deepEqual(errors,[]);
      await context.close();
      editedLyric=lyric;
    }
    for(const width of [1440,390,320]){
      const page=await browser.newPage({viewport:{width,height:width===320?620:820},hasTouch:width<1000,isMobile:width<1000});
      await isolatePlaywrightPage(page);
      page.setDefaultTimeout(6500);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const settings={main:'a',choose:true,all:true,remember:true,shuffle:false};
      const library=tracks.map((t,i)=>({...t,cat:i===1?'g':'a',skip:i===2,tags:i===1?['팝']:['EDM','댄스'],classes:i===0?['치유성']:i===2?['정령성']:[]}));
      await page.route('**/kinojo-home-bgm?action=playlist',route=>route.fulfill({json:{ok:true,tracks:[library[0]],settings,library,categories:[{id:'a',name:'아이온2'},{id:'g',name:'일반'}]}}));
      const press=selector=>page.locator(selector)[width===1440?'click':'tap']();
      const title=page.locator('[data-bgm-title]');
      await page.goto(base+(width===1440?'/':'/m/'));
      await page.waitForFunction(()=>document.querySelector('[data-bgm-title]')?.textContent==='첫 번째 곡');
      assert.equal(await page.locator('[data-home-bgm]').count(),1);
      assert.ok(await page.locator('[data-bgm-next]').isDisabled());
      await openOptions(page);
      await press('[data-bgm-list]');
      await press('[data-cat="g"]');
      assert.equal(await page.locator('[data-bgm-track]').count(),1);
      assert.equal(await title.textContent(),tracks[0].title);
      await press('[data-bgm-close]');
      await press('[data-bgm-list]');
      await press('[data-cat="*"]');
      assert.equal(await page.locator('[data-bgm-track]').count(),3);
      await press('[data-panel=tags]');
      await press('[data-pick=EDM]');
      await press('[data-panel=jobs]');
      await press('[data-pick=정령성]');
      assert.equal(await page.locator('[data-bgm-track]').count(),1);
      assert.ok(await page.locator('[data-bgm-dialog]').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      await page.locator('input[type=search]').fill('없음');
      assert.ok(await page.locator('.playResults').isDisabled());
      await page.locator('input[type=search]').fill('');
      await press('.playResults');
      assert.equal(await title.textContent(),tracks[2].title);
      await page.reload();
      await page.waitForFunction(()=>document.querySelector('[data-bgm-title]')?.textContent==='세 번째 곡');
      await openOptions(page);
      await press('[data-bgm-list]');
      await press('[data-cat="g"]');
      await press('[data-bgm-track]');
      assert.equal(await title.textContent(),tracks[1].title);
      await press('[data-bgm-list]');
      await press('[data-cat="*"]');
      await press('.playResults');
      await press('[data-bgm-next]');
      assert.equal(await title.textContent(),tracks[1].title);
      settings.choose=settings.all=settings.remember=false;
      await page.reload();
      await page.waitForFunction(()=>document.querySelector('[data-bgm-title]')?.textContent==='첫 번째 곡');
      await openOptions(page);
      await press('[data-bgm-list]');
      assert.equal(await page.locator('[data-cat]').count(),1);
      assert.deepEqual(errors,[]);
      await page.close();
    }
    for(const width of [1440,390,320]){
      requests=0;lyricsRequests=0;editedLyric=lyric;
      const page=await browser.newPage({viewport:{width,height:840},hasTouch:width<1000});
      await isolatePlaywrightPage(page);
      await page.addInitScript(()=>{Math.random=()=>0;});
      await page.goto(base+(width===1440?'/':'/m/'));
      await page.locator('[data-bgm-play][aria-description]').waitFor();
      assert.equal(await page.locator('[data-bgm-status]').textContent(),'');
      assert.equal(await page.locator('[data-bgm-title]').textContent(),'<두 번째 곡>');
      assert.equal(await page.locator('audio').evaluate(audio=>audio.paused),true);
      assert.equal(lyricsRequests,0,'lyrics are fetched only for the playing track');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      assert.equal(await page.locator('[data-bgm-play-count]').textContent(),'1.0천 회 재생');
      const cover=page.getByRole('button',{name:'현재 곡 전체 가사',exact:true});
      const modal=page.locator('[data-bgm-lyrics-dialog]');
      const original=page.locator('[data-bgm-full-lyrics]');
      const initialHeight=(await page.locator('[data-home-bgm]').boundingBox()).height;
      assert.equal(initialHeight,(await page.locator('.kinojo-bgm-inner').boundingBox()).height+1);
      if(width<1000)await cover.tap();else await cover.click();
      await modal.waitFor();
      assert.equal(await page.locator('[data-bgm-more]').getAttribute('aria-expanded'),'false');
      assert.equal(await page.locator('audio').evaluate(el=>el.paused),true);
      assert.equal(await original.count(),1);
      await page.keyboard.press('Escape');
      await modal.waitFor({state:'hidden'});
      assert.ok(await cover.evaluate(el=>el===document.activeElement));
      assert.equal((await page.locator('[data-home-bgm]').boundingBox()).height,initialHeight);
      const play=page.getByRole('button',{name:'재생',exact:true});
      const home=page.getByRole('button',{name:'홈 동작'});
      if(width<1000)await home.tap();else await home.click();
      assert.equal(await home.getAttribute('data-clicked'),'1');
      await page.getByRole('button',{name:'일시정지'}).waitFor();
      assert.equal(await page.locator('[data-bgm-play]').getAttribute('aria-description'),null);
      assert.equal((await page.locator('[data-home-bgm]').boundingBox()).height,initialHeight);
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>0);
      const showTracks=page.locator('[data-bgm-title]');
      if(width<1000)await showTracks.tap();else await showTracks.click();
      const bars=page.locator('[data-bgm-track][aria-current] .rowicon path');
      const animated=()=>page.locator('.rowicon path').evaluateAll(paths=>paths.filter(p=>p.getAnimations().length).length);
      await page.locator('[data-bgm-track][aria-current] .rowicon svg').waitFor();
      assert.equal(await animated(),6);
      const heights=()=>bars.evaluateAll(paths=>paths.map(p=>p.getBoundingClientRect().height));
      const frame=await heights();
      await page.waitForTimeout(140);
      assert.notDeepEqual(await heights(),frame);
      await page.locator('audio').evaluate(el=>el.dispatchEvent(new Event('waiting')));
      assert.equal(await animated(),0);
      await page.locator('audio').evaluate(el=>el.dispatchEvent(new Event('playing')));
      assert.equal(await animated(),6);
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await animated(),0);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.keyboard.press('Escape');
      assert.equal(await animated(),0);
      await page.getByRole('button',{name:'일시정지'}).click();
      const meter=page.locator('.bgm-meter');
      assert.ok(await meter.evaluate(el=>el.scrollWidth<=el.clientWidth && el.clientHeight>=20));
      await page.waitForFunction(()=>document.querySelector('audio').paused);
      assert.equal(await page.locator('.bgm-sky i').count(),0);
      const bounds=await meter.boundingBox();
      const point={position:{x:bounds.width/2,y:10}};
      if(width<1000)await meter.tap(point);else await meter.click(point);
      await page.waitForFunction(()=>Math.abs(document.querySelector('audio').currentTime-4)<.25);
      await openOptions(page);
      const options=page.locator('[data-bgm-more]');
      await home.evaluate(el=>delete el.dataset.clicked);
      if(width<1000)await home.tap();else await home.click();
      assert.equal(await home.getAttribute('data-clicked'),'1');
      assert.equal(await options.getAttribute('aria-expanded'),'false');
      await page.waitForFunction(()=>document.querySelector('.kinojo-bgm-slide').clientHeight===0);
      await openOptions(page);
      assert.equal(await page.locator('audio').evaluate(audio=>audio.paused),true);
      const seek=page.getByRole('slider',{name:'재생 위치'});
      await seek.press('End');
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>7.5);
      const next=page.getByRole('button',{name:'다음 곡'});
      const title=page.locator('[data-bgm-title]');
      const seen=new Set([await title.textContent()]);
      for(let i=0;i<2;i++){await next.click();seen.add(await title.textContent());}
      assert.equal(seen.size,tracks.length,'all songs occur once during the first shuffle pass');
      const last=await title.textContent();
      await next.click();
      const newPass=await title.textContent();
      assert.notEqual(newPass,last,'no repeat across shuffle boundary');
      await page.getByRole('button',{name:'이전 곡'}).click();
      assert.equal(await title.textContent(),last,'previous follows actual history across shuffle passes');
      await next.click();
      assert.equal(await title.textContent(),newPass,'next replays the track just left');
      const listButton=page.getByRole('button',{name:'곡 목록',exact:true});
      await listButton.click();
      const dialog=page.getByRole('dialog',{name:'곡 목록'});
      const items=dialog.locator('[data-bgm-track]');
      assert.equal(await items.count(),tracks.length);
      const readButton=dialog.locator('[data-bgm-read]').first();
      await dialog.evaluate(el=>Promise.allSettled(el.getAnimations().map(animation=>animation.finished)));
      const rect=await readButton.boundingBox();
      assert.ok(rect.width>=44 && rect.height>=44 && rect.x+rect.width<=width,JSON.stringify({width,rect}));
      assert.equal(await dialog.locator('[data-bgm-read]:disabled').count(),2);
      const currentRow=dialog.locator('[data-bgm-track][aria-current]');
      assert.equal(await currentRow.getAttribute('aria-label'),await title.textContent());
      assert.equal(await currentRow.evaluate(e=>e===document.activeElement),true);
      assert.equal(await dialog.locator('[data-bgm-tracks]').evaluate(el=>{
        const boxes=Array.from(el.children,e=>e.getBoundingClientRect());
        return boxes.every((b,i)=>!i||(b.top>=boxes[i-1].bottom-1&&b.left===boxes[0].left));
      }),true);
      await dialog.locator('[data-bgm-track="'+tracks[0].id+'"] img').waitFor();
      await page.waitForFunction(()=>document.querySelector('[data-bgm-tracks] img')?.naturalWidth===8);
      await items.first().focus();
      await page.keyboard.press('ArrowDown');
      assert.equal(await items.nth(1).evaluate(e=>document.activeElement===e),true);
      await page.keyboard.press('ArrowUp');
      assert.equal(await items.first().evaluate(e=>document.activeElement===e),true);
      assert.equal(await dialog.getByRole('button',{name:'곡 목록 닫기'}).isVisible(),true);
      await dialog.getByRole('button',{name:'첫 번째 곡',exact:true}).click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(await options.getAttribute('aria-expanded'),'true','selecting a song keeps options open');
      assert.equal(await title.textContent(),'첫 번째 곡');
      assert.equal(await listButton.evaluate(el=>el===document.activeElement),true);
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>0);
      await page.getByText('첫 번째 가사',{exact:true}).waitFor();
      assert.ok(lyricsRequests>0&&requests>0);
      await page.getByRole('button',{name:'일시정지'}).click();
      const jump=seconds=>seek.evaluate((node,t)=>{node.value=t;node.dispatchEvent(new Event('input',{bubbles:true}));},seconds);
      await jump(1);
      const spans=page.locator('[data-bgm-lyric-line] span');
      await page.waitForFunction(()=>parseFloat(document.querySelector('[data-bgm-lyric-line] span').style.getPropertyValue('--bgm-fill'))>45);
      assert.equal(await spans.nth(1).evaluate(el=>el.style.getPropertyValue('--bgm-fill')),'0.0%');
      await jump(3);
      await page.waitForFunction(()=>parseFloat(document.querySelectorAll('[data-bgm-lyric-line] span')[1].style.getPropertyValue('--bgm-fill'))>45);
      await jump(5);
      // Seeking while paused must update the lyric without covering the app controls.
      const pausedLine=page.locator('[data-bgm-lyric-line]');
      const checkPaused=async text=>{
        await page.waitForFunction(value=>document.querySelector('[data-bgm-lyric-line]')?.textContent===value,text);
        assert.equal(await pausedLine.isVisible(),false);
      };
      await checkPaused('다음 가사');
      await jump(1);
      await checkPaused('첫 번째 가사');
      await listButton.click();
      await dialog.waitFor();
      if(width<1000)await page.touchscreen.tap(2,2);else await page.mouse.click(2,2);
      await dialog.waitFor({state:'hidden'});
      assert.equal(await options.getAttribute('aria-expanded'),'true','dialog backdrop only closes the list');
      await listButton.click();
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      assert.equal(await listButton.evaluate(el=>el===document.activeElement),true);
      await play.click();
      await page.getByRole('button',{name:'일시정지'}).waitFor();
      await pausedLine.waitFor({state:'visible'});
      await next.click();
      assert.notEqual(await title.textContent(),'첫 번째 곡');
      assert.equal(await page.locator('[data-bgm-lyrics]').isVisible(),false);
      await page.waitForFunction(()=>!document.querySelector('audio').paused && document.querySelector('audio').currentTime>0);
      await page.close();
    }
    for(const width of [1440,390]){
      const page=await browser.newPage({viewport:{width,height:840}});
      await isolatePlaywrightPage(page);
      const prefix=width===1440?'/':'/m/';
      const rank=prefix+'ranking/?period=week#top';
      const hof=prefix+'hof/';
      await page.goto(base+prefix);
      // Navigation continuity applies whether Chrome permits or blocks autoplay.
      await page.locator('[data-bgm-play]:enabled').waitFor();
      await page.getByRole('button',{name:'홈 동작'}).click();
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>0);
      const elapsed=await page.locator('audio').evaluate(audio=>{
        window.continuityAudio=audio;
        return audio.currentTime;
      });
      const title=await page.locator('[data-bgm-title]').textContent();
      await openOptions(page);
      const volume=page.getByRole('slider',{name:'볼륨',exact:true});
      for(const level of [0,100,37]){
        await volume.fill(String(level));
        const tip=page.locator('.bgm-level');
        assert.equal(await tip.innerText(),level+'%');
        const rect=await tip.boundingBox();
        assert.ok(rect.x>=0 && rect.x+rect.width<=width && rect.y+rect.height<=(await volume.boundingBox()).y);
      }
      await page.locator('.bgm-level').waitFor({state:'hidden',timeout:2500});
      await page.getByRole('button',{name:'음소거',exact:true}).click();
      await page.getByRole('link',{name:'순위',exact:true}).click();
      await page.waitForURL(base+rank);
      const content=page.frameLocator('.kinojo-bgm-page');
      await content.getByRole('heading',{name:'순위 화면'}).waitFor();
      assert.equal(await content.locator('[data-home-bgm]').count(),0);
      const stillPlaying=await page.locator('audio').evaluate((audio,start)=> audio===window.continuityAudio && audio.currentTime>=start && !audio.paused,elapsed);
      assert.equal(stillPlaying,true);
      assert.deepEqual(await page.locator('audio').evaluate(audio=>[audio.volume,audio.muted]),[0.37,true]);
      assert.equal(await page.locator('[data-bgm-title]').textContent(),title);
      const player=await page.locator('[data-home-bgm]').boundingBox();
      const frame=await page.locator('.kinojo-bgm-page').boundingBox();
      assert.ok(Math.abs(frame.y+frame.height-player.y)<2,'page content fits above the player');
      await page.getByRole('button',{name:'일시정지'}).click();
      await content.getByRole('link',{name:'명예의 전당',exact:true}).click();
      await page.waitForURL(base+hof);
      await content.getByRole('heading',{name:'명예의 전당 화면'}).waitFor();
      assert.equal(await page.locator('audio').evaluate(audio=>audio===window.continuityAudio&&audio.paused),true);
      await page.evaluate(()=>history.back());
      await page.waitForURL(base+rank);
      await content.getByRole('heading',{name:'순위 화면'}).waitFor();
      await page.evaluate(()=>history.back());
      await page.waitForURL(base+prefix);
      await page.getByRole('heading',{name:'홈 화면'}).waitFor();
      assert.equal(await page.locator('.kinojo-bgm-page').isVisible(),false);
      assert.equal(await page.locator('audio').evaluate(audio=>audio===window.continuityAudio&&audio.paused),true);
      await page.evaluate(()=>history.forward());
      await page.waitForURL(base+rank);
      await content.getByRole('heading',{name:'순위 화면'}).waitFor();
      const popupPromise=page.waitForEvent('popup');
      await content.getByRole('link',{name:'새 탭'}).click();
      const popup=await popupPromise;
      await popup.waitForURL(base+hof);
      await popup.locator('[data-home-bgm]').waitFor();
      assert.deepEqual(await popup.locator('audio').evaluate(audio=>[audio.volume,audio.muted]),[0.37,true]);
      assert.equal(page.url(),base+rank);
      await popup.close();
      await page.reload();
      await page.locator('[data-home-bgm]').waitFor();
      await openOptions(page);
      assert.deepEqual(await page.locator('audio').evaluate(audio=>[audio.volume,audio.muted]),[0.37,true]);
      await page.getByRole('button',{name:'음소거',exact:true}).click();
      assert.deepEqual(await page.locator('audio').evaluate(audio=>[audio.volume,audio.muted]),[0.37,false]);
      await page.close();
    }
    const followingLines=Array.from({length:24},(_,i)=>`[00:${(2+i*.2).toFixed(2).padStart(5,'0')}]${i===23?"[color:#ffb6d7][reveal]":i===0?"[color:#ff7963]":""}가사 ${i+1}`);
    editedLyric=['[00:00.80][color:#ffd04b]<00:00.80>첫 번째 <00:01.20>가사','[00:01.60]',...followingLines,'[00:07.00]'].join('\n');
    const lyricsPage=await browser.newPage({viewport:{width:320,height:650},reducedMotion:'reduce'});
    await isolatePlaywrightPage(lyricsPage);
    await lyricsPage.addInitScript(()=>{
      localStorage.setItem('kinojo-bgm-playback-modes', JSON.stringify({shuffle:false,repeat:'all'}));
    });
    await lyricsPage.goto(base+'/m/ranking/');
    await openOptions(lyricsPage);
    const lyricsBar=lyricsPage.locator('[data-home-bgm]');
    const fullLyrics=lyricsPage.getByRole('button',{name:'전체 가사',exact:true});
    const lyricsDialog=lyricsPage.getByRole('dialog',{name:'전체 가사'});
    await lyricsPage.waitForFunction(()=>!document.querySelector('[data-bgm-full-lyrics]').disabled);
    const heightBefore=(await lyricsBar.boundingBox()).height;
    const readsBefore=lyricsRequests;
    await fullLyrics.click();
    const body=lyricsDialog.locator('[data-bgm-lyrics-text]');
    await body.waitFor();
    const artwork = lyricsDialog.locator('.kinojo-bgm-lyrics-art img');
    const scrollBody = lyricsDialog.locator('.kinojo-bgm-lyrics-body');
    await lyricsPage.waitForFunction(() => document.querySelector('.kinojo-bgm-lyrics-art img')?.naturalWidth > 0);
    assert.equal(new URL(await artwork.getAttribute('src')).searchParams.get('id'), tracks[0].id);
    assert.equal(await lyricsDialog.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    assert.equal(await artwork.evaluate(el => getComputedStyle(el).filter), 'none');
    assert.equal(await scrollBody.evaluate(el => getComputedStyle(el).scrollbarWidth),'none');
    const square=await artwork.boundingBox();
    assert.ok(Math.abs(square.width-square.height)<1);
    const header=await lyricsDialog.locator('header').boundingBox();
    assert.ok(square.y>=header.y+header.height-1);
    const artworkY = (await artwork.boundingBox()).y;
    assert.deepEqual(await body.locator('[data-bgm-lyrics-row]').allTextContents(),
      ['♪ 전주 ♪','첫 번째 가사','♪ 간주 ♪',...followingLines.map((_,i)=>'가사 '+(i+1)),'♪ 후주 ♪']);
    assert.equal(await body.locator('[aria-current="true"]').textContent(),'♪ 전주 ♪');
    assert.equal(lyricsRequests,readsBefore+1);
    assert.equal(await lyricsPage.locator('audio').evaluate(audio=>audio.paused),true);
    await lyricsDialog.locator('header').click();
    assert.equal(await lyricsPage.locator('[data-bgm-more]').getAttribute('aria-expanded'),'true');
    await lyricsPage.keyboard.press('Escape');
    await lyricsDialog.waitFor({state:'hidden'});
    assert.equal(await fullLyrics.evaluate(el=>el===document.activeElement),true);
    await lyricsPage.getByRole('button',{name:'재생',exact:true}).click();
    await lyricsPage.locator('[data-bgm-lyric-line]').waitFor();
    await lyricsPage.waitForFunction(()=>!document.querySelector('[data-bgm-seek]').disabled);
    await lyricsPage.getByRole('button',{name:'일시정지'}).click();
    await fullLyrics.click();
    const activeLine=body.locator('[aria-current="true"]');
    const secondary=lyricsPage.locator('[data-bgm-lyric-secondary]');
    const jumpTo=seconds=>lyricsPage.locator('[data-bgm-seek]').evaluate((el,t)=>{
      el.value=t;
      el.dispatchEvent(new Event('input',{bubbles:true}));
    },seconds);
    const waitLine=text=>lyricsPage.waitForFunction(value=>
      document.querySelector('[data-bgm-lyrics-text] [aria-current="true"]')?.textContent===value &&
      document.querySelector('[data-bgm-lyric-line]').textContent===value,text);
    await jumpTo(1);
    await waitLine('첫 번째 가사');
    assert.equal(await secondary.textContent(),'가사 1');
    assert.equal(await secondary.getAttribute('data-bgm-lyric-preview'),'');
    assert.deepEqual(await secondary.evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el).opacity]),['rgb(255, 255, 255)','1']);
    for(const line of [lyricsPage.locator('[data-bgm-lyric-line]'),activeLine]){
      const gradient=await line.locator('[data-bgm-lyric-word]').first().evaluate(el=>getComputedStyle(el).backgroundImage);
      assert.ok(gradient.includes('rgb(255, 208, 75) 50%') && gradient.includes('rgb(255, 255, 255) 50%'),gradient);
    }
    const footFill=await lyricsPage.locator('[data-bgm-lyric-line] span').first().evaluate(el=>el.style.getPropertyValue('--bgm-fill'));
    assert.equal(footFill,'50.0%');
    assert.equal(await activeLine.locator('span').first().evaluate(el=>el.style.getPropertyValue('--bgm-fill')),footFill);
    await jumpTo(1.8);
    await waitLine('♪ 간주 ♪');
    assert.equal(await secondary.isVisible(),false);
    const surpriseLine=body.getByText('가사 24',{exact:true});
    await jumpTo(6.5);
    await waitLine('가사 23');
    assert.equal(await secondary.textContent(),'');
    assert.equal(await surpriseLine.isVisible(),false);
    await jumpTo(6.7);
    await waitLine('가사 24');
    assert.equal(await surpriseLine.isVisible(),true);
    assert.equal(await surpriseLine.evaluate(el=>el.style.getPropertyValue('--bgm-fill')),'100%');
    assert.match(await surpriseLine.evaluate(el=>getComputedStyle(el).backgroundImage), /rgb\(255, 182, 215\) 100%/);
    await jumpTo(6.5);
    await waitLine('가사 23');
    assert.equal(await surpriseLine.isVisible(),false);
    await jumpTo(6.7);
    await waitLine('가사 24');
    assert.equal(await secondary.isVisible(),false);
    assert.ok(await scrollBody.evaluate(el=>el.scrollTop)>0);
    assert.equal((await artwork.boundingBox()).y, artworkY);
    assert.equal(await activeLine.evaluate(row=>{
      const bounds=row.getBoundingClientRect(), dialog=row.closest('dialog');
      return bounds.top>=dialog.querySelector('header').getBoundingClientRect().bottom&&
        bounds.bottom<=dialog.getBoundingClientRect().bottom+1;
    }),true);
    await lyricsPage.locator('audio').evaluate(audio=>audio.play());
    await waitLine('♪ 후주 ♪');
    await lyricsPage.locator('audio').evaluate(audio=>audio.pause());
    await jumpTo(0);
    await waitLine('♪ 전주 ♪');
    assert.equal(await scrollBody.evaluate(el=>el.scrollTop),0);
    await lyricsPage.keyboard.press('Escape');
    await lyricsDialog.waitFor({state:'hidden'});
    await lyricsPage.getByRole('button',{name:'재생',exact:true}).click();
    assert.equal(lyricsRequests,readsBefore+1,'karaoke reuses lyrics loaded by the dialog');
    assert.equal((await lyricsBar.boundingBox()).height,heightBefore);
    await lyricsPage.getByRole('button',{name:'다음 곡'}).click();
    await lyricsPage.waitForFunction(()=>document.querySelector('[data-bgm-title]').textContent.includes('두 번째'));
    assert.equal(await lyricsPage.locator('[data-bgm-lyric-line]').isVisible(),false);
    assert.equal((await lyricsBar.boundingBox()).height,heightBefore);
    await lyricsPage.locator('.bgm-cover-lyrics').press('Enter');
    await lyricsDialog.getByText('등록된 가사가 없습니다.').waitFor();
    assert.equal(await lyricsPage.locator('[data-bgm-more]').getAttribute('aria-expanded'),'true');
    assert.equal(await artwork.count(), 0);
    assert.equal(lyricsRequests,readsBefore+1);
    await lyricsPage.close();

    editedLyric='[00:00.80]<00:00.80>I type <00:01.20>good game (채팅창에 “수고했어”라고 쳐)\n[00:02.00]Why me? (왜 나만?)\n[00:04.00]노래해 (함께)\n[00:06.00]あの日の<00:06.50>僕へ (그날의 나에게)\n[00:07.00]ありがとう\u2028(고마워)';
    editedLyric='[align:center]\n[color:#a9ceff]\n'+editedLyric.replace('[00:02.00]', '[00:02.00][color:#ffb6d7][part:ISFJ]');
    const bilingualPage=await browser.newPage({viewport:{width:1440,height:840}});
    await isolatePlaywrightPage(bilingualPage);
    await bilingualPage.addInitScript(()=>localStorage.setItem('kinojo-bgm-playback-modes','{"shuffle":false,"repeat":"all"}'));
    await bilingualPage.goto(base+'/ranking/');
    await openOptions(bilingualPage);
    await bilingualPage.getByRole('button',{name:'재생',exact:true}).click();
    const bilingualSecondary=bilingualPage.locator('[data-bgm-lyric-secondary]');
    const bilingualMain=bilingualPage.locator('[data-bgm-lyric-line]');
    await bilingualPage.waitForFunction(()=>!document.querySelector('[data-bgm-seek]').disabled);
    await bilingualPage.getByRole('button',{name:'일시정지'}).click();
    const bilingualSeek=t=>bilingualPage.locator('[data-bgm-seek]').evaluate((el,time)=>{
      el.value=time;
      el.dispatchEvent(new Event('input',{bubbles:true}));
    },t);
    await bilingualSeek(1);
    await bilingualPage.waitForFunction(()=>document.querySelector('[data-bgm-lyric-secondary]').textContent==='채팅창에 “수고했어”라고 쳐');
    async function verifyTranslationPlacement(time){
      assert.equal(await bilingualMain.isVisible(),false);
      assert.equal(await bilingualSecondary.isVisible(),false);
      await bilingualPage.locator('audio').evaluate(el=>el.play());
      await bilingualSecondary.waitFor({state:'visible'});
      assert.ok((await bilingualSecondary.boundingBox()).y>(await bilingualMain.boundingBox()).y);
      await bilingualPage.locator('audio').evaluate(el=>el.pause());
      await bilingualSeek(time);
    }
    assert.equal(await bilingualMain.textContent(),'I type good game');
    assert.equal(await bilingualSecondary.getAttribute('data-bgm-lyric-preview'),null);
    assert.equal(await bilingualSecondary.evaluate(el=>getComputedStyle(el).backgroundImage),'none');
    assert.equal(await bilingualMain.locator('[data-bgm-lyric-word]').first().evaluate(el=>el.style.getPropertyValue('--bgm-fill')),'50.0%');
    await verifyTranslationPlacement(1);
    await bilingualPage.getByRole('button',{name:'전체 가사',exact:true}).click();
    const activeBilingual=bilingualPage.locator('[data-bgm-lyrics-row][aria-current="true"]');
    assert.equal(await activeBilingual.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    assert.equal(await activeBilingual.evaluate(el=>getComputedStyle(el).textAlign),'center');
    const activeWord=activeBilingual.locator('[data-bgm-lyric-word]').first();
    assert.equal(await activeWord.evaluate(el=>getComputedStyle(el).backgroundImage),
      'linear-gradient(90deg, rgb(169, 206, 255) 50%, rgb(255, 255, 255) 50%)');
    const upcomingPart=bilingualPage.locator('[data-bgm-lyrics-row] .kinojo-bgm-lyric-part');
    const upcomingWord=bilingualPage.locator('[data-bgm-lyrics-text]').getByText('Why me?',{exact:true});
    assert.equal(await upcomingPart.textContent(),'[ISFJ] ');
    assert.equal(await upcomingPart.evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
    assert.equal(await upcomingWord.evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
    await bilingualSeek(2.4);
    assert.equal(await upcomingPart.evaluate(el=>getComputedStyle(el).color),'rgb(255, 182, 215)');
    assert.match(await upcomingWord.evaluate(el=>getComputedStyle(el).backgroundImage), /rgb\(255, 182, 215\).*rgb\(255, 255, 255\)/);
    assert.equal(await bilingualPage.locator('[data-bgm-lyrics-text]').getByText('good game',{exact:true}).evaluate(el=>getComputedStyle(el).color),'rgb(169, 206, 255)');
    await bilingualSeek(1);
    assert.equal(await upcomingWord.evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
    assert.equal(await activeBilingual.locator('[data-bgm-lyric-translation]').textContent(),'채팅창에 “수고했어”라고 쳐');
    assert.equal(await activeBilingual.locator('[data-bgm-lyric-translation]').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
    await bilingualPage.keyboard.press('Escape');
    await bilingualSeek(2.4);
    await bilingualPage.waitForFunction(()=>document.querySelector('[data-bgm-lyric-secondary]').textContent==='왜 나만?');
    assert.equal(await bilingualMain.textContent(),'[ISFJ] Why me?');
    assert.equal(await bilingualMain.locator('[data-bgm-lyric-word]').evaluate(el=>el.style.getPropertyValue('--bgm-lyric-color')),'#ffb6d7');
    await bilingualSeek(4.4);
    await bilingualPage.waitForFunction(()=>document.querySelector('[data-bgm-lyric-line]').textContent==='노래해 (함께)');
    assert.equal(await bilingualSecondary.isVisible(),false);
    await bilingualSeek(6.2);
    await bilingualPage.waitForFunction(()=>document.querySelector('[data-bgm-lyric-secondary]').textContent==='(그날의 나에게)');
    assert.equal(await bilingualMain.textContent(),'あの日の僕へ');
    await verifyTranslationPlacement(6.2);
    assert.equal(await bilingualSecondary.evaluate(el=>getComputedStyle(el).backgroundImage),'none');
    assert.equal(await bilingualMain.locator('[data-bgm-lyric-word]').first().evaluate(el=>el.style.getPropertyValue('--bgm-fill')),'40.0%');
    await bilingualPage.getByRole('button',{name:'전체 가사',exact:true}).click();
    const japaneseTranslation=activeBilingual.locator('[data-bgm-lyric-translation]');
    assert.equal(await japaneseTranslation.textContent(),'(그날의 나에게)');
    assert.equal(await japaneseTranslation.evaluate(el=>getComputedStyle(el).backgroundImage),'none');
    assert.ok((await japaneseTranslation.boundingBox()).y>(await activeBilingual.locator('[data-bgm-lyric-word]').last().boundingBox()).y);
    await bilingualSeek(7.25);
    await bilingualPage.waitForFunction(()=>document.querySelector('[data-bgm-lyric-secondary]').textContent==='(고마워)');
    assert.equal(await japaneseTranslation.textContent(),'(고마워)');
    await bilingualPage.close();

    editedLyric='첫 가사\n둘째 가사\n\n다음 연';
    const plainPage=await browser.newPage({viewport:{width:320,height:650}});
    await isolatePlaywrightPage(plainPage);
    await plainPage.addInitScript(()=>{
      localStorage.setItem('kinojo-bgm-playback-modes', JSON.stringify({shuffle:false,repeat:'all'}));
    });
    await plainPage.goto(base+'/m/ranking/');
    await openOptions(plainPage);
    await plainPage.getByRole('button',{name:'전체 가사',exact:true}).click();
    const plainBody=plainPage.locator('[data-bgm-plain-lyrics]');
    await plainBody.waitFor();
    assert.equal(await plainBody.innerText(),editedLyric);
    assert.equal(await plainPage.locator('[data-bgm-lyrics-text]').isVisible(),false);
    assert.equal(await plainPage.locator('[data-bgm-lyric-line]').isVisible(),false);
    await plainPage.close();

    editedLyric=lyric;
    const modePage=await browser.newPage({viewport:{width:320,height:650},reducedMotion:'reduce'});
    await isolatePlaywrightPage(modePage);
    await modePage.addInitScript(()=>{Math.random=()=>0;});
    // A direct subpage does not request autoplay, regardless of the browser policy.
    await modePage.goto(base+'/m/ranking/');
    await openOptions(modePage);
    const modeLike=modePage.locator('[data-bgm-like]');
    const shuffleMode=modePage.getByRole('button',{name:'셔플'});
    const repeat=modePage.locator('[data-bgm-repeat]');
    const modeTitle=modePage.locator('[data-bgm-title]');
    const audio=modePage.locator('audio');
    const modesSeek=modePage.getByRole('slider',{name:'재생 위치'});
    await modePage.getByRole('button',{name:'좋아요, 7개'}).waitFor();
    await modeLike.evaluate(button=>{button.click();button.click();});
    await modePage.getByRole('button',{name:'좋아요 취소, 8개'}).waitFor();
    assert.equal(voteRequests,1);
    await modeLike.click();
    await modePage.getByRole('button',{name:'좋아요, 7개'}).waitFor();
    await modeLike.click();
    await modePage.getByRole('button',{name:'좋아요 취소, 8개'}).waitFor();
    assert.equal(await audio.evaluate(el=>el.paused),true);
    assert.equal(await shuffleMode.getAttribute('aria-pressed'),'true');
    await shuffleMode.click();
    assert.equal(await shuffleMode.getAttribute('aria-pressed'),'false');
    assert.equal(await modeTitle.textContent(),'<두 번째 곡>');
    await repeat.click();
    assert.equal(await repeat.getAttribute('data-mode'),'one');
    assert.equal(await repeat.getByText('1',{exact:true}).isVisible(),true);
    await modePage.getByRole('button',{name:'재생',exact:true}).click();
    await modePage.waitForFunction(()=>document.querySelector('[data-home-bgm]').dataset.bgmFlow==='on');
    assert.equal(await modePage.locator('[data-home-bgm]').evaluate(el=>getComputedStyle(el,'::before').display),'none');
    await modePage.emulateMedia({ reducedMotion:'no-preference' });
    assert.equal(await modePage.locator('[data-home-bgm]').evaluate(el=>getComputedStyle(el,'::before').animationPlayState),'running');
    const finish=()=>modesSeek.evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input',{bubbles:true}));});
    await finish();
    await modePage.waitForFunction(()=>{const el=document.querySelector('audio');return !el.paused&&el.currentTime<2});
    assert.equal(await modeTitle.textContent(),'<두 번째 곡>');
    await repeat.click();
    assert.equal(await repeat.getAttribute('data-mode'),'off');
    await modePage.getByRole('button',{name:'다음 곡'}).click();
    assert.equal(await modeTitle.textContent(),'세 번째 곡');
    assert.equal(await modePage.locator('[data-bgm-play-count]').innerText(),'1.0만 회 재생');
    assert.equal(await modePage.getByRole('button',{name:'다음 곡'}).isDisabled(),true);
    await modePage.waitForFunction(()=>!document.querySelector('[data-bgm-seek]').disabled);
    await finish();
    await modePage.getByRole('button',{name:'재생',exact:true}).waitFor();
    assert.equal(await modePage.locator('[data-home-bgm]').getAttribute('data-bgm-flow'),null);
    await repeat.click();
    assert.equal(await repeat.getAttribute('data-mode'),'all');
    await modePage.getByRole('button',{name:'다음 곡'}).click();
    assert.equal(await modeTitle.textContent(),'첫 번째 곡');
    await modePage.reload();
    await openOptions(modePage);
    await modePage.waitForFunction(()=>!document.querySelector('[data-bgm-repeat]').disabled);
    assert.equal(await modeTitle.textContent(),'첫 번째 곡');
    assert.equal(await shuffleMode.getAttribute('aria-pressed'),'false');
    assert.equal(await repeat.getAttribute('data-mode'),'all');
    await modePage.getByRole('button',{name:'다음 곡'}).click();
    await modePage.getByRole('button',{name:'좋아요 취소, 8개'}).waitFor();
    await modePage.close();
    assert.equal(playRequests,0,'short plays and seeks do not count');
    const countPage=await browser.newPage({viewport:{width:320,height:650}});
    await isolatePlaywrightPage(countPage);
    await countPage.addInitScript(()=>localStorage.setItem('kinojo-bgm-playback-modes','{"shuffle":false,"repeat":"off"}'));
    await countPage.goto(base+'/m/ranking/');
    await openOptions(countPage);
    const count=countPage.locator('[data-bgm-play-count]');
    await countPage.getByText('999회 재생',{exact:true}).waitFor();
    await countPage.evaluate(()=>{
      const media=document.querySelector('audio');
      let position=0, time=0, paused=false, seeking=false;
      Object.defineProperties(media,{
        currentTime:{get:()=>position}, readyState:{get:()=>4},
        paused:{get:()=>paused}, seeking:{get:()=>seeking}
      });
      Object.defineProperty(performance,'now',{value:()=>time});
      const signal=name=>media.dispatchEvent(new Event(name));
      const playSeconds=seconds=>{for(let i=0;i<seconds;i++){time+=1000; position++; signal('timeupdate');}};
      signal('playing');
      playSeconds(5);
      paused=true;
      signal('pause');
      time+=30000;
      seeking=true;
      signal('seeking');
      position=40;
      signal('timeupdate');
      seeking=false;
      signal('seeked');
      paused=false;
      signal('playing');
      playSeconds(5);
      playSeconds(15);
    });
    await countPage.getByText('1.0천 회 재생',{exact:true}).waitFor();
    assert.equal(await count.getAttribute('title'),'1,000회 재생');
    assert.equal(playRequests,1,'a qualifying play is counted once after pause and seek');
    await countPage.close();
    const instPage=await browser.newPage({viewport:{width:320,height:650}});
    await isolatePlaywrightPage(instPage);
    await instPage.addInitScript(()=>localStorage.setItem('kinojo-bgm-playback-modes','{"shuffle":false,"repeat":"all"}'));
    await instPage.goto(base+'/m/ranking/');
    await openOptions(instPage);
    const vocals=instPage.getByRole('button',{name:'보컬',exact:true});
    await instPage.getByRole('button',{name:'다음 곡',exact:true}).click();
    assert.equal(await instPage.locator('[data-bgm-title]').textContent(),'<두 번째 곡>');
    assert.equal(await vocals.getAttribute('aria-pressed'),'true');
    await vocals.click();
    assert.equal(await vocals.getAttribute('aria-pressed'),'false');
    await instPage.getByRole('button',{name:'곡 목록',exact:true}).click();
    const instDialog=instPage.getByRole('dialog',{name:'곡 목록'});
    assert.equal(await instDialog.locator('[data-bgm-track]').count(),2);
    assert.equal(await instDialog.getByText('<두 번째 곡>',{exact:true}).count(),0);
    await instDialog.getByRole('button',{name:'곡 목록 닫기'}).click();
    await instPage.getByRole('button',{name:'재생',exact:true}).click();
    await instPage.waitForFunction(()=>document.querySelector('audio').currentTime>0.5);
    const instAudio=instPage.locator('audio');
    assert.match(await instAudio.getAttribute('src'),/\.inst-[12]\?v=/);
    const currentTitle=await instPage.locator('[data-bgm-title]').textContent();
    await vocals.click();
    assert.equal(await instPage.locator('[data-bgm-title]').textContent(),currentTitle);
    assert.match(await instAudio.getAttribute('src'),/\.mp3$/);
    await instPage.waitForFunction(()=>document.querySelector('audio').currentTime>0.4);
    assert.equal(await instPage.evaluate(()=>document.documentElement.scrollWidth),320);
    await instPage.reload();
    await openOptions(instPage);
    assert.equal(await vocals.getAttribute('aria-pressed'),'true');
    await instPage.close();
    for (const width of [1440, 320]) {
      const page = await browser.newPage({viewport:{width,height:840}});
      await isolatePlaywrightPage(page);
      await page.addInitScript(() => localStorage.setItem('kinojo-bgm-playback-modes', JSON.stringify({shuffle:false,repeat:'off'})));
      const embeds = [];
      await page.route('https://www.youtube.com/embed/**', async route => {
        embeds.push(route.request().url());
        await route.fulfill({body:'<title>YouTube video fixture</title>',contentType:'text/html'});
      });
      await page.goto(base+(width===1440 ? '/ranking/' : '/m/ranking/'));
      await openOptions(page);
      const video = page.getByRole('button',{name:'YouTube 영상 재생'});
      const audio = page.locator('audio');
      assert.equal(await page.locator('[data-bgm-video-dialog] iframe').count(),0);
      await page.getByRole('button',{name:'재생',exact:true}).click();
      await page.waitForFunction(() => document.querySelector('audio').currentTime>0);
      assert.deepEqual(embeds,[]);
      await video.click();
      const dialog = page.getByRole('dialog',{name:tracks[0].title});
      await dialog.frameLocator('iframe').locator('title').waitFor({state:'attached'});
      assert.deepEqual(embeds,['https://www.youtube.com/embed/'+tracks[0].youtubeId+'?autoplay=1&rel=0']);
      assert.equal(await dialog.getByRole('link').getAttribute('href'),'https://www.youtube.com/watch?v='+tracks[0].youtubeId);
      assert.equal(await audio.evaluate(element=>element.paused),true);
      const box = await dialog.boundingBox();
      assert.ok(Math.abs(box.x+box.width/2-width/2)<1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if (width===1440) await page.keyboard.press('Escape');
      else await dialog.getByRole('button',{name:'영상 닫기'}).click();
      await page.locator('[data-bgm-video-dialog] iframe').waitFor({state:'detached'});
      await page.waitForFunction(() => document.activeElement?.hasAttribute('data-bgm-video'));
      assert.equal(await page.locator('[data-bgm-video-dialog] iframe').count(),0);
      assert.equal(await audio.evaluate(element=>element.paused),true);
      const next = page.getByRole('button',{name:'다음 곡'});
      await next.click();
      assert.equal(await video.isDisabled(),true);
      await next.click();
      await video.click();
      assert.match(await page.getByRole('dialog',{name:tracks[2].title}).locator('iframe').getAttribute('src'), new RegExp('/'+tracks[2].youtubeId+'\\?'));
      await page.close();
    }
    for(const width of [1440,320]){
      commands=[];editedLyric=lyric;hasInstrumental=false;
      const page=await browser.newPage({viewport:{width,height:840}});
      await isolatePlaywrightPage(page);
      await page.goto(base+(width===1440?'/admin/':'/m/admin/'));
      const list=page.locator('#adminBgmList');
      await list.locator('[data-track]').first().waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      const upload=page.locator('#adminBgmUpload');
      await upload.locator('[name=file]').setInputFiles({name:'테스트.mp3',mimeType:'audio/mpeg',buffer:Buffer.from('ID3fixture')});
      await upload.locator('[name=cover]').setInputFiles({name:'cover.png',mimeType:'image/png',buffer:png});
      if(width===320) await upload.locator('[name=instrumental]').setInputFiles({name:'inst.mp3',mimeType:'audio/mpeg',buffer:Buffer.from('ID3instrumental')});
      await upload.getByRole('button',{name:'업로드'}).click();
      await page.getByText(width===320 ? '원곡·반주·커버 이미지를 업로드했습니다.' : '음원과 커버 이미지를 업로드했습니다.').waitFor();
      if(width===320) assert.equal(commands.find(row=>row.action==='upload-inst').id,tracks[0].id);
      const instChooser=page.waitForEvent('filechooser');
      await list.locator('[data-inst-edit]').first().click();
      await (await instChooser).setFiles({name:'inst.mp3',mimeType:'audio/mpeg',buffer:Buffer.from('ID3instrumental')});
      await page.getByText('반주 음원을 저장했습니다.').waitFor();
      assert.equal(await list.locator('[data-inst-edit]').first().textContent(),'반주 교체');
      assert.equal(commands.find(row=>row.action==='cover-upload').id,tracks[0].id);
      assert.equal(decodeURIComponent(commands.find(row=>row.action==='upload').title),'테스트');
      const row=list.locator('[data-track]').first();
      await row.getByLabel('곡 제목').fill('제목 수정');
      await row.getByLabel('목록 순서').fill('5');
      await row.getByLabel('YouTube 영상 주소').fill('https://youtu.be/'+tracks[0].youtubeId);
      await row.getByRole('button',{name:'저장'}).click();
      await page.getByText('곡 정보를 저장했습니다.').waitFor();
      assert.deepEqual(JSON.parse(commands.find(item=>item.action==='update').body),{id:tracks[0].id,title:'제목 수정',sort_order:5,youtubeUrl:'https://youtu.be/'+tracks[0].youtubeId});
      const picker=page.waitForEvent('filechooser');
      await row.getByRole('button',{name:'커버 이미지'}).click();
      await (await picker).setFiles({name:'cover.png',mimeType:'image/png',buffer:png});
      await page.getByText('커버 이미지를 저장했습니다.').waitFor();
      assert.equal(commands.filter(row=>row.action==='cover-upload').at(-1).id,tracks[0].id);
      await row.getByRole('button',{name:'가사 수정'}).click();
      const lyricDialog=page.getByRole('dialog',{name:'가사 관리',exact:true});
      const editor=lyricDialog.getByLabel('가사',{exact:true});
      await editor.waitFor();
      await page.waitForFunction(value=>document.querySelector('#adminBgmLyricsForm textarea').value===value,lyric);
      const nextLyric='[00:00.00]새 가사';
      await lyricDialog.locator('[type=file]').setInputFiles({name:'test.lrc',mimeType:'text/plain',buffer:Buffer.from(nextLyric)});
      await lyricDialog.getByText('가져온 내용을 확인한 뒤 가사 저장을 눌러 주세요.').waitFor();
      await lyricDialog.getByLabel('전체 가사 정렬').selectOption('right');
      await lyricDialog.getByRole('button',{name:'핑크',exact:true}).click();
      await lyricDialog.getByRole('button',{name:'선택 줄에 색 적용'}).click();
      await lyricDialog.getByLabel('파트 이름').fill('ISFJ');
      await lyricDialog.getByRole('button',{name:'선택 줄에 파트 이름 적용'}).click();
      await lyricDialog.getByRole('button',{name:'가사 저장'}).click();
      await lyricDialog.waitFor({state:'hidden'});
      await page.getByText('가사를 저장했습니다.').waitFor();
      assert.deepEqual(JSON.parse(commands.find(item=>item.action==='update-lyrics').body),{id:tracks[0].id,lyrics:'[align:right]\n[00:00.00][color:#ffb6d7][part:ISFJ]새 가사'});
      page.once('dialog', dialog=>dialog.accept());
      await row.getByRole('button',{name:'삭제'}).click();
      await page.getByText('곡을 삭제했습니다.').waitFor();
      assert.equal(JSON.parse(commands.find(item=>item.action==='delete').body).id,tracks[0].id);
      await page.close();
    }
    const allowed=await launch('no-user-gesture-required');
    try {
      const page=await allowed.newPage();
      await isolatePlaywrightPage(page);
      await page.goto(base);
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>0&&!document.querySelector('audio').muted);
      assert.equal(await page.getByRole('button',{name:'일시정지'}).isVisible(),true);
    } finally { await allowed.close(); }
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
});
