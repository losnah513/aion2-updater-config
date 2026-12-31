const SERVICE_NAME='kinojo-legion-tree';
const API_VERSION='1.13';
const DATABASE_CONTRACT='458';
const ORGANIZATION_DATABASE_CONTRACT='460';
const AUTH_CONTRACT='320';
const MODE_CONTRACT='1';
const DEDUPE_CONTRACT='366';
const QUEUE_CONTRACT='455';
const WORKER_CONTRACT='295';
const ORGANIZATION_CONTRACT='legion-tree-organization-save-v1';
const CHARACTER_SEARCH_CONTRACT='legion-tree-character-search-v1';
const CANDIDATE_REGISTRATION_CONTRACT='legion-tree-candidate-registration-v1';
const CHARACTER_INPUT_CONTRACT='character-name-server-tag-v3';
const MAX_REQUEST_BYTES=131072;
const MAX_CHARACTER_ADD_BYTES=4096;
const TOKEN=/^kws_[A-Za-z0-9_-]{40,80}$/;
const LEGIONS=new Set(['깡','낮','밤','키나노동조합']);
const encoder=new TextEncoder();
const allowedOrigins=new Set(['https://kinojo.info','https://www.kinojo.info']);

const record=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const text=(value:unknown,max=500)=>String(value??'').trim().slice(0,max);
const normalizeName=(value:unknown)=>text(value,120).normalize('NFKC').trim();
const identityName=(value:unknown)=>normalizeName(value).toLocaleLowerCase('ko-KR').replace(/\s+/g,'');
const positiveInt=(value:unknown)=>{const n=Number(value);return Number.isInteger(n)&&n>0?n:null;};
const nonNegativeInt=(value:unknown)=>{const n=Number(value);return Number.isSafeInteger(n)&&n>=0?n:null;};

