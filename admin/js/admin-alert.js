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
 </style>
 <div class="ah"><h2>키노조 알리미</h2><a href="/alert/" target="_blank" rel="noopener">설치 안내</a><a href="/app/" target="_blank" rel="noopener">아이폰 앱</a><button class="primary">새로고침</button></div>
 <p>배포 버전　Android 1.3.1　·　iPhone 1.0.10</p><h3>익명 누적 통계</h3><div class="anon nums"></div><details><summary>버전별 APK 다운로드</summary><div id="kj-versions"></div></details>
 <p>다운로드는 설치 페이지에서 APK 전송을 마친 횟수예요. 앱 내 업데이트는 제외해요. 플랫폼 비율은 집계 기능을 적용한 뒤 설치별 첫 실행을 기준으로 계산해요. 재설치하면 다시 집계될 수 있어요.</p>
 <h3>최근 7일 이용 기기 추정치</h3><div class="days nums"></div>
 <p>한국 시간 기준으로 앱을 연 날에 설치별로 하루 한 번 집계해요. Android 1.3.1과 iPhone 1.0.10부터 적용돼요. 여러 기기 사용, 재설치, 오프라인 이용에 따라 실제 인원과 차이가 있어요.</p>
 <p role="status"></p>`;
 const q=s=>root.querySelector(s),status=q('[role=status]'),anon=q('.anon'),versions=q('#kj-versions'),days=q('.days');
 function el(parent,tag,text){const node=document.createElement(tag);node.textContent=text;parent.append(node);return node}
 let seq=0;
 function clear(){seq++;days.replaceChildren();anon.replaceChildren();versions.replaceChildren();status.textContent=''}
 async function load(){
  const session=window.KinojoAuth?.getToken?.();if(!A.isMaster()||!session){clear();return}
  const id=++seq;status.textContent='통계를 확인하고 있어요…';
  try{let r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'admin',session}),cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error();let d=await r.json();if(id!==seq||session!==window.KinojoAuth?.getToken?.())return;
   days.replaceChildren();
   anon.replaceChildren();versions.replaceChildren();
   const totals=d.totals||[],sum=k=>totals.filter(x=>x.kind===k).reduce((a,x)=>a+Number(x.total),0);
   const android=sum('android'),ios=sum('ios'),n=android+ios;
   const ratio=x=>n?x+' · '+(100*x/n).toFixed(1)+'%':'0';
   for(let [k,v] of [['APK 다운로드',sum('web')],['Android 첫 실행',ratio(android)],['iPhone 첫 실행',ratio(ios)]])el(el(anon,'div',k),'b',v);
   for(const x of totals.filter(x=>x.kind==='web'))el(versions,'p','Android '+x.version+'　·　'+x.total+'회');
   if(!versions.childElementCount)el(versions,'p','아직 다운로드 기록이 없어요.');
   for(const [i,x] of (d.daily||[]).entries()){
    const tile=el(days,'div',i===0?'오늘':i===1?'어제':x.day.slice(5).replace('-','/'));
    el(tile,'b',(Number(x.android)+Number(x.ios))+'대');
    el(tile,'small','Android '+x.android+' · iPhone '+x.ios)
   }
   status.textContent='갱신 '+new Date().toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul'});
  }catch{if(id===seq){clear();status.textContent='조회하지 못했어요. Master 로그인과 네트워크를 확인해 주세요.'}}
 }
 window.addEventListener('kinojo:auth-changed',clear);window.addEventListener('pagehide',clear);
 q('button.primary').onclick=load;A.loadAlert=load;
})(window.KinojoAdmin)
