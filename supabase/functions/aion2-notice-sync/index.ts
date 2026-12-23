// Public Korean AION2 board only. No incoming URLs or user-supplied notice content.
const api="https://api-community.plaync.com/aion2/board/notice_ko/article";
const minute=60000,day=1440*minute;
const valid=id=>/^[a-f0-9]{24}$/.test(id);
const iso=t=>new Date(t).toISOString();
const pending=x=>["planned","extended","active"].includes(x.phase);
function plain(h){
 return String(h||"").replace(/<(s|del|strike|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi," ")
 .replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;|\u200b/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"')
 .replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/\s+/g," ").trim();
}
function dateK(text,ref){
 const m=text.match(/(?:(20\d\d)[.년/-]\s*)?(\d{1,2})[./월-]\s*(\d{1,2})(?:일)?/);
 if(!m)return null;
 const y=new Date(ref+540*minute).getUTCFullYear();
 const choices=(m[1]?[+m[1]]:[y-1,y,y+1]).map(year=>Date.UTC(year,+m[2]-1,+m[3])-540*minute)
  .filter(t=>new Date(t+540*minute).getUTCDate()===+m[3]&&+m[2]>=1&&+m[2]<=12);
 return choices.sort((a,b)=>Math.abs(a-ref)-Math.abs(b-ref))[0]??null;
}
function maintenance(title,body,posted){
 const flat=title.replace(/\s/g,""), first=body.slice(0,420);
 if(!/점검/.test(flat)||/무점검|결제|홈페이지|웹사이트|스토어|퍼플런처|고객센터|네트워크회선/.test(flat))return {};
 const scope=(title+" "+(body.match(/(?:점검\s*대상|대상\s*서버)\s*[:：]\s*([^■※]{1,65})/)?.[1]||"")).replace(/\s/g,"");
 if(/서버/.test(scope)&&!/지켈|전체서버|모든서버|전서버/.test(scope))return {phase:"review",scope:"서버 확인 필요"};
 if(!/AION2|아이온2|게임|정기점검|임시점검|긴급점검|지켈/.test(flat)&&!/게임\s*(?:접속|이용)/.test(body))return {phase:"review"};
 const d=dateK(title,posted)??dateK(first.slice(0,135),posted);
 const row=body.match(/점검\s*(?:일시|기간|시간|일정)\s*[:：]?\s*((?:(?:20\d\d[.년/-]\s*)?\d{1,2}[./월-]\s*\d{1,2}일?\s*(?:\([월화수목금토일]\))?\s*)?)([01]?\d|2[0-3]):([0-5]\d)\s*(?:~|～|–|-|부터)\s*([^■※]{0,84})/);
 let start=null,end=null;
 if(row){
  const base=dateK(row[1],posted)??d;
  if(base!=null){
   start=base+(+row[2]*60+ +row[3])*minute;
   const until=row[4].split(/(?:미정|추후|별도|완료\s*시)/)[0];
   const tm=until.match(/([01]?\d|2[0-3]):([0-5]\d)/);
   if(tm){end=(dateK(until.split(tm[0])[0],base)??base)+(+tm[1]*60+ +tm[2])*minute;if(end<start)end+=day;}
  }
 }
 const complete=/점검(?:이|을)?\s*(?:조기\s*)?(?:완료|종료)(?:되었|되어|됐|하였|했)|정상적으로\s*게임을\s*이용하실 수 있/.test(first)
   && !/일부\s*(?:서버|완료)|부분\s*완료|재점검\s*(?:진행|중)/.test(first);
 const cancelled=/점검(?:이|을)?\s*취소(?:되었|되어|됐|했)|\(취소\)/.test(first+" "+title);
 const extended=/\(.*연장.*\)|점검.{0,30}연장(?:되었|되어|됩|합니다|됐)/.test(title+" "+first);
 const ongoing=/점검(?:이|을)?\s*진행\s*중|점검(?:이|을)?\s*시작(?:되었|됐|했)/.test(first);
 if(extended){
  const ext=first.match(/(?:종료\s*(?:예정\s*)?(?:시각|시간)|연장\s*(?:종료|시간)|점검(?:이|을)?)\s*[:：]?\s*([01]?\d|2[0-3]):([0-5]\d)\s*(?:까지|로|으로|연장)/);
  if(ext&&start){end=Date.parse(iso(start+540*minute).slice(0,10)+"T00:00:00+09:00")+(+ext[1]*60+ +ext[2])*minute;if(end<start)end+=day;}
  if(/종료.{0,15}(?:추후|미정|별도)/.test(first))end=null;
 }
 const phase=complete?"done":cancelled?"cancelled":ongoing?"active":start?(extended?"extended":"planned"):"review";
 return {phase,start:start?iso(start):null,end:end?iso(end):null,scope:scope.includes("지켈")?"지켈":"게임",date:d?iso(d):null};
}
function label(x,t){
 if(!pending(x))return x.phase||"news";
 if(x.start&&Date.parse(x.start)>t)return x.phase;
 if(x.end&&Date.parse(x.end)<=t)return "waiting";
 return x.phase==="active"?"active":x.phase==="extended"?"extended":"checking";
}
async function digest(text){
 const a=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text.replace(/\s/g,"")));
 return Array.from(new Uint8Array(a),n=>n.toString(16).padStart(2,"0")).join("");
}
async function get(path){
 const r=await fetch(api+path,{redirect:"error",signal:AbortSignal.timeout(5500)});
 if(!r.ok){
  const ex=new Error("HTTP "+r.status), v=r.headers.get("retry-after");
  ex.retry=Math.max(0,Number(v)||Math.ceil((Date.parse(v)-Date.now())/1000)||0);
  throw ex;
 }
 const s=await r.text();if(s.length>2500000)throw Error("oversize");return JSON.parse(s);
}
async function collect(old,now=Date.now()){
 const before=old.items||[], byId=new Map(before.map(x=>[x.id,x]));
 let cursor="0", list=[];
 for(let page=0;page<3;page++){
  const data=await get("/search/moreArticle?moreSize=20&moreDirection=BEFORE&previousArticleId="+cursor);
  const rows=data.contentList?.filter(x=>valid(x.id)&&x.title&&x.statusCode==1&&x.visibilityCode==1&&Number.isFinite(Date.parse(x.timestamps?.postedAt)));
  if(!rows?.length)throw Error("empty");
  list.push(...rows);
  if(!before.length||!data.hasMore||rows.some(x=>byId.has(x.id)))break;
  cursor=rows.at(-1).id;
 }
 const tasks=[];
 for(const row of list){
  const prev=byId.get(row.id), stamp=row.timestamps.updatedAt||row.timestamps.postedAt;
  if(!prev||stamp!==prev.updated||plain(row.title)!==prev.title)tasks.push({...row,stamp});
 }
 for(const x of before.filter(x=>pending(x)||x.phase==="review"||!x.readAt||list.slice(0,5).some(y=>y.id===x.id)).sort((a,b)=>(a.readAt||0)-(b.readAt||0))){
  const urgent=pending(x)&&(!x.start||Date.parse(x.start)-now<10*minute);
  if((!x.readAt||now-x.readAt>=(urgent?20000:30*minute))&&!tasks.some(r=>r.id===x.id))tasks.push({id:x.id,title:x.title,stamp:x.updated,timestamps:{postedAt:x.posted}});
 }
 tasks.sort((a,b)=>Number(/점검|긴급/.test(b.title))-Number(/점검|긴급/.test(a.title)));
 const events=old.events||[], t0=Date.now();
 let remaining=old.seed||(!old.ready?list.map(x=>x.id):[]);
 for(const row of tasks.slice(0,5)){
  if(Date.now()-t0>11500)break;
  const prev=byId.get(row.id);
  if(!prev)byId.set(row.id,{id:row.id,posted:row.timestamps.postedAt,updated:row.stamp,title:plain(row.title).slice(0,190),summary:"상세 확인 중",phase:/점검/.test(row.title)?"review":undefined});
  let d;
  try{d=await get("/"+row.id);}catch(error){
   if(error.message==="HTTP 404"){const prior=byId.get(row.id);byId.set(row.id,{...prior,readAt:now});continue;}
   throw error;
  }
  const a={...d?.article?.content,title:d?.article?.contentMeta?.title};
  if(!a||a.id!==row.id||!a.title)throw Error("detail");
  const title=plain(a.title).slice(0,190),body=plain(a.content),posted=row.timestamps.postedAt;
  const state=maintenance(title,body,Date.parse(posted));
  if(pending(prev||{})&&(!state.phase||state.phase==="review"))Object.assign(state,{phase:prev.phase,start:prev.start,end:prev.end,scope:prev.scope,date:prev.date});
  const text=body.replace(/^.*?안녕하세요.{0,45}?(?:입니다\.|드립니다\.)/,"").trim();
  const hash=await digest(title+"|"+body);
  const item={id:row.id,title,posted,updated:row.stamp,summary:text.slice(0,135)+(text.length>135?"…":"")||"상세 확인 중",hash,readAt:now,...state};
  if(prev?.closedBy&&item.phase!=="active"&&prev.start===item.start){item.phase="done";item.closedBy=prev.closedBy;}
  if(prev?.hash&&prev.hash!==hash&&prev.end!==item.end&&pending(item))item.previousEnd=prev.end;
  else if(prev?.previousEnd)item.previousEnd=prev.previousEnd;
  byId.set(row.id,item);
  await new Promise(r=>setTimeout(r,200));
 }
 const all=[...byId.values()].sort((a,b)=>Date.parse(b.posted)-Date.parse(a.posted));
 for(const end of all.filter(x=>x.phase==="done"&&x.date&&!x.closedBy)){
  for(const earlier of all.filter(x=>x.phase==="review"&&x.date===end.date&&x.scope===end.scope&&x.posted<end.posted&&x.title.includes("사전 안내"))){earlier.phase="done";earlier.closedBy=end.id;}
  const candidates=all.filter(x=>pending(x)&&x.date===end.date&&x.scope===end.scope&&x.posted<end.posted&&x.start&&Date.parse(x.start)<=Date.parse(end.updated)&&(!end.start||end.start===x.start));
  if(candidates.length===1){candidates[0].phase="done";candidates[0].closedBy=end.id;}
 }
 for(const x of all){
  const prior=before.find(y=>y.id===x.id),status=label(x,now);
  if(!remaining.includes(x.id)&&!x.closedBy&&(!prior||prior.status!==status||prior.hash!==x.hash)){
   events.unshift({id:x.id,at:iso(now),status,changed:!!prior});
  }
  x.status=status;
 }
 remaining=remaining.filter(id=>!byId.get(id)?.readAt);
 const items=all.filter((x,i)=>i<24||pending(x)||remaining.includes(x.id));
 const hot=items.some(x=>pending(x)&&(!x.start||Date.parse(x.start)<=now+10*minute));
 return {data:{items,events:events.slice(0,18),ready:true,seed:remaining},delay:hot||remaining.length?30:60};
}
async function rpc(name,body){
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const r=await fetch(Deno.env.get("SUPABASE_URL")+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(4000)});
 if(!r.ok)throw Error("database");return await r.json();
}
Deno.serve(async req=>{
 if(req.method!=="POST"||Number(req.headers.get("content-length")||0)>160)return new Response(null,{status:405});
 const ticket=(await req.json().catch(()=>null))?.ticket;
 if(!/^[a-f0-9-]{36}$/.test(ticket))return new Response(null,{status:403});
 const p={p_ticket:ticket};
 let old;
 try{old=await rpc("kj_feed_take",p)}catch{console.warn("feed_take_unconfirmed");return new Response(null,{status:503});}
 if(!old)return new Response(null,{status:403});
 let result;
 try{
  const {data,delay}=await collect(old);
  result={p_data:data,p_delay:delay,p_error:null};
 }catch(e){
  console.warn("feed_collect_failed");result={p_data:null,p_delay:Math.min(2147483646,e.retry||0),p_error:/^HTTP \d{3}$|^empty$|^detail$/.test(e.message)?e.message:"수집 응답 확인 필요"};
 }
 let ok;
 try{ok=await rpc("kj_feed_finish",{...p,...result});}
 catch{
   // Retry only the ticket-fenced write. Never rerun collection or overwrite a newer lease.
   console.warn("feed_finish_unconfirmed");
   try{ok=await rpc("kj_feed_finish",{...p,...result});}
   catch{console.warn("feed_finish_retry_failed");return new Response(null,{status:503});}
 }
 return new Response(null,{status:ok?204:409});
});
