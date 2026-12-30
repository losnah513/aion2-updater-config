-- Reuse the existing official notice collector and its completion/cancellation rules.
create or replace function public.kj_game_gate_v1() returns jsonb
language sql stable security definer set search_path=pg_catalog,private as $$
 select jsonb_build_object(
  'now',floor(extract(epoch from now())*1000)::bigint,
  'fresh',coalesce(enabled and checked>=now()-interval '150 seconds' and failures=0 and data->>'ready'='true' and jsonb_typeof(data->'items')='array',false),
  'blocked',private.kj_blocked(data,now()),
  'windows',coalesce((select jsonb_agg(jsonb_build_array(
    floor(extract(epoch from (j->>'start')::timestamptz)*1000)::bigint,
    floor(extract(epoch from (j->>'end')::timestamptz)*1000)::bigint,
    j->>'phase'))
    from jsonb_array_elements(data->'items') j where j->>'phase' in ('active','planned','extended')), '[]'::jsonb)
 ) from private.kj_feed where id
$$;
revoke all on function public.kj_game_gate_v1() from public;
grant execute on function public.kj_game_gate_v1() to anon,authenticated,service_role;