function origin(request:Request){const value=text(request.headers.get('origin'),300);return allowedOrigins.has(value)?value:'';}
function headers(request:Request){return{
  'access-control-allow-origin':origin(request)||'https://kinojo.info',
  'access-control-allow-methods':'POST, OPTIONS',
  'access-control-allow-headers':'authorization, apikey, content-type, x-client-info',
  'access-control-max-age':'600','content-type':'application/json; charset=utf-8','cache-control':'no-store','vary':'Origin','x-content-type-options':'nosniff',
  'x-kinojo-legion-tree-contract':'legion-tree-v2','x-kinojo-legion-tree-organization-contract':ORGANIZATION_CONTRACT,'x-kinojo-legion-tree-mode-contract':MODE_CONTRACT,'x-kinojo-legion-tree-dedupe-contract':DEDUPE_CONTRACT,'x-kinojo-legion-tree-queue-contract':QUEUE_CONTRACT,'x-kinojo-legion-tree-worker-contract':WORKER_CONTRACT,'x-kinojo-auth-contract':AUTH_CONTRACT,
};}
function json(request:Request,body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:headers(request)});}
function service(){
  const url=text(Deno.env.get('SUPABASE_URL'),500).replace(/\/$/,'');
  let key=text(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),4000);
  if(!key){try{key=text(record(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}')).default,4000);}catch{key='';}}
  if(!url||!key)throw new Error('LEGION_TREE_SERVER_NOT_CONFIGURED');
  return{url,key};
}
async function rpc(name:string,body:Record<string,unknown>){
  const{url,key}=service();
  const response=await fetch(`${url}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:key,authorization:`Bearer ${key}`,'content-type':'application/json','x-client-info':`${SERVICE_NAME}/${API_VERSION}`},body:JSON.stringify(body)});
  const raw=await response.text();let data:unknown={};try{data=raw?JSON.parse(raw):{};}catch{data={};}
  if(!response.ok)throw new Error(`RPC_FAILED:${name}`);
  return record(data);
}
async function callEdge(name:string,body:Record<string,unknown>){
  const{url,key}=service();
  try{
    const response=await fetch(`${url}/functions/v1/${name}`,{method:'POST',headers:{apikey:key,authorization:`Bearer ${key}`,'content-type':'application/json','x-client-info':`${SERVICE_NAME}/${API_VERSION}`},body:JSON.stringify(body)});
    const raw=await response.text();let data:unknown={};try{data=raw?JSON.parse(raw):{};}catch{data={};}
    return{responded:true,httpStatus:response.status,httpOk:response.ok,data:record(data),raw:text(raw,800)};
  }catch(error){
    return{responded:false,httpStatus:0,httpOk:false,data:{},raw:'',error:text(error instanceof Error?error.message:error,800)};
  }
}
async function activeServers(){
  const{url,key}=service();const query=new URL(`${url}/rest/v1/server_master`);
  query.searchParams.set('is_active','eq.true');query.searchParams.set('select','server_id,server_name,server_short_name,race_id');query.searchParams.set('order','server_id.asc');query.searchParams.set('limit','100');
  const response=await fetch(query.toString(),{headers:{apikey:key,authorization:`Bearer ${key}`,'x-client-info':`${SERVICE_NAME}/${API_VERSION}`}});
  const raw=await response.text();let rows:unknown=[];try{rows=raw?JSON.parse(raw):[];}catch{rows=[];}
  if(!response.ok)throw new Error('SERVER_REFERENCE_READ_FAILED');
  return Array.isArray(rows)?rows.map(record):[];
}
function raceName(raceId:number){if(raceId===1)return'천족';if(raceId===2)return'마족';return'';}
function rawCredentialField(body:Record<string,unknown>){return['passKey','pass_key','passCode','pass_code'].find(key=>Object.prototype.hasOwnProperty.call(body,key))||'';}
function memberSelectorField(body:Record<string,unknown>){return['memberId','member_id','targetMemberId','target_member_id','updatedBy','updated_by'].find(key=>Object.prototype.hasOwnProperty.call(body,key))||'';}
function forbiddenField(body:Record<string,unknown>,allowed:Set<string>){
  const rawCredential=rawCredentialField(body);
  if(rawCredential)return{code:'RAW_CREDENTIAL_FORBIDDEN',field:rawCredential,message:'PASS KEY 원문은 이 요청에 사용할 수 없습니다.'};
  const memberSelector=memberSelectorField(body);
  if(memberSelector)return{code:'CLIENT_MEMBER_SELECTOR_FORBIDDEN',field:memberSelector,message:'작업 주체는 Server 세션에서 결정합니다.'};
  const extra=Object.keys(body).find(key=>!allowed.has(key));
  if(extra)return{code:'CLIENT_DERIVED_FIELD_FORBIDDEN',field:extra,message:'Server가 결정하는 값을 요청에 포함할 수 없습니다.'};
  return null;
}
function serverKey(value:unknown){return normalizeName(value).toLocaleLowerCase('ko-KR').replace(/\s+/g,'');}
function parseCharacterInput(value:unknown,servers:Array<Record<string,unknown>>,requireServerTag=false):Record<string,unknown>{
  const raw=text(value,180).normalize('NFKC').trim();
  if(!raw)return{ok:true,empty:true,raw:'',characterName:'',serverSuffix:'',server:null};
  const match=raw.match(/^(.+?)(?:\s*\[([^\[\]]+)\])?$/u);
  if(!match||((raw.includes('[')||raw.includes(']'))&&!match[2]))return{ok:false,code:'SERVER_TAG_INVALID',message:'서버는 캐릭터명[약칭] 형식으로 입력해 주세요.'};
  const characterName=normalizeName(match[1]),serverSuffix=normalizeName(match[2]||'');
  if(!characterName)return{ok:false,code:'CHARACTER_NAME_REQUIRED',message:'캐릭터 이름을 입력해 주세요.'};
  let candidates:Array<Record<string,unknown>>=[];
  if(serverSuffix){
    const key=serverKey(serverSuffix);
    candidates=servers.filter(server=>serverKey(server.server_name)===key||serverKey(server.server_short_name)===key);
    if(candidates.length>1&&key==='이스')candidates=candidates.filter(server=>positiveInt(server.server_id)===2001);
    if(!candidates.length)return{ok:false,code:'SERVER_SUFFIX_NOT_FOUND',message:`서버 약칭 [${serverSuffix}]을(를) 확인할 수 없습니다.`};
    if(candidates.length!==1)return{ok:false,code:'SERVER_SUFFIX_AMBIGUOUS',message:`서버 약칭 [${serverSuffix}]이(가) 중복됩니다. 원본 서버명을 입력해 주세요.`};
  }else if(requireServerTag){
    return{ok:false,code:'SERVER_TAG_REQUIRED',message:'조회 결과에서 캐릭터의 서버를 선택해 주세요.'};
  }else{
    return{ok:true,empty:false,raw,characterName,serverSuffix:'',server:null,allActiveServers:true};
  }
  const server=candidates[0],serverId=positiveInt(server.server_id),raceId=positiveInt(server.race_id);
  if(serverId===null||raceId===null||!raceName(raceId))throw new Error('SERVER_REFERENCE_INVALID');
  return{ok:true,empty:false,raw,characterName,serverSuffix,server:{serverId,serverName:text(server.server_name,120),shortName:text(server.server_short_name,80),raceId,raceName:raceName(raceId)}};
}

function wait(milliseconds:number){return new Promise(resolve=>setTimeout(resolve,milliseconds));}
function stripOfficialName(value:unknown){return normalizeName(text(value,300).replace(/<[^>]*>/g,'').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#39;/gi,"'"));}
function retryAfterSeconds(value:unknown){const seconds=Number(value);return Number.isFinite(seconds)&&seconds>0?Math.min(Math.max(Math.ceil(seconds),1),600):30;}
function officialProfileImage(value:unknown){const path=text(value,500);return path.startsWith('/game_profile_images/')?`https://profileimg.plaync.com${path}`:'';}

// Official character search supplies pcId, not a localized class name.
// Resolve it through the same catalog used by the official character viewer.
let officialClassCache:{expiresAt:number,names:Map<number,string>}|null=null;
let officialClassPending:Promise<Map<number,string>>|null=null;
async function officialClassNames():Promise<Map<number,string>>{
  if(officialClassCache&&officialClassCache.expiresAt>Date.now())return officialClassCache.names;
  if(officialClassPending)return officialClassPending;
  officialClassPending=(async()=>{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
    try{
      const response=await fetch('https://aion2.plaync.com/api/gameinfo/pcdata?lang=ko',{headers:{accept:'application/json'},signal:controller.signal,redirect:'follow'});
      if(!response.ok)throw new Error('OFFICIAL_CLASS_CATALOG_HTTP');
      const payload=record(await response.json()),names=new Map<number,string>();
      for(const item of (Array.isArray(payload.pcDataList)?payload.pcDataList:[]).slice(0,256)){
        const row=record(item),id=positiveInt(row.id),label=text(row.classText,80);
        if(id!==null&&label)names.set(id,label);
      }
      if(!names.size)throw new Error('OFFICIAL_CLASS_CATALOG_EMPTY');
      officialClassCache={expiresAt:Date.now()+3600000,names};
      return names;
    }catch{
      const names=officialClassCache?.names||new Map<number,string>();
      officialClassCache={expiresAt:Date.now()+60000,names};
      return names;
    }finally{clearTimeout(timer);}
  })();
  try{return await officialClassPending;}finally{officialClassPending=null;}
}

async function officialCharacterCandidates(input:Record<string,unknown>,servers:Array<Record<string,unknown>>,sessionToken:string,role:string){
  const source=`LEGION_TREE_CHARACTER_SEARCH_${role.toUpperCase()}`;
  const gate=await rpc('kinojo_legion_tree_search_rate_acquire_v457',{p_session_token:sessionToken,p_source:source});
  if(gate.ok!==true)return{ok:false,status:gate.code==='LEGION_TREE_MANAGE_FORBIDDEN'?403:401,code:text(gate.code,80)||'SESSION_INVALID',message:text(gate.message,300)||'로그인 세션을 확인하지 못했습니다.'};
  const waitMs=Math.max(0,Number(gate.waitMs||0));
  if(gate.allowed===false||waitMs>5000)return{ok:false,status:429,code:'PLAYNC_RATE_PAUSED',message:text(gate.message,300)||'공식 캐릭터 조회가 잠시 제한되었습니다.',retryAfterSeconds:Math.max(1,Math.ceil((waitMs||30000)/1000))};
  if(waitMs>0)await wait(waitMs);

  const server=record(input.server),serverId=positiveInt(server.serverId);
  const url=new URL('https://aion2.plaync.com/ko-kr/api/search/aion2/search/v2/character');
  url.searchParams.set('keyword',text(input.characterName,120));
  url.searchParams.set('page','1');url.searchParams.set('size','100');
  if(serverId!==null)url.searchParams.set('serverId',String(serverId));
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetch(url,{headers:{accept:'application/json,text/plain,*/*','accept-language':'ko-KR,ko;q=0.9','user-agent':`KINOJO-Legion-Tree/${API_VERSION}`},signal:controller.signal,redirect:'follow'});
    const raw=await response.text();
    if(!response.ok){
      const retry=response.status===429?retryAfterSeconds(response.headers.get('retry-after')):null;
      await rpc('kinojo_legion_tree_search_rate_failure_v457',{p_session_token:sessionToken,p_source:source,p_http_status:response.status,p_retry_after_seconds:retry,p_error:text(raw,500)}).catch(()=>({}));
      return{ok:false,status:response.status===429?429:502,code:`PLAYNC_HTTP_${response.status}`,message:response.status===429?'공식 캐릭터 조회가 잠시 제한되었습니다. 잠시 후 다시 시도해 주세요.':'공식 캐릭터 조회 응답을 확인하지 못했습니다.',retryAfterSeconds:retry};
    }
    await rpc('kinojo_legion_tree_search_rate_success_v457',{p_session_token:sessionToken,p_source:source});
    let payload:unknown={};try{payload=raw?JSON.parse(raw):{};}catch{return{ok:false,status:502,code:'PLAYNC_NON_JSON',message:'공식 캐릭터 조회 응답 형식을 확인하지 못했습니다.'};}
    const activeById=new Map(servers.map(item=>[positiveInt(item.server_id),item]));
    const seen=new Set<string>(),candidates:Array<Record<string,unknown>>=[];
    for(const item of (Array.isArray(record(payload).list)?record(payload).list as unknown[]:[])){
      const row=record(item),candidateServerId=positiveInt(row.serverId);
      const activeServer=candidateServerId===null?null:activeById.get(candidateServerId);
      if(!activeServer||identityName(stripOfficialName(row.name))!==identityName(input.characterName))continue;
      if(serverId!==null&&candidateServerId!==serverId)continue;
      const characterId=text(row.characterId,300),key=`${candidateServerId}:${characterId}`;
      if(!characterId||seen.has(key))continue;seen.add(key);
      const raceId=positiveInt(activeServer.race_id);
      const pcId=positiveInt(row.pcId);
      const className=text(row.className||row.class_name,80)||(pcId===null?'':(await officialClassNames()).get(pcId)||'');
      candidates.push({candidateKey:key,characterId,characterName:stripOfficialName(row.name),serverId:candidateServerId,serverName:text(activeServer.server_name,120),serverShortName:text(activeServer.server_short_name,80),raceId,raceName:raceId===null?'':raceName(raceId),level:positiveInt(row.level),className,profileImageUrl:officialProfileImage(row.profileImageUrl)});
    }
    candidates.sort((a,b)=>(positiveInt(a.serverId)||0)-(positiveInt(b.serverId)||0));
    return{ok:true,role,query:{raw:text(input.raw,180),characterName:text(input.characterName,120),serverSpecified:serverId!==null,serverId,serverName:text(server.serverName,120)},candidates};
  }catch(error){
    const aborted=error instanceof Error&&error.name==='AbortError';
    await rpc('kinojo_legion_tree_search_rate_failure_v457',{p_session_token:sessionToken,p_source:source,p_http_status:aborted?408:0,p_retry_after_seconds:null,p_error:text(error instanceof Error?error.message:error,500)}).catch(()=>({}));
    return{ok:false,status:502,code:aborted?'PLAYNC_TIMEOUT':'PLAYNC_REQUEST_FAILED',message:aborted?'공식 캐릭터 조회 시간이 초과되었습니다.':'공식 캐릭터 조회를 완료하지 못했습니다.'};
  }finally{clearTimeout(timer);}
}
async function markRegisteredCandidates(main:Record<string,unknown>,alt:Record<string,unknown>|null){
  const groups=[main,...(alt?[alt]:[])];
  const candidates=groups.flatMap(group=>(Array.isArray(group.candidates)?group.candidates:[]).map(record));
  if(!candidates.length)return{main,alt,registeredCandidateCount:0};
  const registration=await rpc('kinojo_legion_tree_candidate_registration_v458',{
    p_candidates:candidates.map(candidate=>({candidateKey:text(candidate.candidateKey,420),serverId:positiveInt(candidate.serverId),characterName:text(candidate.characterName,120)}))
  });
  if(registration.ok!==true||text(registration.contract,120)!==CANDIDATE_REGISTRATION_CONTRACT)throw new Error('CANDIDATE_REGISTRATION_READBACK_FAILED');
  const registeredKeys=new Set((Array.isArray(registration.registeredCandidateKeys)?registration.registeredCandidateKeys:[]).map(value=>text(value,420)).filter(Boolean));
  const annotate=(group:Record<string,unknown>|null)=>group?{...group,candidates:(Array.isArray(group.candidates)?group.candidates:[]).map(item=>{const candidate=record(item);return{...candidate,registered:registeredKeys.has(text(candidate.candidateKey,420))};})}:null;
  return{main:annotate(main) as Record<string,unknown>,alt:annotate(alt),registeredCandidateCount:registeredKeys.size};
}
function resolveMode(mainInput:Record<string,unknown>,altInput:Record<string,unknown>):Record<string,unknown>{
  if(mainInput.ok!==true||mainInput.empty===true)return{ok:false,code:'MAIN_CHARACTER_REQUIRED',message:'본캐 이름을 입력해 주세요.'};
  if(altInput.ok!==true)return altInput;
  const mainName=String(mainInput.characterName||''),altName=String(altInput.characterName||'');
  const mainServer=record(mainInput.server),altServer=record(altInput.server);
  if(!altName)return{ok:true,mode:'MAIN',mainCharacterName:mainName,altCharacterName:null,targetCharacterName:mainName,mainServer,targetServer:mainServer};
  if(identityName(mainName)===identityName(altName)&&positiveInt(mainServer.serverId)===positiveInt(altServer.serverId))return{ok:false,code:'MAIN_ALT_SAME_CHARACTER',message:'본캐와 부캐의 이름·서버가 같습니다.'};
  return{ok:true,mode:'ALT',mainCharacterName:mainName,altCharacterName:altName,targetCharacterName:altName,mainServer,targetServer:altServer};
}
function execution(dedupe:boolean,queueStarted=false,workerStarted=false,nextStage='DEDUPE'){return{dedupeChecked:dedupe===true,queueStarted:queueStarted===true,workerStarted:workerStarted===true,nextStage};}

function normalizeOrganization(body:Record<string,unknown>,resetToDefault:boolean){
  const legionName=text(body.legionName,120);
  const expectedRevision=nonNegativeInt(body.expectedRevision);
  if(!LEGIONS.has(legionName))return{ok:false,code:'INVALID_LEGION',message:'지원하지 않는 레기온입니다.'};
  if(expectedRevision===null)return{ok:false,code:'INVALID_REVISION',message:'revision 값을 다시 확인해 주세요.'};
  if(resetToDefault)return{ok:true,legionName,expectedRevision,stageCount:0,stageNames:[],roles:[],assignments:[]};

  const stageCount=positiveInt(body.stageCount);
  const stages=Array.isArray(body.stages)?body.stages:[];
  const assignmentsInput=Array.isArray(body.assignments)?body.assignments:[];
  if(stageCount===null||stageCount>50||stages.length!==stageCount)return{ok:false,code:'INVALID_STAGE_COUNT',message:'단계 수와 단계 목록을 다시 확인해 주세요.'};
  if(assignmentsInput.length>2000)return{ok:false,code:'ASSIGNMENTS_TOO_LARGE',message:'구성원 배치 수가 허용 범위를 초과했습니다.'};

  const stageNames:string[]=[];
  const roles:Array<Record<string,unknown>>=[];
  for(let stageIndex=0;stageIndex<stages.length;stageIndex+=1){
    const stage=record(stages[stageIndex]);
    const stageNo=positiveInt(stage.stageNo);
    const stageName=text(stage.stageName,121);
    const stageRoles=Array.isArray(stage.roles)?stage.roles:[];
    if(stageNo!==stageIndex+1||!stageName||stageName.length>120||!stageRoles.length)return{ok:false,code:'INVALID_STAGE',message:'각 단계의 번호·이름·직급을 다시 확인해 주세요.'};
    stageNames.push(stageName);
    for(let roleIndex=0;roleIndex<stageRoles.length;roleIndex+=1){
      const role=record(stageRoles[roleIndex]);
      const roleKey=text(role.roleKey,181),roleName=text(role.roleName,121);
      const slotNo=positiveInt(role.slotNo);
      const rawMax=role.maxMembers;
      const maxMembers=rawMax===null||rawMax===undefined||rawMax===''?null:positiveInt(rawMax);
      if(!roleKey||roleKey.length>180||!roleName||roleName.length>120||slotNo!==roleIndex+1||(rawMax!==null&&rawMax!==undefined&&rawMax!==''&&maxMembers===null))return{ok:false,code:'INVALID_ROLE',message:'직급 이름·순서·최대 인원을 다시 확인해 주세요.'};
      roles.push({roleKey,stageNo,slotNo,roleName,maxMembers,sortOrder:roles.length});
    }
  }
  if(roles.length>500)return{ok:false,code:'ROLES_TOO_LARGE',message:'직급 수가 허용 범위를 초과했습니다.'};

  const assignments:Array<Record<string,unknown>>=[];
  for(let index=0;index<assignmentsInput.length;index+=1){
    const assignment=record(assignmentsInput[index]);
    const characterId=positiveInt(assignment.characterId);
    const roleKey=text(assignment.roleKey,181);
    const parentRoleKey=text(assignment.parentRoleKey,181)||null;
    const unaffiliated=assignment.unaffiliated===true;
    const sortOrder=nonNegativeInt(assignment.sortOrder)??index;
    if((assignment.unaffiliated!==undefined&&typeof assignment.unaffiliated!=='boolean')||characterId===null||!roleKey||roleKey.length>180||(parentRoleKey&&parentRoleKey.length>180)||Boolean(parentRoleKey&&unaffiliated))return{ok:false,code:'INVALID_ASSIGNMENT',message:'구성원 배치와 상위 소속 또는 소속 외를 다시 확인해 주세요.'};
    assignments.push({characterId,roleKey,parentRoleKey,unaffiliated,sortOrder});
  }
  return{ok:true,legionName,expectedRevision,stageCount,stageNames,roles,assignments};
}

function organizationErrorStatus(code:string){
  if(code.startsWith('SESSION_')||code==='MEMBER_INACTIVE')return 401;
  if(code==='ORGANIZATION_SAVE_FORBIDDEN')return 403;
  if(code==='REVISION_CONFLICT')return 409;
  return 400;
}

Deno.serve(async request=>{
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:headers(request)});
  if(request.method!=='POST')return json(request,{ok:false,code:'METHOD_NOT_ALLOWED',message:'POST 요청만 허용합니다.'},405);
  if(!text(request.headers.get('content-type'),200).toLowerCase().includes('application/json'))return json(request,{ok:false,code:'JSON_REQUIRED',message:'JSON 요청만 허용합니다.'},415);
  try{
    const raw=await request.text();
    const rawBytes=encoder.encode(raw).byteLength;
    if(rawBytes>MAX_REQUEST_BYTES)return json(request,{ok:false,code:'REQUEST_TOO_LARGE',message:'요청 크기가 허용 범위를 초과했습니다.'},413);
    const body=record(raw?JSON.parse(raw):{}),action=text(body.action,40)||'health';
    if(action==='health')return json(request,{ok:true,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-v2',organizationContract:ORGANIZATION_CONTRACT,characterSearchContract:CHARACTER_SEARCH_CONTRACT,candidateRegistrationContract:CANDIDATE_REGISTRATION_CONTRACT,databaseContract:DATABASE_CONTRACT,organizationDatabaseContract:ORGANIZATION_DATABASE_CONTRACT,affiliationContract:'immediate_upper_or_terminal_default_or_explicit_unaffiliated',characterInputContract:CHARACTER_INPUT_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,authBoundary:'KWS_SERVER_SESSION_AND_SERVER_CAN_MANAGE',serverReference:'server_master',serverResolution:'SERVER_NAME_OR_SHORT_NAME_TAG_OR_ALL_ACTIVE_SERVER_SEARCH',candidateSearch:{officialRequest:'single-request-per-input',exactNameOnly:true,activeServersOnly:true,registrationReadback:'character_master server_id+character_identity_key_v298',createsTarget:false,createsQueue:false},dedupeBasis:'character_master server_id+character_identity_key_v298',queueModel:'existing-global-updater-lock-single-target',workerAction:'startAutonomous',listAppendPending:false,listWrite:false,listReadback:false,listlessCharacterAdd:true,listlessTerminalStage:'SERVER_QUEUE_CHARACTER_MASTER_DONE',modeRule:{mainOnly:'MAIN',mainAndAlt:'ALT',altOnly:'REJECT',sameNameAndServer:'REJECT',serverTag:'characterName[shortName]',missingTag:'SEARCH_ALL_ACTIVE_SERVERS',addRequiresSelectedServer:true,legacyServerId:false},dedupeConnected:true,queueConnected:true,workerConnected:true,crossServerMainAltConnected:true,organizationSaveConnected:true,organizationReadbackConnected:true,organizationTransaction:'single_postgres_transaction',edgeDecision:'REUSE_WITH_DB_MODULE',familyContract:'roster-family-v477',familyDatabaseContract:'487',actions:['character-search','character-add','organization-save','organization-reset','family-search','family-load','family-save','family-plan']});

    if(action==='organization-save'||action==='organization-reset'){
      const allowed=action==='organization-reset'
        ?new Set(['action','sessionToken','legionName','expectedRevision'])
        :new Set(['action','sessionToken','legionName','expectedRevision','stageCount','stages','assignments']);
      const forbidden=forbiddenField(body,allowed);if(forbidden)return json(request,{ok:false,...forbidden},400);
      const sessionToken=text(body.sessionToken,120);if(!TOKEN.test(sessionToken))return json(request,{ok:false,code:'SESSION_TOKEN_INVALID',message:'로그인 세션이 필요합니다.'},401);
      const session=await rpc('kinojo_web_session_validate_v320',{p_session_token:sessionToken,p_touch:false});
      if(session.ok!==true)return json(request,{ok:false,code:text(session.code,80)||'SESSION_INVALID',message:text(session.message,300)||'로그인 세션을 확인하지 못했습니다.'},401);
      if(record(session.profile).canManage!==true)return json(request,{ok:false,code:'ORGANIZATION_SAVE_FORBIDDEN',message:'조직도를 저장할 권한이 없습니다.'},403);

      const resetToDefault=action==='organization-reset';
      const normalized=normalizeOrganization(body,resetToDefault);
      if(normalized.ok!==true)return json(request,normalized,400);
      const saved=await rpc('kinojo_legion_tree_organization_save_v460',{
        p_session_token:sessionToken,
        p_legion_name:normalized.legionName,
        p_expected_revision:normalized.expectedRevision,
        p_stage_count:normalized.stageCount,
        p_stage_names:normalized.stageNames,
        p_roles:normalized.roles,
        p_assignments:normalized.assignments,
        p_reset_to_default:resetToDefault
      });
      if(saved.ok!==true)return json(request,saved,organizationErrorStatus(text(saved.code,80)));

      const tree=await rpc('kinojo_web_get_legion_tree',{});
      if(tree.ok!==true)throw new Error('ORGANIZATION_READBACK_FAILED');
      const legions=Array.isArray(tree.legions)?tree.legions:[];
      const legion=legions.map(record).find(item=>text(item.legionName,120)===normalized.legionName);
      const expectedReadRevision=resetToDefault?0:nonNegativeInt(saved.revision);
      if(!legion||nonNegativeInt(legion.revision)!==expectedReadRevision||Boolean(legion.fallbackApplied)!==resetToDefault)throw new Error('ORGANIZATION_READBACK_MISMATCH');
      return json(request,{ok:true,service:SERVICE_NAME,apiVersion:API_VERSION,contract:ORGANIZATION_CONTRACT,databaseContract:ORGANIZATION_DATABASE_CONTRACT,code:text(saved.code,80),message:resetToDefault?'기본 조직도로 복원했습니다.':'조직도를 저장했습니다.',legionName:normalized.legionName,previousRevision:nonNegativeInt(saved.previousRevision),revision:expectedReadRevision,resetToDefault,readbackVerified:true,tree});
    }

    if(action==='family-search'||action==='family-load'||action==='family-save'||action==='family-plan'){
      const allowed=action==='family-plan'?['action','sessionToken','mode','characterId','targetId','revision','planId']:action==='family-search'?['action','sessionToken','query']:action==='family-load'?['action','sessionToken','characterId']:['action','sessionToken','requestId','mainCharacterId','altCharacterIds','expectedFamilies','detachedCharacterIds'];
      const forbidden=forbiddenField(body,new Set(allowed));if(forbidden)return json(request,{ok:false,...forbidden},400);
      const sessionToken=text(body.sessionToken,120);if(!TOKEN.test(sessionToken))return json(request,{ok:false,code:'SESSION_TOKEN_INVALID',message:'로그인 세션이 필요합니다.'},401);
      const session=await rpc('kinojo_web_session_validate_v320',{p_session_token:sessionToken,p_touch:false});
      if(session.ok!==true)return json(request,{ok:false,code:'SESSION_INVALID',message:'로그인 세션을 확인해 주세요.'},401);
      if(record(session.profile).canManage!==true)return json(request,{ok:false,code:'FAMILY_FORBIDDEN',message:'연결을 수정할 권한이 없습니다.'},403);
      const validId=(value:unknown)=>typeof value==='string'&&/^[1-9][0-9]{0,17}$/.test(value);
      if(action==='family-load'&&!validId(body.characterId))return json(request,{ok:false,code:'FAMILY_INPUT_INVALID'},400);
      if(action==='family-search'&&(typeof body.query!=='string'||!body.query.trim()||body.query.length>80))return json(request,{ok:false,code:'QUERY_REQUIRED',message:'캐릭터 이름을 입력해 주세요.'},400);
      if(action==='family-save'&&(body.detachedCharacterIds!==undefined&&(!Array.isArray(body.detachedCharacterIds)||body.detachedCharacterIds.length>99||!body.detachedCharacterIds.every(validId))))return json(request,{ok:false,code:'FAMILY_INPUT_INVALID'},400);
      if(action==='family-save'&&(!validId(body.mainCharacterId)||!Array.isArray(body.altCharacterIds)||body.altCharacterIds.length>99||!body.altCharacterIds.every(validId)||!Array.isArray(body.expectedFamilies)||body.expectedFamilies.length<1||body.expectedFamilies.length>100||!body.expectedFamilies.every(x=>validId(record(x).rootId)&&/^[a-f0-9]{32}$/.test(String(record(x).revision)))||!/^[A-Za-z0-9_-]{16,80}$/.test(String(body.requestId))))return json(request,{ok:false,code:'FAMILY_INPUT_INVALID',message:'연결 정보를 다시 확인해 주세요.'},400);
      if(action==='family-plan' || action==='family-load'){
        if(action==='family-plan' && (!validId(body.characterId) || !/^[a-f0-9]{32}$/.test(String(body.revision)) ||
          !(body.mode==='reserve' && validId(body.targetId) || body.mode==='cancel' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(String(body.planId)))))
          return json(request,{ok:false,code:'FAMILY_INPUT_INVALID'},400);
        const result=await rpc('kinojo_roster_main_plan',{p_session_token:sessionToken,p_mode:action==='family-load'?'load':body.mode,
          p_root:body.characterId,p_revision:body.revision??null,p_target:body.mode==='reserve'?body.targetId:null,p_plan:body.mode==='cancel'?body.planId:null});
        return json(request,{...result,contract:'roster-family-v477'},result.ok===true?200:409);
      }
      const result=action==='family-save'?await rpc('kinojo_roster_family_save_v487',{p_session_token:sessionToken,p_request_id:body.requestId,p_main:body.mainCharacterId,p_alts:body.altCharacterIds,p_expected:body.expectedFamilies,p_detached:body.detachedCharacterIds||[]}):await rpc('kinojo_roster_family_read_v477',{p_session_token:sessionToken,p_query:body.query,p_character_id:null});
      return json(request,{...result,contract:'roster-family-v477'},result.ok===true?200:409);
    }
    if(action==='character-search'){
      if(rawBytes>MAX_CHARACTER_ADD_BYTES)return json(request,{ok:false,code:'REQUEST_TOO_LARGE',message:'캐릭터 조회 요청 크기가 허용 범위를 초과했습니다.'},413);
      const forbidden=forbiddenField(body,new Set(['action','sessionToken','mainCharacterName','altCharacterName']));if(forbidden)return json(request,{ok:false,...forbidden},400);
      const sessionToken=text(body.sessionToken,120);if(!TOKEN.test(sessionToken))return json(request,{ok:false,code:'SESSION_TOKEN_INVALID',message:'로그인 세션이 필요합니다.'},401);
      const session=await rpc('kinojo_web_session_validate_v320',{p_session_token:sessionToken,p_touch:false});
      if(session.ok!==true)return json(request,{ok:false,code:text(session.code,80)||'SESSION_INVALID',message:text(session.message,300)||'로그인 세션을 확인하지 못했습니다.'},401);
      if(record(session.profile).canManage!==true)return json(request,{ok:false,code:'LEGION_TREE_MANAGE_FORBIDDEN',message:'레기온 트리 캐릭터를 조회·추가할 권한이 없습니다.'},403);
      const servers=await activeServers();if(!servers.length)throw new Error('SERVER_REFERENCE_EMPTY');
      const mainInput=parseCharacterInput(body.mainCharacterName,servers,false);if(mainInput.ok!==true||mainInput.empty===true)return json(request,mainInput.empty===true?{ok:false,code:'MAIN_CHARACTER_REQUIRED',message:'본캐 이름을 입력해 주세요.'}:mainInput,400);
      const altInput=parseCharacterInput(body.altCharacterName,servers,false);if(altInput.ok!==true)return json(request,altInput,400);
      const main=await officialCharacterCandidates(mainInput,servers,sessionToken,'main');
      if(main.ok!==true)return json(request,main,Number(main.status)||502);
      const alt=altInput.empty===true?null:await officialCharacterCandidates(altInput,servers,sessionToken,'alt');
      if(alt&&alt.ok!==true)return json(request,alt,Number(alt.status)||502);
      const registered=await markRegisteredCandidates(main,alt);
      const candidateCount=(Array.isArray(registered.main.candidates)?registered.main.candidates.length:0)+(registered.alt&&Array.isArray(registered.alt.candidates)?registered.alt.candidates.length:0);
      return json(request,{ok:true,service:SERVICE_NAME,apiVersion:API_VERSION,contract:CHARACTER_SEARCH_CONTRACT,candidateRegistrationContract:CANDIDATE_REGISTRATION_CONTRACT,databaseContract:DATABASE_CONTRACT,code:'SEARCH_RESULTS_READY',message:candidateCount?`정확히 일치하는 캐릭터 ${candidateCount}건을 확인했습니다.`:'정확히 일치하는 캐릭터를 찾지 못했습니다.',readOnly:true,createsTarget:false,createsQueue:false,main:registered.main,alt:registered.alt,candidateCount,registeredCandidateCount:registered.registeredCandidateCount});
    }

    if(action!=='character-add')return json(request,{ok:false,code:'UNSUPPORTED_ACTION',message:'지원하지 않는 요청입니다.'},400);
    if(rawBytes>MAX_CHARACTER_ADD_BYTES)return json(request,{ok:false,code:'REQUEST_TOO_LARGE',message:'캐릭터 추가 요청 크기가 허용 범위를 초과했습니다.'},413);
    const forbidden=forbiddenField(body,new Set(['action','sessionToken','mainCharacterName','altCharacterName']));if(forbidden)return json(request,{ok:false,...forbidden},400);
    const sessionToken=text(body.sessionToken,120);if(!TOKEN.test(sessionToken))return json(request,{ok:false,code:'SESSION_TOKEN_INVALID',message:'로그인 세션이 필요합니다.'},401);
    const session=await rpc('kinojo_web_session_validate_v320',{p_session_token:sessionToken,p_touch:false});
    if(session.ok!==true)return json(request,{ok:false,code:text(session.code,80)||'SESSION_INVALID',message:text(session.message,300)||'로그인 세션을 확인하지 못했습니다.'},401);
    if(record(session.profile).canManage!==true)return json(request,{ok:false,code:'LEGION_TREE_MANAGE_FORBIDDEN',message:'레기온 트리 캐릭터를 추가할 권한이 없습니다.'},403);
    const servers=await activeServers();if(!servers.length)throw new Error('SERVER_REFERENCE_EMPTY');
    const mainInput=parseCharacterInput(body.mainCharacterName,servers,true);if(mainInput.ok!==true)return json(request,mainInput,400);
    const altInput=parseCharacterInput(body.altCharacterName,servers,true);if(altInput.ok!==true)return json(request,altInput,400);
    const mode=resolveMode(mainInput,altInput);if(mode.ok!==true)return json(request,mode,400);
    const mainServer=record(mode.mainServer),targetServer=record(mode.targetServer);
    const mainServerId=positiveInt(mainServer.serverId),serverId=positiveInt(targetServer.serverId);
    const raceId=positiveInt(targetServer.raceId),resolvedRaceName=text(targetServer.raceName,40);
    if(mainServerId===null||serverId===null||raceId===null||!resolvedRaceName)throw new Error('SERVER_REFERENCE_INVALID');

    const dedupe=await rpc('kinojo_legion_tree_character_dedupe_v366',{p_server_id:serverId,p_character_name:mode.targetCharacterName});
    if(dedupe.ok!==true)throw new Error('DEDUPE_RPC_INVALID');
    const dedupeCode=text(dedupe.code,80),existingCharacterId=positiveInt(dedupe.existingCharacterId);
    const target={mainCharacterName:mode.mainCharacterName,mainServerId,mainServerName:text(mainServer.serverName,120),altCharacterName:mode.altCharacterName,targetCharacterName:mode.targetCharacterName,serverId,serverName:text(targetServer.serverName,120),raceId,raceName:resolvedRaceName,inputContract:CHARACTER_INPUT_CONTRACT};

    if(dedupeCode==='ALREADY_REGISTERED')return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,code:'ALREADY_REGISTERED',message:'이미 등록된 캐릭터입니다.',mode:mode.mode,target,dedupe:{checked:true,duplicate:true,decision:'STOP_ALREADY_REGISTERED',existingCharacterId},execution:execution(true,false,false,'STOPPED')},409);
    if(dedupeCode==='EXISTING_CHARACTER_INACTIVE')return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,code:'EXISTING_CHARACTER_INACTIVE',message:'기존 캐릭터 기록이 비활성 상태입니다. 신원 복구 후 다시 시도해 주세요.',mode:mode.mode,target,dedupe:{checked:true,duplicate:true,decision:'STOP_INACTIVE_EXISTING',existingCharacterId},execution:execution(true,false,false,'STOPPED')},409);
    if(dedupeCode!=='EXISTING_CHARACTER_REUSE'&&dedupeCode!=='NEW_CHARACTER')throw new Error('DEDUPE_RESULT_UNSUPPORTED');

    const prepared=await rpc('kinojo_legion_tree_character_queue_prepare_v455',{p_web_session_token:sessionToken,p_target_server_id:serverId,p_target_character_name:mode.targetCharacterName,p_main_server_id:mainServerId,p_main_character_name:mode.mainCharacterName,p_mode:mode.mode});
    const preparedCode=text(prepared.code,80);
    if(preparedCode==='ALREADY_REGISTERED')return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,code:'ALREADY_REGISTERED',message:'이미 등록된 캐릭터입니다.',mode:mode.mode,target,dedupe:{checked:true,duplicate:true,decision:'STOP_ALREADY_REGISTERED',existingCharacterId:positiveInt(prepared.existingCharacterId)},execution:execution(true,false,false,'STOPPED')},409);
    if(preparedCode==='EXISTING_CHARACTER_INACTIVE')return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,code:'EXISTING_CHARACTER_INACTIVE',message:'기존 캐릭터 기록이 비활성 상태입니다. 신원 복구 후 다시 시도해 주세요.',mode:mode.mode,target,dedupe:{checked:true,duplicate:true,decision:'STOP_INACTIVE_EXISTING',existingCharacterId:positiveInt(prepared.existingCharacterId)},execution:execution(true,false,false,'STOPPED')},409);
    if(preparedCode==='QUEUE_BUSY')return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,code:'QUEUE_BUSY',message:text(prepared.message,300)||'다른 캐릭터 정보 최신화 작업이 진행 중입니다.',mode:mode.mode,target,dedupe:{checked:true,duplicate:dedupeCode!=='NEW_CHARACTER',decision:dedupeCode},execution:execution(true,false,false,'STOPPED')},409);
    if(['MAIN_CHARACTER_NOT_FOUND','MAIN_SERVER_NOT_FOUND','MAIN_MODE_IDENTITY_MISMATCH','MAIN_ALT_SAME_CHARACTER'].includes(preparedCode))return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,code:preparedCode,message:text(prepared.message,300)||'본캐 이름과 서버를 확인해 주세요.',mode:mode.mode,target,execution:execution(true,false,false,'STOPPED')},400);
    if(preparedCode==='QUEUE_MAIN_IDENTITY_MISMATCH')return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,code:preparedCode,message:text(prepared.message,300)||'진행 중인 Queue의 본캐 정보를 확인해 주세요.',mode:mode.mode,target,execution:execution(true,false,false,'STOPPED')},409);
    if(prepared.ok!==true||!['QUEUE_READY','QUEUE_ALREADY_RUNNING'].includes(preparedCode))throw new Error('QUEUE_PREPARE_FAILED');

    const queueSessionId=text(prepared.sessionId,240),queueSessionToken=text(prepared.sessionToken,500),targetId=positiveInt(prepared.targetId);
    if(!queueSessionId||!queueSessionToken||targetId===null)throw new Error('QUEUE_PREPARE_INVALID');
    const queue={sessionId:queueSessionId,targetId,queueCount:1,resumed:preparedCode==='QUEUE_ALREADY_RUNNING',contract:QUEUE_CONTRACT,targetSource:text(prepared.targetSource,160)||'server:legion_tree_character_add_v455'};
    const worker=await callEdge('character-refresh-worker',{action:'startAutonomous',sessionId:queueSessionId,sessionToken:queueSessionToken,clientVersion:API_VERSION});
    if(worker.responded!==true)return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,code:'WORKER_HANDOFF_UNCERTAIN',message:'Server Worker 응답을 확인하지 못했습니다. 같은 요청으로 다시 시도하면 기존 Queue를 이어갑니다.',mode:mode.mode,target,dedupe:{checked:true,duplicate:dedupeCode!=='NEW_CHARACTER',decision:dedupeCode},queue,handoff:{accepted:false,uncertain:true,state:'retry'},execution:execution(true,true,false,'HANDOFF_RETRY')},503);
    const workerData=record(worker.data);
    if(worker.httpOk!==true||workerData.ok!==true||workerData.accepted!==true){
      await rpc('kinojo_legion_tree_character_queue_abort_v368',{p_session_id:queueSessionId,p_session_token:queueSessionToken,p_reason:`character-refresh-worker handoff rejected: HTTP ${worker.httpStatus} ${text(workerData.code||workerData.message||worker.raw,300)}`}).catch(()=>({}));
      return json(request,{ok:false,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,code:'WORKER_HANDOFF_FAILED',message:'Server Worker 실행 인계에 실패했습니다.',mode:mode.mode,target,dedupe:{checked:true,duplicate:dedupeCode!=='NEW_CHARACTER',decision:dedupeCode},queue:{...queue,aborted:true},handoff:{accepted:false,uncertain:false,httpStatus:worker.httpStatus,state:'aborted'},execution:execution(true,false,false,'STOPPED')},502);
    }
    return json(request,{ok:true,service:SERVICE_NAME,apiVersion:API_VERSION,contract:'legion-tree-character-add-v1',databaseContract:DATABASE_CONTRACT,authContract:AUTH_CONTRACT,modeContract:MODE_CONTRACT,dedupeContract:DEDUPE_CONTRACT,queueContract:QUEUE_CONTRACT,workerContract:WORKER_CONTRACT,code:'ADD_QUEUE_ACCEPTED',message:'캐릭터 조회를 Server Worker에 인계했습니다.',mode:mode.mode,target,dedupe:{checked:true,duplicate:dedupeCode!=='NEW_CHARACTER',decision:dedupeCode,existingCharacterId:positiveInt(prepared.existingCharacterId)||existingCharacterId},queue,handoff:{accepted:true,workerId:text(workerData.workerId,240),contract:WORKER_CONTRACT,state:text(record(workerData.handoff).state,80)||'safe'},listAppendPending:false,listWrite:false,listReadback:false,listlessCharacterAdd:true,terminalStage:'SERVER_QUEUE_CHARACTER_MASTER_DONE',execution:execution(true,true,true,'SERVER_WORKER')},202);
  }catch(error){
    const code=error instanceof Error?error.message:'LEGION_TREE_SERVER_ERROR';
    if(/kinojo_roster_family_|FAMILY_/.test(code))return json(request,{ok:false,code:'FAMILY_SERVER_ERROR',message:'본캐·부캐 연결 요청을 처리하지 못했습니다. 다시 시도해 주세요.'},500);
    const organization=/ORGANIZATION_/.test(code),search=/PLAYNC_|SEARCH_|SERVER_REFERENCE_/.test(code);
    return json(request,{ok:false,code:code==='LEGION_TREE_SERVER_NOT_CONFIGURED'?code:(organization||search?code:'LEGION_TREE_SERVER_ERROR'),message:organization?'조직도 저장 후 Server 재확인을 완료하지 못했습니다. 새로고침 후 상태를 확인해 주세요.':search?'공식 캐릭터 조회를 확인하는 중 오류가 발생했습니다.':'레기온 트리 캐릭터 추가 요청을 확인하는 중 오류가 발생했습니다.'},500);
  }
});
