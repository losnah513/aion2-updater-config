do $guard$ declare d text; anchor text:='select * into v_snapshot';begin
 d:=pg_get_functiondef('public.kinojo_lookup_reuse_candidate_v276(text,text,bigint,integer)'::regprocedure);
 if position(anchor in d)=0 then raise exception 'snapshot lookup changed';end if;
 execute replace(d,anchor,$body$if exists(select from public.lookup_batches where session_id=p_session_id and source='server_automation') then
    return jsonb_build_object('ok',true,'arcanaTier',v_hint,'reusable',false,'maxAgeSeconds',0,'message','예약 및 복구 조회는 공식 수치를 다시 확인합니다.');
  end if;
  $body$||anchor);
end $guard$;
