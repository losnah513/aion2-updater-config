/* KINOJO Character Detail Refresh
 * API 305.3 · 2026-08-10
 * - 수동 요청과 아르카나 이용 캐릭터의 서버 갱신에서 상세를 순차 수집한다.
 * - 기본 캐릭터 조회에는 상세 호출을 추가하지 않는다.
 * - 캐릭터별 공용 실행 잠금과 완료 후 30분 쿨타임을 Server에서 적용한다.
 */

const CORS: Record<string,string> = {
  "access-control-allow-origin":"*",
  "access-control-allow-headers":"authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods":"POST, OPTIONS",
  "content-type":"application/json; charset=utf-8",
  "cache-control":"no-store",
  "x-content-type-options":"nosniff"
};
const API_VERSION="305.18";
const CONTRACT="302";
const SUPABASE_URL=String(Deno.env.get("SUPABASE_URL")||"").replace(/\/$/,"");
const SERVICE_ROLE_KEY=String(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"");
const FUNCTION_NAME="character-detail-refresh";
const OFFICIAL_BASE="https://aion2.plaync.com";
const ACTIVE_STATUSES=new Set(["queued","running","waiting"]);
const TERMINAL_STATUSES=new Set(["completed","partial_failed","failed"]);
const WEAPON_SLOTS=new Set(["MainHand","SubHand"]);
const ARMOR_SLOTS=new Set(["Helmet","Shoulder","Torso","Belt","Pants","Gloves","Boots","Cape","Rune1","Rune2"]);
const SKILL_SLOTS=new Set([...WEAPON_SLOTS,
  "Helmet","Shoulder","Torso","Pants","Gloves","Boots","Cape",
  "Necklace","Earring1","Earring2","Ring1","Ring2",
  "Arcana1","Arcana2","Arcana3","Arcana4","Arcana5","Arcana6"]);
const SKILL_BOARDS=new Set(["네자칸","지켈","바이젤","트리니엘"]);
const isArcana=(body:Record<string,any>)=>body.clientVersion==="KINOJO_WEB_ARCANA";
const SLOT_LABELS:Record<string,string>={
  MainHand:"주무기",SubHand:"보조무기",Helmet:"투구",Shoulder:"어깨",Torso:"상의",Pants:"하의",Gloves:"장갑",Boots:"장화",Cape:"망토",
  Belt:"허리띠",Necklace:"목걸이",Earring1:"귀걸이 1",Earring2:"귀걸이 2",EarringL:"귀걸이 1",EarringR:"귀걸이 2",
  Ring1:"반지 1",Ring2:"반지 2",Bracelet1:"팔찌 1",Bracelet2:"팔찌 2",Brooch1:"브로치 1",Brooch2:"브로치 2",
  Rune1:"룬 1",Rune2:"룬 2",Amulet:"아뮬렛",Seal1:"인장 1",Seal2:"인장 2",Pendant:"펜던트",
  Arcana1:"아르카나 1",Arcana2:"아르카나 2",Arcana3:"아르카나 3",Arcana4:"아르카나 4",
  Arcana5:"아르카나 5",Arcana6:"아르카나 6",Arcana7:"아르카나 7",Arcana8:"아르카나 8"
};
const SLOT_ORDER:Record<string,number>={
  MainHand:10,SubHand:20,Helmet:30,Shoulder:40,Torso:50,Belt:60,Pants:70,Gloves:80,Cape:90,Boots:100,Rune1:110,Rune2:120,
  Earring1:210,Earring2:220,EarringL:210,EarringR:220,Necklace:230,Amulet:240,Brooch1:250,Brooch2:260,Ring1:270,Ring2:280,
  Bracelet1:290,Bracelet2:300,Seal1:301,Seal2:302,Pendant:310,
  Arcana1:410,Arcana2:420,Arcana3:430,Arcana4:440,Arcana5:450,Arcana6:460,Arcana7:470,Arcana8:480,Arcana9:490,Arcana10:500
};

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:CORS});
const object=(value:unknown):Record<string,any>=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,any>:{};
const clean=(value:unknown,max=1200)=>String(value??"").trim().slice(0,max);
const positiveInt=(value:unknown)=>{const n=Number(value);return Number.isFinite(n)&&n>0?Math.trunc(n):null;};
const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,Math.max(0,ms)));
const normalizeName=(value:unknown)=>clean(value,160).normalize("NFKC").replace(/[\s\u200B-\u200D\uFEFF]+/g,"").toLocaleLowerCase("ko-KR");

class DetailError extends Error{
  code:string;status:number;retryable:boolean;rateLimited:boolean;retryAfterMs:number;
  constructor(message:string,code="DETAIL_REFRESH_FAILED",status=500,options:Record<string,any>={}){
    super(message);this.code=code;this.status=status;this.retryable=options.retryable!==false;
    this.rateLimited=options.rateLimited===true;this.retryAfterMs=Math.max(0,Number(options.retryAfterMs||0));
  }
}

function serviceHeaders(extra:Record<string,string>={}){
  if(!SUPABASE_URL||!SERVICE_ROLE_KEY)throw new DetailError("Supabase service 환경 설정이 없습니다.","SERVER_CONFIG_MISSING",500,{retryable:false});
  return {apikey:SERVICE_ROLE_KEY,authorization:`Bearer ${SERVICE_ROLE_KEY}`,"content-type":"application/json",...extra};
}

async function boundedDetailFetch(url:string|URL,options:RequestInit,timeoutMs=30000){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const response=await fetch(url,{...options,signal:controller.signal});
    const raw=await response.text();
    return {ok:response.ok,status:response.status,text:async()=>raw};
  }catch(error){
    if(controller.signal.aborted)throw new DetailError('Server 응답 시간 초과','SERVER_CALL_TIMEOUT',504);
    throw error;
  }finally{clearTimeout(timer);}
}

async function dbRows(table:string,params:Record<string,string>){
  const url=new URL(`${SUPABASE_URL}/rest/v1/${table}`);
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
  const response=await boundedDetailFetch(url,{headers:serviceHeaders({accept:"application/json"}),cache:"no-store"});
  const raw=await response.text();
  if(!response.ok)throw new DetailError(`Server DB 조회 실패 (${response.status})`,"SERVER_DB_READ_FAILED",502);
  try{return raw?JSON.parse(raw):[];}catch{throw new DetailError("Server DB 응답이 JSON이 아닙니다.","SERVER_DB_NON_JSON",502);}
}

