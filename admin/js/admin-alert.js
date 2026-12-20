(function(A){
 const root=document.querySelector('#alert-console'),endpoint='https://josvoltpktvwysrasffq.supabase.co/functions/v1/kinojo-alert-activity';
 if(!root)return;
 root.innerHTML=`<style>
 #alert-console{min-width:0;color:#17294a}
 #alert-console .ah,#alert-console .filters{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px}
 #alert-console .ah h2{margin:0 auto 0 0;font-size:20px}
 #alert-console :is(button,select,input,.ah a){font:inherit;font-size:13px;min-height:38px;border-radius:9px;padding:8px 12px;border:1px solid #dbe3f1;background:white;color:#183454;text-decoration:none;max-width:100%}
 #alert-console button{cursor:pointer}
 #alert-console button.primary{background:#225ce3;color:white;border-color:#225ce3}
 #alert-console .nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(132px,44%),1fr));gap:9px;margin:14px 0}
 #alert-console .nums div{border:1px solid #dfe7f4;border-radius:13px;padding:14px 12px;background:#f6f9ff;font-size:13px}
 #alert-console .nums b{display:block;color:#1955ca;font-size:25px;margin-top:5px}
 #alert-console :is(small,p){color:#5a6e89;font-size:12px;line-height:1.65;display:block}
 #alert-console .filters input{flex:1 1 180px}
 #alert-console .list{container-type:inline-size}
 #alert-console .arow{display:grid;grid-template-columns:1.05fr 1.2fr 1.15fr 1fr .85fr;align-items:start;gap:12px;padding:15px 6px;border-bottom:1px solid #e3eaf5;font-size:13px;overflow-wrap:anywhere;line-height:1.6}
 #alert-console .ahead{background:#f3f6fb;padding:9px 6px;font-weight:bold}
 #alert-console .stale{color:#a85113;font-weight:bold}
 #alert-console .navpg{display:flex;justify-content:center;align-items:center;gap:12px;margin:14px}
 @container(max-width:730px){#alert-console .ahead{display:none}#alert-console .arow:not(.ahead){grid-template-columns:1fr 1fr;border:1px solid #dbe5f5;border-radius:12px;margin:10px 0;padding:12px}#alert-console .arow div:before{display:block;content:attr(data-label);color:#687991;font-size:11px}#alert-console .arow div:first-child{grid-column:1/-1}}
 </style>
 <div class="ah"><h2>키노조 알리미</h2><a href="/alert/" target="_blank" rel="noopener">설치 안내</a><a href="/app/" target="_blank" rel="noopener">아이폰 앱</a><button class="primary">새로고침</button></div>
 <p>배포 버전　Android 1.2.2　·　iPhone 1.0.6</p><h3>익명 누적 통계</h3><div class="anon nums"></div><details><summary>버전별 APK 다운로드</summary><div id="kj-versions"></div></details>
 <p>다운로드는 설치 페이지에서 APK 전송을 마친 횟수예요. 앱 내 업데이트는 제외해요. 플랫폼 비율은 집계 기능을 적용한 뒤 설치별 첫 실행을 기준으로 계산해요. 재설치하면 다시 집계될 수 있어요.</p>
 <h3>기록 공유 기기</h3><div class="shared nums"></div>
 <div class="filters"><input placeholder="대표 캐릭터 · 기기 · 버전 검색" aria-label="기기 검색"><select aria-label="플랫폼"><option value="">전체 플랫폼</option><option value="android">Android</option><option value="ios">iPhone</option></select><select aria-label="이용 상태"><option value="">전체 상태</option><option value="login">로그인 이력 있음</option><option value="guest">로그인 이력 없음</option><option value="7">7일 이상 미실행</option><option value="30">30일 이상 미실행</option></select></div>
 <p role="status"></p><div class="list"></div><div class="navpg"></div>
 <p>기록 공유에 동의한 기기만 목록에 표시해요. 미실행 기간은 마지막 온라인 실행부터 계산하며 오프라인 사용은 반영되지 않아요. 캐릭터는 계정별 현재 대표 캐릭터이며 로그인 시각은 한국 시간 기준이에요. 최대 180일 보관</p>`;
 const q=s=>root.querySelector(s),[platform,filter]=root.querySelectorAll('select'),status=q('[role=status]'),input=q('input'),list=q('.list'),nav=q('.navpg'),nums=q('.shared'),anon=q('.anon'),versions=q('#kj-versions');
 let rows=[],page=0,seq=0,stamp='';
 const date=t=>t?new Date(Date.parse(t)+32400000).toISOString().slice(0,16).replace('T',' '):'—';
 const age=t=>Math.max(0,Date.now()-Date.parse(t));
 const since=t=>{let m=Math.floor(age(t)/60000);return m<1?'방금':m<60?m+'분 전':m<1440?Math.floor(m/60)+'시간 전':Math.floor(m/1440)+'일 전'};
 function el(p,tag,str,c){let e=document.createElement(tag);if(c)e.className=c;if(str!=null)e.textContent=str;p.append(e);return e}
 const labels=['기기 · 버전','로그인 캐릭터 · 최근 로그인','최초 실행 확인','마지막 실행','미실행 기간'];
 function render(){
  let f=filter.value,query=input.value.trim().toLowerCase();
  let data=rows.filter(r=>(!platform.value||r.platform===platform.value)&&(!f||(f==='login'?r.accounts?.length:f==='guest'?r.launched&&!r.accounts:r.launched&&age(r.launched)>=Number(f)*86400000))&&[r.id,r.model,r.version,...(r.accounts||[]).map(a=>a.name)].join(' ').toLowerCase().includes(query));
  if(f==='7'||f==='30')data.sort((a,b)=>Date.parse(a.launched)-Date.parse(b.launched));
  list.replaceChildren();nav.replaceChildren();status.textContent=stamp+' · '+data.length+'건'+(data.length?'':' · 표시할 기록이 없어요.');
  if(!data.length)return;
  let head=el(list,'div',null,'arow ahead');labels.forEach(x=>el(head,'div',x));
  for(let r of data.slice(page*30,page*30+30)){
   const row=el(list,'div',null,'arow'),[d,a,b,c,e]=labels.map(x=>{let v=el(row,'div');v.dataset.label=x;return v});
   el(d,'b',r.model);el(d,'small',({android:'Android',ios:'iOS'})[r.platform]+' '+r.version+' · '+r.id);
   if(r.accounts?.length)for(const u of r.accounts){el(a,'b',u.name);el(a,'small',date(u.at))}else a.textContent='이력 없음';
   b.textContent=date(r.first_seen);c.textContent=date(r.launched);
   e.textContent=since(r.launched).replace(' 전','');if(age(r.launched)>=604800000)e.className='stale';
  }
  if(data.length>30){let b=el(nav,'button','이전');b.disabled=!page;b.onclick=()=>{page--;render()};el(nav,'span',(page+1)+' / '+Math.ceil(data.length/30));b=el(nav,'button','다음');b.disabled=(page+1)*30>=data.length;b.onclick=()=>{page++;render()}}
 }
 function clear(){seq++;rows=[];list.replaceChildren();nums.replaceChildren();anon.replaceChildren();versions.replaceChildren();nav.replaceChildren();status.textContent='';input.value=''}
 async function load(){
  const session=window.KinojoAuth?.getToken?.();if(!A.isMaster()||!session){clear();return}
  const id=++seq;status.textContent='기기 기록을 확인하고 있어요…';
  try{let r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'admin',session}),cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error();let d=await r.json();if(id!==seq||session!==window.KinojoAuth?.getToken?.())return;
   rows=d.rows;nums.replaceChildren();page=0;
   anon.replaceChildren();versions.replaceChildren();
   const totals=d.totals||[],sum=k=>totals.filter(x=>x.kind===k).reduce((a,x)=>a+Number(x.total),0);
   const android=sum('android'),ios=sum('ios'),n=android+ios;
   const ratio=x=>n?x+' · '+(100*x/n).toFixed(1)+'%':'0';
   for(let [k,v] of [['APK 다운로드',sum('web')],['Android 첫 실행',ratio(android)],['iPhone 첫 실행',ratio(ios)]])el(el(anon,'div',k),'b',v);
   for(const x of totals.filter(x=>x.kind==='web'))el(versions,'p','Android '+x.version+'　·　'+x.total+'회');
   if(!versions.childElementCount)el(versions,'p','아직 다운로드 기록이 없어요.');
   for(let [k,v] of [['공유 기기',d.devices],['로그인 기기',rows.filter(x=>x.accounts?.length).length],['7일 이상 미실행',rows.filter(x=>x.launched&&age(x.launched)>=604800000).length]])el(el(nums,'div',k),'b',v);
   stamp='갱신 '+date(new Date().toISOString())+(rows.length===5000?' · 최근 5,000행':'');render()
  }catch{if(id===seq){clear();status.textContent='조회하지 못했어요. Master 로그인과 네트워크를 확인해 주세요.'}}
 }
 window.addEventListener('kinojo:auth-changed',clear);window.addEventListener('pagehide',clear);
 q('button.primary').onclick=load;input.oninput=platform.onchange=filter.onchange=()=>{page=0;render()};A.loadAlert=load;
})(window.KinojoAdmin)
