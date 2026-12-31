import { memberImages } from "../_shared/member-images.ts";

// Explicit operation and argument allowlist. A browser may not choose an arbitrary service RPC.
const reads:Record<string,string[]> = {
  kinojo_web_get_dashboard: [],
  kinojo_web_get_hof_display_v301: ["p_include_subs","p_include_all_legions"],
  kinojo_web_get_hof_family_rankings_v541: ["p_metric","p_page","p_include_all_legions"],
  kinojo_web_get_legion_ranking: ["p_page","p_page_size","p_include_subs","p_class_name","p_search","p_include_all_legions"],
  kinojo_web_get_legion_tree: [],
  kinojo_web_get_my_hof_ranking_v329: ["p_credential","p_include_subs","p_include_all_legions"],
  kinojo_web_get_my_sanctuary_topbar: ["p_pass_key","p_now"],
  kinojo_web_get_sanctuary_master: [],
  kinojo_web_get_sanctuary_operation_overview_member_251: ["p_sanctuary_code","p_pass_key","p_now"],
  kinojo_web_get_sanctuary_schedule_calendar_262: ["p_view","p_anchor","p_sanctuary_code","p_pass_key","p_scope"],
  kinojo_web_get_sanctuary_schedule_day_262: ["p_sanctuary_code","p_target_date","p_pass_key","p_schedule_id","p_scope"],
  kinojo_web_get_sanctuary_v376: ["p_sanctuary_code","p_pass_key"],
  kinojo_web_get_sanctuary_waitlist_recommendations_v318: ["p_character_master_id","p_sanctuary_code"],
  kinojo_web_get_sanctuary_waitlist_v315: ["p_sanctuary_code"],
  kinojo_web_legion_tree_server_reference_v372: [],
  kinojo_web_roster_family_v465: ["p_character_id","p_cursor","p_limit"],
  kinojo_web_roster_images_v467: ["p_selected_character_id","p_character_id","p_cursor","p_limit"],
  kinojo_web_roster_list_v465: ["p_mode","p_legion","p_query","p_cursor","p_limit"],
  kinojo_web_character_summary_v548: ["p_name","p_server_id","p_server_name"],
  kinojo_web_character_profile_effective_v342: ["p_character_id"],
  kinojo_character_daevanion_detail_v307: ["p_server_id","p_character_name","p_board_id"],
  kinojo_character_skill_overview_v415: ["p_server_id","p_character_name"],
  kinojo_character_equipped_titles_v466: ["p_server_id","p_character_name"],
};
const origins = new Set(['https://kinojo.info','https://www.kinojo.info']);
const credentials = new Set(['p_pass_key','p_credential']);
const own = (o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
const record = (v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object' && !Array.isArray(v);

export async function handle(request:Request):Promise<Response>{
  const origin=request.headers.get('origin')||'';
  const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
    'Vary':'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info',
    'Access-Control-Allow-Methods':'POST, OPTIONS','X-Content-Type-Options':'nosniff'});
  const fail=(status:number,code:string)=>Response.json({ok:false,code},{status,headers});
  if(origin && !origins.has(origin) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))return fail(403,'ORIGIN_NOT_ALLOWED');
  if(origin)headers.set('Access-Control-Allow-Origin',origin);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return fail(405,'METHOD_NOT_ALLOWED');
  if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return fail(415,'JSON_REQUIRED');
  let body;
  try{
    const raw=await request.text();
    if(raw.length>16384)return fail(413,'REQUEST_TOO_LARGE');
    body=JSON.parse(raw);
  }catch{return fail(400,'INVALID_REQUEST')}
  if(!record(body))return fail(400,'INVALID_REQUEST');
  const {sessionToken,operation,params}=body;
  if(typeof sessionToken!=='string'||!/^kws_[A-Za-z0-9_-]{40,80}$/.test(sessionToken))return fail(401,'SESSION_TOKEN_REQUIRED');
  if(typeof operation!=='string'||!own(reads,operation)||!record(params))return fail(400,'UNKNOWN_READ');
  const allowed=reads[operation];
  if(Object.keys(params).some(k=>credentials.has(k)||!allowed.includes(k)))return fail(400,'INVALID_ARGUMENT');
  const args={...params};
  for(const k of allowed)if(credentials.has(k))args[k]=sessionToken;
  try{
    const url=Deno.env.get('SUPABASE_URL')?.replace(/\/$/,'');
    const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default;
    if(!url||!key)return fail(503,'SERVICE_UNAVAILABLE');
    const call=(name:string,data:unknown)=>fetch(url+'/rest/v1/rpc/'+name,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify(data)
    });
    const check=await call('kinojo_web_session_validate_v320',{p_session_token:sessionToken,p_touch:false});
    if(!check.ok)return fail(503,'SESSION_CHECK_FAILED');
    const user=await check.json();
    if(user?.ok!==true)return fail(401,'SESSION_TOKEN_INVALID');
    if(!user.profile?.id||!(Number(user.profile.level)>=1))return fail(403,'MEMBER_REQUIRED');
    const result=await call(operation,args);
    if(!result.ok){
      // Preserve only the two retryable SQL states. Do not forward SQL messages or details.
      const code=(await result.json().catch(()=>null))?.code;
      return fail(result.status,code==='57014'||code==='55P03'?code:'MEMBER_READ_FAILED');
    }
    const payload=await memberImages(await result.json(),()=>({url,key}));
    return Response.json(payload,{headers});
  }catch{return fail(503,'SERVICE_UNAVAILABLE')}
}
