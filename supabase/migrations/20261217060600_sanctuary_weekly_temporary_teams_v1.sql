create table private.sanctuary_temporary_teams (
 id uuid primary key, scope text not null, week_start date not null, creator bigint not null,
 rev int not null default 1, body jsonb not null, created_at timestamptz default now()
);
alter table private.sanctuary_temporary_teams enable row level security;
revoke all on private.sanctuary_temporary_teams from public,anon,authenticated;
create index sanctuary_temp_scope_week on private.sanctuary_temporary_teams(scope,week_start);
create function public.kinojo_sanctuary_temporary_v1(p_credential text,p_scope text,p_save jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
<<weekly>>
declare
 actor jsonb:=private.kinojo_sm_actor_v412(p_credential);
 mid bigint:=(actor->>'memberId')::bigint;
 scope_code text:=(private.kinojo_sm_selected_sanctuary_v456(p_scope)).code;
 wk date:=public.kinojo_aion_week_start((now() at time zone 'Asia/Seoul')::date);
 manager boolean:=coalesce((actor->>'canManageAll')::boolean,false);
 create_ok boolean:=coalesce((private.kinojo_sm_capabilities(mid,null)->>'canCreateTeam')::boolean,false);
 oldrow private.sanctuary_temporary_teams%rowtype;
 tid uuid; sz int; body jsonb; people jsonb; k text; person jsonb; seq jsonb; item jsonb;
 usedkeys text[]:='{}'; seen text[]:='{}'; rowsused int[]; rn int; cn int; names text; fullteam boolean;
 roles jsonb; f int; dr text[]; hrs text[]; val text; nd int; nh int; j int;
begin
 if mid is null or not coalesce((select read_enabled from private.sanctuary_management_settings_v412 where singleton),false) then raise exception '성역 조회 권한이 없습니다.';end if;
 if p_save is not null then
 perform private.kinojo_sm_assert_pilot_write_v439(p_credential,'SAVE_COMPOSITION');
 if octet_length(p_save::text)>40000 or (p_save->>'week')::date is distinct from wk then raise exception '주차 또는 팀 데이터를 확인해 주세요.';end if;
 tid:=(p_save->>'id')::uuid;
 select * into oldrow from private.sanctuary_temporary_teams where id=tid and week_start=wk and scope=scope_code for update;
 if oldrow.id is null then
  if not create_ok or coalesce((p_save->>'rev')::int,-1)<>0 then raise exception '임시팀 생성 권한 또는 주차를 확인해 주세요.';end if;
 elsif not(manager or (oldrow.creator=mid and create_ok)) or oldrow.rev is distinct from (p_save->>'rev')::int then raise exception '편집 권한이 없거나 팀이 변경됐어요. 다시 열어 주세요.';end if;
 body:=p_save->'body';sz:=(body->>'size')::int;people:=body->'members';roles:=body->'roles';
 if jsonb_typeof(body->'size') is distinct from 'number' or sz is null or sz not between 1 and 5 or jsonb_typeof(people) is distinct from 'object' or jsonb_array_length(body->'forces') is distinct from sz or not (people @> coalesce(oldrow.body->'members','{}')) or (oldrow.id is not null and oldrow.body->'size'<>body->'size') then raise exception '잘못된 편성입니다.';end if;
 for k,person in select * from jsonb_each(people) loop
  if jsonb_typeof(person->'c') is distinct from 'number' or jsonb_typeof(person->'p') is distinct from 'number' or k !~ '^[0-9]-[0-4]$' or right(k,1)::int>=sz or not (people ? (left(k,1)||'-0')) or jsonb_typeof(person->'name') is distinct from 'string' or jsonb_typeof(person->'server') is distinct from 'string' or coalesce(person->>'name','') !~ '^[가-힣a-zA-Z0-9]{1,20}$' or coalesce(person->>'server','') !~ '^[가-힣a-zA-Z0-9]{1,16}$' or coalesce((person->>'c')::int,-1) not between 0 and 8 or coalesce((person->>'p')::int,-1) not between 0 and 99999999 then raise exception '캐릭터 정보를 확인해 주세요.';end if;
  names:=lower(person->>'name')||'['||(person->>'server')||']';
  if names=any(seen) then raise exception '중복 캐릭터입니다.';end if;seen:=array_append(seen,names);
  if not coalesce(oldrow.body->'members' ? k,false) and not exists(select from public.character_master m where m.character_name=person->>'name' and m.server_name=person->>'server' and m.is_active and not coalesce(m.visibility_excluded,false)) and not exists(select from private.sanctuary_management_official_candidates_v432 a where a.actor_member_id=mid and a.expires_at>now() and a.character_name=person->>'name' and a.server_name=person->>'server') then raise exception '조회한 캐릭터를 다시 확인해 주세요.';end if;
 end loop;
 if cardinality(seen)=0 then raise exception '참여 인원이 없습니다.';end if;
 fullteam:=cardinality(seen)=10*sz;
 for seq in select value from jsonb_array_elements(body->'forces') loop
  rowsused:='{}';
  if jsonb_array_length(seq) is distinct from 10 then raise exception '포스 인원 오류';end if;
  for k in select value from jsonb_array_elements_text(seq) loop
   if k is null then continue;end if;rn:=left(k,1)::int;
   if not people ? k or k=any(usedkeys) or rn=any(rowsused) then raise exception '동일 인원 중복 배정';end if;
   usedkeys:=array_append(usedkeys,k);rowsused:=array_append(rowsused,rn);
  end loop;
 end loop;
 if cardinality(usedkeys)<>cardinality(seen) then raise exception '참여 인원 누락';end if;
 if fullteam and scope_code='kaldrix' then
  if jsonb_array_length(roles) is distinct from sz then raise exception '기믹 확인 필요';end if;
  for f in 0..sz-1 loop
   dr:='{}';hrs:='{}';nd:=0;nh:=0;
   if jsonb_array_length(roles->f) is distinct from 10 then raise exception '기믹 인원 오류';end if;
   for j in 0..9 loop
    item:=roles->f->j;
    if jsonb_array_length(item) is distinct from 2 or coalesce(jsonb_array_length(item->0),3)>1 or coalesce(jsonb_array_length(item->1),3)>2 then raise exception '기믹 수 오류';end if;
    for val in select value from jsonb_array_elements_text(item->0) loop
     if val is null or val not in ('3→3','9→12','6→6','12→9') or val=any(dr) then raise exception '드리블 배정 오류';end if;
     dr:=array_append(dr,val);nd:=nd+1;
    end loop;
    if jsonb_array_length(item->1)>0 then nh:=nh+1;end if;
    for val in select value from jsonb_array_elements_text(item->1) loop
     if val is null or val !~ '^([1-9]|1[0-2])$' or val=any(hrs) then raise exception '신호등 배정 오류';end if;
     hrs:=array_append(hrs,val);
    end loop;
    if j in (4,9) then
     if nd<>2 or nh<>4 then raise exception '파티별 역할 수를 확인해 주세요.';end if;nd:=0;nh:=0;
    end if;
   end loop;
  end loop;
 else body:=body-'roles';end if;
 if oldrow.id is null then
  insert into private.sanctuary_temporary_teams(id,scope,week_start,creator,body) values(tid,scope_code,wk,mid,body);
 else
  update private.sanctuary_temporary_teams set rev=rev+1,body=weekly.body where id=tid;
 end if;
 end if;
 return jsonb_build_object('week',wk,'teams',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'rev',t.rev,'edit',manager or (t.creator=mid and create_ok),'body',t.body) order by created_at desc) from private.sanctuary_temporary_teams t where t.scope=scope_code and t.week_start=wk),'[]'::jsonb));
end;$$;
revoke all on function public.kinojo_sanctuary_temporary_v1(text,text,jsonb) from public,anon;
grant execute on function public.kinojo_sanctuary_temporary_v1(text,text,jsonb) to anon,authenticated;
