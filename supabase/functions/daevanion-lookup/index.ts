// Public, read-only profile lookup. Only the shared PLAYNC request clock is updated.
const base = Deno.env.get("SUPABASE_URL")!;
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const headers = {apikey:secret, Authorization:"Bearer "+secret, "Content-Type":"application/json"};
const cors = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type", "Cache-Control":"no-store"};
const reply = (body:unknown,status=200)=>Response.json(body,{status,headers:cors});
const boards = ["네자칸","지켈","바이젤","트리니엘","루미엘"];
const costs:Record<string,number>={Common:1,Rare:2,Legend:3,Unique:4};
async function rest(path:string,body?:unknown){
  const response = await fetch(base+"/rest/v1/"+path,{headers,method:body?"POST":"GET",body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
  if(!response.ok) throw Error("database");
  return response.json();
}
async function get(path:string,params:Record<string,string>){
  const wait=await rest("rpc/kinojo_daevanion_gate",{p_pause:0});
  if(!Number.isInteger(wait)||wait<0) throw Error("busy");
  if(wait) await new Promise(resolve=>setTimeout(resolve,wait));
  const res=await fetch("https://aion2.plaync.com"+path+"?"+new URLSearchParams(params),{
    headers:{Accept:"application/json","Accept-Language":"ko-KR"},signal:AbortSignal.timeout(8000)});
  if(res.status===429){
    await rest("rpc/kinojo_daevanion_gate",{p_pause:Math.max(30,parseInt(res.headers.get("retry-after")||"")||30)});
    throw Error("busy");
  }
  if(!res.ok)throw Error("upstream");
  return res.json();
}
const pending=new Map<string,Promise<unknown>>();
async function lookup(name:string,server:string,extra:string){
  const regions=await rest("server_master?select=server_id,server_name&is_active=eq.true&or="+encodeURIComponent("(server_name.eq."+server+",server_short_name.eq."+server+")"));
  if(regions.length!==1)return {ok:false,message:"서버 이름을 확인해 주세요."};
  const serverId=String(regions[0].server_id);
  const result=await get("/ko-kr/api/search/aion2/search/v2/character",{keyword:name,serverId,page:"1",size:"20"});
  const hit=result.list?.find((v:any)=>String(v.serverId)===serverId&&String(v.name).replace(/<[^>]+>/g,"").toLowerCase()===name.toLowerCase());
  if(!hit?.characterId)return {ok:false,message:"해당 서버에 일치하는 캐릭터가 없습니다."};
  const params={lang:"ko",serverId,characterId:decodeURIComponent(hit.characterId)};
  const {profile,daevanion}=await get("/api/character/info",params);
  if(String(profile?.serverId)!==serverId||String(profile?.characterName).toLowerCase()!==name.toLowerCase()||!profile.className)throw Error("identity");
  const summary={name:profile.characterName,server:regions[0].server_name,className:profile.className};
  const list=daevanion?.boardList||daevanion?.daevanionList||[];
  if(extra){
    const b=list.find((v:any)=>(v.name||v.boardName)===extra);
    const id=String(b?.id||b?.boardId||"");
    if(!id||Number(b.totalNodeCount)!==152)throw Error("invalid extra board");
    const {nodeList}=await get("/api/character/daevanion/detail",{...params,id,boardId:id});
    const cells=nodeList.filter((n:any)=>n.type==="Stat").map((n:any)=>{
      const p=(Number(n.row)-1)*15+Number(n.col);
      if(String(n.boardId)!==id||!Number.isInteger(p)||p<1||p>225||p===113||!Object.hasOwn(costs,n.grade)||![0,1].includes(Number(n.open)))throw Error("bad cell");
      const effects=n.effectList.map((e:any)=>String(e.desc)).filter(Boolean);
      if(!effects.length)throw Error("missing effect");
      return {p,grade:n.grade,on:!!Number(n.open),effects};
    });
    if(cells.length!==152||new Set(cells.map((n:any)=>n.p)).size!==152||cells.filter((n:any)=>n.on).length!==Number(b.openNodeCount))throw Error("missing cells");
    return {ok:true,...summary,extra,cells};
  }
  const active:number[][]=[];
  let points=0;
  for(const title of boards){
    const b=list.find((v:any)=>(v.name||v.boardName)===title);
    const id=String(b?.id||b?.boardId||"");
    if(!id)throw Error("incomplete");
    if(b.openNodeCount===0){active.push([]);continue}
    const {nodeList}=await get("/api/character/daevanion/detail",{...params,id,boardId:id});
    const cells:number[]=[];
    for(const row of nodeList){
      if(!Number(row.open)||row.type==="Start")continue;
      const p=(row.row-1)*15+Number(row.col);
      if(!Number.isInteger(p)||p<1||p>225||String(row.boardId)!==id||!Object.hasOwn(costs,row.grade)||cells.includes(p))throw Error("invalid");
      points+=costs[row.grade];cells.push(p);
    }
    if(cells.length!==Number(b.openNodeCount))throw Error("incomplete");
    active.push(cells);
  }
  // Reuse the profile response. Additional boards never change the shared point budget.
  const openCounts:Record<string,number>={};
  for(const b of list){
    const name=b.name||b.boardName;
    if(["아리엘","아스펠","마르쿠탄","유스티엘"].includes(name)&&Number(b.totalNodeCount)===152&&Number.isInteger(b.openNodeCount)&&b.openNodeCount>=0&&b.openNodeCount<=152)openCounts[name]=b.openNodeCount;
  }
  return {ok:true,...summary,points,active,openCounts};
}
async function validKey(key:string){
  if(!key.startsWith("sb_publishable_")||key.length>160)return false;
  const keys=Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}"));
  if(keys.length)return keys.includes(key);
  const check=await fetch(base+"/auth/v1/settings",{headers:{apikey:key},signal:AbortSignal.timeout(5000)});
  await check.body?.cancel();
  return check.ok;
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return reply({ok:false},405);
  try{
    if(!await validKey(req.headers.get("apikey")||""))return reply({ok:false,message:"사이트를 새로고침해 주세요."},401);
    const body=await req.json().catch(()=>null);
    const name=String(body?.name||"").trim(),server=String(body?.server||"").trim();
    if(!/^[가-힣a-zA-Z0-9]{1,20}$/.test(name)||!/^[가-힣]{1,12}$/.test(server))return reply({ok:false,message:"캐릭터명[서버] 형식으로 입력해 주세요."});
    const extra=body?.extraBoard||"";
    if(extra&&!["아리엘","아스펠","마르쿠탄","유스티엘"].includes(extra))return reply({ok:false,message:"추가 보드 이름을 확인해 주세요."});
    const key=name.toLowerCase()+"@"+server+":"+extra;
    if(!pending.has(key))pending.set(key,lookup(name,server,extra).finally(()=>pending.delete(key)));
    return reply(await pending.get(key));
  }catch(e){
    return reply({ok:false,message:e instanceof Error&&e.message==="busy"?"공식 조회가 혼잡합니다. 잠시 후 다시 시도해 주세요.":"공식 보드를 확인하지 못했습니다. 잠시 후 다시 조회하거나 직접 입력해 주세요."});
  }
});