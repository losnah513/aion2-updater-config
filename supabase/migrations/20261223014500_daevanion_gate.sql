-- Reserve one PLAYNC request at a time, using the same shared interval as character detail.
create function public.kinojo_daevanion_gate(p_pause integer default 0)
returns integer language plpgsql security invoker set search_path = pg_catalog as $$
declare
  s public.official_lookup_rate_state%rowtype;
  t timestamptz;
  scheduled timestamptz;
begin
  select * into strict s from public.official_lookup_rate_state where provider = 'plaync' for update;
  t := clock_timestamp();
  if p_pause > 0 then
    update public.official_lookup_rate_state
       set paused_until = greatest(s.paused_until,t + make_interval(secs=>least(p_pause,3600))),updated_at=t
     where provider='plaync';
    return -1;
  end if;
  scheduled := greatest(t,s.next_request_at);
  if s.paused_until > t or scheduled > t + interval '3 seconds' then return -1; end if;
  update public.official_lookup_rate_state
     set next_request_at=scheduled+interval '700 milliseconds',last_source='DAEVANION_LOOKUP',updated_at=t
   where provider='plaync';
  return ceil(extract(epoch from (scheduled-t))*1000)::integer;
end $$;
revoke all on function public.kinojo_daevanion_gate(integer) from public,anon,authenticated;
grant execute on function public.kinojo_daevanion_gate(integer) to service_role;
