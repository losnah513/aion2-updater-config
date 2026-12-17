do $migration$
declare src text:=pg_get_functiondef('public.kinojo_sanctuary_temporary_v1(text,text,jsonb)'::regprocedure);
begin
 if strpos(src,$s$oldrow.body->'size'<>body->'size'$s$)=0 or strpos(src,$s$if fullteam and scope_code='kaldrix' then$s$)=0 then raise exception 'unexpected temporary team contract';end if;
 src:=replace(src,$s$oldrow.body->'size'<>body->'size'$s$,$s$(oldrow.body->>'size')::int>sz$s$);
 src:=replace(src,$s$if fullteam and scope_code='kaldrix' then$s$,$s$if (fullteam or roles is not null) and scope_code='kaldrix' then$s$);
 src:=replace(src,$s$for f in 0..sz-1 loop$s$,$s$for f in 0..sz-1 loop
   if (body->'forces'->f) @> '[null]'::jsonb then
    if roles->f is distinct from (select jsonb_agg('[[],[]]'::jsonb) from generate_series(1,10)) then raise exception '모집 중인 포스의 역할은 비워 주세요.';end if;
    continue;
   end if;$s$);
 execute src;
end;$migration$;
