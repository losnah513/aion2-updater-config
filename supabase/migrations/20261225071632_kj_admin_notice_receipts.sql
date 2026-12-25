-- Attach only receipts for notifications already authorized by the existing summary.
create table private.kj_admin_notice_receipts (
  member_id bigint not null references public.member_codes(id) on delete cascade,
  notice_hash bytea not null check (octet_length(notice_hash)=32),
  acknowledged_at timestamptz not null default now(),
  primary key (member_id,notice_hash)
);
alter table private.kj_admin_notice_receipts enable row level security;
revoke all on private.kj_admin_notice_receipts from public,anon,authenticated;

-- Match the existing UI identity. Repeated calendar checks only change "at".
create function private.kj_admin_notice_keys(s jsonb)
returns table(event_key text) language sql immutable set search_path=pg_catalog as $$
  select distinct 'CALENDAR:[' || (x->'kind')::text || ',' ||
    to_jsonb(btrim(regexp_replace(x->>'msg','[[:space:]]+',' ','g')))::text || ']'
  from jsonb_array_elements(nullif(s->'calendarAlerts','null'::jsonb)) x
  where x->>'msg' <> '' and x->>'at' is not null
  union all
  select prefix || id from (values
    ('CODE_REQUEST:',coalesce(nullif(s#>>'{latestCodeRequest,requestId}',''),s#>>'{latestCodeRequest,id}')),
    ('FORCE_REQUEST:',s#>>'{latestSupportRequest,id}'),
    ('IMAGE_REQUEST:',s#>>'{latestImageRequest,requestId}')
  ) k(prefix,id) where id <> '';
$$;
revoke all on function private.kj_admin_notice_keys(jsonb) from public,anon,authenticated;

create function private.kj_with_notice_receipts(s jsonb)
returns jsonb language sql stable set search_path=pg_catalog as $$
  select s || jsonb_build_object('confirmedNoticeKeys',coalesce(jsonb_agg(k.event_key),'[]'::jsonb))
  from private.kj_admin_notice_keys(s) k
  join private.kj_admin_notice_receipts r
    on r.member_id=(s->>'memberId')::bigint
   and r.notice_hash=sha256(convert_to(k.event_key,'UTF8'));
$$;
revoke all on function private.kj_with_notice_receipts(jsonb) from public,anon,authenticated;

-- Preserve the deployed calendar, storage alert and recruitment logic and grants.
do $migration$
declare
  src text := pg_get_functiondef('public.kinojo_web_notification_summary_v316(text)'::regprocedure);
  original text := E'return pg_catalog.jsonb_build_object(\n    ''ok'', true,';
  ending text := E'\n  );\nend;';
begin
  if md5(src)<>'1d4195105cfae4d36b1a372d85aabf3f' or
     strpos(src,original)=0 or strpos(src,ending)=0 then
    raise exception 'Review notification summary changes before applying';
  end if;
  src := replace(src,original,replace(original,'return ','return private.kj_with_notice_receipts('));
  execute replace(src,ending,E'\n  ));\nend;');
end $migration$;

create function public.kinojo_ack_admin_notices(p_session_token text,p_keys text[])
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  s jsonb;
  allowed text[];
begin
  if p_session_token is null or p_session_token !~ '^kws_[A-Za-z0-9_-]{40,80}$' then
    return jsonb_build_object('ok',false,'code','SESSION_INVALID');
  end if;
  if coalesce(cardinality(p_keys),0) not between 1 and 120 or pg_column_size(p_keys)>65536 then
    return jsonb_build_object('ok',false,'code','INVALID_NOTICE_KEYS');
  end if;
  -- v316 resolves the active account using the server session and checks each
  -- notice's permissions (including delegated force support managers).
  s := public.kinojo_web_notification_summary_v316(p_session_token);
  if (s->>'ok')::boolean is not true or s->>'memberId' is null then
    return jsonb_build_object('ok',false,'code','SESSION_INVALID');
  end if;
  select array_agg(event_key) into allowed from private.kj_admin_notice_keys(s)
    where event_key=any(p_keys);
  if allowed is null or not (p_keys <@ allowed) then
    return jsonb_build_object('ok',false,'code','NOTICE_CHANGED');
  end if;
  insert into private.kj_admin_notice_receipts(member_id,notice_hash)
    select (s->>'memberId')::bigint,sha256(convert_to(k,'UTF8')) from unnest(allowed) k
    order by 2 on conflict do nothing;
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.kinojo_ack_admin_notices(text,text[]) from public;
grant execute on function public.kinojo_ack_admin_notices(text,text[]) to anon,authenticated;
notify pgrst,'reload schema';
