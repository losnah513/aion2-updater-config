/*
 * KINOJO Supabase RPC Core
 * 책임: PostgREST RPC 호출 계약과 응답 오류 표준화.
 * Phase 1-C-2: 323 관리자 Actor 경계를 사용하는 RPC는 브라우저 원문 PASS KEY 대신 현재 Server-issued kws_ 세션을 전송합니다.
 * Phase 1-C-3: SQL 324 회원관리 RPC 3개도 동일한 kws_ 세션 경계를 사용합니다.
 * Phase 1-C-4: SQL 325 캐릭터 관리·신원 검토 RPC도 동일한 kws_ 세션 경계를 사용합니다.
 */
(function(){
  'use strict';
  const client=window.KinojoSupabaseClientCore;
  if(!client) throw new Error('KinojoSupabaseClientCore가 먼저 로드되어야 합니다.');
  const {ensureConfig,headers,fetchText}=client;
  const SESSION_KEY='kinojo_login_session_v1';
  const SERVER_SESSION_TOKEN_PATTERN=/^kws_[A-Za-z0-9_-]{40,80}$/;
  const SERVER_SESSION_ADMIN_RPCS=new Set([
    'kinojo_admin_event_notice_delete',
    'kinojo_admin_event_notice_list',
    'kinojo_admin_event_notice_save',
    'kinojo_admin_member_create_264',
    'kinojo_admin_member_list_264',
    'kinojo_admin_member_list_v428',
    'kinojo_admin_member_list_v433',
    'kinojo_admin_member_manage_264',
    'kinojo_admin_character_deactivate',
    'kinojo_admin_character_exclusion_update_v278',
    'kinojo_admin_character_mark_renamed',
    'kinojo_admin_character_restore',
    'kinojo_admin_character_search',
    'kinojo_admin_identity_reviews_v287',
    'kinojo_admin_notice_create',
    'kinojo_admin_notice_disable',
    'kinojo_admin_notice_list',
    'kinojo_admin_notice_restore',
    'kinojo_admin_notice_update',
    'kinojo_admin_retry_failed_targets_v277',
    'kinojo_admin_sanctuary_profile_diagnostic_252',
    'kinojo_admin_visitor_dashboard_266',
    'kinojo_admin_visitor_history_266',
    'kinojo_code_request_approve',
    'kinojo_code_request_list',
    'kinojo_code_request_reject'
  ]);

  function buildRpcUrl(cfg, fn){
    return cfg.url + '/rest/v1/rpc/' + String(fn || '').replace(/^\//, '');
  }

  function currentServerSessionToken(){
    let session=null;
    try{
      const core=window.KinojoAuthSessionCore;
      if(core&&typeof core.getSession==='function') session=core.getSession();
      else session=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');
    }catch(_err){ session=null; }
    const token=String(session&&session.token||'').trim();
    return SERVER_SESSION_TOKEN_PATTERN.test(token)?token:'';
  }

  function sessionScopedParams(fn, params){
    const body=params&&typeof params==='object'&&!Array.isArray(params)?Object.assign({},params):{};
    const rpcName=String(fn||'').trim();
    if(!SERVER_SESSION_ADMIN_RPCS.has(rpcName)) return body;
    if(!Object.prototype.hasOwnProperty.call(body,'p_pass_key')) return body;
    const sessionToken=currentServerSessionToken();
    if(sessionToken) body.p_pass_key=sessionToken;
    return body;
  }

  // Server owns the allowlist and supplies all credential parameters.
  const memberReads = new Set([
    'kinojo_web_get_dashboard',
    'kinojo_web_get_hof_display_v301',
    'kinojo_web_get_hof_family_rankings_v541',
    'kinojo_web_get_legion_ranking',
    'kinojo_web_get_legion_tree',
    'kinojo_web_get_my_hof_ranking_v329',
    'kinojo_web_get_my_sanctuary_topbar',
    'kinojo_web_get_sanctuary_master',
    'kinojo_web_get_sanctuary_operation_overview_member_251',
    'kinojo_web_get_sanctuary_schedule_calendar_262',
    'kinojo_web_get_sanctuary_schedule_day_262',
    'kinojo_web_get_sanctuary_v376',
    'kinojo_web_get_sanctuary_waitlist_recommendations_v318',
    'kinojo_web_get_sanctuary_waitlist_v315',
    'kinojo_web_legion_tree_server_reference_v372',
    'kinojo_web_roster_family_v465',
    'kinojo_web_roster_images_v467',
    'kinojo_web_roster_list_v465',
    'kinojo_web_character_summary_v548',
    'kinojo_web_character_profile_effective_v342',
    'kinojo_character_daevanion_detail_v307',
    'kinojo_character_skill_overview_v415',
    'kinojo_character_equipped_titles_v466',
  ]);
  // Only repeat known read-only projections after a failed transaction.
  const retryableReads=new Set([
    'kinojo_web_get_legion_ranking','kinojo_web_get_hof_display_v301',
    'kinojo_web_get_my_hof_ranking_v329','kinojo_web_get_hof_family_rankings_v541',
    'kinojo_web_get_my_sanctuary_topbar','kinojo_web_notification_summary_v316'
  ]);
  // Identical public projections share the same deadline and one retry.
  // Consumers with their own cancellation or options retain independent transport.
  const publicReads=new Set(['kinojo_web_get_legion_ranking','kinojo_web_get_hof_display_v301',
    'kinojo_web_get_hof_family_rankings_v541','kinojo_web_get_sanctuary_master']);
  const pending=new Map();
  async function rpc(fn, params, options){
    if(window.KinojoMembership?.protectedPage) await window.KinojoMembership.requireMember();
    if(!publicReads.has(fn)||options!=null)return requestRpc(fn,params,options);
    const key=JSON.stringify([fn,params,currentServerSessionToken()]);
    let task=pending.get(key);
    if(!task){
      task=requestRpc(fn,params,options).finally(()=>pending.delete(key));
      pending.set(key,task);
    }
    const result=await task;
    return result==null?result:JSON.parse(JSON.stringify(result));
  }
  async function requestRpc(fn, params, options){
    // Hall previews and pagination use an explicit 15s budget, shared by both attempts.
    const family=fn==='kinojo_web_get_hof_family_rankings_v541';
    const budget=options?.timeoutMs??30000;
    if(!retryableReads.has(fn)||(options?.timeoutMs!=null&&!family)||!Number.isFinite(budget))return sendRpc(fn,params,options);
    const started=Date.now();
    try{return await sendRpc(fn,params,options)}
    catch(error){
      if(options?.signal?.aborted || error.status<500 ||
        !(['57014','55P03'].includes(error.code)||[502,503,504].includes(error.status)))throw error;
      const delay=500+Math.floor(Math.random()*500);
      if(budget-(Date.now()-started)<delay+1000)throw error;
      await new Promise(resolve=>setTimeout(resolve,delay));
      const timeoutMs=budget-(Date.now()-started);
      if(timeoutMs<1000||options?.signal?.aborted)throw error;
      return sendRpc(fn,params,{...options,timeoutMs});
    }
  }

  async function sendRpc(fn, params, options){
    const cfg = await ensureConfig();
    const restricted = memberReads.has(fn);
    const sessionToken = restricted ? currentServerSessionToken() : '';
    if (restricted && !sessionToken) throw Object.assign(new Error('로그인이 필요합니다.'),{status:401});
    let payload = sessionScopedParams(fn, params);
    if (restricted) {
      delete payload.p_pass_key;
      delete payload.p_credential;
      payload = {operation:fn,params:payload,sessionToken};
    }
    const endpoint = restricted ? cfg.url+'/functions/v1/kinojo-member-read' : buildRpcUrl(cfg, fn);
    const {res,text}=await fetchText(endpoint, {
      method:'POST',
      headers:restricted ? headers(cfg) : Object.assign(headers(cfg), { Prefer:'return=representation' }),
      body:JSON.stringify(payload),
      cache:'no-store'
    },Object.assign({timeoutMs:fn==='kinojo_web_get_notices'?8000:30000},options));
    let data = null;
    if(text){
      try{ data = JSON.parse(text); }catch(_err){ data = text; }
    }
    if (restricted && currentServerSessionToken() !== sessionToken) {
      throw Object.assign(new Error('로그인 상태가 변경되었습니다.'),{status:401});
    }
    if (restricted && res.status===401 && data?.code==='SESSION_TOKEN_INVALID') {
      window.KinojoAuth?.clearSession('server_session_rejected');
    }
    if(!res.ok){
      const error=new Error(data && (data.message || data.details || data.hint) || ('HTTP ' + res.status));
      error.status=res.status;
      error.code=data&&data.code||'';
      error.data=data;
      throw error;
    }
    return data;
  }
  window.KinojoSupabaseRpcCore=Object.freeze({buildRpcUrl,rpc});
})();