async function rpc(name:string,args:Record<string,unknown>,timeoutMs=30000){
  const response=await boundedDetailFetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`,{method:"POST",headers:serviceHeaders(),body:JSON.stringify(args)},timeoutMs);
  const raw=await response.text();let data:Record<string,any>={};
  try{data=raw?JSON.parse(raw):{};}catch{data={ok:false,message:raw};}
  if(!response.ok&&["55P03","40P01","40001"].includes(data.code))
    throw new DetailError("저장 작업이 겹쳤어요. 잠시 후 다시 시도해 주세요.","DETAIL_WRITE_BUSY",503);
  if(!response.ok)throw new DetailError(clean(data.message||data.error||data.details||`RPC ${name} HTTP ${response.status}`,1000),"SERVER_RPC_FAILED",502);
  return data;
}

function characterIdFromDetailUrl(value:unknown){
  const source=clean(value,2000);if(!source)return "";
  try{
    const url=new URL(source,OFFICIAL_BASE);const parts=url.pathname.split("/").filter(Boolean);
    const index=parts.findIndex(part=>part.toLowerCase()==="characters");
    return index>=0&&parts[index+2]?decodeURIComponent(parts[index+2]):"";
  }catch{return "";}
}

async function findMaster(body:Record<string,any>){
  const masterId=positiveInt(body.characterMasterId||body.masterId||body.character_master_id);
  if(masterId){
    const rows=await dbRows("character_master",{select:"id,server_id,server_name,character_name,char_key,profile_image_url,detail_url,class_name,is_active,latest_snapshot_uid",id:`eq.${masterId}`,limit:"1"});
    if(rows[0]&&rows[0].is_active!==false)return rows[0];
    throw new DetailError("캐릭터 Master를 찾지 못했습니다.","CHARACTER_MASTER_NOT_FOUND",404,{retryable:false});
  }
  const serverId=positiveInt(body.serverId||body.server_id);
  if(!serverId)throw new DetailError("캐릭터 서버 정보가 없습니다.","SERVER_ID_REQUIRED",400,{retryable:false});
  const rows=await dbRows("character_master",{select:"id,server_id,server_name,character_name,char_key,profile_image_url,detail_url,class_name,is_active,latest_snapshot_uid",server_id:`eq.${serverId}`,is_active:"eq.true",limit:"1000"});
  const wantedCharacterId=clean(body.characterId||body.character_id,1000);
  const wantedName=normalizeName(body.characterName||body.name);
  let hit=null;
  if(wantedCharacterId)hit=rows.find((row:any)=>characterIdFromDetailUrl(row.detail_url)===wantedCharacterId)||null;
  if(!hit&&wantedName)hit=rows.find((row:any)=>normalizeName(row.character_name)===wantedName)||null;
  if(!hit)throw new DetailError("Server Master에서 캐릭터를 찾지 못했습니다.","CHARACTER_MASTER_NOT_FOUND",404,{retryable:false});
  return hit;
}

function equipmentCategory(slotName:string){
  if(WEAPON_SLOTS.has(slotName))return "weapon";
  if(ARMOR_SLOTS.has(slotName))return "armor";
  if(/^Arcana\d+$/i.test(slotName))return "arcana";
  return "accessory";
}

function canonicalAppearanceSlot(value:unknown){
  const source=clean(value,80).replace(/[\s_-]+/g,"");
  // Official weapon skins use weapon types, not the equipment slot index.
  if(/^(Orb|MagicBook|Bow|DaggerMain|SwordMain|MaceMain|Staff|Greatsword)$/i.test(source))return "mainhand";
  const sideMatch=source.match(/^(Earring|Ring|Bracelet|Brooch)(1|2|L|R)$/i);
  if(sideMatch){
    const side=/^(1|l)$/i.test(sideMatch[2])?"L":"R";
    return `${sideMatch[1].toLowerCase()}${side.toLowerCase()}`;
  }
  return source.toLowerCase();
}

function equipmentItems(payload:Record<string,any>){
  const root=object(object(payload).equipment);
  const skins=Array.isArray(root.skinList)?root.skinList:[];
  const skinByName=new Map<string,Record<string,any>>();
  const unnamedSkinBySlot=new Map<number,Record<string,any>>();
  for(const source of skins){
    const skin=object(source),slotPos=positiveInt(skin.slotPos),slotKey=canonicalAppearanceSlot(skin.slotPosName);
    if(slotKey&&!skinByName.has(slotKey))skinByName.set(slotKey,skin);
    else if(!slotKey&&slotPos&&!unnamedSkinBySlot.has(slotPos))unnamedSkinBySlot.set(slotPos,skin);
  }
  return (Array.isArray(root.equipmentList)?root.equipmentList:[]).map((source:any)=>{
    const item=object(source),slotPos=positiveInt(item.slotPos),slotPosName=clean(item.slotPosName,80),category=equipmentCategory(slotPosName);
    const skin=skinByName.get(canonicalAppearanceSlot(slotPosName))||(slotPos?unnamedSkinBySlot.get(slotPos):null);
    return {
      id:positiveInt(item.id),name:clean(item.name,240),grade:clean(item.grade,80),icon:clean(item.icon,1600),
      enchantLevel:Math.max(0,Number(item.enchantLevel||0)),exceedLevel:Math.max(0,Number(item.exceedLevel||0)),
      slotPos,slotPosName,slotLabel:SLOT_LABELS[slotPosName]||slotPosName.replace(/^Arcana(\d+)$/i,"아르카나 $1"),
      category,group:category==="arcana"?"arcana":category==="accessory"?"accessory":"weaponArmor",
      slotOrder:SLOT_ORDER[slotPosName]||Number(slotPos||9999),
      skinId:positiveInt(skin?.id),skinName:clean(skin?.name,240),skinIcon:clean(skin?.icon,1600),skinGrade:clean(skin?.grade,80)
    };
  }).filter((item:any)=>item.id&&item.slotPos).sort((a:any,b:any)=>Number(a.slotOrder||9999)-Number(b.slotOrder||9999));
}

function arcanaSetEffects(rows:any[]){
  const sets=new Map<string,Record<string,any>>();
  for(const row of rows){
    const set=object(object(row?.raw_payload).set),id=clean(set.id||set.name,160);
    if(!id||sets.has(id))continue;
    const equippedCount=Math.max(0,Number(set.equippedCount||0));
    const bonuses=(Array.isArray(set.bonuses)?set.bonuses:[]).map((source:any)=>{
      const bonus=object(source),degree=Math.max(0,Number(bonus.degree||0));
      return {degree,descriptions:(Array.isArray(bonus.descriptions)?bonus.descriptions:[]).map((value:any)=>clean(value,1000)).filter(Boolean),active:equippedCount>=degree};
    }).filter((bonus:any)=>bonus.degree>0&&bonus.descriptions.length>0).sort((a:any,b:any)=>a.degree-b.degree);
    sets.set(id,{id,name:clean(set.name||id,200),equippedCount,bonuses});
  }
  return [...sets.values()].sort((a:any,b:any)=>String(a.name).localeCompare(String(b.name),"ko-KR"));
}

function daevanionBoards(info:Record<string,any>){
  const root=object(info.daevanion);
  const list=Array.isArray(root.boardList)?root.boardList:Array.isArray(root.daevanionList)?root.daevanionList:[];
  return list.map((source:any)=>{const row=object(source);return{
    id:positiveInt(row.id||row.boardId),name:clean(row.name||row.boardName,160),icon:clean(row.icon,1600),
    openNodeCount:Number(row.openNodeCount||0),totalNodeCount:Number(row.totalNodeCount||0),openPercent:Number(row.openPercent||0),open:Number(row.open||0)
  };}).filter((row:any)=>row.id);
}

function profilePayload(infoPayload:Record<string,any>,equipmentPayload:Record<string,any>,master:Record<string,any>,job:Record<string,any>){
  const info=object(infoPayload),profile=object(info.profile),statList=Array.isArray(info.stat?.statList)?info.stat.statList:[];
  const itemLevelRow=statList.find((row:any)=>clean(row?.type,80).toLowerCase()==="itemlevel");
  const skills=(Array.isArray(equipmentPayload.skill?.skillList)?equipmentPayload.skill.skillList:[]).map((source:any)=>{const row=object(source);return{
    id:positiveInt(row.id),name:clean(row.name,160),category:clean(row.category,80),level:row.skillLevel==null&&row.level==null?null:Number(row.skillLevel??row.level),acquired:Number(row.acquired||0),equip:Number(row.equip||0)===1,icon:clean(row.icon,1600)
  };});
  const items=equipmentItems(equipmentPayload);
  return {
    profile:{
      characterName:clean(profile.characterName||master.character_name,160),className:clean(profile.className||master.class_name,80),
      serverId:positiveInt(profile.serverId)||positiveInt(master.server_id),serverName:clean(profile.serverName||master.server_name,120),
      raceName:clean(profile.raceName,80),genderName:clean(profile.genderName,80),level:Number(profile.characterLevel||0),
      regionName:clean(profile.regionName,160),titleName:clean(profile.titleName,200),titleGrade:clean(profile.titleGrade,80),
      combatPower:Number(profile.combatPower||0),itemLevel:Number(itemLevelRow?.value||profile.itemLevel||0),
      profileImageUrl:clean(profile.profileImage||master.profile_image_url,1600)
    },
    baseStats:statList.map((source:any)=>{const row=object(source);return{name:clean(row.name,120),type:clean(row.type,80),value:row.value,effects:Array.isArray(row.statSecondList)?row.statSecondList.map((v:any)=>clean(v,240)):[]};}),
    equipment:items.filter((item:any)=>item.category!=="arcana"),arcana:items.filter((item:any)=>item.category==="arcana"),skills,daevanion:daevanionBoards(info),petwing:object(equipmentPayload.petwing),
    detailRefresh:{jobId:job.id,status:job.status,refreshedAt:job.summary?.origin||job.completed_at||job.updated_at,cooldownUntil:job.cooldown_until}
  };
}

function retryAfterMs(value:unknown){
  const raw=clean(value,160);if(!raw)return 30000;const seconds=Number(raw);
  if(Number.isFinite(seconds)&&seconds>0)return Math.min(Math.max(Math.ceil(seconds*1000),1000),600000);
  const date=Date.parse(raw);if(Number.isFinite(date))return Math.min(Math.max(date-Date.now(),1000),600000);
  return 30000;
}

// Optional anonymous measurements. Never log URLs, profiles, job IDs or response bodies.
const measureLookup=Deno.env.get("KINOJO_MEASURE_LOOKUP")==="1";
const traces=new WeakMap<object,string>();
async function officialJson(url:string,jobId:string,source:string,counter:{calls:number}){
  const start=performance.now();
  let gateEnd=start,sent=start,received=start,parseMs=0,code=0;
  try{
  const gate=await rpc("kinojo_character_detail_rate_acquire_v302",{p_job_id:jobId,p_source:source});
  gateEnd=performance.now();
  if(gate.ok!==true)throw new DetailError(clean(gate.message||gate.code||"PLAYNC 요청 제어 실패",1000),clean(gate.code||"PLAYNC_RATE_GATE_FAILED",120),502);
  const gateWait=Math.max(0,Number(gate.waitMs||0));
  if(gate.allowed===false)throw new DetailError(clean(gate.message||"PLAYNC 요청 제한 대기 중입니다.",1000),"PLAYNC_RATE_PAUSED",429,{rateLimited:true,retryAfterMs:gateWait||30000});
  if(gateWait>30000)throw new DetailError("다른 공식 조회 작업의 요청 순서를 기다리고 있습니다.","PLAYNC_RATE_WAIT",429,{rateLimited:true,retryAfterMs:gateWait});
  if(gateWait>0)await sleep(gateWait);

  sent=performance.now();
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);counter.calls+=1;
  try{
    const response=await fetch(url,{headers:{accept:"application/json,text/plain,*/*","accept-language":"ko-KR,ko;q=0.9","user-agent":`KINOJO-Character-Detail/${API_VERSION}`},signal:controller.signal,redirect:"follow"});
    const raw=await response.text();
    received=performance.now();code=response.status;
    if(!response.ok){
      if(response.status===429){
        const delay=retryAfterMs(response.headers.get("retry-after"));
        const reported=await rpc("kinojo_character_detail_rate_limit_v302",{p_job_id:jobId,p_retry_after_seconds:Math.max(1,Math.ceil(delay/1000)),p_source:source,p_message:`PLAYNC HTTP 429: ${raw.slice(0,300)}`});
        throw new DetailError("PLAYNC 요청 제한으로 자동 대기합니다.","PLAYNC_HTTP_429",429,{rateLimited:true,retryAfterMs:Number(reported.retryAfterMs||delay)});
      }
      throw new DetailError(`PLAYNC HTTP ${response.status}: ${raw.slice(0,300)}`,`PLAYNC_HTTP_${response.status}`,response.status,response.status===408||response.status>=500?{}:{retryable:false});
    }
    await rpc("kinojo_character_detail_rate_success_v302",{p_job_id:jobId,p_source:source});
    const parseStart=performance.now();
    try{const parsed=raw?JSON.parse(raw):{};parseMs=performance.now()-parseStart;return parsed;}catch{throw new DetailError("PLAYNC 공식 응답이 JSON 형식이 아닙니다.","PLAYNC_NON_JSON",502);}
  }catch(error:any){
    if(error?.name==="AbortError")throw new DetailError("PLAYNC 공식 API 응답 시간이 초과되었습니다.","PLAYNC_TIMEOUT",504);
    throw error;
  }finally{clearTimeout(timer);}
  }finally{
    if(measureLookup){
      if(!traces.has(counter))traces.set(counter,crypto.randomUUID());
      console.info(JSON.stringify({event:"arcana_call",trace:traces.get(counter),source,code,
        gateMs:gateEnd-start,waitMs:Math.max(0,sent-gateEnd),httpMs:Math.max(0,received-sent),
        parseMs,totalMs:performance.now()-start}));
    }
  }
}

function officialUrl(path:string,params:Record<string,unknown>){
  const url=new URL(path,OFFICIAL_BASE);url.searchParams.set("lang","ko");
  for(const [key,value] of Object.entries(params))if(value!==undefined&&value!==null&&String(value)!=="")url.searchParams.set(key,String(value));
  return url.toString();
}

async function getJob(jobId:string,select='*'){
  const rows=await dbRows("character_detail_refresh_jobs",{select,id:`eq.${jobId}`,limit:"1"});
  if(!rows[0])throw new DetailError("상세 갱신 작업을 찾지 못했습니다.","DETAIL_JOB_NOT_FOUND",404,{retryable:false});
  return rows[0];
}

async function detailWrite(job:Record<string,any>,kind:string,payload:Record<string,any>){
  // Retry only confirmed rollbacks. Reuse the exact payload and the worker fence.
  let result;
  for(let attempt=0;;attempt++){
    try{
      result=await rpc("kinojo_character_detail_write_v1",{p_job_id:job.id,p_worker_id:job.worker_id,p_kind:kind,p_payload:payload});
      break;
    }catch(error:any){
      if(error?.code!=="DETAIL_WRITE_BUSY"||attempt>=3)throw error;
      await sleep(200*3**attempt+Math.random()*150);
    }
  }
  if(result.ok!==true)throw new DetailError(clean(result.message||result.code||"상세 저장이 차단되었습니다.",1000),clean(result.code||"DETAIL_WRITE_FAILED",120),409,{retryable:false});
  return result;
}

async function patchJob(job:Record<string,any>,patch:Record<string,any>){
  return (await detailWrite(job,"job",patch)).job;
}

function assertDetailIdentity(master:Record<string,any>,info:Record<string,any>){
  const p=object(info.profile),key=clean(master.char_key,120);
  // Official info places the exact decimal key in profileImage, not a charKey field.
  // Keep it a string: these identifiers exceed JavaScript's safe integer range.
  let imageKey="";
  try{
    const image=new URL(clean(p.profileImage,3000));
    const values=image.searchParams.getAll("charKey");
    if(image.protocol==="https:"&&image.hostname==="profileimg.plaync.com"&&values.length===1&&/^[0-9]+$/.test(values[0]))imageKey=values[0];
  }catch{/* No verified official image key. */}
  const charKey=Object.prototype.hasOwnProperty.call(p,"charKey")?p.charKey:imageKey;
  if(!/^[0-9]+$/.test(key)||typeof charKey!=="string"||charKey!==key||(imageKey&&imageKey!==charKey)||
    positiveInt(p.serverId)!==positiveInt(master.server_id)||!clean(p.characterName)||
    normalizeName(p.characterName)!==normalizeName(master.character_name)||
    !clean(master.class_name)||clean(p.className)!==clean(master.class_name))
    throw new DetailError("공식 신원이 저장된 캐릭터와 일치하지 않습니다. 캐릭터 정보 최신화를 먼저 진행해 주세요.","DETAIL_IDENTITY_MISMATCH",409,{retryable:false});
  return {...info,profile:{...p,charKey}};
}

function countTotals(items:any[]){
  const result={weapon:0,armor:0,accessory:0,arcana:0};
  for(const item of items)if(Object.prototype.hasOwnProperty.call(result,item.category))result[item.category as keyof typeof result]+=1;
  return result;
}

function progressField(category:string,kind:"done"|"failed"){
  const safe=["weapon","armor","accessory","arcana"].includes(category)?category:"accessory";
  return `${safe}_${kind}`;
}

function appendFailure(job:Record<string,any>,entry:Record<string,any>){
  const list=Array.isArray(job.failure_items)?job.failure_items.slice(-99):[];list.push(entry);return list;
}

async function waitJob(job:Record<string,any>,error:DetailError,calls:number){
  const waitMs=Math.max(1000,error.retryAfterMs||30000),resumeAt=new Date(Date.now()+waitMs).toISOString();
  await patchJob(job,{status:"waiting",worker_id:null,resume_at:resumeAt,last_heartbeat_at:new Date().toISOString(),
    request_count:Number(job.request_count||0)+calls,last_error_code:error.code,last_error_message:clean(error.message,1000),
    current_label:`PLAYNC 요청 제한 · ${Math.ceil(waitMs/1000)}초 후 자동 재개`});
  dispatchRun(job.id,waitMs);return {ok:true,waiting:true,retryAfterMs:waitMs};
}

async function failJob(job:Record<string,any>,error:any,calls:number){
  const cooldown=new Date(Date.now()+(job.arcana_only?0:30*60*1000)).toISOString();
  await patchJob(job,{status:"failed",phase:"COMPLETE",worker_id:null,resume_at:null,completed_at:new Date().toISOString(),cooldown_until:cooldown,
    request_count:Number(job.request_count||0)+calls,last_error_code:clean(error?.code||"DETAIL_REFRESH_FAILED",120),last_error_message:clean(error?.message||error,1000),
    current_category:"complete",current_label:job.arcana_only?"스킬 정보 갱신 실패":"전체 상세정보 갱신 실패"});
}

// Only reuse a complete, identity-checked snapshot. Never combine two partial jobs.
const DAY=86400000;
function skillSignature(equipment:any){
  const list=equipment?.skill?.skillList;
  if(!Array.isArray(list))return "";
  return list.filter((s:any)=>["Active","Passive"].includes(s.category))
    .map((s:any)=>JSON.stringify([s.category,s.id,s.name,s.skillLevel??s.level,s.acquired])).sort().join("|");
}
function gearKey(t:any){
  return JSON.stringify([t.slotPosName,t.slotPos,t.id,t.name,t.grade,t.enchantLevel,t.exceedLevel]);
}
function layout(info:any,equipment:any){
  return JSON.stringify([
    equipmentItems(equipment).filter((i:any)=>SKILL_SLOTS.has(i.slotPosName)).map(gearKey).sort(),
    daevanionBoards(info).filter((b:any)=>SKILL_BOARDS.has(b.name))
      .map((b:any)=>[b.id,b.name,b.openNodeCount,b.openPercent,b.open]).sort()
  ]);
}
async function previousArcana(master:any,days=1){
  const id=characterIdFromDetailUrl(master.detail_url);
  if(!id)return null;
  const jobs=await dbRows("character_detail_refresh_jobs",{select:"id,character_master_id,character_id,arcana_only,base_info_payload,base_equipment_payload,equipment_targets,summary,status,updated_at,completed_at,cooldown_until",character_master_id:"eq."+master.id,
    status:"eq.completed",...(days?{completed_at:"gte."+new Date(Date.now()-days*DAY).toISOString()}:{}),
    order:"completed_at.desc",limit:"1"});
  const job=jobs[0];
  if(!job||job.character_id!==id||!skillSignature(job.base_equipment_payload))return null;
  try{assertDetailIdentity(master,job.base_info_payload);}catch{return null;}
  if(!job.arcana_only){
    // Materialize only the simulator scope from a full refresh, fenced by its job ID.
    const filter={character_master_id:"eq."+master.id,refresh_job_id:"eq."+job.id};
    const [gear,boards]=await Promise.all([
      dbRows("character_equipment_detail_latest",{...filter,select:"category,slot_pos_name,item_name,item_id,grade,icon,options:raw_payload->subSkills,stats:raw_payload->subStats"}),
      dbRows("character_daevanion_detail_latest",{...filter,select:"name:board_name,effects:raw_payload->openSkillEffectList"})
    ]);
    job.equipment_targets=job.equipment_targets.filter((t:any)=>SKILL_SLOTS.has(t.slotPosName))
      .map((t:any)=>({...t,skillData:gear.find((g:any)=>g.slot_pos_name===t.slotPosName)}));
    job.base_info_payload.skillBoards=boards.filter((b:any)=>SKILL_BOARDS.has(b.name));
    job.arcana_only=true;
  }
  const targets=job.equipment_targets,boards=job.base_info_payload?.skillBoards;
  const origin=Date.parse(job.summary?.origin||job.completed_at);
  if(!Number.isFinite(origin)||origin>Date.now()||(days>0&&Date.now()-origin>=days*DAY)||
    !Array.isArray(targets)||!targets.length||!Array.isArray(boards)||boards.length!==SKILL_BOARDS.size||
    ![...SKILL_BOARDS].every(name=>boards.some((b:any)=>b.name===name&&Array.isArray(b.effects)))||
    targets.some((t:any)=>!t.skillData||t.skillData.slot_pos_name!==t.slotPosName||
      (t.skillData.options!=null&&!Array.isArray(t.skillData.options)))||
    new Set(targets.map((t:any)=>t.slotPosName)).size!==targets.length)return null;
  return job;
}

function exactPower(info:any){
  const value=info?.profile?.combatPower;
  if(!/^\d+$/.test(String(value)))return null;
  const n=Number(value);
  return Number.isSafeInteger(n)&&n>0?n:null;
}

// Preview is deliberately distinct from the official verification path.
function sameSkillLevels(levels:any[],skills:any[]){
  const signature=(list:any[])=>list.filter(s=>/^(active|passive)$/i.test(s.category))
    .map(s=>JSON.stringify([s.category.toLowerCase(),s.name,Number(s.level)])).sort();
  return JSON.stringify(signature(levels))===JSON.stringify(signature(skills));
}
function ringDataReady(s:any){
  return s?.skillSources?.parts?.filter((p:any)=>/^Ring[12]$/.test(p.slot)&&Array.isArray(p.ringStats)).length===2;
}
async function projectedSnapshot(master:any,data:any){
  const j=data.job;
  const guest=data.guest;
  let snapshot:any;
  if(guest?.snapshot&&(!j||Date.parse(guest.at)>Date.parse(j.completed_at))){
    if(!ringDataReady(guest.snapshot))return null;
    snapshot=guest.snapshot;
  }else{
    if(!j||j.character_id!==characterIdFromDetailUrl(master.detail_url))return null;
    assertDetailIdentity(master,{profile:j.profile});
    if(j.items.length!==SKILL_SLOTS.size||j.boards.length!==SKILL_BOARDS.size||
      ![...SKILL_SLOTS].every(slot=>j.items.some((t:any)=>t.slotPosName===slot&&t.skillData?.slot_pos_name===slot))||
      ![...SKILL_BOARDS].every(name=>j.boards.some((b:any)=>b.name===name)))return null;
    const job={arcana_only:true,status:"completed",equipment_targets:j.items,base_info_payload:{skillBoards:j.boards}};
    const skillSources=await arcanaSkillSources(job);
    const {skills}=profilePayload({profile:j.profile},{skill:{skillList:j.skills}},master,job);
    snapshot={profile:j.profile,skills,skillSources,detailRefresh:{refreshedAt:j.origin||j.completed_at}};
  }
  const {profile,skills,skillSources}=snapshot;
  const refreshedAt=snapshot.detailRefresh?.refreshedAt;
  const age=Date.now()-Date.parse(refreshedAt);
  if(!(age>=0&&age<DAY)||!skills?.length||skillSources?.boardCount!==4||
    skillSources.parts?.length!==20||![...SKILL_SLOTS].every(slot=>skillSources.parts.some((p:any)=>p.slot===slot))||
    (Date.parse(data.at)>Date.parse(refreshedAt)&&data.levels?.length&&!sameSkillLevels(data.levels,skills)))return null;
  return {profile:{characterName:profile.characterName,className:profile.className,serverId:profile.serverId},
    skills:skills.map(({name,category,level}:any)=>({name,category,level})),skillSources,
    detailRefresh:{status:"completed",refreshedAt}};
}
async function arcanaPreview(body:Record<string,any>){
  const name=clean(body.name),server=clean(body.server);
  const master=positiveInt(body.characterMasterId)?await findMaster(body):
    /^[가-힣a-zA-Z0-9]{1,20}$/.test(name)&&/^[가-힣]{1,12}$/.test(server)?await publicMaster(name,server):null;
  if(!master)return {ok:true};
  const data=await rpc("arcana_skill_read_v1",{p_master:master.id});
  if(!data)return {ok:true};
  return {ok:true,levels:data.levels,at:data.at,snapshot:await projectedSnapshot(master,data).catch(()=>null)};
}

// Keep the worker's equipment/title projection. Only the existing DB parser
// decides the setting. No raw title text or equipment is returned to the page.
function arcanaGearHtml(info:any,equipment:any){
  const items=equipment?.equipment?.equipmentList;
  if(!Array.isArray(items)||items.length<5)return "";
  const escape=(v:unknown)=>clean(v,1600).replaceAll("&","&amp;").replaceAll("<","&lt;")
    .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
  const slots=items.slice(0,10).map(item=>{
    const name=escape(clean(item?.name,240));
    return `<div class="equipment__slots-item" data-item-name="${name}"><div class="equipment__item-name">${name}</div><img src="${escape(item?.icon)}" alt="${name}"></div>`;
  }).join("");
  const titles=info?.title?.titleList;
  const stats=(Array.isArray(titles)?titles:[]).flatMap(t=>Array.isArray(t?.equipStatList)?t.equipStatList:[])
    .map(stat=>`<div>${escape(stat?.desc)}</div>`).join("");
  return '<div class="equipment info__section"><button class="equipment__tab-item active" aria-selected="true">무기 · 방어구</button><div class="equipment__slots">'+slots+
    '<div class="equipment__slots-item is-empty"></div></div></div><div class="title info__section"><div class="title__item-stat">'+stats+'</div></div>';
}

async function arcanaGear(info:any,equipment:any){
  try{
    const p_html=arcanaGearHtml(info,equipment);
    if(!p_html)return "UNKNOWN";
    const result=await rpc("kinojo_extract_aion_pvp_dom",{p_html,p_equipment:null},2500);
    if(result.gearParseStatus==="CONFIRMED"&&(result.gearType==="PVP"||result.gearType==="PVE"))return result.gearType;
  }catch{console.warn("Arcana gear classification unavailable");}
  return "UNKNOWN";
}

// Web rollout only. Equipment templates alone do not identify rerolled options.
function composition(info:any,equipment:any){
  const items=equipmentItems(equipment).filter((x:any)=>SKILL_SLOTS.has(x.slotPosName));
  const boards=daevanionBoards(info).filter((b:any)=>SKILL_BOARDS.has(b.name));
  const list=equipment?.skill?.skillList;
  if(!Array.isArray(list)||items.length!==SKILL_SLOTS.size||boards.length!==SKILL_BOARDS.size||
    new Set(items.map((x:any)=>x.slotPosName)).size!==SKILL_SLOTS.size||
    new Set(boards.map((b:any)=>b.name)).size!==SKILL_BOARDS.size)return null;
  const skills=list.filter((s:any)=>s.category==="Active"||s.category==="Passive");
  if(!skills.some((s:any)=>s.category==="Active")||!skills.some((s:any)=>s.category==="Passive")||
    skills.some((s:any)=>!s.id||!s.name||!Number.isInteger(s.skillLevel??s.level)))return null;
  return JSON.stringify([layout(info,equipment),skillSignature(equipment),
    skills.map((s:any)=>JSON.stringify([s.id,s.equip])).sort()]);
}
function matchesComposition(saved:string|null,info:any,equipment:any){
  return !!saved&&composition(info,equipment)===saved;
}
async function snapshotFromJob(job:any,master:any){
  const skillSources=await arcanaSkillSources(job);
  if(!skillSources)return null;
  const {profile,skills,detailRefresh}=profilePayload(job.base_info_payload,job.base_equipment_payload,master,job);
  return {profile:{characterName:profile.characterName,serverId:profile.serverId,className:profile.className},
    skills,skillSources,detailRefresh:{...detailRefresh,refreshedAt:job.summary?.origin||job.completed_at}};
}
function webSnapshot(snapshot:any){
  if(!ringDataReady(snapshot)||snapshot.skillSources?.parts?.length!==SKILL_SLOTS.size||snapshot.skillSources.boardCount!==4)return null;
  const {profile,skills,skillSources}=snapshot;
  return {profile:{characterName:profile.characterName,serverId:profile.serverId,className:profile.className},
    skills,skillSources,detailRefresh:{refreshedAt:snapshot.detailRefresh.refreshedAt,status:"completed"}};
}
// Share only simultaneous public verification, never completed results or user edits.
type CheckedBase={masterId:number;serverId:number;characterId:string;at:number;info:any;equipment:any};
type Verification={stored?:any;matching?:any;base?:CheckedBase};
const checking=new Map<string,Promise<Verification>>();
async function webSkills(master:any):Promise<Verification>{
  const key=JSON.stringify([master.id,master.server_id,master.char_key,master.detail_url,
    master.character_name,master.class_name,master.latest_snapshot_uid]);
  const pending=checking.get(key);
  if(pending)return pending;
  const result=verifyWebSkills(master);
  checking.set(key,result);
  try{return await result;}finally{checking.delete(key);}
}

function usableBase(base:CheckedBase|undefined,master:any,serverId:number,characterId:string){
  if(!base||!master||!characterId||base.masterId!==master.id||base.serverId!==serverId||
    base.characterId!==characterId||characterIdFromDetailUrl(master.detail_url)!==characterId||
    !Number.isFinite(base.at)||Date.now()<base.at||Date.now()-base.at>15000||
    !composition(base.info,base.equipment))return;
  return {info:assertDetailIdentity(master,base.info),equipment:base.equipment};
}

async function verifyWebSkills(master:any):Promise<Verification>{
  const [job,guest]=await Promise.all([previousArcana(master,0),rpc("arcana_power_read",{p_master:master.id})]);
  const recent=guest?.snapshot&&(!job||Date.parse(guest.at)>Date.parse(job.completed_at))?guest:null;
  if(!job&&!recent)return {};
  const saved=recent?recent.snapshot.composition:composition(job.base_info_payload,job.base_equipment_payload);
  if(!saved)return {};
  const snapshot=webSnapshot(recent?recent.snapshot:await snapshotFromJob(job,master));
  if(!snapshot)return {};
  const expected=exactPower(recent?.snapshot??job.base_info_payload);
  if(master.latest_snapshot_uid){
    const [scan]=await dbRows("kj_snapshot_read",{select:"info:raw_payload->officialRaw->info,equipment:raw_payload->officialRaw->equipment",
      snapshot_uid:"eq."+master.latest_snapshot_uid,server_id:"eq."+master.server_id,
      created_at:"gt."+(recent?.at??job.completed_at),limit:"1"});
    if(scan&&exactPower(scan.info)!==expected){
      // Let the normal refresh do the two live requests once. The latest scan
      // can unlock editing only, never authorize a final recommendation.
      try{assertDetailIdentity(master,scan.info);}catch{return {};}
      return matchesComposition(saved,scan.info,scan.equipment)?{matching:snapshot}:{};
    }
  }
  const id=recent?.id??job.id;
  const params={serverId:master.server_id,characterId:characterIdFromDetailUrl(master.detail_url)};
  const counter={calls:0};
  const check=(path:string)=>officialJson(officialUrl(path,params),id,"ARCANA_POWER_CHECK",counter);
  const info=assertDetailIdentity(master,await check("/api/character/info"));
  const equipment=await check("/api/character/equipment");
  const base={masterId:master.id,serverId:Number(master.server_id),characterId:params.characterId,at:Date.now(),info,equipment};
  if(!matchesComposition(saved,info,equipment))return {base};
  // Same power was already accepted by the original verifier. If power moved,
  // open the matching setup now but verify hidden options in the existing job.
  if(!expected||exactPower(info)!==expected)return {matching:snapshot,base};
  return {stored:{...snapshot,arcanaGear:await arcanaGear(info,equipment)}};
}

async function storedSkills(master:any,allowOld=false){
  const [job,guest]=await Promise.all([previousArcana(master,allowOld?7:0),
    allowOld?null:rpc("arcana_power_read",{p_master:master.id})]);
  const recent=guest?.snapshot&&(!job||Date.parse(guest.at)>Date.parse(job.completed_at))?guest:null;
  if(recent&&!ringDataReady(recent.snapshot))return null;
  if(!job&&!recent)return null;
  if(!allowOld){
    // Never use the combined PvE + PvP total or the rounded search result.
    const expected=exactPower(recent?.snapshot??job.base_info_payload);
    if(!expected)return null;
    if(master.latest_snapshot_uid){
      const [latest]=await dbRows("kj_snapshot_read",{select:"profile:raw_payload->officialRaw->info->profile",
        snapshot_uid:"eq."+master.latest_snapshot_uid,server_id:"eq."+master.server_id,
        created_at:"gt."+(recent?.at??job.completed_at),limit:"1"});
      if(latest&&exactPower(latest)!==expected)return null;
      if(latest){
        // A newer automatic scan may detect a respec even at equal power.
        const auto=await rpc("arcana_skill_read_v1",{p_master:master.id}).catch(()=>null);
        if(auto?.levels?.length&&Date.parse(auto.at)>Date.parse(recent?.at??job.completed_at)){
          const skills=recent?.snapshot.skills??profilePayload(job.base_info_payload,job.base_equipment_payload,master,job).skills;
          if(!sameSkillLevels(auto.levels,skills))return null;
        }
      }
    }
    const info=await officialJson(officialUrl("/api/character/info",{
      serverId:master.server_id,characterId:characterIdFromDetailUrl(master.detail_url)
    }),recent?.id??job.id,"ARCANA_POWER_CHECK",{calls:0});
    assertDetailIdentity(master,info);
    if(exactPower(info)!==expected)return null;
    if(recent){const {composition:internal,...snapshot}=recent.snapshot;return snapshot;}
  }
  return snapshotFromJob(job,master);
}

// A changed skill total cannot be attributed safely to an item from its ID alone.
// Reuse only matching slots when the skill vector is unchanged and a visible change
// explains the refresh. Recheck all four boards. Never extend the original TTL.
function seedSlots(old:any,info:any,equipment:any,items:any[]){
  if(!old||skillSignature(old.base_equipment_payload)!==skillSignature(equipment)||
    layout(info,equipment)===layout(old.base_info_payload,old.base_equipment_payload))return {};
  // Item template IDs do not version rerolled sub-options. Reuse only when
  // the listing itself supplies both option arrays and they match exactly.
  const list=equipment.equipment?.equipmentList;
  if(!Array.isArray(list))return {};
  const slots=new Map<string,any>(old.equipment_targets.map((t:any)=>[gearKey(t),t.skillData]));
  let reused=0;
  for(const item of items){
    const saved=slots.get(gearKey(item));
    const live=list.find((t:any)=>t.slotPosName===item.slotPosName);
    if(saved&&Array.isArray(live?.subSkills)&&Array.isArray(live?.subStats)&&
      JSON.stringify(live.subSkills)===JSON.stringify(saved.options)&&
      JSON.stringify(live.subStats)===JSON.stringify(saved.stats)){item.skillData=saved;reused++;}
  }
  return reused?{reused,origin:old.summary?.origin||old.completed_at}:{};
}

// Use a separate traversal order. Preserve the canonical order of the result and stored targets.
function firstOptions(items:any[]){
  const rank=(i:any)=>/^Ring[12]$/.test(i.slotPosName)?0:i.category==="arcana"?1:2;
  return [...items].sort((a,b)=>rank(a)-rank(b));
}

function basicView(info:any,equipment:any){
  const {profile,skills}=profilePayload(info,equipment,{},{});
  return {name:profile.characterName,serverId:profile.serverId,level:profile.level,
    className:profile.className,power:exactPower(info),itemLevel:profile.itemLevel,
    skills:skills.filter((x:any)=>x.level!=null&&x.level>0).map((x:any)=>[x.name,x.level]),
    items:equipmentItems(equipment).filter((x:any)=>SKILL_SLOTS.has(x.slotPosName))
      .map((x:any)=>[x.slotLabel,x.name])};
}

async function memberView(jobId:string,master:any){
  const [row]=await dbRows("character_detail_refresh_jobs",{id:"eq."+jobId,
    character_master_id:"eq."+master.id,arcana_only:"eq.true",status:"eq.running",
    phase:"in.(EQUIPMENT,DAEVANION)",limit:"1",select:"base_info_payload,base_equipment_payload,character_id"});
  if(row&&row.character_id===characterIdFromDetailUrl(master.detail_url))
    return basicView(assertDetailIdentity(master,row.base_info_payload),row.base_equipment_payload);
}

async function initializeJob(job:Record<string,any>,counter:{calls:number},incremental=false,base?:CheckedBase){
  const masterRows=await dbRows("character_master",{select:"id,server_id,server_name,character_name,char_key,profile_image_url,detail_url,class_name,is_active,latest_snapshot_uid",id:`eq.${job.character_master_id}`,limit:"1"});
  const master=masterRows[0];if(!master)throw new DetailError("캐릭터 Master를 찾지 못했습니다.","CHARACTER_MASTER_NOT_FOUND",404,{retryable:false});
  const characterId=clean(characterIdFromDetailUrl(master.detail_url),1000);
  if(!characterId)throw new DetailError("PLAYNC 캐릭터 식별값을 확인할 수 없습니다.","CHARACTER_ID_MISSING",409,{retryable:false});
  const serverId=positiveInt(master.server_id);if(!serverId)throw new DetailError("캐릭터 서버 ID가 없습니다.","SERVER_ID_MISSING",409,{retryable:false});
  await patchJob(job,{character_id:characterId,server_id:serverId,character_name:master.character_name,current_category:"basic",current_label:"최신 프로필·장비 목록 확인 중",last_heartbeat_at:new Date().toISOString()});
  const reuse=job.arcana_only&&incremental?usableBase(base,master,serverId,characterId):undefined;
  const info=reuse?.info??assertDetailIdentity(master,await officialJson(officialUrl("/api/character/info",{serverId,characterId}),job.id,"CHARACTER_DETAIL_INFO",counter));
  const equipment=reuse?.equipment??await officialJson(officialUrl("/api/character/equipment",{serverId,characterId}),job.id,"CHARACTER_DETAIL_EQUIPMENT_LIST",counter);
  const items=equipmentItems(equipment).filter((i:any)=>!job.arcana_only||SKILL_SLOTS.has(i.slotPosName));
  const boards=daevanionBoards(info).filter((b:any)=>!job.arcana_only||SKILL_BOARDS.has(b.name));
  const totals=countTotals(items);
  if(job.arcana_only && new Set(boards.map((b:any)=>b.name)).size!==SKILL_BOARDS.size)
    throw new DetailError("스킬 보드 4종을 확인하지 못했어요.","SKILL_BOARDS_INCOMPLETE",409);
  if(items.length<1)throw new DetailError("PLAYNC 장착 장비 목록이 비어 있습니다.","DETAIL_EQUIPMENT_EMPTY",409);
  const summary=job.arcana_only&&incremental?
    seedSlots(await previousArcana(master).catch(()=>null),info,equipment,items):{};
  if(job.arcana_only)Object.assign(summary,{ringsFirst:true});
  return await patchJob(job,{summary,phase:"EQUIPMENT",status:"running",character_id:characterId,
    // Full-detail board readers use daevanion_targets. Keep skill-only data local to this job.
    base_info_payload:job.arcana_only?{...info,skillBoards:boards}:info,base_equipment_payload:equipment,
    equipment_targets:items,daevanion_targets:job.arcana_only?[]:boards,
    equipment_cursor:0,daevanion_cursor:0,weapon_total:totals.weapon,armor_total:totals.armor,accessory_total:totals.accessory,arcana_total:totals.arcana,
    daevanion_total:boards.length,current_category:"weapon",current_label:"장비 상세 수집 시작",last_heartbeat_at:new Date().toISOString(),
    request_count:Number(job.request_count||0)+counter.calls});
}

async function processEquipment(job:Record<string,any>,counter:{calls:number}){
  const targets=Array.isArray(job.equipment_targets)?job.equipment_targets:[];let cursor=Math.max(0,Number(job.equipment_cursor||0));
  const order=job.arcana_only&&job.summary?.ringsFirst?firstOptions(targets):targets;
  const patch:Record<string,any>={};const limit=Math.min(targets.length,cursor+5);
  for(;cursor<limit;cursor+=1){
    const target=object(order[cursor]),category=clean(target.category,20)||"accessory";
    if(job.arcana_only&&target.skillData){
      const key=progressField(category,"done");job[key]=Number(job[key]||0)+1;patch[key]=job[key];
      continue;
    }
    await patchJob(job,{current_category:category,current_label:clean(target.name||"장비 상세",240),last_heartbeat_at:new Date().toISOString()});
    try{
      const detail=await officialJson(officialUrl("/api/character/equipment/item",{
        id:target.id,enchantLevel:Number(target.enchantLevel||0),characterId:job.character_id,serverId:job.server_id,slotPos:target.slotPos
      }),job.id,"CHARACTER_DETAIL_EQUIPMENT_ITEM",counter);
      if(job.arcana_only){
        target.skillData={category,slot_pos_name:target.slotPosName,item_name:target.name,
          options:detail.subSkills,stats:detail.subStats};
        patch.equipment_targets=targets;
      }else await detailWrite(job,"equipment",{
        character_master_id:job.character_master_id,slot_pos:target.slotPos,item_id:target.id,item_name:target.name,slot_pos_name:target.slotPosName,
        slot_label:target.slotLabel,category,grade:target.grade,icon:target.icon,enchant_level:Number(target.enchantLevel||0),exceed_level:Number(target.exceedLevel||0),
        raw_payload:detail,refresh_job_id:job.id,refreshed_at:new Date().toISOString(),updated_at:new Date().toISOString()
      });
      const key=progressField(category,"done");job[key]=Number(job[key]||0)+1;patch[key]=job[key];
    }catch(error:any){
      if(["DETAIL_STALE_WORKER","DETAIL_IDENTITY_CHANGED","DETAIL_IDENTITY_MISMATCH","DETAIL_TARGET_MISMATCH"].includes(error?.code))throw error;
      if(error?.rateLimited===true){
        await patchJob(job,{...patch,equipment_cursor:cursor,request_count:Number(job.request_count||0)+counter.calls,last_heartbeat_at:new Date().toISOString()});
        job.request_count=Number(job.request_count||0)+counter.calls;counter.calls=0;return await waitJob(job,error,counter.calls);
      }
      const key=progressField(category,"failed");job[key]=Number(job[key]||0)+1;patch[key]=job[key];
      job.failure_items=appendFailure(job,{type:"equipment",category,itemId:target.id,slotPos:target.slotPos,name:target.name,code:clean(error?.code||"DETAIL_ITEM_FAILED",120),message:clean(error?.message||error,600)});
      patch.failure_items=job.failure_items;
    }
  }
  patch.equipment_cursor=cursor;patch.request_count=Number(job.request_count||0)+counter.calls;counter.calls=0;
  patch.last_heartbeat_at=new Date().toISOString();
  if(cursor>=targets.length){patch.phase="DAEVANION";patch.current_category="daevanion";patch.current_label="데바니온 상세 수집 시작";}
  return await patchJob(job,patch);
}

async function processDaevanion(job:Record<string,any>,counter:{calls:number}){
  const targets=job.arcana_only?job.base_info_payload.skillBoards:(Array.isArray(job.daevanion_targets)?job.daevanion_targets:[]);let cursor=Math.max(0,Number(job.daevanion_cursor||0));
  const patch:Record<string,any>={};const limit=Math.min(targets.length,cursor+2);
  for(;cursor<limit;cursor+=1){
    const target=object(targets[cursor]);
    await patchJob(job,{current_category:"daevanion",current_label:clean(target.name||"데바니온 보드",240),last_heartbeat_at:new Date().toISOString()});
    try{
      const detail=await officialJson(officialUrl("/api/character/daevanion/detail",{id:target.id,characterId:job.character_id,serverId:job.server_id,boardId:target.id}),job.id,"CHARACTER_DETAIL_DAEVANION",counter);
      if(job.arcana_only){
        target.effects=detail.openSkillEffectList;
        patch.base_info_payload={...job.base_info_payload,skillBoards:targets};
      }else await detailWrite(job,"daevanion",{
        character_master_id:job.character_master_id,board_id:target.id,board_name:target.name,raw_payload:detail,refresh_job_id:job.id,
        refreshed_at:new Date().toISOString(),updated_at:new Date().toISOString()
      });
      job.daevanion_done=Number(job.daevanion_done||0)+1;patch.daevanion_done=job.daevanion_done;
    }catch(error:any){
      if(["DETAIL_STALE_WORKER","DETAIL_IDENTITY_CHANGED","DETAIL_IDENTITY_MISMATCH","DETAIL_TARGET_MISMATCH"].includes(error?.code))throw error;
      if(error?.rateLimited===true){
        await patchJob(job,{...patch,daevanion_cursor:cursor,request_count:Number(job.request_count||0)+counter.calls,last_heartbeat_at:new Date().toISOString()});
        job.request_count=Number(job.request_count||0)+counter.calls;counter.calls=0;return await waitJob(job,error,counter.calls);
      }
      job.daevanion_failed=Number(job.daevanion_failed||0)+1;patch.daevanion_failed=job.daevanion_failed;
      job.failure_items=appendFailure(job,{type:"daevanion",boardId:target.id,name:target.name,code:clean(error?.code||"DETAIL_BOARD_FAILED",120),message:clean(error?.message||error,600)});
      patch.failure_items=job.failure_items;
    }
  }
  patch.daevanion_cursor=cursor;patch.request_count=Number(job.request_count||0)+counter.calls;counter.calls=0;patch.last_heartbeat_at=new Date().toISOString();
  // Persist the final counters and terminal state in the same fenced DB write.
  // There must be no durable running/COMPLETE gap if this invocation stops.
  if(cursor>=targets.length)return await completeJob({...job,...patch},patch);
  return await patchJob(job,patch);
}

async function completeJob(job:Record<string,any>,progress:Record<string,any>={}){
  const failed=Number(job.weapon_failed||0)+Number(job.armor_failed||0)+Number(job.accessory_failed||0)+Number(job.arcana_failed||0)+Number(job.daevanion_failed||0);
  const completedAt=new Date().toISOString(),cooldownUntil=new Date(Date.now()+(job.arcana_only&&failed?0:30*60*1000)).toISOString();
  return await patchJob(job,{...progress,status:failed>0?"partial_failed":"completed",phase:"COMPLETE",worker_id:null,resume_at:null,
    completed_at:completedAt,cooldown_until:cooldownUntil,last_heartbeat_at:completedAt,current_category:"complete",
    current_label:(job.arcana_only?"스킬 정보":"전체 상세정보")+" 갱신 완료"+(failed?` · 실패 ${failed}건`:""),
    summary:{...job.summary,apiVersion:API_VERSION,failedCount:failed,cooldownMinutes:job.arcana_only&&failed?0:30}});
}

async function claimDetailBatch(jobId:string,workerId:string){
  // Reuse the worker id if a committed claim lost its HTTP response.
  const claim=()=>rpc("kinojo_character_detail_refresh_claim_v302",{p_job_id:jobId,p_worker_id:workerId});
  try{return await claim();}catch{
    console.warn("DETAIL_CLAIM_RETRY",jobId);
  }
  const expected=(await getJob(jobId,"updated_at")).updated_at;
  for(const delay of [600,1500,3000]){
    await sleep(delay);
    try{
      return await claim();
    }catch{
      console.warn("DETAIL_CLAIM_RETRY_FAILED",jobId,delay);
    }
  }
  await rpc("kinojo_character_detail_dispatch_failed_v1",{p_job_id:jobId,p_expected_updated_at:expected});
  throw new Error("DETAIL_CLAIM_EXHAUSTED");
}

// Serialize fresh Arcana imports in creation order across clients. Bound the
// queue to live work so a lost worker cannot permanently block other characters.
async function ahead(job:any){
  if(!job.arcana_only||job.phase!=="INIT"||job.status!=="queued")return 0;
  const rows=await dbRows("character_detail_refresh_jobs",{select:"id",arcana_only:"eq.true",
    status:"in.(queued,running,waiting)",created_at:"lt."+job.created_at,
    updated_at:"gt."+new Date(Date.now()-120000).toISOString(),limit:"100"});
  return rows.length;
}
async function runJob(jobId:string,incremental=false,base?:CheckedBase){
  const initial=await getJob(jobId,"arcana_only,phase,status,created_at").catch(()=>null);
  if(initial&&await ahead(initial).catch(()=>0)){
    dispatchRun(jobId,3000,incremental);return {ok:true,waiting:true};
  }
  const workerId=`detail-${crypto.randomUUID()}`;
  const claimed=await claimDetailBatch(jobId,workerId);
  if(claimed.ok!==true)throw new DetailError(clean(claimed.message||claimed.code||"상세 갱신 작업 Claim 실패",1000),clean(claimed.code||"DETAIL_CLAIM_FAILED",120),502);
  if(claimed.done===true)return {ok:true,done:true,job:claimed.job};
  if(claimed.waiting===true){dispatchRun(jobId,Number(claimed.retryAfterMs||30000));return {ok:true,waiting:true};}
  if(claimed.busy===true){dispatchRun(jobId,Number(claimed.retryAfterMs||1500));return {ok:true,busy:true};}
  if(claimed.acquired!==true)return {ok:true,accepted:false};

  let job=await getJob(jobId);const counter={calls:0};
  if(job.worker_id!==workerId)return {ok:true,busy:true};
  try{
    if(job.phase==="INIT"){job=await initializeJob(job,counter,incremental,base);counter.calls=0;}
    if(job.phase==="EQUIPMENT"){
      const result=await processEquipment(job,counter);
      if(result?.waiting===true)return result;
      job=result||await getJob(jobId);
    }
    if(job.phase==="DAEVANION"){
      const result=await processDaevanion(job,counter);
      if(result?.waiting===true)return result;
      job=result||await getJob(jobId);
    }
    if(TERMINAL_STATUSES.has(job.status))return {ok:true,done:true,job};
    if(job.phase==="COMPLETE"){
      const completed=await completeJob(job);return {ok:true,done:true,job:completed};
    }
    job=(await patchJob(job,{status:"queued",worker_id:null,last_heartbeat_at:new Date().toISOString()}))||job;
    dispatchRun(jobId,350);return {ok:true,hasMore:true,job};
  }catch(error:any){
    if(error?.code==="DETAIL_STALE_WORKER")return {ok:true,staleWorker:true};
    if(error?.rateLimited===true)return await waitJob(job,error,counter.calls);
    await failJob(job,error,counter.calls);throw error;
  }
}

function background(task:Promise<unknown>){
  const runtime=(globalThis as any).EdgeRuntime;
  if(runtime&&typeof runtime.waitUntil==="function")runtime.waitUntil(task);else void task.catch(()=>{});
}

async function scheduleRun(jobId:string,delayMs:number,incremental=false,base?:CheckedBase){
  if(delayMs>0)await sleep(Math.min(Math.max(delayMs,250),120000));
  const response=await boundedDetailFetch(`${SUPABASE_URL}/functions/v1/${FUNCTION_NAME}`,{method:"POST",headers:serviceHeaders(),body:JSON.stringify({action:"run",jobId,incremental,base,clientVersion:API_VERSION})},15000);
  if(!response.ok)throw new Error(`detail run HTTP ${response.status}`);
  const ack=JSON.parse(await response.text());
  if(ack?.ok!==true||ack?.accepted!==true)throw new Error('detail run not accepted');
}

function dispatchRun(jobId:string,delayMs=250,incremental=false,base?:CheckedBase){
  background((async()=>{
    const before=await getJob(jobId,"updated_at").catch(async()=>{await sleep(350);return getJob(jobId,"updated_at")});
    for(let attempt=0;attempt<3;attempt++){
      try{await scheduleRun(jobId,attempt===0?delayMs:500*attempt,incremental,base);return;}
      catch{if(attempt<2)continue;}
    }
    await rpc('kinojo_character_detail_dispatch_failed_v1',{p_job_id:jobId,p_expected_updated_at:before.updated_at});
  })().catch(()=>{console.error('DETAIL_DISPATCH_DIAGNOSTIC_UNCONFIRMED');}));
}

function internalRequest(request:Request){return !!SERVICE_ROLE_KEY&&clean(request.headers.get("authorization"),5000)===`Bearer ${SERVICE_ROLE_KEY}`;}

async function rememberArcana(master:any,guest?:{name:string;serverId:number;characterId:string}){
  try{
    await rpc("kj_arcana_tier",{p_sid:master?.server_id??guest?.serverId,p_name:master?.character_name??guest?.name,
      p_key:master?.char_key??null,p_official:guest?.characterId??characterIdFromDetailUrl(master?.detail_url),p_mark:master?.id??0});
  }catch{console.warn("ARCANA_INTEREST_WRITE_FAILED");}
}

async function automaticArcana(body:Record<string,any>){
  const master=await findMaster(body);
  const sid=Number(master.server_id),id=characterIdFromDetailUrl(master.detail_url);
  if(!id||id!==body.characterId||sid!==Number(body.serverId))return {ok:true,skipped:"identity"};
  const tier=await rpc("kj_arcana_tier",{p_sid:sid,p_name:master.character_name,p_key:master.char_key,p_official:id,p_mark:null});
  if(Number(tier)!==Number(master.id))return {ok:true,skipped:"basic"};
  const base=body.info&&body.equipment?{masterId:master.id,serverId:sid,characterId:id,at:Number(body.at),info:body.info,equipment:body.equipment}:undefined;
  const live=usableBase(base,master,sid,id);
  const old=await previousArcana(master).catch(()=>null);
  if(live&&old&&exactPower(live.info)&&exactPower(live.info)===exactPower(old.base_info_payload)
    &&matchesComposition(composition(old.base_info_payload,old.base_equipment_payload),live.info,live.equipment)
    &&webSnapshot(await snapshotFromJob(old,master).catch(()=>null)))return {ok:true,reused:true};
  const result=await rpc("kinojo_character_detail_start_scoped_v1",{p_character_master_id:master.id,p_arcana_only:true});
  if(result.accepted&&result.job?.id)dispatchRun(result.job.id,0,true,live?base:undefined);
  return {ok:result.ok===true,accepted:!!result.accepted,busy:!!result.busy,cooldown:!!result.cooldown};
}

async function statusAction(body:Record<string,any>){
  const master=await findMaster(body);const status=await rpc(isArcana(body)?"kinojo_character_detail_refresh_status_v302":"kinojo_character_detail_full_status_v1",{p_character_master_id:master.id});
  if(isArcana(body)){
    if(body.fallback===true)status.stored=await storedSkills(master,true).catch(()=>null);
    else if(body.preferStored===true&&!["queued","running","waiting"].includes(status.job?.status)){
      let base:CheckedBase|undefined;
      if(body.webComposition===1){
        const verified=await webSkills(master);
        base=verified.base;
        if(verified.matching)status.matching=verified.matching;
        if(verified.stored)status.stored=verified.stored;
      }
      else status.stored=await storedSkills(master);
      if(!status.stored&&body.startIfChanged===true&&status.job?.completedJobId&&
          ["completed","partial_failed"].includes(status.job.status)&&Date.parse(status.job.cooldownUntil)>Date.now()){
        const next=await rpc("arcana_refresh_changed",{p_character_master_id:master.id,p_previous:status.job.completedJobId});
        if(!next.ok)return next;
        status.job=next.job;
        if(next.accepted)dispatchRun(next.job.id,0,true,base);
      }else if(base&&body.startIfChanged===true&&body.inlineStart===true&&
          !(Date.parse(status.job?.cooldownUntil)>Date.now())){
        const next=await rpc("kinojo_character_detail_start_scoped_v1",{p_arcana_only:true,p_character_master_id:master.id});
        if(!next.ok)return next;
        status.job=next.job;
        if(next.accepted&&next.job?.id)dispatchRun(next.job.id,0,true,base);
      }
    }
    if(status.stored?.skillSources)await rememberArcana(master);
    if(body.wantBasic===true&&status.job?.status==="running"&&status.job.id)
      status.basic=await memberView(status.job.id,master).catch(()=>undefined);
    if(status.job?.status==="queued"&&status.job.id){
      status.job.ahead=await getJob(status.job.id,"arcana_only,phase,status,created_at").then(ahead).catch(()=>0);
    }
  }
  return {...status,identity:{characterMasterId:master.id,serverId:master.server_id,characterId:characterIdFromDetailUrl(master.detail_url),characterName:master.character_name}};
}

async function startAction(body:Record<string,any>){
  const master=await findMaster(body);const result=await rpc("kinojo_character_detail_start_scoped_v1",{p_arcana_only:isArcana(body),p_character_master_id:master.id});
  if(result.ok!==true)return result;
  const job=object(result.job),characterId=clean(characterIdFromDetailUrl(master.detail_url),1000);
  if(result.accepted===true&&job.id){
    dispatchRun(job.id,0,isArcana(body)&&body.preferStored===true);
  }
  return {...result,identity:{characterMasterId:master.id,serverId:master.server_id,characterId,characterName:master.character_name}};
}

// Only use bonuses captured by this completed job. The latest tables may
// already contain a different refresh, including a partial one.
async function arcanaSkillSources(job:Record<string,any>){
  if(job.status!=="completed")return null;
  const filter={character_master_id:"eq."+job.character_master_id,refresh_job_id:"eq."+job.id};
  const [items,boards]=job.arcana_only?
    [job.equipment_targets.map((t:any)=>t.skillData).filter(Boolean),job.base_info_payload.skillBoards]:
    await Promise.all([
    dbRows("character_equipment_detail_latest",{...filter,select:"category,slot_pos_name,item_name,item_id,grade,icon,options:raw_payload->subSkills,stats:raw_payload->subStats"}),
    dbRows("character_daevanion_detail_latest",{...filter,select:"effects:raw_payload->openSkillEffectList"})
  ]);
  if(items.length!==job.equipment_targets?.length || boards.length!==(job.arcana_only?SKILL_BOARDS.size:job.daevanion_targets?.length) ||
     boards.some((b:any)=>!Array.isArray(b.effects)) ||
     items.some((i:any)=>i.options!=null&&!Array.isArray(i.options)))return null;
  return {
    boardCount:boards.length,
    parts:items.map((i:any)=>{
      const t=job.equipment_targets.find((x:any)=>x.slotPosName===i.slot_pos_name);
      const attrs=(Array.isArray(i.stats)?i.stats:[]).filter((v:any)=>v?.name);
      const added=(v:any)=>typeof v.added==="boolean"?{added:v.added}:{};
      const full=attrs.map((v:any)=>({name:v.name,value:v.value,...added(v)}));
      return {slot:i.slot_pos_name,name:i.item_name,grade:t?.grade||i.grade,
        ...(/^(Necklace|Earring[12])$/.test(i.slot_pos_name)?{icon:t?.icon||i.icon}:{}),
        ...(/^Ring[12]$/.test(i.slot_pos_name)?{itemId:t?.id||i.item_id,icon:t?.icon||i.icon,ringStats:full}:
          /^(Helmet|Shoulder|Torso|Pants|Gloves|Boots|Cape|Necklace|Earring[12])$/.test(i.slot_pos_name)?{engravingStats:full}:{}),
        stats:attrs.filter((v:any)=>!v.added).map((v:any)=>({name:v.name,value:v.value})),
        skills:(i.options||[]).map((v:any)=>({name:v.name,level:v.level,...added(v)}))};
    }),
    effects:boards.flatMap((b:any)=>b.effects.map((e:any)=>e.desc)),
    options:items.flatMap((i:any)=>(i.options||[]).map((s:any)=>({
      name:s.name,level:s.level,arcana:i.category==="arcana"
    })))
  };
}

async function overviewAction(body:Record<string,any>){
  const master=await findMaster(body);
  const jobs=await dbRows("character_detail_refresh_jobs",{select:"*",character_master_id:`eq.${master.id}`,...(isArcana(body)?{}:{arcana_only:"eq.false"}),status:"in.(completed,partial_failed)",order:"completed_at.desc",limit:"1"});
  const job=jobs[0];
  if(!job||!job.base_info_payload||!job.base_equipment_payload)return {ok:true,available:false,characterMasterId:master.id};
  const arcanaRows=job.arcana_only?[]:await dbRows("character_equipment_detail_latest",{select:"raw_payload",character_master_id:`eq.${master.id}`,category:"eq.arcana",order:"slot_pos.asc",limit:"10"});
  const skillSources=body.includeSkillSources===true?await arcanaSkillSources(job):undefined;
  const setting=isArcana(body)&&skillSources&&job.status==="completed"
    ?{arcanaGear:await arcanaGear(job.base_info_payload,job.base_equipment_payload)}:{};
  return {ok:true,available:true,skillSources,...setting,apiVersion:API_VERSION,source:"KINOJO_MANUAL_DETAIL_REFRESH",...profilePayload(object(job.base_info_payload),object(job.base_equipment_payload),master,job),arcanaSetEffects:arcanaSetEffects(arcanaRows),
    detailSnapshot:{createdAt:job.completed_at||job.updated_at},equipmentDetailStored:!job.arcana_only};
}

async function equipmentItemAction(body:Record<string,any>){
  const master=await findMaster(body),slotPos=positiveInt(body.slotPos||body.slot_pos),itemId=positiveInt(body.itemId||body.id);
  if(!slotPos&&!itemId)throw new DetailError("장비 슬롯 또는 아이템 ID가 필요합니다.","EQUIPMENT_ID_REQUIRED",400,{retryable:false});
  const params:Record<string,string>={select:"*",character_master_id:`eq.${master.id}`,limit:"1"};
  if(slotPos)params.slot_pos=`eq.${slotPos}`;
  if(itemId)params.item_id=`eq.${itemId}`;
  const rows=await dbRows("character_equipment_detail_latest",params),row=rows[0];
  if(!row)throw new DetailError("저장된 장비 상세정보가 없습니다. 전체 상세정보 갱신을 먼저 실행해 주세요.","EQUIPMENT_DETAIL_NOT_STORED",404,{retryable:false});
  return {ok:true,apiVersion:API_VERSION,source:"KINOJO_STORED_EQUIPMENT_DETAIL",detailStored:true,refreshedAt:row.refreshed_at,
    item:{...object(row.raw_payload),id:row.item_id,name:row.item_name,slotPos:row.slot_pos,slotPosName:row.slot_pos_name,slotLabel:SLOT_LABELS[row.slot_pos_name]||row.slot_label,category:row.category,grade:row.grade,icon:row.icon,
      enchantLevel:row.enchant_level,exceedLevel:row.exceed_level}};
}

async function daevanionDetailAction(body:Record<string,any>){
  const master=await findMaster(body),boardId=positiveInt(body.boardId||body.board_id);
  if(!boardId)throw new DetailError("데바니온 보드 ID가 필요합니다.","BOARD_ID_REQUIRED",400,{retryable:false});
  const rows=await dbRows("character_daevanion_detail_latest",{select:"*",character_master_id:`eq.${master.id}`,board_id:`eq.${boardId}`,limit:"1"}),row=rows[0];
  if(!row)throw new DetailError("저장된 데바니온 상세정보가 없습니다. 전체 상세정보 갱신을 먼저 실행해 주세요.","DAEVANION_DETAIL_NOT_STORED",404,{retryable:false});
  return {ok:true,apiVersion:API_VERSION,source:"KINOJO_STORED_DAEVANION_DETAIL",detailStored:true,refreshedAt:row.refreshed_at,
    board:{id:row.board_id,name:row.board_name,...object(row.raw_payload)}};
}

function rows(value:any,depth=0):any[]{
  if(depth>6||value==null)return[];
  if(Array.isArray(value))return value;
  const item=object(value);
  for(const key of ["list","content","items","characters"])if(Array.isArray(item[key]))return item[key];
  for(const child of Object.values(item)){const found=rows(child,depth+1);if(found.length)return found;}
  return[];
}

async function collectGuest(id:string,name:string,serverId:number,master?:any,web=false,base?:CheckedBase){
  const count={calls:0};
  let basic:any;
  const progress=async(label:string,state="running",snapshot:any=null)=>{
    if(state==="running"&&basic)snapshot={basic};
    const saved=await rpc("arcana_guest_progress",{p_id:id,p_label:label,p_state:state,p_snapshot:snapshot});
    if(!saved.ok)throw new Error("expired");
  };
  const get=(path:string,params:any)=>officialJson(officialUrl(path,params),id,"ARCANA_GUEST",count);
  try{
    const result=await get("/ko-kr/api/search/aion2/search/v2/character",{keyword:name,serverId,page:1,size:20});
    const hit=rows(result).find(item=>Number(item.serverId||item.server_id)===serverId &&
      normalizeName(String(item.name||item.characterName||item.character_name).replace(/<[^>]+>/g,""))===normalizeName(name));
    const characterId=decodeURIComponent(hit?.characterId||hit?.character_id||hit?.encryptedCharacterId||"");
    if(!characterId)return await progress("이름과 서버가 일치하는 캐릭터가 없어요. 입력을 확인해 주세요.","failed");
    const params={serverId,characterId};
    await progress("기본 스킬과 장비 확인 중");
    const reuse=usableBase(base,master,serverId,characterId);
    const info=reuse?.info??await get("/api/character/info",params);
    if(Number(info.profile?.serverId)!==serverId||normalizeName(info.profile?.characterName)!==normalizeName(name))
      return await progress("공식 프로필의 이름 또는 서버가 일치하지 않아요.","failed");
    const equipment=reuse?.equipment??await get("/api/character/equipment",params);
    const items=equipmentItems(equipment).filter((i:any)=>SKILL_SLOTS.has(i.slotPosName));
    const boards:any[]=daevanionBoards(info).filter((b:any)=>SKILL_BOARDS.has(b.name));
    if(!items.length||new Set(boards.map((b:any)=>b.name)).size!==SKILL_BOARDS.size)
      return await progress("장비 또는 데바니온 보드 4종을 확인하지 못했어요.","failed");
    basic=basicView(info,equipment);
    let done=0;
    for(const item of firstOptions(items)){
      if(done%4===0)await progress("장비·아르카나 확인 중 "+done+"/"+items.length);
      const detail=await get("/api/character/equipment/item",{...params,id:item.id,slotPos:item.slotPos,enchantLevel:item.enchantLevel});
      item.skillData={category:item.category,slot_pos_name:item.slotPosName,item_name:item.name,options:detail.subSkills,stats:detail.subStats};
      done++;
    }
    await progress("데바니온 보드 4종 확인 중");
    for(const board of boards){
      const detail=await get("/api/character/daevanion/detail",{...params,id:board.id,boardId:board.id});
      board.effects=detail.openSkillEffectList;
    }
    const job={arcana_only:true,status:"completed",completed_at:new Date().toISOString(),equipment_targets:items,base_info_payload:{skillBoards:boards}};
    const skillSources=await arcanaSkillSources(job);
    const {profile,skills,detailRefresh}=profilePayload(info,equipment,{},job);
    if(!skillSources||!skills.length)throw new Error("incomplete");
    const snapshot={profile:{characterName:profile.characterName,serverId,className:profile.className,combatPower:exactPower(info)},skills,skillSources,detailRefresh,
      ...(web?{arcanaGear:await arcanaGear(info,equipment)}:{})};
    if(master&&exactPower(info)&&characterId===characterIdFromDetailUrl(master.detail_url)){
      assertDetailIdentity(master,info);
      await rpc("arcana_power_save",{p_master:master.id,p_key:master.char_key,p_job:id,p_snapshot:web?{...snapshot,composition:composition(info,equipment)}:snapshot});
    }
    await progress("조회 완료","completed",snapshot);
    await rememberArcana(master&&characterId===characterIdFromDetailUrl(master.detail_url)?master:null,{name,serverId,characterId});
  }catch(error:any){
    await progress(error.rateLimited?"공식 홈페이지 요청 제한 중이에요. 잠시 뒤 다시 조회해 주세요.":
      error.code==="PLAYNC_TIMEOUT"?"공식 홈페이지 응답 시간이 초과됐어요.":"공식 스킬 조회에 실패했어요. 이름과 서버를 확인해 주세요.","failed");
  }
}

async function publicMaster(name:string,server:string){
  const [region]=await dbRows("server_master",{select:"server_id",is_active:"eq.true",
    or:"(server_name.eq."+server+",server_short_name.eq."+server+(server==="할겐"?",server_id.eq.2021":"")+")",order:"server_id.asc",limit:"1"});
  if(!region)return null;
  const [master]=await dbRows("character_master",{select:"id,server_id,character_name,char_key,detail_url,class_name,latest_snapshot_uid",
    character_name:"ilike."+name,server_id:"eq."+region.server_id,is_active:"eq.true",visibility_excluded:"is.false",
    lookup_excluded:"is.false",limit:"1"});
  return master;
}

async function publicStoredSkills(master:any){
  const saved=await storedSkills(master);
  if(!saved)return false;
  // Keep internal job identifiers and account metadata out of public search.
  return {...saved,detailRefresh:{refreshedAt:saved.detailRefresh.refreshedAt,status:"completed"}};
}

async function guestSkills(body:Record<string,any>){
  const name=String(body.name||"").trim(),server=String(body.server||"").trim();
  if(!/^[가-힣a-zA-Z0-9]{1,20}$/.test(name)||!/^[가-힣]{1,12}$/.test(server))
    return {ok:false,message:"캐릭터명[서버] 형식으로 입력해 주세요."};
  const master=body.start===true?await publicMaster(name,server):null;
  // A running public job is already fenced by server + normalized name in PostgreSQL.
  // Join before checking power, including when the other request is in another isolate.
  if(master&&body.preferStored===true){
    const active=await rpc("arcana_guest_begin",{p_server:server,p_name:name,p_start:false});
    if(active.ok&&active.state==="running"&&Number(active.serverId)===Number(master.server_id))
      return {ok:true,state:"running",label:active.label,basic:body.wantBasic===true?active.snapshot?.basic:undefined};
  }
  let matching,base:CheckedBase|undefined;
  if(body.start===true&&body.preferStored===true){
    if(!master&&body.hasLocal===true)return {ok:true,state:"local"};
    const result=master&&body.webComposition===1?await webSkills(master):null;
    matching=result?.matching; base=result?.base;
    const saved=result?result.stored:master&&await publicStoredSkills(master);
    if(saved){await rememberArcana(master);return {ok:true,state:"completed",snapshot:saved,stored:true};}
  }
  let job=await rpc("arcana_guest_begin",{p_server:server,p_name:name,p_start:body.start===true});
  if(master&&job.state==="completed")
    job=await rpc("arcana_guest_retry",{p_server:server,p_name:name,p_previous:job.id});
  if(!job.ok)return {ok:false,message:job.message};
  if(job.claimed)background(collectGuest(job.id,name,job.serverId,master,body.webComposition===1,base));
  return {ok:true,state:job.state,label:job.label,
    basic:job.state==="running"&&body.wantBasic===true?job.snapshot?.basic:undefined,
    snapshot:job.state==="completed"?job.snapshot:null,...(matching&&job.state==="running"?{matching}:{})};
}

Deno.serve(async(request:Request)=>{
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:CORS});
  if(request.method!=="POST")return json({ok:false,message:"POST만 허용합니다."},405);
  try{
    const body=object(await request.json().catch(()=>({}))),action=clean(body.action||"status",80);
    if(action==="automaticArcana"){
      if(!internalRequest(request))return json({ok:false,code:"INTERNAL_ONLY"},403);
      return json(await automaticArcana(body));
    }
    if(action==="arcanaPreview")return json(await arcanaPreview(body));
    if(action==="guestSkills")return json(await guestSkills(body));
    if(action==="health")return json({ok:true,service:FUNCTION_NAME,apiVersion:API_VERSION,databaseContract:CONTRACT,cooldownMinutes:30,
      features:["arcana_skill_scope","automatic_arcana_interest","shared_character_lock","equipment_item_details","equipment_option_skills","arcana_separate","arcana_set_effects","official_slot_order","equipment_skin_slot_name_match","daevanion_details","category_progress","global_plaync_rate_gate","canonical_master_detail_id","official_identity_verified","atomic_worker_identity_write_fence"]});
    if(action==="run"){
      if(!internalRequest(request))return json({ok:false,code:"INTERNAL_ONLY",message:"서버 내부 실행만 허용합니다."},403);
      const jobId=clean(body.jobId||body.job_id,80);if(!jobId)return json({ok:false,code:"JOB_ID_REQUIRED",message:"작업 ID가 필요합니다."},400);
      const task=runJob(jobId,body.incremental===true,body.base);background(task.catch((error)=>{console.error("DETAIL_RUN_FAILED",jobId,error?.code||"INTERNAL_ERROR");}));return json({ok:true,accepted:true,jobId},202);
    }
    if(action==="start")return json(await startAction(body));
    if(action==="status")return json(await statusAction(body));
    if(action==="overview")return json(await overviewAction(body));
    if(action==="equipmentItem")return json(await equipmentItemAction(body));
    if(action==="daevanionDetail")return json(await daevanionDetailAction(body));
    return json({ok:false,code:"UNKNOWN_ACTION",message:"지원하지 않는 상세 갱신 action입니다."},400);
  }catch(error:any){
    const status=Math.max(400,Math.min(599,Number(error?.status||500)));
    return json({ok:false,code:clean(error?.code||"CHARACTER_DETAIL_REFRESH_FAILED",120),message:clean(error?.message||error,1000),retryable:error?.retryable!==false},status);
  }
});

